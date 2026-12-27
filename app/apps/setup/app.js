/* Set-up Guides: the technical marketing jobs (Google Analytics, Search Console, key events, Bing, alerts) as
   checklists, one step at a time, with a check after every step. The recipes are shared/recipes.js. Nothing here
   reaches the web: each step opens its page in the person's own browser, and they tick it off when the check
   holds. Progress is saved in the business folder (setup-progress). */
(function () {
  'use strict';
  const { $, $$, esc } = BW;
  const main = $('#main');
  const COLL = 'setup-progress';
  let progress = [], open = null;

  BW.boot({
    app: 'setup',
    onReady: async () => { await load(); render(); BW.route({ recipe: (id) => { open = id; render(); } }); },
    onChange: async (name) => { if (name === COLL || name === '*') { await load(); render(); } },
  });
  async function load() { progress = await BW.store.all(COLL); }
  const rec = (id) => progress.find((p) => p.recipe === id) || { recipe: id, done: {} };
  const doneCount = (r) => r.steps.filter((s) => rec(r.id).done[s.id]).length;
  const host = (url) => { try { return new URL(url).host.replace(/^www\./, ''); } catch (e) { return url; } };

  function render() {
    const r = open && BW.recipeById(open);
    if (r) return renderRecipe(r);
    main.innerHTML = `
      <div class="page-head"><div><h1><span class="title-emo">🔧</span> Set-up Guides</h1>
        <p class="lead">The technical side of being found: analytics, Search Console, the results that matter. One step at a time, with a check after every step, so you know it works.</p></div></div>
      <div class="recipes">${(BW.setupExtra || []).map((x) => `<a class="card recipe rise" href="${esc(x.href)}" style="color:inherit;text-decoration:none"><span class="e">${x.emoji}</span><b>${esc(BW.t(x.title))}</b><span class="muted">${esc(BW.t(x.goal))}</span><small class="faint">${esc(BW.t(x.time))}</small></a>`).join('')}${BW.recipes.map((x) => { const n = doneCount(x), all = x.steps.length; return `
        <button class="card recipe rise" data-open="${x.id}"><span class="e">${x.emoji}</span><b>${esc(x.title)}</b>
          <span class="muted">${esc(x.goal)}</span><small class="faint">${esc(x.time)} · ${n === all ? '✅ done' : n ? `${n} of ${all} steps done` : `${all} steps`}</small>
          <span class="bar"><i style="width:${Math.round(100 * n / all)}%"></i></span></button>`; }).join('')}</div>`;
    $$('[data-open]', main).forEach((b) => b.onclick = () => go(b.dataset.open));
  }
  const go = (id) => { open = id; render(); window.scrollTo(0, 0); };

  function renderRecipe(r) {
    const p = rec(r.id), first = r.steps.findIndex((s) => !p.done[s.id]);
    const after = (r.after || []).map(BW.recipeById).filter(Boolean);
    main.innerHTML = `
      <div class="page-head"><div><button class="btn btn-ghost" data-back>← All guides</button>
        <h1 style="margin-top:10px"><span class="title-emo">${r.emoji}</span> ${esc(r.title)}</h1><p class="lead">${esc(r.goal)}</p></div></div>
      <div class="card rise" style="padding:16px 20px;margin-bottom:18px">
        <p><b>You need:</b> ${r.need.map(esc).join(' · ')}</p>
        ${after.length ? `<p style="margin-top:6px"><b>Do first:</b> ${after.map((a) => `<button class="link" data-open="${a.id}">${esc(a.title)}</button>`).join(', ')}</p>` : ''}
        <p class="faint" style="margin-top:6px">${esc(r.time)}. Screens change now and then: each step says what to look for.</p>
      </div>
      <div class="card rise" style="padding:6px 20px;margin-bottom:40px">${r.steps.map((s, i) => `
        <div class="step ${p.done[s.id] ? 'done' : ''}"><span class="n">${p.done[s.id] ? '✓' : i + 1}</span><div>
          <b>${esc(s.title)}</b>${i === first ? ' <span class="chip chip-sun">Next</span>' : ''}
          <ul>${s.do.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
          ${s.yes ? `<div class="yes">✋ ${esc(s.yes)}</div>` : ''}
          <div class="check"><b>Check:</b> ${esc(s.check)}</div>
          ${s.undo ? `<p class="faint"><b>To undo:</b> ${esc(s.undo)}</p>` : ''}
          <div class="row-flex" style="margin-top:8px">${s.at ? `<button class="btn" data-at="${esc(s.at)}">↗ Open ${esc(host(s.at))}</button>` : ''}
            <button class="btn ${p.done[s.id] ? 'btn-ghost' : 'btn-primary'}" data-done="${s.id}">${p.done[s.id] ? 'Not done after all' : 'Done, the check holds'}</button></div>
        </div></div>`).join('')}</div>`;
    $('[data-back]', main).onclick = () => { open = null; render(); };
    $$('[data-open]', main).forEach((b) => b.onclick = () => go(b.dataset.open));
    $$('[data-at]', main).forEach((b) => b.onclick = () => BW.openUrl(b.dataset.at));
    $$('[data-done]', main).forEach((b) => b.onclick = () => toggle(r, b.dataset.done));
  }

  async function toggle(r, stepId) {
    const x = rec(r.id), done = Object.assign({}, x.done);
    if (done[stepId]) done[stepId] = ''; else done[stepId] = BW.today();
    x.done = Object.fromEntries(Object.entries(done).filter(([, v]) => v));
    await BW.store.put(COLL, x); await load();
    if (r.steps.every((s) => rec(r.id).done[s.id])) { BW.toast(`${esc(r.title)}: done`, r.emoji); BW.confetti(); }
    render();
  }
})();
