/* Olaf's activity and plan: one timeline of what is planned, what goes on now and what is done. It only reads (biz.activity
   in shared/business.js says from where); answering happens on Today and in the report itself. Above it: Upcoming, the
   schedule the assistant saved itself (biz.plan), and the owner's pause. */
(function () {
  'use strict';
  const { $, $$, esc, biz } = BW;
  const main = $('#main'), t = (s) => BW.t(s);
  const AREAS = [['', 'All'], ['brand', 'Brand'], ['marketing', 'Marketing'], ['projects', 'Projects']];
  const FIRST = 25; // the done list opens with its newest
  let area = '', all = false, act = null;

  BW.boot({ onReady: load, onChange: load });
  async function load() { act = await biz.activity(); act.files = new Set((await BW.store.all('olaf-files')).map((f) => f.path)); render(); }

  const day = (iso) => BW.fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short' });
  const when = (e, group) => (group === 'doing' ? `${t('Started')} ${e.time}` : e.month ? BW.fmtDate(e.month + '-01', { month: 'long' }) : e.at === BW.today() && e.time ? `${t('Today')} ${e.time}` : day(e.at));
  const own = (s) => `<span translate="no">${esc(s)}</span>`; // the assistant's own words, never translated
  const entry = (e, group) => `<li class="card act"><small class="when">${esc(when(e, group))}</small><div><div class="pills">${biz.label(e.who, e.via)}${biz.status(e.status)}${e.status === 'waiting' && e.n > 1 ? `<small>${esc(t('{0} decisions waiting').replace('{0}', e.n))}</small>` : ''}</div><h3 translate="no">${esc(e.title)}</h3>${e.line ? `<p translate="no">${esc(e.line)}</p>` : ''}</div>${e.go ? `<a href="${esc(e.go[1])}" aria-label="${esc(`${t(e.go[0])}: ${e.title}`)}">${esc(t(e.go[0]))}</a>` : '<span></span>'}</li>`;
  const group = (id, name, list, none) => `<section class="tl" aria-labelledby="tl-${id}"><h2 id="tl-${id}"><span class="pill ${id === 'done' ? 'st-done' : 'st-draft'}">${t(name)}</span></h2><ol>${list.map((e) => entry(e, id)).join('') || `<li class="act-none">${t(none)}</li>`}</ol></section>`;

  const run = (s, iso) => (iso ? (iso.slice(0, 10) === BW.today() ? `${t('Today')} ${iso.slice(11)}`.trim() : biz.when(iso)) : s || '–');
  const cell = (l, html) => `<td data-l="${esc(t(l))}">${html}</td>`;
  // The assistant's own schedule. A file Busy cannot read as a table is shown as it is.
  function upcoming(p) {
    const head = `<div class="inbox-h"><h2 id="up">${t('Upcoming')}</h2>${p ? biz.label('olaf', BW.expertLink && BW.expertLink.helper && BW.olafEdition !== 'demo' ? BW.expertLink.helper() : '') : ''}${act.paused ? `<span class="pill st-parked">${t('Paused')}</span>` : ''}${p ? `<p>${esc([`${t('Plan updated')} ${biz.when(p.updated)}`, p.assistant && t('by {0}').replace('{0}', p.assistant), p.zone].filter(Boolean).join(' · '))}</p>` : ''}</div>`;
    if (!p) return `<section class="card up" id="upcoming" aria-labelledby="up">${head}<h3>${t('No plan yet.')}</h3><p>${t('When your assistant saves its schedule, it shows here.')} <a href="assistant.html#prompts">${t('Open the prompt pack')}</a></p></section>`;
    const link = (f) => { const there = act.files.has(f), name = f.split('/').pop().replace(/\.(md|txt)$/, ''); return there ? `<a href="${esc(biz.reportHref(f))}">${esc(name)}</a>` : esc(name); };
    return `<section class="card up" id="upcoming" aria-labelledby="up">${head}${p.rows.length ? `<p style="margin-bottom:8px">${t('Your assistant’s routines: when each runs, when it last ran, and what it made.')}</p><table class="plan-t"><thead><tr>${['Routine', 'Schedule', 'Last run', 'Last result', 'Next run', 'Produced'].map((h) => `<th scope="col">${t(h)}</th>`).join('')}</tr></thead>
      <tbody>${p.rows.map((r) => `<tr>${cell('Routine', own(r.name))}${cell('Schedule', own(r.schedule || '–'))}${cell('Last run', esc(run(r.last, r.lastAt)))}${cell('Last result', own(r.result || '–'))}${cell('Next run', `${esc(run(r.next, r.nextAt))}${r.missed ? ` <span class="pill st-waiting">${t('Missed?')}</span>` : ''}`)}${cell('Produced', r.made.length ? r.made.map(link).join('<br>') : '–')}</tr>`).join('')}</tbody></table>`
      : `<p>${t('This plan could not be read as a table.')}</p><div class="raw" translate="no">${esc(p.text)}</div>`}</section>`;
  }

  function render() {
    const pick = (l) => l.filter((e) => !area || e.area === area), p = pick(act.planned), n = pick(act.doing), d = pick(act.done), shown = all ? d : d.slice(0, FIRST);
    main.innerHTML = `<div class="page-head"><div><h1>${t('Olaf’s activity and plan')}</h1><p class="lead">${t('Everything Olaf does for you, in one place')}</p></div><div class="spacer"></div>
        ${act.paused || biz.canPause() ? `<div class="pause-row">${biz.pauseHtml(act.paused)}</div>` : ''}</div>
      ${upcoming(act.plan)}
        <div class="filters" role="group" aria-label="${t('Show')}">${AREAS.map(([id, l]) => `<button type="button" data-area="${id}" aria-pressed="${area === id}">${t(l)}</button>`).join('')}</div>
      ${p.length + n.length + d.length ? group('planned', 'Planned next', p, 'Nothing planned yet.') + group('doing', 'Doing now', n, 'Nothing right now.') + group('done', 'Done', shown, 'Nothing here yet.')
        + (d.length > shown.length ? `<p class="tl-more"><button type="button" class="btn" data-all>${esc(t('Show all {0}').replace('{0}', d.length))}</button></p>` : '')
        : `<section class="card empty"><h2>${t(area ? 'Nothing here yet.' : 'No activity yet.')}</h2><p>${t(area ? 'Choose All to see everything Olaf did.' : 'When your assistant saves a report or prepares a card, it shows here.')}</p></section>`}`;
    $$('[data-area]', main).forEach((b) => { b.onclick = () => { area = b.dataset.area; all = false; render(); $(`[data-area="${area}"]`, main).focus(); }; });
    biz.bindPause(main, load);
    if (location.hash === '#upcoming') { history.replaceState(null, '', location.pathname); $('#upcoming', main).scrollIntoView({ block: 'start' }); }
    const a = $('[data-all]', main); if (a) a.onclick = () => { all = true; render(); };
  }
})();
