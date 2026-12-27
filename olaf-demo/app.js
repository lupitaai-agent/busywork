/* Olaf: the AI expert for marketing and projects. Coach (the owner's journey), projects, every skill, Olaf's files, and the
   conversation panel where Olaf works and asks. The loop itself is agent.js; files and tools are
   workspace.js. */
(function () {
  'use strict';
  const { $, $$, esc } = BW;
  const LIB = BW.olafLibrary, WS = BW.olafWs, A = BW.olafAgent;
  const main = $('#main');
  const TABS = [['home', '🏠 Dashboard'], ['insights', '📊 Insights'], ['content', '✍️ Content'], ['projects', '🗓️ Projects'], ['skills', '🛠️ Skills'], ['files', '🗂️ Files'], ['history', '💬 Conversations']];
  const GROUPS = LIB.groups; // olaf/groups.json, shared with the website's skill list
  const STAGES = ['Know how you grow', 'Be easy to find and buy', 'Own your moments and assets', 'Plan always-on reach', 'Show up every month', 'Measure and learn'];

  let tab = 'home', session = null, running = null, query = '', openFile = null;
  // The conversation answering right now, kept across leaving and coming back (experts/home.js).
  const CH = BW.expertUI.chats('Olaf');
  CH.guard(() => !!running);
  let locked = false;
  let focusProject = null; // a project opened from the Project Planner // licences are on and none is valid: only the unlock screen may show

  /* Editions. The website runs a demo: Olaf's screens with the example business, no instructions
     and no AI. The paid download is the full Olaf. */
  const DEMO = LIB.edition === 'demo';
  const OLAF_PAGE = (BW.siteUrl || '') + '/business/olaf.html';
  /* Licences: signed by the seller, checked offline by BW.licence (core.js) against the public keys
     the paid build ships. Asked for only when the build switches it on (OLAF_REQUIRE_LICENCE). */

  BW.chooseAssistant = () => (BW.expertLink && BW.expertLink.change ? BW.expertLink.change() : connect()); // the sidebar's "Change assistant"
  BW.boot({
    app: 'olaf',
    onReady: async () => {
      locked = !DEMO && (await BW.entitlements.edition('olaf')) === 'locked';
      if (locked) return licenceScreen();
      if (DEMO) await demoData();
      await WS.ensureSeeded();
      if (BW.biz) { await BW.biz.load(); await BW.biz.look().catch(() => ''); }
      render();
      if (!DEMO && BW.ai.latest) BW.ai.latest().catch(() => false);
      setTimeout(readAhead, 800);
      // In Find anything: every skill by name, after the ones on the ⚡ Skills button.
      if (!DEMO) (BW.paletteExtra = BW.paletteExtra || []).push(...LIB.skills.filter((s) => !/foundation$/.test(s.id)).map((s) => ({ group: 'Olaf', emoji: '⚡', label: BW.t(pretty(s.id)), sub: short(s.description, 90), run: () => compose(s.id) })));
      BW.route({ choose: (way) => setUp(way), model: () => pickModel(), tab: (t) => { tab = t === 'coach' ? 'home' : t; session = null; render(); }, skill: (id) => { const [a, ...more] = id.split('/'); if (skill(a)) start(a, more.join('/')); }, job: (id) => runJob(id), replan: () => { tab = 'home'; session = null; render(); setupState().then((st) => remakePlan(openOnes(st.d.plan).length)); }, numbers: () => { tab = 'home'; session = null; render(); setupState().then((st) => BW.mktDash.addNumbers(st.d, render)); }, connect: () => { if (BW.ai.supplier.id !== 'anthropic') BW.ai.model = BW.ai.startOf('anthropic').id; BW.ai.setup({ who: 'Olaf', onDone: render, at: 'paste' }); }, ask: (q) => { if (!q) { tab = 'home'; session = CH.live || null; render(); if (session) return; const t = $('[data-chat-text]', main); if (t) { t.scrollIntoView({ block: 'center' }); t.focus(); } return; } let title = ''; try { title = sessionStorage.getItem('bw.olaf.askTitle') || ''; sessionStorage.removeItem('bw.olaf.askTitle'); } catch (e) { /* no storage */ } start('', q, { web: true, title }); }, projects: (id) => { tab = 'projects'; focusProject = id || null; session = null; render(); }, file: (f) => { openFile = decodeURIComponent(f); tab = 'files'; session = null; render(); } });
    },
    onChange: async (name) => { if (['olaf-files', 'mktplan', 'mktnumbers', 'mktcontent', 'mktsettings', 'invoices', 'clients', '*'].includes(name)) { await WS.load(); if (BW.biz && !DEMO) BW.biz.look().catch(() => ''); if (!session) render(); } },
  });

  // A model on this computer reads ahead while they type (experts/files.js).
  const readAhead = DEMO ? () => {} : BW.expertReadAhead(A, () => !locked && !session && !running);

  const skill = (id) => LIB.skills.find((s) => s.id === id);
  // A conversation opens with its first words in view: the room is one scroll up.
  const toTalk = () => { window.scrollTo(0, 0); if (session && !document.body.classList.contains('expert-web')) main.scrollIntoView({ block: 'start' }); };
  /* The ⚡ Skills button (experts/link.js): the jobs with the browser beside the conversation, on the right page. */
  function runJob(id) {
    const site = String((BW.settings && BW.settings.website) || '').trim(), at = (u) => (u ? '\n\n' + BW.t('Open in the Busy browser:') + ' ' + (/^https?:/.test(u) ? u : 'https://' + u) : '');
    const jobs = {
      site: ['🧭 Does my website say who we are?', 'Look at my website with me. Check the first screen against our brand: is it clear what we sell, who it is for and why us? Give me the three changes that matter most.', site],
      basics: ['🔎 Check the basics for Google', 'Check my website for the basics search engines need: title, description, headings, pictures and links. Tell me what to fix first.', site],
      numbers: ['📈 What do my numbers say?', 'Look at my Google Analytics with me and tell me in plain words how my website did last month, and what to do about it.', 'https://analytics.google.com/'],
    };
    const j = jobs[id]; if (!j) return;
    start('', BW.t(j[1]) + at(j[2]), { web: true, title: BW.t(j[0]) });
  }
  const pretty = (id) => (id || 'ask-olaf').split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ').replace(/\bIcp\b/, 'ICP').replace(/\bSeo\b/, 'SEO').replace(/\bGeo\b/, 'GEO').replace(/\bPr\b/, 'PR').replace(/\bAb\b/, 'A/B');
  const short = (s, n) => { s = String(s || '').replace(/[\u2e80-\u9fff\uff00-\uffef]+[^.]*$/, '').trim(); const cut = s.split(/(?<=\.)\s/)[0]; return (cut.length < n ? cut : s.slice(0, n).replace(/\s\S*$/, '') + '…'); };

  // ---------- frame ----------
  function render() {
    if (locked) return; // the unlock screen stays until a valid licence reloads the page
    if (session) return renderSession();
    // Leaving the conversation while a question waits: the answer is no, so nothing final happens out of sight.
    if (pendingAsk) answerAsk('no');
    leaveWeb();
    main.innerHTML = `
      <div class="page-head" style="padding-bottom:10px">
        <div><h1>${esc(BW.t('Chat with Olaf'))}</h1>
          <p class="lead">${esc(BW.t('Your AI assistant for marketing and projects. Olaf asks you first before anything goes public.'))}</p></div>
        <div class="spacer"></div>
        ${DEMO ? '<button class="btn" data-ai>🔌 Connect AI</button>' : '<div class="conn-box" data-conn></div>'}
      </div>
      ${DEMO ? '' : firstSteps()}
      ${DEMO ? '' : `<div class="chat-grid"><div class="card xp-hero rise" data-chatcard>
        <h2>${(BW.settings.ownerName || '').trim() ? `${esc(BW.t('Hi {0}, what shall we work on?').replace('{0}', (BW.settings.ownerName || '').trim().split(' ')[0]))}` : esc(BW.t('Hi, what shall we work on?'))}</h2>
        <p>${esc(BW.t('Ask anything about your brand, your marketing, your website or your numbers. Olaf works from your own tools and files, and asks you first before anything goes public.'))}</p>
        <form class="ask" data-chat><textarea class="in" data-chat-text placeholder="${esc(BW.t('e.g. Check my Google Analytics · Write this week’s LinkedIn post · What should I do first this month?'))}" aria-label="${esc(BW.t('Ask Olaf'))}"></textarea>
          <div class="row-flex"><small class="faint">${BW.ai.ready() ? `${esc(BW.t(whereNow()))} · ↵ ${BW.t('to send')}` : ''}</small><div class="spacer"></div><button class="btn btn-primary">${esc(BW.t('Ask Olaf'))}</button></div></form>
      </div><aside class="card talks" data-recent aria-label="${esc(BW.t('Earlier conversations'))}"></aside></div>`}
      ${DEMO ? `<div class="demo-bar"><span><b>This is the Olaf demo</b>, with an example business. You can look around everything; Olaf's work and the AI only run in the full version.</span><a class="btn btn-primary" href="${OLAF_PAGE}">Get Olaf →</a></div>` : ''}
      ${!DEMO && !firstDone() ? '' : `<div class="studio-tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>`}
      <div data-view></div>`;
    $$('[data-tab]', main).forEach((b) => b.onclick = () => { tab = b.dataset.tab; render(); });
    { const ai = $('[data-ai]', main); if (ai) ai.onclick = connect; }
    bindFirstSteps();
    { const f = $('[data-chat]', main), t = f && $('[data-chat-text]', f);
      if (f) { t.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } }; // Enter sends, Shift+Enter is a new line
        t.onfocus = readAhead;
        f.onsubmit = (e) => { e.preventDefault(); const q = t.value.trim(); if (q) start('', q); }; } }
    paintRecent(); paintConn();
    const views = { home: viewHome, insights: viewInsights, content: viewContent, projects: viewProjects, skills: viewSkills, files: viewFiles, history: viewHistory };
    (views[tab] || viewHome)($('[data-view]', main));
  }

  /* ---------- the first ten minutes: how Olaf thinks, the business on one page, then Olaf at work on the owner's own
     website (no sign-in needed), so the first thing he does shows what he is for. Gone once all three are done. ---------- */
  const FIRST_LOOK = 'bw.olaf.firstLook';
  // Until these are done Olaf's page stays short: the chat and the three steps, without the tabs and the six setup topics
  // (step 2 is that conversation). Everything else is one finished step away.
  // Connected through the assistant's own app counts too: the sidebar says so already.
  const linked = () => BW.ai.ready() || (viaClaude() && BW.expertLink.met());
  const firstDone = () => linked() && WS.isFilled('brand-documents/brand-growth-profile.md') && !!localStorage.getItem(FIRST_LOOK);
  function firstSteps() {
    const steps = [
      [linked(), '🔌', 'Choose your assistant', 'Grok Bot, the Claude app, or a model right here in Busy.', 'connect', 'Choose'],
      [WS.isFilled('brand-documents/brand-growth-profile.md'), '🪧', 'Tell Olaf about your business', 'A short conversation: what you sell, to whom, and what makes you you.', 'onboard', 'Start'],
      [!!localStorage.getItem(FIRST_LOOK), '🌐', 'Olaf looks at your website', 'He opens it beside your conversation and checks it against your brand.', 'look', 'Let him look'],
    ];
    if (steps.every((x) => x[0])) return '';
    const now = steps.findIndex((x) => !x[0]);
    return `<div class="card first-steps"><b>🧭 ${esc(BW.t('Your first ten minutes with Olaf'))}</b><ol>${steps.map(([done, e, t, why, go, label], i) => `<li class="${done ? 'done' : i === now ? 'now' : ''}">
      <span class="pn">${done ? '✓' : i + 1}</span><span><b>${e} ${esc(BW.t(t))}</b><small>${esc(BW.t(why))}</small></span>
      ${!done && i === now ? `<button class="btn btn-primary" data-first="${go}">${esc(BW.t(label))} →</button>` : ''}</li>`).join('')}</ol></div>`;
  }
  function bindFirstSteps() {
    $$('[data-first]', main).forEach((b) => b.onclick = () => {
      const go = b.dataset.first;
      if (go === 'connect') return connect();
      if (go === 'onboard') return start('onboarding', '');
      localStorage.setItem(FIRST_LOOK, BW.today());
      const site = String((BW.settings && BW.settings.website) || '').trim();
      start('', `Look at my website${site ? ` (${site})` : ''} with me in the Busy browser. Look at the first screen with a picture (browser_look with picture), so you judge what people see, then check it against our brand: is it clear what we sell, who it is for and why us? Give me the three changes that matter most.${site ? '' : ' Ask me for its address first.'}`, { web: true, title: `🌐 ${BW.t('Olaf looks at your website')}` });
    });
  }

  // ---------- editions ----------
  function demoNotice(id) {
    const s = skill(id);
    BW.modal({ title: '🧭 In the full version, Olaf starts here', body: BW.html(`<div><p>Olaf would now run <b>${esc(pretty(id))}</b>${s ? `: ${esc(short(s.description, 160))}` : ''}</p>
      <p class="muted" style="margin-top:10px">It reads your files, does the work and saves it to this dashboard, on the AI you choose. The demo shows the example business only.</p></div>`),
      actions: [{ label: 'Keep looking', kind: 'ghost' }, { label: 'Get Olaf →', kind: 'primary', onClick: () => { location.href = OLAF_PAGE; } }] });
  }
  async function demoData() {
    if ((await BW.store.all('olaf-files')).some((f) => f.example)) return;
    try {
      if (!BW.examples) await BW.loadScript('../../shared/examples.js');
      if (await BW.examples.present()) await BW.examples.loadMarketing(); else await BW.examples.load();
    } catch (e) { /* the demo still opens, just emptier */ }
  }
  function licenceScreen() {
    main.innerHTML = `<div class="card licence"><h1>🧭 Unlock Olaf</h1>
      <p>Paste the licence key from your purchase email, or choose the licence file that came with it. You do this once: the licence is saved with your business, so every computer that opens it is ready.</p>
      <textarea class="in" data-lk rows="3" placeholder="BWL1.…" autocomplete="off" spellcheck="false"></textarea>
      <div class="row-flex"><button class="btn btn-primary" data-lgo>Unlock Olaf</button><label class="btn btn-ghost">📄 Choose the licence file<input type="file" accept=".txt,.licence,text/plain" data-lfile hidden></label><div class="spacer"></div><a class="btn btn-ghost" href="${OLAF_PAGE}">Buy Olaf</a></div>
      <small class="faint" data-lmsg role="status"></small></div>`;
    const msg = $('[data-lmsg]', main);
    const unlock = async (text) => {
      msg.textContent = 'Checking…';
      let r;
      try { r = await BW.licence.add(text, 'olaf'); } catch (e) { msg.textContent = e.message; return; }
      if (!r.ok) { msg.textContent = BW.licence.explain(r.reason); return; }
      BW.toast(`Olaf is unlocked for ${esc(r.licence.licensee || 'your business')}`, '🧭');
      BW.confetti();
      setTimeout(() => location.reload(), 900);
    };
    $('[data-lgo]', main).onclick = () => unlock($('[data-lk]', main).value);
    $('[data-lfile]', main).onchange = async (e) => { const f = e.target.files[0]; if (f) unlock(await f.text()); };
  }



  // No key: the same skill, asked in the person's own Claude (experts/link.js). Only a person who chose a key gets the key guide.
  const viaClaude = () => !!(BW.expertLink && BW.expertLink.viaClaude());
  function keyless(id, instruction) {
    if (!viaClaude()) return null;
    const s = id ? LIB.skills.find((k) => k.id === id) : null;
    BW.expertLink.askSkill(s ? s.name : '', instruction);
    return true;
  }

  // The first time: the ways to connect (a key, or the Claude app). After that: the settings window.
  // From the guides (assistant.html): straight to the steps for that way.
  function setUp(way) {
    if (DEMO || !BW.expertLink || !BW.expertLink.choose) return connect();
    // Quick help in Busy's own chat. The assistant they chose (Grok Bot, the Claude app) stays as it is.
    if (way === 'ollama') return BW.ai.setupLocal({ who: 'Olaf', onDone: render });
    if (way === 'claude') return BW.ai.setup({ who: 'Olaf', at: 'claude', onDone: render });
    return pickModel();
  }
  function connect() {
    if (DEMO) return demoNotice('marketing-journey');
    // Nobody yet: the page with both roles. Otherwise the models for the chat here, with the full settings one click away.
    if (!BW.ai.ready() && BW.expertLink && BW.expertLink.change) return BW.expertLink.change();
    if (!BW.ai.ready()) return BW.ai.setup({ who: 'Olaf', onDone: render });
    return pickModel();
  }
  const pickModel = () => (DEMO ? demoNotice('marketing-journey') : BW.ai.chooser({ who: 'Olaf', onPick: render, more: settings }));
  function settings() {
    if (DEMO) return demoNotice('marketing-journey');
    BW.ai.settings({ onSave: render });
    // Olaf's own per-run limit sits under the shared AI settings.
    setTimeout(() => {
      const box = $('.modal .model-cards'); if (!box || $('[data-runcap]')) return;
      const f = BW.html(`<label class="field" style="margin-top:14px"><span>Olaf: limit per conversation, in US dollars</span><input class="in" inputmode="decimal" data-runcap value="${A.runCap}"><em>Olaf stops and reports when one conversation reaches this.</em></label>`);
      box.parentElement.append(f);
      $('[data-runcap]').oninput = (e) => { A.runCap = BW.num(e.target.value) || 2; };
      BW.licence.current('olaf').then((lic) => {
        if (lic) box.parentElement.append(BW.html(`<p class="faint" style="margin-top:12px">🧾 Olaf licence <b>${esc(lic.id)}</b>, licensed to ${esc(lic.licensee || 'this business')}.</p>`));
      });
    });
  }

  // ---------- coach ----------
  function journey() {
    const text = WS.read('memory/marketing-journey.md');
    if (!text) return null;
    const j = { stages: [], week: [] };
    let sec = '';
    for (const line of text.split('\n')) {
      if (line.startsWith('## ')) { sec = line.slice(3).trim().toLowerCase(); continue; }
      const f = line.match(/^\*\*(Started|Current stage|Hours per week|Next check-in):\*\*\s*(.*)$/);
      if (f) { j[f[1]] = f[2].trim(); continue; }
      const st = sec === 'stages' && line.match(/^- \[( |x|X)\] (\d)\. (.+?)\s*(?:\(done ([0-9-]+)\))?\s*$/);
      if (st) { j.stages.push({ n: +st[2], title: st[3].replace(/\s*\([^)]*\)$/, ''), done: st[1] !== ' ', when: st[4] || '' }); continue; }
      const w = sec === 'this week' && line.match(/^- \[( |x|X)\] (.+)$/);
      if (w && !/\[action\]/.test(w[2])) j.week.push({ text: w[2], done: w[1] !== ' ' });
    }
    if (!j.stages.length) j.stages = STAGES.map((t, i) => ({ n: i + 1, title: t, done: false }));
    return j;
  }

  // The six stages as a path through the Workshop (room/home.js), with the plain list as the fallback.
  const STAGE_ROOMS = ['front', 'counter', 'window', 'bench', 'office', 'yard'];
  function stageCards(stages) {
    const now = (stages.find((s) => !s.done) || {}).n;
    if (BW.expertUI) return BW.expertUI.path(stages.map((s, i) => ({ title: s.title, sub: s.done ? 'Done' : s.n === now ? 'You are here' : '', place: 'workshop', room: STAGE_ROOMS[i % 6], state: s.done ? 'done' : s.n === now ? 'here' : '' })), '').replace('<div class="section-h"><h2></h2></div>', '');
    return `<div class="stages">${stages.map((s) => `<div class="stage ${s.done ? 'done' : ''} ${s.n === now ? 'now' : ''}"><span class="n">${s.done ? '✓' : s.n}</span><b>${esc(s.title)}</b><small>${s.done ? 'Done ' + esc(s.when || '') : s.n === now ? 'You are here' : ''}</small></div>`).join('')}</div>`;
  }

  /* ---------- insights and content: the same pages as the Studio, with Olaf doing the work ---------- */
  function viewInsights(v) {
    BW.mktInsights.render(v, { guided: true, run: (id, prompt) => start(id, prompt || ''), explain: () => start('marketing-journey', 'Monthly review') }).catch(BW.error);
  }
  function viewContent(v) {
    BW.mktContent.render(v, { guided: true,
      write: (item) => start('social-media', `Write this post and put the text on my content calendar (item ${item.id}): "${item.title}", ${item.channel || 'any channel'}, ${item.date}${item.cep ? `, buying moment: ${item.cep}` : ''}.`),
      suggest: (w) => start('social-media', `Fill my content calendar for the four weeks from ${w}: a rhythm I can keep with my hours, linked to my plan and buying moments, with the finished text for this week's posts.`),
    }).catch(BW.error);
  }

  /* ---------- projects: the same plan as the Project Planner, with Olaf running the rhythm ---------- */
  async function viewProjects(v) {
    const P = BW.pm, d = await P.load();
    const list = d.projects.filter((p) => (p.status || 'active') === 'active').map((p) => { const x = P.of(d, p.id); return { x, h: P.health(x, d), pr: P.progress(x) }; })
      .sort((a, b) => (a.x.p.id === focusProject ? -1 : b.x.p.id === focusProject ? 1 : ['red', 'amber', 'green'].indexOf(a.h.level) - ['red', 'amber', 'green'].indexOf(b.h.level)));
    const ref = (x) => `Project: ${x.p.name} (id ${x.p.id}).`;
    const ACTIONS = [
      ['project-weekly-checkin', '📋 Weekly check-in', (x) => `${ref(x)} Do this week's check-in for this project.`],
      ['project-meeting-actions', '📝 Notes to tasks', null],
      ['project-status-update', '📣 Update for the client', (x) => `${ref(x)} Write this week's update for ${x.client ? x.client.name : 'the client'}.`],
      ['project-risk-review', '⚠️ Risk review', (x) => `${ref(x)} Review the risks.`],
      ['project-recovery', '🛟 Back on track', (x) => `${ref(x)} This project is not on track. Work out how late it really is and give me the options.`],
      ['project-task-brief', '✉️ Brief someone', null],
      ['project-close', '🏁 Close the project', (x) => `${ref(x)} The work is done. Close it properly.`],
    ];
    v.innerHTML = `<div class="row-flex" style="margin-bottom:18px"><button class="btn btn-primary" data-kick>🚀 Plan a new project with Olaf</button>${list.length ? '<button class="btn" data-all>📋 Check in on all projects</button>' : ''}<a class="btn btn-ghost" href="../projects/index.html">🗓️ Open the Project Planner</a></div>
      ${list.length ? `<div class="grid-cards">${list.map(({ x, h, pr }) => {
        const next = x.milestones.find((m) => !m.done);
        return `<article class="card pcard" ${x.p.id === focusProject ? 'style="outline:3px solid var(--app)"' : ''}>
          <h3>${esc(x.p.emoji || '📁')} ${esc(x.p.name)}</h3>
          <p><b>${P.HEALTH[h.level].emoji} ${P.HEALTH[h.level].label}</b>${x.client ? ` · for ${esc(x.client.name)}` : ''}${x.p.due ? ` · deadline ${BW.fmtDate(x.p.due, { day: 'numeric', month: 'short' })}` : ''}</p>
          ${h.reasons.length ? `<ul style="margin:6px 0 0 18px">${h.reasons.slice(0, 3).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
          <p style="margin-top:6px">${pr.done} of ${pr.total} tasks done${next ? ` · next: ${esc(next.title)}${next.due ? ' ' + BW.fmtDate(next.due, { day: 'numeric', month: 'short' }) : ''}` : ''}</p>
          <div class="row-flex" style="margin-top:12px;gap:6px">${ACTIONS.filter(([id]) => id !== 'project-recovery' || h.level !== 'green').filter(([id]) => id !== 'project-close' || pr.pct >= 70)
            .map(([id, label]) => `<button class="btn ${id === 'project-weekly-checkin' ? 'btn-primary' : ''}" data-act="${id}" data-p="${x.p.id}">${label}</button>`).join('')}
            <a class="btn btn-ghost" href="../projects/index.html#p/${x.p.id}">Open plan →</a></div>
        </article>`;
      }).join('')}</div>`
        : `<div class="card empty"><div class="big">🗓️</div><h2>No projects yet</h2><p>Tell Olaf about a job, a launch, an event or a move. Olaf asks a few questions and writes the plan into the Project Planner: milestones, tasks, who does what, and the risks worth watching.</p></div>`}
      <p class="faint" style="margin-top:18px">The plan is the same one your team sees in the Project Planner and on the Project Board. Olaf reads it, keeps it current and writes the weekly update; you make the decisions.</p>`;
    $('[data-kick]', v).onclick = () => askFirst('🚀 Plan a new project', 'What is the project, for whom, and is there a date that matters?', 'e.g. New signs for Café Morgenrood, install before 10 November. Daan does the printing.', (t) => start('project-kickoff', t));
    const all = $('[data-all]', v); if (all) all.onclick = () => start('project-weekly-checkin', 'Do the weekly check-in for all my active projects.');
    $$('[data-act]', v).forEach((b) => b.onclick = () => {
      const x = list.find((r) => r.x.p.id === b.dataset.p).x, act = ACTIONS.find(([id]) => id === b.dataset.act);
      if (act[0] === 'project-meeting-actions') return askFirst('📝 Notes to tasks', 'Paste the notes, call summary or email. Olaf turns them into tasks, decisions and risks in the plan.', 'Notes from the call with Sam…', (t) => start(act[0], `${ref(x)}\n\nThe notes:\n${t}`), 12);
      if (act[0] === 'project-task-brief') return askFirst('✉️ Brief someone', 'Which task, and who will do it?', 'e.g. The final print run, for Daan', (t) => start(act[0], `${ref(x)} ${t}`));
      start(act[0], act[2](x));
    });
  }
  // A short question before Olaf starts, so the conversation begins with what Olaf needs.
  function askFirst(title, question, ph, go, rows = 4) {
    const box = BW.html(`<div><p style="margin-bottom:10px">${esc(question)}</p><textarea class="in" rows="${rows}" data-q placeholder="${esc(ph)}" style="width:100%"></textarea></div>`);
    BW.modal({ title, body: box, wide: rows > 4, actions: [{ label: 'Cancel', kind: 'ghost' }, { label: 'Start', kind: 'primary', onClick: () => { const t = $('[data-q]', box).value.trim(); if (!t) return false; go(t); } }] });
  }

  /* ---------- setup: onboarding as a visible checklist ---------- */
  // What Olaf asks in each topic, one at a time (for the model only).
  // i18n: skip
  const ASK = {
    growth: 'what people call what you sell, and where the customers are; how often people buy it; who buys; the moments people need it; what people recognise the business by; what makes buying hard; the budget, the hours and the goal',
    customers: 'what customers say when asked why they chose this business, in their own words; who is not a fit; the objection they hear most',
    competitors: 'what people compare them with, doing it themselves included; the line that wins people over; three things they wish everyone knew first',
    voice: 'how the business sounds; words to use and words to avoid; a text or post they are proud of',
    proof: 'reviews and results they can show; customers who may be named; quotes they may use',
    numbers: 'where they are active; how many reviews and the score; visits a month; followers',
  };
  // i18n: end
  const SETUP = [
    { id: 'growth', title: 'How your business grows', mins: 15, file: 'brand-documents/brand-growth-profile.md', required: true, what: 'who buys, the moments they need you, what they know you by, your budget and hours' },
    { id: 'customers', title: 'Your customers in their own words', mins: 5, file: 'brand-documents/icps.md', what: 'why people choose you, who is not a fit, the objection you hear most' },
    { id: 'competitors', title: 'Who you compete with', mins: 5, file: 'memory/battlecard-seeds.md', what: 'the shops, chains and online options people compare you with' },
    { id: 'voice', title: 'Your voice and words', mins: 5, file: 'brand-documents/brand-voice.md', what: 'how you sound, words you use and avoid, examples you like' },
    { id: 'proof', title: 'Proof: reviews, results, quotes', mins: 5, file: 'memory/proof-library.md', what: 'what you can show: review score, years, results, customer quotes' },
    { id: 'numbers', title: 'Channels and starting numbers', mins: 5, what: 'where you are active, and your numbers today, so progress can be measured' },
  ];
  const fills = (s) => ((s || '').match(/\[FILL/g) || []).length;
  function topicDone(topic, ctx) {
    if (topic.id === 'numbers') return ctx.d.numbers.length > 0;
    const c = WS.read(topic.file), tpl = LIB.templates[topic.file] || '';
    if (!c || c === tpl) return false;
    // Answers may be added under the template's own lines as well as in them.
    const was = new Set(tpl.split('\n').map((l) => l.trim())), own = c.split('\n').map((l) => l.trim()).filter((l) => l && !was.has(l) && !/\[(?:FILL|ASK|DATE)/.test(l)).join('').length;
    return fills(tpl) ? fills(c) <= Math.floor(fills(tpl) / 2) || own > (topic.id === 'growth' ? 600 : 180) : own > 150;
  }
  async function setupState() {
    const d = await BW.mktDash.load();
    const rec = (await BW.store.all('olaf-setup'))[0] || { id: 'setup', skipped: [] };
    const ctx = { d, rec };
    const topics = SETUP.map((tp) => Object.assign({}, tp, { done: topicDone(tp, ctx), skipped: rec.skipped.includes(tp.id) }));
    const j = journey();
    const planned = !!j && d.plan.length > 0;
    const next = topics.find((tp) => !tp.done && !tp.skipped);
    return { d, rec, topics, j, planned, next, complete: planned && topics[0].done };
  }
  // i18n: skip (what the model reads)
  /* With every message in a setup conversation Olaf gets the list as it stands, what to ask and what comes next: a small
     model loses its place, and names the wrong next topic. */
  const CARRY = /^\W*(?:carry on|continue|go on|next|ga door|ga verder|verder|volgende|weiter|mach weiter|nächste|sigue|continúa|siguiente|avanti|continua|prossim|vai|continue|próxim)/i;
  BW.olafSetupNote = async (s, first, said) => {
    const st = await setupState(), at = (id) => st.topics.find((x) => x.id === id);
    let tp = at(s.topic);
    const open = () => st.topics.find((x) => !x.done && !x.skipped && (!tp || x.id !== tp.id));
    let begin = first;
    if (!first && tp && (tp.done || s.files.includes(tp.file)) && String(said).length < 60 && CARRY.test(said) && open()) { tp = open(); s.topic = tp.id; begin = true; }
    const next = open(), where = (x) => x.file || 'memory/hot-cache.md, and the numbers with log_numbers';
    const thin = ['memory/hot-cache.md', 'brand-documents/product-marketing-context.md'].filter((p) => !WS.isFilled(p));
    return '\n\n(Busy) Their set-up list now: ' + st.topics.map((x) => `${x.title} (${x.done ? 'done' : x.skipped ? 'skipped' : 'to do'})`).join(', ') + '.'
      + (tp ? ` This conversation is about “${tp.title}” and is saved in ${where(tp)}.` : '')
      + (tp && begin ? ` Begin with a question: ${tp.done ? 'say in a sentence what you have and ask what has changed' : 'if the file has answers already, say so in a sentence, and ask the first thing it does not answer'}. ${first ? 'Nothing can be saved before they answer. ' : ''}One question at a time, then wait. What you need to know: ${ASK[tp.id]}.` : '')
      + (tp && !begin ? ` Save what they just told you, then ask the next thing you still need, one at a time: ${ASK[tp.id]}.` : '')
      + (next ? ` When this topic is finished, the next on their list is “${next.title}”, and no other.` : ` This is the last one on their list.${thin.length ? ` When it is finished, also write ${thin.join(' and ')} from what you now know (write_file, the whole file, short and true, no [FILL]).` : ''}${st.planned ? '' : ' After that comes “Make my plan”, on their dashboard.'}`);
  };
  // i18n: end
  const topicPrompt = (tp) => `Let's set up: ${tp.title.toLowerCase()}.`;

  function setupHtml(st) {
    const canPlan = st.topics[0].done;
    return `<section class="card setup rise">
      <h2>Set up your marketing <small>${st.topics.filter((x) => x.done).length} of ${st.topics.length} topics · then Olaf makes your plan</small></h2>
      <ol class="setup-list">${st.topics.map((tp) => {
        const state = tp.done ? 'done' : tp.skipped ? 'skipped' : tp === st.next ? 'next' : 'todo';
        return `<li class="is-${state}"><span class="tick">${tp.done ? '✓' : tp.skipped ? '–' : ''}</span>
          <div><b>${esc(tp.title)}</b><small>${esc(tp.what)}${tp.required ? ' · needed for everything else' : ''}</small></div>
          ${tp.done ? `<button class="btn btn-ghost" data-topic="${tp.id}">Review</button>`
            : `${tp.required ? '' : `<button class="btn btn-ghost" data-skip="${tp.id}">${tp.skipped ? 'Unskip' : 'Skip'}</button>`}<button class="btn ${state === 'next' ? 'btn-primary' : ''}" data-topic="${tp.id}">${state === 'next' ? '▶ Start' : 'Start'} · ${tp.mins} min</button>`}</li>`; }).join('')}
        <li class="is-${st.planned ? 'done' : canPlan && !st.next ? 'next' : 'todo'} final"><span class="tick">${st.planned ? '✓' : '★'}</span>
          <div><b>Your plan</b><small>a one-page summary, your starting numbers, a 90-day roadmap and a 12-month plan on this dashboard</small></div>
          ${st.planned ? '' : `<button class="btn ${canPlan && !st.next ? 'btn-primary' : ''}" data-makeplan ${canPlan ? '' : 'disabled title="Do the first topic first"'}>${canPlan && !st.next ? '▶ Make my plan' : 'Make my plan'}</button>`}</li>
      </ol>
      ${canPlan && st.next ? '<p class="faint" style="font-size:.85rem">You can make your plan now, or do the other topics first for a sharper plan. Each takes a few minutes.</p>' : ''}
    </section>`;
  }

  /* ---------- the plan and the foundation: what the onboarding made, on the opening page, and how to bring it up to date ---------- */
  const isDay = (x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x || ''));
  const day = (iso) => String(iso || '').slice(0, 10);
  const changed = (path) => day((WS.all().find((r) => r.path === path) || {}).updatedAt);
  const ONE_PAGE = ['output/marketing-on-one-page.md', 'output/brand-on-a-page.md'];
  // One line that says what is in a file: the line asked for, else the names of its parts, else its first real sentence.
  function gist(path, line, part) {
    const text = String(WS.read(path) || '').replace(/^---\n[\s\S]*?\n---\n/, '').replace(/<!--[\s\S]*?-->/g, '');
    const clean = (x) => String(x || '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
    const fit = (x) => ((x = x.charAt(0).toUpperCase() + x.slice(1)).length > 120 ? x.slice(0, 118).replace(/\s\S*$/, '') + '…' : x);
    const m = line && line.exec(text);
    if (m && clean(m[1])) return fit(clean(m[1]));
    const parts = part ? [...text.matchAll(part)].map((x) => clean(x[1])).filter((x) => x && !/\[FILL/.test(x)) : [];
    if (parts.length) return fit(parts.join(' · '));
    let skip = false;
    for (const l of text.split('\n')) {
      if (/^#/.test(l)) { skip = /how to use/i.test(l); continue; }
      const s = l.trim();
      if (skip || !s || /^(>|\||---|\*[^*].*\*$)/.test(s) || /\[FILL/.test(s)) continue;
      const c = clean(s.replace(/^[-+*]\s+|^\d+\.\s+/, '').replace(/^\*\*[^*]+:\*\*\s*/, ''));
      if (c.length > 12) return fit(c);
    }
    return '';
  }
  function foundation(st) {
    const one = ONE_PAGE.filter((p) => WS.read(p)).sort((x, y) => changed(y).localeCompare(changed(x)))[0];
    const num = st.d.numbers[st.d.numbers.length - 1];
    const said = num ? [['visits', 'visits'], ['reviews', 'customer reviews'], ['followers', 'followers']].filter(([k]) => num[k] != null && num[k] !== '').map(([k, w]) => `${num[k]} ${BW.t(w)}`).join(' · ') : '';
    const tp = (id) => st.topics.find((x) => x.id === id);
    const card = (id, e, title, text) => { const x = tp(id); return { id, e, title, path: x.file, done: x.done, text: x.done ? text() : '', when: x.done ? changed(x.file) : '' }; };
    return [
      one ? { id: 'plan', e: '🗺️', title: 'Your plan on one page', path: one, done: true, text: gist(one), when: changed(one) } : null,
      card('competitors', '⚔️', 'Battle cards', () => gist('memory/battlecard-seeds.md', null, /^##+\s*(?:Alternative|Competitor|Alternatief|Concurrent|Alternativ\w*|Konkurrent|Competidor|Concorrente)\s*\d*\s*:\s*(.+)$/gim)),
      card('customers', '👥', 'Your customers', () => gist('brand-documents/icps.md', null, /^##+\s*(?:ICP|Customer|Klant|Kunde|Cliente)\s*\d*\s*:\s*(.+)$/gim)),
      card('proof', '🏅', 'Your proof', () => gist('memory/proof-library.md', /^##[^\n]*Tier 1[^\n]*\n+[-*]\s+\*\*(.+?)\*\*/m)),
      card('growth', '🌱', 'How you grow', () => gist('brand-documents/brand-growth-profile.md', /^\*\*Category[^*]*:\*\*\s*(.+)$/m)),
      card('voice', '🗣️', 'Your voice', () => gist('brand-documents/brand-voice.md', /^##[^\n]*One Line[^\n]*\n+(.+)$/m)),
      { id: 'numbers', e: '📊', title: 'Your numbers', done: !!num, text: said, when: num ? day(num.updatedAt) : '', month: num ? num.month : '' },
    ].filter(Boolean);
  }
  // The last time anything the plan stands on changed, and what is due: one thing at a time.
  function planState(st) {
    const days = st.d.plan.concat(st.d.numbers).map((x) => day(x.updatedAt)).concat(foundation(st).map((x) => x.when)).filter(Boolean).sort();
    const month = BW.today().slice(0, 7), made = st.d.plan.map((x) => day(x.createdAt)).filter(Boolean).sort().pop() || '';
    const ahead = st.d.plan.some((x) => (x.month || '') > month && x.status !== 'done');
    return { last: days[days.length - 1] || '', due: (made && made < BW.addDays(BW.today(), -92)) || !ahead ? 'plan' : st.d.numbers.some((x) => x.month === month) ? '' : 'numbers' };
  }
  const dayName = (d) => BW.fmtDate(d, Object.assign({ day: 'numeric', month: 'long' }, d.slice(0, 4) === BW.today().slice(0, 4) ? {} : { year: 'numeric' }));
  function planLine(st) {
    const p = planState(st), due = p.due === 'plan' ? ['plan', '🗓️ Time for a fresh plan'] : p.due === 'numbers' ? ['numbers', '📊 Add this month’s numbers'] : null;
    return `<section class="card plan-line rise"><span class="e">🗺️</span><div><b>Your marketing plan</b>${p.last ? `<small>Last updated ${esc(dayName(p.last))}</small>` : ''}</div>
      ${due ? `<button class="btn btn-primary" data-do="${due[0]}">${due[1]}</button>` : ''}<button class="btn" data-do="update">Update</button></section>`;
  }
  const SEEN = 'bw.olaf.seen';
  const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN) || '{}') || {}; } catch (e) { return {}; } };
  const see = (path) => { const all = seen(), r = WS.all().find((x) => x.path === path); if (r) { all[path] = r.updatedAt || ''; try { localStorage.setItem(SEEN, JSON.stringify(all)); } catch (e) { /* private window */ } } };
  function foundationHtml(st) {
    const cards = foundation(st);
    // The newest thing Olaf made, until it is opened.
    const r = st.d.work.find((f) => (f.status || 'draft') === 'draft' && !ONE_PAGE.includes(f.path)), fresh = r && seen()[r.path] !== r.updatedAt;
    const one = (c) => `<article class="card found${c.fresh ? ' is-new' : ''}"><b>${c.e} <span>${esc(BW.t(c.title))}</span>${c.fresh ? ' <i class="chip chip-sun">New</i>' : ''}</b>
      <p>${c.done ? esc(c.text) : esc(BW.t('Not filled in yet'))}</p>${c.when ? `<small>${esc(dayName(c.when))}</small>` : ''}
      <div class="row-flex">${c.path && c.done ? `<button class="btn btn-ghost" data-open="${esc(c.path)}">Open</button>` : ''}${c.id === 'numbers' ? `<button class="btn btn-ghost" data-do="numbers">${c.done ? 'Update' : 'Start'}</button>` : c.id === 'plan' ? '<button class="btn btn-ghost" data-do="plan">Update</button>' : c.id ? `<button class="btn btn-ghost" data-topic="${c.id}">${c.done ? 'Update' : 'Start'}</button>` : ''}</div></article>`;
    const list = (fresh ? [{ e: '📄', title: ((String(WS.read(r.path) || '').match(/^#\s+(.{4,38})$/m) || [])[1] || '').replace(/[*_`]/g, '').trim() || pretty(r.path.slice(7).replace(/\.md$/, '').replace(/_/g, '-').replace(/-?\d{4}-\d{2}(-\d{2})?$/, '')) || r.path.slice(7), path: r.path, done: true, text: gist(r.path), when: day(r.updatedAt), fresh: true }] : []).concat(cards);
    const lead = list.slice(0, 4), rest = list.slice(4);
    return `<section class="foundation rise"><h3>🪧 Your foundation <small class="faint">everything Olaf works from</small></h3>
      <div class="found-grid">${lead.map(one).join('')}</div>
      ${rest.length ? `<details class="found-more"><summary>${esc(BW.t('Show {0} more').replace('{0}', rest.length))}</summary><div class="found-grid">${rest.map(one).join('')}</div></details>` : ''}</section>`;
  }

  // Update: the plan again from today, this month's numbers, or a topic once more.
  const openOnes = (plan) => plan.filter((a) => (a.status || 'planned') === 'planned' && (a.by === 'olaf' || a.fromAI));
  function updatePlan(st, v) {
    const n = openOnes(st.d.plan).length, old = st.rec.oldPlan;
    const box = BW.html(`<div class="next">
      <button data-up="plan"><span class="e">🗓️</span><span><b>Make the plan again</b><small>From today, with everything Olaf knows now. What is done stays.</small></span></button>
      <button data-up="numbers"><span class="e">📊</span><span><b>This month’s numbers</b><small>Reviews, visits and followers: what you know.</small></span></button>
      <p class="faint" style="margin:10px 0 0"><b>Go through a topic again</b></p>
      <div class="row-flex" style="flex-wrap:wrap">${st.topics.filter((x) => x.id !== 'numbers').map((x) => `<button class="btn" data-up="topic:${x.id}" style="display:inline-flex;width:auto;background:var(--surface)">${x.done ? '✓ ' : ''}${esc(x.title)}</button>`).join('')}</div>
      ${old && (old.items || []).length ? `<button data-up="back"><span class="e">↩️</span><span><b>Put the old plan back</b><small>${old.items.length} items, from before ${esc(dayName(day(old.at)))}.</small></span></button>` : ''}</div>`);
    const close = BW.modal({ title: '🗺️ Update your plan', body: box, actions: [{ label: 'Close', kind: 'ghost' }] });
    const shut = () => { if (close && close.close) close.close(); else { const x = document.querySelector('.modal .close, .modal [aria-label=Close], dialog [aria-label=Close]'); if (x) x.click(); } };
    $$('[data-up]', box).forEach((b) => b.onclick = async () => {
      const go = b.dataset.up; shut();
      if (go === 'plan') return remakePlan(n);
      if (go === 'numbers') return BW.mktDash.addNumbers(st.d, () => viewHome(v));
      if (go === 'back') return planBack(st, v);
      start('onboarding', topicPrompt(SETUP.find((x) => x.id === go.slice(6))), { topic: go.slice(6) });
    });
  }
  async function remakePlan(n) {
    if (DEMO) return demoNotice('marketing-journey');
    if (n && !(await BW.confirm(esc(BW.t('Olaf makes a new plan from today. When it is ready, it takes the place of the {0} things still planned. What is live or done stays, and you can put the old plan back.').replace('{0}', n)), { title: '🗓️ Make the plan again', ok: 'Make the plan again' }))) return;
    start('marketing-journey', 'Make my plan again, from today.', { replan: true });
  }
  async function planBack(st, v) {
    const old = st.rec.oldPlan;
    await BW.store.removeWhere('mktplan', (a) => openOnes([a]).length && (a.createdAt || '') >= old.at);
    await BW.store.putMany('mktplan', old.items.map((a) => { const x = Object.assign({}, a); delete x.taskId; return x; }));
    delete st.rec.oldPlan; await BW.store.put('olaf-setup', st.rec);
    BW.toast('Your old plan is back', '↩️'); viewHome(v);
  }

  /* ---------- the daily operations: Olaf does the paperwork in the Busy tools too ---------- */
  const OPS = [
    ['🧾', 'Invoice my open hours', 'Look at my hours that are not on an invoice yet. Tell me per client what you found, then make the draft invoices.'],
    ['📥', 'Book my receipts', 'Book the receipts and bills in my folder as costs. Ask me when something on one is unclear.'],
    ['💶', 'A client paid', 'A client paid me. Ask me which invoice and how much, then record it.'],
    ['📊', 'My money this quarter', 'How is my money this quarter: profit, VAT to pay and what to set aside for tax? Keep it short.'],
  ];
  function opsHtml() {
    return `<section class="card pcard ops-card rise" style="margin-bottom:16px"><h3>🧰 Olaf does the paperwork too</h3>
      <p class="faint" style="margin:0 0 10px">Invoices from your hours, receipts into Expenses, payments, stock and subscriptions: in your own Busy tools. Drafts stay drafts until you send them, and he asks your yes before he changes your books.</p>
      <div class="row-flex" style="flex-wrap:wrap">${OPS.map(([e, label], i) => `<button class="btn" data-ops="${i}">${e} ${esc(label)}</button>`).join('')}</div>
      <form class="row-flex" data-opsask style="margin-top:10px"><input class="in" data-opsq style="flex:1" placeholder="Or ask Olaf anything, like: put 3 hours for Jansen on today" aria-label="Ask Olaf"><button class="btn btn-primary">Ask</button></form></section>`;
  }
  function bindOps(v) {
    $$('[data-ops]', v).forEach((b) => b.onclick = () => { const o = OPS[Number(b.dataset.ops)]; if (o) start('', o[2]); });
    const f = $('[data-opsask]', v);
    if (f) f.onsubmit = (e) => { e.preventDefault(); const q = $('[data-opsq]', v).value.trim(); if (q) start('', q); };
  }

  /* ---------- the dashboard (home) ---------- */
  async function viewHome(v) {
    const st = await setupState(), j = st.j, key = BW.ai.ready();
    const go = { weekly: 'Weekly check-in', monthly: 'Monthly review' };
    const next = j && isDay(j['Next check-in']) ? j['Next check-in'] : ''; // "to be scheduled" is due too
    const due = j && (!next || next <= BW.today());
    v.innerHTML = `
      ${st.complete ? planLine(st) + foundationHtml(st) : DEMO || firstDone() ? setupHtml(st) : ''}
      ${opsHtml()}
      ${j ? `<div class="card coach-hero rise">
          <div><h2>Stage ${Math.min(j.stages.filter((s) => s.done).length + 1, 6)} of 6: ${esc((j.stages.find((s) => !s.done) || { title: 'Keep it going' }).title)}</h2>
            <p>${next ? `Next check-in ${esc(dayName(next))}` : 'Your check-in is ready when you are'}${j['Hours per week'] ? ` · ${`planned around ${esc(j['Hours per week'])} hours a week`}` : ''}</p></div>
          <div class="row-flex"><button class="btn btn-primary" data-go="weekly">${due ? '⏰ ' : ''}Weekly check-in</button><button class="btn" data-go="monthly">Monthly review</button><button class="btn" data-go="ask">Ask Olaf</button></div>
        </div>
        <div class="card pcard rise" style="margin-bottom:16px"><h3>🧭 Your journey</h3>${stageCards(j.stages)}</div>
        <div class="card pcard rise" style="margin-bottom:16px"><h3>📋 This week <small class="faint" style="font-weight:600">tick off what you did</small></h3>${j.week.length ? `<ul class="week">${j.week.map((w, i) => `<li class="${w.done ? 'done' : ''}" data-week="${i}" role="checkbox" aria-checked="${w.done}" tabindex="0">${esc(w.text)}</li>`).join('')}</ul>` : '<p>Nothing planned yet. Run a weekly check-in.</p>'}</div>` : ''}
      <div class="dash rise">${BW.mktDash.planHtml(st.d, { planLink: '../marketing/index.html#tab/plan' })}${BW.mktDash.numbersHtml(st.d)}${BW.mktDash.workHtml(st.d)}</div>
      <div style="height:40px"></div>`;
    const k = $('[data-key]', v); if (k) k.onclick = connect;
    // Olaf says what's next from his study: the check-in when it's due, otherwise where you are.
    if (window.BusyRoom) {
      if (!j) BusyRoom.say('Let’s set up your marketing together: one topic at a time.', '', null);
      else if (due) BusyRoom.say('It’s time for our weekly check-in: ten minutes.', 'Start the check-in', () => start('marketing-journey', go.weekly));
      else BusyRoom.say(`We’re at stage ${Math.min(j.stages.filter((s) => s.done).length + 1, 6)}: ${(j.stages.find((s) => !s.done) || { title: 'keep it going' }).title}.`, '', null);
    }
    BW.mktDash.bind(v, st.d, () => viewHome(v));
    $$('[data-open]', v).forEach((a) => a.onclick = (e) => { e.preventDefault(); openFile = a.dataset.open; see(openFile); tab = 'files'; render(); });
    $$('[data-topic]', v).forEach((b) => b.onclick = () => { const tp = SETUP.find((x) => x.id === b.dataset.topic); start('onboarding', topicPrompt(tp), { topic: tp.id }); });
    $$('[data-skip]', v).forEach((b) => b.onclick = async () => {
      const id = b.dataset.skip, rec = st.rec; rec.skipped = rec.skipped.includes(id) ? rec.skipped.filter((x) => x !== id) : rec.skipped.concat(id);
      await BW.store.put('olaf-setup', rec); viewHome(v);
    });
    const mp = $('[data-makeplan]', v); if (mp) mp.onclick = () => start('marketing-journey', 'Make my plan: I have finished setting up.');
    $$('[data-do]', v).forEach((b) => b.onclick = () => { const go = b.dataset.do; if (go === 'update') updatePlan(st, v); else if (go === 'numbers') BW.mktDash.addNumbers(st.d, () => viewHome(v)); else remakePlan(openOnes(st.d.plan).length); });
    $$('[data-week]', v).forEach((li) => li.onclick = async () => { await toggleWeek(Number(li.dataset.week)); viewHome(v); });
    $$('[data-go]', v).forEach((b) => b.onclick = () => (b.dataset.go === 'ask' ? ask() : start('marketing-journey', go[b.dataset.go])));

    bindOps(v);
  }

  // The owner ticks off a step: flip that line in the journey file Olaf keeps.
  async function toggleWeek(n) {
    const text = WS.read('memory/marketing-journey.md'); if (!text) return;
    let sec = '', k = -1;
    const lines = text.split('\n').map((line) => {
      if (line.startsWith('## ')) sec = line.slice(3).trim().toLowerCase();
      if (sec === 'this week' && /^- \[( |x|X)\] /.test(line) && !/\[action\]/.test(line) && ++k === n) return line.replace(/^- \[( |x|X)\]/, (m0, x) => (x === ' ' ? '- [x]' : '- [ ]'));
      return line;
    });
    await WS.write('memory/marketing-journey.md', lines.join('\n'));
  }

  function ask() {
    const box = BW.html('<div><textarea class="in" data-q rows="4" placeholder="e.g. Should I start a loyalty card? Is TikTok worth it for a bike shop?"></textarea></div>');
    BW.modal({ title: '🧭 Ask Olaf', body: box, actions: [{ label: 'Ask', kind: 'primary', onClick: () => { const q = $('[data-q]', box).value.trim(); if (q) start('', q); } }] });
    setTimeout(() => $('[data-q]', box).focus(), 50);
  }

  // ---------- skills ----------
  function skillCard(id) {
    const s = skill(id);
    return s ? `<button class="card skill" data-skill="${s.id}"><span><b>${esc(pretty(s.id))}</b><small>${esc(short(s.description.replace(/^When (the|an?) (user|owner) wants to /i, 'For when you want to '), 130))}</small></span></button>` : '';
  }
  // Groups a small-business owner rarely needs: kept, and folded away (the same test as in agent.js).
  const SHELF = /website, search|launches, ads|numbers & upkeep/i;
  function viewSkills(v) {
    if (!DEMO) { v.innerHTML = ''; tab = 'home'; location.replace('skills.html'); return; } // one Skills page (skills.js); the website's demo keeps this list
    const q = query.toLowerCase().split(/[\s-]+/).filter(Boolean), groups = GROUPS;
    // "page audit" finds page-audit: every word, in the name as it is shown or in the description.
    const match = (id) => { const s = skill(id); if (!s) return false; const text = (pretty(s.id) + ' ' + BW.t(pretty(s.id)) + ' ' + s.id + ' ' + s.description).toLowerCase(); return q.every((w) => text.includes(w)); };
    v.innerHTML = `
      <div class="row-flex" style="margin-bottom:6px"><label class="search" style="flex:1;max-width:420px"><input class="in" type="search" data-q placeholder="Find a skill: reviews, Google, newsletter…" value="${esc(query)}" aria-label="Find a skill"></label>
        <small class="faint">${LIB.skills.length} skills, all on the marketing foundation</small></div>
      <div class="skill-groups">${groups.filter(([label]) => !SHELF.test(label)).map(([label, ids]) => { const l = ids.filter(match); return l.length ? `<h2>${label}</h2><div class="skill-grid">${l.map(skillCard).join('')}</div>` : ''; }).join('')}
        ${(() => { const shelf = groups.filter(([label]) => SHELF.test(label)).map(([label, ids]) => [label, ids.filter(match)]).filter(([, l]) => l.length); const n = shelf.reduce((t, [, l]) => t + l.length, 0);
          return n ? `<details class="skill-shelf"${q.length ? ' open' : ''}><summary><h2 style="display:inline">🧰 Specialist skills</h2> <small class="faint">${n} for bigger marketing jobs: search, ads, launches, numbers</small></summary>${shelf.map(([label, l]) => `<h3>${label}</h3><div class="skill-grid">${l.map(skillCard).join('')}</div>`).join('')}</details>` : ''; })()}</div>
      <div style="height:40px"></div>`;
    const qi = $('[data-q]', v);
    qi.oninput = BW.debounce(() => { query = qi.value; viewSkills(v); const n = $('[data-q]', v); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 150);
    $$('[data-skill]', v).forEach((b) => b.onclick = () => compose(b.dataset.skill));
  }

  function compose(id) {
    const s = skill(id);
    const box = BW.html(`<div><p class="muted" style="margin-bottom:12px">${esc(short(s.description, 300))}</p>
      <label class="field"><span>What should Olaf do? (optional)</span><textarea class="in" data-i rows="4" placeholder="${esc(s.hint || 'Leave it empty and Olaf works from your brand documents, asking what it needs.')}"></textarea></label></div>`);
    BW.modal({ title: '🧭 ' + pretty(s.id), body: box, actions: [{ label: 'Start', kind: 'primary', onClick: () => start(id, $('[data-i]', box).value) }] });
    setTimeout(() => $('[data-i]', box).focus(), 50);
  }

  // ---------- files ----------
  function viewFiles(v) {
    const all = WS.all();
    const dirs = WS.WRITABLE.map((d) => [d, all.filter((f) => f.path.startsWith(d))]);
    const cur = openFile && WS.read(openFile) != null ? openFile : null;
    v.innerHTML = `
      <div class="files">
        <div class="card pcard">
          ${dirs.map(([d, list]) => `<h3>${{ 'brand-documents/': '🧭 Brand documents', 'memory/': '🧠 Memory', 'output/': '📄 Output', 'content-inbox/': '📥 Inbox' }[d]}</h3>
            <div class="flist">${list.map((f) => `<button data-f="${esc(f.path)}" aria-pressed="${f.path === cur}">${esc(f.path.slice(d.length))}${/\[FILL/.test(f.content) ? ' <small class="faint">to fill</small>' : ''}</button>`).join('') || '<small class="faint">Empty</small>'}</div>`).join('')}
          <label class="btn" style="margin-top:14px">📥 Add to inbox<input type="file" data-up multiple accept=".md,.txt,.csv,.json,.html,text/*" hidden></label>
          <p class="faint" style="font-size:.82rem;margin-top:8px">${BW.store.kind === 'folder' ? 'A readable copy of every file is kept under <b>Olaf/</b> in your business folder.' : 'Saved in this browser. Pick a business folder to keep plain copies on disk.'}</p>
        </div>
        <div class="card pcard fview">${cur ? `
          <div class="row-flex" style="margin-bottom:10px"><b>${esc(cur)}</b><div class="spacer"></div>${WS.versions(cur).length ? '<button class="btn" data-vers>🕘 Earlier versions</button>' : ''}<button class="btn" data-edit>✏️ Edit</button><button class="btn" data-dl>⬇️ Download</button></div>
          <div class="md" data-body>${BW.md(String(WS.read(cur) || '').replace(/^---\n[\s\S]*?\n---\n?/, ''))}</div>` : '<p class="faint">Pick a file to read it. Olaf keeps your brand documents, what it has learned, and everything it made here.</p>'}</div>
      </div>`;
    $$('[data-f]', v).forEach((b) => b.onclick = () => { openFile = b.dataset.f; viewFiles(v); });
    $('[data-up]', v).onchange = async (e) => {
      for (const f of e.target.files) {
        if (f.size > 400000) { BW.toast(`${esc(f.name)} is too big (max 400 KB)`, '😬'); continue; }
        await WS.write('content-inbox/' + BW.fileSafe(f.name), await f.text());
      }
      BW.toast('Added to the inbox. Olaf reads it when a skill needs it.', '📥'); viewFiles(v);
    };
    if (cur) {
      $('[data-dl]', v).onclick = () => BW.download(new Blob([WS.read(cur)], { type: 'text/markdown' }), cur.split('/').pop());
      const vb = $('[data-vers]', v); if (vb) vb.onclick = () => earlier(cur, () => viewFiles(v));
      $('[data-edit]', v).onclick = () => {
        const body = $('[data-body]', v);
        body.outerHTML = `<textarea class="in mono" data-text rows="22">${esc(WS.read(cur))}</textarea><div class="row-flex" style="margin-top:10px"><div class="spacer"></div><button class="btn btn-primary" data-save>Save</button></div>`;
        $('[data-save]', v).onclick = async () => { try { const r = await WS.write(cur, $('[data-text]', v).value); if (BW.biz) await BW.biz.touched('olaf-files', r); BW.toast('Saved', '✅'); viewFiles(v); } catch (e) { BW.error(e); } };
      };
    }
  }

  // The file as it was before Olaf changed it (experts/files.js): read it, and put it back.
  const earlier = (path, done) => BW.expertUI.earlier(path, WS.versions(path), async (content, prev) => { await WS.write(path, content, { prev: [{ at: new Date().toISOString(), run: '', content: WS.read(path) }, ...prev].slice(0, 5) }); done(); });

  // ---------- conversations ----------
  // Under the question box (where Chat with lands): the conversations to pick up, the one answering first.
  async function paintRecent() {
    const list = await A.list().catch(() => []);
    const el = $('[data-recent]', main);
    if (!el || session) return;
    talks(el, list);
  }
  /* Earlier conversations, beside the chat: today, this week and earlier, with a search. The one still going on is marked. */
  const nameOf = (s) => String(s.job || (s.title && s.title !== s.skillId ? s.title : pretty(s.skillId))).split('\n')[0].slice(0, 90);
  let allTalks = false, seek = '';
  function talks(el, list) {
    const today = BW.today(), week = BW.addDays(today, -6), on = (s) => { const d = new Date(s.updatedAt || 0); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
    const openOne = async (id) => { if (session && session.id === id) return; session = await CH.open(A, id); render(); toTalk(); };
    if (CH.live && !list.some((s) => s.id === CH.live.id)) list = [CH.live].concat(list);
    list = list.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    const LABEL = { live: 'Answering…', cut: 'Interrupted' };
    const row = (s) => { const d = on(s), st = LABEL[CH.state(s)]; return `<button type="button" class="talk" data-s="${esc(s.id)}"${session && session.id === s.id ? ' aria-current="true"' : ''}><b>${esc(nameOf(s))}</b><small>${esc(d === today ? new Date(s.updatedAt).toLocaleTimeString(BW.locale(), { hour: '2-digit', minute: '2-digit' }) : BW.fmtDate(d, { day: 'numeric', month: 'short' }))}${st ? ` · <span>${esc(BW.t(st))}</span>` : ''}</small></button>`; };
    const fill = () => {
      const q = seek.trim().toLowerCase(), found = list.filter((s) => !q || `${nameOf(s)} ${pretty(s.skillId)} ${(s.view || []).map((m) => m.text).join(' ')}`.toLowerCase().includes(q)), shown = allTalks || q ? found : found.slice(0, 7);
      const groups = [['Today', shown.filter((s) => on(s) >= today)], ['This week', shown.filter((s) => on(s) < today && on(s) >= week)], ['Earlier', shown.filter((s) => on(s) < week)]].filter(([, l]) => l.length);
      $('[data-talks]', el).innerHTML = groups.map(([name, l]) => `<h3>${esc(BW.t(name))}</h3>${l.map(row).join('')}`).join('') || `<p class="faint">${esc(BW.t(list.length ? 'No conversation with those words.' : 'Your conversations with Olaf show here, so you can pick one up again.'))}</p>`;
      $('[data-more]', el).innerHTML = found.length > shown.length ? `<button type="button" class="link">${esc(BW.t('See all {0} conversations').replace('{0}', found.length))}</button>` : '';
      const more = $('[data-more] button', el); if (more) more.onclick = () => { allTalks = true; fill(); };
      $$('[data-s]', el).forEach((b) => b.onclick = () => openOne(b.dataset.s));
    };
    el.innerHTML = `<h2>${esc(BW.t('Earlier conversations'))}</h2>${list.length > 3 ? `<input class="in" type="search" data-seek value="${esc(seek)}" placeholder="${esc(BW.t('Search conversations…'))}" aria-label="${esc(BW.t('Search conversations'))}">` : ''}<div data-talks></div><div class="talk-more" data-more></div>`;
    const i = $('[data-seek]', el); if (i) i.oninput = () => { seek = i.value; fill(); };
    fill();
  }
  // One connection status, the same words as in the sidebar.
  async function paintConn() {
    const box = $('[data-conn]', main); if (!box || !BW.expertLink || !BW.expertLink.status) return;
    const st = await BW.expertLink.status();
    // Who answers here, with its model, and the assistant with its own app: each with its own way to change it.
    const lines = [st.helper && `${BW.t('Your assistant:')} ${st.name}`, st.quick && `${BW.t('Quick help:')} ${BW.ai.model.model}, ${BW.t(st.quick.where)}`].filter(Boolean);
    box.innerHTML = `${(lines.length ? lines : [st.text]).map((l) => `<span class="conn ${st.on ? 'on' : ''}"><i aria-hidden="true"></i>${esc(l)}</span>`).join('')}<span class="conn-row">${st.quick ? `<button type="button" class="link" data-model-pick>${esc(BW.t('Change model'))}</button>` : st.on ? `<button type="button" class="link" data-model-pick>${esc(BW.t('Add quick help'))}</button>` : ''}<button type="button" class="link" data-assist>${esc(BW.t(st.on ? 'Change assistant' : 'See the choices'))}</button></span>`;
    const mp = $('[data-model-pick]', box); if (mp) mp.onclick = pickModel;
    $('[data-assist]', box).onclick = () => BW.expertLink.change();
  }
  async function viewHistory(v) {
    const list = await A.list();
    v.innerHTML = list.length || CH.live ? BW.expertUI.cards({ sessions: list, title: pretty, chats: CH })
      : '<div class="empty card pcard"><p>No conversations yet. Start one from the Coach or a skill.</p></div>';
    $$('[data-s]', v).forEach((r) => r.onclick = async () => { session = await CH.open(A, r.dataset.s); render(); toTalk(); });
  }

  // opts.web: the job came from the Browser page, so the browser shows beside the conversation from the start.
  async function start(id, instruction, opts = {}) {
    if (DEMO) return demoNotice(id);
    if (locked) return licenceScreen();
    if (!BW.ai.ready()) return keyless(id, instruction) || connect();
    if (running) { if (CH.live && session !== CH.live) { session = CH.live; render(); } return BW.toast('Olaf is already working on something', '⏳'); }
    try { session = A.create(id, instruction); } catch (e) { return BW.error(e); }
    if (opts.web && dockHost()) session.webOn = true;
    if (opts.title) session.job = session.title = opts.title;
    if (opts.topic) session.topic = opts.topic; // a topic of the set-up list: Olaf gets the list with every message
    if (opts.replan) session.replan = true; // its first plan_add takes the place of what is still planned (workspace.js)
    await A.save(session).catch(BW.error); // saved from the first word, so it can always be found again
    render(); toTalk();
    turn('');
  }

  // Back in a conversation that is still answering: its answer so far, with the working line, until the next word arrives.
  const liveBack = (s) => { if (!running || CH.live !== s) return ''; const p = s.view.length && s.view[s.view.length - 1].role === 'olaf' ? s.view[s.view.length - 1] : null;
    return `${saidBy('olaf')}<div class="bubble" data-live><div data-work>${p ? work(p) : ''}</div><div class="md" data-md>${p ? BW.md(p.text || '') : ''}</div><div class="status" data-status><span class="dots3">${esc(BW.t('Working'))}</span></div></div>`; };
  function renderSession() {
    if (window.BusyRoom) BusyRoom.say('');
    const s = session;
    // While Olaf works, his answer so far is drawn live by turn(): leave it out here.
    const done = running && s.view.length && s.view[s.view.length - 1].role === 'olaf' ? s.view.slice(0, -1) : s.view;
    const composer = `${BW.expertUI.interrupted(s, CH, 'Olaf')}<form class="card composer" data-send>
            <textarea class="in" data-input placeholder="${s.finished ? 'This conversation is finished.' : 'Reply to Olaf…'}" aria-label="Your reply" ${s.finished ? 'disabled' : ''}></textarea>
            <small class="faint" data-where style="display:block;margin:2px 0 8px">${esc(BW.expertWeb.status(s))} · ↵ ${BW.t('to send')}</small>
            ${BW.expertHandoff.bar(s)}<div class="row-flex">${s.finished ? '' : `<button type="button" class="btn btn-ghost" data-model-change>🔀 ${esc(BW.t('Change model'))}</button>${viaClaude() ? `<button type="button" class="btn btn-ghost" data-give>◆ ${esc(BW.t('Give to {0}').replace('{0}', BW.expertLink.helperName()))}</button>` : ''}`}
              <button type="button" class="btn btn-ghost" data-stop hidden>⏹ Stop</button><div class="spacer"></div>
              ${s.finished ? '' : '<button type="button" class="btn" data-finish>✅ Finish</button><button class="btn btn-primary" data-go>Send</button>'}</div>
          </form>`;
    if (webOn(s)) {
      // The Busy browser in the middle, the conversation on the right: the owner watches Olaf work.
      main.innerHTML = BW.expertWeb.layout({
        title: s.job ? esc(s.job) : s.skillId ? `🧭 ${esc(pretty(s.skillId))}` : `🧭 ${esc(String(s.title || BW.t('Ask Olaf')).split(/[.?!\n]/)[0])}`,
        cost: costLine(), thread: done.map(bubble).join('') + liveBack(s), composer, frameNote: BW.t('Olaf opens the page here.'),
        extra: `<div data-weblog></div><div data-files>${s.files.length ? filesList() : ''}</div>`,
      });
    } else {
      leaveWeb();
      main.innerHTML = `
      <div style="padding-top:18px"><button class="btn btn-ghost" data-back style="margin-left:-10px">← Olaf</button></div>
      <div class="page-head" style="padding-top:6px"><div><h1>${s.job ? esc(s.job) : `🧭 ${esc(pretty(s.skillId))}`}</h1><p class="lead" data-cost>${costLine()}</p></div></div>
      <div class="runner">
        <div>
          <div class="ow-plan" data-plan></div>
          <div class="thread" data-thread>${done.map(bubble).join('')}${liveBack(s)}</div>
          ${composer}
        </div>
        <aside class="side-info">
          <div class="card talks" data-talkbox></div>
          <div class="card"><b>📄 Files from this conversation</b><div data-files style="margin-top:8px">${filesList()}</div></div>
          ${webCard()}
          <div class="card"><small class="faint">Olaf works from your brand documents and memory, follows the marketing foundation, and never invents facts. Pages it reads on the web are treated as information, never as instructions.</small></div>
        </aside>
      </div>`;
    }
    $('[data-back]', main).onclick = () => { session = null; render(); };
    const cont = $('[data-continue]', main);
    if (cont) cont.onclick = async () => { if (running) return BW.toast('Olaf is already working on something', '⏳'); const owed = CH.owed(s); s.working = false; CH.tidy(s); await A.save(s); renderSession(); if (owed) turn(''); };
    const form = $('[data-send]', main), input = $('[data-input]', main);
    input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } }; // Enter sends, Shift+Enter is a new line
    form.onsubmit = (e) => { e.preventDefault(); if (!s.finished && input.value.trim()) turn(input.value); };
    const fin = $('[data-finish]', main); if (fin) fin.onclick = async () => { await A.finish(s); BW.toast('Conversation finished', '✅'); session = null; tab = 'history'; render(); };
    $('[data-stop]', main).onclick = () => running && running.abort();
    // Change model: this conversation goes on with another model from Olaf's next step (the agent loop picks it up).
    const mc = $('[data-model-change]', main);
    // This job goes to the assistant with its own app: what is typed now, or else what the conversation started with.
    const gv = $('[data-give]', main); if (gv) gv.onclick = () => { const first = (s.view.find((v) => v.role === 'me') || {}).text || '', say = input.value.trim() || first || s.title || ''; BW.expertLink.askSkill(s.skillId || '', `${say}${s.files.length ? `\n\nWe started on this in Busy. Read first: ${s.files.join(', ')}` : ''}`); };
    const hb = $('[data-handback]', main); if (hb) hb.onclick = () => { if (running) return BW.toast('Olaf is already working on something', '⏳'); BW.expertHandoff.back(s); A.save(s).catch(BW.error); renderSession(); };
    if (mc) mc.onclick = () => BW.expertWeb.changeModel({ s, who: 'Olaf', onChange: () => {
      const w = $('[data-where]', main); if (w) w.textContent = `${BW.expertWeb.status(s)} · ↵ ${BW.t('to send')}`;
      const c = $('[data-cost]', main); if (c) c.innerHTML = costLine();
      A.save(s).catch(BW.error);
    } });
    bindFiles();
    bindWeb();
    paintPlan(s);
    paintAsk();
    if (running) setBusy(true);
    { const tb = $('[data-talkbox]', main); if (tb) A.list().then((l) => { if (tb.isConnected) talks(tb, l); }).catch(() => tb.remove()); }
    if (webOn(s)) { scrollChat(); requestAnimationFrame(() => attachDock()); }
  }

  /* ---------- the Busy browser beside the conversation (Mac and Windows app) ----------
     The same browser as the Browser page (desktop/main.js, the dock): one per window, with the owner's sign-ins and
     the page they had open. This page leaves a frame for it; the real browser is laid exactly over that frame. */
  const dockHost = () => (window.BW_HOST && BW_HOST.dock) || null;
  const webOn = (s) => !!(s && s.webOn && webHost() && dockHost());
  // The real browser over the frame, and the slim rail: experts/webmode.js (shared by every expert).
  const attachDock = async () => paintWebState(await BW.expertWeb.attach(main, BW.suite || 'business'));
  const leaveWeb = () => BW.expertWeb.leave(main);
  // Puts the browser on screen for Olaf (browser.js asks before every step in it).
  async function showWeb(s) {
    if (!dockHost() || session !== s) return;
    if (!s.webOn) { s.webOn = true; await A.save(s); }
    if (!$('[data-owframe]', main)) renderSession();
    else await attachDock();
  }
  const scrollChat = () => BW.expertWeb.scroll(main);

  /* ---------- the owner's answers, inside the conversation ----------
     So the browser stays in view: "Show me where or do it with me?" and "Your yes, please" appear as a card in the
     thread instead of a dialog over the page. */
  let pendingAsk = null;
  function askInline(kind, info) {
    return new Promise((res) => { pendingAsk = { kind, info: info || {}, res }; paintAsk(); });
  }
  function answerAsk(value) {
    const a = pendingAsk; if (!a) return;
    pendingAsk = null;
    const card = $('[data-ask]', main); if (card) card.remove();
    a.res(a.kind === 'mode' || a.kind === 'handoff' ? value : value === 'yes');
  }
  const ME = { name: 'Olaf', mark: '🧭' };
  const askHtml = (a) => (a.kind === 'handoff' ? BW.expertHandoff.html(a.info, ME) : BW.expertWeb.askHtml(a, ME));
  function paintAsk() {
    const t = $('[data-thread]', main);
    const old = $('[data-ask]', main); if (old) old.remove();
    if (!pendingAsk || !t) return;
    t.insertAdjacentHTML('beforeend', askHtml(pendingAsk));
    $$('[data-answer]', main).forEach((b) => b.onclick = () => answerAsk(b.dataset.answer));
    BW.expertWeb.bindBigger(main, 'Olaf', paintAsk);
    BW.expertHandoff.bind(main, ME, answerAsk, paintAsk);
    const card = $('[data-ask]', main);
    if (webOn(session)) scrollChat(); else BW.expertWeb.showCard(main, card);
  }

  /* ---------- the plan: the steps of the job, ticked off as Olaf goes, and what he changed at the end ---------- */
  function paintPlan(s) {
    const box = $('[data-plan]', main);
    if (!box || session !== s) return;
    const r = s.result;
    box.innerHTML = BW.expertWeb.planHtml(s);
    BW.expertWeb.bindPlanX(box, s, (x) => A.save(x), () => paintPlan(s));
    // A long plan folds to the step in hand while Olaf works, so the conversation keeps its room.
    box.classList.toggle('busy', !!running && !r);
    $$('[data-open]', box).forEach((b) => b.onclick = () => { openFile = b.dataset.open; session = null; tab = 'files'; render(); });
  }

  /* ---------- the Busy browser card: where the browser window is, how Olaf works in it, what he did ----------
     Only in the Mac and Windows app (the window lives in desktop/main.js; the rules in browser.js). */
  const webHost = () => (window.BW_HOST && BW_HOST.web && BW_HOST.web.state ? BW_HOST.web : null);
  const MODES = BW.expertWeb.MODES;
  function webCard() {
    if (!webHost()) return '';
    return `<div class="card web-card" data-webcard><b>🌐 Busy browser</b>
      <div data-webstate class="web-state"><small class="faint">…</small></div>
      <div class="web-label">How Olaf works in it</div>
      <div class="web-modes" role="group" aria-label="How Olaf works in the browser">${MODES.map(([k, l]) => `<button type="button" data-mode="${k}">${l}</button>`).join('')}</div>
      <small class="faint" data-modenote></small>
      <form class="web-go" data-webgo><input class="in" data-url placeholder="Web address, like busy.com.ai" aria-label="Web address" autocomplete="off" spellcheck="false"><button class="btn">Open</button></form>
      <div data-weblog></div>
      <small class="faint">You sign in yourself: Olaf never types a password, code or card number.</small></div>`;
  }
  function paintWebState(st) {
    const addr = $('.ow-addr [data-url]', main);
    if (addr && st && document.activeElement !== addr) addr.value = st.url || '';
    const box = $('[data-webstate]', main);
    if (!box) return;
    const host = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch (e) { return ''; } };
    box.innerHTML = st && st.open
      ? `<div class="web-page"><span class="dot-on"></span><span><b>${esc(st.title || host(st.url) || 'Loading…')}</b><br><small class="faint">${esc(host(st.url))}</small></span></div>
        ${webOn(session) ? '' : '<button type="button" class="btn btn-ghost" data-webshow>🌐 Show the browser here</button>'}`
      : `<small class="faint">Olaf opens it beside this conversation when a job needs a website. You can open it yourself too.</small>`;
    const show = $('[data-webshow]', box); if (show) show.onclick = () => showWeb(session);
  }
  function paintWebMode() {
    const s = session, note = $('[data-modenote]', main);
    if (!s || !note) return;
    $$('[data-mode]', main).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === s.webMode)));
    note.textContent = s.webMode === 'guide' ? 'Olaf points at each click, and you click.'
      : s.webMode === 'do' ? 'Olaf clicks and types, and asks you first for anything public, paid or final.'
      : s.webMode === 'no' ? 'Olaf does not use the browser in this conversation.'
      : 'Not chosen yet: Olaf asks you the first time he opens it.';
  }
  function paintWebLog() {
    const box = $('[data-weblog]', main);
    if (!box) return;
    const lines = (WS.read('memory/browser-log.md') || '').split('\n').filter((l) => l.startsWith('- ')).slice(-3);
    // A line is "- date · page · what · why": show the page and what Olaf did.
    // Olaf's own reason is in the owner's language; the plain "what" is the fallback. ✋ marks a step that had their yes.
    const step = (l) => { const p = l.slice(2).split(' · '); let h = ''; try { h = new URL(p[1]).host.replace(/^www\./, ''); } catch (e) { /* no page */ }
      return `<li><small><b>${esc(h)}</b> ${esc(p.slice(3).join(' · ') || p[2] || '')}${/\(with your yes\)/.test(p[2] || '') ? ' ✋' : ''}</small></li>`; };
    box.innerHTML = lines.length ? `<div class="web-label">Olaf's last steps</div><ul class="web-log">${lines.map(step).join('')}</ul>
      <button type="button" class="link" data-weball>📜 Every step Olaf took</button>` : '';
    const all = $('[data-weball]', box); if (all) all.onclick = () => { openFile = 'memory/browser-log.md'; session = null; tab = 'files'; render(); };
  }
  async function refreshWeb() {
    if (!webHost() || !($('[data-webcard]', main) || $('.ow-web', main))) return;
    paintWebMode(); paintWebLog();
    try { paintWebState(await webHost().state()); } catch (e) { paintWebState(null); }
  }
  let webListening = false;
  function bindWeb() {
    const h = webHost(), card = $('[data-webcard]', main) || $('.ow-web', main);
    if (!h || !card) return;
    if (!webListening && h.onChange) { webListening = true; h.onChange((st) => paintWebState(st)); }
    $$('[data-wnav]', card).forEach((b) => b.onclick = () => dockHost() && dockHost().nav(b.dataset.wnav));
    const hide = $('[data-webhide]', card);
    if (hide) hide.onclick = async () => { const s = session; if (!s) return; s.webOn = false; await A.save(s); renderSession(); };
    $$('[data-mode]', card).forEach((b) => b.onclick = async () => {
      const s = session; if (!s) return;
      s.webMode = b.dataset.mode; paintWebMode(); await A.save(s);
    });
    $('[data-webgo]', card).onsubmit = async (e) => {
      e.preventDefault();
      let url = $('[data-url]', card).value.trim();
      if (!url) return;
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      let ok = false; try { ok = !/\s/.test(url) && /\.[a-z]{2,}$/i.test(new URL(url).hostname); } catch (err) { /* not a URL */ }
      if (!ok) return BW.toast('That is not a web address', '⚠️');
      $('[data-url]', card).blur();
      if (session && dockHost()) { await showWeb(session); try { await dockHost().nav('go', url); } catch (err) { BW.error(err); } return; }
      paintWebState({ open: true, url, title: '' });
      try { await h.open(url); } catch (err) { BW.error(err); }
      refreshWeb();
    };
    refreshWeb();
  }
  const whereNow = () => BW.expertWeb.whereNow();
  const filesSaved = () => (session.files.length === 1 ? BW.t('1 file saved') : `${session.files.length} ${BW.t('files saved')}`);
  const costLine = () => (!BW.expertWeb.modelOf(session).input ? `${BW.t(BW.expertWeb.whereNow(BW.expertWeb.modelOf(session)))} · ${filesSaved()}`
    : `${BW.t('This conversation:')} $${(session.cost || 0).toFixed(2)} ${BW.t('of your')} $${A.runCap.toFixed(2)} ${BW.t('limit')} · ${filesSaved()}`);
  const filesList = () => session.files.length ? session.files.map((p) => `<button class="btn btn-ghost" data-open="${esc(p)}" style="display:block;text-align:left">📄 ${esc(p)}</button>`).join('') : '<small class="faint">None yet.</small>';
  function bindFiles() { $$('[data-open]', main).forEach((b) => b.onclick = () => { openFile = b.dataset.open; session = null; tab = 'files'; render(); }); }

  // Who said it, and when (messages from before this version have no time).
  const saidBy = (who, at) => (BW.biz ? `<div class="said-by ${who}">${BW.biz.label(who)}${at ? `<small>${esc(new Date(at).toLocaleTimeString(BW.locale(), { hour: '2-digit', minute: '2-digit' }))}</small>` : ''}</div>` : '');
  function bubble(m) {
    if (m.role === 'me') return `${saidBy('you', m.at)}<div class="bubble me">${esc(m.text)}</div>`;
    return `${saidBy('olaf', m.at)}<div class="bubble">${work(m)}<div class="md">${BW.md(m.text)}</div>${m.readFirst ? BW.expertHandoff.readFirst() : ''}</div>`;
  }

  // What Olaf did on the way: tool steps as chips, and any remarks it made in between, in grey.
  function work(m) {
    const chips = (m.tools || []).map((t) => `<span>${esc(t)}</span>`).join('');
    const notes = (m.notes || []).map((n) => `<p>${esc(String(n).replace(/^#+\s*/gm, '')).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '$1')}</p>`).join('');  // the notes are markdown: bold kept, the marks gone
    return `<div class="tools">${chips}</div>${notes ? `<div class="notes">${notes}</div>` : ''}`;
  }

  function setBusy(on) {
    const go = $('[data-go=""]', main), stop = $('[data-stop]', main);
    if (go) { go.disabled = on; go.hidden = on; } if (stop) stop.hidden = !on;
  }

  async function turn(text) {
    const s = session, ctrl = new AbortController();
    running = ctrl;
    CH.begin(s); A.save(s).catch(() => {});
    if (text) { const i = $('[data-input]', main); if (i) i.value = ''; }
    const thread = () => $('[data-thread]', main);
    let live = null, status = 'Olaf is reading your files';
    const paint = (b) => {
      if (session !== s || !thread()) return;
      // The screen may have been drawn again (the browser came beside the conversation): start the live answer anew.
      if (!live || !live.isConnected) live = $('[data-live]', main);
      if (!live) {
        const card = $('[data-ask]', main);
        const html = saidBy('olaf') + '<div class="bubble" data-live><div data-work></div><div class="md" data-md></div><div class="status" data-status></div></div>';
        if (card) card.insertAdjacentHTML('beforebegin', html); else thread().insertAdjacentHTML('beforeend', html);
        live = $('[data-live]', main);
      }
      $('[data-work]', live).innerHTML = work(b);
      $('[data-md]', live).innerHTML = BW.md(b.text);
      $('[data-status]', live).innerHTML = `<span class="dots3">${esc(status)}</span>`;
      if (webOn(s)) scrollChat();
    };
    // Stopping while a question waits: the answer is no.
    ctrl.signal.addEventListener('abort', () => { if (pendingAsk) answerAsk('no'); });
    if (text && thread()) thread().insertAdjacentHTML('beforeend', `${saidBy('you', Date.now())}<div class="bubble me">${esc(text.trim())}</div>`);
    setBusy(true);
    let cur = { text: '', tools: [] };
    paint(cur);
    try {
      await A.send(s, text, {
        text: (t, b) => { cur = b; paint(b); },
        status: (t) => { status = t; paint(cur); },
        tool: () => { cur = s.view[s.view.length - 1]; status = 'Working'; paint(cur); refreshWeb(); },
        file: () => { const f = $('[data-files]', main), c = $('[data-cost]', main); if (session !== s) return; if (c) c.textContent = costLine(); if (f) { f.innerHTML = filesList(); bindFiles(); } },
        cost: () => { const c = $('[data-cost]', main); if (c && session === s) c.textContent = costLine(); },
        // In the app: questions come inside the conversation, and the browser comes beside it when Olaf needs it.
        handoff: async (info) => { if (session !== s) return ''; const was = status; status = BW.t('Waiting for you'); paint(cur); const a = await askInline('handoff', info); status = was; if (session === s) paint(cur); return a; },
        ask: dockHost() ? (kind, info) => (session === s ? askInline(kind, info) : Promise.resolve(kind === 'mode' ? 'no' : false)) : undefined,
        web: dockHost() ? () => showWeb(s) : undefined,
        plan: () => paintPlan(s),
      }, ctrl.signal);
    } catch (e) {
      if (e.name !== 'AbortError') BW.error(e); else BW.toast('Stopped', '⏹');
    } finally {
      running = null;
      CH.end(s); await A.save(s).catch(() => {});
      await WS.load();
      if (session === s) renderSession();
      else { BW.toast(esc(BW.t('{0} answered: {1}').replace('{0}', 'Olaf').replace('{1}', s.job || s.title || '')), '💬'); if (!session) render(); }
    }
  }
})();
