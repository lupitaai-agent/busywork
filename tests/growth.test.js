// Busy Growth (shared/growth.js): bookmarks, search, files dropped into the library folder, skill
// evidence and gaps, learning hours and streaks, and the brag document. Plus the suite plumbing in core.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { busywork, plain, APP } = require('./harness.js');

async function growth() { const { BW } = await busywork(['shared/growth.js']); return BW; }

test('bookmarks from a browser export become links, tagged by the folders they sit in', async () => {
  const BW = await growth();
  const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1><TITLE>Bookmarks</TITLE><H1>Bookmarks</H1><DL><p>
    <DT><H3 PERSONAL_TOOLBAR_FOLDER="true">Bookmarks bar</H3>
    <DL><p>
      <DT><A HREF="https://example.com/sql" ADD_DATE="1">Learn SQL &amp; more</A>
      <DT><H3>Career</H3>
      <DL><p>
        <DT><H3>Interviews</H3>
        <DL><p><DT><A HREF="https://example.com/star">STAR method</A></DL><p>
        <DT><A HREF="https://example.com/cv">CV tips</A>
      </DL><p>
      <DT><A HREF="javascript:alert(1)">A bookmarklet</A>
    </DL><p>
  </DL><p>`;
  const links = plain(BW.growth.parseBookmarks(html));
  assert.deepEqual(links.map((l) => [l.title, l.url, l.tags]), [
    ['Learn SQL & more', 'https://example.com/sql', ''],
    ['STAR method', 'https://example.com/star', 'career, interviews'],
    ['CV tips', 'https://example.com/cv', 'career'],
  ]);
  assert.ok(links.every((l) => l.kind === 'link' && l.status === 'to-read'));
  assert.deepEqual(plain(BW.growth.parseBookmarks('not a bookmarks file')), []);
});

test('search needs every word, ranks title hits first, and shows why something matched', async () => {
  const BW = await growth();
  const items = [
    { id: 'a', title: 'Pricing models', notes: 'value based pricing for agencies' },
    { id: 'b', title: 'Negotiation', highlights: 'start with the range, not a number; pricing anchors' },
    { id: 'c', title: 'Agency pricing playbook', tags: 'pricing, agencies' },
    { id: 'd', title: 'Unrelated', text: 'nothing here' },
  ];
  assert.deepEqual(plain(BW.growth.search(items, 'pricing').map((x) => x.id)), ['c', 'a', 'b']);
  assert.deepEqual(plain(BW.growth.search(items, 'pricing agencies').map((x) => x.id)), ['c', 'a']);
  assert.equal(BW.growth.search(items, '').length, 4);
  assert.match(BW.growth.snippet(items[1], 'anchors'), /pricing anchors/);
});

test('files dropped into library/ outside Busy get a record once; names never overwrite', async () => {
  const BW = await growth();
  const known = [{ kind: 'file', path: 'library/Report.pdf' }];
  const fresh = plain(BW.growth.newFiles(known, ['report.PDF', 'notes.md', '.DS_Store', 'slides.pptx']));
  assert.deepEqual(fresh.map((f) => [f.title, f.path, f.kind]), [['notes', 'library/notes.md', 'file'], ['slides', 'library/slides.pptx', 'file']]);
  assert.equal(BW.growth.freeName('cv.pdf', ['CV.pdf', 'cv (2).pdf']), 'cv (3).pdf');
  assert.equal(BW.growth.freeName('new.txt', ['cv.pdf']), 'new.txt');
  assert.equal(BW.growth.textOf('a.html', '<style>x{}</style><h1>Hi&nbsp;there</h1><p>you</p>'), 'Hi there you');
  assert.ok(BW.growth.TEXT_FILES.test('notes.md') && !BW.growth.TEXT_FILES.test('book.pdf'));
});

test('a skill’s proof comes from wins, learning and the library; the biggest gaps come first', async () => {
  const BW = await growth();
  const data = { library: [{ id: 'l1', skillIds: ['sql'] }, { id: 'l2' }], learning: [{ id: 'c1', skillIds: ['sql', 'excel'] }], wins: [{ id: 'w1', skillIds: ['excel'] }] };
  const ev = BW.growth.evidence('sql', data);
  assert.deepEqual([ev.library.length, ev.learning.length, ev.wins.length], [1, 1, 0]);
  assert.equal(BW.growth.evidenceCount(BW.growth.evidence('excel', data)), 2);
  const skills = [{ id: 'a', name: 'Writing', level: 3, target: 4 }, { id: 'b', name: 'SQL', level: 1, target: 4 }, { id: 'c', name: 'Excel', level: 4, target: 4 }, { id: 'd', name: 'Design', level: '2', target: '' }];
  assert.deepEqual(plain(BW.growth.gaps(skills).map((s) => s.name)), ['SQL', 'Writing']);
});

test('learning time: this week from Monday, and weeks in a row with time logged', async () => {
  const BW = await growth();
  // 2026-10-28 is a Wednesday; its week runs Monday 26 October to Sunday 1 November.
  const learning = [{ sessions: [{ date: '2026-10-26', minutes: 30 }, { date: '2026-11-01', minutes: '45' }, { date: '2026-10-25', minutes: 60 }] },
    { sessions: [{ date: '2026-10-14', minutes: 20 }, { date: '2026-10-05', minutes: 10 }] }];
  assert.equal(BW.growth.weekStart('2026-10-28'), '2026-10-26');
  assert.equal(BW.growth.weekMinutes(learning, '2026-10-28'), 75);
  assert.equal(BW.growth.learningStreak(learning, '2026-10-28'), 4, 'this week, last week, the week before and the one before that');
  assert.equal(BW.growth.learningStreak([{ sessions: [{ date: '2026-10-21', minutes: 5 }] }], '2026-10-28'), 1, 'nothing yet this week still counts last week');
  assert.equal(BW.growth.learningStreak([], '2026-10-28'), 0);
  assert.equal(BW.growth.itemMinutes(learning[0]), 135);
  assert.equal(BW.growth.hours(75), '1.3 h');
});

test('the brag document lists one year of wins by month, with results, proof and skills', async () => {
  const BW = await growth();
  const skills = [{ id: 's1', name: 'SQL' }];
  const wins = [
    { date: '2026-03-02', title: 'Faster report', what: 'Rebuilt it in SQL.', result: '3 hours to 20 minutes', skillIds: ['s1'], proof: 'Email from Anna' },
    { date: '2026-01-15', title: 'First talk' },
    { date: '2025-12-01', title: 'Last year' },
  ];
  const md = BW.growth.bragDoc(wins, skills, 2026, 'Sam');
  assert.match(md, /^# Sam: wins in 2026/);
  assert.ok(md.indexOf('January 2026') < md.indexOf('March 2026'), 'oldest first');
  assert.match(md, /\*\*Result:\*\* 3 hours to 20 minutes/);
  assert.match(md, /\*\*Skills:\*\* SQL/);
  assert.match(md, /\*\*Proof:\*\* Email from Anna/);
  assert.doesNotMatch(md, /Last year/);
});

test('Growth is its own suite: its tools, its home page, its own pages', async () => {
  const { BW } = await busywork();
  const growthApps = BW.apps.filter((a) => a.suite === 'growth');
  assert.deepEqual(plain(growthApps.filter((a) => a.ready).map((a) => a.id)), ['library', 'learning', 'skills', 'wins', 'jobs', 'cv', 'stories', 'contacts', 'review']);
  assert.ok(BW.apps.filter((a) => a.suite === 'business').some((a) => a.id === 'invoices'));
  assert.ok(BW.apps.every((a) => BW.SUITES[a.suite]), 'every tool belongs to a known suite');
  assert.equal(BW.SUITES.growth.home, 'growth.html');
  assert.notEqual(BW.SUITES.growth.key, BW.SUITES.business.key, 'a growth folder is remembered apart from a business folder');
  for (const a of growthApps.filter((x) => x.ready)) {
    const page = fs.readFileSync(path.join(APP, 'apps', a.id, 'index.html'), 'utf8');
    assert.match(page, /data-suite="growth"/, `${a.id} says it belongs to Growth`);
    assert.match(page, /shared\/growth\.js/);
  }
  assert.match(fs.readFileSync(path.join(APP, 'growth.html'), 'utf8'), /data-suite="growth"[\s\S]*growth-home\.js/);
});

test('job ads: which of your skills they name, as whole words', async () => {
  const BW = await growth();
  const skills = [{ id: 'a', name: 'SQL' }, { id: 'b', name: 'Data analysis' }, { id: 'c', name: 'C++' }, { id: 'd', name: 'Design' }, { id: 'e', name: 'Excel' }];
  const ad = 'You know SQL and data-analysis, some C++; design-thinking is a plus. We use Excel/Sheets daily. No designer needed.';
  assert.deepEqual(plain(BW.growth.matchSkills(ad, skills).map((s) => s.name)), ['SQL', 'Data analysis', 'C++', 'Design', 'Excel']);
  assert.deepEqual(plain(BW.growth.matchSkills('We need a designer', skills)), [], '“designer” is not “design”');
  assert.deepEqual(plain(BW.growth.matchSkills('', skills)), []);
});

test('moving an application keeps its history, sets the follow-up a week after applying, and counts replies', async () => {
  const BW = await growth();
  let a = { company: 'Acme', status: 'saved' };
  a = BW.growth.moveTo(a, 'applied', '2026-10-26');
  assert.deepEqual([a.appliedAt, a.nextDate], ['2026-10-26', '2026-11-02']);
  assert.equal(BW.growth.followUpsDue([a], '2026-11-01').length, 0);
  assert.equal(BW.growth.followUpsDue([a], '2026-11-02').length, 1, 'due on the day');
  a = BW.growth.moveTo(a, 'interview', '2026-11-05');
  a = BW.growth.moveTo(a, 'rejected', '2026-11-20');
  assert.deepEqual(plain(a.history.map((h) => h.status)), ['applied', 'interview', 'rejected']);
  assert.equal(a.nextDate, '', 'nothing to follow up once it’s closed');
  assert.equal(BW.growth.stageOf(a), 'closed');
  assert.ok(a.reachedInterview, 'an interview stays an interview in the stats');
  const apps = [a, BW.growth.moveTo({ status: 'saved' }, 'applied', '2026-10-01'), { status: 'saved' }, BW.growth.moveTo({ status: 'applied' }, 'offer', '2026-10-30')];
  assert.deepEqual(plain(BW.growth.jobStats(apps)), { active: 2, sent: 3, interviews: 2, offers: 1, replyRate: 67 });
});

test('a CV version shows what it includes, newest job first, with highlights and skills in your order', async () => {
  const BW = await growth();
  const career = [
    { id: 'j1', type: 'job', title: 'Assistant', org: 'Shop', start: '2019-01', end: '2021-06', bullets: '- Opened the shop\n• Ran the till' },
    { id: 'j2', type: 'job', title: 'Coordinator', org: 'Bakery', start: '2021-07', current: 1, bullets: 'Weekly newsletter for 4,000 customers' },
    { id: 'e1', type: 'education', title: 'BSc Marketing', org: 'HU', start: '2015-09', end: '2019-06' },
    { id: 'x', type: 'job', title: 'Left out', start: '2010-01', end: '2011-01' },
  ];
  const cv = { headline: 'Marketer', include: ['j1', 'j2', 'e1'], skillIds: ['s2', 's1'], winIds: ['w1'], extras: 'Dutch (native)\nEnglish (fluent)' };
  const m = BW.growth.cvModel(cv, { career, skills: [{ id: 's1', name: 'SQL' }, { id: 's2', name: 'Writing' }], wins: [{ id: 'w1', title: 'Faster report', result: '3 h to 20 min' }],
    settings: { ownerName: 'Sam Jansen', email: 'sam@example.com', linkedin: 'linkedin.com/in/sam' } });
  assert.equal(m.name, 'Sam Jansen');
  assert.deepEqual(plain(m.work.map((w) => w.title)), ['Coordinator', 'Assistant']);
  assert.match(m.work[0].period, /2021 – now$/);
  assert.deepEqual(plain(m.work[1].bullets), ['Opened the shop', 'Ran the till']);
  assert.deepEqual(plain(m.education.map((x) => x.title)), ['BSc Marketing']);
  assert.deepEqual(plain(m.skills), ['Writing', 'SQL']);
  assert.deepEqual(plain(m.highlights), ['Faster report: 3 h to 20 min']);
  assert.deepEqual(plain(m.extras), ['Dutch (native)', 'English (fluent)']);
  assert.deepEqual(plain(m.contact), ['sam@example.com', 'linkedin.com/in/sam']);
  assert.equal(BW.growth.cvModel({}, { career }).work.length, 3, 'no choice yet means everything');
});

test('a cover letter draft uses the wins that prove the skills the ad asks for, and leaves room to write', async () => {
  const BW = await growth();
  const skills = [{ id: 's1', name: 'SQL' }, { id: 's2', name: 'Writing' }];
  const wins = [{ title: 'Faster report', result: '3 h to 20 min', skillIds: ['s1'], date: '2026-01-01' }, { title: 'Blog relaunch', skillIds: ['s2'], date: '2026-05-01' }];
  const letter = BW.growth.coverLetter({ company: 'Acme', role: 'Data analyst', contact: 'Anna', adText: 'Strong SQL needed' }, { settings: { ownerName: 'Sam', headline: 'A marketing coordinator' }, wins, skills });
  assert.match(letter, /^Dear Anna,/);
  assert.match(letter, /the Data analyst role at Acme/);
  assert.match(letter, /You’re looking for SQL\./, 'skill names keep their capitals');
  assert.match(letter, /currently a marketing coordinator/);
  assert.match(letter, /- Faster report: 3 h to 20 min\./);
  assert.doesNotMatch(letter, /Blog relaunch/, 'only the wins that match the ad');
  assert.match(letter, /\[One line on why this company/, 'a gap only you can fill');
  assert.match(letter, /Kind regards,\nSam$/);
});

test('interview stories: which questions they answer, and a win becomes a story to finish', async () => {
  const BW = await growth();
  const skills = [{ id: 'd', name: 'Data analysis' }];
  const stories = [
    { title: 'The broken newsletter', situation: 'The week the newsletter broke', action: 'I fixed the template', result: 'Sent on time' },
    { title: 'Weekly report', result: 'Saved 3 hours', skillIds: ['d'] },
    { title: 'Half a story' },
  ];
  const q = (s) => BW.growth.QUESTIONS.find((x) => x[0].startsWith(s))[0];
  assert.deepEqual(plain(BW.growth.storiesFor(q('Tell me about a time you used data'), stories, skills).map((s) => s.title)), ['Weekly report'], 'found through the skill’s name');
  const solved = plain(BW.growth.storiesFor(q('Tell me about a time you solved'), stories, skills).map((s) => s.title));
  assert.ok(solved.includes('The broken newsletter') && !solved.includes('Half a story'), '“I fixed…” answers a problem question');
  assert.equal(BW.growth.storiesFor(q('Tell me about yourself'), stories, skills).length, 2, 'open questions: any story with a result');
  const cov = BW.growth.coverage(stories, skills);
  assert.equal(cov.length, BW.growth.QUESTIONS.length);
  assert.ok(cov.some((c) => !c.stories.length), 'and the questions still without a story');
  const learned = [{ title: 'Learned SQL', action: 'I learned SQL in a week', result: 'Report done' }];
  assert.equal(BW.growth.storiesFor(q('Tell me about a mistake'), learned, skills).length, 0, 'learning something is not a story about a mistake');
  const s = plain(BW.growth.storyFromWin({ id: 'w1', title: 'Faster report', what: 'Rebuilt it in SQL', result: '3 h to 20 min', skillIds: ['d'] }));
  assert.deepEqual([s.title, s.situation, s.result, s.winId, s.skillIds], ['Faster report', 'Rebuilt it in SQL', '3 h to 20 min', 'w1', ['d']]);
});

test('contacts: when to catch up, logging a chat, and message starters', async () => {
  const BW = await growth();
  const G = BW.growth;
  assert.equal(G.nextContact({ lastContact: '2026-01-31', every: '1' }), '2026-02-28', 'a month after the last chat: the 31st lands on February\'s last day');
  assert.equal(G.nextContact({ lastContact: '2026-11-30', every: '3' }), '2027-02-28');
  assert.equal(G.nextContact({ lastContact: '2026-03-15', every: '12' }), '2027-03-15');
  assert.equal(G.nextContact({ lastContact: '2026-01-10', every: '3', nextDate: '2026-02-01' }), '2026-02-01', 'a set date wins');
  assert.equal(G.nextContact({ every: '3' }), '', 'no chat yet, no reminder');
  assert.equal(G.nextContact({ lastContact: '2026-01-10' }), '', 'no "keep in touch", no reminder');
  const people = [
    { id: 'a', name: 'Anna', lastContact: '2026-01-01', every: '3' },
    { id: 'b', name: 'Bram', nextDate: '2026-03-01' },
    { id: 'c', name: 'Cas', lastContact: '2026-03-20', every: '6' },
  ];
  assert.deepEqual(plain(G.catchUpDue(people, '2026-04-02').map((c) => c.id)), ['b', 'a'], 'oldest first, not yet due left out');
  const chatted = plain(G.logChat(people[1], '2026-03-05', '  Coffee, talked about Acme  '));
  assert.deepEqual([chatted.lastContact, chatted.nextDate, chatted.log], ['2026-03-05', '', [{ date: '2026-03-05', note: 'Coffee, talked about Acme' }]], 'the set date is done');
  const older = plain(G.logChat(Object.assign({ log: chatted.log }, chatted), '2026-02-01', 'earlier'));
  assert.equal(older.lastContact, '2026-03-05', 'logging an older chat keeps the newest date');
  assert.equal(older.log.length, 2);
  const m = G.message('referral', { name: 'Anna de Vries', org: 'Acme' }, { ownerName: 'Sam Jansen' });
  assert.ok(m.startsWith('Hi Anna,') && m.endsWith('Sam') && m.includes('[role]'), m);
  assert.ok(G.message('advice', { name: 'Bram' }, { targetRole: 'data analyst' }).includes('a role as data analyst'));
  for (const [k] of G.MESSAGES) assert.ok(G.message(k, { name: 'X' }).length > 20, k);
});

test('weekly review: the numbers of a week, the streak and when it is due', async () => {
  const BW = await growth();
  const G = BW.growth;
  const week = '2026-03-02'; // a Monday
  const s = plain(G.weekSummary({
    learning: [{ status: 'done', doneAt: '2026-03-04', sessions: [{ date: '2026-03-03', minutes: 40 }, { date: '2026-02-27', minutes: 99 }] }],
    wins: [{ date: '2026-03-08' }, { date: '2026-03-09' }],
    applications: [{ history: [{ status: 'saved', date: '2026-03-01' }, { status: 'applied', date: '2026-03-05' }] }, { history: [{ status: 'applied', date: '2026-02-20' }] }],
    library: [{ addedAt: '2026-03-02', readAt: '2026-03-06' }, { addedAt: '2026-01-01' }],
  }, week));
  assert.deepEqual(s, { minutes: 40, finished: 1, wins: 1, applied: 1, read: 1, saved: 1 });
  const reviews = [{ week: '2026-03-02' }, { week: '2026-02-23' }, { week: '2026-02-09' }];
  assert.equal(G.reviewStreak(reviews, '2026-03-06'), 2, 'this week and last');
  assert.equal(G.reviewStreak(reviews, '2026-03-10'), 2, 'not yet done this week still counts last week');
  assert.equal(G.reviewStreak(reviews, '2026-03-17'), 0);
  assert.equal(G.reviewDue([], '2026-03-05'), false, 'Thursday: not yet');
  assert.equal(G.reviewDue([], '2026-03-06'), true, 'Friday');
  assert.equal(G.reviewDue([], '2026-03-08'), true, 'Sunday');
  assert.equal(G.reviewDue(reviews, '2026-03-07'), false, 'done');
  assert.deepEqual(plain(G.lines('- Finish chapter 4\n\n2. Ask Anna\n• Rest')), ['Finish chapter 4', 'Ask Anna', 'Rest']);
});

test('LinkedIn: the data export becomes career, skills, certificates, profile and contacts, and twice adds nothing twice', async () => {
  const { BW } = await busywork(['shared/growth.js', 'shared/linkedin.js']);
  const L = BW.linkedin;
  const files = {
    'Basic_LinkedInDataExport_10-27-2026/Profile.csv': '﻿First Name,Last Name,Maiden Name,Address,Birth Date,Headline,Summary,Industry,Zip Code,Geo Location,Twitter Handles,Websites,Instant Messengers\nLena,Bakker,,,,"Team lead customer service, learning data analysis","I lead a team of 8.\nI love numbers, ""really"".",Retail,,"Utrecht, Netherlands",,,\n',
    'Positions.csv': 'Company Name,Title,Description,Location,Started On,Finished On\nFietsplan,Team lead customer service,"Lead a team of 8\n• Built the weekly report in SQL",Utrecht,Mar 2022,\nFietsplan,Customer service agent,,Utrecht,Sep 2019,Feb 2022\n',
    'Education.csv': 'School Name,Start Date,End Date,Notes,Degree Name,Activities\nHogeschool Utrecht,2015,2019,,BA Communication,Student council\n',
    'Skills.csv': 'Name\nSQL\nExcel\nSQL\n',
    'Certifications.csv': 'Name,Url,Authority,Started On,Finished On,License Number\nGoogle Data Analytics,https://example.com/c,Coursera,Jun 2026,,\n',
    'Languages.csv': 'Name,Proficiency\nDutch,Native or bilingual proficiency\nEnglish,Full professional proficiency\n',
    'Connections.csv': 'Notes:\n"When exporting your connection data, you may notice that some of the email addresses are missing."\n\nFirst Name,Last Name,URL,Email Address,Company,Position,Connected On\nAnna,de Vries,https://www.linkedin.com/in/anna,,Greenline,Head of data,12 Oct 2023\n',
  };
  const p = plain(L.parse(files));
  assert.equal(p.found, true);
  assert.equal(p.profile.name, 'Lena Bakker');
  assert.equal(p.profile.about, 'I lead a team of 8.\nI love numbers, "really".', 'quotes and new lines inside a cell');
  assert.deepEqual(p.jobs.map((j) => [j.title, j.start, j.end, j.current]), [['Team lead customer service', '2022-03', '', true], ['Customer service agent', '2019-09', '2022-02', false]]);
  assert.equal(p.jobs[0].bullets, 'Lead a team of 8\nBuilt the weekly report in SQL');
  assert.deepEqual([p.education[0].title, p.education[0].org, p.education[0].start, p.education[0].end], ['BA Communication', 'Hogeschool Utrecht', '2015', '2019']);
  assert.deepEqual(p.skills, ['SQL', 'Excel'], 'duplicates dropped');
  assert.deepEqual([p.certificates[0].title, p.certificates[0].provider, p.certificates[0].doneAt], ['Google Data Analytics', 'Coursera', '2026-06-01']);
  assert.deepEqual(p.languages, ['Dutch (Native or bilingual proficiency)', 'English (Full professional proficiency)']);
  assert.deepEqual(p.connections.map((c) => [c.name, c.org, c.role, c.connectedOn]), [['Anna de Vries', 'Greenline', 'Head of data', '2023-10-12']], 'the notes above the header are skipped');
  const again = plain(L.plan(p, { career: p.jobs.slice(0, 1), skills: [{ name: 'sql' }], learning: [], contacts: [{ name: 'Anna de Vries', org: 'Greenline' }] }));
  assert.deepEqual([again.career.length, again.skills, again.certificates.length, again.connections.length], [2, ['Excel'], 1, 0]);
  assert.equal(L.plan(p, { contacts: [{ name: 'anna de vries', org: 'Fietsplan' }] }).connections.length, 0, 'a person you have is not added again, whatever their company');
  assert.equal(L.parse({ 'notes.txt': 'hello' }).found, false);
  assert.equal(BW.growth.period({ start: '2015', end: '2019' }), '2015 – 2019', 'a year alone is shown as a year');
});

test('LinkedIn: copy-ready sections and a checklist from the person\'s own data', async () => {
  const { BW } = await busywork(['shared/growth.js', 'shared/linkedin.js']);
  const L = BW.linkedin;
  const career = [{ id: 'j1', type: 'job', title: 'Team lead', org: 'Fietsplan', start: '2022-03', current: true, bullets: 'Lead a team of 8\nCut the report from 3 hours to 20 minutes' }, { id: 'e1', type: 'education', title: 'BA', org: 'HU', start: '2015' }];
  const skills = [{ name: 'Excel', level: 4 }, { name: 'SQL', level: 2 }];
  const sec = plain(L.sections({ settings: { headline: 'Team lead' }, career, skills, wins: [] }));
  assert.deepEqual(sec.positions.map((x) => x.text), ['• Lead a team of 8\n• Cut the report from 3 hours to 20 minutes'], 'jobs only, as bullets');
  assert.deepEqual(sec.skills, ['Excel', 'SQL'], 'strongest first');
  const list = plain(L.checklist(sec, { targetRole: 'data analyst' }));
  const ok = (start) => list.find((i) => i.text.startsWith(start)).ok;
  assert.equal(ok('A headline that says'), false, 'a bare job title is not enough');
  assert.equal(ok('At least one result with a number'), true);
  assert.equal(ok('At least five skills'), false);
  assert.equal(ok('Your profile mentions the role'), false);
});

test('job ads: a pasted ad fills in the job, and the words the CV misses are listed', async () => {
  const BW = await growth();
  const G = BW.growth;
  const ad = 'Data Analyst - Greenline\nLocation: Utrecht, hybrid\nSalary: €3,800 - €4,600 per month\n\nJoin Greenline as a data analyst. You build dashboards in Power BI, write SQL, and explain data to stakeholders. Power BI experience is a must. Stakeholder management and Power BI dashboards.\nhttps://jobs.example.com/123.';
  const p = plain(G.parseAd(ad));
  assert.deepEqual([p.role, p.company, p.location, p.salary, p.url], ['Data Analyst', 'Greenline', 'Utrecht, hybrid', '€3,800 - €4,600 per month', 'https://jobs.example.com/123']);
  const kw = plain(G.adKeywords(ad));
  assert.ok(kw.includes('power bi'), kw.join(', '));
  assert.ok(!kw.includes('the') && !kw.includes('you'), 'no filler words');
  const missing = plain(G.missingKeywords(ad, 'Built dashboards in Excel and SQL for stakeholders'));
  assert.ok(missing.includes('power bi') && !missing.includes('sql'), missing.join(', '));
});

test('CV check, people you know at a company, and one Library item a day', async () => {
  const BW = await growth();
  const G = BW.growth;
  const m = { contact: ['lena@example.com'], headline: '', summary: '', highlights: ['We improved the process'], skills: ['SQL'], extras: [],
    work: [{ title: 'Team lead', period: 'Mar 2022 – now', bullets: ['I led a team', 'Cut report time from 3 hours to 20 minutes'] }], education: [] };
  const c = plain(G.cvCheck(m));
  const st = (start) => c.find((i) => i.text.startsWith(start)).ok;
  assert.equal(st('Your email'), true); assert.equal(st('A second way'), false); assert.equal(st('A headline'), false);
  assert.equal(st('Lines about what you did, not'), false); assert.equal(st('Lines start with'), false); assert.equal(st('At least a third'), true);
  const people = [{ name: 'Anna', org: 'Greenline B.V.' }, { name: 'Bram', org: 'Green' }, { name: 'Cas', org: '' }];
  assert.deepEqual(plain(G.peopleAt('Greenline', people).map((x) => x.name)), ['Anna']);
  assert.deepEqual(plain(G.peopleAt('', people)), []);
  const lib = [{ id: 'a', notes: 'Start with the range, not a number, when you negotiate.' }, { id: 'b', notes: 'short' }, { id: 'c', highlights: 'Bar charts compare; lines show time.' }];
  const one = G.dailyPick(lib, '2026-10-27');
  assert.ok(one && ['a', 'c'].includes(one.item.id));
  assert.equal(G.dailyPick(lib, '2026-10-27').item.id, one.item.id, 'the same all day');
  assert.equal(G.dailyPick([], '2026-10-27'), null);
});

test('missing words: plurals and verb forms count as used; company, place and filler are left out', async () => {
  const BW = await growth();
  const ad = 'Junior Data Analyst at Acme. Location: Amsterdam, hybrid. You will build Power BI dashboards, write SQL, and work with stakeholders. Data modelling is a plus.';
  const cv = 'Built the dashboard the team uses. Stakeholder management. SQL. Data analysis.';
  const m = plain(BW.growth.missingKeywords(ad, cv, 12, ['Acme', 'Amsterdam, hybrid']));
  assert.ok(m.includes('power bi') && m.some((k) => k.includes('modelling')), m.join(', '));
  for (const gone of ['acme', 'amsterdam', 'dashboards', 'stakeholders', 'write', 'build', 'hybrid', 'sql']) assert.ok(!m.some((k) => k.split(' ').includes(gone)), `${gone} in ${m.join(', ')}`);
});

test('weeks and catch-ups are counted in the calendar\'s own days, also far east of Greenwich', async () => {
  const tz = process.env.TZ;
  process.env.TZ = 'Pacific/Auckland'; // 13 hours ahead in December: noon there is still the day before in London
  try {
    const BW = await growth(), G = BW.growth;
    assert.equal(G.weekStart('2026-12-07'), '2026-12-07', 'a Monday is its own week\'s start');
    assert.equal(G.weekStart('2026-12-13'), '2026-12-07', 'Sunday belongs to the week that began on Monday');
    assert.equal(G.nextContact({ lastContact: '2026-12-07', every: '3' }), '2027-03-07');
    assert.equal(G.reviewDue([{ week: '2026-12-07' }], '2026-12-11'), false, 'a review saved for this week is found again');
    assert.equal(G.weekMinutes([{ sessions: [{ date: '2026-12-07', minutes: 30 }, { date: '2026-12-06', minutes: 60 }] }], '2026-12-09'), 30);
  } finally { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; }
});

test('a career entry shows its period from a month, a year or a full date, and never "Invalid Date"', async () => {
  const BW = await growth(), G = BW.growth;
  assert.match(G.period({ start: '2020-01', end: '2022-06' }), /2020.*2022/);
  assert.equal(G.period({ start: '2019', end: '2021' }), '2019 – 2021');
  assert.match(G.period({ start: '2020-01-15', current: true }), /^\S+ 2020 – /);
  assert.doesNotMatch(G.period({ start: '2020-01-15', end: 'spring 2021' }), /Invalid/);
  assert.equal(G.period({ start: '2020-13' }), '2020');
});

// The same reading as for Busy Home (tests/house.test.js): a helper that is called and does not exist stops a page.
test('the Growth pages and tools call no function that does not exist', () => {
  const KNOWN = new Set(('if for while switch catch return typeof function await async new delete void in of do else try throw case super '
    + 'String Number Boolean Array Object Promise Math JSON Date RegExp Set Map Error Blob File FileReader URL Intl Symbol parseInt parseFloat isFinite isNaN '
    + 'setTimeout clearTimeout setInterval clearInterval requestAnimationFrame matchMedia addEventListener removeEventListener encodeURIComponent decodeURIComponent '
    + 'structuredClone DOMException AbortController MutationObserver URLSearchParams getComputedStyle scrollTo scrollBy '
    + 'Uint8Array var repeat minmax mix').split(' ')); // the last three are CSS, inside style="..."
  const names = (text) => [...text.matchAll(/[A-Za-z_$][\w$]*/g)].map((m) => m[0]);
  const files = ['growth-home.js', 'part-growth.js', 'shared/linkedin.js'].concat(['library', 'learning', 'skills', 'wins', 'jobs', 'cv', 'stories', 'contacts', 'review'].map((a) => `apps/${a}/app.js`));
  for (const f of files) {
    const src = fs.readFileSync(path.join(APP, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
    const declared = new Set();
    for (const m of src.matchAll(/\b(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/g)) declared.add(m[1]);
    for (const m of src.matchAll(/\b(?:const|let|var)\s+(\{[^=]*?\}|\[[^=]*?\])\s*=/g)) names(m[1]).forEach((n) => declared.add(n));
    for (const m of src.matchAll(/(?:const|let|var)\s+[^;]*?;/g)) for (const n of m[0].matchAll(/,\s*([A-Za-z_$][\w$]*)\s*=/g)) declared.add(n[1]);
    for (const m of src.matchAll(/\(([^()]*)\)\s*=>/g)) names(m[1]).forEach((n) => declared.add(n));
    for (const m of src.matchAll(/\b([A-Za-z_$][\w$]*)\s*=>/g)) declared.add(m[1]);
    for (const m of src.matchAll(/function\s*[\w$]*\s*\(([^)]*)\)/g)) names(m[1]).forEach((n) => declared.add(n));
    const unknown = [...new Set([...src.matchAll(/(^|[^.\w$'"`’])([A-Za-z_$][\w$]*)\(/g)].map((m) => m[2]).filter((n) => !declared.has(n) && !KNOWN.has(n)))];
    assert.deepEqual(unknown, [], `${f} calls ${unknown.join(', ')}`);
  }
});
