/**
 * Zoom Work — Liquid Glass Optical & Spring Physics Engine (`liquid-glass.js`)
 * ============================================================================
 * Zero-dependency vanilla JS spring physics + macOS 27 Liquid Glass controller.
 *
 * ARCHITECTURE NOTE (Zero-Flicker macOS Chromium Compositor Design):
 * ----------------------------------------------------------------------------
 * Unlike standalone single-widget demos that blit a shared WebGL2 canvas onto
 * 2D `<canvas>` overlays (which forces synchronous Metal/ANGLE texture flushes
 * and flashes `backdrop-filter` tiles across the whole viewport when combined
 * with 20+ CSS `backdrop-filter` surfaces), this engine renders all glass
 * optics (backdrop blur/vibrancy, Glisse dual-arc specular rims, warm bottom
 * caustics, and AI breathing halos) on native GPU-composited CSS layers, while
 * driving true closed-form spring physics (`stepSpring` ported from
 * `bilalgursen/liquid-glass`) for:
 *   - Sliding Liquid Glass Segmented Controls (`[data-glass="segmented"]`,
 *     `.lg-seg-thumb`, velocity squash/stretch, clear-glass travel morph,
 *     drag-to-select, and cross-`innerHTML` continuity glide)
 *   - Tactile press & pulse sheen without `backdrop-filter` layer teardown
 *   - Theme synchronization (`light` / `dark` / `system`) & `prefers-reduced-motion`
 *
 * INTEGRATION GUIDE:
 * ----------------------------------------------------------------------------
 * 1. `index.html`:
 *    - Load `liquid-glass.css` before `styles.css`.
 *    - Load `liquid-glass.js` before `data.js` / `app.js`.
 * 2. Runtime API (`window.LiquidGlass`):
 *    - `LiquidGlass.init()`                   Idempotent boot (auto-runs on DOM ready)
 *    - `LiquidGlass.refresh(root?)`           Bind new segmented controls & prune detached
 *    - `LiquidGlass.syncSegmented(el, opts?)` Snap or spring-glide `.lg-seg-thumb`
 *    - `LiquidGlass.setTheme(mode)`           `'light' | 'dark' | 'system'`
 *    - `LiquidGlass.pulse(el)`                Trigger brief luminous pulse feedback
 *    - `LiquidGlass.spring`                   `{ step, normalize, rubberBand, cssEasing, presets }`
 * ============================================================================
 */
(() => {
  'use strict';

  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.LiquidGlass && window.LiquidGlass.__initialized) return;

  /* ==========================================================================
     1. Exact Closed-Form Spring Physics (Ported from bilalgursen/liquid-glass)
     ========================================================================== */

  function normalizeSpring(cfg) {
    if (cfg && typeof cfg.omega === 'number') {
      return { omega: Math.max(0.5, cfg.omega), zeta: Math.max(0.05, cfg.zeta ?? 0.8) };
    }
    const m = Math.max(0.05, cfg?.mass ?? 1);
    const k = Math.max(1, cfg?.stiffness ?? 260);
    const c = Math.max(0.1, cfg?.damping ?? 24);
    return {
      omega: Math.sqrt(k / m),
      zeta: c / (2 * Math.sqrt(k * m)),
    };
  }

  function stepSpring(s, target, config, dt) {
    const { omega, zeta } = config.omega !== undefined ? config : normalizeSpring(config);
    const d = s.x - target;
    if (zeta > 0.9995) {
      const b = s.v + omega * d;
      const e = Math.exp(-omega * dt);
      s.x = target + (d + b * dt) * e;
      s.v = (s.v - omega * b * dt) * e;
    } else {
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      const b = (s.v + zeta * omega * d) / wd;
      const e = Math.exp(-zeta * omega * dt);
      const cos = Math.cos(wd * dt);
      const sin = Math.sin(wd * dt);
      const x = (d * cos + b * sin) * e;
      s.x = target + x;
      s.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
    }
    const scale = Math.max(1, Math.abs(target));
    const settled = Math.abs(s.x - target) < 5e-4 * scale && Math.abs(s.v) < 0.005 * scale;
    if (settled) {
      s.x = target;
      s.v = 0;
    }
    return !settled;
  }

  function rubberBand(offset, limit, resistance = 0.55) {
    if (!(limit > 0)) return 0;
    return Math.sign(offset) * limit * (1 - 1 / ((Math.abs(offset) * resistance) / limit + 1));
  }

  function springCssEasing({ mass = 1, stiffness = 256, damping = 19.2 } = {}) {
    const { omega, zeta } = normalizeSpring({ mass, stiffness, damping });
    const time = Math.min(2.4, Math.max(0.16, Math.log(500) / (Math.min(zeta, 1) * omega)));
    const at = (t) => {
      if (zeta < 1) {
        const wd = omega * Math.sqrt(1 - zeta * zeta);
        return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t));
      }
      return 1 - Math.exp(-omega * t) * (1 + omega * t);
    };
    const steps = 24;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      pts.push(i === steps ? 1 : Number(at((time * i) / steps).toFixed(3)));
    }
    return { time, easing: `linear(${pts.join(',')})` };
  }

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  const SPRINGS = {
    press: { omega: 18, zeta: 0.68 },
    hoverX: { omega: 17, zeta: 0.56 },
    hoverY: { omega: 13, zeta: 0.50 },
    slide: { omega: 16.5, zeta: 0.78 },
    drag: { omega: 42, zeta: 0.999 },
    lensPress: { omega: 18, zeta: 0.66 },
  };

  /* ==========================================================================
     2. Engine State (Zero Idle Cost, Zero Global Pointermove Wake)
     ========================================================================== */

  let initialized = false;
  let rafId = 0;
  let lastTs = 0;
  let reducedMotion = false;
  let reducedMql = null;
  let resizeObserver = null;

  const segmenteds = new Map();    // Element -> SegmentedState
  const segContinuity = new Map(); // key -> { cx, cy, w, h, r, ts }

  const capabilities = {
    webgl2: false,
    svgBackdropRefract: false,
    cssGpuGlass: true,
    reducedMotion: false,
  };

  function wake() {
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  /* ==========================================================================
     3. Liquid Glass Segmented Control ([data-glass="segmented"])
        Pure GPU-composited spring thumb (.lg-seg-thumb):
        - Exact velocity-preserving spring glide + squash/stretch
        - Rest -> travel clear-glass optical morph (`data-lg-traveling="true"`)
        - Pointer drag-to-select across segments
        - Cross-`innerHTML` continuity cache (400ms) for smooth route rerenders
     ========================================================================== */

  const ACTIVE_ITEM_SELECTOR = [
    '[aria-pressed="true"]',
    '[aria-selected="true"]',
    '[aria-checked="true"]',
    '.active',
    '.is-active',
    '[data-active="true"]',
    '[data-state="active"]',
    '[selected]',
  ].join(', ');

  function getSegmentItems(container) {
    return Array.from(container.children).filter((child) => {
      if (child.getAttribute('data-lg-internal') === 'true') return false;
      if (child.classList.contains('lg-seg-thumb')) return false;
      if (child.hidden) return false;
      const st = getComputedStyle(child);
      return st.display !== 'none' && st.visibility !== 'hidden';
    });
  }

  function findActiveSegment(container) {
    const items = getSegmentItems(container);
    for (const item of items) {
      if (item.matches(ACTIVE_ITEM_SELECTOR)) return item;
    }
    return items[0] || null;
  }

  function measureSegmentBox(container, item) {
    if (!container || !item) return null;
    // Prefer offsetLeft/offsetTop/offsetWidth/offsetHeight when item is a direct
    // offset-child of container: immune to CSS scale() arrival animations on
    // parent <dialog> sheets so the thumb lands pixel-exact on frame 1!
    const directOffset = item.offsetParent === container;
    let w, h, left, top;
    if (directOffset) {
      w = item.offsetWidth;
      h = item.offsetHeight;
      left = item.offsetLeft;
      top = item.offsetTop;
    } else {
      const rootR = container.getBoundingClientRect();
      const itemR = item.getBoundingClientRect();
      w = itemR.width;
      h = itemR.height;
      left = itemR.left - rootR.left + container.scrollLeft;
      top = itemR.top - rootR.top + container.scrollTop;
    }
    if (w < 2 || h < 2) return null;
    const cs = getComputedStyle(item);
    const rawR = cs.borderTopLeftRadius || '';
    const r = rawR.endsWith('%')
      ? (Math.min(w, h) * parseFloat(rawR)) / 100
      : (parseFloat(rawR) || Math.min(w, h) / 2);
    return {
      cx: left + w / 2,
      cy: top + h / 2,
      w,
      h,
      r: Math.min(r, w / 2, h / 2),
    };
  }

  function segKeyOf(el) {
    return el.id || el.getAttribute('data-glass-key') || el.getAttribute('data-lg-key') || el.getAttribute('aria-label') || '';
  }

  function recordSegContinuity(el, box) {
    const key = segKeyOf(el);
    if (!key || !box) return;
    segContinuity.set(key, { cx: box.cx, cy: box.cy, w: box.w, h: box.h, r: box.r, ts: performance.now() });
  }

  function applySegThumbDom(seg, scaleX, scaleY) {
    const w = Math.max(4, seg.mw.x);
    const h = Math.max(4, seg.mh.x);
    const left = seg.mx.x - w / 2;
    const top = seg.my.x - h / 2;
    const t = seg.thumb;
    const wStr = `${w.toFixed(2)}px`;
    const hStr = `${h.toFixed(2)}px`;
    const rStr = seg.target && seg.target.r < Math.min(w, h) / 2 - 1 ? `${seg.target.r.toFixed(1)}px` : '9999px';
    const tfStr = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;

    if (t.style.width !== wStr) t.style.width = wStr;
    if (t.style.height !== hStr) t.style.height = hStr;
    if (t.style.borderRadius !== rStr) t.style.borderRadius = rStr;
    if (t.style.transform !== tfStr) t.style.transform = tfStr;
    if (!t.classList.contains('lg-ready')) t.classList.add('lg-ready');
  }

  function attachSegmented(el) {
    if (segmenteds.has(el)) {
      const existing = segmenteds.get(el);
      if (!existing.thumb || !el.contains(existing.thumb)) {
        const t = document.createElement('span');
        t.className = 'lg-seg-thumb';
        t.setAttribute('aria-hidden', 'true');
        t.setAttribute('data-lg-internal', 'true');
        el.insertBefore(t, el.firstChild);
        existing.thumb = t;
      }
      syncSegmented(el);
      return;
    }

    let thumb = el.querySelector(':scope > .lg-seg-thumb');
    if (!thumb) {
      thumb = document.createElement('span');
      thumb.className = 'lg-seg-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      thumb.setAttribute('data-lg-internal', 'true');
      el.insertBefore(thumb, el.firstChild);
    } else {
      thumb.setAttribute('aria-hidden', 'true');
    }

    const seg = {
      el,
      thumb,
      placed: false,
      activeEl: null,
      target: null,
      mx: { x: 0, v: 0 },
      my: { x: 0, v: 0 },
      mw: { x: 0, v: 0 },
      mh: { x: 0, v: 0 },
      press: { x: 0, v: 0 },
      pressed: false,
      dragging: false,
      pointerId: -1,
      downOrigin: { x: 0, y: 0 },
      dragPos: null,
      travelingAttr: false,
      mutObserver: null,
      handlers: null,
    };

    const mo = new MutationObserver(() => {
      syncSegmented(el);
    });
    mo.observe(el, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-pressed', 'aria-selected', 'aria-checked', 'class', 'data-active', 'data-state', 'selected'],
    });
    seg.mutObserver = mo;

    const onDown = (e) => {
      if (e.button !== 0 || reducedMotion) return;
      const items = getSegmentItems(el);
      if (items.length < 2) return;
      if (seg.target) recordSegContinuity(el, seg.target);
      seg.pointerId = e.pointerId;
      seg.downOrigin.x = e.clientX;
      seg.downOrigin.y = e.clientY;
      seg.pressed = true;
      seg.dragging = false;
      seg.dragPos = null;
      wake();
    };

    const onMove = (e) => {
      if (seg.pointerId !== e.pointerId) return;
      const dx = e.clientX - seg.downOrigin.x;
      const dy = e.clientY - seg.downOrigin.y;
      if (!seg.dragging && Math.hypot(dx, dy) > 6) {
        seg.dragging = true;
      }
      if (seg.dragging) {
        const r = el.getBoundingClientRect();
        seg.dragPos = { x: e.clientX - r.left + el.scrollLeft, y: e.clientY - r.top + el.scrollTop };
        wake();
      }
    };

    const onUp = (e) => {
      if (seg.pointerId !== e.pointerId) return;
      const wasDragging = seg.dragging;
      const dropPos = seg.dragPos;
      seg.pointerId = -1;
      seg.pressed = false;
      seg.dragging = false;
      seg.dragPos = null;

      if (wasDragging && dropPos) {
        const items = getSegmentItems(el);
        const rootR = el.getBoundingClientRect();
        let best = null;
        let bestDist = Infinity;
        for (const item of items) {
          const ir = item.getBoundingClientRect();
          const cx = ir.left - rootR.left + el.scrollLeft + ir.width / 2;
          const cy = ir.top - rootR.top + el.scrollTop + ir.height / 2;
          const d = Math.hypot(cx - dropPos.x, cy - dropPos.y);
          if (d < bestDist) {
            bestDist = d;
            best = item;
          }
        }
        if (best && best !== seg.activeEl) {
          best.click();
        }
      }
      wake();
    };

    el.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });

    seg.handlers = { onDown, onMove, onUp };
    segmenteds.set(el, seg);
    if (resizeObserver) resizeObserver.observe(el);

    syncSegmented(el, { immediate: true });
  }

  function detachSegmented(el) {
    const seg = segmenteds.get(el);
    if (!seg) return;
    if (seg.mutObserver) seg.mutObserver.disconnect();
    if (seg.handlers) {
      el.removeEventListener('pointerdown', seg.handlers.onDown);
      window.removeEventListener('pointermove', seg.handlers.onMove);
      window.removeEventListener('pointerup', seg.handlers.onUp);
      window.removeEventListener('pointercancel', seg.handlers.onUp);
    }
    if (resizeObserver) resizeObserver.unobserve(el);
    segmenteds.delete(el);
  }

  function syncSegmented(container, opts = {}) {
    if (!container) return;
    if (!segmenteds.has(container)) {
      if (container.getAttribute('data-glass') === 'segmented') {
        attachSegmented(container);
      }
      return;
    }
    const seg = segmenteds.get(container);
    const active = findActiveSegment(container);
    const box = measureSegmentBox(container, active);
    if (!box) return;

    const changed = seg.activeEl !== active;
    seg.activeEl = active;
    seg.target = box;

    let prevCont = null;
    if (!seg.placed && !reducedMotion) {
      const key = segKeyOf(container);
      const saved = key ? segContinuity.get(key) : null;
      if (saved && performance.now() - saved.ts < 400 && Math.hypot(saved.cx - box.cx, saved.cy - box.cy) > 2) {
        prevCont = saved;
      }
    }

    const snap = (opts.immediate && !prevCont) || (!seg.placed && !prevCont) || reducedMotion;
    if (prevCont) {
      seg.mx.x = prevCont.cx; seg.mx.v = 0;
      seg.my.x = prevCont.cy; seg.my.v = 0;
      seg.mw.x = prevCont.w;  seg.mw.v = 0;
      seg.mh.x = prevCont.h;  seg.mh.v = 0;
      seg.press.x = 0.25;     seg.press.v = 0;
      seg.placed = true;
      recordSegContinuity(container, box);
      applySegThumbDom(seg, 1, 1);
      wake();
    } else if (snap) {
      seg.mx.x = box.cx; seg.mx.v = 0;
      seg.my.x = box.cy; seg.my.v = 0;
      seg.mw.x = box.w;  seg.mw.v = 0;
      seg.mh.x = box.h;  seg.mh.v = 0;
      seg.press.x = 0;   seg.press.v = 0;
      seg.placed = true;
      recordSegContinuity(container, box);
      // Temporarily suppress opacity fade-in delay on instant modal mount
      // so the thumb is immediately seated at exact target with zero x=0 slide
      applySegThumbDom(seg, 1, 1);
      if (seg.travelingAttr) {
        seg.travelingAttr = false;
        container.removeAttribute('data-lg-traveling');
      }
    } else if (changed) {
      seg.placed = true;
      recordSegContinuity(container, box);
      wake();
    } else {
      recordSegContinuity(container, box);
    }
  }

  function stepSegmented(seg, dt) {
    if (!seg.target) return false;
    if (reducedMotion) {
      if (seg.travelingAttr) {
        seg.travelingAttr = false;
        seg.el.removeAttribute('data-lg-traveling');
      }
      applySegThumbDom(seg, 1, 1);
      return false;
    }

    let goal = seg.target;
    if (seg.dragging && seg.dragPos) {
      const items = getSegmentItems(seg.el);
      let minX = Infinity, maxX = -Infinity, nearest = null, bestD = Infinity;
      for (const item of items) {
        const b = measureSegmentBox(seg.el, item);
        if (!b) continue;
        if (b.cx < minX) minX = b.cx;
        if (b.cx > maxX) maxX = b.cx;
        const d = Math.abs(b.cx - seg.dragPos.x);
        if (d < bestD) { bestD = d; nearest = b; }
      }
      if (nearest && minX <= maxX) {
        goal = {
          cx: clamp(seg.dragPos.x, minX, maxX),
          cy: nearest.cy,
          w: nearest.w,
          h: nearest.h,
          r: nearest.r,
        };
      }
    }

    const sp = seg.dragging ? SPRINGS.drag : SPRINGS.slide;
    const a = stepSpring(seg.mx, goal.cx, sp, dt);
    const b = stepSpring(seg.my, goal.cy, sp, dt);
    const c = stepSpring(seg.mw, goal.w, sp, dt);
    const d = stepSpring(seg.mh, goal.h, sp, dt);

    const distToGoal = Math.hypot(seg.mx.x - goal.cx, seg.my.x - goal.cy);
    const traveling = !seg.dragging && distToGoal > Math.max(seg.target.w, 24) * 0.08;
    const open = seg.pressed || seg.dragging || traveling;
    const e = stepSpring(seg.press, open ? 1 : 0, SPRINGS.lensPress, dt);

    const showTravelLens = open || seg.press.x > 0.12;
    if (showTravelLens !== seg.travelingAttr) {
      seg.travelingAttr = showTravelLens;
      if (showTravelLens) seg.el.setAttribute('data-lg-traveling', 'true');
      else seg.el.removeAttribute('data-lg-traveling');
    }

    // Subtle velocity squash/stretch + clear-glass press swell (pure GPU transform)
    const speedX = Math.abs(seg.mx.v);
    const stretch = clamp(speedX / 2600, 0, 0.11);
    const swell = 1 + clamp(seg.press.x, 0, 1) * 0.045;
    const scaleX = (1 + stretch) * swell;
    const scaleY = (1 / Math.sqrt(1 + stretch)) * (1 + clamp(seg.press.x, 0, 1) * 0.06);

    applySegThumbDom(seg, scaleX, scaleY);

    return a || b || c || d || e || seg.pressed || seg.dragging;
  }

  /* ==========================================================================
     4. Zero-Idle Animation Loop (Runs ONLY while a segmented spring moves)
     ========================================================================== */

  function tick(now) {
    rafId = 0;
    const dt = lastTs ? Math.min((now - lastTs) / 1000, 1 / 30) : 1 / 60;
    lastTs = now;

    let running = false;
    for (const [el, seg] of segmenteds) {
      if (!el.isConnected || el.getAttribute('data-glass') !== 'segmented') {
        detachSegmented(el);
        continue;
      }
      if (stepSegmented(seg, dt)) running = true;
    }

    if (running) wake();
    else lastTs = 0;
  }

  /* ==========================================================================
     5. Public API: init, refresh, syncSegmented, setTheme, pulse, destroy
     ========================================================================== */

  function pruneDetached() {
    for (const el of [...segmenteds.keys()]) {
      if (!el.isConnected || el.getAttribute('data-glass') !== 'segmented') {
        detachSegmented(el);
      }
    }
  }

  function refresh(root = document) {
    if (!initialized) init();
    pruneDetached();

    const scope = root && root.querySelectorAll ? root : document;
    const insideDialog = scope instanceof Element && (scope.tagName === 'DIALOG' || !!scope.closest('dialog'));
    if (scope instanceof Element && scope.getAttribute('data-glass') === 'segmented') {
      attachSegmented(scope);
    }
    scope.querySelectorAll('[data-glass="segmented"]').forEach((el) => {
      attachSegmented(el);
    });
    for (const [el] of segmenteds) {
      if (scope === document || (scope instanceof Element && (scope === el || scope.contains(el)))) {
        syncSegmented(el, insideDialog ? { immediate: true } : undefined);
      }
    }
  }

  function setTheme(mode) {
    const root = document.documentElement;
    if (mode === 'dark' || mode === 'light') {
      if (root.getAttribute('data-color-scheme') !== mode) {
        root.setAttribute('data-color-scheme', mode);
      }
    } else if (mode === 'system') {
      const prefersDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
      const resolved = prefersDark ? 'dark' : 'light';
      if (root.getAttribute('data-color-scheme') !== resolved) {
        root.setAttribute('data-color-scheme', resolved);
      }
    }
  }

  const pulseTimers = new WeakMap();
  function pulse(el) {
    if (!el || reducedMotion) return;
    el.setAttribute('data-lg-pulse', 'true');
    const prev = pulseTimers.get(el);
    if (prev) clearTimeout(prev);
    pulseTimers.set(el, setTimeout(() => {
      el.removeAttribute('data-lg-pulse');
      pulseTimers.delete(el);
    }, 260));
  }

  let onGlobalResize = null;
  let onReducedChange = null;
  let onGlobalPointerDown = null;
  let onGlobalPointerRelease = null;
  let onGlobalBlur = null;
  let pressedGlassEl = null;

  function clearPressedGlass() {
    if (pressedGlassEl) {
      pressedGlassEl.removeAttribute('data-lg-pressed');
      pressedGlassEl = null;
    }
  }

  function init() {
    if (initialized) return window.LiquidGlass;
    initialized = true;

    if (window.matchMedia) {
      reducedMql = window.matchMedia('(prefers-reduced-motion: reduce)');
      reducedMotion = reducedMql.matches;
      capabilities.reducedMotion = reducedMotion;
      onReducedChange = () => {
        reducedMotion = reducedMql.matches;
        capabilities.reducedMotion = reducedMotion;
      };
      if (reducedMql.addEventListener) reducedMql.addEventListener('change', onReducedChange);
    }

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (segmenteds.has(entry.target)) {
            syncSegmented(entry.target, { immediate: true });
          }
        }
      });
    }

    // Delegated zero-overhead pressed-sheen tracking (zero per-element listeners,
    // zero pointermove wake, guaranteed cleanup on pointerup/cancel/leave/blur)
    onGlobalPointerDown = (e) => {
      if (e.button !== 0 || !(e.target instanceof Element)) return;
      const hit = e.target.closest('[data-glass="button"], [data-glass="pill"], [data-glass-interactive]');
      if (!hit || hit.matches(':disabled, [disabled], [aria-disabled="true"]')) return;
      // Ignore decorative non-interactive badges inside cards
      if (hit.matches('.art-icon-pill, .template-use-pill')) return;
      clearPressedGlass();
      pressedGlassEl = hit;
      hit.setAttribute('data-lg-pressed', 'true');
    };
    onGlobalPointerRelease = () => {
      clearPressedGlass();
    };
    onGlobalBlur = () => {
      clearPressedGlass();
      for (const seg of segmenteds.values()) {
        if (seg.pressed || seg.dragging) {
          seg.pointerId = -1;
          seg.pressed = false;
          seg.dragging = false;
          seg.dragPos = null;
          wake();
        }
      }
    };

    onGlobalResize = () => {
      for (const el of segmenteds.keys()) syncSegmented(el, { immediate: true });
    };
    window.addEventListener('resize', onGlobalResize, { passive: true });
    document.addEventListener('pointerdown', onGlobalPointerDown, { passive: true });
    window.addEventListener('pointerup', onGlobalPointerRelease, { passive: true });
    window.addEventListener('pointercancel', onGlobalPointerRelease, { passive: true });
    document.documentElement.addEventListener('pointerleave', onGlobalPointerRelease, { passive: true });
    window.addEventListener('blur', onGlobalBlur, { passive: true });

    refresh(document);
    return window.LiquidGlass;
  }

  function destroy() {
    if (!initialized) return;
    initialized = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;

    clearPressedGlass();
    for (const el of [...segmenteds.keys()]) detachSegmented(el);
    if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
    if (onGlobalResize) window.removeEventListener('resize', onGlobalResize);
    if (onGlobalPointerDown) document.removeEventListener('pointerdown', onGlobalPointerDown);
    if (onGlobalPointerRelease) {
      window.removeEventListener('pointerup', onGlobalPointerRelease);
      window.removeEventListener('pointercancel', onGlobalPointerRelease);
      document.documentElement.removeEventListener('pointerleave', onGlobalPointerRelease);
    }
    if (onGlobalBlur) window.removeEventListener('blur', onGlobalBlur);
    if (reducedMql && onReducedChange && reducedMql.removeEventListener) {
      reducedMql.removeEventListener('change', onReducedChange);
    }
  }

  window.LiquidGlass = {
    __initialized: true,
    init,
    refresh,
    syncSegmented,
    setTheme,
    pulse,
    destroy,
    capabilities,
    spring: {
      step: stepSpring,
      normalize: normalizeSpring,
      rubberBand,
      cssEasing: springCssEasing,
      presets: SPRINGS,
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
