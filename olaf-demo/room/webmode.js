/* The expert at work in the Busy browser, shared by every paid expert (Olaf now; Ivy, Juno, Wren and Sal in 3.0):
   the browser in the middle and the conversation on the right, the owner's answers as cards in the thread (how the
   expert works in the browser, a yes before anything final, the owner's turn for a sign-in), the plan of the job ticked
   off as the expert goes, and what changed at the end. The real browser is the dock of desktop/main.js, laid exactly
   over the frame this page leaves for it. The expert's own page keeps its conversation; it calls in here for the rest.
   Copied into apps/<expert>/room/ by the paid build; loaded before the expert's app.js. */
(function () {
  'use strict';
  const BW = window.BW, { $, $$, esc } = BW;
  const css = document.createElement('style');
  css.textContent = `
  .web-card { display: flex; flex-direction: column; gap: 8px; }
  .web-card .web-label { font-size: .78rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--ink-3); margin-top: 4px; }
  .web-state { display: flex; flex-direction: column; gap: 6px; }
  .web-page { display: flex; gap: 8px; align-items: flex-start; overflow-wrap: anywhere; }
  .web-page .dot-on { flex: none; width: 9px; height: 9px; border-radius: 50%; background: #22c55e; margin-top: 6px; box-shadow: 0 0 0 3px rgba(34,197,94,.2); }
  .web-modes { display: flex; flex-wrap: wrap; gap: 6px; }
  .web-modes button { flex: 1 1 auto; font: inherit; font-size: .84rem; padding: 6px 8px; border-radius: 9px; border: 1px solid var(--border); background: transparent; color: inherit; cursor: pointer; }
  .web-modes button[aria-pressed="true"] { background: var(--app); border-color: transparent; color: var(--on-app); font-weight: 600; }
  .web-go { display: flex; gap: 6px; }
  .web-go .in { flex: 1; min-width: 0; font-size: .86rem; padding: 6px 9px; }
  .web-log { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; overflow-wrap: anywhere; }
  /* The expert working in the Busy browser: the browser in the middle, the conversation on the right (Mac and Windows app). */
  body.expert-web { overflow: hidden; }
  /* With the browser beside the conversation, the page gets the whole screen: the room steps aside. */
  body.expert-web .expert-room { display: none; }
  /* ...and the rail shrinks to its icons, without the page bar above. */
  body.expert-web { --rail: 72px; }
  body.expert-web .pagebar, body.expert-web .rail-helper, body.expert-web .topbar.rail .word, body.expert-web .topbar.rail .pn, body.expert-web .topbar.rail .lbl,
    body.expert-web .topbar.rail kbd, body.expert-web .topbar.rail .store-chip, body.expert-web .part .pc { display: none; }
  body.expert-web .topbar.rail .wrap { padding: 18px 8px 12px; }
  body.expert-web .topbar.rail .brandmark { margin: 0 auto 12px; }
  body.expert-web .part { justify-content: center; padding: 9px 0; }
  body.expert-web .rail-tools .new-btn { align-self: center; margin: 0; padding: 8px 12px; }
  body.expert-web .rail-foot { flex-direction: column; }
  .ow-head .icon-btn { width: 36px; height: 36px; flex: none; }
  .ow-plan:empty { display: none; }
  .ow-title { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ow-head > div { min-width: 0; }
  .first-steps { margin: 0 0 16px; padding: 14px 16px; }
  .first-steps ol { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 8px; }
  .first-steps li { display: flex; align-items: center; gap: 10px; color: var(--ink-2); }
  .first-steps li > span:nth-child(2) { flex: 1; }
  .first-steps li small { display: block; color: var(--ink-3); }
  .first-steps .pn { flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; background: var(--hair); }
  .first-steps li.done { color: var(--ink-3); } .first-steps li.done .pn { background: var(--mint); color: #1E1B2E; }
  .first-steps li.now { color: var(--ink); } .first-steps li.now .pn { background: var(--app); color: var(--on-app); }
  .ow-plan { display: grid; gap: 8px; }
  .plan-card, .done-card { padding: 12px 14px; }
  .plan-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .plan-bar { height: 6px; border-radius: 99px; background: var(--hair); margin: 8px 0 4px; overflow: hidden; }
  .plan-bar i { display: block; height: 100%; background: var(--mint); border-radius: 99px; transition: width .4s; }
  .plan-steps { list-style: none; margin: 6px 0 0; padding: 0; display: grid; gap: 4px; max-height: 20vh; overflow-y: auto; font-size: .85rem; }
  .plan-steps li { display: flex; gap: 8px; align-items: flex-start; color: var(--ink-2); }
  .plan-steps li small { display: block; color: var(--ink-3); font-size: .8rem; }
  .plan-steps .pn { flex: none; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; font-size: .75rem; background: var(--hair); }
  .plan-steps li.done .pn { background: var(--mint); color: #1E1B2E; }
  .plan-steps li.now { color: var(--ink); font-weight: 700; }
  .plan-steps li.now .pn { background: var(--app); color: var(--on-app); }
  .done-card { border-color: var(--mint); }
  .done-card .dl { margin-top: 8px; font-size: .88rem; }
  .done-card .dl span { display: block; font-size: .72rem; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; color: var(--ink-3); }
  .done-card .btn { margin-top: 8px; }
  .ask-card.turn { border-color: var(--sky, var(--border)); }
  body.expert-web #main.wrap { max-width: none; width: auto; margin: 0; padding: 12px 16px 12px; height: 100vh; box-sizing: border-box; }
  .ow { display: grid; grid-template-columns: minmax(0, 1fr) 400px; gap: 14px; height: 100%; }
  .ow-web { display: flex; flex-direction: column; gap: 8px; min-width: 0; min-height: 0; }
  .ow-bar { display: flex; align-items: center; gap: 6px; }
  .ow-bar .icon-btn { width: 36px; height: 36px; flex: none; }
  .ow-addr { flex: 1; min-width: 120px; display: flex; align-items: center; gap: 8px; background: var(--surface); border: 2px solid var(--border); border-radius: 12px; padding: 0 10px; }
  .ow-addr:focus-within { border-color: var(--app); }
  .ow-addr input { flex: 1; min-width: 0; border: 0; background: transparent; color: var(--ink); font: inherit; font-size: .92rem; padding: 8px 0; outline: none; }
  .ow-frame { flex: 1; min-height: 0; border-radius: 14px; border: 2px solid var(--border); background: #fff; display: grid; place-items: center; }
  .ow-frame p { color: #6b6880; }
  .ow-foot { display: flex; gap: 12px; align-items: center; min-height: 40px; padding-bottom: 8px; flex-wrap: wrap; }
  .ow-foot .web-modes { flex-wrap: nowrap; }
  .ow-foot .web-modes button { flex: none; white-space: nowrap; }
  .ow-foot small { font-size: .82rem; }
  .ow-chat { display: flex; flex-direction: column; min-height: 0; gap: 8px; }
  .ow-head { display: flex; gap: 6px; align-items: center; }
  .ow-head .btn { flex: none; }
  .ow-head > div { display: flex; flex-direction: column; min-width: 0; }
  .ow-head small { font-size: .76rem; }
  .ow-scroll { flex: 1; min-height: 0; overflow: auto; padding: 2px 4px 2px 0; }
  .ow-chat .thread { min-height: 0; gap: 10px; }
  .ow-chat .bubble { padding: 12px 14px; font-size: .93rem; }
  .ow-chat .composer { position: static; margin: 0 0 10px; padding: 10px; }
  .ow-chat .composer textarea { min-height: 54px; }
  .ow-chat .composer .row-flex { flex-wrap: wrap; gap: 6px; }
  .ow-chat .composer .row-flex small { flex-basis: 100%; }
  .ow-extra { margin-top: 10px; display: flex; flex-direction: column; gap: 8px; }
  .ow-extra [data-open] { white-space: normal; overflow-wrap: anywhere; height: auto; padding: 4px 6px; font-size: .85rem; }
  .ask-card { border-color: var(--app); background: var(--app-soft); }
  .ask-card p { margin: 0 0 8px; }
  .ask-card .ask-typed { margin: 0 0 8px; padding: 8px 10px; border-left: 3px solid var(--app); background: var(--surface); border-radius: 6px; font-size: .92em; max-height: 220px; overflow: auto; white-space: normal; }
  .ask-card.yes { background: color-mix(in srgb, var(--sun) 28%, var(--surface)); }
  .ask-btns { display: flex; gap: 8px; flex-wrap: wrap; margin: 8px 0 6px; }
  @media (max-width: 1180px) { .ow { grid-template-columns: minmax(0, 1fr) 340px; } }
`;
  document.head.append(css);

  const dock = () => (window.BW_HOST && BW_HOST.dock) || null;
  const web = () => (window.BW_HOST && BW_HOST.web && BW_HOST.web.state ? BW_HOST.web : null);
  const COVERS = '.modal-wrap, .drawer-wrap, .palette-wrap, .ob';
  let hidden = false, watching = false, current = null; // current: the page's main element while the browser is beside it
  const host = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch (e) { return BW.t('the page'); } };

  function frameRect(root) {
    const f = $('[data-owframe]', root); if (!f) return null;
    const r = f.getBoundingClientRect();
    return { x: r.left + 2, y: r.top + 2, width: Math.max(0, r.width - 4), height: Math.max(0, r.height - 4) };
  }
  // The browser and the conversation fill the window below Busy's own top bar, so the reply box stays in sight.
  function fit(root) { if (root && document.body.classList.contains('expert-web')) root.style.height = Math.max(420, innerHeight - root.getBoundingClientRect().top) + 'px'; }
  function place() { if (!current) return; fit(current); const d = dock(), r = frameRect(current); if (d && r && !hidden) d.bounds(r); }
  function cover() {
    const d = dock(); if (!d || !current || !frameRect(current)) return;
    const c = !!$(COVERS);
    if (c !== hidden) { hidden = c; d.visible(!c); if (!c) place(); }
  }

  const W = (BW.expertWeb = {
    available: () => !!(dock() && web()),
    // Where the expert thinks, in the owner's words.
    whereNow() {
      const sup = BW.ai.supplier.id, id = String(BW.ai.model.id || '');
      if (sup === 'local') return /(^|[-:])cloud$/.test(id) ? 'On your Ollama account' : 'Free, on this computer';
      return 'On your Claude account';
    },
    MODES: [['guide', '👉 Show me where'], ['do', '🤝 Do it with me'], ['no', '⏸️ Not now']],
    /* The screen: x = { title, cost, thread, extra, composer, frameNote }. The browser bar, the frame, the modes; the
       conversation with its head, the plan, the thread and the composer. */
    layout(x) {
      document.body.classList.add('expert-web');
      // i18n: skip
      $$('.topbar.rail .part').forEach((a) => { if (!a.title) a.title = a.textContent.trim().replace(/\s+/g, ' '); });
      // i18n: end
      return `<div class="ow">
          <section class="ow-web" aria-label="Busy browser">
            <div class="ow-bar">
              <button class="icon-btn" data-wnav="back" title="Back" aria-label="Back">←</button>
              <button class="icon-btn" data-wnav="reload" title="Reload" aria-label="Reload">⟳</button>
              <form class="ow-addr" data-webgo><span aria-hidden="true">🌐</span><input data-url placeholder="Web address, like busy.com.ai" aria-label="Web address" autocomplete="off" spellcheck="false"></form>
              <button class="icon-btn" data-webhide title="Hide the browser" aria-label="Hide the browser">✕</button>
            </div>
            <div class="ow-frame" data-owframe><p class="faint">${esc(x.frameNote || '')}</p></div>
            <div class="ow-foot"><div class="web-modes" role="group" aria-label="How the expert works in the browser">${W.MODES.map(([k, l]) => `<button type="button" data-mode="${k}">${l}</button>`).join('')}</div><small class="faint" data-modenote></small></div>
          </section>
          <section class="ow-chat">
            <div class="ow-head"><button class="icon-btn" data-back title="Back" aria-label="Back">←</button><div><b class="ow-title">${x.title}</b><small class="faint" data-cost>${x.cost || ''}</small></div></div>
            <div class="ow-plan" data-plan></div>
            <div class="ow-scroll" data-scroll>
              <div class="thread" data-thread>${x.thread || ''}</div>
              <div class="ow-extra">${x.extra || ''}</div>
            </div>
            ${x.composer || ''}
          </section>
        </div>`;
    },
    // Lays the real browser over the frame; it steps aside for Busy's own windows and follows the window's size.
    async attach(root, suite) {
      current = root; fit(root);
      const d = dock(), r = frameRect(root);
      if (!d || !r) return null;
      if (!watching) { watching = true; new MutationObserver(cover).observe(document.body, { childList: true }); window.addEventListener('resize', place); }
      hidden = !!$(COVERS);
      const st = await d.attach(suite || BW.suite || 'business', r, '');
      if (hidden) d.visible(false);
      return st;
    },
    place,
    leave(root) {
      document.body.classList.remove('expert-web');
      if (root) root.style.height = '';
      const d = dock(); if (d && watching && current) d.detach();
      current = null;
    },
    scroll(root) { const box = $('[data-scroll]', root); if (box) box.scrollTop = box.scrollHeight; },

    /* The owner's answers as cards in the thread. who = { name, mark }. kind: mode (how the expert works in the
       browser), final (a yes before anything final), turn (the owner signs in or types a code, then continues). */
    askHtml(a, who) {
      const i = a.info || {}, n = esc(who.name);
      if (a.kind === 'mode') {
        return `<div class="bubble ask-card" data-ask><p><b>${who.mark} ${n} ${esc(BW.t('would like to work in the Busy browser'))}</b></p>
          ${i.why ? `<p>${esc(i.why)}</p>` : ''}
          <p class="faint">${esc(BW.t('Opens'))} <b>${esc(host(i.url))}</b> ${esc(BW.t('beside this conversation. You sign in yourself: never a password, code or card number from'))} ${n}.</p>
          <div class="ask-btns"><button class="btn btn-primary" data-answer="do">🤝 Do it with me</button><button class="btn" data-answer="guide">👉 Show me where</button><button class="btn btn-ghost" data-answer="no">Not now</button></div>
          <small class="faint">${esc(BW.t('Do it with me: clicks and types for you, and asks you first for anything public, paid or final. Show me where: points at each click, and you click.'))}</small></div>`;
      }
      if (a.kind === 'turn') {
        return `<div class="bubble ask-card turn" data-ask><p><b>🙋 ${esc(BW.t(i.what === 'sign-in' ? 'Your turn: sign in' : i.what === 'code' ? 'Your turn: the code' : 'Your turn'))}</b></p>
          <p>${esc(i.note || '')}</p>
          <p class="faint">${esc(BW.t('Do it in the browser on the left.'))} ${n} ${esc(BW.t('waits, and carries on when you press Continue.'))}</p>
          <div class="ask-btns"><button class="btn btn-primary" data-answer="yes">✅ ${esc(BW.t('Done, continue'))}</button><button class="btn btn-ghost" data-answer="no">${esc(BW.t('Stop here'))}</button></div></div>`;
      }
      if (i.book) {
        return `<div class="bubble ask-card yes" data-ask><p><b>✋ ${esc(BW.t('Your yes, please'))}</b></p>
        <p>${n} ${esc(BW.t('wants to'))} ${esc(i.label || '')}.${i.why ? ' ' + esc(i.why) : ''}</p>
        <p class="faint">${esc(BW.t('This changes your books. You can undo it in the tool itself.'))}</p>
        <div class="ask-btns"><button class="btn btn-primary" data-answer="yes">${esc(BW.t('Yes, go ahead'))}</button><button class="btn btn-ghost" data-answer="no">No</button></div></div>`;
      }
      if (i.file) {
        return `<div class="bubble ask-card yes" data-ask><p><b>✋ ${esc(BW.t('Your yes, please'))}</b></p>
        <p>${n} ${esc(BW.t('wants to add'))} <b>📎 ${esc(i.file)}</b> ${esc(BW.t('to the page on'))} <b>${esc(host(i.url))}</b>.${i.why ? ' ' + esc(i.why) : ''}</p>
        <p class="faint">${esc(BW.t('Only this file goes from your Busy folder into this page. Nothing is posted yet.'))}</p>
        <div class="ask-btns"><button class="btn btn-primary" data-answer="yes">${esc(BW.t('Yes, go ahead'))}</button><button class="btn btn-ghost" data-answer="no">No</button></div></div>`;
      }
      return `<div class="bubble ask-card yes" data-ask><p><b>✋ ${esc(BW.t('Your yes, please'))}</b></p>
        <p>${n} ${esc(BW.t('wants to'))} ${i.label ? `${esc(BW.t('click'))} “${esc(i.label)}”` : esc(BW.t('do this'))} ${esc(BW.t('on'))} <b>${esc(host(i.url))}</b>.${i.why ? ' ' + esc(i.why) : ''}</p>
        ${(i.typed || []).length ? `<p class="faint">${esc(BW.t('What goes in:'))}</p>${i.typed.map((x) => `<blockquote class="ask-typed">${x.field ? `<b>${esc(x.field)}</b><br>` : ''}${esc(x.text).replace(/\n/g, '<br>')}</blockquote>`).join('')}` : ''}
        <p class="faint">${esc(BW.t('This may publish, send, pay or change something for good.'))}</p>
        <div class="ask-btns"><button class="btn btn-primary" data-answer="yes">${esc(BW.t('Yes, go ahead'))}</button><button class="btn btn-ghost" data-answer="no">No</button></div></div>`;
    },

    // The plan of the job, ticked off as the expert goes, and what changed at the end (s.plan, s.result; s.files).
    planHtml(s) {
      const p = s.plan, r = s.result;
      if (!p && !r) return '';
      const n = p ? p.steps.filter((x) => x.done).length : 0, all = p ? p.steps.length : 0, now = p ? p.steps.findIndex((x) => !x.done) : -1;
      const last = (s.files || [])[(s.files || []).length - 1];
      return `${p ? `<div class="card plan-card"><div class="plan-top"><b>📋 ${esc(p.title || BW.t('The plan'))}</b><small class="faint">${n === all ? `✅ ${BW.t('done')}` : `${n} ${BW.t('of')} ${all}`}</small></div>
          ${all > 1 ? `<div class="plan-bar"><i style="width:${Math.round(100 * n / all)}%"></i></div>` : ''}
          <ol class="plan-steps">${p.steps.map((x, i) => `<li class="${x.done ? 'done' : i === now ? 'now' : ''}"><span class="pn">${x.done ? '✓' : i + 1}</span><span>${esc(x.t)}${x.done && x.check ? `<small>${esc(x.check)}</small>` : ''}</span></li>`).join('')}</ol></div>` : ''}
        ${r ? `<div class="card done-card"><b>🎉 ${esc(BW.t('Done'))}</b>
          <div class="dl"><span>${esc(BW.t('What changed'))}</span><p>${esc(r.changed || '')}</p></div>
          ${r.check ? `<div class="dl"><span>${esc(BW.t('How to check it'))}</span><p>${esc(r.check)}</p></div>` : ''}
          ${r.undo ? `<div class="dl"><span>${esc(BW.t('How to undo it'))}</span><p>${esc(r.undo)}</p></div>` : ''}
          ${r.followUp ? `<div class="dl"><span>${esc(BW.t(r.followUp.where || 'On your board'))}</span><p>🗂️ ${esc(r.followUp.title)} · ${esc(BW.fmtDate(r.followUp.due, { weekday: 'long', day: 'numeric', month: 'long' }))}</p></div>` : ''}
          ${last ? `<button class="btn btn-ghost" data-open="${esc(last)}">📄 ${esc(last)}</button>` : ''}</div>` : ''}`;
    },
  });

  /* The first ten minutes with an expert, as with Olaf: how the expert thinks, telling them about you, then the
     expert at work in the Busy browser on something of the person's own. steps: [done, emoji, title, why, go, button].
     Gone once every step is done. go(id) runs a step. */
  W.firstSteps = function (who, steps) {
    if (steps.every((x) => x[0])) return '';
    const now = steps.findIndex((x) => !x[0]);
    return `<div class="card first-steps" data-firststeps><b>${who.mark} ${esc(BW.t('Your first ten minutes with {0}').replace('{0}', who.name))}</b><ol>${steps.map(([done, e, t, why, go, label], i) => `<li class="${done ? 'done' : i === now ? 'now' : ''}">
      <span class="pn">${done ? '✓' : i + 1}</span><span><b>${e} ${esc(BW.t(t))}</b><small>${esc(BW.t(why))}</small></span>
      ${!done && i === now ? `<button class="btn btn-primary" data-first="${go}">${esc(BW.t(label))} →</button>` : ''}</li>`).join('')}</ol></div>`;
  };
  // While the card is there, the room points to its next step too, not to something further down the list.
  W.bindFirstSteps = (root, go) => {
    $$('[data-first]', root).forEach((b) => { b.onclick = () => go(b.dataset.first); });
    const li = root.querySelector('[data-firststeps] li.now'), btn = li && li.querySelector('[data-first]');
    if (btn && window.BusyRoom) BusyRoom.say(`${li.querySelector('b').textContent.replace(/^\S+\s/, '')}. ${li.querySelector('small').textContent}`, btn.textContent.replace(/\s*→$/, ''), () => btn.click());
  };
  // The button at the top of an expert's home: where the expert thinks, or the way to choose.
  W.aiButton = (who) => (BW.ai.ready() ? `<button class="btn" data-ai title="⚙️ AI settings">${BW.ai.supplier.id === 'local' ? '🖥️' : '✳️'} ${esc(BW.t(W.whereNow()))}</button>`
    : `<button class="btn btn-primary" data-ai>🔌 ${esc(BW.t('Choose how {0} thinks').replace('{0}', who.name))}</button>`);

  /* Follow-ups from finished browser jobs (experts/webtools.js) that are due: for the expert's "now" list, as
     [emoji, title, line, skill, instruction]. Shown from their day for two weeks. */
  W.due = async function (key) {
    let all = [];
    try { all = await BW.store.all('expert-followups'); } catch (e) { return []; }
    const t = BW.today(), from = BW.addDays(t, -14);
    return all.filter((f) => f.expert === key && f.due <= t && f.due >= from).sort((a, b) => a.due.localeCompare(b.due))
      .map((f) => ['🔁', `${BW.t('Look again:')} ${f.title}`, f.from || '', '', `${BW.t('Look again:')} ${f.title}${f.from ? ` (${f.from})` : ''}`]);
  };

  // The next piece of groundwork the owner has not finished (the suite's set-up recipes, shared/<suite>-recipes.js), for the
  // expert's home: the expert follows the recipe in the Busy browser, and the owner's set-up checklist ticks as it goes.
  W.groundwork = async function () {
    const list = BW.recipes || [];
    if (!list.length || !BW.store) return [];
    let progress = [];
    try { progress = await BW.store.all('setup-progress'); } catch (e) { return []; }
    const r = list.find((x) => { const p = progress.find((y) => y.recipe === x.id); return !(p && x.steps.every((st) => p.done && p.done[st.id])); });
    if (!r) return [];
    const done = list.filter((x) => x !== r && progress.some((y) => y.recipe === x.id && x.steps.every((st) => y.done && y.done[st.id]))).length;
    return [[r.emoji, `${BW.t('Groundwork:')} ${BW.t(r.title)}`, `${BW.t(r.goal)} (${done} ${BW.t('of')} ${list.length} ${BW.t('done')})`, '',
      BW.t(`Set this up with me in the Busy browser, following the recipe "${r.id}": ${r.title}.`)]];
  };

  /* The browser beside a conversation, for an expert's own page (Ivy, Juno, Wren and Sal; Olaf's app.js has the same
     in its own words). cfg = { main, who: { name, mark }, session(), save(s), render(), busy(), readLog(), openLog() }.
     The page calls: webOn(s) while drawing, card() for the side panel, after(s) once drawn, hooks(s) for the turn, and
     liveSpot() to put the answer being written above a waiting question. */
  W.controller = function (cfg) {
    const main = cfg.main, who = cfg.who;
    const n = esc(who.name);
    let pending = null, listening = false;
    const on = (s) => !!(s && s.webOn && W.available());
    const attachDock = async () => paintState(await W.attach(main, BW.suite));
    async function showWeb(s) {
      if (!dock() || cfg.session() !== s) return;
      if (!s.webOn) { s.webOn = true; await cfg.save(s); }
      if (!$('[data-owframe]', main)) cfg.render(); else await attachDock();
    }
    function askInline(kind, info) { return new Promise((res) => { pending = { kind, info: info || {}, res }; paintAsk(); }); }
    function answer(value) {
      const a = pending; if (!a) return;
      pending = null;
      const card = $('[data-ask]', main); if (card) card.remove();
      a.res(a.kind === 'mode' ? value : value === 'yes');
    }
    function paintAsk() {
      const t = $('[data-thread]', main), old = $('[data-ask]', main);
      if (old) old.remove();
      if (!pending || !t) return;
      t.insertAdjacentHTML('beforeend', W.askHtml(pending, who));
      $$('[data-answer]', main).forEach((b) => b.onclick = () => answer(b.dataset.answer));
      const card = $('[data-ask]', main);
      if (on(cfg.session())) W.scroll(main); else if (card) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function paintPlan(s) {
      const box = $('[data-plan]', main);
      if (!box || cfg.session() !== s) return;
      box.innerHTML = W.planHtml(s);
      box.classList.toggle('busy', !!cfg.busy() && !s.result);
    }
    function card() {
      if (!web()) return '';
      return `<div class="card web-card" data-webcard><b>🌐 ${esc(BW.t('Busy browser'))}</b>
        <div data-webstate class="web-state"><small class="faint">…</small></div>
        <div class="web-label">${esc(BW.t('How {0} works in it').replace('{0}', who.name))}</div>
        <div class="web-modes" role="group">${W.MODES.map(([k, l]) => `<button type="button" data-mode="${k}">${esc(BW.t(l))}</button>`).join('')}</div>
        <small class="faint" data-modenote></small>
        <form class="web-go" data-webgo><input class="in" data-url placeholder="${esc(BW.t('Web address, like busy.com.ai'))}" aria-label="${esc(BW.t('Web address'))}" autocomplete="off" spellcheck="false"><button class="btn">${esc(BW.t('Open'))}</button></form>
        <div data-weblog></div>
        <small class="faint">${esc(BW.t('You sign in yourself: never a password, code or card number from'))} ${n}.</small></div>`;
    }
    function paintState(st) {
      const addr = $('.ow-addr [data-url]', main);
      if (addr && st && document.activeElement !== addr) addr.value = st.url || '';
      const box = $('[data-webstate]', main);
      if (!box) return;
      box.innerHTML = st && st.open
        ? `<div class="web-page"><span class="dot-on"></span><span><b>${esc(st.title || host(st.url) || '…')}</b><br><small class="faint">${esc(host(st.url))}</small></span></div>
          ${on(cfg.session()) ? '' : `<button type="button" class="btn btn-ghost" data-webshow>🌐 ${esc(BW.t('Show the browser here'))}</button>`}`
        : `<small class="faint">${n} ${esc(BW.t('opens it beside this conversation when a job needs a website. You can open it yourself too.'))}</small>`;
      const show = $('[data-webshow]', box); if (show) show.onclick = () => showWeb(cfg.session());
    }
    function paintMode() {
      const s = cfg.session(), note = $('[data-modenote]', main);
      if (!s || !note) return;
      $$('[data-mode]', main).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === s.webMode)));
      note.textContent = `${who.name} ` + BW.t(s.webMode === 'guide' ? 'points at each click, and you click.' : s.webMode === 'do' ? 'clicks and types, and asks you first for anything public, paid or final.'
        : s.webMode === 'no' ? 'does not use the browser in this conversation.' : 'asks you the first time the browser is needed.');
    }
    async function paintLog() {
      const box = $('[data-weblog]', main);
      if (!box) return;
      const lines = String((await cfg.readLog()) || '').split('\n').filter((l) => l.startsWith('- ')).slice(-3);
      const step = (l) => { const p = l.slice(2).split(' · ');
        return `<li><small><b>${esc(host(p[1]))}</b> ${esc(p.slice(3).join(' · ') || p[2] || '')}${/\(with your yes\)/.test(p[2] || '') ? ' ✋' : ''}</small></li>`; };
      box.innerHTML = lines.length ? `<div class="web-label">${esc(BW.t('The last steps in the browser'))}</div><ul class="web-log">${lines.map(step).join('')}</ul>
        <button type="button" class="link" data-weball>📜 ${esc(BW.t('Every step in the browser'))}</button>` : '';
      const all = $('[data-weball]', box); if (all) all.onclick = () => cfg.openLog();
    }
    async function refresh() {
      const h = web();
      if (!h || !($('[data-webcard]', main) || $('.ow-web', main))) return;
      paintMode(); paintLog();
      try { paintState(await h.state()); } catch (e) { paintState(null); }
    }
    function bind() {
      const h = web(), box = $('[data-webcard]', main) || $('.ow-web', main);
      if (!h || !box) return;
      if (!listening && h.onChange) { listening = true; h.onChange((st) => paintState(st)); }
      $$('[data-wnav]', box).forEach((b) => b.onclick = () => dock() && dock().nav(b.dataset.wnav));
      const hide = $('[data-webhide]', box);
      if (hide) hide.onclick = async () => { const s = cfg.session(); if (!s) return; s.webOn = false; await cfg.save(s); cfg.render(); };
      $$('[data-mode]', box).forEach((b) => b.onclick = async () => { const s = cfg.session(); if (!s) return; s.webMode = b.dataset.mode; paintMode(); await cfg.save(s); });
      $('[data-webgo]', box).onsubmit = async (e) => {
        e.preventDefault();
        let url = $('[data-url]', box).value.trim();
        if (!url) return;
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
        let ok = false; try { ok = !/\s/.test(url) && /\.[a-z]{2,}$/i.test(new URL(url).hostname); } catch (err) { /* not a URL */ }
        if (!ok) return BW.toast('That is not a web address', '⚠️');
        $('[data-url]', box).blur();
        const s = cfg.session();
        if (s && dock()) { await showWeb(s); try { await dock().nav('go', url); } catch (err) { BW.error(err); } return; }
        paintState({ open: true, url, title: '' });
        try { await h.open(url); } catch (err) { BW.error(err); }
        refresh();
      };
      refresh();
    }
    return {
      webOn: on,
      card,
      refresh,
      /* Called right after the page drew its conversation the usual way (head, thread, next step, reply box, side
         cards): without the browser it adds the plan and the browser card; with it, it moves the same pieces into the
         browser screen, so the page's own buttons keep working. The answer being written is left out (turn() draws it). */
      wrap(s) {
        const t = $('[data-thread]', main);
        if (cfg.busy() && t && t.lastElementChild && !t.lastElementChild.classList.contains('me')) t.lastElementChild.remove();
        if (!on(s)) {
          if (t && !$('[data-plan]', main)) t.insertAdjacentHTML('beforebegin', '<div class="ow-plan" data-plan></div>');
          const aside = $('aside.side-info', main), c = card();
          if (aside && c) aside.insertAdjacentHTML('beforeend', c);
          return;
        }
        const h1 = $('.page-head h1', main), cost = $('[data-cost]', main), form = $('[data-send]', main);
        // i18n: skip
        const next = $('.thread ~ .card:not(.composer)', main), saved = $('aside.side-info .card', main);
        // i18n: end
        main.innerHTML = W.layout({
          title: ((x) => (/^\p{Extended_Pictographic}/u.test(x) ? esc(x) : `${who.mark} ${esc(x)}`))(h1 ? h1.textContent.trim() : who.name), cost: cost ? cost.innerHTML : '', thread: t ? t.innerHTML : '',
          composer: form ? form.outerHTML : '', extra: (next ? next.outerHTML : '') + (saved ? saved.outerHTML : ''), frameNote: `${who.name} ${BW.t('opens the page here.')}`,
        });
      },
      // Once the page is drawn: the browser's controls, the plan, a waiting question, and the real browser over the frame.
      after(s) {
        bind(); paintPlan(s); paintAsk();
        if (on(s)) { W.scroll(main); requestAnimationFrame(() => attachDock()); } else W.leave(main);
      },
      // For the conversation's turn: questions come inside the conversation, and the browser comes beside it when needed.
      hooks(s, signal) {
        if (signal) signal.addEventListener('abort', () => { if (pending) answer('no'); });
        return {
          ask: dock() ? (kind, info) => (cfg.session() === s ? askInline(kind, info) : Promise.resolve(kind === 'mode' ? 'no' : false)) : undefined,
          web: dock() ? () => showWeb(s) : undefined,
          plan: () => paintPlan(s),
        };
      },
      // Where the answer being written goes: above a question that waits, so the question stays last.
      live(html) {
        const t = $('[data-thread]', main), q = $('[data-ask]', main);
        if (q) q.insertAdjacentHTML('beforebegin', html); else if (t) t.insertAdjacentHTML('beforeend', html);
        if (on(cfg.session())) W.scroll(main);
      },
      // Leaving the conversation while a question waits: the answer is no, so nothing final happens out of sight.
      leave: () => { if (pending) answer('no'); W.leave(main); },
    };
  };
})();
