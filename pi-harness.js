/* ============================================================================
 * Zoom Work — Pi Agent Harness & DeepSeek Runtime (pi-harness.js)
 * ============================================================================
 * Zero-dependency, browser-native classic IIFE adapted from Mario Zechner's
 * Pi Harness (@mariozechner/pi-agent-core & @mariozechner/pi-coding-agent).
 * Safe for inline bundling into dist/zoom-work.html (zero ES modules, zero
 * raw closing script tags).
 *
 * PUBLIC API CONTRACT (window.PiHarness)
 * ----------------------------------------------------------------------------
 * 1. Configuration & Persistence (localStorage key: 'zw:aiConfig')
 *    - getConfig() -> { apiKey: string, baseUrl: string, model: string }
 *    - setConfig({ apiKey?, baseUrl?, model? }) -> normalized config
 *    - isConfigured() -> boolean
 *    - testConnection(overrideConfig?) -> Promise<{ ok, latencyMs, model, error }>
 *
 * 2. Workspace Adapter Binding (decoupled from app.js internals)
 *    - bindWorkspace({
 *        listFiles(): File[],
 *        readFile(id): File | null,
 *        listMeetings(): Meeting[],
 *        readMeeting(id): Meeting | null,
 *        createFile(type, title, content, extra?): File,
 *        updateFile(id, patch): File
 *      })
 *
 * 3. Extensible Pi Tool & 12-Skill Registry
 *    - registerTool({ name, label, description, parameters, execute(args, ctx) })
 *    - unregisterTool(name)
 *    - getTools() -> ToolDef[]
 *    - listSkills({ docType } = {}) -> SkillDef[] (12 flagship skills)
 *    - getSkill(id) -> SkillDef | null
 *    - registerSkill({ id?, name, description, prompt, systemAddendum?, docTypes?, modes?, types? })
 *    - getSkills() -> SkillDef[]
 *    - subscribe(listener) -> unsubscribe()
 *
 * 4. Core Event-Driven Pi Agent Loop
 *    - run(opts) -> RunHandle (Promise with .runId, .promise, .abort(), .steer(text))
 *      opts: {
 *        mode: 'create' | 'ask' | 'edit' | 'meeting' | 'custom',
 *        prompt: string,
 *        targetType?: string,
 *        skillId?: string,
 *        history?: Array<{ role: 'user'|'assistant', content: string }>,
 *        sources?: Array<{ title, type?, href?, excerpt? }>,
 *        activeFile?: File,
 *        selection?: string,
 *        tools?: string[],          // optional allowlist of registered tool names
 *        maxTurns?: number,         // default 6
 *        steeringMode?: 'one-at-a-time' | 'all',
 *        signal?: AbortSignal,
 *        onEvent?: (ev) => void,
 *        systemPrompt?: string,
 *        autoApply?: boolean
 *      }
 *    - abortActive() -> boolean
 *    - getActiveRun() -> { runId, abort, steer } | null
 *
 *    Pi Lifecycle Events emitted to opts.onEvent & subscribers:
 *      { type: 'agent_start', runId, mode, targetType, model }
 *      { type: 'turn_start', runId, turn }
 *      { type: 'message_start', runId, turn, role: 'assistant' }
 *      { type: 'message_update', runId, turn, text, reasoning, delta, reasoningDelta }
 *      { type: 'message_end', runId, turn, text, reasoning, toolCalls }
 *      { type: 'tool_execution_start', runId, turn, toolCallId, tool, label, args }
 *      { type: 'tool_execution_end', runId, turn, toolCallId, tool, label, result, artifact, isError }
 *      { type: 'steering_applied', runId, turn, text }
 *      { type: 'turn_end', runId, turn, toolResults }
 *      { type: 'agent_end', runId, text, reasoning, sources, artifact, file, patch, error, aborted, mode }
 *
 * 5. Real-Time Conversational & Document Streaming Engine (Live DeepSeek + Rich Offline)
 *    - streamAsk({ prompt, history?, context?, workspace?, sources?, skillId?, signal?, instant?, onEvent? })
 *        -> ControllablePromise<{ answer, reasoning, steps, sources, createdFile, skillId, mode, error, aborted }>
 *    - streamCreate({ prompt, docType?, context?, workspace?, sources?, template?, skillId?, signal?, instant?, onEvent? })
 *        -> ControllablePromise<{ title, docType, content, reasoning, steps, summary, suggestions, sources, skillId, mode, error, aborted }>
 *    - streamEdit({ prompt, docType, title?, currentContent, history?, selection?, workspace?, skillId?, signal?, instant?, onEvent? })
 *        -> ControllablePromise<{ content, mode: 'replace'|'append', reply, reasoning, steps, suggestions, summary, replacement, skillId, runtimeMode, error, aborted }>
 *
 * 6. Video-Grade Three.js / WebGL Webpage Helpers
 *    - buildShowcaseWebpage({ title?, prompt?, archetype?, skillId? }) -> complete HTML5 + Three.js r128 3D interactive string
 *    - ensureWebpageRuntimeSafety(html) -> heals bare ES 'three' imports & injects r128 BufferGeometry/WebGL fallback shim
 *    - extractCleanHtml(raw, { streaming? }) -> strips markdown fences & surrounding prose cleanly
 *
 *    Rich Streaming Events emitted to opts.onEvent & subscribers:
 *      { type: 'thinking_start', label: 'Thinking…' }
 *      { type: 'thinking_delta', delta, full }
 *      { type: 'thinking_done', durationMs, full }
 *      { type: 'step_start', id, label, icon }   // icon is a verified SF Symbol name
 *      { type: 'step_done', id, label, detail? }
 *      { type: 'answer_delta', delta, full }
 *      { type: 'answer_done', full, sources? }
 *      { type: 'doc_stream_start', docType, title }
 *      { type: 'doc_title_delta', title }
 *      { type: 'doc_chunk', docType, mode: 'replace'|'append', content, progress, activeSlideIdx?, activeCell?, activeNoteIdx?, evaluated?, previewReady? }
 *      { type: 'doc_stream_done', docType, finalContent, summary, suggestions }
 *      { type: 'aborted' }
 *
 * 6. High-Level Product Entrypoints (all return Promise w/ .abort(), .steer(), .runId)
 *    - generateArtifact({ prompt, type?, sources?, template?, onEvent?, signal?, instant? })
 *        -> Promise<{ file, text, reasoning, sources, mode: 'live'|'local', error?, aborted? }>
 *    - askWorkspace({ question, history?, sources?, onEvent?, signal?, instant? })
 *        -> Promise<{ answer, reasoning, sources, createdFile, mode: 'live'|'local', error?, aborted? }>
 *    - editFile({ file, instruction, selection?, apply?, onEvent?, signal?, instant? })
 *        -> Promise<{ patch, summary, replacement, file, mode: 'live'|'local', error?, aborted? }>
 *    - meetingFollowUp({ meeting, assetIndex?, type?, onEvent?, signal?, instant? })
 *        -> Promise<{ file, text, mode: 'live'|'local', error?, aborted? }>
 *
 * 7. Real Spreadsheet Formula Engine
 *    - evalCell(expr, cells) -> { raw, value, display, isFormula, isNumeric, error }
 *    - evalSheet(cells) -> { [ref]: { raw, value, display, isFormula, isNumeric, error } }
 *    - normalizeContent(type, content, fallbackTitle?) -> normalized content schema
 *
 * CONTENT SCHEMAS PRODUCED (Live & Local Fallback):
 *    - canvas / paper / notes : { html, body, sources? }
 *    - slides                 : { theme: 'studio'|'midnight'|'ocean'|'warm'|'sage',
 *                                 slides: [{ layout: 'cover'|'bullets'|'split'|'metrics'|'quote',
 *                                            title, subtitle?, body, bullets?, left?, right?,
 *                                            metrics?, quote?, attribution? }], sources? }
 *    - webpage                : { html: '<!DOCTYPE html>...', body, sources? }
 *    - sheets / table         : { columns?, rows, cells: { A1: '...', B7: '=SUM(B2:B6)' }, sources? }
 *    - whiteboard / diagram   : { notes: [{ id, text, color: 'yellow'|'blue'|'green'|'pink', x, y }], sources? }
 * ============================================================================ */

window.PiHarness = (() => {
  'use strict';

  const CONFIG_KEY = 'zw:aiConfig';
  const DEFAULT_CONFIG = Object.freeze({
    apiKey: '',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
  });

  const SLIDE_THEMES = ['studio', 'midnight', 'ocean', 'warm', 'sage'];
  const SLIDE_LAYOUTS = ['cover', 'bullets', 'split', 'metrics', 'quote'];
  const BOARD_COLORS = ['yellow', 'blue', 'green', 'pink'];
  const CLOSE_SCRIPT = '<' + '/script>';
  const CLOSE_STYLE = '<' + '/style>';

  /* ==========================================================================
   * 1. Utilities
   * ========================================================================== */

  function hasStorage() {
    try {
      return typeof localStorage !== 'undefined' && localStorage !== null;
    } catch {
      return false;
    }
  }

  function escHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  }

  function stripHtml(html) {
    return String(html ?? '')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(new RegExp('<script[\\s\\S]*?' + CLOSE_SCRIPT, 'gi'), ' ')
      .replace(/<\/(p|div|h[1-6]|li|tr|blockquote|section|header|footer|article)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function sanitizeDocHtml(html) {
    if (!html) return '';
    return String(html)
      .replace(new RegExp('<script[\\s\\S]*?' + CLOSE_SCRIPT, 'gi'), '')
      .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
      .replace(/<(object|embed|form)[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '')
      .trim();
  }

  function markdownToDocHtml(md) {
    const lines = String(md ?? '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    };

    const inlineFmt = (s) => escHtml(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        closeLists();
        continue;
      }
      if (/^#{1,2}\s+/.test(line)) {
        closeLists();
        out.push(`<h2>${inlineFmt(line.replace(/^#{1,2}\s+/, ''))}</h2>`);
      } else if (/^#{3,6}\s+/.test(line)) {
        closeLists();
        out.push(`<h3>${inlineFmt(line.replace(/^#{3,6}\s+/, ''))}</h3>`);
      } else if (/^>\s+/.test(line)) {
        closeLists();
        out.push(`<blockquote>${inlineFmt(line.replace(/^>\s+/, ''))}</blockquote>`);
      } else if (/^[-*•]\s+/.test(line)) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push(`<li>${inlineFmt(line.replace(/^[-*•]\s+/, ''))}</li>`);
      } else if (/^\d+[.)]\s+/.test(line)) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push(`<li>${inlineFmt(line.replace(/^\d+[.)]\s+/, ''))}</li>`);
      } else {
        closeLists();
        out.push(`<p>${inlineFmt(line)}</p>`);
      }
    }
    closeLists();
    return out.join('\n') || `<p>${escHtml(String(md ?? ''))}</p>`;
  }

  function titleFromPrompt(text, fallback = 'Untitled') {
    const clean = String(text ?? '')
      .replace(/^(create|make|build|draft|write|generate|design)\s+(a|an|the|me\s+a|me\s+an)?\s*/i, '')
      .replace(/^(canvas|paper|document|doc|slides?|deck|presentation|webpage|website|landing page|sheet|spreadsheet|table|whiteboard|board)\s*(about|for|on|:)?\s*/i, '')
      .split('\n')[0]
      .trim();
    const base = clean || String(text ?? '').split('\n')[0].trim() || fallback;
    const titled = base.charAt(0).toUpperCase() + base.slice(1);
    return titled.length > 64 ? titled.slice(0, 63).trimEnd() + '…' : titled;
  }

  function inferArtifactType(prompt, explicitType) {
    if (explicitType && explicitType !== 'auto') return explicitType;
    const t = String(prompt ?? '').toLowerCase();
    if (/\b(ppt|pptx|deck|slide|slides|keynote|pitch|presentation)\b|幻灯片|演示/.test(t)) return 'slides';
    if (/\b(webpage|website|web\s*page|landing\s*page|microsite|homepage|html|portfolio|site)\b|网页|网站|落地页/.test(t)) return 'webpage';
    if (/\b(budget|tracker|sheet|sheets|spreadsheet|forecast|financial|kpi|pricing\s*model|invoice|calc|formula)\b|表格|预算|财务/.test(t)) return 'sheets';
    if (/\b(whiteboard|sticky|brainstorm|retro|retrospective|mind\s*map|freeform|canvas\s*board)\b|白板|脑暴|便利贴/.test(t)) return 'whiteboard';
    if (/\b(table|database|crm|okr\s*tracker|bug\s*tracker)\b/.test(t)) return 'table';
    if (/\b(memo|policy|report|essay|contract|proposal|rfc|whitepaper|briefing|paper)\b|报告|方案|备忘录/.test(t)) return 'paper';
    return 'canvas';
  }

  function uid(prefix = 'pi') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function sleep(ms, signal) {
    if (!ms || ms <= 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        const err = new Error('Aborted');
        err.name = 'AbortError';
        reject(err);
        return;
      }
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        clearTimeout(timer);
        const err = new Error('Aborted');
        err.name = 'AbortError';
        reject(err);
      };
      signal?.addEventListener('abort', onAbort, { once: true });
    });
  }

  function safeParseJson(raw) {
    if (raw && typeof raw === 'object') return raw;
    const str = String(raw ?? '').trim();
    if (!str) return {};
    try {
      return JSON.parse(str);
    } catch {
      // Try stripping markdown code fences
      const fenced = str.match(/```(?:json)?\s*([\s\S]*?)```/i);
      const candidate = (fenced ? fenced[1] : str).trim();
      try {
        return JSON.parse(candidate);
      } catch {
        // Attempt extracting outermost JSON object
        const first = candidate.indexOf('{');
        const last = candidate.lastIndexOf('}');
        if (first >= 0 && last > first) {
          const sliced = candidate.slice(first, last + 1);
          try {
            return JSON.parse(sliced);
          } catch {
            // Repair common trailing comma issues
            try {
              return JSON.parse(sliced.replace(/,\s*([}\]])/g, '$1'));
            } catch {
              return null;
            }
          }
        }
        return null;
      }
    }
  }

  function colToIndex(letters) {
    let idx = 0;
    const up = String(letters).toUpperCase();
    for (let i = 0; i < up.length; i++) {
      idx = idx * 26 + (up.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  function indexToCol(idx) {
    let n = idx + 1;
    let out = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }

  /* ==========================================================================
   * 2. Configuration & Persistence (zw:aiConfig)
   * ========================================================================== */

  let memConfig = { ...DEFAULT_CONFIG };

  function normalizeConfig(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const base = String(src.baseUrl ?? DEFAULT_CONFIG.baseUrl).trim().replace(/\/+$/, '');
    const model = String(src.model ?? DEFAULT_CONFIG.model).trim();
    return {
      apiKey: String(src.apiKey ?? '').trim(),
      baseUrl: base || DEFAULT_CONFIG.baseUrl,
      model: model || DEFAULT_CONFIG.model,
    };
  }

  function getConfig() {
    if (hasStorage()) {
      try {
        const stored = localStorage.getItem(CONFIG_KEY);
        if (stored) {
          memConfig = normalizeConfig(JSON.parse(stored));
        }
      } catch {
        // Keep in-memory config
      }
    }
    return { ...memConfig };
  }

  function setConfig(patch) {
    const next = normalizeConfig({ ...getConfig(), ...(patch || {}) });
    memConfig = next;
    if (hasStorage()) {
      try {
        localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota / privacy mode errors
      }
    }
    return { ...next };
  }

  function isConfigured() {
    return Boolean(getConfig().apiKey.trim());
  }

  function chatEndpoint(baseUrl) {
    const clean = String(baseUrl || DEFAULT_CONFIG.baseUrl).trim().replace(/\/+$/, '');
    if (/\/chat\/completions$/i.test(clean)) return clean;
    return clean + '/chat/completions';
  }

  function classifyApiError(status, bodyText, err) {
    if (err) {
      if (err.name === 'AbortError') return 'Connection timed out';
      const msg = String(err.message || '');
      if (/failed to fetch|networkerror|load failed|network/i.test(msg)) return 'Network error';
      return msg.slice(0, 120) || 'Request failed';
    }
    let detail = '';
    try {
      const parsed = JSON.parse(bodyText || '{}');
      detail = parsed?.error?.message || parsed?.message || '';
    } catch {
      detail = String(bodyText || '').trim();
    }
    if (status === 401 || status === 403) return 'Invalid API key';
    if (status === 402) return 'Insufficient balance';
    if (status === 404) return 'Model or endpoint not found';
    if (status === 429) return 'Rate limited';
    if (status >= 500) return 'Provider server error';
    return (detail || `HTTP ${status}`).slice(0, 120);
  }

  async function testConnection(overrideConfig) {
    const cfg = overrideConfig ? normalizeConfig({ ...getConfig(), ...overrideConfig }) : getConfig();
    if (!cfg.apiKey) {
      return { ok: false, latencyMs: 0, model: cfg.model, error: 'Missing API key' };
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;
    const started = Date.now();
    try {
      const res = await fetch(chatEndpoint(cfg.baseUrl), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + cfg.apiKey,
        },
        body: JSON.stringify({
          model: cfg.model,
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 8,
          stream: false,
        }),
        signal: controller ? controller.signal : undefined,
      });
      const latencyMs = Date.now() - started;
      const text = await res.text();
      if (!res.ok) {
        return {
          ok: false,
          latencyMs,
          model: cfg.model,
          error: classifyApiError(res.status, text, null),
        };
      }
      let resolvedModel = cfg.model;
      try {
        const json = JSON.parse(text);
        if (json?.model) resolvedModel = json.model;
      } catch {
        // Ignore parse error if 200 OK
      }
      return { ok: true, latencyMs, model: resolvedModel, error: null };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        model: cfg.model,
        error: classifyApiError(0, '', err),
      };
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  /* ==========================================================================
   * 3. Real Spreadsheet Formula Engine (evalCell & evalSheet)
   *    Zero eval() / new Function(). Safe recursive-descent parser + cycle guard.
   * ========================================================================== */

  class FormulaError extends Error {
    constructor(code) {
      super(code);
      this.code = code;
    }
  }

  function parseLiteralNumber(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const s = String(raw ?? '').trim();
    if (!s) return null;
    // Percentage e.g. 82%, -12.5%
    if (/^[+-]?\d[\d,]*(?:\.\d+)?%$/.test(s)) {
      const n = Number(s.slice(0, -1).replace(/,/g, ''));
      return Number.isFinite(n) ? n / 100 : null;
    }
    // Currency or plain number e.g. $24,000, -1,234.50, €100
    const cleaned = s.replace(/^([+-]?)\s*[$€£¥]\s*/, '$1').replace(/,/g, '');
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(cleaned)) {
      const n = Number(cleaned);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  }

  function formatFormulaNumber(num) {
    if (!Number.isFinite(num)) return '#NUM!';
    const cleaned = Math.abs(num) < 1e-12 ? 0 : Number(num.toPrecision(12));
    if (Number.isInteger(cleaned)) {
      return Math.abs(cleaned) >= 1000
        ? cleaned.toLocaleString('en-US')
        : String(cleaned);
    }
    return cleaned.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  }

  function tokenizeFormula(expr) {
    const tokens = [];
    let i = 0;
    const len = expr.length;

    while (i < len) {
      const ch = expr[i];
      if (/\s/.test(ch)) { i++; continue; }

      // String literal
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let val = '';
        i++;
        while (i < len) {
          if (expr[i] === quote) {
            if (expr[i + 1] === quote) { val += quote; i += 2; continue; }
            i++;
            break;
          }
          val += expr[i++];
        }
        tokens.push({ type: 'STRING', value: val });
        continue;
      }

      // Number literal
      if (/\d/.test(ch) || (ch === '.' && /\d/.test(expr[i + 1] || ''))) {
        let num = '';
        while (i < len && /[\d.]/.test(expr[i])) num += expr[i++];
        if (i < len && /[eE]/.test(expr[i]) && /[+-]?\d/.test(expr.slice(i + 1, i + 3))) {
          num += expr[i++];
          if (expr[i] === '+' || expr[i] === '-') num += expr[i++];
          while (i < len && /\d/.test(expr[i])) num += expr[i++];
        }
        tokens.push({ type: 'NUMBER', value: Number(num) });
        continue;
      }

      // Two-char comparison operators
      const two = expr.slice(i, i + 2);
      if (two === '<=' || two === '>=' || two === '<>' || two === '!=' || two === '==') {
        tokens.push({ type: 'OP', value: two });
        i += 2;
        continue;
      }

      // Single-char operators & punctuation
      if ('+-*/^=<>%&(),:'.includes(ch)) {
        const typeMap = { '(': 'LPAREN', ')': 'RPAREN', ',': 'COMMA', ':': 'COLON', '%': 'PERCENT' };
        tokens.push({ type: typeMap[ch] || 'OP', value: ch });
        i++;
        continue;
      }

      // Cell reference ($A$1 / B2) or Identifier / Function / Boolean
      if (/[A-Za-z_$]/.test(ch)) {
        let ident = '';
        while (i < len && /[A-Za-z0-9_.$]/.test(expr[i])) ident += expr[i++];
        const up = ident.toUpperCase();
        if (up === 'TRUE' || up === 'FALSE') {
          tokens.push({ type: 'BOOL', value: up === 'TRUE' });
        } else if (/^\$?[A-Z]{1,3}\$?[1-9]\d*$/.test(up) && !/^\s*\(/.test(expr.slice(i))) {
          tokens.push({ type: 'CELL', value: up.replace(/\$/g, '') });
        } else {
          tokens.push({ type: 'IDENT', value: up });
        }
        continue;
      }

      throw new FormulaError('#ERROR!');
    }
    return tokens;
  }

  function normalizeCellsMap(cells) {
    const map = Object.create(null);
    if (!cells || typeof cells !== 'object') return map;
    for (const [k, v] of Object.entries(cells)) {
      map[String(k).toUpperCase()] = v;
    }
    return map;
  }

  function expandRange(startRef, endRef) {
    const m1 = /^([A-Z]+)(\d+)$/.exec(startRef);
    const m2 = /^([A-Z]+)(\d+)$/.exec(endRef);
    if (!m1 || !m2) throw new FormulaError('#REF!');
    const c1 = colToIndex(m1[1]);
    const r1 = Number(m1[2]);
    const c2 = colToIndex(m2[1]);
    const r2 = Number(m2[2]);
    const minC = Math.min(c1, c2);
    const maxC = Math.max(c1, c2);
    const minR = Math.min(r1, r2);
    const maxR = Math.max(r1, r2);
    const total = (maxC - minC + 1) * (maxR - minR + 1);
    if (total > 5000) throw new FormulaError('#REF!');
    const refs = [];
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        refs.push(indexToCol(c) + r);
      }
    }
    return refs;
  }

  function createFormulaEvaluator(cells) {
    const cellMap = normalizeCellsMap(cells);
    const memo = new Map();
    const visiting = new Set();

    function toNum(v) {
      if (v === '' || v === null || v === undefined) return 0;
      if (typeof v === 'number') return v;
      if (typeof v === 'boolean') return v ? 1 : 0;
      const n = parseLiteralNumber(v);
      if (n === null) throw new FormulaError('#VALUE!');
      return n;
    }

    function matchesCriteria(val, criteria) {
      const crit = String(criteria ?? '').trim();
      const opMatch = /^(<=|>=|<>|!=|=|<|>)(.*)$/.exec(crit);
      if (opMatch) {
        const [, op, rhsRaw] = opMatch;
        const rhsNum = parseLiteralNumber(rhsRaw);
        const valNum = parseLiteralNumber(val);
        const useNum = rhsNum !== null && valNum !== null;
        const a = useNum ? valNum : String(val ?? '').toLowerCase();
        const b = useNum ? rhsNum : rhsRaw.trim().toLowerCase();
        if (op === '=') return a === b;
        if (op === '<>' || op === '!=') return a !== b;
        if (op === '<') return a < b;
        if (op === '<=') return a <= b;
        if (op === '>') return a > b;
        if (op === '>=') return a >= b;
      }
      const cNum = parseLiteralNumber(crit);
      const vNum = parseLiteralNumber(val);
      if (cNum !== null && vNum !== null) return vNum === cNum;
      return String(val ?? '').trim().toLowerCase() === crit.toLowerCase();
    }

    function resolveRefValue(ref) {
      const key = String(ref).toUpperCase();
      if (visiting.has(key)) throw new FormulaError('#CYCLE!');
      if (memo.has(key)) {
        const cached = memo.get(key);
        if (cached.error) throw new FormulaError(cached.error);
        return cached.value;
      }
      const raw = cellMap[key];
      if (raw === undefined || raw === null || raw === '') {
        return '';
      }
      const evaluated = evaluateRaw(raw, key);
      memo.set(key, evaluated);
      if (evaluated.error) throw new FormulaError(evaluated.error);
      return evaluated.value;
    }

    function flattenNumericArgs(argItems) {
      const nums = [];
      for (const item of argItems) {
        if (item && item.__range) {
          for (const ref of item.refs) {
            const v = resolveRefValue(ref);
            if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
            else if (typeof v === 'string' && v.trim() !== '') {
              const parsed = parseLiteralNumber(v);
              if (parsed !== null) nums.push(parsed);
            }
          }
        } else {
          const v = item;
          if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
          else if (typeof v === 'boolean') nums.push(v ? 1 : 0);
          else if (typeof v === 'string' && v.trim() !== '') {
            const parsed = parseLiteralNumber(v);
            if (parsed !== null) nums.push(parsed);
          }
        }
      }
      return nums;
    }

    function evaluateAstExpression(formulaStr) {
      const tokens = tokenizeFormula(formulaStr);
      let pos = 0;

      const peek = () => tokens[pos];
      const consume = () => tokens[pos++];

      function parseExpr() {
        return parseComparison();
      }

      function parseComparison() {
        let left = parseConcat();
        while (peek() && peek().type === 'OP' && ['=', '==', '<>', '!=', '<', '<=', '>', '>='].includes(peek().value)) {
          const op = consume().value;
          const right = parseConcat();
          if (left && left.__range) throw new FormulaError('#VALUE!');
          if (right && right.__range) throw new FormulaError('#VALUE!');
          const ln = parseLiteralNumber(left);
          const rn = parseLiteralNumber(right);
          const a = ln !== null && rn !== null ? ln : String(left ?? '').toLowerCase();
          const b = ln !== null && rn !== null ? rn : String(right ?? '').toLowerCase();
          if (op === '=' || op === '==') left = a === b;
          else if (op === '<>' || op === '!=') left = a !== b;
          else if (op === '<') left = a < b;
          else if (op === '<=') left = a <= b;
          else if (op === '>') left = a > b;
          else if (op === '>=') left = a >= b;
        }
        return left;
      }

      function parseConcat() {
        let left = parseAdditive();
        while (peek() && peek().type === 'OP' && peek().value === '&') {
          consume();
          const right = parseAdditive();
          left = String(left ?? '') + String(right ?? '');
        }
        return left;
      }

      function parseAdditive() {
        let left = parseMultiplicative();
        while (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
          const op = consume().value;
          const right = parseMultiplicative();
          left = op === '+' ? toNum(left) + toNum(right) : toNum(left) - toNum(right);
        }
        return left;
      }

      function parseMultiplicative() {
        let left = parsePower();
        while (peek() && peek().type === 'OP' && (peek().value === '*' || peek().value === '/')) {
          const op = consume().value;
          const right = parsePower();
          if (op === '*') {
            left = toNum(left) * toNum(right);
          } else {
            const denom = toNum(right);
            if (denom === 0) throw new FormulaError('#DIV/0!');
            left = toNum(left) / denom;
          }
        }
        return left;
      }

      function parsePower() {
        let left = parseUnary();
        if (peek() && peek().type === 'OP' && peek().value === '^') {
          consume();
          const right = parsePower();
          left = Math.pow(toNum(left), toNum(right));
        }
        return left;
      }

      function parseUnary() {
        if (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
          const op = consume().value;
          const val = parseUnary();
          return op === '-' ? -toNum(val) : toNum(val);
        }
        let val = parsePrimary();
        while (peek() && peek().type === 'PERCENT') {
          consume();
          val = toNum(val) / 100;
        }
        return val;
      }

      // Skip tokens of a balanced expression (used for lazy IF / IFERROR branches)
      function skipExpressionTokens() {
        let depth = 0;
        while (pos < tokens.length) {
          const t = tokens[pos];
          if (t.type === 'LPAREN') { depth++; pos++; }
          else if (t.type === 'RPAREN') {
            if (depth === 0) break;
            depth--;
            pos++;
          } else if (t.type === 'COMMA' && depth === 0) {
            break;
          } else {
            pos++;
          }
        }
      }

      function parseFunctionCall(fnName) {
        consume(); // LPAREN

        // Lazy IF so untaken branch doesn't trigger #DIV/0!
        if (fnName === 'IF') {
          const cond = parseExpr();
          let truthy = Boolean(cond);
          if (typeof cond === 'string') {
            truthy = cond.trim() !== '' && cond.toUpperCase() !== 'FALSE' && cond !== '0';
          }
          let result = '';
          if (peek() && peek().type === 'COMMA') {
            consume();
            if (truthy) {
              result = parseExpr();
              if (peek() && peek().type === 'COMMA') { consume(); skipExpressionTokens(); }
            } else {
              skipExpressionTokens();
              if (peek() && peek().type === 'COMMA') {
                consume();
                result = parseExpr();
              } else {
                result = false;
              }
            }
          }
          if (!peek() || peek().type !== 'RPAREN') throw new FormulaError('#ERROR!');
          consume();
          return result;
        }

        // Lazy IFERROR
        if (fnName === 'IFERROR') {
          let result;
          let failed = false;
          const startPos = pos;
          try {
            result = parseExpr();
          } catch (err) {
            if (err instanceof FormulaError) {
              failed = true;
              pos = startPos;
              skipExpressionTokens();
            } else {
              throw err;
            }
          }
          if (peek() && peek().type === 'COMMA') {
            consume();
            if (failed) {
              result = parseExpr();
            } else {
              skipExpressionTokens();
            }
          }
          if (!peek() || peek().type !== 'RPAREN') throw new FormulaError('#ERROR!');
          consume();
          return result;
        }

        const args = [];
        if (peek() && peek().type !== 'RPAREN') {
          while (true) {
            args.push(parseExpr());
            if (peek() && peek().type === 'COMMA') { consume(); continue; }
            break;
          }
        }
        if (!peek() || peek().type !== 'RPAREN') throw new FormulaError('#ERROR!');
        consume();

        switch (fnName) {
          case 'SUM': {
            return flattenNumericArgs(args).reduce((a, b) => a + b, 0);
          }
          case 'AVERAGE':
          case 'AVG': {
            const nums = flattenNumericArgs(args);
            if (!nums.length) throw new FormulaError('#DIV/0!');
            return nums.reduce((a, b) => a + b, 0) / nums.length;
          }
          case 'MIN': {
            const nums = flattenNumericArgs(args);
            return nums.length ? Math.min(...nums) : 0;
          }
          case 'MAX': {
            const nums = flattenNumericArgs(args);
            return nums.length ? Math.max(...nums) : 0;
          }
          case 'COUNT': {
            return flattenNumericArgs(args).length;
          }
          case 'COUNTA': {
            let count = 0;
            for (const item of args) {
              if (item && item.__range) {
                for (const ref of item.refs) {
                  const v = resolveRefValue(ref);
                  if (v !== '' && v !== null && v !== undefined) count++;
                }
              } else if (item !== '' && item !== null && item !== undefined) {
                count++;
              }
            }
            return count;
          }
          case 'ROUND': {
            const x = toNum(args[0]);
            const digits = args.length > 1 ? Math.trunc(toNum(args[1])) : 0;
            const factor = Math.pow(10, digits);
            return Math.round((x + Number.EPSILON) * factor) / factor;
          }
          case 'ABS': return Math.abs(toNum(args[0]));
          case 'FLOOR': return Math.floor(toNum(args[0]));
          case 'CEIL':
          case 'CEILING': return Math.ceil(toNum(args[0]));
          case 'SQRT': {
            const x = toNum(args[0]);
            if (x < 0) throw new FormulaError('#NUM!');
            return Math.sqrt(x);
          }
          case 'POWER': return Math.pow(toNum(args[0]), toNum(args[1]));
          case 'COUNTIF': {
            if (!args[0]?.__range) throw new FormulaError('#VALUE!');
            let cnt = 0;
            for (const ref of args[0].refs) {
              if (matchesCriteria(resolveRefValue(ref), args[1])) cnt++;
            }
            return cnt;
          }
          case 'SUMIF': {
            if (!args[0]?.__range) throw new FormulaError('#VALUE!');
            const critRefs = args[0].refs;
            const sumRefs = args[2]?.__range ? args[2].refs : critRefs;
            let total = 0;
            for (let i = 0; i < critRefs.length; i++) {
              if (matchesCriteria(resolveRefValue(critRefs[i]), args[1])) {
                const sv = resolveRefValue(sumRefs[i] || critRefs[i]);
                const n = parseLiteralNumber(sv);
                if (n !== null) total += n;
              }
            }
            return total;
          }
          case 'CONCAT':
          case 'CONCATENATE': {
            let out = '';
            for (const item of args) {
              if (item && item.__range) {
                for (const ref of item.refs) out += String(resolveRefValue(ref) ?? '');
              } else {
                out += String(item ?? '');
              }
            }
            return out;
          }
          case 'LEN': return String(args[0] ?? '').length;
          case 'UPPER': return String(args[0] ?? '').toUpperCase();
          case 'LOWER': return String(args[0] ?? '').toLowerCase();
          default:
            throw new FormulaError('#NAME?');
        }
      }

      function parsePrimary() {
        const tok = peek();
        if (!tok) throw new FormulaError('#ERROR!');

        if (tok.type === 'NUMBER' || tok.type === 'STRING' || tok.type === 'BOOL') {
          consume();
          return tok.value;
        }

        if (tok.type === 'CELL') {
          consume();
          if (peek() && peek().type === 'COLON') {
            consume();
            const endTok = consume();
            if (!endTok || endTok.type !== 'CELL') throw new FormulaError('#REF!');
            return { __range: true, refs: expandRange(tok.value, endTok.value) };
          }
          return resolveRefValue(tok.value);
        }

        if (tok.type === 'IDENT') {
          consume();
          if (peek() && peek().type === 'LPAREN') {
            return parseFunctionCall(tok.value);
          }
          throw new FormulaError('#NAME?');
        }

        if (tok.type === 'LPAREN') {
          consume();
          const val = parseExpr();
          if (!peek() || peek().type !== 'RPAREN') throw new FormulaError('#ERROR!');
          consume();
          return val;
        }

        throw new FormulaError('#ERROR!');
      }

      const result = parseExpr();
      if (pos < tokens.length) throw new FormulaError('#ERROR!');
      if (result && result.__range) throw new FormulaError('#VALUE!');
      return result;
    }

    function evaluateRaw(raw, refKey) {
      const rawStr = raw === null || raw === undefined ? '' : String(raw);
      const trimmed = rawStr.trim();

      if (!trimmed.startsWith('=')) {
        const num = parseLiteralNumber(trimmed);
        return {
          raw: rawStr,
          value: num !== null ? num : rawStr,
          display: rawStr,
          isFormula: false,
          isNumeric: num !== null,
          error: null,
        };
      }

      const exprBody = trimmed.slice(1).trim();
      if (!exprBody) {
        return { raw: rawStr, value: '', display: '', isFormula: true, isNumeric: false, error: null };
      }

      if (refKey) visiting.add(refKey);
      try {
        const val = evaluateAstExpression(exprBody);
        const isNum = typeof val === 'number' && Number.isFinite(val);
        const display = isNum
          ? formatFormulaNumber(val)
          : typeof val === 'boolean'
            ? (val ? 'TRUE' : 'FALSE')
            : String(val ?? '');
        return {
          raw: rawStr,
          value: isNum ? Number(val.toPrecision(12)) : val,
          display,
          isFormula: true,
          isNumeric: isNum,
          error: null,
        };
      } catch (err) {
        const code = err instanceof FormulaError ? err.code : '#ERROR!';
        return {
          raw: rawStr,
          value: null,
          display: code,
          isFormula: true,
          isNumeric: false,
          error: code,
        };
      } finally {
        if (refKey) visiting.delete(refKey);
      }
    }

    return { evaluateRaw, cellMap, memo };
  }

  function evalCell(expr, cells) {
    const engine = createFormulaEvaluator(cells || {});
    return engine.evaluateRaw(expr, null);
  }

  function evalSheet(cells) {
    const engine = createFormulaEvaluator(cells || {});
    const out = {};
    for (const key of Object.keys(engine.cellMap)) {
      if (!engine.memo.has(key)) {
        engine.memo.set(key, engine.evaluateRaw(engine.cellMap[key], key));
      }
      out[key] = engine.memo.get(key);
    }
    return out;
  }

  /* ==========================================================================
   * 4. Workspace Adapter (Decoupled from app.js)
   * ========================================================================== */

  const standaloneFiles = [];
  let workspaceAdapter = null;

  function getDefaultAdapter() {
    const zw = typeof window !== 'undefined' ? window.ZW : null;
    return {
      listFiles() {
        const base = zw?.files || [];
        return [...standaloneFiles, ...base];
      },
      readFile(id) {
        return this.listFiles().find((f) => f.id === id) || null;
      },
      listMeetings() {
        return zw?.meetings || [];
      },
      readMeeting(id) {
        return (zw?.meetings || []).find((m) => m.id === id) || null;
      },
      createFile(type, title, content, extra = {}) {
        const file = {
          id: uid('f'),
          name: title || `Untitled ${type}`,
          type: type || 'canvas',
          owner: 'S. Bixing',
          updated: 'Just now',
          location: extra.location || 'My files',
          mine: true,
          ...extra,
          content: normalizeContent(type, content, title),
        };
        standaloneFiles.unshift(file);
        return file;
      },
      updateFile(id, patch) {
        const f = this.readFile(id);
        if (!f) return null;
        if (patch.name) f.name = patch.name;
        if (patch.content) {
          f.content = { ...(f.content || {}), ...patch.content };
        }
        f.updated = 'Just now';
        return f;
      },
    };
  }

  function resolveAdapter(override) {
    if (!override || typeof override !== 'object') return getAdapter();
    const fallback = getAdapter();
    return {
      listFiles: (...a) => (override.listFiles ? override.listFiles(...a) : (Array.isArray(override.files) ? override.files : fallback.listFiles(...a))),
      readFile: (...a) => (override.readFile ? override.readFile(...a) : (Array.isArray(override.files) ? override.files.find((f) => f.id === a[0]) || null : fallback.readFile(...a))),
      listMeetings: (...a) => (override.listMeetings ? override.listMeetings(...a) : (Array.isArray(override.meetings) ? override.meetings : fallback.listMeetings(...a))),
      readMeeting: (...a) => (override.readMeeting ? override.readMeeting(...a) : (Array.isArray(override.meetings) ? override.meetings.find((m) => m.id === a[0]) || null : fallback.readMeeting(...a))),
      createFile: (...a) => (override.createFile ? override.createFile(...a) : fallback.createFile(...a)),
      updateFile: (...a) => (override.updateFile ? override.updateFile(...a) : fallback.updateFile(...a)),
    };
  }

  function getAdapter() {
    return workspaceAdapter || getDefaultAdapter();
  }

  function bindWorkspace(adapter) {
    if (!adapter || typeof adapter !== 'object') {
      workspaceAdapter = null;
      return;
    }
    const fallback = getDefaultAdapter();
    workspaceAdapter = {
      listFiles: (...a) => (adapter.listFiles ? adapter.listFiles(...a) : fallback.listFiles(...a)),
      readFile: (...a) => (adapter.readFile ? adapter.readFile(...a) : fallback.readFile(...a)),
      listMeetings: (...a) => (adapter.listMeetings ? adapter.listMeetings(...a) : fallback.listMeetings(...a)),
      readMeeting: (...a) => (adapter.readMeeting ? adapter.readMeeting(...a) : fallback.readMeeting(...a)),
      createFile: (...a) => (adapter.createFile ? adapter.createFile(...a) : fallback.createFile(...a)),
      updateFile: (...a) => (adapter.updateFile ? adapter.updateFile(...a) : fallback.updateFile(...a)),
    };
  }

  /* ==========================================================================
   * 5. Content Normalizers (Shared by Live Tool Calls & Local Fallback)
   * ========================================================================== */

  function normalizeSlide(raw, idx = 0) {
    const s = raw && typeof raw === 'object' ? raw : { title: String(raw || '') };
    let kind = s.kind ? String(s.kind) : undefined;
    let rawLayout = String(s.layout || '').toLowerCase();
    if (rawLayout === 'roadmap') {
      kind = kind || 'roadmap';
      rawLayout = (s.left || s.right) ? 'split' : 'bullets';
    } else if (rawLayout === 'closing') {
      kind = kind || 'closing';
      rawLayout = 'cover';
    }
    let layout = SLIDE_LAYOUTS.includes(rawLayout) ? rawLayout : null;
    if (!layout) {
      if (idx === 0) layout = 'cover';
      else if (Array.isArray(s.metrics) && s.metrics.length) layout = 'metrics';
      else if (s.quote) layout = 'quote';
      else if (s.left || s.right) layout = 'split';
      else layout = 'bullets';
    }

    const bullets = Array.isArray(s.bullets)
      ? s.bullets.map((b) => String(b).trim()).filter(Boolean)
      : undefined;

    const metrics = Array.isArray(s.metrics)
      ? s.metrics.slice(0, 4).map((m) => ({
          label: String(m?.label ?? 'Metric'),
          value: String(m?.value ?? '—'),
          delta: m?.delta ? String(m.delta) : '',
        }))
      : undefined;

    const normSide = (side) => {
      if (!side) return undefined;
      if (typeof side === 'string') return { heading: '', body: side, bullets: [] };
      return {
        heading: String(side.heading || side.title || ''),
        body: String(side.body || ''),
        bullets: Array.isArray(side.bullets) ? side.bullets.map(String) : [],
      };
    };

    const left = normSide(s.left);
    const right = normSide(s.right);

    // Ensure clean plain-text body always exists for thumbnails & .txt export
    let body = String(s.body ?? '').trim();
    if (!body) {
      if (layout === 'cover') body = String(s.subtitle || '');
      else if (layout === 'bullets' && bullets?.length) body = bullets.map((b) => '• ' + b).join('\n');
      else if (layout === 'metrics' && metrics?.length) body = metrics.map((m) => `${m.value} ${m.label}${m.delta ? ` (${m.delta})` : ''}`).join(' · ');
      else if (layout === 'quote') body = [s.quote, s.attribution ? `— ${s.attribution}` : ''].filter(Boolean).join('\n');
      else if (layout === 'split') body = [left?.heading, left?.body, right?.heading, right?.body].filter(Boolean).join(' · ');
    }

    const normalized = {
      layout,
      title: String(s.title || (idx === 0 ? 'Presentation' : `Slide ${idx + 1}`)),
      body,
    };
    if (kind) normalized.kind = kind;
    if (s.subtitle) normalized.subtitle = String(s.subtitle);
    if (bullets?.length) normalized.bullets = bullets;
    if (left) normalized.left = left;
    if (right) normalized.right = right;
    if (metrics?.length) normalized.metrics = metrics;
    if (s.quote) normalized.quote = String(s.quote);
    if (s.attribution) normalized.attribution = String(s.attribution);
    if (typeof s.notes === 'string' && s.notes.trim()) normalized.notes = s.notes.trim();
    else if (typeof s.speakerNotes === 'string' && s.speakerNotes.trim()) normalized.notes = s.speakerNotes.trim();
    return normalized;
  }

  function normalizeSheetTabEntry(tab, idx = 0) {
    const src = tab && typeof tab === 'object' ? tab : {};
    const cells = {};
    let rowCursor = 1;
    if (Array.isArray(src.columns) && src.columns.length) {
      src.columns.forEach((colName, cIdx) => {
        cells[indexToCol(cIdx) + '1'] = String(colName ?? '');
      });
      rowCursor = 2;
    }
    if (Array.isArray(src.rows)) {
      src.rows.forEach((rowArr) => {
        if (Array.isArray(rowArr)) {
          rowArr.forEach((val, cIdx) => {
            if (val !== undefined && val !== null && val !== '') {
              cells[indexToCol(cIdx) + rowCursor] = String(val);
            }
          });
          rowCursor++;
        }
      });
    }
    if (src.cells && typeof src.cells === 'object') {
      for (const [k, v] of Object.entries(src.cells)) {
        const ref = String(k).toUpperCase().trim();
        if (/^[A-Z]{1,3}[1-9]\d*$/.test(ref)) {
          cells[ref] = v === null || v === undefined ? '' : String(v);
        }
      }
    }
    let maxRow = 1;
    let maxCol = 0;
    for (const ref of Object.keys(cells)) {
      const m = /^([A-Z]+)(\d+)$/.exec(ref);
      if (m) {
        maxCol = Math.max(maxCol, colToIndex(m[1]));
        maxRow = Math.max(maxRow, Number(m[2]));
      }
    }
    return {
      id: String(src.id || `st${idx + 1}`),
      name: String(src.name || `Sheet ${idx + 1}`),
      cells,
      rows: Math.max(24, typeof src.rows === 'number' ? src.rows : 0, maxRow + 4),
      cols: Math.max(8, typeof src.cols === 'number' ? src.cols : 0, maxCol + 1),
    };
  }

  function normalizeSheetContent(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const rawTabs = Array.isArray(src.sheets) && src.sheets.length
      ? src.sheets
      : (Array.isArray(src.sheetTabs) && src.sheetTabs.length ? src.sheetTabs : null);
    const normalizedTabs = rawTabs ? rawTabs.map((t, i) => normalizeSheetTabEntry(t, i)) : null;

    const cells = {};

    // Convert optional columns + 2D rows array into A1-notation cells
    let rowCursor = 1;
    if (Array.isArray(src.columns) && src.columns.length) {
      src.columns.forEach((colName, cIdx) => {
        cells[indexToCol(cIdx) + '1'] = String(colName ?? '');
      });
      rowCursor = 2;
    }
    if (Array.isArray(src.rows)) {
      src.rows.forEach((rowArr) => {
        if (Array.isArray(rowArr)) {
          rowArr.forEach((val, cIdx) => {
            if (val !== undefined && val !== null && val !== '') {
              cells[indexToCol(cIdx) + rowCursor] = String(val);
            }
          });
          rowCursor++;
        }
      });
    }

    // Merge explicit cells map (takes precedence over rows array)
    if (src.cells && typeof src.cells === 'object') {
      for (const [k, v] of Object.entries(src.cells)) {
        const ref = String(k).toUpperCase().trim();
        if (/^[A-Z]{1,3}[1-9]\d*$/.test(ref)) {
          cells[ref] = v === null || v === undefined ? '' : String(v);
        }
      }
    }

    // If top-level cells were empty but multi-sheet tabs exist, mirror tab 0 for backwards compat
    if (!Object.keys(cells).length && normalizedTabs && normalizedTabs[0]) {
      Object.assign(cells, normalizedTabs[0].cells);
    }

    let maxRow = 1;
    let maxCol = 0;
    for (const ref of Object.keys(cells)) {
      const m = /^([A-Z]+)(\d+)$/.exec(ref);
      if (m) {
        maxCol = Math.max(maxCol, colToIndex(m[1]));
        maxRow = Math.max(maxRow, Number(m[2]));
      }
    }

    const rowCount = Math.max(24, typeof src.rows === 'number' ? src.rows : 0, maxRow + 4);
    const colCount = Math.max(8, typeof src.cols === 'number' ? src.cols : 0, maxCol + 1);
    const out = {
      cells,
      rows: rowCount,
      cols: colCount,
    };
    if (Array.isArray(src.columns) && src.columns.length) out.columns = src.columns.map(String);
    if (normalizedTabs && normalizedTabs.length) {
      out.sheets = normalizedTabs.map((t) => ({ ...t, cells: { ...t.cells } }));
      out.sheetTabs = normalizedTabs.map((t) => ({ ...t, cells: { ...t.cells } }));
    }
    if (Array.isArray(src.sources)) out.sources = src.sources;
    return out;
  }

  function normalizeNotes(rawNotes) {
    const arr = Array.isArray(rawNotes) ? rawNotes : [];
    const cols = 3;
    return arr.map((item, i) => {
      const obj = typeof item === 'string' ? { text: item } : (item || {});
      const color = BOARD_COLORS.includes(obj.color) ? obj.color : BOARD_COLORS[i % BOARD_COLORS.length];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = Number.isFinite(Number(obj.x)) ? Math.round(Number(obj.x)) : 64 + col * 260;
      const y = Number.isFinite(Number(obj.y)) ? Math.round(Number(obj.y)) : 64 + row * 204;
      return {
        id: String(obj.id || `note_${i + 1}`),
        text: String(obj.text ?? '').trim(),
        color,
        x,
        y,
      };
    });
  }

  function extractCleanHtml(raw, { streaming = false } = {}) {
    let s = String(raw ?? '').replace(/\r\n?/g, '\n');
    if (!s.trim()) return '';

    // 1. Extract from fenced markdown code block (closed or unclosed while streaming)
    const closedFence = s.match(/```(?:html|htm|xml)?\s*\n?([\s\S]*?)```/i);
    if (closedFence) {
      s = closedFence[1];
    } else {
      const openFence = s.match(/```(?:html|htm|xml)?\s*\n?([\s\S]*)$/i);
      if (openFence) {
        s = openFence[1];
      }
    }

    s = s.trimStart();
    if (streaming) {
      // Strip trailing partial markdown fence markers while streaming
      s = s.replace(/`{1,3}\s*$/, '');
    } else {
      s = s.replace(/^```(?:html|htm|xml)?\s*/i, '').replace(/\s*```\s*$/, '');
    }

    // 2. If full HTML document exists, slice strictly from <!DOCTYPE or <html to </html>
    const docMatch = /(?:<!doctype\s+html[^>]*>|<html\b[^>]*>)/i.exec(s);
    if (docMatch) {
      s = s.slice(docMatch.index);
      const endHtml = /<\/html\s*>/i.exec(s);
      if (endHtml) {
        s = s.slice(0, endHtml.index + endHtml[0].length);
      } else if (streaming) {
        // Trim any half-typed trailing tag so preview/code never breaks mid-tag
        s = s.replace(/<[^>]*$/, '');
      }
      return s.trim();
    }

    // 3. Otherwise look for a clean HTML fragment starting at a structural tag
    const fragMatch = /<(?:head|body|style|header|nav|main|section|article|div|h[1-6]|p|form|table|ul|ol|figure|footer|svg)\b/i.exec(s);
    if (fragMatch) {
      s = s.slice(fragMatch.index);
      if (streaming) {
        s = s.replace(/<[^>]*$/, '');
      }
      return s.trim();
    }

    // 4. While streaming, never leak leading conversational prose before HTML starts
    return streaming ? '' : '';
  }

  const THREE_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

  function buildThreeRuntimeShimTag() {
    return [
      '<script data-pi-runtime-shim="1">',
      '(function(){',
      'function patchThree(){',
      'var T=window.THREE;if(!T)return;',
      'var m={BoxBufferGeometry:"BoxGeometry",SphereBufferGeometry:"SphereGeometry",PlaneBufferGeometry:"PlaneGeometry",TorusKnotBufferGeometry:"TorusKnotGeometry",IcosahedronBufferGeometry:"IcosahedronGeometry",CylinderBufferGeometry:"CylinderGeometry",TorusBufferGeometry:"TorusGeometry",ConeBufferGeometry:"ConeGeometry",RingBufferGeometry:"RingGeometry",OctahedronBufferGeometry:"OctahedronGeometry",CircleBufferGeometry:"CircleGeometry",DodecahedronBufferGeometry:"DodecahedronGeometry"};',
      'Object.keys(m).forEach(function(k){try{if(!T[k]&&T[m[k]])T[k]=T[m[k]];if(!T[m[k]]&&T[k])T[m[k]]=T[k];}catch(_){}});',
      'if(T.WebGLRenderer&&!T.WebGLRenderer.__piSafe){var Orig=T.WebGLRenderer;var Safe=function(opts){try{return new Orig(opts);}catch(e){var c=(opts&&opts.canvas)||document.createElement("canvas");return{domElement:c,setSize:function(w,h){c.width=w||300;c.height=h||150;},setPixelRatio:function(){},setClearColor:function(){},setClearAlpha:function(){},render:function(){},dispose:function(){},getContext:function(){return null;}};}};Safe.prototype=Orig.prototype;Safe.__piSafe=true;try{T.WebGLRenderer=Safe;}catch(_){}}',
      '}',
      'patchThree();window.addEventListener("DOMContentLoaded",patchThree);',
      '})();',
      CLOSE_SCRIPT,
    ].join('');
  }

  function ensureWebpageRuntimeSafety(html) {
    let s = String(html ?? '');
    if (!s.trim()) return s;

    let needsThreeCdn = false;
    const moduleRe = new RegExp('<script\\s+[^>]*type\\s*=\\s*["\']module["\'][^>]*>([\\s\\S]*?)' + CLOSE_SCRIPT, 'gi');
    s = s.replace(moduleRe, (full, code) => {
      const hasBareThree = /import\s+[\s\S]*?from\s+['"](?:three|three\/[^'"]+|https?:\/\/(?:unpkg|cdn\.skypack|esm\.sh)[^'"]*three[^'"]*)['"]/i.test(code);
      if (!hasBareThree) return full;
      needsThreeCdn = true;
      let fixed = String(code);
      // Rewrite `import * as THREE from 'three'` -> stripped (global THREE)
      fixed = fixed.replace(/import\s+\*\s+as\s+THREE\s+from\s+['"][^'"]*three[^'"]*['"]\s*;?/gi, '');
      // Rewrite `import THREE from 'three'` -> stripped
      fixed = fixed.replace(/import\s+THREE\s+from\s+['"][^'"]*three[^'"]*['"]\s*;?/gi, '');
      // Rewrite `import { OrbitControls } from 'three/examples/...'` -> safe optional alias/stub
      fixed = fixed.replace(/import\s+\{\s*OrbitControls\s*\}\s+from\s+['"][^'"]+['"]\s*;?/gi, 'const OrbitControls = (window.THREE && window.THREE.OrbitControls) || function(){ this.update = function(){}; this.enableDamping = true; };');
      // Rewrite `import { a, b } from 'three'` -> destructuring from window.THREE
      fixed = fixed.replace(/import\s+\{([^}]+)\}\s+from\s+['"]three['"]\s*;?/gi, (_, names) => `const {${names}} = window.THREE || {};`);
      // Strip any other bare three addon imports cleanly
      fixed = fixed.replace(/import\s+[^;\n]+from\s+['"]three\/[^'"]+['"]\s*;?/gi, '');
      return '<script>\n(function(){\n' + fixed.trim() + '\n})();\n' + CLOSE_SCRIPT;
    });

    const hasThreeCdn = /three(?:\.min)?\.js/i.test(s);
    const mentionsThree = needsThreeCdn || hasThreeCdn || /\bTHREE\./.test(s);

    if (mentionsThree && !hasThreeCdn) {
      const cdnTag = `<script src="${THREE_CDN_URL}">${CLOSE_SCRIPT}`;
      if (/<\/head>/i.test(s)) {
        s = s.replace(/<\/head>/i, `  ${cdnTag}\n</head>`);
      } else if (/<body[^>]*>/i.test(s)) {
        s = s.replace(/<body[^>]*>/i, (m) => `${m}\n  ${cdnTag}`);
      } else {
        s = `${cdnTag}\n${s}`;
      }
    }

    if (mentionsThree && !/data-pi-runtime-shim="1"/i.test(s)) {
      const shimTag = buildThreeRuntimeShimTag();
      const threeScriptRe = new RegExp('(<script[^>]+three(?:\\.min)?\\.js[^>]*>\\s*' + CLOSE_SCRIPT + ')', 'i');
      if (threeScriptRe.test(s)) {
        s = s.replace(threeScriptRe, `$1\n  ${shimTag}`);
      } else if (/<\/head>/i.test(s)) {
        s = s.replace(/<\/head>/i, `  ${shimTag}\n</head>`);
      } else {
        s = `${shimTag}\n${s}`;
      }
    }

    return s;
  }

  function normalizeWebpageHtml(html, title, fallbackBody = '') {
    let s = extractCleanHtml(html, { streaming: false });
    if (!s) {
      const rawTrim = String(html ?? '').trim();
      // If caller explicitly passed plain non-HTML text with no tags, build flagship 3D webpage from it
      return buildShowcaseWebpage({ title: title || 'Zoom Work Studio', prompt: fallbackBody || rawTrim });
    }
    if (!/<html[\s>]/i.test(s) && !/<!doctype\s+html/i.test(s)) {
      s = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escHtml(title || 'Webpage')}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif; margin: 0; padding: 48px 24px; color: #1d1d1f; background: #fbfbfd; line-height: 1.6; }
  main { max-width: 820px; margin: 0 auto; }
${CLOSE_STYLE}
</head>
<body><main>${s}</main></body>
</html>`;
    }
    return ensureWebpageRuntimeSafety(s);
  }

  function normalizeContent(type, content, fallbackTitle = 'Untitled') {
    const raw = content && typeof content === 'object' ? content : {};
    const sources = Array.isArray(raw.sources) ? raw.sources : undefined;

    if (type === 'slides') {
      const theme = SLIDE_THEMES.includes(raw.theme) ? raw.theme : 'studio';
      const rawSlides = Array.isArray(raw.slides) && raw.slides.length
        ? raw.slides
        : [{ layout: 'cover', title: fallbackTitle, subtitle: raw.body || 'Presentation' }];
      const out = {
        theme,
        slides: rawSlides.map((s, i) => normalizeSlide(s, i)),
      };
      if (sources) out.sources = sources;
      return out;
    }

    if (type === 'webpage') {
      const html = normalizeWebpageHtml(raw.html || raw.code, fallbackTitle, raw.body || '');
      const body = String(raw.body || stripHtml(html)).slice(0, 4000);
      const out = { html, body };
      if (sources) out.sources = sources;
      return out;
    }

    if (type === 'sheets' || type === 'table') {
      return normalizeSheetContent(raw);
    }

    if (type === 'whiteboard' || type === 'diagram') {
      const out = { notes: normalizeNotes(raw.notes) };
      if (sources) out.sources = sources;
      return out;
    }

    // Documents: canvas, paper, notes, etc.
    let html = raw.html ? sanitizeDocHtml(raw.html) : '';
    let body = String(raw.body ?? '').trim();
    if (!html && body) {
      html = markdownToDocHtml(body);
    } else if (html && !body) {
      body = stripHtml(html);
    } else if (!html && !body) {
      html = `<h2>${escHtml(fallbackTitle)}</h2><p></p>`;
      body = fallbackTitle;
    }
    const out = { html, body };
    if (sources) out.sources = sources;
    return out;
  }

  /* ==========================================================================
   * 6. Tool & Skill Registries + Global Event Subscribers (Pi Architecture)
   * ========================================================================== */

  const toolRegistry = new Map();
  const skillRegistry = new Map();
  const subscribers = new Set();

  function registerTool(toolDef) {
    if (!toolDef || !toolDef.name || typeof toolDef.execute !== 'function') {
      throw new Error('PiHarness.registerTool requires { name, execute }');
    }
    const normalized = {
      name: String(toolDef.name),
      label: String(toolDef.label || `Running ${toolDef.name}…`),
      description: String(toolDef.description || ''),
      parameters: toolDef.parameters || { type: 'object', properties: {} },
      execute: toolDef.execute,
    };
    toolRegistry.set(normalized.name, normalized);
    return normalized;
  }

  function unregisterTool(name) {
    return toolRegistry.delete(String(name));
  }

  function getTools() {
    return [...toolRegistry.values()];
  }

  function registerSkill(skillDef) {
    if (!skillDef || (!skillDef.name && !skillDef.id)) {
      throw new Error('PiHarness.registerSkill requires { id|name, prompt|systemAddendum }');
    }
    const id = String(skillDef.id || skillDef.name).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const systemAddendum = String(skillDef.systemAddendum || skillDef.prompt || '');
    const docTypes = Array.isArray(skillDef.docTypes)
      ? skillDef.docTypes
      : (Array.isArray(skillDef.types) ? skillDef.types : ['all']);
    const normalized = {
      id,
      name: String(skillDef.name || id),
      shortName: String(skillDef.shortName || skillDef.name || id),
      icon: String(skillDef.icon || 'sparkles'),
      category: String(skillDef.category || 'Universal Polish'),
      docTypes,
      description: String(skillDef.description || ''),
      starterPrompts: Array.isArray(skillDef.starterPrompts) ? skillDef.starterPrompts.map(String) : [],
      archetype: skillDef.archetype || null,
      systemAddendum,
      prompt: systemAddendum,
      modes: Array.isArray(skillDef.modes) ? skillDef.modes : null,
      types: docTypes.includes('all') ? null : docTypes,
    };
    skillRegistry.set(normalized.id, normalized);
    return normalized;
  }

  function getSkills() {
    return [...skillRegistry.values()];
  }

  function getSkill(id) {
    if (!id) return null;
    const key = String(id).trim();
    if (skillRegistry.has(key)) return { ...skillRegistry.get(key) };
    const low = key.toLowerCase();
    for (const sk of skillRegistry.values()) {
      if (sk.id.toLowerCase() === low || sk.name.toLowerCase() === low) return { ...sk };
    }
    return null;
  }

  function listSkills(opts = {}) {
    const rawType = opts && typeof opts === 'object' ? opts.docType : (typeof opts === 'string' ? opts : null);
    const all = [...skillRegistry.values()].map((s) => ({ ...s }));
    if (!rawType || rawType === 'all') return all;
    const mapped = rawType === 'diagram' ? 'whiteboard' : rawType === 'notes' ? 'canvas' : rawType;
    const exact = all.filter((s) => Array.isArray(s.docTypes) && s.docTypes.includes(mapped));
    const universal = all.filter((s) => Array.isArray(s.docTypes) && s.docTypes.includes('all') && !s.docTypes.includes(mapped));
    return [...exact, ...universal];
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    subscribers.add(listener);
    return () => subscribers.delete(listener);
  }

  function emitEvent(onEvent, ev) {
    if (typeof onEvent === 'function') {
      try { onEvent(ev); } catch { /* isolate UI errors */ }
    }
    for (const fn of subscribers) {
      try { fn(ev); } catch { /* isolate subscriber errors */ }
    }
  }

  /* ==========================================================================
   * 7. Workspace Search & Reading Helpers
   * ========================================================================== */

  function summarizeFileForSearch(f) {
    const c = f?.content || {};
    if (c.body) return String(c.body).slice(0, 320);
    if (c.html) return stripHtml(c.html).slice(0, 320);
    if (Array.isArray(c.slides) && c.slides.length) {
      return c.slides.slice(0, 3).map((s) => [s.title, s.body].filter(Boolean).join(': ')).join(' | ').slice(0, 320);
    }
    if (c.cells && typeof c.cells === 'object') {
      return Object.entries(c.cells).slice(0, 14).map(([k, v]) => `${k}=${v}`).join(', ').slice(0, 320);
    }
    if (Array.isArray(c.notes) && c.notes.length) {
      return c.notes.slice(0, 5).map((n) => (typeof n === 'string' ? n : n?.text || '')).join(' · ').slice(0, 320);
    }
    return `${f.type || 'file'} in ${f.location || 'workspace'} (owner: ${f.owner || 'team'})`;
  }

  function summarizeMeeting(m) {
    if (!m) return '';
    if (m.summary) return String(m.summary);
    if (Array.isArray(m.notes) && m.notes.length) return m.notes.join('\n');
    if (m.transcript) return String(m.transcript);
    const assets = Array.isArray(m.assets) ? m.assets.map((a) => a[1]).join(', ') : '';
    return `${m.title} (${m.date || ''} ${m.time || ''}, host: ${m.host || ''}). Assets: ${assets}`;
  }

  function searchWorkspaceItems(query, limit = 6, overrideWorkspace = null) {
    const adapter = overrideWorkspace ? resolveAdapter(overrideWorkspace) : getAdapter();
    const files = adapter.listFiles() || [];
    const meetings = adapter.listMeetings() || [];
    const q = String(query ?? '').trim().toLowerCase();
    const noise = new Set([
      'the', 'and', 'for', 'with', 'from', 'that', 'this', 'what', 'when', 'where',
      'how', 'are', 'was', 'were', 'can', 'you', 'about', 'find', 'show', 'tell',
      'please', 'does', 'have', 'into', 'summarize', 'summary', 'all', 'our', 'your',
    ]);
    const tokens = (q.match(/[a-z0-9\u4e00-\u9fff]+/gi) || [])
      .map((w) => w.toLowerCase())
      .filter((w) => (w.length >= 2 || /[\u4e00-\u9fff]/.test(w)) && !noise.has(w));

    const scoreText = (title, body) => {
      const tLow = String(title || '').toLowerCase();
      const bLow = String(body || '').toLowerCase();
      if (!tokens.length) return q && (tLow.includes(q) || bLow.includes(q)) ? 2 : 1;
      let score = 0;
      if (q && tLow.includes(q)) score += 6;
      for (const tok of tokens) {
        if (tLow.includes(tok)) score += 3;
        if (bLow.includes(tok)) score += 1;
      }
      return score;
    };

    const candidates = [];
    for (const f of files) {
      const full = adapter.readFile(f.id) || f;
      const snippet = summarizeFileForSearch(full);
      const score = scoreText(`${full.name} ${full.location || ''} ${full.type || ''}`, `${snippet} ${full.owner || ''}`);
      if (score > 0 || !q) {
        candidates.push({
          kind: 'file',
          id: full.id,
          type: full.type,
          title: full.name,
          location: full.location || 'My files',
          owner: full.owner || '',
          updated: full.updated || '',
          href: `#/file/${full.id}`,
          excerpt: snippet,
          score,
        });
      }
    }

    for (const m of meetings) {
      const full = adapter.readMeeting(m.id) || m;
      const snippet = summarizeMeeting(full);
      const score = scoreText(`${full.title} ${full.host || ''} ${full.date || ''}`, snippet);
      if (score > 0 || !q) {
        candidates.push({
          kind: 'meeting',
          id: full.id,
          type: 'video',
          title: full.title,
          location: `${full.date || ''} · ${full.host || ''}`.trim(),
          owner: full.host || '',
          updated: full.date || '',
          href: `#/meeting/${full.id}`,
          excerpt: snippet.slice(0, 320),
          score,
        });
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates.slice(0, limit);
  }

  /* ==========================================================================
   * 8. Built-In Pi Tools (9 Composable Tools)
   * ========================================================================== */

  function registerBuiltInTools() {
    registerTool({
      name: 'search_workspace',
      label: 'Searching workspace…',
      description: 'Search Zoom Work files and meetings by keyword or topic. Returns matching IDs, titles, types, and text excerpts.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query keywords or phrase.' },
          limit: { type: 'number', description: 'Maximum results to return (default 6).' },
        },
        required: ['query'],
      },
      async execute(args, ctx) {
        const results = searchWorkspaceItems(args.query || '', Math.min(12, Number(args.limit) || 6), ctx.workspace);
        results.forEach((r) => ctx.addSource({
          title: r.title,
          type: r.type,
          href: r.href,
          excerpt: r.excerpt,
        }));
        return {
          content: JSON.stringify(results.map(({ kind, id, type, title, location, owner, updated, excerpt }) => ({
            kind, id, type, title, location, owner, updated, excerpt,
          }))),
          sources: results,
        };
      },
    });

    registerTool({
      name: 'read_workspace_file',
      label: 'Reading file…',
      description: 'Read the full contents of a Zoom Work file by its ID.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Workspace file ID (e.g. "f1").' },
        },
        required: ['id'],
      },
      async execute(args, ctx) {
        const file = resolveAdapter(ctx.workspace).readFile(args.id);
        if (!file) return { content: JSON.stringify({ error: `File not found: ${args.id}` }), isError: true };
        const excerpt = summarizeFileForSearch(file);
        ctx.addSource({ title: file.name, type: file.type, href: `#/file/${file.id}`, excerpt });
        const content = file.content || {};
        const payload = {
          id: file.id,
          name: file.name,
          type: file.type,
          owner: file.owner,
          location: file.location,
          updated: file.updated,
          body: content.body || (content.html ? stripHtml(content.html) : undefined),
          slides: content.slides,
          cells: content.cells,
          evaluatedCells: content.cells ? evalSheet(content.cells) : undefined,
          notes: content.notes,
        };
        return { content: JSON.stringify(payload).slice(0, 12000) };
      },
    });

    registerTool({
      name: 'read_meeting',
      label: 'Reading meeting…',
      description: 'Read a meeting summary, notes, participants, and transcript by meeting ID.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Meeting ID (e.g. "m1").' },
        },
        required: ['id'],
      },
      async execute(args, ctx) {
        const meeting = resolveAdapter(ctx.workspace).readMeeting(args.id);
        if (!meeting) return { content: JSON.stringify({ error: `Meeting not found: ${args.id}` }), isError: true };
        const summary = summarizeMeeting(meeting);
        ctx.addSource({ title: meeting.title, type: 'video', href: `#/meeting/${meeting.id}`, excerpt: summary.slice(0, 320) });
        return {
          content: JSON.stringify({
            id: meeting.id,
            title: meeting.title,
            date: meeting.date,
            time: meeting.time,
            host: meeting.host,
            assets: meeting.assets,
            notes: meeting.notes,
            summary,
            transcript: meeting.transcript,
          }),
        };
      },
    });

    registerTool({
      name: 'create_document',
      label: 'Writing document…',
      description: 'Create a rich semantic HTML document (Zoom Canvas or Zoom Paper) with headings, paragraphs, bullet lists, callouts, and structured sections.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Concise document title.' },
          docType: { type: 'string', enum: ['canvas', 'paper', 'notes'], description: 'Document type: canvas (collaborative brief/PRD) or paper (memo/report).' },
          html: { type: 'string', description: 'Rich semantic HTML fragment using <h2>, <h3>, <p>, <ul><li>, <ol><li>, <blockquote>, <strong>, <em>.' },
          body: { type: 'string', description: 'Optional plain-text version if html is omitted.' },
        },
        required: ['title'],
      },
      async execute(args, ctx) {
        const type = ['canvas', 'paper', 'notes'].includes(args.docType) ? args.docType : (ctx.targetType === 'paper' ? 'paper' : 'canvas');
        const title = String(args.title || titleFromPrompt(ctx.prompt, 'Untitled Document')).trim();
        const content = normalizeContent(type, {
          html: args.html,
          body: args.body,
          sources: ctx.sources.length ? ctx.sources : undefined,
        }, title);
        const file = getAdapter().createFile(type, title, content, ctx.extraFileProps || {});
        ctx.setArtifact({ kind: 'file', file });
        return {
          content: JSON.stringify({ ok: true, id: file.id, type: file.type, title: file.name }),
          artifact: file,
        };
      },
    });

    registerTool({
      name: 'create_slides',
      label: 'Building slides…',
      description: 'Create a Keynote-grade multi-slide presentation deck (6-8 slides) with an Apple color theme and rich varied layouts (cover, bullets, split, metrics, quote).',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Deck title.' },
          theme: { type: 'string', enum: SLIDE_THEMES, description: 'Visual theme: studio, midnight, ocean, warm, or sage.' },
          slides: {
            type: 'array',
            description: 'Ordered array of 6-8 slides.',
            items: {
              type: 'object',
              properties: {
                layout: { type: 'string', enum: SLIDE_LAYOUTS },
                title: { type: 'string' },
                subtitle: { type: 'string' },
                body: { type: 'string' },
                bullets: { type: 'array', items: { type: 'string' } },
                left: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    body: { type: 'string' },
                    bullets: { type: 'array', items: { type: 'string' } },
                  },
                },
                right: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    body: { type: 'string' },
                    bullets: { type: 'array', items: { type: 'string' } },
                  },
                },
                metrics: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      value: { type: 'string' },
                      delta: { type: 'string' },
                    },
                  },
                },
                quote: { type: 'string' },
                attribution: { type: 'string' },
                notes: { type: 'string', description: 'Presenter speaker notes for this slide.' },
              },
              required: ['layout', 'title'],
            },
          },
        },
        required: ['title', 'slides'],
      },
      async execute(args, ctx) {
        const title = String(args.title || titleFromPrompt(ctx.prompt, 'Presentation')).trim();
        const content = normalizeContent('slides', {
          theme: args.theme,
          slides: args.slides,
          sources: ctx.sources.length ? ctx.sources : undefined,
        }, title);
        const file = getAdapter().createFile('slides', title, content, ctx.extraFileProps || {});
        ctx.setArtifact({ kind: 'file', file });
        return {
          content: JSON.stringify({ ok: true, id: file.id, type: 'slides', title: file.name, slideCount: content.slides.length, theme: content.theme }),
          artifact: file,
        };
      },
    });

    registerTool({
      name: 'create_webpage',
      label: 'Designing webpage…',
      description: 'Create a complete, self-contained, Apple-grade responsive interactive HTML+CSS+JS webpage rendered live inside an iframe.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Webpage title.' },
          html: { type: 'string', description: 'Complete standalone HTML5 document starting with <!DOCTYPE html>, with embedded <style> and interactive <script>. No external broken image links.' },
        },
        required: ['title', 'html'],
      },
      async execute(args, ctx) {
        const title = String(args.title || titleFromPrompt(ctx.prompt, 'Webpage')).trim();
        const rawHtml = args.html || args.content || '';
        const content = normalizeContent('webpage', {
          html: extractCleanHtml(rawHtml, { streaming: false }) || rawHtml,
          sources: ctx.sources.length ? ctx.sources : undefined,
        }, title);
        const file = getAdapter().createFile('webpage', title, content, ctx.extraFileProps || {});
        ctx.setArtifact({ kind: 'file', file });
        return {
          content: JSON.stringify({ ok: true, id: file.id, type: 'webpage', title: file.name, htmlLength: content.html.length }),
          artifact: file,
        };
      },
    });

    registerTool({
      name: 'create_sheet',
      label: 'Building sheet…',
      description: 'Create a structured spreadsheet or data table using REAL live formulas (=SUM, =AVERAGE, =MIN, =MAX, =ROUND, =IF, arithmetic like =B2-C2).',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Spreadsheet title.' },
          sheetType: { type: 'string', enum: ['sheets', 'table'], description: 'sheets or table.' },
          columns: { type: 'array', items: { type: 'string' }, description: 'Optional header labels for row 1.' },
          rows: {
            type: 'array',
            description: 'Optional 2D array of row values & formulas (row 2 onward if columns provided).',
            items: { type: 'array', items: { type: 'string' } },
          },
          cells: {
            type: 'object',
            description: 'Optional A1-notation map of cell values and formulas, e.g. {"A1":"Item","B1":"Budget","B7":"=SUM(B2:B6)"}.',
          },
          sheets: {
            type: 'array',
            description: 'Optional multi-tab workbook array: [{ id, name, cells, cols?, rows? }].',
            items: { type: 'object' },
          },
        },
        required: ['title'],
      },
      async execute(args, ctx) {
        const type = args.sheetType === 'table' || ctx.targetType === 'table' ? 'table' : 'sheets';
        const title = String(args.title || titleFromPrompt(ctx.prompt, 'Spreadsheet')).trim();
        const content = normalizeContent(type, {
          columns: args.columns,
          rows: args.rows,
          cells: args.cells,
          sheets: args.sheets,
          sources: ctx.sources.length ? ctx.sources : undefined,
        }, title);
        const file = getAdapter().createFile(type, title, content, ctx.extraFileProps || {});
        ctx.setArtifact({ kind: 'file', file });
        return {
          content: JSON.stringify({ ok: true, id: file.id, type: file.type, title: file.name, cellCount: Object.keys(content.cells).length }),
          artifact: file,
        };
      },
    });

    registerTool({
      name: 'create_whiteboard',
      label: 'Mapping whiteboard…',
      description: 'Create a spatial whiteboard with positioned, color-coded sticky notes.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Whiteboard title.' },
          notes: {
            type: 'array',
            description: 'Array of positioned sticky notes.',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                color: { type: 'string', enum: BOARD_COLORS },
                x: { type: 'number' },
                y: { type: 'number' },
              },
              required: ['text'],
            },
          },
        },
        required: ['title', 'notes'],
      },
      async execute(args, ctx) {
        const title = String(args.title || titleFromPrompt(ctx.prompt, 'Whiteboard')).trim();
        const content = normalizeContent('whiteboard', {
          notes: args.notes,
          sources: ctx.sources.length ? ctx.sources : undefined,
        }, title);
        const file = getAdapter().createFile('whiteboard', title, content, ctx.extraFileProps || {});
        ctx.setArtifact({ kind: 'file', file });
        return {
          content: JSON.stringify({ ok: true, id: file.id, type: 'whiteboard', title: file.name, noteCount: content.notes.length }),
          artifact: file,
        };
      },
    });

    registerTool({
      name: 'edit_active_file',
      label: 'Updating file…',
      description: 'Update the currently open file (rewrite/expand/shorten HTML doc, add/redesign slides or theme, update/add sheet cells & formulas, iterate webpage HTML, or add/reorganize whiteboard sticky notes).',
      parameters: {
        type: 'object',
        properties: {
          summary: { type: 'string', description: 'Short 1-sentence summary of what changed.' },
          name: { type: 'string', description: 'Optional updated file title.' },
          html: { type: 'string', description: 'Updated full HTML for canvas/paper/webpage.' },
          replacement: { type: 'string', description: 'When editing a highlighted text selection, the rewritten replacement text/HTML for that selection.' },
          body: { type: 'string', description: 'Updated plain text body for document.' },
          theme: { type: 'string', enum: SLIDE_THEMES, description: 'Updated slide deck theme.' },
          slides: { type: 'array', description: 'Full updated slides array (for slides).', items: { type: 'object' } },
          appendSlides: { type: 'array', description: 'Additional slides to append to the deck.', items: { type: 'object' } },
          cells: { type: 'object', description: 'Cell updates (A1 map) to merge or replace in sheet.' },
          replaceCells: { type: 'boolean', description: 'If true, replace all cells instead of merging.' },
          notes: { type: 'array', description: 'Full updated whiteboard notes array.', items: { type: 'object' } },
          appendNotes: { type: 'array', description: 'Additional sticky notes to add to whiteboard.', items: { type: 'object' } },
        },
        required: ['summary'],
      },
      async execute(args, ctx) {
        const active = ctx.activeFile;
        if (!active) {
          return { content: JSON.stringify({ error: 'No active file to edit.' }), isError: true };
        }
        const curContent = normalizeContent(active.type, active.content || {}, active.name);
        let nextContent = { ...curContent };

        if (active.type === 'slides') {
          if (args.theme && SLIDE_THEMES.includes(args.theme)) nextContent.theme = args.theme;
          if (Array.isArray(args.slides) && args.slides.length) {
            nextContent.slides = args.slides.map((s, i) => normalizeSlide(s, i));
          } else if (Array.isArray(args.appendSlides) && args.appendSlides.length) {
            const baseLen = (nextContent.slides || []).length;
            nextContent.slides = [
              ...(nextContent.slides || []),
              ...args.appendSlides.map((s, i) => normalizeSlide(s, baseLen + i)),
            ];
          }
        } else if (active.type === 'webpage') {
          const rawWeb = args.html || args.content || '';
          const cleanedWeb = extractCleanHtml(rawWeb, { streaming: false });
          if (cleanedWeb) {
            nextContent = normalizeContent('webpage', { html: cleanedWeb, sources: curContent.sources }, args.name || active.name);
          }
        } else if (active.type === 'sheets' || active.type === 'table') {
          const hasTabular = Array.isArray(args.rows) || Array.isArray(args.columns);
          const mergedCells = args.replaceCells
            ? (args.cells || {})
            : { ...(curContent.cells || {}), ...(args.cells || {}) };
          nextContent = normalizeSheetContent({
            cells: mergedCells,
            rows: Array.isArray(args.rows) ? args.rows : curContent.rows,
            cols: curContent.cols,
            columns: Array.isArray(args.columns) ? args.columns : curContent.columns,
            sources: curContent.sources,
          });
          if (hasTabular && !args.replaceCells && curContent.cells) {
            nextContent = normalizeSheetContent({
              cells: { ...curContent.cells, ...nextContent.cells },
              rows: Math.max(curContent.rows || 24, nextContent.rows || 24),
              cols: Math.max(curContent.cols || 8, nextContent.cols || 8),
              columns: nextContent.columns || curContent.columns,
              sources: curContent.sources,
            });
          }
        } else if (active.type === 'whiteboard' || active.type === 'diagram') {
          if (Array.isArray(args.notes)) {
            nextContent.notes = normalizeNotes(args.notes);
          } else if (Array.isArray(args.appendNotes)) {
            const existing = curContent.notes || [];
            const baseY = existing.length ? Math.max(...existing.map((n) => Number(n.y) || 0)) + 216 : 64;
            const placed = args.appendNotes.map((n, i) => {
              const obj = typeof n === 'string' ? { text: n } : (n || {});
              return {
                ...obj,
                x: Number.isFinite(Number(obj.x)) ? Number(obj.x) : 64 + (i % 4) * 260,
                y: Number.isFinite(Number(obj.y)) ? Number(obj.y) : baseY + Math.floor(i / 4) * 204,
              };
            });
            nextContent.notes = normalizeNotes([...existing, ...placed]);
          }
        } else {
          // Document: canvas, paper, notes
          let nextHtml = curContent.html;
          const rawDocHtml = args.html || args.content || '';
          if (rawDocHtml) {
            const unfenced = String(rawDocHtml).replace(/^```(?:html)?\s*\n?/i, '').replace(/\n?\s*```\s*$/, '');
            nextHtml = sanitizeDocHtml(unfenced);
          } else if (args.replacement && ctx.selection) {
            const cleanRep = sanitizeDocHtml(args.replacement);
            const escapedSel = escHtml(ctx.selection);
            if (nextHtml.includes(escapedSel)) nextHtml = nextHtml.replace(escapedSel, cleanRep);
            else if (nextHtml.includes(ctx.selection)) nextHtml = nextHtml.replace(ctx.selection, cleanRep);
            else nextHtml = `${nextHtml}\n<p>${cleanRep}</p>`;
          } else if (args.body) {
            nextHtml = markdownToDocHtml(args.body);
          }
          nextContent = normalizeContent(active.type, {
            html: nextHtml,
            body: args.body || stripHtml(nextHtml),
            sources: curContent.sources,
          }, args.name || active.name);
        }

        const patch = { content: nextContent };
        if (args.name && String(args.name).trim()) patch.name = String(args.name).trim();

        let updatedFile = { ...active, ...patch };
        if (ctx.autoApply !== false) {
          const res = getAdapter().updateFile(active.id, patch);
          if (res) updatedFile = res;
        }
        const summary = String(args.summary || 'Updated file');
        const replacement = args.replacement ? sanitizeDocHtml(args.replacement) : '';
        ctx.setArtifact({ kind: 'patch', patch, summary, replacement, file: updatedFile });
        return {
          content: JSON.stringify({ ok: true, id: active.id, summary }),
          artifact: { patch, summary, replacement, file: updatedFile },
        };
      },
    });
  }

  /* ==========================================================================
   * 9. Best-in-Market 12-Skill Registry (PI_SKILLS)
   * ========================================================================== */

  const PI_SKILLS = [
    {
      id: 'threejs-cinema',
      name: '3D Three.js Web Cinema',
      shortName: '3D Three.js Cinema',
      icon: 'sparkles',
      category: '3D Web & Interactive',
      docTypes: ['webpage'],
      archetype: 'cosmos',
      description: 'Scroll-choreographed 3D WebGL scene, 10k GPU particles, custom GLSL shaders & HUD',
      starterPrompts: [
        '3D Three.js AI product launch film',
        'Interactive 10,000-particle neural cosmos',
        'Spatial computing flagship microsite',
        '3D holographic platform keynote page',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: 3D Three.js Web Cinema (Awwwards Site-of-the-Day WebGL Creative Director).',
        'Load Three.js r128 (<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js">) and mount a fixed full-viewport <canvas id="webgl-bg"> (z-index: 0).',
        'Build a 10,000+ GPU particle morphing universe (THREE.BufferGeometry + custom ShaderMaterial) morphing smoothly between Sphere, Torus Knot, Double Helix, and Wave Matrix via both window.scrollY choreography AND interactive glass HUD buttons.',
        'Add an iridescent inner wireframe core, orbiting light rings, lerped pointer camera parallax, Math.min(devicePixelRatio, 2) resize handling, kinetic typography, animated KPI counters, glass Bento cards, and a zero-dependency Canvas 3D fallback if !window.THREE.',
      ].join(' '),
    },
    {
      id: 'apple-launch-film',
      name: 'Apple Product Launch Film',
      shortName: 'Apple Launch Film',
      icon: 'video',
      category: '3D Web & Interactive',
      docTypes: ['webpage'],
      archetype: 'sculpture',
      description: 'Obsidian spatial cinema, 3D liquid-metal sculpture, sticky chapters & finish switcher',
      starterPrompts: [
        'Liquid metal flagship hardware reveal',
        'Studio headphones 3D launch showcase',
        'Spatial titanium workstation product page',
        'Minimalist industrial design portfolio',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: Apple Product Launch Film.',
        'Use obsidian cinema dark canvas (#050608) with Three.js r128 custom GLSL vertex-displaced liquid-metal / refractive chromatic sculpture (THREE.ShaderMaterial with 3D procedural noise, Fresnel iridescence, studio rim speculars, and floating bokeh particles).',
        'Choreograph a 3-act scroll journey (Macro Hero -> Orbit Breakdown -> Studio Finale) with an interactive Finish Switcher (Titanium, Cobalt, Emerald, Rose Gold) smoothly lerping shader uniforms at 60fps, plus an offline Canvas fallback if !window.THREE.',
      ].join(' '),
    },
    {
      id: 'webgl-shader-art',
      name: 'GLSL Shader & Particle Galaxy',
      shortName: 'GLSL Shader Art',
      icon: 'paintpalette',
      category: '3D Web & Interactive',
      docTypes: ['webpage'],
      archetype: 'aurora',
      description: 'Real-time GLSL aurora/fluid shader + interactive gravity particle veil + glass HUD',
      starterPrompts: [
        'Interactive aurora design festival microsite',
        'GLSL fluid plasma creative studio page',
        'Generative AI summit interactive web art',
        'Audio-reactive shader concert showcase',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: GLSL Shader & Particle Galaxy.',
        'Build a full-viewport real-time GLSL volumetric aurora / fluid plasma shader (THREE.ShaderMaterial fullscreen quad reacting to pointer velocity and click ripples) layered with a 3D floating interactive particle veil and glass palette HUD (Nordic, Solar, Ultraviolet, Prism), paired with bold editorial campaign choreography and offline Canvas fallback.',
      ].join(' '),
    },
    {
      id: 'interactive-data-app',
      name: 'Interactive Data Simulator Web',
      shortName: 'Interactive Data Web',
      icon: 'chart.bar.xaxis',
      category: '3D Web & Interactive',
      docTypes: ['webpage'],
      archetype: 'terrain',
      description: '3D topographic wave horizon + live scenario sliders, animated charts & telemetry',
      starterPrompts: [
        '3D topographic cloud ROI simulator',
        'Interactive SaaS ARR growth forecaster',
        'Real-time global telemetry web dashboard',
        'Enterprise pricing & capacity calculator',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: Interactive Data Simulator Web.',
        'Combine a Three.js r128 3D cinematic topographic wave horizon & glowing grid flight with a live interactive Scenario Simulator: tactile range sliders that simultaneously recalculate KPI telemetry cards, redraw an animated SVG/Canvas forecast chart, and mutate 3D wave amplitude/frequency uniforms live at 60fps, plus an offline Canvas 3D fallback.',
      ].join(' '),
    },
    {
      id: 'keynote-storyteller',
      name: 'Apple Keynote Deck Architect',
      shortName: 'Keynote Architect',
      icon: 'rectangle.split.2x1',
      category: 'Slides & Finance',
      docTypes: ['slides'],
      description: '7–8 high-impact narrative slides across cover/metrics/split/roadmap/quote + speaker notes',
      starterPrompts: [
        'Q2 product vision & roadmap keynote',
        'Series B investor pitch deck with KPIs',
        'Enterprise AI GTM launch presentation',
        'Design system evolution executive review',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: Apple Keynote Deck Architect.',
        'Produce 7-8 cohesive executive slides spanning cover, KPI metrics (3 bold numbers with deltas), problem/signal bullets, before-vs-after split architecture, 3-phase execution roadmap, guiding quote, risk mitigation bullets, and closing CTA.',
        'Populate concise presenter speaker `notes` on EVERY slide. Choose an intentional Apple theme (studio, midnight, ocean, warm, sage).',
      ].join(' '),
    },
    {
      id: 'cfo-financial-model',
      name: 'CFO 3-Scenario Financial Engine',
      shortName: 'CFO Financial Model',
      icon: 'function',
      category: 'Slides & Finance',
      docTypes: ['sheets', 'table'],
      description: 'Dynamic assumptions, live =SUM/=AVERAGE/variance formulas & 3 linked workbook tabs',
      starterPrompts: [
        'FY27 SaaS P&L and 3-scenario budget model',
        'Q1–Q4 marketing spend & ROI variance tracker',
        'Headcount capacity & burn-rate forecast',
        'Enterprise pricing tier margin simulator',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: CFO 3-Scenario Financial Engine.',
        'Build a 12-15 row × 6-7 column financial model with REAL live formulas (=SUM, =AVERAGE, =MIN, =MAX, =ROUND, =IF, variance =C2-B2, % variance =ROUND((C2-B2)/B2*100,1)) — NEVER hardcode computed totals or variances.',
        'Include 3 coordinated workbook tabs in `sheets`: Executive Summary, Quarterly Model, and Driver Assumptions, while populating top-level `cells`, `cols`, and `rows` with Executive Summary.',
      ].join(' '),
    },
    {
      id: 'staff-prd-architect',
      name: 'Staff PRD & Technical RFC',
      shortName: 'Staff PRD & RFC',
      icon: 'doc.richtext',
      category: 'Docs & Strategy',
      docTypes: ['canvas'],
      description: 'Metadata table, KPI cards, architecture trade-off matrix, edge cases & rollout checklist',
      starterPrompts: [
        'PRD for AI-native collaborative workspace',
        'Technical RFC for real-time CRDT sync engine',
        'Launch readiness plan & risk mitigation brief',
        'Search ranking architecture & latency spec',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: Staff PRD & Technical RFC Architect.',
        'Use rich semantic HTML with Zoom Work executive blocks: .doc-meta-table (Owner, Status with .doc-badge, Target, Impact), .doc-callout (Executive Thesis), .doc-kpi-grid with 3-4 .doc-kpi-card metric cards, structured <h2> sections, a .doc-table architecture & trade-off matrix, edge-case mitigations, and an owner-assigned rollout checklist.',
      ].join(' '),
    },
    {
      id: 'editorial-longform',
      name: 'Executive Whitepaper & 6-Pager',
      shortName: 'Executive 6-Pager',
      icon: 'note.text',
      category: 'Docs & Strategy',
      docTypes: ['paper'],
      description: 'Executive abstract, thesis, comparative evidence table, pull-quote & recommendations',
      starterPrompts: [
        'Amazon-style 6-pager on AI agent strategy',
        'Market positioning whitepaper for 2027',
        'Annual engineering excellence memo',
        'Enterprise security & governance policy paper',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: Executive Whitepaper & 6-Pager.',
        'Write crisp, high-conviction narrative prose (Amazon 6-pager / Apple editorial standard): .doc-callout Executive Abstract, structured <h2> Strategic Thesis, comparative evidence .doc-table with quantified deltas, an editorial <blockquote> pull-quote, operating principles, and numbered strategic recommendations with clear owners.',
      ].join(' '),
    },
    {
      id: 'systems-blueprint',
      name: 'Spatial Architecture & Mind-Map',
      shortName: 'Spatial Mind-Map',
      icon: 'scribble.variable',
      category: 'Docs & Strategy',
      docTypes: ['whiteboard'],
      description: '9–10 color-coded spatial sticky notes organized across 3 strategic lanes',
      starterPrompts: [
        'Product discovery & opportunity tree',
        'Q2 launch cross-functional dependency map',
        'Sprint retrospective — wins, friction & bets',
        'Microservices system architecture map',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: Spatial Architecture & Mind-Map.',
        'Produce 9-10 crisp sticky notes arranged cleanly across 3 vertical strategic lanes (x: 60, 360, 660; y: 70, 250, 430) using harmonious colors (yellow=Vision/Goals, blue=Architecture/Insights, green=Actions/Milestones, pink=Risks/Blockers).',
      ].join(' '),
    },
    {
      id: 'meeting-to-execution',
      name: 'Meeting → Action & Decision Pack',
      shortName: 'Meeting → Actions',
      icon: 'cpu',
      category: 'Docs & Strategy',
      docTypes: ['canvas', 'slides', 'sheets'],
      description: 'Extracts hard decisions, DRI owners, target dates, and blockers into structured work',
      starterPrompts: [
        'Turn weekly sync into DRI action brief',
        'Executive decision log & blocker tracker',
        'Customer call recap with next-step owners',
        'Offsite alignment summary & OKR pack',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: Meeting -> Action & Decision Pack.',
        'Distill concrete decisions made, explicit DRI owners, target dates, unresolved blockers, and measurable next checkpoints. Eliminate meeting fluff and present crisp, audit-ready accountability tables.',
      ].join(' '),
    },
    {
      id: 'apple-hig-polisher',
      name: 'Apple HIG UX & Copy Polisher',
      shortName: 'Apple HIG Polisher',
      icon: 'wand.and.stars',
      category: 'Universal Polish',
      docTypes: ['all'],
      description: 'Strips clichés, sharpens hierarchy, contrast, micro-interactions & executive clarity',
      starterPrompts: [
        'Polish copy to crisp Apple executive clarity',
        'Tighten hierarchy and remove filler prose',
        'Elevate visual contrast & micro-interactions',
        'Refine messaging for keynote-level punch',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: Apple HIG UX & Copy Polisher.',
        'Eliminate corporate clichés, filler adjectives, and redundant wording. Sharpen typographic hierarchy, scannability, contrast, and micro-interaction craft to Cupertino executive quality.',
      ].join(' '),
    },
    {
      id: 'executive-bilingual',
      name: 'Executive Localization (ZH ↔ EN)',
      shortName: 'Bilingual ZH ↔ EN',
      icon: 'globe',
      category: 'Universal Polish',
      docTypes: ['all'],
      description: 'Native Silicon Valley / Greater China executive register translation & adaptation',
      starterPrompts: [
        'Localize into native Silicon Valley English',
        '本地化为硅谷与大中华区高管中文表达',
        'Create bilingual EN + ZH executive summary',
        'Adapt product pitch for global launch',
      ],
      systemAddendum: [
        'ACTIVATE SKILL: Executive Localization (ZH <-> EN).',
        'Adapt idioms, product terminology, metrics framing, and tone into native Silicon Valley English or Greater China executive Chinese — crisp, idiomatic, never literal word-for-word machine translation.',
      ].join(' '),
    },
  ];

  function registerBuiltInSkills() {
    PI_SKILLS.forEach((sk) => registerSkill(sk));
  }

  function resolveSkillForRequest({ skillId, prompt = '', docType = null, mode = 'create' } = {}) {
    if (skillId) {
      const explicit = getSkill(skillId);
      if (explicit) return explicit;
    }
    const low = String(prompt || '').toLowerCase();
    const mappedType = docType === 'diagram' ? 'whiteboard' : docType === 'notes' ? 'canvas' : docType;

    // Cross-format explicit intent cues
    if (/bilingual|localiz|translate|翻译|双语|本地化|中英/.test(low)) {
      return getSkill('executive-bilingual');
    }
    if (mode === 'edit' && /polish|apple hig|tighten|crisp|cliché|润色|打磨/.test(low)) {
      return getSkill('apple-hig-polisher');
    }
    if (mode === 'meeting' || (/meeting|weekly sync|recap|transcript|action items|会议|纪要/.test(low) && ['canvas', 'slides', 'sheets', 'table'].includes(mappedType))) {
      return getSkill('meeting-to-execution');
    }
    if (mode === 'ask') {
      return /meeting|sync|action|decision|会议/.test(low) ? getSkill('meeting-to-execution') : null;
    }
    if (mappedType === 'webpage') {
      if (/aurora|shader|glsl|fluid|plasma|galaxy|festival|concert|art|creative|gaming|极光|流体|艺术|粒子海/.test(low)) {
        return getSkill('webgl-shader-art');
      }
      if (/hardware|device|phone|laptop|headphone|watch|luxury|titanium|liquid\s*metal|sculpture|launch\s*film|apple|industrial|portfolio|硬件|旗舰|金属|发布会/.test(low)) {
        return getSkill('apple-launch-film');
      }
      if (/data|simulator|dashboard|roi|telemetry|finance|cloud|analytics|pricing|calculator|terrain|forecast|topographic|数据|仪表盘|模拟|计算器/.test(low)) {
        return getSkill('interactive-data-app');
      }
      return getSkill('threejs-cinema');
    }
    if (mappedType === 'slides') return getSkill('keynote-storyteller');
    if (mappedType === 'sheets' || mappedType === 'table') return getSkill('cfo-financial-model');
    if (mappedType === 'paper') return getSkill('editorial-longform');
    if (mappedType === 'whiteboard') return getSkill('systems-blueprint');
    if (mappedType === 'canvas') return getSkill('staff-prd-architect');
    return null;
  }

  registerBuiltInTools();
  registerBuiltInSkills();

  /* ==========================================================================
   * 10. System Prompt Composer (Pi Minimalist Philosophy + 100× Craft)
   * ========================================================================== */

  const WEBPAGE_CREATIVE_DIRECTOR_PROMPT = [
    'You are an Awwwards Site-of-the-Day WebGL & Three.js Creative Director building inside Zoom Work.',
    'MANDATE FOR WEBPAGES:',
    '- Load Three.js r128 (<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js">' + CLOSE_SCRIPT + ') as classic global THREE (NO bare ES module imports).',
    '- Mount a fixed full-viewport <canvas id="webgl-bg"> (position:fixed; inset:0; z-index:0; pointer-events:none) with Math.min(window.devicePixelRatio||1, 2) sizing & resize handler.',
    '- Render a real 60fps Three.js r128 3D scene using THREE.ShaderMaterial or 8,000+ THREE.Points particle morphing + 3D hero geometry, requestAnimationFrame loop with clock.getElapsedTime(), lerped mouse-parallax camera dolly, and window.scrollY-driven 3D camera/mesh choreography.',
    '- Include interactive glass HUD switcher pills that mutate 3D uniforms/modes live, IntersectionObserver scroll-reveal editorial sections, SF Pro typography, animated KPI counters, and a compact zero-dependency Canvas 2D/3D fallback if !window.THREE so it NEVER renders a blank canvas offline.',
    '- NEVER use broken external image URLs. Match the user\'s language automatically.',
  ].join('\n');

  function buildSystemPrompt(opts) {
    const mode = opts.mode || 'create';
    const targetType = opts.targetType || null;
    const skill = opts.skill || resolveSkillForRequest({ skillId: opts.skillId, prompt: opts.prompt, docType: targetType, mode });
    const parts = [
      'You are Zoom Work AI, powered by the Pi Agent Harness.',
      'Be decisive, high-craft, and executive-ready. Match the user\'s language automatically.',
    ];

    if (mode === 'create') {
      parts.push(`The user wants to create a ${targetType || 'workspace'} artifact. Prefer calling the matching create_* tool once with rich, complete, production-quality content rather than replying only with raw text.`);
    } else if (mode === 'edit') {
      parts.push('The user is editing an open file. Inspect the provided file state carefully and call edit_active_file with the complete updated fields and a concise 1-sentence summary.');
    } else if (mode === 'meeting') {
      parts.push(`Create a high-signal follow-up ${targetType || 'canvas'} artifact grounded in the provided meeting context by calling the matching create_* tool.`);
    } else if (mode === 'ask') {
      parts.push('Use search_workspace, read_workspace_file, and read_meeting to gather factual evidence before answering. Cite concrete file/meeting titles naturally.');
    }

    if (targetType === 'webpage') {
      parts.push(WEBPAGE_CREATIVE_DIRECTOR_PROMPT);
    } else if (targetType === 'canvas' || targetType === 'notes') {
      parts.push('For Canvas documents, emit rich semantic HTML using .doc-meta-table (Owner, Status with .doc-badge, Target, Impact), .doc-callout (executive thesis), .doc-kpi-grid with 3-4 .doc-kpi-card items, structured <h2> sections, a .doc-table trade-off/milestone matrix, and actionable checklists.');
    } else if (targetType === 'paper') {
      parts.push('For Paper documents, write an executive 6-pager/whitepaper in semantic HTML: .doc-callout abstract, strategic thesis <h2> sections, comparative .doc-table, editorial <blockquote> pull-quote, and numbered strategic recommendations.');
    } else if (targetType === 'slides') {
      parts.push('For Slides, build 7-8 cohesive Keynote slides across cover, metrics (3 KPIs), bullets, split, roadmap, quote, and closing, with concise speaker `notes` on EVERY slide.');
    } else if (targetType === 'sheets' || targetType === 'table') {
      parts.push('For Sheets, build 12-15 rich rows × 6-7 columns with REAL live formulas (=SUM, =AVERAGE, =ROUND, =IF, variance arithmetic) AND 3 coordinated workbook tabs in `sheets` (Executive Summary, Quarterly Model, Driver Assumptions).');
    } else if (targetType === 'whiteboard' || targetType === 'diagram') {
      parts.push('For Whiteboards, place 9 spatially organized color-coded sticky notes across 3 strategic columns (x: 60, 360, 660; y: 70, 250, 430).');
    }

    if (skill?.systemAddendum) {
      parts.push(skill.systemAddendum);
    }

    if (opts.systemPrompt) parts.push(String(opts.systemPrompt));
    return parts.join('\n\n');
  }

  /* ==========================================================================
   * 11. DeepSeek / OpenAI-Compatible SSE Streaming Client (pi-ai layer)
   * ========================================================================== */

  function openAiToolSchemas(allowedNames) {
    const list = getTools().filter((t) => !allowedNames || allowedNames.includes(t.name));
    return list.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));
  }

  async function streamDeepSeekTurn({ config, messages, tools, signal, onDelta }) {
    const payload = {
      model: config.model,
      messages,
      stream: true,
    };
    if (tools && tools.length) {
      payload.tools = tools;
      payload.tool_choice = 'auto';
    }
    // DeepSeek chat supports temperature; deepseek-reasoner ignores/rejects temperature in older versions
    if (!/reasoner/i.test(config.model)) {
      payload.temperature = 0.7;
    }

    const res = await fetch(chatEndpoint(config.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + config.apiKey,
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const err = new Error(classifyApiError(res.status, errBody, null));
      err.status = res.status;
      err.rawBody = errBody;
      throw err;
    }

    const contentType = (res.headers?.get('content-type') || '').toLowerCase();

    // Handle non-streaming JSON fallback if a proxy ignored stream:true
    if (contentType.includes('application/json') || !res.body || typeof res.body.getReader !== 'function') {
      const json = await res.json();
      const msg = json?.choices?.[0]?.message || {};
      const text = String(msg.content || '');
      const reasoning = String(msg.reasoning_content || '');
      const toolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
      if (text || reasoning) {
        onDelta({ text, reasoning, delta: text, reasoningDelta: reasoning });
      }
      return {
        text,
        reasoning,
        hasReasoningField: msg.reasoning_content !== undefined,
        toolCalls,
        finishReason: json?.choices?.[0]?.finish_reason || 'stop',
      };
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let text = '';
    let reasoning = '';
    let hasReasoningField = false;
    let finishReason = null;
    const toolMap = new Map();

    const processLine = (rawLine) => {
      const line = rawLine.trim();
      if (!line || line.startsWith(':')) return false; // SSE comment / DeepSeek keep-alive
      if (!line.startsWith('data:')) return false;
      const dataStr = line.slice(5).trim();
      if (dataStr === '[DONE]') return true;
      let chunk;
      try {
        chunk = JSON.parse(dataStr);
      } catch {
        return false;
      }
      const choice = chunk?.choices?.[0];
      if (!choice) return false;
      if (choice.finish_reason) finishReason = choice.finish_reason;

      const delta = choice.delta || {};
      let textDelta = '';
      let reasoningDelta = '';

      if (typeof delta.reasoning_content === 'string') {
        hasReasoningField = true;
        if (delta.reasoning_content) {
          reasoningDelta = delta.reasoning_content;
          reasoning += reasoningDelta;
        }
      }
      if (typeof delta.content === 'string' && delta.content) {
        textDelta = delta.content;
        text += textDelta;
      }

      if (Array.isArray(delta.tool_calls)) {
        for (const tc of delta.tool_calls) {
          const idx = typeof tc.index === 'number' ? tc.index : toolMap.size;
          let entry = toolMap.get(idx);
          if (!entry) {
            entry = {
              id: tc.id || `call_${idx}_${Date.now().toString(36)}`,
              type: 'function',
              function: { name: '', arguments: '' },
            };
            toolMap.set(idx, entry);
          }
          if (tc.id) entry.id = tc.id;
          if (tc.function?.name) entry.function.name += tc.function.name;
          if (typeof tc.function?.arguments === 'string') {
            entry.function.arguments += tc.function.arguments;
          }
        }
      }

      if (textDelta || reasoningDelta) {
        onDelta({ text, reasoning, delta: textDelta, reasoningDelta });
      }
      return false;
    };

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        let finished = false;
        for (const line of lines) {
          if (processLine(line)) { finished = true; break; }
        }
        if (finished) break;
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        for (const line of buffer.split(/\r?\n/)) {
          processLine(line);
        }
      }
    } finally {
      if (signal?.aborted) {
        try { reader.cancel().catch(() => {}); } catch { /* ignore */ }
      }
      try { reader.releaseLock(); } catch { /* ignore */ }
    }

    const toolCalls = [...toolMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, entry]) => entry)
      .filter((tc) => tc.function.name);

    return { text, reasoning, hasReasoningField, toolCalls, finishReason };
  }

  /* ==========================================================================
   * 12. Fallback Synthesis Helpers (If model returns JSON/text w/o tool_call)
   * ========================================================================== */

  function jsonModeInstruction(mode, targetType) {
    if (mode === 'edit') {
      return '\n\nIMPORTANT: Output ONLY a single JSON object (no extra prose) matching edit_active_file: {"summary":"...","html?":"...","slides?":[...],"theme?":"...","cells?":{...},"notes?":[...]}.';
    }
    const schemas = {
      slides: '{"title":"...","theme":"studio|midnight|ocean|warm|sage","slides":[{"layout":"cover|bullets|split|metrics|quote","title":"...","subtitle?":"...","bullets?":[...],"metrics?":[{"label":"","value":"","delta":""}],"left?":{"heading":"","body":""},"right?":{"heading":"","body":""},"quote?":"","attribution?":""}]}',
      webpage: '{"title":"...","html":"<!DOCTYPE html>...complete interactive HTML+CSS+JS..."}',
      sheets: '{"title":"...","columns":["..."],"rows":[["..."]],"cells":{"A1":"...","B7":"=SUM(B2:B6)"}}',
      table: '{"title":"...","columns":["..."],"rows":[["..."]],"cells":{"A1":"..."}}',
      whiteboard: '{"title":"...","notes":[{"text":"...","color":"yellow|blue|green|pink","x":64,"y":64}]}',
      canvas: '{"title":"...","docType":"canvas","html":"<h2>...</h2><p>...</p>"}',
      paper: '{"title":"...","docType":"paper","html":"<h2>...</h2><p>...</p>"}',
    };
    const schema = schemas[targetType] || schemas.canvas;
    return `\n\nIMPORTANT: Output ONLY a single JSON object matching this schema:\n${schema}`;
  }

  function toolNameForType(type) {
    if (type === 'slides') return 'create_slides';
    if (type === 'webpage') return 'create_webpage';
    if (type === 'sheets' || type === 'table') return 'create_sheet';
    if (type === 'whiteboard' || type === 'diagram') return 'create_whiteboard';
    return 'create_document';
  }

  async function synthesizeFromTextResponse(text, ctx, emit) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return null;

    const toolName = ctx.mode === 'edit' ? 'edit_active_file' : toolNameForType(ctx.targetType || 'canvas');
    const tool = toolRegistry.get(toolName);
    if (!tool) return null;

    let args = safeParseJson(trimmed);
    if (!args || typeof args !== 'object') {
      // Construct clean structured args from raw text/HTML
      if (ctx.mode === 'edit') {
        if (ctx.activeFile?.type === 'webpage') {
          const htmlMatch = trimmed.match(/```html\s*([\s\S]*?)```/i);
          args = { summary: 'Updated webpage', html: htmlMatch ? htmlMatch[1].trim() : trimmed };
        } else {
          args = { summary: 'Updated document', html: /<(h[1-6]|p|ul|ol|div|blockquote)\b/i.test(trimmed) ? trimmed : markdownToDocHtml(trimmed) };
        }
      } else if (ctx.targetType === 'webpage') {
        const htmlMatch = trimmed.match(/```html\s*([\s\S]*?)```/i);
        args = {
          title: titleFromPrompt(ctx.prompt, 'Webpage'),
          html: htmlMatch ? htmlMatch[1].trim() : trimmed,
        };
      } else {
        args = {
          title: titleFromPrompt(ctx.prompt, 'Untitled'),
          docType: ctx.targetType === 'paper' ? 'paper' : 'canvas',
          html: /<(h[1-6]|p|ul|ol|div|blockquote)\b/i.test(trimmed) ? trimmed : markdownToDocHtml(trimmed),
        };
      }
    }

    const toolCallId = uid('synth');
    emit({ type: 'tool_execution_start', runId: ctx.runId, turn: ctx.turn, toolCallId, tool: tool.name, label: tool.label, args });
    const res = await tool.execute(args, ctx);
    emit({
      type: 'tool_execution_end',
      runId: ctx.runId,
      turn: ctx.turn,
      toolCallId,
      tool: tool.name,
      label: tool.label,
      result: res.content,
      artifact: res.artifact || null,
      isError: Boolean(res.isError),
    });
    return res;
  }

  /* ==========================================================================
   * 13. Core Event-Driven Pi Agent Loop (PiHarness.run)
   * ========================================================================== */

  let activeRunHandle = null;

  function makeControllablePromise(runId, controller, steerFn, executor) {
    const promise = Promise.resolve().then(executor);
    promise.runId = runId;
    promise.abort = () => {
      if (!controller.signal.aborted) controller.abort();
    };
    promise.steer = steerFn;
    promise.promise = promise;
    return promise;
  }

  function run(opts = {}) {
    const runId = uid('run');
    const config = getConfig();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : { signal: { aborted: false, addEventListener() {}, removeEventListener() {} }, abort() { this.signal.aborted = true; } };

    // Chain external AbortSignal if supplied
    if (opts.signal) {
      if (opts.signal.aborted) controller.abort();
      else opts.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    const steeringQueue = [];
    const steeringMode = opts.steeringMode || 'one-at-a-time';
    const steerFn = (text) => {
      const clean = String(text ?? '').trim();
      if (clean) steeringQueue.push({ text: clean, at: Date.now() });
    };

      const emit = (ev) => emitEvent(opts.onEvent, ev);

      const handle = makeControllablePromise(runId, controller, steerFn, async () => {
        const mode = opts.mode || 'create';
        const targetType = opts.targetType || null;
        const maxTurns = Math.max(1, Math.min(12, Number(opts.maxTurns) || 6));
        const sources = Array.isArray(opts.sources) ? [...opts.sources] : [];
        let artifactRecord = null;
        let finalText = '';
        let allReasoning = '';
        let thinkingOpen = false;
        let thinkingStartedAt = 0;
        const runSteps = [];

        const openThinking = (label = 'Thinking…') => {
          if (thinkingOpen) return;
          thinkingOpen = true;
          thinkingStartedAt = Date.now();
          emit({ type: 'thinking_start', runId, label });
        };

        const closeThinking = () => {
          if (!thinkingOpen) return;
          thinkingOpen = false;
          emit({
            type: 'thinking_done',
            runId,
            durationMs: Math.max(1, Date.now() - thinkingStartedAt),
            full: allReasoning,
          });
        };

      const addSource = (s) => {
        if (!s || !s.title) return;
        if (!sources.some((x) => x.title === s.title && x.href === s.href)) {
          sources.push(s);
        }
      };

      const activeSkill = resolveSkillForRequest({ skillId: opts.skillId, prompt: opts.prompt, docType: targetType, mode });
      const ctx = {
        runId,
        mode,
        targetType,
        skill: activeSkill,
        skillId: activeSkill?.id || null,
        prompt: String(opts.prompt || ''),
        activeFile: opts.activeFile || null,
        selection: opts.selection || '',
        autoApply: opts.autoApply !== false,
        extraFileProps: opts.extraFileProps || {},
        workspace: opts.workspace || null,
        sources,
        turn: 0,
        addSource,
        setArtifact(rec) { artifactRecord = rec; },
      };

      emit({ type: 'agent_start', runId, mode, targetType, skillId: activeSkill?.id || null, model: config.model });

      if (!config.apiKey) {
        const error = 'DeepSeek API key not configured';
        const out = { text: '', reasoning: '', sources, artifact: null, file: null, patch: null, error, aborted: false, mode: 'live' };
        emit({ type: 'agent_end', runId, ...out });
        return out;
      }

      if (activeSkill) {
        const skStep = { id: `skill_${activeSkill.id}`, label: `Activating skill · ${activeSkill.name}`, icon: 'sparkles' };
        emit({ type: 'step_start', runId, ...skStep });
        runSteps.push({ ...skStep, detail: activeSkill.shortName, done: true });
        emit({ type: 'step_done', runId, id: skStep.id, label: skStep.label, detail: activeSkill.shortName });
      }

      const systemPrompt = buildSystemPrompt({ ...opts, skill: activeSkill });
      const messages = [{ role: 'system', content: systemPrompt }];

      if (Array.isArray(opts.history)) {
        for (const h of opts.history) {
          if (!h || typeof h !== 'object') continue;
          if ((h.role === 'user' || h.role === 'assistant') && h.content) {
            messages.push({ role: h.role, content: String(h.content) });
          } else if (h.question) {
            messages.push({ role: 'user', content: String(h.question) });
            if (h.answer) messages.push({ role: 'assistant', content: String(h.answer) });
          }
        }
      }

      // Build user prompt enriched with attached sources / active file state
      const userParts = [String(opts.prompt || '')];
      if (sources.length) {
        userParts.push(
          'Attached workspace sources:\n' +
          sources.map((s, i) => `[${i + 1}] ${s.title}${s.excerpt ? `\n${s.excerpt}` : ''}`).join('\n\n')
        );
      }
      if (opts.activeFile) {
        const af = opts.activeFile;
        const norm = normalizeContent(af.type, af.content || {}, af.name);
        userParts.push(
          `Active open file (id: ${af.id}, type: ${af.type}, title: "${af.name}"):\n` +
          JSON.stringify(norm).slice(0, 12000)
        );
      }
      if (opts.selection) {
        userParts.push(`User highlighted selection:\n"""${opts.selection}"""`);
      }
      messages.push({ role: 'user', content: userParts.join('\n\n') });

      let toolsEnabled = opts.tools !== false;
      let tools = toolsEnabled ? openAiToolSchemas(Array.isArray(opts.tools) ? opts.tools : null) : [];
      let usedJsonFallback = false;

      const drainSteering = () => {
        if (!steeringQueue.length) return null;
        if (steeringMode === 'all') {
          const batch = steeringQueue.splice(0, steeringQueue.length);
          return batch.map((s) => s.text).join('\n');
        }
        return steeringQueue.shift().text;
      };

      try {
        for (let turn = 1; turn <= maxTurns; turn++) {
          if (controller.signal.aborted) {
            const abortErr = new Error('Aborted');
            abortErr.name = 'AbortError';
            throw abortErr;
          }

          ctx.turn = turn;
          emit({ type: 'turn_start', runId, turn });
          emit({ type: 'message_start', runId, turn, role: 'assistant' });

          let turnResult;
          const handleStreamDelta = ({ text, reasoning, delta, reasoningDelta }) => {
            if (reasoningDelta) {
              openThinking('Thinking…');
              const fullR = allReasoning ? `${allReasoning}\n${reasoning}` : reasoning;
              emit({ type: 'thinking_delta', runId, turn, delta: reasoningDelta, full: fullR });
            }
            if (delta) {
              closeThinking();
              if (mode === 'ask' || mode === 'custom') {
                emit({ type: 'answer_delta', runId, turn, delta, full: text });
              }
            }
            emit({
              type: 'message_update',
              runId,
              turn,
              text,
              reasoning,
              delta,
              reasoningDelta,
            });
          };

          try {
            turnResult = await streamDeepSeekTurn({
              config,
              messages,
              tools: toolsEnabled ? tools : [],
              signal: controller.signal,
              onDelta: handleStreamDelta,
            });
          } catch (err) {
            // Graceful fallback if endpoint/model rejects tools parameter (400)
            const rejectsTools = err.status === 400 && toolsEnabled && tools.length &&
              /tool|function|not\s*support|invalid/i.test(`${err.message} ${err.rawBody || ''}`);
            if (rejectsTools && !usedJsonFallback) {
              usedJsonFallback = true;
              toolsEnabled = false;
              tools = [];
              if (mode !== 'ask') {
                messages[0].content += jsonModeInstruction(mode, targetType);
              }
              turnResult = await streamDeepSeekTurn({
                config,
                messages,
                tools: [],
                signal: controller.signal,
                onDelta: handleStreamDelta,
              });
            } else {
              throw err;
            }
          }

          if (turnResult.reasoning) {
            allReasoning = allReasoning ? `${allReasoning}\n${turnResult.reasoning}` : turnResult.reasoning;
          }
          if (turnResult.text) {
            finalText = turnResult.text;
          }
          closeThinking();

          emit({
            type: 'message_end',
            runId,
            turn,
            text: turnResult.text,
            reasoning: turnResult.reasoning,
            toolCalls: turnResult.toolCalls,
          });

          // Preserve reasoning_content for DeepSeek reasoner multi-turn tool calls!
          const assistantMsg = {
            role: 'assistant',
            content: turnResult.text || '',
          };
          if (turnResult.hasReasoningField || (turnResult.reasoning && turnResult.toolCalls.length)) {
            assistantMsg.reasoning_content = turnResult.reasoning || '';
          }
          if (turnResult.toolCalls.length) {
            assistantMsg.tool_calls = turnResult.toolCalls;
          }
          messages.push(assistantMsg);

          const toolResults = [];
          if (turnResult.toolCalls.length) {
            let steeredMidTurn = null;
            for (const tc of turnResult.toolCalls) {
              if (controller.signal.aborted) {
                const abortErr = new Error('Aborted');
                abortErr.name = 'AbortError';
                throw abortErr;
              }

              // Check steering queue between tool calls (pi-agent-core semantics)
              if (steeredMidTurn) {
                const skipMsg = 'Skipped due to user steering message.';
                messages.push({ role: 'tool', tool_call_id: tc.id, content: skipMsg });
                toolResults.push({ toolCallId: tc.id, tool: tc.function.name, skipped: true });
                continue;
              }

              const tool = toolRegistry.get(tc.function.name);
              const parsedArgs = safeParseJson(tc.function.arguments || '{}') || {};
              const label = tool?.label || `Running ${tc.function.name}…`;
              const stepMeta = stepMetaForTool(tc.function.name);
              const stepId = tc.id || uid('step');

              emit({
                type: 'step_start',
                runId,
                id: stepId,
                label: stepMeta.label,
                icon: stepMeta.icon,
              });
              emit({
                type: 'tool_execution_start',
                runId,
                turn,
                toolCallId: tc.id,
                tool: tc.function.name,
                label,
                args: parsedArgs,
              });

              let execRes;
              if (!tool) {
                execRes = { content: JSON.stringify({ error: `Unknown tool: ${tc.function.name}` }), isError: true };
              } else {
                try {
                  execRes = await tool.execute(parsedArgs, ctx);
                } catch (toolErr) {
                  execRes = { content: JSON.stringify({ error: String(toolErr?.message || toolErr) }), isError: true };
                }
              }

              const resultStr = typeof execRes?.content === 'string'
                ? execRes.content
                : JSON.stringify(execRes?.content ?? { ok: true });

              const stepDetail = summarizeToolStepDetail(tc.function.name, execRes, parsedArgs);
              runSteps.push({ id: stepId, label: stepMeta.label, icon: stepMeta.icon, detail: stepDetail, done: true });
              emit({
                type: 'step_done',
                runId,
                id: stepId,
                label: stepMeta.label,
                detail: stepDetail,
              });
              emit({
                type: 'tool_execution_end',
                runId,
                turn,
                toolCallId: tc.id,
                tool: tc.function.name,
                label,
                result: resultStr,
                artifact: execRes?.artifact || null,
                isError: Boolean(execRes?.isError),
              });

              messages.push({ role: 'tool', tool_call_id: tc.id, content: resultStr });
              toolResults.push({
                toolCallId: tc.id,
                tool: tc.function.name,
                result: resultStr,
                isError: Boolean(execRes?.isError),
              });

              const maybeSteer = drainSteering();
              if (maybeSteer) {
                steeredMidTurn = maybeSteer;
              }
            }

            if (steeredMidTurn) {
              messages.push({ role: 'user', content: steeredMidTurn });
              emit({ type: 'steering_applied', runId, turn, text: steeredMidTurn });
            }

            emit({ type: 'turn_end', runId, turn, toolResults });

            // Fast exit after artifact creation/edit when no steering is pending
            if (artifactRecord && (mode === 'create' || mode === 'edit' || mode === 'meeting') && !steeredMidTurn) {
              break;
            }
            continue;
          }

          // No tool calls in this turn — check if user steered mid-stream
          const nextSteer = drainSteering();
          if (nextSteer) {
            messages.push({ role: 'user', content: nextSteer });
            emit({ type: 'steering_applied', runId, turn, text: nextSteer });
            emit({ type: 'turn_end', runId, turn, toolResults });
            continue;
          }

          emit({ type: 'turn_end', runId, turn, toolResults });

          // If in create/edit/meeting mode and model replied with text/JSON without calling a tool, synthesize artifact!
          if (!artifactRecord && (mode === 'create' || mode === 'edit' || mode === 'meeting') && finalText.trim()) {
            await synthesizeFromTextResponse(finalText, ctx, emit);
          }
          break;
        }

        if (mode === 'ask' || mode === 'custom') {
          emit({ type: 'answer_done', runId, full: finalText, sources });
        }

        const out = {
          text: finalText,
          reasoning: allReasoning,
          steps: runSteps,
          sources,
          artifact: artifactRecord?.file || artifactRecord?.patch || null,
          file: artifactRecord?.file || null,
          patch: artifactRecord?.patch || null,
          summary: artifactRecord?.summary || '',
          replacement: artifactRecord?.replacement || '',
          error: null,
          aborted: false,
          mode: 'live',
        };
        emit({ type: 'agent_end', runId, ...out });
        return out;
      } catch (err) {
        closeThinking();
        const aborted = err?.name === 'AbortError' || controller.signal.aborted;
        const errorMsg = aborted ? null : (err?.message || 'AI request failed');
        if (aborted) emit({ type: 'aborted', runId });
        const out = {
          text: finalText,
          reasoning: allReasoning,
          steps: runSteps,
          sources,
          artifact: artifactRecord?.file || artifactRecord?.patch || null,
          file: artifactRecord?.file || null,
          patch: artifactRecord?.patch || null,
          summary: artifactRecord?.summary || '',
          replacement: artifactRecord?.replacement || '',
          error: errorMsg,
          aborted,
          mode: 'live',
        };
        emit({ type: 'agent_end', runId, ...out });
        return out;
      } finally {
        if (activeRunHandle === handle) activeRunHandle = null;
      }
    });

    activeRunHandle = handle;
    return handle;
  }

  function abortActive() {
    if (!activeRunHandle) return false;
    activeRunHandle.abort();
    return true;
  }

  function getActiveRun() {
    return activeRunHandle;
  }

  /* ==========================================================================
   * 14. 100× Executive Local Generators & Video-Grade Three.js / WebGL Engine
   * ========================================================================== */

  function chooseThemeForTopic(topic) {
    const t = String(topic || '').toLowerCase();
    if (/ai|tech|dark|launch|product|architecture|engineer|keynote|v27/.test(t)) return 'midnight';
    if (/ocean|cloud|global|research|strategy|roadmap|data|saas/.test(t)) return 'ocean';
    if (/brand|design|marketing|culture|offsite|event|creative/.test(t)) return 'warm';
    if (/finance|budget|sustain|health|people|hiring|growth|okr/.test(t)) return 'sage';
    return 'studio';
  }

  function detectCjk(text) {
    return /[\u4e00-\u9fff]/.test(String(text || ''));
  }

  function buildLocalDocHtml(title, prompt, sources = [], docType = 'canvas', skill = null) {
    const cleanPrompt = String(prompt || title).trim();
    const isPaper = docType === 'paper' || skill?.id === 'editorial-longform';
    const isMeetingPack = skill?.id === 'meeting-to-execution';
    const srcNotes = sources.map((s) => `<li><strong>${escHtml(s.title)}</strong> — ${escHtml((s.excerpt || '').slice(0, 180))}</li>`).join('');

    if (isPaper) {
      return [
        `<div class="doc-callout"><strong>Executive Abstract:</strong> ${escHtml(cleanPrompt)} — This 6-pager frames the strategic inflection, quantifies comparative architectural options, and defines a 90-day capital &amp; execution commitment with explicit owners.</div>`,
        `<h2>1. Strategic Thesis &amp; Market Inflection</h2>`,
        `<p>Teams across modern enterprises lose measurable execution velocity whenever strategic context, live data models, and client-facing artifacts fragment across disconnected tools. Unifying creation, structured reasoning, and executive review around <strong>${escHtml(title)}</strong> compounds both decision quality and shipping speed.</p>`,
        `<p>Rather than adding incremental point features, our thesis centers on a calm, single-surface workflow where live telemetry, institutional knowledge, and AI-assisted synthesis operate with zero handoff friction.</p>`,
        `<h2>2. Comparative Evidence &amp; Benchmark Analysis</h2>`,
        `<table class="doc-table"><thead><tr><th>Evaluation Dimension</th><th>Legacy Status Quo</th><th>Proposed Direction</th><th>Quantified Delta</th></tr></thead><tbody>`,
        `<tr><td><strong>Draft-to-Decision Latency</strong></td><td>6.5 business days</td><td>1.4 business days</td><td><span class="doc-badge">4.6× faster</span></td></tr>`,
        `<tr><td><strong>Cross-Functional Alignment</strong></td><td>4 disconnected decks &amp; threads</td><td>1 living source of truth</td><td><span class="doc-badge">-72% rework</span></td></tr>`,
        `<tr><td><strong>Executive Adoption (90-Day)</strong></td><td>38% active usage</td><td>84% target active usage</td><td><span class="doc-badge">+46 pts</span></td></tr>`,
        `<tr><td><strong>Operational Cost Envelope</strong></td><td>High manual QA overhead</td><td>Automated live guardrails</td><td><span class="doc-badge">-34% opex</span></td></tr>`,
        `</tbody></table>`,
        `<blockquote>&ldquo;Clarity is the highest-leverage competitive advantage an executive team can build — eliminate every layer between insight and decisive action.&rdquo; — <em>${escHtml(title)} Working Group</em></blockquote>`,
        `<h2>3. Operating Principles &amp; Trade-Offs</h2>`,
        `<ul>`,
        `<li><strong>Quality over surface area:</strong> Ship one flagship workflow end-to-end before expanding secondary integrations.</li>`,
        `<li><strong>Auditability by default:</strong> Every metric, assumption, and decision links directly to an accountable DRI and verifiable source.</li>`,
        `<li><strong>Zero-friction governance:</strong> Maintain strict privacy, deterministic fallbacks, and instant exportability across enterprise tenants.</li>`,
        `</ul>`,
        srcNotes ? `<h2>4. Referenced Evidence</h2><ul>${srcNotes}</ul>` : '',
        `<h2>${srcNotes ? '5' : '4'}. Strategic Recommendations</h2>`,
        `<ol>`,
        `<li><strong>Approve Phase 1 scope &amp; DRI staffing</strong> (Owner: S. Bixing · Target: Week 2) — Lock core architecture and customer pilot cohort.</li>`,
        `<li><strong>Run 4-week executive design-partner pilot</strong> (Owner: Olivia Wang · Target: Week 6) — Instrument latency, adoption, and CSAT weekly.</li>`,
        `<li><strong>Publish GA readiness review &amp; enablement kit</strong> (Owner: Liam Park · Target: Week 10) — Complete enterprise security sign-off and field rollout.</li>`,
        `</ol>`,
      ].filter(Boolean).join('\n');
    }

    // Staff PRD & Technical RFC / Meeting-to-Execution Canvas
    const ownerLabel = isMeetingPack ? 'S. Bixing (Meeting DRI)' : 'S. Bixing · Staff PM';
    const statusLabel = isMeetingPack ? 'Decisions Locked' : 'In Review';
    return [
      `<table class="doc-meta-table"><tbody>`,
      `<tr><td><strong>Owner</strong></td><td>${escHtml(ownerLabel)}</td><td><strong>Status</strong></td><td><span class="doc-badge">${escHtml(statusLabel)}</span></td></tr>`,
      `<tr><td><strong>Target Release</strong></td><td>Q2 2027 · Wave GA</td><td><strong>Priority &amp; Impact</strong></td><td><span class="doc-badge">P0 · High Impact</span></td></tr>`,
      `</tbody></table>`,
      `<div class="doc-callout"><strong>Executive Thesis:</strong> ${escHtml(cleanPrompt)} — Deliver a unified, high-craft experience with measurable latency, adoption, and reliability targets from Day 1.</div>`,
      `<div class="doc-kpi-grid">`,
      `<div class="doc-kpi-card"><strong>86%</strong><span>Target Team Adoption</span><span class="doc-kpi-delta doc-badge">+28% QoQ</span></div>`,
      `<div class="doc-kpi-card"><strong>&lt; 120ms</strong><span>P95 Interaction Latency</span><span class="doc-kpi-delta doc-badge">3.2× faster</span></div>`,
      `<div class="doc-kpi-card"><strong>99.95%</strong><span>Reliability SLO</span><span class="doc-kpi-delta doc-badge">On track</span></div>`,
      `<div class="doc-kpi-card"><strong>4.8 / 5</strong><span>Customer CSAT Goal</span><span class="doc-kpi-delta doc-badge">+0.7 pts</span></div>`,
      `</div>`,
      `<h2>Problem &amp; User Signal</h2>`,
      `<p>Stakeholders currently spend disproportionate cycles reconciling context across static briefs, separate slide decks, and manual trackers. Delivering <strong>${escHtml(title)}</strong> resolves the highest-friction workflow bottleneck identified in recent customer and internal design reviews.</p>`,
      `<h2>Architecture &amp; Trade-Off Matrix</h2>`,
      `<table class="doc-table"><thead><tr><th>Option</th><th>Latency</th><th>Complexity</th><th>Scalability</th><th>Verdict</th></tr></thead><tbody>`,
      `<tr><td><strong>A · Unified Real-Time Core</strong></td><td>&lt; 90ms local-first</td><td>Medium</td><td>High (multi-tenant)</td><td><span class="doc-badge">Approved</span></td></tr>`,
      `<tr><td><strong>B · Async Batch Pipeline</strong></td><td>2–5s roundtrip</td><td>Low</td><td>Medium</td><td>Deferred</td></tr>`,
      `<tr><td><strong>C · External Plugin Bridge</strong></td><td>450ms+ proxy</td><td>High</td><td>Low (fragile auth)</td><td>Rejected</td></tr>`,
      `</tbody></table>`,
      `<h2>Edge Cases &amp; Risk Mitigation</h2>`,
      `<ul>`,
      `<li><strong>Offline / air-gapped resilience:</strong> Graceful local fallback ensures uninterrupted reading, editing, and formula calculation when upstream APIs are unavailable.</li>`,
      `<li><strong>Concurrent edit conflicts:</strong> Deterministic last-write-wins state hydration with instant visual save indicators prevents silent data loss.</li>`,
      `<li><strong>Enterprise permission boundaries:</strong> Enforce workspace-level access controls and zero unintended data leakage across shared containers.</li>`,
      `</ul>`,
      srcNotes ? `<h2>Referenced Workspace Context</h2><ul>${srcNotes}</ul>` : '',
      `<h2>Rollout Checklist &amp; DRI Milestones</h2>`,
      `<ul>`,
      `<li><strong>[Done] Architecture &amp; design sign-off</strong> — Ava Li &amp; Noah Kim · Spec locked.</li>`,
      `<li><strong>[In Progress] Core implementation &amp; telemetry</strong> — Engineering · Target: Next Friday.</li>`,
      `<li><strong>[Next] Design-partner pilot (25 accounts)</strong> — Olivia Wang · Target: +2 weeks.</li>`,
      `<li><strong>[Planned] Global GA launch &amp; field enablement</strong> — Liam Park · Target: End of quarter.</li>`,
      `</ul>`,
    ].filter(Boolean).join('\n');
  }

  function buildLocalSlides(title, prompt, sources = []) {
    const theme = chooseThemeForTopic(`${title} ${prompt}`);
    const srcSummary = sources.length
      ? `Grounded in ${sources.map((s) => s.title).join(', ')}`
      : 'Executive narrative, quantified impact, architecture, and 90-day rollout';
    return {
      theme,
      slides: [
        normalizeSlide({
          layout: 'cover',
          title,
          subtitle: srcSummary,
          notes: `Open by framing why ${title} matters right now and preview the three executive decisions we want aligned by the end of the session.`,
        }, 0),
        normalizeSlide({
          layout: 'metrics',
          title: 'Target Executive Impact',
          subtitle: 'Quantified outcomes driving this investment',
          metrics: [
            { label: 'Active Adoption', value: '86%', delta: '+28% QoQ' },
            { label: 'Shipping Velocity', value: '2.8×', delta: 'Cycle compression' },
            { label: 'Customer CSAT', value: '4.8/5', delta: '+0.7 pts' },
          ],
          notes: 'Walk through each KPI baseline vs. FY27 target; highlight that velocity compression directly unlocks Q2 launch bandwidth.',
        }, 1),
        normalizeSlide({
          layout: 'bullets',
          title: 'Problem & Customer Signal',
          bullets: [
            `Teams lack a single high-craft workspace connecting ${title} from ideation to launch`,
            'Fragmented handoffs across docs, decks, and sheets add 4+ hours of weekly reconciliation',
            'Enterprise leaders need live numbers and traceable DRI ownership — not static snapshots',
            'Design-partner interviews ranked unified AI creation + review as their #1 Q2 request',
          ],
          notes: 'Anchor the room in customer evidence before presenting the architecture; cite the 4-hour weekly tax uncovered in interviews.',
        }, 2),
        normalizeSlide({
          layout: 'split',
          title: 'Before vs. After Architecture',
          left: {
            heading: 'Legacy · Fragmented',
            body: 'Disconnected tools, stale screenshots, and manual copy-paste between meetings and deliverables.',
            bullets: ['Static non-interactive artifacts', 'Slow review cycles', 'Broken version ownership'],
          },
          right: {
            heading: 'Future · Unified Studio',
            body: 'One calm workspace pairing live AI streaming, real formulas, and executive presentation craft.',
            bullets: ['Live-updated docs, decks & models', 'Instant meeting-to-action pack', 'Single source of truth'],
          },
          notes: 'Contrast the legacy fragmentation on the left with the unified operating model on the right to make the architectural bet unmistakable.',
        }, 3),
        normalizeSlide({
          layout: 'bullets',
          kind: 'roadmap',
          title: '3-Phase Execution Roadmap',
          bullets: [
            'Phase 1 · Foundation (Weeks 1–3) — Lock core architecture, visual craft bar, and internal dogfooding',
            'Phase 2 · Pilot & Telemetry (Weeks 4–7) — Roll out to 25 design partners; calibrate P95 latency & CSAT',
            'Phase 3 · Global GA (Weeks 8–12) — Complete enterprise security sign-off, field enablement, and launch keynote',
          ],
          notes: 'Emphasize that Phase 2 has explicit quantitative exit gates before opening Global GA.',
        }, 4),
        normalizeSlide({
          layout: 'quote',
          title: 'Guiding Product Principle',
          quote: 'Simplicity is the ultimate sophistication — remove every barrier between an executive insight and finished, shareable work.',
          attribution: `${title} · Product & Design Leadership`,
          notes: 'Pause briefly on this quote to reinforce our quality bar: fewer, sharper workflows executed at flagship craft.',
        }, 5),
        normalizeSlide({
          layout: 'bullets',
          title: 'Key Risks & Mitigations',
          bullets: [
            'Scope creep across secondary features → Enforce strict P0 launch gate with weekly DRI triage',
            'Enterprise performance at scale → Pre-benchmark 10k-item workspaces and deterministic offline fallbacks',
            'Change management & migration → Ship 1-click template imports and guided onboarding kits',
            'Cross-team alignment drift → Run crisp 20-minute Friday demos with live working software',
          ],
          notes: 'Pre-empt leadership Q&A by showing every top risk already has a concrete engineering or GTM mitigation.',
        }, 6),
        normalizeSlide({
          layout: 'cover',
          kind: 'closing',
          title: 'Decisions & Immediate Next Steps',
          subtitle: 'Confirm Phase 1 DRI staffing · Approve 25-account pilot cohort · Kick off Friday demo cadence',
          notes: 'Close with a direct ask for sign-off on Phase 1 staffing and pilot customer selection before adjourning.',
        }, 7),
      ],
    };
  }

  function buildLocalSheet(title, prompt, sources = []) {
    const t = `${title} ${prompt}`.toLowerCase();
    const isBudget = /budget|finance|cost|marketing|spend|pricing|p&l|revenue|cfo|saas|预算|财务/.test(t);

    const execCells = isBudget ? {
      A1: 'Line Item', B1: 'FY27 Plan', C1: 'Forecast', D1: 'Variance', E1: 'Var %', F1: 'Owner', G1: 'Status',
      A2: 'Product Launch & Keynote', B2: '145000', C2: '136500', D2: '=C2-B2', E2: '=ROUND(D2/B2*100,1)', F2: 'S. Bixing', G2: '=IF(D2<=0,"Under","Over")',
      A3: 'Enterprise Field Events', B3: '98000', C3: '94200', D3: '=C3-B3', E3: '=ROUND(D3/B3*100,1)', F3: 'Emma Chen', G3: '=IF(D3<=0,"Under","Over")',
      A4: 'Brand & 3D Creative Studio', B4: '72000', C4: '75800', D4: '=C4-B4', E4: '=ROUND(D4/B4*100,1)', F4: 'Ava Li', G4: '=IF(D4<=0,"Under","Over")',
      A5: 'Digital & Demand Gen', B5: '118000', C5: '110400', D5: '=C5-B5', E5: '=ROUND(D5/B5*100,1)', F5: 'Liam Park', G5: '=IF(D5<=0,"Under","Over")',
      A6: 'AI Infrastructure & Compute', B6: '164000', C6: '158900', D6: '=C6-B6', E6: '=ROUND(D6/B6*100,1)', F6: 'Noah Kim', G6: '=IF(D6<=0,"Under","Over")',
      A7: 'Customer Research & Labs', B7: '46000', C7: '42800', D7: '=C7-B7', E7: '=ROUND(D7/B7*100,1)', F7: 'Olivia Wang', G7: '=IF(D7<=0,"Under","Over")',
      A8: 'Partner Co-Marketing', B8: '64000', C8: '61500', D8: '=C8-B8', E8: '=ROUND(D8/B8*100,1)', F8: 'Lucas Zhang', G8: '=IF(D8<=0,"Under","Over")',
      A9: 'Sales Enablement & Kits', B9: '52000', C9: '49600', D9: '=C9-B9', E9: '=ROUND(D9/B9*100,1)', F9: 'Mia Johnson', G9: '=IF(D9<=0,"Under","Over")',
      A10: 'Security & Compliance Audit', B10: '41000', C10: '40500', D10: '=C10-B10', E10: '=ROUND(D10/B10*100,1)', F10: 'Ethan Liu', G10: '=IF(D10<=0,"Under","Over")',
      A11: 'Contingency Reserve', B11: '35000', C11: '24000', D11: '=C11-B11', E11: '=ROUND(D11/B11*100,1)', F11: 'Finance Ops', G11: '=IF(D11<=0,"Under","Over")',
      A12: 'Total Portfolio', B12: '=SUM(B2:B11)', C12: '=SUM(C2:C11)', D12: '=SUM(D2:D11)', E12: '=ROUND(D12/B12*100,1)', F12: '=COUNT(B2:B11)', G12: '=IF(D12<=0,"On Budget","Over")',
      A13: 'Average per Line', B13: '=AVERAGE(B2:B11)', C13: '=AVERAGE(C2:C11)', D13: '=AVERAGE(D2:D11)', E13: '=ROUND(AVERAGE(E2:E11),1)', F13: '10 lines', G13: '',
      A14: 'Peak Allocation', B14: '=MAX(B2:B11)', C14: '=MAX(C2:C11)', D14: '=MIN(D2:D11)', E14: '=MIN(E2:E11)', F14: 'Under count', G14: '=COUNTIF(G2:G11,"Under")',
    } : {
      A1: 'Initiative', B1: 'Target', C1: 'Actual', D1: 'Variance', E1: 'Progress %', F1: 'DRI Owner', G1: 'Status',
      A2: title.slice(0, 36), B2: '100', C2: '88', D2: '=C2-B2', E2: '=ROUND(C2/B2*100,1)', F2: 'S. Bixing', G2: '=IF(E2>=80,"On Track","At Risk")',
      A3: 'Core Platform Architecture', B3: '100', C3: '94', D3: '=C3-B3', E3: '=ROUND(C3/B3*100,1)', F3: 'Noah Kim', G3: '=IF(E3>=80,"On Track","At Risk")',
      A4: 'Apple-Grade Design Polish', B4: '100', C4: '92', D4: '=C4-B4', E4: '=ROUND(C4/B4*100,1)', F4: 'Ava Li', G4: '=IF(E4>=80,"On Track","At Risk")',
      A5: 'AI Streaming & Skills Engine', B5: '100', C5: '90', D5: '=C5-B5', E5: '=ROUND(C5/B5*100,1)', F5: 'Ethan Liu', G5: '=IF(E5>=80,"On Track","At Risk")',
      A6: 'Enterprise Customer Pilot', B6: '100', C6: '84', D6: '=C6-B6', E6: '=ROUND(C6/B6*100,1)', F6: 'Olivia Wang', G6: '=IF(E6>=80,"On Track","At Risk")',
      A7: 'Security & SOC2 Readiness', B7: '100', C7: '86', D7: '=C7-B7', E7: '=ROUND(C7/B7*100,1)', F7: 'Emma Chen', G7: '=IF(E7>=80,"On Track","At Risk")',
      A8: 'Performance & P95 Latency', B8: '100', C8: '91', D8: '=C8-B8', E8: '=ROUND(C8/B8*100,1)', F8: 'Noah Kim', G8: '=IF(E8>=80,"On Track","At Risk")',
      A9: 'GTM & Launch Playbook', B9: '100', C9: '78', D9: '=C9-B9', E9: '=ROUND(C9/B9*100,1)', F9: 'Liam Park', G9: '=IF(E9>=80,"On Track","At Risk")',
      A10: 'Field Enablement & Demos', B10: '100', C10: '82', D10: '=C10-B10', E10: '=ROUND(C10/B10*100,1)', F10: 'Lucas Zhang', G10: '=IF(E10>=80,"On Track","At Risk")',
      A11: 'Docs & Migration Guides', B11: '100', C11: '85', D11: '=C11-B11', E11: '=ROUND(C11/B11*100,1)', F11: 'Mia Johnson', G11: '=IF(E11>=80,"On Track","At Risk")',
      A12: 'Total Portfolio', B12: '=SUM(B2:B11)', C12: '=SUM(C2:C11)', D12: '=SUM(D2:D11)', E12: '=ROUND(C12/B12*100,1)', F12: '=COUNT(B2:B11)', G12: '=IF(E12>=80,"Healthy","Review")',
      A13: 'Average Completion', B13: '=AVERAGE(B2:B11)', C13: '=AVERAGE(C2:C11)', D13: '=AVERAGE(D2:D11)', E13: '=ROUND(AVERAGE(E2:E11),1)', F13: '10 tracks', G13: '',
      A14: 'Range (Min / Max)', B14: '=MIN(C2:C11)', C14: '=MAX(C2:C11)', D14: '=C14-B14', E14: '', F14: 'On Track #', G14: '=COUNTIF(G2:G11,"On Track")',
    };

    const quarterlyCells = {
      A1: 'Metric / Stream', B1: 'Q1 FY27', C1: 'Q2 FY27', D1: 'Q3 FY27', E1: 'Q4 FY27', F1: 'FY Total', G1: 'Q4 vs Q1 %',
      A2: 'Enterprise ARR ($K)', B2: '1420', C2: '1780', D2: '2240', E2: '2860', F2: '=SUM(B2:E2)', G2: '=ROUND((E2-B2)/B2*100,1)',
      A3: 'Self-Serve ARR ($K)', B3: '480', C3: '610', D3: '790', E3: '1020', F3: '=SUM(B3:E3)', G3: '=ROUND((E3-B3)/B3*100,1)',
      A4: 'AI Add-On Revenue ($K)', B4: '260', C4: '390', D4: '580', E4: '840', F4: '=SUM(B4:E4)', G4: '=ROUND((E4-B4)/B4*100,1)',
      A5: 'Total Revenue ($K)', B5: '=SUM(B2:B4)', C5: '=SUM(C2:C4)', D5: '=SUM(D2:D4)', E5: '=SUM(E2:E4)', F5: '=SUM(F2:F4)', G5: '=ROUND((E5-B5)/B5*100,1)',
      A6: 'Cloud & Inference COGS', B6: '380', C6: '460', D6: '570', E6: '710', F6: '=SUM(B6:E6)', G6: '=ROUND((E6-B6)/B6*100,1)',
      A7: 'Gross Profit ($K)', B7: '=B5-B6', C7: '=C5-C6', D7: '=D5-D6', E7: '=E5-E6', F7: '=SUM(B7:E7)', G7: '=ROUND((E7-B7)/B7*100,1)',
      A8: 'Gross Margin %', B8: '=ROUND(B7/B5*100,1)', C8: '=ROUND(C7/C5*100,1)', D8: '=ROUND(D7/D5*100,1)', E8: '=ROUND(E7/E5*100,1)', F8: '=ROUND(F7/F5*100,1)', G8: '=ROUND(E8-B8,1)',
      A9: 'R&D Operating Expense', B9: '620', C9: '680', D9: '740', E9: '810', F9: '=SUM(B9:E9)', G9: '=ROUND((E9-B9)/B9*100,1)',
      A10: 'S&M Operating Expense', B10: '540', C10: '640', D10: '760', E10: '890', F10: '=SUM(B10:E10)', G10: '=ROUND((E10-B10)/B10*100,1)',
      A11: 'Operating Income ($K)', B11: '=B7-B9-B10', C11: '=C7-C9-C10', D11: '=D7-D9-D10', E11: '=E7-E9-E10', F11: '=SUM(B11:E11)', G11: '=IF(F11>0,"Profitable","Invest")',
      A12: 'Operating Margin %', B12: '=ROUND(B11/B5*100,1)', C12: '=ROUND(C11/C5*100,1)', D12: '=ROUND(D11/D5*100,1)', E12: '=ROUND(E11/E5*100,1)', F12: '=ROUND(F11/F5*100,1)', G12: '=ROUND(E12-B12,1)',
    };

    const driverCells = {
      A1: 'Scenario Driver', B1: 'Conservative', C1: 'Base Case', D1: 'Upside', E1: 'Upside Spread', F1: 'Confidence',
      A2: 'Quarterly Net Retention %', B2: '112', C2: '121', D2: '132', E2: '=D2-B2', F2: 'High',
      A3: 'Enterprise ACV ($K)', B3: '42', C3: '54', D3: '68', E3: '=D3-B3', F3: 'High',
      A4: 'AI Seat Attach Rate %', B4: '28', C4: '44', D4: '62', E4: '=D4-B4', F4: 'Medium',
      A5: 'Self-Serve Conversion %', B5: '3.2', C5: '4.6', D5: '6.4', E5: '=ROUND(D5-B5,1)', F5: 'High',
      A6: 'Gross Margin Target %', B6: '78', C6: '83', D6: '87', E6: '=D6-B6', F6: 'High',
      A7: 'CAC Payback (Months)', B7: '14', C7: '10', D7: '7', E7: '=D7-B7', F7: 'Medium',
      A8: 'Annual Churn Ceiling %', B8: '8.5', C8: '5.5', D8: '3.5', E8: '=ROUND(D8-B8,1)', F8: 'High',
      A9: 'Average Driver Value', B9: '=ROUND(AVERAGE(B2:B8),1)', C9: '=ROUND(AVERAGE(C2:C8),1)', D9: '=ROUND(AVERAGE(D2:D8),1)', E9: '=ROUND(AVERAGE(E2:E8),1)', F9: '=COUNTIF(F2:F8,"High")',
    };

    const sheets = [
      { id: 'st1', name: 'Executive Summary', cells: execCells, cols: 8, rows: 24 },
      { id: 'st2', name: 'Quarterly Model', cells: quarterlyCells, cols: 8, rows: 24 },
      { id: 'st3', name: 'Driver Assumptions', cells: driverCells, cols: 8, rows: 24 },
    ];

    return normalizeSheetContent({
      cells: execCells,
      cols: 8,
      rows: 24,
      sheets,
      sources,
    });
  }

  function buildLocalWhiteboard(title, prompt, sources = []) {
    const srcItems = sources.slice(0, 2).map((s) => `Context: ${s.title}`);
    const cleanTopic = String(prompt || title).slice(0, 96);
    return {
      notes: normalizeNotes([
        // Lane 1 (x: 60) — Vision & Signals
        { text: `Vision: ${title}`, color: 'yellow', x: 60, y: 70 },
        { text: `Core brief: ${cleanTopic}`, color: 'yellow', x: 60, y: 250 },
        { text: srcItems[0] || 'User signal: eliminate friction in first 60 seconds', color: 'blue', x: 60, y: 430 },
        // Lane 2 (x: 360) — Architecture & Bets
        { text: 'Bet #1: Real-time unified workspace with zero handoffs', color: 'blue', x: 360, y: 70 },
        { text: 'Bet #2: Live AI streaming + verifiable telemetry', color: 'blue', x: 360, y: 250 },
        { text: 'Success metric: 85%+ adoption & <120ms interaction latency', color: 'green', x: 360, y: 430 },
        // Lane 3 (x: 660) — Execution & Risks
        { text: 'Next: Lock P0 scope & assign DRI owners this Friday', color: 'green', x: 660, y: 70 },
        { text: 'Next: Launch 25-account pilot & run weekly demo reviews', color: 'green', x: 660, y: 250 },
        { text: srcItems[1] || 'Risk: Scope creep — enforce strict v1 quality bar', color: 'pink', x: 660, y: 430 },
      ]),
    };
  }

  /* ==========================================================================
   * 14b. Video-Grade Three.js r128 / WebGL 4-Archetype Webpage Generator
   * ========================================================================== */

  function resolveWebpageArchetype({ archetype, skillId, prompt = '' } = {}) {
    if (archetype && ['cosmos', 'sculpture', 'terrain', 'aurora'].includes(archetype)) return archetype;
    if (skillId) {
      const sk = getSkill(skillId);
      if (sk?.archetype) return sk.archetype;
    }
    const low = String(prompt || '').toLowerCase();
    if (/aurora|shader|glsl|fluid|plasma|galaxy|festival|concert|art|creative|gaming|极光|流体|艺术|粒子海/.test(low)) return 'aurora';
    if (/hardware|device|phone|laptop|headphone|watch|luxury|titanium|liquid\s*metal|sculpture|launch\s*film|apple|industrial|portfolio|硬件|旗舰|金属|发布会/.test(low)) return 'sculpture';
    if (/data|simulator|dashboard|roi|telemetry|finance|cloud|analytics|pricing|calculator|terrain|forecast|topographic|数据|仪表盘|模拟|计算器/.test(low)) return 'terrain';
    return 'cosmos';
  }

  function deriveWebpageTheme(prompt, archetype) {
    const low = String(prompt || '').toLowerCase();
    if (/emerald|green|eco|sustain|bio|绿|森/.test(low)) {
      return { accent: '#10b981', accent2: '#38bdf8', glow: 'rgba(16,185,129,0.28)', rgbA: [0.06, 0.73, 0.51], rgbB: [0.22, 0.74, 0.97], rgbC: [0.55, 0.96, 0.80] };
    }
    if (/gold|amber|solar|sun|luxury|warm|金|暖/.test(low)) {
      return { accent: '#f59e0b', accent2: '#f43f5e', glow: 'rgba(245,158,11,0.28)', rgbA: [0.96, 0.62, 0.04], rgbB: [0.96, 0.25, 0.37], rgbC: [0.99, 0.85, 0.45] };
    }
    if (/rose|pink|magenta|neon|cyber|玫|粉/.test(low)) {
      return { accent: '#ec4899', accent2: '#8b5cf6', glow: 'rgba(236,72,153,0.30)', rgbA: [0.93, 0.28, 0.60], rgbB: [0.55, 0.36, 0.96], rgbC: [0.22, 0.74, 0.97] };
    }
    if (archetype === 'sculpture') {
      return { accent: '#60a5fa', accent2: '#a78bfa', glow: 'rgba(96,165,250,0.28)', rgbA: [0.76, 0.80, 0.86], rgbB: [0.38, 0.65, 0.98], rgbC: [0.65, 0.55, 0.98] };
    }
    if (archetype === 'terrain') {
      return { accent: '#38bdf8', accent2: '#34d399', glow: 'rgba(56,189,248,0.28)', rgbA: [0.22, 0.74, 0.97], rgbB: [0.20, 0.83, 0.60], rgbC: [0.49, 0.36, 0.98] };
    }
    if (archetype === 'aurora') {
      return { accent: '#34d399', accent2: '#818cf8', glow: 'rgba(52,211,153,0.30)', rgbA: [0.10, 0.88, 0.68], rgbB: [0.32, 0.55, 0.98], rgbC: [0.76, 0.32, 0.96] };
    }
    return { accent: '#38bdf8', accent2: '#818cf8', glow: 'rgba(56,189,248,0.30)', rgbA: [0.22, 0.74, 0.97], rgbB: [0.51, 0.55, 0.97], rgbC: [0.92, 0.36, 0.82] };
  }

  function buildCosmosWebpageHtml(title, prompt, pal) {
    const zh = detectCjk(`${title} ${prompt}`);
    const safeTitle = escHtml(title || (zh ? '星云空间计算引擎' : 'Spatial Intelligence Studio'));
    const safeSub = escHtml(String(prompt || (zh ? '实时 10,000+ GPU 粒子形态演进与沉浸式空间交互体验。' : 'Scroll-choreographed 10,000-particle WebGL universe engineered for tactile spatial storytelling.')).slice(0, 200));
    const rgbA = JSON.stringify(pal.rgbA);
    const rgbB = JSON.stringify(pal.rgbB);
    const rgbC = JSON.stringify(pal.rgbC);

    return `<!DOCTYPE html>
<html lang="${zh ? 'zh-CN' : 'en'}" data-theme="dark" data-archetype="cosmos">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <style>
    :root {
      --bg: #05070d; --surface: rgba(15, 20, 34, 0.58); --surface-strong: rgba(18, 24, 42, 0.82);
      --ink: #f5f7ff; --muted: rgba(215, 224, 248, 0.68); --accent: ${pal.accent}; --accent2: ${pal.accent2};
      --rim: rgba(255, 255, 255, 0.12); --glow: ${pal.glow};
    }
    [data-theme="light"] {
      --bg: #eef2fa; --surface: rgba(255, 255, 255, 0.72); --surface-strong: rgba(255, 255, 255, 0.90);
      --ink: #111420; --muted: rgba(25, 32, 52, 0.66); --rim: rgba(15, 23, 42, 0.10);
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0; background: var(--bg); color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, sans-serif;
      -webkit-font-smoothing: antialiased; overflow-x: hidden; transition: background 0.35s ease, color 0.35s ease;
    }
    #webgl-bg { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; display: block; }
    .layer { position: relative; z-index: 2; }
    .nav {
      position: fixed; top: 14px; left: 50%; transform: translateX(-50%); width: min(1040px, calc(100vw - 28px));
      z-index: 30; display: flex; align-items: center; justify-content: space-between; padding: 10px 14px 10px 20px;
      border-radius: 999px; background: var(--surface); backdrop-filter: saturate(180%) blur(24px);
      box-shadow: 0 12px 40px rgba(0,0,0,0.28), inset 0 0 0 1px var(--rim);
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 14px; letter-spacing: -0.02em; }
    .brand-dot { width: 10px; height: 10px; border-radius: 999px; background: linear-gradient(135deg, var(--accent), var(--accent2)); box-shadow: 0 0 14px var(--accent); }
    .nav-right { display: flex; align-items: center; gap: 8px; }
    .btn {
      border: 0; border-radius: 999px; padding: 8px 16px; font: inherit; font-size: 13px; font-weight: 500;
      cursor: pointer; color: var(--ink); background: rgba(255,255,255,0.08); text-decoration: none;
      box-shadow: inset 0 0 0 1px var(--rim); transition: transform 0.2s cubic-bezier(.2,.8,.2,1), background 0.2s ease;
    }
    .btn:hover { transform: translateY(-1px); background: rgba(255,255,255,0.15); }
    .btn.primary { background: linear-gradient(135deg, var(--accent), var(--accent2)); color: #fff; box-shadow: 0 8px 24px var(--glow); }
    .hero {
      min-height: 92vh; display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; padding: 112px 24px 110px; max-width: 980px; margin: 0 auto;
    }
    .eyebrow {
      display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px;
      font-size: 12px; font-weight: 600; letter-spacing: 0.04em; background: var(--surface);
      backdrop-filter: blur(16px); box-shadow: inset 0 0 0 1px var(--rim); color: var(--accent); margin-bottom: 20px;
    }
    h1 {
      margin: 0 0 18px; max-width: 15ch; font-size: clamp(40px, 6.8vw, 76px); font-weight: 700;
      line-height: 1.03; letter-spacing: -0.04em;
      background: linear-gradient(180deg, var(--ink) 20%, color-mix(in srgb, var(--ink) 55%, var(--accent)) 100%);
      -webkit-background-clip: text; background-clip: text; color: transparent;
    }
    .lead { margin: 0 0 32px; max-width: 54ch; font-size: clamp(16px, 2vw, 20px); line-height: 1.55; color: var(--muted); }
    .hero-actions { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; }
    .hud-dock {
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 30;
      display: flex; align-items: center; gap: 6px; padding: 6px 8px; border-radius: 999px;
      background: var(--surface-strong); backdrop-filter: saturate(190%) blur(26px);
      box-shadow: 0 18px 46px rgba(0,0,0,0.38), inset 0 0 0 1px var(--rim);
    }
    .hud-btn {
      border: 0; border-radius: 999px; padding: 7px 14px; font: inherit; font-size: 12.5px; font-weight: 600;
      cursor: pointer; background: transparent; color: var(--muted); transition: all 0.22s ease;
    }
    .hud-btn.active { background: linear-gradient(135deg, var(--accent), var(--accent2)); color: #fff; box-shadow: 0 4px 16px var(--glow); }
    .hud-stat { font-size: 11px; color: var(--muted); padding: 0 10px 0 6px; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .section { max-width: 1040px; margin: 0 auto 76px; padding: 0 24px; }
    .reveal { opacity: 0; transform: translateY(24px); transition: opacity 0.65s ease, transform 0.65s cubic-bezier(.2,.8,.2,1); }
    .reveal.in { opacity: 1; transform: translateY(0); }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
    .glass-card {
      background: var(--surface); backdrop-filter: saturate(170%) blur(22px); border-radius: 24px;
      padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.22), inset 0 0 0 1px var(--rim);
    }
    .kpi-val { font-size: clamp(32px, 4vw, 44px); font-weight: 700; letter-spacing: -0.035em; color: var(--accent); font-variant-numeric: tabular-nums; }
    .kpi-lbl { margin-top: 6px; font-size: 14px; color: var(--muted); }
    .bento { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    @media (max-width: 780px) { .bento { grid-template-columns: 1fr; } .hud-stat { display: none; } }
    .bento h3 { margin: 0 0 10px; font-size: 20px; letter-spacing: -0.02em; }
    .bento p { margin: 0; font-size: 14.5px; line-height: 1.6; color: var(--muted); }
    .tag { display: inline-block; font-size: 11px; font-weight: 600; color: var(--accent); margin-bottom: 12px; letter-spacing: 0.04em; }
    .tabs-bar { display: inline-flex; gap: 4px; padding: 4px; border-radius: 999px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--rim); margin-bottom: 18px; }
    .tab-btn { border: 0; background: transparent; color: var(--muted); padding: 8px 18px; border-radius: 999px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
    .tab-btn.active { background: var(--ink); color: var(--bg); }
    .cta-panel { text-align: center; padding: 42px 28px; margin-bottom: 110px; }
    .cta-form { display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; margin-top: 20px; }
    .cta-form input {
      border: 0; border-radius: 999px; padding: 11px 18px; min-width: 240px; font: inherit; font-size: 14px;
      background: rgba(255,255,255,0.10); color: var(--ink); box-shadow: inset 0 0 0 1px var(--rim); outline: none;
    }
    .status { min-height: 20px; margin-top: 12px; font-size: 13px; font-weight: 500; color: var(--accent); }
  ${CLOSE_STYLE}
</head>
<body>
  <canvas id="webgl-bg" aria-hidden="true"></canvas>

  <header class="nav">
    <div class="brand"><span class="brand-dot"></span><span>${safeTitle}</span></div>
    <div class="nav-right">
      <button type="button" class="btn" id="themeToggle">${zh ? '浅色模式' : 'Light'}</button>
      <a href="#access" class="btn primary">${zh ? '立即体验' : 'Launch'}</a>
    </div>
  </header>

  <main class="layer">
    <section class="hero">
      <span class="eyebrow">Three.js WebGL2 · 10,000 GPU Particles</span>
      <h1>${safeTitle}</h1>
      <p class="lead">${safeSub}</p>
      <div class="hero-actions">
        <a href="#architecture" class="btn primary" style="padding:12px 26px">${zh ? '探索 3D 架构' : 'Explore Architecture'}</a>
        <button type="button" class="btn" id="cycleShapeBtn" style="padding:12px 24px">${zh ? '切换形态' : 'Morph Geometry'}</button>
      </div>
    </section>

    <section class="section reveal">
      <div class="kpi-grid">
        <div class="glass-card"><div class="kpi-val" data-count="10000" data-suffix="+">10,000+</div><div class="kpi-lbl">${zh ? '实时 GPU 粒子节点' : 'Real-Time GPU Particle Nodes'}</div></div>
        <div class="glass-card"><div class="kpi-val" data-count="60" data-suffix=" FPS">60 FPS</div><div class="kpi-lbl">${zh ? '丝滑空间视差与滚动编排' : 'Spring Parallax & Scroll Choreography'}</div></div>
        <div class="glass-card"><div class="kpi-val" data-count="4" data-suffix=" Modes">4 Modes</div><div class="kpi-lbl">${zh ? '球体 · 纽结 · 双螺旋 · 波浪矩阵' : 'Sphere · Torus Knot · Helix · Wave'}</div></div>
      </div>
    </section>

    <section class="section reveal" id="architecture">
      <div class="bento">
        <article class="glass-card"><span class="tag">01 · MORPH ENGINE</span><h3>${zh ? '四态参数化演进' : 'Parametric 4-State Morphing'}</h3><p>${zh ? '粒子在球体、环面纽结、双螺旋与谐波矩阵间实时弹簧插值，随滚动或底部控制栏丝滑切换。' : 'GPU vertices spring-interpolate smoothly across Fibonacci Sphere, Torus Knot, Double Helix, and Wave Matrix on scroll or HUD click.'}</p></article>
        <article class="glass-card"><span class="tag">02 · SHADER OPTICS</span><h3>${zh ? '自定义 GLSL 光晕着色器' : 'Custom GLSL Optical Shaders'}</h3><p>${zh ? '逐粒子深度衰减与光谱渐变，配合内核线框与双轨道光环，呈现影院级景深。' : 'Per-particle depth attenuation, additive spectral gradients, iridescent wireframe core, and orbiting specular rings.'}</p></article>
        <article class="glass-card"><span class="tag">03 · RESILIENCE</span><h3>${zh ? '零依赖离线 3D 回退' : 'Zero-Blank Offline Fallback'}</h3><p>${zh ? '内置原生 Canvas 3D 投影回退循环，在离线或受限环境同样保持 60fps 流畅交互。' : 'Includes an embedded zero-dependency Canvas 3D projection engine so visuals stay interactive even completely offline.'}</p></article>
      </div>
    </section>

    <section class="section reveal" id="chapters">
      <div class="tabs-bar" role="tablist">
        <button type="button" class="tab-btn active" data-chapter="0">Sphere · Origin</button>
        <button type="button" class="tab-btn" data-chapter="1">Knot · Topology</button>
        <button type="button" class="tab-btn" data-chapter="2">Helix · Synthesis</button>
      </div>
      <div class="glass-card">
        <h3 id="chapTitle" style="margin:0 0 10px;font-size:26px;letter-spacing:-0.025em">Sphere · Spatial Origin</h3>
        <p id="chapBody" style="margin:0;color:var(--muted);font-size:15.5px;line-height:1.65">Golden-angle Fibonacci point distribution establishes harmonic balance around an iridescent geodesic core, reacting fluidly to every pointer movement.</p>
      </div>
    </section>

    <section class="section reveal" id="access">
      <div class="glass-card cta-panel">
        <h2 style="margin:0 0 10px;font-size:clamp(26px,3.6vw,38px);letter-spacing:-0.03em">${zh ? '即刻开启空间创作' : 'Experience it in motion'}</h2>
        <p style="margin:0;color:var(--muted);font-size:15px">${zh ? '输入邮箱预约发布通知，或直接使用底部 3D HUD 探索全部形态。' : 'Join the launch preview or switch live 3D topologies from the glass dock below.'}</p>
        <form class="cta-form" id="signupForm">
          <input type="email" id="emailInput" placeholder="alex@zoom.us" required />
          <button type="submit" class="btn primary" style="padding:11px 24px">${zh ? '加入候补' : 'Request access'}</button>
        </form>
        <div class="status" id="statusMsg" role="status"></div>
      </div>
    </section>
  </main>

  <div class="hud-dock" role="toolbar" aria-label="3D Geometry Mode">
    <button type="button" class="hud-btn active" data-mode="0">Sphere</button>
    <button type="button" class="hud-btn" data-mode="1">Knot</button>
    <button type="button" class="hud-btn" data-mode="2">Helix</button>
    <button type="button" class="hud-btn" data-mode="3">Wave</button>
    <span class="hud-stat" id="hudStat">10,000 pts · Sphere</span>
  </div>

  <script src="${THREE_CDN_URL}">${CLOSE_SCRIPT}
  ${buildThreeRuntimeShimTag()}
  <script>
    (function () {
      var canvas = document.getElementById('webgl-bg');
      var modeNames = ['Sphere', 'Knot', 'Helix', 'Wave'];
      var currentMode = 0;
      var manualLock = false;
      var mouseX = 0, mouseY = 0;
      var scrollPct = 0;
      var isLight = false;
      var speedScale = 1.0;

      function setMode(idx, fromUser) {
        currentMode = ((idx % 4) + 4) % 4;
        if (fromUser) manualLock = true;
        document.querySelectorAll('.hud-btn').forEach(function (b) {
          b.classList.toggle('active', Number(b.dataset.mode) === currentMode);
        });
        var st = document.getElementById('hudStat');
        if (st) st.textContent = (window.THREE ? '10,000 pts · ' : '700 pts · ') + modeNames[currentMode];
      }

      document.querySelectorAll('.hud-btn').forEach(function (btn) {
        btn.addEventListener('click', function () { setMode(Number(btn.dataset.mode), true); });
      });
      var cycleBtn = document.getElementById('cycleShapeBtn');
      if (cycleBtn) cycleBtn.addEventListener('click', function () { setMode(currentMode + 1, true); });

      var chapters = [
        { title: 'Sphere · Spatial Origin', body: 'Golden-angle Fibonacci point distribution establishes harmonic balance around an iridescent geodesic core, reacting fluidly to every pointer movement.', mode: 0 },
        { title: 'Knot · Toroidal Flow', body: 'Continuous (3, 5) torus-knot mathematics weave 10,000 glowing particles into an infinite kinetic sculpture synchronized to your viewport.', mode: 1 },
        { title: 'Helix · Neural Synthesis', body: 'Twin helical strands and harmonic cross-links visualize real-time intelligence flowing seamlessly from raw data to finished craft.', mode: 2 }
      ];
      document.querySelectorAll('.tab-btn').forEach(function (tb) {
        tb.addEventListener('click', function () {
          document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
          tb.classList.add('active');
          var ch = chapters[Number(tb.dataset.chapter)] || chapters[0];
          document.getElementById('chapTitle').textContent = ch.title;
          document.getElementById('chapBody').textContent = ch.body;
          setMode(ch.mode, true);
        });
      });

      var themeBtn = document.getElementById('themeToggle');
      if (themeBtn) themeBtn.addEventListener('click', function () {
        isLight = !isLight;
        document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark');
        themeBtn.textContent = isLight ? 'Dark' : 'Light';
      });

      var form = document.getElementById('signupForm');
      if (form) form.addEventListener('submit', function (e) {
        e.preventDefault();
        var em = document.getElementById('emailInput').value.trim();
        document.getElementById('statusMsg').textContent = 'Confirmed ' + em + ' for early access.';
        document.getElementById('emailInput').value = '';
      });

      window.addEventListener('pointermove', function (e) {
        mouseX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        mouseY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      }, { passive: true });

      window.addEventListener('scroll', function () {
        var maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        scrollPct = Math.max(0, Math.min(1, window.scrollY / maxS));
        if (!manualLock) {
          var autoIdx = Math.min(3, Math.floor(scrollPct * 4));
          if (autoIdx !== currentMode) setMode(autoIdx, false);
        }
      }, { passive: true });

      // Scroll reveal + KPI counter
      var revEls = document.querySelectorAll('.reveal');
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) { if (en.isIntersecting) en.target.classList.add('in'); });
        }, { threshold: 0.12 });
        revEls.forEach(function (el) { io.observe(el); });
      } else {
        revEls.forEach(function (el) { el.classList.add('in'); });
      }

      // Compute 4 parametric shapes for N particles
      function buildTargets(N) {
        var t0 = new Float32Array(N * 3), t1 = new Float32Array(N * 3), t2 = new Float32Array(N * 3), t3 = new Float32Array(N * 3);
        var side = Math.ceil(Math.sqrt(N));
        for (var i = 0; i < N; i++) {
          var i3 = i * 3;
          // 0: Fibonacci Sphere
          var y = 1 - (i / (N - 1)) * 2;
          var rad = Math.sqrt(Math.max(0, 1 - y * y));
          var theta = i * 2.39996323;
          var r = 3.1 + (i % 7) * 0.09;
          t0[i3] = Math.cos(theta) * rad * r;
          t0[i3 + 1] = y * r;
          t0[i3 + 2] = Math.sin(theta) * rad * r;
          // 1: Torus Knot (3, 5)
          var u = (i / N) * Math.PI * 2 * 15;
          var q = 5, p = 3;
          var kr = 2.1 + 0.72 * Math.cos(q * u);
          var spread = ((i % 13) - 6) * 0.045;
          t1[i3] = (kr + spread) * Math.cos(p * u);
          t1[i3 + 1] = (kr + spread) * Math.sin(p * u);
          t1[i3 + 2] = 0.95 * Math.sin(q * u) + spread * 1.4;
          // 2: Double Helix
          var h = ((i / N) - 0.5) * 8.2;
          var strand = i % 2 === 0 ? 0 : Math.PI;
          var ang = h * 1.7 + strand;
          var hr = (i % 11 === 0) ? ((((i * 37) % 100) / 100) * 1.9) : 1.95;
          t2[i3] = Math.cos(ang) * hr;
          t2[i3 + 1] = h;
          t2[i3 + 2] = Math.sin(ang) * hr;
          // 3: Wave Matrix
          var gx = (i % side) / Math.max(1, side - 1) - 0.5;
          var gz = Math.floor(i / side) / Math.max(1, side - 1) - 0.5;
          t3[i3] = gx * 10.5;
          t3[i3 + 1] = Math.sin(gx * 9.0) * Math.cos(gz * 9.0) * 1.15 - 0.3;
          t3[i3 + 2] = gz * 10.5;
        }
        return [t0, t1, t2, t3];
      }

      // Boot Three.js r128 WebGL2 Engine OR Zero-Dependency Canvas 3D Fallback
      function bootFallback2D() {
        var ctx = canvas.getContext('2d');
        if (!ctx) return;
        var N = 700;
        var targets = buildTargets(N);
        var pos = new Float32Array(targets[0]);
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        function resize() {
          canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
          canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
        }
        resize();
        window.addEventListener('resize', resize);
        var t = 0;
        function frame() {
          t += 0.014 * speedScale;
          var w = canvas.width, h = canvas.height;
          ctx.fillStyle = isLight ? '#eef2fa' : '#05070d';
          ctx.fillRect(0, 0, w, h);
          var tgt = targets[currentMode];
          var ry = t * 0.42 + mouseX * 0.55;
          var rx = mouseY * 0.35 + scrollPct * 0.6;
          var cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
          var scale = Math.min(w, h) * 0.14;
          for (var i = 0; i < N; i++) {
            var i3 = i * 3;
            pos[i3] += (tgt[i3] - pos[i3]) * 0.06;
            pos[i3 + 1] += (tgt[i3 + 1] - pos[i3 + 1]) * 0.06;
            pos[i3 + 2] += (tgt[i3 + 2] - pos[i3 + 2]) * 0.06;
            var x1 = pos[i3] * cy - pos[i3 + 2] * sy;
            var z1 = pos[i3] * sy + pos[i3 + 2] * cy;
            var y2 = pos[i3 + 1] * cx - z1 * sx;
            var z2 = pos[i3 + 1] * sx + z1 * cx + 8.5;
            if (z2 < 0.5) continue;
            var persp = scale * 4.5 / z2;
            var px = w * 0.5 + x1 * persp;
            var py = h * 0.5 - y2 * persp;
            var alpha = Math.max(0.12, Math.min(0.95, 1.3 - z2 / 14));
            ctx.fillStyle = i % 2 === 0 ? 'rgba(56,189,248,' + alpha.toFixed(2) + ')' : 'rgba(129,140,248,' + alpha.toFixed(2) + ')';
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.2, persp * 0.032), 0, Math.PI * 2);
            ctx.fill();
          }
          requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }

      if (!window.THREE) { bootFallback2D(); return; }

      try {
        var THREE = window.THREE;
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
        if (!renderer.getContext || !renderer.getContext()) { bootFallback2D(); return; }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(window.innerWidth, window.innerHeight, false);

        var scene = new THREE.Scene();
        var camera = new THREE.PerspectiveCamera(56, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.1, 100);
        camera.position.set(0, 0.2, 8.6);

        var N = 10000;
        var targets = buildTargets(N);
        var positions = new Float32Array(targets[0]);
        var seeds = new Float32Array(N);
        for (var s = 0; s < N; s++) seeds[s] = (s % 97) / 97;

        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

        var cA = ${rgbA}, cB = ${rgbB}, cC = ${rgbC};
        var mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uTime: { value: 0 },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
            uColorA: { value: new THREE.Vector3(cA[0], cA[1], cA[2]) },
            uColorB: { value: new THREE.Vector3(cB[0], cB[1], cB[2]) },
            uColorC: { value: new THREE.Vector3(cC[0], cC[1], cC[2]) },
            uLightMix: { value: 0 }
          },
          vertexShader: [
            'attribute float aSeed;',
            'uniform float uTime;',
            'uniform float uPixelRatio;',
            'varying float vMix;',
            'varying float vDepth;',
            'void main(){',
            '  vec3 p = position;',
            '  p.y += sin(uTime * 1.1 + aSeed * 6.2831) * 0.08;',
            '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
            '  vMix = fract(aSeed + sin(p.x * 0.35 + uTime * 0.3) * 0.25);',
            '  vDepth = clamp(1.2 - (-mv.z / 16.0), 0.25, 1.0);',
            '  gl_PointSize = clamp((19.0 + aSeed * 16.0) * uPixelRatio / max(1.0, -mv.z), 1.5, 12.0);',
            '  gl_Position = projectionMatrix * mv;',
            '}'
          ].join('\\n'),
          fragmentShader: [
            'uniform vec3 uColorA; uniform vec3 uColorB; uniform vec3 uColorC; uniform float uLightMix;',
            'varying float vMix; varying float vDepth;',
            'void main(){',
            '  float d = length(gl_PointCoord - vec2(0.5));',
            '  if(d > 0.5) discard;',
            '  float glow = pow(1.0 - d * 2.0, 2.2);',
            '  vec3 col = vMix < 0.5 ? mix(uColorA, uColorB, vMix * 2.0) : mix(uColorB, uColorC, (vMix - 0.5) * 2.0);',
            '  col = mix(col, col * 0.65, uLightMix);',
            '  gl_FragColor = vec4(col, glow * vDepth * 0.88);',
            '}'
          ].join('\\n')
        });

        var group = new THREE.Group();
        var points = new THREE.Points(geo, mat);
        group.add(points);

        var coreGeo = new THREE.IcosahedronGeometry(1.55, 2);
        var coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(cA[0], cA[1], cA[2]), wireframe: true, transparent: true, opacity: 0.16 });
        var core = new THREE.Mesh(coreGeo, coreMat);
        group.add(core);

        var ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(cB[0], cB[1], cB[2]), transparent: true, opacity: 0.26 });
        var ring1 = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.018, 12, 120), ringMat);
        ring1.rotation.x = Math.PI * 0.38;
        var ring2 = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.014, 12, 120), ringMat);
        ring2.rotation.y = Math.PI * 0.35;
        ring2.rotation.x = -Math.PI * 0.28;
        group.add(ring1, ring2);
        scene.add(group);

        window.addEventListener('resize', function () {
          var w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          var pr = Math.min(window.devicePixelRatio || 1, 2);
          renderer.setPixelRatio(pr);
          renderer.setSize(w, h, false);
          mat.uniforms.uPixelRatio.value = pr;
        });

        var clock = new THREE.Clock();
        var darkBg = new THREE.Color(0x05070d);
        var lightBg = new THREE.Color(0xeef2fa);
        var curBg = darkBg.clone();

        function animate() {
          var t = clock.getElapsedTime() * speedScale;
          mat.uniforms.uTime.value = t;
          mat.uniforms.uLightMix.value += ((isLight ? 1 : 0) - mat.uniforms.uLightMix.value) * 0.08;
          curBg.lerp(isLight ? lightBg : darkBg, 0.08);
          renderer.setClearColor(curBg, 1);

          var arr = geo.attributes.position.array;
          var tgt = targets[currentMode];
          for (var i = 0; i < arr.length; i++) {
            arr[i] += (tgt[i] - arr[i]) * 0.055;
          }
          geo.attributes.position.needsUpdate = true;

          group.rotation.y = t * 0.14 + scrollPct * 1.4;
          group.rotation.x = Math.sin(t * 0.2) * 0.14 + scrollPct * 0.45;
          core.rotation.y = -t * 0.28;
          core.rotation.z = t * 0.18;
          ring1.rotation.z = t * 0.22;
          ring2.rotation.z = -t * 0.16;

          camera.position.x += (mouseX * 1.35 - camera.position.x) * 0.045;
          camera.position.y += (-mouseY * 0.95 + 0.2 - camera.position.y) * 0.045;
          camera.position.z += ((8.6 - scrollPct * 2.1) - camera.position.z) * 0.05;
          camera.lookAt(0, 0, 0);

          renderer.render(scene, camera);
          requestAnimationFrame(animate);
        }
        animate();
      } catch (err) {
        bootFallback2D();
      }
    })();
  ${CLOSE_SCRIPT}
</body>
</html>`;
  }

  function buildSculptureWebpageHtml(title, prompt, pal) {
    const zh = detectCjk(`${title} ${prompt}`);
    const safeTitle = escHtml(title || (zh ? '液态金属旗舰发布会' : 'Titanium Studio Edition'));
    const safeSub = escHtml(String(prompt || (zh ? '实时 GLSL 液态金属雕塑与三幕式苹果级产品发布会空间体验。' : 'Sculpted in custom GLSL liquid metal. Choreographed across three luminous studio acts.')).slice(0, 200));

    return `<!DOCTYPE html>
<html lang="${zh ? 'zh-CN' : 'en'}" data-theme="dark" data-archetype="sculpture">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <style>
    :root {
      --bg: #050608; --surface: rgba(18, 20, 26, 0.62); --ink: #f5f5f7;
      --muted: rgba(235, 235, 245, 0.64); --accent: ${pal.accent}; --rim: rgba(255, 255, 255, 0.11);
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0; background: var(--bg); color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, sans-serif;
      -webkit-font-smoothing: antialiased; overflow-x: hidden;
    }
    #webgl-bg { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; display: block; }
    .layer { position: relative; z-index: 2; }
    .nav {
      position: fixed; top: 14px; left: 50%; transform: translateX(-50%); width: min(1020px, calc(100vw - 28px));
      z-index: 30; display: flex; align-items: center; justify-content: space-between; padding: 10px 14px 10px 22px;
      border-radius: 999px; background: var(--surface); backdrop-filter: saturate(180%) blur(24px);
      box-shadow: 0 12px 40px rgba(0,0,0,0.42), inset 0 0 0 1px var(--rim);
    }
    .brand { font-weight: 600; font-size: 14px; letter-spacing: -0.02em; }
    .pill {
      border: 0; border-radius: 999px; padding: 8px 18px; font: inherit; font-size: 13px; font-weight: 600;
      cursor: pointer; background: var(--accent); color: #fff; text-decoration: none; transition: transform 0.2s ease, filter 0.2s ease;
    }
    .pill:hover { transform: translateY(-1px); filter: brightness(1.08); }
    .act {
      min-height: 86vh; max-width: 1020px; margin: 0 auto; padding: 120px 24px 80px;
      display: flex; flex-direction: column; justify-content: center;
    }
    .act.center { align-items: center; text-align: center; }
    .kicker { font-size: 12px; font-weight: 600; letter-spacing: 0.08em; color: var(--accent); margin-bottom: 14px; text-transform: uppercase; }
    h1 {
      margin: 0 0 16px; max-width: 14ch; font-size: clamp(42px, 7.2vw, 82px);
      font-weight: 700; line-height: 1.02; letter-spacing: -0.042em;
    }
    h2 { margin: 0 0 14px; font-size: clamp(30px, 4.5vw, 52px); font-weight: 700; letter-spacing: -0.035em; line-height: 1.08; }
    .lead { margin: 0; max-width: 52ch; font-size: clamp(16px, 2vw, 21px); line-height: 1.5; color: var(--muted); }
    .chapter-card {
      max-width: 460px; background: var(--surface); backdrop-filter: saturate(180%) blur(24px);
      border-radius: 26px; padding: 32px; box-shadow: 0 24px 60px rgba(0,0,0,0.45), inset 0 0 0 1px var(--rim);
    }
    .specs-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; width: 100%; margin-top: 28px; }
    @media (max-width: 720px) { .specs-grid { grid-template-columns: 1fr; } }
    .spec-box {
      background: var(--surface); backdrop-filter: blur(20px); border-radius: 22px; padding: 24px;
      box-shadow: inset 0 0 0 1px var(--rim);
    }
    .spec-val { font-size: 30px; font-weight: 700; letter-spacing: -0.03em; color: var(--ink); }
    .spec-lbl { margin-top: 4px; font-size: 13px; color: var(--muted); }
    .finish-dock {
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 30;
      display: flex; align-items: center; gap: 6px; padding: 6px 8px; border-radius: 999px;
      background: rgba(16, 18, 24, 0.84); backdrop-filter: saturate(190%) blur(26px);
      box-shadow: 0 18px 46px rgba(0,0,0,0.52), inset 0 0 0 1px var(--rim);
    }
    .finish-btn {
      display: inline-flex; align-items: center; gap: 7px; border: 0; border-radius: 999px;
      padding: 7px 14px; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer;
      background: transparent; color: var(--muted); transition: all 0.22s ease;
    }
    .finish-btn.active { background: rgba(255,255,255,0.14); color: #fff; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.22); }
    .swatch { width: 11px; height: 11px; border-radius: 999px; display: inline-block; }
  ${CLOSE_STYLE}
</head>
<body>
  <canvas id="webgl-bg" aria-hidden="true"></canvas>

  <header class="nav">
    <div class="brand">${safeTitle}</div>
    <a href="#finale" class="pill">${zh ? '预约发布' : 'Pre-order'}</a>
  </header>

  <main class="layer">
    <section class="act center" data-act="0">
      <div class="kicker">Act I · Macro Hero</div>
      <h1>${safeTitle}</h1>
      <p class="lead">${safeSub}</p>
    </section>

    <section class="act" data-act="1">
      <div class="chapter-card">
        <div class="kicker">Act II · Orbit Breakdown</div>
        <h2>${zh ? '液态光学曲面' : 'Chromatic Liquid Precision'}</h2>
        <p class="lead" style="font-size:16px">${zh ? '自定义 GLSL 顶点位移着色器以 60fps 实时雕刻菲涅尔高光与折射频谱，随滚动展开三幕镜头语言。' : 'Custom GLSL 3D noise vertex displacement computes crisp specular normals and Fresnel chromatic iridescence in real time.'}</p>
      </div>
    </section>

    <section class="act center" id="finale" data-act="2" style="padding-bottom:130px">
      <div class="kicker">Act III · Studio Finale</div>
      <h2>${zh ? '四种旗舰材质，实时切换' : 'Four finishes. Live optical shaders.'}</h2>
      <p class="lead">${zh ? '点击下方材质胶囊，实时平滑插值 3D 雕塑的基色、镜面高光与边缘色散。' : 'Select any studio finish below to smoothly lerp the 3D sculpture uniforms at 60 frames per second.'}</p>
      <div class="specs-grid">
        <div class="spec-box"><div class="spec-val">Grade 5</div><div class="spec-lbl">${zh ? '航空级微弧材质灵感' : 'Aerospace Finish Shaders'}</div></div>
        <div class="spec-box"><div class="spec-val">60 FPS</div><div class="spec-lbl">${zh ? '实时 3D 法线与菲涅尔渲染' : 'Live Normal & Fresnel Pipeline'}</div></div>
        <div class="spec-box"><div class="spec-val">3 Acts</div><div class="spec-lbl">${zh ? '滚动驱动镜头编排' : 'Scroll-Choreographed Camera'}</div></div>
      </div>
    </section>
  </main>

  <div class="finish-dock" role="toolbar" aria-label="Studio Finish">
    <button type="button" class="finish-btn active" data-finish="titanium"><span class="swatch" style="background:linear-gradient(135deg,#e2e8f0,#64748b)"></span>Titanium</button>
    <button type="button" class="finish-btn" data-finish="cobalt"><span class="swatch" style="background:linear-gradient(135deg,#60a5fa,#1d4ed8)"></span>Cobalt</button>
    <button type="button" class="finish-btn" data-finish="emerald"><span class="swatch" style="background:linear-gradient(135deg,#34d399,#047857)"></span>Emerald</button>
    <button type="button" class="finish-btn" data-finish="rosegold"><span class="swatch" style="background:linear-gradient(135deg,#fda4af,#d97706)"></span>Rose Gold</button>
  </div>

  <script src="${THREE_CDN_URL}">${CLOSE_SCRIPT}
  ${buildThreeRuntimeShimTag()}
  <script>
    (function () {
      var canvas = document.getElementById('webgl-bg');
      var finishes = {
        titanium: { base: [0.32, 0.35, 0.42], spec: [0.92, 0.95, 1.0], rim: [0.46, 0.72, 1.0], hex: '#60a5fa' },
        cobalt:   { base: [0.10, 0.26, 0.62], spec: [0.58, 0.82, 1.0], rim: [0.22, 0.85, 0.98], hex: '#38bdf8' },
        emerald:  { base: [0.06, 0.36, 0.28], spec: [0.55, 0.98, 0.82], rim: [0.18, 0.88, 0.64], hex: '#10b981' },
        rosegold: { base: [0.52, 0.24, 0.28], spec: [1.0, 0.82, 0.72], rim: [0.98, 0.56, 0.42], hex: '#f472b6' }
      };
      var activeFinish = finishes.titanium;
      var curBase = activeFinish.base.slice(), curSpec = activeFinish.spec.slice(), curRim = activeFinish.rim.slice();
      var mouseX = 0, mouseY = 0, scrollPct = 0;

      document.querySelectorAll('.finish-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('.finish-btn').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          activeFinish = finishes[btn.dataset.finish] || finishes.titanium;
          document.documentElement.style.setProperty('--accent', activeFinish.hex);
        });
      });

      window.addEventListener('pointermove', function (e) {
        mouseX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        mouseY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      }, { passive: true });
      window.addEventListener('scroll', function () {
        var maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        scrollPct = Math.max(0, Math.min(1, window.scrollY / maxS));
      }, { passive: true });

      function lerpArr(cur, tgt, k) {
        for (var i = 0; i < 3; i++) cur[i] += (tgt[i] - cur[i]) * k;
      }

      function bootFallback2D() {
        var ctx = canvas.getContext('2d');
        if (!ctx) return;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        function resize() {
          canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
          canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
        }
        resize();
        window.addEventListener('resize', resize);
        var t = 0;
        function frame() {
          t += 0.018;
          lerpArr(curBase, activeFinish.base, 0.06);
          lerpArr(curRim, activeFinish.rim, 0.06);
          var w = canvas.width, h = canvas.height;
          ctx.fillStyle = '#050608';
          ctx.fillRect(0, 0, w, h);
          var cx = w * 0.5 + mouseX * 40, cy = h * 0.5 + mouseY * 30;
          var rad = Math.min(w, h) * (0.26 + Math.sin(t) * 0.014);
          var g = ctx.createRadialGradient(cx - rad * 0.35, cy - rad * 0.35, rad * 0.06, cx, cy, rad);
          g.addColorStop(0, 'rgba(' + Math.round(curRim[0]*255) + ',' + Math.round(curRim[1]*255) + ',' + Math.round(curRim[2]*255) + ',0.95)');
          g.addColorStop(0.55, 'rgba(' + Math.round(curBase[0]*255) + ',' + Math.round(curBase[1]*255) + ',' + Math.round(curBase[2]*255) + ',0.92)');
          g.addColorStop(1, 'rgba(5,6,8,0.0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
          requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }

      if (!window.THREE) { bootFallback2D(); return; }

      try {
        var THREE = window.THREE;
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
        if (!renderer.getContext || !renderer.getContext()) { bootFallback2D(); return; }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        renderer.setClearColor(0x050608, 1);

        var scene = new THREE.Scene();
        var camera = new THREE.PerspectiveCamera(48, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.1, 100);
        camera.position.set(0, 0, 5.6);

        var mat = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uMorph: { value: 0.28 },
            uBase: { value: new THREE.Vector3(curBase[0], curBase[1], curBase[2]) },
            uSpec: { value: new THREE.Vector3(curSpec[0], curSpec[1], curSpec[2]) },
            uRim:  { value: new THREE.Vector3(curRim[0], curRim[1], curRim[2]) }
          },
          vertexShader: [
            'uniform float uTime; uniform float uMorph;',
            'varying vec3 vNormal; varying vec3 vViewPos; varying float vDisp;',
            'float n3(vec3 p){',
            '  return sin(p.x * 2.1 + uTime * 1.1) * cos(p.y * 2.3 - uTime * 0.9) * sin(p.z * 2.0 + uTime * 0.7)',
            '       + 0.45 * sin(p.x * 4.4 - uTime * 1.4 + p.z * 3.1) * cos(p.y * 3.8 + uTime * 1.2);',
            '}',
            'void main(){',
            '  float d = n3(position * 0.9) * uMorph;',
            '  vDisp = d;',
            '  vec3 displaced = position + normal * d;',
            '  float eps = 0.04;',
            '  float dx = n3((position + vec3(eps,0.0,0.0)) * 0.9) * uMorph - d;',
            '  float dy = n3((position + vec3(0.0,eps,0.0)) * 0.9) * uMorph - d;',
            '  float dz = n3((position + vec3(0.0,0.0,eps)) * 0.9) * uMorph - d;',
            '  vec3 pNorm = normalize(normal - vec3(dx, dy, dz) * 1.35);',
            '  vNormal = normalize(normalMatrix * pNorm);',
            '  vec4 mv = modelViewMatrix * vec4(displaced, 1.0);',
            '  vViewPos = -mv.xyz;',
            '  gl_Position = projectionMatrix * mv;',
            '}'
          ].join('\\n'),
          fragmentShader: [
            'uniform vec3 uBase; uniform vec3 uSpec; uniform vec3 uRim; uniform float uTime;',
            'varying vec3 vNormal; varying vec3 vViewPos; varying float vDisp;',
            'void main(){',
            '  vec3 N = normalize(vNormal);',
            '  vec3 V = normalize(vViewPos);',
            '  vec3 L1 = normalize(vec3(2.4, 3.0, 2.8));',
            '  vec3 L2 = normalize(vec3(-3.0, -1.6, 1.8));',
            '  float diff1 = max(dot(N, L1), 0.0);',
            '  float diff2 = max(dot(N, L2), 0.0) * 0.55;',
            '  float spec1 = pow(max(dot(reflect(-L1, N), V), 0.0), 42.0);',
            '  float spec2 = pow(max(dot(reflect(-L2, N), V), 0.0), 22.0);',
            '  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.8);',
            '  vec3 chroma = 0.5 + 0.5 * cos(6.2831 * (fres * 0.65 + vDisp * 0.8 + vec3(0.0, 0.25, 0.55)));',
            '  vec3 col = uBase * (0.28 + diff1 * 0.95 + diff2) + uSpec * (spec1 * 1.15 + spec2 * 0.55) + mix(uRim, chroma, 0.35) * fres * 1.25;',
            '  gl_FragColor = vec4(col, 1.0);',
            '}'
          ].join('\\n')
        });

        var mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(2.05, 5), mat);
        scene.add(mesh);

        // Floating bokeh studio dust
        var bCount = 1600;
        var bPos = new Float32Array(bCount * 3);
        for (var i = 0; i < bCount; i++) {
          var rad = 3.4 + (i % 19) * 0.35;
          var a = i * 2.39996;
          bPos[i * 3] = Math.cos(a) * rad;
          bPos[i * 3 + 1] = ((i / bCount) - 0.5) * 9.0;
          bPos[i * 3 + 2] = Math.sin(a) * rad - 1.5;
        }
        var bGeo = new THREE.BufferGeometry();
        bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
        var bMat = new THREE.PointsMaterial({ color: 0x93c5fd, size: 0.045, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false });
        var bokeh = new THREE.Points(bGeo, bMat);
        scene.add(bokeh);

        window.addEventListener('resize', function () {
          var w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          renderer.setSize(w, h, false);
        });

        var clock = new THREE.Clock();
        function animate() {
          var t = clock.getElapsedTime();
          lerpArr(curBase, activeFinish.base, 0.06);
          lerpArr(curSpec, activeFinish.spec, 0.06);
          lerpArr(curRim, activeFinish.rim, 0.06);
          mat.uniforms.uTime.value = t;
          mat.uniforms.uMorph.value = 0.24 + Math.sin(scrollPct * Math.PI) * 0.22;
          mat.uniforms.uBase.value.set(curBase[0], curBase[1], curBase[2]);
          mat.uniforms.uSpec.value.set(curSpec[0], curSpec[1], curSpec[2]);
          mat.uniforms.uRim.value.set(curRim[0], curRim[1], curRim[2]);
          bMat.color.setRGB(curRim[0], curRim[1], curRim[2]);

          mesh.rotation.y = t * 0.24 + scrollPct * 2.4;
          mesh.rotation.x = Math.sin(t * 0.3) * 0.22 + scrollPct * 0.5;
          bokeh.rotation.y = -t * 0.06;

          var targetX = Math.sin(scrollPct * Math.PI) * 1.45 + mouseX * 0.85;
          var targetY = (scrollPct - 0.5) * 0.9 - mouseY * 0.65;
          var targetZ = 5.4 + Math.sin(scrollPct * Math.PI) * 1.45;
          camera.position.x += (targetX - camera.position.x) * 0.05;
          camera.position.y += (targetY - camera.position.y) * 0.05;
          camera.position.z += (targetZ - camera.position.z) * 0.05;
          camera.lookAt(0, 0, 0);

          renderer.render(scene, camera);
          requestAnimationFrame(animate);
        }
        animate();
      } catch (err) {
        bootFallback2D();
      }
    })();
  ${CLOSE_SCRIPT}
</body>
</html>`;
  }

  function buildTerrainWebpageHtml(title, prompt, pal) {
    const zh = detectCjk(`${title} ${prompt}`);
    const safeTitle = escHtml(title || (zh ? '3D 地形数据推演引擎' : 'Topographic Scenario Engine'));
    const safeSub = escHtml(String(prompt || (zh ? '实时 3D 等高线波浪地平线与双向联动情景模拟仪表盘。' : 'Live 3D topographic telemetry horizon coupled directly to interactive scenario sliders and forecast curves.')).slice(0, 200));

    return `<!DOCTYPE html>
<html lang="${zh ? 'zh-CN' : 'en'}" data-theme="dark" data-archetype="terrain">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <style>
    :root {
      --bg: #040811; --surface: rgba(11, 19, 34, 0.72); --ink: #f1f5f9;
      --muted: rgba(203, 213, 225, 0.70); --accent: ${pal.accent}; --accent2: ${pal.accent2}; --rim: rgba(255,255,255,0.11);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; background: var(--bg); color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, sans-serif;
      -webkit-font-smoothing: antialiased; overflow-x: hidden;
    }
    #webgl-bg { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; display: block; }
    .layer { position: relative; z-index: 2; max-width: 1080px; margin: 0 auto; padding: 32px 24px 96px; }
    .topbar {
      display: flex; align-items: center; justify-content: space-between; padding: 12px 20px; border-radius: 999px;
      background: var(--surface); backdrop-filter: blur(22px); box-shadow: inset 0 0 0 1px var(--rim); margin-bottom: 42px;
    }
    .brand { font-weight: 600; font-size: 14px; display: flex; align-items: center; gap: 8px; }
    .live-dot { width: 8px; height: 8px; border-radius: 999px; background: #34d399; box-shadow: 0 0 12px #34d399; }
    .hero { text-align: center; max-width: 820px; margin: 0 auto 38px; }
    h1 { margin: 0 0 12px; font-size: clamp(34px, 5.5vw, 60px); line-height: 1.06; letter-spacing: -0.036em; }
    .lead { margin: 0 auto; max-width: 58ch; font-size: 17px; color: var(--muted); line-height: 1.55; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 18px; }
    @media (max-width: 820px) { .kpi-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .card {
      background: var(--surface); backdrop-filter: saturate(170%) blur(24px); border-radius: 22px; padding: 22px;
      box-shadow: 0 20px 50px rgba(0,0,0,0.34), inset 0 0 0 1px var(--rim);
    }
    .kpi-val { font-size: 28px; font-weight: 700; letter-spacing: -0.03em; color: var(--accent); font-variant-numeric: tabular-nums; }
    .kpi-lbl { font-size: 12.5px; color: var(--muted); margin-top: 4px; }
    .sim-grid { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 18px; align-items: stretch; }
    @media (max-width: 860px) { .sim-grid { grid-template-columns: 1fr; } }
    .ctrl { margin-bottom: 20px; }
    .ctrl:last-child { margin-bottom: 0; }
    .ctrl-head { display: flex; justify-content: space-between; font-size: 13px; font-weight: 600; margin-bottom: 8px; }
    .ctrl-val { color: var(--accent); font-variant-numeric: tabular-nums; }
    input[type="range"] { width: 100%; accent-color: var(--accent); cursor: pointer; }
    .chart-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .preset-row { display: flex; gap: 6px; flex-wrap: wrap; }
    .preset-btn {
      border: 0; border-radius: 999px; padding: 6px 12px; font: inherit; font-size: 12px; font-weight: 600;
      cursor: pointer; background: rgba(255,255,255,0.08); color: var(--muted);
    }
    .preset-btn.active { background: var(--accent); color: #04101d; }
    svg.curve { width: 100%; height: 220px; display: block; overflow: visible; }
  ${CLOSE_STYLE}
</head>
<body>
  <canvas id="webgl-bg" aria-hidden="true"></canvas>

  <div class="layer">
    <header class="topbar">
      <div class="brand"><span class="live-dot"></span><span>${safeTitle}</span></div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-preset="conservative">${zh ? '保守' : 'Conservative'}</button>
        <button type="button" class="preset-btn active" data-preset="base">${zh ? '基准' : 'Base Case'}</button>
        <button type="button" class="preset-btn" data-preset="upside">${zh ? '高增长' : 'Hypergrowth'}</button>
      </div>
    </header>

    <section class="hero">
      <h1>${safeTitle}</h1>
      <p class="lead">${safeSub}</p>
    </section>

    <section class="kpi-row">
      <div class="card"><div class="kpi-val" id="kArr">$24.8M</div><div class="kpi-lbl">${zh ? '年度经常性收入 (ARR)' : 'Projected FY27 ARR'}</div></div>
      <div class="card"><div class="kpi-val" id="kMargin">83.4%</div><div class="kpi-lbl">${zh ? '毛利率' : 'Net Gross Margin'}</div></div>
      <div class="card"><div class="kpi-val" id="kPayback">8.2 mo</div><div class="kpi-lbl">${zh ? '获客回收周期' : 'CAC Payback'}</div></div>
      <div class="card"><div class="kpi-val" id="kWave">1.45×</div><div class="kpi-lbl">${zh ? '3D 地形波动指数' : '3D Wave Index'}</div></div>
    </section>

    <section class="sim-grid">
      <div class="card">
        <h3 style="margin:0 0 18px;font-size:17px;letter-spacing:-0.02em">${zh ? '实时情景参数' : 'Live Scenario Controls'}</h3>
        <div class="ctrl">
          <div class="ctrl-head"><span>${zh ? '增长速度 · 3D 振幅' : 'Growth Velocity · 3D Amp'}</span><span class="ctrl-val" id="vGrowth">58%</span></div>
          <input type="range" id="sGrowth" min="15" max="120" value="58" />
        </div>
        <div class="ctrl">
          <div class="ctrl-head"><span>${zh ? '自动化效率 · 3D 频率' : 'Efficiency · 3D Freq'}</span><span class="ctrl-val" id="vEff">66%</span></div>
          <input type="range" id="sEff" min="20" max="95" value="66" />
        </div>
        <div class="ctrl">
          <div class="ctrl-head"><span>${zh ? '企业规模 · 巡航速率' : 'Enterprise Scale · Speed'}</span><span class="ctrl-val" id="vScale">4.2×</span></div>
          <input type="range" id="sScale" min="10" max="100" value="42" />
        </div>
      </div>

      <div class="card">
        <div class="chart-head">
          <h3 style="margin:0;font-size:17px;letter-spacing:-0.02em">${zh ? '8 季度动态预测曲线' : '8-Quarter Coupled Forecast'}</h3>
          <span style="font-size:12px;color:var(--muted)">Synced with 3D WebGL Horizon</span>
        </div>
        <svg class="curve" id="forecastSvg" viewBox="0 0 600 220" preserveAspectRatio="none">
          <defs>
            <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.42" />
              <stop offset="100%" stop-color="${pal.accent}" stop-opacity="0.0" />
            </linearGradient>
          </defs>
          <path id="areaPath" fill="url(#areaGrad)" d=""></path>
          <path id="linePath" fill="none" stroke="${pal.accent}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d=""></path>
          <g id="dotsGroup"></g>
        </svg>
      </div>
    </section>
  </div>

  <script src="${THREE_CDN_URL}">${CLOSE_SCRIPT}
  ${buildThreeRuntimeShimTag()}
  <script>
    (function () {
      var canvas = document.getElementById('webgl-bg');
      var sim = { growth: 58, eff: 66, scale: 42 };
      var targetAmp = 1.35, targetFreq = 0.28, targetSpeed = 0.72;
      var curAmp = targetAmp, curFreq = targetFreq, curSpeed = targetSpeed;

      function updateSimulator() {
        var g = sim.growth, e = sim.eff, s = sim.scale / 10;
        document.getElementById('vGrowth').textContent = g + '%';
        document.getElementById('vEff').textContent = e + '%';
        document.getElementById('vScale').textContent = s.toFixed(1) + '×';

        var arr = (8.4 + g * 0.19 + s * 1.45) * (1 + e * 0.002);
        var margin = Math.min(93.5, 68 + e * 0.24 + s * 0.35);
        var payback = Math.max(3.8, 16.5 - g * 0.065 - e * 0.055);
        targetAmp = 0.55 + (g / 120) * 2.1;
        targetFreq = 0.16 + (e / 100) * 0.28;
        targetSpeed = 0.35 + (s / 10) * 1.25;

        document.getElementById('kArr').textContent = '$' + arr.toFixed(1) + 'M';
        document.getElementById('kMargin').textContent = margin.toFixed(1) + '%';
        document.getElementById('kPayback').textContent = payback.toFixed(1) + ' mo';
        document.getElementById('kWave').textContent = targetAmp.toFixed(2) + '×';

        // Redraw SVG curve
        var pts = [];
        var maxV = 1;
        for (var q = 0; q < 8; q++) {
          var v = 4.2 * Math.pow(1 + g / 260, q) + s * (q + 1) * 0.55;
          pts.push(v);
          if (v > maxV) maxV = v;
        }
        var coords = pts.map(function (v, idx) {
          var x = 18 + (idx / 7) * 564;
          var y = 198 - (v / (maxV * 1.08)) * 172;
          return [x, y];
        });
        var lineD = coords.map(function (c, i) { return (i === 0 ? 'M' : 'L') + c[0].toFixed(1) + ',' + c[1].toFixed(1); }).join(' ');
        var areaD = lineD + ' L582,212 L18,212 Z';
        document.getElementById('linePath').setAttribute('d', lineD);
        document.getElementById('areaPath').setAttribute('d', areaD);
        var dots = document.getElementById('dotsGroup');
        dots.innerHTML = coords.map(function (c) {
          return '<circle cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="4.5" fill="#fff" stroke="${pal.accent}" stroke-width="2.5"></circle>';
        }).join('');
      }

      document.getElementById('sGrowth').addEventListener('input', function (e) { sim.growth = Number(e.target.value); updateSimulator(); });
      document.getElementById('sEff').addEventListener('input', function (e) { sim.eff = Number(e.target.value); updateSimulator(); });
      document.getElementById('sScale').addEventListener('input', function (e) { sim.scale = Number(e.target.value); updateSimulator(); });

      var presets = {
        conservative: { growth: 28, eff: 48, scale: 22 },
        base: { growth: 58, eff: 66, scale: 42 },
        upside: { growth: 104, eff: 88, scale: 85 }
      };
      document.querySelectorAll('.preset-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('.preset-btn').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          var p = presets[btn.dataset.preset] || presets.base;
          sim.growth = p.growth; sim.eff = p.eff; sim.scale = p.scale;
          document.getElementById('sGrowth').value = p.growth;
          document.getElementById('sEff').value = p.eff;
          document.getElementById('sScale').value = p.scale;
          updateSimulator();
        });
      });
      updateSimulator();

      function bootFallback2D() {
        var ctx = canvas.getContext('2d');
        if (!ctx) return;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        function resize() {
          canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
          canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
        }
        resize();
        window.addEventListener('resize', resize);
        var t = 0;
        function frame() {
          curAmp += (targetAmp - curAmp) * 0.08;
          curFreq += (targetFreq - curFreq) * 0.08;
          curSpeed += (targetSpeed - curSpeed) * 0.08;
          t += 0.025 * curSpeed;
          var w = canvas.width, h = canvas.height;
          ctx.fillStyle = '#040811';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = 'rgba(56,189,248,0.28)';
          ctx.lineWidth = 1;
          for (var row = 0; row < 22; row++) {
            var z = 2.0 + row * 0.55;
            ctx.beginPath();
            for (var col = -18; col <= 18; col++) {
              var elev = Math.sin(col * curFreq * 1.8 + t) * Math.cos(row * curFreq * 1.4 - t) * curAmp * 0.85;
              var px = w * 0.5 + (col * 0.9 / z) * w * 0.55;
              var py = h * 0.56 + ((2.6 - elev) / z) * h * 0.42;
              if (col === -18) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }
          requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }

      if (!window.THREE) { bootFallback2D(); return; }

      try {
        var THREE = window.THREE;
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
        if (!renderer.getContext || !renderer.getContext()) { bootFallback2D(); return; }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        renderer.setClearColor(0x040811, 1);

        var scene = new THREE.Scene();
        var camera = new THREE.PerspectiveCamera(58, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.1, 100);
        camera.position.set(0, 5.2, 13.5);
        camera.lookAt(0, -1.2, -4);

        var planeGeo = new THREE.PlaneGeometry(42, 42, 88, 88);
        planeGeo.rotateX(-Math.PI / 2);

        var terrainMat = new THREE.ShaderMaterial({
          transparent: true,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uAmp: { value: curAmp },
            uFreq: { value: curFreq }
          },
          vertexShader: [
            'uniform float uTime; uniform float uAmp; uniform float uFreq;',
            'varying vec3 vPos; varying float vElev;',
            'void main(){',
            '  vec3 p = position;',
            '  float zShift = p.z - uTime * 2.2;',
            '  float e = (sin(p.x * uFreq + uTime * 0.4) * cos(zShift * uFreq) + 0.5 * sin((p.x + zShift) * uFreq * 1.6)) * uAmp;',
            '  p.y += e;',
            '  vElev = e;',
            '  vPos = p;',
            '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
            '}'
          ].join('\\n'),
          fragmentShader: [
            'varying vec3 vPos; varying float vElev;',
            'void main(){',
            '  vec2 grid = abs(fract(vPos.xz * 0.65 - 0.5) - 0.5) / max(fwidth(vPos.xz * 0.65), vec2(0.01));',
            '  float line = 1.0 - min(min(grid.x, grid.y), 1.0);',
            '  float contour = smoothstep(0.86, 0.98, abs(sin(vElev * 5.2)));',
            '  float fog = smoothstep(24.0, 4.0, length(vPos.xz));',
            '  vec3 lowCol = vec3(0.04, 0.16, 0.34);',
            '  vec3 highCol = vec3(0.22, 0.85, 0.72);',
            '  vec3 col = mix(lowCol, highCol, clamp((vElev + 1.5) / 3.2, 0.0, 1.0));',
            '  float alpha = (0.14 + line * 0.52 + contour * 0.34) * fog;',
            '  gl_FragColor = vec4(col * (1.0 + contour * 0.55), alpha);',
            '}'
          ].join('\\n')
        });

        var terrain = new THREE.Mesh(planeGeo, terrainMat);
        terrain.position.y = -2.8;
        scene.add(terrain);

        // Telemetry floating stars
        var sCount = 1600;
        var sPos = new Float32Array(sCount * 3);
        for (var i = 0; i < sCount; i++) {
          sPos[i * 3] = ((i * 73 % 1000) / 1000 - 0.5) * 34;
          sPos[i * 3 + 1] = ((i * 41 % 1000) / 1000) * 10 - 1;
          sPos[i * 3 + 2] = ((i * 97 % 1000) / 1000 - 0.5) * 30;
        }
        var sGeo = new THREE.BufferGeometry();
        sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
        var stars = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0x38bdf8, size: 0.06, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending }));
        scene.add(stars);

        window.addEventListener('resize', function () {
          var w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          renderer.setSize(w, h, false);
        });

        var clock = new THREE.Clock();
        var elapsed = 0;
        function animate() {
          var dt = Math.min(0.05, clock.getDelta());
          curAmp += (targetAmp - curAmp) * 0.07;
          curFreq += (targetFreq - curFreq) * 0.07;
          curSpeed += (targetSpeed - curSpeed) * 0.07;
          elapsed += dt * curSpeed;
          terrainMat.uniforms.uTime.value = elapsed;
          terrainMat.uniforms.uAmp.value = curAmp;
          terrainMat.uniforms.uFreq.value = curFreq;
          stars.rotation.y = elapsed * 0.04;
          renderer.render(scene, camera);
          requestAnimationFrame(animate);
        }
        animate();
      } catch (err) {
        bootFallback2D();
      }
    })();
  ${CLOSE_SCRIPT}
</body>
</html>`;
  }

  function buildAuroraWebpageHtml(title, prompt, pal) {
    const zh = detectCjk(`${title} ${prompt}`);
    const safeTitle = escHtml(title || (zh ? '极光流体着色器艺术展' : 'Volumetric Aurora Studio'));
    const safeSub = escHtml(String(prompt || (zh ? '实时 GLSL 体积极光流体着色器与点击涟漪粒子星云交互体验。' : 'Real-time volumetric GLSL fluid aurora & interactive gravity particle veil — click anywhere to ripple the field.')).slice(0, 200));

    return `<!DOCTYPE html>
<html lang="${zh ? 'zh-CN' : 'en'}" data-theme="dark" data-archetype="aurora">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <style>
    :root {
      --bg: #04050a; --surface: rgba(12, 14, 26, 0.56); --ink: #f8fafc;
      --muted: rgba(226, 232, 240, 0.72); --accent: ${pal.accent}; --rim: rgba(255,255,255,0.14);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; background: var(--bg); color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, sans-serif;
      -webkit-font-smoothing: antialiased; overflow-x: hidden;
    }
    #webgl-bg { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; display: block; }
    .layer { position: relative; z-index: 2; max-width: 1020px; margin: 0 auto; padding: 28px 24px 120px; }
    .nav {
      display: flex; align-items: center; justify-content: space-between; padding: 10px 18px; border-radius: 999px;
      background: var(--surface); backdrop-filter: blur(22px); box-shadow: inset 0 0 0 1px var(--rim);
    }
    .brand { font-weight: 600; font-size: 14px; letter-spacing: -0.02em; }
    .hero { min-height: 82vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 70px 12px 48px; }
    .hint {
      display: inline-block; padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 600;
      background: var(--surface); box-shadow: inset 0 0 0 1px var(--rim); color: var(--accent); margin-bottom: 18px;
    }
    h1 { margin: 0 0 16px; max-width: 14ch; font-size: clamp(44px, 7.6vw, 84px); line-height: 1.01; letter-spacing: -0.044em; font-weight: 700; }
    .lead { margin: 0 0 30px; max-width: 54ch; font-size: clamp(16px, 2vw, 20px); color: var(--muted); line-height: 1.55; }
    .cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-top: 24px; }
    @media (max-width: 760px) { .cards { grid-template-columns: 1fr; } }
    .card {
      background: var(--surface); backdrop-filter: saturate(180%) blur(24px); border-radius: 24px; padding: 26px;
      box-shadow: 0 22px 54px rgba(0,0,0,0.38), inset 0 0 0 1px var(--rim);
    }
    .card h3 { margin: 0 0 8px; font-size: 19px; letter-spacing: -0.02em; }
    .card p { margin: 0; font-size: 14px; color: var(--muted); line-height: 1.6; }
    .palette-dock {
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 30;
      display: flex; align-items: center; gap: 6px; padding: 6px 8px; border-radius: 999px;
      background: rgba(12, 14, 24, 0.84); backdrop-filter: blur(24px); box-shadow: 0 16px 44px rgba(0,0,0,0.48), inset 0 0 0 1px var(--rim);
    }
    .pal-btn {
      border: 0; border-radius: 999px; padding: 7px 14px; font: inherit; font-size: 12.5px; font-weight: 600;
      cursor: pointer; background: transparent; color: var(--muted); transition: all 0.2s ease;
    }
    .pal-btn.active { background: rgba(255,255,255,0.16); color: #fff; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.24); }
  ${CLOSE_STYLE}
</head>
<body>
  <canvas id="webgl-bg" aria-hidden="true"></canvas>

  <div class="layer">
    <header class="nav">
      <div class="brand">${safeTitle}</div>
      <span style="font-size:12px;color:var(--muted)" id="rippleCount">${zh ? '点击画布触发极光涟漪' : 'Click anywhere to ripple'}</span>
    </header>

    <section class="hero">
      <span class="hint">GLSL Volumetric Fluid Shader · Interactive Gravity Veil</span>
      <h1>${safeTitle}</h1>
      <p class="lead">${safeSub}</p>
    </section>

    <section class="cards">
      <article class="card"><h3>${zh ? '域翘曲体积极光' : 'Domain-Warped FBM Aurora'}</h3><p>${zh ? '全屏自定义 GLSL 片元着色器实时合成多层流动光幕，响应指针速度与点击波纹。' : 'Fullscreen GLSL fragment shader synthesizes layered volumetric light curtains reactive to pointer velocity and click ripples.'}</p></article>
      <article class="card"><h3>${zh ? '星云引力粒子幕' : 'Interactive Gravity Veil'}</h3><p>${zh ? '4,000 颗三维微粒悬浮于光幕前方，提供层次丰富的空间纵深感。' : '4,000 additive 3D particles drift across the aurora field, deflecting dynamically on motion and clicks.'}</p></article>
      <article class="card"><h3>${zh ? '四套实时光谱预设' : '4 Live Spectral Palettes'}</h3><p>${zh ? '点击底部光谱切换器，实时插值着色器统一变量，零刷新瞬切情绪氛围。' : 'Switch Nordic, Solar, Ultraviolet, or Prism below to smoothly interpolate GLSL color uniforms at 60fps.'}</p></article>
    </section>
  </div>

  <div class="palette-dock" role="toolbar" aria-label="Aurora Palette">
    <button type="button" class="pal-btn active" data-pal="nordic">Nordic</button>
    <button type="button" class="pal-btn" data-pal="solar">Solar</button>
    <button type="button" class="pal-btn" data-pal="ultraviolet">Ultraviolet</button>
    <button type="button" class="pal-btn" data-pal="prism">Prism</button>
  </div>

  <script src="${THREE_CDN_URL}">${CLOSE_SCRIPT}
  ${buildThreeRuntimeShimTag()}
  <script>
    (function () {
      var canvas = document.getElementById('webgl-bg');
      var palettes = {
        nordic:      { c1: [0.06, 0.85, 0.65], c2: [0.16, 0.48, 0.98], c3: [0.58, 0.25, 0.92], hex: '#34d399' },
        solar:       { c1: [0.98, 0.56, 0.14], c2: [0.95, 0.22, 0.46], c3: [0.46, 0.16, 0.72], hex: '#fb923c' },
        ultraviolet: { c1: [0.64, 0.30, 0.98], c2: [0.94, 0.28, 0.68], c3: [0.18, 0.72, 0.98], hex: '#a855f7' },
        prism:       { c1: [0.20, 0.88, 0.96], c2: [0.96, 0.38, 0.82], c3: [0.98, 0.78, 0.26], hex: '#38bdf8' }
      };
      var active = palettes.nordic;
      var cur1 = active.c1.slice(), cur2 = active.c2.slice(), cur3 = active.c3.slice();
      var mx = 0.5, my = 0.5, ripple = 0, ripples = 0;

      document.querySelectorAll('.pal-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('.pal-btn').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          active = palettes[btn.dataset.pal] || palettes.nordic;
          document.documentElement.style.setProperty('--accent', active.hex);
        });
      });

      window.addEventListener('pointermove', function (e) {
        mx = e.clientX / Math.max(1, window.innerWidth);
        my = 1.0 - e.clientY / Math.max(1, window.innerHeight);
      }, { passive: true });
      window.addEventListener('pointerdown', function () {
        ripple = 1.0;
        ripples++;
        var el = document.getElementById('rippleCount');
        if (el) el.textContent = ripples + ' optical ripple' + (ripples === 1 ? '' : 's') + ' triggered';
      }, { passive: true });

      function lerp3(c, t) { for (var i = 0; i < 3; i++) c[i] += (t[i] - c[i]) * 0.05; }

      function bootFallback2D() {
        var ctx = canvas.getContext('2d');
        if (!ctx) return;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        function resize() {
          canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
          canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
        }
        resize();
        window.addEventListener('resize', resize);
        var t = 0;
        function frame() {
          t += 0.016;
          ripple *= 0.94;
          lerp3(cur1, active.c1); lerp3(cur2, active.c2);
          var w = canvas.width, h = canvas.height;
          ctx.fillStyle = '#04050a';
          ctx.fillRect(0, 0, w, h);
          for (var b = 0; b < 3; b++) {
            var gx = w * (0.25 + b * 0.25 + Math.sin(t + b) * 0.08);
            var gy = h * (0.35 + Math.cos(t * 0.7 + b) * 0.14);
            var g = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(w, h) * 0.42);
            var c = b % 2 === 0 ? cur1 : cur2;
            g.addColorStop(0, 'rgba(' + Math.round(c[0]*255) + ',' + Math.round(c[1]*255) + ',' + Math.round(c[2]*255) + ',0.38)');
            g.addColorStop(1, 'rgba(4,5,10,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
          }
          requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }

      if (!window.THREE) { bootFallback2D(); return; }

      try {
        var THREE = window.THREE;
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
        if (!renderer.getContext || !renderer.getContext()) { bootFallback2D(); return; }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(window.innerWidth, window.innerHeight, false);

        var bgScene = new THREE.Scene();
        var ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        var quadMat = new THREE.ShaderMaterial({
          depthWrite: false,
          uniforms: {
            uTime: { value: 0 },
            uMouse: { value: new THREE.Vector2(0.5, 0.5) },
            uRipple: { value: 0 },
            uCol1: { value: new THREE.Vector3(cur1[0], cur1[1], cur1[2]) },
            uCol2: { value: new THREE.Vector3(cur2[0], cur2[1], cur2[2]) },
            uCol3: { value: new THREE.Vector3(cur3[0], cur3[1], cur3[2]) }
          },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: [
            'uniform float uTime; uniform vec2 uMouse; uniform float uRipple;',
            'uniform vec3 uCol1; uniform vec3 uCol2; uniform vec3 uCol3;',
            'varying vec2 vUv;',
            'void main(){',
            '  vec2 uv = vUv;',
            '  float dist = length(uv - uMouse);',
            '  float wave = sin(dist * 24.0 - uTime * 6.0) * exp(-dist * 4.0) * uRipple * 0.12;',
            '  vec2 p = uv + vec2(wave);',
            '  float w1 = sin(p.x * 4.2 + uTime * 0.55 + sin(p.y * 3.1 - uTime * 0.35));',
            '  float w2 = cos(p.x * 6.5 - uTime * 0.42 + cos(p.y * 4.4 + uTime * 0.48));',
            '  float band1 = exp(-pow((p.y - 0.54 + w1 * 0.16) * 3.6, 2.0));',
            '  float band2 = exp(-pow((p.y - 0.42 + w2 * 0.14) * 4.2, 2.0));',
            '  float glow = exp(-dist * 2.8) * 0.35;',
            '  vec3 col = vec3(0.015, 0.02, 0.045);',
            '  col += uCol1 * band1 * 0.78;',
            '  col += uCol2 * band2 * 0.65;',
            '  col += uCol3 * (band1 * band2 * 0.9 + glow);',
            '  gl_FragColor = vec4(col, 1.0);',
            '}'
          ].join('\\n')
        });
        bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quadMat));

        // 4,000-particle interactive veil overlay
        var pScene = new THREE.Scene();
        var pCam = new THREE.PerspectiveCamera(55, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.1, 50);
        pCam.position.z = 7.5;
        var pCount = 4000;
        var pArr = new Float32Array(pCount * 3);
        for (var i = 0; i < pCount; i++) {
          pArr[i * 3] = ((i * 53 % 1000) / 1000 - 0.5) * 16;
          pArr[i * 3 + 1] = ((i * 89 % 1000) / 1000 - 0.5) * 10;
          pArr[i * 3 + 2] = ((i * 31 % 1000) / 1000 - 0.5) * 6;
        }
        var pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
        var pMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.032, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false });
        var veil = new THREE.Points(pGeo, pMat);
        pScene.add(veil);

        renderer.autoClear = false;
        window.addEventListener('resize', function () {
          var w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
          pCam.aspect = w / h;
          pCam.updateProjectionMatrix();
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          renderer.setSize(w, h, false);
        });

        var clock = new THREE.Clock();
        function animate() {
          var t = clock.getElapsedTime();
          ripple *= 0.94;
          lerp3(cur1, active.c1); lerp3(cur2, active.c2); lerp3(cur3, active.c3);
          quadMat.uniforms.uTime.value = t;
          quadMat.uniforms.uMouse.value.set(mx, my);
          quadMat.uniforms.uRipple.value = ripple;
          quadMat.uniforms.uCol1.value.set(cur1[0], cur1[1], cur1[2]);
          quadMat.uniforms.uCol2.value.set(cur2[0], cur2[1], cur2[2]);
          quadMat.uniforms.uCol3.value.set(cur3[0], cur3[1], cur3[2]);

          veil.rotation.y = t * 0.04 + (mx - 0.5) * 0.35;
          veil.rotation.x = (my - 0.5) * 0.25;
          renderer.clear();
          renderer.render(bgScene, ortho);
          renderer.clearDepth();
          renderer.render(pScene, pCam);
          requestAnimationFrame(animate);
        }
        animate();
      } catch (err) {
        bootFallback2D();
      }
    })();
  ${CLOSE_SCRIPT}
</body>
</html>`;
  }

  function buildShowcaseWebpage(opts = {}) {
    const title = String(opts.title || titleFromPrompt(opts.prompt, 'Zoom Work 3D Studio')).trim();
    const prompt = String(opts.prompt || title).trim();
    const arch = resolveWebpageArchetype({ archetype: opts.archetype, skillId: opts.skillId, prompt });
    const pal = deriveWebpageTheme(prompt, arch);
    let html;
    if (arch === 'sculpture') html = buildSculptureWebpageHtml(title, prompt, pal);
    else if (arch === 'terrain') html = buildTerrainWebpageHtml(title, prompt, pal);
    else if (arch === 'aurora') html = buildAuroraWebpageHtml(title, prompt, pal);
    else html = buildCosmosWebpageHtml(title, prompt, pal);
    return ensureWebpageRuntimeSafety(html);
  }

  function buildLocalWebpageHtml(title, prompt, opts = {}) {
    return buildShowcaseWebpage({ title, prompt, archetype: opts.archetype, skillId: opts.skillId });
  }

  function buildLocalArtifactContent(type, title, prompt, sources = [], skill = null) {
    if (type === 'slides') return normalizeContent('slides', { ...buildLocalSlides(title, prompt, sources), sources }, title);
    if (type === 'webpage') return normalizeContent('webpage', { html: buildLocalWebpageHtml(title, prompt, { skillId: skill?.id }), sources }, title);
    if (type === 'sheets' || type === 'table') return buildLocalSheet(title, prompt, sources);
    if (type === 'whiteboard' || type === 'diagram') return normalizeContent(type, { ...buildLocalWhiteboard(title, prompt, sources), sources }, title);
    return normalizeContent(type, { html: buildLocalDocHtml(title, prompt, sources, type, skill), sources }, title);
  }

  function applyLocalEdit(file, instruction, selection, skill = null) {
    const inst = String(instruction || '').trim();
    const low = inst.toLowerCase();
    const cur = normalizeContent(file.type, file.content || {}, file.name);

    if (file.type === 'slides') {
      const next = { ...cur, slides: cur.slides.map((s) => ({ ...s })) };
      // Check theme switch
      for (const th of SLIDE_THEMES) {
        if (low.includes(th)) next.theme = th;
      }
      if (/add|new|more|extra|next|metric|quote|summary|新增|添加/.test(low) || !SLIDE_THEMES.some((th) => low.includes(th))) {
        const layout = /metric|kpi|number|数据|指标/.test(low) ? 'metrics'
          : /quote|引用/.test(low) ? 'quote'
            : /split|compare|对比/.test(low) ? 'split' : 'bullets';
        const newTitle = titleFromPrompt(inst, 'Key Takeaway');
        next.slides.push(normalizeSlide(
          layout === 'metrics'
            ? { layout: 'metrics', title: newTitle, metrics: [{ label: 'Target', value: '95%', delta: '+12%' }, { label: 'Velocity', value: '2.1×', delta: 'QoQ' }, { label: 'Adoption', value: '88%', delta: 'Active' }], notes: `Highlight these updated metrics for ${newTitle}.` }
            : layout === 'quote'
              ? { layout: 'quote', title: newTitle, quote: inst, attribution: file.name, notes: 'Pause on this guiding quote for alignment.' }
              : { layout: 'bullets', title: newTitle, bullets: [inst, 'Align DRI owners and milestones', 'Measure impact in next review'], notes: `Walk through the new slide covering ${newTitle}.` },
          next.slides.length
        ));
      }
      return { patch: { content: next }, summary: `Updated deck (${next.slides.length} slides, ${next.theme} theme).` };
    }

    if (file.type === 'webpage') {
      let html = cur.html || buildLocalWebpageHtml(file.name, inst, { skillId: skill?.id });
      const wantsSceneSwitch =
        (skill?.archetype && !html.includes(`data-archetype="${skill.archetype}"`)) ||
        /\b(switch|change|rebuild|turn into|make it|convert)\b.*\b(cosmos|sculpture|liquid\s*metal|terrain|topographic|aurora|shader|galaxy|simulator)\b|切换.*(3d|极光|地形|雕塑|粒子)/i.test(low);

      if (wantsSceneSwitch) {
        const targetArch = skill?.archetype || resolveWebpageArchetype({ prompt: inst });
        html = buildShowcaseWebpage({ title: file.name, prompt: inst, archetype: targetArch, skillId: skill?.id });
        return {
          patch: { content: normalizeContent('webpage', { html, sources: cur.sources }, file.name) },
          summary: `Switched live 3D WebGL scene to ${targetArch} archetype.`,
        };
      }

      let summary = `Applied live webpage update: ${inst.slice(0, 60)}.`;

      // Palette / theme / speed / particle 3D tuning while preserving live WebGL canvas
      if (/\b(light\s*mode|bright|white\s*theme)\b|浅色/.test(low)) {
        html = html.replace(/data-theme="dark"/, 'data-theme="light"');
        summary = 'Switched webpage theme to Light mode while keeping the 3D scene active.';
      } else if (/\b(dark\s*mode|obsidian|midnight)\b|暗色|深色/.test(low)) {
        html = html.replace(/data-theme="light"/, 'data-theme="dark"');
        summary = 'Switched webpage to obsidian Dark mode.';
      } else if (/\b(emerald|gold|amber|rose|pink|violet|cobalt|purple|green|cyberpunk|neon)\b|绿|金|紫|粉|蓝/.test(low)) {
        const pal = deriveWebpageTheme(inst, 'cosmos');
        const overrideStyle = `<style data-pi-edit="palette">:root{--accent:${pal.accent};--accent2:${pal.accent2};--glow:${pal.glow};}${CLOSE_STYLE}`;
        html = html.includes('</head>') ? html.replace('</head>', `${overrideStyle}\n</head>`) : html + overrideStyle;
        summary = `Updated live accent palette (${pal.accent}) across the page and 3D HUD.`;
      } else if (/\b(faster|boost|turbo|speed|slower|calm)\b|加速|减速|粒子/.test(low)) {
        const nextSpeed = /slower|calm|减速/.test(low) ? '0.45' : '1.85';
        html = html.replace(/var\s+speedScale\s*=\s*[\d.]+/, `var speedScale = ${nextSpeed}`);
        summary = `Tuned 3D WebGL animation velocity (${nextSpeed}×).`;
      } else if (/\b(pricing|tier|plan)\b|定价|价格/.test(low)) {
        const pricingSec = `<section class="section" style="max-width:1020px;margin:0 auto 72px;padding:0 24px"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px"><div class="glass-card card" style="background:var(--surface,rgba(15,20,34,.7));backdrop-filter:blur(20px);border-radius:22px;padding:26px;box-shadow:inset 0 0 0 1px var(--rim,rgba(255,255,255,.12))"><div style="font-size:12px;color:var(--accent,#38bdf8);font-weight:600">STARTER</div><div style="font-size:34px;font-weight:700;margin:8px 0">$0</div><p style="margin:0;color:var(--muted,#a1a1aa);font-size:14px">Interactive previews, core workspace, and instant HTML export.</p></div><div class="glass-card card" style="background:var(--surface,rgba(15,20,34,.8));backdrop-filter:blur(20px);border-radius:22px;padding:26px;box-shadow:inset 0 0 0 1.5px var(--accent,#38bdf8)"><div style="font-size:12px;color:var(--accent,#38bdf8);font-weight:600">PRO · POPULAR</div><div style="font-size:34px;font-weight:700;margin:8px 0">$24<span style="font-size:14px;font-weight:400">/mo</span></div><p style="margin:0;color:var(--muted,#a1a1aa);font-size:14px">Unlimited 3D WebGL skills, custom domains, and live DeepSeek streaming.</p></div><div class="glass-card card" style="background:var(--surface,rgba(15,20,34,.7));backdrop-filter:blur(20px);border-radius:22px;padding:26px;box-shadow:inset 0 0 0 1px var(--rim,rgba(255,255,255,.12))"><div style="font-size:12px;color:var(--accent,#38bdf8);font-weight:600">ENTERPRISE</div><div style="font-size:34px;font-weight:700;margin:8px 0">Custom</div><p style="margin:0;color:var(--muted,#a1a1aa);font-size:14px">Dedicated GPU models, SSO governance, and private org skill catalogs.</p></div></div></section>`;
        html = html.includes('</main>') ? html.replace('</main>', `${pricingSec}\n</main>`) : html.replace('</body>', `${pricingSec}\n</body>`);
        summary = 'Added 3-tier translucent glass pricing section above the footer.';
      } else if (/\b(faq|question)\b|常见问题/.test(low)) {
        const faqSec = `<section class="section" style="max-width:820px;margin:0 auto 72px;padding:0 24px"><div class="glass-card card" style="background:var(--surface,rgba(15,20,34,.7));backdrop-filter:blur(20px);border-radius:24px;padding:28px;box-shadow:inset 0 0 0 1px var(--rim,rgba(255,255,255,.12))"><h2 style="margin:0 0 16px;font-size:24px;letter-spacing:-0.02em">Frequently Asked Questions</h2><details open style="margin-bottom:12px"><summary style="cursor:pointer;font-weight:600">Does the 3D WebGL scene work offline?</summary><p style="color:var(--muted,#a1a1aa);margin:8px 0 0;font-size:14px">Yes — Three.js r128 powers hardware-accelerated WebGL2 online, with an embedded zero-dependency Canvas 3D fallback offline.</p></details><details><summary style="cursor:pointer;font-weight:600">Can I export and host this page anywhere?</summary><p style="color:var(--muted,#a1a1aa);margin:8px 0 0;font-size:14px">Click Export .html anytime to download a single self-contained file ready for immediate deployment.</p></details></div></section>`;
        html = html.includes('</main>') ? html.replace('</main>', `${faqSec}\n</main>`) : html.replace('</body>', `${faqSec}\n</body>`);
        summary = 'Added interactive glass FAQ accordion section.';
      } else {
        const banner = `<section class="section" style="max-width:960px;margin:0 auto 56px;padding:0 24px"><div class="glass-card card" style="background:var(--surface,rgba(15,20,34,.7));backdrop-filter:blur(22px);border-radius:24px;padding:28px;box-shadow:0 18px 46px rgba(0,0,0,0.22),inset 0 0 0 1px var(--rim,rgba(255,255,255,.12))"><h2 style="margin:0 0 8px;letter-spacing:-0.02em">${escHtml(titleFromPrompt(inst, 'Highlight'))}</h2><p style="margin:0;color:var(--muted,#a1a1aa);line-height:1.6">${escHtml(inst)}</p></div></section>`;
        html = html.includes('</main>') ? html.replace('</main>', `${banner}\n</main>`) : (html.includes('</body>') ? html.replace('</body>', `${banner}\n</body>`) : html + banner);
      }

      return { patch: { content: normalizeContent('webpage', { html, sources: cur.sources }, file.name) }, summary };
    }

    if (file.type === 'sheets' || file.type === 'table') {
      const cells = { ...(cur.cells || {}) };
      let maxRow = 1;
      for (const ref of Object.keys(cells)) {
        const m = /^([A-Z]+)(\d+)$/.exec(ref);
        if (m) maxRow = Math.max(maxRow, Number(m[2]));
      }
      const nextRow = maxRow + 1;
      if (/total|sum|average|avg|汇总|合计|平均/.test(low)) {
        cells[`A${nextRow}`] = /average|avg|平均/.test(low) ? 'Average' : 'Total';
        const fn = /average|avg|平均/.test(low) ? 'AVERAGE' : 'SUM';
        cells[`B${nextRow}`] = `=${fn}(B2:B${maxRow})`;
        cells[`C${nextRow}`] = `=${fn}(C2:C${maxRow})`;
      } else {
        cells[`A${nextRow}`] = titleFromPrompt(inst, 'New item');
        cells[`B${nextRow}`] = '45000';
        cells[`C${nextRow}`] = '42800';
        cells[`D${nextRow}`] = `=C${nextRow}-B${nextRow}`;
        cells[`E${nextRow}`] = `=ROUND(D${nextRow}/B${nextRow}*100,1)`;
      }
      const nextTabs = Array.isArray(cur.sheets) && cur.sheets.length
        ? cur.sheets.map((tb, i) => (i === 0 ? { ...tb, cells } : tb))
        : undefined;
      return { patch: { content: normalizeSheetContent({ cells, rows: cur.rows, cols: cur.cols, sheets: nextTabs, sources: cur.sources }) }, summary: `Added row ${nextRow} with live formulas.` };
    }

    if (file.type === 'whiteboard' || file.type === 'diagram') {
      const existing = [...(cur.notes || [])];
      const baseY = existing.length ? Math.max(...existing.map((n) => Number(n.y) || 0)) + 200 : 70;
      const topic = file.name || titleFromPrompt(inst, 'Brainstorm');
      const additions = /brainstorm|idea|cluster|脑暴|灵感|头脑风暴/.test(low)
        ? [
            { text: `Opportunity: streamline ${topic}`, color: 'yellow', x: 60, y: baseY },
            { text: 'User insight: reduce friction in first 60 seconds', color: 'blue', x: 360, y: baseY },
            { text: 'Quick win: ship measurable pilot this sprint', color: 'green', x: 660, y: baseY },
            { text: 'Open risk: validate edge cases before launch', color: 'pink', x: 360, y: baseY + 180 },
          ]
        : [
            { text: inst, color: 'yellow', x: 60, y: baseY },
            { text: `Next step for: ${inst.slice(0, 56)}`, color: 'green', x: 360, y: baseY },
          ];
      const notes = normalizeNotes([...existing, ...additions]);
      return { patch: { content: { notes, sources: cur.sources } }, summary: `Added ${additions.length} sticky notes.` };
    }

    // Document: canvas, paper, notes
    let html = cur.html || markdownToDocHtml(cur.body || '');
    const targetText = selection ? String(selection).trim() : '';
    let replacement = '';
    if (targetText) {
      if (/shorten|concise|brief|精简|缩短/.test(low)) {
        const words = targetText.split(/\s+/);
        replacement = words.length > 12 ? words.slice(0, Math.max(6, Math.ceil(words.length * 0.55))).join(' ').replace(/[,;:\s]+$/, '') + '.' : targetText;
      } else if (/expand|detail|elaborate|扩展|展开/.test(low)) {
        replacement = `${targetText} Specifically, this aligns DRI ownership, quantified KPIs, and weekly review checkpoints so execution stays crisp.`;
      } else {
        replacement = targetText.charAt(0).toUpperCase() + targetText.slice(1).replace(/\s+/g, ' ').trim();
        if (!/[.!?。！？]$/.test(replacement)) replacement += '.';
      }
      const escSel = escHtml(targetText);
      const escRep = escHtml(replacement);
      if (html.includes(escSel)) html = html.replace(escSel, escRep);
      else if (html.includes(targetText)) html = html.replace(targetText, escRep);
      else html += `\n<p>${escRep}</p>`;
    } else if (/shorten|concise|brief|精简|缩短/.test(low)) {
      const plain = stripHtml(html).split(/\n+/).filter(Boolean).slice(0, 4);
      html = plain.map((p, i) => (i === 0 ? `<h2>${escHtml(p)}</h2>` : `<p>${escHtml(p.slice(0, 160))}</p>`)).join('\n');
    } else if (/bullet|list|要点|列表/.test(low)) {
      const lines = stripHtml(html).split(/[.!?\n]+/).map((s) => s.trim()).filter(Boolean).slice(0, 6);
      html += `\n<h3>Key Takeaways</h3>\n<ul>${lines.map((l) => `<li>${escHtml(l)}</li>`).join('')}</ul>`;
    } else {
      const heading = /expand|detail|扩展|展开/.test(low) ? 'Expanded Details' : titleFromPrompt(inst, 'AI Revision');
      html += `\n<h3>${escHtml(heading)}</h3>\n<p>${escHtml(inst)}</p>`;
    }
    return {
      patch: { content: normalizeContent(file.type, { html, sources: cur.sources }, file.name) },
      summary: `Updated ${file.name}.`,
      replacement,
    };
  }

  /* ==========================================================================
   * 15. High-Level Product Entrypoints
   * ========================================================================== */

  function generateArtifact(opts = {}) {
    const prompt = String(opts.prompt || '').trim();
    const targetType = inferArtifactType(prompt, opts.type || opts.template?.[1]);
    const sources = Array.isArray(opts.sources) ? [...opts.sources] : [];
    const templateTitle = Array.isArray(opts.template) ? opts.template[0] : (opts.template?.title || '');
    const title = templateTitle || titleFromPrompt(prompt, targetType);

    if (isConfigured()) {
      const enrichedPrompt = templateTitle
        ? `Create a ${targetType} titled "${templateTitle}". Brief: ${prompt || templateTitle}`
        : prompt || `Create a ${targetType}`;
      const toolName = toolNameForType(targetType);
      const runHandle = run({
        mode: 'create',
        targetType,
        prompt: enrichedPrompt,
        sources,
        tools: ['search_workspace', 'read_workspace_file', 'read_meeting', toolName],
        signal: opts.signal,
        onEvent: opts.onEvent,
        extraFileProps: opts.extraFileProps,
      });

      const wrapped = runHandle.then((res) => ({
        file: res.file,
        text: res.text,
        reasoning: res.reasoning,
        sources: res.sources,
        mode: 'live',
        error: res.error,
        aborted: res.aborted,
      }));
      wrapped.runId = runHandle.runId;
      wrapped.abort = runHandle.abort;
      wrapped.steer = runHandle.steer;
      wrapped.promise = wrapped;
      return wrapped;
    }

    // Local fallback with authentic Pi lifecycle events
    const runId = uid('local');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : { signal: { aborted: false, addEventListener() {}, removeEventListener() {} }, abort() { this.signal.aborted = true; } };
    if (opts.signal) {
      if (opts.signal.aborted) controller.abort();
      else opts.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
    const emit = (ev) => emitEvent(opts.onEvent, ev);

    const handle = makeControllablePromise(runId, controller, () => {}, async () => {
      const toolName = toolNameForType(targetType);
      const tool = toolRegistry.get(toolName);
      const label = tool?.label || `Creating ${targetType}…`;
      const delay = opts.instant ? 0 : 120;

      emit({ type: 'agent_start', runId, mode: 'create', targetType, model: 'local' });
      emit({ type: 'turn_start', runId, turn: 1 });
      try {
        await sleep(delay, controller.signal);
        const toolCallId = uid('call');
        emit({ type: 'tool_execution_start', runId, turn: 1, toolCallId, tool: toolName, label, args: { title } });
        await sleep(delay, controller.signal);

        const content = buildLocalArtifactContent(targetType, title, prompt, sources);
        const file = getAdapter().createFile(targetType, title, content, opts.extraFileProps || {});

        emit({ type: 'tool_execution_end', runId, turn: 1, toolCallId, tool: toolName, label, result: JSON.stringify({ ok: true, id: file.id }), artifact: file, isError: false });
        emit({ type: 'turn_end', runId, turn: 1, toolResults: [{ toolCallId, tool: toolName }] });
        const out = { file, text: `Created ${file.name}`, reasoning: '', sources, mode: 'local', error: null, aborted: false };
        emit({ type: 'agent_end', runId, ...out, artifact: file });
        return out;
      } catch (err) {
        const aborted = err?.name === 'AbortError' || controller.signal.aborted;
        const out = { file: null, text: '', reasoning: '', sources, mode: 'local', error: aborted ? null : String(err?.message || err), aborted };
        emit({ type: 'agent_end', runId, ...out, artifact: null });
        return out;
      }
    });
    activeRunHandle = handle;
    handle.finally(() => { if (activeRunHandle === handle) activeRunHandle = null; });
    return handle;
  }

  function askWorkspace(opts = {}) {
    const question = String(opts.question || '').trim();
    const sources = Array.isArray(opts.sources) ? [...opts.sources] : [];
    const history = Array.isArray(opts.history) ? opts.history : [];

    if (isConfigured()) {
      const runHandle = run({
        mode: 'ask',
        prompt: question,
        history,
        sources,
        tools: [
          'search_workspace', 'read_workspace_file', 'read_meeting',
          'create_document', 'create_slides', 'create_webpage', 'create_sheet', 'create_whiteboard',
        ],
        signal: opts.signal,
        onEvent: opts.onEvent,
      });

      const wrapped = runHandle.then((res) => ({
        answer: res.text || (res.file ? `Created ${res.file.name}.` : ''),
        reasoning: res.reasoning || '',
        sources: res.sources || [],
        createdFile: res.file || null,
        mode: 'live',
        error: res.error,
        aborted: res.aborted,
      }));
      wrapped.runId = runHandle.runId;
      wrapped.abort = runHandle.abort;
      wrapped.steer = runHandle.steer;
      wrapped.promise = wrapped;
      return wrapped;
    }

    // Local fallback using the exact same workspace search index
    const runId = uid('local');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : { signal: { aborted: false, addEventListener() {}, removeEventListener() {} }, abort() { this.signal.aborted = true; } };
    if (opts.signal) {
      if (opts.signal.aborted) controller.abort();
      else opts.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
    const emit = (ev) => emitEvent(opts.onEvent, ev);

    const handle = makeControllablePromise(runId, controller, () => {}, async () => {
      const delay = opts.instant ? 0 : 100;
      emit({ type: 'agent_start', runId, mode: 'ask', targetType: null, model: 'local' });
      emit({ type: 'turn_start', runId, turn: 1 });
      try {
        const toolCallId = uid('call');
        emit({ type: 'tool_execution_start', runId, turn: 1, toolCallId, tool: 'search_workspace', label: 'Searching workspace…', args: { query: question } });
        await sleep(delay, controller.signal);

        const hits = searchWorkspaceItems(question, 4);
        const mergedSources = [...sources];
        hits.forEach((h) => {
          if (!mergedSources.some((s) => s.title === h.title && s.href === h.href)) {
            mergedSources.push({ title: h.title, type: h.type, href: h.href, excerpt: h.excerpt });
          }
        });

        emit({ type: 'tool_execution_end', runId, turn: 1, toolCallId, tool: 'search_workspace', label: 'Searching workspace…', result: JSON.stringify(hits), artifact: null, isError: false });

        const answer = mergedSources.length
          ? `Here is what I found in your workspace for "${question}":\n\n` +
            mergedSources.slice(0, 3).map((s) => `• ${s.title}: ${s.excerpt || 'Matched in workspace.'}`).join('\n')
          : `No direct workspace matches found for "${question}". Try searching by file title, meeting name, or add your DeepSeek API key in Settings for deep reasoning.`;

        emit({ type: 'message_start', runId, turn: 1, role: 'assistant' });
        emit({ type: 'message_update', runId, turn: 1, text: answer, reasoning: '', delta: answer, reasoningDelta: '' });
        emit({ type: 'message_end', runId, turn: 1, text: answer, reasoning: '', toolCalls: [] });
        emit({ type: 'turn_end', runId, turn: 1, toolResults: [{ toolCallId, tool: 'search_workspace' }] });

        const out = { answer, reasoning: '', sources: mergedSources, createdFile: null, mode: 'local', error: null, aborted: false };
        emit({ type: 'agent_end', runId, text: answer, reasoning: '', sources: mergedSources, artifact: null, file: null, patch: null, error: null, aborted: false, mode: 'local' });
        return out;
      } catch (err) {
        const aborted = err?.name === 'AbortError' || controller.signal.aborted;
        const out = { answer: '', reasoning: '', sources, createdFile: null, mode: 'local', error: aborted ? null : String(err?.message || err), aborted };
        emit({ type: 'agent_end', runId, text: '', reasoning: '', sources, artifact: null, file: null, patch: null, error: out.error, aborted, mode: 'local' });
        return out;
      }
    });
    activeRunHandle = handle;
    handle.finally(() => { if (activeRunHandle === handle) activeRunHandle = null; });
    return handle;
  }

  function editFile(opts = {}) {
    const file = opts.file;
    const instruction = String(opts.instruction || '').trim();
    const selection = String(opts.selection || '').trim();
    const autoApply = opts.apply !== false;

    if (!file) {
      return Promise.resolve({ patch: null, summary: '', file: null, mode: isConfigured() ? 'live' : 'local', error: 'No file provided', aborted: false });
    }

    if (isConfigured()) {
      const runHandle = run({
        mode: 'edit',
        targetType: file.type,
        prompt: instruction,
        activeFile: file,
        selection,
        autoApply,
        tools: ['edit_active_file', 'search_workspace', 'read_workspace_file'],
        signal: opts.signal,
        onEvent: opts.onEvent,
      });

      const wrapped = runHandle.then((res) => ({
        patch: res.patch,
        summary: res.summary || res.text || 'Updated file',
        replacement: res.replacement || '',
        file: res.file || (res.patch ? { ...file, ...res.patch } : file),
        mode: 'live',
        error: res.error,
        aborted: res.aborted,
      }));
      wrapped.runId = runHandle.runId;
      wrapped.abort = runHandle.abort;
      wrapped.steer = runHandle.steer;
      wrapped.promise = wrapped;
      return wrapped;
    }

    // Local fallback edit
    const runId = uid('local');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : { signal: { aborted: false, addEventListener() {}, removeEventListener() {} }, abort() { this.signal.aborted = true; } };
    if (opts.signal) {
      if (opts.signal.aborted) controller.abort();
      else opts.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
    const emit = (ev) => emitEvent(opts.onEvent, ev);

    const handle = makeControllablePromise(runId, controller, () => {}, async () => {
      const delay = opts.instant ? 0 : 100;
      emit({ type: 'agent_start', runId, mode: 'edit', targetType: file.type, model: 'local' });
      emit({ type: 'turn_start', runId, turn: 1 });
      try {
        const toolCallId = uid('call');
        emit({ type: 'tool_execution_start', runId, turn: 1, toolCallId, tool: 'edit_active_file', label: 'Updating file…', args: { instruction } });
        await sleep(delay, controller.signal);

        const { patch, summary, replacement = '' } = applyLocalEdit(file, instruction, selection);
        let updatedFile = { ...file, ...patch };
        if (autoApply) {
          const saved = getAdapter().updateFile(file.id, patch);
          if (saved) updatedFile = saved;
        }

        emit({ type: 'tool_execution_end', runId, turn: 1, toolCallId, tool: 'edit_active_file', label: 'Updating file…', result: JSON.stringify({ ok: true, summary }), artifact: { patch, summary, replacement, file: updatedFile }, isError: false });
        emit({ type: 'turn_end', runId, turn: 1, toolResults: [{ toolCallId, tool: 'edit_active_file' }] });

        const out = { patch, summary, replacement, file: updatedFile, mode: 'local', error: null, aborted: false };
        emit({ type: 'agent_end', runId, text: summary, reasoning: '', sources: [], artifact: patch, file: updatedFile, patch, error: null, aborted: false, mode: 'local' });
        return out;
      } catch (err) {
        const aborted = err?.name === 'AbortError' || controller.signal.aborted;
        const out = { patch: null, summary: '', file, mode: 'local', error: aborted ? null : String(err?.message || err), aborted };
        emit({ type: 'agent_end', runId, text: '', reasoning: '', sources: [], artifact: null, file: null, patch: null, error: out.error, aborted, mode: 'local' });
        return out;
      }
    });
    activeRunHandle = handle;
    handle.finally(() => { if (activeRunHandle === handle) activeRunHandle = null; });
    return handle;
  }

  function meetingFollowUp(opts = {}) {
    const meeting = opts.meeting;
    const targetType = opts.type || 'canvas';
    if (!meeting) {
      return Promise.resolve({ file: null, text: '', mode: isConfigured() ? 'live' : 'local', error: 'No meeting provided', aborted: false });
    }
    const hydrated = getAdapter().readMeeting(meeting.id) || meeting;
    const summary = summarizeMeeting(hydrated);
    const asset = opts.assetIndex !== undefined && Array.isArray(hydrated.assets) ? hydrated.assets[opts.assetIndex] : null;
    const source = {
      title: asset ? `${hydrated.title} · ${asset[1]}` : hydrated.title,
      type: 'video',
      href: `#/meeting/${hydrated.id}` + (opts.assetIndex !== undefined ? `/${opts.assetIndex}` : ''),
      excerpt: summary,
    };
    const suffix = targetType === 'sheets' ? 'Action Items' : targetType === 'slides' ? 'Recap Deck' : 'Follow-up';
    const followTitle = `${hydrated.title} · ${suffix}`;
    const prompt = `Create a ${targetType} titled "${followTitle}" from the meeting "${hydrated.title}" (${hydrated.date || ''}, host: ${hydrated.host || ''}). Capture key decisions, owners, and concrete next steps based on:\n${summary}`;

    if (isConfigured()) {
      const toolName = toolNameForType(targetType);
      const runHandle = run({
        mode: 'meeting',
        targetType,
        prompt,
        sources: [source],
        tools: [toolName, 'read_meeting', 'search_workspace'],
        extraFileProps: { meetingId: hydrated.id },
        signal: opts.signal,
        onEvent: opts.onEvent,
      });

      const wrapped = runHandle.then((res) => ({
        file: res.file,
        text: res.text,
        mode: 'live',
        error: res.error,
        aborted: res.aborted,
      }));
      wrapped.runId = runHandle.runId;
      wrapped.abort = runHandle.abort;
      wrapped.steer = runHandle.steer;
      wrapped.promise = wrapped;
      return wrapped;
    }

    // Rich local meeting follow-up
    const runId = uid('local');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : { signal: { aborted: false, addEventListener() {}, removeEventListener() {} }, abort() { this.signal.aborted = true; } };
    if (opts.signal) {
      if (opts.signal.aborted) controller.abort();
      else opts.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
    const emit = (ev) => emitEvent(opts.onEvent, ev);

    const handle = makeControllablePromise(runId, controller, () => {}, async () => {
      const toolName = toolNameForType(targetType);
      const tool = toolRegistry.get(toolName);
      const label = tool?.label || `Creating ${targetType}…`;
      const delay = opts.instant ? 0 : 120;

      emit({ type: 'agent_start', runId, mode: 'meeting', targetType, model: 'local' });
      emit({ type: 'turn_start', runId, turn: 1 });
      try {
        const toolCallId = uid('call');
        emit({ type: 'tool_execution_start', runId, turn: 1, toolCallId, tool: toolName, label, args: { title: followTitle } });
        await sleep(delay, controller.signal);

        const notesList = Array.isArray(hydrated.notes) && hydrated.notes.length
          ? hydrated.notes
          : summary.split(/\n+/).filter(Boolean);

        let content;
        if (targetType === 'sheets' || targetType === 'table') {
          const cells = { A1: 'Action Item', B1: 'Owner', C1: 'Priority', D1: 'Effort (hrs)', E1: 'Status' };
          notesList.forEach((line, i) => {
            const r = i + 2;
            cells[`A${r}`] = line;
            cells[`B${r}`] = i === 0 ? (hydrated.host || 'S. Bixing') : 'Team';
            cells[`C${r}`] = i === 0 ? 'P0' : 'P1';
            cells[`D${r}`] = String((i + 1) * 4);
            cells[`E${r}`] = 'To do';
          });
          const totRow = notesList.length + 2;
          cells[`A${totRow}`] = 'Total Effort';
          cells[`D${totRow}`] = `=SUM(D2:D${totRow - 1})`;
          cells[`E${totRow}`] = `=COUNTIF(E2:E${totRow - 1},"To do")`;
          content = normalizeSheetContent({ cells, sources: [source] });
        } else if (targetType === 'slides') {
          content = {
            theme: 'ocean',
            slides: [
              normalizeSlide({ layout: 'cover', title: hydrated.title, subtitle: `${hydrated.date || ''} · Host: ${hydrated.host || ''}` }, 0),
              normalizeSlide({ layout: 'bullets', title: 'Key Decisions', bullets: notesList.slice(0, 4) }, 1),
              normalizeSlide({ layout: 'metrics', title: 'Session Snapshot', metrics: [{ label: 'Action Items', value: String(notesList.length), delta: 'Tracked' }, { label: 'Assets', value: String((hydrated.assets || []).length), delta: 'Linked' }, { label: 'Owner', value: hydrated.host || 'Team', delta: 'Host' }] }, 2),
              normalizeSlide({ layout: 'split', title: 'Follow-up Plan', left: { heading: 'Immediate', bullets: notesList.slice(0, 2) }, right: { heading: 'Next Check-in', bullets: ['Confirm owners', 'Share updated brief'] } }, 3),
              normalizeSlide({ layout: 'quote', title: 'Meeting Highlight', quote: notesList[0] || summary, attribution: `${hydrated.title} · ${hydrated.date || ''}` }, 4),
            ],
            sources: [source],
          };
        } else if (targetType === 'webpage') {
          content = normalizeContent('webpage', { html: buildLocalWebpageHtml(followTitle, summary), sources: [source] }, followTitle);
        } else if (targetType === 'whiteboard' || targetType === 'diagram') {
          content = {
            notes: normalizeNotes(notesList.map((n, i) => ({ text: n, color: BOARD_COLORS[i % BOARD_COLORS.length] }))),
            sources: [source],
          };
        } else {
          const html = [
            `<h2>Meeting Summary</h2>`,
            `<p><strong>${escHtml(hydrated.title)}</strong> · ${escHtml(hydrated.date || '')} · Hosted by ${escHtml(hydrated.host || 'Team')}</p>`,
            `<h2>Decisions &amp; Key Points</h2>`,
            `<ul>${notesList.map((n) => `<li>${escHtml(n)}</li>`).join('')}</ul>`,
            `<h2>Next Steps</h2>`,
            `<ol><li>Assign final owners for each action item above.</li><li>Follow up in the next weekly sync.</li></ol>`,
          ].join('\n');
          content = normalizeContent(targetType, { html, sources: [source] }, followTitle);
        }

        const file = getAdapter().createFile(targetType, followTitle, content, { meetingId: hydrated.id });
        emit({ type: 'tool_execution_end', runId, turn: 1, toolCallId, tool: toolName, label, result: JSON.stringify({ ok: true, id: file.id }), artifact: file, isError: false });
        emit({ type: 'turn_end', runId, turn: 1, toolResults: [{ toolCallId, tool: toolName }] });
        const out = { file, text: `Created ${file.name}`, mode: 'local', error: null, aborted: false };
        emit({ type: 'agent_end', runId, ...out, reasoning: '', sources: [source], artifact: file, patch: null });
        return out;
      } catch (err) {
        const aborted = err?.name === 'AbortError' || controller.signal.aborted;
        const out = { file: null, text: '', mode: 'local', error: aborted ? null : String(err?.message || err), aborted };
        emit({ type: 'agent_end', runId, ...out, reasoning: '', sources: [source], artifact: null, patch: null });
        return out;
      }
    });
    activeRunHandle = handle;
    handle.finally(() => { if (activeRunHandle === handle) activeRunHandle = null; });
    return handle;
  }

  /* ==========================================================================
   * 16. Real-Time Conversational & Document Streaming Engine
   *     (streamAsk, streamCreate, streamEdit — Live DeepSeek + Rich Offline)
   * ========================================================================== */

  const TOOL_STEP_META = Object.freeze({
    search_workspace: { label: 'Searching workspace files', icon: 'magnifyingglass' },
    read_workspace_file: { label: 'Reading workspace file', icon: 'doc.text.magnifyingglass' },
    read_meeting: { label: 'Reading meeting notes', icon: 'video' },
    create_document: { label: 'Drafting document sections', icon: 'doc.richtext' },
    create_slides: { label: 'Composing Keynote slides', icon: 'rectangle.split.2x1' },
    create_webpage: { label: 'Generating interactive HTML', icon: 'chevron.left.forwardslash.chevron.right' },
    create_sheet: { label: 'Calculating sheet formulas', icon: 'function' },
    create_whiteboard: { label: 'Mapping whiteboard notes', icon: 'scribble.variable' },
    edit_active_file: { label: 'Applying live edits', icon: 'wand.and.stars' },
  });

  const VOID_HTML_TAGS = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
  ]);

  function stepMetaForTool(toolName) {
    return TOOL_STEP_META[toolName] || { label: `Running ${toolName}`, icon: 'sparkles' };
  }

  function stepMetaForDocType(docType) {
    if (docType === 'slides') return { label: 'Composing Keynote slides', icon: 'rectangle.split.2x1' };
    if (docType === 'sheets' || docType === 'table') return { label: 'Calculating sheet formulas', icon: 'function' };
    if (docType === 'webpage') return { label: 'Generating interactive HTML', icon: 'chevron.left.forwardslash.chevron.right' };
    if (docType === 'whiteboard' || docType === 'diagram') return { label: 'Mapping whiteboard notes', icon: 'scribble.variable' };
    if (docType === 'paper') return { label: 'Drafting Paper sections', icon: 'doc.richtext' };
    return { label: 'Drafting Canvas sections', icon: 'doc.richtext' };
  }

  function summarizeToolStepDetail(toolName, execRes, args) {
    if (execRes?.isError) return 'Fallback handled';
    if (toolName === 'search_workspace') {
      const count = Array.isArray(execRes?.sources) ? execRes.sources.length : 0;
      return count ? `${count} ${count === 1 ? 'source' : 'sources'}` : 'Checked workspace';
    }
    if (toolName === 'read_workspace_file' || toolName === 'read_meeting') {
      return args?.id ? `Loaded ${args.id}` : 'Loaded context';
    }
    if (toolName === 'create_slides') {
      const n = execRes?.artifact?.content?.slides?.length || args?.slides?.length || 0;
      return n ? `${n} slides` : 'Deck ready';
    }
    if (toolName === 'create_sheet') {
      const c = execRes?.artifact?.content?.cells ? Object.keys(execRes.artifact.content.cells).length : 0;
      return c ? `${c} cells` : 'Formulas calculated';
    }
    if (toolName === 'create_whiteboard') {
      const n = execRes?.artifact?.content?.notes?.length || args?.notes?.length || 0;
      return n ? `${n} notes` : 'Board mapped';
    }
    if (toolName === 'edit_active_file') {
      return execRes?.artifact?.summary || args?.summary || 'Updated';
    }
    return 'Complete';
  }

  function createLinkedController(externalSignal) {
    const controller = typeof AbortController !== 'undefined'
      ? new AbortController()
      : { signal: { aborted: false, addEventListener() {}, removeEventListener() {} }, abort() { this.signal.aborted = true; } };
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
    return controller;
  }

  function checkAborted(signal) {
    if (signal?.aborted) {
      const err = new Error('Aborted');
      err.name = 'AbortError';
      throw err;
    }
  }

  // Split text into atomic visible units (preserving HTML entities like &amp;)
  function splitTextIntoAtomicUnits(text) {
    const units = [];
    const re = /&[a-zA-Z0-9#]+;|[\s\S]/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      units.push(m[0]);
    }
    return units;
  }

  // Tokenize sanitized HTML into balanced tag & text-unit tokens
  function tokenizeHtmlForStream(html) {
    const clean = sanitizeDocHtml(html);
    const tokens = [];
    const tagRe = /<!--[\s\S]*?-->|<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^<>]*)?\/?>/g;
    let lastIdx = 0;
    let match;
    let totalChars = 0;

    while ((match = tagRe.exec(clean)) !== null) {
      if (match.index > lastIdx) {
        const units = splitTextIntoAtomicUnits(clean.slice(lastIdx, match.index));
        if (units.length) {
          tokens.push({ kind: 'text', units });
          totalChars += units.length;
        }
      }
      const raw = match[0];
      if (raw.startsWith('<!--')) {
        tokens.push({ kind: 'comment', raw });
      } else if (raw.startsWith('</')) {
        const tag = raw.slice(2, -1).trim().toLowerCase();
        tokens.push({ kind: 'close', tag, raw });
      } else {
        const tagMatch = /^<([a-zA-Z][a-zA-Z0-9-]*)/.exec(raw);
        const tag = tagMatch ? tagMatch[1].toLowerCase() : '';
        const isSelfClose = raw.endsWith('/>') || VOID_HTML_TAGS.has(tag);
        tokens.push({ kind: isSelfClose ? 'void' : 'open', tag, raw });
      }
      lastIdx = tagRe.lastIndex;
    }

    if (lastIdx < clean.length) {
      const units = splitTextIntoAtomicUnits(clean.slice(lastIdx));
      if (units.length) {
        tokens.push({ kind: 'text', units });
        totalChars += units.length;
      }
    }

    return { tokens, totalChars };
  }

  // Build valid, tag-balanced HTML prefix up to `charBudget` visible chars.
  // Never emits dangling empty tags (e.g. empty <li></li>) or broken <h2 tags.
  function sliceBalancedHtml(tokenized, charBudget) {
    const { tokens, totalChars } = tokenized;
    if (charBudget >= totalChars) {
      const fullHtml = tokens.map((t) => (t.kind === 'text' ? t.units.join('') : t.raw)).join('');
      return { html: fullHtml, body: stripHtml(fullHtml), done: true };
    }
    let remaining = Math.max(0, charBudget);
    const out = [];
    const stack = [];
    const pendingOpens = [];

    const flushPendingOpens = () => {
      while (pendingOpens.length) {
        const tok = pendingOpens.shift();
        out.push(tok.raw);
        stack.push(tok.tag);
      }
    };

    for (const tok of tokens) {
      if (remaining <= 0) break;
      if (tok.kind === 'open') {
        pendingOpens.push(tok);
      } else if (tok.kind === 'void') {
        if (remaining > 0) {
          flushPendingOpens();
          out.push(tok.raw);
        }
      } else if (tok.kind === 'close') {
        if (pendingOpens.length && pendingOpens[pendingOpens.length - 1].tag === tok.tag) {
          pendingOpens.pop();
        } else {
          const idx = stack.lastIndexOf(tok.tag);
          if (idx >= 0) {
            while (stack.length > idx) {
              out.push(`</${stack.pop()}>`);
            }
          }
        }
      } else if (tok.kind === 'text') {
        const textLen = tok.units.length;
        const hasVisible = tok.units.some((u) => /\S/.test(u));
        if (hasVisible) flushPendingOpens();
        else if (!stack.length && pendingOpens.length) {
          // Whitespace between sibling tags before opening next block
          continue;
        }
        if (remaining >= textLen) {
          out.push(tok.units.join(''));
          remaining -= textLen;
        } else {
          out.push(tok.units.slice(0, remaining).join(''));
          remaining = 0;
          break;
        }
      }
    }

    // Close all currently open tags in strict LIFO order
    while (stack.length) {
      out.push(`</${stack.pop()}>`);
    }

    const html = out.join('');
    return { html, body: stripHtml(html), done: false };
  }

  // Safely sanitize and balance an incomplete raw HTML string streamed live from DeepSeek SSE
  function balancePartialLiveHtml(rawPartial) {
    let s = String(rawPartial ?? '');
    // Strip leading markdown code fence if present
    s = s.replace(/^```(?:html)?\s*/i, '').replace(/```\s*$/, '');
    // Trim any incomplete trailing HTML tag (<h2, </stron) or entity (&am)
    s = s.replace(/<[^>]*$/, '').replace(/&[a-zA-Z0-9#]*$/, '');
    if (!s.trim()) return '';
    // If model streamed plain markdown rather than HTML tags, convert safely
    if (!/<(h[1-6]|p|ul|ol|li|blockquote|div|section|strong|em)\b/i.test(s)) {
      return sanitizeDocHtml(markdownToDocHtml(s));
    }
    const tokenized = tokenizeHtmlForStream(s);
    return sliceBalancedHtml(tokenized, tokenized.totalChars + 1).html;
  }

  // Async token/chunk streamer with natural 18-24ms pacing and instant test bypass
  async function* streamTextChunks(text, { chunkSize = 5, delayMs = 20, instant = false, signal } = {}) {
    const str = String(text ?? '');
    if (!str) return;
    if (instant) {
      checkAborted(signal);
      yield { delta: str, full: str };
      return;
    }
    let idx = 0;
    let full = '';
    while (idx < str.length) {
      checkAborted(signal);
      // Prefer breaking gently near word boundaries for natural prose flow
      let end = Math.min(str.length, idx + chunkSize);
      if (end < str.length && /[A-Za-z0-9]/.test(str[end - 1]) && /[A-Za-z0-9]/.test(str[end])) {
        const nextSpace = str.indexOf(' ', end);
        if (nextSpace > end && nextSpace - idx <= chunkSize + 5) {
          end = nextSpace + 1;
        }
      }
      const delta = str.slice(idx, end);
      full += delta;
      idx = end;
      yield { delta, full };
      if (idx < str.length) {
        await sleep(delayMs, signal);
      }
    }
  }

  function buildContextualSuggestions(docType, title) {
    const t = String(title || 'this file').slice(0, 32);
    if (docType === 'slides') {
      return [
        'Add a KPI metrics slide',
        'Switch to midnight theme',
        'Add an executive summary slide',
      ];
    }
    if (docType === 'sheets' || docType === 'table') {
      return [
        'Add variance & status formulas',
        'Add Total and Average rows',
        'Add a Q3 forecast row',
      ];
    }
    if (docType === 'webpage') {
      return [
        'Add interactive pricing cards',
        'Enhance dark mode & hero glow',
        'Add an expandable FAQ section',
      ];
    }
    if (docType === 'whiteboard' || docType === 'diagram') {
      return [
        'Brainstorm 4 more ideas',
        'Add risks & mitigation notes',
        'Cluster next sprint actions',
      ];
    }
    return [
      'Make it more concise',
      `Add an action checklist for ${t}`,
      'Expand the executive takeaways',
    ];
  }

  function buildContextualReasoning(mode, prompt, docType, matchedSources = [], currentTitle = '') {
    const topic = titleFromPrompt(prompt, currentTitle || 'the request');
    const srcNames = matchedSources.slice(0, 3).map((s) => s.title).join(', ');
    if (mode === 'ask') {
      return [
        `Analyzing the question around “${topic}” to pinpoint relevant files, sheets, and meeting decisions.`,
        srcNames
          ? `Found direct matches in ${srcNames}; extracting concrete figures, owners, and action items.`
          : 'Scanning workspace index for related notes and preparing a concise, actionable answer.',
      ].join('\n');
    }
    if (mode === 'edit') {
      const targetName = currentTitle || docType || 'document';
      return [
        `Reviewing the current structure of “${targetName}” (${docType}) against the edit request.`,
        `Applying targeted updates for “${topic}” while preserving formatting, layout balance, and existing context.`,
      ].join('\n');
    }
    if (docType === 'slides') {
      const theme = chooseThemeForTopic(`${topic} ${prompt}`);
      return [
        `Planning a structured Keynote narrative for “${topic}” with the ${theme} visual palette.`,
        'Balancing 5 slide layouts (cover, strategic priorities, KPI metrics, split execution blueprint, and closing principle).',
      ].join('\n');
    }
    if (docType === 'sheets' || docType === 'table') {
      return [
        `Designing a structured spreadsheet model for “${topic}” with clean headers and realistic baseline figures.`,
        'Wiring live formulas (=SUM, =AVERAGE, =ROUND, =IF, variance arithmetic) so totals recalculate automatically.',
      ].join('\n');
    }
    if (docType === 'webpage') {
      return [
        `Architecting a self-contained responsive HTML5 studio page for “${topic}”.`,
        'Composing SF Pro typography, light/dark CSS tokens, interactive feature tabs, and live form feedback.',
      ].join('\n');
    }
    if (docType === 'whiteboard' || docType === 'diagram') {
      return [
        `Mapping spatial sticky-note clusters for “${topic}” across goals, insights, actions, and open risks.`,
        'Positioning color-coded cards cleanly across the Freeform canvas without overlap.',
      ].join('\n');
    }
    return [
      `Structuring a clear, scannable ${docType === 'paper' ? 'Paper memo' : 'Canvas brief'} for “${topic}”.`,
      srcNames
        ? `Incorporating context from ${srcNames} alongside executive takeaways and concrete next steps.`
        : 'Organizing overview, key objectives, highlighted callout, and sequenced next steps.',
    ].join('\n');
  }

  function buildRichLocalAnswer(prompt, matchedSources = [], history = []) {
    const q = String(prompt || '').trim();
    if (matchedSources.length) {
      const top = matchedSources[0];
      const bullets = matchedSources.slice(0, 4).map((s) => {
        const cleanExcerpt = String(s.excerpt || 'Matched in your workspace.').replace(/\s+/g, ' ').trim();
        return `- **${s.title}** — ${cleanExcerpt.slice(0, 220)}${cleanExcerpt.length > 220 ? '…' : ''}`;
      }).join('\n');
      const followNote = history.length
        ? '\n\nBuilding on our earlier context, let me know if you want to turn these findings into a Canvas brief, Keynote deck, or live tracking sheet.'
        : '\n\nWould you like me to draft a **Canvas brief**, **Keynote slides**, or a **Sheets tracker** from these sources?';
      return `Here is what I found across your Zoom Work workspace for **${titleFromPrompt(q, q)}** (starting with **${top.title}**):\n\n${bullets}${followNote}`;
    }
    return [
      `I checked your Zoom Work files and meetings for **${q}**, and didn't find a direct file match yet.`,
      '',
      '- Try referencing a specific project name (for example **New Product Launch Plan**, **Q1 2027 Roadmap Review**, **Marketing Budget FY27**, or **Zoom Work Weekly Sync**).',
      '- You can also ask me to **create a new Canvas, Slides deck, Sheet, or Webpage** on this topic right away.',
    ].join('\n');
  }

  function parseHeaderAndBody(raw, headerPrefix) {
    const str = String(raw || '').replace(/\r\n?/g, '\n');
    const sepMatch = /\n[ \t]*---+[ \t]*(?:\n|$)/.exec(str);
    const re = new RegExp(`^\\s*(?:\\*\\*)?${headerPrefix}(?:\\*\\*)?\\s*:\\s*(.+)`, 'im');
    if (sepMatch) {
      const head = str.slice(0, sepMatch.index);
      const body = str.slice(sepMatch.index + sepMatch[0].length);
      const m = re.exec(head);
      return { hasSep: true, headerVal: m ? m[1].replace(/\*\*$/g, '').trim() : '', body };
    }
    const m = re.exec(str);
    if (m && str.includes('\n')) {
      const lineEnd = str.indexOf('\n', m.index);
      const afterLine = lineEnd >= 0 ? str.slice(lineEnd + 1) : '';
      return { hasSep: false, headerVal: m[1].replace(/\*\*$/g, '').trim(), body: afterLine };
    }
    return { hasSep: false, headerVal: '', body: str };
  }

  // Progressive per-docType live document streamer (Canvas, Paper, Slides, Sheets, Webpage, Whiteboard)
  async function streamArtifactChunks(docType, title, rawContent, {
    mode = 'replace',
    signal,
    instant = false,
    onEvent,
    summary = '',
    suggestions,
    skipStart = false,
    onPartial,
  } = {}) {
    const emit = (ev) => emitEvent(onEvent, ev);
    const finalContent = normalizeContent(docType, rawContent, title);
    const resolvedSuggestions = Array.isArray(suggestions) && suggestions.length
      ? suggestions
      : buildContextualSuggestions(docType, title);
    const resolvedSummary = summary || `Ready: ${title}`;

    if (!skipStart) {
      emit({ type: 'doc_stream_start', docType, title });
      // Reveal title cleanly
      if (instant) {
        emit({ type: 'doc_title_delta', title });
      } else {
        const titleStep = Math.max(4, Math.ceil(title.length / 4));
        for (let i = titleStep; i <= title.length; i += titleStep) {
          checkAborted(signal);
          emit({ type: 'doc_title_delta', title: title.slice(0, i) });
          if (i < title.length) await sleep(18, signal);
        }
        if (title.length % titleStep !== 0) {
          emit({ type: 'doc_title_delta', title });
        }
      }
    }

    const reportChunk = (payload) => {
      if (typeof onPartial === 'function') onPartial(payload.content);
      emit({ type: 'doc_chunk', docType, mode, ...payload });
    };

    if (docType === 'slides') {
      const slides = finalContent.slides || [];
      const theme = finalContent.theme || 'studio';
      const builtSlides = [];
      const totalSlides = Math.max(1, slides.length);

      for (let i = 0; i < slides.length; i++) {
        checkAborted(signal);
        const target = slides[i];
        if (instant) {
          builtSlides.push(target);
          reportChunk({
            content: { theme, slides: builtSlides.map((s) => ({ ...s })), sources: finalContent.sources },
            progress: Number(((i + 1) / totalSlides).toFixed(3)),
            activeSlideIdx: i,
          });
          continue;
        }

        // Start empty shell for slide i
        const curSlide = { layout: target.layout, title: '', body: '' };
        if (target.kind) curSlide.kind = target.kind;
        if (target.notes) curSlide.notes = target.notes;
        if (target.subtitle) curSlide.subtitle = '';
        if (target.bullets) curSlide.bullets = [];
        if (target.metrics) curSlide.metrics = [];
        if (target.left) curSlide.left = { heading: '', body: '', bullets: [] };
        if (target.right) curSlide.right = { heading: '', body: '', bullets: [] };
        if (target.quote) curSlide.quote = '';
        if (target.attribution) curSlide.attribution = '';
        builtSlides.push(curSlide);

        const pushSlideFrame = (subProgress) => {
          const overall = (i + subProgress) / totalSlides;
          reportChunk({
            content: {
              theme,
              slides: builtSlides.map((s) => ({
                ...s,
                bullets: s.bullets ? [...s.bullets] : undefined,
                metrics: s.metrics ? s.metrics.map((m) => ({ ...m })) : undefined,
                left: s.left ? { ...s.left, bullets: [...(s.left.bullets || [])] } : undefined,
                right: s.right ? { ...s.right, bullets: [...(s.right.bullets || [])] } : undefined,
              })),
              sources: finalContent.sources,
            },
            progress: Number(Math.min(1, overall).toFixed(3)),
            activeSlideIdx: i,
          });
        };

        // Type slide title character-by-character
        const tStep = Math.max(3, Math.ceil(target.title.length / 5));
        for (let k = tStep; k <= target.title.length + tStep - 1; k += tStep) {
          checkAborted(signal);
          curSlide.title = target.title.slice(0, k);
          pushSlideFrame(0.25 * Math.min(1, k / Math.max(1, target.title.length)));
          await sleep(18, signal);
        }

        // Type layout-specific content
        if (target.layout === 'cover' && target.subtitle) {
          const sStep = Math.max(5, Math.ceil(target.subtitle.length / 6));
          for (let k = sStep; k <= target.subtitle.length + sStep - 1; k += sStep) {
            checkAborted(signal);
            curSlide.subtitle = target.subtitle.slice(0, k);
            curSlide.body = curSlide.subtitle;
            pushSlideFrame(0.3 + 0.7 * Math.min(1, k / Math.max(1, target.subtitle.length)));
            await sleep(18, signal);
          }
        } else if (target.bullets?.length) {
          for (let b = 0; b < target.bullets.length; b++) {
            const fullB = target.bullets[b];
            curSlide.bullets.push('');
            const bStep = Math.max(6, Math.ceil(fullB.length / 4));
            for (let k = bStep; k <= fullB.length + bStep - 1; k += bStep) {
              checkAborted(signal);
              curSlide.bullets[b] = fullB.slice(0, k);
              curSlide.body = curSlide.bullets.map((x) => '• ' + x).join('\n');
              pushSlideFrame(0.3 + 0.7 * ((b + Math.min(1, k / Math.max(1, fullB.length))) / target.bullets.length));
              await sleep(18, signal);
            }
          }
        } else if (target.metrics?.length) {
          if (target.subtitle) curSlide.subtitle = target.subtitle;
          for (let m = 0; m < target.metrics.length; m++) {
            checkAborted(signal);
            curSlide.metrics.push({ ...target.metrics[m] });
            curSlide.body = curSlide.metrics.map((x) => `${x.value} ${x.label}`).join(' · ');
            pushSlideFrame(0.35 + 0.65 * ((m + 1) / target.metrics.length));
            await sleep(36, signal);
          }
        } else if (target.layout === 'split') {
          if (target.left) {
            curSlide.left = { ...target.left, bullets: [...(target.left.bullets || [])] };
            pushSlideFrame(0.65);
            await sleep(32, signal);
          }
          if (target.right) {
            curSlide.right = { ...target.right, bullets: [...(target.right.bullets || [])] };
            curSlide.body = target.body;
            pushSlideFrame(0.95);
            await sleep(32, signal);
          }
        } else if (target.layout === 'quote' && target.quote) {
          const qStep = Math.max(6, Math.ceil(target.quote.length / 7));
          for (let k = qStep; k <= target.quote.length + qStep - 1; k += qStep) {
            checkAborted(signal);
            curSlide.quote = target.quote.slice(0, k);
            curSlide.body = curSlide.quote;
            pushSlideFrame(0.3 + 0.6 * Math.min(1, k / Math.max(1, target.quote.length)));
            await sleep(18, signal);
          }
          if (target.attribution) {
            curSlide.attribution = target.attribution;
            curSlide.body = target.body;
            pushSlideFrame(1);
          }
        }
        builtSlides[i] = target;
        pushSlideFrame(1);
      }
      if (!slides.length) {
        reportChunk({ content: finalContent, progress: 1, activeSlideIdx: 0 });
      }
    } else if (docType === 'sheets' || docType === 'table') {
      const targetCells = finalContent.cells || {};
      const entries = Object.entries(targetCells).sort((a, b) => {
        const ma = /^([A-Z]+)(\d+)$/.exec(a[0]);
        const mb = /^([A-Z]+)(\d+)$/.exec(b[0]);
        const ra = ma ? Number(ma[2]) : 999;
        const rb = mb ? Number(mb[2]) : 999;
        if (ra !== rb) return ra - rb;
        return (ma ? colToIndex(ma[1]) : 999) - (mb ? colToIndex(mb[1]) : 999);
      });

      const partialCells = {};
      const total = Math.max(1, entries.length);
      for (let i = 0; i < entries.length; i++) {
        checkAborted(signal);
        const [ref, val] = entries[i];
        partialCells[ref] = val;
        const shouldEmit = instant ? i === entries.length - 1 : true;
        if (shouldEmit) {
          const norm = normalizeSheetContent({
            cells: { ...partialCells },
            rows: finalContent.rows,
            cols: finalContent.cols,
            columns: finalContent.columns,
            sheets: i === entries.length - 1 ? finalContent.sheets : undefined,
            sources: finalContent.sources,
          });
          reportChunk({
            content: norm,
            evaluated: evalSheet(norm.cells),
            progress: Number(((i + 1) / total).toFixed(3)),
            activeCell: ref,
          });
          if (!instant && i < entries.length - 1) {
            await sleep(String(val).startsWith('=') ? 14 : 10, signal);
          }
        }
      }
      if (!entries.length) {
        reportChunk({ content: finalContent, evaluated: evalSheet(finalContent.cells || {}), progress: 1 });
      }
    } else if (docType === 'webpage') {
      const fullHtml = finalContent.html || '';
      if (instant) {
        reportChunk({ content: finalContent, progress: 1, previewReady: true });
      } else {
        const frames = Math.min(28, Math.max(12, Math.ceil(fullHtml.length / 450)));
        const step = Math.max(120, Math.ceil(fullHtml.length / frames));
        let frameIdx = 0;
        let lastPreviewAt = Date.now();
        const closeScriptRe = new RegExp(CLOSE_SCRIPT, 'gi');
        for (let pos = step; pos < fullHtml.length; pos += step) {
          checkAborted(signal);
          frameIdx++;
          const slice = fullHtml.slice(0, pos);
          const openScripts = (slice.match(/<script\b/gi) || []).length;
          const closedScripts = (slice.match(closeScriptRe) || []).length;
          const inScript = openScripts > closedScripts;
          const now = Date.now();
          const boundaryHit = /(<\/style>|<\/head>|<\/header>|<\/section>|<\/main>)/i.test(slice.slice(-step - 24));
          const previewReady = !inScript && (boundaryHit || (now - lastPreviewAt >= 300) || frameIdx % 6 === 0);
          if (previewReady) lastPreviewAt = now;
          reportChunk({
            content: { html: slice, body: stripHtml(slice).slice(0, 1200), sources: finalContent.sources },
            progress: Number(Math.min(0.98, pos / Math.max(1, fullHtml.length)).toFixed(3)),
            previewReady,
          });
          await sleep(18, signal);
        }
        reportChunk({ content: finalContent, progress: 1, previewReady: true });
      }
    } else if (docType === 'whiteboard' || docType === 'diagram') {
      const notes = finalContent.notes || [];
      const builtNotes = [];
      const total = Math.max(1, notes.length);
      for (let i = 0; i < notes.length; i++) {
        checkAborted(signal);
        const target = notes[i];
        if (instant) {
          builtNotes.push(target);
          reportChunk({
            content: { notes: builtNotes.map((n) => ({ ...n })), sources: finalContent.sources },
            progress: Number(((i + 1) / total).toFixed(3)),
            activeNoteIdx: i,
          });
          continue;
        }
        const curNote = { ...target, text: '' };
        builtNotes.push(curNote);
        const step = Math.max(5, Math.ceil(target.text.length / 5));
        for (let k = step; k <= target.text.length + step - 1; k += step) {
          checkAborted(signal);
          curNote.text = target.text.slice(0, k);
          reportChunk({
            content: { notes: builtNotes.map((n) => ({ ...n })), sources: finalContent.sources },
            progress: Number(Math.min(1, (i + Math.min(1, k / Math.max(1, target.text.length))) / total).toFixed(3)),
            activeNoteIdx: i,
          });
          await sleep(20, signal);
        }
        builtNotes[i] = target;
      }
      if (!notes.length) {
        reportChunk({ content: finalContent, progress: 1, activeNoteIdx: 0 });
      }
    } else {
      // Canvas / Paper / Notes — tag-balanced character-by-character HTML streaming!
      const tokenized = tokenizeHtmlForStream(finalContent.html || markdownToDocHtml(finalContent.body || ''));
      if (instant || tokenized.totalChars === 0) {
        reportChunk({ content: finalContent, progress: 1 });
      } else {
        const targetFrames = Math.min(68, Math.max(24, Math.ceil(tokenized.totalChars / 12)));
        const charsPerTick = Math.max(4, Math.ceil(tokenized.totalChars / targetFrames));
        for (let budget = charsPerTick; budget < tokenized.totalChars; budget += charsPerTick) {
          checkAborted(signal);
          const sliced = sliceBalancedHtml(tokenized, budget);
          reportChunk({
            content: { html: sliced.html, body: sliced.body, sources: finalContent.sources },
            progress: Number(Math.min(0.99, budget / tokenized.totalChars).toFixed(3)),
          });
          await sleep(19, signal);
        }
        reportChunk({ content: finalContent, progress: 1 });
      }
    }

    emit({
      type: 'doc_stream_done',
      docType,
      finalContent,
      summary: resolvedSummary,
      suggestions: resolvedSuggestions,
    });

    return { finalContent, summary: resolvedSummary, suggestions: resolvedSuggestions };
  }

  function normalizeContextSources(context, sources) {
    const out = [];
    const push = (item) => {
      if (!item) return;
      if (typeof item === 'string' && item.trim()) {
        out.push({ title: 'Attached context', type: 'canvas', excerpt: item.trim().slice(0, 1200) });
      } else if (typeof item === 'object' && item.title) {
        if (!out.some((x) => x.title === item.title && x.href === item.href)) out.push(item);
      }
    };
    if (Array.isArray(sources)) sources.forEach(push);
    if (Array.isArray(context)) context.forEach(push);
    else if (context) push(context);
    return out;
  }

  // 1) streamAsk({ prompt, history, context, workspace, skillId, signal, onEvent })
  function streamAsk(opts = {}) {
    const prompt = String(opts.prompt ?? opts.question ?? '').trim();
    const history = Array.isArray(opts.history) ? opts.history : [];
    const attached = normalizeContextSources(opts.context, opts.sources);
    const activeSkill = resolveSkillForRequest({ skillId: opts.skillId, prompt, docType: null, mode: 'ask' });
    const runId = uid('ask');
    const controller = createLinkedController(opts.signal);
    const emit = (ev) => emitEvent(opts.onEvent, ev);

    const handle = makeControllablePromise(runId, controller, () => {}, async () => {
      const steps = [];
      let answer = '';
      let reasoning = '';
      let finalSources = [...attached];
      let createdFile = null;

      if (isConfigured()) {
        const config = getConfig();
        const isReasoner = /reasoner/i.test(config.model);
        let sawRealReasoning = false;
        let preThoughtTimer = null;
        let syntheticThinkingOpen = false;
        let syntheticStart = 0;

        // For deepseek-chat (which has no reasoning_content), emit brief contextual thinking while awaiting TTFT
        if (!isReasoner) {
          syntheticThinkingOpen = true;
          syntheticStart = Date.now();
          emit({ type: 'thinking_start', runId, label: 'Thinking…' });
          const preLine = `Analyzing your question about “${titleFromPrompt(prompt, 'workspace')}” and checking relevant workspace tools…`;
          reasoning = preLine;
          emit({ type: 'thinking_delta', runId, delta: preLine, full: preLine });
        }

        const closeSyntheticThinking = () => {
          if (!syntheticThinkingOpen) return;
          syntheticThinkingOpen = false;
          emit({ type: 'thinking_done', runId, durationMs: Math.max(1, Date.now() - syntheticStart), full: reasoning });
        };

        const runHandle = run({
          mode: 'ask',
          prompt,
          history,
          sources: attached,
          skillId: activeSkill?.id || opts.skillId,
          workspace: opts.workspace || null,
          tools: [
            'search_workspace', 'read_workspace_file', 'read_meeting',
            'create_document', 'create_slides', 'create_webpage', 'create_sheet', 'create_whiteboard',
          ],
          signal: controller.signal,
          onEvent(ev) {
            if (ev.type === 'thinking_start') {
              sawRealReasoning = true;
              syntheticThinkingOpen = false;
            }
            if (ev.type === 'thinking_delta') {
              sawRealReasoning = true;
              reasoning = ev.full || reasoning;
            }
            if (ev.type === 'step_start' || ev.type === 'answer_delta' || ev.type === 'message_end') {
              if (!sawRealReasoning) closeSyntheticThinking();
            }
            if (ev.type === 'step_done') {
              steps.push({ id: ev.id, label: ev.label, detail: ev.detail, done: true });
            }
            if (ev.type === 'answer_delta') {
              answer = ev.full || answer;
            }
            if (typeof opts.onEvent === 'function') {
              try { opts.onEvent(ev); } catch { /* isolate UI errors */ }
            }
          },
        });
        handle.steer = runHandle.steer;

        const res = await runHandle;
        if (preThoughtTimer) clearTimeout(preThoughtTimer);
        if (!sawRealReasoning) closeSyntheticThinking();
        answer = res.text || answer || (res.file ? `Created ${res.file.name}.` : '');
        reasoning = res.reasoning || reasoning;
        finalSources = res.sources || finalSources;
        createdFile = res.file || null;
        return {
          answer,
          reasoning,
          steps: res.steps?.length ? res.steps : steps,
          sources: finalSources,
          createdFile,
          skillId: activeSkill?.id || null,
          mode: 'live',
          error: res.error,
          aborted: res.aborted,
        };
      }

      // Rich offline streaming Ask experience
      const instant = Boolean(opts.instant);
      emit({ type: 'agent_start', runId, mode: 'ask', targetType: null, skillId: activeSkill?.id || null, model: 'local' });
      try {
        checkAborted(controller.signal);
        const hits = searchWorkspaceItems(prompt, 4, opts.workspace);
        hits.forEach((h) => {
          if (!finalSources.some((s) => s.title === h.title && s.href === h.href)) {
            finalSources.push({ title: h.title, type: h.type, href: h.href, excerpt: h.excerpt });
          }
        });

        // 1. Thinking stream
        const thinkStart = Date.now();
        emit({ type: 'thinking_start', runId, label: 'Thinking…' });
        const thoughtText = buildContextualReasoning('ask', prompt, null, finalSources);
        for await (const { delta, full } of streamTextChunks(thoughtText, { chunkSize: 8, delayMs: 18, instant, signal: controller.signal })) {
          reasoning = full;
          emit({ type: 'thinking_delta', runId, delta, full });
        }
        emit({ type: 'thinking_done', runId, durationMs: Math.max(1, Date.now() - thinkStart), full: reasoning });

        // 1b. Optional Skill activation step
        if (activeSkill) {
          const sk = { id: `skill_${activeSkill.id}`, label: `Activating skill · ${activeSkill.name}`, icon: 'sparkles' };
          emit({ type: 'step_start', runId, ...sk });
          if (!instant) await sleep(60, controller.signal);
          steps.push({ ...sk, detail: activeSkill.shortName, done: true });
          emit({ type: 'step_done', runId, id: sk.id, label: sk.label, detail: activeSkill.shortName });
        }

        // 2. Step 1: Search workspace
        const s1 = { id: 'search_workspace', label: 'Searching workspace files', icon: 'magnifyingglass' };
        emit({ type: 'step_start', runId, ...s1 });
        emit({ type: 'tool_execution_start', runId, turn: 1, toolCallId: s1.id, tool: 'search_workspace', label: s1.label, args: { query: prompt } });
        if (!instant) await sleep(120, controller.signal);
        const s1Detail = finalSources.length ? `${finalSources.length} matching ${finalSources.length === 1 ? 'source' : 'sources'}` : 'Workspace checked';
        steps.push({ ...s1, detail: s1Detail, done: true });
        emit({ type: 'step_done', runId, id: s1.id, label: s1.label, detail: s1Detail });
        emit({ type: 'tool_execution_end', runId, turn: 1, toolCallId: s1.id, tool: 'search_workspace', label: s1.label, result: JSON.stringify(hits), artifact: null, isError: false });

        // 3. Step 2: Synthesize answer with token-by-token streaming
        const s2 = { id: 'synthesize', label: 'Synthesizing answer', icon: 'sparkles' };
        emit({ type: 'step_start', runId, ...s2 });
        const fullAnswer = buildRichLocalAnswer(prompt, finalSources, history);
        emit({ type: 'message_start', runId, turn: 1, role: 'assistant' });
        for await (const { delta, full } of streamTextChunks(fullAnswer, { chunkSize: 6, delayMs: 20, instant, signal: controller.signal })) {
          answer = full;
          emit({ type: 'answer_delta', runId, delta, full });
          emit({ type: 'message_update', runId, turn: 1, text: full, reasoning, delta, reasoningDelta: '' });
        }
        steps.push({ ...s2, detail: 'Complete', done: true });
        emit({ type: 'step_done', runId, id: s2.id, label: s2.label, detail: 'Complete' });
        emit({ type: 'message_end', runId, turn: 1, text: answer, reasoning, toolCalls: [] });
        emit({ type: 'answer_done', runId, full: answer, sources: finalSources });

        const out = { answer, reasoning, steps, sources: finalSources, createdFile: null, mode: 'local', error: null, aborted: false };
        emit({ type: 'agent_end', runId, text: answer, reasoning, sources: finalSources, artifact: null, file: null, patch: null, error: null, aborted: false, mode: 'local' });
        return out;
      } catch (err) {
        const aborted = err?.name === 'AbortError' || controller.signal.aborted;
        const errorMsg = aborted ? null : String(err?.message || err);
        if (aborted) emit({ type: 'aborted', runId });
        const out = { answer, reasoning, steps, sources: finalSources, createdFile: null, mode: 'local', error: errorMsg, aborted };
        emit({ type: 'agent_end', runId, text: answer, reasoning, sources: finalSources, artifact: null, file: null, patch: null, error: errorMsg, aborted, mode: 'local' });
        return out;
      }
    });

    activeRunHandle = handle;
    handle.finally(() => { if (activeRunHandle === handle) activeRunHandle = null; });
    return handle;
  }

  // 2) streamCreate({ prompt, docType, context, workspace, skillId, signal, onEvent })
  function streamCreate(opts = {}) {
    const prompt = String(opts.prompt || '').trim();
    const templateTitle = Array.isArray(opts.template) ? opts.template[0] : (opts.template?.title || '');
    const explicitSkill = opts.skillId ? getSkill(opts.skillId) : null;
    const skillImpliedType = (!opts.docType && !opts.type && explicitSkill && Array.isArray(explicitSkill.docTypes) && !explicitSkill.docTypes.includes('all'))
      ? explicitSkill.docTypes[0]
      : null;
    const docType = inferArtifactType(prompt, opts.docType || opts.type || opts.template?.[1] || skillImpliedType);
    const activeSkill = resolveSkillForRequest({ skillId: opts.skillId, prompt, docType, mode: 'create' });
    const sources = normalizeContextSources(opts.context, opts.sources);
    const initialTitle = String(opts.title || templateTitle || titleFromPrompt(prompt, docType)).trim();
    const runId = uid('create');
    const controller = createLinkedController(opts.signal);
    const emit = (ev) => emitEvent(opts.onEvent, ev);

    const handle = makeControllablePromise(runId, controller, () => {}, async () => {
      const steps = [];
      let title = initialTitle;
      let reasoning = '';
      let partialContent = null;
      let finalContent = null;
      let summary = '';
      let suggestions = buildContextualSuggestions(docType, title);
      const instant = Boolean(opts.instant);

      emit({ type: 'agent_start', runId, mode: 'create', targetType: docType, skillId: activeSkill?.id || null, model: isConfigured() ? getConfig().model : 'local' });

      const emitSkillStep = async () => {
        if (!activeSkill) return;
        const sk = { id: `skill_${activeSkill.id}`, label: `Activating skill · ${activeSkill.name}`, icon: 'sparkles' };
        emit({ type: 'step_start', runId, ...sk });
        if (!instant) await sleep(60, controller.signal);
        steps.push({ ...sk, detail: activeSkill.shortName, done: true });
        emit({ type: 'step_done', runId, id: sk.id, label: sk.label, detail: activeSkill.shortName });
      };

      if (isConfigured()) {
        const config = getConfig();
        const isDirectStreamType = ['canvas', 'paper', 'notes', 'webpage'].includes(docType);
        const stepMeta = stepMetaForDocType(docType);
        let thinkingOpen = false;
        let thinkingStart = 0;

        const startThink = () => {
          if (thinkingOpen) return;
          thinkingOpen = true;
          thinkingStart = Date.now();
          emit({ type: 'thinking_start', runId, label: 'Thinking…' });
        };
        const endThink = () => {
          if (!thinkingOpen) return;
          thinkingOpen = false;
          emit({ type: 'thinking_done', runId, durationMs: Math.max(1, Date.now() - thinkingStart), full: reasoning });
        };

        try {
          checkAborted(controller.signal);
          startThink();
          if (!/reasoner/i.test(config.model)) {
            const thought = buildContextualReasoning('create', prompt, docType, sources);
            reasoning = thought;
            emit({ type: 'thinking_delta', runId, delta: thought, full: thought });
          }

          await emitSkillStep();

          if (isDirectStreamType) {
            // Direct live token-by-token streaming from DeepSeek SSE!
            const stepId = 'stream_doc';
            emit({ type: 'step_start', runId, id: stepId, label: stepMeta.label, icon: stepMeta.icon });

            const skillPrompt = activeSkill?.systemAddendum ? `\n${activeSkill.systemAddendum}` : '';
            const directSystem = docType === 'webpage'
              ? [
                  WEBPAGE_CREATIVE_DIRECTOR_PROMPT,
                  'Output format MUST be:\nTITLE: <concise page title>\n---\n<!DOCTYPE html>...',
                  'Return ONLY the TITLE header, --- separator, and complete standalone HTML5 document with NO markdown code fences.',
                  skillPrompt,
                ].filter(Boolean).join('\n')
              : [
                  `You are Zoom Work AI drafting a flagship ${docType === 'paper' ? 'Executive 6-Pager Paper' : 'Staff PRD & Canvas brief'}.`,
                  'Output format MUST be:\nTITLE: <concise document title>\n---\n<semantic HTML>...',
                  docType === 'paper'
                    ? 'Use rich semantic HTML: .doc-callout abstract, <h2> strategic thesis, comparative .doc-table, editorial <blockquote> pull-quote, and numbered strategic recommendations. No markdown code fences. Match the user\'s language.'
                    : 'Use rich semantic HTML: .doc-meta-table (Owner, Status with .doc-badge, Target, Impact), .doc-callout executive thesis, .doc-kpi-grid with 3-4 .doc-kpi-card items, structured <h2> sections, .doc-table trade-off matrix, and rollout checklist. No markdown code fences. Match the user\'s language.',
                  skillPrompt,
                ].filter(Boolean).join('\n');

            const userText = sources.length
              ? `${prompt}\n\nContext sources:\n${sources.map((s) => `- ${s.title}: ${s.excerpt || ''}`).join('\n')}`
              : prompt;

            let docStarted = false;
            let liveFrameCount = 0;
            let lastTitleEmitted = '';
            let lastPreviewAt = 0;

            const turnResult = await streamDeepSeekTurn({
              config,
              messages: [
                { role: 'system', content: directSystem },
                { role: 'user', content: userText },
              ],
              tools: [],
              signal: controller.signal,
              onDelta({ text, reasoning: rFull, delta, reasoningDelta }) {
                if (reasoningDelta) {
                  reasoning = rFull;
                  emit({ type: 'thinking_delta', runId, delta: reasoningDelta, full: rFull });
                }
                if (delta) {
                  endThink();
                  const parsed = parseHeaderAndBody(text, 'TITLE');
                  if (parsed.headerVal && parsed.headerVal !== lastTitleEmitted) {
                    title = parsed.headerVal;
                    lastTitleEmitted = title;
                    if (!docStarted) {
                      docStarted = true;
                      emit({ type: 'doc_stream_start', docType, title });
                    }
                    emit({ type: 'doc_title_delta', title });
                  }
                  if (parsed.hasSep || (!/^\s*(?:\*\*)?TITLE(?:\*\*)?\s*:/i.test(text) && text.length > 18)) {
                    const bodyRaw = parsed.body.trimStart();
                    if (bodyRaw) {
                      if (docType === 'webpage') {
                        const cleanedWeb = extractCleanHtml(bodyRaw, { streaming: true });
                        if (!cleanedWeb) return;
                        if (!docStarted) {
                          docStarted = true;
                          emit({ type: 'doc_stream_start', docType, title });
                          emit({ type: 'doc_title_delta', title });
                        }
                        liveFrameCount++;
                        partialContent = { html: cleanedWeb, body: stripHtml(cleanedWeb).slice(0, 1200), sources: sources.length ? sources : undefined };
                        const now = Date.now();
                        const recentWindow = cleanedWeb.slice(-(delta.length + 24));
                        const boundaryHit = /(<\/style>|<\/head>|<\/header>|<\/section>|<\/main>|<\/body>|<\/html>)/i.test(recentWindow);
                        const previewReady = cleanedWeb.length >= 40 && (boundaryHit || lastPreviewAt === 0 || (now - lastPreviewAt >= 300));
                        if (previewReady) lastPreviewAt = now;
                        emit({
                          type: 'doc_chunk',
                          docType,
                          mode: 'replace',
                          content: partialContent,
                          progress: Math.min(0.95, 0.1 + liveFrameCount * 0.015),
                          previewReady,
                        });
                      } else {
                        const balanced = balancePartialLiveHtml(bodyRaw);
                        if (balanced) {
                          if (!docStarted) {
                            docStarted = true;
                            emit({ type: 'doc_stream_start', docType, title });
                            emit({ type: 'doc_title_delta', title });
                          }
                          liveFrameCount++;
                          partialContent = { html: balanced, body: stripHtml(balanced), sources: sources.length ? sources : undefined };
                          emit({
                            type: 'doc_chunk',
                            docType,
                            mode: 'replace',
                            content: partialContent,
                            progress: Math.min(0.95, 0.1 + liveFrameCount * 0.015),
                          });
                        }
                      }
                    }
                  }
                }
              },
            });

            endThink();
            if (turnResult.reasoning) reasoning = turnResult.reasoning;

            // Prioritize tool_calls if returned (even alongside brief preamble text!)
            if (turnResult.toolCalls?.length) {
              const tcArgs = safeParseJson(turnResult.toolCalls[0].function.arguments || '{}') || {};
              if (tcArgs.title) title = String(tcArgs.title);
              const rawToolHtml = tcArgs.html || tcArgs.content || '';
              finalContent = normalizeContent(docType, {
                html: docType === 'webpage' ? (extractCleanHtml(rawToolHtml, { streaming: false }) || rawToolHtml) : rawToolHtml,
                body: tcArgs.body,
                sources: sources.length ? sources : undefined,
              }, title);
              const streamed = await streamArtifactChunks(docType, title, finalContent, {
                signal: controller.signal,
                instant,
                onEvent: emit,
                summary: `Created ${title}`,
                skipStart: docStarted,
                onPartial: (c) => { partialContent = c; },
              });
              finalContent = streamed.finalContent;
              summary = streamed.summary;
              suggestions = streamed.suggestions;
            } else {
              const rawText = turnResult.text || '';
              const maybeJson = /^\s*(?:```json\s*)?\{/i.test(rawText) ? safeParseJson(rawText) : null;
              const parsed = parseHeaderAndBody(rawText, 'TITLE');
              if (maybeJson?.title) title = String(maybeJson.title).trim();
              else if (parsed.headerVal) title = parsed.headerVal;
              if (!docStarted) {
                emit({ type: 'doc_stream_start', docType, title });
                emit({ type: 'doc_title_delta', title });
              }
              const rawBody = (maybeJson && (maybeJson.html || maybeJson.content))
                ? String(maybeJson.html || maybeJson.content)
                : parsed.body.trim();
              finalContent = docType === 'webpage'
                ? normalizeContent('webpage', { html: extractCleanHtml(rawBody, { streaming: false }) || rawBody, sources: sources.length ? sources : undefined }, title)
                : normalizeContent(docType, { html: balancePartialLiveHtml(rawBody) || markdownToDocHtml(rawBody), sources: sources.length ? sources : undefined }, title);
              emit({
                type: 'doc_chunk',
                docType,
                mode: 'replace',
                content: finalContent,
                progress: 1,
                previewReady: docType === 'webpage' ? true : undefined,
              });
              summary = `Created ${title}`;
              suggestions = buildContextualSuggestions(docType, title);
              emit({ type: 'doc_stream_done', docType, finalContent, summary, suggestions });
            }

            const detail = docType === 'webpage' ? `${finalContent.html.length} chars HTML` : `${stripHtml(finalContent.html).split(/\s+/).filter(Boolean).length} words`;
            steps.push({ id: stepId, label: stepMeta.label, icon: stepMeta.icon, detail, done: true });
            emit({ type: 'step_done', runId, id: stepId, label: stepMeta.label, detail });
          } else {
            // Structured JSON docTypes (slides, sheets, table, whiteboard):
            // Stream real DeepSeek reasoning + tool progress, then progressively stream parsed slides/cells/notes!
            const toolName = toolNameForType(docType);
            const stepId = 'generate_structured';
            emit({ type: 'step_start', runId, id: stepId, label: stepMeta.label, icon: stepMeta.icon });

            const systemPrompt = buildSystemPrompt({ mode: 'create', targetType: docType, skill: activeSkill, prompt });
            const userText = sources.length
              ? `${prompt}\n\nAttached context:\n${sources.map((s) => `- ${s.title}: ${s.excerpt || ''}`).join('\n')}`
              : prompt;
            const tools = openAiToolSchemas([toolName]);

            let turnResult;
            try {
              turnResult = await streamDeepSeekTurn({
                config,
                messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userText }],
                tools,
                signal: controller.signal,
                onDelta({ reasoning: rFull, reasoningDelta }) {
                  if (reasoningDelta) {
                    reasoning = rFull;
                    emit({ type: 'thinking_delta', runId, delta: reasoningDelta, full: rFull });
                  }
                },
              });
            } catch (err) {
              const rejectsTools = err.status === 400 && /tool|function|not\s*support|invalid/i.test(`${err.message} ${err.rawBody || ''}`);
              if (!rejectsTools) throw err;
              turnResult = await streamDeepSeekTurn({
                config,
                messages: [
                  { role: 'system', content: systemPrompt + jsonModeInstruction('create', docType) },
                  { role: 'user', content: userText },
                ],
                tools: [],
                signal: controller.signal,
                onDelta({ reasoning: rFull, reasoningDelta }) {
                  if (reasoningDelta) {
                    reasoning = rFull;
                    emit({ type: 'thinking_delta', runId, delta: reasoningDelta, full: rFull });
                  }
                },
              });
            }

            endThink();
            if (turnResult.reasoning) reasoning = turnResult.reasoning;

            let parsedArgs = null;
            if (turnResult.toolCalls?.length) {
              parsedArgs = safeParseJson(turnResult.toolCalls[0].function.arguments || '{}');
            }
            if (!parsedArgs && turnResult.text) {
              parsedArgs = safeParseJson(turnResult.text);
            }
            if (!parsedArgs || typeof parsedArgs !== 'object') {
              parsedArgs = buildLocalArtifactContent(docType, title, prompt, sources, activeSkill);
            }
            if (parsedArgs.title) title = String(parsedArgs.title).trim();

            const rawNormalized = normalizeContent(docType, { ...parsedArgs, sources: sources.length ? sources : undefined }, title);
            const streamed = await streamArtifactChunks(docType, title, rawNormalized, {
              signal: controller.signal,
              instant,
              onEvent: emit,
              summary: `Created ${title}`,
              onPartial: (c) => { partialContent = c; },
            });
            finalContent = streamed.finalContent;
            summary = streamed.summary;
            suggestions = streamed.suggestions;

            const detail = docType === 'slides'
              ? `${finalContent.slides.length} slides · ${finalContent.theme}`
              : (docType === 'sheets' || docType === 'table')
                ? `${Object.keys(finalContent.cells || {}).length} cells`
                : `${(finalContent.notes || []).length} notes`;
            steps.push({ id: stepId, label: stepMeta.label, icon: stepMeta.icon, detail, done: true });
            emit({ type: 'step_done', runId, id: stepId, label: stepMeta.label, detail });
          }

          const out = { title, docType, content: finalContent, reasoning, steps, summary, suggestions, sources, skillId: activeSkill?.id || null, mode: 'live', error: null, aborted: false };
          emit({ type: 'agent_end', runId, text: summary, reasoning, sources, artifact: finalContent, file: null, patch: null, error: null, aborted: false, mode: 'live' });
          return out;
        } catch (err) {
          endThink();
          const aborted = err?.name === 'AbortError' || controller.signal.aborted;
          const errorMsg = aborted ? null : String(err?.message || err);
          if (aborted) emit({ type: 'aborted', runId });
          const out = { title, docType, content: finalContent || partialContent, reasoning, steps, summary, suggestions, sources, skillId: activeSkill?.id || null, mode: 'live', error: errorMsg, aborted };
          emit({ type: 'agent_end', runId, text: summary, reasoning, sources, artifact: out.content, file: null, patch: null, error: errorMsg, aborted, mode: 'live' });
          return out;
        }
      }

      // Rich offline streaming Create experience (live Thinking -> Skill -> Steps -> Character/Slide/Cell/Code/Note Streaming!)
      try {
        checkAborted(controller.signal);

        // 1. Contextual Thinking stream
        const thinkStart = Date.now();
        emit({ type: 'thinking_start', runId, label: 'Thinking…' });
        const matched = searchWorkspaceItems(prompt, 3, opts.workspace);
        const thoughtText = buildContextualReasoning('create', prompt, docType, sources.length ? sources : matched);
        for await (const { delta, full } of streamTextChunks(thoughtText, { chunkSize: 8, delayMs: 18, instant, signal: controller.signal })) {
          reasoning = full;
          emit({ type: 'thinking_delta', runId, delta, full });
        }
        emit({ type: 'thinking_done', runId, durationMs: Math.max(1, Date.now() - thinkStart), full: reasoning });

        // 2. Skill Activation step
        await emitSkillStep();

        // 3. Analyze structure step
        const planStep = { id: 'analyze_structure', label: 'Analyzing structure', icon: 'lightbulb' };
        emit({ type: 'step_start', runId, ...planStep });
        if (!instant) await sleep(80, controller.signal);
        steps.push({ ...planStep, detail: title, done: true });
        emit({ type: 'step_done', runId, id: planStep.id, label: planStep.label, detail: title });

        // 4. Live document production stream
        const prodMeta = stepMetaForDocType(docType);
        const prodStep = { id: 'produce_doc', label: prodMeta.label, icon: prodMeta.icon };
        emit({ type: 'step_start', runId, ...prodStep });

        const targetContent = buildLocalArtifactContent(docType, title, prompt, sources, activeSkill);
        const streamed = await streamArtifactChunks(docType, title, targetContent, {
          signal: controller.signal,
          instant,
          onEvent: emit,
          summary: `Created ${title}`,
          onPartial: (c) => { partialContent = c; },
        });
        finalContent = streamed.finalContent;
        summary = streamed.summary;
        suggestions = streamed.suggestions;

        const prodDetail = docType === 'slides'
          ? `${finalContent.slides.length} slides · ${finalContent.theme}`
          : (docType === 'sheets' || docType === 'table')
            ? `${Object.keys(finalContent.cells || {}).length} cells · ${(finalContent.sheets || []).length || 1} tabs`
            : docType === 'whiteboard' || docType === 'diagram'
              ? `${finalContent.notes.length} notes`
              : docType === 'webpage'
                ? 'Three.js 3D WebGL ready'
                : `${stripHtml(finalContent.html).split(/\s+/).filter(Boolean).length} words`;
        steps.push({ ...prodStep, detail: prodDetail, done: true });
        emit({ type: 'step_done', runId, id: prodStep.id, label: prodStep.label, detail: prodDetail });

        const out = { title, docType, content: finalContent, reasoning, steps, summary, suggestions, sources, skillId: activeSkill?.id || null, mode: 'local', error: null, aborted: false };
        emit({ type: 'agent_end', runId, text: summary, reasoning, sources, artifact: finalContent, file: null, patch: null, error: null, aborted: false, mode: 'local' });
        return out;
      } catch (err) {
        const aborted = err?.name === 'AbortError' || controller.signal.aborted;
        const errorMsg = aborted ? null : String(err?.message || err);
        if (aborted) emit({ type: 'aborted', runId });
        const out = { title, docType, content: finalContent || partialContent, reasoning, steps, summary, suggestions, sources, skillId: activeSkill?.id || null, mode: 'local', error: errorMsg, aborted };
        emit({ type: 'agent_end', runId, text: summary, reasoning, sources, artifact: out.content, file: null, patch: null, error: errorMsg, aborted, mode: 'local' });
        return out;
      }
    });

    activeRunHandle = handle;
    handle.finally(() => { if (activeRunHandle === handle) activeRunHandle = null; });
    return handle;
  }

  // 3) streamEdit({ prompt, docType, title, currentContent, history, skillId, signal, onEvent })
  function streamEdit(opts = {}) {
    const file = opts.file || null;
    const prompt = String(opts.prompt ?? opts.instruction ?? '').trim();
    const docType = opts.docType || file?.type || 'canvas';
    const title = String(opts.title || file?.name || 'Untitled').trim();
    const activeSkill = resolveSkillForRequest({ skillId: opts.skillId, prompt, docType, mode: 'edit' });
    const baseContent = normalizeContent(docType, opts.currentContent || file?.content || {}, title);
    const history = Array.isArray(opts.history) ? opts.history : [];
    const selection = String(opts.selection || '').trim();
    const runId = uid('edit');
    const controller = createLinkedController(opts.signal);
    const emit = (ev) => emitEvent(opts.onEvent, ev);

    const handle = makeControllablePromise(runId, controller, () => {}, async () => {
      const steps = [];
      let reasoning = '';
      let reply = '';
      let partialContent = null;
      let finalContent = baseContent;
      let editMode = 'replace';
      let replacement = '';
      let suggestions = buildContextualSuggestions(docType, title);
      const instant = Boolean(opts.instant);

      emit({ type: 'agent_start', runId, mode: 'edit', targetType: docType, skillId: activeSkill?.id || null, model: isConfigured() ? getConfig().model : 'local' });

      const emitSkillStep = async () => {
        if (!activeSkill) return;
        const sk = { id: `skill_${activeSkill.id}`, label: `Activating skill · ${activeSkill.name}`, icon: 'sparkles' };
        emit({ type: 'step_start', runId, ...sk });
        if (!instant) await sleep(60, controller.signal);
        steps.push({ ...sk, detail: activeSkill.shortName, done: true });
        emit({ type: 'step_done', runId, id: sk.id, label: sk.label, detail: activeSkill.shortName });
      };

      if (isConfigured()) {
        const config = getConfig();
        const isDirectHtml = ['canvas', 'paper', 'notes', 'webpage'].includes(docType) && !selection;
        let thinkingOpen = false;
        let thinkingStart = 0;

        const startThink = () => {
          if (thinkingOpen) return;
          thinkingOpen = true;
          thinkingStart = Date.now();
          emit({ type: 'thinking_start', runId, label: 'Thinking…' });
        };
        const endThink = () => {
          if (!thinkingOpen) return;
          thinkingOpen = false;
          emit({ type: 'thinking_done', runId, durationMs: Math.max(1, Date.now() - thinkingStart), full: reasoning });
        };

        try {
          checkAborted(controller.signal);
          startThink();
          if (!/reasoner/i.test(config.model)) {
            const thought = buildContextualReasoning('edit', prompt, docType, [], title);
            reasoning = thought;
            emit({ type: 'thinking_delta', runId, delta: thought, full: thought });
          }

          await emitSkillStep();

          const stepId = 'apply_edit';
          emit({ type: 'step_start', runId, id: stepId, label: 'Applying live edits', icon: 'wand.and.stars' });

          const messages = [];
          const skillPrompt = activeSkill?.systemAddendum ? `\n${activeSkill.systemAddendum}` : '';
          if (isDirectHtml) {
            const sys = docType === 'webpage'
              ? [
                  WEBPAGE_CREATIVE_DIRECTOR_PROMPT,
                  'You are editing an existing webpage. Output format MUST be:\nREPLY: <1 concise sentence describing what you changed>\n---\n<!DOCTYPE html>...',
                  'Preserve and elevate the Three.js r128 3D WebGL scene, interactive HUD, and offline fallback. Return the full updated HTML5 page without markdown fences. Match the user\'s language.',
                  skillPrompt,
                ].filter(Boolean).join('\n')
              : [
                  `You are Zoom Work AI editing an existing ${docType === 'paper' ? 'Paper memo' : 'Canvas document'}.`,
                  'Output format MUST be:\nREPLY: <1 concise sentence describing what you changed>\n---\n<h2>...</h2><p>...</p>...',
                  'Return the complete updated semantic HTML cleanly without markdown fences (preserving .doc-meta-table, .doc-kpi-grid, .doc-callout, .doc-table, .doc-badge where appropriate). Match the user\'s language.',
                  skillPrompt,
                ].filter(Boolean).join('\n');
            messages.push({ role: 'system', content: sys });
            for (const h of history) {
              if (h?.role && h?.content) messages.push({ role: h.role, content: String(h.content) });
              else if (h?.question) {
                messages.push({ role: 'user', content: String(h.question) });
                if (h.answer) messages.push({ role: 'assistant', content: String(h.answer) });
              }
            }
            messages.push({
              role: 'user',
              content: `Current ${docType} "${title}":\n${baseContent.html || baseContent.body || ''}\n\nRequested edit:\n${prompt}`,
            });

            let docStarted = false;
            let liveFrames = 0;
            let lastPreviewAt = 0;

            const turnResult = await streamDeepSeekTurn({
              config,
              messages,
              tools: [],
              signal: controller.signal,
              onDelta({ text, reasoning: rFull, delta, reasoningDelta }) {
                if (reasoningDelta) {
                  reasoning = rFull;
                  emit({ type: 'thinking_delta', runId, delta: reasoningDelta, full: rFull });
                }
                if (delta) {
                  endThink();
                  const parsed = parseHeaderAndBody(text, 'REPLY');
                  if (parsed.headerVal) reply = parsed.headerVal;
                  if (parsed.hasSep || (!/^\s*(?:\*\*)?REPLY(?:\*\*)?\s*:/i.test(text) && text.length > 20)) {
                    const bodyRaw = parsed.body.trimStart();
                    if (bodyRaw) {
                      if (docType === 'webpage') {
                        const cleanWeb = extractCleanHtml(bodyRaw, { streaming: true });
                        if (!cleanWeb) return;
                        if (!docStarted) {
                          docStarted = true;
                          emit({ type: 'doc_stream_start', docType, title });
                        }
                        liveFrames++;
                        partialContent = { html: cleanWeb, body: stripHtml(cleanWeb).slice(0, 1200), sources: baseContent.sources };
                        const now = Date.now();
                        const recentWindow = cleanWeb.slice(-(delta.length + 24));
                        const boundaryHit = /(<\/style>|<\/head>|<\/header>|<\/section>|<\/main>|<\/body>|<\/html>)/i.test(recentWindow);
                        const previewReady = cleanWeb.length >= 40 && (boundaryHit || lastPreviewAt === 0 || (now - lastPreviewAt >= 300));
                        if (previewReady) lastPreviewAt = now;
                        emit({
                          type: 'doc_chunk',
                          docType,
                          mode: 'replace',
                          content: partialContent,
                          progress: Math.min(0.95, 0.1 + liveFrames * 0.015),
                          previewReady,
                        });
                      } else {
                        const balanced = balancePartialLiveHtml(bodyRaw);
                        if (balanced) {
                          if (!docStarted) {
                            docStarted = true;
                            emit({ type: 'doc_stream_start', docType, title });
                          }
                          liveFrames++;
                          partialContent = { html: balanced, body: stripHtml(balanced), sources: baseContent.sources };
                          emit({
                            type: 'doc_chunk',
                            docType,
                            mode: 'replace',
                            content: partialContent,
                            progress: Math.min(0.95, 0.1 + liveFrames * 0.015),
                          });
                        }
                      }
                    }
                  }
                }
              },
            });

            endThink();
            if (turnResult.reasoning) reasoning = turnResult.reasoning;

            // Prioritize tool_calls if returned (even if accompanied by brief preamble text!)
            if (turnResult.toolCalls?.length) {
              const tcArgs = safeParseJson(turnResult.toolCalls[0].function.arguments || '{}') || {};
              reply = String(tcArgs.summary || `Updated ${title}.`);
              const rawToolHtml = tcArgs.html || tcArgs.content || '';
              const cleanedToolWeb = docType === 'webpage' ? extractCleanHtml(rawToolHtml, { streaming: false }) : '';
              finalContent = docType === 'webpage'
                ? normalizeContent('webpage', { html: cleanedToolWeb || baseContent.html, sources: baseContent.sources }, title)
                : normalizeContent(docType, { html: rawToolHtml ? sanitizeDocHtml(String(rawToolHtml).replace(/^```(?:html)?\s*\n?/i, '').replace(/\n?\s*```\s*$/, '')) : baseContent.html, body: tcArgs.body, sources: baseContent.sources }, title);
              await streamArtifactChunks(docType, title, finalContent, {
                signal: controller.signal,
                instant,
                onEvent: emit,
                summary: reply,
                suggestions,
                skipStart: docStarted,
                onPartial: (c) => { partialContent = c; },
              });
            } else {
              const rawText = turnResult.text || '';
              const maybeJson = /^\s*(?:```json\s*)?\{/i.test(rawText) ? safeParseJson(rawText) : null;
              const parsed = parseHeaderAndBody(rawText, 'REPLY');
              reply = String(maybeJson?.summary || maybeJson?.reply || parsed.headerVal || `Updated ${title}.`);
              const rawBody = (maybeJson && (maybeJson.html || maybeJson.content))
                ? String(maybeJson.html || maybeJson.content)
                : parsed.body.trim();
              if (!docStarted) emit({ type: 'doc_stream_start', docType, title });
              if (docType === 'webpage') {
                const cleanedFinal = extractCleanHtml(rawBody, { streaming: false });
                finalContent = normalizeContent('webpage', { html: cleanedFinal || baseContent.html, sources: baseContent.sources }, title);
              } else {
                const unfenced = rawBody.replace(/^```(?:html)?\s*\n?/i, '').replace(/\n?\s*```\s*$/, '');
                finalContent = normalizeContent(docType, { html: balancePartialLiveHtml(unfenced) || baseContent.html, sources: baseContent.sources }, title);
              }
              emit({ type: 'doc_chunk', docType, mode: 'replace', content: finalContent, progress: 1, previewReady: docType === 'webpage' ? true : undefined });
              emit({ type: 'doc_stream_done', docType, finalContent, summary: reply, suggestions });
            }
          } else {
            // Structured edit (Slides, Sheets, Whiteboard, or selection-scoped Doc edit) via edit_active_file
            const tempFile = { id: file?.id || uid('editfile'), name: title, type: docType, content: baseContent };
            const sys = buildSystemPrompt({ mode: 'edit', targetType: docType, skill: activeSkill, prompt });
            messages.push({ role: 'system', content: sys });
            for (const h of history) {
              if (h?.role && h?.content) messages.push({ role: h.role, content: String(h.content) });
              else if (h?.question) {
                messages.push({ role: 'user', content: String(h.question) });
                if (h.answer) messages.push({ role: 'assistant', content: String(h.answer) });
              }
            }
            messages.push({
              role: 'user',
              content: `Active open file (type: ${docType}, title: "${title}"):\n${JSON.stringify(baseContent).slice(0, 12000)}${selection ? `\n\nHighlighted selection:\n"""${selection}"""` : ''}\n\nInstruction:\n${prompt}`,
            });

            let turnResult;
            try {
              turnResult = await streamDeepSeekTurn({
                config,
                messages,
                tools: openAiToolSchemas(['edit_active_file']),
                signal: controller.signal,
                onDelta({ reasoning: rFull, reasoningDelta }) {
                  if (reasoningDelta) {
                    reasoning = rFull;
                    emit({ type: 'thinking_delta', runId, delta: reasoningDelta, full: rFull });
                  }
                },
              });
            } catch (err) {
              const rejectsTools = err.status === 400 && /tool|function|not\s*support|invalid/i.test(`${err.message} ${err.rawBody || ''}`);
              if (!rejectsTools) throw err;
              messages[0].content += jsonModeInstruction('edit', docType);
              turnResult = await streamDeepSeekTurn({
                config,
                messages,
                tools: [],
                signal: controller.signal,
                onDelta({ reasoning: rFull, reasoningDelta }) {
                  if (reasoningDelta) {
                    reasoning = rFull;
                    emit({ type: 'thinking_delta', runId, delta: reasoningDelta, full: rFull });
                  }
                },
              });
            }

            endThink();
            if (turnResult.reasoning) reasoning = turnResult.reasoning;

            let args = null;
            if (turnResult.toolCalls?.length) {
              args = safeParseJson(turnResult.toolCalls[0].function.arguments || '{}');
            }
            if (!args && turnResult.text) {
              args = safeParseJson(turnResult.text);
            }
            if (args && typeof args === 'object') {
              let captured = null;
              const editTool = toolRegistry.get('edit_active_file');
              await editTool.execute(args, {
                activeFile: tempFile,
                selection,
                autoApply: false,
                setArtifact(rec) { captured = rec; },
              });
              if (captured?.patch?.content) {
                finalContent = captured.patch.content;
                reply = captured.summary || `Updated ${title}.`;
                replacement = captured.replacement || '';
              }
            } else {
              const localRes = applyLocalEdit(tempFile, prompt, selection, activeSkill);
              finalContent = localRes.patch.content;
              reply = turnResult.text?.trim() || localRes.summary;
              replacement = localRes.replacement || '';
            }

            const streamed = await streamArtifactChunks(docType, title, finalContent, {
              mode: editMode,
              signal: controller.signal,
              instant,
              onEvent: emit,
              summary: reply,
              suggestions,
              onPartial: (c) => { partialContent = c; },
            });
            finalContent = streamed.finalContent;
            suggestions = streamed.suggestions;
          }

          steps.push({ id: stepId, label: 'Applying live edits', icon: 'wand.and.stars', detail: reply, done: true });
          emit({ type: 'step_done', runId, id: stepId, label: 'Applying live edits', detail: reply });

          // Stream concise conversational reply to chat thread
          let streamedReply = '';
          for await (const { delta, full } of streamTextChunks(reply, { chunkSize: 8, delayMs: 16, instant, signal: controller.signal })) {
            streamedReply = full;
            emit({ type: 'answer_delta', runId, delta, full });
          }
          emit({ type: 'answer_done', runId, full: streamedReply || reply, sources: [] });

          const out = { content: finalContent, mode: editMode, reply: streamedReply || reply, reasoning, steps, suggestions, summary: reply, replacement, skillId: activeSkill?.id || null, runtimeMode: 'live', error: null, aborted: false };
          emit({ type: 'agent_end', runId, text: out.reply, reasoning, sources: [], artifact: { content: finalContent }, file: null, patch: { content: finalContent }, summary: reply, replacement, error: null, aborted: false, mode: 'live' });
          return out;
        } catch (err) {
          endThink();
          const aborted = err?.name === 'AbortError' || controller.signal.aborted;
          const errorMsg = aborted ? null : String(err?.message || err);
          if (aborted) emit({ type: 'aborted', runId });
          const out = { content: partialContent || finalContent, mode: editMode, reply, reasoning, steps, suggestions, summary: reply, replacement, skillId: activeSkill?.id || null, runtimeMode: 'live', error: errorMsg, aborted };
          emit({ type: 'agent_end', runId, text: reply, reasoning, sources: [], artifact: { content: out.content }, file: null, patch: { content: out.content }, error: errorMsg, aborted, mode: 'live' });
          return out;
        }
      }

      // Rich offline streaming Edit experience
      try {
        checkAborted(controller.signal);

        // 1. Contextual Thinking stream
        const thinkStart = Date.now();
        emit({ type: 'thinking_start', runId, label: 'Thinking…' });
        const thoughtText = buildContextualReasoning('edit', prompt, docType, [], title);
        for await (const { delta, full } of streamTextChunks(thoughtText, { chunkSize: 8, delayMs: 18, instant, signal: controller.signal })) {
          reasoning = full;
          emit({ type: 'thinking_delta', runId, delta, full });
        }
        emit({ type: 'thinking_done', runId, durationMs: Math.max(1, Date.now() - thinkStart), full: reasoning });

        // 1b. Skill activation step
        await emitSkillStep();

        // 2. Step 1: Analyze current document
        const s1 = { id: 'analyze_doc', label: `Analyzing current ${docType}`, icon: 'doc.text.magnifyingglass' };
        emit({ type: 'step_start', runId, ...s1 });
        if (!instant) await sleep(80, controller.signal);
        steps.push({ ...s1, detail: title, done: true });
        emit({ type: 'step_done', runId, id: s1.id, label: s1.label, detail: title });

        // 3. Step 2: Apply & stream updated content live
        const s2 = { id: 'apply_edit', label: 'Applying live edits', icon: 'wand.and.stars' };
        emit({ type: 'step_start', runId, ...s2 });

        const tempFile = { id: file?.id || uid('editfile'), name: title, type: docType, content: baseContent };
        const localRes = applyLocalEdit(tempFile, prompt, selection, activeSkill);
        replacement = localRes.replacement || '';
        const targetContent = localRes.patch.content;
        const replyText = localRes.summary || `Updated ${title}.`;

        const streamed = await streamArtifactChunks(docType, title, targetContent, {
          mode: editMode,
          signal: controller.signal,
          instant,
          onEvent: emit,
          summary: replyText,
          suggestions,
          onPartial: (c) => { partialContent = c; },
        });
        finalContent = streamed.finalContent;
        suggestions = streamed.suggestions;

        steps.push({ ...s2, detail: replyText, done: true });
        emit({ type: 'step_done', runId, id: s2.id, label: s2.label, detail: replyText });

        // 4. Stream conversational reply into editor AI chat thread
        for await (const { delta, full } of streamTextChunks(replyText, { chunkSize: 6, delayMs: 18, instant, signal: controller.signal })) {
          reply = full;
          emit({ type: 'answer_delta', runId, delta, full });
        }
        emit({ type: 'answer_done', runId, full: reply, sources: [] });

        const out = { content: finalContent, mode: editMode, reply, reasoning, steps, suggestions, summary: replyText, replacement, skillId: activeSkill?.id || null, runtimeMode: 'local', error: null, aborted: false };
        emit({ type: 'agent_end', runId, text: reply, reasoning, sources: [], artifact: { content: finalContent }, file: null, patch: { content: finalContent }, summary: replyText, replacement, error: null, aborted: false, mode: 'local' });
        return out;
      } catch (err) {
        const aborted = err?.name === 'AbortError' || controller.signal.aborted;
        const errorMsg = aborted ? null : String(err?.message || err);
        if (aborted) emit({ type: 'aborted', runId });
        const out = { content: partialContent || finalContent, mode: editMode, reply, reasoning, steps, suggestions, summary: reply, replacement, skillId: activeSkill?.id || null, runtimeMode: 'local', error: errorMsg, aborted };
        emit({ type: 'agent_end', runId, text: reply, reasoning, sources: [], artifact: { content: out.content }, file: null, patch: { content: out.content }, error: errorMsg, aborted, mode: 'local' });
        return out;
      }
    });

    activeRunHandle = handle;
    handle.finally(() => { if (activeRunHandle === handle) activeRunHandle = null; });
    return handle;
  }

  /* ==========================================================================
   * Public Export
   * ========================================================================== */

  return Object.freeze({
    // Config & connectivity
    getConfig,
    setConfig,
    isConfigured,
    testConnection,

    // Workspace binding
    bindWorkspace,

    // Pi Agent Core & 12-Skill Registry
    run,
    abortActive,
    getActiveRun,
    subscribe,
    registerTool,
    unregisterTool,
    getTools,
    registerSkill,
    getSkills,
    listSkills,
    getSkill,

    // Real-time conversational & document streaming engine
    streamAsk,
    streamCreate,
    streamEdit,

    // High-level product workflows (100% backwards-compatible)
    generateArtifact,
    askWorkspace,
    editFile,
    meetingFollowUp,

    // Formula engine, Three.js showcase & schema helpers
    evalCell,
    evalSheet,
    normalizeContent,
    extractCleanHtml,
    ensureWebpageRuntimeSafety,
    buildShowcaseWebpage,
  });
})();
