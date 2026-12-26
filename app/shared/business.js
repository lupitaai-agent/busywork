/* What only Busy Business does, on top of the shared core. Busy Business's own pages load this right after core.js;
   the other suites never do (build.py, BUSINESS_SHARED), so nothing here can change them.
     1. The look: light, unless the owner chose dark.
     2. Dates: every date field reads and writes day first, in the language Busy speaks.
     3. Side panels: nothing is saved before Save; Cancel throws away what was typed; closing asks first.
     4. Who did this: "Made by Olaf", "You", "Olaf, edited by you", and one list of statuses.
     5. Reports: the decisions in them, the owner's answers, and the week's three actions.
     6. Activity: what Olaf did, does and plans, read from what is already in the folder.
     7. The assistant's own plan (a file he saves), and the owner's pause (Claude/PAUSE).
     8. Hints in the tools, and the small decisions in them (a renewal, low stock).
   What 4 and 5 need to remember is in one optional collection, "busy-review" (DATA.md). No other record is touched. */
(function () {
  'use strict';
  const BW = window.BW, { $, $$, esc } = BW;
  const clone = (x) => JSON.parse(JSON.stringify(x || {}));
  const t = (s) => BW.t(s);
  const biz = (BW.biz = {});

  // ---------- 1. the look ----------
  // Without a choice by the owner the app is light, also on a computer set to dark. Who chose dark keeps dark.
  const stored = () => { try { return localStorage.getItem('bw.theme') || ''; } catch (e) { return ''; } };
  const theme = () => (stored() === 'dark' ? 'dark' : 'light');
  const applyTheme = () => {
    document.documentElement.dataset.theme = theme();
    const b = $('[data-theme-btn]');
    if (!b || !b.dataset) return;
    b.textContent = theme() === 'dark' ? '🌙' : '☀️';
    b.title = t(theme() === 'dark' ? 'Switch to light' : 'Switch to dark');
    b.setAttribute('aria-label', b.title);
  };
  applyTheme();
  BW.cycleTheme = () => {
    const next = theme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('bw.theme', next); } catch (e) { /* private window */ }
    applyTheme();
    BW.toast(next === 'dark' ? 'Dark mode' : 'Light mode', next === 'dark' ? '🌙' : '☀️');
  };
  const boot = BW.boot;
  // One pattern for the window's title, on every page: "Time Tracker · Busy Business".
  const title = (o) => {
    const app = o && o.app && (BW.apps || []).find((a) => a.id === o.app), name = app ? app.name : (document.body.dataset.title || (BW.parts().find((p) => p.id === BW.part) || {}).name || '');
    if (name) document.title = `${t(name)} · Busy Business`;
  };
  BW.boot = (o) => { const done = boot(o); applyTheme(); title(o); return done; }; // the rail with its button is there by now

  // ---------- 2. dates ----------
  const two = (n) => String(n).padStart(2, '0');
  const real = (y, m, d) => { const x = new Date(y, m - 1, d); return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d ? `${y}-${two(m)}-${two(d)}` : null; };
  const plainText = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f.]/g, '');
  const monthNames = () => ['en-GB', BW.locale()].flatMap((l) => ['long', 'short'].flatMap((w) => Array.from({ length: 12 }, (_, i) => [plainText(new Date(2026, i, 15).toLocaleDateString(l, { month: w })), i + 1])));
  /* What someone typed, as YYYY-MM-DD: '' for nothing, null when it is not a date. Always day first:
     26 Dec 2026, 26 december, 26-12-2026, 26/12/26, 26.12; and year first when the year is written in full. */
  biz.parseDate = (text) => {
    const s = String(text || '').normalize('NFKC').trim();
    if (!s) return '';
    const year = (y) => (y ? (y.length <= 2 ? 2000 + Number(y) : Number(y)) : Number(BW.today().slice(0, 4)));
    let m = s.match(/^(\d{4})\D+(\d{1,2})\D+(\d{1,2})\D*$/);
    if (m) return real(Number(m[1]), Number(m[2]), Number(m[3]));
    m = s.match(/^(\d{1,2})[\s./-]+(\d{1,2})(?:[\s./-]+(\d{4}|\d{2}))?\.?$/);
    if (m) return real(year(m[3]), Number(m[2]), Number(m[1]));
    m = plainText(s).replace(/\bde\b/g, ' ').match(/^(\d{1,2})[\s-]*([^\d\s-]{3,})[\s-]*(\d{4}|\d{2})?$/);
    if (!m) return null;
    const hit = monthNames().find(([n]) => n === m[2]) || monthNames().find(([n]) => n.startsWith(m[2]));
    return hit ? real(year(m[3]), hit[1], Number(m[1])) : null;
  };

  /* A date field: what the owner sees is a text field with the date in words and a calendar. The page's own
     input type=date stays where it was, hidden, and keeps the value as YYYY-MM-DD: every tool still reads
     .value, [name] and the input and change events of that one. */
  const native = window.HTMLInputElement && Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  function dateField(el) {
    if (el.dataset.dt) return;
    el.dataset.dt = '1';
    const box = document.createElement('span');
    box.className = 'dt'; box.setAttribute('translate', 'no');
    const text = document.createElement('input');
    text.type = 'text'; text.className = `${el.className} dt-in`.trim(); text.autocomplete = 'off';
    text.placeholder = t('Day, month, year');
    const label = el.getAttribute('aria-label'); if (label) text.setAttribute('aria-label', label);
    if (el.title) text.title = el.title;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'dt-btn'; btn.textContent = '📅'; btn.setAttribute('aria-label', t('Open the calendar')); btn.setAttribute('aria-haspopup', 'dialog');
    const had = document.activeElement === el;
    el.before(box); box.append(text, btn, el);
    el.style.display = 'none'; el.tabIndex = -1;
    const get = () => native.get.call(el);
    const show = () => { text.value = get() ? BW.fmtDate(get()) : ''; text.removeAttribute('aria-invalid'); };
    // A tool that fills in the date itself ("+14 days") changes what is on screen too.
    Object.defineProperty(el, 'value', { configurable: true, get, set(v) { native.set.call(el, v); show(); } });
    const commit = (iso) => {
      if (iso === get()) return;
      native.set.call(el, iso);
      el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const done = () => { const iso = biz.parseDate(text.value); if (iso === null) { text.setAttribute('aria-invalid', 'true'); return; } commit(iso); show(); };
    text.addEventListener('input', (e) => {
      e.stopPropagation(); // half a date is not a change yet
      text.removeAttribute('aria-invalid');
      const iso = biz.parseDate(text.value);
      if (iso === '' || (iso && /\d{4}/.test(text.value))) commit(iso);
    });
    text.readDate = done;
    text.addEventListener('change', (e) => { e.stopPropagation(); done(); });
    text.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); if (e.key === 'ArrowDown') { e.preventDefault(); calendar(); } });
    const calendar = () => openCalendar(btn, get(), (iso) => { commit(iso); show(); text.focus(); });
    btn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); calendar(); };
    show();
    if (had) text.focus();
  }

  let closeCalendar = null;
  function openCalendar(btn, iso, pick) {
    if (closeCalendar) { closeCalendar(); return; }
    let day = iso || BW.today();
    const cal = document.createElement('div');
    cal.className = 'dt-cal card'; cal.setAttribute('role', 'dialog'); cal.setAttribute('aria-label', t('Pick a date')); cal.setAttribute('translate', 'no');
    const draw = (focus) => {
      const [y, m] = day.split('-').map(Number), first = (new Date(y, m - 1, 1).getDay() + 6) % 7, n = new Date(y, m, 0).getDate();
      const wd = Array.from({ length: 7 }, (_, i) => BW.fmtDate(`2024-01-0${i + 1}`, { weekday: 'short' })); // 1 January 2024 was a Monday
      cal.innerHTML = `<div class="dt-h"><button type="button" class="icon-btn" data-m="-1" aria-label="${esc(t('Previous month'))}">‹</button><b aria-live="polite">${esc(BW.fmtDate(day, { month: 'long', year: 'numeric' }))}</b><button type="button" class="icon-btn" data-m="1" aria-label="${esc(t('Next month'))}">›</button></div>
        <div class="dt-g">${wd.map((w) => `<small>${esc(w)}</small>`).join('')}${'<i></i>'.repeat(first)}${Array.from({ length: n }, (_, i) => { const d = `${y}-${two(m)}-${two(i + 1)}`; return `<button type="button" data-d="${d}" tabindex="${d === day ? 0 : -1}" aria-label="${esc(BW.fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}" aria-pressed="${d === iso}"${d === BW.today() ? ' class="now" aria-current="date"' : ''}>${i + 1}</button>`; }).join('')}</div>
        <div class="dt-f"><button type="button" class="btn btn-ghost" data-d="${BW.today()}">${esc(t('Today'))}</button><button type="button" class="btn btn-ghost" data-d="">${esc(t('No date'))}</button></div>`;
      if (focus) { const b = $(`.dt-g [data-d="${day}"]`, cal); if (b) b.focus(); }
    };
    const month = (n) => { const [y, m, d] = day.split('-').map(Number), x = new Date(y, m - 1 + n, 1); day = `${x.getFullYear()}-${two(x.getMonth() + 1)}-${two(Math.min(d, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()))}`; };
    const close = () => { window.removeEventListener('keydown', key, true); window.removeEventListener('mousedown', away, true); window.removeEventListener('resize', close); cal.remove(); closeCalendar = null; };
    // On window, so Escape closes the calendar and not the panel it stands in.
    const key = (e) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); btn.focus(); return; }
      if (e.key === 'Tab' && cal.contains(e.target)) {
        const f = $$('button', cal).filter((b) => b.tabIndex >= 0), at = f.indexOf(e.target);
        e.stopImmediatePropagation(); e.preventDefault(); f[(at + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); return;
      }
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!cal.contains(e.target) || !(step || e.key === 'PageUp' || e.key === 'PageDown')) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (step) day = BW.addDays(day, step); else month(e.key === 'PageUp' ? -1 : 1);
      draw(true);
    };
    const away = (e) => { if (!cal.contains(e.target) && e.target !== btn) close(); };
    cal.onclick = (e) => {
      e.preventDefault();
      const m = e.target.closest('[data-m]'), d = e.target.closest('[data-d]');
      if (m) { month(Number(m.dataset.m)); draw(); $(`[data-m="${m.dataset.m}"]`, cal).focus(); }
      if (d) { close(); pick(d.dataset.d); }
    };
    draw();
    (btn.closest('.drawer-wrap, .modal-wrap') || document.body).append(cal);
    const at = btn.getBoundingClientRect(), w = cal.offsetWidth, h = cal.offsetHeight;
    cal.style.left = Math.max(8, Math.min(at.right - w, innerWidth - w - 8)) + 'px';
    cal.style.top = (at.bottom + h + 8 > innerHeight ? Math.max(8, at.top - h - 6) : at.bottom + 6) + 'px';
    window.addEventListener('keydown', key, true); window.addEventListener('mousedown', away, true); window.addEventListener('resize', close);
    closeCalendar = close;
    draw(true);
  }
  if (window.MutationObserver && native && document.querySelectorAll) {
    const all = (root) => { if (root.matches && root.matches('input[type="date"]')) dateField(root); if (root.querySelectorAll) root.querySelectorAll('input[type="date"]').forEach(dateField); };
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.isConnected) all(n); }))).observe(document.documentElement, { childList: true, subtree: true });
    all(document);
  }
  // The first date on a form that Busy cannot read: focused, with an example. True when there is one.
  biz.badDate = (root) => {
    $$('.dt-in', root).forEach((x) => x.readDate && x.readDate()); // also when the field still has the cursor
    const el = $('.dt-in[aria-invalid="true"]', root);
    if (!el) return false;
    el.focus(); BW.toast(t('That date is not clear. Write it like {0}.').replace('{0}', BW.fmtDate(BW.today())), '📅');
    return true;
  };

  // ---------- 3. saving ----------
  // Forms with something typed and not saved: closing the window or going to another page asks first.
  const unsaved = new Set();
  biz.guard = (isDirty) => { unsaved.add(isDirty); return () => unsaved.delete(isDirty); };
  window.addEventListener('beforeunload', (e) => { if ([...unsaved].some((f) => f())) { e.preventDefault(); e.returnValue = ''; } });
  // "Save your changes?": 'keep', 'discard' or 'save'.
  biz.leave = (thing, isNew) => new Promise((res) => {
    let said = 'keep';
    const say = (v) => () => { said = v; };
    const words = !thing ? t('You changed something here and it is not saved yet.') : t(isNew ? 'This {0} is new and not saved yet.' : 'You changed this {0} and haven’t saved yet.').replace('{0}', t(thing));
    BW.modal({ title: 'Save your changes?', body: `<p id="leave-why">${esc(words)}</p>`, onClose: () => res(said),
      actions: [{ label: 'Keep editing', kind: 'ghost' }, { label: 'Discard changes', onClick: say('discard') }, { label: isNew && thing ? `Save ${esc(thing)}` : 'Save changes', kind: 'primary', onClick: say('save') }] });
    // Read out at once by a screen reader.
    const box = $$('.modal').pop();
    if (box && box.setAttribute) { box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-describedby', 'leave-why'); }
  });
  biz.clock = () => new Date().toLocaleTimeString(BW.locale(), { hour: '2-digit', minute: '2-digit' });

  /* One record in a side panel, with Save and Cancel. The same call as the shared recordDrawer, so every tool keeps
     its own fields and extras. Extra here:
       noun        what Save calls it ("Save expense"); the title in small letters when left out
       needs       what to say when there is not enough to save yet
       beforeSave  (r) work that belongs to saving, such as filing the photo; false stops the save
       onUndo      (r, before) puts back what onClose did besides the record
       statusOf    (r) the status pill beside the author, for tools that have one */
  let formN = 0;
  BW.recordDrawer = ({ collection, rec, fields, title, newTitle, top, bottom, bind, isComplete, onSaved, onClose, deleteLabel = 'Delete', confirmDelete, canDelete, noun, needs, beforeSave, onUndo, touched, statusOf }) => {
    const before = clone(rec), r = clone(rec), isNew = !r.id, id = `rec-${++formN}`;
    const complete = isComplete || ((x) => !!String(x[fields[0].k] || '').trim());
    const thing = noun || String(title).replace(/^[^\p{L}]+/u, '').toLowerCase(), Thing = thing.charAt(0).toUpperCase() + thing.slice(1);
    const box = document.createElement('div');
    let base = null, extra = !!touched, closing = false, busy = false;
    const form = () => $('[data-form]', box);
    const values = () => BW.readFields(form(), {});
    const changed = () => { const now = values(); return Object.keys(now).filter((k) => JSON.stringify(now[k]) !== JSON.stringify(base[k])); };
    const dirty = () => !closing && !!base && (extra || changed().length > 0 || !!$('.dt-in[aria-invalid="true"]', box));
    const unguard = biz.guard(dirty);
    let result = null, after = null;
    // The keyboard goes back to what opened the panel, also when the list behind it was drawn again.
    const opener = document.activeElement, mark0 = opener && opener.dataset ? ['id', 'new', 'newp', 'e'].filter((k) => k in opener.dataset).map((k) => [k, opener.dataset[k]])[0] : null;
    const back = () => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const el = opener && opener.isConnected ? opener : mark0 && $$(`[data-${mark0[0]}]`).find((e) => e.dataset[mark0[0]] === mark0[1]);
      if (el && el.focus) el.focus({ preventScroll: true });
    };
    const finish = (rec2) => { closing = true; result = rec2; d.close(); return after; };
    const d = BW.drawer({ title: isNew ? newTitle || title : title, body: box,
      beforeClose: () => { if (closing || !dirty()) return true; ask(); return false; },
      onClose: () => { closing = true; unguard(); after = onClose ? onClose(result || clone(before)) : null; Promise.resolve(after).catch(() => {}).then(() => [0, 200, 600].forEach((ms) => setTimeout(back, ms))); } });
    const ask = async () => { const say = await biz.leave(thing, isNew); if (say === 'discard') finish(clone(before)); if (say === 'save') save(); };
    const pill = BW.html(`<span class="head-pill pills">${isNew ? biz.status('draft') : ''}</span>`); d.head.after(pill);
    if (!isNew) biz.load().then(() => { pill.innerHTML = biz.by(collection, before) + (statusOf ? statusOf(before) : ''); }).catch(() => {});

    const foot = BW.html(`<div class="drawer-foot"><span class="save-state" data-state role="status"></span><div class="spacer"></div>
      <button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="submit" form="${id}" class="btn btn-primary" data-save>${isNew ? `Save ${esc(thing)}` : 'Save changes'}</button></div>`);
    d.el.querySelector('.drawer').classList.add('has-foot');
    d.el.querySelector('.drawer').append(foot);
    const paint = () => {
      const ch = changed(), st = $('[data-state]', foot), on = dirty();
      if (!isNew) $$('[name], [data-name], [data-multi]', form()).forEach((el) => { const f = el.closest('.field'); if (f) f.classList.toggle('is-changed', ch.includes(el.name || el.dataset.name || el.dataset.multi)); });
      const say = isNew ? 'Not saved yet' : on ? 'Unsaved changes' : 'All changes saved';
      if (st.textContent !== t(say)) st.textContent = say;
      st.classList.toggle('open', isNew || on);
    };
    const mark = () => { extra = true; paint(); };

    async function save() {
      if (busy || closing || biz.badDate(box)) return;
      if (!isNew && !dirty()) { finish(clone(before)); return; }
      const next = BW.readFields(form(), clone(r));
      if (!complete(next)) {
        const empty = $$('input[name], textarea[name]', form()).find((el) => !el.value.trim());
        const f = empty && (empty.dataset.dt ? empty.parentElement.querySelector('.dt-in') : empty); if (f) f.focus();
        BW.toast(needs || t('Fill in “{0}” first.').replace('{0}', t(fields[0].label)), '✏️'); return;
      }
      busy = true;
      try {
        if (beforeSave && (await beforeSave(next)) === false) return;
        await BW.store.put(collection, next);
      } catch (e) { BW.error(e); return; } finally { busy = false; }
      Object.assign(r, next);
      const mark1 = isNew ? null : await biz.touched(collection, r).catch(() => null);
      if (onSaved) onSaved(r, isNew);
      BW.toast(`${esc(Thing)} saved`, '✓', { label: 'Undo', run: async () => {
        try {
          if (isNew) await BW.store.remove(collection, r.id); else await BW.store.put(collection, clone(before));
          if (mark1) await BW.store.remove(REVIEW, mark1.id);
          if (onUndo) await onUndo(r, before);
          if (onClose) await onClose(isNew ? Object.assign({}, r, { deleted: true }) : clone(before));
          BW.toast(isNew ? 'Not saved after all' : 'Back to how it was', '↩️');
        } catch (e) { BW.error(e); }
      } });
      await finish(r);
    }

    const draw = () => {
      box.innerHTML = `${top ? top(r) : ''}<form data-form id="${id}" novalidate>${BW.fieldsHtml(fields, r)}</form>${bottom ? bottom(r) : ''}
        ${isNew ? '' : `<details class="more-actions"><summary>More actions</summary><button type="button" class="btn btn-ghost btn-danger" data-del>🗑️ ${deleteLabel}</button></details>`}`;
      const f = form();
      BW.bindChips(f);
      f.addEventListener('input', paint); f.addEventListener('change', paint); f.addEventListener('click', () => setTimeout(() => { if (!closing) paint(); }));
      f.onsubmit = (e) => { e.preventDefault(); save(); };
      const del = $('[data-del]', box);
      if (del) del.onclick = async () => {
        if (canDelete && !(await canDelete(r))) return;
        if (confirmDelete && !(await BW.confirm(confirmDelete, { ok: deleteLabel, danger: true, title: `${deleteLabel}?` }))) return;
        const gone = Object.assign(clone(before), { deleted: true });
        if (confirmDelete) {
          try { await BW.store.remove(collection, before.id); } catch (e) { BW.error(e); return; }
          await finish(gone); BW.toast('Gone!', '🗑️'); return;
        }
        await BW.removeWithUndo(collection, clone(before), title, (back) => { if (back && onClose) onClose(back); });
        await finish(gone);
      };
      base = base || values();
      if (bind) bind(box, r, mark);
      paint();
    };
    $('[data-cancel]', foot).onclick = () => finish(clone(before));
    draw();
    if (isNew) { const f = $('input, textarea', form()); if (f) f.focus(); }
    else { const p = d.el.querySelector('.drawer'); if (p && p.setAttribute) { p.setAttribute('tabindex', '-1'); p.focus({ preventScroll: true }); } } // the keyboard is in the panel, not behind it
    return { drawer: d, rec: r, redraw: () => { BW.readFields(form(), r); draw(); } };
  };

  // ---------- 4. who did this ----------
  const REVIEW = 'busy-review';
  let marks = { made: new Map(), edited: new Map(), answers: new Map(), since: '' }, links = new Map();
  biz.load = async () => {
    const [list, plan, posts] = await Promise.all([REVIEW, 'mktplan', 'mktcontent'].map((n) => BW.store.all(n)));
    const m = { made: new Map(), edited: new Map(), answers: new Map(), since: '' };
    for (const x of list) {
      if (x.kind === 'made') m.made.set(`${x.collection}/${x.recordId}`, x);
      else if (x.kind === 'edited') m.edited.set(`${x.collection}/${x.recordId}`, x);
      else if (x.kind === 'answer' || x.kind === 'seen') m.answers.set(x.id, x);
      else if (x.kind === 'since') m.since = x.at;
    }
    marks = m;
    links = new Map(plan.map((x) => ['plan:' + x.id, ['mktplan', x]]).concat(posts.map((x) => ['content:' + x.id, ['mktcontent', x]])));
    // From this moment on Busy knows who made a record; before it, a label would be a guess.
    if (!m.since && !BW.store.readOnly) {
      m.since = new Date().toISOString();
      await BW.store.put(REVIEW, { id: 'since', kind: 'since', at: m.since }).catch(() => {});
    }
    return m;
  };
  // 'olaf', 'both' (Olaf made it, the owner changed it), 'you', or '' when nobody can say.
  biz.author = (collection, x) => {
    if (!x) return '';
    if (collection === 'tasks' && x.link && links.has(x.link)) { const [c, y] = links.get(x.link); return biz.author(c, y); }
    const at = `${collection}/${x.id}`, ed = marks.edited.get(at);
    const olaf = collection === 'olaf-files' || marks.made.has(at) || x.by === 'olaf' || x.fromAI || (collection === 'tasks' && /^From Olaf: /.test(x.notes || ''));
    // A file Olaf wrote again after the owner changed it is his work again.
    if (olaf) return ed && (collection !== 'olaf-files' || ed.at >= (x.updatedAt || '')) ? 'both' : 'olaf';
    return !x.example && marks.since && x.createdAt && x.createdAt >= marks.since ? 'you' : '';
  };
  const WHO = { olaf: ['by-olaf', '◆', 'Made by Olaf'], both: ['by-both', '◆', 'Olaf, edited by you'], you: ['by-you', '○', 'You'] };
  // By which way Olaf's work came in: the assistant ('grokbot', 'claude') or the chat in Busy ('here': on this computer, 'busy': a paid model).
  const VIA = { grokbot: ['Made by Grok Bot', 'Grok Bot, edited by you'], claude: ['Made in the Claude app', 'Claude app, edited by you'], here: ['Olaf, on this computer', 'Olaf on this computer, edited by you'], busy: ['Olaf, in Busy', 'Olaf in Busy, edited by you'] };
  biz.words = (who, via) => (WHO[who] ? (VIA[via] && who === 'olaf' ? VIA[via][0] : VIA[via] && who === 'both' ? VIA[via][1] : WHO[who][2]) : '');
  biz.label = (who, via) => (WHO[who] ? `<span class="pill ${WHO[who][0]}"><i aria-hidden="true">${WHO[who][1]}</i><span>${biz.words(who, via)}</span></span>` : '');
  biz.via = (collection, x) => { if (!x) return ''; if (collection === 'tasks' && x.link && links.has(x.link)) return biz.via(...links.get(x.link)); return (marks.made.get(collection === 'olaf-files' ? 'olaf-files/' + x.path : `${collection}/${x.id}`) || {}).via || ''; };
  biz.viaModel = (m) => (m && m.supplier === 'local' && !m.cloud ? 'here' : 'busy');
  // A file of Olaf's was written: by whom. The newest writer counts.
  biz.came = async (path, via) => { if (!via || ((marks.made.get('olaf-files/' + path) || {}).via) === via) return; const id = 'made-olaf-files-' + path.replace(/[^\w.-]+/g, '_'), x = { id, kind: 'made', collection: 'olaf-files', recordId: path, by: 'olaf', via, at: new Date().toISOString() }; try { await BW.store.put(REVIEW, x); marks.made.set('olaf-files/' + path, x); } catch (e) { console.warn('Label skipped', e); } };
  // For a narrow place: only the mark, with the words for a screen reader and on hover.
  biz.mark = (who) => (WHO[who] ? `<span class="who-mark ${WHO[who][0]}" role="img" aria-label="${WHO[who][2]}" title="${WHO[who][2]}">${WHO[who][1]}</span>` : '');
  // What it came from: the card or the conversation that made it, or the report a task was taken from.
  biz.cameFrom = (collection, x) => {
    const rep = String(x.notes || '').match(/“([^”]+)”\s*\((output\/[^)\s]+\.md)\)/);
    if (rep) return { text: rep[1], href: biz.reportHref(rep[2]) };
    const m = marks.made.get(`${collection}/${x.id}`);
    return m && m.from ? { text: m.from, href: '' } : null;
  };
  /* Where a task stands, in the one list of statuses: done, approved by the owner, waiting on the owner (their own
     task that is due), or a draft. */
  biz.taskStatus = (x) => (x.status === 'done' ? 'done' : biz.answerOf({ id: 'answer-task-' + x.id }) ? 'approved'
    : x.due && x.due <= BW.today() && !['olaf', 'both'].includes(biz.author('tasks', x)) ? 'waiting' : 'draft');
  biz.approveTask = async (x, after) => {
    const id = 'answer-task-' + x.id;
    await BW.store.put(REVIEW, { id, kind: 'answer', path: 'Project Board', report: 'Project Board', title: x.title, answer: 'approved', at: new Date().toISOString() });
    await biz.load(); if (after) await after();
    BW.toast('Approved. Olaf reads your answer next time; nothing else happens by itself.', '✓', { label: 'Undo', run: () => biz.undecide(id, after) });
  };
  biz.by = (collection, x) => biz.label(biz.author(collection, x), biz.via(collection, x));
  const STATUS = { draft: 'Draft', waiting: 'Waiting on you', approved: 'Approved', done: 'Done', outdated: 'Outdated', parked: 'Parked', declined: 'Declined' };
  biz.status = (k) => (STATUS[k] ? `<span class="pill st-${k}">${STATUS[k]}</span>` : '');

  const note = async (kind, collection, id, more) => BW.store.put(REVIEW, Object.assign({ id: `${kind}-${collection}-${id}`, kind, collection, recordId: id, at: new Date().toISOString() }, more));
  // The owner changed a record by hand: noted only when Olaf made it.
  biz.touched = async (collection, x) => {
    await biz.load();
    if (biz.author(collection, x) !== 'olaf') return null;
    return note('edited', collection, x.id);
  };
  /* Runs a piece of Olaf's work (a card the owner approved, a step in the chat) and notes which records it created. */
  let made = null;
  const put = BW.store.put, putMany = BW.store.putMany;
  const NOT_WORK = new Set([REVIEW, 'olaf-files', 'olaf-sessions', 'olaf-setup']);
  const seen = (list, name, recs) => { if (list && !NOT_WORK.has(name)) recs.forEach((x) => { if (x.by !== 'olaf') list.push([name, x.id]); }); };
  BW.store.put = async (name, x) => { const list = made, fresh = !x.id, out = await put(name, x); if (fresh) seen(list, name, [x]); return out; };
  BW.store.putMany = async (name, recs) => { const list = made, fresh = recs.filter((x) => !x.id), out = await putMany(name, recs); seen(list, name, fresh); return out; };
  biz.during = async (from, run, via) => {
    const outer = made, list = (made = []);
    try { return await run(); } finally {
      made = outer;
      for (const [c, id] of list) await note('made', c, id, { by: 'olaf', from: String(from || '').slice(0, 160), ...(via ? { via } : {}) }).catch((e) => console.warn('Label skipped', e));
    }
  };

  // ---------- 5. reports and their decisions ----------
  const NAMED = { 'output/brand-on-a-page.md': 'brand-session', 'output/positioning.md': 'brand-positioning' };
  const SKILLS = ['brand-health', 'local-presence', 'category-entry-points', 'customer-research', 'distinctive-assets', 'brand-positioning', 'brand-session', 'pr-local-press'];
  // Reports written before the block, known by words in their names.
  const WORDS = [[/brand-assets|distinctive/, 'distinctive-assets'], [/brand-health|comes-to-mind|mental-availability/, 'brand-health'], [/buying-moments|entry-points/, 'category-entry-points'],
    [/local-presence|findab|easy-to-find/, 'local-presence'], [/customer-research|interviews|survey/, 'customer-research'], [/press|pr-plan/, 'pr-local-press']];
  const short = (text, n) => (text.length > n ? text.slice(0, n).replace(/\s+\S*$/, '') + '…' : text);
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };
  // "sales_pitch_14dec2026" reads "Sales pitch 14 Dec 2026"; the file keeps its name.
  biz.readable = (name) => {
    const s = name.replace(/[_-]+/g, ' ').replace(/(\d{1,2})\s?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s?(\d{4})/gi, (a, d, m, y) => `${Number(d)} ${m[0].toUpperCase()}${m.slice(1).toLowerCase()} ${y}`)
      .replace(/(\d{4}) (\d{2}) (\d{2})/, (a, y, m, d) => (real(Number(y), Number(m), Number(d)) ? BW.fmtDate(`${y}-${m}-${d}`) : a)).trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  // "sales_pitch_14dec2026" carries its day too.
  const MONTHS = 'janfebmaraprmayjunjulaugsepoctnovdec';
  const dayIn = (name) => { const m = name.match(/(?:^|[^a-z\d])(\d{1,2})[_-]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[_-]?(\d{4})(?!\d)/i); return m && Number(m[1]) >= 1 && Number(m[1]) <= 31 ? `${m[3]}-${two(MONTHS.indexOf(m[2].toLowerCase()) / 3 + 1)}-${two(Number(m[1]))}` : ''; };
  biz.parseReport = (f) => {
    const text = String(f.content || ''), m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/), fm = {};
    if (m) m[1].split('\n').forEach((l) => { const kv = l.match(/^([a-z-]+):\s*(.*)$/i); if (kv) fm[kv[1].toLowerCase()] = kv[2].trim(); });
    const body = m ? text.slice(m[0].length) : text, name = f.path.replace(/^output\//, '').replace(/\.md$/i, '');
    const skill = fm.skill || NAMED[f.path] || SKILLS.find((s) => name.startsWith(s + '-')) || (WORDS.find(([re]) => re.test(name)) || [])[1] || '';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(fm.date || '') ? fm.date : (name.match(/\d{4}-\d{2}-\d{2}/) || [])[0] || dayIn(name) || String(f.updatedAt || f.createdAt || '').slice(0, 10);
    const h1 = ((body.match(/^#\s+(.+)$/m) || [])[1] || '').trim();
    const title = h1 && !/^\S*[_-]\S*$/.test(h1) ? h1 : biz.readable(h1 || name.replace(/-\d{4}-\d{2}-\d{2}$/, ''));
    const first = body.replace(/^#.*$/gm, '').split(/\n\s*\n/).map((x) => x.replace(/[*_>#`-]/g, '').trim()).find((x) => x.length > 20) || '';
    const r = { id: f.id, path: f.path, skill, date, title, headline: fm.headline || '', summary: fm.headline || short(first, 160), score: /^\D{0,2}\d/.test(fm.score || '') ? fm.score : '',
      at: f.updatedAt || f.createdAt || '', updatedAt: f.updatedAt || '', next: fm.next || '', goal: fm.goal || '', body, stored: f.status || '', topic: skill || name.toLowerCase().replace(/[_-]?\d{1,2}[a-z]{3,9}\d{4}|[_-]?\d{4}-\d{2}-\d{2}/g, '') };
    return Object.assign(r, decisionsIn(r));
  };
  // The heading Olaf puts above the decisions, in the languages he writes in.
  const HEAD = /^(#{1,6})\s*(?:\d+[.)]\s*)?(?:your decisions?|decisions for you|jouw beslissingen|beslissingen voor jou|deine entscheidungen|entscheidungen für dich|ihre entscheidungen|tus decisiones|sus decisiones|le tue decisioni|suas decisões|あなたの判断|決めること|결정할 일)\s*:?\s*#*\s*$/i;
  // The heading above the three things to do this week, in a note Olaf saved (DATA.md, "This week").
  const TOP3 = /^(#{1,6})\s*(?:(?:the|your|this week['’]?s?)\s+)?(?:top (?:3|three)(?: (?:actions?|this week|for this week))?|three actions(?: (?:this week|for this week))?|this week in three actions)\s*:?\s*#*\s*$/i;
  const weekIn = (r) => {
    const lines = r.body.split(/\r?\n/), at = lines.findIndex((l) => TOP3.test(l.trim())), items = [];
    if (at < 0) return items;
    for (const l of lines.slice(at + 1)) {
      if (/^#{1,6}\s/.test(l)) break;
      const m = l.match(/^ {0,3}(?:\d+[.)]|[-*+])\s+(.+)$/);
      if (m) items.push(m[1]); else if (items.length && l.trim()) items[items.length - 1] += ' ' + l.trim();
    }
    return items.slice(0, 3).map((s) => {
      const from = (s.match(/output\/[\w.-]+?\.md/) || [])[0] || '';
      s = clean(s.replace(/\s*\(?(?:from:?\s*)?\[?`?output\/[\w.-]+?\.md`?\]?\)?\.?/ig, '')) && s.replace(/\s*\(?(?:from:?\s*)?\[?`?output\/[\w.-]+?\.md`?\]?\)?\.?/ig, '');
      const bold = s.match(/^(?:\*\*|__)(.+?)(?:\*\*|__)[\s:.,–-]*(.*)$/), cut = bold || s.match(/^(.{8,140}?)(?:[.:]\s+|\s+[–-]\s+)(.+)$/);
      return { title: clean(cut ? cut[1] : s).replace(/[.:]$/, ''), why: clean(cut ? cut[2] : ''), from };
    }).filter((x) => x.title);
  };
  const clean = (s) => s.replace(/^\[[ x]\]\s*/i, '').replace(/\*\*|__|`/g, '').trim();
  function decisionsIn(r) {
    const lines = r.body.split(/\r?\n/), at = lines.findIndex((l) => HEAD.test(l.trim())), items = [];
    let shown = r.body;
    if (at >= 0) {
      const level = lines[at].trim().match(/^#+/)[0].length;
      let end = lines.findIndex((l, i) => i > at && (/^#{1,6}\s/.test(l) && l.match(/^#+/)[0].length <= level));
      if (end < 0) end = lines.length;
      for (const l of lines.slice(at + 1, end)) {
        const m = l.match(/^ {0,3}(?:\d+[.)]|[-*+])\s+(.+)$/);
        if (m) items.push([m[1]]); else if (items.length && l.trim()) items[items.length - 1].push(l.trim().replace(/^[-*+]\s+/, ''));
      }
      if (items.length) shown = lines.slice(0, at).concat(lines.slice(end)).join('\n');
    }
    const decisions = items.map(([first, ...rest]) => {
      const bold = first.match(/^(?:\[[ x]\]\s*)?(?:\*\*|__)(.+?)(?:\*\*|__)[\s:.,–-]*(.*)$/i);
      let title = clean(bold ? bold[1] : first), why = bold ? bold[2] : '';
      const later = !bold && title.match(/^(.+?)\s*[.:(–-]\s*(parked\b.*)$/i); // "Post twice. Parked: later."
      if (later) { title = later[1]; why = later[2].replace(/\)$/, ''); }
      if (!bold && !later) { const cut = title.match(/^(.{12,140}?)(?::\s+|\.\s+|\s+[–-]\s+)(.+)$/); if (cut) { title = cut[1]; why = cut[2]; } }
      why = clean([why, ...rest].filter(Boolean).join(' ')).replace(/^\p{Ll}/u, (c) => c.toUpperCase());
      const parked = /^\(?parked\b/i.test(title) || /^\(?parked\b/i.test(why);
      return { title: title.replace(/^parked:\s*/i, '').replace(/[.:]$/, ''), why, parked };
    }).filter((x) => x.title);
    // The week's three actions, in a report that picks them, are what it asks.
    r.week = !!weekIn(r).length;
    if (!decisions.length) decisions.push(...weekIn(r).map((x) => ({ title: x.title, why: x.why, parked: false })));
    if (!decisions.length && r.next) decisions.push({ title: r.next, why: '', parked: false });
    if (!decisions.length) decisions.push({ title: r.title, why: '', parked: false, whole: true });
    // An answer belongs to these words in this report: other words are a new question.
    decisions.forEach((x) => { x.id = `answer-${hash(`${r.path}|${x.whole ? 'whole|' + r.body : x.title.toLowerCase()}`)}`; });
    return { decisions, shown };
  }
  // What an assistant keeps for itself, or agreed with the owner: files, but nothing to decide about.
  const NOTES = /^output\/(?:assistant-plan|skill-rotation|standing-instructions)[-.]/i;
  biz.reports = (files) => {
    const list = files.filter((f) => /^output\/[^/]+\.md$/i.test(f.path || '') && !/README\.md$/i.test(f.path) && !NOTES.test(f.path) && f.content && !f.example).map(biz.parseReport)
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.at.localeCompare(a.at));
    const first = new Set();
    list.forEach((r) => { r.current = !first.has(r.topic); first.add(r.topic); }); // the newest of each skill or topic
    return list;
  };
  /* The newest note with a top three, for the seven days after its date: { report, goal, items } or null.
     Busy never picks the three itself. */
  biz.week = (reports) => {
    const today = BW.today(), r = reports.find((y) => y.week && y.date <= today && y.date > BW.addDays(today, -7));
    if (!r) return null;
    const goal = clean(r.goal || (r.body.match(/^\W*(?:current )?goal\W*:\W*(.+)$/im) || [])[1] || '').replace(/\.$/, '');
    return { report: r, goal, items: weekIn(r).map((x) => ({ x: r.decisions.find((d) => d.title === x.title) || null, from: reports.find((y) => y.path === x.from) || null, title: x.title, why: x.why })) };
  };
  // 'approved', 'declined', 'parked' or '' (open).
  biz.answer = (r, x) => (marks.answers.get(x.id) || {}).answer || (x.parked ? 'parked' : ['approved', 'published'].includes(r.stored) ? 'approved' : '');
  biz.open = (r) => (r.current ? r.decisions.filter((x) => !biz.answer(r, x)) : []);
  // Today asks about reports of the last month; an older one can still be answered in the report itself.
  biz.asks = (r) => biz.open(r).length > 0 && r.date >= BW.addDays(BW.today(), -30);
  biz.reportStatus = (r) => {
    if (r.stored === 'published') return 'done';
    if (!r.current) return 'outdated';
    if (biz.open(r).length) return biz.asks(r) ? 'waiting' : 'draft';
    const said = r.decisions.map((x) => biz.answer(r, x));
    // Some approved, some declined: the report as a whole is dealt with, not approved.
    return said.includes('approved') ? (said.includes('declined') ? 'done' : 'approved') : said.includes('declined') ? 'declined' : 'parked';
  };
  /* The owner's answer, kept beside the report and never in it. It starts nothing: Olaf reads it next time. */
  biz.decide = async (r, x, answer, after) => {
    const old = marks.answers.get(x.id);
    const save = async (y) => { if (y) await BW.store.put(REVIEW, y); else await BW.store.remove(REVIEW, x.id); await biz.load(); if (after) await after(); };
    try {
      await save({ id: x.id, kind: 'answer', path: r.path, report: r.title, title: x.title, answer, at: new Date().toISOString() });
      BW.toast(answer === 'approved' ? 'Approved. Olaf reads your answer next time; nothing else happens by itself.' : 'Declined. Olaf reads your answer next time.', answer === 'approved' ? '✓' : '✕',
        { label: 'Undo', run: () => save(old ? clone(old) : null).catch(BW.error) });
    } catch (e) { BW.error(e); }
  };
  // "Approve" beside a report: every decision still open in it, in one go, with one Undo.
  biz.approveAll = async (r, after) => {
    const list = biz.open(r), at = new Date().toISOString();
    try {
      await BW.store.putMany(REVIEW, list.map((x) => ({ id: x.id, kind: 'answer', path: r.path, report: r.title, title: x.title, answer: 'approved', at })));
      await biz.load(); if (after) await after();
      BW.toast('Approved. Olaf reads your answer next time; nothing else happens by itself.', '✓', { label: 'Undo', run: async () => { try { for (const x of list) await BW.store.remove(REVIEW, x.id); await biz.load(); if (after) await after(); } catch (e) { BW.error(e); } } });
    } catch (e) { BW.error(e); }
  };
  biz.answerOf = (x) => marks.answers.get(x.id) || null;
  // A letter Olaf wrote that the owner has read leaves Today.
  biz.seen = (d) => BW.store.put(REVIEW, { id: 'answer-doc-' + d.id, kind: 'seen', collection: 'documents', recordId: d.id, at: new Date().toISOString() }).then(biz.load);
  biz.undecide = async (id, after) => { try { await BW.store.remove(REVIEW, id); await biz.load(); if (after) await after(); } catch (e) { BW.error(e); } };
  /* Decisions become cards on the board, once the owner ticked them and said so. */
  biz.makeTasks = async (r) => {
    const list = r.decisions.filter((x) => !['declined', 'parked'].includes(biz.answer(r, x)));
    if (!list.length) return BW.toast('There is nothing left in this report to make a task of.', '🗂️');
    const from = `${t('From the report “{0}”').replace('{0}', r.title)} (${r.path})`;
    const have = new Set((await BW.store.all('tasks')).filter((x) => (x.notes || '').includes(r.path)).map((x) => x.title));
    const box = BW.html(`<div><p style="margin-bottom:12px">Suggested by Olaf. They go on your Project Board only when you press the button.</p><div class="checklist-edit">${list.map((x, i) => `<label style="display:flex;gap:10px;padding:7px 0"><input type="checkbox" data-i="${i}" ${have.has(x.title) ? 'disabled' : 'checked'}><span><span translate="no">${esc(x.title)}</span>${have.has(x.title) ? ` <small class="faint">(${esc(t('already on the board'))})</small>` : ''}</span></label>`).join('')}</div></div>`);
    return BW.modal({ title: 'Make tasks from this report', body: box, actions: [{ label: 'Cancel', kind: 'ghost' }, { label: 'Add to the board', kind: 'primary', onClick: async () => {
      const add = $$('input:checked', box).map((c) => list[Number(c.dataset.i)]);
      if (!add.length) { BW.toast('Tick at least one.', '✏️'); return false; }
      const recs = add.map((x) => ({ title: x.title, status: 'todo', due: '', projectId: '', notes: [x.why, from].filter(Boolean).join('\n\n') }));
      try { await biz.during(r.title, () => BW.store.putMany('tasks', recs)); } catch (e) { BW.error(e); return false; }
      BW.toast(recs.length === 1 ? 'One task is on your board' : `${recs.length} tasks are on your board`, '🗂️', { label: 'Undo', run: async () => { for (const x of recs) await BW.store.remove('tasks', x.id); BW.toast('Taken off again', '↩️'); } });
      return true;
    } }] });
  };
  // The answers as text, for Olaf's briefing (Claude/now/decisions.md) and his own conversations. i18n: skip
  biz.answersText = async () => { await biz.load(); return biz.answersNow(); };
  biz.answersNow = () => {
    const list = [...marks.answers.values()].filter((a) => a.kind === 'answer').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60);
    if (!list.length) return '';
    return list.map((a) => `- ${a.at.slice(0, 10)}, ${a.answer === 'approved' ? 'APPROVED' : 'DECLINED'}: ${a.title} (${a.path})`).join('\n');
  }; // i18n: end

  // Asking Olaf, whichever way he is connected. Only where he is part of this copy of Busy.
  biz.canAsk = () => !!BW.askExpert || ['full', 'locked', 'demo'].includes(BW.olafEdition);
  biz.ask = (text) => {
    // A question is a quick job: with quick help set up, Busy's own chat answers it.
    if (BW.askExpert && (BW.olafEdition === 'demo' || !BW.expertLink || (BW.expertLink.viaClaude() && !(BW.expertLink.quick && BW.expertLink.quick())))) return BW.askExpert(text);
    location.href = `${BW.root}apps/olaf/index.html#ask/${encodeURIComponent(text)}`;
    return null;
  };
  // Whether the owner chose an assistant (experts/link.js). Hints explain how to choose one until then.
  biz.linked = () => BW.olafEdition === 'demo' || !!(BW.expertLink && BW.expertLink.choice && BW.expertLink.choice());
  biz.askAbout = (r, x) => biz.ask(t('I have a question about “{0}” in the report {1}:').replace('{0}', x ? x.title : r.title).replace('{1}', r.path) + ' ');
  biz.reportHref = (path) => `${BW.root}brand.html#report/${encodeURIComponent(path)}`;

  // The buttons of one decision, on Today and at the end of a report.
  biz.decisionButtons = (x) => `<button type="button" class="btn btn-primary" data-ok="${x.id}">Approve</button>${biz.canAsk() ? `<button type="button" class="btn" data-askd="${x.id}">Ask Olaf</button>` : ''}<button type="button" class="btn" data-nope="${x.id}">Decline</button>`;
  biz.bindDecisions = (root, reports, after) => {
    const find = (id) => { for (const r of reports) { const x = r.decisions.find((y) => y.id === id); if (x) return [r, x]; } return []; };
    $$('[data-ok]', root).forEach((b) => { b.onclick = () => { b.disabled = true; biz.decide(...find(b.dataset.ok), 'approved', after); }; });
    $$('[data-nope]', root).forEach((b) => { b.onclick = () => { b.disabled = true; biz.decide(...find(b.dataset.nope), 'declined', after); }; });
    $$('[data-askd]', root).forEach((b) => { b.onclick = () => biz.askAbout(...find(b.dataset.askd)); });
  };

  // ---------- 6. activity ----------
  /* What Olaf did, does and plans: { planned, doing, done }, newest first, each { at, time, title, line, status, who, area,
     go: [words, href] }. Read from the folder and never written: the assistant's log (Claude/bot-log), the cards and the
     answers to them, his reports, his plans and the next check-in. Nothing is made up: what is not there is not shown. */
  const AREA = [['brand', /brand|position|buying.moment|entry.point|recognis|assets/i], ['projects', /project|milestone|\btask|board/i], ['marketing', /market|post|content|campaign|linkedin|newsletter|search|seo|growth|review|website|plan/i]];
  const area = (s) => (AREA.find(([, re]) => re.test(s)) || [''])[0];
  const LOG = /^\s*[-*]\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*\[([^\]]+)\]\s*(.*)$/;
  const dayOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const read = async (path) => { try { const f = await BW.store.readFile(path); if (!f) return null; return { text: typeof f.text === 'function' ? await f.text() : new TextDecoder().decode(f), at: f.lastModified || 0 }; } catch (e) { return null; } };
  const names = async (dir) => { try { return (await BW.store.listFiles(dir)).filter((n) => !n.startsWith('.')).sort().reverse(); } catch (e) { return []; } };
  // The lines of the assistant's log, newest first: { day, time, tag, text }.
  biz.log = async (days = 14) => {
    const out = [];
    for (const n of (await names('Claude/bot-log')).filter((x) => /^\d{4}-\d{2}-\d{2}.*\.md$/.test(x)).slice(0, days)) {
      const f = await read('Claude/bot-log/' + n);
      const lines = f ? f.text.split(/\r?\n/).map((l) => l.match(LOG)).filter(Boolean) : [];
      out.push(...lines.map((m) => ({ day: n.slice(0, 10), time: `${two(m[1])}:${m[2]}`, tag: m[3].trim().toLowerCase(), text: m[4].trim() })).sort((a, b) => b.time.localeCompare(a.time)));
    }
    return out;
  };
  const BUSY_TAG = /^(start(ed)?|working|doing|busy|reading|running|in progress)$/;
  const bot = () => (BW.expertLink && BW.expertLink.helper && BW.olafEdition !== 'demo' ? BW.expertLink.helper() : '');
  biz.activity = async () => {
    await biz.load();
    const today = BW.today(), [files, plan, posts, sessions, log] = await Promise.all([...['olaf-files', 'mktplan', 'mktcontent', 'olaf-sessions'].map((n) => BW.store.all(n)), biz.log()]);
    const reports = biz.reports(files), planned = [], doing = [], done = [], app = (p) => BW.root + p;
    // planned
    const next = (((files.find((f) => f.path === 'memory/marketing-journey.md') || {}).content || '').match(/\*\*Next check-in:\*\*\s*(\d{4}-\d{2}-\d{2})/) || [])[1];
    if (next) planned.push({ at: next, title: t('Weekly check-in with you'), line: t('What you did, what Olaf did, and what comes next.'), status: 'draft', who: 'olaf', area: 'marketing', go: ['Open check-in', app('apps/olaf/index.html#skill/marketing-journey/Weekly%20check-in')] });
    const sched = biz.plan(files), paused = await biz.paused();
    if (sched && !paused) sched.rows.filter((r) => r.nextAt).forEach((r) => planned.push({ at: r.nextAt.slice(0, 10), time: r.nextAt.slice(11), title: r.name, line: r.schedule, status: 'draft', who: 'olaf', via: bot(), area: area(r.name), go: ['Open the plan', app('apps/olaf/activity.html#upcoming')], routine: true }));
    const byOlaf = (c, x) => ['olaf', 'both'].includes(biz.author(c, x));
    posts.filter((x) => x.date && x.date >= today && ['idea', 'draft', 'ready', 'planned', ''].includes(x.status || '') && byOlaf('mktcontent', x)).forEach((x) => planned.push({ at: x.date, title: x.title, line: [x.channel && t(x.channel), t('A post on your calendar')].filter(Boolean).join(' · '), status: 'draft', who: biz.author('mktcontent', x), via: biz.via('mktcontent', x), area: 'marketing', go: ['Open drafts', app('apps/marketing/index.html#tab/content')] }));
    plan.filter((x) => x.month && x.month.slice(0, 7) >= today.slice(0, 7) && x.month.slice(0, 7) <= BW.addDays(today, 31).slice(0, 7) && x.status !== 'done' && byOlaf('mktplan', x)).forEach((x) => planned.push({ at: x.month.slice(0, 7) + '-28', month: x.month.slice(0, 7), title: x.title, line: [x.channel && t(x.channel), t('In your marketing plan')].filter(Boolean).join(' · '), status: 'draft', who: biz.author('mktplan', x), via: biz.via('mktplan', x), area: 'marketing', go: ['Open plan', app('apps/marketing/index.html#tab/plan')] }));
    planned.sort((a, b) => a.at.localeCompare(b.at) || (a.time || '').localeCompare(b.time || ''));
    // doing now: a conversation he is answering, or a start in the log with nothing after it in the last two hours
    const now = Date.now();
    sessions.filter((s) => s.working && now - Date.parse(s.updatedAt || 0) < 15 * 6e4).forEach((s) => doing.push({ at: today, time: new Date(s.updatedAt).toLocaleTimeString(BW.locale(), { hour: '2-digit', minute: '2-digit' }), title: s.job || s.title || t('A conversation with you'), line: t('Answering you in the chat.'), who: 'olaf', via: biz.viaModel(/^claude-/.test(s.model || '') || /[:-]cloud$/.test(s.model || '') ? {} : { supplier: 'local' }), area: area(`${s.skillId} ${s.title}`), go: ['Open the chat', app('apps/olaf/index.html#ask')] }));
    const last = log[0];
    if (last && last.day === today && BUSY_TAG.test(last.tag) && Math.abs(now - new Date(`${today}T${last.time}:00`)) < 2 * 36e5) doing.push({ at: today, time: last.time, title: last.text || t('At work'), line: '', who: 'olaf', via: bot(), area: area(last.text) });
    // done
    const base = (p) => p.replace(/^.*\//, '').replace(/\.(md|txt|json)$/i, '').toLowerCase(), have = new Set();
    for (const r of reports) {
      const n = biz.open(r).length, line = log.find((l) => l.text.toLowerCase().includes(base(r.path)));
      have.add(base(r.path));
      done.push({ at: line ? line.day : r.date, time: line ? line.time : '', title: r.title, line: r.summary, status: biz.reportStatus(r), who: biz.author('olaf-files', r), via: biz.via('olaf-files', r), area: r.skill ? 'brand' : area(`${r.path} ${r.title}`), go: ['Open report', biz.reportHref(r.path)], n });
    }
    for (const c of BW.cards ? await BW.cards.list().catch(() => []) : []) {
      if (c.bad) continue;
      const f = await read('Claude/cards/' + c.id), tool = ((c.calls || [])[0] || {}).tool || '';
      have.add(base(c.id));
      done.push({ at: f && f.at ? dayOf(f.at) : today, time: '', title: c.title, line: c.why, status: 'waiting', who: 'olaf', via: bot(), area: /^(project|plan_items|task|milestone|people)/.test(tool) ? 'projects' : /^(plan|content|log_)/.test(tool) ? 'marketing' : /^brand/.test(tool) ? 'brand' : area(c.title), go: ['Answer on Today', app('index.html')] });
    }
    for (const n of (await names('Claude/done')).filter((x) => /\.json$/i.test(x)).slice(0, 40)) {
      const f = await read('Claude/done/' + n); let c; try { c = JSON.parse(f.text); } catch (e) { continue; }
      if (!c || !c.title) continue;
      have.add(base(n.replace(/^\d{4}-\d{2}-\d{2}\s+/, '')));
      const tools = (c.results || []).map((y) => y.tool || '').join(' ');
      done.push({ at: (c.at && dayOf(c.at)) || n.slice(0, 10), time: c.at ? new Date(c.at).toLocaleTimeString(BW.locale(), { hour: '2-digit', minute: '2-digit' }) : '', title: c.title, line: t(c.answer === 'yes' ? 'You approved it, and Busy made the change.' : 'You declined it. Nothing was changed.'), status: c.answer === 'yes' ? 'approved' : 'declined', who: 'olaf', via: c.via || '', area: /project|plan_items|task|milestone/.test(tools) ? 'projects' : /plan_|content_/.test(tools) ? 'marketing' : area(c.title) });
    }
    // The rest of the log: what is not already here as a report or a card.
    log.filter((l) => l.text && !BUSY_TAG.test(l.tag) && ![...have].some((b) => b.length > 3 && l.text.toLowerCase().includes(b))).slice(0, 60)
      .forEach((l) => done.push({ at: l.day, time: l.time, title: /^[\w./-]+\.(md|txt)$/.test(l.text) ? biz.readable(base(l.text)) : l.text, line: /^saved/.test(l.tag) ? t('Saved in his files.') : '', status: 'done', who: 'olaf', via: bot(), area: area(l.text) }));
    done.sort((a, b) => b.at.localeCompare(a.at) || (b.time || '').localeCompare(a.time || ''));
    return { planned, doing, done, plan: sched, paused };
  };
  /* What the assistant with its own app (Grok Bot, the Claude app) has done and plans, for Olaf's conversations here, so the two do
     not do the same work twice. Read ahead (look) and kept as text. */
  // i18n: skip
  biz.beside = '';
  biz.look = async () => {
    const h = bot(); biz.beside = '';
    if (!h) return '';
    const log = (await biz.log(3)).slice(0, 15), sched = biz.plan(await BW.store.all('olaf-files')), cards = BW.cards ? await BW.cards.list().catch(() => []) : [];
    const part = (name, l) => (l.length ? `\n\n${name}\n${l.map((s) => '- ' + String(s).replace(/\s+/g, ' ').slice(0, 140)).join('\n')}` : '');
    biz.beside = `### The other assistant\n\nThe owner also works with ${h === 'grokbot' ? 'Grok Bot, which has its own computer and runs routines day and night' : 'you in the Claude app'}. You share these files. Do not do its work again: build on it. For a routine, or a job that has to go on while this computer is off, say that ${h === 'grokbot' ? 'Grok Bot' : 'the Claude app'} is the better choice.${part('What it did lately:', log.map((l) => `${l.day} ${l.time} ${l.text}`))}${part('Waiting for the owner to approve:', cards.filter((c) => !c.bad).slice(0, 10).map((c) => c.title))}${part('Its routines:', sched ? sched.rows.slice(0, 12).map((r) => `${r.name}: ${r.schedule || ''}`) : [])}`;
    return biz.beside;
  }; // i18n: end
  // What a tool is about, for "Ask Olaf" beside it.
  biz.askThing = (title) => biz.ask(t('I have a question about “{0}”:').replace('{0}', title) + ' ');

  // ---------- 7. the assistant's plan and the pause ----------
  /* The newest output/assistant-plan-<date>-<HHMM>.md, whoever wrote it: { path, assistant, zone, updated, paused, rows, text }.
     Read only. Columns are found by their name; what is missing shows as "–". No table: rows is empty and text has the file. */
  const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  // "29 Dec 08:00", "29 Dec 2026 08:00" or "2026-12-29 08:00", beside the day the plan was written: YYYY-MM-DD HH:MM.
  const moment = (text, near) => {
    const s = String(text || '').trim(), hm = s.match(/(\d{1,2}):(\d{2})(?!.*\d:\d)/), clock = hm ? `${two(hm[1])}:${hm[2]}` : '';
    let m = s.match(/(\d{4})-(\d{2})-(\d{2})/), day = m ? real(Number(m[1]), Number(m[2]), Number(m[3])) : null;
    if (!m && (m = s.match(/(\d{1,2})\s+([a-z]{3})[a-z]*\.?(?:\s+(\d{4}))?/i)) && MON.includes(m[2].toLowerCase())) {
      const mo = MON.indexOf(m[2].toLowerCase()) + 1, y = Number(near.slice(0, 4));
      day = real(m[3] ? Number(m[3]) : y, mo, Number(m[1]));
      if (day && !m[3]) { // the year nearest to the day the plan was written
        if (day < BW.addDays(near, -183)) day = real(y + 1, mo, Number(m[1])); else if (day > BW.addDays(near, 183)) day = real(y - 1, mo, Number(m[1]));
      }
    }
    return day ? `${day}${clock ? ' ' + clock : ''}` : '';
  };
  biz.moment = moment;
  const COLUMN = [['name', /^(routine|name|task|job)/i], ['schedule', /^schedule/i], ['last', /^last run/i], ['result', /^(last )?result/i], ['next', /^next/i], ['made', /^(produced|files?|output)/i]];
  biz.plan = (files) => {
    const key = (p) => (p.match(/(\d{4}-\d{2}-\d{2})(?:-(\d{4}))?/) || ['']).slice(1).map((x) => x || '0000').join('-');
    const f = files.filter((x) => /^output\/assistant-plan-\d{4}-\d{2}-\d{2}(-\d{4})?\.(md|txt)$/i.test(x.path || '') && x.content).sort((a, b) => key(b.path).localeCompare(key(a.path)))[0];
    if (!f) return null;
    const text = String(f.content), k = key(f.path), wrote = `${k.slice(0, 10)}${/-\d{4}-\d{2}-\d{2}-\d{4}/.test(f.path) ? ` ${k.slice(11, 13)}:${k.slice(13)}` : ''}`;
    const line = (n) => clean((text.match(new RegExp(`^\\W*${n}\\W*:\\s*(.+)$`, 'im')) || [])[1] || '');
    const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => clean(c.replace(/\\\|/g, '|')));
    const lines = text.split(/\r?\n/), rule = lines.findIndex((l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(l)), rows = [];
    if (rule > 0) {
      const head = cells(lines[rule - 1]), at = {};
      COLUMN.forEach(([id, re]) => { at[id] = head.findIndex((h) => re.test(h)); });
      if (at.name >= 0) for (const l of lines.slice(rule + 1)) {
        if (!l.includes('|')) break;
        const c = cells(l), v = (id) => (at[id] >= 0 && c[at[id]] && !/^[-–—]+$/.test(c[at[id]]) ? c[at[id]] : '');
        if (v('name')) rows.push({ name: v('name'), schedule: v('schedule'), last: v('last'), lastAt: moment(v('last'), k.slice(0, 10)), result: v('result'), next: v('next'), nextAt: moment(v('next'), k.slice(0, 10)), made: (v('made').match(/[\w./-]+\.(?:md|txt)/g) || []).map((p) => p.replace(/^files\//, '')) });
      }
    }
    rows.forEach((r) => { r.missed = !!r.nextAt && r.nextAt.slice(0, 10) < BW.addDays(BW.today(), -1); });
    return { path: f.path, assistant: line('assistant').slice(0, 40), zone: line('time ?zone').slice(0, 60), updated: moment(line('updated'), k.slice(0, 10)) || wrote, rows, text };
  };
  biz.when = (s) => (s ? `${BW.fmtDate(s.slice(0, 10), { weekday: 'short', day: 'numeric', month: 'short' })}${s.length > 10 ? ' ' + s.slice(11) : ''}` : '');

  /* The owner's pause: an empty-handed file PAUSE in the folder Claude. The connector and START HERE.md both say what it
     means: stop. Switching it off takes the file away again; no other file is touched. */
  const inFolder = () => !!BW.store && BW.store.kind === 'folder';
  biz.canPause = () => inFolder() && !!(BW.expertLink && BW.expertLink.live && BW.expertLink.live());
  biz.paused = async () => (inFolder() ? (await names('Claude')).some((n) => /^PAUSE(\.txt)?$/i.test(n)) : false);
  biz.pause = async (on) => {
    if (on) await BW.store.writeFile('Claude/PAUSE', new Blob(['Paused by the owner in Busy. Do nothing new until this file is gone.\n'], { type: 'text/plain' }), { download: false });
    else for (const n of (await names('Claude')).filter((x) => /^PAUSE(\.txt)?$/i.test(x))) await BW.store.removeFile('Claude/' + n);
  };
  biz.pauseHtml = (paused) => (paused ? `<div class="paused" role="status"><div><b>${t('Your assistant is paused.')}</b><p>${t('It stops after its next sync. Nothing is deleted.')}${BW.expertLink && BW.expertLink.quick && BW.expertLink.quick() ? ` ${t('Your quick help in Busy goes on.')}` : ''}</p></div><button type="button" class="btn btn-primary" data-pause="0">${t('Resume')}</button></div>`
    : `<button type="button" class="btn pause-btn" data-pause="1"><span aria-hidden="true">⏸</span> ${t('Pause your assistant')}</button>`);
  biz.bindPause = (root, after) => $$('[data-pause]', root).forEach((b) => { b.onclick = async () => {
    b.disabled = true;
    const on = b.dataset.pause === '1';
    try { await biz.pause(on); BW.toast(on ? 'Your assistant is paused.' : 'Your assistant can go on.', on ? '⏸' : '▶️'); } catch (e) { BW.error(e); }
    if (after) await after();
    const again = $('[data-pause]', root); if (again) again.focus();
  }; });

  // ---------- 8. hints and small decisions in the tools ----------
  /* A hint offers to ask Olaf something; it never does anything by itself. Only where he is part of this copy of Busy.
     `ask` is the sentence the owner sends. `id` gives it a "Not now", for good on this computer. */
  const put1 = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } }, get1 = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  biz.assistantPage = (at) => `${BW.root}apps/olaf/assistant.html${at ? '#' + at : ''}`;
  biz.hint = ({ id, title, text, ask, label, more }) => {
    if (!biz.canAsk() || (id && get1('bw.hint.' + id))) return '';
    const on = biz.linked();
    return `<aside class="card hint"${id ? ` data-hint="${esc(id)}"` : ''}><span class="o-mark" aria-hidden="true">◆</span><div><h3>${esc(t(title))}</h3><p>${esc(t(on ? text : 'Choose your assistant first. It takes a few minutes, and then you can ask Olaf from every page.'))}</p></div>
      <div class="na">${on ? more || `<button type="button" class="btn btn-primary" data-hint-ask="${esc(t(ask))}">${esc(t(label || 'Ask Olaf'))}</button>` : `<a class="btn btn-primary" href="${biz.assistantPage('choose')}">${esc(t('Choose your assistant'))}</a>`}${id ? `<button type="button" class="btn btn-ghost" data-hint-no>${esc(t('Not now'))}</button>` : ''}</div></aside>`;
  };
  document.addEventListener('click', (e) => {
    const el = e.target && e.target.closest ? e.target : null; if (!el) return;
    const a = el.closest('[data-hint-ask]'), no = el.closest('[data-hint-no]');
    if (a) { e.preventDefault(); biz.ask(a.dataset.hintAsk); }
    if (no) { const h = no.closest('[data-hint]'); put1('bw.hint.' + h.dataset.hint, BW.today()); h.remove(); }
  });

  /* The strip under a tool: a tool that goes with this one, or what Olaf can do here. Never a random one. */
  const NEXT = { invoices: ['money', 'Did it come in? The Money Dashboard shows what is paid and what is still open.'], clients: ['invoices', 'Make an invoice or a quote for a client from this list.'], time: ['invoices', 'Hours become an invoice in one step. Check and send it here.'],
    expenses: ['money', 'See what your costs do to your profit and your VAT.'], money: ['expenses', 'Add your receipts, so these numbers are complete.'], board: ['projects', 'Give a bigger job milestones, dates and a timeline.'], projects: ['board', 'The same tasks as cards you can move from to do to done.'],
    docs: ['clients', 'Add a client once, and every letter fills in the name and address.'], brand: ['docs', 'Your logo and colours are on every letter you make here.'], subscriptions: ['money', 'See your fixed costs beside what comes in.'], trips: ['expenses', 'Parking or a train ticket? Add the receipt here.'],
    stock: ['expenses', 'Bought new stock? Add the receipt here.'], setup: ['marketing', 'Set up? Plan what people will see this year.'], marketing: ['brand', 'Make every post look like you: your colours, your logo, your fonts.'] };
  const strip = BW.adSlot;
  BW.adSlot = (here) => {
    const n = NEXT[here], a = n && BW.apps.find((x) => x.id === n[0] && x.ready);
    if ((BW.sponsors || []).length) return strip(here);
    // Without Olaf in this copy, one strip in four introduces him, as before.
    if (!biz.canAsk() && Math.random() < 0.25) return BW.html(`<aside class="ad-band wrap" aria-label="Tip"><div class="ad-card" style="--c:#FFC93C"><span class="ad-emo" aria-hidden="true">🧭</span><div class="ad-copy"><b>Want more customers? Meet Olaf</b><small>Your AI expert for marketing and projects: a 90-day plan, a weekly check-in and the work done with you.</small></div><a class="btn" href="${esc(BW.olafPage())}" target="_blank" rel="noopener">Meet Olaf →</a></div></aside>`);
    if (!a) return null;
    return BW.html(`<aside class="ad-band wrap" aria-label="${esc(t('Goes well with this'))}"><div class="ad-card" style="--c:#FFC93C"><span class="ad-emo" aria-hidden="true">${a.emoji}</span><div class="ad-copy"><b>${esc(t(a.name))}</b><small>${esc(t(n[1]))}</small></div><a class="btn" href="${BW.root}apps/${a.id}/index.html">${esc(t('Open it'))} →</a></div></aside>`);
  };

  /* A renewal within two weeks and stock that runs low are the owner's to decide. The answer is kept beside the record: a
     yearly bill asks again for its next date, a monthly one only when its price changes; stock asks again when the count does. */
  const daysTo = (iso) => Math.round((new Date(iso + 'T12:00:00') - new Date(BW.today() + 'T12:00:00')) / 864e5);
  biz.nextRenewal = (x) => { let d = x.nextDate || ''; for (let n = 0; d && d < BW.today() && n < 600; n++) d = BW.addPeriod(d, x.cycle || 'month'); return d; };
  const subKey = (x) => `seen-sub-${x.id}-${['quarter', 'year'].includes(x.cycle) ? biz.nextRenewal(x) : BW.num(x.amount)}`, stockKey = (x) => `seen-stock-${x.id}-${BW.num(x.qty)}`;
  biz.renewals = (subs) => subs.filter((x) => x.status !== 'cancelled' && x.nextDate && daysTo(biz.nextRenewal(x)) <= 14 && !marks.answers.has(subKey(x))).sort((a, b) => biz.nextRenewal(a).localeCompare(biz.nextRenewal(b)));
  biz.lowStock = (stock) => stock.filter((x) => BW.num(x.min) > 0 && BW.num(x.qty) <= BW.num(x.min) && !marks.answers.has(stockKey(x))).sort((a, b) => BW.num(a.qty) - BW.num(b.qty));
  const PER = { week: '{0} a week', month: '{0} a month', quarter: '{0} every three months', year: '{0} a year' };
  const askOlaf = (text) => (biz.canAsk() ? `<button type="button" class="btn" data-hint-ask="${esc(text)}">${t('Ask Olaf')}</button>` : '');
  const choice = (type, title, why, na) => `<div class="ask choice"><div><div class="pills">${biz.status('waiting')}<small>${esc(t(type))}</small></div><h3>${esc(title)}</h3><p>${esc(why)}</p></div><div class="na">${na}</div></div>`;
  biz.renewalRow = (x) => {
    const n = daysTo(biz.nextRenewal(x)), price = t(PER[x.cycle || 'month'] || PER.month).replace('{0}', BW.money(BW.num(x.amount)));
    return choice('Subscription', (n === 0 ? t('{0} renews today') : n === 1 ? t('{0} renews tomorrow') : t('{0} renews in {1} days').replace('{1}', n)).replace('{0}', x.name), `${price} · ${BW.fmtDate(biz.nextRenewal(x), { weekday: 'long', day: 'numeric', month: 'long' })}. ${t('Keep it or cancel it?')}`,
      `<button type="button" class="btn btn-primary" data-keep="${x.id}">${t('Keep it')}</button><button type="button" class="btn" data-stop="${x.id}">${t('Cancel it')}</button>${askOlaf(t('{0} renews soon ({1}). Is it worth keeping? Look at what I pay for already.').replace('{0}', x.name).replace('{1}', price))}`);
  };
  biz.stockRow = (x) => choice('Stock', t('{0}: {1} left').replace('{0}', x.name).replace('{1}', BW.num(x.qty)), t('Your reorder level is {0}. Draft a reorder?').replace('{0}', BW.num(x.min)),
    `<button type="button" class="btn btn-primary" data-reorder="${x.id}">${t('Draft reorder')}</button><button type="button" class="btn" data-later="${x.id}">${t('Not now')}</button>${askOlaf(t('{0} is running low: {1} left. How many should I order?').replace('{0}', x.name).replace('{1}', BW.num(x.qty)))}`);
  biz.bindChoices = (root, { subs = [], stock = [], after }) => {
    const answer = async (id, collection, x, title, words) => {
      try {
        await BW.store.put(REVIEW, { id, kind: 'seen', collection, recordId: x.id, title, at: new Date().toISOString() }); await biz.load(); await after();
        BW.toast(words, '✓', { label: 'Undo', run: async () => { try { await BW.store.remove(REVIEW, id); await biz.load(); await after(); } catch (e) { BW.error(e); } } });
      } catch (e) { BW.error(e); }
    };
    const sub = (b, k) => subs.find((x) => x.id === b.dataset[k]), item = (b, k) => stock.find((x) => x.id === b.dataset[k]);
    $$('[data-keep]', root).forEach((b) => { b.onclick = () => { const x = sub(b, 'keep'); answer(subKey(x), 'subscriptions', x, x.name, 'Kept. Nothing changes.'); }; });
    $$('[data-later]', root).forEach((b) => { b.onclick = () => { const x = item(b, 'later'); answer(stockKey(x), 'stock', x, x.name, 'Not now. It asks again when the count changes.'); }; });
    $$('[data-stop]', root).forEach((b) => { b.onclick = () => biz.cancelSub(sub(b, 'stop'), after); });
    $$('[data-reorder]', root).forEach((b) => { b.onclick = () => biz.reorder(item(b, 'reorder'), after); });
  };
  // Busy cannot cancel anything at a supplier: the owner does that, and then Busy notes it.
  biz.cancelSub = (x, after) => BW.modal({ title: `Cancel ${esc(x.name)}?`, body: `<p>${t('Busy cannot cancel it for you. Cancel it with the supplier first, then mark it here, so it no longer counts in your costs.')}</p>`,
    actions: [{ label: 'Keep it', kind: 'ghost' }].concat(x.url ? [{ label: 'Open the account page', onClick: () => { BW.openUrl(/^https?:/.test(x.url) ? x.url : 'https://' + x.url); return false; } }] : [], [{ label: 'I cancelled it', kind: 'primary', onClick: async () => {
      const was = x.status || 'active';
      try {
        await BW.store.put('subscriptions', Object.assign(clone(x), { status: 'cancelled' })); await after();
        BW.toast('Marked as cancelled.', '✓', { label: 'Undo', run: async () => { try { await BW.store.put('subscriptions', Object.assign(clone(x), { status: was })); await after(); } catch (e) { BW.error(e); } } });
      } catch (e) { BW.error(e); }
    } }]) });
  // A reorder is a letter to read first: nothing is ordered here.
  biz.reorder = (x, after) => {
    const n = Math.max(1, BW.num(x.min) * 2 - BW.num(x.qty)), s = BW.settings;
    const text = [t('Hello,'), t('We would like to order {0} x {1}.').replace('{0}', n).replace('{1}', x.name + (x.sku ? ` (${x.sku})` : '')), t('Could you confirm the price and the delivery date?'), `${t('Kind regards,')}\n${[s.ownerName, s.businessName].filter(Boolean).join('\n')}`].join('\n\n');
    const box = BW.html(`<div><p style="margin-bottom:10px">${t('This is a draft. Nothing is ordered until you send it yourself.')}</p><textarea class="in" rows="11" data-text translate="no" aria-label="${esc(t('The order'))}">${esc(text)}</textarea></div>`);
    return BW.modal({ title: 'Draft reorder', body: box, wide: true, actions: [{ label: 'Close', kind: 'ghost' }, { label: 'Copy the text', onClick: async () => { await BW.copy($('[data-text]', box).value); BW.toast('Copied.', '📋'); return false; } },
      { label: 'Save as a document', kind: 'primary', onClick: async () => {
        const d = { templateId: 'blank', clientId: '', title: t('Order: {0}').replace('{0}', x.name), body: $('[data-text]', box).value };
        try {
          await BW.store.put('documents', d);
          await BW.store.put(REVIEW, { id: stockKey(x), kind: 'seen', collection: 'stock', recordId: x.id, title: x.name, at: new Date().toISOString() }); await biz.load(); await after();
          BW.toast('Saved in the Document Maker.', '✓', { label: 'Open it', run: () => { location.href = `${BW.root}apps/docs/index.html#edit/${d.id}`; } });
        } catch (e) { BW.error(e); return false; }
        return true;
      } }] });
  };

  // The settings window also says which assistant was chosen, with the pause beside it.
  const settings = BW.openSettings;
  BW.openSettings = () => {
    settings();
    const box = $$('.modal .modal-body').pop(), L = BW.expertLink;
    if (!box || !L || !L.choice || BW.olafEdition === 'demo') return;
    const part = BW.html('<section data-assistant></section>');
    const draw = async () => { const st = await L.status(), paused = await biz.paused(); part.innerHTML = `<h3 class="section-title">${t('Your assistant')}</h3>${st.lines.map((l) => `<p><b>◆ ${esc(l)}</b></p>`).join('')}<p style="margin-bottom:10px"><a href="${biz.assistantPage('choose')}">${t(st.on ? 'Change assistant' : 'Choose your assistant')}</a>${st.quick ? ` · <a href="${BW.root}apps/olaf/index.html#model">${t('Change model')}</a>` : ''}</p>${paused || biz.canPause() ? biz.pauseHtml(paused) : ''}`; biz.bindPause(part, draw); };
    box.append(part); draw().catch((e) => console.warn('Assistant skipped', e));
  };

  // Find anything: the pages people look for by another word than their name.
  (BW.paletteExtra = BW.paletteExtra || []).push({ group: 'Go to', emoji: '🔧', label: t('Setup and settings guides'), sub: t('Analytics, Search Console and more, step by step'), href: `${BW.root}apps/setup/index.html` });
})();
