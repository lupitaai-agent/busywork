/* Safe files, shared by the experts. A model that can only replace a whole file loses lines: it writes back what it
   remembers of it (a small one a third of it). So:
   - append_file adds lines, at the end or under a heading; what is already there is not added twice;
   - edit_file changes one piece of text and leaves the rest alone;
   - write_file on a file that matters (the brand documents, the memory) is held back once when lines would go, with
     the lines named; when the expert insists, the person is asked;
   - before the first change in a conversation the file as it was is kept with it (record.prev, the last five).
   And the files a message or a skill names are loaded by the app: free models skip files they are told to read.
   Each expert says where its files live: BW.expertFiles({ writable, guarded, read, prev, write }). */
(function () {
  'use strict';
  // Under a reply when a free model garbled it three times.
  const LOST = () => BW.t('The free model got stuck on this one. Send your message again, or press Change model.');
  // i18n: skip (what the model reads and gets back stays in English)
  const KEEP = 5;
  const err = (m) => ({ error: m });
  const FIXED = /[.*+?^${}()|[\]\\]/g;
  // A model may send a list where a text was meant.
  const text = (v) => (typeof v === 'string' ? v : Array.isArray(v) ? v.map(text).join('\n') : v == null ? '' : typeof v === 'object' ? '' : String(v));
  // A line as it reads, without its markdown.
  const flat = (x) => String(x || '').toLowerCase().replace(/[*_`#>|~[\]()"“”'’]/g, ' ').replace(/^[\s\-+•\d.]+(?=\s)/, '').replace(/\s+/g, ' ').trim();
  const isBlankField = (l) => /\[fill/i.test(l);
  const realLines = (t) => String(t || '').split('\n').filter((l) => flat(l).replace(/[-:\s]/g, '').length > 3 && !isBlankField(l));
  const wordsOf = (l) => new Set(flat(l).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2));

  /* The lines of `before` that `after` no longer holds. A line that was only reworded (most of its words are still
     together in one line) is not lost. */
  function lost(before, after) {
    const now = realLines(after), all = new Set(now.map(flat)), whole = flat(after.replace(/\n/g, ' ')), sets = now.map(wordsOf);
    return realLines(before).filter((l) => {
      const f = flat(l);
      if (all.has(f) || (f.length > 12 && whole.includes(f))) return false;
      const w = wordsOf(l);
      if (w.size < 2) return true;
      return !sets.some((s) => { let n = 0; w.forEach((x) => { if (s.has(x)) n++; }); return n / w.size >= 0.6; });
    });
  }
  const show = (ls, n = 8) => ls.slice(0, n).map((l) => '- ' + l.trim().replace(/^[-*]\s+/, '').slice(0, 140)).join('\n') + (ls.length > n ? `\n- and ${ls.length - n} more` : '');
  const level = (l) => { const m = /^(#{1,6})\s+\S/.exec(l); return m ? m[1].length : 0; };
  const listLike = (l) => /^\s*([-*+•]|\d+\.|\|)/.test(l || '');
  // The lines that are headings: a "# comment" inside a code block is not one.
  const headingsIn = (lines) => { let code = false; return lines.map((l) => { if (/^\s*```/.test(l)) { code = !code; return 0; } return code ? 0 : level(l); }); };

  // Adds `add` at the end, or at the end of the section under `heading`. Lines already in the file are left out.
  function append(content, add, heading) {
    let lines = String(content || '').replace(/\s+$/, '').split('\n');
    if (lines.length === 1 && !lines[0]) lines = [];
    let fresh = text(add).replace(/^\s*\n|\s+$/g, '').split('\n');
    const heads = headingsIn(lines);
    const find = (h) => lines.findIndex((l, i) => heads[i] && flat(l) === flat(h));
    let at = -1;
    if (heading) {
      at = find(heading);
      if (at < 0) at = lines.findIndex((l, i) => heads[i] && flat(heading).length > 3 && flat(l).includes(flat(heading)));
      if (at < 0) return { error: `There is no heading "${heading}" in this file. Its headings: ${lines.filter((l, i) => heads[i]).map((l) => l.replace(/^#+\s*/, '')).slice(0, 20).join(' · ') || 'none'}. Use one of those, or leave "under" out to add at the end.` };
    }
    // The new lines may start with the heading they belong under.
    if (fresh.length && level(fresh[0])) { const same = find(fresh[0]); if (same >= 0 && (at < 0 || same === at)) { at = same; fresh = fresh.slice(1); } }
    const have = new Set(lines.map(flat));
    const kept = fresh.filter((l) => { const f = flat(l); return f.length < 12 || !have.has(f); });
    const said = kept.filter((l) => flat(l).length > 2 && !level(l));
    if (!said.length) return { content, added: 0 };
    while (kept.length && !kept[0].trim()) kept.shift();
    let end = lines.length;
    if (at >= 0) { for (let i = at + 1; i < lines.length; i++) if (heads[i] && heads[i] <= heads[at]) { end = i; break; } }
    let cut = end; while (cut > 0 && !lines[cut - 1].trim()) cut--;
    const head = lines.slice(0, cut), tail = lines.slice(end);
    const tight = head.length && listLike(head[head.length - 1]) && listLike(kept[0]);
    return { content: [...head, ...(head.length && !tight ? [''] : []), ...kept, ...(tail.length ? [''] : []), ...tail].join('\n') + '\n', added: said.length };
  }

  // The text was not copied exactly (a small model leaves out the end of the line). When only a few words change, and the
  // words on both sides of them are in the file once, those few words are what changes.
  function smaller(content, find, put) {
    const a = find.trim().split(/\s+/), b = put.trim().split(/\s+/), bare = (w) => w.replace(/[*_`]/g, '');
    let i = 0, j = 0;
    while (i < a.length && i < b.length && bare(a[i]) === bare(b[i])) i++;
    while (j < a.length - i && j < b.length - i && bare(a[a.length - 1 - j]) === bare(b[b.length - 1 - j])) j++;
    const from = a.slice(i, a.length - j), to = b.slice(i, b.length - j);
    if (!from.length || !to.length || from.length > 12 || /[*_`]/.test(from.concat(to).join(''))) return null;
    const join = (ws) => ws.map(bare).filter(Boolean).map((w) => w.replace(FIXED, '\\$&')).join('[*_`\\s]+');
    for (const n of [8, 5, 3]) {
      const l = join(a.slice(Math.max(0, i - n), i)), r = join(a.slice(a.length - j, a.length - j + n));
      if (Math.min(n, i) + Math.min(n, j) < 4) return null;
      const rx = new RegExp(`((?<!\\w)${l}${l ? '[*_`\\s]+' : ''})${join(from)}(?=${r ? '[*_`\\s]+' + r : '(?!\\w)'})`, 'g');
      const hits = content.match(rx) || [];
      if (hits.length > 1) return null;
      if (hits.length) return content.replace(rx, (m, head) => head + to.join(' '));
    }
    return null;
  }

  // Replaces one piece of text. It must be there exactly once; spaces and line ends may differ.
  function edit(content, find, put) {
    const want = text(find), next = text(put);
    if (!want.trim()) return { error: 'Say which text to change in "find", copied from the file.' };
    let rx = new RegExp(want.replace(FIXED, '\\$&'), 'g'), hits = content.match(rx) || [];
    if (!hits.length) { rx = new RegExp(want.trim().split(/\s+/).map((w) => w.replace(FIXED, '\\$&')).join('\\s+'), 'g'); hits = content.match(rx) || []; }
    if (hits.length > 1) return { error: `That text is in the file ${hits.length} times. Copy a longer piece, so it is clear which one you mean.` };
    if (hits.length) return { content: content.replace(rx, () => next) };
    const small = smaller(content, want, next);
    if (small != null) return { content: small };
    const w = wordsOf(want), near = realLines(content).map((l) => { let n = 0; wordsOf(l).forEach((x) => { if (w.has(x)) n++; }); return [n, l]; }).filter(([n]) => n > 1).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, l]) => l);
    return { error: `That text is not in the file.${near.length ? ` Closest lines:\n${near.map((l) => l.trim()).join('\n')}\nCopy one of these exactly, or use append_file to add something new.` : ' Read the file first, or use append_file to add something new.'}` };
  }

  const TOOLS = [
    { name: 'append_file', description: 'Add lines to a file and keep everything that is already in it. Use this to add something: a fact, a decision, a proof point, a buying moment. Give only the new lines.',
      input_schema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string', description: 'Only the new lines' }, under: { type: 'string', description: 'The heading in the file to add them under. Left out: at the end.' } }, required: ['path', 'content'] } },
    { name: 'edit_file', description: 'Change one piece of text in a file and leave the rest as it is. Use this to correct or fill in something.',
      input_schema: { type: 'object', properties: { path: { type: 'string' }, find: { type: 'string', description: 'The text to change, copied exactly from the file' }, replace: { type: 'string', description: 'What it becomes' } }, required: ['path', 'find', 'replace'] } },
  ];

  /* o: writable(path) → '' or why not; guarded(path) → is every line in it worth keeping; clean(path) → the path as the
     expert stores it; read(path) → its text or null; prev(path) → the versions kept so far; write(path, text, { prev }). */
  BW.expertFiles = (o) => ({
    TOOLS,
    handles: (n) => n === 'write_file' || n === 'append_file' || n === 'edit_file',
    // ctx: { session, ask(kind, info) }. Without a session (the link to Claude) the person is asked straight away.
    async dispatch(name, input = {}, ctx = {}) {
      const path = o.clean ? o.clean(input.path) : String(input.path || '').trim().replace(/^\.?\/+/, '');
      const no = o.writable(path);
      if (no) return err(no);
      const s = ctx.session, before = await o.read(path);
      let after = '', said = '';
      if (name === 'append_file') {
        const r = append(before || '', input.content, text(input.under).trim());
        if (r.error) return err(r.error);
        if (!r.added) return `Nothing to add: ${path} already says this.`;
        after = r.content; said = `Added ${r.added} line${r.added === 1 ? '' : 's'} to ${path}. Everything that was in it is still there.`;
      } else if (name === 'edit_file') {
        if (before == null) return err(`There is no file at ${path} yet. Use write_file to make it.`);
        const r = edit(before, input.find, input.replace);
        if (r.error) return err(r.error);
        after = r.content; said = `Changed ${path}. The rest of it is as it was.`;
      } else {
        after = text(input.content); said = `Saved ${path} (${after.length} characters).`;
      }
      if (before != null && before === after) return `${path} already reads like that.`;
      if (before != null && !after.trim() && before.trim()) return err(`Not saved: that would empty ${path}. To remove a file, ask the owner.`);

      // Would lines go that the person wants to keep?
      let gone = before != null && o.guarded(path) ? lost(before, after) : [];
      // A line corrected in its own place ("a raise in March" for "a raise in January, not before") is not lost: most of the
      // new words were in it.
      if (name === 'edit_file') { const w = wordsOf(text(input.replace)); gone = gone.filter((l) => { const was = wordsOf(l); let n = 0; w.forEach((y) => { if (was.has(y)) n++; }); return !(w.size > 2 && n / w.size >= 0.6); }); }
      const limit = name === 'edit_file' ? 3 : 0;
      // An edit that writes over a line is held back once: asked to add something, a model may put it in a line's place.
      if (gone.length && gone.length <= limit && s) {
        const over = (s.fileOver = s.fileOver || {}), key = path + '\n' + gone.join('\n');
        if (!over[key]) {
          over[key] = true;
          return err(`Not saved yet: this writes over ${gone.length === 1 ? 'a line' : 'lines'} in ${path}:\n${show(gone)}\n\nIf the owner asked you to add something, use append_file with the new line: ${gone.length === 1 ? 'this one stays' : 'these stay'}, also when it is about the same thing. Only if they asked you to replace or remove ${gone.length === 1 ? 'it' : 'them'}, do this edit again.`);
        }
      }
      if (gone.length > limit && realLines(before).length > 5) {
        const held = s ? (s.fileHeld = s.fileHeld || {}) : {};
        if (s && !held[path]) {
          held[path] = true;
          return err(`Not saved: your new version of ${path} leaves out ${gone.length} line${gone.length === 1 ? '' : 's'} that ${gone.length === 1 ? 'is' : 'are'} in it now:\n${show(gone)}\n\nTo add something, use append_file with only the new lines. To change something, use edit_file. Both keep the rest of the file. Only if these lines really have to go, save it again: the owner is then asked.`);
        }
        const ask = ctx.ask || ((kind, info) => BW.confirm(`${BW.esc(info.label)}?<br><br>${info.drop.slice(0, 12).map((l) => BW.esc(l)).join('<br>')}`, { title: '✋ ' + BW.t('Your yes, please'), ok: BW.t('Yes, go ahead') }));
        const ok = await ask('final', { label: BW.t(gone.length === 1 ? 'take a line out of {1}' : 'take {0} lines out of {1}').replace('{0}', gone.length).replace('{1}', path), path, drop: gone.map((l) => l.trim()) });
        if (!ok) return err(`The owner wants to keep those lines, so ${path} is as it was. Use append_file or edit_file for the rest of your change.`);
        if (s) delete s.fileHeld[path];
      }

      // The file as it was before this conversation touched it.
      let prev = (o.prev && o.prev(path)) || [];
      prev = typeof prev.then === 'function' ? (await prev) || [] : prev;
      if (before != null && before.trim()) {
        const run = s ? (s.fileRun = s.fileRun || BW.uid()) : '';
        if (!run || !prev.length || prev[0].run !== run) prev = [{ at: new Date().toISOString(), run, content: before }, ...prev].slice(0, KEEP);
      }
      try { await o.write(path, after, { prev }); } catch (e) { return err(e.message || String(e)); }
      const small = gone.length && gone.length <= limit ? ` ${gone.length === 1 ? 'This line is' : 'These lines are'} gone now:\n${show(gone)}` : '';
      return said + small;
    },
  });
  Object.assign(BW.expertFiles, { lost, append, edit });

  /* One request to the model. A local model now and then garbles a tool call; Ollama then answers with an error ("XML
     syntax error on line 4"), and the whole job stopped there (Qwen, 6 December 2026). It is asked again, twice at most.
     again() takes back what the garbled answer already put on screen. */
  const GARBLED = /XML syntax error|pars(?:e|ing) tool call|tool call pars|expected '.*' prefix|invalid character .* (?:looking for|in string|in literal|after)|unexpected end of JSON|unexpected EOF/i;
  // Nothing at all came back (Nemotron, now and then): as good as garbled, so it is asked again.
  const empty = (r) => !['max_tokens', 'pause_turn', 'refusal'].includes(r.stopReason) && !(r.content || []).some((b) => b.type === 'tool_use' || (b.type === 'text' && b.text.trim()));
  BW.expertOnce = async (o, again) => {
    for (let i = 0; ; i++) {
      try { const r = await BW.ai.once(o); if (!o.m || o.m.supplier !== 'local') return r; const w = written(r, o); if ((!w.garbled && !empty(w)) || i >= 2) return w; throw new Error('parse tool call'); } catch (e) {
        if (i >= 2 || !o.m || o.m.supplier !== 'local' || (o.signal && o.signal.aborted) || !GARBLED.test(String(e && e.message))) throw o.m && o.m.supplier === 'local' && GARBLED.test(String(e && e.message)) ? new Error(LOST()) : e;
        if (again) again();
      }
    }
  };

  /* A small model also writes a tool call in its answer instead of making it: `append_file{path: "notes.md", …}`, or
     `suggest_next{…}` under its last words, which the person then reads (Nemotron, 7 December 2026). Such a call is taken
     out of the text and made. Not when the same words came from a page or a file: those are never instructions.
     suggest_next next to an answer is the button under it and ends the turn (r.next); it never keeps the turn going.
     r.text: the answer without the calls, when anything was taken out. */
  const QUOTE = '<|"|>';
  function relaxed(src, at) {
    let i = at;
    const ws = () => { while (/\s/.test(src[i] || '')) i++; };
    const str = (end, key) => {
      i += end.length; let out = '';
      while (i < src.length) {
        // A quote inside the text is not its end: that one is followed by a comma, a bracket, or the colon of a key.
        if (src.startsWith(end, i) && (end === QUOTE || (key ? /^"\s*:/ : /^"\s*[,}\]]/).test(src.slice(i, i + 40)))) { i += end.length; return out; }
        if (src[i] === '\\' && end === '"') { const n = src[i + 1]; out += { n: '\n', t: '\t', r: '' }[n] ?? n; i += 2; } else out += src[i++];
      }
      throw new Error('open');
    };
    const val = () => {
      ws();
      if (src.startsWith(QUOTE, i)) return str(QUOTE);
      if (src[i] === '"') return str('"');
      if (src[i] === '{') {
        const o = {}; i++;
        for (;;) {
          ws(); if (src[i] === '}') { i++; return o; }
          const k = src.startsWith(QUOTE, i) ? str(QUOTE, true) : src[i] === '"' ? str('"', true) : (/^[\w$-]+/.exec(src.slice(i)) || [''])[0];
          if (!k) throw new Error('key'); if (src.startsWith(k, i) && !/["|>]/.test(src[i - 1] || '')) i += k.length;
          ws(); if (src[i] !== ':') throw new Error('colon'); i++;
          o[k] = val(); ws();
          if (src[i] === ',') i++; else if (src[i] !== '}') throw new Error('end');
        }
      }
      if (src[i] === '[') { const l = []; i++; for (;;) { ws(); if (src[i] === ']') { i++; return l; } l.push(val()); ws(); if (src[i] === ',') i++; else if (src[i] !== ']') throw new Error('end'); } }
      const m = /^[^,}\]\n]+/.exec(src.slice(i)); if (!m) throw new Error('value');
      i += m[0].length; const v = m[0].trim();
      return v === 'true' ? true : v === 'false' ? false : v === 'null' ? null : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
    };
    try { const v = val(); return { v, end: i }; } catch (e) { return null; }
  }
  function written(r, o) {
    const blocks = r.content || [], was = blocks.filter((b) => b.type === 'text').map((b) => b.text).join(''), real = blocks.filter((b) => b.type === 'tool_use');
    const names = (o.tools || []).map((t) => t.name).filter(Boolean), calls = [];
    let t = was;
    if (/[{_]/.test(t)) {
      const rx = new RegExp(`(?:(?:^|\\n)[ \\t?]*(?:<\\|?tool_call\\|?>)?(?:call:)?(${names.filter((n) => n !== 'suggest_next').join('|') || '(?!)'})|[ \\t]*(?:<\\|?tool_call\\|?>)?(?:call:)?\\??(suggest_next)\\s*)[ \\t]*(?=\\{)`, 'g');
      const heard = () => (o.messages || []).flatMap((m) => (m.role === 'user' && Array.isArray(m.content) ? m.content : [])).filter((b) => b.type === 'tool_result').map((b) => (typeof b.content === 'string' ? b.content : JSON.stringify(b.content || ''))).join('\n');
      let m, out = '', from = 0;
      while ((m = rx.exec(t))) {
        const name = m[1] || m[2], open = m.index + m[0].length, p = relaxed(t, open);
        if (!p && name !== 'suggest_next') { if (!real.length) r.garbled = true; continue; }
        let end = p ? p.end : (t.indexOf('\n', open) + 1 || t.length + 1) - 1;
        // Three suggestions under one name: the first is the button, the others go too.
        for (let q; p && name === 'suggest_next' && /^\s*\{/.test(t.slice(end)) && (q = relaxed(t, t.indexOf('{', end)));) end = q.end;
        const raw = t.slice(open, end);
        if (name !== 'suggest_next' && (real.length || heard().includes(raw))) continue;
        if (p) calls.push({ name, input: p.v });
        out += t.slice(from, m.index); from = end; rx.lastIndex = end;
      }
      t = out + t.slice(from);
      // "growth_overview", and nothing else.
      if (!real.length && !calls.length && names.includes(t.trim())) { calls.push({ name: t.trim(), input: {} }); t = ''; }
    }
    t = t.replace(/<\|?\/?tool_call\|?>/g, '').replace(/\n\W*suggest[_ ]next\b[^\n]*$/i, '');
    // A tool's name in a sentence ("check the binder using suggest_next."): the person does not know it. A sentence about
    // the button goes whole, when there is more to read.
    if (/_/.test(t)) {
      const ours = names.concat('suggest_next').filter((n) => n.includes('_')).join('|');
      t = t.replace(new RegExp(`[ \\t]*\\(?\\b(?:using|with|via|through|by (?:using|calling)|met|mit|con|com|usando)[ \\t]+(?:the[ \\t]+)?[\`"'“*]*(?:${ours})\\b[\`"'”*]*(?:[ \\t]+(?:tool|function))?\\)?`, 'gi'), '');
      const less = t.replace(/(^|[.!?](?=\s)|\n)[^.!?\n]*\bsuggest_next\b[^.!?\n]*[.!?]?/g, '$1');
      if (less.trim()) t = less;
    }
    const mine = calls.filter((c) => c.name !== 'suggest_next'), asks = real.filter((b) => b.name !== 'suggest_next');
    const next = calls.concat(real).find((c) => c.name === 'suggest_next');
    if (!calls.length && t === was && !(next && !asks.length && t.trim())) return r;
    let use;
    if (mine.length || asks.length) use = real.concat(mine.map((c) => ({ type: 'tool_use', id: 'busy_' + BW.uid(), name: c.name, input: c.input })));
    else if (t.trim() || !next || !names.includes('suggest_next')) { use = []; if (next) r.next = next.input; } else use = real.length ? real : [{ type: 'tool_use', id: 'busy_' + BW.uid(), name: 'suggest_next', input: next.input }];
    r.content = blocks.filter((b) => b.type !== 'text' && b.type !== 'tool_use').concat(t.trim() ? [{ type: 'text', text: t.trim() }] : [], use);
    if (!r.content.length) r.content = [{ type: 'text', text: '…' }];
    if (r.stopReason !== 'max_tokens') r.stopReason = use.length ? 'tool_use' : 'end_turn';
    if (t !== was) r.text = t.trim();
    return r;
  }

  /* The files a text names ("brand-documents/icps.md", "icps.md"), as one block for the model; '' when it names none.
     o: paths() → every file there is; read(path); skip → paths the model already has; blank(path) → still a template. */
  BW.expertNamedFiles = (said, o) => {
    const names = String(said || '').match(/[\p{L}\p{N}_][\p{L}\p{N}_./-]*\.(?:md|txt|csv)\b/gu) || [];
    const all = o.paths(), want = [], MAX = o.max || 24000, EACH = 12000;
    for (const n of names) {
      const low = n.toLowerCase().replace(/^\.?\//, '');
      const p = all.find((x) => x.toLowerCase() === low) || all.find((x) => x.toLowerCase().endsWith('/' + low));
      if (p && !want.includes(p) && !(o.skip || []).includes(p)) want.push(p);
    }
    // "Our proof library" is memory/proof-library.md: people say a file's name without its folder (o.spoken: where to look).
    if (o.spoken) {
      for (const p of all.filter((x) => o.spoken.test(x) && /\.md$/.test(x))) {
        const w = p.split('/').pop().replace(/\.md$/, '').toLowerCase().split(/[-_]/).filter(Boolean);
        if (w.length < 2 || w.some((x) => /^\d+$/.test(x)) || want.includes(p) || (o.skipSpoken || []).includes(p)) continue;
        const say = [w, w.slice(-2)].map((x) => x.map((y) => y.replace(FIXED, '\\$&')).join('[\\s-]+')).join('|');
        if (new RegExp(`(?<![\\p{L}\\p{N}])(?:${say})(?![\\p{L}\\p{N}])`, 'iu').test(String(said || ''))) want.push(p);
      }
    }
    if (!want.length) return '';
    let left = MAX; const out = [];
    for (const p of want) {
      if (left < 400) { out.push(`### ${p}\n\n(read it with read_file)`); continue; }
      const c = String(o.read(p) || '').trim();
      const body = !c ? '(empty)' : o.blank && o.blank(p) ? '(still blank: the owner has not filled this in yet)' : c.length > Math.min(EACH, left) ? c.slice(0, Math.min(EACH, left)) + '\n\n[... cut here: read_file gives the rest ...]' : c;
      left -= body.length; out.push(`### ${p}\n\n${body}`);
    }
    return out.join('\n\n');
  };

  // Words for the model added to a message, or put before it (first); one with a photo or a letter attached is a list of
  // blocks. What the person asks stays last: a small model answers the end of what it reads.
  BW.expertAddWords = (msg, words, first) => {
    if (!msg || !words) return;
    const add = (x) => (first ? words.trim() + '\n\n---\n\n' + x : x + words);
    if (typeof msg.content === 'string') { msg.content = add(msg.content); return; }
    const b = Array.isArray(msg.content) && [...msg.content].reverse().find((x) => x.type === 'text');
    if (b) b.text = add(b.text); else if (Array.isArray(msg.content)) msg.content.push({ type: 'text', text: words.trim() });
  };

  /* What an expert with files of its own (profile.md, notes.md, output/) gets with a message: at the start of a
     conversation those two, and always the files the message names. ws: read(path), list(), both async. */
  BW.expertOwnFiles = async (ws, said, start) => {
    const paths = await ws.list(), text = new Map();
    for (const p of paths) text.set(p, await ws.read(p));
    const o = { paths: () => paths, read: (p) => text.get(p) };
    const own = start ? BW.expertNamedFiles('profile.md notes.md', o) : '', named = BW.expertNamedFiles(said, Object.assign({ skip: start ? ['profile.md', 'notes.md'] : [], spoken: /^output\// }, o));
    return (own ? `\n\n(Busy) Your own files, as they are now. There is no need to read them again:\n\n${own}` : '') + (named ? `\n\n(Busy) The files named here, as they are now:\n\n${named}` : '');
  };

  /* A small model can ask for the same thing again and again (Juno's home_overview, thirty times over). One per turn:
     again(call, m) gives what to say instead of running it ('' to run it), tools(list) what it may still use. A call that
     changes something, or a page in the browser, makes looking again worthwhile. */
  const LOOKS = /^(?:read_file|list_files|list_dir|use_skill)$|_(?:list|overview|get|search|find|numbers)$/;
  BW.expertRepeats = () => {
    let seen = new Map(), off = new Set(), total = 0;
    return {
      again(call, m) {
        if (!m || m.supplier !== 'local') return '';
        if (!LOOKS.test(call.name)) { seen = new Map(); off = new Set(); total = 0; return ''; }
        const key = call.name + JSON.stringify(call.input || {}), n = (seen.get(key) || 0) + 1;
        seen.set(key, n);
        if (n === 1) return '';
        // Taking a tool away makes the model read everything again (half a minute for Olaf): only from the third time on.
        if (n > 2) off.add(call.name);
        total++;
        return '(Busy) You have this already: the answer is above, and nothing has changed since. Do not ask for it again. Answer them now, or use the tool that does what they asked.';
      },
      tools: (list) => (total >= 4 ? [] : list.filter((t) => !off.has(t.name))),
    };
  };

  /* What goes out for a conversation: { system, messages }. A model on this computer reads about 700 tokens a second, and reads
     again everything after the first word that changed since last time, the tools included: they come after the system prompt.
     So what differs from one conversation to the next (the blocks marked `late`: the skill, Olaf's notes) goes at the top of the
     first message instead, and a new conversation starts in 2 seconds instead of 20. Claude gets one system prompt, in the order
     of the blocks. Older conversations have no `late` blocks: nothing changes for them. */
  BW.expertForModel = (s, m) => {
    const bare = (b) => { const { late, ...x } = b; return x; };
    const late = s.system.filter((b) => b.late), first = s.messages[0];
    if (m.supplier !== 'local' || !late.length || !first) return { system: s.system.map(bare), messages: s.messages };
    const own = late.map((b) => b.text).join('\n\n') + '\n\n---\n\n## This conversation\n\n';
    const at = typeof first.content === 'string' ? -1 : first.content.findIndex((b) => b.type === 'text'); // a photo they attached stays first
    const content = typeof first.content === 'string' ? own + first.content : at < 0 ? first.content.concat({ type: 'text', text: own }) : first.content.map((b, i) => (i === at ? Object.assign({}, b, { text: own + b.text }) : b));
    return { system: s.system.filter((b) => !b.late).map(bare), messages: [Object.assign({}, first, { content })].concat(s.messages.slice(1)) };
  };
  /* Reading ahead: a model on this computer reads what every conversation starts with while they are still typing their first
     question (the app does it, and a question asked meanwhile waits for it: desktop/main.js). Two requests that differ in their
     last word: the model then keeps its place right before it. */
  BW.expertWarm = async (create, toolsFor) => {
    const m = BW.ai.model;
    if (!m || m.supplier !== 'local' || m.cloud || !BW.ai.ready(m) || !BW.ai.warm) return false;
    const s = create();
    return BW.ai.warm(['A', 'B'].map((word) => Object.assign({ m, tools: toolsFor(m) }, BW.expertForModel(Object.assign({}, s, { messages: [{ role: 'user', content: word }] }), m)))).catch(() => false);
  };
  // For the expert's page: when it opens and when they click in the question box, at most every ten minutes. idle(): nothing is going on.
  BW.expertReadAhead = (agent, idle) => { let at = 0; return () => { if (!idle() || Date.now() - at < 600000) return; at = Date.now(); agent.warm().catch(() => {}); }; };

  // After an answer from a tool, a small model has forgotten the question: it comes once more, under the results.
  BW.expertRemind = (results, s, m, acted) => {
    const me = [...(s.view || [])].reverse().find((v) => v.role === 'me' && v.text);
    if (m && m.supplier === 'local' && me && !acted) results.push({ type: 'text', text: `(Busy) What they asked you: "${me.text.slice(0, 1500)}" Do that now, with the tool for it when something has to be saved.` });
    return results;
  };

  /* A reply that says something was saved while nothing was. Returns '' when it is fine, else { say } for the model, or
     { tell: the files } for the person when it was sent back and is still not so (tries: how often already).
     o: ws, wrote (the files written in this turn), acted (a tool changed something in this turn), saved (something was
     saved earlier in this conversation), tries. */
  // "I wrote to them on the 20th, as recorded in notes.md" is not a claim: only what the expert says it did itself.
  const SAID_FILE = /\.md[`"'*)]* (?:(?:was|is) (?:just |now )?)?(?:saved|updated|changed)\b|^\W*(?:saved|updated|added): |\bi(?:['’]ve| have)? (?:just |now )?(?:saved|updated|added|recorded|changed|corrected|replaced)\b|\b(?:was|were) (?:saved|added)\b|\b(?:has|have|is|are) (?:now |been |now been )?(?:saved|updated|added|changed|corrected|replaced)\b|opgeslagen|bijgewerkt|toegevoegd|gespeichert|aktualisiert|hinzugefügt|guardado|actualizado|añadido|salvato|aggiornato|aggiunto|salvei|atualizei|adicionei/i;
  const SAID_DONE = /\b(?:i(?:['’]ve| have) (?:just |now |also )?(?:saved|added|updated|recorded|logged|filed|corrected|noted)|ik heb [^.!?\n]{0,60}(?:opgeslagen|toegevoegd|bijgewerkt|genoteerd)|ich habe [^.!?\n]{0,80}(?:gespeichert|hinzugefügt|aktualisiert|eingetragen)|he (?:guardado|añadido|actualizado|anotado)|ho (?:salvato|aggiunto|aggiornato|annotato)|(?:salvei|adicionei|atualizei|registrei|anotei))(?![\p{L}])/iu;
  const SAID_FIRST = /\bi (?:just |now )?(?:saved|added|updated|recorded|logged|filed|corrected|noted)\b/i;
  const NOT = /\bnot\b|n['’]t\b|\b(?:niet|geen|nicht|kein\w*|no|non|não|never)\b/iu;
  BW.expertClaim = async (said, o) => {
    const named = [...new Set(String(said).match(/(?<![\p{L}\p{N}/])(?:output\/[\p{L}\p{N}_.,()-]+|profile|notes)\.md\b/gu) || [])];
    const lines = String(said).split(/(?<=[.!?])\s|\n/), claims = (p) => lines.some((l) => l.includes(p) && SAID_FILE.test(l));
    const off = [];
    for (const p of named) {
      if (o.wrote.has(p)) continue;
      const there = String((await o.ws.read(p)) || '').trim();
      // "output/plan.md is not there yet" is the truth.
      if (!there && lines.some((l) => l.includes(p) && NOT.test(l))) continue;
      if (there ? claims(p) && !(o.tries && o.saved) : p.startsWith('output/') || claims(p)) off.push(p);
    }
    if (off.length) {
      if (o.tries >= 2) return { tell: off.join(', ') };
      const it = off.length === 1;
      return { say: `(Busy) Your reply says ${off.join(' and ')} ${it ? 'is' : 'are'} saved, but nothing was written there in this turn. If it has to be, do it now (call append_file or edit_file for a file that exists, write_file for a new one), then give your whole answer again. If it was not meant to be saved, or it was done earlier, give your whole answer again without saying you saved it now.` };
    }
    if (!o.acted && !o.saved && !o.wrote.size && (SAID_DONE.test(said.slice(0, 300)) || SAID_FIRST.test(said.slice(0, 120)))) {
      if (o.tries >= 1) return { tell: '' };
      return { say: '(Busy) Your reply says you saved something, but no tool saved anything in this conversation. If they agreed to it, save it now with the right tool, then give your whole answer again. If they still have to agree, give your whole answer again, say it is not saved yet, and ask them. If they asked for nothing to be saved, only give your whole answer again.' };
    }
    return '';
  };
  // i18n: end
  // Under a reply that says saved when it is not so.
  BW.expertNotSaved = (files) => '\n\n*⚠️ ' + (files ? BW.t('Busy checked: nothing was saved in {0} just now.').replace('{0}', files) : BW.t('Busy checked: nothing was saved just now.')) + '*';
})();
