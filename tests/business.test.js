/* Busy Business's own layer (shared/business.js): dates as people write them, who made a record, and the
   decisions in Olaf's reports. The panels and pages are checked in a real browser. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { busywork, plain } = require('./harness');

const start = async () => (await busywork(['shared/schema.js', 'shared/business.js'])).BW;
const report = (path, content, more) => Object.assign({ id: path, path, content, status: 'draft', updatedAt: new Date().toISOString() }, more);

test('dates are read day first, whatever the computer is set to', async () => {
  const { biz } = await start();
  for (const [typed, want] of [['26/12/2026', '2026-12-26'], ['3-1-2027', '2027-01-03'], ['26 Dec 2026', '2026-12-26'], ['2026-12-26', '2026-12-26'], ['', '']]) assert.equal(biz.parseDate(typed), want, typed);
  for (const bad of ['31/31/2026', '30 Feb 2026', 'soon']) assert.equal(biz.parseDate(bad), null, bad);
});

test('the decisions at the end of a report are found, and its text is never changed', async () => {
  const { biz } = await start();
  const text = '---\ndate: 2026-12-26\n---\n# Growth analysis\n\nWords.\n\n## Your decisions\n\n1. **Ask for reviews.** Buyers look there first.\n2. Clearer title: it is found often\n3. Post twice. Parked: later.\n\n## Sources\n\nSearch Console\n';
  const f = report('output/growth-analysis.md', text), r = biz.parseReport(f);
  assert.deepEqual(plain(r.decisions.map((x) => [x.title, x.why, !!x.parked])), [['Ask for reviews', 'Buyers look there first.', false], ['Clearer title', 'It is found often', false], ['Post twice', 'Parked: later.', true]]);
  assert.ok(!r.shown.includes('Your decisions') && r.shown.includes('Search Console'));
  assert.equal(f.content, text);
});

test('a report without decisions asks one question, and its day may be in its name', async () => {
  const { biz } = await start();
  const r = biz.parseReport(report('output/sales_pitch_14dec2026.md', 'A short pitch for a first meeting.'));
  assert.equal(r.date, '2026-12-14'); assert.equal(r.title, 'Sales pitch 14 Dec 2026'); assert.equal(r.decisions.length, 1); assert.ok(r.decisions[0].whole);
});

test('only the newest report on a subject waits; an answer is kept beside it and can be taken back', async () => {
  const BW = await start(), { biz } = BW, today = BW.today();
  const files = [report(`output/brand-health-${BW.addDays(today, -90)}.md`, `---\nskill: brand-health\ndate: ${BW.addDays(today, -90)}\nnext: Old advice\n---\n# Brand health\n`), report(`output/brand-health-${today}.md`, `---\nskill: brand-health\ndate: ${today}\nnext: New advice\n---\n# Brand health\n`)];
  await biz.load();
  const [now, old] = biz.reports(files);
  assert.equal(biz.reportStatus(now), 'waiting'); assert.equal(biz.reportStatus(old), 'outdated');
  await biz.decide(now, now.decisions[0], 'approved');
  assert.equal(biz.reportStatus(now), 'approved'); assert.ok(!biz.asks(now));
  assert.match(await biz.answersText(), /New advice/);
  await biz.undecide(biz.answerOf(now.decisions[0]).id);
  assert.equal(biz.reportStatus(now), 'waiting');
});

test('who made it: Olaf, the owner, both, or nobody can say', async () => {
  const BW = await start(), { biz } = BW;
  await biz.load();
  const old = { id: 'old', title: 'Before labels', createdAt: '2020-01-01T00:00:00.000Z' };
  const mine = { title: 'Mine' }, his = { title: 'His' };
  await BW.store.put('documents', mine);
  await biz.during('A letter', () => BW.store.put('documents', his));
  await biz.load();
  assert.equal(biz.author('documents', old), ''); assert.equal(biz.author('documents', mine), 'you'); assert.equal(biz.author('documents', his), 'olaf');
  await biz.touched('documents', his); await biz.touched('documents', mine); await biz.load();
  assert.equal(biz.author('documents', his), 'both'); assert.equal(biz.author('documents', mine), 'you');
  assert.ok(!('madeBy' in his) && !('by' in his), 'the label is kept beside the record');
});

test('the week\'s three actions come only from a note Olaf saved, for seven days', async () => {
  const { BW } = await busywork(['shared/schema.js', 'shared/business.js']), { biz } = BW, day = (n) => BW.addDays(BW.today(), n);
  const note = (date) => report(`output/this-week-${date}.md`, `---\ndate: ${date}\ngoal: Three new clients\n---\n# The week\n\n## Top three this week\n\n1. **Ask for reviews.** Buyers look there first (output/growth-analysis.md)\n2. Review the pitch. It is ready (output/pitch.md)\n3. **Use the stripe.** People know it.\n4. A fourth thing\n`);
  const growth = report('output/growth-analysis.md', '# Growth analysis\n\nWords enough for a summary here.');
  const w = biz.week(biz.reports([note(day(-2)), growth]));
  assert.equal(w.goal, 'Three new clients');
  assert.deepEqual(plain(w.items.map((x) => [x.title, x.why, x.from ? x.from.title : ''])), [['Ask for reviews', 'Buyers look there first', 'Growth analysis'], ['Review the pitch', 'It is ready', ''], ['Use the stripe', 'People know it.', '']]);
  assert.ok(w.items.every((x) => x.x), 'each can be answered');
  assert.equal(biz.week(biz.reports([note(day(-8)), growth])), null, 'an old note is not this week');
  assert.equal(biz.week(biz.reports([growth])), null, 'nothing is made up');
});

test('the activity page only shows what is in the folder, and nothing twice', async () => {
  const { BW } = await busywork(['shared/schema.js', 'shared/business.js']), { biz } = BW, today = BW.today();
  const none = await biz.activity();
  assert.deepEqual(plain([none.planned.length, none.doing.length, none.done.length]), [0, 0, 0]);
  await BW.store.put('olaf-files', report('output/growth-analysis.md', `---\ndate: ${today}\n---\n# Growth analysis\n\nWords enough for a summary here.`));
  const files = { 'Claude/bot-log': { [`${today}.md`]: '- 09:05 [saved] growth-analysis.md\n- 09:30 [note] Read your website\nnot a line' }, 'Claude/done': { [`${today} plan.json`]: JSON.stringify({ answer: 'no', title: 'A new step' }) } };
  BW.store.listFiles = async (d) => Object.keys(files[d] || {});
  BW.store.readFile = async (p) => { const at = p.lastIndexOf('/'), x = (files[p.slice(0, at)] || {})[p.slice(at + 1)]; return x == null ? null : { text: async () => x }; };
  const { done } = await biz.activity();
  assert.deepEqual(plain(done.map((e) => e.title).sort()), ['A new step', 'Growth analysis', 'Read your website']);
  assert.equal(done.find((e) => e.title === 'Growth analysis').time, '09:05');
  assert.equal(done.find((e) => e.title === 'A new step').status, 'declined');
});

test('a task: where it came from, and approving it leaves the task alone', async () => {
  const { BW } = await busywork(['shared/schema.js', 'shared/business.js']), { biz } = BW;
  const x = await BW.store.put('tasks', { title: 'Ask for reviews', status: 'todo', by: 'olaf', notes: 'From the report “Growth analysis” (output/growth-analysis.md)' }).then(() => BW.store.all('tasks')).then((l) => l[0]);
  await biz.load();
  assert.equal(biz.cameFrom('tasks', x).text, 'Growth analysis'); assert.equal(biz.taskStatus(x), 'draft');
  await biz.approveTask(x);
  assert.equal(biz.taskStatus(x), 'approved'); assert.equal((await BW.store.all('tasks'))[0].status, 'todo');
});

test('the assistant\'s plan: the newest file counts, any column order, a missed run shows', async () => {
  const { BW, biz } = await (async () => { const BW = await start(); return { BW, biz: BW.biz }; })();
  const day = (n) => BW.addDays(BW.today(), n);
  const text = `assistant: Grok Bot\ntime zone: Europe/Madrid\nupdated: ${day(0)} 08:04\n\n| Routine | Next run | Last run | Last result | Produced | Schedule |\n|---|---|---|---|---|---|\n| Inbox | ${day(1)} 09:00 | ${day(0)} 08:02 | Done \\| two replies | files/output/inbox.md | Daily |\n| Research | ${day(-3)} 10:00 | - | - | - | Monday |\n`;
  const p = biz.plan([{ path: `output/assistant-plan-${day(-1)}-2300.md`, content: '# old' }, { path: `output/assistant-plan-${day(0)}-0804.md`, content: text }, { path: 'output/growth.md', content: text }]);
  assert.equal(p.path, `output/assistant-plan-${day(0)}-0804.md`); assert.equal(p.assistant, 'Grok Bot'); assert.equal(p.zone, 'Europe/Madrid');
  assert.equal(p.rows.length, 2);
  assert.equal(p.rows[0].nextAt, `${day(1)} 09:00`); assert.equal(p.rows[0].result, 'Done | two replies'); assert.deepEqual(plain(p.rows[0].made), ['output/inbox.md']); assert.equal(p.rows[0].missed, false);
  assert.equal(p.rows[1].missed, true); assert.equal(p.rows[1].last, '');
  assert.equal(p.text, text, 'the text is never changed');
  assert.equal(biz.plan([]), null);
  assert.deepEqual(plain(biz.plan([{ path: `output/assistant-plan-${day(0)}.md`, content: 'No table today.' }]).rows), []);
});

test('renewals within two weeks and low stock ask once', async () => {
  const BW = await start(), { biz } = BW, day = (n) => BW.addDays(BW.today(), n);
  const sub = (id, n, more) => Object.assign({ id, name: id, amount: 10, cycle: 'year', nextDate: day(n), status: 'active' }, more);
  assert.deepEqual(plain(biz.renewals([sub('far', 15), sub('week', 7), sub('soon', 1), sub('gone', 2, { status: 'cancelled' })]).map((x) => x.id)), ['soon', 'week']);
  assert.equal(biz.nextRenewal(sub('past', -1, { cycle: 'month' })) >= BW.today(), true);
  assert.deepEqual(plain(biz.lowStock([{ id: 'a', qty: 5, min: 5 }, { id: 'b', qty: 6, min: 5 }, { id: 'c', qty: 0, min: 0 }]).map((x) => x.id)), ['a']);
  await BW.store.put('busy-review', { id: 'seen-sub-week-' + day(7), kind: 'seen', at: new Date().toISOString() }); await biz.load();
  assert.deepEqual(plain(biz.renewals([sub('week', 7)])), []);
});

test('no pause outside a folder', async () => {
  const { biz } = await start();
  assert.equal(biz.canPause(), false); assert.equal(await biz.paused(), false);
});
