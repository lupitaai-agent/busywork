/* Busy Growth: the logic the growth tools share, kept apart from the screens so it can be tested.
   Library search and imports, skill evidence, learning hours, the brag document, and picking up
   files someone dropped into the library/ folder outside Busy. */
(function () {
  'use strict';
  const BW = (window.BW = window.BW || {});
  const G = (BW.growth = {});

  G.LEVELS = ['Aware', 'Learning', 'Can do it', 'Strong', 'Expert']; // level 1 to 5
  // What each level looks like in practice, so a self-rating is honest.
  G.LEVEL_HELP = [
    'You know what it is and why it matters, but haven’t done it yet.',
    'You’ve done it with help or by following steps, and you’re practising.',
    'You do it on your own in normal situations, and the result is good.',
    'You handle the hard cases, others ask you for help, and you have results to show.',
    'You teach it, set the standard, and people know you for it.',
  ];
  G.KINDS = { link: ['🔗', 'Link'], note: ['📝', 'Note'], file: ['📎', 'File'] };
  G.LEARN_KINDS = [['course', '🎓 Course'], ['book', '📖 Book'], ['video', '🎬 Video'], ['project', '🛠️ Project'], ['certificate', '📜 Certificate'], ['other', '✨ Other']];
  G.LEARN_STATUS = [['planned', 'Planned'], ['doing', 'Doing'], ['done', 'Done'], ['dropped', 'Dropped']];

  // Tags are typed as "design, ai research"; kept as text, read as a clean list.
  G.tags = (s) => [...new Set(String(s || '').split(/[,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
  G.skillIds = (x) => (Array.isArray(x && x.skillIds) ? x.skillIds : []);

  // Files Busy can read as text (for search and, later, for Ivy). PDFs and others are kept and opened as they are.
  G.TEXT_FILES = /\.(md|markdown|txt|text|csv|html?|json)$/i;
  G.fileKind = (name) => {
    const ext = (String(name).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
    if (ext === 'pdf') return '📕';
    if (/^(png|jpe?g|gif|webp|svg|heic)$/.test(ext)) return '🖼️';
    if (/^(docx?|odt|rtf|pages)$/.test(ext)) return '📄';
    if (/^(xlsx?|ods|csv|numbers)$/.test(ext)) return '📊';
    if (/^(pptx?|odp|key)$/.test(ext)) return '📽️';
    if (/^(md|markdown|txt|text)$/.test(ext)) return '📝';
    return '📎';
  };
  // Readable text from a file's contents: HTML loses its tags, everything is cut to a sensible size.
  G.textOf = (name, raw, max = 20000) => {
    let s = String(raw || '');
    if (/\.html?$/i.test(name)) s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
    return s.replace(/\s+/g, ' ').trim().slice(0, max);
  };

  // A name for a new file in library/ that doesn't overwrite one already there: "notes (2).pdf".
  G.freeName = (name, taken) => {
    const used = new Set((taken || []).map((x) => x.toLowerCase()));
    const clean = (BW.fileSafe ? BW.fileSafe(name) : String(name)) || 'file';
    if (!used.has(clean.toLowerCase())) return clean;
    const m = clean.match(/^(.*?)(\.[^.]+)?$/);
    for (let n = 2; ; n++) { const c = `${m[1]} (${n})${m[2] || ''}`; if (!used.has(c.toLowerCase())) return c; }
  };

  // Files in library/ that have no record yet (dropped in through Finder or Explorer), as new records.
  G.newFiles = (items, names) => {
    const known = new Set(items.filter((x) => x.path).map((x) => x.path.toLowerCase()));
    return names.filter((n) => !n.startsWith('.') && !known.has(('library/' + n).toLowerCase()))
      .map((n) => ({ kind: 'file', title: n.replace(/\.[^.]+$/, ''), path: 'library/' + n, fileName: n, status: 'to-read', tags: '', addedAt: (BW.today ? BW.today() : '') }));
  };

  // Bookmarks exported from Chrome, Edge, Firefox or Safari (the "Netscape bookmark file" every browser
  // writes). The folders a link sits in become its tags; the browser's own top folders don't.
  const ROOT_FOLDER = /^(bookmarks( bar| menu| toolbar)?|favorites|favourites|other bookmarks|mobile bookmarks)$/i;
  const unhtml = (s) => String(s).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
  G.parseBookmarks = (html) => {
    const out = [], stack = [];
    const tokens = /<DT><H3[^>]*>([\s\S]*?)<\/H3>|<DL>|<\/DL>|<DT><A\s+([^>]*)>([\s\S]*?)<\/A>/gi;
    let t, folder = null;
    while ((t = tokens.exec(String(html || '')))) {
      if (t[1] != null) { folder = unhtml(t[1]); continue; }
      const tag = t[0].toUpperCase();
      if (tag === '<DL>') { stack.push(folder); folder = null; continue; }
      if (tag === '</DL>') { stack.pop(); continue; }
      const href = (t[2].match(/HREF="([^"]*)"/i) || [])[1];
      if (!href || !/^https?:/i.test(href)) continue;
      const tags = stack.filter((f) => f && !ROOT_FOLDER.test(f)).join(', ').toLowerCase();
      out.push({ kind: 'link', url: unhtml(href), title: unhtml(t[3]) || unhtml(href), tags, status: 'to-read' });
    }
    return out;
  };

  // Search the Library: every word must appear somewhere; a hit in the title counts most.
  G.search = (items, q) => {
    const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return items.slice();
    const scored = [];
    for (const it of items) {
      const title = String(it.title || '').toLowerCase();
      const hay = [title, it.url, it.tags, it.notes, it.highlights, it.text, it.fileName].join(' ').toLowerCase();
      if (!words.every((w) => hay.includes(w))) continue;
      const score = words.reduce((s, w) => s + (title.includes(w) ? 3 : 0) + (String(it.tags || '').toLowerCase().includes(w) ? 2 : 0) + 1, 0);
      scored.push([score, it]);
    }
    return scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  };
  // A few words around the first match, for showing why something was found.
  G.snippet = (it, q, len = 140) => {
    const w = String(q || '').toLowerCase().split(/\s+/).filter(Boolean)[0];
    const src = [it.highlights, it.notes, it.text].filter(Boolean).join(' · ');
    if (!w || !src) return src.slice(0, len);
    const at = src.toLowerCase().indexOf(w);
    if (at < 0) return src.slice(0, len);
    let from = Math.max(0, at - 40);
    if (from) { const sp = src.lastIndexOf(' ', from); from = sp > 0 ? sp + 1 : 0; } // start at a whole word
    return (from ? '…' : '') + src.slice(from, from + len) + (from + len < src.length ? '…' : '');
  };

  // The proof behind a skill: what you saved, learned and achieved that names it.
  G.evidence = (skillId, { library = [], learning = [], wins = [] }) => {
    const has = (x) => G.skillIds(x).includes(skillId);
    return { library: library.filter(has), learning: learning.filter(has), wins: wins.filter(has) };
  };
  G.evidenceCount = (ev) => ev.library.length + ev.learning.length + ev.wins.length;
  // Biggest gaps first: how far the skill is from where you want it.
  G.gaps = (skills) => skills.filter((s) => BW.num(s.target) > BW.num(s.level))
    .sort((a, b) => (BW.num(b.target) - BW.num(b.level)) - (BW.num(a.target) - BW.num(a.level)) || String(a.name).localeCompare(String(b.name)));

  // Learning time. Sessions are { date, minutes } on each learning item.
  // The Monday of a day's week, in the calendar's own days: toISOString() is the day in London, which east of
  // Greenwich by 13 hours or more (New Zealand in summer) is the day before.
  const mondayOf = (iso) => BW.addDays(iso, -((new Date(iso + 'T12:00:00').getDay() + 6) % 7));
  G.weekStart = mondayOf;
  G.minutesBetween = (learning, from, to) => learning.reduce((sum, x) => sum + (Array.isArray(x.sessions) ? x.sessions : [])
    .filter((s) => s.date >= from && s.date <= to).reduce((a, s) => a + BW.num(s.minutes), 0), 0);
  G.weekMinutes = (learning, today) => { const from = mondayOf(today); return G.minutesBetween(learning, from, BW.addDays(from, 6)); };
  G.itemMinutes = (x) => (Array.isArray(x.sessions) ? x.sessions : []).reduce((a, s) => a + BW.num(s.minutes), 0);
  // Weeks in a row (counting back from this week or last week) with any learning logged.
  G.learningStreak = (learning, today) => {
    let week = mondayOf(today), n = 0;
    if (!G.minutesBetween(learning, week, BW.addDays(week, 6))) week = BW.addDays(week, -7);
    while (G.minutesBetween(learning, week, BW.addDays(week, 6)) > 0) { n++; week = BW.addDays(week, -7); }
    return n;
  };
  G.hours = (min) => { const h = min / 60; return (Math.round(h * 10) / 10).toLocaleString(BW.locale()) + ' h'; };

  // What Busy Growth writes for you to edit (a letter, a message, the wins of a year) in Japanese and Korean: whole texts,
  // because their word order differs. The other languages start from the English below.
  const asia = () => (window.BusyLang === 'ja' || window.BusyLang === 'ko' ? window.BusyLang : '');
  const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3]/;

  // The brag document: a year of wins in Markdown, grouped by month, with the skills each one proves.
  // For a performance review, a raise conversation or the next CV.
  G.bragDoc = (wins, skills, year, name) => {
    const skillName = Object.fromEntries(skills.map((s) => [s.id, s.name]));
    const mine = wins.filter((w) => String(w.date || '').startsWith(String(year))).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const T = { ja: ['の実績', '件の実績（Busy Growthの記録から）', '実績', '結果：', 'スキル：', '証拠：'], ko: [' 성과', '건의 성과 (Busy Growth 기록)', '성과', '결과:', '역량:', '증거:'] }[asia()];
    const lines = [T ? `# ${name ? name + (asia() === 'ja' ? '：' : ': ') : ''}${year}${asia() === 'ja' ? '年' : '년'}${T[0]}` : `# ${name ? name + ': ' : ''}wins in ${year}`, '', T ? `${mine.length}${T[1]}` : `${mine.length} win${mine.length === 1 ? '' : 's'}, from the Busy Growth Wins Log.`, ''];
    let month = '';
    for (const w of mine) {
      const m = String(w.date).slice(0, 7);
      if (m !== month) { month = m; lines.push(`## ${new Date(m + '-15T12:00:00').toLocaleDateString(T ? BW.locale() : 'en-GB', { month: 'long', year: 'numeric' })}`, ''); }
      lines.push(`### ${w.title || (T ? T[2] : 'A win')}`);
      if (w.what) lines.push('', w.what);
      if (w.result) lines.push('', `**${T ? T[3] : 'Result:'}** ${w.result}`);
      const sk = G.skillIds(w).map((id) => skillName[id]).filter(Boolean);
      if (sk.length) lines.push('', `**${T ? T[4] : 'Skills:'}** ${sk.join(asia() === 'ja' ? '、' : ', ')}`);
      if (w.proof) lines.push('', `**${T ? T[5] : 'Proof:'}** ${w.proof}`);
      lines.push('');
    }
    return lines.join('\n');
  };

  // ---------- Job Tracker ----------
  G.STAGES = [['saved', '⭐ Saved'], ['applied', '📨 Applied'], ['interview', '🎤 Interview'], ['offer', '🎉 Offer'], ['closed', '📦 Closed']];
  G.CLOSED = [['accepted', '🥳 Accepted'], ['rejected', '🙅 Not this time'], ['withdrawn', '🚪 I withdrew'], ['no-answer', '👻 No answer']];
  G.stageOf = (a) => (G.CLOSED.some((c) => c[0] === a.status) ? 'closed' : G.STAGES.some((s) => s[0] === a.status) ? a.status : 'saved');
  const ACTIVE = ['applied', 'interview', 'offer'];
  // Which of your skills a job ad mentions (by name, as whole words), and which it doesn't.
  G.matchSkills = (ad, skills) => {
    const text = ' ' + String(ad || '').toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ') + ' ';
    return skills.filter((s) => { const n = String(s.name || '').toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim(); return n && text.includes(CJK.test(n) ? n : ' ' + n + ' ') || n && CJK.test(text) && !CJK.test(n) && new RegExp('(^|[^a-z0-9])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])').test(text); });
  };
  G.followUpsDue = (apps, today) => apps.filter((a) => ACTIVE.includes(a.status) && a.nextDate && a.nextDate <= today)
    .sort((a, b) => String(a.nextDate).localeCompare(String(b.nextDate)));
  // How the search is going: applications sent, how many got a reply (an interview, an offer or a no).
  G.jobStats = (apps) => {
    const sent = apps.filter((a) => a.status !== 'saved' && a.status !== 'withdrawn');
    const replied = sent.filter((a) => ['interview', 'offer', 'accepted', 'rejected'].includes(a.status) || a.heardBack);
    return { active: apps.filter((a) => ACTIVE.includes(a.status)).length, sent: sent.length, interviews: apps.filter((a) => a.reachedInterview || ['interview', 'offer', 'accepted'].includes(a.status)).length,
      offers: apps.filter((a) => ['offer', 'accepted'].includes(a.status)).length, replyRate: sent.length ? Math.round(replied.length / sent.length * 100) : 0 };
  };
  // Moving an application: keeps a small history, sets the next follow-up, remembers it reached an interview.
  G.moveTo = (a, status, today) => {
    const r = Object.assign({}, a, { status });
    r.history = (Array.isArray(a.history) ? a.history : []).concat([{ date: today, status }]);
    if (status === 'applied') { r.appliedAt = r.appliedAt || today; r.nextDate = BW.addDays(today, 7); r.nextStep = r.nextStep || 'Follow up if you haven’t heard back'; }
    if (status === 'interview') { r.reachedInterview = true; r.heardBack = true; r.nextStep = 'Prepare: stories for the skills they ask for'; }
    if (status === 'offer') r.heardBack = true;
    if (G.CLOSED.some((c) => c[0] === status)) { r.closedAt = today; r.nextDate = ''; if (status === 'rejected' || status === 'accepted') r.heardBack = true; }
    return r;
  };

  // ---------- CV Builder ----------
  G.CAREER_TYPES = [['job', '💼 Job'], ['education', '🎓 Education'], ['project', '🛠️ Project'], ['volunteer', '🤝 Volunteering']];
  const ym = (s) => String(s || '');
  // Newest first; what you're still doing on top.
  G.careerSort = (list) => list.slice().sort((a, b) => (b.current ? 1 : 0) - (a.current ? 1 : 0) || ym(b.end || b.start).localeCompare(ym(a.end || a.start)) || ym(b.start).localeCompare(ym(a.start)));
  G.period = (e) => {
    // A month (2020-01), or only a year (2019) when that is all that is known.
    // Anything else (a full date from a file made elsewhere) is read by its year and month; what is no date shows as it is.
    const f = (v) => { const m = /^(\d{4})(?:-(\d\d))?/.exec(String(v || '')); return !v ? '' : !m ? String(v) : !m[2] || +m[2] < 1 || +m[2] > 12 ? m[1] : new Date(`${m[1]}-${m[2]}-15T12:00:00`).toLocaleDateString(BW.locale(), { month: 'short', year: 'numeric' }); };
    return [f(e.start), e.current ? BW.t('now') : f(e.end)].filter(Boolean).join(' – ');
  };
  const lines = (s) => String(s || '').split('\n').map((x) => x.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
  // Everything a CV version shows, in order, ready to draw on screen or in a PDF.
  G.cvModel = (cv, { career = [], skills = [], wins = [], settings = {} }) => {
    const pick = (ids, list) => (Array.isArray(ids) ? ids : []).map((id) => list.find((x) => x.id === id)).filter(Boolean);
    const chosen = Array.isArray(cv.include) ? career.filter((e) => cv.include.includes(e.id)) : career;
    return {
      name: settings.ownerName || '', headline: cv.headline || settings.headline || '',
      contact: [settings.email, settings.phone, settings.linkedin, settings.city].filter(Boolean),
      summary: cv.summary || '',
      work: G.careerSort(chosen.filter((e) => e.type !== 'education')).map((e) => ({ title: e.title, org: e.org, place: e.place, period: G.period(e), bullets: lines(e.bullets) })),
      education: G.careerSort(chosen.filter((e) => e.type === 'education')).map((e) => ({ title: e.title, org: e.org, place: e.place, period: G.period(e), bullets: lines(e.bullets) })),
      highlights: pick(cv.winIds, wins).map((w) => (w.result ? `${w.title}: ${w.result}` : w.title)),
      skills: pick(cv.skillIds, skills).map((s) => s.name),
      extras: lines(cv.extras),
    };
  };
  const andList = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a.join(''));
  // A first draft of a cover letter, from the job and your own wins. Meant to be rewritten, never sent as is.
  G.coverLetter = (app, { settings = {}, wins = [], skills = [] }) => {
    const matched = G.matchSkills(app.adText, skills);
    const proof = wins.filter((w) => G.skillIds(w).some((id) => matched.some((s) => s.id === id))).slice(0, 2);
    const best = proof.length ? proof : wins.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 2);
    if (asia() === 'ja') {
      return [`${app.company || '[会社名]'}`, app.contact ? `${app.contact.replace(/様$/, '')} 様` : '採用ご担当者様', '', `${settings.ownerName || '[お名前]'}と申します。${app.role ? `このたび、「${app.role}」の求人に応募いたします。` : 'このたび、貴社の求人に応募いたします。'}${settings.headline ? `（現在：${settings.headline}）` : ''}`, '[この会社を選んだ理由を、自分の言葉で一行。]', '',
        matched.length ? `求人で挙げられている「${matched.slice(0, 3).map((s) => s.name).join('」「')}」について、私の実績をご紹介します。` : '私の実績をご紹介します。', ...best.map((w) => `・${w.title}${w.result ? `（${w.result}）` : ''}`), '',
        '[この仕事でやりたいことを一行。]', '', 'ぜひ一度、面接の機会をいただけますと幸いです。', 'どうぞよろしくお願いいたします。', '', settings.ownerName || ''].join('\n');
    }
    if (asia() === 'ko') {
      return [app.contact ? `${app.contact.replace(/님$/, '')}님께` : '채용 담당자님께', '', `안녕하세요. ${settings.ownerName ? `${settings.ownerName}입니다.` : '[이름]입니다.'}`, `${app.company ? `${app.company}의 ` : ''}${app.role ? `‘${app.role}’ 채용에` : '채용에'} 지원합니다.${settings.headline ? ` (현재: ${settings.headline})` : ''}`, '[이 회사를 선택한 이유를 내 말로 한 줄.]', '',
        matched.length ? `공고에서 찾으시는 역량(${matched.slice(0, 3).map((s) => s.name).join(', ')})과 관련된 제 성과를 소개합니다.` : '제 성과를 소개합니다.', ...best.map((w) => `- ${w.title}${w.result ? ` (${w.result})` : ''}`), '',
        '[이 자리에서 하고 싶은 일을 한 줄.]', '', '직접 뵙고 말씀드릴 기회를 주시면 감사하겠습니다.', '', `${settings.ownerName || ''}${settings.ownerName ? ' 드림' : ''}`].join('\n');
    }
    return [`Dear ${app.contact || 'hiring team'},`, '',
      `I’d like to apply for the ${app.role ? `${app.role} role` : 'role'} at ${app.company || 'your company'}.${settings.headline ? ` I’m currently ${settings.headline.replace(/^(a|an|the)\s+/i, (m) => m.toLowerCase())}.` : ''} [One line on why this company, in your own words.]`, '',
      matched.length ? `You’re looking for ${andList(matched.slice(0, 3).map((s) => (/[A-Z]{2}/.test(s.name) ? s.name : s.name.toLowerCase())))}. Two examples of what I bring:` : 'Two examples of what I bring:',
      ...best.map((w) => `- ${w.title}${w.result ? `: ${w.result}` : ''}.`), '',
      '[One line on what you’d like to do in this role.]', '',
      'I’d be glad to talk about how I can help.', '', 'Kind regards,', settings.ownerName || ''].join('\n');
  };

  // ---------- Interview Stories ----------
  // Common interview questions, with the words that tell which of your stories answer them.
  G.QUESTIONS = [
    ['Tell me about yourself.', []],
    ['Tell me about your biggest achievement.', []],
    ['Tell me about a time you solved a difficult problem.', ['problem', 'solve', 'fix', 'analysis', 'analys', '問題', '解決', '課題', '分析', '문제', '해결', '분석']],
    ['Describe a time you led a team or a project.', ['lead', 'leadership', 'project', 'team', 'manage', 'リーダー', 'チーム', 'プロジェクト', '率い', '管理', '팀', '리더', '프로젝트', '이끌', '관리']],
    ['Tell me about a conflict at work and how you handled it.', ['conflict', 'disagree', 'communication', 'team', '対立', '衝突', '意見の違い', 'チーム', '갈등', '의견 차', '소통', '팀']],
    ['Tell me about a mistake you made, and what you learned.', ['mistake', 'failed', 'went wrong', 'error', 'my fault', 'ミス', '失敗', '間違', '誤り', '실수', '실패', '잘못']],
    ['Describe a time you had to learn something quickly.', ['learn', 'course', 'new', 'quick', '学', '習得', '講座', '短期間', '배우', '배웠', '학습', '강의', '익혔']],
    ['Tell me about a time you used data to make a decision.', ['data', 'sql', 'excel', 'analys', 'numbers', 'report', 'データ', '数字', '分析', 'レポート', '데이터', '숫자', '분석', '보고서']],
    ['Describe a time you persuaded someone.', ['persuad', 'convinc', 'negotiat', 'sales', 'pitch', 'influence', '説得', '交渉', '営業', '提案', '설득', '협상', '영업', '제안']],
    ['Tell me about working to a tight deadline.', ['deadline', 'time', 'urgent', 'project', 'deliver', '締め切り', '締切', '期限', '納期', '急', '마감', '기한', '납기', '급한']],
    ['Describe a time you went the extra mile for a customer.', ['customer', 'client', 'service', 'user', 'お客様', '顧客', 'サービス', 'ユーザー', '고객', '손님', '서비스', '사용자']],
    ['Tell me about a time you improved a process.', ['process', 'improv', 'faster', 'automat', 'efficien', 'rebuilt', 'streamlin', '改善', '効率', '自動化', '短縮', '개선', '효율', '자동화', '단축']],
    ['Describe a time you had to prioritise.', ['priorit', 'busy', 'juggl', 'planning', 'deadline', '優先', '計画', '並行', '忙し', '우선순위', '우선', '계획', '바쁘', '바빴']],
    ['Tell me about a presentation you gave.', ['present', 'talk', 'speak', 'pitch', 'workshop', '発表', 'プレゼン', '講演', '登壇', '발표', '프레젠테이션', '강연']],
    ['Describe a time you took the initiative.', ['initiative', 'started', 'proposed', 'own', 'idea', '自ら', '自分から', '提案', '立ち上げ', 'アイデア', '먼저', '제안', '아이디어', '주도']],
    ['Tell me about a time you got difficult feedback.', ['feedback', 'criticism', 'critique', 'review', 'フィードバック', '指摘', '批判', '評価', '피드백', '지적', '비판', '평가']],
  ];
  const storyText = (s, skills) => [s.title, s.situation, s.task, s.action, s.result, s.tags, G.skillIds(s).map((id) => (skills.find((k) => k.id === id) || {}).name).join(' ')].join(' ').toLowerCase();
  // Your stories that answer a question: for the open questions, any story with a result.
  G.storiesFor = (question, stories, skills = []) => {
    const q = G.QUESTIONS.find((x) => x[0] === question), words = q ? q[1] : [];
    if (!words.length) return stories.filter((s) => s.result);
    return stories.filter((s) => { const t = storyText(s, skills); return words.some((w) => t.includes(w)); });
  };
  G.coverage = (stories, skills = []) => G.QUESTIONS.map(([q]) => ({ question: q, stories: G.storiesFor(q, stories, skills) }));
  // A win becomes a story to fill in: what happened goes in the situation, the result stays the result.
  G.storyFromWin = (w) => ({ title: w.title || '', situation: w.what || '', task: '', action: '', result: w.result || '', skillIds: G.skillIds(w).slice(), winId: w.id, tags: w.tags || '' });

  // ---------- Contacts ----------
  G.HOW = [['colleague', '👩‍💼 Colleague'], ['manager', '🧑‍🏫 Manager'], ['mentor', '🧭 Mentor'], ['recruiter', '🎯 Recruiter'], ['friend', '🙂 Friend'], ['event', '🎪 Met at an event'], ['linkedin', '💼 LinkedIn connection'], ['other', '✨ Other']];
  // The same day a number of months on; the 31st lands on a shorter month's last day, not in the month after.
  const addMonths = (iso, n) => {
    const [y, m, d] = String(iso).split('-').map(Number), first = new Date(y, m - 1 + Number(n), 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), p = (v) => String(v).padStart(2, '0');
    return `${first.getFullYear()}-${p(first.getMonth() + 1)}-${p(Math.min(d, last))}`;
  };
  // When to get back in touch: the date you set, or "every N months" after the last chat.
  G.nextContact = (c) => c.nextDate || (BW.num(c.every) > 0 && c.lastContact ? addMonths(c.lastContact, BW.num(c.every)) : '');
  G.catchUpDue = (contacts, today) => contacts.filter((c) => { const n = G.nextContact(c); return n && n <= today; })
    .sort((a, b) => G.nextContact(a).localeCompare(G.nextContact(b)));
  // A chat logged: the newest first, and the date of the last one.
  G.logChat = (c, date, note) => {
    const r = Object.assign({}, c);
    r.log = [{ date, note: String(note || '').trim() }].concat(Array.isArray(c.log) ? c.log : []);
    if (!r.lastContact || date > r.lastContact) r.lastContact = date;
    if (r.nextDate && r.nextDate <= date) r.nextDate = ''; // done; "every N months" takes over again
    return r;
  };
  // Starting points for a message. Copied, never sent: you write the last word.
  G.MESSAGES = [['catchup', '☕ Catch up'], ['referral', '🙏 Ask for a referral'], ['advice', '💡 Ask for advice'], ['thanks', '💐 Say thank you']];
  G.message = (kind, c, s = {}) => {
    const first = String(c.name || '').split(' ')[0] || 'there', me = String(s.ownerName || '').split(' ')[0];
    if (asia()) {
      const n = String(c.name || '').trim(), ja = asia() === 'ja', mine = String(s.ownerName || '').trim();
      const hi = ja ? (n ? `${n.replace(/(さん|様)$/, '')}さん` : 'こんにちは。') : (n ? `${n.replace(/님$/, '')}님, 안녕하세요.` : '안녕하세요.');
      const out = ja ? {
        catchup: `お久しぶりです。お元気ですか。${c.org ? `${c.org}でのお仕事はいかがですか。` : ''}近いうちに、お茶か短い通話でもいかがでしょうか。\n\n[近況を一行。]`,
        referral: `[会社名]の[職種]に応募しようと思っています。ご紹介いただくか、どなたに話を聞けばよいか教えていただけないでしょうか。\n\n自分に合っていると思う理由：[実績をひとつ、一行で]`,
        advice: `${s.targetRole ? `「${s.targetRole}」の仕事を目指しています。` : '[なりたい職種]を目指しています。'}[具体的な質問をひとつ]について、ご意見を伺えるとうれしいです。20分ほどお時間をいただけないでしょうか。`,
        thanks: `[してもらったこと]をありがとうございました。おかげで[変わったこと]に、とても助かりました。`,
      } : {
        catchup: `오랜만이에요. ${c.org ? `${c.org}에서는 어떻게 지내세요? ` : '어떻게 지내세요? '}가까운 시일에 커피 한잔하거나 잠깐 통화할 수 있을까요?\n\n[요즘 내 소식 한 줄.]`,
        referral: `[회사]의 [직무]에 지원하려고 해요. 저를 추천해 주시거나, 누구와 이야기하면 좋을지 알려 주실 수 있을까요?\n\n제가 잘 맞는다고 생각하는 이유: [성과 하나를 한 줄로]`,
        advice: `${s.targetRole ? `‘${s.targetRole}’ 일을 목표로 준비하고 있어요.` : '[하고 싶은 일]을 목표로 준비하고 있어요.'} [구체적인 질문 하나]에 대해 의견을 듣고 싶어요. 20분만 시간을 내주실 수 있을까요?`,
        thanks: `[도와주신 일], 정말 감사합니다. 덕분에 [달라진 점]에 큰 도움이 됐어요.`,
      };
      return `${hi}\n\n${out[kind] || ''}\n\n${mine}`.trim();
    }
    const body = {
      catchup: `Hi ${first},\n\nIt’s been a while! I’d love to hear how things are going${c.org ? ` at ${c.org}` : ''}. Coffee or a quick call in the next few weeks?\n\n[One line on what you’re up to.]`,
      referral: `Hi ${first},\n\nI’m applying for [role] at [company]. Would you be open to referring me, or telling me who to talk to?\n\nHere’s why I think I’m a fit: [one line, with a win].`,
      advice: `Hi ${first},\n\nI’m working towards ${s.targetRole ? `a role as ${s.targetRole}` : '[the role you want]'} and I’d value your view on [one specific question]. Could I take 20 minutes of your time?`,
      thanks: `Hi ${first},\n\nThank you for [what they did]. It really helped with [what changed].`,
    }[kind] || '';
    return `${body}\n\n${me || ''}`.trim();
  };

  // ---------- Weekly review ----------
  // What happened this week, counted from the other tools, so the review starts filled in.
  G.weekSummary = ({ learning = [], wins = [], applications = [], library = [] }, weekStart) => {
    const end = BW.addDays(weekStart, 6), inWeek = (d) => d && d >= weekStart && d <= end;
    return {
      minutes: G.minutesBetween(learning, weekStart, end),
      finished: learning.filter((x) => x.status === 'done' && inWeek(x.doneAt)).length,
      wins: wins.filter((w) => inWeek(w.date)).length,
      applied: applications.filter((a) => (a.history || []).some((h) => h.status === 'applied' && inWeek(h.date))).length,
      read: library.filter((x) => inWeek(x.readAt)).length,
      saved: library.filter((x) => inWeek(x.addedAt)).length,
    };
  };
  // Weeks in a row with a review, counting this week or last week.
  G.reviewStreak = (reviews, today) => {
    const weeks = new Set(reviews.map((r) => r.week));
    let w = mondayOf(today), n = 0;
    if (!weeks.has(w)) w = BW.addDays(w, -7);
    while (weeks.has(w)) { n++; w = BW.addDays(w, -7); }
    return n;
  };
  // A review is due from Friday until it's done.
  G.reviewDue = (reviews, today) => { const day = (new Date(today + 'T12:00:00').getDay() + 6) % 7; return day >= 4 && !reviews.some((r) => r.week === mondayOf(today)); };
  G.lines = (s) => String(s || '').split('\n').map((x) => x.replace(/^\s*[-•*\d.)]+\s*/, '').trim()).filter(Boolean);

  // ---------- a pasted job ad ----------
  // Company, role, place and salary from the text people copy from a job page. A first guess, shown
  // in the form to check: job pages have no standard layout.
  G.parseAd = (text) => {
    const s = String(text || '').replace(/\r/g, ''), lines = s.split('\n').map((l) => l.trim()).filter(Boolean);
    const find = (re) => { for (const l of lines) { const m = re.exec(l); if (m) return m[1].trim().replace(/[.,;]+$/, ''); } return ''; };
    const out = { adText: s.trim() };
    // A first line like "Data Analyst - Greenline" is a title and a company.
    const first = lines[0] && lines[0].length <= 90 && !/[.!?]$/.test(lines[0]) ? lines[0] : '';
    const split = /^(.{2,60}?)\s+[-–|·@]\s+(.{2,50})$/.exec(first) || /^(.{2,60}?)\s+at\s+([A-Z].{1,50})$/.exec(first);
    out.company = find(/^(?:company|employer|organi[sz]ation|bedrijf|werkgever|会社名?|企業名?|社名|회사명?|기업명?)\s*[:：\-–]\s*(.{2,60})$/i) || (split ? split[2].trim() : '')
      || find(/\b(?:[Aa]t|[Jj]oin|[Bb]ij)\s+([A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,3})\b/);
    out.role = find(/^(?:job title|role|position|title|functie|vacature|募集職種|職種|仕事内容|ポジション|모집 ?직무|모집 ?부문|직무|포지션)\s*[:：\-–]\s*(.{2,80})$/i) || (split ? split[1].trim() : first);
    out.location = find(/^(?:location|place|where|locatie|standplaats|勤務地|勤務場所|就業場所|근무지|근무 ?지역|근무 ?장소)\s*[:：\-–]\s*(.{2,60})$/i) || find(/\b((?:remote|hybrid|on-?site)(?:\s*[-–,(]\s*[A-Z][\w\s,]{1,40})?)/i);
    const sal = /((?:€|£|\$|EUR|USD|GBP)\s?\d[\d.,]*\s?[kK]?(?:\s?(?:-|–|to|tot)\s?(?:€|£|\$)?\s?\d[\d.,]*\s?[kK]?)?(?:\s?(?:per|a|\/)\s?(?:year|month|hour|jaar|maand|uur|yr|mo|hr))?)/i.exec(s);
    out.salary = sal ? sal[1].trim() : find(/^(?:給与|給料|年収|月給|時給|연봉|급여|월급|시급)\s*[:：]\s*(.{2,60})$/) || (/((?:年収|月給|時給|연봉|월급|시급)\s*[\d０-９][^\s。]{1,30}|[¥￥₩]\s?\d[\d,]*(?:\s?[-–~〜～]\s?[¥￥₩]?\s?\d[\d,]*)?)/.exec(s) || ['', ''])[1];
    const url = /https?:\/\/\S+/.exec(s);
    if (url) out.url = url[0].replace(/[).,]+$/, '');
    return out;
  };

  // ---------- words the ad uses that the CV doesn't ----------
  // Recruiters and their software look for the ad's own words. No score: just the words, so a person
  // can decide which are true for them and say so.
  const STOP = new Set(('a an and are as at be been but by can do for from has have help how if in into is it its job more must need not of on or our out over role so such team than that the their them then there these they this to up us we what when where which who will with within work working you your yours years year also able across all any based both each etc experience new other per strong well very join apply including like make making use using within ideal plus within key day days skills skill knowledge ability great good people looking candidate candidates company opportunity responsibilities requirements required preferred offer offers benefits salary bonus full time part hours week build write create support ensure develop manage lead junior senior medior hybrid remote onsite office location month months per hour fte contract permanent temporary must nice plus etc.').split(' '));
  // Japanese has no spaces between words and Korean words carry endings: there the terms are the runs of katakana and
  // kanji, the Korean words without their endings, and names in Latin letters.
  const JA_STOP = /^(仕事|業務|募集|会社|当社|弊社|歓迎|必須|経験|以上|方|人|可能|内容|条件|勤務|時間|給与|年収|月給|休日|応募|資格|求人|採用|場合|対象|概要|担当|入社|職種|企業|自分|一緒|チーム|スキル)$/;
  const KO_STOP = /^(업무|채용|회사|모집|우대|필수|경험|경력|이상|이하|가능|내용|조건|근무|시간|급여|연봉|지원|자격|요건|사항|담당|관련|분야|보유|대한|통한|위한|있는|있으신|하는|함께|우리|저희|그리고|또는|및|등|분|수|년)$/;
  const asiaKeywords = (ad, limit) => {
    const count = new Map(), add = (w) => count.set(w, (count.get(w) || 0) + 1), text = String(ad || '');
    for (const m of text.matchAll(/[A-Za-z][A-Za-z0-9+#.]*(?: [A-Z][A-Za-z0-9+#.]*){0,2}/g)) { const w = m[0].replace(/\.+$/, '').toLowerCase(); if (w.length > 1 && !STOP.has(w)) add(w); }
    if (/[\u3040-\u30ff]/.test(text)) for (const m of text.matchAll(/[ァ-ヺー]{3,}|[一-鿿]{2,6}/g)) { if (!JA_STOP.test(m[0])) add(m[0]); }
    else for (const m of text.matchAll(/[가-힣]{2,}/g)) { const w = m[0].replace(/(으로서|으로|에서|에게|까지|부터|하며|하고|하는|하여|하신|합니다|입니다|됩니다|을|를|은|는|이|가|의|에|로|와|과|도)$/, ''); if (w.length > 1 && !KO_STOP.test(w)) add(w); }
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w).slice(0, limit);
  };
  G.adKeywords = (ad, limit = 25) => {
    if (CJK.test(String(ad || ''))) return asiaKeywords(ad, limit);
    const text = String(ad || '').toLowerCase().replace(/[^\p{L}\p{N}+#.\s-]+/gu, ' ');
    const words = text.split(/\s+/).map((w) => w.replace(/^[.-]+|[.-]+$/g, '')).filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w));
    const count = new Map();
    words.forEach((w, i) => {
      count.set(w, (count.get(w) || 0) + 1);
      const n = words[i + 1];
      if (n) { const two = w + ' ' + n; count.set(two, (count.get(two) || 0) + 1.5); }
    });
    // Names written with capitals ("Power BI", "Google Analytics") are one term, even when used once.
    for (const m of String(ad || '').matchAll(/\b[A-Z][\w+#.]*(?:\s+[A-Z][\w+#.]*){1,2}\b/g)) {
      const ws = m[0].toLowerCase().split(/\s+/);
      while (ws.length && STOP.has(ws[0])) ws.shift();
      while (ws.length && STOP.has(ws[ws.length - 1])) ws.pop();
      if (ws.length >= 2) { const k = ws.join(' '); count.set(k, (count.get(k) || 0) + 3); }
    }
    // Two-word terms that appear more than once win over their parts.
    const terms = [...count.entries()].filter(([w, c]) => (w.includes(' ') ? c >= 3 : c >= 1)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const out = [];
    for (const [w] of terms) { if (out.some((o) => o.includes(w) || w.includes(o))) continue; out.push(w); if (out.length >= limit) break; }
    return out;
  };
  // A word counts as used when the CV has it in any simple form: dashboard and dashboards, analyse and
  // analysing. Words of the company's name and the place are left out (skip).
  const stem = (w) => w.replace(/(ies|es|s|ing|ed|er|ers)$/, '').slice(0, Math.max(4, w.length - 3)) || w;
  G.missingKeywords = (ad, cvText, limit = 12, skip = []) => {
    const have = String(cvText || '').toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').split(' ').filter(Boolean);
    const all = String(cvText || '').toLowerCase();
    const used = (w) => { if (CJK.test(w)) return all.includes(w); const s = stem(w); return have.some((h) => h === w || h.startsWith(s)); };
    const out = new Set(skip.join(' ').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1));
    return G.adKeywords(ad, 40).filter((k) => { const ws = k.split(' '); return !ws.some((w) => out.has(w)) && !ws.every(used); }).slice(0, limit);
  };
  G.cvText = (m) => [m.headline, m.summary].concat(m.highlights, m.skills, m.extras, ...m.work.concat(m.education).map((x) => [x.title, x.org, ...x.bullets])).filter(Boolean).join(' ');

  // ---------- the CV check ----------
  // The hygiene the ATS checkers look at, as a plain checklist.
  G.cvCheck = (m) => {
    const items = [], add = (ok, text, tip) => items.push({ ok: !!ok, text, tip: ok ? '' : tip });
    const bullets = m.work.flatMap((x) => x.bullets).concat(m.highlights);
    add(m.contact.some((c) => /@/.test(c)), 'Your email is on it', 'Add it under ⚙️ Your details.');
    add(m.contact.length >= 2, 'A second way to reach you (phone or LinkedIn)', 'Add your phone or LinkedIn under ⚙️ Your details.');
    add(m.headline, 'A headline under your name', 'One line: the role you’re going for and what you’re good at.');
    add(m.work.length, 'Your experience is on it', 'Tick at least one job, or add one under Your career.');
    add(m.work.slice(0, 2).every((x) => x.bullets.length), 'Your recent jobs say what you did', 'Add two or three lines to each recent job.');
    const withNumbers = bullets.filter((b) => /\d/.test(b)).length;
    add(bullets.length && withNumbers / bullets.length >= 0.3, 'At least a third of your lines have a number', `${withNumbers} of ${bullets.length} have one. Hours saved, customers, money, ratings: numbers get read.`);
    const long = bullets.filter((b) => b.length * (CJK.test(b) ? 2 : 1) > 180);
    add(!long.length, 'Lines short enough to scan (under about 180 characters)', `${long.length} line${long.length === 1 ? ' is' : 's are'} longer. Split or trim.`);
    const we = bullets.filter((b) => /\b(we|our|us)\b/i.test(b));
    add(!we.length, 'Lines about what you did, not “we”', `${we.length} line${we.length === 1 ? ' says' : 's say'} “we” or “our”. Say what you did.`);
    const pron = bullets.filter((b) => /^\s*(i|my)\b/i.test(b));
    add(!pron.length, 'Lines start with what you did, not “I”', 'Start with the action: “Built…”, “Cut…”, “Led…”.');
    add(m.skills.length >= 4, 'Four or more skills', 'Pick your strongest from the Skills Map.');
    add(m.work.every((x) => x.period), 'Every job has dates', 'Add the month and year you started (and ended).');
    const said = G.cvText(m), words = Math.round(said.replace(/[\u3040-\u30ff\u3400-\u9fff]/g, '').split(/\s+/).length + (said.match(/[\u3040-\u30ff\u3400-\u9fff]/g) || []).length / 2);
    add(words <= 900, 'Short enough for one or two pages', `About ${words} words: aim for under 900.`);
    return items;
  };

  // ---------- people you know at a company ----------
  const orgKey = (s) => String(s || '').toLowerCase().replace(/\b(b\.?v\.?|n\.?v\.?|ltd|limited|inc|gmbh|llc|plc|group|the)\b/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  G.peopleAt = (company, contacts) => { const k = orgKey(company); return k ? contacts.filter((c) => { const o = orgKey(c.org); return o && (o === k || o.startsWith(k + ' ') || k.startsWith(o + ' ')); }) : []; };

  // ---------- one thing from the Library, each day ----------
  // Readers forget most of what they read unless they see it again. The same pick all day, a new one
  // tomorrow, from items with notes or highlights.
  G.dailyPick = (library, today) => {
    const pool = library.filter((x) => String(x.highlights || x.notes || '').trim().length > 20).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    if (!pool.length) return null;
    let h = 0; for (const c of String(today)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const x = pool[h % pool.length], text = String(x.highlights || x.notes).trim();
    const parts = text.split(/\n+/).filter((p) => p.trim().length > 20);
    return { item: x, text: (parts.length ? parts[h % parts.length] : text).slice(0, 280) };
  };

  // ---------- on screen: link anything to skills ----------
  // Chips for every skill (on = linked), plus a box to add a new skill on the spot.
  G.skillPickerHtml = (skills, selected) => `<div class="field span-2 skill-pick" data-skill-pick><span>Skills this shows or builds</span>
    <div class="choice-chips multi">${skills.slice().sort((a, b) => String(a.name).localeCompare(String(b.name))).map((s) => `<button type="button" data-skill="${BW.esc(s.id)}" aria-pressed="${(selected || []).includes(s.id)}">🧠 ${BW.esc(s.name)}</button>`).join('')}</div>
    <div class="row-flex" style="margin-top:8px"><input class="in" data-new-skill placeholder="Add a new skill, e.g. Public speaking" style="flex:1"><button type="button" class="btn" data-add-skill>＋ Add</button></div></div>`;
  G.bindSkillPicker = (box, rec, save, skills) => {
    const pick = BW.$('[data-skill-pick]', box); if (!pick) return;
    rec.skillIds = G.skillIds(rec).slice();
    pick.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-skill]');
      if (b) {
        const id = b.dataset.skill, on = rec.skillIds.includes(id);
        rec.skillIds = on ? rec.skillIds.filter((x) => x !== id) : rec.skillIds.concat(id);
        b.setAttribute('aria-pressed', String(!on));
        save();
        return;
      }
      if (e.target.closest('[data-add-skill]')) add();
    });
    const input = BW.$('[data-new-skill]', pick);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    async function add() {
      const name = input.value.trim(); if (!name) return;
      let s = skills.find((x) => String(x.name).toLowerCase() === name.toLowerCase());
      if (!s) { s = { name, level: 2, target: 3, category: '' }; try { await BW.store.put('skills', s); } catch (err) { return BW.error(err); } skills.push(s); }
      if (!rec.skillIds.includes(s.id)) rec.skillIds.push(s.id);
      const chips = BW.$('.choice-chips', pick);
      if (!BW.$(`[data-skill="${s.id}"]`, chips)) chips.insertAdjacentHTML('beforeend', `<button type="button" data-skill="${BW.esc(s.id)}" aria-pressed="true">🧠 ${BW.esc(s.name)}</button>`);
      else BW.$(`[data-skill="${s.id}"]`, chips).setAttribute('aria-pressed', 'true');
      input.value = '';
      save();
    }
  };
  // Skill names as small chips, for lists.
  G.skillChips = (ids, skills) => {
    const byId = Object.fromEntries(skills.map((s) => [s.id, s]));
    return (ids || []).map((id) => byId[id]).filter(Boolean).map((s) => `<span class="chip chip-grey mini">🧠 ${BW.esc(s.name)}</span>`).join('');
  };
})();
