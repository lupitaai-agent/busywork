/* The link between Busy and the person's own Claude: no key, no second bill.

   The expert's skills are a plugin in the person's Claude. Busy's folder is where the two meet, in a folder
   called "Claude" inside it:
     Claude/START HERE.md   what this is, for Claude and for a curious person
     Claude/now/            the briefing: Busy writes it (where things stand), Claude reads it
     Claude/files/          the expert's own files (profile, notes, finished work): both read and write
     Claude/cards/          Claude writes one card per piece of prepared work; Busy shows it as "Needs your yes"
     Claude/done/           Busy moves a card here once the person said yes or no
   Claude never changes Busy's own records. A card holds the changes as a list of the expert's own tool calls, and
   Busy runs them itself when the person says yes: the same code the key-based expert uses.

   Loaded by core.js on every page of an edition that has the expert (apps/<expert>/room/link.js). It provides
   BW.cards (read by shared/frame.js), BW.askExpert, the expert's card in the rail, and the three steps to connect.
   It does nothing until the person connects, and after that only when something changed. */
(function () {
  'use strict';
  const BW = window.BW;
  const x = BW.EXPERTS && BW.EXPERTS[BW.suite];
  if (!x || BW.expertLink) return;
  const { esc } = BW;
  // The website demo: pretend cards, so a visitor sees what the expert prepares. No AI, and nothing is kept.
  const DEMO = (x.id === 'olaf' && BW.olafEdition === 'demo') || !!(window.BW_HOST && window.BW_HOST.expertDemo);
  const DIR = 'Claude';
  const STUB = { edition: 'full', skills: [], refs: {}, templates: {}, groups: [], voice: { words: [], phrases: [] } };
  /* read: tools whose answer is the briefing (no input needed). detail: one file per open thing, for the tools
     that need an id. never: tools that make no sense on a card. Every other tool may be used on a card. */
  const CFG = {
    olaf: { plugin: 'busy-business', app: 'Busy Business', hello: 'Set up Busy Business with me', coll: 'olaf-files', lib: 'olafLibrary', tools: () => BW.olafWs, dirs: ['brand-documents', 'memory', 'output', 'content-inbox'],
      scripts: ['shared/ai.js', 'apps/marketing/profile.js', 'shared/mkt-dash.js', 'shared/mkt-insights.js', 'shared/qr.js', 'shared/mkt-content.js', 'shared/projects.js', 'apps/olaf/room/files.js', 'apps/olaf/workspace.js'],
      read: ['operations_overview', 'business_numbers', 'brand_profile', 'plan_list', 'content_list', 'project_list'],
      never: ['list_dir', 'read_file', 'write_file', 'append_file', 'edit_file', 'use_skill', 'check_voice', 'invoice_get', 'project_get'],
      detail: [['invoices', 'invoice_get', 'operations_overview', (o) => [].concat(o.waitingForPayment || [], o.draftsNotSent || [], o.quotesOut || []).map((i) => ({ number: i.number }))],
        ['projects', 'project_get', 'project_list', (o) => (o.projects || []).filter((p) => p.status !== 'done').map((p) => ({ id: p.id }))]],
      ask: ['What needs me today?', 'Put my brand on one page', 'Write this week’s post'],
      // The ⚡ Skills button: [emoji, name, what it opens on Olaf's page].
      jobs: [
        ['This week', [['⏰', 'Weekly check-in', 'skill/marketing-journey/Weekly check-in'], ['✍️', 'This week’s posts', 'skill/social-media'], ['📰', 'Write a newsletter', 'skill/newsletter'], ['⭐', 'Get more reviews', 'skill/word-of-mouth']]],
        ['Your website and your numbers', [['🧭', 'Does my website say who we are?', 'job/site'], ['🔎', 'Check the basics for Google', 'job/basics'], ['📈', 'What do my numbers say?', 'job/numbers'], ['📍', 'Easy to find', 'skill/local-presence']]],
        ['Your brand', [['🪧', 'Brand on one page', 'skill/brand-session'], ['🔑', 'Buying moments', 'skill/category-entry-points'], ['🎨', 'Brand assets', 'skill/distinctive-assets'], ['⚔️', 'Battle cards', 'skill/competitive-battlecards']]],
        ['Every month', [['📊', 'Monthly review', 'skill/marketing-journey/Monthly review'], ['🗓️', 'Make the plan again', 'replan'], ['💛', 'Brand health', 'skill/brand-health'], ['🗞️', 'Press and partners', 'skill/pr-local-press']]],
      ] },
    ivy: { plugin: 'busy-growth', app: 'Busy Growth', hello: 'Set up Busy Growth with me', coll: 'ivy-files', lib: 'ivyLibrary', tools: () => BW.ivyTools, dirs: ['', 'output'],
      scripts: ['shared/growth.js', 'shared/ai.js', 'apps/ivy/room/files.js', 'apps/ivy/tools.js'],
      read: ['growth_overview', 'skills_list', 'wins_list', 'learning_list', 'applications_list', 'career_list', 'cv_list', 'stories_list', 'contacts_list', 'reviews_list', 'library_search'],
      never: ['list_files', 'read_file', 'write_file', 'append_file', 'edit_file', 'use_skill', 'check_voice', 'suggest_next', 'library_read', 'application_get'],
      detail: [['applications', 'application_get', 'applications_list', (o) => (Array.isArray(o) ? o : []).map((a) => ({ id: a.id }))]],
      ask: ['What am I worth?', 'Get me ready for my review', 'Help me find what I achieved this year'] },
    juno: { plugin: 'busy-home', app: 'Busy Home', hello: 'Set up Busy Home with me', coll: 'juno-files', lib: 'junoLibrary', tools: () => BW.junoTools, dirs: ['', 'output'],
      scripts: ['shared/house.js', 'shared/filetext.js', 'shared/ai.js', 'apps/juno/room/files.js', 'apps/juno/tools.js'],
      read: ['home_overview', 'papers_list', 'contracts_list', 'upkeep_list', 'inventory_list', 'letters_list', 'binder_list', 'move_get', 'household_list', 'costs_overview', 'tax_overview', 'drop_list'],
      never: ['list_files', 'read_file', 'write_file', 'append_file', 'edit_file', 'use_skill', 'check_voice', 'suggest_next', 'papers_search', 'paper_read', 'open_document'],
      detail: [],
      ask: ['What do I need to do this week?', 'I have a letter I do not understand', 'What do we pay for every month?'] },
    wren: { plugin: 'busy-rentals', app: 'Busy Rentals', hello: 'Set up Busy Rentals with me', coll: 'wren-files', lib: 'wrenLibrary', tools: () => BW.wrenTools, dirs: ['', 'output'],
      scripts: ['shared/rentals.js', 'shared/filetext.js', 'shared/ai.js', 'apps/wren/room/files.js', 'apps/wren/tools.js'],
      read: ['rentals_overview', 'homes_list', 'country_pack', 'letters_list', 'costs_list', 'tax_year', 'inbox_list'],
      never: ['list_files', 'read_file', 'write_file', 'append_file', 'edit_file', 'use_skill', 'check_voice', 'suggest_next', 'home_get', 'rent_ledger', 'reports_get', 'deposit_state', 'rent_review', 'open_document', 'read_tenancy'],
      detail: [['homes', 'home_get', 'homes_list', (o) => (Array.isArray(o) ? o : []).map((h) => ({ id: h.id }))],
        ['rent', 'rent_ledger', 'homes_list', (o) => (Array.isArray(o) ? o : []).filter((h) => h.tenancy && h.tenancy.id).map((h) => ({ tenancy_id: h.tenancy.id }))],
        ['reports', 'reports_get', 'homes_list', (o) => (Array.isArray(o) ? o : []).filter((h) => h.tenancy && h.tenancy.id).map((h) => ({ tenancy_id: h.tenancy.id }))]],
      ask: ['What is due at my rentals this month?', 'Read my tenancy agreement', 'The tenant reported a repair'] },
    sal: { plugin: 'busy-kitchen', app: 'Busy Kitchen', hello: 'Plan my week with me', coll: 'sal-files', lib: 'salLibrary', tools: () => BW.salTools, dirs: ['', 'output'],
      scripts: ['shared/kitchen-data.js', 'shared/kitchen-words.js', 'shared/kitchen-swaps.js', 'shared/kitchen.js', 'shared/filetext.js', 'shared/ai.js', 'apps/sal/room/files.js', 'apps/sal/tools.js'],
      read: ['kitchen_overview', 'pantry_list', 'find_dishes', 'recipes_list', 'plan_list', 'shopping_list', 'cooked_list', 'food_calendar', 'inbox_list'],
      never: ['list_files', 'read_file', 'write_file', 'append_file', 'edit_file', 'use_skill', 'check_voice', 'suggest_next', 'recipe_get', 'dish_get', 'dishes_search', 'kitchen_get', 'convert', 'open_document'],
      detail: [['recipes', 'recipe_get', 'recipes_list', (o) => (Array.isArray(o) ? o : []).map((r) => ({ id: r.id }))],
        ['dishes', 'dish_get', 'plan_list', (o) => [...new Set((Array.isArray(o) ? o : []).map((p) => p.dishId).filter(Boolean))].map((id) => ({ id }))]],
      ask: ['What can I cook tonight?', 'Plan our dinners for this week', 'Read my grandmother’s recipe'] },
  }[x.id];
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } } };
  const jget = (k, d) => { try { return JSON.parse(ls.get(k)) || d; } catch (e) { return d; } };
  const K = (n) => `bw.claude.${n}:${x.id}`;
  const MODE = 'bw.expert.mode:' + x.id;
  const mode = () => (DEMO ? 'claude' : ls.get(MODE) || '');
  /* Busy Business has two roles that can both be filled. The assistant ("grokbot", or "claude": the Claude app with the plugin)
     works from the folder and prepares cards. Quick help is a model that answers in Busy's own chat: Ollama, or Claude with a
     key (shared/ai.js). Setting one never switches the other off. Both are settings of this app, never a file in the folder, and
     never a guess about who is connected. Who chose before there were two roles keeps what they had. */
  const CHOICE = 'bw.expert.choice:' + x.id, CHOICES = { ollama: 'Ollama', claude: 'Claude', grokbot: 'Grok Bot' };
  const keyed = () => {
    if (BW.ai && BW.ai.ready) return BW.ai.ready();
    if (x.id !== 'olaf' || !BW.biz) return !!(ls.get('bw.claudeKey') || ls.get('bw.localReady'));
    const id = String(ls.get('bw.claudeModel') || ''); // a page without the AI code: the model in use must be the one that is set up
    return /^claude-/.test(id) || !id ? !!ls.get('bw.claudeKey') : String(ls.get('bw.localReady') || '').split(',').includes(id);
  };
  const onModel = () => (BW.ai && BW.ai.supplier ? BW.ai.supplier.id === 'local' : /:/.test(String(ls.get('bw.claudeModel') || '')));
  const choice = () => {
    if (DEMO) return 'claude';
    const c = ls.get(CHOICE);
    if (x.id === 'olaf' && BW.biz) { if (helper()) return helper(); } else if (CHOICES[c]) return c;
    if (mode() === 'claude') return 'claude';
    return keyed() ? (onModel() ? 'ollama' : 'claude') : '';
  };
  // The assistant with its own app: 'grokbot', 'claude' or ''. Both work from the folder.
  const helper = () => (DEMO ? 'claude' : mode() !== 'claude' ? '' : ls.get(CHOICE) === 'grokbot' ? 'grokbot' : 'claude');
  const helperName = () => (helper() ? CHOICES[helper()] : '');
  // Quick help in Busy's own chat: { name, where }, or null.
  const quick = () => (DEMO || !keyed() ? null : onModel()
    ? (/[:-]cloud$/.test(BW.ai ? BW.ai.model.id : String(ls.get('bw.claudeModel'))) ? { name: 'Ollama', where: 'with credits' } : { name: 'Ollama', where: 'free, on this computer' }) : { name: 'Claude', where: 'paid per use' });
  // choose('grokbot' or 'claude') sets the assistant, choose('none') goes on without one. Quick help is chosen in ai.chooser.
  const choose = (c) => { if (c !== 'none' && c !== 'grokbot' && c !== 'claude') return; if (c !== helper()) ls.set(K('met'), ''); ls.set(CHOICE, c === 'none' ? '' : c); ls.set(MODE, c === 'none' ? 'key' : 'claude'); paint(); };
  const page = (name) => `${BW.root}apps/olaf/${name}`;
  const folder = () => !!BW.store && BW.store.kind === 'folder';
  const live = () => !DEMO && folder() && mode() === 'claude';

  // ---------- files in the Claude folder ----------
  // Busy Business notes which records a card made, for "Made by Olaf" (shared/business.js); the other suites have no labels.
  const noted = (title, run) => (x.id === 'olaf' && BW.biz ? BW.biz.during(title, run, helper()) : run());
  const readText = async (path) => { const f = await BW.store.readFile(path); if (!f) return null; return typeof f.text === 'function' ? f.text() : new TextDecoder().decode(f); };
  const writeText = (path, text) => BW.store.writeFile(path, new Blob([text], { type: 'text/plain' }), { download: false });
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36) + ':' + s.length; };

  // The expert's own tools, loaded when the first briefing or the first card needs them: never on a page that has no use for them.
  let ready = null;
  const loaded = (src) => [...document.scripts].some((s) => (s.src || '').split('?')[0].endsWith('/' + src));
  function tools() {
    if (!ready) ready = (async () => {
      if (!CFG.tools()) {
        BW[CFG.lib] = BW[CFG.lib] || STUB; // the skills themselves live in the Claude plugin; the tools only need the shape
        for (const src of CFG.scripts) if (!loaded(src)) await BW.loadScript(BW.root + src);
      }
      const t = CFG.tools();
      if (t.ensureSeeded) await t.ensureSeeded();
      return t;
    })();
    return ready;
  }

  const START = () => `# Busy and Claude meet here

This folder belongs to ${CFG.app}. ${x.name}, ${String(x.role).toLowerCase()}, works from it.

- now/    Where things stand today. Busy writes these files. Read them; never change them.
- files/  ${x.name}'s own files: what was learned, and finished work. Read and write here.
- cards/  One card (a .json file) for each piece of work that changes something in Busy.
          The person sees it in Busy as "Needs your yes". Busy makes the change when they say yes.
- done/   Cards the person answered. Read them to see what was accepted and what was not.

Never change any other file in the Busy folder: Busy keeps its records there.
The skill "${x.id}" of the ${CFG.plugin} plugin explains the rest.
${x.id === 'olaf' && BW.biz ? `
How Busy reads a report in files/output/ (all optional):
- End it with "## Your decisions" and a numbered list: Busy asks the owner about each one.
- To put the week's three actions on Today, save a report with a line "Goal: ..." and a heading "## Top three this week",
  then three numbered items: **the action.** one line why (output/the-report-it-comes-from.md). Shown for seven days.
- To show the owner your schedule under Upcoming, save it as files/output/assistant-plan-<date>-<HHMM>.md: lines "assistant: your name",
  "time zone: ..." and "updated: YYYY-MM-DD HH:MM", then a table | Routine | Schedule | Last run | Last result | Next run | Produced |.
  A new file each time; never change an older one.
- When there is a file called PAUSE (or PAUSE.txt) in this folder, the owner paused you: stop, and do nothing new until it is gone.
` : ''}`;

  /* The briefing: where things stand, as the expert's own reading tools tell it. One file per tool, written only
     when it says something new. */
  let briefing = null;
  function brief(force) {
    if (!live()) return Promise.resolve();
    if (briefing) return briefing;
    briefing = (async () => {
      const t = await tools(), today = BW.today(), wrote = force ? {} : jget(K('now'), {});
      const put = async (path, text) => { const h = hash(text); if (wrote[path] === h) return; await writeText(`${DIR}/${path}`, text); wrote[path] = h; };
      await put('START HERE.md', START());
      const s = BW.settings, who = [['Name', x.id === 'olaf' ? s.businessName : s.ownerName], ['Owner', x.id === 'olaf' ? s.ownerName : ''], ['Lives with', s.household], ['Now', s.headline], ['Heading for', s.targetRole], ['Goal', s.goal],
        ['Moment', s.moment ? `${s.moment}${s.momentDate ? ' on ' + s.momentDate : ''}` : ''], ['Website', s.website], ['City', s.city], ['Country', s.country], ['Currency', s.currency], ['Language', window.BusyLang || 'en']].filter(([, v]) => v);
      const day = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', o);
      const days = Array.from({ length: 14 }, (_, i) => BW.addDays(today, i)).map((d) => `${day(d, { weekday: 'short', day: 'numeric', month: 'short' })} = ${d}`).join(', ');
      await put('now/today.md', `# Today\n\nToday is ${day(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} (${today}).\nThe next two weeks: ${days}.\nTake weekdays from this list; never work one out yourself.\n\n# Who this is\n\n${who.map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`);
      const said = {};
      for (const name of CFG.read) {
        let out; try { out = await t.dispatch(name, {}); } catch (e) { out = { error: String(e.message || e) }; }
        said[name] = out;
        await put(`now/${name}.md`, `# ${name}\n\nWhat Busy's "${name}" says today (${today}).\n\n${typeof out === 'string' ? out : 'Not available: ' + (out && out.error)}\n`);
      }
      for (const [file, tool, from, ids] of CFG.detail) {
        let list = []; try { list = ids(JSON.parse(said[from])); } catch (e) { /* nothing to show yet */ }
        const parts = [];
        for (const input of list.slice(0, 40)) { const out = await t.dispatch(tool, input); if (typeof out === 'string') parts.push(out); }
        await put(`now/${file}.md`, `# ${file}\n\nEach open one in full, as Busy's "${tool}" gives it (${today}).\n\n${parts.join('\n\n---\n\n') || 'None open.'}\n`);
      }
      // The real brand files the owner keeps in the Brand Kit: Claude can open them where they are.
      // Every dish of the six kitchens, so Claude can search them (Busy's dishes_search and find_dishes in the app).
      if (x.id === 'sal' && BW.kitchen) {
        await put('now/all_dishes.md', `# All dishes\n\nEvery dish of Busy Kitchen's six kitchens (${BW.kitchen.dishes.length}), one per line: id | name | in English | kitchen | kind | key ingredients. Busy's full house recipe of a dish in the week plan is in now/dishes.md; for any other dish, a recipe_save card with its dish_id copies the house recipe into the Recipe Box.\n\n${BW.kitchen.dishes.map((d) => [d.id, d.name, d.en !== d.name ? d.en : '', d.k, d.type, d.ing].join(' | ')).join('\n')}\n`);
      }
      if (x.id === 'olaf') {
        const bf = (await BW.store.listFiles('Brand files')).filter((n) => !n.startsWith('.')).sort();
        await put('now/brand_files.md', `# Brand files\n\nThe owner's real brand files (logo versions, fonts, photos, the brand guide), kept with the Brand Kit in the folder "Brand files" next to this "Claude" folder. Open them there; never change, move or delete them. To suggest a new file, write it to files/output/ and say so.\n\n${bf.map((n) => `- Brand files/${n}`).join('\n') || 'None yet. The owner adds them in Busy: Brand Kit, Your brand files.'}\n`);
      }
      // What the owner decided about the reports: approved is a go-ahead to build on, not work already done.
      if (x.id === 'olaf' && BW.biz) {
        const said = await BW.biz.answersText();
        const talks = (await BW.store.all('olaf-sessions')).filter((s) => String(s.updatedAt || '') >= BW.addDays(today, -7)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 25);
        if (quick() || talks.length) await put('now/done_in_busy.md', `# Done in Busy's own chat, the last seven days\n\nThe owner also asks for quick help inside Busy, from another model. Do not do this work again; build on it. The files are in files/.\n\n${talks.map((s) => `- ${String(s.updatedAt).slice(0, 10)}: ${String(s.job || s.title || 'A conversation').replace(/\s+/g, ' ').slice(0, 120)}${s.finished ? ' (finished)' : ''}${(s.files || []).length ? `. Files: ${s.files.join(', ')}` : ''}`).join('\n') || 'Nothing.'}\n`);
        if (said) await put('now/decisions.md', `# What the owner decided\n\nTheir answers to the decisions in your reports, newest first. Build on what they approved; do not bring back what they declined unless something changed. An answer changes nothing in Busy: every change still goes on a card.\n\n${said}\n`);
      }
      // The expert's own files, as real files Claude can read and write.
      const seen = jget(K('sync'), {});
      for (const r of await BW.store.all(CFG.coll)) {
        if (!r.path || r.content == null || /(^|\/)README\.md$/.test(r.path)) continue;
        const h = hash(r.content), p = `${DIR}/files/${r.path}`;
        if (seen[r.path] === h) continue;
        const disk = seen[r.path] ? await readText(p) : null;
        if (disk != null && hash(disk) !== seen[r.path]) continue; // Claude changed it meanwhile: the next pick-up takes that in first
        await writeText(p, r.content); seen[r.path] = h;
      }
      ls.set(K('sync'), JSON.stringify(seen)); ls.set(K('now'), JSON.stringify(wrote)); ls.set(K('briefed'), today); ls.set(K('dirty'), '');
    })().catch((e) => console.warn('The briefing for Claude was not written:', e && e.message)).finally(() => { briefing = null; });
    return briefing;
  }

  let later2 = () => {}; // a new briefing soon; set at the end, where the timers are
  /* What Claude wrote into files/: taken into Busy, and remembered so "Done for you" can name it. */
  async function pickUp() {
    if (!live()) return [];
    const seen = jget(K('sync'), {}), fresh = [];
    for (const dir of CFG.dirs) {
      for (const n of await BW.store.listFiles(`${DIR}/files${dir ? '/' + dir : ''}`)) {
        if (!/\.(md|txt)$/i.test(n)) continue;
        const path = (dir ? dir + '/' : '') + n, text = await readText(`${DIR}/files/${path}`);
        if (text == null || text.length > 200000 || seen[path] === hash(text)) continue;
        fresh.push([path, text]);
      }
    }
    if (!fresh.length) return [];
    const t = await tools(), took = [], biz = x.id === 'olaf' && BW.biz;
    // With two at work on the same files: a file that changed in Busy too since the last exchange is not overwritten. The
    // assistant's version is kept beside it, and Busy's goes back to the folder with the next briefing.
    if (biz && fresh.length) {
      const mine = new Map((await BW.store.all(CFG.coll)).map((r) => [r.path, r]));
      let both = 0;
      for (const f of fresh) {
        const r = mine.get(f[0]);
        if (!r || !seen[f[0]] || hash(r.content || '') === seen[f[0]] || r.content === f[1]) continue;
        const beside = f[0].replace(/(\.\w+)$/, `-${helper() || 'assistant'}-${BW.today()}$1`);
        seen[f[0]] = hash(f[1]); f[0] = beside; both++;
      }
      if (both) { ls.set(K('dirty'), '1'); later2(); BW.toast('A file changed in two places. Busy kept both versions.', '🗂️'); }
    }
    for (const [path, text] of fresh) {
      const out = await t.dispatch('write_file', { path, content: text }, { ask: async () => true }); // the person's own Claude changed it; the version before is kept
      seen[path] = hash(text);
      if (out && typeof out === 'object') console.info('Not taken from Claude:', path, out.error); else { took.push(path); if (biz) await BW.biz.came(path, helper()); }
    }
    ls.set(K('sync'), JSON.stringify(seen));
    if (took.length) ls.set(K('wrote'), JSON.stringify(jget(K('wrote'), []).concat(took.map((p) => ({ p, at: Date.now() }))).slice(-30)));
    return took;
  }

  // ---------- cards ----------
  const allowed = async (tool) => { const t = await tools(); return t.TOOLS.some((d) => d.name === tool) && !CFG.never.includes(tool) && !CFG.read.includes(tool); };
  // What a step on a card does, in plain words (for "Look").
  const WHAT = { plan_add: 'Add to your marketing plan', plan_update: 'Change your marketing plan', plan_remove: 'Change your marketing plan', brand_profile_update: 'Change your brand profile', log_numbers: 'Record the numbers of the month', content_add: 'Put posts on your calendar', content_update: 'Change a post on your calendar',
    project_create: 'Start a project', project_update: 'Change a project', people_add: 'Add people to the team', plan_items_add: 'Add tasks to a project', task_update: 'Change a task', milestone_update: 'Change a milestone',
    project_log_add: 'Write in the project log', invoice_draft: 'Prepare a draft in Invoices & Quotes', document_add: 'Save a letter in the Document Maker',
    library_add: 'Save in your Library', skills_update: 'Update your Skills Map', learning_add: 'Add to your Learning Planner', learning_update: 'Update your Learning Planner', wins_add: 'Add to your Wins Log',
    application_add: 'Add a job to your Job Tracker', application_update: 'Update an application', career_update: 'Update your career history', career_add: 'Add to your career history', profile_update: 'Save your headline and About',
    cv_create: 'Make a CV version', stories_add: 'Save interview stories', contact_update: 'Update a contact', review_save: 'Save your weekly review',
    paper_add: 'File documents in Paper Trail', paper_update: 'Update a document', contract_add: 'Add a contract', contract_update: 'Update a contract', upkeep_add: 'Add an upkeep job', upkeep_update: 'Update an upkeep job',
    upkeep_done: 'Mark a job as done', inventory_add: 'Add to your Home Inventory', letter_create: 'Save a letter in Letters', move_create: 'Start a move', move_add_tasks: 'Add tasks to the move', binder_add: 'Add to the Just in Case binder',
    home_add: 'Add a home', home_update: 'Update a home', tenancy_add: 'Add a tenancy', tenancy_update: 'Update a tenancy', check_record: 'Record a check', copy_given: 'Note the copy for the tenant',
    rent_record: 'Record rent received', letter_draft: 'Save a letter to the tenant', cost_add: x.id === 'juno' ? 'Add shared costs' : 'Add costs of a home',
    recipe_save: 'Save a recipe in your Recipe Box', recipe_update: 'Update a recipe', plan_add: 'Plan dinners', shopping_add: 'Add to the shopping list', pantry_add: 'Add to the pantry',
    pantry_update: 'Update the pantry', cooked_add: 'Stamp your kitchen passport', household_update: 'Save your household' };
  const say = (c) => { const i = c.input || {}, n = i.title || i.name || i.client || i.company || ''; return `${BW.t(WHAT[c.tool] || String(c.tool || '').replace(/_/g, ' '))}${n ? ': ' + n : ''}`; };
  async function readCard(file) {
    const raw = await readText(`${DIR}/cards/${file}`);
    if (raw == null) return null;
    let c; try { c = JSON.parse(raw); } catch (e) { return { id: file, bad: 'This card is not readable.' }; }
    if (!c || typeof c.title !== 'string' || !c.title.trim()) return { id: file, bad: 'This card has no title.' };
    const calls = Array.isArray(c.calls) ? c.calls.slice(0, 25) : [];
    for (const k of calls) if (!k || typeof k.tool !== 'string' || !(await allowed(k.tool))) return { id: file, title: c.title.slice(0, 160), bad: `This card wants to use "${k && k.tool}", which ${x.name} may not change.` };
    return { id: file, title: c.title.trim().slice(0, 160), why: String(c.why || '').slice(0, 300), emoji: String(c.emoji || '📝').slice(0, 4), show: String(c.show || '').slice(0, 20000), calls };
  }
  const DEMO_CARDS = { olaf: async () => {
    const today = BW.today(), inv = (await BW.store.all('invoices')).filter((i) => i.kind === 'invoice' && i.status === 'sent' && i.dueDate < today && BW.balanceOf(i) > 0)[0];
    const post = (await BW.store.all('mktcontent')).find((p) => p.status === 'ready' || p.status === 'draft');
    const who = inv ? (inv.client || {}).name || 'a client' : '', me = BW.settings.ownerName || BW.settings.businessName || '';
    return [inv && { id: 'd1', emoji: '🧾', title: `A friendly reminder to ${who}`, why: `${Math.round((new Date(today) - new Date(inv.dueDate)) / 864e5)} days late, ${BW.money(BW.balanceOf(inv))}. Written and ready to send.`, calls: [{ tool: 'document_add', input: { title: `Reminder: invoice ${inv.number}` } }],
      show: `Hello ${who},\n\nA short note about invoice ${inv.number}: it was due on ${inv.dueDate} and is still open for ${BW.money(BW.balanceOf(inv))}.\n\nCould you take a look this week? If it is already on its way, thank you, and please ignore this.\n\nKind regards,\n${me}` },
      post && { id: 'd2', emoji: '📣', title: `This week's post: ${post.title}`, why: `${post.channel || 'A post'}, in your voice, for the moment it belongs to.`, calls: [{ tool: 'content_update', input: { title: post.title } }], show: post.text || '' },
      { id: 'd3', emoji: '⭐', title: 'A review request to your last five customers', why: 'Two lines each. Reviews are the first thing a careful buyer looks for.', calls: [{ tool: 'document_add', input: { title: 'Review request' } }],
        show: `Hello [name],\n\nThank you for choosing us. If you have two minutes, a short review would help the next person find us: [link].\n\nThank you,\n${me}` }].filter(Boolean);
  }, ivy: async () => {
    const today = BW.today();
    const apps = await BW.store.all('applications'), late = apps.find((a) => a.nextDate && a.nextDate <= today && a.status === 'applied'), talk = apps.find((a) => a.status === 'interview');
    const wins = (await BW.store.all('wins')).sort((a, b) => (a.date < b.date ? 1 : -1));
    return [wins.length && { id: 'd1', emoji: '📄', title: 'Your worth on one page, ready for your review', why: `${wins.length} results from this year, each with its proof. Two minutes to read.`, calls: [],
      show: `${BW.settings.ownerName || ''}: what I am worth\n\nThis year, in three lines\n${wins.slice(0, 3).map((w) => `- ${w.title}${w.result ? ': ' + w.result : ''}`).join('\n')}\n\nWhat I am asking for\n- The next step towards ${BW.settings.targetRole || 'my next role'}, and the pay that goes with it.` },
      late && { id: 'd2', emoji: '✉️', title: `A follow-up to ${late.company}, ready to send`, why: `You applied ${Math.round((new Date(today) - new Date(late.appliedAt || late.savedAt)) / 864e5)} days ago and heard nothing. Short and friendly.`, calls: [{ tool: 'application_update', input: { company: late.company } }],
        show: `Hello,\n\nI applied for the ${late.role || 'role'} at ${late.company} recently and wanted to ask how the timing looks on your side. I am still very interested, and happy to send anything that helps.\n\nKind regards,\n${BW.settings.ownerName || ''}` },
      talk && { id: 'd3', emoji: '🎤', title: `Three stories to tell at ${talk.company}`, why: 'Picked from your wins for what the job ad asks. Practise each once.', calls: [{ tool: 'stories_add', input: { items: [1, 2, 3] } }],
        show: wins.slice(0, 3).map((w, i) => `${i + 1}. ${w.title}\n   What you did: ${w.what || ''}\n   The result: ${w.result || ''}`).join('\n\n') }].filter(Boolean);
  }, juno: async () => {
    const today = BW.today();
    const contracts = await BW.store.all('contracts'), gym = contracts.find((c) => c.kind === 'sport') || contracts[0], energy = contracts.find((c) => c.kind === 'energy');
    const paper = (await BW.store.all('papers')).filter((p) => p.expires && p.expires > today).sort((a, b) => (a.expires < b.expires ? -1 : 1))[0];
    const letter = gym && (await BW.store.all('letters')).find((l) => l.contractId === gym.id);
    const eur = (n) => BW.money(n);
    return [gym && { id: 'd1', emoji: '✉️', title: `The letter to cancel ${String(gym.name).toLowerCase() === 'gym' ? 'the gym' : gym.name}, ready to send`, why: `It renews for a year unless the letter is there in time. That is ${eur(BW.num(gym.cost) * 12)} a year.`, calls: [{ tool: 'letter_create', input: { title: `Cancellation: ${gym.name}` } }],
      show: letter ? letter.body : `Dear sir, madam,\n\nI am cancelling my membership as of the end of the current term. Please confirm in writing.\n\nKind regards,\n${BW.settings.ownerName || ''}` },
      paper && { id: 'd2', emoji: '🪪', title: `${paper.title}: what to bring, and when to book`, why: `It runs out in ${Math.round((new Date(paper.expires) - new Date(today)) / 864e5)} days. Booking takes about a week.`, calls: [{ tool: 'upkeep_add', input: { items: [1] } }],
        show: `1. Book the appointment at the town hall this week.\n2. Bring: the old document, one recent photo, a bank card.\n3. Collect it about a week later.\n\nI put a reminder on the day you need to book by.` },
      energy && { id: 'd3', emoji: '⚡', title: 'Your energy contract: keep, switch or stop', why: `The fixed price ends soon. You pay ${eur(BW.num(energy.cost))} a month now.`, calls: [{ tool: 'contract_update', input: { name: energy.name } }],
        show: `What you pay now: ${eur(BW.num(energy.cost))} a month, fixed.\nWhat happens if you do nothing: a variable rate from next month.\n\nThree things to compare before then:\n1. The price per unit, with the standing charge.\n2. The length of the new term.\n3. The cost of leaving early.\n\nSay yes and I set the date to decide by, a week before the end.` }].filter(Boolean);
  }, wren: async () => {
    const today = BW.today(), homes = await BW.store.all('homes'), tenancies = await BW.store.all('tenancies'), h = homes[0];
    const t = h && BW.rentals.current(h, tenancies, today), me = BW.settings.ownerName || '';
    return [h && { id: 'd1', emoji: '🔥', title: `Book the gas safety check at ${h.name || h.address}`, why: 'Due within the month. The tenant must get a copy within 28 days of the check.', calls: [{ tool: 'letter_draft', input: { title: 'A visit to the home' } }],
      show: `Dear ${(t && t.tenants) || '[tenant]'},\n\nI would like to visit on [day and date] at [time] for the yearly gas safety check. It takes about half an hour.\n\nIf that time does not suit you, please tell me one that does.\n\nKind regards,\n${me}` },
      t && { id: 'd2', emoji: '💶', title: `Rent from ${t.tenants}: this month's payment recorded`, why: 'It came in on the payment day. Nothing is late now.', calls: [{ tool: 'rent_record', input: { title: t.tenants } }] },
      h && { id: 'd3', emoji: '🧾', title: 'Three receipts sorted into costs', why: 'The plumber, the insurance and the ground rent, each with its kind and receipt.', calls: [{ tool: 'cost_add', input: { items: [1, 2, 3] } }] }].filter(Boolean);
  }, sal: async () => {
    const p = (await BW.store.all('pantry')).filter((y) => y.useBy).sort((a, b) => a.useBy.localeCompare(b.useBy))[0], d = BW.kitchen && BW.kitchen.dish('dut1');
    return [p && { id: 'd1', emoji: '🍳', title: `Tonight: something with the ${p.name}`, why: 'It goes off first. The first dish needs nothing from the shop.', calls: [{ tool: 'plan_add', input: { items: [1] } }] },
      d && { id: 'd2', emoji: '🗓️', title: `${d.name} on Thursday`, why: 'Not yet cooked by us. Contains milk and mustard. Always check the labels of what you buy.', calls: [{ tool: 'plan_add', input: { items: [1] } }] },
      { id: 'd3', emoji: '🛒', title: 'Five things on the shopping list', why: 'For this week’s dinners, minus what is in the pantry.', calls: [{ tool: 'shopping_add', input: { items: [1, 2, 3, 4, 5] } }] }].filter(Boolean);
  } };
  const demoCards = () => DEMO_CARDS[x.id]();
  const DEMO_DONE = { olaf: ['Filed three receipts and counted the VAT you get back', 'Checked your brand assets: five to keep, three to test', 'Wrote this week’s update for your project'],
    ivy: ['Turned your course into two lines for your CV', 'Found three wins in your weekly reviews', 'Wrote your 30-second introduction'],
    juno: ['Read the letter from the insurer: nothing to do', 'Filed four scans with their dates', 'Added the boiler service to this month'],
    wren: ['Read the tenancy agreement and filled in the dates', 'Recorded the energy certificate with its next date', 'Put the deposit\'s protection date in your year'],
    sal: ['Planned four dinners around what goes off first', 'Read Oma’s handwritten apple tart into your Recipe Box', 'Made the shopping list for Saturday’s guests'] };
  const gone = new Set();
  const cards = (BW.cards = {
    async list() {
      if (DEMO) return (await demoCards()).filter((c) => !gone.has(c.id));
      if (!live()) return [];
      const names = (await BW.store.listFiles(`${DIR}/cards`)).filter((n) => /\.json$/i.test(n)).sort();
      const out = [];
      for (const n of names.slice(0, 20)) { const c = await readCard(n); if (c) out.push(c.bad ? { id: c.id, emoji: '⚠️', title: c.title || n, why: c.bad, calls: [], bad: c.bad } : c); }
      return out;
    },
    async done() {
      if (DEMO) return DEMO_DONE[x.id].map((title) => ({ title }));
      if (!live()) return [];
      const week = Date.now() - 7 * 864e5, out = [];
      for (const d of jget(K('yes'), []).filter((r) => r.at > week).reverse()) out.push({ title: d.title, at: d.at });
      for (const w of jget(K('wrote'), []).filter((r) => r.at > week).reverse()) out.push({ title: `${BW.t('Wrote')} ${w.p.replace(/^.*\//, '').replace(/\.(md|txt)$/, '').replace(/-/g, ' ')}`, path: w.p, at: w.at });
      return out.slice(0, 8);
    },
    async yes(id) {
      if (DEMO) { gone.add(id); BW.toast('In your own Busy this is now saved. The demo keeps nothing.', '🎭'); return; }
      const c = await readCard(id);
      if (!c || c.bad) { if (c) BW.toast(esc(c.bad), '⚠️'); return; }
      const t = await tools(), results = [];
      for (const k of c.calls) {
        const out = await noted(c.title, () => t.dispatch(k.tool, k.input || {}));
        if (out && typeof out === 'object') {
          await writeText(`${DIR}/cards/${id.replace(/\.json$/i, '')}.problem.txt`, `Busy could not do this card.\n\nStep: ${k.tool}\nProblem: ${out.error}\nSteps done before it: ${results.map((r) => r.tool).join(', ') || 'none'}\n\nWrite a new card (a new file name) for what is left, with this put right. Then delete this note and the old card.\n`);
          BW.toast(`${esc(x.name)} needs to put this right first: ${esc(String(out.error).slice(0, 140))}`, '⚠️');
          return;
        }
        results.push({ tool: k.tool, result: String(out).slice(0, 400) });
      }
      await writeText(`${DIR}/done/${BW.today()} ${id}`, JSON.stringify({ answer: 'yes', at: new Date().toISOString(), title: c.title, ...(x.id === 'olaf' && BW.biz ? { via: helper() } : {}), results }, null, 1));
      await BW.store.removeFile(`${DIR}/cards/${id}`);
      ls.set(K('yes'), JSON.stringify(jget(K('yes'), []).concat({ title: c.title, at: Date.now() }).slice(-30)));
      BW.toast(`${esc(c.title)}: ${BW.t('done.')}`, '✅');
      brief();
    },
    async no(id) {
      if (DEMO) { gone.add(id); return; }
      const c = await readCard(id);
      await writeText(`${DIR}/done/${BW.today()} ${id}`, JSON.stringify({ answer: 'no', at: new Date().toISOString(), title: (c && c.title) || id, ...(x.id === 'olaf' && BW.biz ? { via: helper() } : {}) }, null, 1));
      await BW.store.removeFile(`${DIR}/cards/${id}`);
    },
    // A file the expert wrote, read in Busy: the same text that sits in the folder.
    async open(path) {
      if (x.id === 'olaf' && BW.biz && /^output\/[^/]+\.md$/i.test(path)) { location.href = BW.biz.reportHref(path); return; } // a report has a page of its own, with its decisions
      const r = (await BW.store.all(CFG.coll)).find((f) => f.path === path);
      const text = r ? r.content : await readText(`${DIR}/files/${path}`);
      if (text == null) return BW.toast('This file is no longer there.', '⚠️');
      const name = path.replace(/^.*\//, '').replace(/\.(md|txt)$/i, '').replace(/-/g, ' ');
      if (!document.querySelector('link[href$="shared/ai.css"]')) document.head.append(BW.html(`<link rel="stylesheet" href="${BW.root}shared/ai.css">`));
      BW.modal({ title: `📄 ${esc(name)}`, body: BW.html(`<div class="md">${BW.md(text.replace(/^---\n[\s\S]*?\n---\n?/, ''))}</div>`), wide: true,
        actions: [{ label: 'Close', kind: 'ghost' }, { label: BW.t('Copy the text'), onClick: async () => { await BW.copy(text); BW.toast('Copied.', '📋'); return false; } }] });
    },
    async look(id) {
      const c = DEMO ? (await demoCards()).find((k) => k.id === id) : await readCard(id);
      if (!c) return;
      const body = BW.html(`<div><p class="muted">${esc(c.why || c.bad || '')}</p>${c.show ? `<pre class="card-show">${esc(c.show)}</pre>` : ''}
        ${c.calls && c.calls.length ? `<p class="k" style="margin-top:14px">${BW.t('When you say yes, Busy will')}</p><ul class="card-calls">${c.calls.map((k) => `<li>${esc(say(k))}</li>`).join('')}</ul>` : ''}</div>`);
      BW.modal({ title: `${esc(c.emoji || '📝')} ${esc(c.title)}`, body, wide: true, actions: [{ label: 'Close', kind: 'ghost' }].concat(c.bad ? [] : [{ label: 'Yes', kind: 'primary', onClick: async () => { await cards.yes(id); BW.refresh(); } }]) });
    },
  });

  // ---------- talking to Claude ----------
  const open = (url) => { if (window.BW_HOST && window.BW_HOST.platform && window.BW_HOST.platform.openUrl) BW.openUrl(url); else location.href = url; };
  // The desktop app knows the Busy folder's full path (the one the owner chose, not the default): the link names it,
  // so every new Claude task starts in that folder instead of the last one Claude remembers. Claude still asks once
  // to confirm a folder that arrives by link. In a browser there is no path, and the link goes without one.
  async function folderPath() {
    try {
      const N = window.BW_NATIVE;
      if (!N || !N.where || !folder()) return '';
      const w = await N.where(BW.suite || (document.body && document.body.dataset.suite) || 'business');
      return (w && w.path) || '';
    } catch (e) { return ''; }
  }
  async function send(text) {
    if (x.id === 'olaf' && BW.biz && helper() === 'grokbot') {
      try { await BW.copy(text); BW.toast('Copied. Paste it into your chat with Grok Bot.', '📋'); } catch (e) { BW.toast('Busy could not copy it. Select the text and copy it yourself.', '⚠️'); }
      return;
    }
    try { await BW.copy(text); } catch (e) { /* no clipboard: the link still carries it */ }
    const at = await folderPath();
    open('claude://cowork/new?q=' + encodeURIComponent(text) + (at ? '&folder=' + encodeURIComponent(at) : ''));
    BW.toast('Claude opens with your request typed in. If it stays closed, open Claude yourself and paste: the request is copied.', x.emoji || '💬');
  }
  /* With an assistant and quick help both there: who does this job? Written work of a few minutes suits the chat in Busy; research,
     routines and long jobs suit the assistant. `here` and `give` do the job; without one of the two roles there is no question. */
  const SHORT = /^(social-media|newsletter|copywriting|today|word-of-mouth|offers-promotions|ad-creative|image-prompts|meta-tags-optimizer|creative-check|email-sequence|onboarding|brand-session|marketing-journey|project-(status-update|meeting-actions|task-brief))$/;
  const suits = (id) => (SHORT.test(String(id || '')) ? 'here' : 'give');
  const who = (id, title, here, give) => {
    if (!helper()) return here();
    if (!quick()) return give();
    const first = suits(id), q = quick();
    const box = BW.html(`<div><p>${esc(BW.t(first === 'here' ? 'A short job: your quick help can do it now.' : 'A bigger job: your assistant is the better choice.'))}</p>
      <ul class="who-list"><li><b>${esc(BW.t('Do it here'))}</b> · ${esc(q.name)}, ${esc(BW.t(q.where))}. ${esc(BW.t('You see the answer straight away in Busy.'))}</li><li><b>${esc(BW.t('Give to {0}').replace('{0}', helperName()))}</b> · ${esc(BW.t(helper() === 'grokbot' ? 'Busy copies the job. Paste it into your chat with Grok Bot.' : 'Claude opens with the job typed in.'))}</li></ul></div>`);
    const a = { label: BW.t('Do it here'), kind: first === 'here' ? 'primary' : '', onClick: () => { here(); } }, b = { label: BW.t('Give to {0}').replace('{0}', helperName()), kind: first === 'give' ? 'primary' : '', onClick: () => { give(); } };
    BW.modal({ title: `◆ ${esc(title || BW.t('Who does this job?'))}`, body: box, actions: first === 'give' ? [a, b] : [b, a] });
    return null;
  };
  BW.askExpert = (text) => {
    if (DEMO) return BW.toast(`In your own ${esc(CFG.app)}, ${esc(x.name)} starts on this in your Claude.`, '🎭');
    if (mode() === 'key') { location.href = `${BW.root}apps/${x.id}/index.html`; return null; }
    if (mode() !== 'claude') return connect();
    const grok = x.id === 'olaf' && BW.biz && helper() === 'grokbot';
    if (text) return send(`${x.name}, ${grok ? 'in Busy (busy_sync and busy_start first)' : 'in my Busy folder'}: ${text}`);
    const box = BW.html(`<div><textarea class="in" data-q rows="4" placeholder="${esc(BW.t('Say it the way you would say it to a colleague.'))}"></textarea>
      <div class="chips" style="margin-top:10px">${CFG.ask.map((a) => `<button type="button" class="chip-btn" data-a>${esc(BW.t(a))}</button>`).join('')}</div></div>`);
    BW.$$('[data-a]', box).forEach((b) => { b.onclick = () => { BW.$('[data-q]', box).value = b.textContent; }; });
    BW.modal({ title: `${x.emoji || '💬'} ${esc(BW.t(`Ask ${x.name}`))}`, body: box, actions: [{ label: BW.t('Open the steps'), kind: 'ghost', onClick: () => { setTimeout(connect, 50); } }, { label: 'Never mind', kind: 'ghost' }, { label: grok ? BW.t('Copy for Grok Bot') : BW.t('Ask in Claude') + ' →', kind: 'primary', onClick: () => { const q = BW.$('[data-q]', box).value.trim(); if (!q) return false; BW.askExpert(q); return true; } }] });
    setTimeout(() => BW.$('[data-q]', box).focus(), 50);
    return null;
  };

  // Busy's own skill buttons, without a key: the same skill, asked in the person's Claude.
  // The Claude app way only once the person chose it (in the connect window); otherwise the three ways in ai.js come first.
  const viaClaude = () => !DEMO && mode() === 'claude';
  /* `id` is the skill's id: the name it has in the plugin. files: documents the person attached. Claude can open the
     ones that are saved in the Busy folder, so the request names them; one that is not saved there cannot be passed
     on, and the person is told so. */
  const askSkill = (id, instruction, files) => {
    const saved = (files || []).filter((f) => f && f.path);
    if ((files || []).length > saved.length) BW.toast(helper() === 'grokbot' ? 'A document you attached was not passed on: Grok Bot can only open documents in your Busy folder.' : 'A document you attached was not passed on: Claude can only open documents saved in your Busy folder.', '📎');
    const ask = [instruction || '', saved.length ? `I attached ${saved.map((f) => f.path).join(' and ')} (saved in my Busy folder): read ${saved.length === 1 ? 'it' : 'them'} first.` : ''].filter(Boolean).join('\n');
    return BW.askExpert([id ? `use your skill "${id}"` : '', ask].filter(Boolean).join(': '));
  };

  // ---------- connecting, in three steps ----------
  async function connected() {
    if (DEMO) return true;
    if (!folder()) return false;
    if (ls.get(K('met'))) return true;
    const met = !!(await readText(`${DIR}/connected.json`)) || (await BW.store.listFiles(`${DIR}/cards`)).length > 0 || (await BW.store.listFiles(`${DIR}/done`)).length > 0;
    if (met) ls.set(K('met'), '1');
    return met;
  }
  const HELLO = `${CFG.hello}. Use the ${CFG.plugin} plugin and work in my Busy folder.`;
  const start = async () => { if (!folder()) { BW.toast('Choose a folder for Busy first: the folder button in the rail.', '📁'); return false; } ls.set(MODE, 'claude'); await brief(true); paint(); return true; };
  // The plugin travels as a script (room/plugin.js): a page opened from a folder cannot fetch its own files.
  const savePlugin = async () => {
    try {
      if (!BW.expertPlugin) await BW.loadScript(`${BW.root}apps/${x.id}/room/plugin.js`);
      const bin = atob(BW.expertPlugin.data), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/zip' });
      if (folder()) await BW.store.writeFile(`${DIR}/${BW.expertPlugin.name}`, blob, { download: false }).catch(() => {});
      BW.download(blob, BW.expertPlugin.name);
      BW.toast(folder() ? 'Saved. A copy is also in your Busy folder, in the folder Claude.' : 'Saved.', '⬇️');
    } catch (e) { BW.toast('The plugin file is not in this copy of Busy. Download Busy again from where you bought it.', '⚠️'); }
  };
  const sayHello = async () => { if (await start()) send(HELLO); }, copyHello = async () => { if (await start()) { await BW.copy(HELLO); BW.toast('Copied. Paste it into Claude.', '📋'); } };
  function connect() {
    // Busy Business has a page for it: the choice, and a guide for each assistant.
    if (x.id === 'olaf' && BW.biz && !DEMO) { location.href = page(`assistant.html#${helper() ? 'guide/' + helper() : 'choose'}`); return null; }
    const where = BW.store ? BW.store.where : '';
    const desk = window.BW_HOST && window.BW_HOST.revealFolder;
    const body = BW.html(`<div class="connect">
      <div class="idea best-key"><span class="e">🔑</span><div><b>${esc(BW.t('The best experience: your own AI key.'))}</b> ${esc(BW.t(`${x.name} then works right here in Busy, in one conversation, with everything already open. Choose Claude, the best quality, or Ollama, free and private on this computer.`))}
        <div style="margin-top:8px"><button type="button" class="btn" data-usekey>🔑 ${BW.t('Use a key')}</button></div></div></div>
      <p class="lead">${esc(BW.t('Or use the Claude app you already have:'))} ${esc(BW.t(`${x.name} works on the Claude you already have. No key, no second bill. Three steps, about two minutes.`))}</p>
      ${folder() ? '' : `<p class="idea"><span class="e">📁</span><span>${BW.t('First let Busy save in a folder (the folder button in the rail). Claude and Busy meet in that folder.')}</span></p>`}
      <div class="cstep"><i>1</i><div><b>${esc(BW.t(`Add ${x.name} to your Claude`))}</b><p>${BW.t('Save the plugin file. In Claude, open Cowork, choose Customize, then Plugins, and upload the file.')}</p>
        <button type="button" class="btn" data-plugin>⬇️ ${BW.t('Save the plugin file')}</button></div></div>
      <div class="cstep"><i>2</i><div><b>${BW.t('Show Claude your Busy folder')}</b><p>${BW.t('When Claude asks which folder to work in, choose this one:')} <b>${esc(where)}</b></p>
        ${desk ? `<button type="button" class="btn" data-reveal>📁 ${BW.t('Show the folder')}</button>` : ''}</div></div>
      <div class="cstep"><i>3</i><div><b>${BW.t('Say hello')}</b><p>${BW.t('Claude opens with the first sentence typed in. Press Enter.')}</p>
        <button type="button" class="btn btn-primary" data-hello>${x.emoji || '💬'} ${BW.t('Open Claude')}</button> <button type="button" class="btn btn-ghost" data-copy>${BW.t('Copy the sentence')}</button></div></div>
      </div>`);
    BW.$('[data-plugin]', body).onclick = savePlugin;
    const rv = BW.$('[data-reveal]', body); if (rv) rv.onclick = () => window.BW_HOST.revealFolder(BW.suite);
    const useKey = () => { ls.set(MODE, 'key'); location.href = `${BW.root}apps/${x.id}/index.html`; };
    BW.$('[data-usekey]', body).onclick = useKey;
    BW.$('[data-hello]', body).onclick = sayHello;
    BW.$('[data-copy]', body).onclick = copyHello;
    BW.modal({ title: `${x.emoji || '💬'} ${esc(BW.t(`Connect ${x.name}`))}`, body, wide: true, actions: [{ label: 'Done', kind: 'primary', onClick: () => { check(true); } }] });
  }
  BW.connectExpert = connect;

  // The expert's card at the foot of the rail says where things stand.
  /* Busy Business says it in one way everywhere (the sidebar, the chat): "Your assistant: Grok Bot", what the owner chose. */
  async function status() {
    const h = helper(), q = quick(), lines = [h && `${BW.t('Your assistant:')} ${CHOICES[h]}`, q && `${BW.t('Quick help:')} ${q.name}, ${BW.t(q.where)}`].filter(Boolean);
    return { on: lines.length > 0, choice: choice(), helper: h, quick: q, name: CHOICES[choice()] || '', mode: mode(), lines, text: lines[0] || BW.t('Choose your assistant') };
  }
  const change = () => { if (DEMO) return connect(); location.href = page('assistant.html#choose'); return null; };
  async function paint() {
    const box = BW.$('[data-helper]');
    if (!box) return;
    // An expert already set up with a key or Ollama (in its own room) counts as connected that way.
    const keyReady = BW.ai && BW.ai.ready ? BW.ai.ready() : !!(ls.get('bw.claudeKey') || ls.get('bw.localReady'));
    const m = mode() || (keyReady ? 'key' : ''), on = m === 'claude' && await connected();
    const pic = x.pic === false ? `<span class="he" aria-hidden="true">${x.emoji || '💬'}</span>` : `<img src="${BW.root}apps/${x.id}/room/${x.id}-hello.png" alt="" data-pic>`, role = BW.t(x.role);
    // The expert's own room (the animated figure, the skills, the files) stays one click away, whichever way they work.
    const room = `<a class="room-go" href="${BW.root}apps/${x.id}/index.html">${esc(BW.t(`Open ${x.name}`))}</a>`;
    // With a key (or Ollama): where the expert thinks, in plain words.
    // Busy Business: a mark instead of a figure, one line for the connection, one way to change it.
    if (x.id === 'olaf' && BW.biz) {
      const st = await status();
      box.innerHTML = `<span class="o-mark" aria-hidden="true">◆</span><span class="who"><b>${esc(x.name)}</b><small>${BW.t('Your AI assistant')}</small></span>
        ${(st.lines.length ? st.lines : [st.text]).map((l) => `<span class="conn ${st.on ? 'on' : ''}" role="status"><i aria-hidden="true"></i>${esc(l)}</span>`).join('')}<span class="conn-row">${st.quick ? `<a class="link" href="${page('index.html#model')}">${BW.t('Change model')}</a>` : ''}<button type="button" class="link" data-change>${BW.t(st.on ? 'Change assistant' : 'See the choices')}</button></span>`;
      box.classList.add('assistant'); box.hidden = false;
      BW.$('[data-change]', box).onclick = change;
      return;
    }
    const model = String((BW.ai && BW.ai.model && BW.ai.model.id) || ls.get('bw.claudeModel') || '');
    const onComputer = BW.ai && BW.ai.supplier ? BW.ai.supplier.id === 'local' : /:/.test(model);
    const runs = onComputer ? (/(^|[-:])cloud$/.test(model) ? 'On your Ollama account.' : 'Free, on this computer.') : 'On your Claude account.';
    box.innerHTML = m === 'key' ? `${pic}<b>${esc(x.name)} <small class="on">●</small></b><span>${role}. <a class="runs" href="${BW.root}apps/${x.id}/index.html#choose" title="${esc(BW.t('Change where {0} thinks').replace('{0}', x.name))}">${BW.t(runs)} ⇄</a></span><span class="go-row"><a class="go" href="${BW.root}apps/${x.id}/index.html#ask">💬 ${esc(BW.t(`Chat with ${x.name}`))} →</a></span>`
      : on ? `${pic}<b>${esc(x.name)} <small class="on" title="${esc(BW.t('Connected to your Claude'))}">●</small></b><span>${role}. ${BW.t('On your own Claude.')}</span><span class="go-row"><button type="button" class="go" data-ask>${esc(BW.t(`Ask ${x.name}`))} →</button>${room}</span>`
        : `${pic}<b>${esc(x.name)}</b><span>${role}.${m === 'claude' ? ` ${BW.t('Waiting for the first hello from Claude.')}` : ''}</span><span class="go-row"><button type="button" class="go" data-connect>${m === 'claude' ? BW.t('Open the steps') : esc(BW.t(`Connect ${x.name}`))} →</button></span>`;
    box.hidden = false;
    const img = BW.$('[data-pic]', box); if (img) img.onerror = () => img.remove();
    const a = BW.$('[data-ask]', box); if (a) a.onclick = () => BW.askExpert();
    const c = BW.$('[data-connect]', box); if (c) c.onclick = () => { if (m === 'claude') return connect(); location.href = `${BW.root}apps/${x.id}/index.html#choose`; };
  }

  // Look in the folder now and then: new cards, files Claude wrote. Tell the page when something changed.
  let last = null, run = null; // run: opens one of the expert's jobs, set with the rail below
  async function check(force) {
    if (!live()) { paint(); return; }
    try {
      const took = await pickUp();
      const names = (await BW.store.listFiles(`${DIR}/cards`)).filter((n) => /\.json$/i.test(n)).sort().join('|');
      const changed = force || took.length || names !== (last || '');
      last = names;
      if (changed) BW.refresh();
    } catch (e) { console.info('Could not look in the Claude folder:', e && e.message); }
    paint();
  }
  // The Set-up Guides list the guide for Grok Bot too (apps/setup/app.js).
  if (x.id === 'olaf' && BW.biz && !DEMO) BW.setupExtra = [{ emoji: '◆', title: 'Work with Grok Bot', goal: 'Connect your assistant to Busy, step by step, with a check after every step.', time: 'About 20 minutes · 4 steps', href: page('assistant.html#guide/grokbot') }];
  BW.expertLink = { choice, choose, CHOICES, connected, folder, start, savePlugin, sayHello, copyHello, status, change, mode, brief, check, connect, paint, live, pickUp, viaClaude, askSkill, helper, helperName, quick, suits, who, met: () => !!ls.get(K('met')), goTo: (to) => run && run(to), read: CFG.read, never: CFG.never, detail: CFG.detail.map((d) => d[1]) };
  if (window.addEventListener) window.addEventListener('busy:model', () => paint());
  paint();
  if (/\/apps\/olaf\/assistant\.html$/.test(location.pathname)) BW.$$('nav.parts [aria-current]').forEach((o) => o.removeAttribute('aria-current'));
  // "Chat with Olaf" second in the rail, on every page of the paid app: the chat is always one click away.
  if (!DEMO) {
    const parts = BW.$('nav.parts');
    if (parts && !BW.$('[data-part="chat"]', parts)) {
      const here = /\/apps\/[^/]+\/index\.html$/.test(location.pathname) && x.id && location.pathname.includes(`/apps/${x.id}/`);
      const a = document.createElement('a');
      a.className = 'part'; a.dataset.part = 'chat'; a.href = `${BW.root}apps/${x.id}/index.html#ask`;
      if (here) { parts.querySelectorAll('[aria-current]').forEach((o) => o.removeAttribute('aria-current')); a.setAttribute('aria-current', 'page'); }
      a.innerHTML = `<span class="pe" aria-hidden="true">💬</span><span class="pn">${esc(BW.t(`Chat with ${x.name}`))}</span>`;
      parts.insertBefore(a, parts.children[1] || null);
      // "⚡ Skills", third: what the expert does best, one click each, and in Find anything.
      if (CFG.jobs) {
        const goTo = run = (to) => {
          const [kind, id, ...more] = to.split('/');
          const here = () => { location.href = `${BW.root}apps/${x.id}/index.html#${kind}${id ? '/' + [id, ...more].map(encodeURIComponent).join('/') : ''}`; };
          if (kind === 'skill' && viaClaude()) { const give = () => askSkill(id, more.join('/')); return x.id === 'olaf' && BW.biz ? who(id, '', here, give) : give(); }
          here();
        };
        const menu = () => {
          const body = document.createElement('div');
          body.className = 'sk-menu';
          body.innerHTML = `<style>.sk-menu h3{margin:14px 0 8px;font-size:1rem}.sk-menu h3:first-of-type{margin-top:0}.sk-menu div{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}@media(max-width:760px){.sk-menu div{grid-template-columns:repeat(2,1fr)}}.sk-menu button.sk{display:flex;gap:10px;align-items:center;text-align:left;font:inherit;font-weight:700;color:inherit;padding:10px 12px;border:2px solid var(--border);border-radius:var(--r-sm);background:var(--app-soft);cursor:pointer}.sk-menu button.sk:hover{box-shadow:var(--shadow-sm)}.sk-menu .e{font-size:1.2rem}</style>`
            + CFG.jobs.map(([head, list]) => `<h3>${esc(BW.t(head))}</h3><div>${list.map(([e, l, to]) => `<button type="button" class="sk" data-go="${esc(to)}"><span class="e" aria-hidden="true">${e}</span><span>${esc(BW.t(l))}</span></button>`).join('')}</div>`).join('');
          const m = BW.modal({ title: `⚡ ${esc(BW.t('What {0} can do for you').replace('{0}', x.name))}`, body, wide: true, actions: [{ label: BW.t('All skills'), kind: 'ghost', onClick: () => goTo('tab/skills') }, { label: 'Close', kind: 'primary' }] });
          body.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { m.close(); goTo(b.dataset.go); }));
        };
        const s = document.createElement('a');
        const biz = x.id === 'olaf' && BW.biz, skillsPage = page('skills.html');
        s.className = 'part'; s.dataset.part = 'expert-skills'; s.href = biz ? skillsPage : '#';
        if (biz) { if (/\/apps\/olaf\/skills\.html$/.test(location.pathname)) { parts.querySelectorAll('[aria-current]').forEach((o) => o.removeAttribute('aria-current')); s.setAttribute('aria-current', 'page'); } }
        else { s.setAttribute('role', 'button'); s.onclick = (e) => { e.preventDefault(); menu(); }; }
        s.innerHTML = `<span class="pe" aria-hidden="true">⚡</span><span class="pn">${esc(BW.t('Skills'))}</span>`;
        parts.insertBefore(s, parts.children[2] || null);
        // Busy Business: "Olaf's activity" between the chat and the skills.
        if (x.id === 'olaf' && BW.biz) {
          const l = document.createElement('a');
          l.className = 'part'; l.dataset.part = 'activity'; l.href = `${BW.root}apps/olaf/activity.html`;
          l.innerHTML = `<span class="pe" aria-hidden="true">🕘</span><span class="pn">${esc(BW.t('Olaf’s activity'))}</span>`;
          if (/\/apps\/olaf\/activity\.html$/.test(location.pathname)) { parts.querySelectorAll('[aria-current]').forEach((o) => o.removeAttribute('aria-current')); l.setAttribute('aria-current', 'page'); }
          parts.insertBefore(l, s);
        }
        if (!BW.paletteExtra || !BW.paletteExtra.jobs) { BW.paletteExtra = CFG.jobs.flatMap(([head, list]) => list.map(([e, l, to]) => ({ group: x.name, emoji: e, label: BW.t(l), sub: BW.t(head), run: () => goTo(to) }))).concat(BW.paletteExtra || []); BW.paletteExtra.jobs = true;
          if (biz) BW.paletteExtra.push(...[['⚡', 'Skills', 'One place for everything Olaf can do with you', 'skills.html'], ['🔌', 'Choose your assistant', 'Connect Grok Bot, the Claude app or quick help in Busy', 'assistant.html#choose'], ['🤖', 'Work with Grok Bot', 'Setup guide: connect your assistant, step by step', 'assistant.html#guide/grokbot'], ['📋', 'Grok Bot prompt pack', 'Prompts for onboarding, routines and pause', 'assistant.html#prompts'], ['⏸️', 'Upcoming', 'What your assistant plans next, and the pause', 'activity.html#upcoming']]
            .map(([emoji, l, sub, to]) => ({ group: x.name, emoji, label: BW.t(l), sub: BW.t(sub), href: page(to) })));
        }
      }
    }
  }
  if (DEMO) return;
  const later = BW.debounce(() => brief(), 3000);
  later2 = later;
  const touched = (name) => { if (name === 'expert' || name === '*' || !live()) return; ls.set(K('dirty'), '1'); later(); };
  BW.onChange(touched);
  document.addEventListener('bw:saved', (e) => touched(e.detail));
  addEventListener('focus', () => check());
  const tick = setInterval(() => { if (!document.hidden) check(); }, 20000);
  if (tick && tick.unref) tick.unref(); // a test run ends when its work is done
  const first = setTimeout(() => { if (live() && (ls.get(K('dirty')) || ls.get(K('briefed')) !== BW.today())) brief(); check(); }, 500);
  if (first && first.unref) first.unref();
})();
