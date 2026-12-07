/* Olaf does the daily operations with the owner: the same records the Business tools write (see DATA.md in the
   public repository), so everything he does shows up in Clients, Time, Invoices & Quotes, Expenses, Trips, Stock
   and Subscriptions as if the owner had typed it.

   The rules are kept here, not left to the model:
   - Olaf never sends anything: invoices, quotes and letters stay drafts for the owner to check and send;
   - a change to money that already happened (a payment, a quote accepted) waits for the owner's yes;
   - he never guesses an amount, a date or a client: a client must be in the Client Book, a receipt is read, not imagined;
   - every change is listed in memory/operations-log.md, with how to undo it. */
(function () {
  'use strict';
  const LOG = 'memory/operations-log.md';
  const r2 = (n) => Math.round(n * 100) / 100;
  const CATS = ['software', 'travel', 'office', 'food', 'marketing', 'equipment', 'training', 'other'];
  const SUB_CATS = ['software', 'phone', 'insurance', 'office', 'finance', 'other'];
  const PICTURE = /\.(jpe?g|png|gif|webp|heic)$/i, PDF = /\.pdf$/i;

  const client = { type: 'string', description: 'Client name, exactly as in the Client Book (operations_overview lists them).' };
  const TOOLS = [
    { name: 'client_add', description: 'Add a client to the Client Book. Only with details the owner gave or that are on a document they showed you: never invent an address or a VAT number.',
      input_schema: { type: 'object', properties: { name: { type: 'string' }, contact: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' }, address: { type: 'string' }, postcode: { type: 'string' },
        city: { type: 'string' }, country: { type: 'string' }, vat: { type: 'string', description: 'VAT number' }, paymentDays: { type: 'integer', enum: [7, 14, 30, 60] }, lang: { type: 'string', description: 'Language for their documents: nl, en, de, es, it, pt-br, fr, ja, ko' },
        rate: { type: 'number', description: 'Their hourly rate, when it differs from the usual one' }, source: { type: 'string', description: 'How they found the business' }, notes: { type: 'string' } }, required: ['name'] } },
    { name: 'client_update', description: 'Change details of a client in the Client Book (only the fields you give).',
      input_schema: { type: 'object', properties: { client, contact: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' }, address: { type: 'string' }, postcode: { type: 'string' }, city: { type: 'string' },
        country: { type: 'string' }, vat: { type: 'string' }, paymentDays: { type: 'integer', enum: [7, 14, 30, 60] }, lang: { type: 'string' }, rate: { type: 'number' }, notes: { type: 'string' } }, required: ['client'] } },
    { name: 'time_log', description: 'Write hours worked into the Time Tracker, as the owner tells you. Billable unless they say it is not.',
      input_schema: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD' }, hours: { type: 'number', description: 'For example 1.5' }, client, desc: { type: 'string', description: 'What was done, in a few words' },
        billable: { type: 'boolean' }, rate: { type: 'number', description: 'Only when it differs from the client\'s rate' } }, required: ['date', 'hours', 'client', 'desc'] } },
    { name: 'invoice_from_hours', description: 'Turn a client\'s billable hours that are not on an invoice yet into a draft invoice (rate and rounding as in the Time Tracker). With costs: true, their costs to pass on (expenses booked for them) go on it too. Never sends.',
      input_schema: { type: 'object', properties: { client, costs: { type: 'boolean' }, until: { type: 'string', description: 'Only hours up to this day, YYYY-MM-DD' } }, required: ['client'] } },
    { name: 'quote_to_invoice', description: 'The client accepted a quote: mark it accepted and make the invoice from it as a draft. Asks the owner first.',
      input_schema: { type: 'object', properties: { number: { type: 'string', description: 'The quote number, e.g. Q2026-004' } }, required: ['number'] } },
    { name: 'payment_record', description: 'A client paid: record the payment on the invoice (all that is open, or the amount given). Asks the owner first. Only when the owner says the money came in.',
      input_schema: { type: 'object', properties: { number: { type: 'string' }, amount: { type: 'number', description: 'Leave out when they paid everything that was open' }, date: { type: 'string', description: 'YYYY-MM-DD, the day it arrived' } }, required: ['number'] } },
    { name: 'receipt_files', description: 'The receipts and bills in the owner\'s folder that you can read (pictures and PDFs, newest first), and which of them are already booked.',
      input_schema: { type: 'object', properties: {} } },
    { name: 'receipt_read', description: 'Look at a receipt or bill from the owner\'s folder to book it: the shop or supplier, the date, the total with VAT and the VAT rate. Only on models that can see pictures.',
      input_schema: { type: 'object', properties: { file: { type: 'string', description: 'A path from receipt_files' } }, required: ['file'] } },
    { name: 'expense_add', description: 'Book a cost in Expenses. The amount is the total INCLUDING VAT, as on the receipt. Link the receipt file when there is one.',
      input_schema: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD' }, vendor: { type: 'string' }, amount: { type: 'number', description: 'Total with VAT' }, vatRate: { type: 'number', description: 'VAT percentage on the receipt' },
        category: { type: 'string', enum: CATS }, paidBy: { type: 'string', enum: ['business', 'private'] }, client: { type: 'string', description: 'A client to pass this cost on to, if any' }, receipt: { type: 'string', description: 'The file path from receipt_files' }, notes: { type: 'string' } },
        required: ['date', 'vendor', 'amount'] } },
    { name: 'trip_log', description: 'Write a business trip into the Mileage Log.',
      input_schema: { type: 'object', properties: { date: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, km: { type: 'number', description: 'One way' }, roundTrip: { type: 'boolean' }, purpose: { type: 'string' }, client: { type: 'string' } },
        required: ['date', 'from', 'to', 'km', 'purpose'] } },
    { name: 'stock_list', description: 'Everything in Stock with counts, minimums and what is running low.', input_schema: { type: 'object', properties: {} } },
    { name: 'stock_update', description: 'Change a stock count: a delivery came in, items were sold or used, or a new count. Give change (plus or minus) or count (the new total).',
      input_schema: { type: 'object', properties: { item: { type: 'string', description: 'The item name as in stock_list' }, change: { type: 'number' }, count: { type: 'number' }, reason: { type: 'string' } }, required: ['item'] } },
    { name: 'subscriptions_list', description: 'The repeating costs in Subscriptions: what each costs a year, when it renews, and the total.', input_schema: { type: 'object', properties: {} } },
    { name: 'subscription_update', description: 'Add a subscription, or change one: a new price, a new renewal date, or cancelled (after the owner cancelled it with the supplier).',
      input_schema: { type: 'object', properties: { name: { type: 'string' }, amount: { type: 'number', description: 'Per cycle, with VAT' }, cycle: { type: 'string', enum: ['week', 'month', 'quarter', 'year'] }, nextDate: { type: 'string' },
        category: { type: 'string', enum: SUB_CATS }, status: { type: 'string', enum: ['active', 'cancelled'] }, url: { type: 'string' }, notes: { type: 'string' } }, required: ['name'] } },
    { name: 'books_overview', description: 'The money of a period, as in Money: received without VAT, costs, profit, VAT to pay, what to set aside for income tax, open and late invoices, kilometres driven. Read it before you say anything about tax, VAT or profit.',
      input_schema: { type: 'object', properties: { period: { type: 'string', enum: ['month', 'quarter', 'year'], description: 'This one; default quarter' } } } },
  ];
  const NAMES = new Set(TOOLS.map((t) => t.name));

  const PROMPT = `## The daily operations

You do the daily operations with the owner, in the same records their Busy tools use, so everything you do shows up there: the Client Book, the Time Tracker, Invoices & Quotes, Expenses, the Mileage Log, Stock and Subscriptions.
- Read first: operations_overview for clients, invoices, quotes and open hours; books_overview for profit, VAT and tax; stock_list and subscriptions_list for those.
- Invoices and quotes are drafts the owner checks and sends from Invoices & Quotes. You never send anything, and you never say something was sent.
- A payment or an accepted quote changes the books: the app asks the owner first. Record a payment only when the owner says the money came in.
- Receipts: receipt_files, then receipt_read for each, then expense_add with what is on it. Can't you read a picture on this model, or is something unreadable? Ask the owner for the amount and the date; never guess.
- Never invent an amount, a date, an address or a VAT number. A new client goes into the Client Book (client_add) with what the owner gave you.
- VAT and tax: say what the numbers in Busy show, and that the tax office's own rules decide; you are not a tax adviser.
- A job with several steps (all of last month's receipts, invoicing every client with open hours) gets a plan (job_plan), ticks (job_step) and job_done at the end: what changed, how to check it in which tool, how to undo it.`;

  const host = () => (window.BW_HOST && window.BW_HOST.web) || null;
  const err = (t) => ({ error: t });
  const lc = (s) => String(s || '').trim().toLowerCase();
  async function findClient(name) {
    const all = await BW.store.all('clients'), want = lc(name);
    const c = all.find((x) => lc(x.name) === want) || (want ? all.find((x) => lc(x.name).includes(want)) : null);
    return { c, all };
  }
  const noClient = (name, all) => err(`There is no client called "${name}". The Client Book has: ${all.map((x) => x.name).join(', ') || 'nobody yet'}. Add them with client_add (ask the owner for the details) or use the exact name.`);
  const date = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? String(d) : BW.today());
  const snapshot = (c) => Object.fromEntries(['name', 'contact', 'email', 'address', 'postcode', 'city', 'country', 'vat'].map((f) => [f, c[f] || '']));
  const usualVat = () => (BW.vatRates()[0] != null ? BW.vatRates()[0] : 21);
  const money = (n) => `${r2(n).toFixed(2)} ${BW.settings.currency || ''}`.trim();
  async function findInvoice(number) {
    const key = String(number || '').trim(), all = await BW.store.all('invoices');
    return { i: all.find((x) => x.id === key || x.number === key), all };
  }
  // The Time Tracker's own rules: the rate, and the minutes rounded up for the invoice.
  const mins = (d) => { const m = String(d || '').match(/^(\d+):(\d\d)$/); return m ? Number(m[1]) * 60 + Number(m[2]) : Math.round(BW.num(d) * 60); };
  const billed = (m) => { const r = BW.num(BW.settings.timeRound); return r > 0 ? Math.ceil(m / r) * r : m; };
  const rateOf = (e, c) => BW.num(e.rate) || BW.num(c && c.rate) || BW.num(BW.settings.hourlyRate) || 75;
  const billable = (e) => e.billable !== false && e.billable !== 0 && e.billable !== '0';
  const expVat = (e) => { const r = BW.num(e.vatRate), a = BW.num(e.amount); return r2(a * r / (100 + r)); };
  const short = (d) => BW.fmtDate ? BW.fmtDate(d, { day: 'numeric', month: 'short' }) : d;

  async function log(what, undo) {
    const WS = BW.olafWs;
    if (!WS) return;
    const line = `- ${new Date().toISOString().slice(0, 16).replace('T', ' ')} · ${what}${undo ? ` · undo: ${undo}` : ''}`;
    const old = WS.read(LOG) || '# What Olaf did in your operations\n\nEvery change Olaf made in your Busy tools, newest last, with how to undo it.\n';
    try { await WS.write(LOG, old.trimEnd() + '\n' + line + '\n'); } catch (e) { /* the log never stops the work */ }
  }

  function range(period) {
    const t = BW.today(), y = t.slice(0, 4), m = Number(t.slice(5, 7));
    if (period === 'month') return [t.slice(0, 7) + '-01', t.slice(0, 7) + '-31'];
    if (period === 'year') return [`${y}-01-01`, `${y}-12-31`];
    const q0 = Math.floor((m - 1) / 3) * 3 + 1;
    return [`${y}-${String(q0).padStart(2, '0')}-01`, `${y}-${String(q0 + 2).padStart(2, '0')}-31`];
  }

  const ops = (BW.olafOps = {
    TOOLS, PROMPT,
    handles: (name) => NAMES.has(name),
    /* ctx: { model, ask(kind, info) } — ask resolves to the owner's yes; without it the app's own dialog asks. */
    async dispatch(name, input, ctx = {}) {
      input = input || {};
      const ask = ctx.ask || ((kind, info) => BW.confirm(`${BW.esc(info.label)}?${info.why ? ' ' + BW.esc(info.why) : ''}`, { title: '✋ Your yes, please', ok: 'Yes, go ahead' }));
      try {
        if (name === 'client_add') {
          const nm = String(input.name || '').trim();
          if (!nm) return err('A client needs a name.');
          const { c, all } = await findClient(nm);
          if (c && lc(c.name) === lc(nm)) return err(`${c.name} is already in the Client Book. Use client_update to change their details.`);
          const rec = { name: nm };
          ['contact', 'email', 'phone', 'address', 'postcode', 'city', 'country', 'vat', 'lang', 'source', 'notes'].forEach((k) => { if (input[k]) rec[k] = String(input[k]).trim(); });
          if (input.paymentDays) rec.paymentDays = String(input.paymentDays);
          if (input.rate) rec.rate = String(BW.num(input.rate));
          const saved = await BW.store.put('clients', rec);
          await log(`added the client ${nm} to the Client Book`, 'remove them in Clients');
          return `${saved.name} is in the Client Book (${all.length + 1} clients now).`;
        }
        if (name === 'client_update') {
          const { c, all } = await findClient(input.client);
          if (!c) return noClient(input.client, all);
          const changed = [];
          ['contact', 'email', 'phone', 'address', 'postcode', 'city', 'country', 'vat', 'lang', 'notes'].forEach((k) => { if (input[k] != null && String(input[k]) !== String(c[k] || '')) { c[k] = String(input[k]).trim(); changed.push(k); } });
          if (input.paymentDays) { c.paymentDays = String(input.paymentDays); changed.push('paymentDays'); }
          if (input.rate != null) { c.rate = String(BW.num(input.rate)); changed.push('rate'); }
          if (!changed.length) return 'Nothing to change.';
          await BW.store.put('clients', c);
          await log(`changed ${changed.join(', ')} of ${c.name}`, 'change it back in Clients');
          return `Updated ${c.name}: ${changed.join(', ')}.`;
        }
        if (name === 'time_log') {
          const { c, all } = await findClient(input.client);
          if (!c) return noClient(input.client, all);
          const h = BW.num(input.hours);
          if (!(h > 0) || h > 24) return err('Give the hours worked, more than 0 and at most 24.');
          const m = Math.round(h * 60), dur = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
          const rec = { date: date(input.date), dur, desc: String(input.desc || '').trim(), clientId: c.id, rate: input.rate ? String(BW.num(input.rate)) : '', billable: input.billable === false ? 0 : 1 };
          await BW.store.put('time', rec);
          await log(`logged ${dur} for ${c.name} on ${rec.date}: ${rec.desc}`, 'delete the entry in Time');
          return `Logged ${dur} for ${c.name} on ${rec.date}${rec.billable ? '' : ' (not billable)'}.`;
        }
        if (name === 'invoice_from_hours') {
          const { c, all } = await findClient(input.client);
          if (!c) return noClient(input.client, all);
          const until = /^\d{4}-\d{2}-\d{2}$/.test(String(input.until || '')) ? String(input.until) : '9999';
          const time = (await BW.store.all('time')).filter((e) => e.clientId === c.id && !e.invoiceId && e.dur && billable(e) && e.date <= until).sort((a, b) => a.date.localeCompare(b.date));
          const costs = input.costs ? (await BW.store.all('expenses')).filter((e) => e.clientId === c.id && !e.invoiceId && BW.num(e.amount)) : [];
          if (!time.length && !costs.length) return err(`${c.name} has no billable hours${input.costs ? ' or costs' : ''} that are not on an invoice yet.`);
          const today = BW.today(), vat = usualVat(), invoices = await BW.store.all('invoices');
          const items = time.map((e) => ({ id: BW.uid(), desc: `${short(e.date)} – ${e.desc || 'Work'}`, qty: r2(billed(mins(e.dur)) / 60), price: rateOf(e, c), vat }))
            .concat(costs.map((e) => ({ id: BW.uid(), desc: `${e.vendor || 'Cost'} (${short(e.date)})`, qty: 1, price: r2(BW.num(e.amount) - expVat(e)), vat })));
          const inv = { kind: 'invoice', number: BW.nextNumber(invoices, 'invoice', today.slice(0, 4)), status: 'draft', issueDate: today,
            dueDate: BW.addDays(today, BW.num(c.paymentDays) || BW.num(BW.settings.paymentDays) || 14), currency: BW.settings.currency, clientId: c.id, lang: c.lang || '',
            client: snapshot(c), items, notes: '', reverseCharge: false };
          const saved = await BW.store.put('invoices', inv);
          time.forEach((e) => { e.invoiceId = saved.id; }); costs.forEach((e) => { e.invoiceId = saved.id; });
          if (time.length) await BW.store.putMany('time', time);
          if (costs.length) await BW.store.putMany('expenses', costs);
          await log(`made draft invoice ${saved.number} for ${c.name} from ${time.length} time entries${costs.length ? ` and ${costs.length} costs` : ''}`, `delete the draft in Invoices & Quotes (the hours become open again)`);
          return `Draft invoice ${saved.number} for ${c.name} is in Invoices & Quotes: ${time.length} time entries${costs.length ? `, ${costs.length} costs` : ''}, ${money(BW.invoiceTotals(saved).total)} with VAT. The owner checks it and sends it.`;
        }
        if (name === 'quote_to_invoice') {
          const { i: q, all } = await findInvoice(input.number);
          if (!q || q.kind !== 'quote') return err('No quote with that number. Use operations_overview to see the quotes.');
          if (q.status === 'accepted' && q.invoiceId) return err(`${q.number} is already accepted; its invoice is a draft in Invoices & Quotes.`);
          const label = `mark quote ${q.number} accepted and make its invoice`;
          if (!(await ask('final', { label, book: true, why: `${(q.client || {}).name || ''}, ${money(BW.invoiceTotals(q).total)}` }))) return err(`The owner said no to "${label}". Ask what they would like instead.`);
          const today = BW.today(), c = (await BW.store.all('clients')).find((x) => x.id === q.clientId) || {};
          const inv = await BW.store.put('invoices', { kind: 'invoice', number: BW.nextNumber(all, 'invoice', today.slice(0, 4)), status: 'draft', issueDate: today,
            dueDate: BW.addDays(today, BW.num(c.paymentDays) || BW.num(BW.settings.paymentDays) || 14), currency: q.currency || BW.settings.currency, clientId: q.clientId, lang: q.lang || '',
            client: Object.assign({}, q.client), items: (q.items || []).map((it) => Object.assign({}, it, { id: BW.uid() })), notes: '', reverseCharge: !!q.reverseCharge, fromQuote: q.id });
          q.status = 'accepted'; q.invoiceId = inv.id;
          await BW.store.put('invoices', q);
          await log(`marked quote ${q.number} accepted and made draft invoice ${inv.number}`, 'delete the draft invoice and set the quote back to sent in Invoices & Quotes');
          return `Quote ${q.number} is accepted. Draft invoice ${inv.number} (${money(BW.invoiceTotals(inv).total)}) is in Invoices & Quotes for the owner to check and send.`;
        }
        if (name === 'payment_record') {
          const { i } = await findInvoice(input.number);
          if (!i || i.kind !== 'invoice') return err('No invoice with that number. Use operations_overview.');
          const open = BW.balanceOf(i);
          if (!(open > 0)) return err(`${i.number} has nothing open.`);
          const amt = input.amount == null ? open : Math.min(BW.num(input.amount), open);
          if (!(amt > 0)) return err('Give an amount above 0.');
          const when = date(input.date), label = `record ${money(amt)} received on ${i.number}`;
          if (!(await ask('final', { label, book: true, why: `${(i.client || {}).name || ''}, ${when}` }))) return err(`The owner said no to "${label}".`);
          i.payments = (i.payments || []).concat([{ date: when, amount: r2(amt) }]);
          if (i.status === 'draft') i.status = 'sent';
          if (!i.sentAt) i.sentAt = i.issueDate;
          if (BW.balanceOf(i) <= 0.005) { i.status = 'paid'; i.paidAt = when; }
          await BW.store.put('invoices', i);
          await log(`recorded ${money(amt)} received on ${i.number} (${when})`, 'remove the payment in Invoices & Quotes');
          return `Recorded ${money(amt)} on ${i.number}. ${i.status === 'paid' ? 'It is paid in full.' : `Still open: ${money(BW.balanceOf(i))}.`}`;
        }
        if (name === 'receipt_files') {
          const files = await receiptFiles();
          if (!files.length) return 'There are no pictures or PDFs in the owner\'s folder yet. Ask them to put their receipts in the folder (Expenses → drop them in, or the folder content-inbox), then look again.';
          const booked = new Set((await BW.store.all('expenses')).map((e) => e.receipt).filter(Boolean));
          return 'Receipts and bills in the owner\'s folder (newest first):\n' + files.map((f) => `${f}${booked.has(f) ? ' (already booked)' : ''}`).join('\n');
        }
        if (name === 'receipt_read') {
          const file = String(input.file || '').replace(/^\/+/, '');
          if (!PICTURE.test(file) && !PDF.test(file)) return err('That is not a picture or a PDF. Use a path from receipt_files.');
          const m = ctx.model || {};
          if (PICTURE.test(file) && m.vision === false) return err('This model cannot see pictures. Ask the owner for the supplier, the date, the total and the VAT rate on the receipt.');
          if (PDF.test(file) && !(BW.ai && BW.ai.supplier && BW.ai.supplier.id === 'anthropic')) return err('PDFs can only be read with Claude. Ask the owner for the supplier, the date, the total and the VAT rate on the bill.');
          const blob = await BW.store.readFile(file);
          if (!blob) return err(`There is no file at ${file}. Use receipt_files.`);
          if (blob.size > 8 * 1024 * 1024) return err('That file is too big to read (over 8 MB). Ask the owner for the details on it.');
          const data = await b64(blob);
          const type = PDF.test(file) ? 'application/pdf' : (blob.type && /^image\//.test(blob.type) ? blob.type : /\.png$/i.test(file) ? 'image/png' : /\.webp$/i.test(file) ? 'image/webp' : /\.gif$/i.test(file) ? 'image/gif' : 'image/jpeg');
          const block = PDF.test(file) ? { type: 'document', source: { type: 'base64', media_type: type, data } } : { type: 'image', source: { type: 'base64', media_type: type, data } };
          return { content: [{ type: 'text', text: `The receipt ${file}. Read the supplier, the date, the total with VAT and the VAT rate; book it with expense_add (receipt: "${file}"). Unreadable? Ask the owner.` }, block] };
        }
        if (name === 'expense_add') {
          const amount = BW.num(input.amount);
          if (!(amount > 0)) return err('Give the total with VAT, as on the receipt.');
          const vendor = String(input.vendor || '').trim();
          if (!vendor) return err('Give the shop or supplier.');
          let cid = '';
          if (input.client) { const { c, all } = await findClient(input.client); if (!c) return noClient(input.client, all); cid = c.id; }
          const receipt = String(input.receipt || '').replace(/^\/+/, '');
          if (receipt) {
            const dup = (await BW.store.all('expenses')).find((e) => e.receipt === receipt);
            if (dup) return err(`That receipt is already booked (${dup.vendor}, ${dup.date}, ${money(BW.num(dup.amount))}).`);
          }
          const rate = input.vatRate == null ? usualVat() : BW.num(input.vatRate);
          const rec = { date: date(input.date), vendor, amount: String(r2(amount)), vatRate: rate, category: CATS.includes(input.category) ? input.category : 'other',
            paidBy: input.paidBy === 'private' ? 'private' : 'business', clientId: cid, notes: String(input.notes || ''), receipt };
          await BW.store.put('expenses', rec);
          await log(`booked ${money(amount)} from ${vendor} (${rec.date}, ${rate}% VAT, ${rec.category})${receipt ? ` with the receipt ${receipt}` : ''}`, 'delete it in Expenses');
          return `Booked in Expenses: ${vendor}, ${rec.date}, ${money(amount)} with ${rate}% VAT (${money(expVat(rec))} VAT), ${rec.category}${cid ? ', to pass on to the client' : ''}.`;
        }
        if (name === 'trip_log') {
          const km = BW.num(input.km);
          if (!(km > 0)) return err('Give the kilometres, one way.');
          let cid = '';
          if (input.client) { const { c, all } = await findClient(input.client); if (!c) return noClient(input.client, all); cid = c.id; }
          const rec = { date: date(input.date), from: String(input.from || ''), to: String(input.to || ''), km: String(km), roundTrip: input.roundTrip ? 1 : 0, purpose: String(input.purpose || ''), clientId: cid };
          await BW.store.put('trips', rec);
          await log(`logged a trip ${rec.from} → ${rec.to}, ${km * (rec.roundTrip ? 2 : 1)} km (${rec.date})`, 'delete it in Mileage');
          return `Logged in Mileage: ${rec.from} → ${rec.to}, ${km * (rec.roundTrip ? 2 : 1)} km on ${rec.date}.`;
        }
        if (name === 'stock_list') {
          const items = await BW.store.all('stock');
          if (!items.length) return 'Stock is empty.';
          return JSON.stringify(items.map((x) => ({ name: x.name, sku: x.sku || undefined, count: BW.num(x.qty), min: BW.num(x.min), low: BW.num(x.qty) <= BW.num(x.min) || undefined, cost: BW.num(x.cost) || undefined, price: BW.num(x.price) || undefined, location: x.location || undefined })), null, 1);
        }
        if (name === 'stock_update') {
          const items = await BW.store.all('stock'), want = lc(input.item);
          const x = items.find((i) => lc(i.name) === want) || items.find((i) => want && lc(i.name).includes(want));
          if (!x) return err(`No item called "${input.item}". Stock has: ${items.map((i) => i.name).join(', ') || 'nothing yet'}.`);
          const before = BW.num(x.qty), after = input.count != null ? Math.max(0, BW.num(input.count)) : Math.max(0, before + BW.num(input.change));
          if (after === before) return 'The count stays the same.';
          x.qty = after;
          await BW.store.put('stock', x);
          await BW.store.put('stockmoves', { itemId: x.id, date: new Date().toISOString(), change: after - before, reason: String(input.reason || (input.count != null ? 'Counted' : after > before ? 'Received' : 'Sold or used')), after });
          await log(`changed the count of ${x.name} from ${before} to ${after}`, 'set the count back in Stock');
          return `${x.name}: ${before} → ${after}${after <= BW.num(x.min) ? ` (at or below the minimum of ${BW.num(x.min)}: time to reorder)` : ''}.`;
        }
        if (name === 'subscriptions_list') {
          const subs = (await BW.store.all('subscriptions')).filter((s) => s.status !== 'cancelled');
          if (!subs.length) return 'No subscriptions yet.';
          const perYear = (s) => BW.num(s.amount) * ({ week: 52, month: 12, quarter: 4, year: 1 }[s.cycle || 'month'] || 12);
          return JSON.stringify({ total_per_year: r2(subs.reduce((a, s) => a + perYear(s), 0)), subscriptions: subs.map((s) => ({ name: s.name, amount: BW.num(s.amount), cycle: s.cycle || 'month', per_year: r2(perYear(s)), renews: s.nextDate, category: s.category, url: s.url || undefined })) }, null, 1);
        }
        if (name === 'subscription_update') {
          const subs = await BW.store.all('subscriptions'), want = lc(input.name);
          let x = subs.find((s) => lc(s.name) === want) || subs.find((s) => want && lc(s.name).includes(want));
          const isNew = !x;
          if (isNew) {
            if (!(BW.num(input.amount) > 0)) return err('A new subscription needs its price per cycle.');
            x = { name: String(input.name).trim(), cycle: 'month', category: 'software', nextDate: BW.addDays(BW.today(), 30), status: 'active', vatRate: usualVat() };
          }
          ['cycle', 'nextDate', 'category', 'status', 'url', 'notes'].forEach((k) => { if (input[k] != null) x[k] = String(input[k]); });
          if (input.amount != null) x.amount = String(r2(BW.num(input.amount)));
          await BW.store.put('subscriptions', x);
          await log(`${isNew ? 'added' : 'changed'} the subscription ${x.name}${x.status === 'cancelled' ? ' (cancelled)' : ''}`, isNew ? 'delete it in Subscriptions' : 'change it back in Subscriptions');
          return `${isNew ? 'Added' : 'Updated'} ${x.name}: ${money(BW.num(x.amount))} a ${x.cycle}${x.status === 'cancelled' ? ', cancelled' : `, renews ${x.nextDate}`}.`;
        }
        if (name === 'books_overview') return JSON.stringify(await books(input.period || 'quarter'), null, 1);
        return err('Unknown tool');
      } catch (e) {
        return err(String((e && e.message) || e));
      }
    },
  });

  // The same sums as the Money page (apps/money): cash basis for income, VAT by the invoice date.
  async function books(period) {
    const [a, b] = range(period), within = (d) => d && d >= a && d <= b;
    const [invoices, expenses, trips] = await Promise.all(['invoices', 'expenses', 'trips'].map((n) => BW.store.all(n)));
    let earned = 0;
    invoices.filter((i) => i.kind !== 'quote').forEach((i) => { const t = BW.invoiceTotals(i), share = t.total ? t.subtotal / t.total : 0; BW.paymentsOf(i).forEach((p) => { if (within(p.date)) earned += BW.num(p.amount) * share; }); });
    const spent = expenses.filter((e) => within(e.date) && e.paidBy !== 'private');
    const costs = spent.reduce((s, e) => s + BW.num(e.amount) - expVat(e), 0);
    const issued = invoices.filter((i) => (i.kind === 'invoice' || i.kind === 'credit') && i.status !== 'draft' && within(i.issueDate));
    const vatOut = issued.reduce((s, i) => s + BW.invoiceTotals(i).vatTotal, 0), vatIn = spent.reduce((s, e) => s + expVat(e), 0);
    const pct = BW.num(BW.settings.taxReserve == null ? 30 : BW.settings.taxReserve), profit = earned - costs;
    const open = invoices.filter((i) => i.kind === 'invoice' && i.status === 'sent' && BW.balanceOf(i) > 0);
    const km = trips.filter((t) => within(t.date)).reduce((s, t) => s + BW.num(t.km) * (Number(t.roundTrip) ? 2 : 1), 0);
    return { period, from: a, to: b.replace(/-31$/, '-' + String(new Date(Number(b.slice(0, 4)), Number(b.slice(5, 7)), 0).getDate())), currency: BW.settings.currency,
      received_without_vat: r2(earned), costs_without_vat: r2(costs), profit: r2(profit), vat_on_sales: r2(vatOut), vat_on_costs: r2(vatIn), vat_to_pay: r2(Math.max(0, vatOut - vatIn)),
      set_aside_for_income_tax: r2(Math.max(0, profit * pct / 100)), tax_reserve_percent: pct, open_invoices: open.length, open_total: r2(open.reduce((s, i) => s + BW.balanceOf(i), 0)),
      late_invoices: open.filter((i) => i.dueDate < BW.today()).map((i) => i.number), km_driven: r2(km), costs_without_receipt: spent.filter((e) => !e.receipt).length,
      note: 'What Busy shows from the owner\'s own records. The tax office\'s rules decide what is owed.' };
  }

  async function receiptFiles() {
    const h = host();
    let files = [];
    if (h && h.files) { try { files = await h.files(); } catch (e) { files = []; } }
    if (!files.length && BW.store.listFiles) {
      for (const dir of ['content-inbox', 'Receipts', `Receipts/${BW.today().slice(0, 4)}`]) { try { (await BW.store.listFiles(dir)).forEach((f) => files.push(typeof f === 'string' ? (f.includes('/') ? f : `${dir}/${f}`) : `${dir}/${f.name}`)); } catch (e) { /* no such folder */ } }
    }
    return files.filter((f) => PICTURE.test(f) || PDF.test(f)).slice(0, 60);
  }
  const b64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
})();
