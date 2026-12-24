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
 * 3. Extensible Pi Tool & Skill Registries
 *    - registerTool({ name, label, description, parameters, execute(args, ctx) })
 *    - unregisterTool(name)
 *    - getTools() -> ToolDef[]
 *    - registerSkill({ name, description, prompt, modes?, types? })
 *    - getSkills() -> SkillDef[]
 *    - subscribe(listener) -> unsubscribe()
 *
 * 4. Core Event-Driven Pi Agent Loop
 *    - run(opts) -> RunHandle (Promise with .runId, .promise, .abort(), .steer(text))
 *      opts: {
 *        mode: 'create' | 'ask' | 'edit' | 'meeting' | 'custom',
 *        prompt: string,
 *        targetType?: string,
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
 *    - streamAsk({ prompt, history?, context?, workspace?, sources?, signal?, instant?, onEvent? })
 *        -> ControllablePromise<{ answer, reasoning, steps, sources, createdFile, mode, error, aborted }>
 *    - streamCreate({ prompt, docType?, context?, workspace?, sources?, template?, signal?, instant?, onEvent? })
 *        -> ControllablePromise<{ title, docType, content, reasoning, steps, summary, suggestions, sources, mode, error, aborted }>
 *    - streamEdit({ prompt, docType, title?, currentContent, history?, selection?, workspace?, signal?, instant?, onEvent? })
 *        -> ControllablePromise<{ content, mode: 'replace'|'append', reply, reasoning, steps, suggestions, summary, replacement, runtimeMode, error, aborted }>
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
    let layout = SLIDE_LAYOUTS.includes(s.layout) ? s.layout : null;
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
    if (s.subtitle) normalized.subtitle = String(s.subtitle);
    if (bullets?.length) normalized.bullets = bullets;
    if (left) normalized.left = left;
    if (right) normalized.right = right;
    if (metrics?.length) normalized.metrics = metrics;
    if (s.quote) normalized.quote = String(s.quote);
    if (s.attribution) normalized.attribution = String(s.attribution);
    return normalized;
  }

  function normalizeSheetContent(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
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

  function normalizeWebpageHtml(html, title, fallbackBody = '') {
    let s = extractCleanHtml(html, { streaming: false });
    if (!s) {
      const rawTrim = String(html ?? '').trim();
      // If caller explicitly passed plain non-HTML text with no tags, build rich local page from it
      return buildLocalWebpageHtml(title || 'Zoom Work Page', fallbackBody || rawTrim);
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
    return s;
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
    if (!skillDef || !skillDef.name) {
      throw new Error('PiHarness.registerSkill requires { name, prompt }');
    }
    const normalized = {
      name: String(skillDef.name),
      description: String(skillDef.description || ''),
      prompt: String(skillDef.prompt || ''),
      modes: Array.isArray(skillDef.modes) ? skillDef.modes : null,
      types: Array.isArray(skillDef.types) ? skillDef.types : null,
    };
    skillRegistry.set(normalized.name, normalized);
    return normalized;
  }

  function getSkills() {
    return [...skillRegistry.values()];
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
   * 9. Built-In Pi Skills (Concise Progressive Prompt Craft)
   * ========================================================================== */

  function registerBuiltInSkills() {
    registerSkill({
      name: 'document-craft',
      description: 'Apple-grade semantic HTML drafting for Zoom Canvas & Paper.',
      modes: ['create', 'edit', 'meeting'],
      types: ['canvas', 'paper', 'notes'],
      prompt: [
        'For documents, call create_document (or edit_active_file) with crisp semantic HTML: <h2> section headings, concise <p> paragraphs, structured <ul>/<li> bullets, <blockquote> callouts for key takeaways, and <strong> emphasis.',
        'Avoid markdown syntax inside html fields. Match the user\'s language (Chinese, English, etc.).',
      ].join(' '),
    });

    registerSkill({
      name: 'keynote-slides',
      description: 'Apple Keynote presentation craft with 5 visual layouts and themes.',
      modes: ['create', 'edit', 'meeting'],
      types: ['slides'],
      prompt: [
        'For slides, call create_slides (or edit_active_file) with 6-8 tightly written Keynote slides.',
        'Choose an intentional theme (studio, midnight, ocean, warm, sage) and vary layouts across cover, bullets, metrics, split, and quote.',
        'Keep headlines punchy (3-7 words), bullets scannable (max 4 per slide), and metrics concrete (value + label + delta). Match the user\'s language.',
      ].join(' '),
    });

    registerSkill({
      name: 'apple-web-studio',
      description: 'Self-contained interactive Apple-grade HTML+CSS+JS webpages.',
      modes: ['create', 'edit', 'meeting'],
      types: ['webpage'],
      prompt: [
        'For webpages, call create_webpage (or edit_active_file) with a complete single-file <!DOCTYPE html> document.',
        'Design to Apple product page standards: generous whitespace, SF Pro system font stack (-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui), responsive CSS Grid/Flexbox, refined color palette, subtle cards/gradients/inline SVG graphics (NO broken external image URLs), and REAL working vanilla JS interactivity (e.g., interactive tabs, live calculator/filter, theme switcher, FAQ accordion, or interactive form feedback). Match the user\'s language.',
      ].join(' '),
    });

    registerSkill({
      name: 'numbers-formulas',
      description: 'Structured spreadsheets powered by real live formulas.',
      modes: ['create', 'edit', 'meeting'],
      types: ['sheets', 'table'],
      prompt: [
        'For spreadsheets, call create_sheet (or edit_active_file) with clear Row 1 headers, realistic domain data in rows 2+, and REAL Excel/Numbers formulas (=SUM(...), =AVERAGE(...), =MIN(...), =MAX(...), =ROUND(...), =IF(...), arithmetic like =B2-C2) for totals, variances, and status columns.',
        'Never hardcode totals that can be formulas. Match the user\'s language.',
      ].join(' '),
    });

    registerSkill({
      name: 'freeform-board',
      description: 'Spatial Freeform whiteboard clustering with color-coded notes.',
      modes: ['create', 'edit', 'meeting'],
      types: ['whiteboard', 'diagram'],
      prompt: [
        'For whiteboards, call create_whiteboard (or edit_active_file) with 6-9 concise sticky notes arranged into clean non-overlapping (x, y) spatial clusters (x in 60..820, y in 60..520, spacing ~260x200) color-coded by theme (yellow=ideas/goals, blue=research/specs, green=actions/wins, pink=risks/questions). Match the user\'s language.',
      ].join(' '),
    });

    registerSkill({
      name: 'workspace-analyst',
      description: 'Grounded Q&A using Zoom Work files and meetings.',
      modes: ['ask'],
      types: null,
      prompt: [
        'Use search_workspace, read_workspace_file, and read_meeting to gather factual evidence from the user\'s workspace before answering.',
        'Give concise, well-structured answers grounded in workspace sources. If the user explicitly asks to create a file (doc, slides, sheet, webpage, whiteboard), call the appropriate creation tool.',
      ].join(' '),
    });
  }

  registerBuiltInTools();
  registerBuiltInSkills();

  /* ==========================================================================
   * 10. System Prompt Composer (Pi Minimalist Philosophy)
   * ========================================================================== */

  function buildSystemPrompt(opts) {
    const mode = opts.mode || 'create';
    const targetType = opts.targetType || null;
    const parts = [
      'You are Zoom Work AI, powered by the Pi Agent Harness.',
      'Be decisive, high-craft, and concise. Match the user\'s language automatically.',
    ];

    if (mode === 'create') {
      parts.push(`The user wants to create a ${targetType || 'workspace'} artifact. Prefer calling the matching create_* tool once with rich, complete, production-quality content rather than replying only with raw text.`);
    } else if (mode === 'edit') {
      parts.push('The user is editing an open file. Inspect the provided file state carefully and call edit_active_file with the complete updated fields and a concise 1-sentence summary.');
    } else if (mode === 'meeting') {
      parts.push(`Create a high-signal follow-up ${targetType || 'canvas'} artifact grounded in the provided meeting context by calling the matching create_* tool.`);
    } else if (mode === 'ask') {
      parts.push('Answer questions accurately using the workspace tools. Cite concrete file/meeting titles naturally in your answer.');
    }

    // Inject relevant registered skills
    const activeSkills = getSkills().filter((sk) => {
      const modeOk = !sk.modes || sk.modes.includes(mode);
      const typeOk = !sk.types || !targetType || sk.types.includes(targetType);
      return modeOk && typeOk;
    });
    if (activeSkills.length) {
      parts.push(activeSkills.map((sk) => sk.prompt).join('\n'));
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

      const ctx = {
        runId,
        mode,
        targetType,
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

      emit({ type: 'agent_start', runId, mode, targetType, model: config.model });

      if (!config.apiKey) {
        const error = 'DeepSeek API key not configured';
        const out = { text: '', reasoning: '', sources, artifact: null, file: null, patch: null, error, aborted: false, mode: 'live' };
        emit({ type: 'agent_end', runId, ...out });
        return out;
      }

      const systemPrompt = buildSystemPrompt(opts);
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
   * 14. Rich Local Fallback Generators (Apple-Grade Before API Key Is Added)
   * ========================================================================== */

  function chooseThemeForTopic(topic) {
    const t = String(topic || '').toLowerCase();
    if (/ai|tech|dark|launch|product|architecture|engineer|keynote|v27/.test(t)) return 'midnight';
    if (/ocean|cloud|global|research|strategy|roadmap|data|saas/.test(t)) return 'ocean';
    if (/brand|design|marketing|culture|offsite|event|creative/.test(t)) return 'warm';
    if (/finance|budget|sustain|health|people|hiring|growth|okr/.test(t)) return 'sage';
    return 'studio';
  }

  function buildLocalDocHtml(title, prompt, sources = []) {
    const cleanPrompt = String(prompt || title).trim();
    const srcNotes = sources.map((s) => `<li><strong>${escHtml(s.title)}</strong> — ${escHtml((s.excerpt || '').slice(0, 180))}</li>`).join('');
    return [
      `<h2>Overview</h2>`,
      `<p>${escHtml(cleanPrompt)}</p>`,
      `<p>This brief aligns goals, scope, and immediate execution steps in one living document so every stakeholder works from the same source of truth.</p>`,
      `<blockquote><strong>Core focus:</strong> Ship a crisp, measurable first milestone while keeping ownership and success criteria transparent.</blockquote>`,
      `<h2>Key Objectives</h2>`,
      `<ul>`,
      `<li><strong>Clarity &amp; alignment:</strong> Define the target outcome, user impact, and key trade-offs up front.</li>`,
      `<li><strong>Execution rhythm:</strong> Sequence milestones into weekly checkpoints with clear decision owners.</li>`,
      `<li><strong>Quality bar:</strong> Validate with real users and close open risks before broad rollout.</li>`,
      `</ul>`,
      srcNotes ? `<h2>Referenced Context</h2><ul>${srcNotes}</ul>` : '',
      `<h2>Next Steps</h2>`,
      `<ol>`,
      `<li>Confirm scope and assign milestone owners by end of week.</li>`,
      `<li>Review open dependencies and lock the delivery schedule.</li>`,
      `<li>Share the updated brief with leadership for sign-off.</li>`,
      `</ol>`,
    ].filter(Boolean).join('\n');
  }

  function buildLocalSlides(title, prompt, sources = []) {
    const theme = chooseThemeForTopic(`${title} ${prompt}`);
    const srcSummary = sources.length
      ? `Grounded in ${sources.map((s) => s.title).join(', ')}`
      : 'Strategic overview, key metrics, and execution plan';
    return {
      theme,
      slides: [
        normalizeSlide({
          layout: 'cover',
          title,
          subtitle: srcSummary,
        }, 0),
        normalizeSlide({
          layout: 'bullets',
          title: 'Strategic Priorities',
          bullets: [
            `Focus squarely on ${title} with clear user-facing outcomes`,
            'Unify cross-functional workflows to eliminate handoff friction',
            'Establish fast weekly feedback loops with measurable checkpoints',
            'Prepare rollout readiness across product, design, and field teams',
          ],
        }, 1),
        normalizeSlide({
          layout: 'metrics',
          title: 'Target Impact',
          subtitle: 'Key performance benchmarks for this initiative',
          metrics: [
            { label: 'Adoption Target', value: '85%', delta: '+24% QoQ' },
            { label: 'Cycle Time', value: '2.4×', delta: 'Faster shipping' },
            { label: 'CSAT Score', value: '4.8/5', delta: '+0.6 pts' },
          ],
        }, 2),
        normalizeSlide({
          layout: 'split',
          title: 'Execution Blueprint',
          left: {
            heading: 'Now · Foundation',
            body: 'Lock core architecture, validate with design partners, and finalize launch assets.',
            bullets: ['Finalize core scope', 'Pilot with early cohort', 'Instrument telemetry'],
          },
          right: {
            heading: 'Next · Scale',
            body: 'Expand availability globally, refine onboarding, and publish customer playbooks.',
            bullets: ['General availability', 'Enablement kit', 'Post-launch review'],
          },
        }, 3),
        normalizeSlide({
          layout: 'quote',
          title: 'Guiding Principle',
          quote: 'Simplicity is the ultimate sophistication — remove everything that stands between an idea and finished work.',
          attribution: `${title} · Working Group`,
        }, 4),
      ],
    };
  }

  function buildLocalSheet(title, prompt, sources = []) {
    const t = `${title} ${prompt}`.toLowerCase();
    if (/budget|finance|cost|marketing|spend|pricing|预算|财务/.test(t)) {
      return normalizeSheetContent({
        columns: ['Category', 'Planned', 'Actual', 'Variance', 'Utilization', 'Status'],
        cells: {
          A1: 'Category', B1: 'Planned', C1: 'Actual', D1: 'Variance', E1: 'Utilization', F1: 'Status',
          A2: 'Product Launch', B2: '48000', C2: '43500', D2: '=B2-C2', E2: '=ROUND(C2/B2*100,1)', F2: '=IF(D2>=0,"Under","Over")',
          A3: 'Events & Keynote', B3: '32000', C3: '29800', D3: '=B3-C3', E3: '=ROUND(C3/B3*100,1)', F3: '=IF(D3>=0,"Under","Over")',
          A4: 'Content & Creative', B4: '24000', C4: '25400', D4: '=B4-C4', E4: '=ROUND(C4/B4*100,1)', F4: '=IF(D4>=0,"Under","Over")',
          A5: 'Paid Campaigns', B5: '36000', C5: '31200', D5: '=B5-C5', E5: '=ROUND(C5/B5*100,1)', F5: '=IF(D5>=0,"Under","Over")',
          A6: 'Research & Testing', B6: '15000', C6: '13900', D6: '=B6-C6', E6: '=ROUND(C6/B6*100,1)', F6: '=IF(D6>=0,"Under","Over")',
          A7: 'Total', B7: '=SUM(B2:B6)', C7: '=SUM(C2:C6)', D7: '=SUM(D2:D6)', E7: '=ROUND(C7/B7*100,1)', F7: '=IF(D7>=0,"On Budget","Over")',
          A8: 'Average', B8: '=AVERAGE(B2:B6)', C8: '=AVERAGE(C2:C6)', D8: '=AVERAGE(D2:D6)', E8: '=ROUND(AVERAGE(E2:E6),1)', F8: '',
        },
        sources,
      });
    }
    return normalizeSheetContent({
      columns: ['Initiative', 'Owner', 'Target', 'Completed', 'Progress %', 'Status'],
      cells: {
        A1: 'Initiative', B1: 'Owner', C1: 'Target', D1: 'Completed', E1: 'Progress %', F1: 'Status',
        A2: title.slice(0, 42), B2: 'S. Bixing', C2: '100', D2: '84', E2: '=ROUND(D2/C2*100,1)', F2: '=IF(E2>=80,"On Track","At Risk")',
        A3: 'Design & Craft Polish', B3: 'Ava Li', C3: '100', D3: '92', E3: '=ROUND(D3/C3*100,1)', F3: '=IF(E3>=80,"On Track","At Risk")',
        A4: 'Engineering Integration', B4: 'Noah Kim', C4: '100', D4: '78', E4: '=ROUND(D4/C4*100,1)', F4: '=IF(E4>=80,"On Track","At Risk")',
        A5: 'Customer Pilot Rollout', B5: 'Olivia Wang', C5: '100', D5: '88', E5: '=ROUND(D5/C5*100,1)', F5: '=IF(E5>=80,"On Track","At Risk")',
        A6: 'Launch Enablement', B6: 'Liam Park', C6: '100', D6: '72', E6: '=ROUND(D6/C6*100,1)', F6: '=IF(E6>=80,"On Track","At Risk")',
        A7: 'Total', B7: '=COUNT(C2:C6)', C7: '=SUM(C2:C6)', D7: '=SUM(D2:D6)', E7: '=ROUND(D7/C7*100,1)', F7: '=IF(E7>=80,"Healthy","Review")',
        A8: 'Average', B8: '', C8: '=AVERAGE(C2:C6)', D8: '=AVERAGE(D2:D6)', E8: '=ROUND(AVERAGE(E2:E6),1)', F8: '',
      },
      sources,
    });
  }

  function buildLocalWhiteboard(title, prompt, sources = []) {
    const srcItems = sources.slice(0, 2).map((s) => `Context: ${s.title}`);
    return {
      notes: normalizeNotes([
        { text: `Goal: ${title}`, color: 'yellow', x: 64, y: 64 },
        { text: String(prompt || 'Core problem statement & user outcome').slice(0, 120), color: 'yellow', x: 324, y: 64 },
        { text: srcItems[0] || 'User insight: simplify first-run workflow', color: 'blue', x: 584, y: 64 },
        { text: 'Action: finalize prototype & review with team', color: 'green', x: 64, y: 268 },
        { text: 'Action: define KPIs and launch readiness checklist', color: 'green', x: 324, y: 268 },
        { text: srcItems[1] || 'Risk: scope creep — keep v1 crisp and focused', color: 'pink', x: 584, y: 268 },
      ]),
    };
  }

  function buildLocalWebpageHtml(title, prompt) {
    const safeTitle = escHtml(title || 'Zoom Work Studio');
    const safeSub = escHtml(String(prompt || 'Designed for clarity, speed, and effortless collaboration.').slice(0, 180));
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeTitle}</title>
<style>
  :root {
    --bg: #fbfbfd; --surface: #ffffff; --surface-2: #f5f5f7;
    --ink: #1d1d1f; --muted: #6e6e73; --accent: #0071e3;
    --accent-soft: rgba(0, 113, 227, 0.1); --shadow: 0 20px 50px rgba(0, 0, 0, 0.06);
  }
  [data-theme="dark"] {
    --bg: #000000; --surface: #141416; --surface-2: #1d1d1f;
    --ink: #f5f5f7; --muted: #a1a1a6; --accent: #2997ff;
    --accent-soft: rgba(41, 151, 255, 0.16); --shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, sans-serif;
    background: var(--bg); color: var(--ink); line-height: 1.5; -webkit-font-smoothing: antialiased;
    transition: background 0.3s ease, color 0.3s ease;
  }
  .nav {
    position: sticky; top: 0; z-index: 10; backdrop-filter: saturate(180%) blur(20px);
    background: color-mix(in srgb, var(--bg) 82%, transparent);
    display: flex; align-items: center; justify-content: space-between;
    padding: 14px clamp(20px, 5vw, 56px);
  }
  .brand { font-weight: 600; font-size: 15px; letter-spacing: -0.02em; }
  .nav-actions { display: flex; gap: 10px; align-items: center; }
  .pill-btn {
    border: 0; border-radius: 999px; padding: 8px 16px; font: inherit; font-size: 13px; font-weight: 500;
    cursor: pointer; background: var(--surface-2); color: var(--ink); transition: transform 0.18s ease, opacity 0.18s ease;
  }
  .pill-btn.primary { background: var(--accent); color: #fff; }
  .pill-btn:hover { opacity: 0.9; transform: translateY(-1px); }
  .hero {
    max-width: 1020px; margin: 0 auto; padding: clamp(56px, 9vw, 108px) 24px 48px; text-align: center;
  }
  .eyebrow {
    display: inline-block; padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 600;
    background: var(--accent-soft); color: var(--accent); letter-spacing: 0.02em; margin-bottom: 18px;
  }
  h1 {
    margin: 0 auto 18px; max-width: 16ch; font-size: clamp(36px, 6vw, 64px);
    line-height: 1.06; letter-spacing: -0.035em; font-weight: 700;
  }
  .lead { margin: 0 auto 30px; max-width: 58ch; font-size: clamp(16px, 2vw, 20px); color: var(--muted); }
  .hero-cta { display: flex; justify-content: center; gap: 12px; flex-wrap: wrap; }
  .metrics {
    max-width: 960px; margin: 20px auto 56px; padding: 0 24px;
    display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;
  }
  .metric-card {
    background: var(--surface); border-radius: 22px; padding: 26px; box-shadow: var(--shadow);
  }
  .metric-val { font-size: 36px; font-weight: 700; letter-spacing: -0.03em; color: var(--accent); }
  .metric-lbl { font-size: 14px; color: var(--muted); margin-top: 4px; }
  .showcase {
    max-width: 960px; margin: 0 auto 64px; padding: 0 24px;
  }
  .tabs {
    display: inline-flex; background: var(--surface-2); padding: 4px; border-radius: 999px; gap: 4px; margin-bottom: 20px;
  }
  .tab {
    border: 0; background: transparent; color: var(--muted); padding: 8px 18px; border-radius: 999px;
    font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; transition: all 0.2s ease;
  }
  .tab.active { background: var(--surface); color: var(--ink); box-shadow: 0 2px 10px rgba(0,0,0,0.08); }
  .panel {
    background: var(--surface); border-radius: 26px; padding: clamp(24px, 4vw, 40px); box-shadow: var(--shadow);
    display: grid; grid-template-columns: 1.2fr 1fr; gap: 28px; align-items: center;
  }
  @media (max-width: 720px) { .panel { grid-template-columns: 1fr; } }
  .panel h2 { margin: 0 0 10px; font-size: 26px; letter-spacing: -0.025em; }
  .panel p { margin: 0; color: var(--muted); font-size: 15px; }
  .visual {
    height: 190px; border-radius: 18px;
    background: radial-gradient(circle at 20% 20%, #38bdf8, transparent 55%),
                radial-gradient(circle at 80% 75%, #818cf8, transparent 55%), #0f172a;
    display: flex; align-items: flex-end; padding: 18px; color: #fff; font-weight: 600; font-size: 14px;
  }
  .cta-box {
    max-width: 720px; margin: 0 auto 72px; padding: 36px 28px; text-align: center;
    background: var(--surface-2); border-radius: 28px;
  }
  .cta-form { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-top: 18px; }
  .cta-form input {
    border: 0; border-radius: 999px; padding: 11px 18px; min-width: 240px; font: inherit; font-size: 14px;
    background: var(--surface); color: var(--ink); outline: none;
  }
  .status-msg { margin-top: 12px; font-size: 13px; color: var(--accent); min-height: 20px; font-weight: 500; }
${CLOSE_STYLE}
</head>
<body>
  <header class="nav">
    <div class="brand">${safeTitle}</div>
    <div class="nav-actions">
      <button type="button" class="pill-btn" id="themeToggle">Dark mode</button>
      <a href="#signup" class="pill-btn primary" style="text-decoration:none">Get started</a>
    </div>
  </header>

  <section class="hero">
    <span class="eyebrow">Interactive Preview</span>
    <h1>${safeTitle}</h1>
    <p class="lead">${safeSub}</p>
    <div class="hero-cta">
      <a href="#features" class="pill-btn primary" style="text-decoration:none;padding:12px 24px">Explore highlights</a>
      <a href="#signup" class="pill-btn" style="text-decoration:none;padding:12px 24px">Request access</a>
    </div>
  </section>

  <section class="metrics" aria-label="Highlights">
    <div class="metric-card"><div class="metric-val">10×</div><div class="metric-lbl">Faster workflow from draft to launch</div></div>
    <div class="metric-card"><div class="metric-val">99.9%</div><div class="metric-lbl">Reliable workspace sync across teams</div></div>
    <div class="metric-card"><div class="metric-val">100%</div><div class="metric-lbl">Self-contained responsive web craft</div></div>
  </section>

  <section class="showcase" id="features">
    <div class="tabs" role="tablist">
      <button type="button" class="tab active" data-tab="0" role="tab">Overview</button>
      <button type="button" class="tab" data-tab="1" role="tab">Architecture</button>
      <button type="button" class="tab" data-tab="2" role="tab">Rollout</button>
    </div>
    <div class="panel">
      <div>
        <h2 id="tabTitle">Designed for clarity</h2>
        <p id="tabBody">Every detail is structured so visitors immediately grasp the core value proposition without visual clutter.</p>
      </div>
      <div class="visual" id="tabVisual">01 · Core Experience</div>
    </div>
  </section>

  <section class="cta-box" id="signup">
    <h2 style="margin:0 0 8px;letter-spacing:-0.025em">Stay in the loop</h2>
    <p style="margin:0;color:var(--muted);font-size:15px">Enter an email to test the interactive confirmation flow.</p>
    <form class="cta-form" id="signupForm">
      <input type="email" id="emailInput" placeholder="alex@company.com" required />
      <button type="submit" class="pill-btn primary" style="padding:11px 22px">Notify me</button>
    </form>
    <div class="status-msg" id="statusMsg" role="status"></div>
  </section>

  <script>
    (function () {
      var slides = [
        { title: 'Designed for clarity', body: 'Every detail is structured so visitors immediately grasp the core value proposition without visual clutter.', label: '01 · Core Experience', bg: 'radial-gradient(circle at 20% 20%, #38bdf8, transparent 55%), radial-gradient(circle at 80% 75%, #818cf8, transparent 55%), #0f172a' },
        { title: 'Built to scale', body: 'Responsive layout tokens adapt gracefully across desktop, tablet, and mobile viewports with zero external dependencies.', label: '02 · Modular System', bg: 'radial-gradient(circle at 25% 30%, #34d399, transparent 55%), radial-gradient(circle at 80% 70%, #0ea5e9, transparent 55%), #0b1120' },
        { title: 'Ready to share', body: 'Publish or export clean HTML anytime, or iterate live with DeepSeek AI directly from Zoom Work.', label: '03 · Instant Publish', bg: 'radial-gradient(circle at 30% 25%, #f472b6, transparent 55%), radial-gradient(circle at 75% 75%, #f59e0b, transparent 55%), #18181b' }
      ];
      var tabs = document.querySelectorAll('.tab');
      tabs.forEach(function (btn) {
        btn.addEventListener('click', function () {
          tabs.forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          var item = slides[Number(btn.dataset.tab)] || slides[0];
          document.getElementById('tabTitle').textContent = item.title;
          document.getElementById('tabBody').textContent = item.body;
          var vis = document.getElementById('tabVisual');
          vis.textContent = item.label;
          vis.style.background = item.bg;
        });
      });
      var themeBtn = document.getElementById('themeToggle');
      themeBtn.addEventListener('click', function () {
        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
        themeBtn.textContent = dark ? 'Dark mode' : 'Light mode';
      });
      document.getElementById('signupForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var email = document.getElementById('emailInput').value.trim();
        document.getElementById('statusMsg').textContent = 'Added ' + email + ' to the launch list.';
        document.getElementById('emailInput').value = '';
      });
    })();
  ${CLOSE_SCRIPT}
</body>
</html>`;
  }

  function buildLocalArtifactContent(type, title, prompt, sources = []) {
    if (type === 'slides') return normalizeContent('slides', { ...buildLocalSlides(title, prompt, sources), sources }, title);
    if (type === 'webpage') return normalizeContent('webpage', { html: buildLocalWebpageHtml(title, prompt), sources }, title);
    if (type === 'sheets' || type === 'table') return buildLocalSheet(title, prompt, sources);
    if (type === 'whiteboard' || type === 'diagram') return normalizeContent(type, { ...buildLocalWhiteboard(title, prompt, sources), sources }, title);
    return normalizeContent(type, { html: buildLocalDocHtml(title, prompt, sources), sources }, title);
  }

  function applyLocalEdit(file, instruction, selection) {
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
            ? { layout: 'metrics', title: newTitle, metrics: [{ label: 'Target', value: '95%', delta: '+12%' }, { label: 'Velocity', value: '2.1×', delta: 'QoQ' }, { label: 'Adoption', value: '88%', delta: 'Active' }] }
            : layout === 'quote'
              ? { layout: 'quote', title: newTitle, quote: inst, attribution: file.name }
              : { layout: 'bullets', title: newTitle, bullets: [inst, 'Align owners and milestones', 'Measure impact in next review'] },
          next.slides.length
        ));
      }
      return { patch: { content: next }, summary: `Updated deck (${next.slides.length} slides, ${next.theme} theme).` };
    }

    if (file.type === 'webpage') {
      let html = cur.html || buildLocalWebpageHtml(file.name, inst);
      if (/dark|暗色|深色/.test(low) && !/data-theme="dark"/.test(html)) {
        html = html.replace('<html ', '<html data-theme="dark" ');
      } else {
        const banner = `<section style="max-width:960px;margin:0 auto 48px;padding:28px;border-radius:24px;background:var(--surface,#fff);box-shadow:0 16px 40px rgba(0,0,0,0.06)"><h2 style="margin:0 0 8px;letter-spacing:-0.02em">${escHtml(titleFromPrompt(inst, 'Highlight'))}</h2><p style="margin:0;color:var(--muted,#6e6e73)">${escHtml(inst)}</p></section>`;
        html = html.includes('</body>') ? html.replace('</body>', banner + '\n</body>') : html + banner;
      }
      return { patch: { content: normalizeContent('webpage', { html, sources: cur.sources }, file.name) }, summary: `Applied webpage update: ${inst.slice(0, 60)}.` };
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
        cells[`B${nextRow}`] = '15000';
        cells[`C${nextRow}`] = '14200';
        cells[`D${nextRow}`] = `=B${nextRow}-C${nextRow}`;
      }
      return { patch: { content: normalizeSheetContent({ cells, rows: cur.rows, cols: cur.cols, sources: cur.sources }) }, summary: `Added row ${nextRow} with live formulas.` };
    }

    if (file.type === 'whiteboard' || file.type === 'diagram') {
      const existing = [...(cur.notes || [])];
      const baseY = existing.length ? Math.max(...existing.map((n) => Number(n.y) || 0)) + 216 : 64;
      const topic = file.name || titleFromPrompt(inst, 'Brainstorm');
      const additions = /brainstorm|idea|cluster|脑暴|灵感|头脑风暴/.test(low)
        ? [
            { text: `Opportunity: streamline ${topic}`, color: 'yellow', x: 64, y: baseY },
            { text: 'User insight: reduce friction in first 60 seconds', color: 'blue', x: 324, y: baseY },
            { text: 'Quick win: ship measurable pilot this sprint', color: 'green', x: 584, y: baseY },
            { text: 'Open risk: validate edge cases before launch', color: 'pink', x: 844, y: baseY },
          ]
        : [
            { text: inst, color: 'yellow', x: 64, y: baseY },
            { text: `Next step for: ${inst.slice(0, 56)}`, color: 'green', x: 324, y: baseY },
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
        replacement = `${targetText} Specifically, this aligns ownership, measurable milestones, and clear review checkpoints so the team can execute without friction.`;
      } else {
        // Rewrite / polish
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
            sources: finalContent.sources,
          });
          reportChunk({
            content: norm,
            evaluated: evalSheet(norm.cells),
            progress: Number(((i + 1) / total).toFixed(3)),
            activeCell: ref,
          });
          if (!instant && i < entries.length - 1) {
            await sleep(String(val).startsWith('=') ? 28 : 18, signal);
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
        const frames = Math.min(36, Math.max(14, Math.ceil(fullHtml.length / 220)));
        const step = Math.max(60, Math.ceil(fullHtml.length / frames));
        let frameIdx = 0;
        let lastPreviewAt = Date.now();
        for (let pos = step; pos < fullHtml.length; pos += step) {
          checkAborted(signal);
          frameIdx++;
          const slice = fullHtml.slice(0, pos);
          const now = Date.now();
          const boundaryHit = /(<\/style>|<\/head>|<\/header>|<\/section>|<\/main>|<\/body>|<\/html>)/i.test(slice.slice(-step - 24));
          const previewReady = boundaryHit || (now - lastPreviewAt >= 300) || frameIdx % 6 === 0;
          if (previewReady) lastPreviewAt = now;
          reportChunk({
            content: { html: slice, body: stripHtml(slice).slice(0, 1200), sources: finalContent.sources },
            progress: Number(Math.min(0.98, pos / Math.max(1, fullHtml.length)).toFixed(3)),
            previewReady,
          });
          await sleep(20, signal);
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

  // 1) streamAsk({ prompt, history, context, workspace, signal, onEvent })
  function streamAsk(opts = {}) {
    const prompt = String(opts.prompt ?? opts.question ?? '').trim();
    const history = Array.isArray(opts.history) ? opts.history : [];
    const attached = normalizeContextSources(opts.context, opts.sources);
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
          mode: 'live',
          error: res.error,
          aborted: res.aborted,
        };
      }

      // Rich offline streaming Ask experience
      const instant = Boolean(opts.instant);
      emit({ type: 'agent_start', runId, mode: 'ask', targetType: null, model: 'local' });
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

  // 2) streamCreate({ prompt, docType, context, workspace, signal, onEvent })
  function streamCreate(opts = {}) {
    const prompt = String(opts.prompt || '').trim();
    const templateTitle = Array.isArray(opts.template) ? opts.template[0] : (opts.template?.title || '');
    const docType = inferArtifactType(prompt, opts.docType || opts.type || opts.template?.[1]);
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

      emit({ type: 'agent_start', runId, mode: 'create', targetType: docType, model: isConfigured() ? getConfig().model : 'local' });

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

          if (isDirectStreamType) {
            // Direct live token-by-token streaming from DeepSeek SSE!
            const stepId = 'stream_doc';
            emit({ type: 'step_start', runId, id: stepId, label: stepMeta.label, icon: stepMeta.icon });

            const directSystem = docType === 'webpage'
              ? [
                  'You are Zoom Work AI Web Studio.',
                  'Output format MUST be:\nTITLE: <concise page title>\n---\n<!DOCTYPE html>...',
                  'Build a complete, self-contained Apple-grade responsive HTML5 page with embedded <style> and interactive <script>. No markdown code fences, no broken external image URLs. Match the user\'s language.',
                ].join('\n')
              : [
                  `You are Zoom Work AI drafting a ${docType === 'paper' ? 'Paper memo' : 'Canvas brief'}.`,
                  'Output format MUST be:\nTITLE: <concise document title>\n---\n<h2>...</h2><p>...</p><ul><li>...</li></ul>...',
                  'Write crisp, structured semantic HTML directly (<h2>, <h3>, <p>, <ul><li>, <ol><li>, <blockquote>, <strong>, <em>). No markdown code fences. Match the user\'s language.',
                ].join('\n');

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

            const systemPrompt = buildSystemPrompt({ mode: 'create', targetType: docType });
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
              parsedArgs = buildLocalArtifactContent(docType, title, prompt, sources);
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

          const out = { title, docType, content: finalContent, reasoning, steps, summary, suggestions, sources, mode: 'live', error: null, aborted: false };
          emit({ type: 'agent_end', runId, text: summary, reasoning, sources, artifact: finalContent, file: null, patch: null, error: null, aborted: false, mode: 'live' });
          return out;
        } catch (err) {
          endThink();
          const aborted = err?.name === 'AbortError' || controller.signal.aborted;
          const errorMsg = aborted ? null : String(err?.message || err);
          if (aborted) emit({ type: 'aborted', runId });
          const out = { title, docType, content: finalContent || partialContent, reasoning, steps, summary, suggestions, sources, mode: 'live', error: errorMsg, aborted };
          emit({ type: 'agent_end', runId, text: summary, reasoning, sources, artifact: out.content, file: null, patch: null, error: errorMsg, aborted, mode: 'live' });
          return out;
        }
      }

      // Rich offline streaming Create experience (live Thinking -> Steps -> Character/Slide/Cell/Code/Note Streaming!)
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

        // 2. Step 1: Analyze structure
        const planStep = { id: 'analyze_structure', label: 'Analyzing structure', icon: 'lightbulb' };
        emit({ type: 'step_start', runId, ...planStep });
        if (!instant) await sleep(90, controller.signal);
        steps.push({ ...planStep, detail: title, done: true });
        emit({ type: 'step_done', runId, id: planStep.id, label: planStep.label, detail: title });

        // 3. Step 2: Live document production stream
        const prodMeta = stepMetaForDocType(docType);
        const prodStep = { id: 'produce_doc', label: prodMeta.label, icon: prodMeta.icon };
        emit({ type: 'step_start', runId, ...prodStep });

        const targetContent = buildLocalArtifactContent(docType, title, prompt, sources);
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
            ? `${Object.keys(finalContent.cells || {}).length} cells · live formulas`
            : docType === 'whiteboard' || docType === 'diagram'
              ? `${finalContent.notes.length} notes`
              : docType === 'webpage'
                ? 'Interactive HTML ready'
                : `${stripHtml(finalContent.html).split(/\s+/).filter(Boolean).length} words`;
        steps.push({ ...prodStep, detail: prodDetail, done: true });
        emit({ type: 'step_done', runId, id: prodStep.id, label: prodStep.label, detail: prodDetail });

        const out = { title, docType, content: finalContent, reasoning, steps, summary, suggestions, sources, mode: 'local', error: null, aborted: false };
        emit({ type: 'agent_end', runId, text: summary, reasoning, sources, artifact: finalContent, file: null, patch: null, error: null, aborted: false, mode: 'local' });
        return out;
      } catch (err) {
        const aborted = err?.name === 'AbortError' || controller.signal.aborted;
        const errorMsg = aborted ? null : String(err?.message || err);
        if (aborted) emit({ type: 'aborted', runId });
        const out = { title, docType, content: finalContent || partialContent, reasoning, steps, summary, suggestions, sources, mode: 'local', error: errorMsg, aborted };
        emit({ type: 'agent_end', runId, text: summary, reasoning, sources, artifact: out.content, file: null, patch: null, error: errorMsg, aborted, mode: 'local' });
        return out;
      }
    });

    activeRunHandle = handle;
    handle.finally(() => { if (activeRunHandle === handle) activeRunHandle = null; });
    return handle;
  }

  // 3) streamEdit({ prompt, docType, title, currentContent, history, signal, onEvent })
  function streamEdit(opts = {}) {
    const file = opts.file || null;
    const prompt = String(opts.prompt ?? opts.instruction ?? '').trim();
    const docType = opts.docType || file?.type || 'canvas';
    const title = String(opts.title || file?.name || 'Untitled').trim();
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

      emit({ type: 'agent_start', runId, mode: 'edit', targetType: docType, model: isConfigured() ? getConfig().model : 'local' });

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

          const stepId = 'apply_edit';
          emit({ type: 'step_start', runId, id: stepId, label: 'Applying live edits', icon: 'wand.and.stars' });

          const messages = [];
          if (isDirectHtml) {
            const sys = docType === 'webpage'
              ? [
                  'You are Zoom Work AI Web Studio editing an existing webpage.',
                  'Output format MUST be:\nREPLY: <1 concise sentence describing what you changed>\n---\n<!DOCTYPE html>...',
                  'Return the full updated self-contained HTML5 page without markdown fences. Match the user\'s language.',
                ].join('\n')
              : [
                  `You are Zoom Work AI editing an existing ${docType === 'paper' ? 'Paper memo' : 'Canvas document'}.`,
                  'Output format MUST be:\nREPLY: <1 concise sentence describing what you changed>\n---\n<h2>...</h2><p>...</p>...',
                  'Return the complete updated semantic HTML cleanly without markdown fences. Match the user\'s language.',
                ].join('\n');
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
            const sys = buildSystemPrompt({ mode: 'edit', targetType: docType });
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
              const localRes = applyLocalEdit(tempFile, prompt, selection);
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

          const out = { content: finalContent, mode: editMode, reply: streamedReply || reply, reasoning, steps, suggestions, summary: reply, replacement, runtimeMode: 'live', error: null, aborted: false };
          emit({ type: 'agent_end', runId, text: out.reply, reasoning, sources: [], artifact: { content: finalContent }, file: null, patch: { content: finalContent }, summary: reply, replacement, error: null, aborted: false, mode: 'live' });
          return out;
        } catch (err) {
          endThink();
          const aborted = err?.name === 'AbortError' || controller.signal.aborted;
          const errorMsg = aborted ? null : String(err?.message || err);
          if (aborted) emit({ type: 'aborted', runId });
          const out = { content: partialContent || finalContent, mode: editMode, reply, reasoning, steps, suggestions, summary: reply, replacement, runtimeMode: 'live', error: errorMsg, aborted };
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
        const localRes = applyLocalEdit(tempFile, prompt, selection);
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

        const out = { content: finalContent, mode: editMode, reply, reasoning, steps, suggestions, summary: replyText, replacement, runtimeMode: 'local', error: null, aborted: false };
        emit({ type: 'agent_end', runId, text: reply, reasoning, sources: [], artifact: { content: finalContent }, file: null, patch: { content: finalContent }, summary: replyText, replacement, error: null, aborted: false, mode: 'local' });
        return out;
      } catch (err) {
        const aborted = err?.name === 'AbortError' || controller.signal.aborted;
        const errorMsg = aborted ? null : String(err?.message || err);
        if (aborted) emit({ type: 'aborted', runId });
        const out = { content: partialContent || finalContent, mode: editMode, reply, reasoning, steps, suggestions, summary: reply, replacement, runtimeMode: 'local', error: errorMsg, aborted };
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

    // Pi Agent Core & extensibility
    run,
    abortActive,
    getActiveRun,
    subscribe,
    registerTool,
    unregisterTool,
    getTools,
    registerSkill,
    getSkills,

    // Real-time conversational & document streaming engine
    streamAsk,
    streamCreate,
    streamEdit,

    // High-level product workflows (100% backwards-compatible)
    generateArtifact,
    askWorkspace,
    editFile,
    meetingFollowUp,

    // Formula engine & schema helpers
    evalCell,
    evalSheet,
    normalizeContent,
    extractCleanHtml,
  });
})();
