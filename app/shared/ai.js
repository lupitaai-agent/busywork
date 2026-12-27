/* The Studio's line to the AI. Claude (Anthropic), with the owner's own API key, is the default; Ollama runs
   a model on this computer (free, no key) and speaks the same Messages format at its own address. Aethir's Mesh
   is built in too but not offered for now (its service did not answer in December 2026).
   Raw HTTP on purpose: the tools run from a downloaded folder with no build step or libraries,
   so the official SDK can't be bundled. The request shape follows the Messages API reference.
   Each key lives in this browser or app only (never in the shared business folder) and is sent only to its own supplier. */
(function () {
  'use strict';
  const BW = window.BW;
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { if (v == null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private window */ } },
  };

  // Prices per million tokens (Anthropic API list prices). Haiku's cache-read price is an estimate.
  const MODELS = [
    { supplier: 'anthropic', id: 'claude-opus-5-5', name: 'Best quality', model: 'Claude Opus 5.5', input: 4, output: 20, cacheRead: 0.2, web: 'web_search_20260209', fetch: 'web_fetch_20260209', fallbacks: true },
    { supplier: 'anthropic', id: 'claude-sonnet-5-5', name: 'Balanced', model: 'Claude Sonnet 5.5', input: 2, output: 10, cacheRead: 0.1, web: 'web_search_20260209', fetch: 'web_fetch_20260209', fallbacks: true },
    { supplier: 'anthropic', id: 'claude-haiku-5-5', name: 'Fast and cheap', model: 'Claude Haiku 5.5', input: 0.1, output: 0.5, cacheRead: 0.01, long: 5, web: 'web_search_20250305', fetch: null, fallbacks: false },
    // Aethir Mesh (prices from mesh.aethir.com/models, 4 December 2026). No web search of their own: the app's
    // browser does the reading. tools/vision are what the test bench found (busywork-olaf/tools/testbench.js);
    // null means not tested yet. maxOut is the longest answer asked for.
    { supplier: 'aethir', id: 'deepseek-v4-pro', name: 'Best quality', model: 'DeepSeek V4 Pro', input: 0.98, output: 1.96, cacheRead: 0.98, web: null, fetch: null, fallbacks: false, tools: null, vision: true, maxOut: 32000 },
    { supplier: 'aethir', id: 'kimi-k2.6', name: 'Balanced', model: 'Kimi K2.6', input: 0.72, output: 3, cacheRead: 0.72, web: null, fetch: null, fallbacks: false, tools: null, vision: true, maxOut: 32000 },
    { supplier: 'aethir', id: 'glm-5.1', name: 'Steady', model: 'GLM 5.1', input: 0.58, output: 2.31, cacheRead: 0.58, web: null, fetch: null, fallbacks: false, tools: null, vision: true, maxOut: 16000 },
    { supplier: 'aethir', id: 'MiniMax-M2.7', name: 'Fast and cheap', model: 'MiniMax M2.7', input: 0.31, output: 1.25, cacheRead: 0.31, web: null, fetch: null, fallbacks: false, tools: null, vision: false, maxOut: 16000 },
    // On this computer, through Ollama: free, and nothing leaves the computer. Passed all five test-bench tests on
    // 5 December 2026 (M4 Pro, 48 GB). size: the download in GB; memory: what the computer needs, in GB.
    // The first choice (owner, 6 December 2026): NVIDIA Nemotron 3.5 Bolt. Same eight checks three times over: about ten times
    // faster than Qwen 3.5 9B, all passed except marking a Publish click as final itself (1 of 3); the desktop browser asks the
    // owner before every publish, send, pay or delete button anyway (desktop/main.js FINAL_WORDS), whatever the model says.
    { supplier: 'local', id: 'nemotron-3.5-bolt:e4b', name: 'Fastest on this computer', model: 'Nemotron 3.5 Bolt', input: 0, output: 0, cacheRead: 0, web: null, fetch: null, fallbacks: false, tools: true, vision: true, maxOut: 16000, size: 7.2, memory: 16, first: true },
    { supplier: 'local', id: 'qwen3.6:35b', name: 'Best on this computer', model: 'Qwen 3.6 35B', input: 0, output: 0, cacheRead: 0, web: null, fetch: null, fallbacks: false, tools: true, vision: true, maxOut: 16000, size: 23, memory: 32 },
    // The same eight checks, all passed three times out of three (5 December 2026), on a computer with 16 GB or more.
    { supplier: 'local', id: 'qwen3.5:9b', name: 'For 16 GB computers', model: 'Qwen 3.5 9B', input: 0, output: 0, cacheRead: 0, web: null, fetch: null, fallbacks: false, tools: true, vision: true, maxOut: 16000, size: 7.6, memory: 16 },
    // On the person's own Ollama account: the model runs on Ollama's servers, reached through the Ollama app (signed in).
    // cloud: no download and no memory needed. Not yet run through the test bench (it needs an account).
    { supplier: 'local', id: 'kimi-k3:cloud', name: 'Biggest, on your Ollama account', model: 'Kimi K3', input: 0, output: 0, cacheRead: 0, web: null, fetch: null, fallbacks: false, tools: true, vision: true, maxOut: 16000, cloud: true },
    { supplier: 'local', id: 'glm-5.4:cloud', name: 'Steady, on your Ollama account', model: 'GLM 5.4', input: 0, output: 0, cacheRead: 0, web: null, fetch: null, fallbacks: false, tools: true, vision: false, maxOut: 16000, cloud: true },
  ];

  /* Busy Business (December 2026). `id` stays the app's own handle, so saved choices and conversations keep working; `api` is
     what goes to Anthropic, always the newest model of its line (ai.latest looks for a newer one once a day). The Ollama account
     models are paid with credits there: prices per million tokens from ollama.com/pricing, 26 December 2026. Not yet run
     through the test bench. The other suites keep the list above as it is. */
  const BIZ = !!BW.biz, CLOUD = { 'glm-5.3-flash': [0.15, 0.5], 'deepseek-v4.1-flash': [0.3, 1.2], 'glm-5.4': [1.4, 4.4], 'kimi-k3': [3, 15], gemma4: [0.14, 0.4], 'gpt-oss:20b': [0.07, 0.3], 'nemotron-3.5-super': [0.19, 0.63] };
  // A cloud model with no known price counts as the most expensive one, so the monthly limit never comes too late.
  const cloudPrice = (id) => { const n = String(id).replace(/[:-]cloud$/, ''); return CLOUD[n] || CLOUD[n.split(':')[0]] || CLOUD['kimi-k3']; };
  if (BIZ) {
    const find = (id) => MODELS.find((m) => m.id === id);
    Object.assign(find('claude-opus-5-5'), { api: 'claude-opus-5-6', model: 'Claude Opus 5.6', line: 'opus' });
    Object.assign(find('claude-sonnet-5-5'), { api: 'claude-sonnet-5-6', model: 'Claude Sonnet 5.6', line: 'sonnet' });
    Object.assign(find('claude-haiku-5-5'), { line: 'haiku' });
    MODELS.filter((m) => m.cloud).forEach((m) => { const [i, o] = cloudPrice(m.id); Object.assign(m, { input: i, output: o, cacheRead: i, tools: null, name: m.id === 'kimi-k3:cloud' ? 'Biggest' : 'Steady' }); });
    const cloud = (id, name, model) => { const [i, o] = cloudPrice(id); return { supplier: 'local', id: id + ':cloud', name, model, input: i, output: o, cacheRead: i, web: null, fetch: null, fallbacks: false, tools: null, vision: true, maxOut: 16000, cloud: true }; };
    MODELS.splice(MODELS.findIndex((m) => m.cloud), 0, cloud('glm-5.3-flash', 'Lowest price', 'GLM 5.3 Flash'), cloud('deepseek-v4.1-flash', 'Quick', 'DeepSeek V4.1 Flash'));
  }
  const apiId = (m) => m.api || m.id;
  // From the 5.5 models on (Fable: 5.1), Claude checks that a conversation was not changed since it thought. Busy takes old
  // pictures out of long conversations, so it asks for the thinking that no longer fits to be left out instead of a refusal.
  const BOUND = /^claude-(?:(?:fable|mythos)-5-[1-9]|(?:opus|sonnet|haiku)-5-[5-9]|[a-z]+-[6-9])(?:-|$)/;

  // Who answers. A model says which supplier it belongs to; each supplier has its own key.
  const SUPPLIERS = {
    anthropic: { id: 'anthropic', name: 'Claude', maker: 'Anthropic', keyName: 'bw.claudeKey', looks: /^sk-ant-/, hint: 'sk-ant-…', console: 'https://console.anthropic.com', usage: 'console.anthropic.com → Usage' },
    aethir: { id: 'aethir', hidden: true, name: 'Aethir', maker: 'Aethir Mesh', keyName: 'bw.key.aethir', looks: /^\S{16,}$/, hint: 'your Mesh API key', console: 'https://mesh.aethir.com/api-keys', usage: 'mesh.aethir.com → Billing', url: 'https://mesh-api.aethir.com/v1/messages' },
    // Ollama on this computer speaks the same Messages format, needs no key and costs nothing. hidden: a supplier not offered.
    local: { id: 'local', name: 'Ollama', maker: 'On this computer or your Ollama account', keyName: 'bw.key.local', looks: /^/, hint: '', keyless: true, console: 'https://ollama.com/download', usage: 'free', url: 'http://localhost:11434/v1/messages' },
  };

  /* What we recommend (owner, 6 December 2026): start with Nemotron 3.5 Bolt on this computer (free) or Claude Haiku (paid,
     cheap): together enough for most jobs. For tougher jobs: Qwen 3.6 35B on this computer (free), Claude Sonnet or Kimi K3 (paid). */
  const PICKS = { everyday: ['nemotron-3.5-bolt:e4b', 'claude-haiku-5-5'], tougher: ['qwen3.6:35b', 'claude-sonnet-5-5', 'kimi-k3:cloud'] };
  const START = { anthropic: 'claude-haiku-5-5', local: 'nemotron-3.5-bolt:e4b' };

  /* The owner's own choice of model (6 December 2026): any model their Ollama or Claude account offers, beside ours.
     Our suggestions stay first, as they are tested with the experts. A model the owner adds is kept in bw.customModels
     ([{ supplier, id, model }]) and marked as not tested. Prices of a Claude model we do not list are estimated from its
     family for the monthly limit; the bill itself is at the owner's Claude account. */
  const CUSTOM = 'bw.customModels';
  const guessPrice = (id) => (BIZ && /fable-5-2|mythos-5-2/.test(id) ? [8, 40] : BIZ && /opus-5-[5-9]/.test(id) ? [4, 20] : BIZ && /sonnet-5/.test(id) ? [2, 10] : BIZ && /haiku-5/.test(id) ? [0.5, 2.5] : /fable|mythos/.test(id) ? [10, 50] : /opus/.test(id) ? [5, 25] : /sonnet/.test(id) ? [3, 15] : /haiku/.test(id) ? [1, 5] : [5, 25]);
  function customModel(c) {
    if (c.supplier === 'anthropic') {
      const [i, o] = guessPrice(c.id);
      return { supplier: 'anthropic', id: c.id, name: 'Your choice', model: c.model || c.id, input: i, output: o, cacheRead: i / 10, web: 'web_search_20250305', fetch: null, fallbacks: false, tools: null, custom: true };
    }
    const [ci, co] = BIZ && /[:-]cloud$/.test(c.id) ? cloudPrice(c.id) : [0, 0];
    return { supplier: 'local', id: c.id, name: 'Your choice', model: c.model || c.id, input: ci, output: co, cacheRead: ci, web: null, fetch: null, fallbacks: false, tools: null, vision: false, maxOut: 16000, cloud: /[:-]cloud$/.test(c.id), custom: true };
  }
  const customList = () => { try { return JSON.parse(ls.get(CUSTOM) || '[]').filter((c) => c && c.id && SUPPLIERS[c.supplier]); } catch (e) { return []; } };
  customList().forEach((c) => { if (!MODELS.some((m) => m.id === c.id)) MODELS.push(customModel(c)); });
  // How far apart two names are (letters to change, add or drop): for "Did you mean …?" when a name is typed.
  function dist(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0]; row[0] = i;
      for (let j = 1; j <= b.length; j++) { const t = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
    }
    return row[b.length];
  }

  // Which model fits this computer: the first choice when the memory runs it, else the biggest one its memory runs well. null: too little memory (use an account).
  const fitsHere = (gb) => MODELS.find((m) => m.first && m.memory <= (gb || 0)) || MODELS.filter((m) => m.supplier === 'local' && !m.cloud && m.memory <= (gb || 0)).sort((a, b) => b.memory - a.memory)[0] || null;
  const API = 'https://api.anthropic.com/v1/messages';
  // How a request reaches Claude. `direct` goes from this browser to Anthropic with the owner's own
  // key: the only way today. `proxy(url)` sends the same request to a server that holds the key
  // instead (a hosted Busy, an office server), so no key is needed in the browser. A shell can
  // bring its own through window.BW_HOST.aiTransport. A transport is
  //   { name, needsKey, send(body, { key, beta, signal }) -> a fetch Response with the API's SSE stream }
  const transports = {
    direct: {
      name: 'direct', needsKey: true,
      send(body, { key, beta, signal }) {
        const headers = {
          'content-type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2026-10-21',
          'anthropic-dangerous-direct-browser-access': 'true',
        };
        if (beta) headers['anthropic-beta'] = beta;
        return fetch(API, { method: 'POST', headers, body: JSON.stringify(body), signal });
      },
    },
    // Aethir's Mesh: its own address, the key as a bearer token. Its server does not answer a browser page
    // (no CORS), and its docs ask that keys stay out of web pages, so in the Mac and Windows app the request
    // goes through the app itself (window.BW_HOST.aiRelay); in a plain browser it is tried directly.
    aethir: {
      name: 'aethir', needsKey: true,
      send(body, { key, signal }) {
        const host = window.BW_HOST;
        if (host && host.aiRelay) return host.aiRelay('aethir', body, key, signal);
        return fetch(SUPPLIERS.aethir.url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify(body), signal });
      },
    },
    // Ollama on this computer: no key. Its server refuses pages opened from a file, so in the Mac and Windows app
    // the request goes through the app (window.BW_HOST.aiRelay); a page from a web address may call it directly.
    local: {
      name: 'local', needsKey: false,
      send(body, { signal }) {
        const host = window.BW_HOST;
        if (host && host.aiRelay) return host.aiRelay('local', body, '', signal);
        return fetch(SUPPLIERS.local.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal });
      },
    },
    proxy: (url) => ({
      name: 'proxy', needsKey: false,
      send(body, { beta, signal }) {
        const headers = { 'content-type': 'application/json', 'anthropic-version': '2026-10-21' };
        if (beta) headers['anthropic-beta'] = beta;
        return fetch(url, { method: 'POST', credentials: 'include', headers, body: JSON.stringify(body), signal });
      },
    }),
  };

  // The newest models the account told us about last time; ours stays known, to go back to.
  function useLatest(found) {
    for (const m of MODELS.filter((x) => x.line)) {
      const f = found[m.line];
      if (m.ours) { m.api = m.ours; m.model = m.oursName; delete m.ours; delete m.oursName; }
      if (f && f.id && f.id !== apiId(m)) Object.assign(m, { ours: apiId(m), oursName: m.model, api: f.id, model: f.model });
    }
  }
  if (BIZ) try { useLatest(JSON.parse(ls.get('bw.claudeLatest') || '{}')); } catch (e) { /* ours it is */ }
  function backToOurs(m) {
    let kept = {}; try { kept = JSON.parse(ls.get('bw.claudeLatest') || '{}'); } catch (e) { /* start again */ }
    kept.no = (kept.no || []).concat(apiId(m)); delete kept[m.line];
    ls.set('bw.claudeLatest', JSON.stringify(kept)); useLatest(kept);
  }

  const month = () => new Date().toISOString().slice(0, 7);
  const spend = () => { try { return JSON.parse(ls.get('bw.aiSpend') || '{}'); } catch (e) { return {}; } };

  const supplierOf = (m) => SUPPLIERS[(m && m.supplier) || 'anthropic'] || SUPPLIERS.anthropic;
  const ai = {
    MODELS,
    SUPPLIERS,
    PICKS,
    // The model a supplier starts on: our everyday pick.
    startOf(id) { return MODELS.find((m) => m.id === START[id]) || this.modelsOf(id)[0]; },
    transports,
    transport: (window.BW_HOST && window.BW_HOST.aiTransport) || transports.direct,
    // The supplier of the chosen model, and its key. keyFor/setKey reach any supplier's key.
    get supplier() { return supplierOf(this.model); },
    keyFor(id) { const s = SUPPLIERS[id]; return (s && ls.get(s.keyName)) || ''; },
    setKey(id, v) { const s = SUPPLIERS[id]; if (s) ls.set(s.keyName, (v || '').trim()); },
    get key() { return this.keyFor(this.supplier.id); },
    set key(v) { this.setKey(this.supplier.id, v); },
    // A stored model we do not list (one the owner chose, or one we have since dropped) stays the owner's choice: it is never
    // swapped for another model behind their back. If its supplier no longer offers it, the error says so and points to the list.
    get model() { const id = ls.get('bw.claudeModel'); return MODELS.find((m) => m.id === id) || (id ? this.addCustom(/^claude-/.test(id) ? 'anthropic' : 'local', id) : null) || MODELS[0]; },
    set model(id) { ls.set('bw.claudeModel', id); try { window.dispatchEvent(new CustomEvent('busy:model')); } catch (e) { /* no window in the tests */ } },
    modelsOf(id) { return MODELS.filter((m) => supplierOf(m).id === id); },
    // The owner's own models. addCustom keeps one (and returns it); removeCustom takes it off the list again.
    addCustom(supplier, id, model) {
      id = String(id || '').trim();
      if (!id || !SUPPLIERS[supplier]) return null;
      let m = MODELS.find((x) => x.id === id);
      if (m) return m;
      ls.set(CUSTOM, JSON.stringify(customList().filter((c) => c.id !== id).concat({ supplier, id, model: model || id })));
      m = customModel({ supplier, id, model });
      MODELS.push(m);
      return m;
    },
    removeCustom(id) {
      const m = MODELS.find((x) => x.id === id && x.custom);
      ls.set(CUSTOM, JSON.stringify(customList().filter((c) => c.id !== id)));
      if (!m) return;
      MODELS.splice(MODELS.indexOf(m), 1);
      if (ls.get('bw.claudeModel') === id) ls.set('bw.claudeModel', this.modelsOf(m.supplier)[0].id);
    },
    /* What the owner's accounts offer. listLocal: the models Ollama has (on this computer, and the account models
       it knows). listClaude: the models the Claude account offers (the Models API). Each resolves to
       [{ id, model }], or null when it cannot be asked (Ollama not running, no Claude key, a proxy). */
    async listLocal() {
      const ol = window.BW_HOST && window.BW_HOST.ollama;
      if (!ol || !ol.status) return null;
      const st = await ol.status().catch(() => null);
      if (!st || !st.running) return null;
      return (st.models || []).map((n) => n.replace(/:latest$/, '')).map((n) => ({ id: n, model: n }));
    },
    async listClaude() {
      const key = this.keyFor('anthropic');
      if (this.transport !== transports.direct || !SUPPLIERS.anthropic.looks.test(key)) return null;
      try {
        const res = await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' } });
        if (!res.ok) return null;
        const j = await res.json();
        return (j.data || []).map((x) => Object.assign({ id: x.id, model: x.display_name || x.id }, BIZ ? { line: x.line || '', at: x.created_at || '' } : {}));
      } catch (e) { return null; }
    },
    /* Always the newest Claude (Busy Business): once a day, with a key, the account's own list says whether a line has a newer
       model than the one we know. It is used from then on; if it does not take our request, once() goes back to ours. */
    async latest(force) {
      if (!BIZ) return false;
      let kept = {}; try { kept = JSON.parse(ls.get('bw.claudeLatest') || '{}'); } catch (e) { /* start again */ }
      const day = new Date().toISOString().slice(0, 10);
      if (!force && kept.day === day) return false;
      const list = await this.listClaude();
      if (!list) return false;
      const found = { day, no: kept.no || [] };
      for (const m of MODELS.filter((x) => x.line)) {
        const own = list.find((x) => x.id === (m.ours || apiId(m)));
        const top = list.filter((x) => x.line === m.line && x.at && !found.no.includes(x.id)).sort((a, b) => b.at.localeCompare(a.at))[0];
        if (own && top && top.id !== own.id && top.at > own.at) found[m.line] = { id: top.id, model: top.model };
      }
      ls.set('bw.claudeLatest', JSON.stringify(found));
      useLatest(found);
      return true;
    },
    /* A typed name against a list of models. Never a silent correction: { exact } is the same model (its id or its
       name, in any case, spaces or dashes); { near: [up to three] } asks "Did you mean …?"; { none } means a test call decides. */
    match(typed, list) {
      const norm = (x) => String(x || '').toLowerCase().trim().replace(/\s+/g, '-');
      const t = norm(typed);
      if (!t) return { none: true };
      const all = (list || []).map((x) => ({ x, keys: [norm(x.id), norm(x.model), norm(x.id).split(':')[0]] }));
      const exact = all.find((a) => a.keys.slice(0, 2).includes(t)); // the name without its size tag only suggests
      if (exact) return { exact: exact.x };
      const near = all.map((a) => ({ x: a.x, d: Math.min(...a.keys.map((k) => (k.startsWith(t) || (t.length >= 4 && k.includes(t)) ? 0.5 : dist(k, t)))) }))
        .filter((a) => a.d <= Math.max(2, Math.round(t.length / 4))).sort((a, b) => a.d - b.d).slice(0, 3).map((a) => a.x);
      return near.length ? { near } : { none: true };
    },
    // One tiny request to a model before it is kept: does the account offer it, and does it answer?
    async tryModel(supplier, id) {
      const m = customModel({ supplier, id });
      const r = await this.once({ m, system: [{ type: 'text', text: 'Reply with the single word: ready' }], messages: [{ role: 'user', content: 'ping' }], maxTokens: supplier === 'local' ? 2000 : 64 });
      return (r.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    },
    get cap() { return Number(ls.get('bw.aiCap')) || 0; },
    set cap(v) { ls.set('bw.aiCap', v ? String(v) : ''); },
    // A model's way in: Claude through the transport the host chose (direct or a proxy), Aethir through its own.
    transportFor(m) { const id = supplierOf(m).id; return id === 'aethir' ? transports.aethir : id === 'local' ? transports.local : this.transport; },
    // Ready: a key that looks right, or for Ollama (no key) a model that answered once in the setup guide.
    // Every Ollama model that answered is kept (comma-separated), so switching back to one needs no new setup.
    ready(m) { m = m || this.model; if (supplierOf(m).keyless) return this.tested().includes(m.id); const t = this.transportFor(m); return !t.needsKey || supplierOf(m).looks.test(this.keyFor(supplierOf(m).id)); },
    tested() { return String(ls.get('bw.localReady') || '').split(',').filter(Boolean); },
    // id: this model answered. '': the current model did not answer, so it comes off the list.
    setLocalReady(id) { const all = this.tested().filter((x) => x !== (id || this.model.id)); ls.set('bw.localReady', (id ? all.concat(id) : all).join(',')); },
    /* A model Ollama already has counts as set up (6 December 2026). Choosing another local model in the AI settings
       used to leave it off the tested list, so every app went on asking to choose how the expert thinks while it
       worked. Checked at start-up and on every choice; resolves to whether the model in use is ready. */
    async checkLocal(id) {
      const m = MODELS.find((x) => x.id === (id || this.model.id)) || this.model;
      if (!supplierOf(m).keyless || this.tested().includes(m.id)) return this.ready(m);
      const ol = window.BW_HOST && window.BW_HOST.ollama;
      if (!ol || !ol.status) return false;
      const st = await ol.status().catch(() => ({}));
      if (!(st.models || []).some((n) => n === m.id || n === m.id + ':latest')) return false;
      const all = this.tested().filter((x) => x !== m.id); ls.set('bw.localReady', all.concat(m.id).join(','));
      return true;
    },
    spentThisMonth() { return spend()[month()] || 0; },
    spendLog() { return spend(); },

    // Cost of one response in US dollars, from the usage the API reports.
    cost(usage, m) {
      m = m || this.model;
      if (!usage) return 0;
      // long: a request above 100,000 tokens costs that many times as much (Claude Haiku).
      const sent = (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0), times = m.long && sent > 1e5 ? m.long : 1;
      const per = (n, price) => (n || 0) / 1e6 * price * times;
      // Web searches are billed per search on top of tokens ($10 per 1,000).
      const searches = (usage.server_tool_use && usage.server_tool_use.web_search_requests) || 0;
      return per(usage.input_tokens, m.input) + per(usage.cache_creation_input_tokens, m.input * 1.25)
        + per(usage.cache_read_input_tokens, m.cacheRead) + per(usage.output_tokens, m.output) + searches * 0.01;
    },
    // Anthropic's own web tools for this model: they run on Anthropic's side, so nothing local is reached.
    webTools(m, { fetch = true, maxUses = 5 } = {}) {
      m = m || this.model;
      if (!m.web) return []; // a supplier without web search: the app's own browser reads the web instead
      const list = [{ type: m.web, name: 'web_search', max_uses: maxUses }];
      if (fetch && m.fetch) list.push({ type: m.fetch, name: 'web_fetch', max_uses: maxUses });
      return list;
    },
    addSpend(usd) { const s = spend(); s[month()] = (s[month()] || 0) + usd; ls.set('bw.aiSpend', JSON.stringify(s)); },

    /*
     * Sends one turn and streams the answer.
     *   system: array of text blocks (stable first: foundation, playbook, then brand profile)
     *   messages: the conversation so far, assistant turns kept exactly as returned
     *   web: allow web search
     *   onText(chunk), onStatus(text): live updates for the screen
     * Resolves to { text, content, usage, cost, stopReason }. The caller appends
     * { role: 'assistant', content } to keep the conversation going.
     */
    async run({ system, messages, web, onText, onStatus, signal, maxTokens = 16000 }) {
      this.checkReady();
      const m = this.model;
      const convo = messages.slice();
      let text = '', usageTotal = null, last = null;
      // A server-side tool (web search) can pause a long turn; continuing it means sending the
      // partial assistant turn back as-is. Three continuations is plenty for a marketing task.
      for (let round = 0; round < 4; round++) {
        last = await this.once({ m, system, messages: convo, web, onText: (t) => { text += t; if (onText) onText(t); }, onStatus, signal, maxTokens });
        usageTotal = addUsage(usageTotal, last.usage);
        if (last.stopReason !== 'pause_turn') break;
        convo.push({ role: 'assistant', content: last.content });
        if (onStatus) onStatus('Still researching…');
      }
      const cost = this.cost(usageTotal, m);
      this.addSpend(cost);
      if (last.stopReason === 'refusal') throw new Error('Claude declined this request. Try rephrasing it.');
      // The assistant turn to keep is everything produced across continuations.
      const content = convo.slice(messages.length).filter((x) => x.role === 'assistant').flatMap((x) => x.content).concat(last.content);
      return { text, content, usage: usageTotal, cost, stopReason: last.stopReason, model: m.id };
    },

    checkReady(m) {
      if (!this.ready(m)) throw new Error(supplierOf(m || this.model).keyless ? 'Set up Ollama first: ⚙️ AI settings → Ollama → Set up or check Ollama.' : `Add your ${supplierOf(m || this.model).name} API key first (⚙️ AI settings).`);
      // A free model costs nothing: the limit never stops it (Busy Business).
      if (this.cap && !(BIZ && !(m || this.model).input) && this.spentThisMonth() >= this.cap) throw new Error(`You reached your monthly AI limit of $${this.cap}. Raise it in ⚙️ AI settings.`);
    },

    /* One request, streamed. `tools` adds the caller's own tools (Olaf's file tools); `web` adds
       Anthropic's web search. Resolves to { content, usage, stopReason } with the assistant
       content exactly as sent, so it can go back into the conversation unchanged. */
    async once({ m, system, messages, web, tools, onText, onStatus, signal, maxTokens, effort = 'medium' }) {
      m = m || this.model;
      const sup = supplierOf(m);
      if (sup.id !== 'anthropic') return this.onceOther({ m, sup, system, messages, tools, onText, onStatus, signal, maxTokens });
      const body = {
        model: apiId(m),
        max_tokens: maxTokens,
        stream: true,
        system,
        messages: signedOnly(messages),
        cache_control: { type: 'ephemeral' },
      };
      // Effort is for the models we list; an older model the owner chose may not know it.
      if (!m.custom) body.output_config = { effort };
      const toolList = (tools || []).concat(web ? [{ type: m.web, name: 'web_search', max_uses: 5 }] : []);
      if (toolList.length) body.tools = toolList;
      let beta = null;
      // Server-side fallback: if a safety classifier declines, Anthropic re-runs it on a suitable model.
      if (m.fallbacks) { body.fallbacks = 'default'; beta = 'server-side-fallback-2026-07-01'; }
      if (BIZ && BOUND.test(body.model)) {
        body.thinking = { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } };
        beta = [beta, 'thinking-binding-controls-2026-08-01'].filter(Boolean).join(',');
      }

      let res;
      for (let attempt = 0; attempt < 3; attempt++) {
        res = await this.transport.send(body, { key: this.keyFor('anthropic'), beta, signal });
        if (res.status !== 429 && res.status !== 529 && res.status < 500) break;
        const wait = Number(res.headers.get('retry-after')) * 1000 || 2000 * (attempt + 1);
        if (onStatus) onStatus('Claude is busy, trying again in a moment…');
        await new Promise((r) => setTimeout(r, Math.min(wait, 15000)));
      }
      if (!res.ok && m.ours && (res.status === 400 || res.status === 404)) {
        const why = await explain(res, null, m);
        if (/credit|balance/i.test(why)) throw new Error(why);
        backToOurs(m);
        return this.once({ m, system, messages, web, tools, onText, onStatus, signal, maxTokens, effort });
      }
      if (!res.ok) throw new Error(await explain(res, null, m));
      return readStream(res, { onText, onStatus });
    },

    /* The same turn on another supplier that speaks the Messages format (Aethir). Only what such a server
       is sure to understand goes out: the model, the text of the system prompt, the conversation, the caller's
       own tools. Anthropic's extras (effort, caching, fallbacks, its server-side web tools) stay home. */
    bodyOther({ m, system, messages, tools, maxTokens }) {
      const body = {
        model: m.id,
        max_tokens: Math.min(maxTokens || 16000, m.maxOut || 16000),
        stream: true,
        system: (Array.isArray(system) ? system.map((b) => b.text || '').join('\n\n') : String(system || '')),
        messages: m.thinkingBack === false ? withoutThinking(messages) : messages,
      };
      const own = (tools || []).filter((t) => !t.type || t.type === 'custom').map((t) => ({ name: t.name, description: t.description, input_schema: t.input_schema }));
      if (own.length) body.tools = own;
      return body;
    },
    // A model on this computer reads ahead, in the app: the same requests, with an answer of one word that nobody sees.
    async warm(list) { const host = window.BW_HOST; return host && host.aiWarm ? host.aiWarm(list.map((o) => JSON.stringify(Object.assign(this.bodyOther(o), { max_tokens: 1 })))) : false; },
    async onceOther({ m, sup, system, messages, tools, onText, onStatus, signal, maxTokens }) {
      const body = this.bodyOther({ m, system, messages, tools, maxTokens });
      const t = this.transportFor(m);
      let res;
      for (let attempt = 0; attempt < 3; attempt++) {
        try { res = await t.send(body, { key: this.keyFor(sup.id), signal }); }
        catch (e) { if (sup.id === 'local' && !(signal && signal.aborted)) throw new Error(NOT_RUNNING); throw e; }
        if (res.status !== 429 && res.status < 500) break;
        if (onStatus) onStatus(`${sup.name} is busy, trying again in a moment…`);
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      }
      if (!res.ok) throw new Error(await explain(res, sup, m));
      return readStream(res, { onText, onStatus, who: sup.name });
    },
  };

  // A conversation that started on another model (Ollama on this computer, then handed to Claude mid-job) carries
  // thinking blocks Claude did not sign, and Claude refuses those: they stay home. Claude's own signed ones go back.
  function signedOnly(messages) {
    if (!messages.some((x) => x.role === 'assistant' && Array.isArray(x.content) && x.content.some((b) => (b.type === 'thinking' && !b.signature) || (b.type === 'redacted_thinking' && !b.data)))) return messages;
    return messages.map((x) => {
      if (x.role !== 'assistant' || !Array.isArray(x.content)) return x;
      const content = x.content.filter((b) => !((b.type === 'thinking' && !b.signature) || (b.type === 'redacted_thinking' && !b.data)));
      return Object.assign({}, x, { content: content.length ? content : [{ type: 'text', text: '…' }] });
    });
  }
  // Thinking blocks without Anthropic's signature mean nothing to another server: some want them back, some refuse them.
  function withoutThinking(messages) {
    return messages.map((x) => (x.role === 'assistant' && Array.isArray(x.content) ? Object.assign({}, x, { content: x.content.filter((b) => b.type !== 'thinking' && b.type !== 'redacted_thinking') }) : x));
  }

  /* Reads a streamed Messages answer (server-sent events) into the assistant's content blocks. */
  async function readStream(res, { onText, onStatus, who = 'Claude' } = {}) {
      const blocks = [], partial = {};
      let usage = {}, stopReason = null;
      const reader = res.body.getReader(), dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let cut;
        while ((cut = buf.indexOf('\n\n')) >= 0) {
          const raw = buf.slice(0, cut); buf = buf.slice(cut + 2);
          const line = raw.split('\n').find((l) => l.startsWith('data:'));
          if (!line) continue;
          let ev; try { ev = JSON.parse(line.slice(5)); } catch (e) { continue; }
          switch (ev.type) {
            case 'message_start': usage = Object.assign({}, ev.message.usage); break;
            case 'content_block_start': {
              const b = JSON.parse(JSON.stringify(ev.content_block));
              if (b.type === 'server_tool_use' || b.type === 'tool_use') {
                partial[ev.index] = '';
                if (onStatus) onStatus(b.name === 'web_search' ? '🔎 Searching the web…' : b.name === 'web_fetch' ? '🌐 Reading a page…' : '🛠️ ' + b.name.replace(/_/g, ' ') + '…');
              }
              blocks[ev.index] = b;
              break;
            }
            case 'content_block_delta': {
              const b = blocks[ev.index], d = ev.delta;
              if (d.type === 'text_delta') { b.text = (b.text || '') + d.text; if (onText) onText(d.text); }
              else if (d.type === 'input_json_delta') partial[ev.index] += d.partial_json;
              else if (d.type === 'thinking_delta') b.thinking = (b.thinking || '') + d.thinking;
              else if (d.type === 'signature_delta') b.signature = d.signature;
              else if (d.type === 'citations_delta') (b.citations = b.citations || []).push(d.citation);
              break;
            }
            case 'content_block_stop':
              if (partial[ev.index] != null) { try { blocks[ev.index].input = partial[ev.index] ? JSON.parse(partial[ev.index]) : {}; } catch (e) { blocks[ev.index].input = {}; } delete partial[ev.index]; }
              if (blocks[ev.index] && blocks[ev.index].type === 'web_search_tool_result' && onStatus) onStatus('Reading what I found…');
              break;
            case 'message_delta':
              if (ev.delta && ev.delta.stop_reason) stopReason = ev.delta.stop_reason;
              if (ev.usage) Object.assign(usage, ev.usage);
              break;
            case 'error': throw new Error((ev.error && ev.error.message) || `${who} stopped with an error.`);
            default: break;
          }
        }
      }
      // The line dropped in the middle of a tool call (its input never finished): nothing half-read is carried out.
      if (Object.keys(partial).length) throw new Error(`The connection to ${who} dropped before the answer was complete. Try again.`);
      // Some servers leave a tool call's input empty when there was nothing to stream.
      for (const b of blocks) if (b && b.type === 'tool_use' && (b.input == null || typeof b.input !== 'object')) b.input = {};
      return { content: blocks.filter(Boolean), usage: usage || {}, stopReason };
  }

  Object.assign(ai, {

    // Checks the key with the smallest possible request.
    // m: the model to test (default: the one in use). Claude's key is tested on a Claude model, Ollama on Ollama: never one for the other.
    async test(m) {
      m = m || this.model;
      this.checkReady(m);
      // A model on this computer may think before it answers: give it room (it costs nothing).
      const r = await this.once({ m, system: [{ type: 'text', text: 'Reply with the single word: ready' }], messages: [{ role: 'user', content: 'ping' }], maxTokens: supplierOf(m).keyless ? 2000 : 64 });
      this.addSpend(this.cost(r.usage, m));
      return (r.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    },
  });

  function addUsage(a, b) {
    if (!a) return Object.assign({}, b);
    const out = Object.assign({}, a);
    for (const k of ['input_tokens', 'output_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens']) out[k] = (a[k] || 0) + (b[k] || 0);
    const s = (x) => (x && x.server_tool_use && x.server_tool_use.web_search_requests) || 0;
    if (s(a) || s(b)) out.server_tool_use = { web_search_requests: s(a) + s(b) };
    return out;
  }

  const NOT_RUNNING = 'Ollama is not running on this computer. Open the Ollama app, wait a few seconds, then try again. Not installed yet? Set it up in ⚙️ AI settings.';
  async function explain(res, sup, m) {
    let msg = '';
    try { const j = await res.json(); msg = (j.error && j.error.message) || j.msg || ''; } catch (e) { /* not JSON */ }
    if (sup && sup.id === 'local') {
      if ((res.status === 404 || /not found/i.test(msg)) && m && m.cloud) return 'Your Ollama account does not offer this model, or no longer does. Choose another one in ⚙️ AI settings → Ollama.';
      if ((res.status === 404 || /not found/i.test(msg)) && m && m.custom) return 'This model is not on this computer. Download it with the Ollama app, or choose another one in ⚙️ AI settings → Ollama.';
      if (res.status === 404 || /not found/i.test(msg)) return 'This model is not on this computer yet. Download it in ⚙️ AI settings → Ollama → Set up Ollama.';
      if (/memory|resources/i.test(msg)) return 'This computer does not have enough free memory for this model. Close other apps and try again.';
      if (res.status === 402) return 'Your Ollama account has no cloud usage left for now. Add usage or a plan at ollama.com/plans, or choose a model on this computer in ⚙️ AI settings.';
      return `Ollama returned an error (${res.status}). ${msg}`.trim();
    }
    if (sup && sup.id !== 'anthropic') {
      if (res.status === 401 || /TOKEN_INVALID/i.test(msg)) return `${sup.name} did not accept this API key. Check it in ⚙️ AI settings.`;
      if (res.status === 402 || /balance|credit|insufficient/i.test(msg)) return `Your ${sup.maker} account has no credit left. Add credit at ${sup.usage.split(' ')[0]}.`;
      if (res.status === 429) return `Too many requests right now at ${sup.name}. Try again in a minute.`;
      // Aethir answers 503 "Downstream error" when its service cannot reach the model, and 502 "no routers" for a model it does not serve.
      if (res.status === 503 || /downstream/i.test(msg)) return `${sup.name} could not reach the model just now. Try again in a few minutes. If it keeps happening, check your balance at ${sup.usage.split(' ')[0]}.`;
      if (/no routers/i.test(msg)) return `${sup.name} does not serve this model right now. Choose another model in ⚙️ AI settings.`;
      return `${sup.name} returned an error (${res.status}). ${msg}`.trim();
    }
    if (res.status === 401) return 'Claude did not accept this API key. Check it in ⚙️ AI settings.';
    if (res.status === 403) return 'This API key is not allowed to do that. ' + msg;
    if (res.status === 429) return 'Too many requests right now, or your Claude account hit a limit. Try again in a minute.';
    if (res.status === 404 || /not_found|model:/i.test(msg)) return 'Claude does not offer this model, or no longer does. Choose another one in ⚙️ AI settings → Claude.';
    if (res.status === 400 && /credit|balance/i.test(msg)) return 'Your Claude account has no credit left. Add credit at console.anthropic.com.';
    return `Claude returned an error (${res.status}). ${msg}`.trim();
  }

  ai.addUsage = addUsage;
  BW.ai = ai;

  /* One click between the ways an expert can think: on this computer, the Ollama account, Claude. The one chosen
     stays the default until it is changed. A way not set up yet opens its setup. onChange runs after a switch;
     more (optional) opens the full AI settings. */
  ai.switcher = function ({ who = 'your AI expert', onChange, more } = {}) {
    if (BIZ) return ai.chooser({ who, onPick: onChange, more });
    const { esc } = BW;
    const order = PICKS.everyday.concat(PICKS.tougher).map((id) => MODELS.find((x) => x.id === id)).filter(Boolean).concat(MODELS);
    const firstOf = (pick) => (pick(BW.ai.model) && BW.ai.ready(BW.ai.model) ? BW.ai.model : order.find((x) => pick(x) && BW.ai.ready(x)) || null);
    const ways = [
      { id: 'here', e: '🖥️', t: 'On this computer', sub: 'Free and private', m: firstOf((x) => x.supplier === 'local' && !x.cloud), set: () => ai.setupLocal({ who, onDone: onChange }) },
      { id: 'cloud', e: '🦙', t: 'Your Ollama account', sub: 'Bigger models, any computer', m: firstOf((x) => !!x.cloud), set: () => ai.setupLocal({ who, onDone: onChange, cloud: true }) },
      { id: 'claude', e: '✳️', t: 'Your Claude account', sub: 'For heavier work, paid per use', m: firstOf((x) => supplierOf(x).id === 'anthropic'), set: () => ai.setup({ who, onDone: onChange, at: 'paste' }) }];
    const now = BW.ai.model;
    const box = document.createElement('div');
    box.innerHTML = `<p class="faint" style="margin-bottom:12px">${esc(BW.t('The way you choose stays the default for {0}, until you change it.').replace('{0}', who))}</p>
      <div class="model-cards">${ways.map((w) => `<button type="button" data-way="${w.id}" aria-pressed="${!!(w.m && w.m.id === now.id)}"><b>${w.e} ${esc(BW.t(w.t))}</b><small>${w.m ? esc(w.m.model) : esc(BW.t('Not set up yet'))}</small><small>${esc(BW.t(w.m ? w.sub : 'Set it up →'))}</small></button>`).join('')}</div>
      ${more ? `<p style="margin-top:14px"><button type="button" class="link" data-more>⚙️ ${esc(BW.t('All AI settings'))}</button></p>` : ''}`;
    const win = BW.modal({ title: `🔌 ${BW.t('Where {0} thinks').replace('{0}', who)}`, body: box });
    box.querySelectorAll('[data-way]').forEach((b) => { b.onclick = () => {
      const w = ways.find((x) => x.id === b.dataset.way);
      win.close();
      if (!w.m) return w.set();
      BW.ai.model = w.m.id;
      BW.toast(`${BW.t(w.t)}: ${w.m.model}`, w.e);
      if (onChange) onChange();
    }; });
    const mo = box.querySelector('[data-more]');
    if (mo) mo.onclick = () => { win.close(); more(); };
  };

  // The shared AI settings window (supplier, key, model, monthly limit), used by the Studio and every expert.
  // Each supplier keeps its own key; choosing a supplier picks its first model.
  ai.settings = function ({ onSave } = {}) {
    const { $, $$, esc } = BW;
    const box = document.createElement('div');
    let who = BW.ai.supplier.id;
    const keep = () => { const k = $('[data-key]', box); if (k) BW.ai.setKey(who, k.value); };
    /* Another model (6 December 2026): our suggestions first, and any other model the owner's account offers.
       The list comes from Ollama or the Claude account; a typed name is matched, never corrected behind the owner's back. */
    const other = { open: false, lists: {}, typed: '', note: '' };
    const otherHtml = (local) => {
      const cur = BW.ai.model, mine = cur.custom && cur.supplier === who;
      const head = mine ? `<p class="faint" style="font-size:.85rem;margin:8px 0 0">${esc(BW.t('Your choice: {0}.').replace('{0}', cur.model))} <button type="button" class="link" data-other-remove>${esc(BW.t('Take it off the list'))}</button></p>` : '';
      if (!other.open) return `${head}<p style="margin:8px 0 0"><button type="button" class="link" data-other-open>＋ ${esc(BW.t('Another model'))}</button></p>`;
      const list = other.lists[who];
      const ours = new Set(BW.ai.modelsOf(who).flatMap((m) => [m.id, apiId(m)]));
      const extra = (list || []).filter((x) => !ours.has(x.id)).slice(0, 16);
      return `${head}<div class="idea" style="margin-top:10px"><span class="e">🧭</span><div>
        <b>${esc(BW.t('Another model'))}</b> ${esc(BW.t(local ? 'Our suggestions come first: they are tested with the experts. You can also use any other model Ollama has on this computer or on your Ollama account.' : 'Our suggestions come first: they are tested with the experts. You can also use any other model your Claude account offers.'))}
        ${list === undefined ? `<p class="faint" style="margin:8px 0 0">${esc(BW.t('Looking up what your account offers…'))}</p>` : extra.length ? `<p style="margin:8px 0 0;display:flex;flex-wrap:wrap;gap:6px">${extra.map((x) => `<button type="button" class="btn btn-ghost" style="font-size:.85rem;padding:4px 10px" data-pick="${esc(x.id)}">${esc(x.model)}</button>`).join('')}</p>` : list ? '' : `<p class="faint" style="margin:8px 0 0">${esc(BW.t(local ? 'Busy could not ask Ollama for its list. Is the Ollama app open? You can still type a name.' : 'Save your Claude key first to see the models your account offers. You can still type a name.'))}</p>`}
        <div style="display:flex;gap:8px;margin-top:10px"><input class="in" data-other-in value="${esc(other.typed)}" placeholder="${esc(local ? 'llama3.3, gpt-oss:20b, deepseek-v4.1-flash:cloud' : 'claude-sonnet-5')}" autocomplete="off" spellcheck="false" style="flex:1"><button type="button" class="btn" data-other-use>${esc(BW.t('Use this model'))}</button></div>
        ${other.note ? `<p style="margin:8px 0 0" data-other-note>${other.note}</p>` : ''}
      </div></div>`;
    };
    // The owner picked or typed a model: use it as it is, ask "Did you mean …?", or try it with one tiny request.
    const useModel = async (typed) => {
      const local = who === 'local', list = other.lists[who] || [];
      other.typed = typed;
      const r = BW.ai.match(typed, list.concat(BW.ai.modelsOf(who)));
      const pick = (m) => {
        BW.ai.model = m.id;
        if (local) BW.ai.setLocalReady(m.id);
        other.note = m.custom ? esc(BW.t('{0} is now your model. It is not tested with the experts yet: if a job goes wrong, one of our suggestions is a click away.').replace('{0}', m.model)) : '';
        other.typed = '';
        BW.toast(m.model, '🧭');
        draw();
      };
      if (r.exact) return pick(BW.ai.MODELS.find((x) => x.id === r.exact.id || x.api === r.exact.id) || BW.ai.addCustom(who, r.exact.id, r.exact.model));
      if (r.near) { other.note = `${esc(BW.t('Did you mean'))} ${r.near.map((x) => `<button type="button" class="btn btn-ghost" style="font-size:.85rem;padding:4px 10px" data-pick="${esc(x.id)}">${esc(x.model)}</button>`).join(' ')}`; return draw(); }
      if (!typed.trim()) return;
      other.note = esc(BW.t('Trying {0}…').replace('{0}', typed.trim())); draw();
      try {
        await BW.ai.tryModel(who, typed.trim());
        pick(BW.ai.addCustom(who, typed.trim()));
      } catch (e) {
        other.note = `${esc(BW.t('{0} did not answer.').replace('{0}', typed.trim()))} ${esc(e.message || '')}`;
        draw();
      }
    };
    const loadList = async () => {
      if (other.lists[who] !== undefined) return;
      const w = who;
      other.lists[w] = await (w === 'local' ? BW.ai.listLocal() : BW.ai.listClaude());
      if (box.isConnected && who === w) draw();
    };
    const draw = () => {
      const sup = SUPPLIERS[who], log = Object.entries(BW.ai.spendLog()).sort().reverse().slice(0, 6);
      const models = BW.ai.modelsOf(who), local = who === 'local';
      box.innerHTML = `
        <div class="field"><span>Who answers</span></div>
        <div class="model-cards" style="margin-bottom:14px">${Object.values(SUPPLIERS).filter((x) => !x.hidden).map((x) => `<button type="button" data-who="${x.id}" aria-pressed="${x.id === who}"><b>${esc(x.name)}</b><small>${esc(x.maker)}</small><small>${x.keyless ? (BIZ ? 'Free here, or with credits' : 'Free, no key') : BW.ai.keyFor(x.id) ? '🔑 key saved' : 'no key yet'}</small></button>`).join('')}</div>
        ${local ? `<div class="idea"><span class="e">🖥️</span><div><b>Runs on this computer, free.</b> Nothing you type leaves this computer, and there is no key and no bill. ${BIZ ? 'It needs the free Ollama app and a computer with 16 GB of memory or more. The cloud models use credits from your Ollama account, and what you type goes to Ollama’s servers.' : 'It needs the free Ollama app and a computer with 16 GB of memory or more; with your Ollama account, any computer will do.'} <button type="button" class="link" data-local>Set up or check Ollama</button></div></div>` : `<div class="idea"><span class="e">🔒</span><div>Your ${esc(sup.name)} key is stored <b>only on this computer</b>, never in your folder, and is sent only to ${esc(sup.maker)}. You pay ${esc(sup.maker)} directly for what you use. ${who === 'anthropic' ? 'New to this? <button type="button" class="link" data-guide>Follow the step-by-step guide</button>.' : `Make a key at <button type="button" class="link" data-console>${esc(sup.console.replace('https://', ''))}</button>.`}</div></div>
        <label class="field" style="margin:14px 0"><span>${esc(sup.name)} API key</span><input class="in" type="password" data-key value="${esc(BW.ai.keyFor(who))}" placeholder="${esc(sup.hint)}" autocomplete="off"></label>`}
        <div class="field"${local ? ' style="margin-top:14px"' : ''}><span>Model</span></div>
        <div class="model-cards">${models.map((m) => `<button type="button" data-model="${m.id}" aria-pressed="${BW.ai.model.id === m.id}"><b>${m.name}</b><small>${m.model}</small><small>${local ? (m.cloud ? (BIZ ? `$${m.input} in · $${m.output} out per million tokens, from your Ollama credits` : 'On your Ollama account · no download') : m.custom ? 'On this computer · free' : `Free · ${m.size} GB download · needs ${m.memory} GB of memory`) : m.custom ? 'Priced by Anthropic: see your Claude account' : `$${m.input} in · $${m.output} out per million tokens`}</small>${m.custom ? '<small class="faint">Not tested with the experts yet</small>' : m.tools === null ? '<small class="faint">Being tested with the experts</small>' : m.tools === false ? '<small class="faint">Guides you; does not work tools</small>' : ''}</button>`).join('')}</div>
        ${who === 'anthropic' || local ? otherHtml(local) : ''}
        <p class="faint" style="font-size:.85rem;margin:8px 0 14px">${local && BIZ ? 'Start with Nemotron 3.5 Bolt: free, quick and enough for most jobs. For tougher jobs, Qwen 3.6 35B (free, needs 32 GB of memory) or a cloud model with credits. Keep the Ollama app open while you work.' : local ? 'Start with Nemotron 3.5 Bolt: free, quick and enough for most jobs. For tougher jobs, Qwen 3.6 35B (free, needs 32 GB of memory) or Kimi K3 on your Ollama account. Keep the Ollama app open while you work.' : who === 'anthropic' ? 'Start with Fast and cheap (Claude Haiku): enough for most jobs, often a fraction of a cent. For tougher jobs, Balanced (Claude Sonnet).' : 'These models have no web search of their own: in the Busy app, your expert reads the web in the browser window beside it.'}</p>
        ${local && !BIZ ? '' : `<label class="field"><span>Monthly limit in US dollars (optional)</span><input class="in" inputmode="decimal" data-cap value="${BW.ai.cap || ''}" placeholder="e.g. 20"><em>Busy stops sending AI requests when you reach it.</em></label>
        <p style="margin-top:14px"><b>This month:</b> $${BW.ai.spentThisMonth().toFixed(2)}${log.length > 1 ? ` · ${log.slice(1).map(([m, v]) => `${m}: $${v.toFixed(2)}`).join(' · ')}` : ''}</p>
        <p class="faint" style="font-size:.82rem;margin-top:6px">Costs are estimates from the token counts the AI reports. Check ${esc(sup.usage)} for exact billing.</p>`}`;
      $$('[data-who]', box).forEach((b) => b.onclick = () => { keep(); who = b.dataset.who; other.note = ''; other.typed = ''; if (BW.ai.supplier.id !== who) BW.ai.model = BW.ai.startOf(who).id; draw(); if (other.open) loadList(); });
      $$('[data-model]', box).forEach((b) => b.onclick = () => { keep(); BW.ai.model = b.dataset.model; draw(); BW.ai.checkLocal(b.dataset.model).then((ok) => { if (ok && box.isConnected) draw(); }); });
      const g = $('[data-guide]', box); if (g) g.onclick = () => { dlg.close(); BW.ai.setup({ onDone: onSave }); };
      const c = $('[data-console]', box); if (c) c.onclick = () => BW.openUrl(SUPPLIERS[who].console);
      const o = $('[data-local]', box); if (o) o.onclick = () => { dlg.close(); BW.ai.setupLocal({ onDone: onSave }); };
      const oo = $('[data-other-open]', box); if (oo) oo.onclick = () => { keep(); other.open = true; draw(); loadList(); };
      const orm = $('[data-other-remove]', box); if (orm) orm.onclick = () => { BW.ai.removeCustom(BW.ai.model.id); other.note = ''; draw(); };
      $$('[data-pick]', box).forEach((b) => b.onclick = () => useModel(b.dataset.pick));
      const oin = $('[data-other-in]', box);
      if (oin) { oin.oninput = () => { other.typed = oin.value; }; oin.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); useModel(oin.value); } }; }
      const ou = $('[data-other-use]', box); if (ou) ou.onclick = () => useModel(oin ? oin.value : '');
    };
    let dlg;
    draw();
    dlg = BW.modal({ title: '🤖 AI settings', body: box, wide: true, actions: [
      { label: 'Remove key', kind: 'ghost', onClick: async () => { const sup = SUPPLIERS[who]; if (sup.keyless) { BW.toast('Ollama needs no key: there is nothing to remove.', '🖥️'); return false; } if (!(await BW.confirm(`Remove your ${esc(sup.name)} key from this computer? To switch it off completely, also delete it at ${esc(sup.console.replace('https://', ''))}.`, { ok: 'Remove it', danger: true }))) return false; BW.ai.setKey(who, ''); BW.toast('Key removed from this computer', '🔌'); if (onSave) onSave(); } },
      { label: 'Test the connection', onClick: async () => { keep(); try { const r = await BW.ai.test(BW.ai.supplier.id === who ? BW.ai.model : BW.ai.startOf(who)); BW.toast(`Connected. ${esc(SUPPLIERS[who].name)} says: ${esc(r)}`, '✅'); } catch (e) { BW.error(e); } return false; } },
      { label: 'Save', kind: 'primary', onClick: () => { keep(); const cap = $('[data-cap]', box); if (cap) BW.ai.cap = BW.num(cap.value); BW.toast('AI settings saved', '🤖'); if (onSave) onSave(); } },
    ] });
  };


  // What a typical conversation costs on a model: about 30,000 tokens read (your files and the chat so
  // far) and 2,000 written. An estimate to set expectations, from the list prices above.
  ai.perChat = (m) => (30000 * m.input + 2000 * m.output) / 1e6;
  const usd = (v) => (v < 0.01 ? '<$0.01' : '$' + v.toFixed(2));

  const perChatText = (m) => BW.t(m.input ? 'About {0} per conversation.' : 'Free').replace('{0}', usd(ai.perChat(m)));

  /* Busy Business: every model in one list, in three groups, with what a conversation costs. A model that is not set up yet opens
     its steps. current: the model in use there; note: the line on top; onPick(m) after a choice (default: the model for
     everything new); extra: html under the list; more: opens the full settings. */
  ai.chooser = async function ({ who = 'Olaf', current, note, onPick, extra = '', bind, more } = {}) {
    const { esc } = BW, t = (s) => BW.t(s), forAll = !current;
    const box = document.createElement('div');
    const win = BW.modal({ title: `🔀 ${t('Change model')}`, body: box, wide: true });
    const info = window.BW_HOST && window.BW_HOST.system ? await window.BW_HOST.system().catch(() => ({})) : {};
    await Promise.all([ai.latest().catch(() => false)].concat(MODELS.filter((m) => m.supplier === 'local' && !m.cloud).map((m) => ai.checkLocal(m.id).catch(() => false))));
    const fit = fitsHere(info.memoryGB);
    const groups = [['Free, on this computer', 'Private: nothing leaves this computer. Works while this computer and the Ollama app are on.', MODELS.filter((m) => m.supplier === 'local' && !m.cloud)],
      ['In the cloud, with Ollama credits', 'Works on any computer. Make sure your Ollama account has credits.', MODELS.filter((m) => m.cloud)],
      ['Claude, with your own key', 'You pay Anthropic per use. Always the newest models.', MODELS.filter((m) => m.supplier === 'anthropic').sort((a, b) => a.input - b.input)]];
    const cur = current || (ai.ready() ? ai.model : null);
    const row = (m) => {
      const ok = ai.ready(m), small = !ok && m.memory && info.memoryGB && m.memory > info.memoryGB;
      const about = [m.input ? perChatText(m) : '', m.custom ? t('Not tested with the experts yet') : m.cloud ? t('Not tested with Olaf yet') : '', !ok && m.size ? (small ? t('Needs {0} GB of memory; this computer has {1}.').replace('{0}', m.memory).replace('{1}', info.memoryGB) : t('{0} GB download').replace('{0}', m.size)) : ''].filter(Boolean).join(' · ');
      return `<button type="button" data-use="${esc(m.id)}" aria-pressed="${!!cur && m.id === cur.id}"${small ? ' disabled' : ''}><b translate="no">${esc(m.model)}</b><small>${esc(t(m.name))}${m === fit ? ` · ${esc(t('Fits this computer'))}` : ''}</small><small>${esc(about)}</small>${ok ? '' : small ? '' : `<small class="faint">${esc(t('Set it up →'))}</small>`}</button>`;
    };
    box.innerHTML = `<p class="faint">${esc(note || t('This model answers in Busy’s own chat. You can change it at any time.'))}</p>
      ${groups.map(([h, p, l]) => `<div class="field" style="margin-top:16px"><span>${esc(t(h))}</span></div><p class="faint" style="margin:0 0 8px">${esc(t(p))}</p><div class="model-cards">${l.map(row).join('')}</div>`).join('')}
      <p class="faint" style="margin-top:14px">${esc(t('Prices are estimates for a typical conversation.'))} ${esc(t('Claude Opus 5.6 needs Anthropic to keep conversations for 30 days.'))}</p>${extra}
      ${more ? `<p style="margin-top:10px"><button type="button" class="link" data-more>⚙️ ${esc(t('All AI settings'))}</button></p>` : ''}`;
    const use = (m) => { if (forAll) ai.model = m.id; BW.toast(esc(m.model), '🔀'); if (onPick) onPick(m); };
    box.querySelectorAll('[data-use]').forEach((b) => { b.onclick = () => {
      const m = MODELS.find((x) => x.id === b.dataset.use), was = ls.get('bw.claudeModel');
      win.close();
      if (!m) return null;
      if (ai.ready(m)) return use(m);
      // Setting one up makes it the model for everything; chosen for one conversation only, the default goes back.
      const done = () => { if (!forAll) { if (was) ai.model = was; else ls.set('bw.claudeModel', ''); } else ai.model = m.id; if (onPick) onPick(m); };
      return m.supplier === 'anthropic' ? ai.setup({ who, at: 'claude', onDone: done }) : ai.setupLocal({ who, cloud: !!m.cloud, model: m.id, onDone: done });
    }; });
    const mo = box.querySelector('[data-more]'); if (mo) mo.onclick = () => { win.close(); more(); };
    if (bind) bind(box, win);
  };

  // The setup guide: from "what is an API key?" to a tested connection, one step at a time. Used by
  // Olaf and Ivy the first time, and from AI settings. The same steps are on the website
  // (busy.com.ai/help/claude-key.html) for people who want to read them first.
  //   who: the expert's name; onDone(): called once the key works.
  // In the Mac and Windows app with an expert, the Claude Console opens in the Busy browser, with the steps beside it.
  const inBusy = () => !!(window.BW_HOST && window.BW_HOST.dock && window.BW_HOST.web && BW.BROWSER && BW.BROWSER[BW.suite]);
  ai.setup = function ({ who = 'Your AI expert', onDone, at } = {}) {
    const { $, esc } = BW;
    const open = (url) => BW.openUrl(url);
    const box = document.createElement('div');
    const cheap = ai.startOf('anthropic'), mid = MODELS.find((x) => x.id === 'claude-sonnet-5-5') || MODELS[1];
    // First: how the expert thinks. Three ways, in plain words; Busy looks at this computer and recommends one.
    const pick = { t: `How should ${esc(who)} think?`, choose: true, b: `
        <p>${esc(who)} thinks with an AI. Choose where it runs: you can switch any time in ⚙️ AI settings.</p>
        <div class="model-cards ways" style="margin-top:14px">
          <button type="button" data-pick="local"><b>🖥️ On this computer</b><small>Free and private: nothing leaves this computer.</small><small data-fit>Looking at this computer…</small></button>
          <button type="button" data-pick="cloud"><b>🦙 Your Ollama account</b><small>Bigger models on Ollama's servers, through the free Ollama app.</small><small>No big download · about 10 minutes</small></button>
          <button type="button" data-pick="anthropic"><b>✳️ Your Claude account</b><small>The best results. You pay Anthropic per use, often a few cents a job.</small><small>Step by step, about five minutes</small></button>
        </div>
        <p class="faint" data-fitnote style="margin-top:10px"></p>
        ${BW.connectExpert ? `<p class="faint" style="margin-top:6px">Already use the Claude app? <button type="button" class="link" data-viaapp>${esc(who)} can work there too</button>, without a key. The work is then prepared in your Busy folder, not done in the Busy browser.</p>` : ''}` };
    const steps = [pick,
      { t: `Connect ${esc(who)} to Claude`, b: `
        <p>${esc(who)} thinks with <b>Claude</b>, the AI made by Anthropic. You connect it with your own <b>API key</b>: a long password that lets this browser talk to Claude for you. It takes about five minutes, once.</p>
        <div class="idea" style="margin-top:14px"><span class="e">💡</span><div><b>Good to know</b><br>
          ${BIZ ? '• The API is a separate account from the Claude app. The Max, Ultra and Team plans include monthly API credits you can claim on claude.ai, under Settings, then Billing. Free and Pro do not.' : '• A Claude chat subscription (Pro or Max) does <b>not</b> include API use. The API is a separate, pay-as-you-go account.'}<br>
          • You pay Anthropic directly, only for what you use. A typical conversation costs about <b>${usd(ai.perChat(cheap))}</b> on Fast and cheap (Claude Haiku), enough for most jobs, or <b>${usd(ai.perChat(mid))}</b> on Balanced (Claude Sonnet) for tougher ones (an estimate).<br>
          • Your key stays <b>only on this computer</b> and is only ever sent to Anthropic. Busy never sees it.</div></div>
        <p style="margin-top:14px">You need: an email address and a payment card. Prefer to read it all first? <button type="button" class="link" data-web>The same guide on busy.com.ai</button>.</p>` },
      { t: '1 · Make a Claude Console account', b: `
        <ol class="steps-list"><li>Open <b>console.anthropic.com</b>${inBusy() ? ' (the button below opens it in the Busy browser, with these steps beside it).' : ' (the button below opens it in a new tab).'}</li>
          <li>Sign up with your email or Google account, and confirm your email.</li>
          <li>If it asks what you’ll build, anything is fine: “personal use” is a good answer.</li></ol>
        <p style="margin-top:14px"><button type="button" class="btn${inBusy() ? ' btn-primary' : ''}" data-console>${inBusy() ? '🌐 Open it in the Busy browser' : '↗ Open console.anthropic.com'}</button></p>
        <p class="faint" style="margin-top:10px">Already have an account? Sign in and go to the next step.</p>` },
      { t: '2 · Add a little credit', b: `
        <ol class="steps-list"><li>In the console, open <b>Settings → Billing</b> (it may be called <b>Plans &amp; Billing</b>).</li>
          <li>Add a card and buy credit. The smallest amount is enough to start, about $5.</li>
          <li>Leave <b>auto-reload off</b> if you want to never pay more than you put in.</li></ol>
        <div class="idea" style="margin-top:14px"><span class="e">🛡️</span><div>Want a hard ceiling? Under <b>Settings → Limits</b> you can set a monthly spend limit at Anthropic. Busy also has its own monthly limit, which you set in the last step.</div></div>` },
      { t: '3 · Create your API key', b: `
        <ol class="steps-list"><li>Open <b>Settings → API keys</b> and click <b>Create key</b>.</li>
          <li>Name it something you’ll recognise, like <b>Busy ${esc(who)}</b>.</li>
          <li><b>Copy the key now.</b> It starts with <code>sk-ant-</code> and is shown only once. Lost it? No problem: delete it and create a new one.</li></ol>
        <div class="idea" style="margin-top:14px"><span class="e">🔒</span><div>Treat it like a password: don’t email it or put it in a shared document. Busy keeps it on this computer only, not in your folder.</div></div>` },
      { t: '4 · Paste it here', b: `
        <label class="field"><span>Your Claude API key</span><input class="in" type="password" data-key value="${esc(ai.keyFor('anthropic'))}" placeholder="sk-ant-…" autocomplete="off"></label>
        <label class="field" style="margin-top:12px"><span>Monthly limit in Busy, in US dollars</span><input class="in" inputmode="decimal" data-cap value="${ai.cap || 10}"><em>Busy stops sending requests when you reach it. You can change it any time in AI settings.</em></label>
        <div data-result style="margin-top:14px"></div>`, test: true },
      { t: 'You’re connected 🎉', b: `
        <p>Claude answered, so ${esc(who)} is ready. Your key is saved only on this computer.</p>
        <ul class="steps-list" style="margin-top:12px"><li>On another computer, paste the same key again (or make a second key).</li>
          <li>Change the model or your monthly limit any time in <b>⚙️ AI settings</b>.</li>
          <li>See exactly what you spent at console.anthropic.com → Usage.</li></ul>${BIZ ? '<p style="margin-top:14px"><button type="button" class="btn" data-models>🔀 Choose a model</button></p>' : ''}` },
    ];
    const PASTE = steps.findIndex((s) => s.test), DONE = steps.length - 1;
    // A Claude key already there, or back from the Busy browser with a key: straight to pasting and testing it.
    let i = at === 'paste' || ai.ready(ai.startOf('anthropic')) ? PASTE : at === 'claude' ? 1 : 0, m;
    const draw = () => {
      const s = steps[i];
      box.innerHTML = `<div class="setup-dots" aria-hidden="true">${steps.map((_, n) => `<i class="${n <= i ? 'on' : ''}"></i>`).join('')}</div><h3 style="margin:10px 0 12px">${s.t}</h3>${s.b}`;
      const c = $('[data-console]', box); if (c) c.onclick = () => {
        if (!inBusy()) return open('https://console.anthropic.com');
        try { sessionStorage.setItem('bw.connectGuide', JSON.stringify({ who, back: location.pathname.split('/').slice(-3).join('/') })); } catch (e) { /* no storage */ }
        location.href = `${BW.root}${BW.BROWSER[BW.suite]}#go/${encodeURIComponent('https://console.anthropic.com')}`;
      };
      const fit = $('[data-fit]', box);
      if (fit) {
        const sys = window.BW_HOST && window.BW_HOST.system;
        (sys ? sys().catch(() => ({})) : Promise.resolve({})).then((info) => {
          const gb = info.memoryGB, mod = fitsHere(gb), note = $('[data-fitnote]', box), card = $('[data-pick="local"]', box);
          if (!fit.isConnected) return;
          if (!gb) { fit.textContent = 'Needs 16 GB of memory or more'; return; }
          if (mod) { fit.textContent = `Recommended: this computer has ${gb} GB · ${mod.model}, a ${mod.size} GB download`; card.classList.add('best'); }
          else { fit.textContent = `This computer has ${gb} GB of memory: too little`; card.disabled = true; if (note) note.textContent = 'On this computer needs 16 GB of memory or more. Your Ollama account or your Claude account work on any computer.'; }
          // Too little room on the disk only matters while the model still has to be downloaded.
          // A model Ollama already has needs no download, and no room on the disk.
          const ol = window.BW_HOST && window.BW_HOST.ollama;
          if (mod && ol && ol.status) {
            ol.status().catch(() => ({})).then((st) => {
              if (!fit.isConnected) return;
              if ((st.models || []).some((n) => n === mod.id || n === mod.id + ':latest')) fit.textContent = `Recommended: this computer has ${gb} GB · ${mod.model}, already on this computer`;
              else if (info.freeGB && info.freeGB < mod.size + 5) fit.textContent = `${gb} GB of memory, but only ${info.freeGB} GB free on the disk: ${mod.model} needs ${mod.size} GB`;
            });
          }
        });
      }
      const w = $('[data-web]', box); if (w) w.onclick = () => open(BW.siteUrl + '/claude-key.html');
      const k = $('[data-key]', box); if (k) setTimeout(() => k.focus(), 30);
      const pm = $('[data-models]', box); if (pm) pm.onclick = () => { m.close(); ai.chooser({ who, onPick: onDone }); };
      const via = $('[data-viaapp]', box); if (via) via.onclick = () => { m.close(); setTimeout(() => BW.connectExpert(), 50); };
      box.querySelectorAll('[data-pick]').forEach((b) => b.onclick = () => {
        const who2 = b.dataset.pick;
        if (who2 === 'anthropic') { i++; draw(); return; }
        m.close();
        ai.setupLocal({ who, onDone, cloud: who2 === 'cloud' });
      });
      foot();
    };
    const test = async () => {
      const k = $('[data-key]', box).value.trim(), out = $('[data-result]', box);
      if (!/^sk-ant-/.test(k)) { out.innerHTML = '<p class="faint">⚠️ That doesn’t look like a Claude key: it should start with <code>sk-ant-</code>. Copy it again from the console.</p>'; return; }
      // Always Claude's key, tested on a Claude model: whatever model is in use now (an Ollama one, say) plays no part.
      ai.setKey('anthropic', k); ai.cap = BW.num($('[data-cap]', box).value);
      const cm = ai.supplier.id === 'anthropic' ? ai.model : ai.startOf('anthropic');
      out.innerHTML = '<p class="faint">⏳ Saying hello to Claude…</p>';
      try { await ai.test(cm); ai.model = cm.id; i = DONE; draw(); if (onDone) onDone(); } catch (e) {
        const msg = String((e && e.message) || e);
        const tip = /credit/i.test(msg) ? 'Add credit in step 2, wait a minute, then try again.'
          : /accept/i.test(msg) ? 'Copy the whole key again: it’s long, and one missing letter is enough.'
          : /Failed to fetch|NetworkError|network/i.test(msg) ? 'Check your internet connection, then try again.' : 'Try again in a minute.';
        out.innerHTML = `<div class="idea"><span class="e">🤔</span><div><b>${esc(msg)}</b><br>${tip}</div></div>`;
      }
    };
    const foot = () => {
      const f = $('.modal-foot', m.el); f.innerHTML = '';
      const btn = (label, kind, fn) => { const b = document.createElement('button'); b.className = 'btn' + (kind ? ' btn-' + kind : ''); b.textContent = label; b.onclick = fn; f.append(b); };
      if (i > 0 && i < DONE) btn('Back', 'ghost', () => { i--; draw(); });
      if (i < PASTE && !steps[i].choose) btn(i === 1 ? 'Let’s start' : 'Done, next', 'primary', () => { i++; draw(); });
      if (i === PASTE) btn('Test and save', 'primary', test);
      if (i === DONE) btn('Done', 'primary', () => m.close());
    };
    m = BW.modal({ title: '🔌 Connect AI', body: box, wide: true });
    draw();
  };

  // Connecting Claude in the Busy browser: the console is open there, and these steps sit beside it (the Browser page,
  // shared/busy-browser.js, shows this card and binds it). Only in an edition with an expert: this file is not in a free app.
  const guide = () => { try { return JSON.parse(sessionStorage.getItem('bw.connectGuide') || 'null'); } catch (e) { return null; } };
  const endGuide = () => { try { sessionStorage.setItem('bw.connectGuide', ''); } catch (e) { /* no storage */ } };
  ai.connectCard = {
    html(url) {
      const { esc } = BW, g = guide();
      let host = ''; try { host = new URL(url).host; } catch (e) { /* no page */ }
      if (!g || !/(^|\.)(anthropic|claude)\.com$/.test(host)) return '';
      return `<div class="card bconnect"><h3>🔌 ${esc(BW.t('Connect'))} ${esc(g.who || '')} ${esc(BW.t('to Claude'))}</h3>
      <ol class="steps-list"><li>${esc(BW.t('Sign up or sign in. You type your password yourself: Busy never sees it.'))}</li>
        <li>${esc(BW.t('Settings, then Billing: add a card and a little credit, about $5. You type the card number yourself.'))}</li>
        <li>${esc(BW.t('Settings, then API keys: Create key, name it'))} <b>Busy ${esc(g.who || '')}</b>, ${esc(BW.t('and copy it.'))}</li></ol>
      <div class="jobs"><button type="button" class="btn btn-primary" data-connback>🔑 ${esc(BW.t('I have my key: paste it'))}</button><button type="button" class="btn btn-ghost" data-connstop>${esc(BW.t('Not now'))}</button></div></div>`;
    },
    bind(side) {
      const kb = BW.$('[data-connback]', side), ks = BW.$('[data-connstop]', side), g = guide();
      if (kb && g) kb.onclick = () => { endGuide(); location.href = `${BW.root}${g.back || ''}#connect`; };
      if (ks) ks.onclick = () => { endGuide(); const c = BW.$('.bconnect', side); if (c) c.hidden = true; };
    },
  };

  // The Ollama guide: what it is, install it, download the model, test it. In the Mac and Windows app, Busy checks
  // Ollama and downloads the model itself (window.BW_HOST.ollama); elsewhere the person types one command.
  ai.setupLocal = async function ({ who = 'your AI expert', onDone, cloud = false, model = '' } = {}) {
    const { $, esc } = BW;
    const host = window.BW_HOST && window.BW_HOST.ollama;
    const info = window.BW_HOST && window.BW_HOST.system ? await window.BW_HOST.system().catch(() => ({})) : {};
    const mod = MODELS.find((x) => x.id === model) || (cloud ? MODELS.find((x) => x.cloud) : null) || fitsHere(info.memoryGB) || MODELS.find((x) => x.first);
    const gb = (n) => (n / 1e9).toFixed(1);
    const box = document.createElement('div');
    const steps = [
      cloud ? { t: 'Use your Ollama account', b: `
        <p>With <b>Ollama</b>, a free app, ${esc(who)} can use big AI models that run on Ollama's servers, signed in with your own Ollama account.</p>
        <div class="idea" style="margin-top:14px"><span class="e">💡</span><div><b>Good to know</b><br>
          • No big download, and any computer will do.<br>
          • What ${esc(who)} reads and writes goes to Ollama's servers to be answered, like with Claude.<br>
          ${BIZ ? '• Cloud models use credits: make sure your Ollama account has some. You buy them, or a plan, at ollama.com.' : '• Ollama decides what an account includes: see ollama.com for its plans and limits.'}<br>
          • The model is <b>${esc(mod.model)}</b>.${BIZ ? ` ${perChatText(mod)}` : ''}</div></div>` } : { t: 'Run the AI on this computer', b: `
        <p>With <b>Ollama</b>, a free app, the AI runs on your own computer instead of at an AI company.</p>
        <div class="idea" style="margin-top:14px"><span class="e">💡</span><div><b>Good to know</b><br>
          • <b>Free</b>: no account, no API key, no bill.<br>
          • <b>Private</b>: nothing you type or show ${esc(who)} leaves this computer.<br>
          • ${info.memoryGB ? `This computer has <b>${info.memoryGB} GB of memory</b>, ${model ? 'and you chose' : 'so Busy picked'} <b>${esc(mod.model)}</b>.` : `It needs a recent computer with <b>at least ${mod.memory} GB of memory</b>: a Mac with an Apple chip, or a Windows PC with a strong graphics card. To check on a Mac: Apple menu → About This Mac.`}<br>
          • The AI model is a <b>${mod.size} GB download</b>, once. Answers can be slower than with Claude, and for the hardest jobs Claude is still the best.</div></div>` },
      { t: '1 · Install Ollama', b: `
        <ol class="steps-list"><li>Open <b>ollama.com/download</b> (the button below opens it).</li>
          <li>Download Ollama for your computer and install it like any other app.</li>
          <li>Open Ollama once. On a Mac a small llama appears in the menu bar at the top of the screen; on Windows, next to the clock.</li></ol>
        <p style="margin-top:14px"><button type="button" class="btn" data-dl>↗ Open ollama.com/download</button></p>
        <p class="faint" style="margin-top:10px">Already have Ollama? Make sure it is open, then go to the next step.</p>` },
      cloud ? { t: '2 · Sign in to Ollama', check: true, b: `
        <ol class="steps-list"><li>Click the llama in the menu bar (Mac) or next to the clock (Windows) and open <b>Settings</b>.</li>
          <li>Choose <b>Sign in</b> and sign in with your Ollama account, or make one. You type your password yourself, on ollama.com.</li>
          <li>Come back here: Busy checks it and says hello to ${esc(mod.model)}.</li></ol>
        <div data-state style="margin-top:14px"></div>` } : { t: '2 · Download the AI model', check: true, b: `
        <p>The model is <b>${esc(mod.model)}</b>: free, and it passed all our tests. It works the tools, reads pictures and works in the Busy browser. ${host ? 'Busy downloads it into Ollama for you.' : ''}</p>
        <div data-state style="margin-top:14px"></div>` },
      { t: 'You’re set up 🎉', b: `
        <p>${esc(mod.model)} answered${cloud ? ' on your Ollama account' : ' on this computer'}, so ${esc(who)} is ready${cloud ? '' : ': free and private'}.</p>
        <ul class="steps-list" style="margin-top:12px"><li>Keep the <b>Ollama app open</b> while you work. It starts with your computer, unless you turned that off.</li>
          <li>The first answer after a break takes a little longer, while the model loads.</li>
          ${BIZ ? '<li>To use another model, press <b>Change model</b> in the chat.</li>' : '<li>To switch between this computer, Ollama and Claude, click the line under your expert’s name in the menu.</li>'}</ul>` },
    ];
    const CHECK = 2, DONE = steps.length - 1;
    let i = 0, m, pulling = false;
    const say = (html) => { const el = $('[data-state]', box); if (el) el.innerHTML = html; };
    const tip = (title, more, button) => say(`<div class="idea"><span class="e">🤔</span><div><b>${title}</b>${more ? '<br>' + more : ''}${button ? `<p style="margin-top:10px"><button type="button" class="btn" data-again>${button}</button></p>` : ''}</div></div>`);
    const wire = () => { const a = $('[data-again]', box); if (a) a.onclick = check; const d = $('[data-pull]', box); if (d) d.onclick = pull; const t = $('[data-try]', box); if (t) t.onclick = test; };
    const test = async () => {
      say(`<p class="faint">⏳ Saying hello to ${esc(mod.model)}… The first time can take up to a minute while it loads.</p>`);
      BW.ai.model = mod.id; ai.setLocalReady(mod.id);
      try { await ai.test(); i = DONE; draw(); if (onDone) onDone(); }
      catch (e) {
        ai.setLocalReady('');
        const msg = String((e && e.message) || e);
        if (cloud && /401|unauthori|sign ?in|forbidden/i.test(msg)) tip('Ollama says you are not signed in yet.', 'Sign in in the Ollama app (step 2), then check again.', 'Check again');
        else tip(esc(msg), '', 'Check again');
        wire();
      }
    };
    const pull = async () => {
      if (pulling) return; pulling = true;
      say(`<p>⬇️ <b>Downloading ${esc(mod.model)}</b>. This can take 10 to 60 minutes, depending on your internet. You can keep working; leave this window open.</p><progress data-bar max="100" value="0" style="width:100%;margin-top:10px"></progress><p class="faint" data-gb style="margin-top:6px"></p>`);
      try {
        await host.pull(mod.id, (p) => {
          const bar = $('[data-bar]', box), txt = $('[data-gb]', box);
          if (!bar || !p.total || p.total < 1e8) return; // the big part is the model itself; small parts flash by
          bar.value = Math.floor(100 * p.completed / p.total);
          if (txt) txt.textContent = `${gb(p.completed)} of ${gb(p.total)} GB`;
        });
        pulling = false; test();
      } catch (e) {
        pulling = false;
        const msg = String((e && e.message) || e);
        if (/OLLAMA_NOT_RUNNING/.test(msg)) tip('Ollama stopped running.', 'Open the Ollama app again, then continue: the download picks up where it stopped.', 'Check again');
        else if (/newer version/i.test(msg)) tip('Your Ollama is too old for this model.', 'Update Ollama (in its menu, or download it again from ollama.com), then continue.', 'Check again');
        else if (/space|disk/i.test(msg)) tip(`Not enough free space on this computer.`, `The model needs about ${mod.size} GB. Free up some space, then continue.`, 'Check again');
        else tip(esc(msg), 'Check your internet connection, then continue: the download picks up where it stopped.', 'Check again');
        wire();
      }
    };
    async function check() {
      if (!host) { // a plain browser: no way to look at Ollama from here, so one command does the download
        say(`<ol class="steps-list"><li>Open <b>Terminal</b> (Mac) or <b>PowerShell</b> (Windows).</li><li>Type <code>ollama pull ${esc(mod.id)}</code> and press Enter. Wait until it says <b>success</b>.</li></ol><p style="margin-top:12px"><button type="button" class="btn btn-primary" data-try>Test it</button></p>`);
        return wire();
      }
      say('<p class="faint">⏳ Looking for Ollama on this computer…</p>');
      const st = await host.status().catch(() => ({ running: false, models: [] }));
      if (!st.running) { tip('Ollama is not running on this computer.', 'Install it in the previous step, or open the Ollama app if it is already installed. Wait a few seconds, then check again.', 'Check again'); return wire(); }
      if (st.models.includes(mod.id)) return test();
      // An account model is only a name to add (a few kilobytes), then a hello.
      if (cloud) { say(`<p class="faint">⏳ Adding ${esc(mod.model)} to Ollama…</p>`); try { await host.pull(mod.id, () => {}); } catch (e) { /* the hello says what is wrong */ } return test(); }
      say(`<p>✅ Ollama is running. The model is not on this computer yet.</p><p style="margin-top:12px"><button type="button" class="btn btn-primary" data-pull>⬇️ Download ${esc(mod.model)} (${mod.size} GB)</button></p>`);
      wire();
    }
    const draw = () => {
      const s = steps[i];
      box.innerHTML = `<div class="setup-dots" aria-hidden="true">${steps.map((_, n) => `<i class="${n <= i ? 'on' : ''}"></i>`).join('')}</div><h3 style="margin:10px 0 12px">${s.t}</h3>${s.b}`;
      const d = $('[data-dl]', box); if (d) d.onclick = () => BW.openUrl('https://ollama.com/download');
      foot();
      if (s.check) check();
    };
    const foot = () => {
      const f = $('.modal-foot', m.el); f.innerHTML = '';
      const btn = (label, kind, fn) => { const b = document.createElement('button'); b.className = 'btn' + (kind ? ' btn-' + kind : ''); b.textContent = label; b.onclick = fn; f.append(b); };
      if (i > 0 && i < DONE) btn('Back', 'ghost', () => { if (!pulling) { i--; draw(); } });
      if (i < CHECK) btn(i === 0 ? 'Let’s start' : 'Done, next', 'primary', () => { i++; draw(); });
      if (i === DONE) btn('Done', 'primary', () => m.close());
    };
    m = BW.modal({ title: cloud ? '🦙 Your Ollama account' : '🖥️ Ollama on this computer', body: box, wide: true });
    draw();
  };
})();
