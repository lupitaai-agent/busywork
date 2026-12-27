/* Invoices & Quotes: edit right on the paper, then save a PDF or send it. */
(function () {
  'use strict';
  const { $, $$, esc } = BW;
  const main = $('#main');
  let invoices = [], clients = [], catalog = [], hours = [], tab = 'all', query = '';
  // typed: the owner changed something in a new invoice that is not saved yet.
  let cur = null, isNew = false, dirty = false, typed = false;

  BW.boot({
    app: 'invoices',
    onReady: async () => { await load(); route(); },
    onChange: async (name) => {
      if (name === 'settings') { if (cur) drawEditor(); else showList(); return; }
      await load();
      if (!cur) showList();
    },
  });
  window.addEventListener('hashchange', route);
  BW.shortcut('n', 'New invoice', () => { location.hash = '#new/invoice'; });
  BW.shortcut('q', 'New quote', () => { location.hash = '#new/quote'; });
  BW.shortcut('/', 'Search', () => { const s = $('[data-search]', main); if (s) s.focus(); });
  window.addEventListener('beforeunload', () => { if (dirty) flush(); });

  async function load() {
    [invoices, clients, catalog, hours] = await Promise.all([BW.store.all('invoices'), BW.store.all('clients'), BW.store.all('catalog'), BW.store.all('time')]);
    await BW.biz.load();
  }

  BW.biz.guard(() => !!cur && isNew && typed);

  async function route() {
    if (cur && isNew && typed) {
      const to = location.hash;
      history.replaceState(null, '', '#new/' + cur.kind);
      const say = await BW.biz.leave(cur.kind === 'quote' ? 'quote' : 'invoice', true);
      if (say === 'keep' || (say === 'save' && !(await saveNew()))) return;
      typed = false; isNew = false; cur = null;
      history.replaceState(null, '', to || location.pathname);
    }
    await flush();
    const [a, b, c] = location.hash.slice(1).split('/');
    if (a === 'new') return startNew(b === 'quote' ? 'quote' : 'invoice', c);
    if (a === 'edit') {
      const inv = invoices.find((i) => i.id === b);
      if (inv) return edit(JSON.parse(JSON.stringify(inv)), false);
      BW.toast("Couldn't find that one", '🤔');
    }
    cur = null;
    showList();
  }

  // ---------- status ----------
  const STATUS = {
    draft: ['Draft', '✏️', 'chip-grey'], sent: ['Waiting', '⏳', 'chip-sun'], overdue: ['Overdue', '⏰', 'chip-tomato'], paid: ['Paid', '✅', 'chip-mint'],
    qdraft: ['Draft', '✏️', 'chip-grey'], qsent: ['Sent', '📨', 'chip-sky'], accepted: ['Accepted', '🤝', 'chip-mint'], declined: ['Declined', '🙅', 'chip-grey'], expired: ['Expired', '⌛', 'chip-grey'],
    part: ['Part paid', '🌗', 'chip-sky'], cdraft: ['Draft', '✏️', 'chip-grey'], credit: ['Credit note', '↩️', 'chip-grape'],
  };
  function statusOf(i) {
    const today = BW.today();
    if (i.kind === 'quote') {
      if (i.status === 'accepted' || i.status === 'declined') return i.status;
      if (i.status === 'sent') return i.validUntil && i.validUntil < today ? 'expired' : 'qsent';
      return 'qdraft';
    }
    if (i.kind === 'credit') return i.status === 'draft' ? 'cdraft' : 'credit';
    if (i.status === 'paid') return 'paid';
    if (i.status === 'sent') return i.dueDate && i.dueDate < today ? 'overdue' : (i.payments && i.payments.length ? 'part' : 'sent');
    return 'draft';
  }
  const chip = (i) => { const [l, e, c] = STATUS[statusOf(i)]; return `<span class="chip ${c}">${e} ${l}</span>`; };
  const total = (i) => BW.invoiceTotals(i).total;
  const sum = (arr) => arr.reduce((a, i) => a + total(i), 0);
  const sumOpen = (arr) => arr.reduce((a, i) => a + BW.balanceOf(i), 0);
  const L = () => BW.docLabels((cur && cur.lang) || BW.settings.docLang);
  // Marking paid records whatever is still open as one last payment.
  function markPaid(i) {
    const left = BW.balanceOf(i);
    if (i.payments && i.payments.length && left > 0) i.payments.push({ date: BW.today(), amount: left });
    i.status = 'paid'; i.paidAt = BW.today(); if (!i.sentAt) i.sentAt = i.issueDate;
  }

  // ---------- list ----------
  function showList() {
    const inv = invoices.filter((i) => i.kind === 'invoice');
    const year = String(new Date().getFullYear());
    const waiting = inv.filter((i) => ['sent', 'part'].includes(statusOf(i)));
    const overdue = inv.filter((i) => statusOf(i) === 'overdue');
    const paidYear = inv.filter((i) => statusOf(i) === 'paid' && (i.paidAt || i.issueDate || '').startsWith(year));
    const TABS = [
      ['all', 'All', () => true],
      ['draft', 'Drafts', (i) => ['draft', 'qdraft'].includes(statusOf(i))],
      ['waiting', 'Waiting', (i) => ['sent', 'overdue', 'part'].includes(statusOf(i))],
      ['paid', 'Paid', (i) => statusOf(i) === 'paid'],
      ['quotes', 'Quotes', (i) => i.kind === 'quote'],
      ['repeat', '🔁 Repeating', (i) => i.repeat && i.repeat.on],
    ].concat(invoices.some((i) => i.kind === 'credit') ? [['credits', 'Credit notes', (i) => i.kind === 'credit']] : []);
    const q = query.toLowerCase();
    const filter = TABS.find((t) => t[0] === tab)[2];
    const shown = invoices.filter(filter)
      .filter((i) => !q || [i.number, i.client && i.client.name].join(' ').toLowerCase().includes(q))
      .sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || '') || (b.number || '').localeCompare(a.number || ''));

    main.innerHTML = `
      <div class="page-head">
        <div><h1><span class="title-emo">🧾</span> Invoices &amp; Quotes</h1>
          <p class="lead">${invoices.length ? 'Pick one up where you left off, or start a fresh one.' : 'Make your first one in about a minute. Seriously.'}</p></div>
        <div class="spacer"></div>
        <div class="row-flex">
          <a class="btn" href="#new/quote"><span class="emo">💬</span> New quote</a>
          <a class="btn btn-primary btn-big" href="#new/invoice"><span class="emo">＋</span> New invoice</a>
        </div>
      </div>
      ${invoices.length ? `
      <div class="stats rise">
        <div class="card stat" style="--tint:var(--sun)"><div class="k">⏳ Waiting to come in</div><div class="v" data-count="${sumOpen(waiting)}"></div><div class="s">${waiting.length} invoice${waiting.length === 1 ? '' : 's'} out there</div></div>
        <div class="card stat" style="--tint:var(--tomato)"><div class="k">⏰ Overdue</div><div class="v" data-count="${sumOpen(overdue)}"></div><div class="s">${overdue.length ? 'Time for a friendly nudge' : 'Nothing late. Lovely! 🌈'}</div></div>
        <div class="card stat" style="--tint:var(--mint)"><div class="k">✅ Paid in ${year}</div><div class="v" data-count="${sum(paidYear)}"></div><div class="s">${paidYear.length} invoice${paidYear.length === 1 ? '' : 's'}. Nice work!</div></div>
      </div>
      <div class="toolbar">
        <div class="tabs" role="tablist">${TABS.map(([id, label, f]) => `<button role="tab" data-tab="${id}" aria-selected="${tab === id}">${label} <span class="count">${invoices.filter(f).length}</span></button>`).join('')}</div>
        <label class="search"><input class="in" type="search" placeholder="Search number or client…" value="${esc(query)}" data-search aria-label="Search"></label>
      </div>
      <div class="list rise">${shown.map(row).join('') || `<div class="empty"><div class="big">🍃</div><h2>Nothing here</h2><p>${query ? 'No matches for that search.' : 'This list is empty for now.'}</p></div>`}</div>`
      : `<div class="card empty rise" style="margin-bottom:60px"><div class="big">🧾</div><h2>No invoices yet</h2>
          <p>Pick a client, type what you did, hit send. We do the maths, the numbering and the PDF.</p>
          <div class="row-flex" style="justify-content:center"><a class="btn btn-primary btn-big" href="#new/invoice">＋ Make my first invoice</a><a class="btn btn-big" href="#new/quote">💬 Or a quote</a></div></div>`}`;

    $$('[data-count]', main).forEach((el) => BW.countUp(el, Number(el.dataset.count), (v) => BW.money(v)));
    $$('[data-tab]', main).forEach((b) => b.onclick = () => { tab = b.dataset.tab; showList(); });
    $$('.row[data-id]', main).forEach((r) => {
      r.onclick = () => { location.hash = '#edit/' + r.dataset.id; };
      r.onkeydown = (e) => { if (e.key === 'Enter') r.click(); };
    });
    $$('[data-quickpaid]', main).forEach((b) => b.onclick = async (e) => {
      e.stopPropagation();
      const i = invoices.find((x) => x.id === b.dataset.quickpaid);
      markPaid(i);
      try { await BW.store.put('invoices', i); } catch (err) { return BW.error(err); }
      const r = b.getBoundingClientRect();
      BW.confetti({ x: r.left + r.width / 2, y: r.top });
      BW.toast(`Cha-ching! ${BW.money(total(i))} from ${esc(i.client ? i.client.name : 'your client')}`, '💰');
      BW.olafNudge('Want more customers like this one? Olaf, your AI marketing expert, plans how to find them.');
      showList();
    });
    const s = $('[data-search]', main);
    if (s) s.oninput = BW.debounce(() => { query = s.value; showList(); const n = $('[data-search]', main); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 150);
  }

  function row(i) {
    const st = statusOf(i);
    const when = i.kind === 'quote' ? `Valid until ${BW.fmtDate(i.validUntil)}` : i.kind === 'credit' ? 'Credit note' : st === 'paid' ? `Paid ${BW.fmtDate(i.paidAt)}` : `Due ${BW.fmtDate(i.dueDate)}`;
    const extra = [i.repeat && i.repeat.on ? `🔁 next ${BW.fmtDate(i.repeat.next, { day: 'numeric', month: 'short' })}` : '', i.reminders && i.reminders.length ? `⏰ reminded ${i.reminders.length}×` : '', st === 'part' || (st === 'overdue' && i.payments && i.payments.length) ? `${BW.money(BW.balanceOf(i), i.currency)} still open` : ''].filter(Boolean).join(' · ');
    return `<div class="row" data-id="${i.id}" tabindex="0">
      ${chip(i)}<span class="num">${esc(i.number)}</span>
      <span class="main"><b>${i.kind === 'quote' ? '💬 ' : ''}${esc(i.client ? i.client.name : 'No client yet')} ${BW.biz.mark(BW.biz.author('invoices', i))}</b><small>${BW.fmtDate(i.issueDate)} · ${when}${extra ? ' · ' + extra : ''}</small></span>
      ${['sent', 'overdue', 'part'].includes(st) ? `<button class="btn btn-mint quick" data-quickpaid="${i.id}" title="Mark as paid">💸 Paid</button>` : ''}
      <span class="amt">${BW.money(total(i), i.currency)}</span></div>`;
  }

  // ---------- creating and saving ----------
  const nextNumber = (kind, year) => BW.nextNumber(invoices, kind, year);
  const blankItem = () => ({ id: BW.uid(), desc: '', qty: 1, price: '', vat: BW.vatRates()[0] != null ? BW.vatRates()[0] : 21 });
  // withDefaults: also take the client's own payment terms and invoice language (when picking, not when refreshing).
  function setClient(inv, c, withDefaults) {
    inv.clientId = c.id;
    inv.client = {};
    for (const k of ['name', 'contact', 'email', 'address', 'postcode', 'city', 'country', 'vat']) inv.client[k] = c[k] || '';
    if (!withDefaults) return;
    inv.lang = c.lang || '';
    if (inv.kind === 'invoice' && BW.num(c.paymentDays)) inv.dueDate = BW.addDays(inv.issueDate, BW.num(c.paymentDays));
  }

  function startNew(kind, clientId) {
    const s = BW.settings, today = BW.today();
    const inv = { kind, number: nextNumber(kind, today.slice(0, 4)), status: 'draft', issueDate: today, currency: s.currency, items: [blankItem()], notes: '', reverseCharge: false };
    if (kind === 'invoice') inv.dueDate = BW.addDays(today, s.paymentDays || 14); else inv.validUntil = BW.addDays(today, s.quoteDays || 30);
    const c = clientId && clients.find((x) => x.id === clientId);
    if (c) setClient(inv, c, true);
    edit(inv, true);
  }

  function edit(inv, fresh) {
    cur = inv; isNew = fresh; dirty = false; typed = false;
    // Drafts follow the Client Book; once sent, an invoice keeps the address it was sent to.
    if (!fresh && inv.status === 'draft' && inv.clientId) {
      const c = clients.find((x) => x.id === inv.clientId);
      if (c) setClient(inv, c);
    }
    drawEditor();
  }

  const hasContent = (i) => !!i.clientId || (i.items || []).some((it) => it.desc || BW.num(it.price));
  const saveSoon = BW.debounce(() => flush(), 600);
  function changed() {
    refreshChecks();
    if (isNew) { typed = true; return; }
    dirty = true; setSaved('Saving…'); saveSoon();
  }
  // An invoice that exists saves by itself; a new one only when asked (Save, or an action such as the PDF or the email).
  async function flush(asked) {
    if (!cur || !dirty || (isNew && !asked)) return;
    dirty = false;
    try {
      await BW.store.put('invoices', cur);
      if (!isNew && !asked) await BW.biz.touched('invoices', cur);
      const copy = JSON.parse(JSON.stringify(cur));
      const at = invoices.findIndex((x) => x.id === cur.id);
      if (at >= 0) invoices[at] = copy; else invoices.push(copy);
      if (isNew) { isNew = false; typed = false; history.replaceState(null, '', '#edit/' + cur.id); const b = $('[data-newsave]', main); if (b) b.remove(); }
      setSaved(`✓ <span>${cur.status === 'draft' ? 'Saved as draft' : 'Saved'}</span> · ${BW.biz.clock()}`);
    } catch (e) { dirty = true; BW.error(e); }
  }
  const saveNow = async () => { dirty = true; await flush(true); };
  const KIND = () => ({ quote: 'Quote', credit: 'Credit note' }[cur.kind] || 'Invoice');
  async function saveNew() {
    if (!hasContent(cur)) { BW.toast('Pick who it is for, or add a line first.', '✏️'); return false; }
    const kind = KIND();
    await saveNow();
    if (isNew) return false; // it did not save; the reason is on screen
    const id = cur.id;
    drawSide();
    BW.toast(`${kind} saved`, '✓', { label: 'Undo', run: async () => {
      try { await BW.store.remove('invoices', id); } catch (e) { BW.error(e); return; }
      await load();
      if (cur && cur.id === id) { const back = JSON.parse(JSON.stringify(cur)); delete back.id; edit(back, true); typed = true; history.replaceState(null, '', '#new/' + back.kind); } else if (!cur) showList();
    } });
    return true;
  }
  function setSaved(t) { const el = $('[data-saved]', main); if (el) el.innerHTML = t; }

  // ---------- the editor ----------
  function drawEditor() {
    const s = BW.settings, inv = cur, Lb = L(), q = inv.kind === 'quote', cr = inv.kind === 'credit';
    const accent = s.brandColor || '#FF6B4A';
    main.innerHTML = `
      <div class="editor">
        <div>
          <a class="btn btn-ghost back" href="#">← All invoices &amp; quotes</a>
          <div class="paper" translate="no" style="--doc:${esc(accent)};--on-doc:${BW.isLight(accent) ? '#1E1B2E' : '#fff'}">
            <div class="p-top">
              <div class="p-brand">${s.logo ? `<img src="${s.logo}" alt="${esc(s.businessName)}">` : `<div class="p-biz">${esc(s.businessName)}</div>`}</div>
              <div class="p-title"><div class="p-kind">${q ? Lb.quote : cr ? Lb.credit : Lb.invoice}</div>
                <label class="p-num">${Lb.no}<input data-f="number" value="${esc(inv.number)}" aria-label="Number"></label></div>
            </div>
            <div class="p-parties">
              <div class="p-from"><span class="p-label">${Lb.from}</span>${fromHtml(s)}</div>
              <div class="p-to"><span class="p-label">${q ? Lb.quoteFor : Lb.billTo}</span><div data-client></div></div>
              <div class="p-dates">
                <label><span class="p-label">${Lb.date}</span><input type="date" data-f="issueDate" value="${inv.issueDate || ''}"></label>
                <label><span class="p-label">${q ? Lb.valid : Lb.due}</span><input type="date" data-f="${q ? 'validUntil' : 'dueDate'}" value="${(q ? inv.validUntil : inv.dueDate) || ''}"></label>
                <div class="quick-days">${[7, 14, 30].map((n) => `<button type="button" data-days="${n}" title="${n} days after the invoice date">+${n} days</button>`).join('')}</div>
              </div>
            </div>
            <div class="p-ihead"><span>${Lb.desc}</span><span>${Lb.qty}</span><span>${Lb.price}</span><span>${Lb.vat}</span><span>${Lb.amount}</span><span></span></div>
            <div data-items></div>
            <button class="add-line" data-add>＋ Add a line</button>
            <div class="p-bottom">
              <textarea data-f="notes" rows="3" placeholder="Add a note (optional). For example: Thanks for the lovely project!">${esc(inv.notes)}</textarea>
              <div class="p-totals" data-totals></div>
            </div>
            <div class="p-pay" data-pay></div>
          </div>
          <div data-from></div>
        </div>
        <aside class="side">
          <div class="card side-card">
            <div data-decision></div>
            <span class="saved" data-saved role="status">${isNew ? 'Not saved yet' : ''}</span>
            <ol class="checklist">
              <li data-ck="client"><i>1</i><span>Pick who</span></li>
              <li data-ck="items"><i>2</i><span>Add the work</span></li>
              <li data-ck="sent"><i>3</i><span>Send it</span></li>
            </ol>
            <div class="big-total"><small>Total</small><b data-bigtotal></b></div>
            ${isNew ? `<div class="new-save" data-newsave><button class="btn btn-ghost" data-cancelnew>Cancel</button><button class="btn btn-primary" data-savenew>Save ${KIND().toLowerCase()}</button></div>` : ''}
          </div>
          <div class="side-actions" data-actions></div>
          <div class="card side-card more" data-more></div>
          <label class="rc"><input type="checkbox" data-rc ${inv.reverseCharge ? 'checked' : ''}><span>Business client in another EU country (VAT reverse-charged)</span></label>
        </aside>
      </div>`;

    drawClient(); drawItems(); drawPay(); drawSide();
    const sn = $('[data-savenew]', main);
    if (sn) { sn.onclick = () => saveNew(); $('[data-cancelnew]', main).onclick = () => { typed = false; isNew = false; cur = null; location.hash = ''; }; }

    $$('[data-f]', main).forEach((el) => el.addEventListener('input', () => {
      cur[el.dataset.f] = el.value;
      if (el.dataset.f === 'issueDate') drawPay();
      changed();
    }));
    $$('[data-days]', main).forEach((b) => b.onclick = () => {
      const k = q ? 'validUntil' : 'dueDate';
      cur[k] = BW.addDays(cur.issueDate || BW.today(), Number(b.dataset.days));
      $(`[data-f="${k}"]`, main).value = cur[k];
      drawPay(); changed();
    });
    $('[data-add]', main).onclick = () => addLine();
    $('[data-rc]', main).onchange = (e) => { cur.reverseCharge = e.target.checked; drawItems(); changed(); };
  }

  function fromHtml(s) {
    const lines = [s.address, [s.postcode, s.city].filter(Boolean).join(' '), s.email].filter(Boolean);
    return `<b>${esc(s.businessName)}</b>${lines.map((l) => `<div>${esc(l)}</div>`).join('')}
      ${lines.length ? '' : '<button class="link" data-settings>＋ Add your address</button>'}`;
  }

  function drawClient() {
    const slot = $('[data-client]', main), c = cur.client;
    slot.innerHTML = c
      ? `<div class="p-client"><b>${esc(c.name)}</b>${[c.contact, c.address, [c.postcode, c.city].filter(Boolean).join(' '), c.country, c.vat && 'VAT ' + c.vat].filter(Boolean).map((l) => `<div>${esc(l)}</div>`).join('')}
         <button class="link" data-pick>Change</button></div>`
      : '<button class="pick-client pulse" data-pick><span class="emo">👉</span> Who\'s this for?<br><u>Pick a client</u></button>';
    $('[data-pick]', slot).onclick = pickClient;
    const set = $('[data-settings]', main); if (set) set.onclick = BW.openSettings;
  }

  function drawItems() {
    const rates = BW.vatRates();
    const box = $('[data-items]', main);
    box.innerHTML = cur.items.map((it) => {
      const opts = rates.includes(BW.num(it.vat)) ? rates : rates.concat(BW.num(it.vat));
      return `<div class="item" data-id="${it.id}">
        <textarea rows="1" data-i="desc" placeholder="What did you do? e.g. Logo design" aria-label="Description">${esc(it.desc)}</textarea>
        <input data-i="qty" inputmode="decimal" value="${esc(it.qty)}" placeholder="Qty" aria-label="Quantity">
        <input data-i="price" inputmode="decimal" value="${esc(it.price)}" placeholder="0.00" aria-label="Price">
        <select data-i="vat" aria-label="VAT" ${cur.reverseCharge ? 'disabled' : ''}>${opts.map((r) => `<option value="${r}" ${r === BW.num(it.vat) ? 'selected' : ''}>${r}%</option>`).join('')}</select>
        <div class="i-amt" data-amt></div>
        <div class="i-tools"><button type="button" class="i-star" data-star aria-label="Save to my products and services" title="Save to my products & services">☆</button><button type="button" class="i-del" data-del aria-label="Remove line" title="Remove line">✕</button></div>
      </div>`;
    }).join('');
    $$('textarea', box).forEach(grow);
    box.oninput = (e) => {
      const el = e.target, it = cur.items.find((x) => x.id === el.closest('.item').dataset.id);
      it[el.dataset.i] = el.dataset.i === 'vat' ? BW.num(el.value) : el.value;
      if (el.tagName === 'TEXTAREA') { grow(el); suggest(el, it); }
      updateTotals(); changed();
    };
    box.onchange = (e) => { if (e.target.dataset.i) box.oninput(e); };
    box.addEventListener('focusout', () => setTimeout(() => { const sg = $('.suggest', main); if (sg && !sg.contains(document.activeElement)) sg.remove(); }, 150));
    box.onclick = (e) => {
      const star = e.target.closest('[data-star]');
      if (star) { saveToCatalog(cur.items.find((x) => x.id === star.closest('.item').dataset.id)); return; }
      if (!e.target.closest('[data-del]')) return;
      const id = e.target.closest('.item').dataset.id;
      cur.items = cur.items.filter((x) => x.id !== id);
      if (!cur.items.length) cur.items.push(blankItem());
      drawItems(); changed();
    };
    // Enter in the last price box starts a new line, like a spreadsheet.
    box.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target.dataset.i === 'price') { e.preventDefault(); addLine(); }
    };
    updateTotals();
  }
  function addLine() {
    const last = cur.items[cur.items.length - 1];
    const it = blankItem(); if (last) it.vat = last.vat;
    cur.items.push(it);
    drawItems();
    $(`.item[data-id="${it.id}"] textarea`, main).focus();
  }
  function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }

  // ---------- products & services (type-ahead on invoice lines) ----------
  function suggest(el, it) {
    const old = $('.suggest', main); if (old) old.remove();
    const q = el.value.trim().toLowerCase();
    if (q.length < 2 || !catalog.length) return;
    const hits = catalog.filter((c) => c.name.toLowerCase().includes(q) && c.name.toLowerCase() !== q).slice(0, 5);
    if (!hits.length) return;
    const box = BW.html(`<div class="suggest" role="listbox">${hits.map((c) => `<button type="button" data-cat="${c.id}"><span>${esc(c.name)}</span><b>${BW.money(BW.num(c.price), cur.currency)}</b></button>`).join('')}</div>`);
    el.closest('.item').append(box);
    box.onclick = (e) => {
      const c = catalog.find((x) => x.id === e.target.closest('[data-cat]').dataset.cat);
      Object.assign(it, { desc: c.name, price: c.price, vat: c.vat != null ? c.vat : it.vat });
      box.remove(); drawItems(); changed();
      BW.toast(`Added ${esc(c.name)}`, '📚');
    };
  }
  async function saveToCatalog(it) {
    if (!it.desc || !BW.num(it.price)) return BW.toast('Fill in a description and a price first', '✏️');
    const same = catalog.find((c) => c.name.toLowerCase() === it.desc.trim().toLowerCase());
    const rec = Object.assign(same || {}, { name: it.desc.trim(), price: BW.num(it.price), vat: BW.num(it.vat) });
    try { await BW.store.put('catalog', rec); } catch (e) { return BW.error(e); }
    if (!same) catalog.push(rec);
    BW.toast(`Saved. Type “${esc(rec.name.slice(0, 20))}” on any invoice to add it again.`, '⭐');
  }
  function manageCatalog() {
    const box = document.createElement('div');
    const draw = () => {
      box.innerHTML = catalog.length ? `<div class="list">${catalog.slice().sort((a, b) => a.name.localeCompare(b.name)).map((c) => `
        <div class="row" style="cursor:default"><span class="main"><b>${esc(c.name)}</b><small>${BW.num(c.vat)}% VAT</small></span><span class="amt">${BW.money(BW.num(c.price))}</span>
        <button class="icon-btn" data-rm="${c.id}" aria-label="Remove ${esc(c.name)}">🗑️</button></div>`).join('')}</div>`
        : '<p class="muted">Nothing saved yet. Click the ☆ next to any invoice line to save it here, then type a few letters on a new invoice to add it in one go.</p>';
      $$('[data-rm]', box).forEach((b) => b.onclick = async () => {
        const c = catalog.find((x) => x.id === b.dataset.rm);
        catalog = catalog.filter((x) => x !== c); draw();
        await BW.removeWithUndo('catalog', c, esc(c.name), (back) => { if (back) { catalog.push(back); draw(); } });
      });
    };
    draw();
    BW.modal({ title: '📚 My products & services', body: box, actions: [{ label: 'Done', kind: 'primary' }] });
  }

  function updateTotals() {
    const t = BW.invoiceTotals(cur), cy = cur.currency, Lb = L();
    const paid = BW.paymentsOf(cur).reduce((a, p) => a + BW.num(p.amount), 0);
    $$('.item', main).forEach((row) => {
      const it = cur.items.find((x) => x.id === row.dataset.id);
      $('[data-amt]', row).textContent = BW.money(BW.num(it.qty) * BW.num(it.price), cy);
    });
    $('[data-totals]', main).innerHTML = `
      <div class="t"><span>${Lb.subtotal}</span><span>${BW.money(t.lines, cy)}</span></div>
      <div class="t disc"><span>${cur.discount != null && cur.discount !== '' ? `${Lb.discount.replace(/\s*\{p\}%/, '')}<input data-disc inputmode="decimal" value="${esc(cur.discount)}" aria-label="Discount percentage">%` : '<button class="link" data-adddisc>＋ Add a discount</button>'}</span><span>${t.discount ? '- ' + BW.money(t.discount, cy) : ''}</span></div>
      ${t.vat.map((v) => `<div class="t"><span>${Lb.vatLine.replace('{r}', v.rate).replace('{b}', BW.money(v.base, cy))}</span><span>${BW.money(v.amount, cy)}</span></div>`).join('')}
      ${cur.reverseCharge ? `<div class="t"><span>${Lb.reverse}</span><span>${BW.money(0, cy)}</span></div>` : ''}
      <div class="grand"><span>${Lb.total}</span><span>${BW.money(t.total, cy)}</span></div>
      ${paid && cur.kind === 'invoice' && BW.balanceOf(cur) > 0 ? `<div class="t"><span>${Lb.paid}</span><span>- ${BW.money(paid, cy)}</span></div><div class="t" style="font-weight:850;color:#1E1B2E"><span>${Lb.due2}</span><span>${BW.money(BW.balanceOf(cur), cy)}</span></div>` : ''}`;
    const big = $('[data-bigtotal]', main); if (big) big.textContent = BW.money(t.total, cy);
    const add = $('[data-adddisc]', main);
    if (add) add.onclick = () => { cur.discount = 10; updateTotals(); changed(); const d = $('[data-disc]', main); d.focus(); d.select(); };
    const di = $('[data-disc]', main);
    if (di) di.oninput = BW.debounce(() => { cur.discount = di.value; const pos = di.selectionStart; updateTotals(); changed(); const n = $('[data-disc]', main); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } if (!di.value) { delete cur.discount; updateTotals(); } }, 350);
  }

  function drawPay() {
    const s = BW.settings, Lb = L(), el = $('[data-pay]', main), lang = cur.lang || s.docLang;
    const date = (iso) => BW.fmtDate(iso, { day: 'numeric', month: 'long', year: 'numeric' }, lang);
    if (cur.kind === 'quote') { el.textContent = Lb.validNote.replace('{valid}', date(cur.validUntil)); return; }
    if (cur.kind === 'credit') { el.textContent = Lb.creditFor.replace('{number}', cur.creditForNumber || ''); return; }
    if (!s.iban) { el.innerHTML = '<button class="link" data-settings>＋ Add your bank details so clients know where to pay</button>'; $('[data-settings]', el).onclick = BW.openSettings; return; }
    const balance = BW.balanceOf(cur);
    const text = Lb.pay.replace('{total}', BW.money(balance, cur.currency, lang)).replace('{due}', date(cur.dueDate))
      .replace('{iban}', s.iban).replace('{name}', s.businessName).replace('{number}', cur.number);
    let qr = '';
    if ((cur.currency || s.currency) === 'EUR' && balance > 0 && BW.qr) {
      try { qr = `<div class="qr" title="${esc(Lb.scan)}">${BW.qr.svg(BW.qr.epc({ name: s.businessName, iban: s.iban, bic: s.bic, amount: balance, text: `${Lb.invoice} ${cur.number}` }), 2)}<small>${esc(Lb.scan)}</small></div>`; } catch (e) { /* no code, just the text */ }
    }
    el.innerHTML = `<div class="pay-row"><div>${esc(text)}${cur.payLink ? `<div style="margin-top:8px"><b>${esc(Lb.payOnline)}</b> <a href="${esc(/^https?:/.test(cur.payLink) ? cur.payLink : 'https://' + cur.payLink)}" target="_blank" rel="noopener">${esc(cur.payLink.replace(/^https?:\/\//, ''))}</a></div>` : ''}</div>${qr}</div>`;
  }

  function refreshChecks() {
    const ck = (k, on) => { const li = $(`[data-ck="${k}"]`, main); if (li) { li.classList.toggle('done', on); $('i', li).textContent = on ? '✓' : li.dataset.n || $('i', li).textContent; } };
    $$('.checklist li', main).forEach((li, n) => { li.dataset.n = n + 1; });
    ck('client', !!cur.client);
    ck('items', cur.items.some((it) => it.desc && BW.num(it.price)));
    ck('sent', cur.status !== 'draft');
    if (cur.kind === 'invoice') drawPay();
  }

  // Where the lines came from: only when hours in the Time Tracker point to this invoice.
  function drawFrom() {
    const mine = cur.id ? hours.filter((h) => h.invoiceId === cur.id) : [], box = $('[data-from]', main);
    if (!mine.length) { box.innerHTML = ''; return; }
    const sum = cur.items.reduce((a, it) => a + BW.num(it.qty), 0), name = cur.client ? cur.client.name : '';
    box.innerHTML = `<div class="from-line">${BW.biz.by('invoices', cur)}<p><span>Taken from</span> <b>Time Tracker → Ready to bill</b> <span>${mine.length === 1 ? '1 entry' : `${mine.length} entries`}</span>, <span>${Math.round(sum * 100) / 100} hours${name ? ` for ${esc(name)}` : ''}</span>.</p><a href="../time/index.html">See the hours →</a></div>`;
  }

  // The owner's one decision first; what is needed less often sits under More actions.
  function drawSide() {
    const st = statusOf(cur), q = cur.kind === 'quote', draft = cur.status === 'draft', by = isNew ? '' : BW.biz.author('invoices', cur);
    $('[data-decision]', main).innerHTML = `<div class="pills">${by ? BW.biz.label(by) : ''}${draft ? `<span class="pill st-draft">Draft</span>${isNew ? '' : BW.biz.status('waiting')}` : chip(cur)}</div>
      <p class="k">${draft ? 'Your decision' : KIND()}</p><h2>${draft ? (q ? 'Send this quote?' : cur.kind === 'credit' ? 'Send this credit note?' : 'Send this invoice?') : esc(cur.number)}</h2>`;
    const b = [], more = [];
    if (draft) {
      b.push('<button class="btn btn-primary btn-big btn-block" data-act="email">Approve &amp; send</button>');
      b.push(`<div class="two-btn"><button class="btn" data-act="edit">Edit</button>${BW.biz.canAsk() ? '<button class="btn" data-act="ask">Ask Olaf</button>' : ''}</div>`);
      b.push('<button class="btn btn-block" data-act="pdf">Save as PDF</button>');
      b.push('<p class="faint yes-note">Approve &amp; send shows you the email first. Nothing leaves without your yes.</p>');
    } else {
      b.push('<button class="btn btn-block" data-act="email"><span class="emo">✉️</span> Send it again</button>');
      b.push('<button class="btn btn-block" data-act="pdf"><span class="emo">📄</span> Save as PDF</button>');
    }
    if (cur.kind === 'credit') {
      if (cur.creditFor) b.push(`<a class="btn btn-block" href="#edit/${cur.creditFor}">🧾 Open the original invoice</a>`);
    } else if (!q) {
      if (st === 'paid') more.push('<button class="btn btn-ghost" data-act="unpaid">Not paid after all</button>');
      else (draft ? more : b).push(`<button class="btn ${draft ? 'btn-ghost' : 'btn-primary btn-block'}" data-act="paid">Mark as paid</button>`);
      if (['sent', 'part', 'overdue'].includes(st)) b.push('<button class="btn btn-block" data-act="part"><span class="emo">🌗</span> They paid part of it</button>');
      if (st === 'overdue') b.push('<button class="btn btn-block" data-act="remind"><span class="emo">⏰</span> Send a reminder</button>');
    } else {
      if (cur.status === 'accepted' && cur.invoiceId) b.push(`<a class="btn btn-primary btn-block" href="#edit/${cur.invoiceId}">🧾 Go to the invoice</a>`);
      else (draft ? more : b).push(`<button class="btn ${draft ? 'btn-ghost' : 'btn-primary btn-block'}" data-act="accept">They said yes! Make the invoice</button>`);
      if (cur.status !== 'declined' && cur.status !== 'accepted') (draft ? more : b).push('<button class="btn btn-ghost" data-act="decline">They said no</button>');
    }
    if (draft) more.push('<button class="btn btn-ghost" data-act="sent">I sent it another way</button>');
    more.push('<button class="btn btn-ghost" data-act="dup">Duplicate</button>');
    if (cur.kind === 'invoice') more.push('<button class="btn btn-ghost" data-act="repeat">Repeat this invoice</button>');
    if (cur.kind === 'invoice' && !draft) more.push('<button class="btn btn-ghost" data-act="credit">Credit note</button>');
    if (!isNew) more.push(`<button class="btn btn-ghost btn-danger" data-act="del">${draft ? 'Delete draft…' : 'Delete…'}</button>`);
    b.push(`<details class="more-actions acts"><summary>More actions</summary><div>${more.join('')}</div></details>`);
    if (draft && ['olaf', 'both'].includes(by)) b.push('<p class="faint yes-note">This draft is also in <a href="../../index.html">Waiting on you</a> on Today.</p>');
    const box = $('[data-actions]', main);
    box.innerHTML = b.join('');
    box.onclick = (e) => { const a = e.target.closest('[data-act]'); if (a) ACTIONS[a.dataset.act](a); };
    drawFrom();
    drawMore();
    refreshChecks();
  }

  // Repeat schedule, pay-now link and payments received, under the action buttons.
  function drawMore() {
    const box = $('[data-more]', main);
    if (cur.kind === 'quote' || cur.kind === 'credit') { box.hidden = true; return; }
    const r = cur.repeat || {};
    const pays = cur.payments || [];
    box.innerHTML = `
      <label class="toggle"><input type="checkbox" data-rep ${r.on ? 'checked' : ''}><span><b>🔁 Repeat this invoice</b><small>For retainers and monthly work. A new draft appears by itself.</small></span></label>
      ${r.on ? `<div class="grid-2" style="margin-top:10px"><label class="field"><span>Every</span><select class="in" data-every>${[['week', 'week'], ['month', 'month'], ['quarter', '3 months'], ['year', 'year']].map(([k, l]) => `<option value="${k}" ${r.every === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field"><span>Next one</span><input class="in" type="date" data-next value="${esc(r.next || '')}"></label></div>` : ''}
      <label class="field" style="margin-top:14px"><span>💳 Pay-now link <small class="faint">(optional)</small></span><input class="in" data-paylink placeholder="Tikkie, Mollie or Stripe link" value="${esc(cur.payLink || '')}"></label>
      ${pays.length ? `<div style="margin-top:14px"><b>💶 Payments received</b>${pays.map((p, i) => `<div class="pay-line"><span>${BW.fmtDate(p.date)}</span><span>${BW.money(BW.num(p.amount), cur.currency)}</span><button class="icon-btn" data-unpay="${i}" aria-label="Remove this payment">✕</button></div>`).join('')}</div>` : ''}
      ${cur.reminders && cur.reminders.length ? `<p class="faint" style="margin-top:10px;font-size:.82rem">⏰ Reminders sent: ${cur.reminders.map((x) => BW.fmtDate(x.date, { day: 'numeric', month: 'short' })).join(', ')}</p>` : ''}
      <button class="link" data-catalog style="margin-top:12px">📚 My products &amp; services</button>`;
    box.hidden = false;
    $('[data-rep]', box).onchange = (e) => {
      cur.repeat = Object.assign({ every: 'month', next: BW.addPeriod(cur.issueDate || BW.today(), 'month') }, cur.repeat, { on: e.target.checked });
      changed(); drawMore();
      if (e.target.checked) BW.toast(`Next copy on ${BW.fmtDate(cur.repeat.next)}. It waits as a draft for you to check.`, '🔁');
    };
    const ev = $('[data-every]', box); if (ev) ev.onchange = () => { cur.repeat.every = ev.value; cur.repeat.next = BW.addPeriod(cur.issueDate || BW.today(), ev.value); changed(); drawMore(); };
    const nx = $('[data-next]', box); if (nx) nx.onchange = () => { cur.repeat.next = nx.value; changed(); };
    const pl = $('[data-paylink]', box); pl.oninput = BW.debounce(() => { cur.payLink = pl.value.trim(); changed(); drawPay(); }, 400);
    $$('[data-unpay]', box).forEach((b) => b.onclick = () => { cur.payments.splice(Number(b.dataset.unpay), 1); if (cur.status === 'paid') cur.status = 'sent'; changed(); drawSide(); updateTotals(); drawPay(); });
    $('[data-catalog]', box).onclick = manageCatalog;
  }

  // ---------- picking a client ----------
  function pickClient() {
    const box = document.createElement('div');
    const m = BW.modal({ title: '👥 Who is it for?', body: box });
    const listView = () => {
      box.innerHTML = `${clients.length ? `<label class="search"><input class="in" type="search" placeholder="Search your clients…" data-q aria-label="Search clients"></label><div class="pick-list" data-list></div><div class="or">or</div>` : '<p class="muted" style="margin-bottom:14px">Your Client Book is empty. Add your first client right here.</p>'}
        <button class="btn btn-block ${clients.length ? '' : 'btn-primary'}" data-newc>＋ Add a new client</button>`;
      const list = $('[data-list]', box);
      const fill = (q) => {
        if (!list) return;
        const found = clients.filter((c) => !q || [c.name, c.contact, c.city].join(' ').toLowerCase().includes(q.toLowerCase()))
          .sort((a, b) => a.name.localeCompare(b.name));
        list.innerHTML = found.map((c) => `<button data-c="${c.id}"><span class="avatar" style="--av:${BW.colorFor(c.name)}">${esc(BW.initials(c.name))}</span>
          <span><b>${esc(c.name)}</b><br><small>${esc([c.contact, c.city].filter(Boolean).join(' · ') || 'No details yet')}</small></span></button>`).join('')
          || '<p class="muted" style="text-align:center">No one by that name. Add them below 👇</p>';
      };
      fill('');
      const qi = $('[data-q]', box);
      if (qi) { qi.oninput = () => fill(qi.value); qi.focus(); }
      if (list) list.onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) choose(clients.find((c) => c.id === b.dataset.c)); };
      $('[data-newc]', box).onclick = formView;
    };
    const formView = () => {
      const c = {};
      box.innerHTML = `<form data-form>${BW.fieldsHtml(BW.clientFields.filter((f) => f.k !== 'notes'), c)}</form>
        <div class="row-flex" style="margin-top:18px"><button class="btn btn-ghost" data-back>← Back</button><div class="spacer"></div><button class="btn btn-primary" data-save>Save and use</button></div>`;
      const form = $('[data-form]', box);
      $('[name="name"]', form).focus();
      $('[data-back]', box).onclick = listView;
      const save = async () => {
        BW.readFields(form, c);
        if (!c.name) { const n = $('[name="name"]', form); n.classList.add('shake'); n.focus(); setTimeout(() => n.classList.remove('shake'), 500); return; }
        try { await BW.store.put('clients', c); clients.push(c); BW.toast(`${esc(c.name)} added to your Client Book`, '📇'); choose(c); }
        catch (e) { BW.error(e); }
      };
      $('[data-save]', box).onclick = save;
      form.onsubmit = (e) => { e.preventDefault(); save(); };
    };
    const choose = (c) => { setClient(cur, c, true); m.close(); drawEditor(); changed(); };
    listView();
  }

  // ---------- actions ----------
  function ready() {
    const nudge = (k, msg) => {
      const li = $(`[data-ck="${k}"]`, main); li.classList.add('shake'); setTimeout(() => li.classList.remove('shake'), 500);
      BW.toast(msg, '👉');
      return false;
    };
    if (!cur.client) { $('[data-pick]', main).focus(); return nudge('client', 'Pick who it’s for first'); }
    if (!cur.items.some((it) => it.desc && BW.num(it.price))) { const t = $('.item textarea', main); if (t) t.focus(); return nudge('items', 'Add at least one line with a price'); }
    return true;
  }

  async function makePdf() {
    const blob = BW.pdf.invoice(cur, Object.assign({}, BW.settings, cur.lang ? { docLang: cur.lang } : {}));
    const year = (cur.issueDate || BW.today()).slice(0, 4);
    const name = BW.fileSafe(`${cur.number} ${cur.client ? cur.client.name : ''}`) + '.pdf';
    const r = await BW.store.writeFile(`${{ quote: 'Quotes', credit: 'Credit notes' }[cur.kind] || 'Invoices'}/${year}/${name}`, blob);
    return Object.assign({ blob, name }, r);
  }

  // i18n: skip (the emails are written in the invoice's own language, not translated on screen)
  // The email that goes with an invoice or quote, and the three reminders, in each invoice language.
  const MAILS = {
    en: {
      hi: (f) => (f ? `Hi ${f},` : 'Hi there,'),
      pay: (o) => `You can transfer it to ${o.iban} (${o.name}), mentioning ${o.no}.`,
      quote: (o) => `${o.hi}\n\nPlease find attached quote ${o.no} for ${o.amount}. It's valid until ${o.valid}. Any questions? Just reply to this email.\n\nBest wishes,\n${o.sign}`,
      invoice: (o) => `${o.hi}\n\nPlease find attached invoice ${o.no} for ${o.amount}, due on ${o.due}.${o.p1}\n\nThanks so much!\n\n${o.sign}`,
      friendly: (o) => ['Friendly reminder', `${o.hi}\n\nJust a friendly nudge: invoice ${o.no} for ${o.amount} was due on ${o.dueShort}. It may have slipped through the cracks.${o.p2}\n\nAlready paid? Then please ignore this, and thank you!\n\n${o.sign}`],
      firm: (o) => ['Reminder: invoice overdue', `${o.hi}\n\nInvoice ${o.no} for ${o.amount} is now ${o.late} days past its due date. Could you settle it this week?${o.p2}\n\nIf anything is wrong with it, just let me know.\n\n${o.sign}`],
      final: (o) => ['Final reminder', `${o.hi}\n\nDespite earlier reminders, invoice ${o.no} for ${o.amount} is still open (${o.late} days late). Please pay within 7 days, after which I will have to take further steps.${o.p2}\n\n${o.sign}`],
    },
    nl: {
      hi: (f) => (f ? `Hoi ${f},` : 'Hallo,'),
      pay: (o) => `Je kunt het bedrag overmaken naar ${o.iban} t.n.v. ${o.name}, onder vermelding van ${o.no}.`,
      quote: (o) => `${o.hi}\n\nIn de bijlage vind je offerte ${o.no} van ${o.amount}. De offerte is geldig tot ${o.valid}. Vragen? Laat het gerust weten!\n\nGroet,\n${o.sign}`,
      invoice: (o) => `${o.hi}\n\nIn de bijlage vind je factuur ${o.no} van ${o.amount}, te betalen vóór ${o.due}.${o.p1}\n\nAlvast bedankt!\n\n${o.sign}`,
      friendly: (o) => ['Vriendelijke herinnering', `${o.hi}\n\nEven een vriendelijk seintje: factuur ${o.no} van ${o.amount} stond open tot ${o.dueShort}. Misschien is hij tussen wal en schip geraakt?${o.p2}\n\nAl betaald? Dan mag je dit bericht negeren. Dank je wel!\n\n${o.sign}`],
      firm: (o) => ['Herinnering: factuur verlopen', `${o.hi}\n\nFactuur ${o.no} van ${o.amount} is inmiddels ${o.late} dagen over de betaaltermijn. Wil je hem deze week voldoen?${o.p2}\n\nLaat het gerust weten als er iets niet klopt.\n\n${o.sign}`],
      final: (o) => ['Laatste herinnering', `${o.hi}\n\nOndanks eerdere herinneringen staat factuur ${o.no} van ${o.amount} nog open (${o.late} dagen te laat). Ik vraag je het bedrag binnen 7 dagen te betalen. Daarna moet ik helaas verdere stappen zetten.${o.p2}\n\n${o.sign}`],
    },
    de: {
      hi: (f) => (f ? `Hallo ${f},` : 'Guten Tag,'),
      pay: (o) => `Bitte überweisen Sie den Betrag auf ${o.iban} (${o.name}) mit dem Verwendungszweck ${o.no}.`,
      quote: (o) => `${o.hi}\n\nim Anhang finden Sie das Angebot ${o.no} über ${o.amount}. Es ist gültig bis zum ${o.valid}. Bei Fragen antworten Sie einfach auf diese E-Mail.\n\nViele Grüße\n${o.sign}`,
      invoice: (o) => `${o.hi}\n\nim Anhang finden Sie die Rechnung ${o.no} über ${o.amount}, zahlbar bis zum ${o.due}.${o.p1}\n\nVielen Dank!\n\n${o.sign}`,
      friendly: (o) => ['Freundliche Erinnerung', `${o.hi}\n\nnur eine kurze, freundliche Erinnerung: Die Rechnung ${o.no} über ${o.amount} war am ${o.dueShort} fällig. Vielleicht ist sie untergegangen.${o.p2}\n\nSchon bezahlt? Dann betrachten Sie diese Nachricht bitte als gegenstandslos. Vielen Dank!\n\n${o.sign}`],
      firm: (o) => ['Zahlungserinnerung: Rechnung überfällig', `${o.hi}\n\ndie Rechnung ${o.no} über ${o.amount} ist inzwischen ${o.late} Tage überfällig. Könnten Sie sie diese Woche begleichen?${o.p2}\n\nFalls etwas nicht stimmt, geben Sie mir bitte Bescheid.\n\n${o.sign}`],
      final: (o) => ['Letzte Mahnung', `${o.hi}\n\ntrotz früherer Erinnerungen ist die Rechnung ${o.no} über ${o.amount} noch offen (${o.late} Tage überfällig). Bitte zahlen Sie innerhalb von 7 Tagen; danach muss ich leider weitere Schritte einleiten.${o.p2}\n\n${o.sign}`],
    },
    es: {
      hi: (f) => (f ? `Hola, ${f}:` : 'Hola:'),
      pay: (o) => `Puede hacer la transferencia a ${o.iban} (${o.name}), indicando ${o.no}.`,
      quote: (o) => `${o.hi}\n\nAdjunto el presupuesto ${o.no} por ${o.amount}, válido hasta el ${o.valid}. Si tiene cualquier pregunta, responda a este correo.\n\nUn saludo,\n${o.sign}`,
      invoice: (o) => `${o.hi}\n\nAdjunto la factura ${o.no} por ${o.amount}, con vencimiento el ${o.due}.${o.p1}\n\n¡Muchas gracias!\n\n${o.sign}`,
      friendly: (o) => ['Recordatorio amable', `${o.hi}\n\nSolo un recordatorio amable: la factura ${o.no} por ${o.amount} vencía el ${o.dueShort}. Puede que se haya traspapelado.${o.p2}\n\n¿Ya la ha pagado? Entonces ignore este mensaje, ¡y gracias!\n\n${o.sign}`],
      firm: (o) => ['Recordatorio: factura vencida', `${o.hi}\n\nLa factura ${o.no} por ${o.amount} lleva ya ${o.late} días vencida. ¿Podría abonarla esta semana?${o.p2}\n\nSi hay algún error, no dude en decírmelo.\n\n${o.sign}`],
      final: (o) => ['Último recordatorio', `${o.hi}\n\nA pesar de los recordatorios anteriores, la factura ${o.no} por ${o.amount} sigue pendiente (${o.late} días de retraso). Le ruego que la pague en un plazo de 7 días; de lo contrario, tendré que tomar otras medidas.${o.p2}\n\n${o.sign}`],
    },
    it: {
      hi: (f) => (f ? `Ciao ${f},` : 'Buongiorno,'),
      pay: (o) => `Puoi effettuare il bonifico su ${o.iban} intestato a ${o.name}, con causale ${o.no}.`,
      quote: (o) => `${o.hi}\n\nin allegato trovi il preventivo ${o.no} di ${o.amount}, valido fino al ${o.valid}. Per qualsiasi domanda, rispondi pure a questa email.\n\nA presto,\n${o.sign}`,
      invoice: (o) => `${o.hi}\n\nin allegato trovi la fattura ${o.no} di ${o.amount}, da pagare entro il ${o.due}.${o.p1}\n\nGrazie mille!\n\n${o.sign}`,
      friendly: (o) => ['Promemoria', `${o.hi}\n\nsolo un piccolo promemoria: la fattura ${o.no} di ${o.amount} scadeva il ${o.dueShort}. Forse ti è sfuggita.${o.p2}\n\nHai già pagato? Allora ignora pure questo messaggio, e grazie!\n\n${o.sign}`],
      firm: (o) => ['Sollecito: fattura scaduta', `${o.hi}\n\nla fattura ${o.no} di ${o.amount} è scaduta da ${o.late} giorni. Potresti saldarla entro questa settimana?${o.p2}\n\nSe c’è qualcosa che non torna, fammelo sapere.\n\n${o.sign}`],
      final: (o) => ['Ultimo sollecito', `${o.hi}\n\nnonostante i precedenti solleciti, la fattura ${o.no} di ${o.amount} risulta ancora da pagare (${o.late} giorni di ritardo). Ti chiedo di saldarla entro 7 giorni, dopodiché dovrò purtroppo procedere per altre vie.${o.p2}\n\n${o.sign}`],
    },
    'pt-br': {
      hi: (f) => (f ? `Olá, ${f},` : 'Olá,'),
      pay: (o) => `Você pode transferir para ${o.iban} (${o.name}), informando ${o.no}.`,
      quote: (o) => `${o.hi}\n\nSegue em anexo o orçamento ${o.no} no valor de ${o.amount}, válido até ${o.valid}. Qualquer dúvida, é só responder este e-mail.\n\nAbraço,\n${o.sign}`,
      invoice: (o) => `${o.hi}\n\nSegue em anexo a fatura ${o.no} no valor de ${o.amount}, com vencimento em ${o.due}.${o.p1}\n\nMuito obrigado!\n\n${o.sign}`,
      friendly: (o) => ['Lembrete amigável', `${o.hi}\n\nSó um lembrete amigável: a fatura ${o.no} no valor de ${o.amount} venceu em ${o.dueShort}. Talvez tenha passado despercebida.${o.p2}\n\nJá pagou? Então pode ignorar esta mensagem. Obrigado!\n\n${o.sign}`],
      firm: (o) => ['Lembrete: fatura vencida', `${o.hi}\n\nA fatura ${o.no} no valor de ${o.amount} está vencida há ${o.late} dias. Você consegue quitá-la esta semana?${o.p2}\n\nSe houver algo errado, é só me avisar.\n\n${o.sign}`],
      final: (o) => ['Último aviso', `${o.hi}\n\nApesar dos lembretes anteriores, a fatura ${o.no} no valor de ${o.amount} continua em aberto (${o.late} dias de atraso). Peço que o pagamento seja feito em até 7 dias; depois disso, terei que tomar outras providências.${o.p2}\n\n${o.sign}`],
    },
    ja: {
      hi: (f) => (f ? `${f} 様` : 'ご担当者様'),
      pay: (o) => `お振込先：${o.iban}（名義：${o.name}）。お振込みの際は、請求書番号 ${o.no} をお書き添えください。`,
      quote: (o) => `${o.hi}\n\nいつもお世話になっております。\n見積書 ${o.no}（${o.amount}）をお送りします。有効期限は${o.valid}です。ご不明な点がございましたら、このメールにご返信ください。\n\nどうぞよろしくお願いいたします。\n\n${o.sign}`,
      invoice: (o) => `${o.hi}\n\nいつもお世話になっております。\n請求書 ${o.no}（${o.amount}）をお送りします。お支払期限は${o.due}です。${o.p1}\n\nどうぞよろしくお願いいたします。\n\n${o.sign}`,
      friendly: (o) => ['お支払いのご確認', `${o.hi}\n\nいつもお世話になっております。\n${o.dueShort}がお支払期限の請求書 ${o.no}（${o.amount}）について、まだご入金を確認できておりません。お手数ですが、ご確認をお願いいたします。${o.p2}\n\n行き違いですでにお支払いいただいておりましたら、どうかご容赦ください。\n\n${o.sign}`],
      firm: (o) => ['お支払いのお願い（期限を過ぎた請求書）', `${o.hi}\n\nいつもお世話になっております。\n請求書 ${o.no}（${o.amount}）は、お支払期限を${o.late}日過ぎております。今週中にお支払いいただけますでしょうか。${o.p2}\n\n内容に誤りなどございましたら、お知らせください。\n\n${o.sign}`],
      final: (o) => ['最終のお願い（未払いの請求書）', `${o.hi}\n\n先日よりお願いしております請求書 ${o.no}（${o.amount}）は、お支払期限を${o.late}日過ぎた現在も、ご入金を確認できておりません。恐れ入りますが、7日以内にお支払いください。お支払いがない場合は、次の手続きに進まざるを得ません。${o.p2}\n\n${o.sign}`],
    },
    ko: {
      hi: (f) => (f ? `${f}님, 안녕하세요.` : '안녕하세요.'),
      pay: (o) => `입금 계좌: ${o.iban} (예금주: ${o.name}). 입금하실 때 청구서 번호 ${o.no}를 적어 주세요.`,
      quote: (o) => `${o.hi}\n\n견적서 ${o.no}(${o.amount})를 첨부해 드립니다. ${o.valid}까지 유효합니다. 궁금한 점이 있으시면 이 메일로 답장해 주세요.\n\n감사합니다.\n${o.sign}`,
      invoice: (o) => `${o.hi}\n\n청구서 ${o.no}(${o.amount})를 첨부해 드립니다. 납부 기한은 ${o.due}입니다.${o.p1}\n\n감사합니다.\n\n${o.sign}`,
      friendly: (o) => ['입금 확인 부탁드립니다', `${o.hi}\n\n${o.dueShort}이 납부 기한이었던 청구서 ${o.no}(${o.amount})의 입금이 아직 확인되지 않아 연락드립니다. 한번 확인해 주시면 감사하겠습니다.${o.p2}\n\n이미 입금하셨다면 이 메일은 무시하셔도 됩니다. 감사합니다.\n\n${o.sign}`],
      firm: (o) => ['입금 요청: 기한이 지난 청구서', `${o.hi}\n\n청구서 ${o.no}(${o.amount})의 납부 기한이 ${o.late}일 지났습니다. 이번 주 안에 입금해 주실 수 있을까요?${o.p2}\n\n내용에 잘못된 점이 있으면 알려 주세요.\n\n${o.sign}`],
      final: (o) => ['최종 안내: 미납 청구서', `${o.hi}\n\n여러 차례 안내해 드렸으나 청구서 ${o.no}(${o.amount})가 아직 미납 상태입니다(${o.late}일 경과). 7일 이내에 입금해 주시기 바랍니다. 입금되지 않으면 다음 절차를 진행할 수밖에 없습니다.${o.p2}\n\n${o.sign}`],
    },
  };
  // i18n: end
  // The facts of the current invoice, ready for the texts above.
  function mailFacts(lang, amount) {
    const s = BW.settings, c = cur.client || {}, M = MAILS[lang] || MAILS.en;
    const date = (iso, o) => BW.fmtDate(iso, o || { day: 'numeric', month: 'long', year: 'numeric' }, lang);
    const o = { no: cur.number, amount, iban: s.iban, name: s.businessName, valid: date(cur.validUntil), due: date(cur.dueDate), dueShort: date(cur.dueDate, { day: 'numeric', month: 'long' }),
      late: Math.max(0, Math.round((Date.parse(BW.today()) - Date.parse(cur.dueDate)) / 864e5)),
      sign: [s.ownerName, s.businessName].filter((x, i, a) => x && a.indexOf(x) === i).join('\n'), hi: M.hi(lang === 'ja' || lang === 'ko' ? (c.contact || '').trim() : (c.contact || '').trim().split(/\s+/)[0]) };
    const pay = s.iban ? M.pay(o) : '';
    return Object.assign(o, { p1: pay ? '\n' + pay : '', p2: pay ? '\n\n' + pay : '', M });
  }

  function emailText() {
    const s = BW.settings, lang = cur.lang || s.docLang, Lb = L();
    const o = mailFacts(lang, BW.money(cur.kind === 'invoice' ? BW.balanceOf(cur) : total(cur), cur.currency, lang));
    const subject = `${cur.kind === 'quote' ? Lb.quote : cur.kind === 'credit' ? Lb.credit : Lb.invoice} ${cur.number} – ${s.businessName}`;
    return { subject, body: cur.kind === 'quote' ? o.M.quote(o) : o.M.invoice(o) };
  }

  function mailButtons(to, subject, body) {
    const enc = encodeURIComponent;
    return `<div class="row-flex"><a class="btn btn-primary" data-mail href="https://mail.google.com/mail/?view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(body)}" target="_blank" rel="noopener">Gmail</a>
      <a class="btn" data-mail href="https://outlook.office.com/mail/deeplink/compose?to=${enc(to)}&subject=${enc(subject)}&body=${enc(body)}" target="_blank" rel="noopener">Outlook</a>
      <a class="btn" data-mail href="mailto:${enc(to)}?subject=${enc(subject)}&body=${enc(body)}">Mail app</a></div>`;
  }

  async function copyText(text) {
    BW.toast(await BW.copy(text) ? 'Copied!' : 'Could not copy. Select the text and copy it yourself.', '📋');
  }

  const ACTIONS = {
    edit() { const el = cur.client ? $('.item textarea', main) : $('[data-pick]', main); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } },
    ask() { BW.biz.askThing(`${KIND()} ${cur.number}${cur.client ? ` (${cur.client.name})` : ''}`); },
    repeat() { const c = $('[data-rep]', main); if (!c) return; if (!c.checked) c.click(); const n = $('[data-next]', main) || c; n.scrollIntoView({ block: 'center' }); n.focus(); },
    async pdf() {
      if (!ready()) return;
      await saveNow();
      try { const r = await makePdf(); BW.toast(r.saved ? `Saved to ${esc(r.where)}` : `${esc(r.name)} is in your Downloads`, '📄'); }
      catch (e) { BW.error(e); }
    },
    async email() {
      if (!ready()) return;
      let r;
      try { r = await makePdf(); } catch (e) { return BW.error(e); }
      // A draft counts as sent once the owner says so, after the email.
      const draft = cur.status === 'draft', it = cur;
      await saveNow(); drawSide();
      const { subject, body } = emailText(), to = cur.client.email || '', enc = encodeURIComponent;
      const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(body)}`;
      const outlook = `https://outlook.office.com/mail/deeplink/compose?to=${enc(to)}&subject=${enc(subject)}&body=${enc(body)}`;
      const mailto = `mailto:${enc(to)}?subject=${enc(subject)}&body=${enc(body)}`;
      const m = BW.modal({
        title: draft ? 'Read it, then send it' : 'Ready to send',
        body: `<ol class="send-steps">
          <li class="done"><i>✓</i><div><b>Your PDF is ready</b><small>${r.saved ? `Saved in <b>${esc(r.where)}</b>` : `<b>${esc(r.name)}</b> is in your Downloads folder`}</small>
            ${r.saved ? '<button class="link" data-dl>Also put a copy in my Downloads</button>' : ''}</div></li>
          <li><i>2</i><div><b>Open your email</b><small>We wrote the message for you${to ? '' : '. Add their email address, theirs isn’t in your Client Book yet'}.</small>
            <div class="row-flex"><a class="btn btn-primary" href="${gmail}" target="_blank" rel="noopener">Gmail</a><a class="btn" href="${outlook}" target="_blank" rel="noopener">Outlook</a><a class="btn" href="${mailto}">Mail app</a></div></div></li>
          <li><i>3</i><div><b>Attach the PDF and hit send</b><small>Drag <b>${esc(r.name)}</b> into the email. That’s it!</small></div></li>
        </ol>
        <details style="margin-top:20px" ${draft ? 'open' : ''}><summary style="cursor:pointer;font-weight:750">The message</summary>
          <div class="mail-preview" translate="no"><b>${esc(subject)}</b>\n\n${esc(body)}</div><button class="btn" data-copy>📋 Copy message</button></details>`,
        actions: draft ? [{ label: 'Not yet, keep the draft', kind: 'ghost' }, { label: 'I sent it', kind: 'primary', onClick: async () => { it.status = 'sent'; it.sentAt = BW.today(); if (cur === it) { await saveNow(); drawSide(); } else try { await BW.store.put('invoices', it); } catch (e) { BW.error(e); } BW.toast('Marked as sent.', '✓'); } }] : [{ label: 'Done', kind: 'primary' }],
      });
      const dl = $('[data-dl]', m.el); if (dl) dl.onclick = () => BW.download(r.blob, r.name);
      $('[data-copy]', m.el).onclick = () => copyText(body);
    },
    async paid(btn) {
      markPaid(cur);
      await saveNow(); drawSide(); updateTotals(); drawPay();
      const r = btn.getBoundingClientRect();
      BW.confetti({ x: r.left + r.width / 2, y: r.top });
      BW.toast(`Cha-ching! ${BW.money(total(cur), cur.currency)} in the bag`, '💰');
      BW.olafNudge('Want more customers like this one? Olaf, your AI marketing expert, plans how to find them.');
    },
    async unpaid() { cur.status = 'sent'; delete cur.paidAt; if (cur.payments && cur.payments.length) cur.payments.pop(); await saveNow(); drawSide(); updateTotals(); drawPay(); },
    part() {
      const left = BW.balanceOf(cur);
      BW.modal({
        title: '🌗 They paid part of it',
        body: `<div class="grid-2"><label class="field"><span>How much came in?</span><input class="in" inputmode="decimal" data-amt placeholder="${left.toFixed(2)}"></label>
          <label class="field"><span>When?</span><input class="in" type="date" data-date value="${BW.today()}"></label></div>
          <p class="muted" style="margin-top:10px">Still open now: <b>${BW.money(left, cur.currency)}</b>. Deposits work the same way.</p>`,
        actions: [{ label: 'Never mind', kind: 'ghost' }, { label: 'Save payment', kind: 'primary', onClick: async () => {
          const amt = BW.num($('.modal [data-amt]').value);
          if (!(amt > 0)) { BW.toast('Fill in an amount', '✏️'); return false; }
          if (!cur.payments || !cur.payments.length) cur.payments = [];
          cur.payments.push({ date: $('.modal [data-date]').value || BW.today(), amount: Math.min(amt, left) });
          if (cur.status === 'draft') cur.status = 'sent';
          const done = BW.balanceOf(cur) <= 0;
          if (done) { cur.status = 'paid'; cur.paidAt = BW.today(); }
          await saveNow(); drawSide(); updateTotals(); drawPay();
          if (done) { BW.confetti(); BW.toast('Paid in full. Cha-ching!', '💰'); } else BW.toast(`${BW.money(BW.balanceOf(cur), cur.currency)} still to come`, '🌗');
        } }],
      });
    },
    remind() {
      const s = BW.settings, lang = cur.lang || s.docLang, c = cur.client || {};
      const o = mailFacts(lang, BW.money(BW.balanceOf(cur), cur.currency, lang)), late = o.late;
      const TONES = { friendly: o.M.friendly(o), firm: o.M.firm(o), final: o.M.final(o) };
      let tone = (cur.reminders || []).length >= 2 ? 'final' : (cur.reminders || []).length ? 'firm' : 'friendly';
      const box = document.createElement('div');
      const draw = () => {
        const [subj, body] = TONES[tone];
        const subject = `${subj}: ${cur.number}`;
        box.innerHTML = `<div class="choice-chips" style="margin-bottom:14px">${[['friendly', '🙂 Friendly'], ['firm', '😐 Firm'], ['final', '😤 Final']].map(([k, l]) => `<button type="button" data-tone="${k}" aria-pressed="${tone === k}">${l}</button>`).join('')}</div>
          <div class="mail-preview" translate="no"><b>${esc(subject)}</b>\n\n${esc(body)}</div>
          <p class="muted" style="margin:8px 0 12px">Tip: attach the invoice PDF again. ${late ? `It’s ${late} days late.` : ''}</p>
          ${mailButtons(c.email || '', subject, body)}`;
        $$('[data-tone]', box).forEach((b) => b.onclick = () => { tone = b.dataset.tone; draw(); });
        $$('[data-mail]', box).forEach((a) => a.addEventListener('click', async () => {
          cur.reminders = (cur.reminders || []).concat({ date: BW.today(), tone });
          await saveNow(); drawSide();
        }));
      };
      draw();
      BW.modal({ title: '⏰ Send a reminder', body: box, wide: true, actions: [{ label: 'Done', kind: 'primary' }] });
    },
    async credit() {
      await saveNow();
      const today = BW.today();
      const cn = {
        kind: 'credit', number: nextNumber('credit', today.slice(0, 4)), status: 'draft', issueDate: today, currency: cur.currency, lang: cur.lang || '',
        clientId: cur.clientId, client: Object.assign({}, cur.client), items: cur.items.map((i) => Object.assign({}, i, { id: BW.uid(), qty: -BW.num(i.qty) })),
        discount: cur.discount, reverseCharge: cur.reverseCharge, notes: '', creditFor: cur.id, creditForNumber: cur.number,
      };
      try { await BW.store.put('invoices', cn); await load(); } catch (e) { return BW.error(e); }
      BW.toast(`Credit note ${esc(cn.number)} made. Change the lines if it’s only part of the invoice.`, '↩️');
      location.hash = '#edit/' + cn.id;
    },
    async sent() { cur.status = 'sent'; cur.sentAt = BW.today(); await saveNow(); drawSide(); BW.toast('Marked as sent. Fingers crossed for a quick payment!', '🤞'); },
    async decline() { cur.status = 'declined'; await saveNow(); drawSide(); BW.toast("Their loss. On to the next one!", '💪'); },
    async accept() {
      if (!ready()) return;
      await saveNow();
      const today = BW.today();
      const inv = {
        kind: 'invoice', number: nextNumber('invoice', today.slice(0, 4)), status: 'draft', issueDate: today, dueDate: BW.addDays(today, BW.settings.paymentDays || 14),
        currency: cur.currency, clientId: cur.clientId, client: Object.assign({}, cur.client), items: cur.items.map((i) => Object.assign({}, i, { id: BW.uid() })),
        notes: '', reverseCharge: cur.reverseCharge, fromQuote: cur.id,
      };
      try {
        await BW.store.put('invoices', inv);
        cur.status = 'accepted'; cur.invoiceId = inv.id;
        await saveNow(); await load();
      } catch (e) { return BW.error(e); }
      BW.confetti(); BW.toast('Deal! Your invoice is ready to go', '🤝');
      location.hash = '#edit/' + inv.id;
    },
    async dup() {
      await flush();
      const today = BW.today(), q = cur.kind === 'quote';
      const copy = JSON.parse(JSON.stringify(cur));
      for (const k of ['id', 'createdAt', 'updatedAt', 'sentAt', 'paidAt', 'invoiceId', 'fromQuote']) delete copy[k];
      Object.assign(copy, { number: nextNumber(cur.kind, today.slice(0, 4)), status: 'draft', issueDate: today });
      if (q) copy.validUntil = BW.addDays(today, BW.settings.quoteDays || 30); else copy.dueDate = BW.addDays(today, BW.settings.paymentDays || 14);
      copy.items.forEach((i) => { i.id = BW.uid(); });
      edit(copy, true); typed = true;
      history.replaceState(null, '', '#new/' + copy.kind);
      BW.toast('A copy, not saved yet', '📑');
    },
    async del() {
      if (isNew && !cur.id) { typed = false; isNew = false; cur = null; location.hash = ''; return; }
      const gone = JSON.parse(JSON.stringify(cur));
      dirty = false; cur = null;
      invoices = invoices.filter((i) => i.id !== gone.id);
      location.hash = '';
      await BW.removeWithUndo('invoices', gone, `${gone.kind === 'quote' ? 'Quote' : gone.kind === 'credit' ? 'Credit note' : 'Invoice'} ${esc(gone.number)}`, async () => { await load(); if (!cur) showList(); });
    },
  };
})();
