/* Busy Business opens on Today: what is waiting on the owner. First the week's three actions when
   Olaf saved them, then what Olaf prepared (a change to approve, a
   decision in a report, a draft to read), then the things that most need doing, each with its button. The brand, the year's marketing and the money stand beside it in three small cards. The tools are in the
   three parts of the rail (Brand, Marketing, Operations), never in a grid here. */
(function () {
  'use strict';
  const { $, $$, esc, ui, biz } = BW;
  const main = $('#main');

  BW.boot({ part: 'today', onReady: render, onChange: render });

  const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const HEAD = ['Nothing is waiting on you.', 'One thing is waiting on you.', 'Two things are waiting on you.', 'Three things are waiting on you.'];
  let all = false; // the whole inbox, or its first rows
  const day = (iso) => (iso ? BW.fmtDate(iso, { day: 'numeric', month: 'short' }) : '');

  /* One thing that waits: who made it, where it stands, what it is and from when, and its buttons. */
  const bot = () => (BW.expertLink && BW.expertLink.helper && BW.olafEdition !== 'demo' ? BW.expertLink.helper() : '');
  const row = ({ who, via, type, date, title, why, from, na, attr }) => `<div class="ask"${attr || ''}><div><div class="pills">${biz.label(who, via)}${biz.status('waiting')}<small><span>${esc(t(type))}</span>${date ? ' · ' + esc(day(date)) : ''}</small></div>
      <h3 translate="no">${esc(title)}</h3>${why ? `<p translate="no">${esc(why)}</p>` : ''}${from ? `<p>${t('Came from:')} ${from[1] ? `<a href="${esc(from[1])}">${esc(from[0])}</a>` : esc(from[0])}</p>` : ''}</div><div class="na">${na}</div></div>`;
  const t = (s) => BW.t(s);
  const askBtn = (i) => (biz.canAsk() ? `<button type="button" class="btn" ${i}>Ask Olaf</button>` : '');
  // What a card is about, from the first thing it would do.
  const KIND = [[/^invoice/, 'Invoice'], [/^document/, 'Letter'], [/^content/, 'Post'], [/^plan_(add|update|remove)/, 'Marketing plan'], [/^(project|plan_items|task|milestone|people)/, 'Project'], [/^client/, 'Client'], [/^(expense|receipt)/, 'Receipt'], [/^stock/, 'Stock']];
  const kindOf = (c) => { const tool = ((c.calls || [])[0] || {}).tool || ''; return (KIND.find(([re]) => re.test(tool)) || [])[1] || 'Suggestion'; };
  const cardRow = (c) => row({ who: 'olaf', via: bot(), type: kindOf(c), date: c.date, title: c.title, why: c.why, attr: ` data-card="${esc(c.id)}"`,
    na: `${c.bad ? '' : '<button type="button" class="btn btn-primary" data-yes>Approve</button>'}<button type="button" class="btn" data-look>Look</button>${askBtn('data-askc')}<button type="button" class="btn" data-no>Decline</button>` });
  const reportRow = (r) => { const w = biz.open(r), x = w[0];
    return row({ who: biz.author('olaf-files', r), via: biz.via('olaf-files', r), type: 'Report', date: r.date, title: x.whole || w.length > 1 ? r.title : x.title, why: w.length > 1 ? t('{0} decisions waiting').replace('{0}', w.length) : x.whole ? r.summary : x.why,
      from: ['Brand Strategy → Reports', biz.reportHref(r.path)],
      na: w.length > 1 ? `<a class="btn btn-primary" href="${esc(biz.reportHref(r.path))}">Open report</a>${askBtn(`data-askr="${esc(r.path)}"`)}` : biz.decisionButtons(x) }); };
  const draftRow = (i) => row({ who: biz.author('invoices', i), via: biz.via('invoices', i), type: i.kind === 'quote' ? 'Quote, a draft' : 'Invoice, a draft', date: i.issueDate, title: `${(i.client && i.client.name) || t('No client yet')}: ${BW.money(BW.invoiceTotals(i).total, i.currency)}`,
    from: ['Operations → Invoices & Quotes', `apps/invoices/index.html#edit/${i.id}`], na: `<a class="btn btn-primary" href="apps/invoices/index.html#edit/${i.id}">Open the draft</a>${askBtn(`data-askt="${esc(`${t(i.kind === 'quote' ? 'Quote, a draft' : 'Invoice, a draft')}: ${(i.client && i.client.name) || t('No client yet')}`)}"`)}` });
  const letterRow = (d) => row({ who: 'olaf', via: biz.via('documents', d), type: 'Letter, a draft', date: (d.createdAt || '').slice(0, 10), title: d.title || t('Untitled'), from: ['Operations → Document Maker', `apps/docs/index.html#edit/${d.id}`],
    na: `<a class="btn btn-primary" href="apps/docs/index.html#edit/${d.id}">Open the draft</a>${askBtn(`data-askt="${esc(d.title || t('Untitled'))}"`)}<button type="button" class="btn" data-seen="${d.id}">I have read it</button>` });
  // What the owner has to do: the same rows, labelled "You" (or by who put the task on the board).
  const needRow = (n, i) => `<div class="ask"><div><div class="pills">${biz.label(n.who || 'you')}<small><span>${esc(t(n.s.split(' · ')[0]))}</span>${n.date ? ' · ' + esc(day(n.date)) : ''}</small></div><h3>${esc(n.t)}</h3>${n.s.includes(' · ') ? `<p>${esc(n.s.split(' · ').slice(1).join(' · ').replace(/^\p{Ll}/u, (c) => c.toUpperCase()))}</p>` : ''}</div>
      <div class="na">${n.href ? `<a class="btn btn-primary" href="${esc(n.href)}">${esc(n.b)}</a>` : `<button type="button" class="btn btn-primary" data-need="${i}">${esc(n.b)}</button>`}</div></div>`;

  /* The week's three actions, from the note Olaf saved (business.js, biz.week): each with its reason, where it came
     from, and Approve or, when there is a draft to read first, Review. */
  const weekCard = (w, next) => `<section class="card week-card" aria-labelledby="this-week"><div class="inbox-h"><span class="o-mark" aria-hidden="true">◆</span><h2 id="this-week">${t('This week')}</h2>${w.goal ? `<span class="pill goal"><span>${t('Goal:')}</span> ${esc(w.goal)}</span>` : ''}
        <p><span>${t('Prepared by Olaf')}</span> · ${esc(day(w.report.date))}${next && next > w.report.date ? ` · <span>${t('next on')}</span> ${esc(BW.fmtDate(next, { weekday: 'long', day: 'numeric', month: 'long' }))}` : ''}</p></div>
      ${w.items.map((it, i) => { const said = it.x ? biz.answer(w.report, it.x) : '', review = it.from && /^(review|read|check|look)\b/i.test(it.title), src = it.from || w.report;
        return `<div class="ask"><span class="no" aria-hidden="true">${said === 'approved' ? '✓' : said === 'declined' ? '✕' : i + 1}</span><div><h3 translate="no">${esc(it.title)}</h3>${it.why ? `<p translate="no">${esc(it.why)}</p>` : ''}<p>${t('From the report')} <a translate="no" href="${esc(biz.reportHref(src.path))}">${esc(src.title)}</a></p></div>
          <div class="na">${said ? `${biz.status(said)}<button type="button" class="btn btn-ghost" data-again="${it.x.id}">${t('Decide again')}</button>` : `${review || !it.x ? `<a class="btn btn-primary" href="${esc(biz.reportHref(src.path))}">${t('Review it')}</a>` : `<button type="button" class="btn btn-primary" data-ok="${it.x.id}">${t('Approve')}</button>`}${askBtn(`data-askt="${esc(it.title)}"`)}`}</div></div>`; }).join('')}
      <div class="week-foot">${biz.status('parked')}<span>${t('Everything else is parked until these three are done or you change the goal.')}</span><a href="brand.html#tab/reports">${t('See the other reports')} →</a></div></section>`;

  async function render() {
    const s = BW.settings, today = BW.today();
    await biz.load();
    const [invoices, stock, subs, tasks, clients, projects, profiles, plan, content, files, documents] = await Promise.all(
      ['invoices', 'stock', 'subscriptions', 'tasks', 'clients', 'projects', 'mktprofile', 'mktplan', 'mktcontent', 'olaf-files', 'documents'].map((n) => BW.store.all(n)));
    const sent = invoices.filter((i) => i.kind === 'invoice' && i.status === 'sent' && BW.balanceOf(i) > 0);
    const late = sent.filter((i) => i.dueDate < today).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const sum = (a) => a.reduce((t, i) => t + BW.balanceOf(i), 0);
    const profile = profiles[0], M = BW.mkt;
    const pct = profile && M ? M.completeness(profile) : 0;
    const month0 = today.slice(0, 7) + '-01', year = Array.from({ length: 12 }, (_, i) => BW.addPeriod(month0, 'month', i).slice(0, 7));
    const inMonth = (m) => plan.filter((a) => (a.month || '').slice(0, 7) === m);
    const planned = year.filter((m) => inMonth(m).length).length;
    const who = (id) => (clients.find((c) => c.id === id) || {}).name || '';
    const nameOf = (i) => (i.client && i.client.name) || who(i.clientId) || 'A client';

    // Everything that could need the owner, heaviest first. The first three are today's; the next few are "later".
    const needs = [];
    const add = (w, n) => needs.push(Object.assign({ w }, n));
    if (late.length === 1) { const i = late[0], d = daysBetween(i.dueDate, today);
      add(100, { c: 'tomato', e: '🧾', t: d === 1 ? `${nameOf(i)} is a day late with ${BW.money(BW.balanceOf(i))}` : `${nameOf(i)} is ${d} days late with ${BW.money(BW.balanceOf(i))}`, s: 'Operations · a friendly reminder takes a minute', b: 'Send a reminder', href: `apps/invoices/index.html#edit/${i.id}`, date: i.dueDate }); }
    if (late.length > 1) add(100, { c: 'tomato', e: '🧾', t: `${late.length} invoices are late: ${BW.money(sum(late))}`, s: `Operations · the oldest is from ${nameOf(late[0])}`, b: 'Send reminders', href: 'apps/invoices/index.html' });
    const open = tasks.filter((t) => t.status !== 'done' && t.due);
    const dueNow = open.filter((t) => t.due <= today).sort((a, b) => a.due.localeCompare(b.due));
    if (dueNow.length === 1) add(90, { c: 'teal', e: '🗂️', t: `"${dueNow[0].title}" ${dueNow[0].due < today ? 'was due ' + BW.fmtDate(dueNow[0].due, { weekday: 'long' }) : 'is due today'}`, s: 'Operations · on your project board', b: 'Open it', href: `apps/board/index.html#open/${dueNow[0].id}`, date: dueNow[0].due, who: biz.author('tasks', dueNow[0]) });
    if (dueNow.length > 1) add(90, { c: 'teal', e: '🗂️', t: `${dueNow.length} tasks are due`, s: `Operations · first: ${dueNow[0].title}`, b: 'Open the board', href: 'apps/board/index.html' });
    const week = BW.addDays(today, 7);
    const ready = content.filter((p) => p.status === 'ready' && p.date && p.date <= week).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (ready) add(80, { c: 'pink', e: '📣', t: `${BW.fmtDate(ready.date, { weekday: 'long' })}'s post is ready`, s: `Marketing · ${ready.channel || 'A post'}: ${ready.title}`, b: 'Read and post', href: 'apps/marketing/index.html#tab/content' });
    const quote = invoices.filter((i) => i.kind === 'quote' && i.status === 'sent' && i.validUntil && i.validUntil >= today && i.validUntil <= week)[0];
    if (quote) { const d = daysBetween(today, quote.validUntil); add(75, { c: 'sky', e: '💬', t: d === 1 ? `The quote for ${nameOf(quote)} runs out tomorrow` : `The quote for ${nameOf(quote)} runs out in ${d} days`, s: 'Operations · a short call often settles it', b: 'Open the quote', href: `apps/invoices/index.html#edit/${quote.id}` }); }
    // With Olaf, the brand goes on one page in his interview: it fills the same profile and his brand documents.
    const olaf = BW.entitlements && BW.entitlements.edition ? (await BW.entitlements.edition('olaf').catch(() => '')) === 'full' : false;
    const told = (files.find((f) => f.path === 'brand-documents/brand-growth-profile.md') || {}).content || '';
    const toldOlaf = olaf && told.length > 400 && (told.match(/\[FILL/g) || []).length <= 8;
    if (!toldOlaf && (!profile || !profile.onboarded)) add(profile ? 70 : 96, { c: 'sun', e: '🪧', t: 'Put your brand on one page', s: 'Brand · what you sell, when people need you, what makes you recognisable. Ten minutes.', b: 'Start', href: olaf ? 'apps/olaf/index.html#skill/onboarding' : 'brand.html' });
    else if (profile && profile.onboarded && pct < 100) add(60, { c: 'sun', e: '🪧', t: `Your brand page is ${pct}% filled in`, s: 'Brand · a few answers are still missing', b: 'Finish it', href: 'brand.html' });
    if (profile && !inMonth(year[0]).length) add(65, { c: 'pink', e: '🗓️', t: `Nothing is planned for ${BW.fmtDate(year[0] + '-01', { month: 'long' })}`, s: 'Marketing · buyers look every month', b: 'Plan something', href: 'apps/marketing/index.html#tab/plan' });
    // With Olaf: the check-in when its day has come (or was never set), and the month's numbers.
    const path = (files.find((f) => f.path === 'memory/marketing-journey.md') || {}).content || '';
    if (olaf && path) {
      const next = (path.match(/\*\*Next check-in:\*\*\s*(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
      if (!next || next <= today) add(85, { c: 'grape', e: '⏰', t: 'Weekly check-in with Olaf', s: 'Marketing · ten minutes: what you did, and what comes next', b: 'Start', href: 'apps/olaf/index.html#skill/marketing-journey/Weekly check-in' });
      if (!(await BW.store.all('mktnumbers')).some((x) => x.month === today.slice(0, 7))) add(45, { c: 'sky', e: '📊', t: 'Add this month’s numbers', s: 'Marketing · reviews, visits and followers: what you know', b: 'Add them', href: 'apps/olaf/index.html#numbers' });
    }
    // A draft Olaf prepared stands among his work; the owner's own drafts are a thing to do.
    const byOlaf = (i) => ['olaf', 'both'].includes(biz.author('invoices', i));
    const olafDrafts = invoices.filter((i) => i.status === 'draft' && i.kind !== 'credit' && byOlaf(i));
    const drafts = invoices.filter((i) => i.kind === 'invoice' && i.status === 'draft' && !byOlaf(i));
    if (drafts.length) add(55, { c: 'mint', e: '✉️', t: drafts.length === 1 ? `An invoice for ${nameOf(drafts[0])} is ready to send` : `${drafts.length} invoices are ready to send`, s: 'Operations · a draft earns nothing', b: 'Send it', href: drafts.length === 1 ? `apps/invoices/index.html#edit/${drafts[0].id}` : 'apps/invoices/index.html' });
    // A renewal within two weeks and stock that runs low are decisions, among what waits (business.js, section 8).
    const renewals = biz.renewals(subs), low = biz.lowStock(stock);
    subs.filter((x) => x.status !== 'cancelled' && x.nextDate && !renewals.includes(x) && biz.nextRenewal(x) <= week).forEach((x) => add(30, { c: 'grape', e: '🔁', t: `${x.name} renews on ${BW.fmtDate(biz.nextRenewal(x), { weekday: 'long' })}`, s: 'Operations', amount: BW.money(BW.num(x.amount)), href: 'apps/subscriptions/index.html' }));
    // A business that has only just started: the first steps, in the order that pays.
    if (!invoices.length && !clients.length) {
      if (!s.iban) add(58, { c: 'mint', e: '🏦', t: 'Add your bank details', s: 'Operations · so every invoice says where to pay', b: 'Add them', id: 'settings' });
      add(57, { c: 'sky', e: '📇', t: 'Add your first client', s: 'Operations · or bring in the list you already have', b: 'Add a client', href: 'apps/clients/index.html#new' });
      add(56, { c: 'tomato', e: '🧾', t: 'Send your first invoice', s: 'Operations · it takes about a minute', b: 'New invoice', href: 'apps/invoices/index.html#new/invoice' });
    }
    needs.sort((a, b) => b.w - a.w);
    // What Olaf prepared. Approve, Look and Decline do what Yes, Look and No always did (experts/link.js).
    let cards = [], done = [];
    if (BW.cards) try { cards = await BW.cards.list(); done = (await BW.cards.done()) || []; } catch (e) { console.warn('Cards skipped', e); }
    const reports = biz.reports(files), week3 = biz.week(reports), weekOpen = week3 ? week3.items.filter((it) => it.x && !biz.answer(week3.report, it.x)).length : 0;
    const asking = reports.filter((r) => biz.asks(r) && !(week3 && r === week3.report && weekOpen === biz.open(r).length)); // the three stand in their own card
    const letters = documents.filter((d) => biz.author('documents', d) === 'olaf' && !biz.answerOf({ id: 'answer-doc-' + d.id }) && (d.createdAt || '').slice(0, 10) >= BW.addDays(today, -14));
    const inbox = cards.map(cardRow).concat(asking.map(reportRow), olafDrafts.map(draftRow), letters.map(letterRow), renewals.map(biz.renewalRow), low.map(biz.stockRow));
    const top = needs.filter((n) => n.b).slice(0, Math.max(1, 3 - inbox.length)); // always at least the owner's own first thing
    const count = inbox.length + top.length + weekOpen;
    const MANY = 6, shown = all ? inbox : inbox.slice(0, MANY);
    BW.partCount('today', count);
    const act = BW.cards ? await biz.activity().catch((e) => { console.warn('Activity skipped', e); return null; }) : null;
    const mine = open.filter((x) => x.due <= week && !(dueNow.length === 1 && x === dueNow[0] && top.some((n) => n.w === 90))).sort((x, y) => x.due.localeCompare(y.due)).slice(0, 5);
    const later = needs.filter((n) => !top.includes(n) && !(n.w === 90 && mine.length)).slice(0, 4); // the tasks have a list of their own

    // The three small cards on the right.
    const journey = (files.find((f) => f.path === 'memory/marketing-journey.md') || {}).content || '';
    const stage = Number((journey.match(/\*\*Current stage:\*\*\s*(\d)/) || [])[1]) || 0;
    const stageName = stage ? ((journey.match(new RegExp(`- \\[[ x]\\] ${stage}\\. (.+?)(?: \\(|$)`, 'm')) || [])[1] || '') : '';
    const brandCard = stage ? `${ui.k(BW.t('Your brand'))}<h2>${BW.t('Step')} ${stage} ${BW.t('of')} 6: ${esc(BW.t(stageName))}</h2>${ui.dots(stage - 1, 6, true)}`
      : toldOlaf && !profile ? `${ui.k(BW.t('Your brand'))}<h2>${BW.t('Your brand is on one page')}</h2><p class="s">${BW.t('Olaf keeps it in his brand documents.')}</p>`
      : profile ? `${ui.k(BW.t('Your brand'))}<h2>${pct === 100 ? BW.t('Your brand is on one page') : `${pct}% ${BW.t('of your brand page is filled in')}`}</h2>${ui.gauge(pct, 'sun')}`
        : `${ui.k(BW.t('Your brand'))}<h2>${BW.t('Not written down yet')}</h2><p class="s">${BW.t('It is the most valuable thing your business owns.')}</p>`;
    const cells = year.map((m, i) => ({ m, state: inMonth(m).length ? (inMonth(m).every((a) => a.status === 'done') && i === 0 ? 'done' : 'planned') : 'empty', title: inMonth(m).map((a) => a.title).join(' · ') }));
    const paidNow = invoices.filter((i) => i.kind === 'invoice' && i.status === 'paid' && (i.paidAt || '').startsWith(today.slice(0, 7)));
    const active = projects.filter((p) => (p.status || 'active') === 'active').length;

    const START = [['🧾', 'Invoice', 'apps/invoices/index.html#new/invoice'], ['💬', 'Quote', 'apps/invoices/index.html#new/quote'], ['⏱️', 'Start the timer', 'apps/time/index.html'],
      ['📸', 'Receipt', 'apps/expenses/index.html#new'], ['✍️', 'Post', 'apps/marketing/index.html#tab/content']];
    // Olaf in three boxes: only what Busy knows. Nothing is made up about what he is doing.
    const now = done.filter((x) => !x.at || new Date(x.at).toDateString() === new Date().toDateString()), next = (path.match(/\*\*Next check-in:\*\*\s*(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
    const what = (x) => (x.path && BW.cards && BW.cards.open ? `<button type="button" class="link" data-done-file="${esc(x.path)}" translate="no">${esc(x.title.replace(/_/g, ' '))}</button>` : `<b translate="no">${esc(x.title)}</b>`);
    // Planned next: the next runs from the plan he saved, else the check-in. The pause stands here too.
    const runs = act && act.plan && !act.paused ? act.plan.rows.filter((r) => r.nextAt && !r.missed).sort((a, b) => a.nextAt.localeCompare(b.nextAt)).slice(0, 2) : [];
    const plannedNext = act && act.paused ? `<b>${t('Paused')}</b><small>${t('Nothing new until you resume.')}</small>` : runs.length ? runs.map((r) => `<b translate="no">${esc(r.name)}</b><small>${esc(biz.when(r.nextAt))}</small>`).join('')
      : next ? `<b>${t('Weekly check-in with you')}</b><small>${esc(BW.fmtDate(next, { weekday: 'long', day: 'numeric', month: 'short' }))}</small>` : `<small>${t('Nothing planned yet.')}</small>`;
    const strip = BW.cards || olaf ? `<section class="card strip" aria-labelledby="olaf-today"><div class="inbox-h"><h2 id="olaf-today">${t('Olaf today')}</h2>${act ? `<p><a href="apps/olaf/activity.html">${t('See all activity')} →</a></p>` : ''}</div>${act && (act.paused || biz.canPause()) ? `<div class="pause-row">${biz.pauseHtml(act.paused)}</div>` : ''}<div class="strip-g">
        <div>${ui.k(t('Done today'))}${now.length ? `${now.slice(0, 3).map(what).join('')}` : `<small>${t('Nothing yet today.')}</small>`}</div>
        <div>${ui.k(t('Doing now'))}${act && act.doing.length ? `<b>${esc(act.doing[0].title)}</b><small><span>${t('Started')}</span> ${esc(act.doing[0].time)}</small>` : `<small>${t(inbox.length ? 'Nothing right now. Olaf goes on once you have answered.' : 'Nothing right now.')}</small>`}</div>
        <div>${ui.k(t('Planned next'))}${plannedNext}</div></div></section>` : '';
    main.innerHTML = `<div class="today">
      <div>
        ${ui.hello(s.ownerName)}
        <h1 class="big">${weekOpen ? t('Your week, in three actions.') : count < 4 ? t(HEAD[count]) : t('{0} things are waiting on you.').replace('{0}', count)}</h1>
        ${week3 ? weekCard(week3, next) : ''}
        <section class="card inbox" aria-labelledby="inbox"><div class="inbox-h"><h2 id="inbox">${t('Waiting on you')}</h2>${count - weekOpen ? `<span class="pill st-waiting" translate="no">${count - weekOpen}</span>` : ''}<p>${t('Nothing is sent, published or paid without your yes.')}</p></div>
          ${shown.join('')}${inbox.length > shown.length ? `<div class="ask"><button type="button" class="btn" data-all>${t('Show all {0}').replace('{0}', inbox.length)}</button></div>` : ''}${top.map(needRow).join('')}
          ${count - weekOpen ? '' : `<div class="ask"><div><h3>${t('Nothing is waiting on you.')}</h3><p>${biz.canAsk() ? t('Olaf puts new drafts and decisions here.') : t('Start something below, or enjoy the quiet.')}</p></div></div>`}</section>
        ${strip}
        ${mine.length ? `${ui.k(t('Your tasks this week')).replace('class="k"', 'class="k gap"')}${mine.map((x) => `<a class="mine" href="apps/board/index.html#open/${x.id}">${biz.by('tasks', x)}<b translate="no">${esc(x.title)}</b><small><span>${t(x.due < today ? 'Was due' : 'Due')}</span> ${esc(day(x.due))}</small><span class="go">${t('Open')}</span></a>`).join('')}` : ''}
        ${later.length ? `${ui.k(BW.t('Later this week')).replace('class="k"', 'class="k gap"')}<div class="card flat lines">${later.map((n) => ui.line(`${n.e} ${esc(n.t)}`, n.amount || '', n.href)).join('')}</div>` : ''}
        ${ui.k(BW.t('Start something')).replace('class="k"', 'class="k gap"')}
        <div class="start-row">${START.map(([e, l, h]) => `<a class="btn" href="${h}">${e} ${l}</a>`).join('')}<button type="button" class="btn btn-ghost" data-more>${BW.t('More…')}</button></div>
      </div>
      <aside class="side-col">
        <a class="card" href="brand.html" style="text-decoration:none;color:inherit">${brandCard}</a>
        <a class="card" href="apps/marketing/index.html" style="text-decoration:none;color:inherit">${ui.k(BW.t("This year's marketing"))}${ui.year(cells)}<p class="s">${planned} ${BW.t('of 12 months have something planned.')}</p></a>
        <a class="card lines-card" href="operations.html" style="text-decoration:none;color:inherit">${ui.k(BW.t('Money'))}
          ${ui.line(BW.t('Still to come in'), BW.money(sum(sent)))}${ui.line(BW.t('Came in this month'), BW.money(paidNow.reduce((t, i) => t + BW.invoiceTotals(i).total, 0)))}${ui.line(BW.t('Jobs in progress'), String(active))}</a>
      </aside></div>`;
    $$('[data-card]', main).forEach((el) => {
      const id = el.dataset.card, c = cards.find((x) => x.id === id), run = (fn) => async (e) => { e.currentTarget.disabled = true; try { await fn(id); } catch (err) { BW.error(err); } render(); };
      const y = $('[data-yes]', el); if (y) y.onclick = run(BW.cards.yes);
      $('[data-no]', el).onclick = run(BW.cards.no);
      $('[data-look]', el).onclick = () => BW.cards.look(id);
      const a = $('[data-askc]', el); if (a) a.onclick = () => biz.ask(t('I have a question about what you prepared, “{0}”:').replace('{0}', c.title) + ' ');
    });
    biz.bindDecisions(main, week3 ? asking.concat(week3.report) : asking, render);
    $$('[data-askt]', main).forEach((b) => { b.onclick = () => biz.askThing(b.dataset.askt); });
    $$('[data-again]', main).forEach((b) => { b.onclick = () => biz.undecide(b.dataset.again, render); });
    $$('[data-askr]', main).forEach((b) => { b.onclick = () => biz.askAbout(asking.find((r) => r.path === b.dataset.askr)); });
    $$('[data-seen]', main).forEach((b) => { b.onclick = async () => { try { await biz.seen(documents.find((d) => d.id === b.dataset.seen)); } catch (e) { BW.error(e); } render(); }; });
    $$('[data-done-file]', main).forEach((b) => { b.onclick = () => BW.cards.open(b.dataset.doneFile).catch(BW.error); });
    biz.bindChoices(main, { subs, stock, after: render });
    biz.bindPause(main, render);
    const sa = $('[data-all]', main); if (sa) sa.onclick = () => { all = true; render(); };
    $$('[data-need]', main).forEach((b) => b.onclick = () => { if (top[Number(b.dataset.need)].id === 'settings') BW.openSettings(); });
    $('[data-more]', main).onclick = () => BW.openPalette('new');
  }
})();
