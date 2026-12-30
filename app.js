/* Zoom Work — macOS 27 Liquid Glass + Pi Harness DeepSeek Runtime */
(() => {
  const { TYPES, MORE_TYPES, PEOPLE, spaces, folders, meetings, notifications, explore, suggestionSets, EXPLORE_CREATORS = [], SLIDE_DECKS = {}, CREATOR_PROFILES = {}, EXPLORE_COMMENTS = {} } = ZW;
  let files = ZW.files;

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const view = $('#view');
  const app = $('#app');

  /* ---------------- persistence (20 zw:* keys + zw:aiConfig via PiHarness) ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('zw:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('zw:' + k, JSON.stringify(v)); return true; } catch { return false; } },
  };

  /* ---------------- Enterprise AI Enabled Toggle (zw:aiEnabled, default true) ---------------- */
  let aiEnabled = store.get('aiEnabled', true) !== false;

  function applyAiState() {
    document.documentElement.dataset.ai = aiEnabled ? 'on' : 'off';
    app.classList.toggle('ai-disabled', !aiEnabled);
    if (!aiEnabled) {
      editorAiOpen = false;
      stopActiveEditorStream();
    }
  }

  function setAiEnabled(on) {
    aiEnabled = Boolean(on);
    store.set('aiEnabled', aiEnabled);
    applyAiState();
    const railDot = $('#settingsAiRailDot', dialog);
    if (railDot) {
      const cfg = window.PiHarness?.getConfig?.() || {};
      railDot.hidden = !aiEnabled || !cfg.apiKey;
    }
    const pane = $('#settingsPane', dialog);
    if (pane && dialog.open && dialog.classList.contains('is-settings-modal')) {
      pane.innerHTML = renderSettingsPane(settingsTab);
      refreshGlass(pane);
      bindSettingsPane();
    }
    route();
    toast(aiEnabled ? 'AI features enabled' : 'AI features turned off');
  }

  /* ---------------- Auth State (Signed-in / Signed-out) ---------------- */
  let signedOut = !!store.get('authSignedOut', false);
  let pendingAuthCb = null;

  function applyAuthState() {
    app.classList.toggle('signed-out', signedOut);
    document.body.dataset.auth = signedOut ? 'out' : 'in';
  }

  function setSignedOut(out, { toastMsg = '' } = {}) {
    signedOut = !!out;
    store.set('authSignedOut', signedOut);
    applyAuthState();
    closePopover();
    if (dialog.open) dialog.close();
    if (toastMsg) toast(toastMsg);
    if (signedOut) {
      if (location.hash !== '#/explore') location.hash = '#/explore';
      else route();
    } else {
      route();
    }
    refreshGlass($('.topbar-right'));
  }

  function openAuthModal({ mode = 'signin', reason = '', onSignedIn = null } = {}) {
    if (onSignedIn !== undefined && onSignedIn !== null) pendingAuthCb = onSignedIn;
    const isUp = mode === 'signup';
    const zoomSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.5 6.5A2.5 2.5 0 0 0 2 9v6a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 16 15V9a2.5 2.5 0 0 0-2.5-2.5h-9Zm13.2 3.1 3.2-2.2A.75.75 0 0 1 22 8v8a.75.75 0 0 1-1.1.66l-3.2-2.2a.75.75 0 0 1-.33-.62v-3.62c0-.25.12-.48.33-.62Z"/></svg>`;
    const appleSvg = `<svg width="16" height="16" viewBox="0 0 17 20" fill="currentColor" aria-hidden="true"><path d="M13.68 10.6c-.02-2.06 1.68-3.05 1.76-3.1-.96-1.4-2.46-1.59-2.99-1.61-1.26-.13-2.48.75-3.12.75-.65 0-1.64-.73-2.7-.71-1.38.02-2.66.81-3.37 2.05-1.45 2.51-.37 6.22 1.03 8.25.69 1 1.51 2.12 2.59 2.08 1.04-.04 1.44-.67 2.7-.67 1.25 0 1.61.67 2.7.65 1.12-.02 1.83-1.01 2.51-2.01.8-1.16 1.12-2.29 1.14-2.35-.03-.01-2.13-.82-2.15-3.33ZM11.61 4.53c.57-.7.96-1.66.85-2.63-.82.03-1.83.55-2.42 1.24-.53.61-.99 1.6-.87 2.54.92.07 1.86-.46 2.44-1.15Z"/></svg>`;
    const googleSvg = `<svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18Z"/><path fill="#FBBC05" d="M3.97 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3.01-2.33Z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"/></svg>`;

    closePopover();
    dialog.classList.remove('is-gallery-modal', 'is-settings-modal', 'is-plans-modal', 'wide');
    dialog.classList.add('is-auth-modal');
    dialog.setAttribute('aria-label', isUp ? 'Create your account' : 'Sign in to Zoom Work');
    dialog.innerHTML = `<div class="auth-sheet">
      <button type="button" class="auth-close-btn" data-close-dialog aria-label="Close">${kitIcon('xmark', 13)}</button>
      <div class="auth-squircle"><img src="assets/logo-mark.png" width="32" height="32" alt="Zoom Work" draggable="false" /></div>
      <h2 class="auth-title">${isUp ? 'Create your account' : 'Sign in to Zoom Work'}</h2>
      ${reason ? `<p class="auth-sub">${esc(reason)}</p>` : ''}
      <button type="button" class="auth-zoom-btn" data-auth-complete="Zoom">${zoomSvg}<span>Continue with Zoom</span></button>
      <div class="auth-sec-row">
        <button type="button" class="auth-sec-btn" data-auth-complete="Apple">${appleSvg}<span>Apple</span></button>
        <button type="button" class="auth-sec-btn" data-auth-complete="Google">${googleSvg}<span>Google</span></button>
      </div>
      <div class="auth-or"><span>or continue with email</span></div>
      <form class="auth-email-wrap" id="authEmailForm">
        <input type="email" id="authEmailInput" class="auth-email-field" placeholder="Work email" autocomplete="email" aria-label="Work email" />
        <button type="submit" id="authEmailGo" class="auth-email-go" aria-label="Continue">${kitIcon('arrow.up', 14)}</button>
      </form>
      <div class="auth-foot">
        ${isUp
          ? `<span>Already have an account?</span> <button type="button" class="auth-foot-link" data-open-auth="signin">Sign in</button>`
          : `<span>New to Zoom Work?</span> <button type="button" class="auth-foot-link" data-open-auth="signup">Create account</button><button type="button" class="auth-foot-link" data-auth-complete="SSO">SSO</button>`}
      </div>
    </div>`;
    if (!dialog.open) dialog.showModal();
    const form = $('#authEmailForm', dialog);
    const inp = $('#authEmailInput', dialog);
    const go = $('#authEmailGo', dialog);
    if (inp && go) {
      inp.addEventListener('input', () => go.classList.toggle('is-ready', inp.value.trim().length > 0));
    }
    if (form) form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      completeSignIn();
    });
  }

  function completeSignIn() {
    const cb = pendingAuthCb;
    pendingAuthCb = null;
    setSignedOut(false, { toastMsg: 'Signed in as S. Bixing' });
    if (typeof cb === 'function') setTimeout(() => cb(), 30);
  }

  function requireAuth(reason, onSignedIn = null) {
    if (!signedOut) return true;
    openAuthModal({ mode: 'signin', reason, onSignedIn });
    return false;
  }

  function pageAuthGate(routeKey) {
    const meta = {
      files:    { icon: 'folder', title: 'Drive', sub: 'Sign in to access your files, folders, and recent work across devices.' },
      meetings: { icon: 'video',  title: 'Meetings & Recordings', sub: 'Sign in to view recordings, AI summaries, and action items from your meetings.' },
      meeting:  { icon: 'video',  title: 'Meetings & Recordings', sub: 'Sign in to watch this meeting recording and view its AI summary.' },
      spaces:   { icon: 'space',  title: 'Wikis', sub: 'Sign in to collaborate with your team in shared Wikis.' },
      space:    { icon: 'space',  title: 'Wikis', sub: 'Sign in to open this team Wiki and its files.' },
      folders:  { icon: 'folder', title: 'Shared folders', sub: 'Sign in to browse folders shared with you and your team.' },
      folder:   { icon: 'folder', title: 'Shared folders', sub: 'Sign in to open this shared folder.' },
      trash:    { icon: 'folder', title: 'Trash', sub: 'Sign in to view or restore recently deleted items.' },
      storage:  { icon: 'folder', title: 'Storage', sub: 'Sign in to inspect your workspace storage usage.' },
    }[routeKey] || { icon: 'canvas', title: 'Sign in to Zoom Work', sub: 'Sign in to access your workspace.' };
    return `<div class="page auth-gate-page"><div class="auth-gate">
      ${fileIcon(meta.icon, 56, 'auth-gate-icon')}
      <h1 class="auth-gate-title">${esc(meta.title)}</h1>
      <p class="auth-gate-sub">${esc(meta.sub)}</p>
      <div class="auth-gate-actions">
        <button type="button" class="lg-btn lg-btn-primary" data-open-auth="signin">Sign in</button>
        <button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-open-auth="signup">Create account</button>
      </div>
    </div></div>`;
  }

  const navGroups = { productNav: 'product tabs', pinnedList: 'pinned items' };
  const hiddenNavGroups = new Set(store.get('hiddenNavGroups', []));
  let pinned = store.get('pinned', [
    { kind: 'space', id: 's1' }, { kind: 'space', id: 's2' }, { kind: 'folder', id: 'd1' }, { kind: 'folder', id: 'd3' },
  ]);
  const created = store.get('created', []);
  const overrides = store.get('changes', {});
  const failedSaves = new Set();
  const trashed = new Set(store.get('trash', []));
  const catalog = [...created, ...files].map((file) => ({ ...file, ...overrides[file.id] }));
  let recentIds = store.get('recentFiles', []);
  const recentRank = (f) => (recentIds.includes(f.id) ? recentIds.indexOf(f.id) : recentIds.length);
  function refreshFiles() {
    files = catalog.filter((f) => !trashed.has(f.id)).sort((a, b) => recentRank(a) - recentRank(b));
  }
  function saveFile(f) {
    overrides[f.id] = f;
    return store.set('changes', overrides);
  }
  refreshFiles();
  spaces.push(...store.get('newSpaces', []));
  folders.push(...store.get('newFolders', []));
  const readIds = new Set(store.get('read', []));
  notifications.forEach((n) => { if (readIds.has(n.id)) n.unread = false; });

  /* ---------------- icons & tactile 3D imagery ---------------- */
  const FILE_ICON_PATHS = {
    canvas:     'assets/icons/file-canvas.png',
    paper:      'assets/icons/file-paper.png',
    sheets:     'assets/icons/file-sheets.png',
    slides:     'assets/icons/file-slides.png',
    webpage:    'assets/icons/file-webpage.png',
    table:      'assets/icons/file-table.png',
    whiteboard: 'assets/icons/file-whiteboard.png',
    video:      'assets/icons/file-video.png',
    form:       'assets/icons/file-form.png',
    folder:     'assets/icons/file-folder.png',
    space:      'assets/icons/file-space.png',
    notes:      'assets/icons/file-paper.png',
    diagram:    'assets/icons/file-whiteboard.png',
    upload:     'assets/icons/file-canvas.png',
    image:      'assets/icons/file-webpage.png',
  };

  function fileIcon(type, size = 24, cls = '') {
    const src = FILE_ICON_PATHS[type] || FILE_ICON_PATHS.canvas;
    return `<img class="file-icon-3d${cls ? ' ' + cls : ''}" src="${src}" width="${size}" height="${size}" alt="" draggable="false" />`;
  }

  const SKILL_GLYPHS = {
    k1: 'checkmark.circle.fill',
    k2: 'wand.and.stars',
    k3: 'chart.bar.xaxis',
    k4: 'doc.text.magnifyingglass',
    k5: 'globe',
    k6: 'globe',
  };

  function kitIcon(name, size = 18, cls = '') {
    return `<zk-icon${cls ? ` class="${cls}"` : ''} name="${name}" width="${size}px" height="${size}px" aria-hidden="true"></zk-icon>`;
  }

  function iconBtn(name, label, attrs = '', cls = '', iconCls = '', size = 17) {
    return `<button type="button" class="lg-btn-icon${cls ? ' ' + cls : ''}" aria-label="${esc(label)}" title="${esc(label)}" ${attrs}>${kitIcon(name, size, iconCls)}</button>`;
  }

  function menuAction(label, attrs, iconHtml = '', cls = '') {
    return `<button type="button" class="lg-menu-item${cls ? ' ' + cls : ''}" ${attrs}>${iconHtml}<span class="lg-menu-label">${esc(label)}</span></button>`;
  }

  function personColor(name) {
    const found = PEOPLE.find((p) => p.name === name);
    return found ? found.color : '#007aff';
  }

  function av(name, size = 24, extraCls = '') {
    const color = personColor(name);
    const initials = name.replace(/^S\.\s*/, 'S').trim()[0] || '?';
    const st = `width:${size}px;height:${size}px;font-size:${Math.max(10, Math.round(size * 0.44))}px;background:${color}`;
    return `<span class="mini-av${extraCls ? ' ' + extraCls : ''}" title="${esc(name)}" style="${st}">${esc(initials)}</span>`;
  }

  function avatarStack(indices, size = 26) {
    const list = (indices || []).map((i) => PEOPLE[i]).filter(Boolean);
    const shown = list.slice(0, 4);
    const overflow = list.length - shown.length;
    return `<div class="avatar-stack" aria-label="${list.length} participants">${shown.map((p) => p.me
      ? `<span class="mini-av mini-av-photo" title="${esc(p.name)}" style="width:${size}px;height:${size}px"><img src="assets/avatar.png" alt="" width="${size}" height="${size}" draggable="false" /></span>`
      : av(p.name, size)
    ).join('')}${overflow > 0 ? `<span class="mini-av mini-av-more" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px">+${overflow}</span>` : ''}</div>`;
  }

  function spaceAvatars(space) {
    const seed = Number(space.id.replace(/\D/g, '')) || 1;
    const picked = [0, 1, 2, 3, 4, 5, 6, 7, 8].slice(seed % 4, (seed % 4) + 3);
    return avatarStack(picked, 22);
  }

  function cleanExploreTitle(title) {
    return String(title).replace(/^Demo:\s*/i, '');
  }

  function refreshGlass(el) {
    window.LiquidGlass?.refresh(el);
  }

  /* ---------------- Pi Harness Live Activity Pill & Busy Shimmer ---------------- */
  const aiPill = $('#aiActivityPill');
  let activeAiHandle = null;
  let busyHostEl = null;

  function setBusyHost(el) {
    if (busyHostEl && busyHostEl !== el) busyHostEl.removeAttribute('data-glass-busy');
    busyHostEl = el || null;
    if (busyHostEl) busyHostEl.setAttribute('data-glass-busy', 'true');
  }

  function showAiActivity(label, handle, hostEl = null) {
    activeAiHandle = handle || activeAiHandle;
    if (hostEl !== undefined) setBusyHost(hostEl);
    if (!aiPill) return;
    aiPill.innerHTML = `<span class="ai-pill-pulse">${kitIcon('cpu', 16, 'tint-ai')}</span><span class="ai-pill-text">${esc(label)}</span><button type="button" class="ai-pill-abort" data-ai-abort aria-label="Cancel">${kitIcon('xmark', 14)}</button>`;
    aiPill.hidden = false;
    aiPill.setAttribute('data-glass-busy', 'true');
    refreshGlass(aiPill);
  }

  function updateAiActivity(label) {
    const textEl = aiPill && $('.ai-pill-text', aiPill);
    if (textEl) textEl.textContent = label;
  }

  function hideAiActivity() {
    activeAiHandle = null;
    setBusyHost(null);
    if (!aiPill) return;
    aiPill.removeAttribute('data-glass-busy');
    aiPill.hidden = true;
    aiPill.replaceChildren();
  }

  function toolLabelForEvent(ev) {
    if (ev.label) return ev.label;
    const map = {
      search_workspace: 'Searching workspace…',
      read_workspace_file: 'Reading file…',
      read_meeting: 'Reading meeting…',
      create_document: 'Writing document…',
      create_slides: 'Building slides…',
      create_webpage: 'Designing webpage…',
      create_sheet: 'Calculating sheet…',
      create_whiteboard: 'Adding notes…',
      edit_active_file: 'Updating…',
    };
    return map[ev.tool] || 'Working…';
  }

  /* ---------------- toast / popover ---------------- */
  let toastT;
  function toast(msg, action) {
    const t = $('#toast');
    t.innerHTML = `<span class="toast-msg">${esc(msg)}</span>${action ? `<button type="button" class="lg-btn lg-btn-subtle toast-action" data-toast-action>${esc(action.label)}</button>` : ''}`;
    if (action) $('[data-toast-action]', t).addEventListener('click', action.run, { once: true });
    t.classList.add('show');
    refreshGlass(t);
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.classList.remove('show'); t.replaceChildren(); }, action ? 8500 : 2600);
  }

  const pop = $('#popover');
  let popAnchor = null;
  function openPopover(anchor, html, { align = 'left', offset = 8, rectEl } = {}) {
    if (popAnchor === anchor && pop.classList.contains('open')) return closePopover();
    closePopover();
    pop.innerHTML = html;
    pop.classList.add('open');
    popAnchor = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    syncCaret();
    const r = (rectEl || anchor).getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = align === 'right' ? r.right - pw : r.left;
    const dockBar = anchor.closest?.('.hub-ai-dock-wrap')?.querySelector('#homeComposer');
    const preferUp = Boolean(dockBar);
    const upTopRef = dockBar ? dockBar.getBoundingClientRect().top : r.top;
    let top = preferUp ? Math.max(10, upTopRef - ph - 10) : r.bottom + offset;
    if (!preferUp && top + ph > innerHeight - 10) top = Math.max(10, r.top - ph - offset);
    left = Math.min(Math.max(10, left), innerWidth - pw - 10);
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    refreshGlass(pop);
    if (anchor.matches(':focus-visible')) $(menuControls, pop)?.focus();
  }
  function closePopover(restoreFocus = false) {
    if (popAnchor) {
      popAnchor.setAttribute('aria-expanded', 'false');
      if (restoreFocus && popAnchor.isConnected) popAnchor.focus();
    }
    pop.classList.remove('open');
    pop.replaceChildren();
    popAnchor = null;
    syncCaret();
  }
  function syncCaret() {
    const c = document.getElementById('newCaret');
    if (c) c.classList.toggle('open', popAnchor === c);
  }
  document.addEventListener('mousedown', (e) => {
    if (pop.classList.contains('open') && !pop.contains(e.target) && !(popAnchor && popAnchor.contains(e.target))) closePopover();
  });

  const menuControls = 'button:not(:disabled)';
  pop.addEventListener('keydown', (event) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const options = $$(menuControls, pop);
    if (!options.length) return;
    event.preventDefault();
    const index = options.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
      : (index + options.length + (event.key === 'ArrowDown' ? 1 : -1)) % options.length;
    options[next].focus();
  });

  /* ---------------- file creation ---------------- */
  const CREATE_ORDER = ['canvas', 'slides', 'sheets', 'paper', 'webpage', 'table'];
  const HOME_SHORTCUTS = [
    { type: 'canvas', label: 'Canvas' },
    { type: 'slides', label: 'Slides' },
    { type: 'sheets', label: 'Sheets' },
    { type: 'paper', label: 'Paper' },
    { type: 'table', label: 'Data tables' },
    { type: 'whiteboard', label: 'Whiteboards' },
    { type: 'video', label: 'Clips' },
  ];
  const homeToolLabel = (type) => HOME_SHORTCUTS.find((x) => x.type === type)?.label || TYPES[type]?.label || type;
  function createFile(type, name, options = {}, { open = true } = {}) {
    const label = TYPES[type]?.label || 'File';
    const { parts: [kind, id] } = parseHash();
    const container = kind === 'space' || kind === 'folder' ? findPinTarget({ kind, id }) : null;
    const f = {
      id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      name: name || `Untitled ${label}`, type, owner: 'S. Bixing', updated: 'Just now',
      location: container?.name || 'My files', container: container ? `${kind}:${id}` : null,
      mine: true, ...options,
    };
    catalog.unshift(f);
    created.unshift({ ...f, content: undefined, attachment: undefined });
    const ok = store.set('created', created) && saveFile(f);
    refreshFiles();
    if (open) {
      location.hash = '#/file/' + f.id;
      toast(ok ? `Created ${f.name}` : 'Storage limit reached');
    }
    if (!ok) failedSaves.add(f.id);
    return f;
  }

  function newMenuHtml() {
    const createItems = [
      ['canvas', 'Canvas'],
      ['slides', 'Slides'],
      ['sheets', 'Sheets'],
      ['paper', 'Paper'],
      ['table', 'Data table'],
      ['whiteboard', 'Whiteboards'],
      ['video', 'Clips'],
      ['webpage', 'Webpage'],
    ];
    return `<div class="new-menu-list">
      <div class="new-menu-group">
        ${menuAction('Upload file', 'data-upload="files"', kitIcon('doc', 17))}
        ${menuAction('Upload folder', 'data-upload="folder"', kitIcon('folder', 17))}
        ${menuAction('Add link', 'data-act="add-link"', kitIcon('link', 17))}
        ${menuAction('Import from', 'data-act="import-from"', kitIcon('arrow.up.to.line', 17))}
        ${menuAction('Migrate from Google Drive', 'data-act="migrate-drive"', kitIcon('globe', 17))}
      </div>
      <div class="new-menu-group">
        ${createItems.map(([type, label]) => menuAction(label, `data-create="${type}"`, fileIcon(type, 19))).join('')}
      </div>
      <div class="new-menu-group">
        ${menuAction('Folder', 'data-act="new-folder"', fileIcon('folder', 19))}
        ${menuAction('Shared folder', 'data-act="new-shared-folder"', fileIcon('space', 19))}
      </div>
      <div class="new-menu-group">
        ${menuAction('Start from template', 'data-template-picker', kitIcon('square.grid.2x2', 17))}
      </div>
    </div>`;
  }

  /* ---------------- pinned ---------------- */
  const findPinTarget = (p) => (p.kind === 'space' ? spaces : p.kind === 'file' ? files : folders).find((x) => x.id === p.id);
  const isPinned = (kind, id) => pinned.some((p) => p.kind === kind && p.id === id);
  function togglePin(kind, id) {
    if (isPinned(kind, id)) { pinned = pinned.filter((p) => !(p.kind === kind && p.id === id)); toast('Unpinned'); }
    else { pinned.push({ kind, id }); toast('Pinned'); }
    store.set('pinned', pinned);
    renderPinned();
    route();
  }
  function renderPinned() {
    const el = $('#pinnedList');
    if (!pinned.length) { el.innerHTML = '<span class="pin-empty">No pinned items</span>'; return; }
    el.innerHTML = pinned.map((p) => {
      const t = findPinTarget(p); if (!t) return '';
      const href = `#/${p.kind}/${t.id}`;
      const glyphType = p.kind === 'file' ? t.type : p.kind;
      const active = location.hash === href;
      return `<div class="pin-item${active ? ' active' : ''}" data-pin-href="${href}">
        <button type="button" class="nav-row pin-link" data-nav="${href}" title="${esc(t.name)}" ${active ? 'aria-current="page"' : ''}>
          ${fileIcon(glyphType, 20)}
          <span class="nav-label">${esc(t.name)}</span>
        </button>
        ${iconBtn('ellipsis', `More options for ${t.name}`, `aria-haspopup="true" aria-expanded="false" data-pin-menu="${p.kind}:${t.id}"`, 'pin-more', '', 17)}
      </div>`;
    }).join('');
  }

  /* ---------------- Seed Content & Normalization ---------------- */
  const BOARD_COLORS = ['yellow', 'blue', 'green', 'pink'];
  const SLIDE_THEMES = ['studio', 'midnight', 'ocean', 'warm', 'sage'];
  const SLIDE_LAYOUTS = ['cover', 'bullets', 'split', 'metrics', 'quote'];
  const noteText = (n) => (typeof n === 'string' ? n : (n?.text ?? ''));
  const noteColor = (n) => (typeof n === 'object' && n?.color && BOARD_COLORS.includes(n.color) ? n.color : 'yellow');

  const seedBody = {
    f1: 'Launch objective\nGive teams one place to create, find and reuse their work.\n\nMilestones\n• Validate navigation with users\n• Review onboarding and migration\n• Prepare the launch brief',
    f5: 'Positioning\nZoom Work brings creation and meeting follow-up into one workspace.\n\nAudience\nTeams that need to turn decisions into work without losing context.',
    f6: 'Interview themes\n• Teams return to recordings to verify decisions.\n• Search and file ownership are frequent concerns.\n• Templates help new teammates get started.',
    f7: 'Zoom Work 2027\nCreate, organize, and ship together from one calm studio.',
    f9: 'Design System Audit\n• Glass depth & concentric corner harmony\n• SF Symbols chrome paired with tactile 3D file icons\n• Light and Dark contrast calibration',
    f12: 'Brand Voice\nClear, calm, and direct. Let controls speak through motion and craft.',
    f14: 'Onboarding Checklist\n• Set up project space\n• Pin key folders\n• Review weekly sync notes',
    f18: 'Release Notes v6.4\n• Spatial Liquid Glass sidebar\n• Interactive waveform studio\n• Full-bleed Keynote presenter',
  };
  const seedCells = {
    A1: 'Channel', B1: 'Planned', C1: 'Actual', D1: 'Variance',
    A2: 'Events',  B2: '24000',   C2: '21500',  D2: '=B2-C2',
    A3: 'Content', B3: '12000',   C3: '10900',  D3: '=B3-C3',
    A4: 'Total',   B4: '=SUM(B2:B3)', C4: '=SUM(C2:C3)', D4: '=SUM(D2:D3)',
  };
  const seedNotes = {
    f3: [
      { id: 'n1', text: 'Finalize Q1 hero art & lighting', color: 'yellow', x: 72, y: 108 },
      { id: 'n2', text: 'Ship interactive audio waveform', color: 'blue', x: 344, y: 108 },
      { id: 'n3', text: 'Review EMEA launch checklist', color: 'green', x: 616, y: 108 },
    ],
    f13: [
      { id: 'n1', text: 'What went well: faster search latency', color: 'green', x: 72, y: 108 },
      { id: 'n2', text: 'Improve: onboarding empty states', color: 'pink', x: 344, y: 108 },
      { id: 'n3', text: 'Action: pair on Sheets formula bar', color: 'blue', x: 616, y: 108 },
    ],
  };
  const seedSlides = {
    f2: {
      theme: 'midnight',
      slides: [
        { layout: 'cover', title: 'Q1 2027 Roadmap Review', subtitle: 'Product focus, design craft, and key milestones', body: 'Product focus, design craft, and key milestones' },
        { layout: 'metrics', title: 'Quarter Targets', body: '', metrics: [{ label: 'Activation', value: '68%', delta: '+14%' }, { label: 'Weekly active', value: '4.2×', delta: 'QoQ' }, { label: 'Latency', value: '<80ms', delta: 'p95' }] },
        { layout: 'bullets', title: 'Key Initiatives', body: 'Full-screen immersive studios\nLive DeepSeek AI workflows\nReal spreadsheet formulas', bullets: ['Full-screen immersive studios', 'Live DeepSeek AI workflows', 'Real spreadsheet formulas'] },
      ],
    },
  };

  function colIndexToLetters(idx) {
    let s = '';
    let n = idx + 1;
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  let f7ShowcaseCache = null;
  function fileContent(file) {
    const defaults = {};
    if (seedBody[file.id]) defaults.body = seedBody[file.id];
    if (file.id === 'f7' && (!file.content || !file.content.html) && window.PiHarness?.buildShowcaseWebpage) {
      if (!f7ShowcaseCache) {
        try {
          f7ShowcaseCache = window.PiHarness.buildShowcaseWebpage({
            title: file.name || 'Launch Microsite',
            prompt: 'Zoom Work 2027 Launch Cinema — Three.js interactive spatial workspace showcase',
            archetype: 'cosmos',
            skillId: 'threejs-cinema',
          });
        } catch {}
      }
      if (f7ShowcaseCache) defaults.html = f7ShowcaseCache;
    }
    if (file.id === 'f4') defaults.cells = { ...seedCells };
    if (file.id === 'f8') defaults.cells = { A1: 'Issue', B1: 'Owner', C1: 'Priority', A2: 'Search rank', B2: 'Noah', C2: 'P1', A3: 'Export CSV', B3: 'Ava', C3: 'P2' };
    if (file.id === 'f11') defaults.cells = { A1: 'Role', B1: 'Stage', C1: 'Target', A2: 'Staff Eng', B2: 'Onsite', C2: 'Q1', A3: 'Product Des', B3: 'Offer', C3: 'Q1' };
    if (file.id === 'f17') defaults.cells = { A1: 'Objective', B1: 'Owner', C1: 'Progress', A2: 'Launch v27', B2: 'S. Bixing', C2: '82%', A3: 'Adoption', B3: 'Olivia', C3: '64%' };
    if (file.id === 'f19') defaults.cells = { A1: 'Tier', B1: 'Monthly', C1: 'Annual', D1: 'Savings', A2: 'Pro', B2: '15', C2: '149', D2: '=B2*12-C2', A3: 'Business', B3: '22', C3: '219', D3: '=B3*12-C3' };
    if (seedNotes[file.id]) defaults.notes = seedNotes[file.id].map((n) => ({ ...n }));
    if (seedSlides[file.id]) {
      defaults.theme = seedSlides[file.id].theme;
      defaults.slides = structuredClone(seedSlides[file.id].slides);
    } else if (file.type === 'slides') {
      defaults.theme = 'studio';
      defaults.slides = [
        { layout: 'cover', title: file.name, subtitle: file.id === 'f10' ? '2027 revenue targets & field plays' : file.id === 'f15' ? 'Market shifts and differentiation' : 'Overview', body: file.id === 'f10' ? '2027 revenue targets & field plays' : file.id === 'f15' ? 'Market shifts and differentiation' : 'Overview' },
      ];
    }
    const merged = { ...defaults, ...file.content };
    if (window.PiHarness?.normalizeContent && ['canvas', 'paper', 'notes', 'slides', 'webpage', 'sheets', 'table', 'whiteboard', 'diagram'].includes(file.type)) {
      const normalized = window.PiHarness.normalizeContent(file.type, merged, file.name);
      if (file.type === 'whiteboard' || file.type === 'diagram') {
        normalized.notes = (normalized.notes || []).map((n, i) => ({
          id: n.id || ('note_' + i),
          text: noteText(n),
          color: noteColor(n),
          x: Number.isFinite(Number(n.x)) ? Number(n.x) : 72 + (i % 4) * 268,
          y: Number.isFinite(Number(n.y)) ? Number(n.y) : 108 + Math.floor(i / 4) * 224,
        }));
      }
      return { ...merged, ...normalized };
    }
    return merged;
  }

  /* ---------------- Home surface ---------------- */
  let suggestIdx = 0;
  let selectedTool = null;
  const homeTemplates = [
    ['Executive keynote deck', 'slides', 'Sales', 'Tell a crisp product story with metrics and next steps.', 'assets/covers/cover-keynote.jpg'],
    ['Brand launch narrative', 'slides', 'Branding', 'Align creative direction, milestones, and launch rollout.', 'assets/covers/cover-peach.jpg'],
    ['Product requirements', 'canvas', 'Product', 'Structure goals, architecture trade-offs, and rollout gates in one living spec.', 'assets/covers/cover-document.jpg'],
    ['Design system review', 'canvas', 'Design', 'Capture visual direction, typography craft, and component critique.', 'assets/covers/cover-editorial.jpg'],
    ['FY27 financial model', 'sheets', 'Marketing', 'Model ARR growth, budget allocation, and live scenario variance formulas.', 'assets/covers/cover-metrics.jpg'],
    ['Interactive launch microsite', 'webpage', 'Product', 'Ship a responsive 3D spatial product showcase ready for live preview.', 'assets/covers/cover-spatial.jpg'],
    ['Research synthesis report', 'paper', 'Research', 'Distill interview insights, methodology, and executive recommendations.', 'assets/covers/cover-waves.jpg'],
    ['Sprint planning board', 'whiteboard', 'Design', 'Cluster priorities, map dependencies, and run focused team workshops.', 'assets/covers/cover-freeform.jpg'],
    ['Technical architecture RFC', 'paper', 'Engineering', 'Document system invariants, latency benchmarks, and migration plans.', 'assets/covers/cover-blueprint.jpg'],
  ];
  const templateKey = (template) => homeTemplates.indexOf(template) + 1;
  const HOME_VARIANTS = [
    ['default', 'Default', 'Balanced overview'],
    ['create', 'Create first', 'AI creation & templates'],
    ['hub', 'Files & meetings', 'Find files & meetings'],
  ];
  let homeVariant = ['default', 'create', 'hub'].includes(store.get('homeVariant', 'default')) ? store.get('homeVariant', 'default') : 'default';
  let createJumpFilter = 'all';
  let hubMeetingTab = 'all';
  let hubFileTab = 'all';
  let hubFileView = store.get('hubFileView', 'list');
  let hubFileQ = '';
  const CREATE_SKILL_LAUNCH = [
    { id: 'threejs-cinema', label: '3D Three.js Cinema', icon: 'globe' },
    { id: 'apple-launch-film', label: 'Apple Launch Film', icon: 'video' },
    { id: 'keynote-storyteller', label: 'Keynote Storyteller', icon: 'rectangle.split.2x1' },
    { id: 'staff-prd-architect', label: 'Staff PRD', icon: 'doc.richtext' },
  ];
  let homeTab = 'All';
  let homeRecentFilter = 'files';
  let homeLayout = store.get('homeLayout', 'grid');
  let promptDraft = store.get('promptDraft', '');
  let promptMode = 'create';
  let promptSources = [];
  let activeTemplate = null;
  let homeSkillId = null;
  let editorSkillId = null;
  let webCinemaMode = false;

  const WEBPAGE_SKILL_IDS = new Set(['threejs-cinema', 'apple-launch-film', 'webgl-shader-art', 'interactive-data-app']);
  const WEBPAGE_SUGGESTIONS = [
    '3D Three.js AI product launch film',
    'Interactive 10,000-particle cosmos',
    'Liquid metal hardware showcase',
    '3D topographic data simulator',
  ];

  const FALLBACK_PI_SKILLS = [
    { id: 'threejs-cinema', name: '3D Three.js Web Cinema', shortName: '3D Three.js Cinema', icon: 'globe', category: '3D Web & Interactive', docTypes: ['webpage'], description: 'Scroll-choreographed 10,000-particle WebGL scene with live mode HUD.', starterPrompts: ['3D Three.js AI product launch film', 'Interactive 10,000-particle cosmos', 'Spatial SaaS hero showcase'] },
    { id: 'apple-launch-film', name: 'Apple Product Launch Film', shortName: 'Launch Film', icon: 'video', category: '3D Web & Interactive', docTypes: ['webpage'], description: 'Obsidian spatial cinema with liquid-metal GLSL sculpture & finish switcher.', starterPrompts: ['Liquid metal hardware showcase', 'Next-gen spatial glasses launch page', 'Flagship studio monitor film'] },
    { id: 'webgl-shader-art', name: 'GLSL Shader & Particle Galaxy', shortName: 'GLSL Shader Art', icon: 'paintpalette', category: '3D Web & Interactive', docTypes: ['webpage'], description: 'Real-time GLSL aurora fluid shader and interactive pointer gravity veil.', starterPrompts: ['Interactive GLSL aurora galaxy', 'Design festival kinetic microsite', 'Audio-reactive shader canvas'] },
    { id: 'interactive-data-app', name: 'Interactive Data Simulator Web', shortName: 'Data Simulator', icon: 'cpu', category: '3D Web & Interactive', docTypes: ['webpage'], description: 'Live 3D topographic terrain, interactive sliders, and scenario calculator.', starterPrompts: ['3D topographic data simulator', 'Interactive ARR growth calculator', 'Cloud latency telemetry simulator'] },
    { id: 'staff-prd-architect', name: 'Staff PRD & Technical RFC', shortName: 'Staff PRD & RFC', icon: 'doc.richtext', category: 'Docs & Strategy', docTypes: ['canvas'], description: 'Metadata header, KPI bento cards, architecture trade-offs, and rollout gates.', starterPrompts: ['Staff PRD for real-time AI search', 'Technical RFC for offline sync engine', 'Q2 platform reliability blueprint'] },
    { id: 'editorial-longform', name: 'Executive Whitepaper & 6-Pager', shortName: 'Executive 6-Pager', icon: 'note.text', category: 'Docs & Strategy', docTypes: ['paper'], description: 'Executive abstract, thesis narrative, evidence table, and strategic recommendations.', starterPrompts: ['2027 AI workspace strategy 6-pager', 'Enterprise adoption whitepaper', 'Board memo on Q1 expansion'] },
    { id: 'systems-blueprint', name: 'Spatial Architecture & Mind-Map', shortName: 'Systems Blueprint', icon: 'scribble.variable', category: 'Docs & Strategy', docTypes: ['whiteboard'], description: 'Color-coded spatial sticky notes organized across 3 strategic lanes.', starterPrompts: ['Product launch war-room board', 'Distributed architecture mind-map', 'Q2 design critique cluster'] },
    { id: 'meeting-to-execution', name: 'Meeting → Action & Decision Pack', shortName: 'Meeting → Actions', icon: 'checklist', category: 'Docs & Strategy', docTypes: ['canvas', 'slides', 'sheets'], description: 'Extracts hard decisions, DRI owners, deadlines, and risk trackers.', starterPrompts: ['Turn Weekly Sync into DRI action plan', 'Extract Q1 roadmap decisions & risks', 'Build executive follow-up tracker'] },
    { id: 'keynote-storyteller', name: 'Apple Keynote Deck Architect', shortName: 'Keynote Deck', icon: 'rectangle.split.2x1', category: 'Slides & Finance', docTypes: ['slides'], description: '7–8 cohesive narrative slides with metrics, roadmap, and speaker notes.', starterPrompts: ['Series B investor keynote deck', 'Q1 2027 product launch keynote', 'Board strategy review deck'] },
    { id: 'cfo-financial-model', name: 'CFO 3-Scenario Financial Engine', shortName: 'CFO Financial Model', icon: 'chart.bar.xaxis', category: 'Slides & Finance', docTypes: ['sheets', 'table'], description: 'Multi-sheet workbook with live SUM/AVERAGE/variance formulas & assumptions.', starterPrompts: ['3-scenario SaaS ARR financial model', 'FY27 department budget & headcount', 'Unit economics & runway forecast'] },
    { id: 'apple-hig-polisher', name: 'Apple HIG UX & Copy Polisher', shortName: 'HIG Polisher', icon: 'wand.and.stars', category: 'Universal Polish', docTypes: ['all'], description: 'Strips clichés, sharpens hierarchy, contrast, and executive clarity.', starterPrompts: ['Polish tone to crisp executive clarity', 'Sharpen hierarchy & remove fluff', 'Tighten messaging for launch'] },
    { id: 'executive-bilingual', name: 'Executive Localization (ZH ↔ EN)', shortName: 'Bilingual ZH ↔ EN', icon: 'globe', category: 'Universal Polish', docTypes: ['all'], description: 'Native Silicon Valley and Greater China executive register translation.', starterPrompts: ['Localize into executive Chinese (ZH)', 'Translate to crisp Silicon Valley English', 'Create bilingual executive brief'] },
  ];

  const SKILL_CATEGORY_MAP = {
    'threejs-cinema': '3D Web & Interactive',
    'apple-launch-film': '3D Web & Interactive',
    'webgl-shader-art': '3D Web & Interactive',
    'interactive-data-app': '3D Web & Interactive',
    'staff-prd-architect': 'Docs & Strategy',
    'editorial-longform': 'Docs & Strategy',
    'systems-blueprint': 'Docs & Strategy',
    'meeting-to-execution': 'Docs & Strategy',
    'keynote-storyteller': 'Slides & Finance',
    'cfo-financial-model': 'Slides & Finance',
    'apple-hig-polisher': 'Universal Polish',
    'executive-bilingual': 'Universal Polish',
  };

  const SKILL_TINT_MAP = {
    '3D Web & Interactive': 'is-indigo',
    'Docs & Strategy': 'is-blue',
    'Slides & Finance': 'is-amber',
    'Universal Polish': 'is-purple',
  };

  function getAvailableSkills(docType = null) {
    const raw = window.PiHarness?.listSkills
      ? window.PiHarness.listSkills(docType ? { docType } : {})
      : FALLBACK_PI_SKILLS.filter((s) => !docType || s.docTypes.includes('all') || s.docTypes.includes(docType));
    const list = Array.isArray(raw) && raw.length ? raw : FALLBACK_PI_SKILLS;
    return list.map((s) => {
      const fb = FALLBACK_PI_SKILLS.find((x) => x.id === s.id) || {};
      return {
        ...fb,
        ...s,
        category: s.category && SKILL_TINT_MAP[s.category] ? s.category : (SKILL_CATEGORY_MAP[s.id] || fb.category || 'Universal Polish'),
        shortName: s.shortName || fb.shortName || s.name,
        icon: s.icon || fb.icon || 'slider.horizontal.3',
        starterPrompts: (Array.isArray(s.starterPrompts) && s.starterPrompts.length) ? s.starterPrompts : (fb.starterPrompts || []),
      };
    });
  }

  function getSkillById(id) {
    if (!id) return null;
    const raw = window.PiHarness?.getSkill?.(id) || FALLBACK_PI_SKILLS.find((s) => s.id === id);
    if (!raw) return null;
    const fb = FALLBACK_PI_SKILLS.find((x) => x.id === id) || {};
    return {
      ...fb,
      ...raw,
      shortName: raw.shortName || fb.shortName || raw.name,
      icon: raw.icon || fb.icon || 'slider.horizontal.3',
      starterPrompts: (Array.isArray(raw.starterPrompts) && raw.starterPrompts.length) ? raw.starterPrompts : (fb.starterPrompts || []),
    };
  }

  function skillPlaceholder(skill) {
    if (!skill) return '';
    if (WEBPAGE_SKILL_IDS.has(skill.id)) return 'Describe the 3D scene, product, or story to build with Three.js…';
    if (skill.id === 'cfo-financial-model') return 'Describe the scenarios, revenue drivers, or budget model to build…';
    if (skill.id === 'keynote-storyteller') return 'Describe the keynote story, audience, and key metrics to present…';
    if (skill.id === 'staff-prd-architect') return 'Describe the feature, problem statement, and architecture goals…';
    if (skill.id === 'editorial-longform') return 'Describe the strategic thesis, audience, and core recommendation…';
    if (skill.id === 'systems-blueprint') return 'Describe the system, workflow, or workshop clusters to map…';
    return `Describe what to build with ${skill.shortName || skill.name}…`;
  }

  let skillPickerCallback = null;
  function openSkillPickerPopover(anchorEl, { docType = null, activeSkillId = null, onSelect, align = 'left' } = {}) {
    if (!anchorEl) return;
    const skills = getAvailableSkills(docType);
    skillPickerCallback = onSelect || null;
    const groupOrder = ['3D Web & Interactive', 'Docs & Strategy', 'Slides & Finance', 'Universal Polish'];
    const grouped = !docType;

    const renderRow = (sk) => {
      const tint = SKILL_TINT_MAP[sk.category] || 'is-blue';
      const active = sk.id === activeSkillId;
      return `<button type="button" class="skill-pick-row${active ? ' is-active' : ''}" data-pick-skill="${esc(sk.id)}">
        <span class="skill-pick-ic ${tint}">${kitIcon(sk.icon || 'slider.horizontal.3', 16)}</span>
        <span class="skill-pick-copy">
          <span class="skill-pick-name">${esc(sk.name)}</span>
          <span class="skill-pick-desc">${esc(sk.description || '')}</span>
        </span>
        ${active ? `<span class="skill-pick-chk">${kitIcon('checkmark', 14, 'tint-canvas')}</span>` : ''}
      </button>`;
    };

    let bodyHtml = '';
    if (grouped) {
      groupOrder.forEach((cat) => {
        const items = skills.filter((s) => s.category === cat);
        if (!items.length) return;
        bodyHtml += `<div class="skill-pick-group"><div class="skill-pick-head">${esc(cat)}</div>${items.map(renderRow).join('')}</div>`;
      });
    } else {
      bodyHtml = `<div class="skill-pick-group"><div class="skill-pick-head">Skills for ${esc(TYPES[docType]?.label || 'document')}</div>${skills.map(renderRow).join('')}</div>`;
    }

    const html = `<div class="skill-picker-pop">
      <div class="skill-pick-top">
        <span class="skill-pick-title">${kitIcon('slider.horizontal.3', 13, 'tint-ai')}<span>AI Skills</span></span>
        ${activeSkillId ? `<button type="button" class="skill-pick-clear" data-pick-skill="">Clear</button>` : '<span class="skill-pick-hint">Type / anytime</span>'}
      </div>
      <div class="skill-pick-list">${bodyHtml}</div>
    </div>`;
    openPopover(anchorEl, html, { align, offset: 8 });
  }

  function aiBrandIcon(id, size = 16) {
    if (id === 'deepseek' || id === 'deepseek-chat' || id === 'deepseek-reasoner') {
      return `<svg class="ai-brand-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.4 7.4c-1.7.2-3.1 1-4.1 2.1-1.3-1.9-3.6-3-6.2-2.6-3.4.5-6 3.5-6.1 7-.1 3.7 2.9 6.7 6.6 6.7 2.9 0 5.4-1.8 6.3-4.4 1.2-.2 2.4-.9 3.1-2-1.1.1-2-.2-2.6-.7.9-1.1 1.7-2.6 1.8-4.2.5-.5 1-1.1 1.2-1.9Z" fill="currentColor" opacity=".18"/><path d="M19.8 7.6c-1.5.2-2.8.9-3.7 2-1.3-1.7-3.4-2.6-5.7-2.3-3 .4-5.3 3-5.4 6-.1 3.3 2.6 6 5.9 6 2.7 0 5-1.7 5.7-4.2 1-.2 2-.8 2.6-1.7-.9.1-1.7-.2-2.2-.6.8-1 1.4-2.3 1.5-3.7.5-.4 1-.9 1.3-1.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="11.5" cy="12.5" r="1.2" fill="currentColor"/></svg>`;
    }
    if (id === 'claude-opus') {
      return `<svg class="ai-brand-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14.3 4.5h-2.5L6 19.5h2.4l1.3-3.5h5.6l1.3 3.5H19L14.3 4.5Zm-3.8 9.4 2-5.4 2 5.4h-4Z" fill="currentColor"/></svg>`;
    }
    if (id === 'gpt-5.4') {
      return `<svg class="ai-brand-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.5a4.5 4.5 0 0 1 4.1 2.6 4.5 4.5 0 0 1 3.7 6.4 4.5 4.5 0 0 1-1.6 6.2 4.5 4.5 0 0 1-6.2 1.8 4.5 4.5 0 0 1-6.2-1.8 4.5 4.5 0 0 1-1.6-6.2A4.5 4.5 0 0 1 7.9 6.1 4.5 4.5 0 0 1 12 3.5Z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.8" stroke="currentColor" stroke-width="1.5"/></svg>`;
    }
    if (id === 'gemini-2.5-pro') {
      return `<svg class="ai-brand-svg" width="${size}" height="${size}" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18Z"/><path fill="#FBBC05" d="M3.97 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3.01-2.33Z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"/></svg>`;
    }
    return kitIcon('cpu', size);
  }

  const MODEL_OPTIONS = [
    { id: 'auto', label: 'Auto', sub: 'Best for task', icon: 'auto' },
    { id: 'deepseek-chat', label: 'DeepSeek Chat', sub: 'Fast creation', icon: 'deepseek' },
    { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner', sub: 'Deep thinking', icon: 'deepseek' },
    { id: 'claude-opus', label: 'Claude Opus 4.6', sub: 'Writing & code', icon: 'claude-opus' },
    { id: 'gpt-5.4', label: 'GPT-5.4', sub: 'All-round', icon: 'gpt-5.4' },
    { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', sub: 'Long context', icon: 'gemini-2.5-pro' },
  ];
  let selectedModel = store.get('selectedModel', 'auto');
  const currentModelObj = () => MODEL_OPTIONS.find((m) => m.id === selectedModel) || MODEL_OPTIONS[0];

  const WHITEBOARD_SUGGESTIONS = [
    'Product architecture mind-map',
    'Sprint retrospective board',
    'Q2 launch brainstorm clusters',
    'Customer journey flow',
  ];
  const CLIPS_SUGGESTIONS = [
    '90-second product demo clip script',
    'Weekly team async update clip',
    'Onboarding walkthrough outline',
    'Executive launch recap clip',
  ];

  function homeContextChipsHtml() {
    const isAsk = promptMode === 'ask';
    const parts = [];
    if (!isAsk && selectedTool) parts.push(`<button type="button" class="context-chip product-chip" data-clear-tool aria-label="Remove ${esc(homeToolLabel(selectedTool))}">${fileIcon(selectedTool, 16)}<span>${esc(homeToolLabel(selectedTool))}</span>${kitIcon('xmark', 12)}</button>`);
    if (homeSkillId) {
      const sk = getSkillById(homeSkillId);
      if (sk) parts.push(`<button type="button" class="context-chip skill-chip" data-clear-home-skill aria-label="Remove skill ${esc(sk.shortName)}">${kitIcon('slider.horizontal.3', 13, 'tint-ai')}<span>${esc(sk.shortName)}</span>${kitIcon('xmark', 12)}</button>`);
    }
    if (activeTemplate) parts.push(`<button type="button" class="context-chip" data-remove-template aria-label="Remove template">${fileIcon(activeTemplate[1], 16)}<span>${esc(activeTemplate[0])}</span>${kitIcon('xmark', 12)}</button>`);
    promptSources.forEach((x, i) => parts.push(`<button type="button" class="context-chip" data-remove-source="${i}" aria-label="Remove ${esc(x.title)}">${fileIcon(x.type || 'canvas', 16)}<span>${esc(x.title)}</span>${kitIcon('xmark', 12)}</button>`));
    return parts.join('');
  }

  const HOME_PROMPT_STARTERS = [
    [
      { icon: 'sparkles', label: 'Recap Weekly Sync' },
      { icon: 'rectangle.split.2x1', label: 'Q1 strategy deck' },
      { icon: 'chart.bar.xaxis', label: 'FY27 budget model' },
      { icon: 'globe', label: '3D product page' },
    ],
    [
      { icon: 'doc.richtext', label: 'Staff PRD from call' },
      { icon: 'checklist', label: 'Extract action items' },
      { icon: 'scribble.variable', label: 'Q2 brainstorm board' },
      { icon: 'video', label: '90s launch clip' },
    ],
    [
      { icon: 'note.text', label: 'Executive 6-pager' },
      { icon: 'chart.bar.xaxis', label: 'Quarterly KPI sheet' },
      { icon: 'rectangle.split.2x1', label: 'Board review deck' },
      { icon: 'sparkles', label: 'Q1 roadmap risks' },
    ],
  ];

  function homeSuggestionsHtml() {
    const isAsk = promptMode === 'ask';
    const activeSkill = homeSkillId ? getSkillById(homeSkillId) : null;
    if (!isAsk && activeSkill && activeSkill.starterPrompts?.length) {
      return activeSkill.starterPrompts.slice(0, 4).map((label) => `<button type="button" class="suggest-chip is-skill-starter" data-suggest="${esc(label)}" data-suggest-direct="1">${kitIcon('sparkles', 12, 'tint-ai')}<span>${esc(label)}</span></button>`).join('');
    }
    if (!isAsk && selectedTool === 'webpage') {
      return WEBPAGE_SUGGESTIONS.map((label) => `<button type="button" class="suggest-chip is-web-starter" data-suggest="${esc(label)}" data-suggest-direct="1">${kitIcon('globe', 12, 'tint-ai')}<span>${esc(label)}</span></button>`).join('');
    }
    if (!isAsk && selectedTool === 'whiteboard') {
      return WHITEBOARD_SUGGESTIONS.map((label) => `<button type="button" class="suggest-chip is-web-starter" data-suggest="${esc(label)}" data-suggest-direct="1">${kitIcon('scribble.variable', 12, 'tint-ai')}<span>${esc(label)}</span></button>`).join('');
    }
    if (!isAsk && selectedTool === 'video') {
      return CLIPS_SUGGESTIONS.map((label) => `<button type="button" class="suggest-chip is-web-starter" data-suggest="${esc(label)}" data-suggest-direct="1">${kitIcon('video', 12, 'tint-ai')}<span>${esc(label)}</span></button>`).join('');
    }
    if (isAsk) {
      const items = ['Find the launch plan', 'Summarize the weekly sync', 'What is in the marketing budget?'];
      return items.map((label) => `<button type="button" class="suggest-chip" data-suggest="${esc(label)}">${esc(label)}</button>`).join('')
        + `<button type="button" class="suggest-chip suggest-util" data-chat-history>${kitIcon('clock.arrow.circlepath', 14, 'tint-ai')}<span>History</span></button>`;
    }
    const set = HOME_PROMPT_STARTERS[suggestIdx % HOME_PROMPT_STARTERS.length];
    return set.map(({ icon, label }) => `<button type="button" class="suggest-chip has-ic" data-suggest="${esc(label)}">${kitIcon(icon, 12)}<span>${esc(label)}</span></button>`).join('')
      + iconBtn('arrow.clockwise', 'More ideas', 'id="refreshSuggest"', 'suggest-refresh', '', 15);
  }

  function homeTemplateCardHtml(template) {
    const [title, type, topic, , thumb] = template;
    return `<button type="button" class="template-card" data-template="${templateKey(template)}" aria-label="${esc(title)}">
      <span class="template-thumb">
        <img src="${thumb}" alt="" draggable="false" />
      </span>
      <span class="template-caption">
        <span class="template-title-row">
          ${fileIcon(type, 18)}
          <span class="template-title">${esc(title)}</span>
        </span>
        <span class="template-meta-swap">
          <span class="template-topic-tag">${esc(topic)}</span>
          <span class="template-use-cue" aria-hidden="true">Use ${kitIcon('chevron.right', 11)}</span>
        </span>
      </span>
    </button>`;
  }

  function homeShelfGridHtml() {
    const base = (homeVariant === 'create' && homeTab === 'All')
      ? homeTemplates.slice(2, 8)
      : (homeTab === 'All' ? homeTemplates.slice(0, 6) : homeTemplates);
    const templates = base.filter(([, , topic]) => homeTab === 'All' || homeTab === topic);
    return templates.map(homeTemplateCardHtml).join('');
  }

  // Targeted in-place updates for Home so toggling pills/modes/tabs NEVER destroys #view or flashes!
  function syncHomeUI() {
    if (!$('#homeComposer', view)) { route(); return; }
    const isAsk = promptMode === 'ask';
    const chipsHost = $('#homeContextChips', view);
    if (chipsHost) {
      const html = homeContextChipsHtml();
      chipsHost.innerHTML = html;
      chipsHost.hidden = !html;
    }
    const pi = $('#promptInput', view);
    if (pi) {
      const sk = homeSkillId ? getSkillById(homeSkillId) : null;
      pi.placeholder = sk
        ? skillPlaceholder(sk)
        : (selectedTool === 'webpage'
          ? 'Describe the 3D scene, product, or interactive page to build…'
          : (homeVariant === 'hub'
            ? 'Ask AI to find a file, recap a meeting, or create…'
            : (isAsk ? 'Ask your workspace…' : 'Ask anything, describe what to create, or type / for skills…')));
      pi.setAttribute('aria-label', isAsk ? 'Ask your workspace' : 'Create');
    }
    const skBtn = $('#homeSkillsBtn', view);
    if (skBtn) skBtn.classList.toggle('is-active', Boolean(homeSkillId));
    $$('[data-launch-skill]', view).forEach((b) => {
      const on = b.dataset.launchSkill === homeSkillId;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const modeSeg = $('.mode-seg', view);
    if (modeSeg) {
      $$('[data-mode]', modeSeg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === promptMode)));
      const askIcon = $('[data-mode="ask"] zk-icon', modeSeg);
      if (askIcon) askIcon.classList.toggle('tint-ai', isAsk);
      window.LiquidGlass?.syncSegmented?.(modeSeg);
    }
    $$('.creation-type[data-tool]', view).forEach((b) => {
      b.setAttribute('aria-pressed', String(selectedTool === b.dataset.tool && !isAsk));
    });
    const sug = $('#homeSuggestions', view);
    if (sug) sug.innerHTML = homeSuggestionsHtml();
    const modelBtn = $('#modelPickerBtn', view);
    if (modelBtn) {
      const m = currentModelObj();
      const lbl = $('.model-picker-label', modelBtn);
      if (lbl) lbl.textContent = m.label;
    }
  }

  function homeRecentsMoreHref() {
    const f = (!aiEnabled && homeRecentFilter === 'summaries') ? 'files' : homeRecentFilter;
    if (f === 'recordings') return '#/meetings?tab=recordings';
    if (f === 'summaries') return '#/meetings?tab=summaries';
    return '#/files?tab=recent';
  }

  function recentFileWellHtml(f) {
    const c = fileContent(f) || {};
    if (f.type === 'slides') {
      const s0 = (c.slides && c.slides[0]) || { title: f.name, body: 'Key milestones & narrative arc' };
      const sub = String(s0.body || '').split('\n').filter(Boolean)[0] || f.location;
      return `<div class="rw-stage rw-slide-stage">
        <div class="rw-slide">
          <span class="rw-slide-bar"></span>
          <div class="rw-slide-title">${esc(s0.title || f.name)}</div>
          <div class="rw-slide-sub">${esc(sub)}</div>
        </div>
      </div>`;
    }
    if (f.type === 'sheets' || f.type === 'table') {
      let rows = [['Item', 'Q1', 'Q2'], ['Core', '$420K', '$510K'], ['Growth', '$180K', '$240K'], ['Total', '$600K', '$750K']];
      if (Array.isArray(c.cells) && c.cells.length) {
        rows = c.cells.slice(0, 4);
      } else if (c.cells && typeof c.cells === 'object' && Object.keys(c.cells).length) {
        const evalMap = window.PiHarness?.evalSheet ? window.PiHarness.evalSheet(c.cells) : {};
        rows = [1, 2, 3, 4].map((r) => ['A', 'B', 'C'].map((col) => evalMap[col + r]?.display ?? c.cells[col + r] ?? ''));
      }
      return `<div class="rw-stage">
        <div class="rw-sheet">
          ${rows.map((r, idx) => `<div class="rw-sheet-row${idx === 0 ? ' is-head' : ''}">${r.slice(0, 3).map((v) => `<span>${esc(String(v ?? ''))}</span>`).join('')}</div>`).join('')}
        </div>
      </div>`;
    }
    if (f.type === 'whiteboard' || f.type === 'diagram') {
      const notes = (c.notes && c.notes.length) ? c.notes.slice(0, 3) : [{ text: 'Q2 priorities', color: 'sun' }, { text: 'Launch sync', color: 'sky' }];
      return `<div class="rw-stage rw-board">
        ${notes.map((n, i) => `<div class="rw-sticky is-${i % 3}">${esc(String(n.text || '').slice(0, 34))}</div>`).join('')}
      </div>`;
    }
    if (f.type === 'webpage') {
      return `<div class="rw-stage">
        <div class="rw-web">
          <div class="rw-web-bar">${kitIcon('globe', 9)}<em>zoom.work/${esc(f.id)}</em></div>
          <div class="rw-web-hero"><img src="assets/covers/cover-spatial.jpg" alt="" draggable="false" /></div>
        </div>
      </div>`;
    }
    // Canvas / Paper default porcelain micro-sheet
    const lines = String(c.body || '').replace(/^#+\s*/gm, '').split('\n').map((s) => s.trim()).filter(Boolean);
    const l1 = lines[0] || 'Executive summary and key launch milestones.';
    const l2 = lines[1] || 'Owner sign-offs, metrics, and rollout schedule.';
    return `<div class="rw-stage">
      <div class="rw-doc">
        <div class="rw-doc-title">${esc(f.name)}</div>
        <span class="rw-doc-rule"></span>
        <div class="rw-doc-line">${esc(l1)}</div>
        <div class="rw-doc-line is-muted">${esc(l2)}</div>
      </div>
    </div>`;
  }

  function homeRecentsCardsHtml() {
    if (!aiEnabled && homeRecentFilter === 'summaries') homeRecentFilter = 'files';
    if (homeRecentFilter === 'recordings') {
      const list = meetings.filter((m) => m.assets.some((a) => a[0] === 'video')).slice(0, 3);
      return list.map((m) => {
        const recIdx = Math.max(0, m.assets.findIndex((a) => a[0] === 'video'));
        const dur = m.assets[recIdx]?.[2] || '42:18';
        const cover = MEETING_COVERS[m.id] || 'assets/covers/cover-midnight.jpg';
        return `<button type="button" class="recent-artifact-card" data-nav="#/meeting/${m.id}/${recIdx}">
          <span class="recent-well rw-recording">
            <img class="rw-rec-cover" src="${esc(cover)}" alt="" draggable="false" />
            <span class="rw-rec-scrim"></span>
            <span class="rw-rec-play">${kitIcon('play.fill', 13)}</span>
            <span class="rw-rec-dur">${esc(dur)}</span>
          </span>
          <span class="recent-cap">
            <span class="recent-cap-top">
              ${fileIcon('video', 18)}
              <span class="recent-cap-title">${esc(m.title)}</span>
            </span>
            <span class="recent-cap-sub"><span>${esc(m.date)} · ${esc(m.host)}</span><span class="recent-cap-chev" aria-hidden="true">${kitIcon('chevron.right', 11)}</span></span>
          </span>
        </button>`;
      }).join('');
    }
    if (homeRecentFilter === 'summaries') {
      const list = meetings.filter((m) => m.assets.some(isSummary)).slice(0, 3);
      return list.map((m) => {
        const sumIdx = Math.max(0, m.assets.findIndex(isSummary));
        const takeaway = (meetingNotes[m.id] && meetingNotes[m.id][0]) || 'Key decisions and follow-up actions captured.';
        const todos = (MEETING_ACTION_ITEMS[m.id] || []).slice(0, 2);
        const sub = todos.length ? `${(MEETING_ACTION_ITEMS[m.id] || []).length} action items · ${m.host}` : m.host;
        return `<button type="button" class="recent-artifact-card" data-nav="#/meeting/${m.id}/${sumIdx}">
          <span class="recent-well">
            <span class="rw-stage">
              <span class="rw-summary">
                <span class="rw-sum-kicker">${kitIcon('sparkles', 10, 'tint-ai')}<span>AI summary</span></span>
                <span class="rw-sum-text">${esc(takeaway)}</span>
                <span class="rw-sum-checks">${todos.map((td) => `<span class="rw-sum-chk"><i class="rw-chk-box"></i><span>${esc(td.owner)} — ${esc(td.text)}</span></span>`).join('')}</span>
              </span>
            </span>
          </span>
          <span class="recent-cap">
            <span class="recent-cap-top">
              <span class="recent-cap-ai-ic">${kitIcon('sparkles', 13, 'tint-ai')}</span>
              <span class="recent-cap-title">${esc(m.title)}</span>
            </span>
            <span class="recent-cap-sub"><span>${esc(sub)}</span><span class="recent-cap-chev" aria-hidden="true">${kitIcon('chevron.right', 11)}</span></span>
          </span>
        </button>`;
      }).join('');
    }
    return files.slice(0, 3).map((f) => `<button type="button" class="recent-artifact-card" data-nav="#/file/${f.id}">
      <span class="recent-well">${recentFileWellHtml(f)}</span>
      <span class="recent-cap">
        <span class="recent-cap-top">
          ${fileIcon(f.type, 18)}
          <span class="recent-cap-title">${esc(f.name)}</span>
        </span>
        <span class="recent-cap-sub"><span>${esc(f.location)} · ${esc(f.updated)}</span><span class="recent-cap-chev" aria-hidden="true">${kitIcon('chevron.right', 11)}</span></span>
      </span>
    </button>`).join('');
  }

  function syncHomeRecentsUI() {
    if (!aiEnabled && homeRecentFilter === 'summaries') homeRecentFilter = 'files';
    const row = $('#homeRecentsRow', view);
    if (!row) { route(); return; }
    row.innerHTML = homeRecentsCardsHtml();
    $$('[data-home-recent]', view).forEach((b) => {
      const on = b.dataset.homeRecent === homeRecentFilter;
      b.setAttribute('aria-selected', String(on));
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-active', on);
    });
    window.LiquidGlass?.syncSegmented?.($('.home-recents-seg', view));
    const more = $('#homeRecentsMore', view);
    if (more) {
      const href = homeRecentsMoreHref();
      more.setAttribute('href', href);
      more.dataset.nav = href;
    }
  }

  function syncHomeShelfUI() {
    const grid = $('#homeShelfGrid', view);
    if (!grid) { route(); return; }
    grid.className = `shelf-grid ${homeLayout}`;
    grid.innerHTML = homeShelfGridHtml();
    $$('[data-home-tab]', view).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.homeTab === homeTab)));
    $$('[data-home-layout]', view).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.homeLayout === homeLayout)));
    const more = $('.shelf-more-link', view);
    if (more) {
      more.dataset.nav = homeTab === 'Recent' ? '#/files' : '#/explore?cat=templates';
      const span = $('span', more);
      if (span) span.textContent = homeTab === 'Recent' ? 'Drive' : 'Explore';
    }
    window.LiquidGlass?.syncSegmented?.($('.home-shelf-head .apple-seg-tabs', view));
    window.LiquidGlass?.syncSegmented?.($('.shelf-layout', view));
    refreshGlass(grid);
  }

  function createJumpMoreHref() {
    const f = (!aiEnabled && createJumpFilter === 'summaries') ? 'all' : createJumpFilter;
    if (f === 'recordings') return '#/meetings?tab=recordings';
    if (f === 'summaries') return '#/meetings?tab=summaries';
    return '#/files?tab=recent';
  }

  function createJumpCardsHtml() {
    if (!aiEnabled && createJumpFilter === 'summaries') createJumpFilter = 'all';
    const meetRow = (m) => {
      const recIdx = Math.max(0, m.assets.findIndex((a) => a[0] === 'video'));
      const sumIdx = m.assets.findIndex(isSummary);
      const dur = m.assets[recIdx]?.[2] ? durationShort(m.assets[recIdx][2]) : '';
      return `<article class="cjump-row" data-row-nav="#/meeting/${m.id}/${recIdx}">
        <span class="cjump-ic">${fileIcon('video', 24)}</span>
        <div class="cjump-info">
          <button type="button" class="file-title-link cjump-title" data-nav="#/meeting/${m.id}/${recIdx}">${esc(m.title)}</button>
          <span class="cjump-meta">${esc(m.date)}${dur ? ` · ${esc(dur)}` : ''}</span>
        </div>
        <div class="cjump-hover-acts">
          ${aiEnabled && sumIdx >= 0 ? `<button type="button" class="cjump-link" data-nav="#/meeting/${m.id}/${sumIdx}">Summary</button>` : ''}
          <button type="button" class="cjump-link" data-nav="#/meeting/${m.id}/${recIdx}">Play</button>
          <button type="button" class="cjump-ic-act" data-meeting-draft="${m.id}" data-meeting-part="${sumIdx >= 0 ? sumIdx : recIdx}" aria-label="Turn into doc" title="Turn into doc">${kitIcon('doc.richtext', 13)}</button>
        </div>
        <span class="cjump-chev" aria-hidden="true">${kitIcon('chevron.right', 12)}</span>
      </article>`;
    };
    const sumRow = (m) => {
      const sumIdx = Math.max(0, m.assets.findIndex(isSummary));
      const todos = MEETING_ACTION_ITEMS[m.id] || [];
      return `<article class="cjump-row" data-row-nav="#/meeting/${m.id}/${sumIdx}">
        <span class="cjump-ic is-summary">${kitIcon('sparkles', 16, 'tint-ai')}</span>
        <div class="cjump-info">
          <button type="button" class="file-title-link cjump-title" data-nav="#/meeting/${m.id}/${sumIdx}">${esc(m.title)}</button>
          <span class="cjump-meta">${esc(m.date)} · ${todos.length ? `${todos.length} action items` : esc(m.host)}</span>
        </div>
        <div class="cjump-hover-acts">
          <button type="button" class="cjump-link" data-nav="#/meeting/${m.id}/${sumIdx}">Open</button>
        </div>
        <span class="cjump-chev" aria-hidden="true">${kitIcon('chevron.right', 12)}</span>
      </article>`;
    };
    const fileRow = (f) => `<article class="cjump-row" data-row-nav="#/file/${f.id}">
      <span class="cjump-ic">${fileIcon(f.type, 24)}</span>
      <div class="cjump-info">
        <button type="button" class="file-title-link cjump-title" data-nav="#/file/${f.id}">${esc(f.name)}</button>
        <span class="cjump-meta">${esc(f.location)} · ${esc(f.updated)}</span>
      </div>
      <span class="cjump-chev" aria-hidden="true">${kitIcon('chevron.right', 12)}</span>
    </article>`;

    if (createJumpFilter === 'recordings') {
      const list = meetings.filter((m) => m.assets.some((a) => a[0] === 'video')).slice(0, 4);
      return `<div class="cjump-col">${list.slice(0, 2).map(meetRow).join('')}</div><div class="cjump-col">${list.slice(2, 4).map(meetRow).join('')}</div>`;
    }
    if (createJumpFilter === 'summaries') {
      const list = meetings.filter((m) => m.assets.some(isSummary)).slice(0, 4);
      return `<div class="cjump-col">${list.slice(0, 2).map(sumRow).join('')}</div><div class="cjump-col">${list.slice(2, 4).map(sumRow).join('')}</div>`;
    }
    if (createJumpFilter === 'files') {
      const list = files.slice(0, 4);
      return `<div class="cjump-col">${list.slice(0, 2).map(fileRow).join('')}</div><div class="cjump-col">${list.slice(2, 4).map(fileRow).join('')}</div>`;
    }
    // 'all': Left col 2 Recent Meetings, Right col 2 Recent Files
    return `<div class="cjump-col">${meetings.slice(0, 2).map(meetRow).join('')}</div><div class="cjump-col">${files.slice(0, 2).map(fileRow).join('')}</div>`;
  }

  function syncCreateJumpUI() {
    if (!aiEnabled && createJumpFilter === 'summaries') createJumpFilter = 'all';
    const row = $('#createJumpRow', view);
    if (!row) { route(); return; }
    row.innerHTML = createJumpCardsHtml();
    $$('[data-create-jump]', view).forEach((b) => {
      const on = b.dataset.createJump === createJumpFilter;
      b.setAttribute('aria-selected', String(on));
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-active', on);
    });
    window.LiquidGlass?.syncSegmented?.($('.create-jump-seg', view));
    const more = $('#createJumpMore', view);
    if (more) {
      const href = createJumpMoreHref();
      more.setAttribute('href', href);
      more.dataset.nav = href;
    }
  }

  function pageHomeCreateFirst() {
    const activeSkill = homeSkillId ? getSkillById(homeSkillId) : null;
    const placeholder = activeSkill
      ? skillPlaceholder(activeSkill)
      : (selectedTool === 'webpage'
        ? 'Describe the 3D scene, product, or interactive page to build…'
        : 'Ask anything, type / for skills, or @ to add context…');
    const shelfTabs = ['All', 'Marketing', 'Sales', 'Design', 'Product', 'Branding', 'Research', 'Engineering'];
    if (homeTab === 'Recent') homeTab = 'All';
    const chipsHtml = homeContextChipsHtml();
    const m = currentModelObj();
    const featuredPair = [homeTemplates[0], homeTemplates[1]];
    const jumpTabs = aiEnabled
      ? [['all', 'All'], ['recordings', 'Recordings'], ['summaries', 'Summaries'], ['files', 'Files']]
      : [['all', 'All'], ['recordings', 'Recordings'], ['files', 'Files']];
    const activeJump = (!aiEnabled && createJumpFilter === 'summaries') ? 'all' : createJumpFilter;

    return `<div class="home home-v-create${aiEnabled ? '' : ' is-ai-off'}">
      <div class="create-hero">
        <h1 class="create-title create-v-title">${aiEnabled ? 'Turn ideas into finished work' : 'What will you create today?'}</h1>
      </div>

      <div class="shortcuts" aria-label="Creation tools">
        ${HOME_SHORTCUTS.map(({ type, label }) => `<button type="button" class="type-pill creation-type" aria-pressed="${aiEnabled && selectedTool === type}" data-tool="${type}">${fileIcon(type, 20)}<span>${esc(label)}</span></button>`).join('')}
      </div>

      ${aiEnabled ? `<div class="prompt create-v-composer" id="homeComposer" data-glass="composer">
        <div class="prompt-context" id="homeContextChips"${chipsHtml ? '' : ' hidden'}>${chipsHtml}</div>
        <textarea id="promptInput" class="composer-textarea" rows="3" aria-label="Create" placeholder="${esc(placeholder)}">${esc(promptDraft)}</textarea>
        <div class="prompt-bar">
          <div class="prompt-left">
            <button type="button" class="composer-icon-btn composer-plus-btn" id="attachBtn" aria-label="Add context" aria-haspopup="true" aria-expanded="false" title="Add files, meetings, or wikis (@)">${kitIcon('plus', 16)}</button>
            <button type="button" class="composer-ghost-btn" data-template-picker aria-label="Templates" title="Browse templates">${kitIcon('square.grid.2x2', 14)}<span>Templates</span></button>
            <button type="button" class="composer-skill-btn${homeSkillId ? ' is-active' : ''}" id="homeSkillsBtn" data-home-skills aria-haspopup="true" aria-expanded="false" title="AI Skills (type /)">${kitIcon('sparkles', 13.5)}<span>Skills</span></button>
          </div>
          <div class="prompt-right">
            <button type="button" class="model-picker-btn" id="modelPickerBtn" data-model-picker aria-haspopup="true" aria-expanded="false" title="Select AI model">
              <span class="model-picker-label">${esc(m.label)}</span>
              ${kitIcon('chevron.down', 12)}
            </button>
            <button type="button" id="sendBtn" class="composer-send-circle" aria-label="Create" title="Create"${promptDraft.trim() ? '' : ' disabled'}>${kitIcon('arrow.up', 16)}</button>
          </div>
        </div>
      </div>

      <div class="create-skill-dock" aria-label="Featured skills">
        ${CREATE_SKILL_LAUNCH.map((sk) => `<button type="button" class="create-skill-pill${homeSkillId === sk.id ? ' is-active' : ''}" data-launch-skill="${sk.id}" aria-pressed="${homeSkillId === sk.id}">${kitIcon(sk.icon, 13)}<span>${esc(sk.label)}</span></button>`).join('')}
      </div>` : ''}

      <section class="create-templates-sec" aria-label="Featured templates">
        <div class="section-title">
          <h2 class="section-heading">Featured templates</h2>
          <button type="button" class="apple-link" data-nav="#/explore?cat=templates"><span>Explore all</span>${kitIcon('chevron.right', 13)}</button>
        </div>

        <div class="create-editorial-pair">
          ${featuredPair.map((tpl) => `<article class="create-ed-card" data-template="${templateKey(tpl)}">
            <div class="create-ed-frame">
              <img src="${tpl[4]}" alt="" draggable="false" />
            </div>
            <div class="create-ed-foot">
              <div class="create-ed-copy">
                <h3 class="create-ed-title">${fileIcon(tpl[1], 18)}<span>${esc(tpl[0])}</span></h3>
                <p class="create-ed-desc">${esc(tpl[3])}</p>
                <span class="create-ed-meta">${esc(tpl[2])} · ${esc(TYPES[tpl[1]].label)}</span>
              </div>
              <button type="button" class="create-ed-use" data-template="${templateKey(tpl)}">Use</button>
            </div>
          </article>`).join('')}
        </div>

        <div class="home-tpl-head create-shelf-head">
          <div class="home-tpl-left">
            <div class="home-tpl-tabs" role="tablist" aria-label="Template categories">
              ${shelfTabs.map((tab) => `<button type="button" role="tab" class="home-tpl-tab" aria-selected="${homeTab === tab}" data-home-tab="${tab}">${tab}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="shelf-grid grid" id="homeShelfGrid">${homeShelfGridHtml()}</div>
      </section>

      ${signedOut ? '' : `<section class="create-jump-sec" aria-label="Jump back in">
        <div class="section-title home-recents-head">
          <h2 class="section-heading">Jump back in</h2>
          <div class="home-recents-right">
            <div class="seg home-recents-seg create-jump-seg" data-glass="segmented" data-glass-key="create-jump" data-lg-key="create-jump" role="tablist" aria-label="Recent items filter">
              ${jumpTabs.map(([key, lbl]) => {
                const on = activeJump === key;
                return `<button type="button" role="tab" class="home-seg-btn${on ? ' is-active' : ''}" data-create-jump="${key}" aria-selected="${on}" aria-pressed="${on}">${lbl}</button>`;
              }).join('')}
            </div>
            <a id="createJumpMore" class="apple-link" href="${createJumpMoreHref()}" data-nav="${createJumpMoreHref()}"><span>More</span>${kitIcon('chevron.right', 13)}</a>
          </div>
        </div>
        <div class="create-jump-ledger" id="createJumpRow">${createJumpCardsHtml()}</div>
      </section>`}
    </div>`;
  }

  function hubGreeting() {
    if (signedOut) return 'Home';
    const h = new Date().getHours();
    const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    return `${part}, S. Bixing`;
  }

  function hubMeetingsContentHtml() {
    if (!aiEnabled && hubMeetingTab === 'summaries') hubMeetingTab = 'all';
    if (hubMeetingTab === 'recordings') {
      return `<div class="hub-rec-grid">${meetings.slice(0, 4).map((m) => {
        const recIdx = Math.max(0, m.assets.findIndex((a) => a[0] === 'video'));
        const dur = m.assets[recIdx]?.[2] || '32:10';
        const cover = MEETING_COVERS[m.id] || 'assets/covers/cover-midnight.jpg';
        return `<article class="rec-card hub-rec-card" data-nav="#/meeting/${m.id}/${recIdx}">
          <div class="rec-stage">
            <img class="rec-cover" src="${esc(cover)}" alt="" draggable="false" />
            <span class="rec-scrim"></span>
            <span class="rec-play-btn">${kitIcon('play.fill', 15)}</span>
            <span class="rec-dur-pill">${esc(dur)}</span>
          </div>
          <div class="rec-foot">
            <button type="button" class="rec-title" data-nav="#/meeting/${m.id}/${recIdx}">${esc(m.title)}</button>
            <div class="rec-meta"><span>${esc(m.date)}</span><span>·</span><span>${esc(m.host)}</span></div>
          </div>
        </article>`;
      }).join('')}</div>`;
    }
    if (hubMeetingTab === 'summaries') {
      const list = meetings.filter((m) => m.assets.some(isSummary)).slice(0, 4);
      return `<div class="hub-sum-grid">${list.map((m) => {
        const sumIdx = Math.max(0, m.assets.findIndex(isSummary));
        const takeaway = (meetingNotes[m.id] && meetingNotes[m.id][0]) || 'Key decisions and next steps captured.';
        const todos = (MEETING_ACTION_ITEMS[m.id] || []).slice(0, 2);
        return `<article class="card hub-sum-card">
          <div class="hub-sum-top">
            <button type="button" class="file-title-link hub-sum-title" data-nav="#/meeting/${m.id}/${sumIdx}">${esc(m.title)}</button>
            <span class="card-meta">${esc(m.date)}</span>
          </div>
          <p class="hub-sum-takeaway">${kitIcon('sparkles', 12, 'tint-ai')}<span>${esc(takeaway)}</span></p>
          <div class="hub-todo-list">${todos.map((td) => {
            const done = !!meetingTodosState[td.id];
            return `<button type="button" class="sum-todo${done ? ' is-done' : ''}" data-meet-todo="${td.id}" aria-pressed="${done}">
              <span class="sum-todo-box">${done ? kitIcon('checkmark', 11) : ''}</span>
              <span class="sum-todo-text"><strong>${esc(td.owner)}</strong> — ${esc(td.text)}</span>
            </button>`;
          }).join('')}</div>
        </article>`;
      }).join('')}</div>`;
    }
    // Default 'all': Asymmetric 2-col Meeting Spotlight
    const feat = meetings[0];
    const featRecIdx = Math.max(0, feat.assets.findIndex((a) => a[0] === 'video'));
    const featSumIdx = Math.max(0, feat.assets.findIndex(isSummary));
    const featDur = feat.assets[featRecIdx]?.[2] || '42:18';
    const featTakeaway = (meetingNotes[feat.id] && meetingNotes[feat.id][0]) || 'Key decisions and follow-ups ready.';
    const featTodos = (MEETING_ACTION_ITEMS[feat.id] || []).slice(0, 2);
    const stack = meetings.slice(1, 4);

    return `<div class="hub-meet-bento">
      <article class="hub-meet-featured">
        <div class="hub-feat-stage" data-nav="#/meeting/${feat.id}/${featRecIdx}">
          <img class="rec-cover" src="${esc(MEETING_COVERS[feat.id] || 'assets/covers/cover-midnight.jpg')}" alt="" draggable="false" />
          <span class="rec-scrim"></span>
          <span class="hub-play-disc">${kitIcon('play.fill', 15)}</span>
          <span class="hub-dur-badge">${esc(featDur)}</span>
        </div>
        <div class="hub-feat-body">
          <div class="hub-feat-head">
            <button type="button" class="file-title-link hub-feat-title" data-nav="#/meeting/${feat.id}/${featRecIdx}">${esc(feat.title)}</button>
            <span class="hub-feat-meta">${esc(feat.date)} · ${esc(feat.host)}</span>
          </div>
          ${aiEnabled ? `<p class="hub-takeaway">${esc(featTakeaway)}</p>
            <div class="hub-todo-list">${featTodos.map((td) => {
              const done = !!meetingTodosState[td.id];
              return `<button type="button" class="sum-todo${done ? ' is-done' : ''}" data-meet-todo="${td.id}" aria-pressed="${done}">
                <span class="sum-todo-box">${done ? kitIcon('checkmark', 11) : ''}</span>
                <span class="sum-todo-text"><strong>${esc(td.owner)}</strong> — ${esc(td.text)}</span>
              </button>`;
            }).join('')}</div>
            <div class="hub-feat-foot">
              <button type="button" class="apple-link" data-nav="#/meeting/${feat.id}/${featSumIdx}"><span>Open summary</span>${kitIcon('chevron.right', 13)}</button>
            </div>` : `<div class="hub-feat-foot">
              <button type="button" class="apple-link" data-nav="#/meeting/${feat.id}/${featRecIdx}"><span>Open recording</span>${kitIcon('chevron.right', 13)}</button>
            </div>`}
        </div>
      </article>
      <div class="hub-meet-stack">
        ${stack.map((m) => {
          const rIdx = Math.max(0, m.assets.findIndex((a) => a[0] === 'video'));
          const sIdx = m.assets.findIndex(isSummary);
          const dur = m.assets[rIdx]?.[2] ? durationShort(m.assets[rIdx][2]) : '';
          return `<article class="hub-meet-row" data-row-nav="#/meeting/${m.id}/${rIdx}">
            <div class="hub-date-col">
              <span class="hub-date-mon">${esc(m.mon)}</span>
              <span class="hub-date-day">${esc(m.day)}</span>
            </div>
            <div class="hub-meet-info">
              <button type="button" class="file-title-link hub-meet-title" data-nav="#/meeting/${m.id}/${rIdx}">${esc(m.title)}</button>
              <span class="hub-meet-meta">${dur ? `${esc(dur)} · ` : ''}${esc(m.host)}</span>
            </div>
            <div class="hub-meet-acts">
              ${aiEnabled && sIdx >= 0 ? `<button type="button" class="cjump-link" data-nav="#/meeting/${m.id}/${sIdx}">Summary</button>` : ''}
              <button type="button" class="cjump-link" data-nav="#/meeting/${m.id}/${rIdx}" aria-label="Play ${esc(m.title)}">Play</button>
            </div>
            <span class="hub-row-chev" aria-hidden="true">${kitIcon('chevron.right', 12)}</span>
          </article>`;
        }).join('')}
      </div>
    </div>`;
  }

  function syncHubMeetingsUI() {
    if (!aiEnabled && hubMeetingTab === 'summaries') hubMeetingTab = 'all';
    const host = $('#hubMeetingsHost', view);
    if (!host) { route(); return; }
    host.innerHTML = hubMeetingsContentHtml();
    $$('[data-hub-mtab]', view).forEach((b) => {
      const on = b.dataset.hubMtab === hubMeetingTab;
      b.setAttribute('aria-selected', String(on));
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-active', on);
    });
    window.LiquidGlass?.syncSegmented?.($('.hub-meetings-seg', view));
    const more = $('#hubMeetingsMore', view);
    if (more) {
      const href = hubMeetingTab === 'all' ? '#/meetings' : `#/meetings?tab=${hubMeetingTab}`;
      more.setAttribute('href', href);
      more.dataset.nav = href;
    }
  }

  function hubFilesContentHtml() {
    const q = (hubFileQ || '').trim().toLowerCase();
    const list = files.filter((f) => {
      if (hubFileTab === 'starred' && !f.starred) return false;
      if (hubFileTab === 'shared' && f.mine && !access['file:' + f.id]?.length) return false;
      if (['canvas', 'slides', 'sheets'].includes(hubFileTab) && f.type !== hubFileTab) return false;
      if (q && !`${f.name} ${f.location} ${f.owner}`.toLowerCase().includes(q)) return false;
      return true;
    }).slice(0, 6);
    if (!list.length) {
      return `<div class="empty"><div class="empty-ic">${fileIcon('folder', 30)}</div><span>No matching files</span></div>`;
    }
    if (hubFileView === 'grid') {
      return `<div class="grid files-grid hub-files-grid">${list.map(fileCard).join('')}</div>`;
    }
    return `<div class="hub-finder-wrap"><table class="hub-file-table">
      <thead><tr><th>Name</th><th>Location</th><th>Owner</th><th class="col-mod">Modified</th><th class="col-acts"><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${list.map((f) => `<tr class="row" data-row-nav="#/file/${f.id}">
        <td class="col-name"><div class="hub-name-cell">${fileIcon(f.type, 22)}<button type="button" class="file-title-link hub-file-link" data-nav="#/file/${f.id}">${esc(f.name)}</button></div></td>
        <td class="col-loc">${esc(f.location)}</td>
        <td class="col-own">${f.mine ? 'You' : esc(f.owner)}</td>
        <td class="col-mod hub-time-cell">${esc(f.updated)}</td>
        <td class="col-acts file-row-actions">
          ${iconBtn(f.starred ? 'star.fill' : 'star', f.starred ? 'Remove star' : 'Star file', `data-star="${f.id}"`, `row-act${f.starred ? ' is-starred' : ''}`, f.starred ? 'tint-star' : '', 15)}
          ${iconBtn('square.and.arrow.up', `Share ${f.name}`, `data-share="file:${f.id}"`, 'row-act', '', 15)}
          ${iconBtn('ellipsis', `More options for ${f.name}`, `data-file-menu="${f.id}" aria-haspopup="true" aria-expanded="false"`, 'row-act', '', 15)}
        </td>
      </tr>`).join('')}</tbody>
    </table></div>`;
  }

  function syncHubFilesUI() {
    const host = $('#hubFilesHost', view);
    if (!host) { route(); return; }
    host.innerHTML = hubFilesContentHtml();
    $$('[data-hub-ftab]', view).forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.hubFtab === hubFileTab));
    });
    $$('[data-hub-fview]', view).forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.hubFview === hubFileView));
    });
    window.LiquidGlass?.syncSegmented?.($('.hub-files-bar .seg', view));
  }

  function pageHomeHub() {
    const activeSkill = homeSkillId ? getSkillById(homeSkillId) : null;
    const placeholder = activeSkill ? skillPlaceholder(activeSkill) : 'Ask AI to find a file, recap a meeting, or type @ for context…';
    const chipsHtml = homeContextChipsHtml();
    const m = currentModelObj();
    const mTabs = aiEnabled
      ? [['all', 'All'], ['recordings', 'Recordings'], ['summaries', 'Summaries']]
      : [['all', 'All'], ['recordings', 'Recordings']];
    const activeMTab = (!aiEnabled && hubMeetingTab === 'summaries') ? 'all' : hubMeetingTab;
    const fTabs = [['all', 'All'], ['starred', 'Starred'], ['shared', 'Shared'], ['canvas', 'Canvas'], ['slides', 'Slides'], ['sheets', 'Sheets']];
    const topTpls = homeTemplates.slice(0, 4);

    return `<div class="home home-v-hub${aiEnabled ? '' : ' is-ai-off'}">
      <header class="hub-top">
        <div class="hub-greet-row">
          <h1 class="hub-greeting">${esc(hubGreeting())}</h1>
          ${signedOut ? '' : `<span class="hub-pulse">${meetings.length} recordings · ${files.length} files</span>`}
        </div>

        <div class="hub-quick-strip" aria-label="Quick create">
          <span class="hub-quick-lbl">New:</span>
          ${HOME_SHORTCUTS.map(({ type, label }) => `<button type="button" class="hub-quick-pill creation-type" aria-pressed="${aiEnabled && selectedTool === type}" data-tool="${type}">${fileIcon(type, 16)}<span>${esc(label)}</span></button>`).join('')}
        </div>
      </header>

      ${signedOut ? `<section class="hub-auth-banner" aria-label="Sign in">
        <h2 class="hub-auth-title">Sign in to see your meetings and files</h2>
        <p class="hub-auth-sub">Access recordings, AI summaries, and your Drive in one calm command center.</p>
        <div class="hub-auth-acts">
          <button type="button" class="lg-btn lg-btn-primary" data-open-auth="signin">Sign in</button>
          <button type="button" class="lg-btn lg-btn-glass" data-open-auth="signup">Get started</button>
        </div>
      </section>` : `
      <section class="hub-meetings" aria-label="Recent meetings">
        <div class="section-title home-recents-head">
          <h2 class="section-heading">Recent meetings</h2>
          <div class="home-recents-right">
            <div class="seg home-recents-seg hub-meetings-seg" data-glass="segmented" data-glass-key="hub-meetings" data-lg-key="hub-meetings" role="tablist" aria-label="Meetings filter">
              ${mTabs.map(([key, lbl]) => {
                const on = activeMTab === key;
                return `<button type="button" role="tab" class="home-seg-btn${on ? ' is-active' : ''}" data-hub-mtab="${key}" aria-selected="${on}" aria-pressed="${on}">${lbl}</button>`;
              }).join('')}
            </div>
            <a id="hubMeetingsMore" class="apple-link" href="${activeMTab === 'all' ? '#/meetings' : `#/meetings?tab=${activeMTab}`}" data-nav="${activeMTab === 'all' ? '#/meetings' : `#/meetings?tab=${activeMTab}`}"><span>View all</span>${kitIcon('chevron.right', 13)}</a>
          </div>
        </div>
        <div id="hubMeetingsHost">${hubMeetingsContentHtml()}</div>
      </section>

      <section class="hub-files" aria-label="Recent files">
        <div class="section-title">
          <h2 class="section-heading">Recent files</h2>
          <button type="button" class="apple-link" data-nav="#/files"><span>Open Drive</span>${kitIcon('chevron.right', 13)}</button>
        </div>
        <div class="page-subbar hub-files-bar">
          <div class="home-tpl-tabs hub-file-tabs" role="tablist" aria-label="File filter">
            ${fTabs.map(([key, lbl]) => `<button type="button" role="tab" class="home-tpl-tab" data-hub-ftab="${key}" aria-selected="${hubFileTab === key}">${lbl}</button>`).join('')}
          </div>
          <div class="page-subbar-right">
            <label class="page-search is-compact hub-file-search">
              ${kitIcon('magnifyingglass', 13)}
              <input id="hubFileQ" type="search" aria-label="Filter files" placeholder="Filter files…" value="${esc(hubFileQ)}" autocomplete="off" />
            </label>
            <div class="seg" data-glass="segmented" data-glass-key="hub-fview" data-lg-key="hub-fview" role="group" aria-label="File layout">
              <button type="button" class="seg-icon-btn" data-hub-fview="list" aria-label="List view" aria-pressed="${hubFileView === 'list'}" title="List view">${kitIcon('list.bullet', 15)}</button>
              <button type="button" class="seg-icon-btn" data-hub-fview="grid" aria-label="Grid view" aria-pressed="${hubFileView === 'grid'}" title="Grid view">${kitIcon('square.grid.2x2', 15)}</button>
            </div>
          </div>
        </div>
        <div id="hubFilesHost">${hubFilesContentHtml()}</div>
      </section>`}

      <section class="hub-templates" aria-label="Templates">
        <div class="section-title">
          <h2 class="section-heading">Templates</h2>
          <button type="button" class="apple-link" data-template-picker><span>All templates</span>${kitIcon('chevron.right', 13)}</button>
        </div>
        <div class="hub-tpl-row">
          ${topTpls.map(homeTemplateCardHtml).join('')}
        </div>
      </section>

      ${aiEnabled ? `<div class="hub-dock-fade" aria-hidden="true"></div>
      <div class="hub-ai-dock-wrap" aria-label="AI Dock">
        <div class="prompt hub-ai-bar" id="homeComposer" data-glass="composer">
          <div class="prompt-context hub-ctx-chips" id="homeContextChips"${chipsHtml ? '' : ' hidden'}>${chipsHtml}</div>
          <div class="hub-ai-row">
            <button type="button" class="composer-icon-btn composer-plus-btn hub-attach-btn" id="attachBtn" aria-label="Add context" aria-haspopup="true" aria-expanded="false" title="Add files, meetings, or wikis (@)">${kitIcon('plus', 16)}</button>
            <input id="promptInput" type="text" class="hub-ai-input" aria-label="Ask AI or create" placeholder="${esc(placeholder)}" value="${esc(promptDraft)}" autocomplete="off" />
            <div class="hub-ai-right">
              <button type="button" class="composer-skill-btn hub-skill-btn${homeSkillId ? ' is-active' : ''}" id="homeSkillsBtn" data-home-skills aria-haspopup="true" aria-expanded="false" title="AI Skills (type /)">${kitIcon('sparkles', 13.5)}<span>Skills</span></button>
              <button type="button" class="model-picker-btn" id="modelPickerBtn" data-model-picker aria-haspopup="true" aria-expanded="false" title="Select AI model">
                <span class="model-picker-label">${esc(m.label)}</span>
                ${kitIcon('chevron.down', 12)}
              </button>
              <button type="button" id="sendBtn" class="composer-send-circle hub-send-btn" aria-label="Send" title="Send"${promptDraft.trim() ? '' : ' disabled'}>${kitIcon('arrow.up', 15)}</button>
            </div>
          </div>
        </div>
      </div>` : ''}
    </div>`;
  }

  function pageHome() {
    if (homeVariant === 'create') return pageHomeCreateFirst();
    if (homeVariant === 'hub') return pageHomeHub();
    const isAsk = false;
    const activeSkill = homeSkillId ? getSkillById(homeSkillId) : null;
    const placeholder = activeSkill
      ? skillPlaceholder(activeSkill)
      : (selectedTool === 'webpage'
        ? 'Describe the 3D scene, product, or interactive page to build…'
        : 'Ask anything, type / for skills, or @ to add context…');
    const shelfTabs = ['All', 'Marketing', 'Sales', 'Design', 'Product', 'Branding', 'Research', 'Engineering'];
    if (homeTab === 'Recent') homeTab = 'All';
    const chipsHtml = homeContextChipsHtml();
    const m = currentModelObj();
    const recentTabs = aiEnabled
      ? [['files', 'Files'], ['recordings', 'Recordings'], ['summaries', 'Summaries']]
      : [['files', 'Files'], ['recordings', 'Recordings']];
    const activeRec = (!aiEnabled && homeRecentFilter === 'summaries') ? 'files' : homeRecentFilter;

    return `<div class="home home-v-default${aiEnabled ? '' : ' is-ai-off'}">
      <div class="create-hero">
        <h1 class="create-title">What will you create today?</h1>
      </div>

      <div class="shortcuts" aria-label="Creation tools">
        ${HOME_SHORTCUTS.map(({ type, label }) => `<button type="button" class="type-pill creation-type" aria-pressed="${aiEnabled && selectedTool === type && !isAsk}" data-tool="${type}">${fileIcon(type, 20)}<span>${esc(label)}</span></button>`).join('')}
      </div>

      ${aiEnabled ? `<div class="prompt" id="homeComposer" data-glass="composer">
        <div class="prompt-context" id="homeContextChips"${chipsHtml ? '' : ' hidden'}>${chipsHtml}</div>
        <textarea id="promptInput" class="composer-textarea" rows="2" aria-label="${isAsk ? 'Ask your workspace' : 'Create'}" placeholder="${esc(placeholder)}">${esc(promptDraft)}</textarea>
        <div class="prompt-bar">
          <div class="prompt-left">
            <button type="button" class="composer-icon-btn composer-plus-btn" id="attachBtn" aria-label="Add context" aria-haspopup="true" aria-expanded="false" title="Add files, meetings, or wikis (@)">${kitIcon('plus', 16)}</button>
            <button type="button" class="composer-ghost-btn" data-template-picker aria-label="Templates" title="Browse templates">${kitIcon('square.grid.2x2', 14)}<span>Templates</span></button>
            <button type="button" class="composer-skill-btn${homeSkillId ? ' is-active' : ''}" id="homeSkillsBtn" data-home-skills aria-haspopup="true" aria-expanded="false" title="AI Skills (type /)">${kitIcon('sparkles', 13.5)}<span>Skills</span></button>
          </div>
          <div class="prompt-right">
            <button type="button" class="model-picker-btn" id="modelPickerBtn" data-model-picker aria-haspopup="true" aria-expanded="false" title="Select AI model">
              <span class="model-picker-label">${esc(m.label)}</span>
              ${kitIcon('chevron.down', 12)}
            </button>
            <button type="button" id="sendBtn" class="composer-send-circle" aria-label="${isAsk ? 'Ask' : 'Create'}" title="${isAsk ? 'Ask' : 'Create'}"${promptDraft.trim() ? '' : ' disabled'}>${kitIcon('arrow.up', 16)}</button>
          </div>
        </div>
      </div>

      <div class="suggestions" id="homeSuggestions">
        ${homeSuggestionsHtml()}
      </div>` : ''}

      ${signedOut ? '' : `<section class="home-recents-strip" aria-label="Recents">
        <div class="section-title home-recents-head">
          <h2 class="section-heading">Recents</h2>
          <div class="home-recents-right">
            <div class="seg home-recents-seg" data-glass="segmented" data-glass-key="home-recents" data-lg-key="home-recents" role="tablist" aria-label="Recents filter">
              ${recentTabs.map(([key, lbl]) => {
                const active = activeRec === key;
                return `<button type="button" role="tab" class="home-seg-btn${active ? ' is-active' : ''}" data-home-recent="${key}" aria-selected="${active}" aria-pressed="${active}">${lbl}</button>`;
              }).join('')}
            </div>
            <a id="homeRecentsMore" class="apple-link" href="${homeRecentsMoreHref()}" data-nav="${homeRecentsMoreHref()}"><span>More</span>${kitIcon('chevron.right', 13)}</a>
          </div>
        </div>
        <div class="recents-row" id="homeRecentsRow">${homeRecentsCardsHtml()}</div>
      </section>`}

      <section class="home-recent" aria-label="Templates">
        <div class="home-tpl-head">
          <div class="home-tpl-left">
            <h2 class="section-heading">Templates</h2>
            <div class="home-tpl-tabs" role="tablist" aria-label="Template categories">
              ${shelfTabs.map((tab) => `<button type="button" role="tab" class="home-tpl-tab" aria-selected="${homeTab === tab}" data-home-tab="${tab}">${tab}</button>`).join('')}
            </div>
          </div>
          <button type="button" class="apple-link shelf-more-link" data-nav="#/explore?cat=templates"><span>Explore</span>${kitIcon('chevron.right', 13)}</button>
        </div>
        <div class="shelf-grid grid" id="homeShelfGrid">${homeShelfGridHtml()}</div>
      </section>
    </div>`;
  }

  /* ---------------- Live Miniature Grid Card Previews ---------------- */
  function fileMiniature(f) {
    const data = fileContent(f);
    if (f.type === 'sheets' || f.type === 'table') {
      const cells = data.cells || {};
      const evalMap = window.PiHarness?.evalSheet ? window.PiHarness.evalSheet(cells) : {};
      const cols = ['A', 'B', 'C'];
      const rows = [1, 2, 3, 4];
      return `<div class="mini-sheet${f.type === 'table' ? ' is-table' : ''}">
        ${rows.map((r) => `<div class="mini-sheet-row${r === 1 ? ' is-head' : ''}">${cols.map((c) => {
          const ref = c + r;
          const val = evalMap[ref]?.display ?? cells[ref] ?? (r === 1 ? c : '');
          return `<span>${esc(String(val).slice(0, 11))}</span>`;
        }).join('')}</div>`).join('')}
      </div>`;
    }
    if (f.type === 'slides') {
      const s = data.slides?.[0] || { title: f.name, body: '' };
      const theme = data.theme || 'midnight';
      return `<div class="mini-slide slide-theme-${esc(theme)}">
        <span class="mini-slide-title">${esc(s.title || f.name)}</span>
        <span class="mini-slide-sub">${esc(s.subtitle || s.body || 'Presentation')}</span>
      </div>`;
    }
    if (f.type === 'whiteboard' || f.type === 'diagram') {
      const notes = (data.notes || []).slice(0, 3);
      return `<div class="mini-board">
        ${notes.length
          ? notes.map((n) => `<span class="mini-sticky" data-color="${noteColor(n)}">${esc(noteText(n).slice(0, 38))}</span>`).join('')
          : `<span class="mini-sticky" data-color="yellow">${esc(f.name)}</span><span class="mini-sticky" data-color="blue">Ideas</span>`}
      </div>`;
    }
    if (f.type === 'webpage') {
      const snippet = (data.body || f.name).split('\n').filter(Boolean).slice(0, 2);
      return `<div class="mini-web">
        <div class="mini-web-bar"><span class="mini-web-url">zoom.work/${esc(f.id)}</span></div>
        <div class="mini-web-hero"><img src="assets/covers/cover-spatial.jpg" alt="" draggable="false" /></div>
        <div class="mini-web-body">
          <span class="mini-web-h">${esc(snippet[0] || f.name)}</span>
          <span class="mini-web-p">${esc(snippet[1] || 'Interactive page')}</span>
        </div>
      </div>`;
    }
    if (f.type === 'video') {
      return `<div class="mini-video"><img class="mini-video-bg" src="assets/covers/cover-sunset.jpg" alt="" draggable="false" /><span class="mini-play">${kitIcon('play.fill', 16)}</span></div>`;
    }
    if (f.type === 'form') {
      return `<div class="mini-form">
        <div class="mini-form-row">${kitIcon('checkmark.circle.fill', 13, 'tint-canvas')}<span>Name &amp; email</span></div>
        <div class="mini-form-row">${kitIcon('checkmark.circle.fill', 13, 'tint-canvas')}<span>Session selection</span></div>
        <div class="mini-form-row muted"><span></span><span>Additional notes</span></div>
      </div>`;
    }
    const lines = (data.body || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3);
    return `<div class="mini-doc${f.type === 'paper' ? ' is-paper' : ''}">
      <span class="mini-doc-title">${esc(lines[0] || f.name)}</span>
      <span class="mini-doc-line">${esc(lines[1] || `${TYPES[f.type]?.label || 'Document'} · ${f.location}`)}</span>
      <span class="mini-doc-line muted">${esc(lines[2] || `Updated ${f.updated}`)}</span>
    </div>`;
  }

  function fileCard(f) {
    return `<article class="card file-card">
      <div class="file-preview" data-nav="#/file/${f.id}" aria-hidden="true">
        ${fileMiniature(f)}
        <span class="card-icon-badge" data-glass="pill">${fileIcon(f.type, 22)}</span>
      </div>
      <div class="card-actions" data-glass="pill">
        ${iconBtn(f.starred ? 'star.fill' : 'star', f.starred ? 'Remove from starred' : 'Star', `data-star="${f.id}"`, f.starred ? 'is-starred' : '', f.starred ? 'tint-star' : '', 16)}
        ${iconBtn('ellipsis', `More options for ${f.name}`, `data-file-menu="${f.id}" aria-haspopup="true" aria-expanded="false"`, '', '', 16)}
      </div>
      <div class="card-body">
        <button type="button" class="file-title-link card-title-clamp" data-nav="#/file/${f.id}">${esc(f.name)}</button>
        <span class="card-meta meta-pair"><span>${esc(f.location)}</span><span>${esc(f.updated)}</span></span>
      </div>
    </article>`;
  }

  /* ---------------- All Files (Borderless Finder) ---------------- */
  const filesState = { tab: 'recent', type: 'all', view: store.get('fileView', 'list'), q: '', sort: store.get('fileSort', 'recent') };

  function viewTabs(entries, selected, dataKey, glassKey, { segmented = false } = {}) {
    const label = ({
      ftab: 'File views',
      'meet-tab': 'Meeting views',
      excat: 'Explore categories',
      'container-tab': 'Container views',
      ntab: 'Notification views',
    })[dataKey] || 'Views';
    if (segmented) {
      return `<div class="apple-seg-tabs" data-glass="segmented" data-glass-key="${glassKey}" data-lg-key="${glassKey}" role="tablist" aria-label="${label}">${entries.map(([key, text]) => `<button type="button" role="tab" class="apple-seg-tab" aria-selected="${key === selected}" data-${dataKey}="${key}">${esc(text)}</button>`).join('')}</div>`;
    }
    return `<div class="page-tabs" role="tablist" aria-label="${label}">${entries.map(([key, text]) => `<button type="button" role="tab" class="page-tab" aria-selected="${key === selected}" data-${dataKey}="${key}">${esc(text)}</button>`).join('')}</div>`;
  }

  function filesTab() {
    return parseHash().params.get('tab') || 'recent';
  }

  const inFileTab = (f, tab) => (tab === 'mine' ? f.mine : tab === 'shared' ? !f.mine || !!access['file:' + f.id]?.length : tab === 'starred' ? f.starred : true);
  const titleCase = (text) => text[0].toUpperCase() + text.slice(1);

  function fileTable(list) {
    return `<div class="file-table-wrap" tabindex="0" role="region" aria-label="Files and actions"><table class="table file-table">
            <thead><tr>${['Name', 'Type', 'Owner', 'Location', 'Last modified', 'Actions'].map((label) => `<th scope="col">${label}</th>`).join('')}</tr></thead>
            <tbody>${list.map((f) => `<tr class="row" data-row-nav="#/file/${f.id}">
              <td class="name"><div>${fileIcon(f.type, 26)}<button type="button" class="file-title-link" data-nav="#/file/${f.id}">${esc(f.name)}</button></div></td>
              <td><span class="type-label">${TYPES[f.type].label}</span></td>
              <td><span class="owner-cell">${av(f.mine ? 'S. Bixing' : f.owner, 20)}<span>${f.mine ? 'You' : esc(f.owner)}</span></span></td>
              <td><span class="loc-text">${esc(f.location)}</span></td>
              <td class="muted-cell">${esc(f.updated)}</td>
              <td class="file-row-actions">
                ${iconBtn(f.starred ? 'star.fill' : 'star', f.starred ? 'Remove from starred' : 'Star file', `data-star="${f.id}"`, `row-act${f.starred ? ' is-starred' : ''}`, f.starred ? 'tint-star' : '', 17)}
                ${iconBtn('square.and.arrow.up', `Share ${f.name}`, `data-share="file:${f.id}"`, 'row-act', '', 17)}
                ${iconBtn('ellipsis', `More options for ${f.name}`, `data-file-menu="${f.id}" aria-haspopup="true" aria-expanded="false"`, 'row-act', '', 17)}
              </td>
            </tr>`).join('')}</tbody></table></div>`;
  }

  function pageFiles(forceTab = null) {
    const tabs = [['recent', 'Recent'], ['mine', 'My files'], ['shared', 'Shared'], ['shared-folders', 'Shared folders'], ['starred', 'Starred']];
    filesState.tab = forceTab || filesTab();
    const isFoldersTab = filesState.tab === 'shared-folders';
    const filesSearchOpen = Boolean(filesState.searchOpen || filesState.q);
    let body = '';
    let rightControls = '';

    if (isFoldersTab) {
      const q = (filesState.q || '').trim().toLowerCase();
      const folderList = q
        ? folders.filter((item) => `${item.name} ${item.owner || ''}`.toLowerCase().includes(q))
        : folders;
      body = folderList.length
        ? `<div class="grid lg">${folderList.map((item) => containerCard('folder', item)).join('')}</div>`
        : `<div class="empty"><div class="empty-ic">${fileIcon('folder', 34)}</div><span>No shared folders</span>${filesState.q ? `<button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-file-clear>Clear</button>` : ''}</div>`;
      rightControls = `
        <div class="ex-search-wrap${filesSearchOpen ? ' is-expanded' : ''}" id="filesSearchWrap">
          <button type="button" class="ex-search-trigger" id="filesSearchBtn" aria-label="Search shared folders" aria-expanded="${filesSearchOpen}">${kitIcon('magnifyingglass', 14)}</button>
          <label class="page-search is-compact ex-search-field">
            ${kitIcon('magnifyingglass', 14)}
            <input id="filesQ" type="search" aria-label="Search shared folders" placeholder="Search folders…" value="${esc(filesState.q)}" autocomplete="off" />
            <button type="button" class="ex-search-clear" id="filesSearchClear" aria-label="Close search">${kitIcon('xmark', 11)}</button>
          </label>
        </div>
        <button type="button" class="ghost-filter-btn ex-add-btn" data-act="new-folder">${kitIcon('plus', 13)}<span>New folder</span></button>`;
    } else {
      let list = files.filter((f) => {
        const { tab, type, q } = filesState;
        return inFileTab(f, tab) && (type === 'all' || f.type === type) && (!q || `${f.name} ${f.location} ${f.owner}`.toLowerCase().includes(q.toLowerCase()));
      });
      if (filesState.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
      body = !list.length
        ? `<div class="empty"><div class="empty-ic">${fileIcon('folder', 34)}</div><span>No files</span>${filesState.q || filesState.type !== 'all' ? `<button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-file-clear>Clear</button>` : ''}</div>`
        : filesState.view === 'grid'
          ? `<div class="grid files-grid">${list.map(fileCard).join('')}</div>`
          : fileTable(list);
      rightControls = `
        <div class="ex-search-wrap${filesSearchOpen ? ' is-expanded' : ''}" id="filesSearchWrap">
          <button type="button" class="ex-search-trigger" id="filesSearchBtn" aria-label="Search files" aria-expanded="${filesSearchOpen}">${kitIcon('magnifyingglass', 14)}</button>
          <label class="page-search is-compact ex-search-field">
            ${kitIcon('magnifyingglass', 14)}
            <input id="filesQ" type="search" aria-label="Search files" placeholder="Search files…" value="${esc(filesState.q)}" autocomplete="off" />
            <button type="button" class="ex-search-clear" id="filesSearchClear" aria-label="Close search">${kitIcon('xmark', 11)}</button>
          </label>
        </div>
        <button type="button" class="ghost-filter-btn${filesState.type !== 'all' ? ' is-active' : ''}" data-file-types aria-haspopup="true" aria-expanded="false">
          ${filesState.type === 'all' ? '<span>All types</span>' : `${fileIcon(filesState.type, 15)}<span>${TYPES[filesState.type].label}</span>`}
          ${kitIcon('chevron.down', 12)}
        </button>
        <button type="button" class="ghost-filter-btn${filesState.sort !== 'recent' ? ' is-active' : ''}" data-file-sort aria-haspopup="true" aria-expanded="false">
          <span>${filesState.sort === 'name' ? 'Name' : 'Recent'}</span>
          ${kitIcon('chevron.down', 12)}
        </button>
        <div class="seg file-layout" data-glass="segmented" data-glass-key="files-view" data-lg-key="files-view" role="group" aria-label="File layout">
          <button type="button" class="seg-icon-btn" data-fview="list" aria-label="List view" aria-pressed="${filesState.view === 'list'}" title="List view">${kitIcon('list.bullet', 16)}</button>
          <button type="button" class="seg-icon-btn" data-fview="grid" aria-label="Grid view" aria-pressed="${filesState.view === 'grid'}" title="Grid view">${kitIcon('square.grid.2x2', 16)}</button>
        </div>
        <button type="button" class="ghost-filter-btn ex-add-btn" data-new-menu aria-haspopup="true" aria-expanded="false">${kitIcon('plus', 13)}<span>New</span></button>`;
    }

    return `<div class="page files-page">
      <div class="page-head">
        <div class="page-title-row"><h1 class="page-title">Drive</h1></div>
      </div>
      <div class="page-subbar">
        ${viewTabs(tabs, filesState.tab, 'ftab', 'files-tabs')}
        <div class="page-subbar-right">${rightControls}</div>
      </div>
      ${body}
    </div>`;
  }

  /* ---------------- Spaces & Shared Folders ---------------- */
  function containerFiles(kind, item) {
    const key = kind + ':' + item.id;
    return files.filter((f) => (f.container ? f.container === key : f.location === item.name));
  }

  function containerCard(kind, item) {
    const name = esc(item.name);
    const key = kind + ':' + item.id;
    const on = isPinned(kind, item.id);
    const list = containerFiles(kind, item);
    if (kind === 'space') {
      const isImgCover = item.cover && (/^assets\/|^data:/.test(item.cover));
      return `<article class="card space-card">
        <div class="space-cover"${isImgCover ? '' : ` style="background:${item.cover || 'linear-gradient(120deg,#93c5fd,#a5b4fc)'}"`}>
          ${isImgCover ? `<img class="space-cover-img" src="${esc(item.cover)}" alt="" draggable="false" />` : ''}
          ${iconBtn(on ? 'pin.fill' : 'pin', on ? `Unpin ${item.name}` : `Pin ${item.name}`, `data-pin="${key}" data-glass="pill" data-glass-interactive`, `space-pin-btn${on ? ' is-pinned' : ''}`, on ? 'tint-canvas' : '', 16)}
        </div>
        <div class="space-card-body">
          <span class="space-icon-overlap">${fileIcon('space', 36)}</span>
          <button type="button" class="file-title-link space-title" data-nav="#/space/${item.id}">${name}</button>
          ${item.desc ? `<span class="card-desc">${esc(item.desc)}</span>` : ''}
          <div class="space-card-foot">
            ${spaceAvatars(item)}
            <span class="card-meta meta-pair"><span>${item.files || list.length} files</span><span>${item.members} members</span></span>
          </div>
        </div>
      </article>`;
    }
    return `<article class="card folder-card">
      <div class="folder-card-top">
        ${fileIcon('folder', 40)}
        <div class="folder-card-acts">
          ${iconBtn('square.and.arrow.up', `Share ${item.name}`, `data-share="${key}"`, 'folder-share-btn', '', 16)}
          ${iconBtn(on ? 'pin.fill' : 'pin', on ? `Unpin ${item.name}` : `Pin ${item.name}`, `data-pin="${key}"`, on ? 'is-pinned' : '', on ? 'tint-canvas' : '', 17)}
        </div>
      </div>
      <button type="button" class="file-title-link folder-title" data-nav="#/folder/${item.id}">${name}</button>
      <div class="folder-card-meta">
        ${av(item.owner || 'S. Bixing', 20)}
        <span class="card-meta meta-pair"><span>${item.files || list.length} files</span><span>${item.members} members</span></span>
      </div>
    </article>`;
  }

  function pageSpaces() {
    return `<div class="page">
      <div class="page-head">
        <div class="page-title-row"><h1 class="page-title">Wikis</h1></div>
        <button type="button" class="lg-btn lg-btn-primary" data-glass="button" data-glass-interactive data-glass-tint="accent" data-act="new-space">${kitIcon('plus', 16)}<span>New wiki</span></button>
      </div>
      <div class="grid lg">${spaces.map((item) => containerCard('space', item)).join('')}</div>
    </div>`;
  }

  function pageFolders() {
    return `<div class="page">
      <div class="page-head">
        <div class="page-title-row"><h1 class="page-title">Shared folders</h1></div>
        <button type="button" class="lg-btn lg-btn-primary" data-glass="button" data-glass-interactive data-glass-tint="accent" data-act="new-folder">${kitIcon('plus', 16)}<span>New folder</span></button>
      </div>
      <div class="grid lg">${folders.map((item) => containerCard('folder', item)).join('')}</div>
    </div>`;
  }

  let containerTab = 'Files';
  let containerQ = '';
  let containerView = 'grid';
  function containerFileList(list) {
    return `<div class="cont-list">${list.map((f) => `<div class="cont-row" data-row-nav="#/file/${f.id}">
      <div class="cont-row-name">${fileIcon(f.type, 30)}<button type="button" class="file-title-link" data-nav="#/file/${f.id}">${esc(f.name)}</button></div>
      <span class="cont-row-owner">${av(f.mine ? 'S. Bixing' : f.owner, 20)}<span>${f.mine ? 'You' : esc(f.owner)}</span></span>
      <span class="cont-row-time">${esc(f.updated)}</span>
      <span class="cont-row-acts">
        ${iconBtn(f.starred ? 'star.fill' : 'star', f.starred ? 'Remove from starred' : 'Star file', `data-star="${f.id}"`, `row-act${f.starred ? ' is-starred' : ''}`, f.starred ? 'tint-star' : '', 17)}
        ${iconBtn('square.and.arrow.up', `Share ${f.name}`, `data-share="file:${f.id}"`, 'row-act', '', 17)}
        ${iconBtn('ellipsis', `More options for ${f.name}`, `data-file-menu="${f.id}" aria-haspopup="true" aria-expanded="false"`, 'row-act', '', 17)}
      </span>
    </div>`).join('')}</div>`;
  }

  function pageContainer(kind, id) {
    const item = findPinTarget({ kind, id });
    if (!item) return pageNotFound();
    const on = isPinned(kind, id);
    const key = kind + ':' + id;
    const allFiles = containerFiles(kind, item);
    const q = containerQ.trim().toLowerCase();
    const list = q ? allFiles.filter((f) => `${f.name} ${f.owner}`.toLowerCase().includes(q)) : allFiles;
    const members = [{ email: item.owner || PEOPLE[0].name, role: 'Owner' }, ...(access[key] || [])];
    const totalCount = item.files || allFiles.length;
    const memberCount = Math.max(item.members || 0, members.length);
    const meta = `<span class="meta-pair">${kind === 'folder' && item.owner ? `<span>${esc(item.owner)}</span>` : ''}<span>${totalCount} ${totalCount === 1 ? 'file' : 'files'}</span><span>${memberCount} ${memberCount === 1 ? 'member' : 'members'}</span></span>`;
    let right = '';
    let body;
    if (containerTab === 'Files') {
      right = `<label class="page-search is-compact">${kitIcon('magnifyingglass', 15)}<input id="containerQ" type="search" aria-label="Search files" placeholder="Search" value="${esc(containerQ)}" autocomplete="off" /></label>
        <div class="seg file-layout" data-glass="segmented" data-glass-key="container-view" data-lg-key="container-view" role="group" aria-label="File layout">
          <button type="button" class="seg-icon-btn" data-cview="grid" aria-label="Grid view" aria-pressed="${containerView === 'grid'}" title="Grid view">${kitIcon('square.grid.2x2', 16)}</button>
          <button type="button" class="seg-icon-btn" data-cview="list" aria-label="List view" aria-pressed="${containerView === 'list'}" title="List view">${kitIcon('list.bullet', 16)}</button>
        </div>`;
      body = list.length
        ? (containerView === 'grid' ? `<div class="grid cont-grid">${list.map(fileCard).join('')}</div>` : containerFileList(list))
        : `<div class="empty"><div class="empty-ic">${fileIcon(kind, 32)}</div><span>${q ? 'No matches' : 'No files yet'}</span>${q ? '' : `<button type="button" class="lg-btn lg-btn-primary" data-glass="button" data-glass-interactive data-glass-tint="accent" data-new-menu>${kitIcon('plus', 16)}<span>New</span></button>`}</div>`;
    } else if (containerTab === 'Members') {
      right = `<button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-share="${key}">${kitIcon('plus', 16)}<span>Invite</span></button>`;
      body = `<div class="cont-surface">${members.map((m) => {
        const label = String(m.email);
        return `<div class="cont-member">${av(label, 36)}<div class="cont-member-id"><span class="cont-member-name">${esc(label)}</span></div><span class="cont-role">${esc(m.role)}</span></div>`;
      }).join('')}</div>`;
    } else {
      right = `<span class="cont-count">${allFiles.length} ${allFiles.length === 1 ? 'update' : 'updates'}</span>`;
      body = allFiles.length
        ? `<div class="cont-surface">${allFiles.map((f) => `<div class="cont-activity">${av(f.mine ? 'S. Bixing' : f.owner, 34)}<div class="cont-activity-text"><span><strong>${f.mine ? 'You' : esc(f.owner)}</strong> edited</span><button type="button" class="file-title-link" data-nav="#/file/${f.id}">${fileIcon(f.type, 18)}<span>${esc(f.name)}</span></button></div><span class="cont-row-time">${esc(f.updated)}</span></div>`).join('')}</div>`
        : '<div class="empty"><span>No activity yet</span></div>';
    }
    return `<div class="page container-page">
      <div class="page-head">
        <div class="container-head-info">
          ${fileIcon(kind, 48, 'container-icon')}
          <div class="container-head-text">
            <h1 class="page-title">${esc(item.name)}</h1>
            <p class="container-meta">${meta}</p>
          </div>
        </div>
        <div class="actions">
          <button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-pin="${key}">${kitIcon(on ? 'pin.fill' : 'pin', 16, on ? 'tint-canvas' : '')}<span>${on ? 'Unpin' : 'Pin'}</span></button>
          <button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-share="${key}">${kitIcon('square.and.arrow.up', 16)}<span>Share</span></button>
          <button type="button" class="lg-btn lg-btn-primary" data-glass="button" data-glass-interactive data-glass-tint="accent" data-new-menu aria-haspopup="true" aria-expanded="false">${kitIcon('plus', 16)}<span>New</span></button>
        </div>
      </div>
      <div class="page-subbar">${viewTabs(['Files', 'Members', 'Activity'].map((tab) => [tab, tab]), containerTab, 'container-tab', 'container-tabs')}<div class="page-subbar-right">${right}</div></div>
      <div class="container-body">${body}</div>
    </div>`;
  }

  /* ---------------- Meetings & Voice Memos Studio ---------------- */
  const meetState = { q: '', tab: 'all', mine: false };
  let transcriptQuery = '';
  const demonstrationTimestamps = [2.5, 7.4, 12];
  const weeklySyncSpeakers = ['Ava Li', 'Olivia Wang', 'Liam Park'];
  const meetingTabs = [['all', 'All'], ['recordings', 'Recordings'], ['summaries', 'Summaries']];
  const meetingNotes = {
    m1: ['Keep the creation entry and existing meeting workflows in one workspace.', 'Design the path from a meeting summary to a reusable launch brief.', 'Ava will review navigation. Liam will validate the launch tracker.'],
    m2: ['Keep the creation tools close to the composer.', 'Make recent files and templates available from the same shelf.', 'Ethan will check keyboard navigation before the next review.'],
    m3: ['Acme wants clearer rollout milestones and pricing assumptions.', 'Send a revised worksheet with the pilot scope and pricing ranges.'],
    m4: ['Prioritize workspace search and meeting follow-up for the next release.', 'Publish the sequencing decisions after the roadmap review.'],
    m5: ['Keep the shared file index as the source for workspace search.', 'Confirm migration behavior for existing links and permissions.'],
  };
  const WAVE_BARS = [
    26, 42, 34, 58, 76, 62, 48, 86, 94, 72, 54, 38,
    64, 82, 98, 74, 52, 44, 32, 68, 88, 78, 92, 64,
    46, 36, 56, 84, 96, 70, 58, 42, 30, 52, 76, 90,
    80, 62, 48, 72, 86, 68, 50, 38, 44, 34, 28, 22,
  ];
  const AUDIO_SPEEDS = [1, 1.25, 1.5, 2];
  const isRecording = ([type, name]) => type === 'video' || name === 'Transcript';
  const isSummary = ([, name]) => name === 'AI Summary';
  const summaryText = (m) => (meetingNotes[m.id] || []).join('\n\n');
  const meetingSources = (m, part) => {
    const asset = m.assets[part];
    return [{
      title: asset ? `${m.title} · ${asset[1]}` : m.title,
      type: 'video',
      href: '#/meeting/' + m.id + (part === undefined ? '' : '/' + part),
      excerpt: summaryText(m),
    }];
  };

  function meetingTime(range) {
    const [start, end] = range.split(' – ').map((time) => {
      const [hour, minute] = time.split(':');
      return { label: `${Number(hour) % 12 || 12}:${minute}`, period: Number(hour) < 12 ? 'AM' : 'PM' };
    });
    return `${start.label}${start.period === end.period ? '' : ' ' + start.period}–${end.label} ${end.period}`;
  }
  function durationShort(duration) {
    const parts = duration.split(':').map(Number);
    return parts.length === 3 ? `${parts[0]}h ${parts[1]}m` : `${parts[0]}m`;
  }
  function fmtSec(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
  function meetingAssetIcon(type, title, size = 16) {
    if (title === 'AI Summary') return kitIcon('note.text', size, 'tint-notes');
    return fileIcon(type, size);
  }

  const meetingTodosState = store.get('meetingTodos', {});
  const MEETING_COVERS = {
    m1: 'assets/covers/cover-midnight.jpg',
    m2: 'assets/covers/cover-spatial.jpg',
    m3: 'assets/covers/cover-blueprint.jpg',
    m4: 'assets/covers/cover-aurora.jpg',
    m5: 'assets/covers/cover-waves.jpg',
  };
  const MEETING_ACTION_ITEMS = {
    m1: [
      { id: 't1', owner: 'Ava', text: 'Review navigation updates for Q1 launch' },
      { id: 't2', owner: 'Liam', text: 'Validate launch tracker milestones' },
      { id: 't3', owner: 'S. Bixing', text: 'Share reusable launch brief template' },
    ],
    m2: [
      { id: 't4', owner: 'Ethan', text: 'Audit keyboard navigation & focus rings' },
      { id: 't5', owner: 'Mia', text: 'Polish recent files shelf transitions' },
    ],
    m3: [
      { id: 't6', owner: 'Noah', text: 'Send revised pilot scope & pricing worksheet' },
      { id: 't7', owner: 'Olivia', text: 'Confirm Q1 rollout milestones with Acme' },
    ],
    m4: [
      { id: 't8', owner: 'S. Bixing', text: 'Publish sequencing decisions after roadmap review' },
      { id: 't9', owner: 'Ava', text: 'Prioritize workspace search & meeting follow-up' },
    ],
    m5: [
      { id: 't10', owner: 'Liam', text: 'Verify link migration & permission inheritance' },
      { id: 't11', owner: 'Ethan', text: 'Benchmark shared file index query latency' },
    ],
  };

  function pageMeetings() {
    if (!aiEnabled && meetState.tab === 'summaries') meetState.tab = 'all';
    const visMeetTabs = aiEnabled ? meetingTabs : meetingTabs.filter(([k]) => k !== 'summaries');
    const list = meetings.filter((m) => m.title.toLowerCase().includes(meetState.q.toLowerCase())
      && (!meetState.mine || m.host === PEOPLE[0].name)
      && (meetState.tab === 'all' || m.assets.some(meetState.tab === 'recordings' ? isRecording : isSummary)));

    let content = '';
    if (!list.length) {
      content = `<div class="empty"><div class="empty-ic">${fileIcon('video', 34)}</div><span>No meetings</span></div>`;
    } else if (meetState.tab === 'recordings') {
      // View 2: 3-column 16:9 Cinema Media Gallery Grid
      content = `<div class="recordings-grid">${list.map((m) => {
        const recIdx = Math.max(0, m.assets.findIndex((a) => a[0] === 'video'));
        const recAsset = m.assets[recIdx] || m.assets[0];
        const dur = recAsset?.[2] || '32:10';
        const cover = MEETING_COVERS[m.id] || 'assets/covers/cover-midnight.jpg';
        return `<article class="rec-card" data-nav="#/meeting/${m.id}/${recIdx}">
          <div class="rec-stage">
            <img class="rec-cover" src="${esc(cover)}" alt="" draggable="false" />
            <span class="rec-scrim"></span>
            <div class="rec-wave" aria-hidden="true">${WAVE_BARS.slice(0, 26).map((h) => `<span style="height:${Math.max(18, Math.round(h * 0.55))}%"></span>`).join('')}</div>
            <span class="rec-play-btn">${kitIcon('play.fill', 18)}</span>
            
            <span class="rec-dur-pill">${esc(dur)}</span>
          </div>
          <div class="rec-foot">
            <button type="button" class="rec-title" data-nav="#/meeting/${m.id}/${recIdx}">${esc(m.title)}</button>
            <div class="rec-meta">${av(m.host, 20)}<span>${esc(m.host)}</span><span>${esc(m.mon)} ${esc(m.day)}</span></div>
          </div>
        </article>`;
      }).join('')}</div>`;
    } else if (meetState.tab === 'summaries') {
      // View 3: 2-Column Editorial AI Brief Cards (zero video thumbnails)
      content = `<div class="summaries-grid">${list.map((m) => {
        const sumIdx = Math.max(0, m.assets.findIndex(isSummary));
        const takeaway = (meetingNotes[m.id] || [])[0] || 'Key decisions and follow-up owners captured by AI Companion.';
        const todos = MEETING_ACTION_ITEMS[m.id] || [];
        return `<article class="sum-card" data-row-nav="#/meeting/${m.id}/${sumIdx}">
          <div class="sum-head">
            <div class="sum-head-left">
              <div class="sum-title-row">${kitIcon('doc.text', 15, 'tint-ai')}<button type="button" class="sum-title" data-nav="#/meeting/${m.id}/${sumIdx}">${esc(m.title)}</button></div>
              <div class="sum-meta meta-pair"><span>${esc(m.mon)} ${esc(m.day)}</span><span>${esc(m.host)}</span></div>
            </div>
            ${avatarStack(m.people, 22)}
          </div>
          <div class="sum-takeaway">${esc(takeaway)}</div>
          <div class="sum-actions-list">${todos.map((td) => {
            const done = !!meetingTodosState[td.id];
            return `<button type="button" class="sum-todo${done ? ' is-done' : ''}" data-meet-todo="${td.id}" aria-pressed="${done}">
              <span class="sum-todo-box">${done ? kitIcon('checkmark', 11) : ''}</span>
              <span class="sum-todo-text"><strong>${esc(td.owner)}</strong> — ${esc(td.text)}</span>
            </button>`;
          }).join('')}</div>
          <div class="sum-foot">
            <span class="sum-asset-count">${m.assets.length} meeting assets</span>
            <button type="button" class="apple-link" data-nav="#/meeting/${m.id}/${sumIdx}"><span>Open summary</span>${kitIcon('chevron.right', 13)}</button>
          </div>
        </article>`;
      }).join('')}</div>`;
    } else {
      // View 1: All — Chronological Meeting Agenda Ledger with dual quick-jump pills
      content = `<div class="meetings-ledger">${list.map((m) => {
        const recIdx = m.assets.findIndex((a) => a[0] === 'video');
        const sumIdx = m.assets.findIndex(isSummary);
        const recDur = recIdx >= 0 && m.assets[recIdx][2] ? durationShort(m.assets[recIdx][2]) : '';
        const extra = Math.max(0, m.assets.length - (recIdx >= 0 ? 1 : 0) - (sumIdx >= 0 ? 1 : 0));
        return `<article class="ledger-row" data-row-nav="#/meeting/${m.id}">
          <div class="ledger-date"><span class="ledger-date-mon">${esc(m.mon)}</span><span class="ledger-date-day">${esc(m.day)}</span></div>
          <div class="ledger-info">
            <button type="button" class="ledger-title" data-nav="#/meeting/${m.id}">${esc(m.title)}</button>
            <div class="ledger-meta">
              <span>${meetingTime(m.time)}</span>
              <span>·</span>
              <span>${esc(m.host)}</span>
              <span class="ledger-avatars">${avatarStack(m.people, 22)}</span>
            </div>
          </div>
          <div class="ledger-pills">
            ${recIdx >= 0 ? `<button type="button" class="ledger-pill" data-nav="#/meeting/${m.id}/${recIdx}">${kitIcon('play.fill', 11)}<span>Recording${recDur ? ` · ${recDur}` : ''}</span></button>` : ''}
            ${sumIdx >= 0 ? `<button type="button" class="ledger-pill is-summary" data-nav="#/meeting/${m.id}/${sumIdx}">${kitIcon('doc.text', 12, 'tint-ai')}<span>AI Summary</span></button>` : ''}
            ${extra > 0 ? `<button type="button" class="ledger-extra" data-nav="#/meeting/${m.id}">+${extra}</button>` : ''}
          </div>
        </article>`;
      }).join('')}</div>`;
    }

    const meetSearchOpen = Boolean(meetState.searchOpen || meetState.q);
    return `<div class="page meetings-page">
      <div class="page-head">
        <div class="page-title-row"><h1 class="page-title">Meetings & Recordings</h1></div>
      </div>
      <div class="page-subbar">
        ${viewTabs(visMeetTabs, meetState.tab, 'meet-tab', 'meet-tabs')}
        <div class="page-subbar-right">
          <div class="ex-search-wrap${meetSearchOpen ? ' is-expanded' : ''}" id="meetSearchWrap">
            <button type="button" class="ex-search-trigger" id="meetSearchBtn" aria-label="Search meetings" aria-expanded="${meetSearchOpen}">${kitIcon('magnifyingglass', 14)}</button>
            <label class="page-search is-compact ex-search-field">
              ${kitIcon('magnifyingglass', 14)}
              <input id="meetQ" type="search" aria-label="Search meetings" placeholder="Search meetings…" value="${esc(meetState.q)}" autocomplete="off" />
              <button type="button" class="ex-search-clear" id="meetSearchClear" aria-label="Close search">${kitIcon('xmark', 11)}</button>
            </label>
          </div>
          <button type="button" id="hostedByMe" class="ghost-filter-btn${meetState.mine ? ' is-active' : ''}" data-hosted aria-pressed="${meetState.mine}">Hosted by me</button>
        </div>
      </div>
      ${content}
    </div>`;
  }

  function transcriptRowsHtml(m, playable, query) {
    const headlines = meetingNotes[m.id];
    const search = query.trim().toLowerCase();
    const rows = headlines
      .map((text, i) => ({ text, i, speaker: m.id === 'm1' ? weeklySyncSpeakers[i] : PEOPLE[m.people[i % m.people.length]].name }))
      .filter((row) => !search || `${row.speaker} ${row.text}`.toLowerCase().includes(search));
    if (!rows.length) return { html: '', empty: true };
    return {
      empty: false,
      html: rows.map(({ text, i, speaker }) => `<li data-seg-idx="${i}">
        <div class="transcript-time-col">${playable
          ? `<button type="button" class="timestamp-pill" data-glass="pill" data-meeting-seek="${demonstrationTimestamps[i]}" aria-label="Play transcript segment ${i + 1}">${kitIcon('play.fill', 11)}<span>${['00:02', '00:07', '00:12'][i]}</span></button>`
          : `<span class="timestamp-static">${['00:00', '01:24', '03:10'][i]}</span>`}</div>
        <div class="transcript-body-col">
          <div class="transcript-speaker-row">${av(speaker, 24)}<span class="transcript-speaker">${esc(speaker)}</span></div>
          <span class="transcript-text">${esc(text)}</span>
        </div>
      </li>`).join(''),
    };
  }

  function pageMeeting(id, part) {
    const m = meetings.find((x) => x.id === id);
    if (!m) return pageNotFound();
    const fallback = Math.max(0, m.assets.findIndex(aiEnabled ? isSummary : isRecording));
    let index = part === undefined ? fallback : Number(part);
    if (!aiEnabled && m.assets[index] && isSummary(m.assets[index])) index = fallback;
    const asset = m.assets[index];
    if (!asset) return pageNotFound();
    const [type, name] = asset;
    const record = isRecording(asset);
    const playable = id === 'm1' && type === 'video';
    const headlines = meetingNotes[m.id];
    const related = files.filter((f) => f.meetingId === id);
    const tRes = transcriptRowsHtml(m, playable, transcriptQuery);

    return `<div class="page meeting-detail" data-meeting-id="${id}" data-meeting-playable="${playable}">
      <div class="page-head meeting-detail-head">
        <div>
          <h1 class="page-title">${esc(m.title)}</h1>
          <div class="meeting-detail-meta">
            <span class="meta-pair"><span>${m.date}</span><span>${meetingTime(m.time)}</span><span>${esc(m.host)}</span></span>
            ${avatarStack(m.people, 24)}
          </div>
        </div>
        ${aiEnabled ? `<div class="actions">
          <button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-use-meeting="${id}" data-meeting-part="${index}">Use as context</button>
          <button type="button" class="lg-btn lg-btn-primary" data-glass="button" data-glass-interactive data-glass-tint="accent" data-meeting-draft="${id}" data-meeting-part="${index}">Create follow-up</button>
        </div>` : ''}
      </div>

      <div class="meeting-detail-grid">
        <aside class="meeting-rail" data-glass="panel">
          <nav aria-label="Meeting assets">
            ${m.assets.map(([kind, label], i) => (!aiEnabled && isSummary([kind, label])) ? '' : `<button type="button" class="nav-row rail-row${i === index ? ' active' : ''}" data-nav="#/meeting/${id}/${i}" ${i === index ? 'aria-current="page"' : ''}>
              ${meetingAssetIcon(kind, label, 18)}
              <span class="nav-label">${label === 'Recording' ? 'Recording' : esc(label)}</span>
            </button>`).join('')}
          </nav>
          ${related.length ? `<div class="meeting-followups">
            <span class="rail-section-label">Follow-up files</span>
            ${related.map((f) => `<button type="button" class="apple-link followup-link" data-nav="#/file/${f.id}">${fileIcon(f.type, 15)}<span>${esc(f.name)}</span></button>`).join('')}
          </div>` : ''}
        </aside>

        <section class="meeting-reading">
          <div class="reading-title brief-topbar">
            <h2 class="reading-heading">${isSummary(asset) ? `${kitIcon('doc.text', 18, 'tint-ai')}<span>AI Summary</span>` : esc(name)}</h2>
            ${record ? '' : `<div class="brief-bar-acts">
              <button type="button" class="ghost-filter-btn" data-brief-copy="${id}">${kitIcon('doc.on.doc', 13)}<span>Copy</span></button>
              <button type="button" class="ghost-filter-btn" data-meeting-download="${id}" data-meeting-part="${index}">${kitIcon('arrow.down.to.line', 13)}<span>Download</span></button>
            </div>`}
          </div>

          ${record ? `
            ${playable ? `<div class="recording-studio" data-glass="panel">
              <audio id="meetingAudio" class="audio-native-hidden" preload="metadata" src="assets/weekly-sync-demo.m4a"></audio>
              <button type="button" id="audioPlayBtn" class="audio-play-btn" aria-label="Play recording">${kitIcon('play.fill', 18)}</button>
              <div id="audioWaveform" class="waveform-scrubber" role="slider" tabindex="0" aria-label="Audio timeline" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                ${WAVE_BARS.map((h, i) => `<span class="wave-bar" data-bar="${i}" style="--bar-h:${h}%"></span>`).join('')}
              </div>
              <span id="audioTime" class="audio-time">00:00 / 00:16</span>
              <button type="button" id="audioSpeed" class="audio-speed-btn" aria-label="Playback speed">1×</button>
            </div>` : `<div class="recording-studio is-muted" data-glass="panel">
              <div class="waveform-scrubber is-flat" aria-hidden="true">
                ${WAVE_BARS.map((h) => `<span class="wave-bar" style="--bar-h:${Math.round(20 + (h % 18))}%"></span>`).join('')}
              </div>
              <span class="quiet-badge">Transcript only</span>
            </div>`}

            <div class="transcript-tools">
              <label class="inline-search transcript-search">
                ${kitIcon('magnifyingglass', 16)}
                <input id="transcriptQ" type="search" aria-label="Search transcript" placeholder="Search transcript" value="${esc(transcriptQuery)}" />
              </label>
              <button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-meeting-download="${id}" data-meeting-part="${index}">${kitIcon('arrow.down.to.line', 16)}<span>Download</span></button>
            </div>

            <ol class="transcript-list" id="transcriptList">${tRes.html}</ol>
            <p class="empty-inline" id="transcriptEmpty"${tRes.empty ? '' : ' hidden'}>No matches</p>
          ` : `
            <div class="brief-section">
              <div class="brief-sec-label">Key decisions</div>
              <div class="brief-decisions">${headlines.map((n, idx) => `<div class="brief-decision-row"><span class="brief-num">${idx + 1}</span><span>${esc(n)}</span></div>`).join('')}</div>
            </div>
            ${(MEETING_ACTION_ITEMS[id] || []).length ? `<div class="brief-section">
              <div class="brief-sec-label">Action items</div>
              <div class="sum-actions-list brief-todos">${(MEETING_ACTION_ITEMS[id] || []).map((td) => {
                const done = !!meetingTodosState[td.id];
                return `<button type="button" class="sum-todo${done ? ' is-done' : ''}" data-meet-todo="${td.id}" aria-pressed="${done}">
                  <span class="sum-todo-box">${done ? kitIcon('checkmark', 11) : ''}</span>
                  <span class="sum-todo-text"><strong>${esc(td.owner)}</strong> — ${esc(td.text)}</span>
                </button>`;
              }).join('')}</div>
            </div>` : ''}
            <div class="followup-strip">
              <span class="followup-strip-label">Continue in</span>
              <div class="followup-strip-pills">
                ${['canvas', 'paper', 'sheets', 'slides'].map((t) => `<button type="button" class="asset-pill" data-glass="pill" data-glass-interactive data-meeting-output="${id}:${t}" data-meeting-part="${index}">${fileIcon(t, 18)}<span>${TYPES[t].label}</span></button>`).join('')}
              </div>
            </div>
          `}
        </section>
      </div>
    </div>`;
  }

  /* ---------------- Explore ---------------- */
  const exState = { cat: 'all', scope: 'all', type: 'all', category: 'all', creator: '', q: '', searchOpen: false };
  const EX_CATEGORIES = ['all', 'Meetings', 'Product', 'Marketing', 'Engineering', 'Design', 'Finance', 'Workshop'];
  const EX_TOPICS = ['Launch', 'AI', 'Keynote', 'Budget', 'Design'];
  const userContributions = store.get('userContributions', []);
  if (Array.isArray(userContributions) && userContributions.length) {
    userContributions.slice().reverse().forEach((item) => {
      if (item && item.id && !explore.some((e) => e.id === item.id)) explore.unshift(item);
    });
  }
  const likedExplore = new Set((() => {
    const stored = store.get('likedExplore', null);
    const legacy = store.get('savedExplore', null);
    if (stored === null && legacy === null) return ['e1', 'p2', 'k1'];
    return [...(stored || []), ...(legacy || [])];
  })());
  store.set('likedExplore', [...likedExplore]);

  // Dedicated Like (thumbs-up) state, separate from Star/Bookmark
  const exploreLikes = new Set(store.get('exploreLikes', ['p9', 'e1', 'c_sb1']));
  const exploreViewsStore = store.get('exploreViews', {});
  const commentLikesStore = new Set(store.get('commentLikes', []));
  const followedCreators = new Set(store.get('followedCreators', ['olivia-wang', 'ava-li']));
  const channelPublishes = store.get('channelPublishes', {});
  let viewerMode = store.get('viewerMode', 'org');
  const creatorState = { tab: 'all' };

  function creatorSlug(name) {
    return String(name || 'creator').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'creator';
  }

  function parseCompactNum(raw) {
    if (typeof raw === 'number') return raw;
    const s = String(raw || '0').trim().toLowerCase();
    const m = s.match(/^([\d.]+)\s*([km])?$/);
    if (!m) return 0;
    const n = parseFloat(m[1]);
    return m[2] === 'm' ? Math.round(n * 1e6) : m[2] === 'k' ? Math.round(n * 1e3) : Math.round(n);
  }

  function formatCompactNum(n) {
    if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}m`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}k`;
    return String(Math.max(0, Math.round(n)));
  }

  function stableHash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function exploreViewCountNum(item) {
    const base = item.views ? parseCompactNum(item.views) : item.uses ? Math.round(parseCompactNum(item.uses) * 1.35) : (480 + (stableHash(item.id) % 3400));
    return base + (Number(exploreViewsStore[item.id]) || 0);
  }

  function exploreViewLabel(item) {
    return formatCompactNum(exploreViewCountNum(item));
  }

  function recordExploreView(id) {
    if (!id) return;
    exploreViewsStore[id] = (Number(exploreViewsStore[id]) || 0) + 1;
    store.set('exploreViews', exploreViewsStore);
    const item = explore.find((x) => x.id === id);
    if (item) {
      $$(`[data-explore-views="${id}"]`).forEach((el) => {
        el.textContent = el.dataset.viewsSuffix ? `${exploreViewLabel(item)} views` : exploreViewLabel(item);
      });
    }
  }

  function exploreUpvoteBase(item) {
    if (typeof item.upvotes === 'number') return item.upvotes;
    const base = Math.max(12, Math.round(parseCompactNum(item.likes || '80') * 0.32));
    return base;
  }

  function exploreUpvoteCount(item) {
    const n = exploreUpvoteBase(item) + (exploreLikes.has(item.id) ? 1 : 0);
    return formatCompactNum(n);
  }

  function exploreLikeCount(item) {
    const liked = likedExplore.has(item.id);
    const raw = String(item.likes || '0').trim();
    if (!liked) return raw;
    if (/^\d+$/.test(raw)) return String(Number(raw) + 1);
    return formatCompactNum(parseCompactNum(raw) + 1);
  }

  function exploreCommentsFor(id) {
    const extra = watchCommentsStore[id] || [];
    const deckComments = SLIDE_DECKS[id]?.comments || [];
    const seeded = EXPLORE_COMMENTS[id] || [];
    return [...extra, ...deckComments, ...seeded];
  }

  function syncChannelPublishesToExplore() {
    // Remove stale pub_ items
    for (let i = explore.length - 1; i >= 0; i--) {
      if (explore[i].publishedFileId) explore.splice(i, 1);
    }
    const meName = (store.get('profile', {})?.name) || 'S. Bixing';
    const coverByType = {
      canvas: 'assets/covers/cover-document.jpg',
      paper: 'assets/covers/cover-editorial.jpg',
      sheets: 'assets/covers/cover-metrics.jpg',
      slides: 'assets/covers/cover-keynote.jpg',
      whiteboard: 'assets/covers/cover-freeform.jpg',
      webpage: 'assets/covers/cover-spatial.jpg',
      table: 'assets/covers/cover-blueprint.jpg',
    };
    Object.entries(channelPublishes).forEach(([fileId, cfg]) => {
      if (!cfg || !cfg.published) return;
      const f = files.find((x) => x.id === fileId);
      if (!f) return;
      explore.unshift({
        id: 'pub_' + f.id,
        publishedFileId: f.id,
        cat: f.type === 'slides' ? 'community' : 'templates',
        type: f.type,
        category: 'Product',
        title: f.name,
        author: meName,
        scope: cfg.scope === 'org' ? 'org' : 'public',
        views: '142',
        likes: '24',
        upvotes: 18,
        published: 'Just now',
        cover: coverByType[f.type] || 'assets/covers/cover-spatial.jpg',
        desc: f.body ? String(f.body).slice(0, 140) : `Published ${TYPES[f.type]?.label || 'file'} from ${meName}'s workspace.`,
      });
    });
  }
  syncChannelPublishesToExplore();

  function getCreatorProfile(slug) {
    const clean = String(slug || '').toLowerCase();
    if (CREATOR_PROFILES[clean]) return { slug: clean, ...CREATOR_PROFILES[clean] };
    // Match from any explore item author
    const matchItem = explore.find((e) => creatorSlug(e.author) === clean);
    const name = matchItem ? matchItem.author : clean.split('-').map((w) => w ? w[0].toUpperCase() + w.slice(1) : '').join(' ') || 'Creator';
    const handle = '@' + clean.replace(/-/g, '');
    const isOrg = matchItem?.scope === 'org';
    return {
      slug: clean,
      name,
      handle,
      org: isOrg ? 'Zoom Inc. · Org' : 'Community Creator',
      verified: isOrg || /^Zoom/i.test(name),
      followers: 120 + (stableHash(clean) % 480),
      banner: matchItem?.cover || 'assets/covers/cover-aurora.jpg',
      bio: `Sharing templates, docs, and workflows on Zoom Work.`,
    };
  }

  function effectiveViewerMode() {
    return signedOut ? 'external' : (viewerMode === 'external' ? 'external' : 'org');
  }

  function exploreDynamicCover(item) {
    if (item.cat === 'templates') {
      switch (item.id) {
        case 'e1':
          return `<div class="ex-scene ex-scene-qbr">
            <div class="ex-qbr-card">
              
              <div class="ex-qbr-title">Revenue +42%</div>
              <div class="ex-qbr-bars">
                <span class="ex-bar b1"></span><span class="ex-bar b2"></span><span class="ex-bar b3"></span><span class="ex-bar b4"></span>
              </div>
            </div>
          </div>`;
        case 'e2':
          return `<div class="ex-scene ex-scene-prd">
            <div class="ex-prd-sheet">
              <div class="ex-prd-head"><span class="ex-dot-blue"></span><span class="ex-prd-h"></span></div>
              <div class="ex-prd-line w1"></div>
              <div class="ex-prd-line w2"></div>
              <div class="ex-prd-hi"><span class="ex-prd-cursor"></span></div>
              <div class="ex-prd-line w3"></div>
            </div>
          </div>`;
        case 'e3':
          return `<div class="ex-scene ex-scene-budget">
            <div class="ex-sheet-mini">
              <div class="ex-sr ex-sr-h"><span>Item</span><span>Plan</span><span>Actual</span></div>
              <div class="ex-sr"><span>Events</span><span>$24k</span><span class="ex-pill-bar"><i class="p1"></i></span></div>
              <div class="ex-sr"><span>Media</span><span>$18k</span><span class="ex-pill-bar"><i class="p2"></i></span></div>
              <div class="ex-sr ex-sr-tot"><span>=SUM</span><span>$42k</span><span class="ex-tot-val">+12%</span></div>
            </div>
          </div>`;
        case 'e4':
          return `<div class="ex-scene ex-scene-minutes">
            <div class="ex-min-sheet">
              
              <div class="ex-min-row r1"><span class="ex-chk"></span><i></i></div>
              <div class="ex-min-row r2"><span class="ex-chk"></span><i></i></div>
              <div class="ex-min-row r3"><span class="ex-chk"></span><i></i></div>
            </div>
          </div>`;
        case 'e5':
          return `<div class="ex-scene ex-scene-retro">
            <span class="ex-sticky s1">Shipped v2</span>
            <span class="ex-sticky s2">Faster QA</span>
            <span class="ex-sticky s3">Next: AI</span>
          </div>`;
        case 'e6':
          return `<div class="ex-scene ex-scene-web">
            <span class="ex-aurora-orb o1"></span>
            <span class="ex-aurora-orb o2"></span>
            <div class="ex-web-win">
              <div class="ex-web-nav"><span></span><span></span></div>
              <div class="ex-web-hero-h">Zoom Summit 2027</div>
              <div class="ex-web-cta">Register</div>
            </div>
          </div>`;
        case 'e7':
          return `<div class="ex-scene ex-scene-crm">
            <div class="ex-crm-cols">
              <div class="ex-crm-col"><span class="ex-crm-pill p-blue">Acme</span><span class="ex-crm-pill p-muted">Nova</span></div>
              <div class="ex-crm-col"><span class="ex-crm-pill p-purple ex-slide-pill">Vertex</span><span class="ex-crm-pill p-muted">Luma</span></div>
              <div class="ex-crm-col"><span class="ex-crm-pill p-green">Won ✓</span></div>
            </div>
          </div>`;
        case 'e8':
          return `<div class="ex-scene ex-scene-pitch">
            <div class="ex-pitch-slide">
              
              <span class="ex-pitch-title">Calm Studio</span>
              <span class="ex-pitch-bar"></span>
            </div>
          </div>`;
      }
    }
    if (item.cat === 'skills') {
      switch (item.id) {
        case 'k_3d':
          return `<div class="ex-skill-scene sk-threejs">
            <div class="sk-orbit o1"></div>
            <div class="sk-orbit o2"></div>
            <div class="sk-core-sphere"></div>
            <span class="sk-hud-pill">WebGL · 10k pts</span>
          </div>`;
        case 'k_film':
          return `<div class="ex-skill-scene sk-launch-film">
            <div class="sk-chrome-orb"></div>
            <div class="sk-finishes"><i></i><i></i><i></i><i></i></div>
          </div>`;
        case 'k_cfo':
          return `<div class="ex-skill-scene sk-cfo">
            <div class="sk-cfo-bars"><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i></div>
            <div class="sk-cfo-fx">=SUM(Q1:Q4)</div>
          </div>`;
        case 'k_prd':
          return `<div class="ex-skill-scene sk-prd">
            <div class="sk-prd-kpis"><span>99.9%</span><span>P0</span><span>Q2</span></div>
            <div class="sk-prd-lines"><i></i><i class="short"></i></div>
          </div>`;
        case 'k1':
          return `<div class="ex-skill-scene sk-action">
            <div class="sk-node n-src">${kitIcon('calendar', 15)}</div>
            <span class="sk-flow"><i class="sk-pulse"></i></span>
            <div class="sk-list"><span class="sk-row r1"></span><span class="sk-row r2"></span><span class="sk-row r3"></span></div>
          </div>`;
        case 'k2':
          return `<div class="ex-skill-scene sk-rewrite">
            <div class="sk-chip-draft">Draft copy…</div>
            <span class="sk-spark">${kitIcon('slider.horizontal.3', 15, 'tint-ai')}</span>
            <div class="sk-chip-polished">On-brand ✓</div>
          </div>`;
        case 'k3':
          return `<div class="ex-skill-scene sk-chart">
            <div class="sk-bars"><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i></div>
            <div class="sk-mini-slide"><span></span><i></i></div>
          </div>`;
        case 'k4':
          return `<div class="ex-skill-scene sk-rfc">
            <div class="sk-doc">
              <span class="sk-scan"></span>
              <div class="sk-doc-l"></div><div class="sk-doc-l short"></div><div class="sk-doc-l"></div>
            </div>
            <div class="sk-badge-ok">${kitIcon('checkmark', 13)}</div>
          </div>`;
        case 'k5':
          return `<div class="ex-skill-scene sk-i18n">
            <span class="sk-lang l1">EN</span>
            <span class="sk-lang l2">中文</span>
            <span class="sk-lang l3">JP</span>
            <span class="sk-lang l4">DE</span>
          </div>`;
        case 'k6':
          return `<div class="ex-skill-scene sk-comp">
            <div class="sk-matrix">
              <span class="m-cell on"></span><span class="m-cell"></span><span class="m-cell on"></span>
              <span class="m-cell"></span><span class="m-cell on"></span><span class="m-cell on"></span>
            </div>
          </div>`;
      }
    }
    return '';
  }

  function previewArt(type, item = null, coverOverride = null) {
    const dynamic = item ? exploreDynamicCover(item) : '';
    if (dynamic) {
      if (item.cat === 'skills') {
        return `<div class="resource-art art-skill-stage" aria-hidden="true">${dynamic}</div>`;
      }
      return `<div class="resource-art art-dynamic" aria-hidden="true">
        ${dynamic}
        <span class="art-icon-pill">${fileIcon(item.type || type, 20)}</span>
        <span class="template-use-pill">Use</span>
      </div>`;
    }
    const cover = coverOverride || item?.cover;
    if (cover) {
      if (item?.cat === 'images') {
        return `<div class="resource-art art-cover art-media-cover" aria-hidden="true">
          <img class="cover-img" src="${esc(cover)}" alt="" draggable="false" />
          <span class="art-cover-scrim"></span>
          <span class="art-icon-pill">${kitIcon('photo', 16)}</span>
          <span class="template-use-pill">Preview</span>
        </div>`;
      }
      const isVideo = (item?.type || type) === 'video';
      return `<div class="resource-art art-cover" aria-hidden="true">
        <img class="cover-img" src="${esc(cover)}" alt="" draggable="false" />
        <span class="art-cover-scrim"></span>
        ${isVideo ? `<span class="art-video-play">${kitIcon('play.fill', 16)}</span>` : ''}
        ${item?.dur ? `<span class="art-dur-pill">${esc(item.dur)}</span>` : ''}
        ${item ? `<span class="art-icon-pill">${fileIcon(item.type || type, 20)}</span>` : ''}
        <span class="template-use-pill">${isVideo ? 'Watch' : 'Use'}</span>
      </div>`;
    }
    return `<div class="resource-art art-doc" aria-hidden="true">
      <div class="mini-doc-sheet">
        <div class="mini-doc-head">${fileIcon(type, 18)}<div class="mini-doc-bar w50"></div></div>
        <div class="mini-doc-bar w90"></div>
        <div class="mini-doc-bar w70"></div>
      </div>
      <span class="template-use-pill">Use</span>
    </div>`;
  }

  function exploreAuthorRow(e) {
    const starred = likedExplore.has(e.id);
    const upvoted = exploreLikes.has(e.id);
    const slug = creatorSlug(e.author);
    const views = exploreViewLabel(e);
    const commentsCount = exploreCommentsFor(e.id).length;
    const badge = e.scope === 'org' ? '<span class="ex-scope-tag">Org</span>' : '';
    return `<div class="ex-card-foot ex-card-foot-2row">
      <div class="ex-foot-top">
        <div class="ex-author">
          <button type="button" class="ex-author-btn" data-creator-nav="${esc(slug)}" title="View ${esc(e.author)}'s channel">
            ${av(e.author, 20)}
            <span class="ex-author-name">${esc(e.author)}</span>
          </button>
          ${badge}
        </div>
        <span class="ex-stat-views" data-explore-views="${e.id}" data-views-suffix="1">${esc(views)} views</span>
      </div>
      <div class="ex-foot-acts">
        <button type="button" class="ex-metric-btn${upvoted ? ' is-upvoted' : ''}" data-explore-upvote="${e.id}" aria-pressed="${upvoted}" aria-label="${upvoted ? 'Remove like from' : 'Like'} ${esc(cleanExploreTitle(e.title))}">
          ${kitIcon('hand.thumbsup', 12)}
          <span>${esc(exploreUpvoteCount(e))}</span>
        </button>
        <button type="button" class="ex-metric-btn" data-explore-comments="${e.id}" aria-label="${commentsCount} comments on ${esc(cleanExploreTitle(e.title))}">
          ${kitIcon('text.bubble', 12)}
          <span data-explore-comment-count="${e.id}">${commentsCount}</span>
        </button>
        <button type="button" class="ex-like-btn${starred ? ' is-liked' : ''}" data-explore-like="${e.id}" aria-pressed="${starred}" aria-label="${starred ? 'Remove star from' : 'Star'} ${esc(cleanExploreTitle(e.title))}">
          ${kitIcon(starred ? 'star.fill' : 'star', 12, starred ? 'tint-star' : '')}
          <span>${esc(exploreLikeCount(e))}</span>
        </button>
      </div>
    </div>`;
  }

  function exploreCard(e, variant = '') {
    const title = cleanExploreTitle(e.title);
    if (e.cat === 'skills') {
      return `<article class="card ex-skill-card">
        <div class="ex-skill-media" data-explore="${e.id}">${previewArt(e.type, e)}</div>
        <div class="ex-skill-body">
          <div class="ex-skill-top">
            <button type="button" class="card-title-btn ex-skill-title" data-explore="${e.id}">${esc(title)}</button>
            <button type="button" class="lg-btn lg-btn-glass ex-try-btn" data-explore-use="${e.id}">Try</button>
          </div>
          <span class="card-desc">${esc(e.desc)}</span>
          ${exploreAuthorRow(e)}
        </div>
      </article>`;
    }
    if (e.cat === 'images') {
      const liked = likedExplore.has(e.id);
      const upvoted = exploreLikes.has(e.id);
      const slug = creatorSlug(e.author);
      return `<article class="card ex-media-card${variant === 'wide' ? ' is-wide' : ''}">
        <div class="ex-media-hit" data-explore="${e.id}">
          <img class="cover-img" src="${esc(e.cover)}" alt="${esc(title)}" draggable="false" />
          <div class="ex-media-overlay">
            <div class="ex-media-info">
              <span class="ex-media-title">${esc(title)}</span>
              <button type="button" class="ex-media-author ex-author-btn is-light" data-creator-nav="${esc(slug)}">${esc(e.author)}</button>
            </div>
            <div class="ex-media-acts">
              <button type="button" class="ex-media-like${upvoted ? ' is-upvoted' : ''}" data-explore-upvote="${e.id}" aria-pressed="${upvoted}" aria-label="Like ${esc(title)}">${kitIcon('hand.thumbsup', 12)}<span>${esc(exploreUpvoteCount(e))}</span></button>
              <button type="button" class="ex-media-like${liked ? ' is-liked' : ''}" data-explore-like="${e.id}" aria-pressed="${liked}" aria-label="Star ${esc(title)}">${kitIcon(liked ? 'star.fill' : 'star', 12, liked ? 'tint-star' : '')}<span>${esc(exploreLikeCount(e))}</span></button>
              <button type="button" class="ex-media-add" data-explore-use="${e.id}">Add to prompt</button>
            </div>
          </div>
        </div>
      </article>`;
    }
    const openAttr = e.type === 'slides' ? `data-nav="#/watch/${e.id}"` : `data-explore="${e.id}"`;
    if (e.kind === 'insight') {
      return `<article class="card ex-insight-card">
        <div class="ex-insight-art" ${openAttr}>
          <img class="cover-img" src="${esc(e.cover)}" alt="" draggable="false" />
          <span class="art-cover-scrim"></span>
          <span class="ex-read-pill">${esc(e.readTime || '4 min read')}</span>
          <span class="art-icon-pill">${fileIcon(e.type || 'canvas', 18)}</span>
        </div>
        <div class="card-body ex-card-body">
          <button type="button" class="card-title-btn" ${openAttr}>${esc(title)}</button>
          <p class="ex-insight-excerpt">${esc(e.overview || e.desc || '')}</p>
          ${exploreAuthorRow(e)}
        </div>
      </article>`;
    }
    return `<article class="card resource-card${variant === 'featured' ? ' ex-bento-featured' : ''}${e.cat === 'templates' ? ' ex-template-card' : ''}">
      <div class="resource-art-hit" ${openAttr}>${previewArt(e.type, e)}</div>
      <div class="card-body ex-card-body">
        <button type="button" class="card-title-btn" ${openAttr}>${esc(title)}</button>
        ${exploreAuthorRow(e)}
      </div>
    </article>`;
  }

  function renderExploreCollection(cat, items) {
    if (cat === 'community') {
      return `<div class="ex-bento-grid">${items.map((item, idx) => exploreCard(item, idx === 0 ? 'featured' : '')).join('')}</div>`;
    }
    if (cat === 'templates') {
      return `<div class="ex-templates-grid">${items.map((item) => exploreCard(item)).join('')}</div>`;
    }
    if (cat === 'skills') {
      return `<div class="ex-skills-grid">${items.map((item) => exploreCard(item)).join('')}</div>`;
    }
    if (cat === 'images') {
      return `<div class="ex-media-mosaic">${items.map((item, idx) => exploreCard(item, idx === 0 || idx === 3 ? 'wide' : '')).join('')}</div>`;
    }
    if (cat === 'videos') {
      return `<div class="ex-templates-grid ex-videos-grid">${items.map((item) => exploreCard(item)).join('')}</div>`;
    }
    return `<div class="ex-templates-grid">${items.map((item) => exploreCard(item)).join('')}</div>`;
  }

  function pageExplore() {
    if (!aiEnabled && exState.cat === 'skills') exState.cat = 'all';
    const cats = [
      ['all', 'For you'], ['templates', 'Templates'],
      ...(aiEnabled ? [['skills', 'Skills']] : []),
      ['images', 'Images'], ['videos', 'Videos'], ['community', 'Community'],
      ['starred', 'Starred'],
      ...(!signedOut ? [['my-channel', 'My channel']] : []),
    ];
    const list = explore.filter((e) => (aiEnabled || (e.cat !== 'skills' && e.type !== 'skill'))
      && (exState.cat === 'all' || (exState.cat === 'starred' ? likedExplore.has(e.id) : e.cat === exState.cat))
      && (signedOut ? e.scope === 'public' : (exState.scope === 'all' || e.scope === exState.scope))
      && (exState.type === 'all' || e.type === exState.type)
      && (exState.category === 'all' || e.category === exState.category)
      && (!exState.creator || e.author === exState.creator)
      && (!exState.q || `${cleanExploreTitle(e.title)} ${e.author} ${e.desc || ''} ${e.overview || ''} ${e.category || ''} ${e.type || ''}`.toLowerCase().includes(exState.q.toLowerCase())));
    const showTypes = ['templates', 'community'].includes(exState.cat);
    const showCategory = exState.cat === 'templates';

    let body;
    if (exState.cat === 'my-channel') {
      body = signedOut
        ? `<div class="prod-auth-prompt"><p>Sign in to create and manage your personal channel.</p><button type="button" class="lg-btn lg-btn-primary" data-open-auth="signin">Sign in</button></div>`
        : pageCreator('s-bixing', { embedded: true });
    } else if (signedOut && exState.cat === 'starred') {
      body = `<div class="prod-auth-prompt"><p>Sign in to view your starred templates, videos, and decks.</p><button type="button" class="lg-btn lg-btn-primary" data-open-auth="signin">Sign in</button></div>`;
    } else if (!list.length) {
      body = exState.cat === 'starred'
        ? `<div class="empty"><div class="empty-ic">${kitIcon('star', 24)}</div><span>No starred items</span></div>`
        : `<div class="empty"><div class="empty-ic">${kitIcon('magnifyingglass', 24)}</div><span>No results</span></div>`;
    } else if (exState.cat === 'all' && exState.type === 'all' && exState.category === 'all' && !exState.creator && !exState.q) {
      const sec = (cat, label, items, moreHref) => {
        if (!items.length) return '';
        return `<section class="ex-section"><div class="section-title"><h2 class="section-heading">${label}</h2>${moreHref ? `<button type="button" class="apple-link" data-nav="${moreHref}"><span>See all</span>${kitIcon('chevron.right', 13)}</button>` : ''}</div>${renderExploreCollection(cat, items)}</section>`;
      };
      const trending = list.filter((e) => e.cat === 'community' && e.kind !== 'insight').slice(0, 7);
      const templates = list.filter((e) => e.cat === 'templates').slice(0, 6);
      const insights = list.filter((e) => e.kind === 'insight').slice(0, 4);
      const skills = list.filter((e) => e.cat === 'skills').slice(0, 4);
      const videos = list.filter((e) => e.cat === 'videos').slice(0, 6);
      const media = [
        ...list.filter((e) => e.cat === 'images' && e.bgPartner),
        ...list.filter((e) => e.cat === 'images' && !e.bgPartner),
      ].slice(0, 6);
      const insightsSec = insights.length ? `<section class="ex-section"><div class="section-title"><h2 class="section-heading">Insights &amp; Spotlights</h2><button type="button" class="apple-link" data-nav="#/explore?cat=community"><span>See all</span>${kitIcon('chevron.right', 13)}</button></div><div class="ex-insights-grid">${insights.map((it) => exploreCard(it)).join('')}</div></section>` : '';
      const creatorsSec = EXPLORE_CREATORS.length ? `<section class="ex-section"><div class="section-title"><h2 class="section-heading">Featured Creators</h2>${signedOut ? '' : `<button type="button" class="apple-link" data-nav="#/explore?cat=my-channel"><span>My channel</span>${kitIcon('chevron.right', 13)}</button>`}</div><div class="ex-creators-wrap" id="exCreatorsWrap"><div class="ex-creators-strip" id="exCreatorsStrip">${EXPLORE_CREATORS.map((cr) => `<button type="button" class="ex-creator-card" data-creator-nav="${esc(creatorSlug(cr.name))}">
        <span class="ex-creator-icon">${cr.type === 'image' ? av(cr.name, 34) : fileIcon(cr.type, 34)}</span>
        <span class="ex-creator-info">
          <span class="ex-creator-name">${esc(cr.name)}${cr.verified ? kitIcon('checkmark.circle.fill', 13, 'tint-canvas') : ''}</span>
          <span class="ex-creator-count">${esc(cr.count)}</span>
        </span>
      </button>`).join('')}</div>${iconBtn('chevron.left', 'Scroll creators left', 'data-ex-creators-scroll="-1" hidden', 'ex-shelf-chev is-prev', '', 14)}${iconBtn('chevron.right', 'Scroll creators right', 'data-ex-creators-scroll="1" hidden', 'ex-shelf-chev is-next', '', 14)}</div></section>` : '';
      body = sec('community', 'Trending', trending, '#/explore?cat=community')
        + sec('templates', 'Templates', templates, '#/explore?cat=templates')
        + insightsSec
        + sec('skills', 'Skills', skills, '#/explore?cat=skills')
        + sec('videos', 'Videos', videos, '#/explore?cat=videos')
        + sec('images', 'Meeting Backgrounds & Images', media, '#/explore?cat=images')
        + creatorsSec;
    } else if (exState.cat === 'starred') {
      body = `<div class="ex-templates-grid ex-starred-grid">${list.map((item) => exploreCard(item)).join('')}</div>`;
    } else if (exState.cat === 'community') {
      const posts = list.filter((e) => e.kind !== 'insight');
      const ins = list.filter((e) => e.kind === 'insight');
      body = (posts.length ? renderExploreCollection('community', posts) : '')
        + (ins.length ? `<section class="ex-section ex-community-insights"><div class="section-title"><h2 class="section-heading">Insights &amp; Spotlights</h2></div><div class="ex-insights-grid">${ins.map((it) => exploreCard(it)).join('')}</div></section>` : '');
    } else {
      body = renderExploreCollection(exState.cat, list);
    }

    const scopeLabel = exState.scope === 'org' ? 'Org' : exState.scope === 'public' ? 'Public' : 'All';
    const searchExpanded = Boolean(exState.searchOpen || exState.q);
    return `<div class="page explore-page">
      <div class="page-head">
        <div class="page-title-row"><h1 class="page-title">Explore</h1></div>
      </div>
      <div class="page-subbar">
        ${viewTabs(cats, exState.cat, 'excat', 'explore-cats')}
        <div class="page-subbar-right">
          <div class="ex-search-wrap${searchExpanded ? ' is-expanded' : ''}" id="exSearchWrap">
            <button type="button" class="ex-search-trigger" id="exSearchBtn" aria-label="Search Explore" aria-expanded="${searchExpanded}">${kitIcon('magnifyingglass', 14)}</button>
            <label class="page-search is-compact ex-search-field">
              ${kitIcon('magnifyingglass', 14)}
              <input id="exQ" type="search" aria-label="Search Explore" placeholder="Search…" value="${esc(exState.q)}" autocomplete="off" />
              <button type="button" class="ex-search-clear" id="exSearchClear" aria-label="Close search">${kitIcon('xmark', 11)}</button>
            </label>
            <div class="ex-suggest-pop" id="exSuggestPop" data-glass="panel" hidden role="group" aria-label="Suggested topics">
              ${EX_TOPICS.map((topic) => `<button type="button" class="ex-topic-pill" data-extopic="${esc(topic)}">${esc(topic)}</button>`).join('')}
            </div>
          </div>
          ${exState.creator ? `<button type="button" class="ghost-filter-btn is-active" data-excreator-clear aria-label="Clear creator filter"><span>${esc(exState.creator)}</span>${kitIcon('xmark', 12)}</button>` : ''}
          ${showCategory ? `<button type="button" class="ghost-filter-btn${exState.category !== 'all' ? ' is-active' : ''}" data-ex-cat-menu aria-haspopup="true" aria-expanded="false">
            <span>${exState.category === 'all' ? 'Categories' : esc(exState.category)}</span>
            ${kitIcon('chevron.down', 12)}
          </button>` : ''}
          ${showTypes ? `<button type="button" class="ghost-filter-btn${exState.type !== 'all' ? ' is-active' : ''}" data-ex-type-menu aria-haspopup="true" aria-expanded="false">
            ${exState.type === 'all' ? '<span>Types</span>' : `${fileIcon(exState.type, 15)}<span>${TYPES[exState.type].label}</span>`}
            ${kitIcon('chevron.down', 12)}
          </button>` : ''}
          ${signedOut ? '' : `<button type="button" class="ghost-filter-btn${exState.scope !== 'all' ? ' is-active' : ''}" data-ex-scope-menu aria-haspopup="true" aria-expanded="false" aria-label="Scope filter">
            <span>${scopeLabel}</span>
            ${kitIcon('chevron.down', 12)}
          </button>`}
          <button type="button" class="ghost-filter-btn ex-add-btn" data-open-contribute="templates">${kitIcon('plus', 13)}<span>Add</span></button>
        </div>
      </div>
      ${body}
    </div>`;
  }

  /* ---------------- Explore Creator Channel (#/creator/:slug) ---------------- */
  function pageCreator(slug, { embedded = false } = {}) {
    syncChannelPublishesToExplore();
    const cr = getCreatorProfile(slug);
    const meName = (store.get('profile', {})?.name) || 'S. Bixing';
    const isMe = !signedOut && (cr.slug === 's-bixing' || cr.slug === creatorSlug(meName));
    const mode = effectiveViewerMode();
    const allItems = explore.filter((e) => creatorSlug(e.author) === cr.slug && (aiEnabled || (e.cat !== 'skills' && e.type !== 'skill')));
    const orgHiddenCount = mode === 'external' ? allItems.filter((e) => e.scope === 'org').length : 0;
    const visibleItems = mode === 'external' ? allItems.filter((e) => e.scope !== 'org') : allItems;
    const totalViews = visibleItems.reduce((sum, item) => sum + exploreViewCountNum(item), 0);
    const following = followedCreators.has(cr.slug);
    const followerCount = cr.followers + (following ? 1 : 0);

    const tabs = [
      ['all', 'All'],
      ['files', 'Files & Templates'],
      ['media', 'Videos & Decks'],
      ['about', 'About'],
    ];

    const filteredItems = creatorState.tab === 'files'
      ? visibleItems.filter((e) => ['templates', 'skills'].includes(e.cat) || ['canvas', 'paper', 'sheets', 'whiteboard', 'webpage', 'table'].includes(e.type))
      : creatorState.tab === 'media'
        ? visibleItems.filter((e) => e.cat === 'videos' || e.type === 'slides' || e.type === 'video' || e.cat === 'images')
        : visibleItems;

    let tabBody = '';
    if (creatorState.tab === 'about') {
      tabBody = `<div class="creator-about-grid">
        <div class="creator-about-card">
          <h3>About ${esc(cr.name)}</h3>
          <p class="creator-about-bio">${esc(cr.bio)}</p>
          <div class="creator-about-rows">
            <div class="creator-about-row"><span class="creator-about-k">Channel URL</span><button type="button" class="apple-link" data-share-creator="${esc(cr.handle)}"><span>zoom.work/${esc(cr.handle)}</span>${kitIcon('link', 13)}</button></div>
            <div class="creator-about-row"><span class="creator-about-k">Affiliation</span><span>${esc(cr.org)}</span></div>
            <div class="creator-about-row"><span class="creator-about-k">Visibility</span><span>${mode === 'external' ? 'External visitor (Public items only)' : 'Org member (Public & Org items)'}</span></div>
          </div>
        </div>
        <div class="creator-about-card">
          <h3>Channel stats</h3>
          <div class="creator-stat-list">
            <div class="creator-stat-item"><strong>${esc(formatCompactNum(totalViews))}</strong><span>Total views</span></div>
            <div class="creator-stat-item"><strong>${visibleItems.length}</strong><span>Published items</span></div>
            <div class="creator-stat-item"><strong>${esc(formatCompactNum(followerCount))}</strong><span>Followers</span></div>
          </div>
        </div>
      </div>`;
    } else if (!filteredItems.length) {
      tabBody = `<div class="empty">
        <div class="empty-ic">${kitIcon(mode === 'external' ? 'globe' : 'doc.text', 24)}</div>
        <span>${mode === 'external' && orgHiddenCount ? 'No public items yet' : 'No items in this section'}</span>
        ${isMe ? `<button type="button" class="lg-btn lg-btn-primary" data-open-publish-files>${kitIcon('plus', 13)}<span>Publish files</span></button>` : ''}
      </div>`;
    } else if (creatorState.tab === 'all' && filteredItems.length >= 2) {
      const hero = filteredItems[0];
      const rest = filteredItems.slice(1);
      const heroOpenAttr = hero.type === 'slides' ? `data-nav="#/watch/${hero.id}"` : `data-explore="${hero.id}"`;
      tabBody = `<section class="creator-spotlight">
        <article class="creator-hero-card">
          <div class="creator-hero-media" ${heroOpenAttr}>${previewArt(hero.type, hero)}</div>
          <div class="creator-hero-body">
            <div class="creator-hero-meta">
              ${hero.scope === 'org' ? '<span class="ex-scope-tag">Org</span>' : ''}
              <span class="creator-hero-type">${esc(TYPES[hero.type]?.label || 'Featured')}</span>
              <span>·</span>
              <span data-explore-views="${hero.id}" data-views-suffix="1">${esc(exploreViewLabel(hero))} views</span>
            </div>
            <button type="button" class="creator-hero-title" ${heroOpenAttr}>${esc(cleanExploreTitle(hero.title))}</button>
            <p class="creator-hero-desc">${esc(hero.desc || hero.overview || 'Featured creation from ' + cr.name + '.')}</p>
            <div class="creator-hero-foot">
              <button type="button" class="lg-btn lg-btn-glass" ${heroOpenAttr}><span>${hero.type === 'slides' ? 'Watch deck' : 'Preview'}</span></button>
              <button type="button" class="ex-metric-btn${exploreLikes.has(hero.id) ? ' is-upvoted' : ''}" data-explore-upvote="${hero.id}" aria-pressed="${exploreLikes.has(hero.id)}">${kitIcon('hand.thumbsup', 13)}<span>${esc(exploreUpvoteCount(hero))}</span></button>
              <button type="button" class="ex-metric-btn" data-explore-comments="${hero.id}">${kitIcon('text.bubble', 13)}<span data-explore-comment-count="${hero.id}">${exploreCommentsFor(hero.id).length}</span></button>
              <button type="button" class="ex-like-btn${likedExplore.has(hero.id) ? ' is-liked' : ''}" data-explore-like="${hero.id}" aria-pressed="${likedExplore.has(hero.id)}">${kitIcon(likedExplore.has(hero.id) ? 'star.fill' : 'star', 13, likedExplore.has(hero.id) ? 'tint-star' : '')}<span>${esc(exploreLikeCount(hero))}</span></button>
            </div>
          </div>
        </article>
      </section>
      <section class="ex-section">
        <div class="section-title"><h2 class="section-heading">Published work</h2></div>
        <div class="ex-templates-grid">${rest.map((item) => exploreCard(item)).join('')}</div>
      </section>`;
    } else {
      tabBody = `<div class="ex-templates-grid">${filteredItems.map((item) => exploreCard(item)).join('')}</div>`;
    }

    return `<div class="${embedded ? 'creator-embedded' : 'page'} creator-page" data-creator-slug="${esc(cr.slug)}">
      <div class="creator-banner">
        <img class="cover-img" src="${esc(cr.banner)}" alt="" draggable="false" />
        <div class="creator-banner-scrim"></div>
      </div>
      <header class="creator-header">
        <div class="creator-id-left">
          <div class="creator-avatar-wrap">${cr.slug === 's-bixing' ? `<img class="creator-avatar-img" src="assets/avatar.png" alt="${esc(cr.name)}" width="76" height="76" />` : av(cr.name, 76)}</div>
          <div class="creator-id-text">
            <div class="creator-name-row">
              <h1 class="creator-name">${esc(cr.name)}</h1>
              ${cr.verified ? `<span class="creator-verified" title="${esc(cr.org)}">${kitIcon('checkmark.circle.fill', 18, 'tint-canvas')}</span>` : ''}
              <span class="creator-org-pill">${esc(cr.org)}</span>
            </div>
            <div class="creator-meta-row">
              <span>${esc(cr.handle)}</span>
              
              <span>${esc(formatCompactNum(totalViews))} views</span>
              
              <span>${visibleItems.length} ${visibleItems.length === 1 ? 'item' : 'items'}</span>
              
              <span data-creator-followers="${esc(cr.slug)}">${esc(formatCompactNum(followerCount))} followers</span>
            </div>
            <p class="creator-bio">${esc(cr.bio)}</p>
          </div>
        </div>
        <div class="creator-actions">
          ${isMe ? `<button type="button" class="lg-btn lg-btn-primary" data-glass="button" data-glass-interactive data-glass-tint="accent" data-open-publish-files>${kitIcon('plus', 14)}<span>Publish files</span></button>`
            : `<button type="button" class="lg-btn ${following ? 'lg-btn-glass is-following' : 'lg-btn-primary'}" data-follow-creator="${esc(cr.slug)}" aria-pressed="${following}"><span>${following ? 'Following' : 'Follow'}</span></button>`}
          <button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-share-creator="${esc(cr.handle)}">${kitIcon('square.and.arrow.up', 14)}<span>Share</span></button>
        </div>
      </header>
      <div class="page-subbar creator-subbar">
        ${viewTabs(tabs, creatorState.tab, 'creator-tab', 'creator-tabs')}
        <div class="page-subbar-right">
          ${mode === 'external' && orgHiddenCount > 0 ? `<span class="creator-visibility-notice">${kitIcon('globe', 13)}<span>Public view · Org-only items hidden</span></span>` : ''}
          <button type="button" class="ghost-filter-btn creator-viewer-btn${mode === 'external' ? ' is-external' : ''}" data-viewer-mode-menu aria-haspopup="true" aria-expanded="false"${signedOut ? ' disabled title="Sign in to view Org member content"' : ''}>
            ${kitIcon(mode === 'external' ? 'globe' : 'lock', 13)}
            <span>Viewing as: ${mode === 'external' ? 'External visitor' : 'Org member'}</span>
            ${signedOut ? '' : kitIcon('chevron.down', 12)}
          </button>
        </div>
      </div>
      ${tabBody}
    </div>`;
  }

  function openPublishFilesModal() {
    if (!requireAuth('Sign in to publish files to your channel.')) return;
    const rows = files.map((f) => {
      const cfg = channelPublishes[f.id] || { published: false, scope: 'public' };
      const pub = Boolean(cfg.published);
      const scope = cfg.scope === 'org' ? 'org' : 'public';
      return `<div class="pub-file-row${pub ? ' is-published' : ''}" data-pub-row="${f.id}">
        <label class="pub-file-check">
          <input type="checkbox" data-pub-toggle="${f.id}" ${pub ? 'checked' : ''} />
          <span class="pub-file-ic">${fileIcon(f.type, 26)}</span>
          <span class="pub-file-info">
            <span class="pub-file-name">${esc(f.name)}</span>
            <span class="pub-file-meta meta-pair"><span>${esc(TYPES[f.type]?.label || f.type)}</span><span>Updated ${esc(f.updated || 'recently')}</span></span>
          </span>
        </label>
        <div class="pub-scope-seg" role="group" aria-label="Visibility for ${esc(f.name)}">
          <button type="button" class="pub-scope-btn${scope === 'public' ? ' is-active' : ''}" data-pub-scope="${f.id}:public" aria-pressed="${scope === 'public'}">${kitIcon('globe', 12)}<span>Public</span></button>
          <button type="button" class="pub-scope-btn${scope === 'org' ? ' is-active' : ''}" data-pub-scope="${f.id}:org" aria-pressed="${scope === 'org'}">${kitIcon('lock', 12)}<span>Org only</span></button>
        </div>
      </div>`;
    }).join('');
    showDialog('Publish files to your channel', `<div class="pub-modal-wrap">
      
      <div class="pub-file-list">${rows}</div>
    </div>`, { wide: true, footer: false });
  }

  /* ---------------- Product Homes ---------------- */
  const COVER = (name) => PRODUCT_COVERS[name];
  const PRODUCT_COVERS = {
    document: 'assets/covers/cover-document.jpg',
    editorial: 'assets/covers/cover-editorial.jpg',
    spatial: 'assets/covers/cover-spatial.jpg',
    freeform: 'assets/covers/cover-freeform.jpg',
    waves: 'assets/covers/cover-waves.jpg',
    sunset: 'assets/covers/cover-sunset.jpg',
    aurora: 'assets/covers/cover-aurora.jpg',
    peach: 'assets/covers/cover-peach.jpg',
    metrics: 'assets/covers/cover-metrics.jpg',
    blueprint: 'assets/covers/cover-blueprint.jpg',
    keynote: 'assets/covers/cover-keynote.jpg',
    midnight: 'assets/covers/cover-midnight.jpg',
    discovery: 'assets/template-28589.png',
    rebrand: 'assets/template-28594.png',
    academic: 'assets/template-28599.png',
    nordeni: 'assets/template-28605.png',
    proposal: 'assets/template-28610.png',
    circle: 'assets/template-28615.png',
  };
  const PRODUCTS = {
    sheets: {
      headline: 'From idea to amazing Sheets, instantly',
      placeholder: 'Describe idea, use @ for resources or / for skills…',
      blankLabel: 'Blank spreadsheet',
      meetingPrefix: 'Meeting to Sheets:',
      modes: ['Basic', 'Live'],
      hasSkills: true,
      hasTemplates: false,
      hasStyle: false,
      defaultLayout: 'list',
      templates: [
        { title: 'Meeting Minutes', kind: 'sheet-teal' },
        { title: 'Weekly Meeting', kind: 'sheet-blue' },
        { title: 'Project Gantt Chart', kind: 'sheet-gantt' },
        { title: 'Project Timeline', kind: 'sheet-amber' },
        { title: 'Work Plan List', kind: 'sheet-green' },
      ],
      ideas: [['Sales Forecast', 'System Performance Metrics'], ['Budget Tracker', 'OKR Scorecard']],
    },
    slides: {
      headline: 'Where ideas turn into visual stories',
      placeholder: 'Describe idea, use @ for resources or / for skills…',
      blankLabel: 'Blank presentation',
      meetingPrefix: 'Meeting to Slides:',
      modes: ['Classic', 'Creative'],
      hasSkills: true,
      hasTemplates: true,
      hasStyle: true,
      defaultLayout: 'grid',
      templates: [
        { title: 'Zoom Slides Everyday', kind: 'slide-everyday' },
        { title: 'Day Mode', kind: 'slide-day' },
        { title: 'Night Mode', kind: 'slide-night' },
        { title: 'Workplace', kind: 'slide-workplace' },
        { title: 'Investment Strategy', kind: 'slide-invest' },
        { title: 'Annual Report', kind: 'slide-annual' },
      ],
      ideas: [['Pitch deck', 'Weekly update', 'Product overview'], ['Quarterly review', 'Launch keynote', 'Sales kickoff']],
    },
    paper: {
      headline: 'Great ideas start on Paper',
      placeholder: 'Describe your idea, use @ for resources or / for skills…',
      blankLabel: 'Blank document',
      meetingPrefix: 'Create from',
      modes: null,
      hasSkills: true,
      hasTemplates: false,
      hasStyle: false,
      defaultLayout: 'list',
      templates: [
        { title: 'Offer Letter', kind: 'paper-offer' },
        { title: 'Basic Photo', kind: 'paper-photo' },
        { title: 'Lesson Plan', kind: 'paper-lesson' },
        { title: 'Business & Marketing', kind: 'paper-biz' },
        { title: 'Job Letter', kind: 'paper-job' },
        { title: 'Contemporary Resume', kind: 'paper-resume' },
      ],
      ideas: [['Business Letter', 'Corporate annual report', 'Medical report'], ['Research report', 'Policy brief', 'Offer letter']],
    },
    canvas: {
      headline: 'Where ideas become living docs',
      placeholder: 'Describe idea, use @ for resources or / for skills…',
      blankLabel: 'Blank canvas',
      meetingPrefix: 'Meeting to Canvas:',
      modes: null,
      hasSkills: true,
      hasTemplates: true,
      hasStyle: false,
      defaultLayout: 'list',
      templates: [
        { title: 'Meeting Notes', kind: 'canvas-notes' },
        { title: 'Product PRD', kind: 'canvas-prd' },
        { title: 'Project Tracker', kind: 'canvas-tracker' },
        { title: 'Design Review', kind: 'canvas-design' },
        { title: 'Team Wiki', kind: 'canvas-wiki' },
      ],
      ideas: [['Product PRD', 'Launch plan', 'Design critique'], ['Team wiki', 'Decision log', 'Research hub']],
    },
  };

  const productStates = {};
  const productState = (type) => (productStates[type] ||= {
    mode: PRODUCTS[type]?.modes?.[0] || 'create',
    style: 'Balanced',
    mic: false,
    draft: '',
    q: '',
    sources: [],
    theme: '',
    skillId: '',
    tab: 'recent',
    ideas: 0,
    creatorSort: false,
  });
  const currentProduct = () => { const [r] = parseHash().parts; return PRODUCTS[r] ? r : ''; };
  const productLayouts = store.get('productLayouts', { sheets: 'list', paper: 'list', canvas: 'list', slides: 'grid' });
  const getProductLayout = (type) => productLayouts[type] || PRODUCTS[type]?.defaultLayout || 'list';

  function miniTemplateArt(tpl) {
    const k = tpl.kind;
    if (k.startsWith('sheet-')) {
      const cls = k.replace('sheet-', '');
      if (cls === 'gantt') {
        return `<div class="mtpl mtpl-sheet is-gantt">
          <div class="ms-hdr"><span>Task</span><span>W1</span><span>W2</span><span>W3</span></div>
          <div class="ms-gantt-row"><i class="b1"></i></div>
          <div class="ms-gantt-row"><i class="b2"></i></div>
          <div class="ms-gantt-row"><i class="b3"></i></div>
          <div class="ms-gantt-row"><i class="b4"></i></div>
        </div>`;
      }
      return `<div class="mtpl mtpl-sheet is-${cls}">
        <div class="ms-banner">${esc(tpl.title)}</div>
        <div class="ms-grid">
          <span class="h"></span><span class="h"></span><span class="h"></span>
          <span></span><span class="pill"></span><span></span>
          <span></span><span class="pill p2"></span><span></span>
          <span></span><span class="pill"></span><span></span>
        </div>
      </div>`;
    }
    if (k.startsWith('slide-')) {
      const cls = k.replace('slide-', '');
      return `<div class="mtpl mtpl-slide is-${cls}">
        
        <strong class="msl-title">${esc(tpl.title)}</strong>
        <span class="msl-accent"></span>
      </div>`;
    }
    if (k.startsWith('paper-')) {
      const cls = k.replace('paper-', '');
      return `<div class="mtpl mtpl-paper is-${cls}">
        <div class="mp-sheet">
          ${cls === 'photo' ? '<div class="mp-photo-bar"></div>' : ''}
          <div class="mp-h">${cls === 'photo' ? 'Canyon & dune' : esc(tpl.title)}</div>
          <div class="mp-l w90"></div>
          <div class="mp-l w75"></div>
          <div class="mp-l w85"></div>
          <div class="mp-cols"><span></span><span></span></div>
        </div>
      </div>`;
    }
    const cls = k.replace('canvas-', '');
    return `<div class="mtpl mtpl-canvas is-${cls}">
      <div class="mc-sheet">
        <div class="mc-head"><span class="mc-badge"></span><span class="mc-t">${esc(tpl.title)}</span></div>
        <div class="mc-callout"></div>
        <div class="mc-checks"><span><i></i><b></b></span><span><i></i><b></b></span></div>
      </div>
    </div>`;
  }

  function prodFinderTable(list) {
    return `<div class="prod-table-wrap"><table class="table prod-table">
      <thead><tr>
        <th scope="col">Name</th>
        <th scope="col"><button type="button" class="prod-th-sort" data-prod-creator-sort><span>Creator</span>${kitIcon('chevron.down', 11)}</button></th>
        <th scope="col">Last viewed</th>
        <th scope="col" class="sr-only">Actions</th>
      </tr></thead>
      <tbody>${list.map((f) => `<tr class="row" data-row-nav="#/file/${f.id}">
        <td class="name"><div>${fileIcon(f.type, 24)}<button type="button" class="file-title-link" data-nav="#/file/${f.id}">${esc(f.name)}</button></div></td>
        <td><span class="owner-cell">${av(f.mine ? 'S. Bixing' : f.owner, 22)}<span>${f.mine ? 'You' : esc(f.owner)}</span></span></td>
        <td class="muted-cell">${esc(f.updated)}</td>
        <td class="file-row-actions">
          ${iconBtn(f.starred ? 'star.fill' : 'star', f.starred ? 'Remove from starred' : 'Star file', `data-star="${f.id}"`, `row-act${f.starred ? ' is-starred' : ''}`, f.starred ? 'tint-star' : '', 16)}
          ${iconBtn('square.and.arrow.up', `Share ${f.name}`, `data-share="file:${f.id}"`, 'row-act', '', 16)}
          ${iconBtn('ellipsis', `More options for ${f.name}`, `data-file-menu="${f.id}" aria-haspopup="true" aria-expanded="false"`, 'row-act', '', 16)}
        </td>
      </tr>`).join('')}</tbody>
    </table></div>`;
  }

  function prodSlidesGrid(list) {
    const themes = ['slide-everyday', 'slide-night', 'slide-invest', 'slide-workplace', 'slide-day', 'slide-annual'];
    return `<div class="prod-slides-grid">${list.map((f, i) => `<article class="card prod-slide-card">
      <div class="prod-slide-thumb" data-nav="#/file/${f.id}">
        <div class="mtpl mtpl-slide is-${themes[i % themes.length].replace('slide-', '')} is-lg">
          
          <strong class="msl-title">${esc(f.name)}</strong>
          <span class="msl-accent"></span>
        </div>
        <div class="card-actions" data-glass="pill">
          ${iconBtn(f.starred ? 'star.fill' : 'star', f.starred ? 'Remove from starred' : 'Star', `data-star="${f.id}"`, f.starred ? 'is-starred' : '', f.starred ? 'tint-star' : '', 15)}
          ${iconBtn('ellipsis', `More options for ${f.name}`, `data-file-menu="${f.id}" aria-haspopup="true" aria-expanded="false"`, '', '', 15)}
        </div>
      </div>
      <div class="card-body">
        <button type="button" class="file-title-link card-title-clamp" data-nav="#/file/${f.id}">${esc(f.name)}</button>
        <span class="card-meta">Opened ${esc(f.updated.toLowerCase())}</span>
      </div>
    </article>`).join('')}</div>`;
  }

  function productFiles(type) {
    const label = TYPES[type].label;
    if (signedOut) {
      return `<div class="prod-auth-prompt">
        <p>Sign in to see your recent ${esc(label)}</p>
        <button type="button" class="lg-btn lg-btn-primary" data-open-auth="signin">Sign in</button>
      </div>`;
    }
    const st = productState(type);
    const q = st.q.trim().toLowerCase();
    const list = files.filter((f) => f.type === type && inFileTab(f, st.tab) && (!q || `${f.name} ${f.location} ${f.owner}`.toLowerCase().includes(q)));
    if (st.creatorSort) list.sort((a, b) => a.owner.localeCompare(b.owner));
    else if (filesState.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) return `<div class="empty"><span>${q ? 'No matches' : 'No files'}</span></div>`;
    const layout = getProductLayout(type);
    if (layout === 'list') return prodFinderTable(list);
    return type === 'slides' ? prodSlidesGrid(list) : `<div class="grid prod-file-grid">${list.map(fileCard).join('')}</div>`;
  }

  // Updates the library in place so tabs, layout and live search keep scroll position and focus.
  function refreshProductFiles() {
    const type = currentProduct();
    const host = $('#prodFiles');
    if (!type || !host) return;
    const layout = getProductLayout(type);
    host.innerHTML = productFiles(type);
    $$('[data-prod-tab]', view).forEach((el) => el.setAttribute('aria-selected', String(el.dataset.prodTab === productState(type).tab)));
    $$('[data-prod-layout]', view).forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.prodLayout === layout)));
    refreshGlass(view);
  }

  function pageProduct(type) {
    const p = PRODUCTS[type];
    const st = productState(type);
    const label = TYPES[type].label;
    const layout = getProductLayout(type);
    const meeting = meetings[0];
    const tabs = [['recent', 'Recent'], ['starred', 'Starred'], ['mine', 'Created by me'], ['shared', 'Shared with me']];
    const prodSkill = st.skillId ? getSkillById(st.skillId) : null;
    const prodPlaceholder = prodSkill ? skillPlaceholder(prodSkill) : p.placeholder;
    return `<div class="page product-page prod-tint-${type}${aiEnabled ? '' : ' is-ai-off'}">
      ${aiEnabled ? `<section class="prod-hero">
        ${fileIcon(type, 52, 'prod-icon-3d')}
        <h1 class="create-title prod-headline">${esc(p.headline)}</h1>
        <div class="prompt prod-composer" id="prodComposer" data-glass="composer">
          <div class="prompt-context">
            <button type="button" class="context-chip product-chip" data-dismiss-product="${type}" aria-label="Back to Home" title="Back to Home">${fileIcon(type, 16)}<span>${esc(label)}</span>${kitIcon('xmark', 12)}</button>
            ${prodSkill ? `<button type="button" class="context-chip skill-chip" data-clear-prod-skill aria-label="Remove skill ${esc(prodSkill.shortName)}">${kitIcon('slider.horizontal.3', 13, 'tint-ai')}<span>${esc(prodSkill.shortName)}</span>${kitIcon('xmark', 12)}</button>` : ''}
            ${st.sources.map((x, i) => `<button type="button" class="context-chip" data-remove-source="${i}" aria-label="Remove ${esc(x.title)}">${fileIcon(x.type || 'canvas', 16)}<span>${esc(x.title)}</span>${kitIcon('xmark', 12)}</button>`).join('')}
          </div>
          <textarea id="prodPrompt" class="composer-textarea" rows="2" data-type="${type}" aria-label="Describe your ${label}" placeholder="${esc(prodPlaceholder)}">${esc(st.draft)}</textarea>
          <div class="prompt-bar">
            <div class="prompt-left">
              <button type="button" class="composer-icon-btn" id="attachBtn" data-glass="pill" data-glass-interactive aria-label="Add context" aria-haspopup="true" aria-expanded="false" title="Add context">${kitIcon('plus', 18)}</button>
              ${p.modes ? `<div class="mode-seg prod-mode-seg" data-glass="segmented" data-glass-key="prod-mode-${type}" data-lg-key="prod-mode-${type}" role="group" aria-label="Generation mode">
                ${p.modes.map((md) => `<button type="button" class="lg-seg-btn" data-prod-submode="${md}" aria-pressed="${st.mode === md}">${md}</button>`).join('')}
              </div>` : ''}
              ${p.hasSkills ? `<button type="button" class="prod-option${st.skillId ? ' is-active' : ''}" id="prodSkillsBtn" data-prod-skills aria-haspopup="true" aria-expanded="false">${kitIcon('slider.horizontal.3', 14, 'tint-ai')}<span>Skills</span></button>` : ''}
              ${p.hasTemplates ? `<button type="button" class="prod-option" data-prod-themes aria-haspopup="true" aria-expanded="false">${kitIcon('paintpalette', 14)}<span>${st.theme ? titleCase(st.theme) : 'Templates'}</span></button>` : ''}
            </div>
            <div class="prompt-right">
              ${p.hasStyle ? `<button type="button" class="prod-option" data-prod-style aria-haspopup="true" aria-expanded="false">${kitIcon('paintpalette', 13, 'tint-ai')}<span>${esc(st.style)}</span></button>` : ''}
              <button type="button" class="composer-icon-btn prod-mic-btn${st.mic ? ' is-listening' : ''}" data-prod-mic aria-label="Voice dictation" aria-pressed="${st.mic}" title="Voice dictation">${kitIcon('mic', 16)}</button>
              <button type="button" class="prod-send" data-prod-gen="${type}" aria-label="Create" title="Create"${st.draft.trim() ? '' : ' disabled'}>${kitIcon('arrow.up', 18)}</button>
            </div>
          </div>
        </div>
        <div class="suggestions prod-ideas">
          ${meeting ? `<button type="button" class="suggest-chip prod-meeting-chip" data-prod-meeting="${meeting.id}"><span class="prod-meeting-pre">${esc(p.meetingPrefix)}</span>${kitIcon('calendar', 14, 'tint-canvas')}<span>${esc(meeting.title)}</span></button>` : ''}
          ${p.ideas[st.ideas].map((idea) => `<button type="button" class="suggest-chip" data-prod-idea="${esc(idea)}">${esc(idea)}</button>`).join('')}
          ${iconBtn('arrow.clockwise', 'More ideas', 'data-prod-ideas', 'suggest-refresh', '', 16)}
        </div>
      </section>` : `<div class="prod-head-clean">
        <div class="prod-head-left">
          ${fileIcon(type, 36, 'prod-icon-3d')}
          <h1 class="page-title">${esc(label)}</h1>
        </div>
      </div>`}

      <section aria-label="Create">
        <div class="section-title"><h2 class="section-heading">Create</h2><button type="button" class="apple-link" data-template-picker="${type}"><span>All templates</span>${kitIcon('chevron.right', 13)}</button></div>
        <div class="prod-start">
          <div class="prod-start-tiles">
            <button type="button" class="prod-tile prod-tile-blank" data-create="${type}">${kitIcon('plus', 17)}<span>${esc(p.blankLabel)}</span></button>
            <button type="button" class="prod-tile" data-upload="${type}">${kitIcon('arrow.up.to.line', 17)}<span>Import files</span></button>
          </div>
          <div class="prod-shelf">
            <div class="prod-shelf-track" id="prodShelf">${p.templates.map((tpl) => `<button type="button" class="prod-template" data-product-template="${type}" data-name="${esc(tpl.title)}">
              <span class="prod-template-art">${miniTemplateArt(tpl)}</span>
              <span class="prod-template-name">${esc(tpl.title)}</span>
            </button>`).join('')}</div>
            ${iconBtn('chevron.left', 'Previous templates', 'data-prod-shelf="-1" data-glass="pill" data-glass-interactive hidden', 'prod-shelf-btn is-prev', '', 15)}
            ${iconBtn('chevron.right', 'More templates', 'data-prod-shelf="1" data-glass="pill" data-glass-interactive', 'prod-shelf-btn is-next', '', 15)}
          </div>
        </div>
      </section>

      <section aria-label="${label} files">
        <div class="page-subbar prod-files-head">
          <div class="page-tabs" role="tablist" aria-label="${label} files">${tabs.map(([key, name]) => `<button type="button" role="tab" class="page-tab" data-prod-tab="${key}" aria-selected="${st.tab === key}">${name}</button>`).join('')}</div>
          <div class="page-subbar-right shelf-head-right">
            <label class="page-search is-compact">
              ${kitIcon('magnifyingglass', 14)}
              <input id="prodSearch" type="search" aria-label="Search ${label}" placeholder="Search" value="${esc(st.q)}" autocomplete="off" />
            </label>
            <div class="seg" data-glass="segmented" data-glass-key="prod-layout-${type}" data-lg-key="prod-layout-${type}" role="group" aria-label="Layout">
              <button type="button" class="seg-icon-btn" data-prod-layout="grid" aria-label="Grid view" aria-pressed="${layout === 'grid'}" title="Grid view">${kitIcon('square.grid.2x2', 16)}</button>
              <button type="button" class="seg-icon-btn" data-prod-layout="list" aria-label="List view" aria-pressed="${layout === 'list'}" title="List view">${kitIcon('list.bullet', 16)}</button>
            </div>
            <button type="button" class="ghost-filter-btn${filesState.sort !== 'recent' ? ' is-active' : ''}" data-file-sort aria-label="Sort files" aria-haspopup="true" aria-expanded="false" title="Sort">${kitIcon('ellipsis', 15)}</button>
          </div>
        </div>
        <div id="prodFiles">${productFiles(type)}</div>
      </section>
    </div>`;
  }

  function bindProduct() {
    const type = currentProduct();
    if (!type) return;
    const st = productState(type);
    const ps = $('#prodSearch');
    if (ps) ps.addEventListener('input', () => { st.q = ps.value; refreshProductFiles(); });
    const prompt = $('#prodPrompt');
    if (prompt) {
      const fit = () => { prompt.style.height = 'auto'; prompt.style.height = Math.min(prompt.scrollHeight, 180) + 'px'; };
      fit();
      prompt.addEventListener('input', () => {
        st.draft = prompt.value;
        $('[data-prod-gen]', view).disabled = !prompt.value.trim();
        fit();
        if (prompt.value === '/') {
          const anchor = $('#prodSkillsBtn', view) || prompt;
          openSkillPickerPopover(anchor, {
            docType: type,
            activeSkillId: st.skillId,
            onSelect(sid) {
              st.skillId = sid || '';
              if (st.draft === '/') st.draft = '';
              route();
              $('#prodPrompt')?.focus();
            },
          });
        }
      });
      prompt.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); generateProduct(type); } });
    }
    const q = $('#prodQ');
    q?.addEventListener('input', () => { st.q = q.value; refreshProductFiles(); });
    const shelf = $('#prodShelf');
    if (shelf) {
      const update = () => {
        if (!shelf.isConnected) { observer.disconnect(); return; }
        const max = shelf.scrollWidth - shelf.clientWidth;
        const start = shelf.scrollLeft > 4;
        const end = shelf.scrollLeft < max - 4;
        shelf.classList.toggle('fade-start', start);
        shelf.classList.toggle('fade-end', end);
        $('[data-prod-shelf="-1"]', view).hidden = !start;
        $('[data-prod-shelf="1"]', view).hidden = !end;
      };
      const observer = new ResizeObserver(update);
      shelf.addEventListener('scroll', update, { passive: true });
      observer.observe(shelf);
    }
  }

  function setProductPrompt(text) {
    const prompt = $('#prodPrompt');
    if (!prompt) return;
    prompt.value = text;
    prompt.dispatchEvent(new Event('input'));
    prompt.focus();
    prompt.setSelectionRange(text.length, text.length);
    $('#view').scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------------- Full-Screen Apple Studio Editors (`#/file/:id`) ---------------- */
  const editorSlides = new Map();
  let slideRailOpen = true;
  let webViewMode = 'preview';     // 'preview' | 'split' | 'code'
  let webViewport = 'desktop';     // 'desktop' | 'tablet' | 'mobile'
  let boardActiveColor = 'yellow';
  let boardZoom = 1;
  let activeSheetRef = 'B2';
  let editorAiOpen = false;
  let editorAiPrefill = '';

  function computeSheetStats(cells, col = 'B') {
    const evalMap = window.PiHarness?.evalSheet ? window.PiHarness.evalSheet(cells || {}) : {};
    const colNums = [];
    const allNums = [];
    for (const [ref, entry] of Object.entries(evalMap)) {
      if (!entry.isNumeric || entry.error || entry.isFormula) continue;
      allNums.push(entry.value);
      const m = /^([A-Z]+)\d+$/.exec(ref);
      if (m && m[1] === col) colNums.push(entry.value);
    }
    const pool = colNums.length >= 2 ? colNums : allNums;
    if (!pool.length) return '';
    const sum = pool.reduce((a, b) => a + b, 0);
    const avg = sum / pool.length;
    const fmt = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
    return `Sum ${fmt.format(sum)} · Avg ${fmt.format(avg)}`;
  }

  function countWords(text) {
    const trimmed = (text || '').trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }

  function renderDocHtml(data) {
    if (data.html) return data.html;
    const body = data.body ?? '';
    return esc(body).replace(/\n/g, '<br>');
  }

  function setSavedDot(ok) {
    const dot = $('#savedLabel');
    if (!dot) return;
    dot.classList.remove('is-saving', 'is-saved', 'is-error');
    if (ok) {
      dot.classList.add('is-saved');
      dot.title = 'Saved';
      dot.setAttribute('aria-label', 'Saved');
    } else {
      dot.classList.add('is-error');
      dot.title = 'Storage full';
      dot.setAttribute('aria-label', 'Storage full');
    }
  }

  function renderSlideCanvasInner(slide, editable = true) {
    const layout = SLIDE_LAYOUTS.includes(slide.layout) ? slide.layout : 'cover';
    const ce = editable ? 'contenteditable="plaintext-only"' : '';
    const title = slide.title || '';
    const subtitle = slide.subtitle || slide.body || '';

    if (layout === 'bullets') {
      const items = Array.isArray(slide.bullets) && slide.bullets.length
        ? slide.bullets
        : (slide.body || '').split('\n').map((s) => s.replace(/^[•\-*]\s*/, '').trim()).filter(Boolean);
      const list = items.length ? items : ['Key point one', 'Key point two', 'Key point three'];
      return `<div class="sl-layout sl-bullets">
        <h1 ${ce} data-slide-field="title" data-placeholder="Slide title" aria-label="Slide title">${esc(title)}</h1>
        <ul class="sl-bullet-list">${list.map((b, idx) => `<li ${ce} data-slide-bullet="${idx}" data-placeholder="Point">${esc(b)}</li>`).join('')}</ul>
      </div>`;
    }
    if (layout === 'split') {
      const leftH = slide.left?.heading || 'Current';
      const leftText = Array.isArray(slide.left?.bullets) ? slide.left.bullets.join('\n') : (slide.left?.body || slide.body || '');
      const rightH = slide.right?.heading || 'Next';
      const rightText = Array.isArray(slide.right?.bullets) ? slide.right.bullets.join('\n') : (slide.right?.body || '');
      return `<div class="sl-layout sl-split">
        <h1 ${ce} data-slide-field="title" data-placeholder="Slide title" aria-label="Slide title">${esc(title)}</h1>
        <div class="sl-split-cols">
          <div class="sl-col">
            <h3 ${ce} data-slide-sub="left.heading" data-placeholder="Column title">${esc(leftH)}</h3>
            <p ${ce} data-slide-sub="left.body" data-placeholder="Add points…">${esc(leftText)}</p>
          </div>
          <div class="sl-col">
            <h3 ${ce} data-slide-sub="right.heading" data-placeholder="Column title">${esc(rightH)}</h3>
            <p ${ce} data-slide-sub="right.body" data-placeholder="Add points…">${esc(rightText)}</p>
          </div>
        </div>
      </div>`;
    }
    if (layout === 'metrics') {
      const metrics = Array.isArray(slide.metrics) && slide.metrics.length
        ? slide.metrics.slice(0, 3)
        : [{ label: 'Metric', value: '94%', delta: '+8%' }, { label: 'Growth', value: '2.4×', delta: 'QoQ' }, { label: 'Score', value: '4.9', delta: 'CSAT' }];
      return `<div class="sl-layout sl-metrics">
        <h1 ${ce} data-slide-field="title" data-placeholder="Key metrics" aria-label="Slide title">${esc(title)}</h1>
        <div class="sl-metrics-grid">${metrics.map((m, idx) => `<div class="sl-metric-card">
          <div class="sl-metric-val" ${ce} data-slide-metric="${idx}:value">${esc(m.value)}</div>
          <div class="sl-metric-lbl" ${ce} data-slide-metric="${idx}:label">${esc(m.label)}</div>
          ${m.delta ? `<div class="sl-metric-delta" ${ce} data-slide-metric="${idx}:delta">${esc(m.delta)}</div>` : ''}
        </div>`).join('')}</div>
      </div>`;
    }
    if (layout === 'quote') {
      const quote = slide.quote || slide.body || title;
      const attr = slide.attribution || slide.subtitle || '';
      return `<div class="sl-layout sl-quote">
        <div class="sl-quote-mark" aria-hidden="true">“</div>
        <blockquote ${ce} data-slide-field="quote" data-placeholder="Add a quote…">${esc(quote)}</blockquote>
        <cite ${ce} data-slide-field="attribution" data-placeholder="Attribution">${esc(attr)}</cite>
      </div>`;
    }
    // Default: cover
    return `<div class="sl-layout sl-cover">
      <h1 ${ce} data-slide-field="title" data-placeholder="Slide title" aria-label="Slide title">${esc(title)}</h1>
      <p ${ce} data-slide-field="body" data-placeholder="Add a subtitle" aria-label="Slide text">${esc(subtitle)}</p>
      <span class="sl-accent-bar" aria-hidden="true"></span>
    </div>`;
  }

  function renderSlideThumbMini(s, theme) {
    const layout = SLIDE_LAYOUTS.includes(s.layout) ? s.layout : 'cover';
    const sub = s.subtitle || (Array.isArray(s.bullets) ? s.bullets.join(' · ') : s.quote || s.body || '');
    return `<span class="slide-thumb-frame slide-theme-${esc(theme)} layout-${esc(layout)}">
      <span class="slide-thumb-title">${esc(s.title || 'Untitled slide')}</span>
      ${layout === 'metrics' && Array.isArray(s.metrics)
        ? `<span class="slide-thumb-metrics">${s.metrics.slice(0, 3).map((m) => `<span>${esc(m.value)}</span>`).join('')}</span>`
        : `<span class="slide-thumb-body">${esc(sub)}</span>`}
    </span>`;
  }

  function editorAiQuickChips(type) {
    if (type === 'slides') return [['Add slide', 'Add a concise summary slide'], ['Metrics', 'Add a KPI metrics slide'], ['Polish', 'Tighten copy across slides']];
    if (type === 'sheets' || type === 'table') return [['Add Total', 'Add a Total row with SUM formulas'], ['Add row', 'Add a new forecast row with formulas']];
    if (type === 'webpage') return [['Dark mode', 'Switch to a refined dark theme'], ['Pricing', 'Add a 3-tier pricing section'], ['Polish', 'Enhance hero visuals and typography']];
    if (type === 'whiteboard' || type === 'diagram') return [['Brainstorm', 'Brainstorm 4 clustered ideas'], ['Next steps', 'Add 2 concrete action notes']];
    return [['Polish', 'Polish tone and clarity'], ['Expand', 'Expand with concrete milestones'], ['Shorten', 'Make more concise']];
  }


  /* ---------------- Real-Time Streaming AI Engine (Wave 18) ---------------- */
  const editorChats = store.get('editorChats', {});
  let pendingCreateStream = null;
  let activeChatStream = null;   // { handle, timer, threadId, msgIndex }
  let activeEditorStream = null; // { handle, timer, fileId, turnId }

  function persistEditorChats() {
    const trimmed = {};
    Object.keys(editorChats).slice(-20).forEach((k) => { trimmed[k] = (editorChats[k] || []).slice(-16); });
    store.set('editorChats', trimmed);
  }

  function appendInlineCaret(html, cls = 'ai-caret') {
    const caret = `<span class="${cls}" aria-hidden="true"></span>`;
    const str = String(html || '');
    if (!str) return caret;
    const m = /(<\/(?:p|li|blockquote|h[1-6])>\s*(?:<\/(?:ul|ol|div)>\s*)*)$/i.exec(str);
    return m ? str.slice(0, m.index) + caret + m[1] : str + caret;
  }

  function renderAiProcessCardHtml(turn) {
    const running = Boolean(turn.running);
    const steps = turn.steps || [];
    const reasoning = turn.reasoning || '';
    if (!running && !reasoning && !steps.length) return '';
    const open = turn.processOpen !== undefined ? turn.processOpen : running;
    const secs = ((turn.thinkingMs || 0) / 1000).toFixed(1);
    const stepSuffix = steps.length ? ` · ${steps.length} ${steps.length === 1 ? 'step' : 'steps'}` : '';
    const headLabel = running
      ? (turn.thinking ? `Thinking… ${secs}s` : (steps.find((s) => !s.done)?.label || 'Generating…'))
      : (turn.stopped ? 'Stopped' : `Thought for ${secs}s${stepSuffix}`);
    return `<div class="ai-process-card${running ? ' is-running' : ''}${open ? ' is-open' : ''}" data-process-card>
      <button type="button" class="ai-process-head" data-toggle-process aria-expanded="${open}">
        ${kitIcon('chevron.right', 11, 'ai-proc-chev')}
        <span class="ai-proc-status-ic">${running ? '<span class="ai-pulse-dot"></span>' : kitIcon('checkmark.circle.fill', 13, 'tint-green')}</span>
        <span class="ai-proc-label">${esc(headLabel)}</span>
      </button>
      <div class="ai-process-body"${open ? '' : ' hidden'}>
        ${reasoning ? `<div class="ai-thought-stream">${esc(reasoning)}</div>` : ''}
        ${steps.length ? `<div class="ai-step-list">${steps.map((st) => `<div class="ai-step-row${st.done ? ' is-done' : ' is-active'}">
          <span class="ai-step-ic">${st.done ? kitIcon('checkmark.circle.fill', 13, 'tint-green') : '<span class="ai-step-spin"></span>'}</span>
          <span class="ai-step-glyph">${kitIcon(st.icon || 'cpu', 12)}</span>
          <span class="ai-step-lbl">${esc(st.label)}</span>
          ${st.detail ? `<span class="ai-step-detail">${esc(st.detail)}</span>` : ''}
        </div>`).join('')}</div>` : ''}
      </div>
    </div>`;
  }

  const EDITOR_AI_STARTERS = {
    canvas: [
      { icon: 'doc.text.magnifyingglass', title: 'Summarize this doc', sub: 'Distill key points into an executive brief', prompt: 'Summarize this document into a concise executive brief with key takeaways' },
      { icon: 'point.3.connected.trianglepath.dotted', title: 'Generate mind map', sub: 'Structure core themes and branches', prompt: 'Generate a structured mind map outline of the core themes and sub-topics in this doc' },
      { icon: 'checklist', title: 'Extract action items', sub: 'List owners, deliverables, and next steps', prompt: 'Extract clear action items with suggested owners and next steps' },
    ],
    paper: [
      { icon: 'doc.text.magnifyingglass', title: 'Summarize this doc', sub: 'Create a tight one-paragraph abstract', prompt: 'Summarize this document into a crisp executive abstract' },
      { icon: 'wand.and.stars', title: 'Improve writing & tone', sub: 'Elevate clarity, flow, and precision', prompt: 'Improve the writing clarity, tone, and editorial flow of this document' },
      { icon: 'textformat.size', title: 'Polish formatting', sub: 'Organize headings and clean paragraphs', prompt: 'Polish the structure with clear headings, callouts, and well-paced paragraphs' },
    ],
    sheets: [
      { icon: 'function', title: 'Add summary formulas', sub: 'Insert Total, Average, and variance rows', prompt: 'Add a Total row with SUM formulas and a variance summary' },
      { icon: 'chart.bar.xaxis', title: 'Analyze trends', sub: 'Highlight top drivers and anomalies', prompt: 'Analyze the key numeric trends and add an executive summary row' },
      { icon: 'slider.horizontal.3', title: 'Format table', sub: 'Clean headers, alignment, and structure', prompt: 'Organize and format the spreadsheet columns cleanly with clear headers' },
    ],
    slides: [
      { icon: 'doc.text.magnifyingglass', title: 'Summarize the deck', sub: 'One clear narrative of your whole deck', prompt: 'Summarize this entire deck into a clear executive takeaway slide' },
      { icon: 'wand.and.stars', title: 'Improve writing & tone', sub: 'Tighten headlines and sharpen bullets', prompt: 'Tighten every slide headline and sharpen the bullet copy across this deck' },
      { icon: 'note.text', title: 'Generate speaker notes', sub: 'Draft natural presenter talking points', prompt: 'Generate concise speaker notes for the current slide' },
    ],
  };

  function renderEditorAiThreadHtml(fileId, fileType) {
    const turns = editorChats[fileId] || [];
    if (!turns.length) {
      const starters = EDITOR_AI_STARTERS[fileType] || EDITOR_AI_STARTERS.canvas;
      return `<div class="editor-ai-empty">
        <span class="eai-star-emblem" aria-hidden="true">${kitIcon('text.bubble', 24)}</span>
        <div class="editor-ai-empty-title">Hi S. Bixing!</div>
        <p class="editor-ai-empty-sub">How can I help you?</p>
        <div class="eai-starter-list">${starters.map((st) => `<button type="button" class="eai-starter-card" data-editor-ai-quick="${esc(st.prompt)}">
          <span class="eai-starter-ic">${kitIcon(st.icon, 16, 'tint-ai')}</span>
          <span class="eai-starter-copy"><strong>${esc(st.title)}</strong><span>${esc(st.sub)}</span></span>
        </button>`).join('')}</div>
      </div>`;
    }
    return turns.map((t) => `<div class="eai-turn" data-eai-turn="${esc(t.id)}">
      <div class="eai-user-bubble">${esc(t.prompt)}</div>
      <div class="eai-assistant">
        <div class="eai-process-host">${renderAiProcessCardHtml(t)}</div>
        <div class="eai-reply-body">${t.reply ? (t.running ? appendInlineCaret(renderAnswerHtml(t.reply), 'ai-caret') : renderAnswerHtml(t.reply)) : ''}</div>
        ${t.stopped ? '<span class="ai-stopped-tag">Stopped</span>' : ''}
        ${!t.running && t.suggestions?.length ? `<div class="editor-ai-suggests">${t.suggestions.map((sg) => `<button type="button" class="ai-quick-chip" data-editor-ai-quick="${esc(sg)}">${esc(sg)}</button>`).join('')}</div>` : ''}
      </div>
    </div>`).join('');
  }

  function stopActiveEditorStream() {
    if (!activeEditorStream) return;
    if (activeEditorStream.timer) clearInterval(activeEditorStream.timer);
    try { activeEditorStream.handle?.abort?.(); } catch {}
    activeEditorStream = null;
  }

  function stopActiveChatStream() {
    if (!activeChatStream) return;
    if (activeChatStream.timer) clearInterval(activeChatStream.timer);
    try { activeChatStream.handle?.abort?.(); } catch {}
    activeChatStream = null;
  }

  function launchStreamingCreate(type, prompt, { sources = [], template = null, theme = '', skillId = null } = {}) {
    stopActiveEditorStream();
    const starterContent = type === 'slides'
      ? { theme: theme || 'studio', slides: [{ layout: 'cover', title: titleFromBrief(prompt), subtitle: 'Generating slides…', body: '' }] }
      : type === 'sheets'
        ? { rows: 12, cols: 6, cells: {} }
        : type === 'webpage'
          ? { html: '' }
          : type === 'whiteboard' || type === 'diagram'
            ? { notes: [] }
            : { html: '<p></p>', body: '', sources };
    const f = createFile(type, template?.[0] || titleFromBrief(prompt), { content: starterContent }, { open: false });
    if (type === 'webpage') webViewMode = 'preview';
    editorAiOpen = true;
    editorAiPrefill = '';
    editorSkillId = skillId || null;
    pendingCreateStream = { fileId: f.id, prompt, type, sources, template, theme, skillId };
    location.hash = '#/file/' + f.id;
    route();
  }

  let lastWebFramePush = 0;
  function stripHtmlFences(raw) {
    let s = String(raw || '').trim();
    const fenced = s.match(/```(?:html)?\s*\n?([\s\S]*?)```/i);
    if (fenced) s = fenced[1].trim();
    const docMatch = s.match(/(<!doctype\s+html[\s\S]*<\/html>|<html[\s\S]*<\/html>)/i);
    if (docMatch) s = docMatch[1].trim();
    return s;
  }

  function pushWebpageDom(code, forceFrame = false) {
    const clean = stripHtmlFences(code);
    const codeEl = $('#webCodeEditor', view) || $('#webCode', view);
    if (codeEl && codeEl.value !== clean) {
      codeEl.value = clean;
      codeEl.scrollTop = codeEl.scrollHeight;
    }
    const now = performance.now();
    if (forceFrame || now - lastWebFramePush >= 280) {
      lastWebFramePush = now;
      const frame = $('#webPreviewFrame', view) || $('#webPreview', view);
      if (frame) frame.srcdoc = clean;
    }
    return clean;
  }

  function applyDocStreamChunk(f, ev) {
    const data = f.content || (f.content = {});
    if (ev.type === 'doc_title_delta' && ev.title) {
      f.name = ev.title;
      const titleInput = $('.editor-title-field', view);
      if (titleInput && titleInput.value !== ev.title) titleInput.value = ev.title;
      return;
    }
    if (ev.type !== 'doc_chunk') return;
    const c = ev.content;
    if (f.type === 'canvas' || f.type === 'paper' || f.type === 'notes') {
      const htmlStr = typeof c === 'string' ? c : (c?.html || c?.body || '');
      data.html = htmlStr;
      const bodyEl = $('[data-body]', view);
      if (bodyEl) {
        bodyEl.innerHTML = appendInlineCaret(htmlStr, 'ai-doc-caret');
        const words = (bodyEl.innerText || '').trim().split(/\s+/).filter(Boolean).length;
        const wc = $('#wordCountPill', view);
        if (wc) wc.textContent = f.type === 'paper' ? `Words: ${words}` : `${words} ${words === 1 ? 'word' : 'words'}`;
        const eb = $('.editor-body', view);
        if (eb && eb.scrollHeight - eb.scrollTop - eb.clientHeight < 180) eb.scrollTop = eb.scrollHeight;
      }
    } else if (f.type === 'slides') {
      const slides = Array.isArray(c?.slides) ? c.slides : (Array.isArray(c) ? c : null);
      if (slides && slides.length) {
        data.slides = slides;
        if (c?.theme) data.theme = c.theme;
        const idx = clamp(ev.activeSlideIdx ?? (slides.length - 1), 0, slides.length - 1);
        editorSlides.set(f.id, idx);
        const theme = data.theme || 'studio';
        const rail = $('.slides-rail', view);
        if (rail) {
          rail.innerHTML = slides.map((sl, i) => `<button type="button" class="slide-thumb-card" data-slide="${i}" data-slide-idx="${i}" aria-current="${i === idx}">
            <span class="slide-thumb-num">${i + 1}</span>
            ${renderSlideThumbMini(sl, theme)}
          </button>`).join('') + `<button type="button" class="slide-add-btn" data-add-slide aria-label="Add slide">${kitIcon('plus', 15)}<span>New slide</span></button>`;
        }
        const stage = $('.slide-stage', view);
        if (stage) {
          stage.innerHTML = renderSlideStage(slides[idx], theme);
          const caretHost = $('.slide-body-field, .slide-title-field', stage);
          if (caretHost) caretHost.insertAdjacentHTML('beforeend', '<span class="ai-doc-caret" aria-hidden="true"></span>');
        }
        const cnt = $('#slideCounter', view);
        if (cnt) cnt.textContent = `Slide ${idx + 1} / ${slides.length}`;
        const notesTa = $('#slideSpeakerNotes', view);
        if (notesTa) notesTa.value = slides[idx]?.notes || '';
      }
    } else if (f.type === 'sheets' || f.type === 'table') {
      if (c?.cells) {
        data.cells = c.cells;
        const table = $('.sheet-table', view);
        if (table) {
          const evMap = ev.evaluated || {};
          $$('td[data-cell]', table).forEach((td) => {
            const ref = td.dataset.cell;
            td.classList.toggle('is-ai-writing-cell', ref === ev.activeCell);
            if (ref in c.cells) {
              const shown = ref in evMap ? String(evMap[ref]) : String(c.cells[ref]);
              if (td.innerText !== shown) td.innerText = shown;
            }
          });
        }
      }
    } else if (f.type === 'webpage') {
      const rawCode = typeof c === 'string' ? c : (c?.html || '');
      const clean = pushWebpageDom(rawCode, Boolean(ev.previewReady));
      data.html = clean;
    } else if (f.type === 'whiteboard' || f.type === 'diagram') {
      const notes = Array.isArray(c?.notes) ? c.notes : (Array.isArray(c) ? c : null);
      if (notes) {
        data.notes = notes;
        const board = $('#boardStage', view) || $('#boardCanvas', view);
        if (board) {
          board.innerHTML = notes.map((n, i) => {
            const color = noteColor(n);
            const text = noteText(n);
            const x = Number.isFinite(Number(n.x)) ? Number(n.x) : 72 + (i % 4) * 268;
            const y = Number.isFinite(Number(n.y)) ? Number(n.y) : 108 + Math.floor(i / 4) * 224;
            return `<div class="board-note-card${i === ev.activeNoteIdx ? ' is-ai-writing-note' : ''}" data-color="${color}" data-note-card="${i}" style="left:${x}px;top:${y}px">
              <div class="board-note-bar" data-note-drag="${i}" title="Drag note">
                <div class="note-dots">${BOARD_COLORS.map((col) => `<button type="button" class="note-dot${col === color ? ' is-active' : ''}" data-note-color="${i}:${col}" data-swatch="${col}" aria-label="Set note color ${col}"></button>`).join('')}</div>
                <button type="button" class="note-del-btn" data-del-note="${i}" aria-label="Delete note">${kitIcon('xmark', 12)}</button>
              </div>
              <div contenteditable="plaintext-only" class="board-note" data-note="${i}" data-placeholder="Write a note" aria-label="Note ${i + 1}">${esc(text)}${i === ev.activeNoteIdx ? '<span class="ai-doc-caret" aria-hidden="true"></span>' : ''}</div>
            </div>`;
          }).join('');
        }
        const cnt = $('#boardNoteCount', view);
        if (cnt) cnt.textContent = `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`;
      }
    }
  }

  function updateEditorStreamSendBtn(running) {
    const btn = $('#editorAiSend', view);
    if (!btn) return;
    if (running) {
      btn.classList.add('is-stop');
      btn.setAttribute('aria-label', 'Stop generating');
      btn.removeAttribute('data-editor-ai-run');
      btn.setAttribute('data-editor-ai-stop', '');
      btn.innerHTML = kitIcon('stop.fill', 13);
    } else {
      btn.classList.remove('is-stop');
      btn.setAttribute('aria-label', 'Send');
      btn.removeAttribute('data-editor-ai-stop');
      btn.setAttribute('data-editor-ai-run', '');
      btn.innerHTML = kitIcon('arrow.up', 16);
    }
  }

  async function runEditorStream(f, { mode = 'edit', prompt, sources = [], template = null, selection = '', skillId = null }) {
    if (!prompt || !window.PiHarness) return;
    stopActiveEditorStream();

    // Ensure panel is open
    editorAiOpen = true;
    const ed = $('.editor', view);
    const panel = $('#editorAiPanel', view);
    if (ed) ed.classList.add('has-ai-panel');
    if (panel) { panel.hidden = false; refreshGlass(panel); }
    const tbAi = $('[data-editor-ai]', view);
    if (tbAi) { tbAi.classList.add('is-active'); tbAi.setAttribute('aria-pressed', 'true'); }

    const turn = {
      id: 't-' + Date.now(),
      prompt,
      running: true,
      thinking: true,
      thinkingMs: 0,
      reasoning: '',
      steps: [],
      reply: '',
      suggestions: [],
      stopped: false,
      processOpen: true,
    };
    editorChats[f.id] = [...(editorChats[f.id] || []), turn];
    const threadEl = $('#editorAiThread', view);
    if (threadEl) {
      threadEl.innerHTML = renderEditorAiThreadHtml(f.id, f.type);
      threadEl.scrollTop = threadEl.scrollHeight;
    }
    const inp = $('#editorAiInput', view);
    if (inp) inp.value = '';
    updateEditorStreamSendBtn(true);

    const startedAt = performance.now();
    const syncTurnDom = () => {
      const card = $(`[data-eai-turn="${turn.id}"]`, view);
      if (!card) return;
      const ph = $('.eai-process-host', card);
      if (ph) ph.innerHTML = renderAiProcessCardHtml(turn);
      const rb = $('.eai-reply-body', card);
      if (rb) rb.innerHTML = turn.reply ? (turn.running ? appendInlineCaret(renderAnswerHtml(turn.reply), 'ai-caret') : renderAnswerHtml(turn.reply)) : '';
      const th = $('#editorAiThread', view);
      if (th && th.scrollHeight - th.scrollTop - th.clientHeight < 140) th.scrollTop = th.scrollHeight;
    };

    const timer = setInterval(() => {
      if (!turn.running || !turn.thinking) return;
      turn.thinkingMs = Math.round(performance.now() - startedAt);
      const lbl = $(`[data-eai-turn="${turn.id}"] .ai-proc-label`, view);
      if (lbl) lbl.textContent = `Thinking… ${(turn.thinkingMs / 1000).toFixed(1)}s`;
    }, 120);

    const onEvent = (ev) => {
      if (!ev) return;
      if (ev.type === 'thinking_start') {
        turn.thinking = true;
        syncTurnDom();
      } else if (ev.type === 'thinking_delta') {
        turn.reasoning = ev.full || (turn.reasoning + (ev.delta || ''));
        syncTurnDom();
      } else if (ev.type === 'thinking_done') {
        turn.thinking = false;
        turn.thinkingMs = ev.durationMs || Math.round(performance.now() - startedAt);
        if (ev.full) turn.reasoning = ev.full;
        syncTurnDom();
      } else if (ev.type === 'step_start') {
        turn.thinking = false;
        if (!turn.steps.some((s) => s.id === ev.id)) {
          turn.steps.push({ id: ev.id, label: ev.label, icon: ev.icon, done: false, detail: '' });
        }
        syncTurnDom();
      } else if (ev.type === 'step_done') {
        const st = turn.steps.find((s) => s.id === ev.id);
        if (st) { st.done = true; st.detail = ev.detail || ''; if (ev.label) st.label = ev.label; }
        syncTurnDom();
      } else if (ev.type === 'doc_title_delta' || ev.type === 'doc_chunk') {
        applyDocStreamChunk(f, ev);
      } else if (ev.type === 'doc_stream_done') {
        if (ev.finalContent !== undefined) {
          if (f.type === 'canvas' || f.type === 'paper' || f.type === 'notes') {
            f.content = { ...(f.content || {}), html: typeof ev.finalContent === 'string' ? ev.finalContent : (ev.finalContent.html || ''), body: '' };
          } else if (f.type === 'webpage') {
            const rawHtml = typeof ev.finalContent === 'string' ? ev.finalContent : (ev.finalContent?.html || f.content?.html || '');
            const cleanHtml = pushWebpageDom(rawHtml, true);
            f.content = { ...(f.content || {}), html: cleanHtml };
          } else if (typeof ev.finalContent === 'object' && ev.finalContent !== null) {
            f.content = ev.finalContent;
            if ((f.type === 'sheets' || f.type === 'table') && Array.isArray(ev.finalContent.sheets) && ev.finalContent.sheets.length) {
              const mapped = ev.finalContent.sheets.map((s, idx) => normalizeSheetTabEntry(s, idx));
              f.content.sheetTabs = mapped;
              activeSheetTabs.set(f.id, mapped[0].id);
              f.content.cells = mapped[0].cells;
              const tabBar = $('.ed-sheet-tabs', view);
              if (tabBar) {
                tabBar.innerHTML = `<button type="button" class="ed-sheet-add" data-sheet-add-tab aria-label="Add sheet" title="Add sheet">${kitIcon('plus', 13)}</button>`
                  + mapped.map((tb, idx) => `<button type="button" class="ed-sheet-tab${idx === 0 ? ' is-active' : ''}" data-sheet-tab="${esc(tb.id)}">${esc(tb.name)}</button>`).join('');
              }
            }
            if (f.type === 'slides' && Array.isArray(ev.finalContent.slides)) {
              const sIdx = clamp(editorSlides.get(f.id) || 0, 0, Math.max(0, ev.finalContent.slides.length - 1));
              const notesTa = $('#slideSpeakerNotes', view);
              if (notesTa) notesTa.value = ev.finalContent.slides[sIdx]?.notes || '';
            }
          }
        }
        if (ev.summary && !turn.reply) turn.reply = ev.summary;
        if (Array.isArray(ev.suggestions)) turn.suggestions = ev.suggestions;
        $$('.ai-doc-caret', view).forEach((el) => el.remove());
        $$('.is-ai-writing-cell', view).forEach((el) => el.classList.remove('is-ai-writing-cell'));
        $$('.is-ai-writing-note', view).forEach((el) => el.classList.remove('is-ai-writing-note'));
        if (f.type === 'webpage' && f.content?.html) {
          pushWebpageDom(f.content.html, true);
        }
        f.updated = 'Just now';
        setSavedDot(saveFile(f));
      } else if (ev.type === 'answer_delta') {
        turn.reply = ev.full || (turn.reply + (ev.delta || ''));
        syncTurnDom();
      } else if (ev.type === 'answer_done') {
        if (ev.full) turn.reply = ev.full;
        syncTurnDom();
      } else if (ev.type === 'aborted') {
        turn.stopped = true;
      }
    };

    const history = (editorChats[f.id] || []).slice(0, -1).map((x) => ({ question: x.prompt, answer: x.reply || '' }));
    const activeSkill = skillId || editorSkillId || undefined;
    const handle = mode === 'create'
      ? window.PiHarness.streamCreate({ prompt, docType: f.type, sources, template, skillId: activeSkill, onEvent })
      : window.PiHarness.streamEdit({ prompt, docType: f.type, title: f.name, currentContent: fileContent(f), history, selection, skillId: activeSkill, onEvent });

    activeEditorStream = { handle, timer, fileId: f.id, turnId: turn.id };
    const res = await handle;
    clearInterval(timer);
    if (activeEditorStream?.turnId === turn.id) activeEditorStream = null;

    turn.running = false;
    turn.thinking = false;
    if (!turn.thinkingMs) turn.thinkingMs = Math.round(performance.now() - startedAt);
    if (res?.aborted) turn.stopped = true;
    if (res?.title && mode === 'create') f.name = res.title;
    if (res?.summary && !turn.reply) turn.reply = res.summary;
    if (res?.reply && !turn.reply) turn.reply = res.reply;
    if (Array.isArray(res?.suggestions) && !turn.suggestions.length) turn.suggestions = res.suggestions;
    if (res?.error && !turn.reply) turn.reply = res.error;
    $$('.ai-doc-caret', view).forEach((el) => el.remove());
    $$('.is-ai-writing-cell', view).forEach((el) => el.classList.remove('is-ai-writing-cell'));
    $$('.is-ai-writing-note', view).forEach((el) => el.classList.remove('is-ai-writing-note'));

    // Persist clean body text for Canvas/Paper
    const bodyEl = $('[data-body]', view);
    if (bodyEl && (f.type === 'canvas' || f.type === 'paper' || f.type === 'notes')) {
      f.content.body = bodyEl.innerText;
    }
    f.updated = 'Just now';
    setSavedDot(saveFile(f));
    persistEditorChats();
    updateEditorStreamSendBtn(false);

    const th = $('#editorAiThread', view);
    if (th) {
      th.innerHTML = renderEditorAiThreadHtml(f.id, f.type);
      th.scrollTop = th.scrollHeight;
    }
  }

  let edRibbonCollapsed = false;
  let edOutlineOpen = false;
  let edPaperMode = 'Editing';
  let edZoom = { paper: 100, sheets: 100, slides: 76 };
  const activeSheetTabs = new Map();

  function normalizeSheetTabEntry(s, idx) {
    let cells = s?.cells && typeof s.cells === 'object' ? { ...s.cells } : {};
    if (!Object.keys(cells).length && Array.isArray(s?.rows)) {
      if (Array.isArray(s.cols)) {
        s.cols.forEach((h, cIdx) => { cells[colIndexToLetters(cIdx) + '1'] = String(h ?? ''); });
      }
      const rowOffset = Array.isArray(s.cols) ? 2 : 1;
      s.rows.forEach((row, rIdx) => {
        if (Array.isArray(row)) {
          row.forEach((val, cIdx) => { cells[colIndexToLetters(cIdx) + (rIdx + rowOffset)] = String(val ?? ''); });
        }
      });
    }
    return { id: s?.id || ('st' + (idx + 1)), name: s?.name || (`Sheet ${idx + 1}`), cells };
  }

  function ensureSheetTabs(f) {
    const data = fileContent(f);
    if (Array.isArray(data.sheets) && data.sheets.length && (!Array.isArray(data.sheetTabs) || !data.sheetTabs.length)) {
      data.sheetTabs = data.sheets.map((s, idx) => normalizeSheetTabEntry(s, idx));
      f.content = data;
    }
    if (!Array.isArray(data.sheetTabs) || !data.sheetTabs.length) {
      data.sheetTabs = [
        { id: 'st1', name: 'Overview', cells: data.cells || {} },
        { id: 'st2', name: 'FY27 Budget', cells: { A1: 'Department', B1: 'Q1', C1: 'Q2', D1: 'Total', A2: 'Design', B2: '42000', C2: '48000', D2: '=SUM(B2:C2)', A3: 'Engineering', B3: '115000', C3: '124000', D3: '=SUM(B3:C3)', A4: 'Marketing', B4: '38000', C4: '44000', D4: '=SUM(B4:C4)' } },
        { id: 'st3', name: 'Assumptions', cells: { A1: 'Metric', B1: 'Baseline', C1: 'Target', A2: 'Free MAU growth', B2: '12%', C2: '28%', A3: 'Conversion rate', B3: '0.13%', C3: '0.24%' } },
      ];
      f.content = data;
    }
    const activeId = activeSheetTabs.get(f.id) || data.sheetTabs[0].id;
    const tabObj = data.sheetTabs.find((t) => t.id === activeId) || data.sheetTabs[0];
    activeSheetTabs.set(f.id, tabObj.id);
    data.cells = tabObj.cells;
    return { tabs: data.sheetTabs, activeTab: tabObj };
  }

  function pageFile(id) {
    const f = files.find((x) => x.id === id);
    if (!f) return pageNotFound();
    const data = fileContent(f);
    const index = editorSlides.get(id) || 0;
    let body = '';
    let centerTools = '';
    let rightExtra = '';
    let ribbonHtml = '';
    let bottomBarHtml = '';
    let extraOverlay = '';
    let bodyClass = '';

    if (f.type === 'sheets' || f.type === 'table') {
      const { tabs, activeTab } = ensureSheetTabs(f);
      const cells = activeTab.cells || {};
      const colCount = clamp(Number(data.cols) || Math.max(8, ...(Object.keys(cells).map((ref) => {
        const m = /^([A-Z]+)\d+$/.exec(ref);
        return m ? (m[1].charCodeAt(0) - 64) : 8;
      }))), 8, 14);
      const rowCount = clamp(Number(data.rows) || 26, 18, 60);
      const cols = Array.from({ length: colCount }, (_, i) => colIndexToLetters(i));
      const evalMap = window.PiHarness?.evalSheet ? window.PiHarness.evalSheet(cells) : {};
      const row1HasText = cols.some((c) => Boolean(cells[c + '1']));
      const activeCol = (/^([A-Z]+)/.exec(activeSheetRef)?.[1]) || 'B';
      const statsText = computeSheetStats(cells, activeCol);
      const activeRaw = cells[activeSheetRef] ?? '';
      const zoom = edZoom.sheets || 100;
      bodyClass = 'grid-editor is-edge-sheet';

      ribbonHtml = `<div class="ed-ribbon${edRibbonCollapsed ? ' is-collapsed' : ''}" role="toolbar" aria-label="Sheet formatting">
        <div class="ed-ribbon-items">
          <button type="button" class="ed-rb-btn" data-fmt="undo" title="Undo">${kitIcon('arrow.uturn.backward', 14)}</button>
          <button type="button" class="ed-rb-btn" data-fmt="redo" title="Redo">${kitIcon('arrow.uturn.forward', 14)}</button>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-txt" data-editor-ai-quick="Format numeric cells as percentages" title="Percent">%</button>
          <button type="button" class="ed-rb-txt" data-editor-ai-quick="Format numbers to 1 decimal place" title="Decimal">0.0</button>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-btn" data-fmt="bold" title="Bold">${kitIcon('bold', 13)}</button>
          <button type="button" class="ed-rb-btn" data-fmt="italic" title="Italic">${kitIcon('italic', 13)}</button>
          <button type="button" class="ed-rb-btn" data-fmt="underline" title="Underline">${kitIcon('underline', 13)}</button>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-pill" data-add-row>${kitIcon('plus', 12)}<span>Row</span></button>
          <button type="button" class="ed-rb-pill" data-add-col>${kitIcon('plus', 12)}<span>Col</span></button>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-ai" data-editor-ai="fill">${kitIcon('text.bubble', 13, 'tint-ai')}<span>AI</span></button>
        </div>
        <button type="button" class="ed-rb-collapse" data-ed-ribbon-toggle aria-label="${edRibbonCollapsed ? 'Expand toolbar' : 'Collapse toolbar'}" title="${edRibbonCollapsed ? 'Expand toolbar' : 'Collapse toolbar'}">${kitIcon('chevron.down', 12)}</button>
      </div>`;

      body = `<div class="ed-fx-bar">
          <span class="ed-cell-ref" id="sheetCellRef">${esc(activeSheetRef)}</span>
          <span class="ed-fx-sep"></span>
          <span class="ed-fx-glyph">${kitIcon('function', 14)}</span>
          <input id="sheetFormulaInput" class="ed-fx-input" type="text" aria-label="Formula bar" placeholder="Value or =SUM(B2:B4)" value="${esc(activeRaw)}" />
          <span class="sheet-stats-pill" id="sheetStats"${statsText ? '' : ' hidden'}>${esc(statsText)}</span>
        </div>
        <div class="sheet-frame is-edge" style="font-size:${Math.round(13 * zoom / 100)}px"><table class="sheet-grid sheet-table${row1HasText ? ' has-header-row' : ''}" aria-label="${esc(f.name)}">
          <thead><tr><th class="sheet-corner"></th>${cols.map((c) => `<th scope="col" data-col="${c}">${c}</th>`).join('')}</tr></thead>
          <tbody>${Array.from({ length: rowCount }, (_, r) => `<tr><th scope="row" data-row="${r + 1}">${r + 1}</th>${cols.map((c) => {
            const ref = c + (r + 1);
            const raw = cells[ref] ?? '';
            const ev = evalMap[ref];
            const disp = ev ? ev.display : raw;
            const isNum = ev ? ev.isNumeric : false;
            const isFormula = ev ? ev.isFormula : String(raw).trim().startsWith('=');
            const isErr = Boolean(ev?.error);
            return `<td contenteditable="plaintext-only" tabindex="0" aria-label="${ref}" data-cell="${ref}" data-raw="${esc(raw)}" data-formula="${isFormula}" class="${isNum ? 'is-num' : ''}${isErr ? ' is-err' : ''}">${esc(disp)}</td>`;
          }).join('')}</tr>`).join('')}</tbody>
        </table></div>`;

      bottomBarHtml = `<div class="ed-bottom-bar is-sheets">
        <div class="ed-sheet-tabs">
          <button type="button" class="ed-sheet-add" data-sheet-add-tab aria-label="Add sheet" title="Add sheet">${kitIcon('plus', 13)}</button>
          ${tabs.map((tb) => `<button type="button" class="ed-sheet-tab${tb.id === activeTab.id ? ' is-active' : ''}" data-sheet-tab="${esc(tb.id)}">${esc(tb.name)}</button>`).join('')}
        </div>
        <div class="ed-zoom-ctrl">
          <button type="button" class="ed-zoom-btn" data-ed-zoom="sheets:-10" aria-label="Zoom out">${kitIcon('minus', 11)}</button>
          <span class="ed-zoom-val">${zoom}%</span>
          <button type="button" class="ed-zoom-btn" data-ed-zoom="sheets:10" aria-label="Zoom in">${kitIcon('plus', 11)}</button>
        </div>
      </div>`;
    } else if (f.type === 'slides') {
      const slides = data.slides || [{ layout: 'cover', title: f.name, body: '' }];
      const theme = SLIDE_THEMES.includes(data.theme) ? data.theme : 'studio';
      const safeIdx = clamp(index, 0, slides.length - 1);
      const slide = slides[safeIdx] || slides[0];
      const zoom = edZoom.slides || 76;
      bodyClass = 'slides-editor is-quiet-slides';

      rightExtra = `<button type="button" class="ed-top-pill" data-present>${kitIcon('play.fill', 11)}<span>Slideshow</span></button>`;

      ribbonHtml = `<div class="ed-ribbon${edRibbonCollapsed ? ' is-collapsed' : ''}" role="toolbar" aria-label="Slide tools">
        <div class="ed-ribbon-items">
          <button type="button" class="ed-rb-pill" data-add-slide>${kitIcon('plus', 12)}<span>New slide</span></button>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-btn" data-fmt="undo" title="Undo">${kitIcon('arrow.uturn.backward', 14)}</button>
          <button type="button" class="ed-rb-btn" data-fmt="redo" title="Redo">${kitIcon('arrow.uturn.forward', 14)}</button>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-pill" data-slide-layout-menu aria-haspopup="true" aria-expanded="false">${kitIcon('rectangle.split.2x1', 13)}<span>Layout</span>${kitIcon('chevron.down', 10)}</button>
          <button type="button" class="ed-rb-pill" data-slide-theme-menu aria-haspopup="true" aria-expanded="false">${kitIcon('paintpalette', 13)}<span>Theme</span>${kitIcon('chevron.down', 10)}</button>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-ai" data-editor-ai-quick="Beautify the visual hierarchy and polish this slide">${kitIcon('paintpalette', 13, 'tint-ai')}<span>AI beautify</span></button>
          <button type="button" class="ed-rb-ai" data-editor-ai-quick="Refine and sharpen the copy on this slide"><span>AI refine</span></button>
        </div>
        <button type="button" class="ed-rb-collapse" data-ed-ribbon-toggle aria-label="${edRibbonCollapsed ? 'Expand toolbar' : 'Collapse toolbar'}">${kitIcon('chevron.down', 12)}</button>
      </div>`;

      body = `<div class="slide-stage is-quiet${slideRailOpen ? '' : ' rail-hidden'}">
        <aside class="slide-rail slides-rail is-narrow" aria-label="Slides"${slideRailOpen ? '' : ' hidden'}>
          ${slides.map((s, i) => `<div class="slide-thumb-wrap${i === safeIdx ? ' is-active' : ''}">
            <button type="button" class="slide-thumb-card${i === safeIdx ? ' is-active' : ''}" data-slide="${i}" data-slide-idx="${i}" aria-label="Slide ${i + 1}" aria-current="${i === safeIdx}">
              <span class="slide-thumb-num">${i + 1}</span>
              ${renderSlideThumbMini(s, theme)}
            </button>
            <div class="slide-thumb-acts">
              ${iconBtn('square.on.square', 'Duplicate slide', `data-dup-slide="${i}"`, 'thumb-act-btn', '', 12)}
              ${slides.length > 1 ? iconBtn('xmark', 'Delete slide', `data-del-slide="${i}"`, 'thumb-act-btn', '', 11) : ''}
            </div>
          </div>`).join('')}
        </aside>
        <div class="slide-center-col">
          <div class="slide-main-wrap is-quiet">
            <div class="slide-stage-box" style="transform:scale(${Math.min(1.1, Math.max(0.6, zoom / 76))})">
              <button type="button" class="slide-improve-pill" data-editor-ai-quick="Improve the layout and visual balance of this slide">${kitIcon('wand.and.stars', 12, 'tint-ai')}<span>Improve layout</span></button>
              <div class="slide-main slide-theme-${esc(theme)}" id="slideMainCanvas">
                ${renderSlideCanvasInner(slide, true)}
              </div>
            </div>
          </div>
          <div class="slide-notes-drawer">
            <textarea id="slideSpeakerNotes" class="slide-notes-input" rows="2" placeholder="Speaker notes" aria-label="Speaker notes">${esc(slide.notes || '')}</textarea>
            <button type="button" class="slide-notes-gen" data-slide-gen-notes="${safeIdx}">${kitIcon('pencil', 13, 'tint-ai')}<span>Generate</span></button>
          </div>
        </div>
      </div>`;

      bottomBarHtml = `<div class="ed-bottom-bar">
        <span class="ed-status-txt" id="slideCounter">Slide ${safeIdx + 1} / ${slides.length}</span>
        <div class="ed-zoom-ctrl">
          <button type="button" class="ed-zoom-btn" data-ed-zoom="slides:-8" aria-label="Zoom out">${kitIcon('minus', 11)}</button>
          <span class="ed-zoom-val">${zoom}%</span>
          <button type="button" class="ed-zoom-btn" data-ed-zoom="slides:8" aria-label="Zoom in">${kitIcon('plus', 11)}</button>
        </div>
      </div>`;
    } else if (f.type === 'webpage') {
      const htmlSrc = data.html || '';
      bodyClass = 'web-editor is-delined-web';
      const showVp = webViewMode !== 'code';
      centerTools = `<div class="web-top-controls">
        <div class="apple-seg-tabs web-mode-seg" role="group" aria-label="Web view mode">
          <button type="button" class="apple-seg-tab" data-web-mode="preview" aria-pressed="${webViewMode === 'preview'}">Preview</button>
          <button type="button" class="apple-seg-tab" data-web-mode="split" aria-pressed="${webViewMode === 'split'}">Split</button>
          <button type="button" class="apple-seg-tab" data-web-mode="code" aria-pressed="${webViewMode === 'code'}">${kitIcon('chevron.left.forwardslash.chevron.right', 13)}<span>Code</span></button>
        </div>
        ${showVp ? `<div class="seg web-vp-seg" role="group" aria-label="Viewport size">
          <button type="button" class="seg-icon-btn" data-web-vp="desktop" aria-label="Desktop" aria-pressed="${webViewport === 'desktop'}" title="Desktop">${kitIcon('desktopcomputer', 15)}</button>
          <button type="button" class="seg-icon-btn" data-web-vp="tablet" aria-label="Tablet" aria-pressed="${webViewport === 'tablet'}" title="Tablet">${kitIcon('ipad', 15)}</button>
          <button type="button" class="seg-icon-btn" data-web-vp="mobile" aria-label="Mobile" aria-pressed="${webViewport === 'mobile'}" title="Mobile">${kitIcon('iphone', 15)}</button>
        </div>` : ''}
      </div>`;
      rightExtra = `${iconBtn('arrow.clockwise', 'Reload 3D scene', 'data-web-reload', 'ed-top-ic', '', 14)}
        <button type="button" class="ed-top-pill${webCinemaMode ? ' is-active' : ''}" data-web-cinema aria-pressed="${webCinemaMode}" title="Toggle fullscreen cinema preview">${kitIcon('desktopcomputer', 13)}<span>${webCinemaMode ? 'Exit fullscreen' : 'Fullscreen'}</span></button>
        ${iconBtn('arrow.up.right', 'Open live preview in new tab', 'data-web-open-tab', 'ed-top-ic', '', 14)}
        <button type="button" class="ed-top-pill" data-export-html>${kitIcon('arrow.down.to.line', 13)}<span>Export</span></button>`;
      body = `<div class="web-studio mode-${webViewMode}">
        ${webViewMode !== 'code' ? `<div class="web-preview-pane"><div class="web-viewport-frame vp-${webViewport}"><div class="web-browser-bar"><span class="web-url-pill">${kitIcon('globe', 11)}<span>zoom.work/${esc(f.id)}</span></span></div><iframe id="webPreviewFrame" class="web-iframe" title="${esc(f.name)}" allow="accelerometer; autoplay; fullscreen"></iframe></div></div>` : ''}
        ${webViewMode !== 'preview' ? `<div class="web-code-pane"><textarea id="webCodeEditor" class="web-code-input" spellcheck="false" aria-label="HTML source code">${esc(htmlSrc)}</textarea></div>` : ''}
      </div>`;
    } else if (f.type === 'whiteboard' || f.type === 'diagram') {
      const notes = data.notes || [];
      bodyClass = 'board-editor';
      centerTools = `<span class="ed-status-txt" id="boardNoteCount">${notes.length} ${notes.length === 1 ? 'note' : 'notes'}</span>`;
      body = `<div class="board-viewport" id="boardViewport">
        <div class="board-stage" id="boardStage" style="--board-zoom:${boardZoom}">
          ${notes.length ? notes.map((n, i) => {
            const color = noteColor(n);
            const text = noteText(n);
            const x = Number.isFinite(Number(n.x)) ? Number(n.x) : 72 + (i % 4) * 268;
            const y = Number.isFinite(Number(n.y)) ? Number(n.y) : 108 + Math.floor(i / 4) * 224;
            return `<div class="board-note-card" data-color="${color}" data-note-card="${i}" style="left:${x}px;top:${y}px">
              <div class="board-note-bar" data-note-drag="${i}" title="Drag note">
                <div class="note-dots">${BOARD_COLORS.map((c) => `<button type="button" class="note-dot${c === color ? ' is-active' : ''}" data-note-color="${i}:${c}" data-swatch="${c}" aria-label="Set note color ${c}"></button>`).join('')}</div>
                <button type="button" class="note-del-btn" data-del-note="${i}" aria-label="Delete note">${kitIcon('xmark', 12)}</button>
              </div>
              <div contenteditable="plaintext-only" class="board-note" data-note="${i}" data-placeholder="Write a note" aria-label="Note ${i + 1}">${esc(text)}</div>
            </div>`;
          }).join('') : `<div class="board-empty"><button type="button" class="lg-btn lg-btn-glass board-empty-btn" data-glass="button" data-glass-interactive data-add-note>${kitIcon('plus', 17)}<span>Note</span></button></div>`}
        </div>
      </div>`;
      extraOverlay = `<div class="board-dock" data-glass="dock" aria-label="Whiteboard tools">
        <div class="dock-swatches" role="group" aria-label="Note color">${BOARD_COLORS.map((c) => `<button type="button" class="dock-swatch${boardActiveColor === c ? ' is-active' : ''}" data-board-color="${c}" data-swatch="${c}" aria-label="${c} note" aria-pressed="${boardActiveColor === c}"></button>`).join('')}</div>
        <button type="button" class="lg-btn lg-btn-primary dock-add-btn" data-glass="button" data-glass-interactive data-glass-tint="accent" data-add-note aria-label="Add note">${kitIcon('plus', 16)}<span>Note</span></button>
        <button type="button" class="lg-btn lg-btn-glass dock-ai-btn" data-glass="pill" data-glass-interactive data-board-brainstorm>${kitIcon('lightbulb', 16, 'tint-ai')}<span>Brainstorm</span></button>
        <div class="dock-zoom" role="group" aria-label="Canvas zoom">
          <button type="button" class="dock-zoom-btn" data-board-zoom="-0.15" aria-label="Zoom out">${kitIcon('minus.magnifyingglass', 17)}</button>
          <button type="button" class="dock-zoom-val" id="boardZoomLabel" data-board-zoom="reset" aria-label="Reset zoom">${Math.round(boardZoom * 100)}%</button>
          <button type="button" class="dock-zoom-btn" data-board-zoom="0.15" aria-label="Zoom in">${kitIcon('plus.magnifyingglass', 17)}</button>
        </div>
      </div>`;
    } else if (f.type === 'paper') {
      const words = countWords(data.body ?? '');
      const zoom = edZoom.paper || 100;
      bodyClass = 'doc-editor is-paper-desk';
      rightExtra = `<button type="button" class="ed-top-pill" data-ed-paper-mode aria-haspopup="true" aria-expanded="false">${kitIcon('pencil', 12)}<span>${esc(edPaperMode)}</span>${kitIcon('chevron.down', 10)}</button>`;

      ribbonHtml = `<div class="ed-ribbon${edRibbonCollapsed ? ' is-collapsed' : ''}" role="toolbar" aria-label="Document formatting">
        <div class="ed-ribbon-items">
          <button type="button" class="ed-rb-btn" data-fmt="undo" title="Undo">${kitIcon('arrow.uturn.backward', 14)}</button>
          <button type="button" class="ed-rb-btn" data-fmt="redo" title="Redo">${kitIcon('arrow.uturn.forward', 14)}</button>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-pill" data-fmt="heading"><span>Body</span>${kitIcon('chevron.down', 10)}</button>
          <span class="ed-rb-static">SF Pro</span>
          <span class="ed-rb-static">11</span>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-btn fmt-btn" data-fmt="bold" aria-pressed="false" title="Bold">${kitIcon('bold', 13)}</button>
          <button type="button" class="ed-rb-btn fmt-btn" data-fmt="italic" aria-pressed="false" title="Italic">${kitIcon('italic', 13)}</button>
          <button type="button" class="ed-rb-btn fmt-btn" data-fmt="underline" aria-pressed="false" title="Underline">${kitIcon('underline', 13)}</button>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-btn fmt-btn" data-fmt="ul" aria-pressed="false" title="Bulleted list">${kitIcon('list.bullet', 14)}</button>
          <button type="button" class="ed-rb-btn fmt-btn" data-fmt="quote" aria-pressed="false" title="Quote">${kitIcon('text.quote', 13)}</button>
          <span class="ed-rb-sep"></span>
          <button type="button" class="ed-rb-ai" data-editor-ai-quick="Continue writing and expand the next section cleanly">${kitIcon('pencil', 13, 'tint-ai')}<span>Write with AI</span></button>
          <button type="button" class="ed-rb-ai" data-editor-ai-quick="Create a concise executive summary at the top of this document"><span>Create a summary</span></button>
        </div>
        <button type="button" class="ed-rb-collapse" data-ed-ribbon-toggle aria-label="${edRibbonCollapsed ? 'Expand toolbar' : 'Collapse toolbar'}">${kitIcon('chevron.down', 12)}</button>
      </div>`;

      body = `<div class="paper-sheet-page" style="transform:scale(${zoom / 100});transform-origin:top center">
        <h1 class="doc-name paper-h1">${esc(f.name)}</h1>
        <div class="editor-text" contenteditable="${edPaperMode !== 'Viewing'}" data-body aria-label="Document content" data-placeholder="Start writing…">${renderDocHtml(data)}</div>
      </div>`;

      bottomBarHtml = `<div class="ed-bottom-bar">
        <span class="ed-status-txt" id="wordCountPill">Words: ${words}</span>
        <div class="ed-zoom-ctrl">
          <button type="button" class="ed-zoom-btn" data-ed-zoom="paper:-10" aria-label="Zoom out">${kitIcon('minus', 11)}</button>
          <span class="ed-zoom-val">${zoom}%</span>
          <button type="button" class="ed-zoom-btn" data-ed-zoom="paper:10" aria-label="Zoom in">${kitIcon('plus', 11)}</button>
        </div>
      </div>`;
    } else {
      // Canvas (and Notes / Upload): Open fluid pure white/obsidian editorial canvas!
      const isRichDoc = ['canvas', 'notes'].includes(f.type);
      bodyClass = 'doc-editor is-fluid-canvas';
      if (isRichDoc) {
        centerTools = `<div class="ed-quiet-center">
          <button type="button" class="ed-top-ic" data-fmt="undo" title="Undo">${kitIcon('arrow.uturn.backward', 15)}</button>
          <button type="button" class="ed-top-ic" data-fmt="redo" title="Redo">${kitIcon('arrow.uturn.forward', 15)}</button>
          <button type="button" class="ed-top-pill is-ghost" data-ed-canvas-more aria-haspopup="true" aria-expanded="false"><span>More</span>${kitIcon('chevron.down', 11)}</button>
        </div>`;
      } else if (f.type === 'upload') {
        centerTools = `<button type="button" class="ed-top-pill" data-file-download="${f.id}">${kitIcon('arrow.down.to.line', 14)}<span>Download</span></button>`;
      }
      const words = countWords(data.body ?? '');
      const docHtml = renderDocHtml(data);
      const headings = [...docHtml.matchAll(/<h[1-3][^>]*>(.*?)<\/h[1-3]>/gi)].map((m) => m[1].replace(/<[^>]+>/g, '').trim()).filter(Boolean);
      body = `<div class="canvas-fluid-wrap">
        <button type="button" class="canvas-outline-trigger" data-ed-outline-toggle aria-label="Toggle document outline" aria-expanded="${edOutlineOpen}" title="Outline">${kitIcon('list.bullet', 15)}</button>
        <aside class="canvas-outline-drawer"${edOutlineOpen ? '' : ' hidden'} aria-label="Document outline">
          <div class="canvas-outline-head">Outline</div>
          ${headings.length ? headings.map((hd) => `<div class="canvas-outline-item">${esc(hd)}</div>`).join('') : '<div class="canvas-outline-empty">Headings appear here</div>'}
        </aside>
        <div class="canvas-fluid-inner">
          <h1 class="canvas-h1">${esc(f.name)}</h1>
          <div class="canvas-meta-row">
            <span class="canvas-meta-people">${av('S. Bixing', 18)}<span>S. Bixing</span>${av('Ava Li', 18)}<span>Ava Li</span><span>Updated ${esc(f.updated.toLowerCase())}</span></span>
            <div class="canvas-meta-pills">
              <button type="button" class="canvas-ai-chip" data-editor-ai-quick="Generate a concise quick digest of this document">${kitIcon('doc.text', 12, 'tint-ai')}<span>Quick digest</span></button>
              <button type="button" class="canvas-ai-chip" data-editor-ai-quick="Generate a structured mind map of the main themes in this document">${kitIcon('list.bullet', 12)}<span>Mind map</span></button>
            </div>
          </div>
          <div class="editor-text canvas-fluid-body" contenteditable="true" data-body aria-label="Document content" data-placeholder="Start writing…">${docHtml}</div>
        </div>
      </div>`;
      if (isRichDoc) {
        extraOverlay = `<div class="selection-bubble" id="docSelectionBubble" data-glass="popover" hidden role="toolbar" aria-label="Selection actions">
            <button type="button" class="fmt-btn" data-fmt="heading" aria-label="Heading">${kitIcon('textformat.size', 16)}</button>
            <button type="button" class="fmt-btn" data-fmt="bold" aria-label="Bold">${kitIcon('bold', 15)}</button>
            <button type="button" class="fmt-btn" data-fmt="italic" aria-label="Italic">${kitIcon('italic', 15)}</button>
            <button type="button" class="fmt-btn" data-fmt="underline" aria-label="Underline">${kitIcon('underline', 15)}</button>
            <button type="button" class="fmt-btn" data-fmt="ul" aria-label="List">${kitIcon('list.bullet', 16)}</button>
            <button type="button" class="fmt-btn" data-fmt="quote" aria-label="Quote">${kitIcon('text.quote', 15)}</button>
            <span class="bubble-gap"></span>
            <button type="button" class="bubble-ai-btn" data-sel-ai="Rewrite clearly">${kitIcon('pencil', 15, 'tint-ai')}<span>Rewrite</span></button>
            <button type="button" class="bubble-ai-btn" data-sel-ai="Shorten concisely">Shorten</button>
            <button type="button" class="bubble-ai-btn" data-sel-ai="Expand with detail">Expand</button>
          </div>
          <div class="word-count-pill is-quiet" id="wordCountPill" aria-live="polite">${words} ${words === 1 ? 'word' : 'words'}</div>`;
      }
    }

    const showAiPanel = aiEnabled && !(f.type === 'webpage' && webCinemaMode) && (editorAiOpen || (pendingCreateStream?.fileId === f.id));
    const activeEdSkill = editorSkillId ? getSkillById(editorSkillId) : null;
    const eaiPlaceholder = activeEdSkill ? skillPlaceholder(activeEdSkill) : "Ask anything, press '@' for context, or '/' for skills…";

    return `<div class="editor is-quiet-editor${showAiPanel ? ' has-ai-panel' : ''}${f.type === 'webpage' && webCinemaMode ? ' is-web-cinema' : ''}" data-editor-file="${f.id}">
      <header class="ed-topbar">
        <div class="ed-tb-left">
          ${iconBtn('chevron.left', 'Back', 'data-back', 'ed-top-ic', '', 15)}
          <input type="text" class="editor-title-field ed-title-input" value="${esc(f.name)}" data-rename="${f.id}" aria-label="File name" />
          ${iconBtn(f.starred ? 'star.fill' : 'star', f.starred ? 'Remove star' : 'Star file', `data-star="${f.id}"`, `ed-top-ic${f.starred ? ' is-starred' : ''}`, f.starred ? 'tint-star' : '', 15)}
          <span class="ed-saved-ic saved-dot is-saved" id="savedLabel" role="status" title="Saved" aria-label="Saved">${kitIcon('checkmark.circle.fill', 14)}</span>
        </div>
        <div class="ed-tb-center">${centerTools}</div>
        <div class="ed-tb-right">
          <img class="ed-collab-av" src="assets/avatar.png" alt="S. Bixing" width="24" height="24" draggable="false" />
          <button type="button" class="ed-top-pill" data-share="file:${f.id}">${kitIcon('square.and.arrow.up', 13)}<span>Share</span></button>
          ${iconBtn('link', 'Copy link', `data-ed-copy-link="${f.id}"`, 'ed-top-ic', '', 14)}
          ${rightExtra}
          ${iconBtn('ellipsis', 'File actions', `data-file-menu="${f.id}" aria-haspopup="true" aria-expanded="false"`, 'ed-top-ic', '', 15)}
          <button type="button" class="ed-ai-orb${showAiPanel ? ' is-active' : ''}" data-editor-ai aria-pressed="${showAiPanel}" aria-label="Toggle AI Chat" title="AI Chat (⌘J)">${kitIcon('text.bubble', 15)}</button>
        </div>
      </header>

      <div class="editor-workspace is-full-dock">
        <div class="editor-main-col">
          ${ribbonHtml}
          <div class="editor-body ${bodyClass}">${body}</div>
          ${bottomBarHtml}
          ${extraOverlay}
        </div>
        <aside class="editor-ai-panel is-docked-rail" id="editorAiPanel"${showAiPanel ? '' : ' hidden'} aria-label="AI Chat">
          <div class="eai-head">
            <div class="eai-head-left">
              <button type="button" class="eai-ic-btn" data-chat-history aria-label="Chat history" title="History">${kitIcon('list.bullet', 14)}</button>
              <span class="eai-head-title">AI Chat</span>
            </div>
            <div class="eai-head-right">
              <button type="button" class="eai-ic-btn" data-eai-new-chat="${f.id}" aria-label="New chat" title="New chat">${kitIcon('square.and.pencil', 14)}</button>
              <button type="button" class="eai-close-btn" data-editor-ai-close aria-label="Close AI Chat">${kitIcon('xmark', 13)}</button>
            </div>
          </div>
          <div class="editor-ai-thread" id="editorAiThread">${renderEditorAiThreadHtml(f.id, f.type)}</div>
          <div class="eai-foot">
            <div class="eai-chip-row">
              <div class="eai-context-chip">${fileIcon(f.type, 14)}<span>${esc(f.name)}</span></div>
              ${activeEdSkill ? `<button type="button" class="context-chip skill-chip is-compact" data-clear-editor-skill aria-label="Remove skill ${esc(activeEdSkill.shortName)}">${kitIcon('slider.horizontal.3', 12, 'tint-ai')}<span>${esc(activeEdSkill.shortName)}</span>${kitIcon('xmark', 11)}</button>` : ''}
            </div>
            <div class="eai-composer">
              <textarea id="editorAiInput" class="eai-input" rows="2" aria-label="Ask AI" placeholder="${esc(eaiPlaceholder)}">${esc(editorAiPrefill)}</textarea>
              <div class="eai-composer-bar">
                <div class="eai-composer-left">
                  <button type="button" class="eai-mini-btn" id="attachBtn" aria-label="Add context" title="Add context">${kitIcon('plus', 14)}</button>
                  <button type="button" class="eai-mini-pill${editorSkillId ? ' is-active' : ''}" id="editorSkillsBtn" data-editor-skills aria-haspopup="true" aria-expanded="false">${kitIcon('slider.horizontal.3', 12, 'tint-ai')}<span>Skills</span></button>
                </div>
                <div class="eai-composer-right">
                  <button type="button" class="eai-mini-btn" data-eai-mic aria-label="Voice input" title="Voice input">${kitIcon('mic', 14)}</button>
                  <button type="button" id="editorAiSend" class="composer-send-circle eai-send-btn" data-editor-ai-run aria-label="Send">${kitIcon('arrow.up', 14)}</button>
                </div>
              </div>
            </div>
            <div class="eai-disclaimer">AI can make mistakes. Review for accuracy.</div>
          </div>
        </aside>
      </div>
    </div>`;
  }

  /* ---------------- Rich-Text Selection Bubble + Formatting ---------------- */
  let savedSelectionRange = null;

  function syncRichFormatButtons() {
    const bodyEl = $('[data-body]', view);
    const bubble = $('#docSelectionBubble', view);
    if (!bodyEl) return;
    const sel = document.getSelection();
    const inside = Boolean(sel && sel.rangeCount && sel.anchorNode && bodyEl.contains(sel.anchorNode));
    const set = (fmt, on) => {
      $$(`[data-fmt="${fmt}"]`, view).forEach((btn) => btn.setAttribute('aria-pressed', String(Boolean(on))));
    };
    if (!inside) {
      ['heading', 'bold', 'italic', 'underline', 'ul', 'quote'].forEach((k) => set(k, false));
      if (bubble) bubble.hidden = true;
      return;
    }
    try {
      set('bold', document.queryCommandState('bold'));
      set('italic', document.queryCommandState('italic'));
      set('underline', document.queryCommandState('underline'));
      set('ul', document.queryCommandState('insertUnorderedList'));
      const block = String(document.queryCommandValue('formatBlock') || '').toLowerCase();
      set('heading', block === 'h2' || block === 'h1' || block === 'h3');
      set('quote', block === 'blockquote');
    } catch { /* ignore */ }

    if (bubble) {
      const text = sel.toString().trim();
      if (!sel.isCollapsed && text.length > 0) {
        const range = sel.getRangeAt(0);
        savedSelectionRange = range.cloneRange();
        const rect = range.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          bubble.hidden = false;
          const bw = bubble.offsetWidth || 360;
          const bh = bubble.offsetHeight || 40;
          const left = clamp(rect.left + rect.width / 2 - bw / 2, 12, innerWidth - bw - 12);
          const top = rect.top - bh - 10 > 72 ? rect.top - bh - 10 : rect.bottom + 10;
          bubble.style.left = `${left}px`;
          bubble.style.top = `${top}px`;
          refreshGlass(bubble);
        }
      } else {
        bubble.hidden = true;
      }
    }
  }

  document.addEventListener('selectionchange', syncRichFormatButtons);
  view.addEventListener('keyup', (e) => { if (e.target.closest?.('[data-body]')) syncRichFormatButtons(); });
  view.addEventListener('mouseup', (e) => { if (e.target.closest?.('[data-body]')) syncRichFormatButtons(); });

  function bindEditor(f) {
    const data = f.content || (f.content = structuredClone(fileContent(f)));
    const fields = $$('[data-body], [data-cell], [data-slide-field], [data-slide-bullet], [data-slide-sub], [data-slide-metric], [data-note]', view);

    const persistBody = (bodyEl) => {
      data.html = bodyEl.innerHTML;
      data.body = bodyEl.innerText;
      f.updated = 'Just now';
      const wc = $('#wordCountPill');
      if (wc) {
        const w = countWords(data.body);
        wc.textContent = `${w} ${w === 1 ? 'word' : 'words'}`;
      }
      setSavedDot(saveFile(f));
    };

    // Rich-text toolbar & selection bubble formatting
    $$('[data-fmt]', view).forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => {
        const bodyEl = $('[data-body]', view);
        if (!bodyEl) return;
        bodyEl.focus();
        const fmt = btn.dataset.fmt;
        try {
          if (fmt === 'bold') document.execCommand('bold');
          else if (fmt === 'italic') document.execCommand('italic');
          else if (fmt === 'underline') document.execCommand('underline');
          else if (fmt === 'ul') document.execCommand('insertUnorderedList');
          else if (fmt === 'undo') document.execCommand('undo');
          else if (fmt === 'redo') document.execCommand('redo');
          else if (fmt === 'heading') {
            const cur = String(document.queryCommandValue('formatBlock') || '').toLowerCase();
            document.execCommand('formatBlock', false, cur === 'h2' ? 'p' : 'h2');
          } else if (fmt === 'quote') {
            const cur = String(document.queryCommandValue('formatBlock') || '').toLowerCase();
            document.execCommand('formatBlock', false, cur === 'blockquote' ? 'p' : 'blockquote');
          }
        } catch { /* ignore */ }
        persistBody(bodyEl);
        syncRichFormatButtons();
      });
    });

    // Selection AI rewrite/shorten/expand buttons
    $$('[data-sel-ai]', view).forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => {
        const instruction = btn.dataset.selAi;
        const sel = document.getSelection();
        const selectedText = (sel?.toString() || savedSelectionRange?.toString() || '').trim();
        if (!selectedText) return;
        const bubble = $('#docSelectionBubble', view);
        if (bubble) bubble.hidden = true;
        runEditorAiEdit(f, instruction, selectedText);
      });
    });

    // Webpage Studio live iframe srcdoc + debounced code sync
    const webFrame = $('#webPreviewFrame', view);
    if (webFrame) {
      webFrame.srcdoc = data.html || '';
    }
    const webCode = $('#webCodeEditor', view);
    if (webCode) {
      let codeTimer;
      webCode.addEventListener('input', () => {
        data.html = webCode.value;
        f.updated = 'Just now';
        setSavedDot(saveFile(f));
        clearTimeout(codeTimer);
        codeTimer = setTimeout(() => {
          const frame = $('#webPreviewFrame', view);
          if (frame) frame.srcdoc = webCode.value;
        }, 250);
      });
    }

    // Sheets Numbers-grade formula bar & live PiHarness.evalSheet engine
    const table = $('.sheet-grid', view);
    if (table) {
      if (!data.cells) data.cells = { ...(fileContent(f).cells || {}) };
      const fxInput = $('#sheetFormulaInput', view);
      const refPill = $('#sheetCellRef', view);
      const statsPill = $('#sheetStats', view);

      const refreshSheetEval = (skipRef = null) => {
        const evalMap = window.PiHarness?.evalSheet ? window.PiHarness.evalSheet(data.cells) : {};
        $$('td[data-cell]', table).forEach((td) => {
          const ref = td.dataset.cell;
          const raw = data.cells[ref] ?? '';
          const ev = evalMap[ref];
          td.dataset.raw = raw;
          td.dataset.formula = String(Boolean(ev?.isFormula || String(raw).trim().startsWith('=')));
          td.classList.toggle('is-num', Boolean(ev?.isNumeric));
          td.classList.toggle('is-err', Boolean(ev?.error));
          if (ref !== skipRef && document.activeElement !== td) {
            td.textContent = ev ? ev.display : raw;
          }
        });
        const col = (/^([A-Z]+)/.exec(activeSheetRef)?.[1]) || 'B';
        if (statsPill) {
          const st = computeSheetStats(data.cells, col);
          statsPill.textContent = st;
          statsPill.hidden = !st;
        }
      };

      const selectCell = (td) => {
        if (!td?.dataset.cell) return;
        const ref = td.dataset.cell;
        activeSheetRef = ref;
        const m = /^([A-Z]+)(\d+)$/.exec(ref);
        $$('.is-active-header', table).forEach((th) => th.classList.remove('is-active-header'));
        if (m) {
          $(`th[data-col="${m[1]}"]`, table)?.classList.add('is-active-header');
          $(`th[data-row="${m[2]}"]`, table)?.classList.add('is-active-header');
        }
        const raw = data.cells[ref] ?? '';
        if (refPill) refPill.textContent = ref;
        if (fxInput) fxInput.value = raw;
        // Show raw formula when editing this cell
        if (td.textContent !== raw) td.textContent = raw;
        if (statsPill && m) {
          const st = computeSheetStats(data.cells, m[1]);
          statsPill.textContent = st;
          statsPill.hidden = !st;
        }
      };

      table.addEventListener('focusin', (e) => {
        const td = e.target.closest('td[data-cell]');
        if (td) selectCell(td);
      });

      table.addEventListener('click', (e) => {
        const td = e.target.closest('td[data-cell]');
        if (td && activeSheetRef !== td.dataset.cell) selectCell(td);
      });

      table.addEventListener('focusout', (e) => {
        const td = e.target.closest('td[data-cell]');
        if (!td) return;
        const ref = td.dataset.cell;
        data.cells[ref] = td.innerText.replace(/\n$/, '');
        f.updated = 'Just now';
        setSavedDot(saveFile(f));
        refreshSheetEval();
      });

      let sheetOrigVal = '';
      table.addEventListener('focusin', (e) => {
        const td = e.target.closest('td[data-cell]');
        if (td) sheetOrigVal = data.cells[td.dataset.cell] ?? td.innerText;
      });
      table.addEventListener('keydown', (e) => {
        const td = e.target.closest('td[data-cell]');
        if (!td) return;
        const m = /^([A-Z]+)(\d+)$/.exec(td.dataset.cell);
        if (!m) return;
        const colIdx = m[1].charCodeAt(0) - 65;
        const rowNum = Number(m[2]);
        if (e.key === 'Escape') {
          e.preventDefault();
          td.innerText = sheetOrigVal;
          td.blur();
          return;
        }
        if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'ArrowDown') {
          e.preventDefault(); td.blur();
          $(`td[data-cell="${m[1]}${rowNum + 1}"]`, table)?.focus();
        } else if (e.key === 'ArrowUp' && rowNum > 1) {
          e.preventDefault(); td.blur();
          $(`td[data-cell="${m[1]}${rowNum - 1}"]`, table)?.focus();
        } else if (e.key === 'Tab') {
          e.preventDefault(); td.blur();
          const nextCol = String.fromCharCode(65 + Math.max(0, colIdx + (e.shiftKey ? -1 : 1)));
          $(`td[data-cell="${nextCol}${rowNum}"]`, table)?.focus();
        }
      });

      if (fxInput) {
        fxInput.addEventListener('input', () => {
          data.cells[activeSheetRef] = fxInput.value;
          const td = $(`td[data-cell="${activeSheetRef}"]`, table);
          if (td && document.activeElement !== td) {
            const ev = window.PiHarness?.evalCell ? window.PiHarness.evalCell(fxInput.value, data.cells) : null;
            td.textContent = ev ? ev.display : fxInput.value;
          }
          f.updated = 'Just now';
          setSavedDot(saveFile(f));
          refreshSheetEval(activeSheetRef);
        });
        fxInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            data.cells[activeSheetRef] = fxInput.value;
            saveFile(f);
            refreshSheetEval();
            fxInput.blur();
          }
        });
      }
    }

    // Whiteboard Freeform drag (x, y) & double-click empty canvas to drop note
    const boardViewport = $('#boardViewport', view);
    const boardStage = $('#boardStage', view);
    if (boardViewport && boardStage) {
      let zCounter = 10;
      boardStage.addEventListener('pointerdown', (e) => {
        const handle = e.target.closest('[data-note-drag]');
        if (!handle || e.target.closest('button') || e.button !== 0) return;
        const idx = Number(handle.dataset.noteDrag);
        const card = handle.closest('.board-note-card');
        if (!card) return;
        e.preventDefault();
        card.style.zIndex = String(++zCounter);
        card.classList.add('is-dragging');
        const startX = e.clientX;
        const startY = e.clientY;
        const origX = parseFloat(card.style.left) || 0;
        const origY = parseFloat(card.style.top) || 0;
        handle.setPointerCapture(e.pointerId);

        const onMove = (me) => {
          const nx = Math.max(16, Math.round(origX + (me.clientX - startX) / boardZoom));
          const ny = Math.max(76, Math.round(origY + (me.clientY - startY) / boardZoom));
          card.style.left = `${nx}px`;
          card.style.top = `${ny}px`;
        };
        const onEnd = () => {
          handle.removeEventListener('pointermove', onMove);
          handle.removeEventListener('lostpointercapture', onEnd);
          card.classList.remove('is-dragging');
          const notes = data.notes || (data.notes = structuredClone(fileContent(f).notes || []));
          if (notes[idx]) {
            notes[idx] = {
              id: notes[idx].id || ('note_' + idx),
              text: noteText(notes[idx]),
              color: noteColor(notes[idx]),
              x: parseFloat(card.style.left) || origX,
              y: parseFloat(card.style.top) || origY,
            };
            f.updated = 'Just now';
            setSavedDot(saveFile(f));
          }
        };
        handle.addEventListener('pointermove', onMove);
        handle.addEventListener('lostpointercapture', onEnd);
      });

      boardStage.addEventListener('dblclick', (e) => {
        if (e.target.closest('.board-note-card, button')) return;
        const rect = boardStage.getBoundingClientRect();
        const x = Math.max(24, Math.round((e.clientX - rect.left) / boardZoom - 110));
        const y = Math.max(84, Math.round((e.clientY - rect.top) / boardZoom - 60));
        const notes = data.notes || (data.notes = structuredClone(fileContent(f).notes || []));
        notes.push({ id: 'n_' + Date.now().toString(36), text: '', color: boardActiveColor, x, y });
        saveFile(f);
        route();
        $(`[data-note="${notes.length - 1}"]`, view)?.focus();
      });
    }

    const notesTa = $('#slideSpeakerNotes', view);
    if (notesTa && f.type === 'slides') {
      notesTa.addEventListener('input', () => {
        const slides = data.slides || [];
        const idx = clamp(editorSlides.get(f.id) || 0, 0, Math.max(0, slides.length - 1));
        if (slides[idx]) { slides[idx].notes = notesTa.value; saveFile(f); setSavedDot(true); }
      });
    }
    // Docked Editor AI Panel Enter key, '/' slash skill picker & pending create stream kick-off
    const aiInput = $('#editorAiInput', view);
    if (aiInput) {
      aiInput.addEventListener('input', () => {
        if (aiInput.value === '/') {
          const anchor = $('#editorSkillsBtn', view) || aiInput;
          openSkillPickerPopover(anchor, {
            docType: f.type,
            activeSkillId: editorSkillId,
            align: 'right',
            onSelect(sid) {
              editorSkillId = sid || null;
              if (aiInput.value === '/') aiInput.value = '';
              syncEditorSkillUI(f);
              $('#editorAiInput', view)?.focus();
            },
          });
        }
      });
      aiInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
          e.preventDefault();
          const inst = aiInput.value.trim();
          if (inst) runEditorAiEdit(f, inst);
        }
      });
    }
    if (pendingCreateStream && pendingCreateStream.fileId === f.id) {
      const ps = pendingCreateStream;
      pendingCreateStream = null;
      setTimeout(() => runEditorStream(f, { mode: 'create', prompt: ps.prompt, sources: ps.sources, template: ps.template, skillId: ps.skillId }), 40);
    }

    // Contenteditable field listeners
    fields.forEach((field) => field.addEventListener('input', () => {
      const d = field.dataset;
      if (d.body !== undefined) { persistBody(field); return; }
      const value = field.innerText;

      if (d.cell) {
        if (!data.cells) data.cells = { ...(fileContent(f).cells || {}) };
        data.cells[d.cell] = value;
        const fxInput = $('#sheetFormulaInput', view);
        if (fxInput && activeSheetRef === d.cell) fxInput.value = value;
      } else if (d.slideField || d.slideBullet !== undefined || d.slideSub || d.slideMetric) {
        const slides = data.slides || (data.slides = structuredClone(fileContent(f).slides || [{ layout: 'cover', title: f.name, body: '' }]));
        const idx = clamp(editorSlides.get(f.id) || 0, 0, slides.length - 1);
        const s = slides[idx];
        if (d.slideField === 'title') s.title = value;
        else if (d.slideField === 'body') { s.body = value; s.subtitle = value; }
        else if (d.slideField === 'quote') { s.quote = value; s.body = value; }
        else if (d.slideField === 'attribution') { s.attribution = value; s.subtitle = value; }
        else if (d.slideBullet !== undefined) {
          if (!Array.isArray(s.bullets)) s.bullets = [];
          s.bullets[Number(d.slideBullet)] = value;
          s.body = s.bullets.join('\n');
        } else if (d.slideSub) {
          const [side, prop] = d.slideSub.split('.');
          s[side] = s[side] || {};
          if (prop === 'heading') s[side].heading = value;
          else { s[side].body = value; s[side].bullets = value.split('\n').filter(Boolean); }
        } else if (d.slideMetric) {
          const [mi, key] = d.slideMetric.split(':');
          if (!Array.isArray(s.metrics)) s.metrics = [];
          s.metrics[Number(mi)] = { ...(s.metrics[Number(mi)] || {}), [key]: value };
        }
        // Live update matching slide thumbnail
        const thumbCard = $(`[data-slide="${idx}"] .slide-thumb-frame`, view);
        if (thumbCard) {
          const theme = data.theme || 'studio';
          thumbCard.outerHTML = renderSlideThumbMini(s, theme);
        }
      } else if (d.note !== undefined) {
        const notes = data.notes || (data.notes = structuredClone(fileContent(f).notes || []));
        const idx = Number(d.note);
        notes[idx] = {
          id: notes[idx]?.id || ('note_' + idx),
          text: value,
          color: noteColor(notes[idx]),
          x: notes[idx]?.x ?? (72 + (idx % 4) * 268),
          y: notes[idx]?.y ?? (108 + Math.floor(idx / 4) * 224),
        };
      }
      f.updated = 'Just now';
      setSavedDot(saveFile(f));
    }));
  }

  /* ---------------- Pi Harness Editor AI Execution ---------------- */
  function syncEditorSkillUI(f) {
    const chipRow = $('.eai-chip-row', view);
    const activeEdSkill = editorSkillId ? getSkillById(editorSkillId) : null;
    if (chipRow && f) {
      chipRow.innerHTML = `<div class="eai-context-chip">${fileIcon(f.type, 14)}<span>${esc(f.name)}</span></div>`
        + (activeEdSkill ? `<button type="button" class="context-chip skill-chip is-compact" data-clear-editor-skill aria-label="Remove skill ${esc(activeEdSkill.shortName)}">${kitIcon('slider.horizontal.3', 12, 'tint-ai')}<span>${esc(activeEdSkill.shortName)}</span>${kitIcon('xmark', 11)}</button>` : '');
    }
    const skBtn = $('#editorSkillsBtn', view);
    if (skBtn) skBtn.classList.toggle('is-active', Boolean(editorSkillId));
    const inp = $('#editorAiInput', view);
    if (inp) inp.placeholder = activeEdSkill ? skillPlaceholder(activeEdSkill) : "Ask anything, press '@' for context, or '/' for skills…";
  }

  async function runEditorAiEdit(f, instruction, selection = '') {
    if (!instruction || !window.PiHarness) return;
    await runEditorStream(f, { mode: 'edit', prompt: instruction, selection, skillId: editorSkillId || undefined });
  }

  /* ---------------- Full-Bleed Dark Keynote Presenter Overlay ---------------- */
  const presenter = $('#presenterOverlay');
  let presenterState = null;

  function renderPresenter() {
    if (!presenterState) return;
    const { file, index } = presenterState;
    const content = fileContent(file);
    const slides = content.slides || [{ layout: 'cover', title: file.name, body: '' }];
    const theme = SLIDE_THEMES.includes(content.theme) ? content.theme : 'midnight';
    const idx = clamp(index, 0, slides.length - 1);
    presenterState.index = idx;
    const slide = slides[idx];
    presenter.innerHTML = `<div class="presenter-stage">
      <div class="presenter-slide slide-theme-${esc(theme)}">
        ${renderSlideCanvasInner(slide, false)}
      </div>
      <div class="presenter-dock" data-glass="dock">
        <button type="button" class="presenter-btn" data-preview-slide="${idx - 1}" aria-label="Previous slide"${idx === 0 ? ' disabled' : ''}>${kitIcon('chevron.left', 17)}</button>
        <span class="presenter-counter">${idx + 1} / ${slides.length}</span>
        <button type="button" class="presenter-btn" data-preview-slide="${idx + 1}" aria-label="Next slide"${idx === slides.length - 1 ? ' disabled' : ''}>${kitIcon('chevron.right', 17)}</button>
        <button type="button" class="presenter-btn presenter-close" data-exit-present aria-label="Exit presentation">${kitIcon('xmark', 16)}</button>
      </div>
    </div>`;
    refreshGlass(presenter);
  }

  function presentSlide(f, index) {
    presenterState = { file: f, index };
    presenter.hidden = false;
    renderPresenter();
    $('[data-exit-present]', presenter)?.focus();
  }

  function closePresenter() {
    if (presenter.hidden) return;
    presenter.hidden = true;
    presenter.replaceChildren();
    presenterState = null;
    $('[data-present]', view)?.focus();
  }


  /* ---------------- Slides Watch Player (#/watch/:id, Spec B) ---------------- */
  const WATCH_SLIDE_SEC = 5;
  const WATCH_SPEEDS = [1, 1.25, 1.5, 2];
  const watchCommentsStore = store.get('watchComments', {});
  let watchState = null;

  function stopWatchPlayer() {
    if (watchState?.raf) cancelAnimationFrame(watchState.raf);
    if (watchState) watchState.playing = false;
  }

  function getSlideDeck(item) {
    if (SLIDE_DECKS[item.id]) return SLIDE_DECKS[item.id];
    const title = cleanExploreTitle(item.title);
    const cover = item.cover || 'assets/covers/cover-keynote.jpg';
    return {
      summary: item.overview || item.desc || `${title} — curated Zoom Slides deck by ${item.author}.`,
      takeaways: [
        { time: '00:05', slide: 1, text: `Structured executive storyline built for ${item.category || 'team'} alignment.` },
        { time: '00:15', slide: 3, text: 'Clean 16:9 visual hierarchy ready to remix in Zoom Slides.' },
      ],
      slides: [
        { kind: 'hero', chapter: 'Title & Overview', eyebrow: `Zoom Slides · ${item.category || 'Deck'}`, title, sub: item.overview || item.desc || `Created by ${item.author}`, cover,
          caption: `Welcome to ${title}, created by ${item.author}.` },
        { kind: 'metrics', chapter: 'Key Metrics', eyebrow: 'Highlights', title: 'Core Performance Snapshot',
          metrics: [
            { value: item.views || '12.4k', label: 'Workspace Views', delta: 'Trending', tone: 'blue' },
            { value: item.uses || '3.2k', label: 'Team Remixes', delta: '+24% MoM', tone: 'green' },
            { value: '16:9', label: 'Keynote Format', delta: 'Ready to share', tone: 'purple' },
          ],
          caption: 'Start with three crisp metrics so stakeholders understand the context immediately.' },
        { kind: 'chart', chapter: 'Trend Analysis', eyebrow: 'Momentum', title: 'Quarter-over-Quarter Progression',
          note: 'Focused bar contrast highlights the primary takeaway without clutter.',
          bars: [
            { label: 'Q2', value: '54%', pct: 54, tone: 'blue' },
            { label: 'Q3', value: '71%', pct: 71, tone: 'purple' },
            { label: 'Q4', value: '92%', pct: 92, tone: 'green' },
          ],
          caption: 'The quarterly trend shows steady acceleration across every milestone.' },
        { kind: 'roadmap', chapter: 'Execution Plan', eyebrow: 'Milestones', title: 'Key Delivery Phases',
          steps: [
            { tag: 'Phase 1', title: 'Align Goals', desc: 'Confirm scope, owners, and success criteria' },
            { tag: 'Phase 2', title: 'Build & Review', desc: 'Iterate asynchronously with inline comments' },
            { tag: 'Phase 3', title: 'Ship & Measure', desc: 'Publish outcomes and track adoption' },
          ],
          caption: 'Three clear delivery phases keep cross-functional teams moving in lockstep.' },
        { kind: 'takeaways', chapter: 'Next Steps', eyebrow: 'Action plan', title: 'Key Takeaways & Decisions',
          cards: [
            { icon: 'square.on.square', title: 'Remix in Slides', desc: 'Duplicate this deck into your workspace with one click.' },
            { icon: 'checkmark.circle.fill', title: 'Share Async', desc: 'Send a watch link with chapters and synced transcripts.' },
          ],
          caption: 'Remix this deck into your own workspace or share the watch link directly with your team.' },
      ],
      comments: [
        { id: `wc-${item.id}-1`, author: 'Ava Li', time: '2 days ago', slide: 1, text: 'Super crisp visual pacing—using this layout for our next review.', likes: 6 },
      ],
    };
  }

  function renderWatchSlideHtml(sl) {
    if (sl.kind === 'hero') {
      return `<div class="ws-slide ws-hero">
        <img class="ws-hero-bg" src="${esc(sl.cover || 'assets/covers/cover-spatial.jpg')}" alt="" draggable="false" />
        <div class="ws-hero-scrim"></div>
        <div class="ws-hero-body">
          
          <h2 class="ws-hero-title">${esc(sl.title)}</h2>
          ${sl.sub ? `<p class="ws-hero-sub">${esc(sl.sub)}</p>` : ''}
        </div>
      </div>`;
    }
    if (sl.kind === 'chart') {
      return `<div class="ws-slide ws-light ws-chart">
        <div class="ws-chart-copy">
          
          <h2 class="ws-slide-title">${esc(sl.title)}</h2>
          <p class="ws-slide-note">${esc(sl.note || '')}</p>
        </div>
        <div class="ws-chart-stage">
          ${(sl.bars || []).map((b) => `<div class="ws-bar-col">
            <span class="ws-bar-val">${esc(b.value)}</span>
            <div class="ws-bar-track"><div class="ws-bar-fill tone-${esc(b.tone || 'blue')}" style="--bar-pct:${Number(b.pct) || 50}%"></div></div>
            <span class="ws-bar-lbl">${esc(b.label)}</span>
          </div>`).join('')}
        </div>
      </div>`;
    }
    if (sl.kind === 'roadmap') {
      return `<div class="ws-slide ws-light ws-roadmap">
        <div class="ws-slide-head">
          
          <h2 class="ws-slide-title">${esc(sl.title)}</h2>
        </div>
        <div class="ws-road-grid">${(sl.steps || []).map((st, idx) => `<div class="ws-road-card">
          <span class="ws-road-tag">${esc(st.tag || `Step ${idx + 1}`)}</span>
          <strong class="ws-road-title">${esc(st.title)}</strong>
          <p class="ws-road-desc">${esc(st.desc)}</p>
        </div>`).join('')}</div>
      </div>`;
    }
    if (sl.kind === 'metrics') {
      return `<div class="ws-slide ws-light ws-metrics">
        <div class="ws-slide-head">
          
          <h2 class="ws-slide-title">${esc(sl.title)}</h2>
        </div>
        <div class="ws-kpi-grid">${(sl.metrics || []).map((mt) => `<div class="ws-kpi-card tone-${esc(mt.tone || 'blue')}">
          <span class="ws-kpi-val">${esc(mt.value)}</span>
          <span class="ws-kpi-lbl">${esc(mt.label)}</span>
          <span class="ws-kpi-delta">${esc(mt.delta || '')}</span>
        </div>`).join('')}</div>
      </div>`;
    }
    return `<div class="ws-slide ws-light ws-takeaways">
      <div class="ws-slide-head">
        
        <h2 class="ws-slide-title">${esc(sl.title)}</h2>
      </div>
      <div class="ws-take-grid">${(sl.cards || []).map((cd) => `<div class="ws-take-card">
        <span class="ws-take-ic">${kitIcon(cd.icon || 'checkmark.circle.fill', 18, 'tint-canvas')}</span>
        <div><strong class="ws-take-title">${esc(cd.title)}</strong><p class="ws-take-desc">${esc(cd.desc)}</p></div>
      </div>`).join('')}</div>
    </div>`;
  }

  function renderWatchMiniThumb(sl, idx) {
    if (sl.kind === 'hero') {
      return `<div class="ws-mini ws-mini-hero"><img src="${esc(sl.cover || 'assets/covers/cover-spatial.jpg')}" alt="" draggable="false" /><span>${idx + 1}</span></div>`;
    }
    const accent = sl.kind === 'chart' ? '#10b981' : sl.kind === 'roadmap' ? '#0a84ff' : sl.kind === 'metrics' ? '#8b5cf6' : '#f59e0b';
    return `<div class="ws-mini ws-mini-card" style="--mini-accent:${accent}"><span class="ws-mini-bar"></span><span class="ws-mini-t">${esc(sl.chapter)}</span></div>`;
  }

  function watchCommentsFor(id, deck) {
    const extra = watchCommentsStore[id] || [];
    return [...extra, ...(deck.comments || [])];
  }

  function pageWatch(id) {
    stopWatchPlayer();
    const item = explore.find((x) => x.id === id) || explore.find((x) => x.type === 'slides');
    if (!item) return pageNotFound();
    recordExploreView(item.id);
    const deck = getSlideDeck(item);
    const slides = deck.slides;
    const totalSec = slides.length * WATCH_SLIDE_SEC;
    const title = cleanExploreTitle(item.title);
    const starred = likedExplore.has(item.id);
    const upvoted = exploreLikes.has(item.id);
    const slug = creatorSlug(item.author);
    const verified = item.scope === 'org' || /^Zoom/i.test(item.author);
    const related = explore.filter((x) => x.type === 'slides' && x.id !== item.id).slice(0, 5);
    const comments = watchCommentsFor(item.id, deck);

    watchState = {
      id: item.id,
      item,
      deck,
      idx: 0,
      progress: 0,
      playing: false,
      speed: 1,
      cc: false,
      muted: false,
      panelTab: 'description',
      aboutExpanded: false,
      raf: 0,
      lastTs: 0,
    };

    return `<div class="page watch-page" data-watch-id="${item.id}">
      <header class="watch-header">
        <div class="watch-header-left">
          <h1 class="watch-title">${esc(title)}</h1>
          <div class="watch-creator-meta">
            <button type="button" class="ex-author-btn watch-author-btn" data-creator-nav="${esc(slug)}">
              ${slug === 's-bixing' ? `<img class="ex-detail-av-img" src="assets/avatar.png" width="26" height="26" alt="" />` : av(item.author, 26)}
              <span class="watch-author">${esc(item.author)}</span>
            </button>
            ${verified ? kitIcon('checkmark.circle.fill', 14, 'tint-canvas') : ''}
            ${item.scope === 'org' ? '<span class="ex-scope-tag">Org</span>' : ''}
            
            <span data-explore-views="${item.id}" data-views-suffix="1">${esc(exploreViewLabel(item))} views</span>
            
            <span>${esc(item.published || '7 days ago')}</span>
            
            <span>${slides.length} slides</span>
          </div>
        </div>
        <div class="watch-header-right">
          <button type="button" class="lg-btn lg-btn-glass watch-head-btn" data-watch-copy>${kitIcon('link', 14)}<span>Copy link</span></button>
          <button type="button" class="lg-btn lg-btn-primary watch-head-btn" data-watch-remix="${item.id}"><span>Use template</span></button>
        </div>
      </header>

      <div class="watch-grid">
        <main class="watch-main">
          <div class="watch-stage" id="watchStage" style="--slide-count:${slides.length}">
            <div class="watch-slide-frame" id="watchSlideFrame">${renderWatchSlideHtml(slides[0])}</div>
            <div class="watch-cc" id="watchCC" hidden>${esc(slides[0].caption || '')}</div>
            <div class="watch-controls">
              <div class="watch-progress" id="watchProgress" role="tablist" aria-label="Slide chapters">
                ${slides.map((sl, i) => `<button type="button" class="watch-seg${i === 0 ? ' is-active' : ''}" data-watch-jump="${i}" aria-label="Slide ${i + 1}: ${esc(sl.chapter)}">
                  <span class="watch-seg-tip"><strong>${i + 1}. ${esc(sl.chapter)}</strong> · ${fmtClock(i * WATCH_SLIDE_SEC)}</span>
                  <span class="watch-seg-fill"></span>
                  <span class="watch-seg-dot"></span>
                </button>`).join('')}
              </div>
              <div class="watch-transport">
                <div class="watch-ctrl-left">
                  <button type="button" class="watch-btn watch-play-btn" id="watchPlayBtn" data-watch-play aria-label="Play">${kitIcon('play.fill', 15)}</button>
                  <div class="watch-pill-group">
                    <span class="watch-time" id="watchTime">00:00 / ${fmtClock(totalSec)}</span>
                    <button type="button" class="watch-btn-sm" id="watchAudioBtn" data-watch-audio aria-label="Toggle narration audio" aria-pressed="true" title="Narration audio">${kitIcon('mic', 13)}</button>
                  </div>
                </div>
                <div class="watch-ctrl-right">
                  <button type="button" class="watch-btn-sm" data-watch-step="-1" aria-label="Previous slide">${kitIcon('chevron.left', 13)}</button>
                  <span class="watch-counter" id="watchCounter">1 / ${slides.length}</span>
                  <button type="button" class="watch-btn-sm" data-watch-step="1" aria-label="Next slide">${kitIcon('chevron.right', 13)}</button>
                  <span class="watch-ctrl-div"></span>
                  <button type="button" class="watch-btn-text" id="watchSpeedBtn" data-watch-speed title="Playback speed">1x</button>
                  <button type="button" class="watch-cc-btn" id="watchCCBtn" data-watch-cc aria-pressed="false" title="Captions (C)">CC</button>
                  <button type="button" class="watch-btn-sm" data-watch-fs aria-label="Fullscreen" title="Fullscreen (F)">${kitIcon('arrow.up.right', 13)}</button>
                  <button type="button" class="watch-btn-sm" data-watch-more aria-label="More options" aria-haspopup="true" aria-expanded="false">${kitIcon('ellipsis', 14)}</button>
                </div>
              </div>
            </div>
          </div>

          <div class="watch-actions" id="watchActions">
            <div class="watch-act-group">
              <button type="button" class="lg-btn lg-btn-glass watch-act-btn${upvoted ? ' is-upvoted' : ''}" data-explore-upvote="${item.id}" data-ex-label aria-pressed="${upvoted}">${kitIcon('hand.thumbsup', 13)}<span>${upvoted ? 'Liked' : 'Like'} · ${esc(exploreUpvoteCount(item))}</span></button>
              <button type="button" class="lg-btn lg-btn-glass watch-act-btn${starred ? ' is-liked' : ''}" data-explore-like="${item.id}" data-ex-label aria-pressed="${starred}">${kitIcon(starred ? 'star.fill' : 'star', 13, starred ? 'tint-star' : '')}<span>${starred ? 'Starred' : 'Star'} · ${esc(exploreLikeCount(item))}</span></button>
              <button type="button" class="lg-btn lg-btn-glass watch-act-btn" data-watch-copy>${kitIcon('square.and.arrow.up', 13)}<span>Share</span></button>
            </div>
            <div class="watch-act-group">
              <button type="button" class="watch-pill-btn watch-act-btn" data-watch-remix="${item.id}" title="${aiEnabled ? 'Remix in Slides' : 'Duplicate to Slides'}">${kitIcon(aiEnabled ? 'wand.and.stars' : 'doc.on.doc', 13)}<span>${aiEnabled ? 'Remix' : 'Duplicate'}</span></button>
              <button type="button" class="watch-pill-btn watch-act-btn" data-watch-space="${item.id}" title="Save to Wiki" aria-haspopup="true" aria-expanded="false">${kitIcon('folder', 13)}<span>Save</span></button>
              <button type="button" class="watch-pill-btn watch-act-ic" data-watch-download="${item.id}" title="Download" aria-label="Download">${kitIcon('arrow.down.to.line', 14)}</button>
            </div>
          </div>

          <section class="watch-about-card" id="watchAboutCard">
            <h2 class="watch-card-h">Overview</h2>
            <p class="watch-about-summary">${esc(deck.summary)}</p>
            <div class="watch-takeaways-wrap" id="watchTakeawaysWrap">
              <div class="watch-takeaways-label">Key takeaways</div>
              <ul class="watch-takeaways-list">
                ${(deck.takeaways || []).map((tk) => `<li><button type="button" class="watch-ts-pill" data-watch-jump="${tk.slide}">${esc(tk.time)}</button><span>${esc(tk.text)}</span></li>`).join('')}
              </ul>
            </div>
          </section>

          <section class="watch-comments">
            <div class="watch-comments-head"><h2>Comments</h2><span class="watch-comments-count" id="watchCommentsCount">${comments.length}</span></div>
            <form class="watch-comment-form" id="watchCommentForm">
              ${signedOut ? av('Guest', 32) : `<img class="ex-detail-av-img" src="assets/avatar.png" width="32" height="32" alt="" />`}
              <input type="text" id="watchCommentInput" class="watch-comment-input" placeholder="Add a comment…" autocomplete="off" />
              <button type="submit" class="lg-btn lg-btn-subtle watch-comment-submit" id="watchCommentSubmit" disabled>Post comment</button>
            </form>
            <div class="watch-comment-list" id="watchCommentList">
              ${renderWatchCommentsHtml(comments)}
            </div>
          </section>
        </main>

        <aside class="watch-rail">
          <div class="watch-side-panel" id="watchSidePanel">
            <div class="watch-panel-tabs" role="tablist" aria-label="Deck details">
              <button type="button" class="watch-panel-tab" role="tab" aria-selected="true" data-watch-tab="description">Description</button>
              <button type="button" class="watch-panel-tab" role="tab" aria-selected="false" data-watch-tab="transcripts">Transcripts</button>
              <button type="button" class="watch-panel-tab" role="tab" aria-selected="false" data-watch-tab="chapters">Chapters</button>
            </div>
            <div class="watch-panel-body" id="watchPanelBody">
              ${renderWatchPanelBody('description', item, deck, 0)}
            </div>
          </div>

          <section class="watch-upnext">
            <h2 class="watch-upnext-title">Up next</h2>
            <div class="watch-upnext-list">
              ${related.map((rel) => {
                const rDeck = getSlideDeck(rel);
                return `<button type="button" class="watch-next-row" data-nav="#/watch/${rel.id}">
                  <div class="watch-next-thumb">
                    <img src="${esc(rel.cover || 'assets/covers/cover-keynote.jpg')}" alt="" draggable="false" />
                    <span class="watch-next-badge">${rDeck.slides.length} slides</span>
                  </div>
                  <div class="watch-next-info">
                    <span class="watch-next-title">${esc(cleanExploreTitle(rel.title))}</span>
                    <span class="watch-next-author">${esc(rel.author)}</span>
                    <span class="watch-next-meta meta-pair"><span>${esc(exploreViewLabel(rel))} views</span><span>${esc(rel.published || '2 weeks ago')}</span></span>
                  </div>
                </button>`;
              }).join('')}
            </div>
          </section>
        </aside>
      </div>
    </div>`;
  }

  function renderWatchCommentsHtml(comments) {
    return comments.map((cm) => `<div class="watch-comment-item">
      ${av(cm.author, 32)}
      <div class="watch-comment-body">
        <div class="watch-comment-meta"><strong>${esc(cm.author)}</strong><span>${esc(cm.time)}</span>${cm.slide !== undefined ? `<button type="button" class="watch-slide-chip" data-watch-jump="${cm.slide}">Slide ${cm.slide + 1}</button>` : ''}</div>
        <p class="watch-comment-text">${esc(cm.text)}</p>
        <button type="button" class="watch-comment-like${cm.liked ? ' is-liked' : ''}" data-watch-clike="${esc(cm.id)}" aria-pressed="${Boolean(cm.liked)}">${kitIcon('hand.thumbsup', 12)}<span>${cm.likes || 0}</span></button>
      </div>
    </div>`).join('');
  }

  function renderWatchPanelBody(tab, item, deck, activeIdx) {
    if (tab === 'transcripts') {
      return `<div class="watch-transcript-list">${deck.slides.map((sl, i) => `<button type="button" class="watch-tr-row${i === activeIdx ? ' is-active' : ''}" data-watch-jump="${i}">
        <span class="watch-tr-ts">${fmtClock(i * WATCH_SLIDE_SEC)}</span>
        <span class="watch-tr-copy"><strong>${esc(sl.chapter)}</strong><span>${esc(sl.caption || sl.title)}</span></span>
      </button>`).join('')}</div>`;
    }
    if (tab === 'chapters') {
      return `<div class="watch-chapter-list">${deck.slides.map((sl, i) => `<button type="button" class="watch-ch-row${i === activeIdx ? ' is-active' : ''}" data-watch-jump="${i}">
        ${renderWatchMiniThumb(sl, i)}
        <span class="watch-ch-info"><span class="watch-ch-title">${i + 1}. ${esc(sl.chapter)}</span><span class="watch-ch-ts">${fmtClock(i * WATCH_SLIDE_SEC)}</span></span>
      </button>`).join('')}</div>`;
    }
    return `<div class="watch-desc-panel">
      <p class="watch-desc-text">${esc(deck.summary)}</p>
      <div class="watch-desc-stats">
        <span>${deck.slides.length} slides</span>
        <span>${fmtClock(deck.slides.length * WATCH_SLIDE_SEC)}</span>
        <span>${esc(item.scope === 'org' ? 'Organization' : 'Public')}</span>
      </div>
      <div class="watch-desc-moments">
        <div class="watch-takeaways-label">Key moments</div>
        ${deck.slides.map((sl, i) => `<button type="button" class="watch-moment-row${i === activeIdx ? ' is-active' : ''}" data-watch-jump="${i}"><span class="watch-ts-pill">${fmtClock(i * WATCH_SLIDE_SEC)}</span><span>${esc(sl.chapter)}</span></button>`).join('')}
      </div>
    </div>`;
  }

  function syncWatchUI() {
    if (!watchState) return;
    const { deck, idx, progress, playing, speed, cc, muted, panelTab } = watchState;
    const slides = deck.slides;
    const totalSec = slides.length * WATCH_SLIDE_SEC;
    const curSec = Math.min(totalSec, idx * WATCH_SLIDE_SEC + progress * WATCH_SLIDE_SEC);
    const frame = $('#watchSlideFrame');
    if (frame && frame.dataset.slideIdx !== String(idx)) {
      frame.dataset.slideIdx = String(idx);
      frame.innerHTML = renderWatchSlideHtml(slides[idx]);
      frame.classList.remove('is-enter');
      void frame.offsetWidth;
      frame.classList.add('is-enter');
    }
    const ccEl = $('#watchCC');
    if (ccEl) {
      ccEl.hidden = !cc;
      ccEl.textContent = slides[idx].caption || slides[idx].title;
    }
    const timeEl = $('#watchTime');
    if (timeEl) timeEl.textContent = `${fmtClock(curSec)} / ${fmtClock(totalSec)}`;
    const cntEl = $('#watchCounter');
    if (cntEl) cntEl.textContent = `${idx + 1} / ${slides.length}`;
    const playBtn = $('#watchPlayBtn');
    if (playBtn) {
      playBtn.innerHTML = kitIcon(playing ? 'pause.fill' : 'play.fill', 15);
      playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    }
    const spdBtn = $('#watchSpeedBtn');
    if (spdBtn) spdBtn.textContent = `${speed}x`;
    const ccBtn = $('#watchCCBtn');
    if (ccBtn) { ccBtn.classList.toggle('is-active', cc); ccBtn.setAttribute('aria-pressed', String(cc)); }
    const audBtn = $('#watchAudioBtn');
    if (audBtn) { audBtn.classList.toggle('is-muted', muted); audBtn.setAttribute('aria-pressed', String(!muted)); }
    $$('#watchProgress .watch-seg').forEach((seg, i) => {
      seg.classList.toggle('is-done', i < idx);
      seg.classList.toggle('is-active', i === idx);
      const fill = $('.watch-seg-fill', seg);
      if (fill) fill.style.width = i < idx ? '100%' : i === idx ? `${Math.round(progress * 1000) / 10}%` : '0%';
    });
    // Sync active highlight in right panel
    $$('#watchPanelBody [data-watch-jump]').forEach((row) => {
      const active = Number(row.dataset.watchJump) === idx;
      row.classList.toggle('is-active', active);
      if (active && panelTab === 'transcripts') row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  function watchJump(newIdx, keepPlaying = true) {
    if (!watchState) return;
    const len = watchState.deck.slides.length;
    watchState.idx = clamp(newIdx, 0, len - 1);
    watchState.progress = 0;
    if (!keepPlaying) {
      watchState.playing = false;
      if (watchState.raf) cancelAnimationFrame(watchState.raf);
    }
    syncWatchUI();
  }

  function watchTogglePlay(force) {
    if (!watchState) return;
    const next = force !== undefined ? force : !watchState.playing;
    watchState.playing = next;
    if (watchState.raf) cancelAnimationFrame(watchState.raf);
    if (next) {
      if (watchState.idx === watchState.deck.slides.length - 1 && watchState.progress >= 0.99) {
        watchState.idx = 0; watchState.progress = 0;
      }
      watchState.lastTs = performance.now();
      const tick = (now) => {
        if (!watchState || !watchState.playing || !$('#watchStage')) return;
        const dt = Math.min(0.1, (now - watchState.lastTs) / 1000);
        watchState.lastTs = now;
        watchState.progress += (dt * watchState.speed) / WATCH_SLIDE_SEC;
        if (watchState.progress >= 1) {
          if (watchState.idx < watchState.deck.slides.length - 1) {
            watchState.idx += 1;
            watchState.progress = 0;
          } else {
            watchState.progress = 1;
            watchState.playing = false;
            syncWatchUI();
            return;
          }
        }
        syncWatchUI();
        watchState.raf = requestAnimationFrame(tick);
      };
      watchState.raf = requestAnimationFrame(tick);
    }
    syncWatchUI();
  }

  let watchStageRO = null;
  function syncWatchPanelHeight() {
    const st = $('#watchStage');
    const panel = $('#watchSidePanel');
    if (!st || !panel) return;
    if (window.innerWidth > 1100) {
      const h = Math.round(st.getBoundingClientRect().height);
      if (h > 180) panel.style.height = `${h}px`;
    } else {
      panel.style.height = '';
    }
  }

  function bindWatch() {
    if (!watchState || !$('#watchStage')) return;
    syncWatchUI();
    syncWatchPanelHeight();
    requestAnimationFrame(syncWatchPanelHeight);
    if (watchStageRO) { try { watchStageRO.disconnect(); } catch {} }
    if (typeof ResizeObserver === 'function') {
      watchStageRO = new ResizeObserver(syncWatchPanelHeight);
      watchStageRO.observe($('#watchStage'));
    }
    window.removeEventListener('resize', syncWatchPanelHeight);
    window.addEventListener('resize', syncWatchPanelHeight);
    const frame = $('#watchSlideFrame');
    if (frame) frame.addEventListener('click', () => watchTogglePlay());
    const form = $('#watchCommentForm');
    const inp = $('#watchCommentInput');
    const sub = $('#watchCommentSubmit');
    if (form && inp && sub) {
      inp.addEventListener('input', () => { sub.disabled = !inp.value.trim(); });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = inp.value.trim();
        if (!text || !watchState) return;
        if (!requireAuth('Sign in to post a comment on this deck.')) return;
        const cm = { id: 'wc-' + Date.now(), author: 'S. Bixing', time: 'Just now', slide: watchState.idx, text, likes: 0 };
        watchCommentsStore[watchState.id] = [cm, ...(watchCommentsStore[watchState.id] || [])];
        store.set('watchComments', watchCommentsStore);
        const all = watchCommentsFor(watchState.id, watchState.deck);
        $('#watchCommentList').innerHTML = renderWatchCommentsHtml(all);
        $('#watchCommentsCount').textContent = String(all.length);
        inp.value = '';
        sub.disabled = true;
      });
    }
  }

  function pageNotFound() {
    return '<div class="page"><h1 class="page-title">Not found</h1><p class="page-sub"><a class="apple-link" href="#/">Back to home</a></p></div>';
  }

  /* ---------------- router ---------------- */
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    return { parts: path.split('/').filter(Boolean), params: new URLSearchParams(qs || '') };
  }

  function syncHashParams(patch) {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const params = new URLSearchParams(qs || '');
    Object.entries(patch).forEach(([k, v]) => {
      if (v === null || v === undefined || v === '' || v === false) params.delete(k);
      else params.set(k, String(v));
    });
    const q = params.toString();
    const next = `#/${path}${q ? '?' + q : ''}`;
    if (location.hash !== next) history.replaceState(null, '', next);
  }

  function setFloatingBack(href, label) {
    const btn = $('#floatingBackBtn');
    const lbl = $('#floatingBackLabel');
    if (!btn) return;
    if (!href) {
      btn.hidden = true;
      return;
    }
    btn.setAttribute('href', href);
    if (lbl) lbl.textContent = label || 'Back';
    btn.hidden = false;
    refreshGlass(btn);
  }

  function route() {
    const { parts, params } = parseHash();
    const [r, id] = parts;
    const isHome = !r;
    document.body.classList.toggle('is-home-surface', isHome);
    app.classList.toggle('is-home-surface', isHome);
    app.classList.toggle('editor-mode', r === 'file');
    app.classList.remove('watch-mode');
    if (r !== 'watch') {
      stopWatchPlayer();
      watchState = null;
      if (watchStageRO) { try { watchStageRO.disconnect(); } catch {} watchStageRO = null; }
      window.removeEventListener('resize', syncWatchPanelHeight);
    }
    if (r !== 'assistant') stopActiveChatStream();
    if (r !== 'file') {
      stopActiveEditorStream();
      editorAiOpen = false;
      editorAiPrefill = '';
      editorSkillId = null;
      webCinemaMode = false;
      if (!presenter.hidden) closePresenter();
    }

    let html;
    const personalRoutes = new Set(['files', 'spaces', 'folders', 'meetings', 'meeting', 'trash', 'storage', 'space', 'folder']);
    if (signedOut && personalRoutes.has(r)) {
      html = pageAuthGate(r);
    } else switch (r) {
      case undefined:
        if (params.get('tab')) homeTab = params.get('tab');
        html = pageHome(); break;
      case 'explore':
        if (parts[1] === 'item' && parts[2]) {
          html = pageExploreItem(parts[2]);
        } else {
          const rc = params.get('cat') || 'all';
          exState.cat = rc === 'saved' ? 'starred' : rc === 'icons' ? 'all' : rc;
          if (params.has('type')) exState.type = params.get('type') || 'all';
          if (params.has('category')) exState.category = params.get('category') || 'all';
          if (params.has('scope')) exState.scope = params.get('scope') || 'all';
          if (params.has('q')) exState.q = params.get('q') || '';
          html = pageExplore();
        }
        break;
      case 'creator':
        creatorState.tab = params.get('tab') || (view.dataset.route?.split('?')[0] === location.hash.split('?')[0] ? creatorState.tab : 'all');
        html = pageCreator(id); break;
      case 'watch': html = pageWatch(id); break;
      case 'files':
        if (params.has('type')) filesState.type = params.get('type') || 'all';
        if (params.has('sort')) filesState.sort = params.get('sort') || 'recent';
        if (params.has('view')) filesState.view = params.get('view') || 'list';
        html = pageFiles(); break;
      case 'spaces': html = pageSpaces(); break;
      case 'folders': html = pageFiles('shared-folders'); break;
      case 'meetings': {
        if (params.has('tab')) {
          const reqTab = params.get('tab') || 'all';
          meetState.tab = ['all', 'recordings', 'summaries'].includes(reqTab) ? reqTab : 'all';
          if (!aiEnabled && meetState.tab === 'summaries') meetState.tab = 'all';
        }
        if (params.has('mine')) meetState.mine = params.get('mine') === '1';
        html = pageMeetings(); break;
      }
      case 'meeting': if (view.dataset.route !== location.hash) transcriptQuery = ''; html = pageMeeting(id, parts[2]); break;
      case 'assistant': if (!aiEnabled) { location.hash = '#/'; return; } html = pageAssistant(id); break;
      case 'trash': html = pageTrash(); break;
      case 'storage': html = pageStorage(); break;
      case 'space': case 'folder': {
        const sameTarget = view.dataset.route?.split('?')[0] === location.hash.split('?')[0];
        containerTab = params.get('tab') || (sameTarget ? containerTab : 'Files');
        if (params.has('view')) containerView = params.get('view') || 'grid';
        if (!sameTarget) containerQ = '';
        html = pageContainer(r, id); break;
      }
      case 'canvas': case 'paper': case 'sheets': case 'slides':
        if (params.get('tab')) prodState(r).tab = params.get('tab');
        html = pageProduct(r); break;
      case 'file':
        if (files.some((f) => f.id === id) && recentIds[0] !== id) {
          recentIds = [id, ...recentIds.filter((key) => key !== id)].slice(0, 80);
          store.set('recentFiles', recentIds);
          refreshFiles();
        }
        html = pageFile(id); break;
      default: html = pageNotFound();
    }

    const scroll = view.scrollTop;
    // Sync top-level floating macOS 27 Liquid Glass Back Pill
    if (r === 'watch' || (r === 'explore' && parts[1] === 'item' && parts[2])) {
      setFloatingBack(exploreDetailBack.href, exploreDetailBack.label);
    } else if (r === 'creator') {
      setFloatingBack('#/explore', 'Explore');
    } else if (r === 'space' && !signedOut) {
      setFloatingBack('#/spaces', 'Wikis');
    } else if (r === 'folder' && !signedOut) {
      setFloatingBack('#/files?tab=shared-folders', 'Shared folders');
    } else if (r === 'assistant' && id) {
      const th = aiHistory.find((q) => q.id === id);
      setFloatingBack('#/', th ? (th.title || th.messages[0]?.question || 'AI Companion') : 'Home');
    } else if (r === 'meeting' && !signedOut) {
      setFloatingBack('#/meetings', 'Meetings & Recordings');
    } else {
      setFloatingBack(null);
    }
    const sameRoute = view.dataset.route === location.hash;
    view.innerHTML = html;
    view.dataset.route = location.hash;
    if (!sameRoute && view.firstElementChild) { view.firstElementChild.classList.add('page-enter'); }
    view.scrollTop = sameRoute ? scroll : 0;
    app.classList.toggle('is-scrolled', view.scrollTop > 16);

    const currentHref = '#/' + parts.join('/');
    const hasActivePin = pinned.some((p) => `#/${p.kind}/${p.id}` === currentHref && Boolean(findPinTarget(p)));
    const navKey = hasActivePin ? null : (r === 'space' ? 'spaces' : (r === 'folder' || r === 'folders') ? 'files' : r === 'meeting' ? 'meetings' : (r === 'creator' || r === 'watch') ? 'explore' : r);
    $$('#nav [data-route]').forEach((item) => {
      const current = item.dataset.route === navKey;
      item.toggleAttribute('selected', current);
      item.classList.toggle('active', current);
      if (current) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    $('#newWrap').classList.toggle('active', !r);
    if (r) $('#newBtn').removeAttribute('aria-current');
    else $('#newBtn').setAttribute('aria-current', 'page');

    // Sync Collapsed Floating Product Rail active state
    const railKey = (!r || r === 'home' || r === 'assistant') ? 'home'
      : ['canvas', 'paper', 'sheets', 'slides'].includes(r) ? r
      : ['explore', 'watch', 'creator'].includes(r) ? 'explore'
      : ['files', 'meetings', 'meeting', 'spaces', 'space', 'folders', 'folder', 'storage', 'trash'].includes(r) ? 'files'
      : null;
    $$('#collapsedRail [data-rail-route]').forEach((btn) => {
      const active = btn.dataset.railRoute === railKey;
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    $$('.pin-item').forEach((row) => {
      const current = row.dataset.pinHref === currentHref;
      row.classList.toggle('active', current);
      const link = $('.pin-link', row);
      if (current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    bindPage();
    if (r === 'watch') bindWatch();
    refreshGlass(view);
  }

  function rerender(focusSel) {
    const el = focusSel && $(focusSel);
    const pos = el && typeof el.selectionStart === 'number' ? el.selectionStart : null;
    route();
    if (focusSel) {
      const n = $(focusSel);
      if (n) {
        n.focus();
        if (pos !== null) { try { n.setSelectionRange(pos, pos); } catch {} }
      }
    }
  }

  /* ---------------- Meeting Audio Blob Seek & Waveform Studio ---------------- */
  const audioBlobCache = new Map();
  let meetingAudioReady = Promise.resolve();

  function ensureSeekableAudio(audio) {
    const rawSrc = audio.getAttribute('src') || '';
    if (!rawSrc || rawSrc.startsWith('data:') || rawSrc.startsWith('blob:')) {
      meetingAudioReady = Promise.resolve();
      return meetingAudioReady;
    }
    const resolved = audio.src;
    if (!/^https?:/i.test(resolved)) {
      meetingAudioReady = Promise.resolve();
      return meetingAudioReady;
    }
    let pending = audioBlobCache.get(resolved);
    if (!pending) {
      pending = fetch(resolved)
        .then((res) => {
          if (!res.ok) throw new Error('Audio fetch failed');
          return res.blob();
        })
        .then((blob) => URL.createObjectURL(blob))
        .catch(() => null);
      audioBlobCache.set(resolved, pending);
    }
    meetingAudioReady = pending.then((blobUrl) => {
      if (!blobUrl || !audio.isConnected || audio.src === blobUrl) return;
      const wasPlaying = !audio.paused;
      const prevRate = audio.playbackRate;
      const targetTime = audio.dataset.pendingSeek !== undefined
        ? Number(audio.dataset.pendingSeek)
        : audio.currentTime;
      delete audio.dataset.pendingSeek;
      return new Promise((resolve) => {
        const applyAfterMeta = () => {
          audio.playbackRate = prevRate;
          if (targetTime > 0 && Number.isFinite(audio.duration)) {
            audio.currentTime = clamp(targetTime, 0, audio.duration);
          }
          if (wasPlaying || audio.dataset.pendingPlay === 'true') {
            delete audio.dataset.pendingPlay;
            audio.play().catch(() => {});
          }
          resolve();
        };
        audio.addEventListener('loadedmetadata', applyAfterMeta, { once: true });
        audio.src = blobUrl;
        audio.load();
      });
    });
    return meetingAudioReady;
  }

  function bindMeetingAudio() {
    const audio = $('#meetingAudio');
    const playBtn = $('#audioPlayBtn');
    const waveform = $('#audioWaveform');
    const timeEl = $('#audioTime');
    const speedBtn = $('#audioSpeed');
    if (!audio || !playBtn || !waveform) return;

    ensureSeekableAudio(audio);

    const bars = $$('.wave-bar', waveform);
    const syncUI = () => {
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 16;
      const t = audio.currentTime || 0;
      const ratio = clamp(t / dur, 0, 1);
      const playing = !audio.paused && !audio.ended;

      playBtn.innerHTML = kitIcon(playing ? 'pause.fill' : 'play.fill', 18);
      playBtn.setAttribute('aria-label', playing ? 'Pause recording' : 'Play recording');
      playBtn.classList.toggle('is-playing', playing);
      waveform.classList.toggle('is-playing', playing);
      waveform.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));

      const activeBar = Math.min(bars.length - 1, Math.floor(ratio * bars.length));
      bars.forEach((b, i) => {
        b.classList.toggle('is-played', i / bars.length <= ratio && t > 0);
        b.classList.toggle('is-head', playing && i === activeBar);
      });

      if (timeEl) timeEl.textContent = `${fmtSec(t)} / ${fmtSec(dur)}`;

      const rows = $$('#transcriptList li');
      let activeSeg = -1;
      if (t > 0.05 || playing) {
        activeSeg = 0;
        for (let i = 0; i < demonstrationTimestamps.length; i++) {
          if (t >= demonstrationTimestamps[i] - 0.15) activeSeg = i;
        }
      }
      rows.forEach((li) => li.classList.toggle('is-active', Number(li.dataset.segIdx) === activeSeg));
    };

    playBtn.addEventListener('click', () => {
      if (audio.paused) {
        audio.dataset.pendingPlay = 'true';
        meetingAudioReady.then(() => {
          delete audio.dataset.pendingPlay;
          audio.play().catch(() => toast('Tap play to start audio'));
        });
      } else {
        delete audio.dataset.pendingPlay;
        audio.pause();
      }
    });

    let speedIdx = 0;
    speedBtn?.addEventListener('click', () => {
      speedIdx = (speedIdx + 1) % AUDIO_SPEEDS.length;
      const rate = AUDIO_SPEEDS[speedIdx];
      audio.playbackRate = rate;
      speedBtn.textContent = `${rate}×`;
    });

    const seekAtClientX = (clientX) => {
      const r = waveform.getBoundingClientRect();
      const ratio = clamp((clientX - r.left) / Math.max(r.width, 1), 0, 1);
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 16;
      const nextTime = ratio * dur;
      audio.dataset.pendingSeek = String(nextTime);
      meetingAudioReady.then(() => {
        if (!audio.isConnected) return;
        const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : dur;
        audio.currentTime = clamp(ratio * d, 0, d);
        delete audio.dataset.pendingSeek;
        syncUI();
      });
    };
    let scrubbing = false;
    waveform.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      scrubbing = true;
      waveform.setPointerCapture(e.pointerId);
      seekAtClientX(e.clientX);
    });
    waveform.addEventListener('pointermove', (e) => { if (scrubbing) seekAtClientX(e.clientX); });
    waveform.addEventListener('lostpointercapture', () => { scrubbing = false; });
    waveform.addEventListener('keydown', (e) => {
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 16;
      if (e.key === 'ArrowRight') { e.preventDefault(); audio.currentTime = Math.min(dur, audio.currentTime + 1); syncUI(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); audio.currentTime = Math.max(0, audio.currentTime - 1); syncUI(); }
      else if (e.key === ' ') { e.preventDefault(); playBtn.click(); }
    });

    ['loadedmetadata', 'timeupdate', 'play', 'pause', 'ended', 'seeked'].forEach((ev) => audio.addEventListener(ev, syncUI));
    syncUI();
  }

  function openContextAttachPopover(anchor) {
    const fileItems = signedOut ? [] : files.slice(0, 3).map((f) =>
      `<button type="button" class="lg-menu-item ctx-pop-item" data-quick-ctx-file="${esc(f.id)}">${fileIcon(f.type, 17)}<span class="lg-menu-label"><span class="ctx-pop-name">${esc(f.name)}</span><span class="ctx-pop-sub">${esc(f.location)}</span></span></button>`
    );
    const meetItems = signedOut ? [] : meetings.slice(0, 2).map((m) =>
      `<button type="button" class="lg-menu-item ctx-pop-item" data-quick-ctx-meeting="${esc(m.id)}">${fileIcon('video', 17)}<span class="lg-menu-label"><span class="ctx-pop-name">${esc(m.title)}</span><span class="ctx-pop-sub">${esc(m.date)}</span></span></button>`
    );
    const sections = [];
    if (fileItems.length) sections.push(`<div class="ctx-pop-head">Recent files</div>${fileItems.join('')}`);
    if (meetItems.length) sections.push(`<div class="ctx-pop-head">Recent meetings</div>${meetItems.join('')}`);
    sections.push(`<div class="ctx-pop-sep"></div>`
      + menuAction('Upload from computer', 'data-upload="context"', kitIcon('arrow.up.to.line', 16))
      + menuAction('Browse all files', 'data-pick-source="file"', fileIcon('folder', 17)));
    openPopover(anchor, `<div class="ctx-pop-wrap">${sections.join('')}</div>`);
  }

  function bindPage() {
    const pi = $('#promptInput');
    if (pi) {
      const send = $('#sendBtn');
      const autoSize = () => {
        if (pi.tagName !== 'TEXTAREA') return;
        pi.style.height = 'auto';
        pi.style.height = Math.min(180, Math.max(52, pi.scrollHeight)) + 'px';
      };
      const upd = () => {
        promptDraft = pi.value;
        store.set('promptDraft', promptDraft);
        send.classList.toggle('ready', !!pi.value.trim());
        send.disabled = !pi.value.trim();
        autoSize();
        if (/(?:^|\s)@$/.test(pi.value)) {
          const anchor = $('#attachBtn', view) || pi;
          openContextAttachPopover(anchor);
        }
        if (pi.value === '/') {
          const anchor = $('#homeSkillsBtn', view) || pi;
          openSkillPickerPopover(anchor, {
            docType: null,
            activeSkillId: homeSkillId,
            onSelect(sid) {
              homeSkillId = sid || null;
              if (homeSkillId && WEBPAGE_SKILL_IDS.has(homeSkillId)) {
                selectedTool = 'webpage';
                promptMode = 'create';
              }
              if (/(?:^|\s)@$/.test(pi.value)) {
          const anchor = $('#attachBtn', view) || pi;
          openContextAttachPopover(anchor);
        }
        if (pi.value === '/') {
                pi.value = '';
                promptDraft = '';
                store.set('promptDraft', '');
              }
              syncHomeUI();
              pi.focus();
            },
          });
        }
      };
      upd();
      pi.addEventListener('input', upd);
      pi.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submitPrompt(); }
      });
      send.addEventListener('click', submitPrompt);
    }

    const cq = $('#containerQ');
    if (cq) cq.addEventListener('input', () => { containerQ = cq.value; rerender('#containerQ'); });
    const hfq = $('#hubFileQ');
    if (hfq) hfq.addEventListener('input', () => { hubFileQ = hfq.value; syncHubFilesUI(); });

    function bindCollapsibleSearch(wrapId, btnId, clearId, inputId, stateObj) {
      const wrap = $(wrapId);
      const btn = $(btnId);
      const clr = $(clearId);
      const inp = $(inputId);
      if (!wrap || !inp) return;
      const expand = () => {
        stateObj.searchOpen = true;
        wrap.classList.add('is-expanded');
        btn?.setAttribute('aria-expanded', 'true');
        requestAnimationFrame(() => inp.focus());
      };
      const collapse = (clearVal = false) => {
        const hadQ = Boolean(stateObj.q);
        stateObj.searchOpen = false;
        if (clearVal) { stateObj.q = ''; inp.value = ''; }
        inp.blur();
        wrap.classList.remove('is-expanded');
        btn?.setAttribute('aria-expanded', 'false');
        if (clearVal && hadQ) route();
      };
      btn?.addEventListener('click', expand);
      clr?.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); collapse(true); });
      clr?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); collapse(true); });
      inp.addEventListener('blur', () => { setTimeout(() => { if (document.activeElement !== inp && !inp.value.trim()) collapse(false); }, 120); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') collapse(true); });
      inp.addEventListener('input', () => { stateObj.q = inp.value; stateObj.searchOpen = true; rerender(inputId); });
    }
    bindCollapsibleSearch('#filesSearchWrap', '#filesSearchBtn', '#filesSearchClear', '#filesQ', filesState);
    bindCollapsibleSearch('#meetSearchWrap', '#meetSearchBtn', '#meetSearchClear', '#meetQ', meetState);

    const tq = $('#transcriptQ');
    if (tq) {
      tq.addEventListener('input', () => {
        transcriptQuery = tq.value;
        const container = $('.meeting-detail', view);
        const m = meetings.find((x) => x.id === container?.dataset.meetingId);
        if (!m) return;
        const playable = container.dataset.meetingPlayable === 'true';
        const res = transcriptRowsHtml(m, playable, transcriptQuery);
        const listEl = $('#transcriptList');
        const emptyEl = $('#transcriptEmpty');
        if (listEl) listEl.innerHTML = res.html;
        if (emptyEl) emptyEl.hidden = !res.empty;
        const audio = $('#meetingAudio');
        if (audio) audio.dispatchEvent(new Event('timeupdate'));
      });
    }
    bindMeetingAudio();

    const exWrap = $('#exSearchWrap');
    const exBtn = $('#exSearchBtn');
    const exClear = $('#exSearchClear');
    const eq = $('#exQ');
    if (eq && exWrap) {
      const sugPop = $('#exSuggestPop');
      const syncSug = () => { if (sugPop) sugPop.hidden = !(document.activeElement === eq && !eq.value.trim()); };
      const expandSearch = () => {
        exState.searchOpen = true;
        exWrap.classList.add('is-expanded');
        exBtn?.setAttribute('aria-expanded', 'true');
        requestAnimationFrame(() => { eq.focus(); syncSug(); });
      };
      const collapseSearch = (clearVal = false) => {
        const hadQuery = Boolean(exState.q);
        exState.searchOpen = false;
        if (clearVal) {
          exState.q = '';
          eq.value = '';
        }
        eq.blur();
        exWrap.classList.remove('is-expanded');
        exBtn?.setAttribute('aria-expanded', 'false');
        if (sugPop) sugPop.hidden = true;
        if (clearVal && hadQuery) route();
      };
      exBtn?.addEventListener('click', expandSearch);
      exClear?.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); collapseSearch(true); });
      exClear?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); collapseSearch(true); });
      eq.addEventListener('focus', syncSug);
      eq.addEventListener('blur', () => {
        if (sugPop) sugPop.hidden = true;
        setTimeout(() => { if (document.activeElement !== eq) collapseSearch(false); }, 120);
      });
      eq.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (sugPop) sugPop.hidden = true;
          eq.blur();
          collapseSearch(true);
        }
      });
      eq.addEventListener('input', () => { exState.q = eq.value; exState.searchOpen = true; rerender('#exQ'); });
      sugPop?.addEventListener('mousedown', (e) => {
        const btn = e.target.closest('[data-extopic]');
        if (!btn) return;
        e.preventDefault();
        exState.q = btn.dataset.extopic;
        exState.searchOpen = true;
        route();
      });
    }

    // Explore Detail Page: comments composer + video scrubber seek
    const dcForm = $('#exDetailCommentForm');
    if (dcForm) {
      const targetId = dcForm.dataset.commentTarget;
      dcForm.addEventListener('submit', (ev) => {
        ev.preventDefault();
        if (!requireAuth('Sign in to post a comment.')) return;
        const inp = $('#exDetailCommentInput');
        const text = (inp?.value || '').trim();
        if (!text) return;
        const authorName = (store.get('profile', {})?.name) || 'S. Bixing';
        const cm = { id: 'ec_' + Date.now(), author: authorName, time: 'Just now', text, likes: 0 };
        watchCommentsStore[targetId] = [cm, ...(watchCommentsStore[targetId] || [])];
        store.set('watchComments', watchCommentsStore);
        inp.value = '';
        const listEl = $('#exDetailCommentsList');
        const countEl = $('#exDetailCommentsCount');
        const all = exploreCommentsFor(targetId);
        if (listEl) listEl.innerHTML = renderExploreCommentsHtml(targetId);
        if (countEl) countEl.textContent = String(all.length);
      });
      if (parseHash().params.get('comments') === '1') {
        requestAnimationFrame(() => {
          $('#itemComments')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          $('#exDetailCommentInput')?.focus();
        });
      }
    }
    $$('.ex-player-track', view).forEach((track) => {
      track.addEventListener('click', (ev) => {
        const box = track.closest('.ex-player');
        if (!box) return;
        const rect = track.getBoundingClientRect();
        const pct = clamp((ev.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
        const total = Number(box.dataset.total) || 120;
        const pos = pct * total;
        box.dataset.pos = String(pos);
        const bar = $('.ex-player-track i', box);
        if (bar) bar.style.width = `${pct * 100}%`;
        const tEl = $('.ex-player-time', box);
        if (tEl) tEl.textContent = fmtClock(pos);
      });
    });

    const exCrStrip = $('#exCreatorsStrip');
    const exCrWrap = $('#exCreatorsWrap');
    if (exCrStrip && exCrWrap) {
      const prevBtn = $('[data-ex-creators-scroll="-1"]', exCrWrap);
      const nextBtn = $('[data-ex-creators-scroll="1"]', exCrWrap);
      const syncCreatorsShelf = () => {
        const max = Math.max(0, exCrStrip.scrollWidth - exCrStrip.clientWidth);
        const canPrev = exCrStrip.scrollLeft > 4;
        const canNext = max > 4 && exCrStrip.scrollLeft < max - 4;
        exCrStrip.classList.toggle('fade-start', canPrev);
        exCrStrip.classList.toggle('fade-end', canNext);
        if (prevBtn) prevBtn.hidden = !canPrev;
        if (nextBtn) nextBtn.hidden = !canNext;
      };
      exCrStrip.addEventListener('scroll', syncCreatorsShelf, { passive: true });
      prevBtn?.addEventListener('click', () => exCrStrip.scrollBy({ left: -320, behavior: 'smooth' }));
      nextBtn?.addEventListener('click', () => exCrStrip.scrollBy({ left: 320, behavior: 'smooth' }));
      requestAnimationFrame(syncCreatorsShelf);
    }

    bindProduct();

    const rn = $('[data-rename]');
    if (rn) {
      const f = files.find((x) => x.id === rn.dataset.rename);
      if (f) {
        bindEditor(f);
        let lastSaved = f.name;
        const commitName = () => {
          const value = rn.value.trim() || f.name;
          rn.value = value;
          if (value === lastSaved) return;
          f.name = value;
          lastSaved = value;
          setSavedDot(saveFile(f));
          const title = $('.doc-name');
          if (title) title.textContent = f.name;
          renderPinned();
        };
        rn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commitName(); rn.blur(); } });
        rn.addEventListener('focusout', commitName);
      }
    }

    const question = $('#aiQuestion');
    if (question) {
      question.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submitFollowup(); } });
    }
  }

  /* ---------------- Prompt Creation via PiHarness ---------------- */
  async function submitPrompt() {
    if (!requireAuth('Sign in to create and save with AI Companion.', () => submitPrompt())) return;
    const input = $('#promptInput');
    const text = input?.value.trim();
    if (!text) return;
    const createRx = /\b(create|make|build|write|draft|generate|design|deck|slides|presentation|sheet|spreadsheet|budget|webpage|website|html|whiteboard|report|proposal|prd|tracker|plan|brief|resume|letter|memo)\b|(写|创建|生成|制作|做一份|设计|画)/i;
    const askRx = /[?？]|\b(what|how|why|who|when|where|which|find|search|summarize|explain|compare|tell me|did we|can you explain)\b|(查|总结|什么|怎么|为什么|哪些)/i;
    const isCreateIntent = Boolean(selectedTool || homeSkillId) || (createRx.test(text) && !askRx.test(text.split(/\s+/).slice(0, 3).join(' ')));
    const isAsk = !isCreateIntent;
    const activeSkill = homeSkillId ? getSkillById(homeSkillId) : null;
    const skillType = activeSkill && Array.isArray(activeSkill.docTypes) && activeSkill.docTypes[0] !== 'all' ? activeSkill.docTypes[0] : null;
    const type = selectedTool || skillType || guessType(text);
    const sources = [...promptSources];
    const template = activeTemplate;
    const skillId = homeSkillId || undefined;
    promptDraft = '';
    promptSources = [];
    activeTemplate = null;
    homeSkillId = null;
    store.set('promptDraft', '');
    selectedTool = null;

    if (isAsk) {
      startQuestion(text, sources, skillId);
      return;
    }

    if (window.PiHarness?.streamCreate) {
      launchStreamingCreate(type, text, { sources, template, skillId });
      return;
    }

    createFile(type, template?.[0] || titleFromBrief(text), { content: { body: text, sources } });
  }

  function titleFromBrief(text) {
    const first = String(text || '').split('\n')[0].trim();
    if (!first) return 'Untitled';
    return first.length > 62 ? first.slice(0, 61) + '…' : first[0].toUpperCase() + first.slice(1);
  }
  function guessType(t) {
    t = t.toLowerCase();
    if (/deck|slide|pitch|presentation|ppt/.test(t)) return 'slides';
    if (/budget|tracker|sheet|forecast|spreadsheet/.test(t)) return 'sheets';
    if (/page|site|landing|faq|web/.test(t)) return 'webpage';
    if (/table|database|crm|okr/.test(t)) return 'table';
    if (/board|whiteboard|brainstorm|sticky/.test(t)) return 'whiteboard';
    if (/memo|policy|report|essay|contract/.test(t)) return 'paper';
    return 'canvas';
  }

  /* ---------------- global click delegation ---------------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, a, [data-open-file], [data-nav], [data-explore], [data-create], [data-product-template]');
    if (!t) {
      const rowNav = e.target.closest('[data-row-nav]');
      if (rowNav && !e.target.closest('input, select, textarea, [contenteditable]')) {
        location.hash = rowNav.dataset.rowNav;
      }
      return;
    }
    if (t.hasAttribute('disabled')) return;
    const d = t.dataset;

    if (d.aiAbort !== undefined) {
      activeAiHandle?.abort?.();
      window.PiHarness?.abortActive?.();
      hideAiActivity();
      toast('Cancelled');
      return;
    }
    if (d.action === 'search') { openSpot(); return; }
    if (d.action === 'notifications') { toggleNotif(); return; }
    if (d.disclosure || d.toggleGroup) { toggleNavGroup(d.disclosure || d.toggleGroup); return; }
    if (d.pinMenu) {
      const [kind, id] = d.pinMenu.split(':');
      openPopover(t, [
        menuAction('Open', `data-nav="#/${kind}/${id}"`, kitIcon('chevron.right', 17)),
        menuAction('Unpin', `data-pin="${d.pinMenu}"`, kitIcon('pin', 17)),
        menuAction('Share', `data-share="${d.pinMenu}"`, kitIcon('square.and.arrow.up', 17)),
      ].join(''), { align: 'right' });
      return;
    }
    if (handleWorkAction(t)) return;

    if (d.pin) { e.preventDefault(); e.stopPropagation(); closePopover(); const [k, id] = d.pin.split(':'); togglePin(k, id); return; }
    if (d.star) {
      e.stopPropagation(); closePopover();
      const f = files.find((x) => x.id === d.star);
      if (!f) return;
      f.starred = !f.starred; saveFile(f);
      toast(f.starred ? 'Starred' : 'Removed from Starred');
      rerender();
      return;
    }
    if (d.create) { closePopover(); createFile(d.create, d.name); return; }
    if (d.nav) {
      const fromSidebar = t.closest('#nav') || (pop.contains(t) && popAnchor?.closest('#nav'));
      closePopover();
      if (d.closeSourceDialog !== undefined && dialog.open) dialog.close();
      if (matchMedia('(max-width: 760px)').matches && fromSidebar) closeMobileNav();
      location.hash = d.nav;
      return;
    }
    if (d.openFile) { location.hash = '#/file/' + d.openFile; return; }
    if (d.explore) { const it = explore.find((x) => x.id === d.explore); if (it) exploreAction(it); return; }
    if (d.back !== undefined) {
      const file = files.find((item) => item.id === parseHash().parts[1]);
      const fallback = file?.meetingId ? '#/meeting/' + file.meetingId : '#/files';
      location.replace(editorReturn?.hash === location.hash ? editorReturn.to : fallback);
      return;
    }
    if (d.openTemplates !== undefined) {
      closePopover();
      if (parseHash().parts.length) { homeTab = 'All'; location.hash = '#/'; }
      showTemplatePicker();
      return;
    }
    if (d.newMenu !== undefined) { openPopover(t, newMenuHtml(), { align: 'right' }); return; }
    if (d.act === 'new-space') { closePopover(); createContainer('space'); return; }
    if (d.act === 'new-folder' || d.act === 'new-shared-folder') { closePopover(); createContainer('folder'); return; }
    if (d.act === 'add-link') {
      closePopover();
      showDialog('Add link', entry('URL', 'https://example.com'), {
        action: 'Add',
        confirm() {
          const url = entryValue('Enter a URL.');
          if (!url) return false;
          createFile('webpage', titleFromBrief(url.replace(/^https?:\/\//i, '')), { content: { body: url } });
        },
      });
      return;
    }
    if (d.act === 'import-from') {
      closePopover();
      showDialog('Import from', actionList([
        { title: 'Computer files', detail: 'Docs, CSV, HTML, Markdown', attrs: 'data-upload="files"', icon: kitIcon('arrow.up.to.line', 18) },
        { title: 'Google Drive', detail: 'Migrate Docs, Sheets, Slides', attrs: 'data-act="migrate-drive"', icon: kitIcon('globe', 18) },
      ]));
      return;
    }
    if (d.act === 'migrate-drive') {
      closePopover();
      if (dialog.open) dialog.close();
      showDialog('Migrate from Google Drive', '<p>Connect your Google Workspace account to import Docs, Sheets, and Slides into Zoom Work.</p>', {
        action: 'Continue',
        confirm() { toast('Google Drive migration ready'); },
      });
      return;
    }

    // Home (targeted in-place DOM updates — zero full-view flash!)
    if (d.compose) {
      closePopover();
      selectedTool = d.compose; promptMode = 'create'; activeTemplate = null;
      if (parseHash().parts.length) location.hash = '#/';
      else { syncHomeUI(); $('#promptInput')?.focus(); }
      return;
    }
    if (d.tool) {
      if (!aiEnabled) { createFile(d.tool); return; }
      closePopover();
      if (['canvas', 'slides', 'sheets', 'paper'].includes(d.tool)) {
        const carry = ($('#promptInput')?.value ?? promptDraft) || '';
        const st = productState(d.tool);
        if (carry.trim()) st.draft = carry;
        promptDraft = '';
        store.set('promptDraft', '');
        selectedTool = null;
        activeTemplate = null;
        location.hash = '#/' + d.tool;
        setTimeout(() => {
          const pp = $('#prodPrompt');
          if (pp) { pp.focus(); pp.setSelectionRange(pp.value.length, pp.value.length); }
        }, 30);
        return;
      }
      if (selectedTool !== d.tool) activeTemplate = null;
      promptMode = 'create';
      selectedTool = selectedTool === d.tool ? null : d.tool;
      syncHomeUI();
      if (!$('#promptInput')?.value) $('#promptInput')?.focus();
      return;
    }
    if (d.dismissProduct) {
      const pType = d.dismissProduct;
      const st = productState(pType);
      const carry = ($('#prodPrompt')?.value ?? st.draft) || '';
      if (carry.trim()) {
        promptDraft = carry;
        store.set('promptDraft', promptDraft);
      }
      st.draft = '';
      selectedTool = null;
      activeTemplate = null;
      location.hash = '#/';
      setTimeout(() => {
        const pi = $('#promptInput');
        if (pi) { pi.focus(); pi.setSelectionRange(pi.value.length, pi.value.length); }
      }, 30);
      return;
    }
    if (d.pickSkill !== undefined) {
      const cb = skillPickerCallback;
      skillPickerCallback = null;
      closePopover();
      if (typeof cb === 'function') cb(d.pickSkill || null);
      return;
    }
    if (d.homeSkills !== undefined) {
      openSkillPickerPopover(t, {
        docType: null,
        activeSkillId: homeSkillId,
        onSelect(sid) {
          homeSkillId = sid || null;
          if (homeSkillId && WEBPAGE_SKILL_IDS.has(homeSkillId)) {
            selectedTool = 'webpage';
            promptMode = 'create';
          }
          syncHomeUI();
          $('#promptInput')?.focus();
        },
      });
      return;
    }
    if (d.clearHomeSkill !== undefined) {
      homeSkillId = null;
      syncHomeUI();
      $('#promptInput')?.focus();
      return;
    }
    if (d.clearTool !== undefined) { selectedTool = null; activeTemplate = null; syncHomeUI(); $('#promptInput')?.focus(); return; }
    if (d.modelPicker !== undefined) {
      openPopover(t, `<div class="model-picker-pop">
        <span class="menu-label model-picker-head">Model</span>
        ${MODEL_OPTIONS.map((opt) => `<button type="button" class="lg-menu-item model-menu-item${opt.id === selectedModel ? ' is-selected' : ''}" data-select-model="${opt.id}">
          <span class="model-item-ic">${aiBrandIcon(opt.icon, 15)}</span>
          <span class="model-item-main">
            <span class="model-item-name">${esc(opt.label)}</span>
            <span class="model-item-sub">${esc(opt.sub)}</span>
          </span>
          <span class="model-item-chk">${opt.id === selectedModel ? kitIcon('checkmark', 14, 'tint-canvas') : ''}</span>
        </button>`).join('')}
      </div>`, { align: 'right', offset: 8 });
      return;
    }
    if (d.selectModel) {
      selectedModel = d.selectModel;
      store.set('selectedModel', selectedModel);
      if (selectedModel === 'deepseek-chat' || selectedModel === 'deepseek-reasoner') {
        window.PiHarness?.setConfig?.({ model: selectedModel });
      }
      closePopover();
      syncHomeUI();
      return;
    }
    if (d.chatHistory !== undefined) {
      const items = aiHistory.length
        ? aiHistory.slice(0, 12).map((q) => {
          const label = q.title || q.messages[0]?.question || 'Untitled chat';
          return `<button type="button" class="lg-menu-item chat-hist-item" data-nav="#/assistant/${esc(q.id)}"><span class="lg-menu-label">${esc(label)}</span></button>`;
        }).join('')
        : '<span class="chat-hist-empty">No conversations yet</span>';
      openPopover(t, `<div class="chat-hist-pop"><span class="menu-label">Chat history</span>${items}</div>`, { align: 'right', offset: 10 });
      return;
    }
    if (d.suggest) {
      const pi = $('#promptInput');
      pi.value = (promptMode === 'ask' || d.suggestDirect === '1') ? d.suggest : `Draft a ${d.suggest.toLowerCase()} about `;
      pi.focus();
      pi.dispatchEvent(new Event('input'));
      return;
    }
    if (t.id === 'refreshSuggest') {
      suggestIdx = (suggestIdx + 1) % HOME_PROMPT_STARTERS.length;
      const sug = $('#homeSuggestions', view);
      if (sug) sug.innerHTML = homeSuggestionsHtml();
      const b = $('#refreshSuggest');
      if (b) { b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin'); }
      return;
    }
    if (d.moreProducts !== undefined) {
      openPopover(t, `<div class="more-products-pop">
        <a class="lg-menu-item more-product-link" href="https://whiteboards.zoom.com" target="_blank" rel="noopener noreferrer" data-close-pop>
          ${fileIcon('whiteboard', 20)}
          <span class="lg-menu-label">Whiteboards</span>
          <span class="more-ext-ic">${kitIcon('arrow.up.right', 12)}</span>
        </a>
        <a class="lg-menu-item more-product-link" href="https://clips.zoom.com" target="_blank" rel="noopener noreferrer" data-close-pop>
          ${fileIcon('video', 20)}
          <span class="lg-menu-label">Clips</span>
          <span class="more-ext-ic">${kitIcon('arrow.up.right', 12)}</span>
        </a>
      </div>`, { align: 'left', offset: 6 });
      return;
    }
    if (d.closePop !== undefined) { closePopover(); return; }
    if (t.id === 'moreTypes') {
      openPopover(t, MORE_TYPES.map((k) => menuAction(TYPES[k].label, `data-tool="${k}"`, fileIcon(k, 20))).join(''));
      return;
    }
    if (t.id === 'attachBtn') {
      openContextAttachPopover(t);
      return;
    }
    if (d.quickCtxFile) {
      const f = files.find((x) => x.id === d.quickCtxFile);
      if (f) {
        const pi = $('#promptInput');
        if (pi && /(?:^|\s)@$/.test(pi.value)) {
          pi.value = pi.value.replace(/@$/, '');
          promptDraft = pi.value;
          store.set('promptDraft', promptDraft);
        }
        addSources([{ title: f.name, type: f.type, kind: 'file', id: f.id }]);
      }
      closePopover();
      $('#promptInput')?.focus();
      return;
    }
    if (d.quickCtxMeeting) {
      const m = meetings.find((x) => x.id === d.quickCtxMeeting);
      if (m) {
        const pi = $('#promptInput');
        if (pi && /(?:^|\s)@$/.test(pi.value)) {
          pi.value = pi.value.replace(/@$/, '');
          promptDraft = pi.value;
          store.set('promptDraft', promptDraft);
        }
        addSources([{ title: m.title, type: 'video', kind: 'meeting', id: m.id }]);
      }
      closePopover();
      $('#promptInput')?.focus();
      return;
    }

    // Filters
    if (d.ftab) { location.hash = d.ftab === 'recent' ? '#/files' : '#/files?tab=' + d.ftab; return; }
    if (d.ftype) { filesState.type = d.ftype; syncHashParams({ type: d.ftype === 'all' ? null : d.ftype }); closePopover(); route(); return; }
    if (d.fview) { filesState.view = d.fview; store.set('fileView', d.fview); syncHashParams({ view: d.fview === 'list' ? null : d.fview }); route(); return; }
    if (d.openAuth) { openAuthModal({ mode: d.openAuth }); return; }
    if (d.authComplete) { completeSignIn(); return; }
    if (d.signOut !== undefined) { setSignedOut(true, { toastMsg: 'Signed out' }); return; }
    if (d.launchSkill) {
      homeSkillId = homeSkillId === d.launchSkill ? null : d.launchSkill;
      if (homeSkillId && WEBPAGE_SKILL_IDS.has(homeSkillId)) {
        selectedTool = 'webpage';
        promptMode = 'create';
      }
      syncHomeUI();
      $('#promptInput')?.focus();
      return;
    }
    if (d.homeVariant) {
      const next = ['default', 'create', 'hub'].includes(d.homeVariant) ? d.homeVariant : 'default';
      homeVariant = next;
      store.set('homeVariant', next);
      closePopover();
      const label = HOME_VARIANTS.find((v) => v[0] === next)?.[1] || 'Default';
      toast(`Home layout: ${label}`);
      if (!parseHash().parts.length) route();
      else location.hash = '#/';
      return;
    }
    if (d.avatarMenu !== undefined) {
      openPopover(t, [
        menuAction('My channel', 'data-nav="#/explore?cat=my-channel"', kitIcon('person.circle', 16)),
        menuAction('Account & Settings', 'data-settings="account"', kitIcon('gearshape', 16)),
        `<div class="menu-group home-layout-group">
          <span class="menu-label">Home layout</span>
          ${HOME_VARIANTS.map(([id, title, sub]) => {
            const on = homeVariant === id;
            return `<button type="button" class="lg-menu-item home-var-item${on ? ' is-selected' : ''}" data-home-variant="${id}">
              <span class="home-var-copy">
                <span class="home-var-title">${esc(title)}</span>
                <span class="home-var-sub">${esc(sub)}</span>
              </span>
              <span class="home-var-chk">${on ? kitIcon('checkmark', 13) : ''}</span>
            </button>`;
          }).join('')}
        </div>`,
        `<div class="menu-group">${menuAction('Sign out', 'data-sign-out', kitIcon('arrow.up.right', 16))}</div>`,
      ].join(''), { align: 'right' });
      return;
    }
    if (d.emptyTrash !== undefined) {
      const removed = new Set(trashed);
      trashed.clear();
      store.set('trash', []);
      for (let i = catalog.length - 1; i >= 0; i--) { if (removed.has(catalog[i].id)) catalog.splice(i, 1); }
      refreshFiles(); route(); toast('Trash emptied'); return;
    }
    if (d.deletePerm) {
      trashed.delete(d.deletePerm);
      store.set('trash', [...trashed]);
      const idx = catalog.findIndex((x) => x.id === d.deletePerm);
      if (idx >= 0) catalog.splice(idx, 1);
      refreshFiles(); route(); toast('Deleted permanently'); return;
    }
    if (d.trashFile) {
      trashed.add(d.trashFile);
      store.set('trash', [...trashed]);
      refreshFiles(); route(); toast('Moved to trash'); return;
    }
    if (d.briefCopy) {
      const m = meetings.find((x) => x.id === d.briefCopy);
      if (m) {
        try { navigator.clipboard?.writeText(summaryText(m)); } catch {}
        toast('Summary copied');
      }
      return;
    }
    if (d.toggleProcess !== undefined) {
      const card = t.closest('.ai-process-card');
      const body = $('.ai-process-body', card);
      if (card && body) {
        const open = card.classList.toggle('is-open');
        t.setAttribute('aria-expanded', String(open));
        body.hidden = !open;
      }
      return;
    }
    if (d.chatStop !== undefined) {
      stopActiveChatStream();
      updateChatSendBtn(false);
      return;
    }
    if (d.chatCreate) {
      const [cType, idxStr] = d.chatCreate.split(':');
      const thread = aiHistory.find((q) => q.id === parseHash().parts[1]);
      const m = thread?.messages?.[Number(idxStr)];
      if (m) {
        const pr = `Create a ${TYPES[cType]?.label || cType} based on: ${m.question}

${(m.answer || '').slice(0, 600)}`;
        launchStreamingCreate(cType, pr, { sources: m.sources || [] });
      }
      return;
    }
    if (d.toggleReasoning !== undefined) {
      const open = t.getAttribute('aria-expanded') === 'true';
      t.setAttribute('aria-expanded', String(!open));
      t.classList.toggle('is-open', !open);
      const pre = t.nextElementSibling;
      if (pre) pre.hidden = open;
      return;
    }
    if (d.meetTodo) {
      meetingTodosState[d.meetTodo] = !meetingTodosState[d.meetTodo];
      store.set('meetingTodos', meetingTodosState);
      const done = !!meetingTodosState[d.meetTodo];
      t.classList.toggle('is-done', done);
      t.setAttribute('aria-pressed', String(done));
      const box = $('.sum-todo-box', t);
      if (box) box.innerHTML = done ? kitIcon('checkmark', 11) : '';
      return;
    }
    if (d.excat) { exState.cat = d.excat; exState.type = 'all'; exState.category = 'all'; history.replaceState(null, '', d.excat === 'all' ? '#/explore' : '#/explore?cat=' + d.excat); route(); return; }
    if (d.exCatMenu !== undefined) {
      openPopover(t, EX_CATEGORIES.map((c) => menuAction(c === 'all' ? 'All categories' : c, `data-excategory="${c}"`, c === exState.category ? kitIcon('checkmark', 15) : '<span class="menu-icon-gap"></span>')).join(''), { align: 'right' });
      return;
    }
    if (d.excategory) { exState.category = d.excategory; syncHashParams({ category: d.excategory === 'all' ? null : d.excategory }); closePopover(); route(); return; }
    if (d.excreator) { exState.creator = d.excreator; exState.cat = 'all'; route(); return; }
    if (d.excreatorClear !== undefined) { exState.creator = ''; route(); return; }
    // Slides Watch Player actions
    if (d.watchPlay !== undefined) { watchTogglePlay(); return; }
    if (d.watchJump !== undefined) { watchJump(Number(d.watchJump), Boolean(watchState?.playing)); return; }
    if (d.watchStep !== undefined) { if (watchState) watchJump(watchState.idx + Number(d.watchStep), Boolean(watchState.playing)); return; }
    if (d.watchSpeed !== undefined) { if (watchState) { watchState.speed = WATCH_SPEEDS[(WATCH_SPEEDS.indexOf(watchState.speed) + 1) % WATCH_SPEEDS.length]; syncWatchUI(); } return; }
    if (d.watchCc !== undefined) { if (watchState) { watchState.cc = !watchState.cc; syncWatchUI(); } return; }
    if (d.watchAudio !== undefined) { if (watchState) { watchState.muted = !watchState.muted; syncWatchUI(); toast(watchState.muted ? 'Narration muted' : 'Narration on'); } return; }
    if (d.watchFs !== undefined) {
      const stage = $('#watchStage');
      if (stage) {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => stage.classList.toggle('is-fullscreen'));
        else stage.classList.toggle('is-fullscreen');
      }
      return;
    }
    if (d.watchMore !== undefined && watchState) {
      openPopover(t, [
        menuAction('Open in Slides', `data-watch-remix="${watchState.id}"`, fileIcon('slides', 18)),
        menuAction('Restart deck', 'data-watch-jump="0"', kitIcon('arrow.clockwise', 16)),
        menuAction('Copy timestamp link', 'data-watch-copy', kitIcon('link', 16)),
      ].join(''), { align: 'right' });
      return;
    }
    if (d.watchCopy !== undefined) {
      closePopover();
      try { navigator.clipboard?.writeText(location.href); } catch {}
      toast('Link copied');
      return;
    }
    if (d.watchRemix) {
      closePopover();
      if (!requireAuth('Sign in to remix this deck in Zoom Slides.')) return;
      const it = explore.find((x) => x.id === d.watchRemix);
      if (it) {
        const deck = getSlideDeck(it);
        const slidesData = deck.slides.map((sl) => ({ title: sl.title, body: sl.caption || sl.sub || sl.note || '', theme: sl.kind === 'hero' ? 'midnight' : 'light' }));
        createFile('slides', cleanExploreTitle(it.title), { content: { slides: slidesData } });
      }
      return;
    }
    if (d.watchSpace) {
      if (!requireAuth('Sign in to save decks to your team Wiki.')) return;
      openPopover(t, spaces.map((sp) => menuAction(sp.name, `data-watch-save-space="${sp.id}"`, fileIcon('space', 18))).join(''), { align: 'right' });
      return;
    }
    if (d.watchSaveSpace && watchState) {
      const sp = spaces.find((x) => x.id === d.watchSaveSpace);
      closePopover();
      if (sp) toast(`Saved to ${sp.name}`);
      return;
    }
    if (d.watchDownload && watchState) {
      const title = cleanExploreTitle(watchState.item.title);
      const md = `# ${title}\n\n${watchState.deck.summary}\n\n` + watchState.deck.slides.map((sl, i) => `## Slide ${i + 1}: ${sl.title}\n${sl.caption || sl.sub || ''}`).join('\n\n');
      const blob = new Blob([md], { type: 'text/markdown' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`; a.click();
      toast('Deck summary downloaded');
      return;
    }
    if (d.watchAboutToggle !== undefined && watchState) {
      watchState.aboutExpanded = !watchState.aboutExpanded;
      const wrap = $('#watchTakeawaysWrap');
      if (wrap) wrap.hidden = watchState.aboutExpanded;
      t.textContent = watchState.aboutExpanded ? 'Show more' : 'Show less';
      return;
    }
    if (d.watchTab && watchState) {
      watchState.panelTab = d.watchTab;
      $$('.watch-panel-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.watchTab === d.watchTab)));
      const pb = $('#watchPanelBody');
      if (pb) pb.innerHTML = renderWatchPanelBody(d.watchTab, watchState.item, watchState.deck, watchState.idx);
      return;
    }
    if (d.watchClike && watchState) {
      const all = watchCommentsFor(watchState.id, watchState.deck);
      const cm = all.find((c) => c.id === d.watchClike);
      if (cm) {
        cm.liked = !cm.liked;
        cm.likes = Math.max(0, (cm.likes || 0) + (cm.liked ? 1 : -1));
        t.classList.toggle('is-liked', cm.liked);
        t.setAttribute('aria-pressed', String(cm.liked));
        t.innerHTML = `${kitIcon('hand.thumbsup', 12)}<span>${cm.likes}</span>`;
      }
      return;
    }
    if (d.exTypeMenu !== undefined) {
      const types = ['all', 'slides', 'video', 'webpage', 'paper', 'canvas', 'sheets', 'whiteboard'];
      openPopover(t, types.map((type) => menuAction(type === 'all' ? 'All types' : TYPES[type].label, `data-extype="${type}"`, type === 'all' ? kitIcon('folder', 16) : fileIcon(type, 18))).join(''), { align: 'right' });
      return;
    }
    if (d.extype) { exState.type = d.extype; syncHashParams({ type: d.extype === 'all' ? null : d.extype }); closePopover(); route(); return; }
    if (d.exScopeMenu !== undefined) {
      openPopover(t, [['all', 'All'], ['org', 'Organization'], ['public', 'Public']].map(([k, l]) => menuAction(l, `data-exscope="${k}"`, exState.scope === k ? kitIcon('checkmark', 15) : '<span class="menu-icon-gap"></span>')).join(''), { align: 'right' });
      return;
    }
    if (d.exscope) { exState.scope = d.exscope; syncHashParams({ scope: d.exscope === 'all' ? null : d.exscope }); closePopover(); route(); return; }
    if (d.openContribute !== undefined) { closePopover(); openContributeModal(d.openContribute || 'templates'); return; }
    if (d.closeDialog !== undefined) { if (dialog.open) dialog.close(); return; }
    if (d.galleryCat) {
      galleryModalCat = d.galleryCat;
      $$('.gallery-rail-item', dialog).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.galleryCat === galleryModalCat)));
      const gt = $('#galleryCatTitle', dialog);
      if (gt) gt.textContent = galleryModalCat;
      const host = $('#galleryGridHost', dialog);
      if (host) host.innerHTML = renderGalleryGridHtml();
      return;
    }
    if (d.galleryUseType) {
      if (!requireAuth('Sign in to create from templates.')) return;
      dialog.close();
      createFile(d.galleryUseType, d.galleryUseTitle || TYPES[d.galleryUseType]?.label || 'Untitled');
      return;
    }
    if (d.galleryPreview) {
      const ex = explore.find((x) => x.id === d.galleryPreview);
      if (ex) exploreAction(ex);
      else toast('Click Use to create from this template');
      return;
    }
    if (d.extopic) {
      exState.q = exState.q.toLowerCase() === d.extopic.toLowerCase() ? '' : d.extopic;
      syncHashParams({ q: exState.q || null });
      route();
      return;
    }
    if (d.exPlay !== undefined) { exTogglePlay(t); return; }
    if (d.creatorNav) {
      e.stopPropagation();
      closePopover();
      if (dialog.open) dialog.close();
      const meSlug = creatorSlug((store.get('profile', {})?.name) || 'S. Bixing');
      if (!signedOut && (d.creatorNav === 's-bixing' || d.creatorNav === meSlug)) {
        location.hash = '#/explore?cat=my-channel';
      } else {
        location.hash = '#/creator/' + d.creatorNav;
      }
      return;
    }
    if (d.creatorTab) { creatorState.tab = d.creatorTab; syncHashParams({ tab: d.creatorTab === 'all' ? null : d.creatorTab }); route(); return; }
    if (d.followCreator) {
      if (!requireAuth('Sign in to follow creators.')) return;
      const slug = d.followCreator;
      const nowFollowing = !followedCreators.has(slug);
      if (nowFollowing) followedCreators.add(slug);
      else followedCreators.delete(slug);
      store.set('followedCreators', [...followedCreators]);
      t.classList.toggle('lg-btn-glass', nowFollowing);
      t.classList.toggle('is-following', nowFollowing);
      t.classList.toggle('lg-btn-primary', !nowFollowing);
      t.setAttribute('aria-pressed', String(nowFollowing));
      t.innerHTML = `<span>${nowFollowing ? 'Following' : 'Follow'}</span>`;
      const cr = getCreatorProfile(slug);
      const countEl = $(`[data-creator-followers="${slug}"]`);
      if (countEl) countEl.textContent = `${formatCompactNum(cr.followers + (nowFollowing ? 1 : 0))} followers`;
      toast(nowFollowing ? `Following ${cr.name}` : `Unfollowed ${cr.name}`);
      return;
    }
    if (d.shareCreator) {
      const url = `https://zoom.work/${d.shareCreator}`;
      try { navigator.clipboard?.writeText(url); } catch {}
      toast(`Copied ${url}`);
      return;
    }
    if (d.viewerModeMenu !== undefined) {
      if (signedOut) return;
      const cur = effectiveViewerMode();
      openPopover(t, [
        menuAction('Org member', 'data-viewer-mode="org"', cur === 'org' ? kitIcon('checkmark', 15) : '<span class="menu-icon-gap"></span>'),
        menuAction('External visitor', 'data-viewer-mode="external"', cur === 'external' ? kitIcon('checkmark', 15) : '<span class="menu-icon-gap"></span>'),
      ].join(''), { align: 'right' });
      return;
    }
    if (d.viewerMode) {
      viewerMode = d.viewerMode === 'external' ? 'external' : 'org';
      store.set('viewerMode', viewerMode);
      closePopover();
      route();
      return;
    }
    if (d.openPublishFiles !== undefined) { openPublishFilesModal(); return; }
    if (d.pubScope) {
      const [fileId, scope] = d.pubScope.split(':');
      const cur = channelPublishes[fileId] || { published: true, scope: 'public' };
      channelPublishes[fileId] = { published: true, scope: scope === 'org' ? 'org' : 'public' };
      store.set('channelPublishes', channelPublishes);
      syncChannelPublishesToExplore();
      const row = $(`[data-pub-row="${fileId}"]`, dialog);
      if (row) {
        row.classList.add('is-published');
        const cb = $(`[data-pub-toggle="${fileId}"]`, row);
        if (cb) cb.checked = true;
        $$('.pub-scope-btn', row).forEach((b) => {
          const active = b.dataset.pubScope === `${fileId}:${channelPublishes[fileId].scope}`;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
      }
      route();
      return;
    }
    if (d.shareItem) {
      const url = `https://zoom.work/explore/${d.shareItem}`;
      try { navigator.clipboard?.writeText(url); } catch {}
      toast(`Copied ${url}`);
      return;
    }
    if (d.exploreUpvote) {
      e.stopPropagation();
      if (!requireAuth('Sign in to like items in Explore.')) return;
      const id = d.exploreUpvote;
      if (exploreLikes.has(id)) exploreLikes.delete(id);
      else exploreLikes.add(id);
      store.set('exploreLikes', [...exploreLikes]);
      const item = explore.find((x) => x.id === id);
      if (item) {
        const upvoted = exploreLikes.has(id);
        $$(`[data-explore-upvote="${id}"]`).forEach((btn) => {
          btn.classList.toggle('is-upvoted', upvoted);
          btn.setAttribute('aria-pressed', String(upvoted));
          const label = btn.dataset.exLabel !== undefined ? `<span>${upvoted ? 'Liked' : 'Like'} · ${esc(exploreUpvoteCount(item))}</span>` : `<span>${esc(exploreUpvoteCount(item))}</span>`;
          btn.innerHTML = `${kitIcon('hand.thumbsup', 12)}${label}`;
        });
      }
      return;
    }
    if (d.exploreComments) {
      e.stopPropagation();
      const item = explore.find((x) => x.id === d.exploreComments);
      if (item) {
        if (item.type === 'slides') { location.hash = '#/watch/' + item.id; return; }
        exploreAction(item, { focusComments: true });
      }
      return;
    }
    if (d.commentLike) {
      e.stopPropagation();
      if (!requireAuth('Sign in to like comments.')) return;
      const cid = d.commentLike;
      const base = Number(t.dataset.baseLikes || 0);
      if (commentLikesStore.has(cid)) commentLikesStore.delete(cid);
      else commentLikesStore.add(cid);
      store.set('commentLikes', [...commentLikesStore]);
      const liked = commentLikesStore.has(cid);
      t.classList.toggle('is-upvoted', liked);
      t.setAttribute('aria-pressed', String(liked));
      t.innerHTML = `${kitIcon('hand.thumbsup', 12)}<span>${base + (liked ? 1 : 0)}</span>`;
      return;
    }
    if (d.exploreLike) {
      e.stopPropagation();
      if (!requireAuth('Sign in to star and save items to your workspace.')) return;
      const id = d.exploreLike;
      if (likedExplore.has(id)) likedExplore.delete(id);
      else likedExplore.add(id);
      store.set('likedExplore', [...likedExplore]);
      const item = explore.find((x) => x.id === id);
      if (item) {
        const liked = likedExplore.has(id);
        $$(`[data-explore-like="${id}"]`).forEach((btn) => {
          btn.classList.toggle('is-liked', liked);
          btn.setAttribute('aria-pressed', String(liked));
          const label = btn.dataset.exLabel !== undefined ? `<span>${liked ? 'Starred' : 'Star'}</span>` : `<span>${esc(exploreLikeCount(item))}</span>`;
          btn.innerHTML = `${kitIcon(liked ? 'star.fill' : 'star', 13, liked ? 'tint-star' : '')}${label}`;
        });
        if (exState.cat === 'starred' && parseHash().parts[0] === 'explore') route();
      }
      return;
    }
    if (d.prodGen) { generateProduct(d.prodGen); return; }
    const product = currentProduct();
    if (product) {
      const st = productState(product);
      if (d.prodMode) { if (st.mode !== d.prodMode) { st.mode = d.prodMode; route(); } $(st.mode === 'search' ? '#prodQ' : '#prodPrompt')?.focus(); return; }
      if (d.prodTab) { st.tab = d.prodTab; syncHashParams({ tab: d.prodTab === 'recent' ? null : d.prodTab }); refreshProductFiles(); return; }
      if (d.prodLayout) { productLayouts[product] = d.prodLayout; store.set('productLayouts', productLayouts); refreshProductFiles(); return; }
      if (d.prodSubmode) { st.mode = d.prodSubmode; route(); return; }
      if (d.prodSkills !== undefined) {
        openSkillPickerPopover(t, {
          docType: product,
          activeSkillId: st.skillId,
          onSelect(sid) {
            st.skillId = sid || '';
            route();
            $('#prodPrompt')?.focus();
          },
        });
        return;
      }
      if (d.clearProdSkill !== undefined) { st.skillId = ''; route(); $('#prodPrompt')?.focus(); return; }
      if (d.prodStyle !== undefined) {
        openPopover(t, ['Concise', 'Balanced', 'Detailed'].map((sv) => menuAction(sv, `data-prod-style-val="${sv}"`, st.style === sv ? kitIcon('checkmark', 15) : '<span class="menu-icon-gap"></span>')).join(''), { align: 'right' });
        return;
      }
      if (d.prodStyleVal) { st.style = d.prodStyleVal; closePopover(); route(); return; }
      if (d.prodMic !== undefined) { st.mic = !st.mic; t.classList.toggle('is-listening', st.mic); t.setAttribute('aria-pressed', String(st.mic)); toast(st.mic ? 'Listening…' : 'Dictation stopped'); return; }
      if (d.prodCreatorSort !== undefined) { st.creatorSort = !st.creatorSort; refreshProductFiles(); return; }
      if (d.prodIdea) { setProductPrompt(`${d.prodIdea} for `); return; }
      if (d.prodIdeas !== undefined) { st.ideas = (st.ideas + 1) % PRODUCTS[product].ideas.length; route(); $('[data-prod-ideas]', view)?.focus(); return; }
      if (d.prodShelf) { const shelf = $('#prodShelf'); shelf.scrollBy({ left: Number(d.prodShelf) * shelf.clientWidth * 0.8, behavior: 'smooth' }); return; }
      if (d.prodThemes !== undefined) {
        openPopover(t, ['', ...SLIDE_THEMES].map((theme) => menuAction(theme ? titleCase(theme) : 'Automatic', `data-prod-theme="${theme}"`, theme === st.theme ? kitIcon('checkmark', 17) : '<span class="menu-icon-gap"></span>')).join(''));
        return;
      }
      if (d.prodTheme !== undefined) { st.theme = d.prodTheme; closePopover(); rerender('#prodPrompt'); return; }
      if (d.prodMeeting) {
        const meeting = meetings.find((x) => x.id === d.prodMeeting);
        if (!st.draft.trim()) st.draft = `Summarize ${meeting.title} with decisions and next steps`;
        addSources(meetingSources(meeting));
        return;
      }
    }
  });

  function durSecs(d) { const p = String(d || '0:00').split(':').map(Number); return p.length === 2 ? p[0] * 60 + p[1] : 120; }
  const fmtClock = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
  function exPlayer(it) {
    return `<div class="ex-player" data-ex-player="${it.id}" data-total="${durSecs(it.dur)}" data-pos="0">
      <img class="cover-img" src="${esc(it.cover)}" alt="" draggable="false" />
      <span class="art-cover-scrim"></span>
      <button type="button" class="ex-player-play" data-ex-play aria-label="Play">${kitIcon('play.fill', 22)}</button>
      <div class="ex-player-bar"><span class="ex-player-time">00:00</span><span class="ex-player-track"><i></i></span><span class="ex-player-time">${esc(it.dur)}</span></div>
    </div>`;
  }
  let exPlayTimer = 0;
  function exTogglePlay(btn) {
    const box = btn.closest('.ex-player');
    if (!box) return;
    const playing = box.classList.toggle('is-playing');
    btn.innerHTML = kitIcon(playing ? 'pause.fill' : 'play.fill', 22);
    btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    clearInterval(exPlayTimer);
    if (!playing) return;
    exPlayTimer = setInterval(() => {
      if (!box.isConnected) { clearInterval(exPlayTimer); return; }
      const total = Number(box.dataset.total) || 120;
      const pos = Math.min(total, Number(box.dataset.pos) + total / 60);
      box.dataset.pos = String(pos);
      box.querySelector('.ex-player-track i').style.width = `${(pos / total) * 100}%`;
      box.querySelector('.ex-player-time').textContent = fmtClock(pos);
      if (pos >= total) { clearInterval(exPlayTimer); box.classList.remove('is-playing'); btn.innerHTML = kitIcon('play.fill', 22); box.dataset.pos = '0'; }
    }, 250);
  }

  function renderExploreCommentsHtml(id) {
    const comments = exploreCommentsFor(id);
    if (!comments.length) return `<p class="ex-comments-empty">No comments yet. Start the conversation.</p>`;
    return comments.map((cm) => {
      const liked = commentLikesStore.has(cm.id);
      const baseLikes = Number(cm.likes) || 0;
      const count = baseLikes + (liked ? 1 : 0);
      return `<div class="ex-comment-item">
        <button type="button" class="ex-comment-av" data-creator-nav="${esc(creatorSlug(cm.author))}">${av(cm.author, 28)}</button>
        <div class="ex-comment-body">
          <div class="ex-comment-head">
            <button type="button" class="ex-author-btn ex-comment-author" data-creator-nav="${esc(creatorSlug(cm.author))}">${esc(cm.author)}</button>
            <span class="ex-comment-time">${esc(cm.time || 'Just now')}</span>
          </div>
          <p class="ex-comment-text">${esc(cm.text)}</p>
          <button type="button" class="ex-comment-like${liked ? ' is-upvoted' : ''}" data-comment-like="${esc(cm.id)}" data-base-likes="${baseLikes}" aria-pressed="${liked}">${kitIcon('hand.thumbsup', 12)}<span>${count}</span></button>
        </div>
      </div>`;
    }).join('');
  }

  let exploreDetailBack = { href: '#/explore', label: 'Explore' };

  function exploreAction(it, { focusComments = false } = {}) {
    if (!it) return;
    if (dialog.open) dialog.close();
    closePopover();
    if (it.type === 'slides') { location.hash = '#/watch/' + it.id; return; }
    const curHash = location.hash || '#/explore';
    if (curHash.includes('cat=my-channel')) exploreDetailBack = { href: '#/explore?cat=my-channel', label: 'My channel' };
    else if (curHash.startsWith('#/creator/')) {
      const slug = curHash.split('/')[2] || '';
      const cr = getCreatorProfile(slug);
      exploreDetailBack = { href: curHash, label: cr.name || 'Creator' };
    } else {
      exploreDetailBack = { href: '#/explore', label: 'Explore' };
    }
    location.hash = `#/explore/item/${it.id}${focusComments ? '?comments=1' : ''}`;
  }

  function exploreCategoryChip(it) {
    if (it.publishedFileId) return `Published file · ${TYPES[it.type]?.label || 'Doc'}`;
    if (it.bgPartner) return 'Meeting background';
    if (it.cat === 'videos') return 'Video';
    if (it.cat === 'skills') return 'Skill';
    if (it.cat === 'images') return 'Image';
    if (it.kind === 'insight') return 'Insight';
    if (it.cat === 'templates') return `Template · ${TYPES[it.type]?.label || 'Doc'}`;
    return TYPES[it.type]?.label || 'Community';
  }

  function explorePrimaryCtaLabel(it) {
    if (it.publishedFileId) return 'Open in editor';
    if (it.bgPartner) return 'Use as background';
    if (it.cat === 'videos') return aiEnabled ? 'Add to composer' : 'Download';
    if (it.cat === 'templates') return 'Use this template';
    if (it.cat === 'skills') return 'Try skill in Home';
    if (it.kind === 'insight') return 'Create from guide';
    if (it.cat === 'images') return 'Use as background';
    return 'Make a copy';
  }

  function pageExploreItem(id) {
    syncChannelPublishesToExplore();
    const it = explore.find((x) => x.id === id);
    if (!it) return pageNotFound();
    if (it.type === 'slides') return pageWatch(id);
    recordExploreView(it.id);

    const title = cleanExploreTitle(it.title);
    const slug = creatorSlug(it.author);
    const cr = getCreatorProfile(slug);
    const isMe = !signedOut && (slug === 's-bixing' || slug === creatorSlug((store.get('profile', {})?.name) || 'S. Bixing'));
    const following = followedCreators.has(slug);
    const starred = likedExplore.has(it.id);
    const upvoted = exploreLikes.has(it.id);
    const views = exploreViewLabel(it);
    const comments = exploreCommentsFor(it.id);
    const primaryCta = explorePrimaryCtaLabel(it);
    const primaryBtnAttr = it.publishedFileId ? `data-nav="#/file/${it.publishedFileId}"` : `data-explore-use="${it.id}"`;
    const related = [
      ...explore.filter((x) => x.id !== it.id && x.cat === it.cat && (aiEnabled || (x.cat !== 'skills' && x.type !== 'skill'))),
      ...explore.filter((x) => x.id !== it.id && x.cat !== it.cat && (aiEnabled || (x.cat !== 'skills' && x.type !== 'skill'))),
    ].slice(0, 5);

    let heroHtml = '';
    if (it.cat === 'videos') {
      heroHtml = `<div class="ex-detail-stage is-video">${exPlayer(it)}</div>`;
    } else if (it.cat === 'skills') {
      heroHtml = `<div class="ex-detail-stage is-skill">
        <div class="ex-detail-skill-visual">${previewArt(it.type, it)}</div>
        <div class="ex-detail-skill-blueprint">
          <div class="ex-detail-bp-label">${kitIcon('slider.horizontal.3', 13, 'tint-ai')}<span>Prompt blueprint</span></div>
          <p class="ex-detail-bp-text">“Run <strong>${esc(title)}</strong> on my selected meeting notes or document, structure key findings, and highlight owners and next steps.”</p>
          <button type="button" class="lg-btn lg-btn-glass" data-explore-use="${it.id}">${kitIcon('slider.horizontal.3', 14)}<span>Try skill in Home</span></button>
        </div>
      </div>`;
    } else if (it.cat === 'images') {
      heroHtml = `<div class="ex-detail-stage is-image">
        <img class="cover-img" src="${esc(it.cover)}" alt="${esc(title)}" draggable="false" />
      </div>`;
    } else {
      heroHtml = `<div class="ex-detail-stage is-template">${previewArt(it.type, it)}</div>`;
    }

    const overviewText = it.overview || it.desc || `Curated ${exploreCategoryChip(it).toLowerCase()} by ${it.author}.`;
    const hasFeatures = Boolean(it.keyFeatures?.length);
    const hasHowTo = Boolean(it.howToUse?.length);

    return `<div class="page ex-detail-page" data-detail-id="${it.id}">
      <header class="ex-detail-header">
        <h1 class="ex-detail-title">${esc(title)}</h1>
        <div class="ex-detail-byline">
          <button type="button" class="ex-author-btn" data-creator-nav="${esc(slug)}">
            ${slug === 's-bixing' ? `<img class="ex-detail-av-img" src="assets/avatar.png" width="24" height="24" alt="" />` : av(it.author, 24)}
            <span class="ex-detail-author-name">${esc(it.author)}</span>
          </button>
          ${cr.verified ? kitIcon('checkmark.circle.fill', 14, 'tint-canvas') : ''}
          ${it.scope === 'org' ? '<span class="ex-scope-tag">Org</span>' : ''}
          
          <span class="ex-detail-views" data-explore-views="${it.id}" data-views-suffix="1">${esc(views)} views</span>
          ${it.published ? `<span>${esc(it.published)}</span>` : ''}
        </div>
      </header>

      <div class="ex-detail-grid">
        <main class="ex-detail-main">
          ${heroHtml}

          <div class="ex-detail-actions">
            <div class="ex-detail-act-left">
              <button type="button" class="lg-btn lg-btn-glass${upvoted ? ' is-upvoted' : ''}" data-explore-upvote="${it.id}" data-ex-label aria-pressed="${upvoted}">${kitIcon('hand.thumbsup', 14)}<span>${upvoted ? 'Liked' : 'Like'} · ${esc(exploreUpvoteCount(it))}</span></button>
              <button type="button" class="lg-btn lg-btn-glass${starred ? ' is-liked' : ''}" data-explore-like="${it.id}" data-ex-label aria-pressed="${starred}">${kitIcon(starred ? 'star.fill' : 'star', 14, starred ? 'tint-star' : '')}<span>${starred ? 'Starred' : 'Star'} · ${esc(exploreLikeCount(it))}</span></button>
              <button type="button" class="lg-btn lg-btn-glass" data-share-item="${it.id}">${kitIcon('square.and.arrow.up', 14)}<span>Share</span></button>
            </div>
          </div>

          <section class="ex-detail-info-card">
            <div class="ex-detail-sec">
              <h2>Overview</h2>
              <p>${esc(overviewText)}</p>
            </div>
            ${hasFeatures ? `<div class="ex-detail-sec"><h3>Key features</h3><ul>${it.keyFeatures.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
            ${hasHowTo ? `<div class="ex-detail-sec"><h3>How to use</h3><ol>${it.howToUse.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''}
          </section>

          <section class="ex-detail-comments-card" id="itemComments">
            <div class="ex-comments-head">
              <h2>Comments</h2>
              <span class="ex-comments-count" id="exDetailCommentsCount">${comments.length}</span>
            </div>
            <form class="ex-comment-form" id="exDetailCommentForm" data-comment-target="${it.id}">
              ${signedOut ? av('Guest', 30) : `<img class="ex-detail-av-img" src="assets/avatar.png" width="30" height="30" alt="" />`}
              <input type="text" id="exDetailCommentInput" class="ex-comment-input" placeholder="Add a comment…" autocomplete="off" />
              <button type="submit" class="lg-btn lg-btn-subtle ex-comment-submit">Post comment</button>
            </form>
            <div class="ex-comments-list" id="exDetailCommentsList">${renderExploreCommentsHtml(it.id)}</div>
          </section>
        </main>

        <aside class="ex-detail-rail">
          <div class="ex-detail-rail-card">
            <button type="button" class="lg-btn lg-btn-primary ex-detail-rail-cta" ${primaryBtnAttr}><span>${esc(primaryCta)}</span></button>
            <div class="ex-detail-meta-list">
              <div class="ex-detail-meta-row"><span>Format</span><strong>${esc(TYPES[it.type]?.label || (it.cat === 'skills' ? 'AI Skill' : 'Media'))}</strong></div>
              ${it.category ? `<div class="ex-detail-meta-row"><span>Category</span><strong>${esc(it.category)}</strong></div>` : ''}
              <div class="ex-detail-meta-row"><span>Visibility</span><strong>${it.scope === 'org' ? 'Org only' : 'Public'}</strong></div>
              <div class="ex-detail-meta-row"><span>Views</span><strong data-explore-views="${it.id}">${esc(views)}</strong></div>
              <div class="ex-detail-meta-row"><span>Likes</span><strong>${esc(exploreUpvoteCount(it))}</strong></div>
              <div class="ex-detail-meta-row"><span>Stars</span><strong>${esc(exploreLikeCount(it))}</strong></div>
            </div>
            <div class="ex-detail-creator-mini">
              <button type="button" class="ex-detail-creator-hit" data-creator-nav="${esc(slug)}">
                ${slug === 's-bixing' ? `<img class="ex-detail-av-img" src="assets/avatar.png" width="36" height="36" alt="" />` : av(it.author, 36)}
                <span class="ex-detail-creator-info">
                  <strong>${esc(it.author)}</strong>
                  <span>${esc(cr.handle)}</span>
                </span>
              </button>
              ${isMe
                ? `<button type="button" class="apple-link" data-nav="#/explore?cat=my-channel"><span>My channel</span>${kitIcon('chevron.right', 12)}</button>`
                : `<button type="button" class="lg-btn lg-btn-glass${following ? ' is-following' : ''} ex-detail-follow" data-follow-creator="${esc(slug)}" aria-pressed="${following}"><span>${following ? 'Following' : 'Follow'}</span></button>`}
            </div>
          </div>

          <div class="ex-detail-related">
            <h3>More like this</h3>
            <div class="ex-detail-related-list">
              ${related.map((r) => {
                const href = r.type === 'slides' ? `#/watch/${r.id}` : `#/explore/item/${r.id}`;
                return `<button type="button" class="ex-related-item" data-nav="${href}">
                  <span class="ex-related-thumb">
                    ${r.cover ? `<img src="${esc(r.cover)}" alt="" draggable="false" />` : `<span class="ex-related-thumb-ic">${fileIcon(r.type || 'canvas', 22)}</span>`}
                    ${r.dur ? `<span class="ex-related-dur">${esc(r.dur)}</span>` : ''}
                  </span>
                  <span class="ex-related-info">
                    <span class="ex-related-title">${esc(cleanExploreTitle(r.title))}</span>
                    <span class="ex-related-meta">${esc(r.author)} · ${esc(exploreViewLabel(r))} views</span>
                  </span>
                </button>`;
              }).join('')}
            </div>
          </div>
        </aside>
      </div>
    </div>`;
  }

  // Publish Files Modal checkbox toggle listener
  document.addEventListener('change', (ev) => {
    const cb = ev.target.closest('[data-pub-toggle]');
    if (!cb) return;
    const fileId = cb.dataset.pubToggle;
    const cur = channelPublishes[fileId] || { published: false, scope: 'public' };
    channelPublishes[fileId] = { published: cb.checked, scope: cur.scope || 'public' };
    store.set('channelPublishes', channelPublishes);
    syncChannelPublishesToExplore();
    cb.closest('[data-pub-row]')?.classList.toggle('is-published', cb.checked);
    route();
  });

  /* ---------------- sidebar wiring ---------------- */
  $('#newCaret').addEventListener('click', (e) => openPopover(e.currentTarget, newMenuHtml(), { offset: 6, rectEl: $('#newWrap') }));

  let navFlipAnims = [];
  let navFlipLayer = null;
  let navFlipToken = 0;

  function cleanupNavFlip() {
    navFlipAnims.forEach((a) => { try { a.cancel(); } catch {} });
    navFlipAnims = [];
    if (navFlipLayer) { navFlipLayer.remove(); navFlipLayer = null; }
    app.classList.remove('nav-flipping');
  }

  function setNavCollapsed(collapsed, { animate = true } = {}) {
    const already = app.classList.contains('collapsed');
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const isMobile = window.innerWidth <= 760;
    const canFlip = animate && !reduced && !isMobile && already !== collapsed && !app.classList.contains('editor-mode') && !app.classList.contains('watch-mode');

    const utilBtns = $$('.nav-utilities > button');
    const clusterEl = $('#expandCluster');
    const clusterBtns = $$('#expandCluster > button');

    let fromRects = null;
    if (canFlip && utilBtns.length === 3 && clusterBtns.length === 3) {
      // If mid-flight, capture live ghost rects so rapid reversal starts smoothly from current visual position
      if (navFlipLayer) {
        fromRects = $$('.nav-flip-item', navFlipLayer).map((el) => el.getBoundingClientRect());
        cleanupNavFlip();
      } else {
        const srcBtns = collapsed ? utilBtns : clusterBtns;
        fromRects = srcBtns.map((b) => b.getBoundingClientRect());
      }
    } else {
      cleanupNavFlip();
    }

    app.classList.toggle('collapsed', collapsed);
    $('#nav').inert = collapsed;
    navResize.inert = collapsed;
    const railEl = $('#collapsedRail');
    if (railEl) {
      railEl.inert = !collapsed;
      railEl.setAttribute('aria-hidden', String(!collapsed));
    }
    $('#expandBtn').setAttribute('aria-expanded', String(!collapsed));
    if (collapsed) {
      refreshGlass(clusterEl);
      if (railEl) refreshGlass(railEl);
    }
    if (notifPanel && notifPanel.classList.contains('open')) {
      notifPanel.style.left = '';
    }

    if (!fromRects || fromRects.some((r) => r.width === 0 || r.height === 0)) return;

    // Measure destination layout boxes with CSS transitions paused on utility cluster
    const token = ++navFlipToken;
    app.classList.add('nav-flipping');
    // Compute exact destination rects without .nav's incoming transform
    const destBtns = collapsed ? clusterBtns : utilBtns;
    const navEl = $('#nav');
    let toRects;
    if (!collapsed) {
      // Measure expanded .nav-utilities at final resting position (transform: none)
      const prevTrans = navEl.style.transition;
      const prevTransform = navEl.style.transform;
      navEl.style.transition = 'none';
      navEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
      toRects = destBtns.map((b) => b.getBoundingClientRect());
      navEl.style.transform = prevTransform;
      void navEl.offsetWidth;
      navEl.style.transition = prevTrans;
    } else {
      toRects = destBtns.map((b) => b.getBoundingClientRect());
    }

    if (toRects.some((r) => r.width === 0 || r.height === 0)) {
      cleanupNavFlip();
      return;
    }

    // Spawn fixed-layer flight overlay (100% immune to .nav compound transforms)
    const layer = document.createElement('div');
    layer.className = 'nav-flip-flight';
    layer.setAttribute('aria-hidden', 'true');
    const anims = [];
    const springEasing = 'cubic-bezier(0.22, 1.08, 0.32, 1)';

    destBtns.forEach((destBtn, i) => {
      const fr = fromRects[i];
      const tr = toRects[i];
      const ghost = destBtn.cloneNode(true);
      ghost.removeAttribute('id');
      ghost.classList.add('nav-flip-item');
      ghost.style.position = 'fixed';
      ghost.style.left = `${fr.left}px`;
      ghost.style.top = `${fr.top}px`;
      ghost.style.width = `${fr.width}px`;
      ghost.style.height = `${fr.height}px`;
      ghost.style.margin = '0';
      ghost.style.opacity = '1';
      layer.appendChild(ghost);

      const dx = tr.left - fr.left;
      const dy = tr.top - fr.top;
      const delay = collapsed ? i * 16 : (2 - i) * 16;
      const anim = ghost.animate([
        { transform: 'translate3d(0, 0, 0)' },
        { transform: `translate3d(${dx}px, ${dy}px, 0)` },
      ], { duration: 390, delay, easing: springEasing, fill: 'forwards' });
      anims.push(anim);
    });

    // Morph #expandCluster glass capsule smoothly behind landing/departing icons
    if (collapsed) {
      const pillAnim = clusterEl.animate([
        { opacity: 0, transform: 'scale(0.88)' },
        { opacity: 1, transform: 'scale(1)' },
      ], { duration: 300, delay: 100, easing: springEasing, fill: 'both' });
      anims.push(pillAnim);
    }

    document.body.appendChild(layer);
    navFlipLayer = layer;
    navFlipAnims = anims;

    Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(() => {
      if (token !== navFlipToken) return;
      cleanupNavFlip();
    });
  }

  function renderNavGroup(id) {
    const open = !hiddenNavGroups.has(id);
    const toggle = $(`[data-disclosure="${id}"]`);
    const label = `${open ? 'Collapse' : 'Expand'} ${navGroups[id]}`;
    document.getElementById(id).hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    $(`[data-toggle-group="${id}"]`)?.setAttribute('aria-expanded', String(open));
  }
  function toggleNavGroup(id) {
    if (hiddenNavGroups.has(id)) hiddenNavGroups.delete(id);
    else hiddenNavGroups.add(id);
    store.set('hiddenNavGroups', [...hiddenNavGroups]);
    closePopover();
    renderNavGroup(id);
  }

  const navResize = $('#navResize');
  const minNavWidth = 208;
  const maxNavWidth = () => Math.min(380, innerWidth - 480);
  const storedWidth = Number(store.get('navWidth', 240));
  let navWidth = storedWidth >= minNavWidth && storedWidth <= 380 ? storedWidth : 240;

  function setNavWidth(width) {
    const max = Math.max(minNavWidth, maxNavWidth());
    const shown = Math.round(clamp(width, minNavWidth, max));
    app.style.setProperty('--nav-width', `${shown}px`);
    navResize.setAttribute('aria-valuemax', String(max));
    navResize.setAttribute('aria-valuenow', String(shown));
    if (notifPanel.classList.contains('open')) {
      notifPanel.style.left = '';
    }
    return shown;
  }

  let drag = null;
  navResize.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    closePopover();
    drag = { x: event.clientX, width: $('#nav').offsetWidth };
    navResize.setPointerCapture(event.pointerId);
    app.classList.add('nav-dragging');
    event.preventDefault();
  });
  navResize.addEventListener('pointermove', (event) => {
    if (drag) navWidth = setNavWidth(drag.width + event.clientX - drag.x);
  });
  navResize.addEventListener('lostpointercapture', () => {
    drag = null;
    app.classList.remove('nav-dragging');
    store.set('navWidth', navWidth);
  });
  navResize.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = Number(navResize.getAttribute('aria-valuenow'));
    const step = event.shiftKey ? 32 : 8;
    const next = { ArrowLeft: current - step, ArrowRight: current + step, Home: minNavWidth, End: maxNavWidth() }[event.key];
    navWidth = setNavWidth(next);
    store.set('navWidth', navWidth);
  });
  navResize.addEventListener('dblclick', () => { navWidth = setNavWidth(240); store.set('navWidth', navWidth); });
  window.addEventListener('resize', () => setNavWidth(navWidth));

  $('#collapseBtn').addEventListener('click', () => { setNavCollapsed(true); $('#expandBtn').focus(); });
  $('#expandBtn').addEventListener('click', () => { setNavCollapsed(false); $('#collapseBtn').focus(); });
  $('#navScrim').addEventListener('click', () => { setNavCollapsed(true); $('#expandBtn').focus(); });
  $('#waffleBtn').addEventListener('click', (e) => openPopover(
    e.currentTarget,
    `<div class="create-menu-grid">${CREATE_ORDER.map((type) => menuAction(TYPES[type].label, ['canvas', 'slides', 'sheets', 'paper'].includes(type) ? `data-nav="#/${type}"` : `data-compose="${type}"`, fileIcon(type, 20))).join('')}</div>`,
    { align: 'right' }
  ));

  /* ---------------- notifications ---------------- */
  const notifPanel = $('#notifPanel');
  const notifScrim = $('#notifScrim');
  const notificationDecisions = store.get('notificationDecisions', {});
  notifications.forEach((n) => { if (notificationDecisions[n.id]) n.actions = false; });
  let notifTab = 'all';

  function updateNotifBadge() {
    const unread = notifications.filter((n) => n.unread).length;
    const badge = $('#notifBadge');
    const dot = $('#expandNotifDot');
    if (badge) {
      badge.textContent = unread > 99 ? '99+' : String(unread);
      badge.hidden = !unread;
    }
    if (dot) dot.hidden = !unread;
    return unread;
  }

  function renderNotif() {
    const unread = updateNotifBadge();
    const tabs = [['all', 'All'], ['unread', unread ? `Unread (${unread})` : 'Unread'], ['mention', 'Mentions'], ['comment', 'Comments'], ['share', 'Shared']];
    const list = notifications.filter((n) => notifTab === 'all' ? true : notifTab === 'unread' ? n.unread : notifTab === 'share' ? ['share', 'invite'].includes(n.kind) : n.kind === notifTab);
    let lastDay = '';
    const items = list.map((n) => {
      const p = PEOPLE[n.who];
      const dayHdr = n.day !== lastDay ? `<div class="notif-day">${n.day}</div>` : '';
      lastDay = n.day;
      const decision = (label, value, primary) => `<button type="button" class="lg-btn ${primary ? 'lg-btn-primary' : 'lg-btn-subtle'} notif-act-btn" data-ntoast="${value}" data-nid="${n.id}">${label}</button>`;
      const acts = n.actions === true ? `<div class="acts">${decision('Join space', 'Joined Research space', true)}${decision('Dismiss', 'Invitation dismissed', false)}</div>`
        : n.actions === 'access' ? `<div class="acts">${decision('Grant access', 'Edit access granted', true)}${decision('Decline', 'Request declined', false)}</div>` : '';
      return `${dayHdr}<div class="notif">
        ${n.ai ? `<span class="mini-av notif-ai-av">${kitIcon('text.bubble', 16)}</span>` : av(p.name, 32)}
        <div class="txt">
          <div class="notif-line"><strong>${n.ai ? 'AI Companion' : esc(p.name)}</strong> ${esc(n.ai ? n.text.replace('AI Companion ', '') : n.text)}</div>
          <button type="button" class="file-title-link notif-target" data-open-notif="${n.id}">${esc(n.file[1])}</button>
          ${n.quote ? `<div class="quote">${esc(n.quote)}</div>` : ''}
          ${acts}
          <div class="time">${n.time}</div>
        </div>
        ${n.unread ? '<span class="unread-dot" aria-label="Unread"></span>' : ''}
      </div>`;
    }).join('');

    notifPanel.innerHTML = `<div class="notif-head">
        <h2 class="section-heading">Notifications</h2>
        <div class="actions">
          <button type="button" id="markAll" class="lg-btn lg-btn-subtle">Mark all read</button>
          ${iconBtn('xmark', 'Close notifications', 'id="closeNotif"', 'tb-circle-btn', '', 15)}
        </div>
      </div>
      <div class="notif-tabs-wrap">${viewTabs(tabs, notifTab, 'ntab', 'notif-tabs', { segmented: true })}</div>
      <div class="notif-list">${items || '<div class="empty"><span>All caught up</span></div>'}</div>`;
    refreshGlass(notifPanel);
  }

  function saveRead() { store.set('read', notifications.filter((n) => !n.unread).map((n) => n.id)); }

  notifPanel.addEventListener('click', (e) => {
    const b = e.target.closest('button, [data-open-notif]');
    if (!b) return;
    if (b.id === 'closeNotif') return closeNotif(true);
    if (b.id === 'markAll') {
      notifications.forEach((n) => (n.unread = false));
      saveRead();
      renderNotif();
      $('#markAll')?.focus();
      toast('All caught up');
      return;
    }
    if (b.dataset.ntab) {
      notifTab = b.dataset.ntab;
      renderNotif();
      $(`[data-ntab="${notifTab}"]`, notifPanel)?.focus();
      return;
    }
    if (b.dataset.ntoast) {
      e.stopPropagation();
      const n = notifications.find((x) => x.id === b.dataset.nid);
      n.unread = false;
      n.actions = false;
      notificationDecisions[n.id] = b.dataset.ntoast;
      store.set('notificationDecisions', notificationDecisions);
      if (b.dataset.ntoast.startsWith('Joined')) {
        const space = spaces.find((x) => x.name === n.file[1].replace(/^🔬/u, ''));
        if (space && !isPinned('space', space.id)) {
          pinned.push({ kind: 'space', id: space.id });
          store.set('pinned', pinned);
          renderPinned();
        }
      }
      if (b.dataset.ntoast === 'Edit access granted') {
        const file = files.find((item) => item.name === n.file[1]);
        if (file) {
          const key = 'file:' + file.id;
          const person = PEOPLE[n.who].name;
          access[key] = [...(access[key] || []).filter((item) => item.email !== person), { email: person, role: 'Can edit' }];
          store.set('access', access);
        }
      }
      saveRead();
      renderNotif();
      toast(b.dataset.ntoast);
      return;
    }
    if (b.dataset.openNotif) {
      const n = notifications.find((x) => x.id === b.dataset.openNotif);
      n.unread = false;
      saveRead();
      updateNotifBadge();
      const [type, name] = n.file;
      const found = (type === 'space' ? spaces : type === 'folder' ? folders : files).find((item) => item.name === name);
      const meeting = meetings.find((item) => item.title === name);
      closeNotif();
      if (meeting) location.hash = '#/meeting/' + meeting.id;
      else if (found) location.hash = `#/${['space', 'folder'].includes(type) ? type : 'file'}/${found.id}`;
      else if (n.text.includes('template')) location.hash = '#/explore?cat=templates';
      else showDialog(name, `<p>${esc(n.quote || n.text)}</p>`);
    }
  });

  function toggleNotif() { notifPanel.classList.contains('open') ? closeNotif(true) : openNotif(); }
  function openNotif() {
    closeSpot();
    closePopover();
    renderNotif();
    app.classList.add('notif-open');
    notifPanel.classList.add('open');
    notifScrim.classList.add('open');
    const trigger = $('#notifNav');
    trigger.classList.add('active');
    trigger.setAttribute('aria-expanded', 'true');
    notifPanel.style.left = '';
    requestAnimationFrame(() => $('#closeNotif', notifPanel)?.focus());
  }
  function closeNotif(restoreFocus = false) {
    app.classList.remove('notif-open');
    if (!notifPanel.classList.contains('open')) return;
    notifPanel.classList.remove('open');
    notifScrim.classList.remove('open');
    const trigger = $('#notifNav');
    trigger.classList.remove('active');
    trigger.setAttribute('aria-expanded', 'false');
    notifPanel.replaceChildren();
    if (restoreFocus) trigger.focus();
  }
  notifScrim.addEventListener('click', () => closeNotif(true));

  /* ---------------- spotlight search (⌘K) ---------------- */
  const spotScrim = $('#spotScrim');
  const spot = $('#spot');
  let spotFilter = 'all';
  let spotItems = [];
  let spotTrigger = null;
  const recentSearches = store.get('searches', ['launch plan', 'budget', 'design critique']);

  function buildIndex() {
    return [
      ...files.map((f) => ({ group: 'Files', kind: 'files', title: f.name, sub: `${TYPES[f.type].label} · ${f.location} · ${f.updated}`, icon: fileIcon(f.type, 26), go: () => (location.hash = '#/file/' + f.id) })),
      ...spaces.map((s) => ({ group: 'Wikis', kind: 'spaces', title: s.name, sub: `Wiki · ${s.members} members`, icon: fileIcon('space', 26), go: () => (location.hash = '#/space/' + s.id) })),
      ...folders.map((d) => ({ group: 'Shared folders', kind: 'folders', title: d.name, sub: `Folder · ${d.files} files`, icon: fileIcon('folder', 26), go: () => (location.hash = '#/folder/' + d.id) })),
      ...meetings.map((m) => ({ group: 'Meetings', kind: 'meetings', title: m.title, sub: `${m.date} · ${m.time} · ${m.assets.length} assets`, icon: fileIcon('video', 26), go: () => (location.hash = '#/meeting/' + m.id) })),
      ...PEOPLE.filter((p) => !p.me).map((p) => ({ group: 'People', kind: 'people', title: p.name, sub: 'Workspace member', icon: av(p.name, 26), go: () => showDialog(p.name, `<div class="settings-group settings-profile">${av(p.name, 42)}<div><strong>${esc(p.name)}</strong><span class="profile-email">Workspace member</span></div></div>`) })),
      ...explore.filter((e) => e.cat === 'templates' || e.cat === 'skills').map((e) => ({ group: 'Templates & skills', kind: 'templates', title: cleanExploreTitle(e.title), sub: `${e.cat === 'skills' ? 'Skill' : 'Template'} · ${e.author}`, icon: e.cat === 'skills' ? kitIcon('slider.horizontal.3', 16, 'tint-ai') : fileIcon(e.type, 26), go: () => exploreAction(e) })),
    ];
  }
  const ACTIONS = [
    ...CREATE_ORDER.map((k) => ({ group: 'Quick actions', kind: 'actions', title: `New ${TYPES[k].label}`, sub: 'Create', icon: fileIcon(k, 24), go: () => createFile(k) })),
    { group: 'Quick actions', kind: 'actions', title: 'Explore', sub: 'Navigate', icon: kitIcon('safari', 18, 'tint-explore'), go: () => (location.hash = '#/explore') },
    { group: 'Quick actions', kind: 'actions', title: 'Drive', sub: 'Navigate', icon: fileIcon('folder', 24), go: () => (location.hash = '#/files') },
  ];

  function hl(text, q) {
    if (!q) return esc(text);
    const i = text.toLowerCase().indexOf(q.toLowerCase());
    return i < 0 ? esc(text) : esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }

  function renderSpot(updateResults = false) {
    const filters = [['all', 'All'], ['files', 'Files'], ['spaces', 'Wikis'], ['folders', 'Folders'], ['meetings', 'Meetings'], ['people', 'People'], ['templates', 'Templates']];
    if (!updateResults) {
      spot.innerHTML = `<div class="spot-input">
          <label class="spot-query" for="spotQ">${kitIcon('magnifyingglass', 20)}<input id="spotQ" type="search" aria-label="Search Zoom Work" placeholder="Search Zoom Work" autocomplete="off" autofocus /></label>
          ${iconBtn('xmark', 'Close search', 'data-spot-close', 'tb-circle-btn', '', 15)}
        </div>
        <div class="spot-filters" role="group" aria-label="Search in">${filters.map(([key, label]) => `<button type="button" class="filter-pill" data-sf="${key}">${label}</button>`).join('')}</div>
        <div class="spot-body" id="spotBody"></div>
        <div class="spot-foot"><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div>`;
    }

    const q = $('#spotQ').value.trim();
    if (q) {
      const query = q.toLowerCase();
      const counts = new Map();
      spotItems = [...buildIndex(), ...ACTIONS].filter((item) => {
        if ((spotFilter !== 'all' && item.kind !== spotFilter) || !`${item.title} ${item.sub}`.toLowerCase().includes(query)) return false;
        const count = (counts.get(item.group) ?? 0) + 1;
        counts.set(item.group, count);
        return count <= (spotFilter === 'all' ? 5 : 30);
      });
    } else if (spotFilter === 'all') {
      const recent = files.slice(0, 5).map((f) => ({ group: 'Recent', title: f.name, sub: `${TYPES[f.type].label} · ${f.updated}`, icon: fileIcon(f.type, 26), go: () => (location.hash = '#/file/' + f.id) }));
      const searches = recentSearches.map((title) => ({ group: 'Recent searches', title, icon: kitIcon('magnifyingglass', 17), fill: title }));
      spotItems = [...searches, ...recent, ...ACTIONS.slice(0, 4)];
    } else {
      spotItems = buildIndex().filter((item) => item.kind === spotFilter).slice(0, 12);
    }

    $$('.spot-filters [data-sf]', spot).forEach((filter) => {
      const selected = filter.dataset.sf === spotFilter;
      filter.setAttribute('aria-pressed', String(selected));
      filter.classList.toggle('is-active', selected);
    });

    let lastGroup;
    const rows = spotItems.map((item, i) => {
      const heading = item.group === lastGroup ? '' : `<div class="spot-group">${item.group}</div>`;
      lastGroup = item.group;
      return heading + searchRow(item.title, item.sub, item.icon, `data-si="${i}"`, q);
    }).join('');
    const ask = (q && aiEnabled) ? `<div class="spot-group">AI Companion</div>${searchRow(`Ask AI Companion about “${q}”`, 'Ask across workspace', kitIcon('text.bubble', 18, 'tint-ai'), 'data-ask')}` : '';
    const empty = q ? `No results for “${q}”` : 'No items';
    $('#spotBody').innerHTML = (rows || `<div class="spot-empty" role="status">${esc(empty)}</div>`) + ask;
    $('#spotBody').scrollTop = 0;
  }

  function searchRow(title, subtitle, icon, attrs, query = '') {
    return `<button type="button" class="spot-item" ${attrs}>
      <span class="ic" aria-hidden="true">${icon}</span>
      <span class="main"><span class="t">${hl(title, query)}</span>${subtitle ? `<span class="s">${esc(subtitle)}</span>` : ''}</span>
    </button>`;
  }

  function rememberSearch(query) {
    if (!query) return;
    const existing = recentSearches.indexOf(query);
    if (existing >= 0) recentSearches.splice(existing, 1);
    recentSearches.unshift(query);
    recentSearches.length = Math.min(recentSearches.length, 5);
    store.set('searches', recentSearches);
  }

  function runSpot(index) {
    const item = spotItems[index];
    if (!item) return;
    const field = $('#spotQ');
    if (item.fill) {
      field.value = item.fill;
      renderSpot(true);
      field.focus();
      return;
    }
    rememberSearch(field.value.trim());
    closeSpot();
    item.go();
  }

  spot.addEventListener('click', (event) => {
    const filter = event.target.closest('[data-sf]');
    if (filter) { spotFilter = filter.dataset.sf; renderSpot(true); return; }
    const item = event.target.closest('[data-si]');
    if (item) return runSpot(Number(item.dataset.si));
    if (event.target.closest('[data-ask]')) {
      const query = $('#spotQ').value.trim();
      rememberSearch(query);
      closeSpot();
      if (query) startQuestion(query);
    }
    if (event.target.closest('[data-spot-close]')) closeSpot();
  });
  spot.addEventListener('input', (event) => {
    if (event.target.id === 'spotQ' && !event.isComposing) renderSpot(true);
  });
  spot.addEventListener('compositionend', (event) => {
    if (event.target.id === 'spotQ') renderSpot(true);
  });
  spot.addEventListener('keydown', (event) => {
    if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeSpot(); return; }
    const fromQuery = event.target.id === 'spotQ';
    if (event.key === 'Enter' && fromQuery) { event.preventDefault(); runSpot(0); return; }
    const result = event.target.closest('.spot-item');
    if ((!fromQuery && !result) || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const rows = $$('.spot-item', spot);
    const index = rows.indexOf(result);
    const next = event.key === 'ArrowDown' ? rows[index + 1] : index <= 0 ? $('#spotQ') : rows[index - 1];
    next?.focus();
  });

  function openSpot() {
    if (spotScrim.open || dialog.open) return;
    closeNotif(true);
    closePopover(true);
    const active = document.activeElement;
    spotTrigger = active === document.body && !app.classList.contains('collapsed') ? $('#nav [data-action="search"]') : active;
    spotFilter = 'all';
    renderSpot();
    spotScrim.showModal();
    refreshGlass(spot);
    $('#spotQ').focus();
  }
  function closeSpot() {
    if (!spotScrim.open) return;
    spotScrim.close();
    if (spotTrigger?.isConnected) spotTrigger.focus();
  }
  spotScrim.addEventListener('cancel', (event) => { event.preventDefault(); closeSpot(); });
  spotScrim.addEventListener('click', (event) => { if (event.target === spotScrim) closeSpot(); });

  /* ---------------- global keyboard shortcuts ---------------- */
  document.addEventListener('keydown', (event) => {
    if (!presenter.hidden) {
      if (event.key === 'Escape') { event.preventDefault(); closePresenter(); return; }
      if (event.key === 'ArrowRight' || event.key === ' ') {
        event.preventDefault();
        const slides = fileContent(presenterState.file).slides || [];
        if (presenterState.index < slides.length - 1) { presenterState.index++; renderPresenter(); }
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        if (presenterState.index > 0) { presenterState.index--; renderPresenter(); }
        return;
      }
      return;
    }
    if (event.isComposing || dialog.open) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (spotScrim.open) closeSpot();
      else openSpot();
    } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j' && parseHash().parts[0] === 'file') {
      event.preventDefault();
      editorAiOpen = !editorAiOpen;
      const bar = $('#editorAiPanel', view);
      if (bar) {
        bar.hidden = !editorAiOpen;
        if (editorAiOpen) { refreshGlass(bar); $('#editorAiInput', bar)?.focus(); }
      }
    } else if (event.key === 'Escape' && !spotScrim.open) {
      if (pop.classList.contains('open')) closePopover(true);
      else if (notifPanel.classList.contains('open')) closeNotif(true);
      else if (editorAiOpen && $('#editorAiPanel', view)) {
        editorAiOpen = false;
        $('#editorAiPanel', view).hidden = true;
      }
    }
  });

  /* ---------------- Liquid Glass Sheet Dialogs & DeepSeek Settings ---------------- */
  const dialog = $('#workDialog');
  const SEED_AI_HISTORY = [
    {
      id: 'q_seed_1',
      title: 'Weekly Sync key decisions',
      messages: [{
        question: 'What were the key decisions from the Weekly Sync?',
        answer: 'Here are the agreed decisions from **Zoom Work Weekly Sync** (Dec 17):\n\n- **Unified workspace entry**: Keep creation entry and meeting workflows together in one workspace.\n- **Meeting → Brief flow**: Streamline turning a meeting summary into a reusable launch brief.\n- **Next owners**: Ava Li is reviewing navigation; Liam Park is validating the launch tracker.',
        sources: [{ title: 'Zoom Work Weekly Sync', type: 'video', href: '#/meeting/m1/1', excerpt: 'Keep the creation entry and existing meeting workflows in one workspace.' }],
      }],
    },
    {
      id: 'q_seed_2',
      title: 'Launch plan summary',
      messages: [{
        question: 'Summarize the New Product Launch Plan milestones',
        answer: 'The **New Product Launch Plan** focuses on giving teams one place to create, find, and reuse their work.\n\n- Validate navigation with early design partners\n- Review onboarding and workspace migration\n- Prepare the executive launch brief',
        sources: [{ title: 'New Product Launch Plan', type: 'canvas', href: '#/file/f1', excerpt: 'Give teams one place to create, find and reuse their work.' }],
      }],
    },
    {
      id: 'q_seed_3',
      title: 'Marketing budget breakdown',
      messages: [{
        question: 'How is the FY27 Marketing Budget tracking vs. plan?',
        answer: 'In **Marketing Budget FY27**, total planned spend is **$36,000** vs. **$32,400** actual (`$3,600` favorable variance):\n\n- **Events**: $24,000 planned · $21,500 actual (`+$2,500`)\n- **Content**: $12,000 planned · $10,900 actual (`+$1,100`)',
        sources: [{ title: 'Marketing Budget FY27', type: 'sheets', href: '#/file/f4', excerpt: 'Events 24,000 / 21,500 · Content 12,000 / 10,900' }],
      }],
    },
  ];
  const aiHistory = (() => {
    const saved = store.get('aiHistory', null);
    return Array.isArray(saved) && saved.length ? saved : structuredClone(SEED_AI_HISTORY);
  })();
  const access = store.get('access', {});
  const profile = store.get('profile', { appearance: 'system' });
  const mediaTheme = matchMedia('(prefers-color-scheme: dark)');
  let aiTestState = 'idle'; // 'idle' | 'testing' | 'ok' | 'error'
  let aiKeyVisible = false;

  let themeFadeTimer = 0;
  function applyAppearance({ smooth = false } = {}) {
    const scheme = profile.appearance === 'system' ? (mediaTheme.matches ? 'dark' : 'light') : profile.appearance;
    if (smooth && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      document.documentElement.classList.add('theme-transitioning');
      clearTimeout(themeFadeTimer);
      themeFadeTimer = setTimeout(() => document.documentElement.classList.remove('theme-transitioning'), 280);
    }
    document.documentElement.dataset.colorScheme = scheme;
    window.LiquidGlass?.setTheme(scheme);
  }

  function showDialog(title, body, { action = '', confirm, wide = false, footer = undefined } = {}) {
    dialog.classList.remove('is-gallery-modal', 'is-auth-modal', 'is-settings-modal', 'is-plans-modal', 'is-publish-studio');
    closePopover();
    dialog.setAttribute('aria-label', title);
    dialog.classList.toggle('wide', wide);
    const showFoot = footer === true || (footer !== false && Boolean(action));
    dialog.innerHTML = `<div class="lg-sheet" data-glass="panel">
      <div class="lg-sheet-head">
        <h2 class="lg-sheet-title">${esc(title)}</h2>
        ${iconBtn('xmark', 'Close', 'data-close-dialog', 'tb-circle-btn', '', 15)}
      </div>
      <div class="dialog-body">${body}</div>
      ${showFoot ? `<div class="lg-sheet-foot">
        <button type="button" class="lg-btn lg-btn-subtle" data-close-dialog>${action ? 'Cancel' : 'Done'}</button>
        ${action ? `<button type="button" class="lg-btn lg-btn-primary" data-glass="button" data-glass-interactive data-glass-tint="accent" data-dialog-confirm>${esc(action)}</button>` : ''}
      </div>` : ''}
    </div>`;
    if (!dialog.open) dialog.showModal();
    refreshGlass(dialog);
    if (confirm) {
      const submit = () => { if (confirm() !== false) dialog.close(); };
      $('[data-dialog-confirm]', dialog).addEventListener('click', submit);
      $('#dialogEntry', dialog)?.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); } });
    }
    requestAnimationFrame(() => $('#dialogEntry, #sourceQ', dialog)?.focus());
  }

  function entry(label, example, value = '') {
    return `<label class="lg-field">
      <span class="lg-field-label">${esc(label)}</span>
      <input type="text" id="dialogEntry" class="lg-input" aria-label="${esc(label)}" placeholder="${esc(example)}" value="${esc(value)}" />
    </label><p id="dialogError" class="field-error" role="alert"></p>`;
  }

  function entryValue(message) {
    const field = $('#dialogEntry');
    const value = (field?.value ?? '').trim();
    if (!value) {
      field?.setAttribute('aria-invalid', 'true');
      $('#dialogError').textContent = message;
    }
    return value;
  }

  function createContainer(kind) {
    const isSpace = kind === 'space';
    const label = isSpace ? 'wiki' : 'shared folder';
    showDialog(`New ${label}`, entry('Name', isSpace ? 'Product design' : 'Launch assets'), {
      action: 'Create',
      confirm() {
        const name = entryValue(`Enter a name for the ${label}.`);
        if (!name) return false;
        const list = isSpace ? spaces : folders;
        if (list.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
          $('#dialogError').textContent = 'This name is already in use.';
          return false;
        }
        const item = { id: 'local-' + Date.now().toString(36), name, desc: 'Shared team wiki.', members: 1, files: 0, owner: PEOPLE[0].name, color: '#007aff', cover: 'linear-gradient(120deg,#93c5fd,#c4b5fd)', updated: 'Today' };
        list.push(item);
        store.set(isSpace ? 'newSpaces' : 'newFolders', list.filter((x) => x.id.startsWith('local-')));
        location.hash = '#/' + kind + '/' + item.id;
        toast(`Created ${item.name}`);
      },
    });
  }

  function actionList(items) {
    const rows = items.map(({ title, detail = '', attrs, icon = '' }) => `<button type="button" class="dialog-row" ${attrs}>
      ${icon}<span class="dialog-row-text"><span class="dialog-row-title">${esc(title)}</span>${detail ? `<span class="row-detail">${esc(detail)}</span>` : ''}</span>
    </button>`);
    return `<div class="dialog-list">${rows.join('')}</div>`;
  }


  /* ---------------- Publish to Explore 2-Column Studio Modal (Wave 26) ---------------- */
  function openContributeModal(defaultCat = 'templates') {
    if (!requireAuth('Sign in to publish templates, skills, or resources to Explore.', () => openContributeModal(defaultCat))) return;
    const COVER_SWATCHES = [
      { id: 'spatial', label: 'Spatial', src: 'assets/covers/cover-spatial.jpg' },
      { id: 'aurora', label: 'Aurora', src: 'assets/covers/cover-aurora.jpg' },
      { id: 'midnight', label: 'Midnight', src: 'assets/covers/cover-midnight.jpg' },
      { id: 'sunset', label: 'Sunset', src: 'assets/covers/cover-sunset.jpg' },
    ];
    const KINDS = [
      ['templates', 'Template', 'doc.richtext'],
      ...(aiEnabled ? [['skills', 'Skill', 'slider.horizontal.3']] : []),
      ['images', 'Image', 'photo'],
      ['videos', 'Video', 'play.fill'],
      ['community', 'Community', 'globe'],
    ];
    const FORMATS = ['canvas', 'slides', 'sheets', 'paper', 'webpage', 'whiteboard'];
    const st = {
      source: 'create',
      fileId: '',
      cat: KINDS.some((k) => k[0] === defaultCat) ? defaultCat : 'templates',
      type: 'canvas',
      scope: 'org',
      title: '',
      desc: '',
      cover: COVER_SWATCHES[0].src,
    };

    const html = `<div class="pub-studio" id="pubStudio">
      <button type="button" class="pub-studio-close" data-close-dialog aria-label="Close">${kitIcon('xmark', 13)}</button>
      <div class="pub-studio-left">
        <div class="pub-studio-head">
          <h2 class="pub-studio-title">Publish to Explore</h2>
          <p class="pub-studio-sub">Share a file, template, skill, or media with Explore.</p>
        </div>

        <div class="pub-source-seg" role="tablist" aria-label="Source">
          <button type="button" class="pub-source-tab" data-ps-source="workspace" aria-selected="false">From workspace</button>
          <button type="button" class="pub-source-tab" data-ps-source="create" aria-selected="true">Create new</button>
        </div>

        <div class="pub-ws-picker" id="psWsPicker" hidden>
          ${files.slice(0, 12).map((f) => `<button type="button" class="pub-ws-row" data-ps-file="${f.id}">
            ${fileIcon(f.type, 22)}
            <span class="pub-ws-info"><strong>${esc(f.name)}</strong><span>${esc(TYPES[f.type]?.label || f.type)}</span></span>
          </button>`).join('')}
        </div>

        <div class="pub-create-opts" id="psCreateOpts">
          <div class="pub-field-block">
            <span class="pub-label">Type</span>
            <div class="pub-pills" id="psKindPills">
              ${KINDS.map(([k, lbl, ic]) => `<button type="button" class="pub-pill${st.cat === k ? ' is-active' : ''}" data-ps-kind="${k}">${kitIcon(ic, 12)}<span>${lbl}</span></button>`).join('')}
            </div>
          </div>
          <div class="pub-field-block" id="psFormatBlock">
            <span class="pub-label">Format</span>
            <div class="pub-pills" id="psFormatPills">
              ${FORMATS.map((ft) => `<button type="button" class="pub-pill${st.type === ft ? ' is-active' : ''}" data-ps-format="${ft}">${fileIcon(ft, 15)}<span>${TYPES[ft]?.label || ft}</span></button>`).join('')}
            </div>
          </div>
        </div>

        <div class="pub-field-block">
          <label class="pub-label" for="psTitle">Title</label>
          <input id="psTitle" class="pub-input" type="text" placeholder="e.g. Q2 Product Launch Brief" autocomplete="off" />
        </div>
        <div class="pub-field-block">
          <label class="pub-label" for="psDesc">Description</label>
          <textarea id="psDesc" class="pub-textarea" rows="3" placeholder="What does this help teams accomplish?"></textarea>
        </div>

        <div class="pub-field-block">
          <span class="pub-label">Visibility</span>
          <div class="pub-vis-grid">
            <button type="button" class="pub-vis-card is-active" data-ps-scope="org" aria-pressed="true">
              <div class="pub-vis-top">${kitIcon('person.3', 14)}<strong>Organization</strong></div>
              <span>Zoom Inc. teammates only</span>
            </button>
            <button type="button" class="pub-vis-card" data-ps-scope="public" aria-pressed="false">
              <div class="pub-vis-top">${kitIcon('globe', 14)}<strong>Public</strong></div>
              <span>Everyone on Explore &amp; channel</span>
            </button>
          </div>
        </div>
      </div>

      <div class="pub-studio-right">
        <div class="pub-preview-kicker">Live preview</div>
        <article class="card resource-card pub-live-card" id="psLiveCard">
          <div class="pub-live-art">
            <img id="psLiveCover" class="cover-img" src="${esc(st.cover)}" alt="" draggable="false" />
            <span class="art-icon-pill" id="psLiveBadge">${fileIcon(st.type, 18)}</span>
          </div>
          <div class="pub-live-body">
            <div class="pub-live-title" id="psLiveTitle">Untitled creation</div>
            <div class="pub-live-foot">
              <span class="pub-live-author"><img class="ex-detail-av-img" src="assets/avatar.png" width="18" height="18" alt="" /><span>S. Bixing</span><span class="ex-scope-tag" id="psLiveScope">Org</span></span>
              <span class="pub-live-views">0 views</span>
            </div>
            <div class="pub-live-metrics">
              <span>${kitIcon('hand.thumbsup', 11)} 0</span>
              <span>${kitIcon('text.bubble', 11)} 0</span>
              <span>${kitIcon('star', 11)} 0</span>
            </div>
          </div>
        </article>

        <div class="pub-swatches-block">
          <span class="pub-label">Cover</span>
          <div class="pub-swatches">
            ${COVER_SWATCHES.map((sw, i) => `<button type="button" class="pub-swatch${i === 0 ? ' is-active' : ''}" data-ps-cover="${esc(sw.src)}" title="${esc(sw.label)}" aria-label="${esc(sw.label)} cover"><img src="${esc(sw.src)}" alt="" draggable="false" /></button>`).join('')}
          </div>
        </div>

        <div class="pub-studio-foot">
          <button type="button" class="lg-btn lg-btn-glass" data-close-dialog>Cancel</button>
          <button type="button" class="lg-btn lg-btn-primary" id="psPublishBtn">Publish to Explore</button>
        </div>
      </div>
    </div>`;

    showDialog('Publish to Explore', html, { wide: true, footer: false });
    dialog.classList.add('is-publish-studio');

    const root = $('#pubStudio', dialog);
    if (!root) return;
    const titleInp = $('#psTitle', root);
    const descInp = $('#psDesc', root);
    const syncPreview = () => {
      const effectiveType = st.cat === 'skills' ? 'skill' : st.cat === 'images' ? 'image' : st.cat === 'videos' ? 'video' : st.type;
      $('#psFormatBlock', root).hidden = !['templates', 'community'].includes(st.cat);
      $('#psLiveCover', root).src = st.cover;
      $('#psLiveBadge', root).innerHTML = effectiveType === 'skill' ? kitIcon('slider.horizontal.3', 15, 'tint-ai') : effectiveType === 'image' ? kitIcon('photo', 15) : fileIcon(effectiveType, 18);
      $('#psLiveTitle', root).textContent = st.title.trim() || 'Untitled creation';
      const sc = $('#psLiveScope', root);
      sc.textContent = st.scope === 'public' ? 'Public' : 'Org';
      sc.classList.toggle('is-public', st.scope === 'public');
    };

    root.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      const bd = b.dataset;
      if (bd.psSource) {
        st.source = bd.psSource;
        $$('[data-ps-source]', root).forEach((x) => x.setAttribute('aria-selected', String(x.dataset.psSource === st.source)));
        $('#psWsPicker', root).hidden = st.source !== 'workspace';
        $('#psCreateOpts', root).hidden = st.source !== 'create';
        return;
      }
      if (bd.psFile) {
        const f = files.find((x) => x.id === bd.psFile);
        if (!f) return;
        st.fileId = f.id;
        st.title = f.name;
        st.type = FORMATS.includes(f.type) ? f.type : 'canvas';
        st.cat = f.type === 'slides' ? 'community' : 'templates';
        titleInp.value = f.name;
        $$('[data-ps-file]', root).forEach((x) => x.classList.toggle('is-active', x.dataset.psFile === f.id));
        syncPreview();
        return;
      }
      if (bd.psKind) {
        st.cat = bd.psKind;
        $$('[data-ps-kind]', root).forEach((x) => x.classList.toggle('is-active', x.dataset.psKind === st.cat));
        syncPreview();
        return;
      }
      if (bd.psFormat) {
        st.type = bd.psFormat;
        $$('[data-ps-format]', root).forEach((x) => x.classList.toggle('is-active', x.dataset.psFormat === st.type));
        syncPreview();
        return;
      }
      if (bd.psScope) {
        st.scope = bd.psScope;
        $$('[data-ps-scope]', root).forEach((x) => {
          const active = x.dataset.psScope === st.scope;
          x.classList.toggle('is-active', active);
          x.setAttribute('aria-pressed', String(active));
        });
        syncPreview();
        return;
      }
      if (bd.psCover) {
        st.cover = bd.psCover;
        $$('[data-ps-cover]', root).forEach((x) => x.classList.toggle('is-active', x.dataset.psCover === st.cover));
        syncPreview();
        return;
      }
      if (b.id === 'psPublishBtn') {
        const title = (titleInp.value || '').trim();
        if (!title) { titleInp.focus(); toast('Add a title to publish'); return; }
        const effectiveType = st.cat === 'skills' ? 'skill' : st.cat === 'images' ? 'image' : st.cat === 'videos' ? 'video' : st.type;
        const item = {
          id: 'u-' + Date.now(),
          publishedFileId: st.source === 'workspace' && st.fileId ? st.fileId : undefined,
          cat: st.cat,
          type: effectiveType,
          category: 'Product',
          title,
          author: 'S. Bixing',
          scope: st.scope,
          views: '1',
          uses: '1',
          likes: '0',
          upvotes: 0,
          dur: st.cat === 'videos' ? '02:30' : undefined,
          published: 'Just now',
          desc: (descInp.value || '').trim() || 'Published by S. Bixing',
          overview: (descInp.value || '').trim() || 'Published by S. Bixing',
          cover: st.cover,
          mine: true,
        };
        explore.unshift(item);
        userContributions.unshift(item);
        store.set('userContributions', userContributions);
        dialog.classList.remove('is-publish-studio');
        dialog.close();
        toast(`Published "${title}" to Explore`);
        if (parseHash().parts[0] === 'explore') route();
        else location.hash = '#/explore';
      }
    });
    titleInp.addEventListener('input', () => { st.title = titleInp.value; syncPreview(); });
    descInp.addEventListener('input', () => { st.desc = descInp.value; });
    syncPreview();
    requestAnimationFrame(() => titleInp.focus());
  }

  let galleryModalCat = 'Recommended';
  let galleryModalQ = '';
  const GALLERY_RAIL = [
    { group: '', items: ['Recommended'] },
    { group: 'My workspace', items: ['Created by me', 'Shared with me', 'Shared with company'] },
    { group: 'Products', items: ['Canvas', 'Slides', 'Sheets', 'Paper', 'Whiteboards', 'Webpages'] },
    { group: 'Community', items: ['Meetings', 'Projects', 'Documentation', 'Product', 'Design', 'Engineering', 'Marketing', 'Sales', 'HR', 'Productivity'] },
  ];

  function galleryCatalogItems() {
    const order = ['canvas', 'slides', 'sheets', 'paper'];
    const buckets = order.map((pType) => (PRODUCTS[pType]?.templates || []).map((tpl, idx) => ({
      id: `pm-${pType}-${idx}`,
      title: tpl.title,
      type: pType,
      author: `Zoom ${TYPES[pType].label}`,
      verified: true,
      category: pType === 'sheets' ? 'Projects' : pType === 'slides' ? 'Marketing' : pType === 'paper' ? 'Documentation' : 'Product',
      scope: 'public',
      miniTpl: tpl,
    })));
    const prodMini = [];
    const maxLen = Math.max(...buckets.map((b) => b.length));
    for (let i = 0; i < maxLen; i++) {
      for (const b of buckets) { if (b[i]) prodMini.push(b[i]); }
    }
    const exTpls = explore.filter((e) => e.cat === 'templates' || e.cat === 'community').map((e) => ({
      id: e.id,
      title: cleanExploreTitle(e.title),
      type: e.type || 'canvas',
      author: e.author,
      verified: /^Zoom/i.test(e.author) || e.scope === 'org',
      category: e.category || (e.cat === 'community' ? 'Productivity' : 'Product'),
      scope: e.scope,
      mine: e.mine || e.author === 'S. Bixing',
      cover: e.cover,
      desc: e.overview || e.desc || '',
    }));
    return [...prodMini, ...exTpls];
  }

  function filterGalleryItems(cat, q) {
    const all = galleryCatalogItems();
    const ql = (q || '').trim().toLowerCase();
    return all.filter((it) => {
      if (ql && !`${it.title} ${it.author} ${it.category} ${it.type}`.toLowerCase().includes(ql)) return false;
      if (cat === 'Recommended') return true;
      if (cat === 'Created by me') return !!it.mine;
      if (cat === 'Shared with me') return it.scope === 'org';
      if (cat === 'Shared with company') return it.scope === 'org' || it.verified;
      const prodMap = { Canvas: 'canvas', Slides: 'slides', Sheets: 'sheets', Paper: 'paper', Whiteboards: 'whiteboard', Webpages: 'webpage' };
      if (prodMap[cat]) return it.type === prodMap[cat];
      if (cat === 'Meetings') return /meeting|agenda|minutes|sync/i.test(it.title) || it.category === 'Meetings';
      if (cat === 'Projects') return /project|gantt|timeline|kanban|tracker|plan/i.test(it.title) || it.category === 'Projects';
      if (cat === 'Documentation') return /doc|prd|report|wiki|letter|resume/i.test(it.title) || it.category === 'Documentation';
      if (cat === 'Sales') return /sales|crm|pitch|discovery|proposal/i.test(it.title) || it.category === 'Sales';
      if (cat === 'HR') return /offer|job|resume|onboarding|retro|appreciation|family/i.test(it.title);
      if (cat === 'Productivity') return true;
      return it.category.toLowerCase() === cat.toLowerCase() || it.title.toLowerCase().includes(cat.toLowerCase());
    }).slice(0, 24);
  }

  function renderGalleryGridHtml() {
    const items = filterGalleryItems(galleryModalCat, galleryModalQ);
    if (!items.length) return `<div class="empty"><div class="empty-ic">${kitIcon('magnifyingglass', 24)}</div><span>No matching templates</span></div>`;
    return `<div class="gallery-grid">${items.map((it) => `<article class="gallery-card">
      <div class="gallery-card-art">
        ${it.miniTpl ? miniTemplateArt(it.miniTpl) : `<img class="cover-img" src="${esc(it.cover || 'assets/covers/cover-document.jpg')}" alt="" draggable="false" />`}
        <div class="gallery-card-hover">
          <button type="button" class="gallery-more-btn" data-gallery-preview="${esc(it.id)}" aria-label="Preview">${kitIcon('ellipsis', 15)}</button>
          <button type="button" class="lg-btn lg-btn-primary gallery-use-btn" data-gallery-use-type="${esc(it.type)}" data-gallery-use-title="${esc(it.title)}">Use</button>
        </div>
      </div>
      <div class="gallery-card-meta">
        <span class="gallery-card-title">${esc(it.title)}</span>
        <span class="gallery-card-author">${esc(it.author)}${it.verified ? kitIcon('checkmark.circle.fill', 12, 'tint-canvas') : ''}</span>
      </div>
    </article>`).join('')}</div>`;
  }

  function openTemplatesModal(initialCategory = 'Recommended') {
    galleryModalCat = initialCategory || 'Recommended';
    galleryModalQ = '';
    dialog.classList.remove('is-auth-modal', 'is-settings-modal', 'is-plans-modal'); dialog.classList.add('is-gallery-modal');
    dialog.innerHTML = `<div class="gallery-modal">
      <header class="gallery-modal-head">
        <div class="gallery-modal-brand">${kitIcon('square.grid.2x2', 18)}<span>Gallery</span></div>
        <div class="gallery-modal-search">
          ${kitIcon('magnifyingglass', 15)}
          <input id="galleryModalQ" type="search" placeholder="Search templates…" autocomplete="off" />
          <button type="button" class="gallery-search-clear" id="galleryClearBtn" hidden aria-label="Clear search">${kitIcon('xmark', 12)}</button>
        </div>
        <div class="gallery-modal-actions">
          <button type="button" class="lg-btn lg-btn-primary" data-open-contribute="templates">${kitIcon('plus', 14)}<span>New template</span></button>
          <button type="button" class="gallery-close-btn" data-close-dialog aria-label="Close">${kitIcon('xmark', 16)}</button>
        </div>
      </header>
      <div class="gallery-modal-body">
        <nav class="gallery-rail" aria-label="Template categories">
          ${GALLERY_RAIL.map((sec) => `<div class="gallery-rail-group">
            ${sec.group ? `<div class="gallery-rail-label">${esc(sec.group)}</div>` : ''}
            ${sec.items.map((name) => `<button type="button" class="gallery-rail-item" data-gallery-cat="${esc(name)}" aria-selected="${galleryModalCat === name}">${esc(name)}</button>`).join('')}
          </div>`).join('')}
        </nav>
        <section class="gallery-content">
          <h2 class="gallery-content-title" id="galleryCatTitle">${esc(galleryModalCat)}</h2>
          <div id="galleryGridHost">${renderGalleryGridHtml()}</div>
        </section>
      </div>
    </div>`;
    if (!dialog.open) dialog.showModal();
    refreshGlass(dialog);
    const inp = $('#galleryModalQ', dialog);
    const clr = $('#galleryClearBtn', dialog);
    if (inp) {
      inp.addEventListener('input', () => {
        galleryModalQ = inp.value;
        if (clr) clr.hidden = !galleryModalQ;
        $('#galleryGridHost', dialog).innerHTML = renderGalleryGridHtml();
      });
    }
    if (clr) clr.addEventListener('click', () => {
      galleryModalQ = '';
      if (inp) { inp.value = ''; inp.focus(); }
      clr.hidden = true;
      $('#galleryGridHost', dialog).innerHTML = renderGalleryGridHtml();
    });
  }

  function showTemplatePicker() { openTemplatesModal('Recommended'); }
  function _legacyShowTemplatePicker() {
    showDialog('Templates', actionList(homeTemplates.map(([title, type, topic], i) => ({
      title, detail: topic, attrs: `data-template="${i + 1}"`, icon: fileIcon(type, 22),
    }))));
  }

  function selectTemplate(id) {
    const template = homeTemplates[Number(id) - 1];
    if (!template) return;
    activeTemplate = template;
    selectedTool = template[1];
    promptMode = 'create';
    if (!promptDraft.trim()) promptDraft = template[3];
    if (dialog.open) dialog.close();
    if (parseHash().parts.length) location.hash = '#/';
    else {
      syncHomeUI();
      const pi = $('#promptInput');
      if (pi) { pi.value = promptDraft; pi.dispatchEvent(new Event('input')); pi.focus(); }
    }
    $('#view').scrollTo({ top: 0, behavior: 'auto' });
  }

  function chooseSources(kind) {
    const options = kind === 'meeting'
      ? meetings.map((m) => ({ title: m.title, detail: `${m.date} · ${m.host}`, attrs: `data-use-meeting="${m.id}"`, icon: fileIcon('video', 22) }))
      : files.map((f) => ({ title: f.name, detail: f.location, attrs: `data-use-file="${f.id}"`, icon: fileIcon(f.type, 22) }));
    const label = kind === 'meeting' ? 'Find a meeting' : 'Find a file';
    showDialog(kind === 'meeting' ? 'Add meeting' : 'Add file', options.length
      ? `<label class="inline-search dialog-search">${kitIcon('magnifyingglass', 16)}<input id="sourceQ" type="search" aria-label="${label}" placeholder="${label}" /></label>${actionList(options)}<p class="empty-inline" id="emptySources" hidden>No matches</p>`
      : '<p class="empty-inline">No files</p>');
    const filter = $('#sourceQ');
    filter?.addEventListener('input', () => {
      const query = filter.value.trim().toLowerCase();
      let count = 0;
      $$('.dialog-row', dialog).forEach((row) => {
        row.hidden = !row.textContent.toLowerCase().includes(query);
        if (!row.hidden) count++;
      });
      $('#emptySources').hidden = count > 0;
    });
  }

  function addSources(sources) {
    if (dialog.open) dialog.close();
    const product = currentProduct();
    const target = product ? productState(product).sources : promptSources;
    sources.forEach((source) => {
      if (!target.some((x) => x.title === source.title && x.href === source.href)) target.push(source);
    });
    if (product) rerender('#prodPrompt');
    else if (parseHash().parts.length) location.hash = '#/';
    else rerender('#promptInput');
  }

  const sourceFile = (f) => ({
    title: f.name,
    type: f.type,
    href: '#/file/' + f.id,
    excerpt: (f.content?.body || seedBody[f.id] || Object.values(fileContent(f).cells || {}).slice(0, 8).join(' · ') || `${TYPES[f.type].label} in ${f.location}.`).slice(0, 1200),
  });

  function questionSources(question, attached = []) {
    const options = [...files.map(sourceFile), ...meetings.flatMap((m) => meetingSources(m))];
    const noise = new Set(['what', 'did', 'about', 'find', 'from', 'that', 'with', 'the', 'are', 'was', 'for', 'can', 'you', 'summarize', 'show', 'please', 'tell', 'which', 'where', 'does', 'have', 'this', 'how']);
    const words = (question.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => w.length >= 3 && !noise.has(w));
    const score = (source) => words.reduce((n, w) => n + 3 * Number(source.title.toLowerCase().includes(w)) + Number(source.excerpt.toLowerCase().includes(w)), 0);
    const matches = options.map((s) => [s, score(s)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([s]) => s);
    return [...attached, ...matches.filter((s) => !attached.some((a) => a.href === s.href))].slice(0, 3);
  }

  /* ---------------- Ask AI (Live DeepSeek SSE Streaming + Local Fallback) ---------------- */
  function startQuestion(question, attached = [], skillId = undefined) {
    const isLive = Boolean(window.PiHarness?.streamAsk);
    const localMatches = questionSources(question, attached);
    const msg = {
      question,
      sources: localMatches,
      answer: '',
      reasoning: '',
      createdFile: null,
      streaming: isLive,
      skillId,
    };
    const thread = { id: 'q' + Date.now().toString(36), messages: [msg] };
    aiHistory.unshift(thread);
    store.set('aiHistory', aiHistory.slice(0, 30));
    location.hash = '#/assistant/' + thread.id;
    route();
    if (isLive) setTimeout(() => streamAssistantTurn(thread, 0, attached), 30);
  }

  function submitFollowup() {
    const field = $('#aiQuestion');
    const thread = aiHistory.find((q) => q.id === parseHash().parts[1]);
    const question = field?.value.trim();
    if (!thread || !question) return;
    const previous = thread.messages.at(-1).sources || [];
    const contextual = /\b(these|that|those|it|next steps|owners|decisions)\b/i.test(question) ? previous : [];
    const isLive = Boolean(window.PiHarness?.streamAsk);
    const msg = {
      question,
      sources: questionSources(question, contextual),
      answer: '',
      reasoning: '',
      createdFile: null,
      streaming: isLive,
    };
    thread.messages.push(msg);
    store.set('aiHistory', aiHistory.slice(0, 30));
    route();
    if (isLive) streamAssistantTurn(thread, thread.messages.length - 1, contextual);
    $('#aiQuestion')?.focus();
  }

  function updateChatSendBtn(running) {
    const btn = $('[data-followup], [data-chat-stop]', view);
    if (!btn) return;
    if (running) {
      btn.classList.add('is-stop');
      btn.setAttribute('aria-label', 'Stop generating');
      btn.removeAttribute('data-followup');
      btn.setAttribute('data-chat-stop', '');
      btn.innerHTML = kitIcon('stop.fill', 13);
    } else {
      btn.classList.remove('is-stop');
      btn.setAttribute('aria-label', 'Send');
      btn.removeAttribute('data-chat-stop');
      btn.setAttribute('data-followup', '');
      btn.innerHTML = kitIcon('arrow.up', 16);
    }
  }

  async function streamAssistantTurn(thread, msgIndex, attached = []) {
    if (!window.PiHarness) return;
    stopActiveChatStream();
    const msg = thread.messages[msgIndex];
    msg.running = true;
    msg.thinking = true;
    msg.thinkingMs = 0;
    msg.steps = msg.steps || [];
    msg.reasoning = '';
    msg.answer = '';
    msg.stopped = false;
    msg.processOpen = true;

    const priorHistory = thread.messages.slice(0, msgIndex).map((m) => ({
      question: m.question,
      answer: m.answer || (m.sources || []).map((s) => `${s.title}: ${s.excerpt}`).join('\n'),
    }));

    const startedAt = performance.now();
    updateChatSendBtn(true);

    const syncCard = () => {
      const card = $(`[data-msg-idx="${msgIndex}"]`, view);
      if (!card) return;
      const ph = $('.chat-process-host', card);
      if (ph) ph.innerHTML = renderAiProcessCardHtml(msg);
      const prose = $('.answer-prose', card);
      if (prose) {
        prose.innerHTML = msg.answer ? (msg.running ? appendInlineCaret(renderAnswerHtml(msg.answer), 'ai-caret') : renderAnswerHtml(msg.answer)) : '';
      }
      if (view && view.scrollHeight - view.scrollTop - view.clientHeight < 180) {
        view.scrollTop = view.scrollHeight;
      }
    };

    const timer = setInterval(() => {
      if (!msg.running || !msg.thinking) return;
      msg.thinkingMs = Math.round(performance.now() - startedAt);
      const lbl = $(`[data-msg-idx="${msgIndex}"] .ai-proc-label`, view);
      if (lbl) lbl.textContent = `Thinking… ${(msg.thinkingMs / 1000).toFixed(1)}s`;
    }, 120);

    const handle = window.PiHarness.streamAsk({
      prompt: msg.question,
      history: priorHistory,
      sources: attached,
      skillId: msg.skillId,
      onEvent(ev) {
        if (!ev) return;
        if (ev.type === 'thinking_start') {
          msg.thinking = true;
          syncCard();
        } else if (ev.type === 'thinking_delta') {
          msg.reasoning = ev.full || (msg.reasoning + (ev.delta || ''));
          syncCard();
        } else if (ev.type === 'thinking_done') {
          msg.thinking = false;
          msg.thinkingMs = ev.durationMs || Math.round(performance.now() - startedAt);
          if (ev.full) msg.reasoning = ev.full;
          syncCard();
        } else if (ev.type === 'step_start') {
          msg.thinking = false;
          if (!msg.steps.some((s) => s.id === ev.id)) {
            msg.steps.push({ id: ev.id, label: ev.label, icon: ev.icon, done: false, detail: '' });
          }
          syncCard();
        } else if (ev.type === 'step_done') {
          const st = msg.steps.find((s) => s.id === ev.id);
          if (st) { st.done = true; st.detail = ev.detail || ''; if (ev.label) st.label = ev.label; }
          syncCard();
        } else if (ev.type === 'answer_delta') {
          msg.answer = ev.full || (msg.answer + (ev.delta || ''));
          syncCard();
        } else if (ev.type === 'answer_done') {
          if (ev.full) msg.answer = ev.full;
          if (ev.sources?.length) msg.sources = ev.sources;
          syncCard();
        } else if (ev.type === 'aborted') {
          msg.stopped = true;
        }
      },
    });

    activeChatStream = { handle, timer, threadId: thread.id, msgIndex };
    const res = await handle;
    clearInterval(timer);
    if (activeChatStream?.threadId === thread.id && activeChatStream?.msgIndex === msgIndex) activeChatStream = null;

    msg.streaming = false;
    msg.running = false;
    msg.thinking = false;
    if (!msg.thinkingMs) msg.thinkingMs = Math.round(performance.now() - startedAt);
    if (res?.aborted) msg.stopped = true;
    else {
      if (res?.error) msg.error = res.error;
      if (res?.answer) msg.answer = res.answer;
      if (res?.reasoning) msg.reasoning = res.reasoning;
      if (res?.sources?.length) msg.sources = res.sources;
      if (res?.createdFile) msg.createdFile = { id: res.createdFile.id, name: res.createdFile.name, type: res.createdFile.type };
    }
    updateChatSendBtn(false);
    store.set('aiHistory', aiHistory.slice(0, 30));
    if (location.hash === '#/assistant/' + thread.id) route();
  }

  function renderAnswerHtml(text) {
    const src = String(text || '').replace(/\r\n?/g, '\n').trim();
    if (!src) return '<p>Thinking…</p>';
    const formatInline = (line) => line.split(/(`[^`\n]+`)/g).map((seg) => {
      if (seg.startsWith('`') && seg.endsWith('`') && seg.length > 2) {
        return `<code>${esc(seg.slice(1, -1))}</code>`;
      }
      let s0 = esc(seg);
      if ((s0.match(/\*\*/g) || []).length % 2 === 1) s0 += '**';
      return s0
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
        .replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s.,;:!?)\]])/g, '$1<em>$2</em>');
    }).join('');

    const lines = src.split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      if (/^```/.test(line.trim())) {
        const code = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) { code.push(lines[i]); i++; }
        if (i < lines.length) i++;
        out.push(`<pre class="answer-code"><code>${esc(code.join('\n'))}</code></pre>`);
        continue;
      }
      const h = /^#{1,3}\s+(.+)$/.exec(line.trim());
      if (h) { out.push(`<h3 class="answer-h">${formatInline(h[1])}</h3>`); i++; continue; }
      if (/^\s*[-*•]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
          items.push(`<li>${formatInline(lines[i].replace(/^\s*[-*•]\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ul>${items.join('')}</ul>`);
        continue;
      }
      if (/^\s*\d+\.\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push(`<li>${formatInline(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ol>${items.join('')}</ol>`);
        continue;
      }
      if (/^>\s?/.test(line.trim())) {
        const q = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          q.push(formatInline(lines[i].trim().replace(/^>\s?/, '')));
          i++;
        }
        out.push(`<blockquote>${q.join('<br>')}</blockquote>`);
        continue;
      }
      const para = [];
      while (
        i < lines.length
        && lines[i].trim()
        && !/^```/.test(lines[i].trim())
        && !/^#{1,3}\s+/.test(lines[i].trim())
        && !/^\s*[-*•]\s+/.test(lines[i])
        && !/^\s*\d+\.\s+/.test(lines[i])
        && !/^>\s?/.test(lines[i].trim())
      ) {
        para.push(formatInline(lines[i]));
        i++;
      }
      out.push(`<p>${para.join('<br>')}</p>`);
    }
    return out.join('');
  }

  function sourcesMarkup(sources) {
    return (sources || []).map((source) => source.href
      ? `<button type="button" class="source-link" data-glass="pill" data-glass-interactive data-nav="${esc(source.href)}" data-close-source-dialog>${fileIcon(source.type || (source.href.includes('/meeting/') ? 'video' : 'canvas'), 16)}<span>${esc(source.title)}</span></button>`
      : `<span class="source-link">${fileIcon(source.type || 'canvas', 16)}<span>${esc(source.title)}</span></span>`).join('');
  }

  function pageAssistant(id) {
    const thread = aiHistory.find((q) => q.id === id);
    if (!thread) return pageNotFound();
    const title = thread.title || thread.messages[0]?.question || 'AI Companion';
    const lastIdx = thread.messages.length - 1;
    return `<div class="page assistant-page">
      <div class="assistant-conversation">${thread.messages.map((m, i) => {
        const { question, sources = [], answer = '', createdFile = null, streaming = false, running = false, stopped = false, error = '', feedback = '' } = m;
        const isLive = Boolean(streaming || running);
        const hasLiveAnswer = Boolean(answer || isLive);
        const showHistoryDivider = thread.messages.length > 1 && i === lastIdx - 1;
        return `<article data-msg-idx="${i}">
          <div class="question-message">${esc(question)}</div>
          <div class="answer-message">
            <div class="chat-process-host">${renderAiProcessCardHtml(m)}</div>
            ${hasLiveAnswer
              ? `<div class="answer-prose">${answer ? (isLive ? appendInlineCaret(renderAnswerHtml(answer), 'ai-caret') : renderAnswerHtml(answer)) : ''}</div>`
              : `<h2 class="section-heading">${sources.length ? 'From your workspace' : 'No matching sources'}</h2>
                 ${sources.length
                   ? sources.map((s) => `<div class="answer-source"><strong>${esc(s.title)}</strong><p>${esc(s.excerpt)}</p></div>`).join('')
                   : '<p class="answer-empty">Try another term</p>'}`}
            ${stopped ? '<span class="ai-stopped-tag">Stopped</span>' : ''}
            ${error ? `<p class="field-error">${esc(error)}</p>` : ''}
            ${createdFile ? `<div class="answer-created"><button type="button" class="source-link" data-glass="pill" data-glass-interactive data-nav="#/file/${esc(createdFile.id)}">${fileIcon(createdFile.type || 'canvas', 18)}<span>Open ${esc(createdFile.name)}</span>${kitIcon('chevron.right', 13)}</button></div>` : ''}
            ${sources.length && !isLive ? `<div class="sources">${sourcesMarkup(sources)}</div>` : ''}
            ${isLive ? '' : `<div class="answer-actions-bar">
              ${iconBtn('hand.thumbsup', 'Helpful', `data-chat-fb="${i}:up"`, `chat-act-btn${feedback === 'up' ? ' is-active' : ''}`, '', 15)}
              ${iconBtn('hand.thumbsdown', 'Not helpful', `data-chat-fb="${i}:down"`, `chat-act-btn${feedback === 'down' ? ' is-active' : ''}`, '', 15)}
              ${iconBtn('doc.on.doc', 'Copy response', `data-chat-copy="${i}"`, 'chat-act-btn', '', 15)}
              ${(sources.length || answer) && !createdFile ? `<button type="button" class="chat-canvas-btn" data-chat-create="canvas:${i}">${fileIcon('canvas', 15)}<span>Turn into Canvas</span></button><button type="button" class="chat-canvas-btn" data-chat-create="slides:${i}">${fileIcon('slides', 15)}<span>Turn into Slides</span></button>` : ''}
            </div>`}
          </div>
          ${showHistoryDivider ? '<div class="chat-history-divider"><span>History above</span></div>' : ''}
        </article>`;
      }).join('')}</div>
      <div class="ai-followup-wrap">
        <div class="ai-followup" data-glass="composer">
          <textarea id="aiQuestion" class="chat-input" rows="2" aria-label="Ask a follow-up" placeholder="Ask anything or press &quot;@&quot; for context."></textarea>
          <div class="chat-composer-bar">
            <button type="button" class="composer-icon-btn" id="attachBtn" data-glass="pill" data-glass-interactive aria-label="Add context" aria-haspopup="true" aria-expanded="false" title="Add context">${kitIcon('plus', 17)}</button>
            <button type="button" class="composer-send-circle" data-followup aria-label="Send">${kitIcon('arrow.up', 16)}</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  /* ---------------- export & upload (incl. drag-and-drop) ---------------- */
  function downloadText(name, contents, type = 'text/plain') {
    downloadUrl(name, URL.createObjectURL(new Blob([contents], { type })), true);
  }

  function exportFile(file) {
    if (file.type === 'upload' && file.attachment) {
      downloadUrl(file.uploadName || file.name, file.attachment);
      return;
    }
    const content = fileContent(file);
    if (file.type === 'webpage' && content.html) {
      downloadText(file.name + '.html', content.html, 'text/html');
      return;
    }
    if (file.type === 'sheets' || file.type === 'table') {
      const colLetters = Array.from({ length: content.cols || 8 }, (_, i) => colIndexToLetters(i));
      const csv = Array.from({ length: content.rows || 24 }, (_, row) => colLetters.map((column) => {
        const cell = content.cells?.[column + (row + 1)] ?? '';
        return '"' + String(cell).replaceAll('"', '""') + '"';
      }).join(',')).join('\n');
      downloadText(file.name + '.csv', csv, 'text/csv');
      return;
    }
    const text = file.type === 'slides' ? content.slides.map(({ title, body }) => title + '\n' + (body || '')).join('\n\n')
      : file.type === 'whiteboard' ? content.notes?.map(noteText).join('\n\n') : content.body;
    downloadText(file.name + '.txt', text ?? '');
  }

  function downloadUrl(name, url, revoke = false) {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    if (revoke) setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importFileList(selection, mode = 'files') {
    if (!selection.length) return;
    if (mode === 'context') {
      const sources = await Promise.all(selection.map(async (file) => ({
        title: file.name,
        type: 'upload',
        excerpt: /\.(txt|md|csv|tsv|json)$/i.test(file.name) ? await file.slice(0, 1800).text() : 'Attached file.',
      })));
      addSources(sources);
      return;
    }
    const isFolder = mode === 'folder';
    const product = TYPES[mode] ? mode : null;
    const folderName = isFolder && selection[0].webkitRelativePath ? selection[0].webkitRelativePath.split('/')[0] : null;
    if (!selection.some((file) => file.size <= 450000)) { toast('Choose files under 450 KB'); return; }
    let destination = null;
    if (folderName) {
      let name = folderName;
      for (let copy = 2; folders.some((folder) => folder.name.toLowerCase() === name.toLowerCase()); copy++) name = `${folderName} (${copy})`;
      destination = { id: 'local-' + Date.now().toString(36), name, color: '#007aff', owner: PEOPLE[0].name, members: 1, updated: 'Today' };
      folders.push(destination);
      store.set('newFolders', folders.filter((item) => item.id.startsWith('local-')));
    }
    const imported = [];
    let count = 0;
    for (const file of selection) {
      if (file.size > 450000 || count >= 40) continue;
      const textual = /\.(txt|md|csv|tsv|json|html)$/i.test(file.name);
      const tableFile = /\.(csv|tsv)$/i.test(file.name);
      const htmlFile = /\.html?$/i.test(file.name);
      const type = htmlFile ? 'webpage' : product === 'sheets' && !tableFile ? 'upload' : product && textual ? product : tableFile ? 'sheets' : textual ? 'paper' : 'upload';
      const body = textual ? await file.text() : '';
      const content = htmlFile ? { html: body, body } : { body };
      if (type === 'slides' && body) {
        content.slides = body.split(/\n\s*\n/).filter((section) => section.trim()).map((section, idx) => {
          const [title, ...lines] = section.trim().split('\n');
          return { layout: idx === 0 ? 'cover' : 'bullets', title, body: lines.join('\n') };
        });
      }
      if (type === 'sheets' && textual) {
        content.cells = {};
        body.split(/\r?\n/).slice(0, 24).forEach((line, i) => {
          line.split(file.name.endsWith('.tsv') ? '\t' : /,(?=(?:[^"]*"[^"]*")*[^"]*$)/).slice(0, 8).forEach((cell, j) => {
            content.cells['ABCDEFGH'[j] + (i + 1)] = cell.replace(/^"|"$/g, '').replace(/""/g, '"');
          });
        });
      }
      const attachment = type !== 'upload' ? undefined : await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
      const options = { content, attachment, size: file.size, uploadName: file.name };
      if (destination) {
        options.location = destination.name;
        options.container = 'folder:' + destination.id;
      }
      imported.push(createFile(type, file.name, options, { open: false }));
      count++;
    }
    if (destination) location.hash = '#/folder/' + destination.id;
    else if (count === 1) location.hash = '#/file/' + imported[0].id;
    else if (count) { location.hash = '#/files?tab=mine'; route(); }
    const unpersisted = imported.filter((file) => failedSaves.has(file.id)).length;
    if (unpersisted) toast(`${unpersisted} files exceeded storage limit`);
    else if (count < selection.length) toast(`${count} imported · 450 KB / 40 file limit`);
    else toast(`${count} ${count === 1 ? 'file' : 'files'} imported`);
  }

  const upload = $('#workUpload');
  let uploadTarget = 'files';
  upload.addEventListener('change', async () => {
    const selection = [...upload.files];
    upload.value = '';
    await importFileList(selection, uploadTarget);
  });

  // Drag-and-drop upload scrim
  const dropScrim = $('#dropScrim');
  let dragDepth = 0;
  const canDropRoute = () => ['files', 'space', 'folder'].includes(parseHash().parts[0]);
  view.addEventListener('dragenter', (e) => {
    if (!canDropRoute() || !e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepth++;
    if (dropScrim.hidden) { dropScrim.hidden = false; refreshGlass(dropScrim); }
  });
  view.addEventListener('dragover', (e) => {
    if (!canDropRoute() || !e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });
  view.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropScrim.hidden = true;
  });
  view.addEventListener('drop', (e) => {
    if (!canDropRoute()) return;
    e.preventDefault();
    dragDepth = 0;
    dropScrim.hidden = true;
    const dropped = [...(e.dataTransfer?.files || [])];
    if (dropped.length) importFileList(dropped, 'files');
  });

  /* ---------------- Share, Settings (with DeepSeek), Storage, Trash ---------------- */
  const shareLinkModes = store.get('shareLinkMode', {});
  let shareDraftRole = 'Can edit';

  function shareTarget(kind, id) {
    const target = findPinTarget({ kind, id });
    if (!target) return;
    const key = kind + ':' + id;
    const link = new URL('#/' + kind + '/' + id, location.href).href;
    const displayUrl = `zoom.work/${kind}/${id}`;
    const people = access[key] || [];
    const linkOpen = shareLinkModes[key] !== 'restricted';

    showDialog(`Share “${target.name}”`, `<div class="share-sheet">
      <form class="share-invite-bar" id="shareInviteForm">
        <input id="shareEmail" class="share-email-input" type="email" placeholder="Add people by email…" autocomplete="off" aria-label="Email address" />
        <button type="button" class="share-role-pill" id="shareRoleBtn" data-share-draft-role>${esc(shareDraftRole)}${kitIcon('chevron.down', 11)}</button>
        <button type="submit" class="lg-btn lg-btn-primary share-invite-btn">Send invite</button>
      </form>
      <p id="dialogError" class="field-error share-err" role="alert"></p>

      <div class="share-section-label">People with access</div>
      <div class="share-people-card">
        <div class="share-person-row">
          <img class="share-person-av" src="assets/avatar.png" alt="S. Bixing" width="32" height="32" draggable="false" />
          <div class="share-person-info"><strong>S. Bixing</strong><span>s.bixing@zoom.us</span></div>
          <span class="share-owner-tag">Owner</span>
        </div>
        ${people.map(({ email, role }) => `<div class="share-person-row">
          ${av(email, 32)}
          <div class="share-person-info"><strong>${esc(email)}</strong><span>Collaborator</span></div>
          <button type="button" class="share-role-pill is-row" data-share-toggle-role="${esc(key)}|${esc(email)}" title="Change permission">${esc(role)}${kitIcon('chevron.down', 10)}</button>
          <button type="button" class="share-remove-btn" data-share-remove="${esc(key)}|${esc(email)}" aria-label="Remove ${esc(email)}">${kitIcon('xmark', 12)}</button>
        </div>`).join('')}
      </div>

      <div class="share-link-bar">
        <button type="button" class="share-link-toggle" data-share-link-mode="${esc(key)}">
          <span class="share-link-ic${linkOpen ? ' is-open' : ''}">${kitIcon(linkOpen ? 'globe' : 'shield', 16)}</span>
          <span class="share-link-copy">
            <strong>${linkOpen ? 'Anyone with the link' : 'Only invited people'}</strong>
            <span>${linkOpen ? `Can view · ${displayUrl}` : `Restricted · ${displayUrl}`}</span>
          </span>
        </button>
        <button type="button" class="lg-btn lg-btn-glass share-copy-btn" data-glass="pill" data-glass-interactive data-share-copy="${esc(link)}">${kitIcon('link', 14)}<span>Copy link</span></button>
      </div>
    </div>`, { footer: false, wide: true });

    const form = $('#shareInviteForm', dialog);
    if (form) form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const email = ($('#shareEmail', dialog)?.value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        const err = $('#dialogError', dialog);
        if (err) err.textContent = 'Enter a valid email address.';
        $('#shareEmail', dialog)?.focus();
        return;
      }
      access[key] = [...people.filter((p) => p.email.toLowerCase() !== email.toLowerCase()), { email, role: shareDraftRole }];
      store.set('access', access);
      toast(`Invited ${email}`);
      shareTarget(kind, id);
    });
  }

  let settingsTab = 'appearance';
  let aiEndpointOpen = false;

  function renderSettingsPane(tab) {
    const aiCfg = window.PiHarness?.getConfig?.() || { apiKey: '', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' };
    const dotClass = aiTestState === 'error' ? 'is-error' : (aiTestState === 'ok' || aiCfg.apiKey) ? 'is-ready' : 'is-idle';
    const statusLabel = aiTestState === 'testing' ? 'Testing…' : aiTestState === 'error' ? 'Error' : (aiTestState === 'ok' || aiCfg.apiKey) ? 'Connected' : 'Not set';
    const isReasoner = aiCfg.model === 'deepseek-reasoner';

    if (tab === 'ai') {
      return `<h2 class="settings-pane-title">AI &amp; DeepSeek</h2>
        <div class="settings-card settings-ai-master-card">
          <div class="settings-row-inline">
            <div class="settings-ai-master-copy">
              <span class="settings-ai-master-title">AI features</span>
              
            </div>
            <button type="button" id="aiEnabledToggle" class="settings-switch" role="switch" aria-checked="${aiEnabled}" data-settings-toggle-ai aria-label="Enable AI features"></button>
          </div>
        </div>
        ${aiEnabled ? `<div class="settings-card">
          <div class="settings-ai-head">
            <div class="settings-ai-id">
              <span class="settings-ai-squircle">${aiBrandIcon('deepseek', 18)}</span>
              <div>
                <div class="settings-ai-name">DeepSeek API</div>
                <div class="settings-ai-status-line"><span class="ai-status-dot ${dotClass}" id="aiStatusDot"></span><span id="aiStatusText">${statusLabel}</span></div>
              </div>
            </div>
            <button type="button" class="lg-btn lg-btn-subtle settings-test-btn" id="aiTestBtn" data-ai-test>Test</button>
          </div>
          <div class="settings-row-stack">
            <label class="settings-field-label" for="aiApiKey">API key</label>
            <div class="settings-key-wrap">
              <input id="aiApiKey" class="settings-recessed-input" type="${aiKeyVisible ? 'text' : 'password'}" autocomplete="off" spellcheck="false" placeholder="sk-…" value="${esc(aiCfg.apiKey)}" />
              <button type="button" class="settings-eye-btn" data-toggle-key-vis aria-label="${aiKeyVisible ? 'Hide key' : 'Show key'}">${kitIcon(aiKeyVisible ? 'eye.slash' : 'eye', 16)}</button>
            </div>
          </div>
          <div class="settings-row-inline">
            <span class="settings-row-label">Default model</span>
            <div class="apple-seg-tabs ai-model-seg" data-glass="segmented" data-glass-key="ai-model" data-lg-key="ai-model" role="group" aria-label="DeepSeek model">
              <button type="button" class="apple-seg-tab" data-ai-model="deepseek-chat" aria-pressed="${!isReasoner}">Chat</button>
              <button type="button" class="apple-seg-tab" data-ai-model="deepseek-reasoner" aria-pressed="${isReasoner}">Reasoner</button>
            </div>
          </div>
          <div class="settings-endpoint-sec">
            <button type="button" class="settings-disclosure-btn${aiEndpointOpen ? ' is-open' : ''}" data-settings-endpoint aria-expanded="${aiEndpointOpen}">
              ${kitIcon('chevron.right', 11)}
              <span>Custom endpoint</span>
            </button>
            <div class="settings-endpoint-body" id="aiEndpointBody"${aiEndpointOpen ? '' : ' hidden'}>
              <div class="settings-key-wrap">
                <input id="aiBaseUrl" class="settings-recessed-input" type="url" autocomplete="off" spellcheck="false" aria-label="Base URL" placeholder="https://api.deepseek.com" value="${esc(aiCfg.baseUrl)}" />
                <button type="button" class="settings-reset-link" data-ai-reset-url>Reset</button>
              </div>
            </div>
          </div>
        </div>
` : ''}`;
    }

    if (tab === 'account') {
      return `<h2 class="settings-pane-title">Account</h2>
        <div class="settings-card">
          <div class="settings-acct-hero">
            ${signedOut ? `<span class="settings-guest-av">${kitIcon('person.circle', 34)}</span>` : `<img class="settings-acct-av" src="assets/avatar.png" alt="S. Bixing" width="56" height="56" draggable="false" />`}
            <div class="settings-acct-info">
              <div class="settings-acct-name">${signedOut ? 'Guest' : 'S. Bixing'}</div>
              <div class="settings-acct-email">${signedOut ? 'Not signed in' : 's.bixing@zoom.us'}</div>
              ${signedOut ? '' : '<div class="settings-acct-email">Zoom Workplace Pro</div>'}
            </div>
          </div>
        </div>
        <div class="settings-card settings-action-card">
          ${signedOut
            ? `<button type="button" class="settings-nav-row is-primary" data-open-auth="signin"><span>Sign in to Zoom Work</span>${kitIcon('chevron.right', 13)}</button>`
            : `<a class="settings-nav-row" href="https://zoom.us/profile" target="_blank" rel="noopener"><span>Manage Zoom account</span>${kitIcon('arrow.up.right', 13)}</a>
               <button type="button" class="settings-nav-row is-destructive" data-sign-out><span>Sign out</span></button>`}
        </div>`;
    }

    if (tab === 'storage') {
      const segs = [
        { label: 'Canvas', gb: '4.8 GB', pct: 9.6, color: '#0A84FF' },
        { label: 'Slides', gb: '3.6 GB', pct: 7.2, color: '#FF5E57' },
        { label: 'Sheets', gb: '2.1 GB', pct: 4.2, color: '#34C759' },
        { label: 'Recordings', gb: '3.7 GB', pct: 7.4, color: '#AF52DE' },
      ];
      return `<h2 class="settings-pane-title">Storage &amp; Data</h2>
        <div class="settings-card">
          <div class="settings-storage-head">
            <strong>14.2 GB</strong><span>of 50 GB used</span>
          </div>
          <div class="settings-storage-bar" role="progressbar" aria-label="Storage used" aria-valuenow="28" aria-valuemin="0" aria-valuemax="100">
            ${segs.map((sg) => `<span style="width:${sg.pct * 2.4}%;background:${sg.color}" title="${sg.label}: ${sg.gb}"></span>`).join('')}
          </div>
          <div class="settings-storage-legend">
            ${segs.map((sg) => `<span class="settings-legend-item"><i style="background:${sg.color}"></i>${sg.label}</span>`).join('')}
          </div>
        </div>
        <div class="settings-card settings-action-card">
          <button type="button" class="settings-nav-row" data-dialog-nav="#/storage"><span>Manage storage</span>${kitIcon('chevron.right', 13)}</button>
          <button type="button" class="settings-nav-row" data-dialog-nav="#/trash"><span>Trash</span>${kitIcon('chevron.right', 13)}</button>
        </div>`;
    }

    // Default: Appearance pane
    const modes = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']];
    const miniDesk = (cls) => `<span class="dt-layer ${cls}"><span class="dt-sidebar"></span><span class="dt-canvas"><span class="dt-bar"></span><span class="dt-cards"><span></span><span></span></span></span></span>`;
    const pinnedOn = !hiddenNavGroups.has('pinnedList');
    return `<h2 class="settings-pane-title">Appearance</h2>
      <div class="settings-card">
        <div class="settings-card-label">Theme</div>
        <div class="settings-theme-grid" role="group" aria-label="Theme">${modes.map(([v, l]) => `<button type="button" class="settings-theme-opt" data-set-appearance="${v}" aria-pressed="${profile.appearance === v}">
          <span class="settings-theme-frame">
            <span class="desktop-thumb thumb-${v}" aria-hidden="true">
              ${v === 'system' ? miniDesk('dt-light') + miniDesk('dt-dark dt-split-clip') : miniDesk(v === 'dark' ? 'dt-dark' : 'dt-light')}
            </span>
          </span>
          <span class="settings-theme-label">${l}</span>
        </button>`).join('')}</div>
      </div>
      <div class="settings-card settings-action-card">
        <div class="settings-row-inline is-padded">
          <span class="settings-row-label">Show pinned items in sidebar</span>
          <button type="button" class="settings-switch" role="switch" aria-checked="${pinnedOn}" data-settings-toggle-pinned aria-label="Show pinned items"></button>
        </div>
        ${aiEnabled ? `<button type="button" class="settings-nav-row" data-settings-tab="ai">
          <span>Default AI model</span>
          <span class="settings-row-val">${isReasoner ? 'Reasoner' : 'Chat'}${kitIcon('chevron.right', 12)}</span>
        </button>` : ''}
      </div>`;
  }

  function bindSettingsPane() {
    const keyInput = $('#aiApiKey', dialog);
    const urlInput = $('#aiBaseUrl', dialog);
    const syncConfig = () => {
      if (!window.PiHarness) return;
      const cfg = window.PiHarness.setConfig({
        apiKey: keyInput?.value ?? '',
        baseUrl: urlInput?.value ?? 'https://api.deepseek.com',
      });
      aiTestState = 'idle';
      const dot = $('#aiStatusDot', dialog);
      const txt = $('#aiStatusText', dialog);
      const railDot = $('#settingsAiRailDot', dialog);
      if (dot) {
        dot.classList.remove('is-ready', 'is-error', 'is-idle');
        dot.classList.add(cfg.apiKey ? 'is-ready' : 'is-idle');
      }
      if (txt) txt.textContent = cfg.apiKey ? 'Connected' : 'Not set';
      if (railDot) railDot.hidden = !cfg.apiKey;
    };
    keyInput?.addEventListener('input', syncConfig);
    urlInput?.addEventListener('input', syncConfig);
  }

  let plansBilling = 'annual';
  let currentPlan = store.get('plan', 'pro');

  function openUpgradeModal() {
    const isAnnual = plansBilling === 'annual';
    const isBiz = currentPlan === 'business';
    closePopover();
    dialog.classList.remove('is-gallery-modal', 'is-auth-modal', 'is-settings-modal', 'wide');
    dialog.classList.add('is-plans-modal');
    dialog.setAttribute('aria-label', 'Upgrade Zoom Work');
    dialog.innerHTML = `<div class="plans-sheet">
      <button type="button" class="auth-close-btn" data-close-dialog aria-label="Close">${kitIcon('xmark', 13)}</button>
      <div class="plans-hero">
        <span class="plans-squircle">${kitIcon('gift', 22)}</span>
        <h2 class="plans-title">Upgrade Zoom Work</h2>
        <p class="plans-sub">${aiEnabled ? 'Unlimited AI Companion, shared storage, and enterprise spaces.' : 'Expand shared cloud storage, team collaboration, and enterprise controls.'}</p>
        <div class="plans-billing-wrap">
          <div class="apple-seg-tabs plans-billing-seg" data-glass="segmented" data-glass-key="plans-billing" data-lg-key="plans-billing" role="group" aria-label="Billing cycle">
            <button type="button" class="apple-seg-tab" data-plans-billing="monthly" aria-pressed="${!isAnnual}">Monthly</button>
            <button type="button" class="apple-seg-tab" data-plans-billing="annual" aria-pressed="${isAnnual}">Annual</button>
          </div>
          <span class="plans-save-badge">Save 17%</span>
        </div>
      </div>
      <div class="plans-grid">
        <article class="plan-card${!isBiz ? ' is-current' : ''}">
          <div class="plan-card-head">
            <h3>Workplace Pro</h3>
            ${!isBiz ? '<span class="plan-pill">Current plan</span>' : ''}
          </div>
          <div class="plan-price"><strong>${isAnnual ? '$13.33' : '$15.99'}</strong><span>/ user / mo</span></div>
          <ul class="plan-list">
            <li>${kitIcon('checkmark', 13)}<span>50 GB cloud storage</span></li>
            ${aiEnabled ? `<li>${kitIcon('checkmark', 13)}<span>AI Companion in Docs &amp; Meetings</span></li>` : ''}
            <li>${kitIcon('checkmark', 13)}<span>Unlimited Canvas, Paper, Sheets, Slides</span></li>
            <li>${kitIcon('checkmark', 13)}<span>Up to 100 meeting participants</span></li>
          </ul>
          <button type="button" class="lg-btn lg-btn-subtle plan-cta" ${!isBiz ? 'disabled' : 'data-select-plan="pro"'}>${!isBiz ? 'Current plan' : 'Switch to Pro'}</button>
        </article>
        <article class="plan-card is-featured${isBiz ? ' is-current' : ''}">
          <div class="plan-card-head">
            <h3>Workplace Business</h3>
            <span class="plan-pill is-accent">${isBiz ? 'Current plan' : 'Popular'}</span>
          </div>
          <div class="plan-price"><strong>${isAnnual ? '$18.32' : '$21.99'}</strong><span>/ user / mo</span></div>
          <ul class="plan-list">
            <li>${kitIcon('checkmark', 13)}<span>500 GB shared team storage</span></li>
            ${aiEnabled ? `<li>${kitIcon('checkmark', 13)}<span>Unlimited DeepSeek AI &amp; custom skills</span></li>` : ''}
            <li>${kitIcon('checkmark', 13)}<span>Org-wide Explore publishing &amp; templates</span></li>
            <li>${kitIcon('checkmark', 13)}<span>SSO, audit logs, and granular sharing</span></li>
          </ul>
          <button type="button" class="lg-btn lg-btn-primary plan-cta" ${isBiz ? 'disabled' : 'data-select-plan="business"'}>${isBiz ? 'Current plan' : 'Upgrade to Business'}</button>
        </article>
      </div>
      <div class="plans-foot">
        <a class="apple-link" href="https://www.zoom.com/en/pricing/" target="_blank" rel="noopener"><span>Compare all plans</span>${kitIcon('arrow.up.right', 12)}</a>
      </div>
    </div>`;
    if (!dialog.open) dialog.showModal();
    refreshGlass(dialog);
  }

  function openSettingsModal(initialTab = 'appearance') {
    settingsTab = ['appearance', 'ai', 'account', 'storage'].includes(initialTab) ? initialTab : 'appearance';
    const aiCfg = window.PiHarness?.getConfig?.() || { apiKey: '' };
    const hasKey = Boolean(aiCfg.apiKey);

    closePopover();
    dialog.classList.remove('is-gallery-modal', 'is-auth-modal', 'is-plans-modal', 'wide');
    dialog.classList.add('is-settings-modal');
    dialog.setAttribute('aria-label', 'Settings');
    dialog.innerHTML = `<div class="settings-shell">
      <button type="button" class="auth-close-btn settings-close-btn" data-close-dialog aria-label="Close">${kitIcon('xmark', 13)}</button>
      <aside class="settings-rail" aria-label="Settings sections">
        <button type="button" class="settings-rail-profile" data-settings-tab="account" aria-selected="${settingsTab === 'account'}">
          ${signedOut ? `<span class="settings-rail-guest">${kitIcon('person.circle', 28)}</span>` : `<img src="assets/avatar.png" alt="S. Bixing" width="36" height="36" draggable="false" />`}
          <span class="settings-rail-pid">
            <strong>${signedOut ? 'Sign in' : 'S. Bixing'}</strong>
            <span>${signedOut ? 'Zoom Work account' : 's.bixing@zoom.us'}</span>
          </span>
        </button>
        <nav class="settings-rail-nav">
          <button type="button" class="settings-rail-item" data-settings-tab="appearance" aria-selected="${settingsTab === 'appearance'}">${kitIcon('paintpalette', 16)}<span>Appearance</span></button>
          <button type="button" class="settings-rail-item" data-settings-tab="ai" aria-selected="${settingsTab === 'ai'}">${kitIcon('cpu', 16)}<span>AI &amp; DeepSeek</span><span class="settings-rail-dot" id="settingsAiRailDot"${hasKey ? '' : ' hidden'}></span></button>
          <button type="button" class="settings-rail-item" data-settings-tab="storage" aria-selected="${settingsTab === 'storage'}">${kitIcon('folder', 16)}<span>Storage &amp; Data</span></button>
        </nav>
      </aside>
      <section class="settings-pane" id="settingsPane">${renderSettingsPane(settingsTab)}</section>
    </div>`;
    if (!dialog.open) dialog.showModal();
    refreshGlass(dialog);
    bindSettingsPane();
  }

  function showSettings(tab) { openSettingsModal(tab || 'appearance'); }

  function pageStorage() {
    const localBytes = new Blob(Object.keys(localStorage).filter((key) => key.startsWith('zw:')).map((key) => localStorage.getItem(key))).size;
    const localKb = new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(localBytes / 1024);
    const segs = [
      { label: 'Canvas', gb: '4.8 GB', pct: 24, color: '#0A84FF' },
      { label: 'Slides', gb: '3.6 GB', pct: 18, color: '#FF5E57' },
      { label: 'Recordings', gb: '3.7 GB', pct: 19, color: '#AF52DE' },
      { label: 'Sheets', gb: '1.5 GB', pct: 8, color: '#34C759' },
      { label: 'Paper & other', gb: '0.6 GB', pct: 4, color: '#FF9F0A' },
    ];
    const cats = [
      { title: 'Canvas & Paper', icon: 'canvas', count: files.filter((f) => ['canvas', 'paper'].includes(f.type)).length, size: '5.4 GB', nav: '#/files' },
      { title: 'Slides', icon: 'slides', count: files.filter((f) => f.type === 'slides').length, size: '3.6 GB', nav: '#/slides' },
      { title: 'Sheets & Tables', icon: 'sheets', count: files.filter((f) => ['sheets', 'table'].includes(f.type)).length, size: '1.5 GB', nav: '#/sheets' },
      { title: 'Meetings & Recordings', icon: 'video', count: meetings.length, size: '3.7 GB', nav: '#/meetings' },
    ];
    const sizes = ['42.8 MB', '28.4 MB', '19.6 MB', '14.2 MB', '9.8 MB'];
    const largest = files.slice(0, 5);
    return `<div class="page storage-page">
      <div class="page-head">
        <div class="page-title-row"><h1 class="page-title">Storage</h1></div>
        <div class="actions">
          <button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-nav="#/trash"><span>Review Trash</span></button>
          <button type="button" class="lg-btn lg-btn-primary" data-glass="button" data-glass-interactive data-glass-tint="accent" data-upgrade><span>Upgrade storage</span></button>
        </div>
      </div>

      <section class="storage-hero">
        <div class="storage-hero-head">
          <div class="storage-hero-val"><strong>14.2 GB</strong><span>of 50 GB used</span></div>
          <span class="muted-cell meta-pair"><span>${files.length} files</span><span>${trashed.size} in trash</span><span>${localKb} KB local cache</span></span>
        </div>
        <div class="storage-seg-bar" role="progressbar" aria-label="Storage used" aria-valuenow="28" aria-valuemin="0" aria-valuemax="100">
          ${segs.map((sg) => `<span style="width:${sg.pct}%;background:${sg.color}" title="${sg.label}: ${sg.gb}"></span>`).join('')}
        </div>
        <div class="storage-seg-legend">
          ${segs.map((sg) => `<span class="storage-leg-item"><i style="background:${sg.color}"></i><strong>${sg.label}</strong><span>${sg.gb}</span></span>`).join('')}
        </div>
      </section>

      <section class="storage-cats-grid">
        ${cats.map((c) => `<button type="button" class="storage-cat-card" data-nav="${c.nav}">
          ${fileIcon(c.icon, 32)}
          <div class="storage-cat-info">
            <span class="storage-cat-title">${esc(c.title)}</span>
            <span class="storage-cat-meta">${c.count} items · ${c.size}</span>
          </div>
        </button>`).join('')}
      </section>

      <section class="storage-largest">
        <h2 class="section-heading">Largest files</h2>
        <div class="cont-list">${largest.map((f, i) => `<div class="cont-row storage-file-row">
          <div class="cont-row-name">${fileIcon(f.type, 26)}<button type="button" class="file-title-link" data-nav="#/file/${f.id}">${esc(f.name)}</button></div>
          <span class="cont-row-owner">${esc(f.location)}</span>
          <span class="cont-row-time">${sizes[i] || '8.4 MB'}</span>
          <span class="cont-row-acts">
            <button type="button" class="ghost-filter-btn" data-nav="#/file/${f.id}">Open</button>
            ${iconBtn('trash', `Move ${f.name} to trash`, `data-trash-file="${f.id}"`, 'row-act', '', 15)}
          </span>
        </div>`).join('')}</div>
      </section>
    </div>`;
  }

  function restoreFile(id) {
    trashed.delete(id);
    store.set('trash', [...trashed]);
    refreshFiles();
    renderPinned();
    route();
    toast('Restored');
  }

  function pageTrash() {
    const list = catalog.filter((f) => trashed.has(f.id));
    return `<div class="page trash-page">
      <div class="page-head">
        <div class="page-title-row"><h1 class="page-title">Trash</h1></div>
        ${list.length ? `<button type="button" class="lg-btn lg-btn-subtle trash-empty-btn" data-empty-trash>${kitIcon('trash', 14)}<span>Empty trash</span></button>` : ''}
      </div>
      ${list.length
        ? `<div class="cont-surface">${list.map((f) => `<div class="cont-member trash-row">
            ${fileIcon(f.type, 26)}
            <div class="cont-member-id"><span class="cont-member-name">${esc(f.name)}</span><span class="row-secondary">${esc(f.location)} · Moved to trash</span></div>
            <div class="actions">
              <button type="button" class="lg-btn lg-btn-glass" data-glass="pill" data-glass-interactive data-restore="${f.id}">Restore</button>
              ${iconBtn('trash', `Delete ${f.name} permanently`, `data-delete-perm="${f.id}"`, 'trash-perm-btn', '', 15)}
            </div>
          </div>`).join('')}</div>`
        : `<div class="trash-empty-state">
            <span class="trash-empty-squircle">${kitIcon('trash', 26)}</span>
            <h2 class="trash-empty-title">Trash is empty</h2>
            
          </div>`}
    </div>`;
  }

  async function generateProduct(type) {
    if (!requireAuth('Sign in to create and save with AI Companion.', () => generateProduct(type))) return;
    const input = $('#prodPrompt');
    const value = input?.value.trim();
    if (!value) { input?.focus(); return; }
    const st = productState(type);
    const { theme, skillId } = st;
    const sources = [...st.sources];
    const done = () => Object.assign(st, { draft: '', sources: [], theme: '', skillId: '' });
    if (window.PiHarness?.streamCreate) {
      done();
      launchStreamingCreate(type, value, { sources, theme, skillId: skillId || undefined });
      return;
    }
    done();
    createFile(type, titleFromBrief(value), { content: { body: value, sources } });
  }

  function fileActions(anchor, f) {
    const attrs = (name) => `data-${name}="${f.id}"`;
    openPopover(anchor, [
      menuAction('Open', `data-nav="#/file/${f.id}"`, kitIcon('chevron.right', 17)),
      menuAction('Rename', attrs('rename-file'), kitIcon('pencil', 17)),
      menuAction(isPinned('file', f.id) ? 'Unpin' : 'Pin', `data-pin="file:${f.id}"`, kitIcon(isPinned('file', f.id) ? 'pin.fill' : 'pin', 17)),
      menuAction(f.starred ? 'Remove star' : 'Star', attrs('star'), kitIcon(f.starred ? 'star.fill' : 'star', 17, f.starred ? 'tint-star' : '')),
      menuAction('Move to…', attrs('move'), kitIcon('folder', 17)),
      menuAction('Share', `data-share="file:${f.id}"`, kitIcon('square.and.arrow.up', 17)),
      menuAction('Duplicate', attrs('duplicate'), kitIcon('doc.on.doc', 17)),
      menuAction('Download', attrs('file-download'), kitIcon('arrow.down.to.line', 17)),
      `<div class="menu-group">${menuAction('Move to trash', attrs('trash-file'), kitIcon('trash', 17, 'tint-danger'), 'is-danger')}</div>`,
    ].join(''), { align: 'right' });
  }

  function handleWorkAction(t) {
    const d = t.dataset;
    const [routeName, id] = parseHash().parts;
    const fileActionId = d.fileMenu || d.renameFile || d.move || d.moveFile || d.duplicate || d.trashFile || d.fileDownload || (routeName === 'file' ? id : '');
    const f = files.find((x) => x.id === fileActionId);

    if (d.closeDialog !== undefined) dialog.close();
    else if (d.exitPresent !== undefined) closePresenter();
    else if (d.dialogNav) { dialog.close(); location.hash = d.dialogNav; }
    else if (d.createJump) { createJumpFilter = d.createJump; syncCreateJumpUI(); }
    else if (d.hubMtab) { hubMeetingTab = d.hubMtab; syncHubMeetingsUI(); }
    else if (d.hubFtab) { hubFileTab = d.hubFtab; syncHubFilesUI(); }
    else if (d.hubFview) { hubFileView = d.hubFview; store.set('hubFileView', hubFileView); syncHubFilesUI(); }
    else if (d.homeRecent) { homeRecentFilter = d.homeRecent; syncHomeRecentsUI(); }
    else if (d.homeTab) { homeTab = d.homeTab; syncHashParams({ tab: d.homeTab === 'All' ? null : d.homeTab }); syncHomeShelfUI(); }
    else if (d.homeLayout) { homeLayout = d.homeLayout; store.set('homeLayout', homeLayout); syncHomeShelfUI(); }
    else if (d.mode) {
      if (promptMode !== d.mode) { promptMode = d.mode; syncHomeUI(); $('#promptInput')?.focus(); }
    } else if (d.askMode !== undefined) {
      promptMode = promptMode === 'ask' ? 'create' : 'ask';
      syncHomeUI();
      $('#promptInput')?.focus();
    } else if (d.templatePicker !== undefined) { const pm = { canvas: 'Canvas', slides: 'Slides', sheets: 'Sheets', paper: 'Paper' }; openTemplatesModal(pm[d.templatePicker] || 'Recommended'); }
    else if (d.template) selectTemplate(d.template);
    else if (d.removeTemplate !== undefined) { activeTemplate = null; syncHomeUI(); $('#promptInput')?.focus(); }
    else if (d.removeSource !== undefined) {
      const product = currentProduct();
      (product ? productState(product).sources : promptSources).splice(Number(d.removeSource), 1);
      if (product) rerender('#prodPrompt');
      else { syncHomeUI(); $('#promptInput')?.focus(); }
    }
    else if (d.pickSource) chooseSources(d.pickSource);
    else if (d.useFile) { const file = files.find((x) => x.id === d.useFile); if (file) addSources([sourceFile(file)]); }
    else if (d.useMeeting) { const meeting = meetings.find((x) => x.id === d.useMeeting); if (meeting) addSources(meetingSources(meeting, d.meetingPart)); }
    else if (d.upload) {
      closePopover();
      uploadTarget = d.upload;
      upload.toggleAttribute('webkitdirectory', d.upload === 'folder');
      upload.multiple = ['files', 'folder', 'context'].includes(d.upload);
      upload.click();
    } else if (d.exploreUse) {
      if (!requireAuth('Sign in to use templates and assets in your workspace.')) return;
      const item = explore.find((x) => x.id === d.exploreUse);
      dialog.close();
      const title = cleanExploreTitle(item.title);
      if (item.cat === 'templates' || item.cat === 'community') {
        if (window.PiHarness) {
          window.PiHarness.generateArtifact({ prompt: title, type: item.type, instant: !window.PiHarness.isConfigured() })
            .then((res) => { if (res.file) location.hash = '#/file/' + res.file.id; });
        } else {
          createFile(item.type, title, { content: { body: title } });
        }
      } else if (item.cat === 'skills') {
        homeSkillId = item.skillId || 'threejs-cinema';
        promptMode = 'create';
        selectedTool = item.targetType || (WEBPAGE_SKILL_IDS.has(homeSkillId) ? 'webpage' : null);
        promptDraft = '';
        store.set('promptDraft', '');
        location.hash = '#/';
        route();
        toast(`Activated ${title}`);
        setTimeout(() => $('#promptInput')?.focus(), 40);
      } else {
        addSources([{ title, type: item.type || 'canvas', excerpt: item.desc || `By ${item.author}` }]);
      }
    } else if (d.productTemplate) {
      setProductPrompt(`Draft a ${d.name.toLowerCase()} with the main points and next steps.`);
    } else if (d.meetTab) { meetState.tab = d.meetTab; syncHashParams({ tab: d.meetTab === 'all' ? null : d.meetTab }); route(); }
    else if (d.hosted !== undefined) { meetState.mine = !meetState.mine; syncHashParams({ mine: meetState.mine ? '1' : null }); route(); $('#hostedByMe')?.focus(); }
    else if (d.meetingDraft) {
      const m = meetings.find((x) => x.id === d.meetingDraft);
      if (!m) return true;
      showDialog('Create follow-up', actionList(['canvas', 'slides', 'sheets', 'paper'].map((type) => ({
        title: TYPES[type].label, attrs: `data-meeting-output="${m.id}:${type}" data-meeting-part="${d.meetingPart}"`, icon: fileIcon(type, 22),
      }))));
    } else if (d.meetingOutput) {
      const [mid, type] = d.meetingOutput.split(':');
      const m = meetings.find((x) => x.id === mid);
      if (dialog.open) dialog.close();
      if (window.PiHarness?.streamAsk) {
        const handle = window.PiHarness.meetingFollowUp({
          meeting: { ...m, notes: meetingNotes[mid] },
          assetIndex: d.meetingPart !== undefined ? Number(d.meetingPart) : undefined,
          type,
          onEvent(ev) {
            if (ev.type === 'agent_start') showAiActivity('Thinking…', handle);
            else if (ev.type === 'tool_execution_start') updateAiActivity(toolLabelForEvent(ev));
          },
        });
        showAiActivity('Thinking…', handle);
        handle.then((res) => {
          hideAiActivity();
          if (res.file) { location.hash = '#/file/' + res.file.id; toast(`Created ${res.file.name}`); }
          else if (res.error) toast(res.error);
        });
      } else {
        // Exact deterministic follow-up preserving sheet column invariants
        const name = m.title + (type === 'sheets' ? ' · Action items' : ' · Follow-up');
        const sources = meetingSources(m, d.meetingPart);
        let content;
        if (type === 'sheets') {
          const rows = mid === 'm1' ? [
            ['Review the proposed navigation', 'Ava Li'],
            ['Validate the launch tracker', 'Liam Park'],
            ['Refine the meeting-to-brief workflow', ''],
          ] : (meetingNotes[mid] || []).map((note) => [note, '']);
          const cells = { A1: 'Action item', B1: 'Owner', C1: 'Status', D1: 'Due date' };
          rows.forEach(([note, owner], i) => Object.assign(cells, { ['A' + (i + 2)]: note, ['B' + (i + 2)]: owner, ['C' + (i + 2)]: 'To do' }));
          content = { cells, sources };
        } else if (type === 'slides') {
          content = {
            theme: 'ocean',
            slides: [
              { layout: 'cover', title: m.title, subtitle: `${m.date} · ${m.host}`, body: `${m.date} · ${m.host}` },
              { layout: 'bullets', title: 'Decisions', bullets: meetingNotes[mid] || [], body: (meetingNotes[mid] || []).join('\n') },
              { layout: 'split', title: 'Next steps', left: { heading: 'Owners', bullets: ['Confirm milestones'] }, right: { heading: 'Follow-up', bullets: ['Share updated brief'] } },
            ],
            sources,
          };
        } else {
          const bodyText = 'Decisions and next steps\n\n' + summaryText(m);
          content = { body: bodyText, sources };
        }
        createFile(type, name, { content, meetingId: mid });
      }
    } else if (d.meetingSeek !== undefined) {
      const audio = $('#meetingAudio');
      if (audio) {
        const target = Number(d.meetingSeek);
        audio.dataset.pendingSeek = String(target);
        audio.dataset.pendingPlay = 'true';
        meetingAudioReady.then(() => {
          if (!audio.isConnected) return;
          delete audio.dataset.pendingSeek;
          delete audio.dataset.pendingPlay;
          const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : target;
          audio.currentTime = clamp(target, 0, Math.max(dur, target));
          audio.play().catch(() => toast('Tap play to start audio'));
          audio.dispatchEvent(new Event('timeupdate'));
        });
      }
    } else if (d.meetingDownload) {
      const m = meetings.find((x) => x.id === d.meetingDownload);
      const asset = m.assets[d.meetingPart];
      const kind = isRecording(asset) ? 'Transcript' : asset[1];
      const body = isRecording(asset)
        ? meetingNotes[m.id].map((line, i) => `${m.id === 'm1' ? weeklySyncSpeakers[i] : PEOPLE[m.people[i % m.people.length]].name}: ${line}`).join('\n\n')
        : summaryText(m);
      downloadText(`${m.title} - ${kind}.txt`, `${m.title}\n${kind}\n\n${body}`);
    } else if (d.aiHistory !== undefined) {
      showDialog('History', aiHistory.length ? actionList(aiHistory.map((q) => ({
        title: q.messages[0].question, detail: `${q.messages.length} ${q.messages.length === 1 ? 'question' : 'questions'}`, attrs: `data-dialog-nav="#/assistant/${q.id}"`, icon: kitIcon('text.bubble', 16, 'tint-ai'),
      }))) : '<p class="empty-inline">No conversations yet</p>');
    } else if (d.setAppearance) {
      profile.appearance = d.setAppearance;
      store.set('profile', profile);
      applyAppearance({ smooth: true });
      openSettingsModal(settingsTab);
    } else if (d.toggleKeyVis !== undefined) {
      aiKeyVisible = !aiKeyVisible;
      const inp = $('#aiApiKey', dialog);
      if (inp) inp.type = aiKeyVisible ? 'text' : 'password';
      t.innerHTML = kitIcon(aiKeyVisible ? 'eye.slash' : 'eye', 17);
      t.setAttribute('aria-label', aiKeyVisible ? 'Hide key' : 'Show key');
    } else if (d.aiModel) {
      window.PiHarness?.setConfig({ model: d.aiModel });
      $$('[data-ai-model]', dialog).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.aiModel === d.aiModel)));
      window.LiquidGlass?.syncSegmented($('.ai-model-seg', dialog));
    } else if (d.aiTest !== undefined) {
      const btn = $('#aiTestBtn', dialog);
      const dot = $('#aiStatusDot', dialog);
      if (!window.PiHarness) return true;
      const cfg = window.PiHarness.setConfig({
        apiKey: $('#aiApiKey', dialog)?.value ?? '',
        baseUrl: $('#aiBaseUrl', dialog)?.value ?? 'https://api.deepseek.com',
      });
      if (btn) { btn.disabled = true; btn.textContent = '…'; }
      window.PiHarness.testConnection(cfg).then((res) => {
        aiTestState = res.ok ? 'ok' : 'error';
        if (dot) {
          dot.classList.remove('is-ready', 'is-error', 'is-idle');
          dot.classList.add(res.ok ? 'is-ready' : 'is-error');
        }
        if (btn) { btn.disabled = false; btn.textContent = 'Test'; }
        toast(res.ok ? `Connected (${res.latencyMs}ms)` : (res.error || 'Connection failed'));
      });
    } else if (d.newChat !== undefined) {
      promptMode = 'ask';
      location.hash = '#/';
      setTimeout(() => $('#promptInput')?.focus(), 40);
    } else if (d.chatFb) {
      const [idxStr, val] = d.chatFb.split(':');
      const thread = aiHistory.find((q) => q.id === id);
      const msg = thread?.messages[Number(idxStr)];
      if (msg) {
        msg.feedback = msg.feedback === val ? '' : val;
        store.set('aiHistory', aiHistory.slice(0, 30));
        const bar = t.closest('.answer-actions-bar');
        $$('[data-chat-fb]', bar).forEach((b) => b.classList.toggle('is-active', b.dataset.chatFb === `${idxStr}:${msg.feedback}`));
      }
    } else if (d.chatCopy !== undefined) {
      const thread = aiHistory.find((q) => q.id === id);
      const msg = thread?.messages[Number(d.chatCopy)];
      const txt = msg?.answer || (msg?.sources || []).map((s) => `${s.title}: ${s.excerpt}`).join('\n');
      if (txt) {
        navigator.clipboard?.writeText(txt).then(() => toast('Copied'), () => toast('Copied'));
        if (!navigator.clipboard) toast('Copied');
      }
    } else if (d.followup !== undefined) submitFollowup();
    else if (d.answerDraft !== undefined) {
      const message = aiHistory.find((q) => q.id === id).messages[Number(d.answerDraft)];
      const bodyText = message.answer || (message.sources || []).map((s) => s.title + '\n' + s.excerpt).join('\n\n');
      createFile('canvas', titleFromBrief(message.question), { content: { body: bodyText, sources: message.sources || [] } });
    } else if (d.share) shareTarget(...d.share.split(':'));
    else if (d.copyLink !== undefined) {
      const input = $('.copy-row input');
      input.select();
      navigator.clipboard?.writeText(input.value).then(() => toast('Link copied'), () => toast('Link selected'));
      if (!navigator.clipboard) toast('Link selected');
    } else if (d.settings !== undefined) openSettingsModal(d.settings || 'appearance');
    else if (d.help !== undefined) {
      openPopover(t, [
        menuAction('Quick intro', 'data-help-intro', kitIcon('lightbulb.fill', 17), 'help-menu-item is-featured'),
        menuAction('Give feedback', 'data-help-feedback', kitIcon('text.bubble', 17), 'help-menu-item'),
        `<a class="lg-menu-item help-menu-item" href="https://community.zoom.com/" target="_blank" rel="noopener" data-close-pop>${kitIcon('square.and.pencil', 17)}<span class="lg-menu-label">Join feedback channel</span></a>`,
      ].join(''), { align: 'right', offset: 10 });
    } else if (d.helpIntro !== undefined) {
      closePopover();
      showDialog('Quick intro', `<div class="help-intro-list">
        <div class="help-intro-row">${kitIcon('bubble.and.pencil', 18, 'tint-ai')}<div><strong>Create or Ask with AI</strong><span>Generate docs, slides, sheets, or webpages from the home composer or press ⌘J inside any editor.</span></div></div>
        <div class="help-intro-row">${kitIcon('magnifyingglass', 18, 'tint-canvas')}<div><strong>Instant Spotlight (⌘K)</strong><span>Jump to any file, space, meeting recording, or template from anywhere.</span></div></div>
        <div class="help-intro-row">${kitIcon('cpu', 18, 'tint-canvas')}<div><strong>Connect DeepSeek</strong><span>Open Settings to add your API key and switch between Chat and Reasoner models.</span></div></div>
      </div>`);
    } else if (d.helpFeedback !== undefined) {
      closePopover();
      showDialog('Give feedback', `<label class="dialog-field"><span>Share what worked well or what we can improve</span><textarea id="feedbackInput" class="feedback-textarea" placeholder="Your feedback…"></textarea></label><p id="dialogError" class="field-error" role="alert"></p>`, {
        action: 'Send',
        confirm() {
          const val = $('#feedbackInput')?.value.trim();
          if (!val) { $('#dialogError').textContent = 'Enter your feedback.'; return false; }
          toast('Feedback sent');
        },
      });
    } else if (d.closePop !== undefined) { closePopover(); } else if (d.upgrade !== undefined) {
      openUpgradeModal();
    } else if (d.fileMenu !== undefined && f) fileActions(t, f);
    else if (d.fileTypes !== undefined) {
      const options = ['all', ...new Set(files.map((file) => file.type))];
      openPopover(t, options.map((type) => menuAction(type === 'all' ? 'All types' : TYPES[type].label, `data-ftype="${type}"`, type === 'all' ? kitIcon('folder', 17) : fileIcon(type, 18))).join(''));
    } else if (d.fileSort !== undefined) {
      openPopover(t, menuAction('Recent', 'data-file-order="recent"') + menuAction('Name', 'data-file-order="name"'));
    } else if (d.fileOrder) {
      filesState.sort = d.fileOrder; store.set('fileSort', d.fileOrder); syncHashParams({ sort: d.fileOrder === 'recent' ? null : d.fileOrder }); closePopover(); route();
    } else if (d.fileClear !== undefined) {
      filesState.q = ''; filesState.type = 'all'; route();
    } else if (d.renameFile && f) {
      showDialog('Rename', entry('File name', 'Project brief', f.name), {
        action: 'Save',
        confirm() {
          const name = entryValue('Enter a file name.');
          if (!name) return false;
          f.name = name; saveFile(f); renderPinned(); route();
        },
      });
    } else if (d.move !== undefined && f) {
      const destination = (kind, item, detail) => ({
        title: item.name, detail, icon: fileIcon(kind, 22),
        attrs: `data-move-to="${kind}:${item.id}" data-move-file="${f.id}"`,
      });
      const items = [
        { title: 'My files', icon: fileIcon('folder', 22), attrs: `data-move-to="mine" data-move-file="${f.id}"` },
        ...spaces.map((item) => destination('space', item, 'Space')),
        ...folders.map((item) => destination('folder', item, 'Shared folder')),
      ];
      showDialog('Move to', actionList(items));
    } else if (d.moveTo && f) {
      const [kind, key] = d.moveTo.split(':');
      f.location = findPinTarget({ kind, id: key })?.name || 'My files';
      f.container = d.moveTo === 'mine' ? null : d.moveTo;
      saveFile(f); dialog.close(); route(); toast('Moved');
    } else if (d.duplicate !== undefined && f) {
      closePopover();
      createFile(f.type, f.name + ' · Copy', { content: structuredClone(fileContent(f)), attachment: f.attachment, size: f.size, uploadName: f.uploadName, location: f.location, container: f.container, meetingId: f.meetingId });
    } else if (d.trashFile !== undefined && f) {
      closePopover();
      trashed.add(f.id); store.set('trash', [...trashed]); refreshFiles(); renderPinned();
      if (routeName === 'file') location.hash = '#/trash';
      else route();
      toast('Moved to trash', { label: 'Undo', run: () => restoreFile(f.id) });
    } else if (d.restore) restoreFile(d.restore);
    else if (d.fileDownload !== undefined && f) { closePopover(); exportFile(f); }
    else if (d.fileSources !== undefined && f) {
      showDialog('Sources', `<div class="sources">${sourcesMarkup(fileContent(f).sources)}</div>`);
    }
    // Editor AI bar
    else if (d.editorAi !== undefined && f) {
      editorAiOpen = d.editorAi === 'fill' ? true : !editorAiOpen;
      if (d.editorAi === 'fill') editorAiPrefill = 'Add a Total row with SUM formulas';
      const panel = $('#editorAiPanel', view);
      const ed = $('.editor', view);
      if (panel) {
        panel.hidden = !editorAiOpen;
        if (ed) ed.classList.toggle('has-ai-panel', editorAiOpen);
        t.setAttribute('aria-pressed', String(editorAiOpen));
        t.classList.toggle('is-active', editorAiOpen);
        if (editorAiOpen) {
          refreshGlass(panel);
          const inp = $('#editorAiInput', panel);
          if (inp) { if (editorAiPrefill) inp.value = editorAiPrefill; inp.focus(); }
        }
      }
    } else if (d.editorAiClose !== undefined) {
      editorAiOpen = false;
      const panel = $('#editorAiPanel', view);
      const ed = $('.editor', view);
      const btn = $('[data-editor-ai]', view);
      if (panel) panel.hidden = true;
      if (ed) ed.classList.remove('has-ai-panel');
      if (btn) { btn.classList.remove('is-active'); btn.setAttribute('aria-pressed', 'false'); }
    } else if (d.edRibbonToggle !== undefined) {
      edRibbonCollapsed = !edRibbonCollapsed;
      const rb = $('.ed-ribbon', view);
      if (rb) rb.classList.toggle('is-collapsed', edRibbonCollapsed);
    } else if (d.edZoom) {
      const [zk, delta] = d.edZoom.split(':');
      edZoom[zk] = clamp((edZoom[zk] || 100) + Number(delta), 50, 150);
      route();
    } else if (d.edOutlineToggle !== undefined) {
      edOutlineOpen = !edOutlineOpen;
      const dr = $('.canvas-outline-drawer', view);
      if (dr) dr.hidden = !edOutlineOpen;
      t.setAttribute('aria-expanded', String(edOutlineOpen));
    } else if (d.edCanvasMore !== undefined) {
      openPopover(t, [
        menuAction('Heading', 'data-fmt="heading"', kitIcon('textformat.size', 15)),
        menuAction('Bold', 'data-fmt="bold"', kitIcon('bold', 14)),
        menuAction('Italic', 'data-fmt="italic"', kitIcon('italic', 14)),
        menuAction('Underline', 'data-fmt="underline"', kitIcon('underline', 14)),
        menuAction('Bulleted list', 'data-fmt="ul"', kitIcon('list.bullet', 15)),
        menuAction('Quote', 'data-fmt="quote"', kitIcon('text.quote', 14)),
      ].join(''));
    } else if (d.edPaperMode !== undefined) {
      openPopover(t, ['Editing', 'Suggesting', 'Viewing'].map((md) => menuAction(md, `data-ed-paper-mode-val="${md}"`, edPaperMode === md ? kitIcon('checkmark', 14) : '<span class="menu-icon-gap"></span>')).join(''), { align: 'right' });
    } else if (d.edPaperModeVal) {
      edPaperMode = d.edPaperModeVal;
      closePopover();
      route();
    } else if (d.sheetTab && f) {
      activeSheetTabs.set(f.id, d.sheetTab);
      route();
    } else if (d.sheetAddTab !== undefined && f) {
      const { tabs } = ensureSheetTabs(f);
      const nt = { id: 'st-' + Date.now(), name: `Sheet ${tabs.length + 1}`, cells: { A1: 'Item', B1: 'Value', C1: 'Notes' } };
      tabs.push(nt);
      activeSheetTabs.set(f.id, nt.id);
      saveFile(f);
      route();
    } else if (d.slideGenNotes !== undefined && f) {
      const idx = Number(d.slideGenNotes);
      const slides = fileContent(f).slides || [];
      const sl = slides[idx];
      if (sl) {
        const gen = `Walk through "${sl.title || f.name}" in 45 seconds: emphasize the core decision, connect it to our Q1 milestones, and invite quick feedback before advancing.`;
        sl.notes = gen;
        saveFile(f);
        const ta = $('#slideSpeakerNotes', view);
        if (ta) ta.value = gen;
        toast('Speaker notes generated');
      }
    } else if (d.edCopyLink) {
      try { navigator.clipboard?.writeText(location.href); } catch {}
      toast('Link copied');
    } else if (d.eaiNewChat) {
      stopActiveEditorStream();
      editorChats[d.eaiNewChat] = [];
      persistEditorChats();
      const th = $('#editorAiThread', view);
      if (th) th.innerHTML = renderEditorAiThreadHtml(d.eaiNewChat, f?.type || 'canvas');
    } else if (d.eaiMic !== undefined) {
      t.classList.toggle('is-listening');
      toast(t.classList.contains('is-listening') ? 'Listening…' : 'Dictation stopped');
    } else if (d.editorAiStop !== undefined) {
      stopActiveEditorStream();
      updateEditorStreamSendBtn(false);
    } else if (d.editorAiQuick && f) {
      runEditorAiEdit(f, d.editorAiQuick);
    } else if (d.editorSkills !== undefined && f) {
      openSkillPickerPopover(t, {
        docType: f.type,
        activeSkillId: editorSkillId,
        align: 'right',
        onSelect(sid) {
          editorSkillId = sid || null;
          syncEditorSkillUI(f);
          $('#editorAiInput', view)?.focus();
        },
      });
    } else if (d.clearEditorSkill !== undefined && f) {
      editorSkillId = null;
      syncEditorSkillUI(f);
      $('#editorAiInput', view)?.focus();
    } else if (d.editorAiRun !== undefined && f) {
      const inst = $('#editorAiInput', view)?.value.trim();
      if (inst) runEditorAiEdit(f, inst);
    }
    // Webpage Studio
    else if (d.webReload !== undefined && f) {
      const frame = $('#webPreviewFrame', view);
      if (frame) {
        const html = fileContent(f).html || '';
        frame.srcdoc = '';
        requestAnimationFrame(() => { frame.srcdoc = html; });
      }
      toast('Reloaded 3D scene');
    } else if (d.webCinema !== undefined && f) {
      webCinemaMode = !webCinemaMode;
      if (webCinemaMode) webViewMode = 'preview';
      route();
    } else if (d.webOpenTab !== undefined && f) {
      const html = fileContent(f).html || '';
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 15000);
    }
    else if (d.webMode) {
      webViewMode = d.webMode;
      if (webViewMode !== 'preview') webCinemaMode = false;
      route();
    } else if (d.webVp) {
      webViewport = d.webVp;
      const frame = $('.web-viewport-frame', view);
      if (frame) {
        frame.classList.remove('vp-desktop', 'vp-tablet', 'vp-mobile');
        frame.classList.add('vp-' + webViewport);
      }
      $$('[data-web-vp]', view).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.webVp === webViewport)));
      window.LiquidGlass?.syncSegmented($('.web-vp-seg', view));
    } else if (d.exportHtml !== undefined && f) {
      const htmlSrc = fileContent(f).html || '';
      downloadText(f.name + '.html', htmlSrc, 'text/html');
    }
    // Slides Studio
    else if (d.toggleSlideRail !== undefined) {
      slideRailOpen = !slideRailOpen;
      const stage = $('.slide-stage', view);
      const rail = $('.slide-rail', view);
      if (stage && rail) {
        stage.classList.toggle('rail-hidden', !slideRailOpen);
        rail.hidden = !slideRailOpen;
        t.classList.toggle('is-pinned', slideRailOpen);
      }
    } else if (d.slideLayoutMenu !== undefined && f) {
      const labels = { cover: 'Cover', bullets: 'Bullets', split: 'Two columns', metrics: 'Metrics', quote: 'Quote' };
      openPopover(t, SLIDE_LAYOUTS.map((lay) => menuAction(labels[lay], `data-set-slide-layout="${lay}"`)).join(''));
    } else if (d.setSlideLayout && f) {
      closePopover();
      const c = f.content || (f.content = structuredClone(fileContent(f)));
      const slides = c.slides || (c.slides = [{ layout: 'cover', title: f.name, body: '' }]);
      const idx = clamp(editorSlides.get(f.id) || 0, 0, slides.length - 1);
      slides[idx].layout = d.setSlideLayout;
      saveFile(f);
      route();
    } else if (d.slideThemeMenu !== undefined && f) {
      const labels = { studio: 'Studio', midnight: 'Midnight', ocean: 'Ocean', warm: 'Warm', sage: 'Sage' };
      openPopover(t, SLIDE_THEMES.map((th) => menuAction(labels[th], `data-set-slide-theme="${th}"`, `<span class="theme-dot theme-dot-${th}"></span>`)).join(''));
    } else if (d.setSlideTheme && f) {
      closePopover();
      const c = f.content || (f.content = structuredClone(fileContent(f)));
      c.theme = d.setSlideTheme;
      saveFile(f);
      route();
    } else if (d.slide !== undefined && f) {
      editorSlides.set(f.id, Number(d.slide));
      route();
    } else if (d.addSlide !== undefined && f) {
      const c = f.content || (f.content = structuredClone(fileContent(f)));
      const slides = c.slides || (c.slides = [{ layout: 'cover', title: f.name, body: '' }]);
      slides.push({ layout: 'bullets', title: '', body: '', bullets: [''] });
      editorSlides.set(f.id, slides.length - 1);
      saveFile(f);
      route();
      $('[data-slide-field="title"]', view)?.focus();
    } else if (d.dupSlide !== undefined && f) {
      const c = f.content || (f.content = structuredClone(fileContent(f)));
      const slides = c.slides || [];
      const i = Number(d.dupSlide);
      if (slides[i]) {
        slides.splice(i + 1, 0, structuredClone(slides[i]));
        editorSlides.set(f.id, i + 1);
        saveFile(f);
        route();
      }
    } else if (d.delSlide !== undefined && f) {
      const c = f.content || (f.content = structuredClone(fileContent(f)));
      const slides = c.slides || [];
      const i = Number(d.delSlide);
      if (slides.length > 1) {
        slides.splice(i, 1);
        editorSlides.set(f.id, Math.max(0, i - 1));
        saveFile(f);
        route();
      }
    }
    // Sheets Studio
    else if (d.addRow !== undefined && f) {
      const c = f.content || (f.content = structuredClone(fileContent(f)));
      c.rows = (c.rows || 24) + 1;
      saveFile(f);
      route();
      $(`[data-cell="A${c.rows}"]`, view)?.focus();
    } else if (d.addCol !== undefined && f) {
      const c = f.content || (f.content = structuredClone(fileContent(f)));
      c.cols = clamp((c.cols || 8) + 1, 8, 14);
      saveFile(f);
      route();
    }
    // Whiteboard Studio
    else if (d.boardColor) {
      boardActiveColor = d.boardColor;
      $$('[data-board-color]', view).forEach((b) => {
        const on = b.dataset.boardColor === boardActiveColor;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
    } else if (d.boardZoom) {
      boardZoom = d.boardZoom === 'reset' ? 1 : clamp(Number((boardZoom + Number(d.boardZoom)).toFixed(2)), 0.5, 1.5);
      const st = $('#boardStage');
      if (st) st.style.setProperty('--board-zoom', String(boardZoom));
      const lbl = $('#boardZoomLabel');
      if (lbl) lbl.textContent = `${Math.round(boardZoom * 100)}%`;
    } else if (d.boardBrainstorm !== undefined && f) {
      runEditorAiEdit(f, `Brainstorm 4 clustered ideas for ${f.name}`);
    } else if (d.noteColor && f) {
      const [idxStr, col] = d.noteColor.split(':');
      const idx = Number(idxStr);
      const c = f.content || (f.content = structuredClone(fileContent(f)));
      const notes = c.notes || [];
      if (notes[idx] !== undefined) {
        notes[idx] = { ...notes[idx], text: noteText(notes[idx]), color: col };
        saveFile(f);
        const card = t.closest('.board-note-card');
        if (card) {
          card.dataset.color = col;
          $$('.note-dot', card).forEach((dot) => dot.classList.toggle('is-active', dot.dataset.swatch === col));
        }
      }
    } else if (d.delNote !== undefined && f) {
      const c = f.content || (f.content = structuredClone(fileContent(f)));
      const notes = c.notes || [];
      notes.splice(Number(d.delNote), 1);
      saveFile(f);
      route();
    } else if (d.addNote !== undefined && f) {
      const c = f.content || (f.content = structuredClone(fileContent(f)));
      const notes = c.notes || (c.notes = []);
      const i = notes.length;
      notes.push({ id: 'n_' + Date.now().toString(36), text: '', color: boardActiveColor, x: 72 + (i % 4) * 268, y: 108 + Math.floor(i / 4) * 224 });
      saveFile(f);
      route();
      $(`[data-note="${notes.length - 1}"]`, view)?.focus();
    } else if (d.present !== undefined && f) {
      presentSlide(f, editorSlides.get(f.id) || 0);
    } else if (d.previewSlide !== undefined) {
      const targetFile = presenterState?.file || f;
      if (targetFile) {
        if (presenterState) { presenterState.index = Number(d.previewSlide); renderPresenter(); }
        else presentSlide(targetFile, Number(d.previewSlide));
      }
    } else if (d.cview) {
      containerView = d.cview; syncHashParams({ view: d.cview === 'grid' ? null : d.cview }); route();
    } else if (d.containerTab) {
      containerTab = d.containerTab; syncHashParams({ tab: d.containerTab === 'Files' ? null : d.containerTab }); route();
    } else return false;
    return true;
  }

  /* ---------------- PiHarness Workspace Adapter Binding ---------------- */
  if (window.PiHarness?.bindWorkspace) {
    window.PiHarness.bindWorkspace({
      listFiles: () => files.map((f) => ({ ...f, content: fileContent(f) })),
      readFile: (id) => {
        const f = files.find((x) => x.id === id);
        return f ? { ...f, content: fileContent(f) } : null;
      },
      listMeetings: () => meetings.map((m) => ({ ...m, notes: meetingNotes[m.id] || [] })),
      readMeeting: (id) => {
        const m = meetings.find((x) => x.id === id);
        return m ? { ...m, notes: meetingNotes[m.id] || [] } : null;
      },
      createFile: (type, title, content, extra = {}) => createFile(type, title, { content, ...extra }, { open: false }),
      updateFile: (id, patch) => {
        const f = files.find((x) => x.id === id);
        if (!f) return null;
        if (patch?.name) f.name = patch.name;
        if (patch?.content) f.content = patch.content;
        f.updated = 'Just now';
        saveFile(f);
        return f;
      },
    });
  }

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) { dialog.close(); return; }
    const gb = event.target.closest('[data-gallery-cat], [data-gallery-use-type], [data-gallery-preview], [data-open-contribute], [data-close-dialog], [data-open-auth], [data-auth-complete], [data-sign-out], [data-settings-tab], [data-settings-endpoint], [data-ai-reset-url], [data-settings-toggle-pinned], [data-settings-toggle-ai], [data-share-draft-role], [data-share-toggle-role], [data-share-remove], [data-share-link-mode], [data-share-copy], [data-plans-billing], [data-select-plan]');
    if (gb) {
      const gd = gb.dataset;
      if (gd.settingsToggleAi !== undefined) { setAiEnabled(!aiEnabled); return; }
      if (gd.closeDialog !== undefined) { dialog.close(); return; }
      if (gd.openContribute !== undefined) { openContributeModal(gd.openContribute || 'templates'); return; }
      if (gd.openAuth) { openAuthModal({ mode: gd.openAuth }); return; }
      if (gd.authComplete) { completeSignIn(); return; }
      if (gd.signOut !== undefined) { setSignedOut(true, { toastMsg: 'Signed out' }); return; }
      if (gd.settingsTab) {
        settingsTab = gd.settingsTab;
        $$('[data-settings-tab]', dialog).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.settingsTab === settingsTab)));
        const pane = $('#settingsPane', dialog);
        if (pane) { pane.innerHTML = renderSettingsPane(settingsTab); refreshGlass(pane); bindSettingsPane(); }
        return;
      }
      if (gd.settingsEndpoint !== undefined) {
        aiEndpointOpen = !aiEndpointOpen;
        gb.classList.toggle('is-open', aiEndpointOpen);
        gb.setAttribute('aria-expanded', String(aiEndpointOpen));
        const body = $('#aiEndpointBody', dialog);
        if (body) body.hidden = !aiEndpointOpen;
        return;
      }
      if (gd.aiResetUrl !== undefined) {
        const u = $('#aiBaseUrl', dialog);
        if (u) { u.value = 'https://api.deepseek.com'; u.dispatchEvent(new Event('input')); }
        toast('Endpoint reset');
        return;
      }
      if (gd.shareDraftRole !== undefined) {
        shareDraftRole = shareDraftRole === 'Can edit' ? 'Can view' : 'Can edit';
        gb.innerHTML = `${esc(shareDraftRole)}${kitIcon('chevron.down', 11)}`;
        return;
      }
      if (gd.shareToggleRole) {
        const [sKey, sEmail] = gd.shareToggleRole.split('|');
        const list = access[sKey] || [];
        const entryP = list.find((p) => p.email === sEmail);
        if (entryP) {
          entryP.role = entryP.role === 'Can edit' ? 'Can view' : 'Can edit';
          store.set('access', access);
          shareTarget(...sKey.split(':'));
        }
        return;
      }
      if (gd.shareRemove) {
        const [sKey, sEmail] = gd.shareRemove.split('|');
        access[sKey] = (access[sKey] || []).filter((p) => p.email !== sEmail);
        store.set('access', access);
        toast(`Removed ${sEmail}`);
        shareTarget(...sKey.split(':'));
        return;
      }
      if (gd.shareLinkMode) {
        const sKey = gd.shareLinkMode;
        shareLinkModes[sKey] = shareLinkModes[sKey] === 'restricted' ? 'anyone' : 'restricted';
        store.set('shareLinkMode', shareLinkModes);
        shareTarget(...sKey.split(':'));
        return;
      }
      if (gd.shareCopy) {
        try { navigator.clipboard?.writeText(gd.shareCopy); } catch {}
        toast('Link copied');
        gb.innerHTML = `${kitIcon('checkmark', 14)}<span>Copied</span>`;
        setTimeout(() => { if (gb.isConnected) gb.innerHTML = `${kitIcon('link', 14)}<span>Copy link</span>`; }, 1500);
        return;
      }
      if (gd.plansBilling) {
        plansBilling = gd.plansBilling;
        openUpgradeModal();
        return;
      }
      if (gd.selectPlan) {
        currentPlan = gd.selectPlan;
        store.set('plan', currentPlan);
        toast(currentPlan === 'business' ? 'Upgraded to Workplace Business' : 'Switched to Workplace Pro');
        openUpgradeModal();
        return;
      }
      if (gd.settingsTogglePinned !== undefined) {
        toggleNavGroup('pinnedList');
        gb.setAttribute('aria-checked', String(!hiddenNavGroups.has('pinnedList')));
        return;
      }
      if (gd.galleryCat) {
        galleryModalCat = gd.galleryCat;
        $$('.gallery-rail-item', dialog).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.galleryCat === galleryModalCat)));
        const gt = $('#galleryCatTitle', dialog);
        if (gt) gt.textContent = galleryModalCat;
        const host = $('#galleryGridHost', dialog);
        if (host) host.innerHTML = renderGalleryGridHtml();
        return;
      }
      if (gd.galleryUseType) {
        if (!requireAuth('Sign in to create from templates.')) return;
        dialog.close();
        createFile(gd.galleryUseType, gd.galleryUseTitle || TYPES[gd.galleryUseType]?.label || 'Untitled');
        return;
      }
      if (gd.galleryPreview) {
        const ex = explore.find((x) => x.id === gd.galleryPreview);
        if (ex) exploreAction(ex);
        else toast('Click Use to create from this template');
        return;
      }
    }
  });
  mediaTheme.addEventListener('change', applyAppearance);
  applyAppearance();

  /* ---------------- boot ---------------- */
  function closeMobileNav() {
    setNavCollapsed(true);
    $('#expandBtn').focus();
  }

  let editorReturn = null;
  window.addEventListener('hashchange', (event) => {
    const from = new URL(event.oldURL).hash || '#/';
    const [section] = parseHash().parts;
    if (section === 'file' && !from.startsWith('#/file/')) editorReturn = { hash: location.hash, to: from };
    const focusWasInPage = view.contains(document.activeElement) || pop.contains(document.activeElement);
    closeSpot();
    closeNotif();
    closePopover();
    if (matchMedia('(max-width: 760px)').matches && !app.classList.contains('collapsed')) closeMobileNav();
    route();
    if (focusWasInPage) {
      const target = $('h1, [data-back]', view);
      if (target) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
    }
  });

  const mobileNavMq = matchMedia('(max-width: 760px)');
  if (mobileNavMq.matches) setNavCollapsed(true, { animate: false });
  mobileNavMq.addEventListener('change', (e) => {
    setNavCollapsed(e.matches);
  });
  $('#nav').addEventListener('click', (event) => {
    if (mobileNavMq.matches && event.target.closest('a[href^="#/"]')) closeMobileNav();
  });

  window.addEventListener('keydown', (e) => {
    if (!watchState && !e.metaKey && !e.ctrlKey && !e.altKey && !['INPUT', 'TEXTAREA'].includes(e.target?.tagName) && !e.target?.isContentEditable) {
      const [cr, cid] = parseHash().parts;
      if (cr === 'file' && cid) {
        const cf = files.find((x) => x.id === cid);
        if (cf?.type === 'slides' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
          const thumbs = $$('[data-slide-idx]', view);
          if (thumbs.length > 1) {
            e.preventDefault();
            const cur = thumbs.findIndex((el) => el.getAttribute('aria-current') === 'true');
            const delta = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
            const next = clamp((cur < 0 ? 0 : cur) + delta, 0, thumbs.length - 1);
            thumbs[next]?.click();
            return;
          }
        }
      }
    }
    if (watchState && !e.metaKey && !e.ctrlKey && !e.altKey && !['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) {
      if (e.code === 'Space') { e.preventDefault(); watchTogglePlay(); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); watchJump(watchState.idx + 1, Boolean(watchState.playing)); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); watchJump(watchState.idx - 1, Boolean(watchState.playing)); return; }
      if (e.key.toLowerCase() === 'c') { watchState.cc = !watchState.cc; syncWatchUI(); return; }
      if (e.key.toLowerCase() === 'f') { const st = $('#watchStage'); if (st) st.classList.toggle('is-fullscreen'); return; }
    }
  });
  /* ---------------- macOS 27 Access Passcode Gate ---------------- */
  function initAccessGate() {
    const gate = $('#accessGate');
    const card = $('#gateCard');
    const input = $('#gateInput');
    const digitsWrap = $('#gateDigits');
    const digits = $$('.gate-digit', gate);
    const errEl = $('#gateError');
    const eyeBtn = $('#gateEye');
    const form = $('#gateForm');
    if (!gate || !input || !form) return;

    const unlocked = (() => { try { return sessionStorage.getItem('zw:unlocked') === '1'; } catch { return false; } })();
    if (unlocked) {
      gate.hidden = true;
      app.classList.remove('is-locked');
      app.inert = false;
      return;
    }

    let showDigits = false;
    let clearTimer = 0;

    function verifyCode(val) {
      let h = 2166136261;
      for (let i = 0; i < val.length; i++) {
        h ^= val.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return (h >>> 0) === 955821062;
    }

    function syncDigits() {
      const val = input.value;
      digits.forEach((tile, i) => {
        const ch = val[i] || '';
        tile.textContent = ch ? (showDigits ? ch : '•') : '';
        tile.classList.toggle('is-filled', Boolean(ch));
        tile.classList.toggle('is-active', i === Math.min(val.length, 5) && document.activeElement === input);
      });
    }

    function unlock() {
      try { sessionStorage.setItem('zw:unlocked', '1'); } catch {}
      errEl.textContent = '';
      gate.classList.add('is-unlocking');
      app.classList.remove('is-locked');
      app.inert = false;
      setTimeout(() => {
        gate.hidden = true;
        gate.classList.remove('is-unlocking');
        refreshGlass(document.body);
      }, 320);
    }

    function fail() {
      errEl.textContent = 'Incorrect passcode';
      card.classList.remove('is-shake');
      void card.offsetWidth;
      card.classList.add('is-shake');
      clearTimeout(clearTimer);
      clearTimer = setTimeout(() => {
        input.value = '';
        syncDigits();
        card.classList.remove('is-shake');
        input.focus();
      }, 450);
    }

    function attempt() {
      const clean = input.value.replace(/\D/g, '').slice(0, 6);
      input.value = clean;
      syncDigits();
      if (clean.length < 6) {
        if (clean.length > 0) fail();
        return;
      }
      if (verifyCode(clean)) unlock();
      else fail();
    }

    input.addEventListener('input', () => {
      const clean = input.value.replace(/\D/g, '').slice(0, 6);
      if (input.value !== clean) input.value = clean;
      errEl.textContent = '';
      syncDigits();
      if (clean.length === 6) {
        if (verifyCode(clean)) unlock();
        else fail();
      }
    });
    input.addEventListener('focus', syncDigits);
    input.addEventListener('blur', syncDigits);
    digitsWrap?.addEventListener('click', () => input.focus());
    eyeBtn?.addEventListener('click', () => {
      showDigits = !showDigits;
      eyeBtn.setAttribute('aria-pressed', String(showDigits));
      eyeBtn.setAttribute('aria-label', showDigits ? 'Hide digits' : 'Show digits');
      eyeBtn.innerHTML = `${kitIcon(showDigits ? 'eye.slash' : 'eye', 13)}<span>${showDigits ? 'Hide digits' : 'Show digits'}</span>`;
      syncDigits();
      input.focus();
    });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      attempt();
    });
    requestAnimationFrame(() => { syncDigits(); input.focus(); });
  }

  view.addEventListener('scroll', () => {
    app.classList.toggle('is-scrolled', view.scrollTop > 16);
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && (e.key === '\\' || e.code === 'Backslash')) {
      if (!app.classList.contains('editor-mode') && !dialog.open && !$('#spot')?.open) {
        e.preventDefault();
        setNavCollapsed(!app.classList.contains('collapsed'));
      }
    }
  });

  applyAuthState();
  applyAiState();
  window.LiquidGlass?.init();
  renderPinned();
  Object.keys(navGroups).forEach(renderNavGroup);
  setNavWidth(navWidth);
  updateNotifBadge();
  if (signedOut && (!location.hash || location.hash === '#' || location.hash === '#/')) {
    history.replaceState(null, '', '#/explore');
  }
  route();
  initAccessGate();
})();
