/* Your assistant: two roles, side by side, and a guide for the first.
     #choose             the assistant with its own app (Grok Bot, or the Claude app), and quick help in Busy's own chat
     #guide/<assistant>  what you need, the steps with a check each, and what to do when something fails
     #prompts            texts to copy, with the owner's own details filled in
   Both can be on at the same time (experts/link.js), kept as a setting of this app, never as a file in the Busy folder. Quick
   help is set up in the chat itself (shared/ai.js). Where Busy can see that a step is done it says so (seen); the steps ticked
   off are kept on this computer, the details for the prompts in the optional busy-review list. */
(function () {
  'use strict';
  const { $, $$, esc, biz } = BW;
  const main = $('#main'), t = (s) => BW.t(s), L = () => BW.expertLink;
  const DETAILS = 'assistant-details', LANG = window.BusyLang || 'en';
  const DEMO = BW.olafEdition === 'demo'; // the website demo shows the steps and the pack; the texts and the buttons work in the download
  const inDemo = () => BW.toast('This works in your own Busy, with Olaf. The demo shows you the steps.', '🎭');
  let view = 'choose', which = '', details = {}, last = '', seen = {}, fits = null;
  // Text with `code`, **bold** and nothing else, written in this file.
  const rich = (s) => esc(t(s)).replace(/`([^`]+)`/g, '<code translate="no">$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

  BW.boot({
    onReady: async () => {
      if (!L()) { main.innerHTML = `<section class="card empty"><h1>${esc(t('Your assistant'))}</h1><p>${esc(t('This part comes with Olaf.'))}</p></section>`; return; }
      await load(); go(location.hash.slice(1));
      window.addEventListener('hashchange', () => go(location.hash.slice(1)));
    },
    onChange: async (name) => { if (['busy-review', '*'].includes(name) && !main.contains(document.activeElement)) { await load(); draw(); } },
  });
  async function load() {
    const s = BW.settings, saved = (await BW.store.all('busy-review')).find((x) => x.id === DETAILS) || {};
    let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* unknown */ }
    const lang = ((window.BusyLanguages || []).find(([v]) => v === LANG) || ['', 'English'])[1];
    details = Object.assign({ business: s.businessName || '', website: s.website || '', owner: s.ownerName || '', languages: lang, zone, x: '', mailbox: '' }, saved.details);
    const days = (await BW.store.listFiles('Claude/bot-log').catch(() => [])).filter((n) => /^\d{4}-\d{2}-\d{2}\.md$/.test(n)).sort(), newest = days[days.length - 1];
    // What Busy can see for itself, in the shared folder.
    const has = async (path) => !!(await BW.store.readFile(path).catch(() => null)), inFolder = L().folder();
    seen = { folder: inFolder && await has('Claude/START HERE.md'), hello: inFolder && (await has('Claude/connected.json') || days.length > 0), plan: (await BW.store.all('olaf-files')).some((f) => /^output\/assistant-plan-/.test(f.path || '')) };
    if (fits === null) { const info = window.BW_HOST && window.BW_HOST.system ? await window.BW_HOST.system().catch(() => ({})) : {}; fits = info.memoryGB || 0; }
    last = '';
    if (newest) { const f = await BW.store.readFile('Claude/bot-log/' + newest).catch(() => null), times = f ? (await f.text()).match(/^\W*(\d{1,2}:\d{2})/gm) || [] : []; last = newest.slice(0, 10) + (times.length ? ' ' + times[times.length - 1].replace(/^\D*/, '').padStart(5, '0') : ''); }
  }
  function go(hash) {
    const [a, b] = hash.split('/');
    view = a === 'prompts' ? 'prompts' : a === 'guide' && GUIDES[b] ? 'guide' : 'choose'; which = view === 'guide' ? b : '';
    draw(); scrollTo(0, 0);
    const h = $('h1', main); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  const draw = () => (view === 'prompts' ? prompts() : view === 'guide' ? guide() : choose());

  // ---------- the choice ----------
  const WAYS = [
    ['grokbot', '◆', 'Your full AI assistant. It has its own computer, so it goes on when yours is off.', ['You talk with it in the Grok Bot app.', 'Runs routines day and night: research, inbox, posts, reports.', 'Needs your Busy folder on Google Drive, and a plan with Grok Bot.']],
    ['claude', '◇', 'Work with Olaf in the Claude app you already have.', ['You talk with it in the Claude app, with the Busy Business plugin.', 'Uses your Claude plan: no key and no second bill.', 'Works from the Busy folder on this computer.']],
  ];
  // [id, name, line, points, where the steps are]
  const QUICK = [
    ['here', 'Ollama on this computer', 'Free and private.', ['Nothing leaves this computer.', 'Needs 16 GB of memory or more.', 'Works while this computer is on.'], 'ollama', 'Set it up'],
    ['cloud', 'Ollama in the cloud', 'Bigger models, on any computer.', ['Uses credits from your Ollama account: make sure it has some.', 'You see the price before you choose a model.'], 'model', 'Choose a model'],
    ['key', 'Claude with your own key', 'The strongest models, always the newest.', ['You pay Anthropic per use, often a few cents a job.', 'Olaf can also work in the Busy browser for you.'], 'claude', 'Set it up'],
  ];
  function choose() {
    const now = L().helper(), N = L().CHOICES, q = L().quick(), kind = !q ? '' : q.name === 'Claude' ? 'key' : q.where === 'with credits' ? 'cloud' : 'here';
    const pill = (on, text) => (on ? `<span class="pill st-done">${esc(t(text))}</span>` : '');
    const memory = (id) => (id === 'here' && fits ? `<p class="faint">${esc(t(fits >= 16 ? 'This computer has {0} GB of memory: that fits.' : 'This computer has {0} GB of memory: too little. The two other ways do work.').replace('{0}', fits))}</p>` : '');
    main.innerHTML = `<div class="page-head"><div><p class="eyebrow">${esc(t('Busy works with the assistant you choose'))}</p><h1>${esc(t('Choose your assistant'))}</h1><p class="lead">${esc(t('Busy Business is your dashboard. An assistant does the bigger jobs from its own app, and a model in Busy can help with the quick ones. You can use one of them, or both together.'))}</p></div></div>
      <section class="card role-now" role="status"><b>${esc(t('Now'))}</b><span>${now ? `${esc(t('Your assistant:'))} <b translate="no">${N[now]}</b>` : esc(t('No assistant chosen yet.'))}</span><span>${q ? `${esc(t('Quick help:'))} <b translate="no">${q.name}</b>, ${esc(t(q.where))} · <a href="index.html#model">${esc(t('Change model'))}</a>` : esc(t('No quick help yet.'))}</span></section>
      <div class="role-h"><h2>1 · ${esc(t('Your assistant'))}</h2><p>${esc(t('Does the bigger jobs and prepares cards for your yes.'))}</p></div>
      <div class="choose two">${WAYS.map(([id, mark, line, points]) => `<section class="card choice-card ${now === id ? 'is' : ''}" aria-labelledby="c-${id}"><div class="top"><span class="ic" aria-hidden="true">${mark}</span>${now === id ? pill(true, 'Chosen') : pill(id === 'grokbot', 'Recommended')}</div>
        <h3 id="c-${id}">${id === 'claude' ? esc(t('The Claude app')) : `<span translate="no">${N[id]}</span>`}</h3><p>${esc(t(line))}</p><ul>${points.map((p) => `<li>${esc(t(p))}</li>`).join('')}</ul>
        <div class="row-flex"><button type="button" class="btn ${now === id || (!now && id === 'grokbot') ? 'btn-primary' : ''}" data-choose="${id}">${esc(t(now === id ? 'Open the guide for {0}' : 'Choose {0}').replace('{0}', N[id]))}</button>${now === id ? `<button type="button" class="btn btn-ghost" data-none>${esc(t('Go on without'))}</button>` : ''}</div></section>`).join('')}</div>
      <div class="role-h" id="quick"><h2>2 · ${esc(t('Quick help in Busy'))} <span class="pill">${esc(t('Optional'))}</span></h2><p>${esc(t('Answers in Busy’s own chat: rewrite a text, ask about your numbers, make a first draft.'))}${now === 'grokbot' ? ` ${esc(t('It works beside Grok Bot: both see what the other did.'))}` : ''}</p></div>
      <div class="choose">${QUICK.map(([id, name, line, points, to, label]) => `<section class="card choice-card ${kind === id ? 'is' : ''}" aria-labelledby="q-${id}"><div class="top">${pill(kind === id, 'In use')}</div><h3 id="q-${id}">${esc(t(name))}</h3><p>${esc(t(line))}</p><ul>${points.map((p) => `<li>${esc(t(p))}</li>`).join('')}</ul>${memory(id)}
        <a class="btn" href="index.html#${kind === id || to === 'model' ? 'model' : 'choose/' + to}">${esc(t(kind === id ? 'Change model' : label))}</a></section>`).join('')}</div>
      <div class="two-notes"><section class="card"><h2>${esc(t('You stay in charge'))}</h2><p>${esc(t('Your assistant puts every change to Busy on a card for your yes. What it may do on its own is agreed with it in conversation.'))}</p></section>
        <section class="card"><h2>${esc(t('Who can read what'))}</h2><p>${esc(t('A model on this computer keeps your words here. What is saved in your Busy folder can be read by the assistant you give access to it.'))}</p></section></div>`;
    $$('[data-choose]', main).forEach((b) => { b.onclick = () => { L().choose(b.dataset.choose); location.hash = 'guide/' + b.dataset.choose; }; });
    const none = $('[data-none]', main); if (none) none.onclick = () => { L().choose('none'); BW.toast('Your files and cards stay where they are.', '✓'); choose(); };
  }

  // ---------- the guides ----------
  // step: [title, what to do, check, what only the owner can do, button, what Busy can see itself (a key of `seen`)]
  const GUIDES = {
    claude: { title: 'Work with Claude', lead: 'Olaf in the Claude app you already have. Busy Business stays your dashboard.', time: 'About five minutes.',
      need: ['The Claude app, with your own account', 'Busy saves in a folder (the folder button in the sidebar)'],
      steps: [['Add Olaf to your Claude', 'Save the plugin file. In Claude, open Cowork, choose Customize, then Plugins, and upload the file.', 'Claude lists the Busy Business plugin.', 'Signing in to Claude is yours to do.', ['Save the plugin file', 'plugin']],
        ['Show Claude your Busy folder', 'When Claude asks which folder to work in, choose your Busy folder.', 'Claude can list the files in it.', 'Giving access to the folder is yours to do.', ['Show the folder', 'reveal']],
        ['Say hello', 'Claude opens with the first sentence typed in. Press Enter.', 'Claude answers with what is going on in your business.', '', ['Open Claude', 'hello', 'Copy the sentence', 'copyhello'], 'hello']],
      trouble: [['Claude does not know Busy', 'Check that the plugin is added in Cowork, then start a new conversation.'], ['Cards do not appear in Busy', 'Keep Busy open: it picks up what Claude prepared when you come back to it.'], ['You also want answers inside Busy', 'Add quick help: a free model on this computer, a cloud model, or Claude with your own key.', ['Add quick help', '#choose']]],
      side: [['Routines in Claude', 'Where your Claude can run tasks on a schedule, the routine prompts work there too.', ['Open the prompt pack', '#prompts']]] },
    grokbot: { title: 'Work with Grok Bot', lead: 'You talk with Grok Bot in its own app. Busy Business stays your dashboard: its work arrives here, for your yes.', time: 'About 20 minutes. Grok Bot does the technical part itself.',
      need: ['The Grok Bot app, with a plan that has Grok Bot in it', 'Your Busy folder on Google Drive', 'A Google account for the assistant that has nothing else in it: never your own', 'The Busy Business Linux package, for Grok Bot’s own computer'],
      steps: [['Put your Busy folder on Google Drive', 'Use the folder button in the sidebar, then “Use a shared folder”, and choose a place on Google Drive. Then press the button here. Busy makes the folder `Claude` in it. The name says Claude; the folder works for Grok Bot too.', 'The Busy folder on Drive contains a folder `Claude` with `START HERE.md`.', '', ['Prepare the folder', 'prepare'], 'folder'],
        ['Share the folder with Grok Bot’s account', 'In Google Drive, share the Busy folder with the assistant’s own Google account, as Editor. Copy the web address of the folder too: the message in the next step needs it.', 'The assistant’s account can open the Busy folder.', 'Sharing is yours to do.'],
        ['Send Grok Bot one message', 'Give Grok Bot the **Linux package**. Then copy the setup message, put in the web address of your folder, and send it. Grok Bot installs the connector, tests it, and says when it is ready.', 'Busy sees the first hello from Grok Bot, or Grok Bot says that `busy_start` works.', 'If Google asks to sign in, a person does that.', ['Copy the setup message', 'setup'], 'hello'],
        ['Get to know each other', 'Copy the **Onboarding conversation** from the prompt pack and send it to Grok Bot. It gets to know your business, agrees with you what it may do, and proposes routines.', 'The first routines appear under **Upcoming**.', 'Agreeing what it may do is yours, in the conversation.', ['Open the prompt pack', '#prompts', 'Open Upcoming', 'activity.html#upcoming'], 'plan']],
      trouble: [['“No Claude/START HERE.md”', 'Do step 1, check the share in step 2, and ask Grok Bot to check `root_folder_id`.'], ['`busy_sync` fails with a sign-in error', 'Ask Grok Bot to check rclone. A person may need to sign in again, for example after a reset of its computer.'], ['“BUSY_FOLDER is not set”', 'Ask Grok Bot to copy `settings.env.example` to `settings.env` and check the three lines.'], ['“PAUSED BY THE OWNER”', 'Switch the pause off in Busy when you want the assistant to go on.'], ['The Busy tools are not listed', 'Ask Grok Bot to add the MCP server again, with the full path to `bot/busy-bot`.'], ['Cards or notes do not appear in Busy', 'Ask Grok Bot to run `busy_sync`, and open Busy.'], ['“Today’s limit is reached”', 'Wait for tomorrow, or tell your assistant if the limit should change.'], ['A site answers “NO”', 'The settings do not allow that there. Tell your assistant in chat if you want to allow more.'], ['The briefing is from an earlier day', 'Busy refreshes it when you open the app. Open Busy on your computer.']],
      side: [['Quick help beside Grok Bot', 'Grok Bot does the bigger jobs. A model in Busy’s own chat can help with the quick ones, also free on this computer. Both see what the other did.', ['Add quick help', '#choose']], ['Which package goes where', '**Your Mac or Windows computer:** the .dmg, .exe or .zip. **Grok Bot’s computer (Linux):** the Linux package, with the connector in the folder `bot`. You do not need the connector on your own computer.'], ['You stay in charge', 'Every change to Busy goes on a card for your yes. Passwords and codes never go into Busy.']] },
  };
  // The setup message for Grok Bot: the technical steps, for the assistant itself, so it stays in English. i18n: skip
  const SETUP = () => BW.grokPrompts.en.onboarding; // i18n: end
  const KEY = (id) => 'bw.guide.' + id;
  const ticks = (id) => { try { return JSON.parse(localStorage.getItem(KEY(id)) || '[]'); } catch (e) { return []; } };
  const btn = ([label, to], cls = 'btn') => (/^#|\.html/.test(to) ? `<a class="${cls}" href="${to}">${esc(t(label))}</a>` : `<button type="button" class="${cls}" data-do="${to}">${esc(t(label))}</button>`);
  function guide() {
    const g = GUIDES[which], done = [...new Set(ticks(which).concat(g.steps.map((x, i) => (x[5] && seen[x[5]] ? i : -1)).filter((i) => i >= 0)))], next = g.steps.findIndex((_, i) => !done.includes(i)), name = L().CHOICES[which], chosen = L().helper() === which;
    main.innerHTML = `<a class="back-link" href="#choose">← ${esc(t('Choose your assistant'))}</a>
      <div class="page-head" style="padding-top:0"><div><h1>${esc(t(g.title))}</h1><p class="lead">${esc(t(g.lead))}</p></div><div class="spacer"></div>${which === 'grokbot' ? `<a class="btn" href="#prompts">${esc(t('Grok Bot prompt pack'))}</a>` : ''}</div>
      <section class="card pcard" style="padding:16px 20px;margin-bottom:20px"><b>${esc(t('You need:'))}</b><ul style="margin:6px 0 8px;padding-left:20px">${g.need.map((n) => `<li>${esc(t(n))}</li>`).join('')}</ul><small>${esc(t(g.time))}</small></section>
      <div class="guide"><div><p class="eyebrow" style="margin-bottom:10px" role="status">${esc(t('{0} of {1} steps done').replace('{0}', done.length).replace('{1}', g.steps.length))}</p>
        ${g.steps.map(([title, what, check, yours, b, sees], i) => `<section class="card gstep ${i === next ? 'is-next' : 'flat'}" aria-labelledby="g${i}"><span class="n" aria-hidden="true">${done.includes(i) ? '✓' : i + 1}</span><div><h2 id="g${i}">${esc(t(title))} ${i === next ? `<span class="pill">${esc(t('Next'))}</span>` : ''}</h2>
          <p>${rich(what)}</p>${yours ? `<p><span class="pill st-waiting">✋ ${esc(t(yours))}</span></p>` : ''}<p class="see"><b>${esc(t('Check:'))}</b> ${rich(check)}</p>
          ${b && b[1] === 'setup' ? `<details class="trouble"><summary>${esc(t('Read the message first'))}</summary><pre tabindex="0" translate="no">${esc(SETUP())}</pre></details>` : ''}<div class="row-flex">${b ? btn(b, 'btn btn-primary') + (b[2] ? btn(b.slice(2)) : '') : ''}${sees && seen[sees] ? `<span class="pill st-done">✓ ${esc(t('Busy sees this is done'))}</span>` : `<label class="toggle"><input type="checkbox" data-tick="${i}" ${done.includes(i) ? 'checked' : ''}> <span>${esc(t('Done, the check holds'))}</span></label>`}</div></div></section>`).join('')}</div>
        <aside><section class="card"><h2>${esc(t('Your assistant'))}</h2><p><b translate="no">◆ ${name}</b></p><p>${esc(t(chosen ? 'Your choice, kept in Busy.' : 'Not your choice yet.'))} ${chosen ? `<a href="#choose">${esc(t('Change assistant'))}</a>` : `<button type="button" class="link" data-do="choose">${esc(t('Choose {0}').replace('{0}', name))}</button>`}</p>${last ? `<p><small>${esc(t('Last activity from your assistant:'))} ${esc(biz.when(last))}</small></p>` : ''}</section>
          ${g.side.map(([h, p, b]) => `<section class="card"><h2>${esc(t(h))}</h2><p>${rich(p)}</p>${b ? btn(b) : ''}</section>`).join('')}
          <section class="card"><h2>${esc(t('If something doesn’t work'))}</h2>${g.trouble.map(([see, todo, b]) => `<details class="trouble"><summary>${rich(see)}</summary><p>${rich(todo)}</p>${b ? btn(b) : ''}</details>`).join('')}</section></aside></div>`;
    $$('[data-tick]', main).forEach((c) => { c.onchange = () => { const i = Number(c.dataset.tick), now = ticks(which).filter((x) => x !== i).concat(c.checked ? i : []); try { localStorage.setItem(KEY(which), JSON.stringify(now)); } catch (e) { /* private window */ } guide(); $(`[data-tick="${i}"]`, main).focus(); }; });
    const DO = {
      choose: () => { L().choose(which); guide(); }, plugin: () => L().savePlugin(), hello: () => L().sayHello(), copyhello: () => L().copyHello(),
      reveal: () => { if (window.BW_HOST && window.BW_HOST.revealFolder) window.BW_HOST.revealFolder(BW.suite); else BW.toast(`${BW.t('Your Busy folder:')} ${esc(BW.store.where || '')}`, '📁'); },
      prepare: async () => { if (!L().folder()) return BW.toast('Choose a folder for Busy first: the folder button in the sidebar.', '📁'); L().choose('grokbot'); if (await L().start()) { BW.toast('The folder Claude is ready, with START HERE.md in it.', '✓'); await load(); guide(); } return null; },
      setup: async () => { try { await BW.copy(SETUP()); } catch (e) { return BW.toast('Busy could not copy it. Select the text and copy it yourself.', '⚠️'); } return BW.toast('Copied. Paste it into your chat with Grok Bot, and put in the web address of your folder.', '📋'); },
    };
    $$('[data-do]', main).forEach((b) => { b.onclick = async () => { if (DEMO) return inDemo(); try { await DO[b.dataset.do](); } catch (e) { BW.error(e); } }; });
  }

  // ---------- the prompt pack ----------
  const FIELDS = [['business', 'Business name', 'business name'], ['website', 'Website', 'website'], ['owner', 'Your name', 'owner name'], ['x', 'X handle', 'X handle'], ['languages', 'Languages', 'languages'], ['mailbox', 'Business mailbox', 'mailbox'], ['zone', 'Time zone', 'time zone']];
  const PACK = [
    ['onboarding', 'Onboarding conversation', 'Connect, get to know the business, learn all Busy skills, agree what it may and may not do, ask which platforms to connect, and propose routines.', 'Once, at setup'],
    ['skill', 'Skill of the day', 'Runs the next Busy skill with real sources and saves a report.', 'Daily 08:00'],
    ['x', 'Posts on X', 'Posts on the business account only, within X’s rules. At most two posts a day.', 'Daily 09:00, 13:00 and 18:00'],
    ['inbox', 'Inbox', 'Reads the business mailbox and answers openly as your AI assistant. Payments, contracts, legal matters and press are left for you.', 'Daily 09:00 and 17:00'],
    ['platforms', 'LinkedIn, Reddit and other platforms', 'Useful posts and genuine answers. Where a platform does not allow an automated account, you get drafts.', 'Daily 10:30'],
    ['research', 'Weekly research', 'What people need and say, per language, with a link for every finding.', 'Monday 10:00'],
    ['account', 'New free platform', 'One free account a week, only where you and the platform’s rules allow it.', 'Wednesday 11:00'],
    ['learnings', 'Weekly learnings', 'What worked, what did not, and one thing to change.', 'Friday 16:00'],
    ['pause', 'Pause everything', 'One line to stop all routines.', 'Any time'],
  ];
  const text = (id) => { const P = BW.grokPrompts, set = P[LANG] || P.en, one = set[id] || P.en[id]; if (DEMO) return one; return ['onboarding', 'pause'].includes(id) ? (id === 'onboarding' ? `${one}\n\n${set.closing || P.en.closing}` : one) : `${one}\n\n${set.closing || P.en.closing}`; };
  const values = () => { const v = Object.fromEntries(FIELDS.map(([k, , name]) => [name, String(details[k] || '').trim()])); v['first language'] = v.languages.split(/[,;/、]/)[0].trim(); return v; };
  const fill = (s, v = values()) => s.replace(/\{([^{}]+)\}/g, (all, name) => v[name] || all);
  const shown = (s) => { const v = values(); return esc(s).replace(/\{([^{}]+)\}/g, (all, name) => (v[name] ? esc(v[name]) : name in v ? `<mark>${all}</mark>` : all)); };
  function prompts() {
    const set = BW.grokPrompts[LANG] || BW.grokPrompts.en;
    main.innerHTML = `<a class="back-link" href="#guide/grokbot">← ${esc(t('Work with Grok Bot'))}</a>
      <div class="page-head" style="padding-top:0"><div><p class="eyebrow">${esc(t('Everything Grok Bot needs to work well with Busy'))}</p><h1>${esc(t('Grok Bot prompt pack'))}</h1><p class="lead">${esc(t('Copy a prompt and send it to Grok Bot. Fill in your details once; Busy puts them into every prompt.'))}</p></div></div>
      <form class="card pp" data-details><header><h2>${esc(t('Your details'))}</h2><button class="btn">${esc(t('Save details'))}</button></header>
        <div class="grid-2" style="margin-top:12px">${FIELDS.map(([k, label, name]) => `<label class="field"><span>${esc(t(label))}</span><input class="in" name="${k}" value="${esc(details[k] || '')}" placeholder="{${name}}" autocomplete="off" translate="no"></label>`).join('')}</div>
        <p class="faint" style="margin-top:10px">${esc(t('Never put a password or a code here. What is not filled in stays marked in the prompts.'))}</p></form>
      ${PACK.map(([id, name, what, when], i) => `<section class="card pp" aria-labelledby="p-${id}"><header><h2 id="p-${id}">${i + 1} · ${esc(t(name))}</h2><span class="pill">◷ ${esc(t(when))}</span><button type="button" class="btn btn-primary" data-copy="${id}">${esc(t('Copy prompt'))}</button></header><p>${esc(t(what))}</p><pre tabindex="0" translate="no" data-text="${id}" aria-label="${esc(t(name))}">${shown(text(id))}</pre></section>`).join('')}
      <section class="card pp" aria-labelledby="p-close"><header><h2 id="p-close">${esc(t('At the end of every routine'))}</h2></header><p>${esc(t('Busy adds these lines to each routine you copy, so the plan shows under Upcoming.'))}</p><pre tabindex="0" translate="no" data-text="closing">${shown(set.closing || BW.grokPrompts.en.closing)}</pre></section>
      <p class="faint" style="margin-bottom:50px">${esc(t('The times are suggestions, in your own time zone. Change them in the conversation with your assistant.'))}</p>`;
    const form = $('[data-details]', main);
    const repaint = () => { $$('[data-text]', main).forEach((p) => { p.innerHTML = shown(p.dataset.text === 'closing' ? set.closing || BW.grokPrompts.en.closing : text(p.dataset.text)); }); };
    form.oninput = (e) => { details[e.target.name] = e.target.value; repaint(); };
    form.onsubmit = async (e) => { e.preventDefault(); try { await BW.store.put('busy-review', { id: DETAILS, kind: 'details', details: Object.assign({}, details), at: new Date().toISOString() }); BW.toast('Saved.', '✓'); } catch (err) { BW.error(err); } };
    $$('[data-copy]', main).forEach((b) => { b.onclick = async () => {
      if (DEMO) return inDemo();
      try { await BW.copy(fill(text(b.dataset.copy))); } catch (e) { BW.toast('Busy could not copy it. Select the text and copy it yourself.', '⚠️'); return; }
      BW.toast('Copied', '📋'); b.textContent = `✓ ${t('Copied')}`; clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = t('Copy prompt'); }, 2500);
    }; });
  }
})();
