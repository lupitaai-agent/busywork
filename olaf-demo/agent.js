/* Olaf's conversation loop. A run is a conversation with one skill: Olaf works (calling its tools as
   often as it needs), and when it has nothing left to do or needs the owner, the turn ends and the
   owner replies. Every round is saved, so closing the tab loses nothing.

   Two rules keep Claude's earlier reasoning valid across turns: the system prompt a session started
   with is stored and reused as-is, and assistant turns go back exactly as Claude sent them. */
(function () {
  'use strict';
  // The language Busy speaks (shared/i18n.js): the expert talks and writes in it, with that country's ways.
  const LANG_NAMES = { nl: 'Dutch', de: 'German', es: 'Spanish', it: 'Italian', 'pt-br': 'Brazilian Portuguese', ja: 'Japanese', ko: 'Korean' };
  const langNote = () => {
    const n = LANG_NAMES[window.BusyLang];
    return n ? `## Language\n\nBusy is set to ${n}. Talk to the person in ${n}, and write what you make for them in ${n} unless they ask for another language. Where it matters, use that country's rules, currency, dates and customs.` : '';
  };
  const LIB = BW.olafLibrary, WS = BW.olafWs;
  const COLL = 'olaf-sessions';
  const MAX_ROUNDS = 30;  // per turn
  const MAX_PAUSES = 4;   // long web research can pause a turn
  // "Saved", "updated", "added" in the six languages Busy speaks: what a reply says it did to a file.
  const SAID_SAVED = /\.md[`"'*)]* (?:saved|updated)\b|^\W*(?:saved|updated|added): |\b(?:i(?:'ve| have)? (?:just )?(?:saved|updated|added|written|wrote|recorded|changed|corrected|replaced)|(?:has|have|was|were|is now|are now) (?:been )?(?:saved|updated|added|recorded|changed|corrected|replaced)|(?:is|are) (?:now )?complete in|opgeslagen|bijgewerkt|toegevoegd|gespeichert|aktualisiert|hinzugefügt|guardado|actualizado|añadido|salvato|aggiornato|aggiunto|salvei|atualizei|adicionei)|(?:保存|更新|追加|記録|変更)しました|(?:저장|업데이트|추가|기록|변경|수정)(?:했|해 두었|됐)/i;
  // A whole turn that only read, and still says it changed something ("Here is what changed in …").
  const SAID_NOW = /\b(?:i(?:['’]ve| have) (?:just |now )?(?:saved|updated|added|recorded|changed|corrected|replaced)|(?:has|have) been (?:saved|updated|added|recorded|changed|corrected|replaced)|(?:is|are) (?:now )?complete in|file updated is|(?:here(?:['’]s| is) )?what (?:i )?changed in|\.md\W{0,3} updated|is updated)\b/i;
  const ONLY_READS = /^(?:brand_profile|read_file|list_dir|use_skill|check_voice|content_list|plan_list|business_numbers|browser_look)$/;
  // "Remember that…", "from now on…", in the six languages.
  const REMEMBER = /(?:^|[.!,:]\s*|\bplease |\bcan you )(?:remember|keep in mind|note(?: down)? that|make a note|don['’]t forget|onthoud|noteer|vergeet niet|merk dir|merke dir|notiere|vergiss nicht|recuerda|anota|ten en cuenta|no olvides|ricorda|annota|tieni presente|non dimenticare|lembre|lembra|anote|guarde isso|não esqueça)(?![\p{L}])|覚えて(?:おいて|ください)|メモして(?:おいて|ください)|忘れないで|기억해|메모해|잊지 마/iu;
  const KEEP = 15;        // sessions kept; older finished ones are pruned

  const BASE = 'Demo edition: Olaf\'s instructions ship only with the paid download.';

  // Project skills stand on the project foundation; every other skill on the marketing foundation.
  const isProject = (id) => id.startsWith('project-');
  const foundation = (id) => { const s = LIB.skills.find((x) => x.id === (isProject(id) ? 'project-foundation' : 'marketing-foundation')); return s ? s.body : ''; };

  // The owner's documents, and apart from them what changes from day to day: the notes, where they are in the plan, the list of files.
  const DAILY = /^memory\//;
  const pages = (paths) => {
    const parts = [];
    for (const path of paths) {
      // A template nobody has filled in yet says nothing about the business, and a small model reads it as if it does.
      if (['brand-documents/product-marketing-context.md', 'memory/hot-cache.md'].includes(path) && !WS.isFilled(path)) continue;
      const c = WS.read(path);
      if (c && c.trim()) parts.push(`### ${path}\n\n${c.trim().slice(0, 60000)}`);
    }
    return parts;
  };
  function brandContext(skillId = '') {
    const parts = pages(WS.ALWAYS.filter((p) => !DAILY.test(p)));
    const s = BW.settings;
    const facts = [['Business name', s.businessName], ['Website', s.website], ['Location', [s.city, s.country].filter(Boolean).join(', ')], ['Currency', s.currency]].filter(([, v]) => v);
    if (facts.length) parts.unshift('### From Busy settings\n\n' + facts.map(([k, v]) => `**${k}:** ${v}`).join('\n'));
    // Until that file is filled in, the owner's own brand profile says what it would.
    if (!WS.isFilled('brand-documents/product-marketing-context.md') && WS.profileText()) parts.push('### From their brand profile\n\n' + WS.profileText());
    if (!isProject(skillId) && !WS.isFilled('brand-documents/brand-growth-profile.md')) parts.push('Note: the growth profile is still mostly blank. Do the work anyway, and say that running onboarding first would make the output specific to this business.');
    return '## Who you are working for\n\nThese are the owner\'s own files. Follow them; the voice rules are not suggestions.\n\n' + parts.join('\n\n---\n\n');
  }
  function dailyContext() {
    const parts = pages(WS.ALWAYS.filter((p) => DAILY.test(p)));
    // Where the rest is: a small model asked about "our proof library" looks in the wrong folder and says there is none.
    const rest = WS.all().map((f) => f.path).filter((p) => /^(?:brand-documents|memory)\//.test(p) && !WS.ALWAYS.includes(p)).sort();
    if (rest.length) parts.push(`### Your other files (read_file opens one)\n\n${rest.join('\n')}`);
    const said = BW.biz ? BW.biz.answersNow() : '';
    if (said) parts.push(`### What the owner decided about your reports, newest first\n\nBuild on what they approved; do not bring back what they declined unless something changed.\n\n${said}`);
    if (BW.biz && BW.biz.beside) parts.push(BW.biz.beside);
    return parts.length ? '## Your notes, and where things stand\n\n' + parts.join('\n\n---\n\n') : '';
  }

  // Weekdays worked out by the model go wrong, and a plan for "Wednesday" has to be Wednesday: every
  // conversation gets the date in full and the next two weeks as a calendar.
  const dayName = (iso, o) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', o);
  function today() {
    const t = BW.today(), days = Array.from({ length: 14 }, (_, i) => BW.addDays(t, i));
    return `Today is ${dayName(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} (${t}). The next two weeks: `
      + days.map((d) => `${dayName(d, { weekday: 'short', day: 'numeric', month: 'short' })} = ${d}`).join(', ') + '.'
      // Deadlines are often further away: the Mondays of the next three months, to count from.
      + ' After that, weeks start on Monday ' + mondays(BW.addDays(t, 14), 12).map((d) => dayName(d, { day: 'numeric', month: 'short' })).join(', ') + '.';
  }
  function mondays(from, n) {
    let d = from; while (new Date(d + 'T12:00:00').getDay() !== 1) d = BW.addDays(d, 1);
    return Array.from({ length: n }, (_, i) => BW.addDays(d, 7 * i));
  }

  function skillContext(s) {
    const files = WS.named(s.body, WS.ALWAYS);
    return `## The skill you are running: ${s.id}\n\n${s.description}\n\nFollow these instructions:\n\n${s.body}` + (files ? `\n\n## The files this skill names, as they are now\n\n${files}` : '');
  }

  // A file the owner names comes with their message, as it is now: a small model skips files it is told to read. It comes
  // before what they said: such a model acts on the last thing it reads.
  // i18n: skip
  const namedFiles = (said) => { const f = WS.named(said, [], true); return f ? `(Busy) Files that were named, as they are now:\n\n${f}\n\n---\n\n` : ''; };
  // i18n: end

  // What Olaf chooses from: every skill by group, with when to use it. Descriptions are cut to their first
  // sentences (some imported ones run long) and anything that is not Latin script is dropped.
  const HOW_TO_CHOOSE = 'Each skill is a way of working written for one job. Before you start a job, pick the skill that fits and call use_skill to read it, then follow it. Do this even when you think you know how: the skill holds the steps, the tools to use and the limits. One conversation can use several skills, one after the other. The skills under "Specialist" were written for bigger marketing teams: use one only when the owner asks for exactly that job, or when nothing above it fits. If nothing fits at all, work from the foundation and say so.';
  // Groups a small-business owner rarely needs: kept, and kept out of the way (the same test as on the Skills page).
  const SHELF = /website, search|launches, ads|numbers & upkeep/i;
  const brief = (d) => { const t = String(d || '').replace(/[\u2e80-\u9fff\uff00-\uffef]+[^.]*$/, '').replace(/\s+/g, ' ').trim(); return t.length > 260 ? t.slice(0, 257).replace(/\s+\S*$/, '') + '…' : t; };
  function skillIndex() {
    const by = new Map(LIB.skills.map((x) => [x.id, x])), seen = new Set(['marketing-foundation', 'project-foundation']);
    const line = (id) => { const x = by.get(id); if (!x || seen.has(id)) return ''; seen.add(id); return `- ${id}: ${brief(x.description)}`; };
    const tight = (id) => { const l = line(id); return l.length > 150 ? l.slice(0, 147).replace(/\s+\S*$/, '') + '…' : l; };
    const parts = (LIB.groups || []).filter(([title]) => !SHELF.test(title)).map(([title, ids]) => { const rows = ids.map(line).filter(Boolean); return rows.length ? `### ${String(title).replace(/^\S+\s/, '')}\n${rows.join('\n')}` : ''; }).filter(Boolean);
    const shelf = (LIB.groups || []).filter(([title]) => SHELF.test(title)).flatMap(([, ids]) => ids.map(tight)).filter(Boolean);
    const rest = LIB.skills.map((x) => line(x.id)).filter(Boolean);
    if (rest.length) parts.push('### Other\n' + rest.join('\n'));
    if (shelf.length) parts.push('### Specialist\n' + shelf.join('\n'));
    return parts.join('\n\n');
  }

  const toolsFor = (m) => WS.TOOLS.concat(BW.olafOps ? BW.olafOps.TOOLS : [], BW.olafWeb ? BW.olafWeb.tools() : [], BW.ai.webTools(m, { maxUses: 8 }));

  // A setup topic starts with a question: until the owner has answered, nothing is saved (a small model fills in the file itself).
  const SAVES = /^(?:write|append|edit)_file$|^log_numbers$|^(?:plan|content)_(?:add|update|remove)$|^brand_profile_update$/;

  const agent = (BW.olafAgent = {
    BASE,
    get runCap() { try { return Number(localStorage.getItem('bw.olafRunCap')) || 2; } catch (e) { return 2; } },
    set runCap(v) { try { localStorage.setItem('bw.olafRunCap', String(v || 2)); } catch (e) { /* private window */ } },

    async list() { return (await BW.store.all(COLL)).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')); },
    async get(id) { return BW.store.get(COLL, id); },
    async finish(s) { s.finished = true; await save(s); },
    async save(s) { await save(s); },
    async remove(id) { await BW.store.remove(COLL, id); },

    // skillId: one of the skills, or '' for a conversation where Olaf chooses the skill himself ("Ask Olaf").
    create(skillId, instruction) {
      const s = skillId ? LIB.skills.find((x) => x.id === skillId) : null;
      if (skillId && !s) throw new Error('There is no skill called ' + skillId);
      const system = [{ type: 'text', text: BASE }];
      if (skillId !== 'marketing-foundation' && skillId !== 'project-foundation') system.push({ type: 'text', text: foundation(skillId || '') });
      system.push({ type: 'text', text: brandContext(skillId || '') });
      { const t = dailyContext(); if (t) system.push({ type: 'text', text: t, late: true }); }
      if (s) system.push({ type: 'text', text: skillContext(s), late: true });
      system.push({ type: 'text', text: `## Your skills\n\nWhen no skill is running, or the conversation moves on to another job, you choose. ${HOW_TO_CHOOSE}\n\n${skillIndex()}` });
      if (BW.olafOps) system.push({ type: 'text', text: BW.olafOps.PROMPT });
      if (BW.olafWeb) system.push({ type: 'text', text: BW.olafWeb.prompt() });
      if (langNote()) system.push({ type: 'text', text: langNote() });
      const opening = [s ? `Run the ${s.id} skill now.` : 'The owner opened a conversation with you.'];
      const ask = (instruction || '').trim();
      opening.push('\n' + today());
      if (ask) opening.push('\n' + namedFiles(ask) + 'What the owner asked for:\n' + ask);
      else opening.push(s ? `\nNo extra instruction was given. Work from brand-documents/ and memory/, and ask the owner for what you genuinely need${s.hint ? ` (${s.hint})` : ''}.` : '\nGreet them briefly, look at where the business stands, and suggest the one most useful thing to do now.');
      return { skillId: skillId || '', title: (instruction && instruction.trim().slice(0, 80)) || (s ? s.id : 'Ask Olaf'), system, messages: [{ role: 'user', content: opening.join('\n') }],
        view: instruction && instruction.trim() ? [{ role: 'me', text: instruction.trim(), at: Date.now() }] : [], cost: 0, files: [], finished: false, model: BW.ai.model.id, day: BW.today() };
    },

    warm: () => BW.expertWarm(() => agent.create('', ''), toolsFor),

    /* Takes one turn. `ui` gets live updates: text(chunk), status(text), tool(name, detail), file(path).
       Resolves when Claude ends its turn: finished work, or a question for the owner. */
    async send(s, text, ui = {}, signal) {
      if (text && text.trim()) {
        // Coming back on another day: Claude gets the new date with the message.
        const dated = s.day && s.day !== BW.today() ? `(${today()})\n\n` : '';
        s.day = BW.today();
        s.messages.push({ role: 'user', content: dated + namedFiles(text) + text.trim() }); s.view.push({ role: 'me', text: text.trim(), at: Date.now() });
      }
      const asking = !!s.topic && !text && s.messages.length === 1;
      if (s.topic && BW.olafSetupNote && (asking || (text && text.trim()))) BW.expertAddWords(s.messages[s.messages.length - 1], await BW.olafSetupNote(s, asking, text || ''));
      let m = BW.ai.MODELS.find((x) => x.id === s.model) || BW.ai.model; // a conversation stays on the model it started with
      const toolsNow = (mm) => toolsFor(mm).filter((t) => !asking || !SAVES.test(t.name || ''));
      let tools = toolsNow(m);
      const bubble = { role: 'olaf', text: '', at: Date.now() };
      s.view.push(bubble);
      let pauses = 0, fresh = true, checkedFiles = 0, nudged = 0, unsaved = false, kept = 0;
      const wrote = new Set(); // the files written in this turn
      const hand = BW.expertHandoff; // heavier work goes to a stronger model, when the owner says so (experts/handoff.js)
      try {
        if (hand) await hand.start(s, m, ui.handoff);
        let acted = false; // a tool that changes something ran in this turn
        const repeats = BW.expertRepeats();
        for (let round = 0; round < MAX_ROUNDS; round++) {
          // The owner may hand the job to a bigger model in the middle of it (the Busy browser's question card): from the next
          // request on, that model carries on.
          { const want = BW.ai.MODELS.find((x) => x.id === s.model); if (want && want !== m) { m = want; tools = toolsNow(m); } }
          if (signal && signal.aborted) throw new DOMException('Stopped', 'AbortError');
          BW.ai.checkReady(m);
          fresh = true;
          const startLen = bubble.text.length;
          if (BW.expertKeepPictures) BW.expertKeepPictures(s.messages);
          const r = await (BW.expertOnce || ((o) => BW.ai.once(o)))({ m, ...BW.expertForModel(s, m), tools: repeats.tools(tools), maxTokens: 32000, signal,
            onText: (t) => { if (fresh && bubble.text.trim()) bubble.text += '\n\n'; fresh = false; bubble.text += t; if (ui.text) ui.text(t, bubble); }, onStatus: ui.status },
            () => { bubble.text = bubble.text.slice(0, startLen).trimEnd(); fresh = true; if (ui.text) ui.text('', bubble); });
          // A tool call the model wrote in its answer is out of it (experts/files.js).
          if (r.text != null) { const head = bubble.text.slice(0, startLen); bubble.text = head + (head.trim() && r.text ? '\n\n' : '') + r.text; if (ui.text) ui.text('', bubble); }
          const c = BW.ai.cost(r.usage, m);
          s.cost += c; BW.ai.addSpend(c);
          if (ui.cost) ui.cost(s.cost);
          if (r.stopReason === 'refusal') throw new Error('Claude declined this request. Try rephrasing what you asked for.');
          // After a paused turn the continuation belongs to the same assistant turn: add its blocks
          // to the end rather than starting a second assistant message.
          const last = s.messages[s.messages.length - 1];
          if (last && last.role === 'assistant') last.content = last.content.concat(r.content);
          else s.messages.push({ role: 'assistant', content: r.content });
          if (r.stopReason === 'pause_turn' && pauses < MAX_PAUSES) { pauses++; if (ui.status) ui.status('Still researching…'); await save(s); continue; }

          const calls = r.content.filter((b) => b.type === 'tool_use');
          // Text written before a tool call is a working note, not the answer: keep it out of the reply.
          if (calls.length && bubble.text.length > startLen) {
            const note = bubble.text.slice(startLen).trim();
            bubble.text = bubble.text.slice(0, startLen).trimEnd();
            if (note) (bubble.notes = bubble.notes || []).push(note);
            if (ui.text) ui.text('', bubble);
          }
          if (!calls.length) {
            /* A file the reply calls saved must be in the workspace. Some models say "I've saved it to output/…" without
               writing it: up to twice per turn, Olaf is sent back to save it (or to say it is not saved) before the owner reads on. */
            const said = bubble.text.slice(startLen);
            const named = r.stopReason !== 'max_tokens' ? [...new Set((said.match(/\b(?:output|memory|brand-documents)\/[\w.\/-]+\.(?:md|txt|csv|html|json)\b/g) || []))] : [];
            const missing = named.filter((p) => !String(WS.read(p) || '').trim());
            // "I've added it to memory/proof-library.md", and nothing was written to it in this turn.
            const idle = named.filter((p) => !missing.includes(p) && !wrote.has(p) && !(checkedFiles && s.files.includes(p)) && ((!acted && SAID_NOW.test(said)) || said.split(/(?<=[.!?])\s|\n/).some((l) => l.includes(p) && SAID_SAVED.test(l))));
            if ((missing.length || idle.length) && checkedFiles >= 2) {
              // Sent back twice, and it is still not so: the owner hears it from the app.
              bubble.text = bubble.text.trimEnd() + '\n\n*⚠️ ' + BW.t('Busy checked: nothing was saved in {0} just now.').replace('{0}', missing.concat(idle).join(', ')) + '*';
            } else if (missing.length || idle.length) {
              checkedFiles++;
              bubble.text = bubble.text.slice(0, startLen).trimEnd();
              if (ui.text) ui.text('', bubble);
              // i18n: skip (what the model reads)
              s.messages.push({ role: 'user', content: missing.length
                ? `(Busy) Your reply names ${missing.join(' and ')} as saved, but ${missing.length === 1 ? 'that file is' : 'those files are'} not in the workspace. Save ${missing.length === 1 ? 'it' : 'them'} now with write_file, then give your reply again. If you meant not to save ${missing.length === 1 ? 'it' : 'them'}, give your reply again without saying ${missing.length === 1 ? 'it is' : 'they are'} saved.`
                : `(Busy) Your reply says ${idle.join(' and ')} ${idle.length === 1 ? 'was' : 'were'} changed, but nothing was written there in this turn. If it has to be, do it now with append_file or edit_file, then give your answer again. If it was already done earlier, say so and give your answer again.` });
              // i18n: end
              continue;
            }
            // "Please remember…", or "I have noted that", and nothing was saved: back to do it. What they asked to remember, and
            // the model still does not, the app writes down in their own words.
            if (!asking && !acted && !wrote.size && r.stopReason !== 'max_tokens') {
              const mine = String(([...s.view].reverse().find((v) => v.role === 'me') || {}).text || '').trim(), keep = REMEMBER.test(mine) && !/\?\s*$/.test(mine);
              const claim = keep ? '' : !named.length && BW.expertClaim ? await BW.expertClaim(said, { ws: { read: (p) => WS.read(p) || WS.read('memory/' + p) }, wrote, acted, saved: !!s.did || s.files.length > 0, tries: kept }) : '';
              // i18n: skip (what the model reads)
              const back = keep && !kept ? '(Busy) They asked you to remember something, and nothing was saved. Save it now with append_file on memory/notes.md: one line, in their own words. Then give your reply again.' : claim && claim.say;
              // i18n: end
              if (back) { kept++; bubble.text = bubble.text.slice(0, startLen).trimEnd(); if (ui.text) ui.text('', bubble); s.messages.push({ role: 'user', content: back }); continue; }
              if (keep) {
                const p = 'memory/notes.md', out = await WS.dispatch('append_file', { path: p, content: `${WS.read(p) ? '' : '# Notes\n\n'}- ${BW.today()}: ${mine.replace(/\s+/g, ' ').slice(0, 600)}` }, { session: s });
                if (typeof out === 'string') { wrote.add(p); if (!s.files.includes(p)) s.files.push(p); if (ui.file) ui.file(p); }
              } else if (claim) bubble.text = bubble.text.trimEnd() + BW.expertNotSaved(claim.tell);
            }
            // "I am checking your files", and that was all: the first turn of a topic ends with its question.
            if (asking && !unsaved && !said.includes('?') && r.stopReason !== 'max_tokens') {
              unsaved = true;
              bubble.text = bubble.text.slice(0, startLen).trimEnd();
              if (ui.text) ui.text('', bubble);
              // i18n: skip (what the model reads)
              s.messages.push({ role: 'user', content: '(Busy) You have not asked them anything yet. Ask your first question of this topic now.' });
              // i18n: end
              continue;
            }
            // A setup topic: what the owner answered is saved before the next question (a small model says it is, and it is not).
            if (s.topic && text && text.trim().length > 14 && !acted && !wrote.size && !unsaved && r.stopReason !== 'max_tokens') {
              unsaved = true;
              bubble.text = bubble.text.slice(0, startLen).trimEnd();
              if (ui.text) ui.text('', bubble);
              // i18n: skip (what the model reads)
              s.messages.push({ role: 'user', content: '(Busy) Nothing was saved in this turn. If what they just said is an answer, save it now in the file of this topic (append_file, only the new lines; log_numbers for numbers), then give your reply again. If it was not an answer, only give your reply again.' });
              // i18n: end
              continue;
            }
            // Said it opens a page but did not: once per turn, back to do it (experts/webtools.js).
            const nudge = nudged < 2 && r.stopReason !== 'max_tokens' && BW.expertActNudge ? BW.expertActNudge(bubble.text.slice(startLen), s) : '';
            if (nudge) { nudged++; bubble.text = bubble.text.slice(0, startLen).trimEnd(); if (ui.text) ui.text('', bubble); s.messages.push({ role: 'user', content: nudge }); continue; }
            if (r.stopReason === 'max_tokens') bubble.text += '\n\n*(Olaf hit the length limit here. Reply "carry on" to continue.)*';
            break;
          }
          if (s.cost >= agent.runCap) {
            bubble.text += `\n\n*This run reached its limit of $${agent.runCap.toFixed(2)} and stopped. Anything saved in output/ is kept. Raise the limit in AI settings, or give Olaf a narrower job.*`;
            // The tool calls still need answers, or the conversation could not continue later.
            s.messages.push({ role: 'user', content: calls.map((b) => ({ type: 'tool_result', tool_use_id: b.id, content: 'Not run: this run reached its spending limit. Stop and summarise what you have.', is_error: true })) });
            break;
          }
          // Every tool call needs exactly one result, and all of them go back in one message.
          const results = [];
          for (const b of calls) {
            const had = repeats.again(b, m);
            if (had) { results.push({ type: 'tool_result', tool_use_id: b.id, content: had }); continue; }
            (bubble.tools = bubble.tools || []).push(describe(b));
            if (ui.tool) ui.tool(b.name, describe(b));
            // i18n: skip
            const wait = asking && SAVES.test(b.name) ? 'Nothing is saved before the owner has answered. Ask your first question now.' : hand ? await hand.before(s, b.name, b.input, m, ui.handoff) : '';
            // i18n: end
            const go = async () => (BW.olafWeb && BW.olafWeb.handles(b.name) ? await BW.olafWeb.dispatch(b.name, b.input, { session: s, model: m, ask: ui.ask, show: ui.web, plan: ui.plan }) : BW.olafOps && BW.olafOps.handles(b.name) ? await BW.olafOps.dispatch(b.name, b.input, { model: m, ask: ui.ask }) : await WS.dispatch(b.name, b.input, { session: s, ask: ui.ask }));
            let out = wait ? { error: wait } : BW.biz ? await BW.biz.during(s.title, go, BW.biz.viaModel(m)) : await go(); // who made it, for the labels
            if (hand && b.name === 'use_skill' && typeof out === 'string') out += await hand.skill(s, b.input.skill, m, ui.handoff);
            if (out && out.content) { if (!ONLY_READS.test(b.name)) acted = true; results.push({ type: 'tool_result', tool_use_id: b.id, content: out.content }); continue; } // a page with its picture
            const isErr = out && typeof out === 'object';
            if (!isErr && !ONLY_READS.test(b.name)) acted = s.did = true;
            if (/^(write|append|edit)_file$/.test(b.name) && !isErr) { const p = String(b.input.path || '').replace(/^\.?\/+/, ''); if (p) { wrote.add(p); if (BW.biz) BW.biz.came(p, BW.biz.viaModel(m)); } if (p && !s.files.includes(p)) s.files.push(p); if (ui.file) ui.file(p); }
            results.push({ type: 'tool_result', tool_use_id: b.id, content: isErr ? out.error : out, is_error: isErr || undefined });
          }
          s.messages.push({ role: 'user', content: results });
          await save(s);
          if (round === MAX_ROUNDS - 1) bubble.text += '\n\n*This turn hit the safety limit of steps. Reply with a narrower instruction to carry on.*';
        }
      } catch (e) {
        // A request that failed (an Ollama account out of usage, a key Claude refuses) is said in the answer itself, not
        // only in a toast that is gone in a moment: the conversation shows why it stopped.
        if (e && e.name !== 'AbortError') bubble.text = (bubble.text.trim() ? bubble.text.trimEnd() + '\n\n' : '') + '⚠️ ' + String(e.message || e);
        throw e;
      } finally {
        // The browser's item numbers are for the model only: the owner cannot see them ("Click Sign in (item 3)").
        bubble.text = BW.expertPlainItems ? BW.expertPlainItems(bubble.text) : bubble.text;
        if (BW.expertDropEchoes) BW.expertDropEchoes(bubble);
        // Work the free model made by itself, after the owner chose that, says so.
        if (s.readFirst && hand && hand.free(m) && (wrote.size || (bubble.tools || []).some((t) => /^(Adding|Writing|Updating your content)/.test(t)))) bubble.readFirst = true;
        if (!bubble.text.trim()) bubble.text = wrote.size ? 'Done. See the files below.' : '…';
        await save(s);
      }
      return s;
    },
  });

  function describe(b) {
    const i = b.input || {};
    if (b.name === 'write_file') return 'Writing ' + i.path;
    if (b.name === 'append_file') return 'Adding to ' + i.path;
    if (b.name === 'edit_file') return 'Changing ' + i.path;
    if (b.name === 'read_file') return 'Reading ' + i.path;
    if (b.name === 'list_dir') return 'Looking in ' + (i.path || 'the workspace');
    if (b.name === 'use_skill') return 'Looking up how to do this well';
    if (b.name === 'business_numbers') return 'Reading your sales numbers';
    if (b.name === 'check_voice') return 'Checking the writing';
    if (b.name === 'recipe_list' || b.name === 'recipe_get') return 'Reading the set-up steps';
    if (b.name === 'browser_open') { try { return 'Opening ' + new URL(i.url).host.replace(/^www\./, ''); } catch (e) { return 'Opening a page'; } }
    if (b.name === 'browser_look') return 'Looking at the page';
    if (b.name === 'job_plan') return 'Making the plan';
    if (b.name === 'job_step') return 'Step ' + (i.step || '') + ' done';
    if (b.name === 'job_done') return 'Writing down what changed';
    if (b.name === 'owner_turn') return 'Waiting for you';
    if (b.name === 'browser_point') return 'Showing you where';
    if (b.name === 'browser_click') return 'Clicking' + (i.why ? ': ' + String(i.why).slice(0, 60) : '');
    if (b.name === 'browser_type') return 'Typing' + (i.why ? ': ' + String(i.why).slice(0, 60) : '');
    if (b.name === 'browser_key') return 'Pressing ' + (i.key || 'a key');
    if (b.name === 'browser_scroll') return 'Scrolling';
    if (b.name === 'browser_back') return 'Going back';
    if (b.name === 'browser_files') return 'Looking for your pictures';
    if (b.name === 'browser_attach') return `Adding ${String(i.file || 'a file').split('/').pop()}`;
    if (b.name === 'operations_overview') return 'Reading your invoices, quotes and clients';
    if (b.name === 'client_add') return `Adding ${i.name || 'a client'} to your clients`;
    if (b.name === 'client_update') return `Updating ${i.client || 'a client'}`;
    if (b.name === 'time_log') return `Logging ${i.hours || ''} h for ${i.client || 'a client'}`;
    if (b.name === 'invoice_from_hours') return `Invoicing the open hours of ${i.client || 'a client'}`;
    if (b.name === 'quote_to_invoice') return `Turning ${i.number || 'a quote'} into an invoice`;
    if (b.name === 'payment_record') return `Recording a payment on ${i.number || 'an invoice'}`;
    if (b.name === 'receipt_files') return 'Looking for your receipts';
    if (b.name === 'receipt_read') return `Reading ${String(i.file || 'a receipt').split('/').pop()}`;
    if (b.name === 'expense_add') return `Booking ${i.vendor || 'a cost'}`;
    if (b.name === 'trip_log') return `Logging a trip to ${i.to || ''}`;
    if (b.name === 'stock_list') return 'Reading your stock';
    if (b.name === 'stock_update') return `Counting ${i.item || 'stock'}`;
    if (b.name === 'subscriptions_list') return 'Reading your subscriptions';
    if (b.name === 'subscription_update') return `Updating ${i.name || 'a subscription'}`;
    if (b.name === 'books_overview') return 'Reading your money';
    if (b.name === 'invoice_get') return 'Reading ' + (i.number || 'an invoice');
    if (b.name === 'invoice_draft') return `Preparing a draft ${i.kind || 'invoice'} for ${i.client || 'a client'}`;
    if (b.name === 'document_add') return 'Writing ' + (i.title || 'a document');
    if (b.name === 'plan_list') return 'Reading your plan';
    if (b.name === 'brand_profile') return 'Reading your brand profile';
    if (b.name === 'brand_profile_update') return 'Updating your brand profile';
    if (b.name === 'plan_add') return `Adding ${((b.input || {}).activities || []).length} activities to your plan`;
    if (b.name === 'plan_update' || b.name === 'plan_remove') return 'Updating your plan';
    if (b.name === 'log_numbers') return 'Recording your numbers';
    if (b.name === 'content_list') return 'Reading your content calendar';
    if (b.name === 'content_add') return `Adding ${((b.input || {}).items || []).length} posts to your calendar`;
    if (b.name === 'content_update') return 'Updating your content calendar';
    if (b.name === 'project_list') return 'Reading your projects';
    if (b.name === 'project_get') return 'Reading the project plan';
    if (b.name === 'project_create') return 'Creating the project';
    if (b.name === 'project_update') return 'Updating the project brief';
    if (b.name === 'people_add') return 'Adding people to the team';
    if (b.name === 'plan_items_add') { const i = b.input || {}; return `Adding ${(i.milestones || []).length} milestones and ${(i.tasks || []).length} tasks to the plan`; }
    if (b.name === 'task_update') return 'Updating a task';
    if (b.name === 'milestone_update') return 'Updating a milestone';
    if (b.name === 'project_log_add') { const k = (b.input || {}).kind || 'note'; return `Writing ${k === 'update' ? 'an update' : 'a ' + k} in the project log`; }
    return 'Working';
  }

  async function save(s) {
    await BW.store.put(COLL, s);
    // Keep the collection small: finished conversations beyond the newest few go.
    const all = await agent.list();
    const old = all.filter((x) => x.finished).slice(KEEP);
    for (const x of old) await BW.store.remove(COLL, x.id);
  }
})();
