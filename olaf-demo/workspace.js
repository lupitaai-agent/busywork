/* Olaf's workspace: its files and the tools Claude can call on them.
   Files are one Busy collection ('olaf-files', one record per path), so they live in the owner's
   folder or browser like everything else. Finished work is also written as a plain file under Olaf/
   in the owner's folder. Skills are read-only and come from the bundled library. */
(function () {
  'use strict';
  const LIB = BW.olafLibrary;
  const COLL = 'olaf-files';
  // The brand profile's own words that Olaf may change, and what the owner sees them called.
  const PROFILE_SAYS = { category: 'What you are, in buyers’ words', offer: 'What you sell', area: 'Where you sell', buyers: 'Who buys', words: 'Words your customers use', useWords: 'Words to use', avoidWords: 'Words to avoid', proof: 'Your proof', barrierNotes: 'What holds people back', goals: 'Your goals', budget: 'Budget a month', hours: 'Hours a week' };
  const PROFILE = Object.keys(PROFILE_SAYS);
  const WRITABLE = ['brand-documents/', 'memory/', 'output/', 'content-inbox/'];
  const READABLE = WRITABLE.concat(['skills/']);
  const MAX_FILE = 400000; // characters; bigger files are cut when read, refused when written

  let files = new Map(); // path → record
  let profile = null; // the brand profile of Brand Strategy

  /* Olaf's files the safe way (experts/files.js): he adds and changes lines without rewriting the file, and the file as
     it was is kept. Every line of the brand documents and the memory counts; the hot cache is meant to be rewritten. */
  const REWRITTEN = ['memory/hot-cache.md', 'memory/browser-log.md'];
  const badPath = (path) => (!WRITABLE.some((d) => path.startsWith(d)) || path.endsWith('/') ? `Olaf can only write files inside ${WRITABLE.join(', ')}` : /\.\.|[\\:*?"<>|]/.test(path) ? 'That file name is not allowed.' : '');
  const safe = BW.expertFiles({
    clean: (p) => norm(p),
    writable: badPath,
    guarded: (p) => /^(brand-documents|memory)\//.test(p) && !REWRITTEN.includes(p),
    read: (p) => (files.get(p) ? files.get(p).content : null),
    prev: (p) => (files.get(p) || {}).prev || [],
    write: (p, content, more) => ws.write(p, content, more),
  });

  // The daily operations as Olaf reads them: who owes what, what is ready to go out, where the hours went.
  async function operations() {
    const today = BW.today(), month = today.slice(0, 7);
    const [invoices, clients, time, expenses] = await Promise.all(['invoices', 'clients', 'time', 'expenses'].map((n) => BW.store.all(n)));
    const days = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
    const name = (i) => (i.client && i.client.name) || (clients.find((c) => c.id === i.clientId) || {}).name || '';
    const about = (i) => ((i.items || [])[0] || {}).desc || '';
    const inv = invoices.filter((i) => i.kind === 'invoice');
    const mins = (d) => { const m = String(d || '').match(/^(\d+):(\d\d)$/); return m ? Number(m[1]) * 60 + Number(m[2]) : Math.round(BW.num(d) * 60); };
    const unbilled = {};
    time.filter((t) => t.billable !== false && !t.invoiceId && t.clientId).forEach((t) => { unbilled[t.clientId] = (unbilled[t.clientId] || 0) + mins(t.dur); });
    const open = {};
    inv.filter((i) => i.status === 'sent').forEach((i) => { open[i.clientId] = (open[i.clientId] || 0) + BW.balanceOf(i); });
    return {
      today, currency: BW.settings.currency,
      waitingForPayment: inv.filter((i) => i.status === 'sent' && BW.balanceOf(i) > 0).map((i) => ({ number: i.number, client: name(i), about: about(i), stillOpen: BW.balanceOf(i), due: i.dueDate, daysLate: Math.max(0, days(i.dueDate, today)), remindersSent: (i.reminders || []).map((r) => `${r.date} (${r.tone || 'friendly'})`) })),
      draftsNotSent: inv.filter((i) => i.status === 'draft').map((i) => ({ number: i.number, client: name(i), about: about(i), total: BW.invoiceTotals(i).total })),
      quotesOut: invoices.filter((i) => i.kind === 'quote' && i.status === 'sent').map((i) => ({ number: i.number, client: name(i), about: about(i), total: BW.invoiceTotals(i).total, validUntil: i.validUntil || '' })),
      paidThisMonth: inv.flatMap((i) => BW.paymentsOf(i).filter((p) => (p.date || '').startsWith(month)).map((p) => ({ client: name(i), amount: BW.num(p.amount), date: p.date }))),
      spentThisMonth: Math.round(expenses.filter((e) => (e.date || '').startsWith(month)).reduce((t, e) => t + BW.num(e.amount), 0) * 100) / 100,
      hoursNotInvoiced: Object.entries(unbilled).filter(([, m]) => m > 0).map(([id, m]) => ({ client: (clients.find((c) => c.id === id) || {}).name || '', hours: Math.round(m / 6) / 10 })),
      clients: clients.map((c) => ({ name: c.name, contact: c.contact || '', foundUsThrough: c.source || '', paysWithinDays: BW.num(c.paymentDays) || BW.num(BW.settings.paymentDays) || 14, stillOpen: Math.round((open[c.id] || 0) * 100) / 100 })),
      note: invoices.length ? undefined : 'No invoices or quotes yet.',
    };
  }

  const ws = (BW.olafWs = {
    WRITABLE,
    // What every conversation starts with (agent.js, brandContext).
    ALWAYS: ['brand-documents/brand-growth-profile.md', 'brand-documents/product-marketing-context.md', 'brand-documents/brand-voice.md', 'brand-documents/icps.md', 'memory/hot-cache.md', 'memory/notes.md', 'memory/marketing-journey.md'],
    async load() {
      files = new Map((await BW.store.all(COLL)).map((r) => [r.path, r]));
      profile = (await BW.store.all('mktprofile'))[0] || null;
      return files;
    },
    // A new workspace starts from the blank templates. An owner who already filled in the Marketing
    // Studio's brand profile gets it as their growth profile straight away.
    async ensureSeeded() {
      await ws.load();
      const add = [];
      for (const [path, content] of Object.entries(LIB.templates)) if (!files.has(path)) add.push(rec(path, content));
      ['output/', 'content-inbox/'].forEach((d) => { if (!ws.list(d).length && !files.has(d + 'README.md')) add.push(rec(d + 'README.md', d === 'output/' ? '# Output\n\nFinished work from Olaf lands here.\n' : '# Content inbox\n\nDrop notes, exports and drafts here for Olaf to work from.\n')); });
      const growth = files.get('brand-documents/brand-growth-profile.md');
      const growthBlank = !growth || /\[FILL/.test(growth.content) && (growth.content.match(/\[FILL/g) || []).length > 8;
      if (growthBlank && BW.mkt && BW.mkt.olafMarkdown) {
        const prof = (await BW.store.all('mktprofile'))[0];
        if (prof && (prof.category || (prof.ceps || []).length)) add.push(rec('brand-documents/brand-growth-profile.md', BW.mkt.olafMarkdown(Object.assign(BW.mkt.blank(), prof))));
      }
      if (add.length) { await BW.store.putMany(COLL, add); await ws.load(); }
      return add.length;
    },
    list(dir) {
      dir = norm(dir || '');
      if (dir === 'skills/' || dir === 'skills') return LIB.skills.map((s) => 'skills/' + s.id + '/');
      if (dir.startsWith('skills/')) {
        const id = dir.split('/')[1];
        return ['skills/' + id + '/SKILL.md'].concat(Object.keys(LIB.refs).filter((k) => k.startsWith('skills/' + id + '/')));
      }
      if (!dir) return READABLE.slice();
      const out = new Set();
      for (const p of files.keys()) if (p.startsWith(dir)) { const rest = p.slice(dir.length); out.add(dir + (rest.includes('/') ? rest.split('/')[0] + '/' : rest)); }
      return [...out].sort();
    },
    read(path) {
      path = norm(path);
      if (path.startsWith('skills/')) {
        const m = path.match(/^skills\/([^/]+)\/SKILL\.md$/);
        if (m) { const s = LIB.skills.find((x) => x.id === m[1]); return s ? s.body : null; }
        return LIB.refs[path] == null ? null : LIB.refs[path];
      }
      const r = files.get(path);
      return r ? r.content : null;
    },
    // more: what else goes on the record (prev: the versions before this one, experts/files.js).
    async write(path, content, more) {
      path = norm(path);
      const bad = badPath(path); if (bad) throw new Error(bad);
      if (String(content).length > MAX_FILE) throw new Error('That file is too big to save.');
      const r = Object.assign(files.get(path) || {}, { id: idFor(path), path, content: String(content) }, more || {});
      // Anything Olaf writes for the owner waits for them: a changed deliverable is a draft again.
      if (path.startsWith('output/')) r.status = 'draft';
      await BW.store.put(COLL, r);
      files.set(path, r);
      mirror(path, r.content);
      return r;
    },
    async remove(path) {
      const r = files.get(path);
      if (r) { await BW.store.remove(COLL, r.id); files.delete(path); }
    },
    all: () => [...files.values()].sort((a, b) => a.path.localeCompare(b.path)),
    // The versions of a file from before Olaf's last changes, newest first: [{ at, content }].
    versions: (path) => (files.get(norm(path)) || {}).prev || [],
    // The files a text names, loaded for the model (experts/files.js). skip: what it already has.
    named: (said, skip, spoken) => BW.expertNamedFiles(said, { spoken: spoken ? /^(?:brand-documents|memory)\// : null, skipSpoken: ws.ALWAYS, paths: () => [...files.keys()], read: (p) => ws.read(p), skip, blank: (p) => (String(ws.read(p) || '').match(/\[FILL/g) || []).length >= 8 }),
    // i18n: skip
    // The brand profile as the owner keeps it under Brand Strategy, for a conversation.
    profileText: () => (profile ? PROFILE.filter((k) => String(profile[k] || '').trim()).map((k) => `**${PROFILE_SAYS[k]}:** ${String(profile[k]).trim().slice(0, 900)}`).join('\n') : ''),
    // i18n: end
    isFilled(path) { const c = ws.read(path); return !!c && (c.match(/\[FILL/g) || []).length < 8; },

    /* ---------- the tools Claude can call ---------- */
    TOOLS: [
      { name: 'list_dir', description: 'List files and folders in your workspace. Folders: brand-documents/, memory/, output/, content-inbox/, and skills/ (read-only). An empty path lists the top level.',
        input_schema: { type: 'object', properties: { path: { type: 'string', description: 'Folder, e.g. "memory/"' } }, required: ['path'] } },
      { name: 'read_file', description: 'Read a file from your workspace, e.g. "brand-documents/brand-voice.md" or "skills/content-writer/references/x.md".',
        input_schema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
      { name: 'use_skill', description: 'Read the full instructions of one of your skills. Call it before you do a job that one of your skills covers, unless that skill is already in your instructions: the skill holds the steps, the tools to use and the limits. The answer also lists the skill\'s reference files, which you read with read_file when the skill points at them.',
        input_schema: { type: 'object', properties: { skill: { type: 'string', description: 'The skill id, from the list in your instructions' } }, required: ['skill'] } },
      { name: 'write_file', description: 'Make a new file in brand-documents/, memory/, output/ or content-inbox/. Deliverables go in output/ with a descriptive name ending in .md. It replaces the whole file when there is one, so for a file that exists use append_file or edit_file.',
        input_schema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } },
      ...safe.TOOLS,
      { name: 'business_numbers', description: 'The owner\'s marketing numbers in one go, the same as their Insights page: new customers, active customers, revenue and spend per month from invoices and the plan; where new customers came from; cost per new customer; repeat share; the monthly numbers recorded on the dashboard; and the observations the dashboard shows. Use for check-ins and monthly reviews.',
        input_schema: { type: 'object', properties: {} } },
      { name: 'brand_profile', description: 'The owner\'s brand profile, as shown on the Brand Strategy page and used by the Marketing Studio: the category in buyers\' words, what they sell, the area, the buyers, words to use and avoid, proof, goals, budget and hours.',
        input_schema: { type: 'object', properties: {} } },
      { name: 'brand_profile_update', description: 'Change the brand profile when something in it is out of date or differs from the brand documents. Give only the fields that change, each as the whole new text. Busy shows the owner the change and asks first.',
        input_schema: { type: 'object', properties: Object.fromEntries(PROFILE.map((k) => [k, { type: 'string' }])) } },
      { name: 'plan_list', description: 'The owner\'s marketing plan: every activity on the shared dashboard (also shown in the Marketing Studio), with id, month, title, channel, cost, buying moment and status (planned, live, done).',
        input_schema: { type: 'object', properties: {} } },
      { name: 'plan_add', description: 'Add activities to the owner\'s marketing plan on the dashboard. Use it for every plan you make, so the owner sees it month by month. Check plan_list first so you do not add duplicates.',
        input_schema: { type: 'object', properties: { activities: { type: 'array', items: { type: 'object', properties: {
          month: { type: 'string', description: 'YYYY-MM' }, title: { type: 'string' }, channel: { type: 'string' }, cost: { type: 'number', description: 'Planned cost in the business currency' },
          cep: { type: 'string', description: 'The buying moment it links to, in the words of the growth profile' } }, required: ['month', 'title'] } } }, required: ['activities'] } },
      { name: 'plan_update', description: 'Change one activity in the plan: its status (planned, live, done), month, title, channel, cost, or notes on how it went.',
        input_schema: { type: 'object', properties: { id: { type: 'string' }, status: { type: 'string', enum: ['planned', 'live', 'done'] }, month: { type: 'string' }, title: { type: 'string' }, channel: { type: 'string' }, cost: { type: 'number' }, notes: { type: 'string' }, cep: { type: 'string', description: 'The buying moment it links to' } }, required: ['id'] } },
      { name: 'plan_remove', description: 'Take one activity off the plan that will not happen. Busy asks the owner first. What is done stays on the plan.',
        input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
      { name: 'log_numbers', description: 'Record the owner\'s marketing numbers for a month on the dashboard: total Google reviews, average rating, website visits, followers, and a note. Only numbers the owner gave you or you read from a real source; never estimates. The first month recorded is the starting point everything is measured against.',
        input_schema: { type: 'object', properties: { month: { type: 'string', description: 'YYYY-MM' }, reviews: { type: 'number' }, rating: { type: 'number' }, visits: { type: 'number' }, followers: { type: 'number' }, note: { type: 'string' } }, required: ['month'] } },
      { name: 'content_list', description: 'The owner\'s content calendar (shared with the Marketing Studio): posts and pieces with id, date, channel, title, text, status (idea, draft, ready, posted) and buying moment.',
        input_schema: { type: 'object', properties: { from: { type: 'string', description: 'Only items on or after this date (YYYY-MM-DD). Optional.' } } } },
      { name: 'content_add', description: 'Put posts on the owner\'s content calendar. Include the finished text when you have written it (it becomes a draft for the owner to approve); leave text empty for an idea. Check content_list first so nothing is added twice.',
        input_schema: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: {
          date: { type: 'string', description: 'YYYY-MM-DD' }, channel: { type: 'string' }, title: { type: 'string' }, text: { type: 'string' }, cep: { type: 'string' } }, required: ['date', 'title'] } } }, required: ['items'] } },
      { name: 'content_update', description: 'Change one item on the content calendar: its text, date, channel, title or status (idea, draft, ready, posted).',
        input_schema: { type: 'object', properties: { id: { type: 'string' }, text: { type: 'string' }, date: { type: 'string' }, channel: { type: 'string' }, title: { type: 'string' }, status: { type: 'string', enum: ['idea', 'draft', 'ready', 'posted'] } }, required: ['id'] } },
      // Projects: the same plan as the Project Planner and the Project Board (shared/projects.js).
      { name: 'project_list', description: 'Every project in the Project Planner with its status, health and the reasons for it, progress, deadline and next milestone; plus the team (people with their hours a week). Start here for any project work.',
        input_schema: { type: 'object', properties: {} } },
      { name: 'project_get', description: 'One project in full: the brief, milestones, tasks (status, dates, who, hours, milestone, what each waits for), risks, decisions, recent updates, health with reasons, what got done this week, what is next, late and stuck, and the workload of the people on it.',
        input_schema: { type: 'object', properties: { id: { type: 'string', description: 'Project id from project_list' } }, required: ['id'] } },
      { name: 'project_create', description: 'Create a project in the Project Planner. Check project_list first so you do not make a duplicate.',
        input_schema: { type: 'object', properties: { name: { type: 'string' }, client: { type: 'string', description: 'Client name as in the Client Book, if any' }, start: { type: 'string', description: 'YYYY-MM-DD' }, due: { type: 'string', description: 'Deadline, YYYY-MM-DD' },
          goal: { type: 'string' }, doneMeans: { type: 'string', description: 'What done means, in a sentence that can be checked' }, budgetHours: { type: 'number', description: 'Time budget in hours: what the result is worth' }, owner: { type: 'string', description: 'Person name' } }, required: ['name'] } },
      { name: 'project_update', description: 'Change a project brief, its status (active, paused, done) or set its health by hand (green, amber, red; empty to let the planner work it out).',
        input_schema: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, goal: { type: 'string' }, doneMeans: { type: 'string' }, start: { type: 'string' }, due: { type: 'string' }, budgetHours: { type: 'number' },
          status: { type: 'string', enum: ['active', 'paused', 'done'] }, health: { type: 'string', enum: ['', 'green', 'amber', 'red'] }, owner: { type: 'string', description: 'Person name' } }, required: ['id'] } },
      { name: 'people_add', description: 'Add team members (no accounts: a name is enough) with their role and the hours a week they have for project work. People already there are left as they are.',
        input_schema: { type: 'object', properties: { people: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, role: { type: 'string' }, hours: { type: 'number' }, email: { type: 'string' } }, required: ['name'] } } }, required: ['people'] } },
      { name: 'plan_items_add', description: 'Add milestones and tasks to a project in one go. Refer to milestones, people and other tasks by name: milestones made in the same call can be used by tasks, and "after" lists the titles of tasks this one waits for. Tasks with a title already in the project are skipped.',
        input_schema: { type: 'object', properties: { projectId: { type: 'string' },
          milestones: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, due: { type: 'string', description: 'YYYY-MM-DD' } }, required: ['title'] } },
          tasks: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, start: { type: 'string', description: 'YYYY-MM-DD' }, due: { type: 'string', description: 'YYYY-MM-DD' }, milestone: { type: 'string', description: 'Milestone title' },
            assignee: { type: 'string', description: 'Person name' }, hours: { type: 'number', description: 'Estimate in hours of work' }, after: { type: 'array', items: { type: 'string' }, description: 'Titles of tasks this one waits for' }, notes: { type: 'string' } }, required: ['title'] } } },
          required: ['projectId'] } },
      { name: 'task_update', description: 'Change one task: status (todo, doing, waiting, done), dates, who does it, estimate, milestone, title, or add a note. When its dates move later, the tasks that wait for it move along; the result says which.',
        input_schema: { type: 'object', properties: { id: { type: 'string' }, status: { type: 'string', enum: ['todo', 'doing', 'waiting', 'done'] }, start: { type: 'string' }, due: { type: 'string' }, assignee: { type: 'string', description: 'Person name, or empty for nobody' },
          hours: { type: 'number' }, milestone: { type: 'string', description: 'Milestone title, or empty for none' }, title: { type: 'string' }, note: { type: 'string', description: 'Added to the task notes with today\'s date' } }, required: ['id'] } },
      { name: 'milestone_update', description: 'Change one milestone of a project: move its date, mark it reached (done) or not, or rename it. Find it by its title (or id from project_get).',
        input_schema: { type: 'object', properties: { projectId: { type: 'string' }, milestone: { type: 'string', description: 'Current title or id' }, due: { type: 'string', description: 'YYYY-MM-DD' }, done: { type: 'boolean' }, title: { type: 'string', description: 'New title' } }, required: ['projectId', 'milestone'] } },
      { name: 'project_log_add', description: 'Write to a project\'s log: a risk (likelihood and impact 1 to 3, a next step, an owner), a decision (what and why) or a weekly update (health and text). Pass the id of an existing risk to change it, for example to close it.',
        input_schema: { type: 'object', properties: { projectId: { type: 'string' }, kind: { type: 'string', enum: ['risk', 'decision', 'update'] }, id: { type: 'string', description: 'An existing entry to change' }, title: { type: 'string' }, text: { type: 'string' },
          likelihood: { type: 'number' }, impact: { type: 'number' }, next: { type: 'string' }, owner: { type: 'string' }, state: { type: 'string', enum: ['open', 'closed'] }, health: { type: 'string', enum: ['green', 'amber', 'red'] } }, required: ['projectId', 'kind'] } },
      { name: 'operations_overview', description: 'The daily operations in one go: invoices waiting for payment (with days late and reminders sent), drafts not sent yet, quotes that are out, what was paid and spent this month, billable hours not on an invoice yet, and every client with what is still open. Read it before you say anything about money, a client or a quote.',
        input_schema: { type: 'object', properties: {} } },
      { name: 'invoice_get', description: 'One invoice or quote in full: its lines, dates, payments and reminders. Find it by its number (as in operations_overview) or its id.',
        input_schema: { type: 'object', properties: { number: { type: 'string', description: 'The number, e.g. 2026-014, or the id' } }, required: ['number'] } },
      { name: 'invoice_draft', description: 'Prepare an invoice or a quote as a draft for the owner to check and send from Invoices & Quotes. Never sends anything. The client must already be in the Client Book (use the exact name from operations_overview). Prices are without VAT; leave vat out to use the business\'s usual rate.',
        input_schema: { type: 'object', properties: { kind: { type: 'string', enum: ['invoice', 'quote'] }, client: { type: 'string', description: 'Client name, exactly as in the Client Book' },
          items: { type: 'array', items: { type: 'object', properties: { desc: { type: 'string' }, qty: { type: 'number' }, price: { type: 'number', description: 'Price for one, without VAT' }, vat: { type: 'number', description: 'VAT percentage' } }, required: ['desc', 'price'] } },
          notes: { type: 'string', description: 'A line for the client at the foot of the document' } }, required: ['kind', 'client', 'items'] } },
      { name: 'document_add', description: 'Save a letter, a payment reminder or a short message for a client in the Document Maker, ready for the owner to read and send. Never sends anything. For a reminder, name the invoice in the title.',
        input_schema: { type: 'object', properties: { title: { type: 'string' }, body: { type: 'string', description: 'The whole text, in the client\'s language' }, client: { type: 'string', description: 'Client name, if it is for one' }, reminder: { type: 'boolean', description: 'True when this is a payment reminder' } }, required: ['title', 'body'] } },
      { name: 'check_voice', description: 'Check text before it goes to the owner as final copy: reports em dashes and stock AI words and phrases that make writing read as machine-made. Fix everything it reports.',
        input_schema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } },
    ],
    // ctx: { session, ask(kind, info) }, for what needs the owner's yes.
    async dispatch(name, input, ctx = {}) {
      input = input || {};
      try {
        if (safe.handles(name)) return await safe.dispatch(name, input, ctx);
        if (name === 'list_dir') { const l = ws.list(input.path || ''); return l.length ? l.join('\n') : '(empty)'; }
        if (name === 'use_skill') {
          const sk = LIB.skills.find((x) => x.id === input.skill);
          if (!sk) return err(`There is no skill called ${input.skill}. Pick an id from the list in your instructions.`);
          const refs = Object.keys(LIB.refs).filter((k) => k.startsWith('skills/' + sk.id + '/'));
          return `## The skill: ${sk.id}\n\n${sk.description}\n\nFollow these instructions:\n\n${sk.body}` + namedIn(sk.body) + (refs.length ? `\n\n## Reference files for this skill (read_file)\n\n${refs.join('\n')}` : '');
        }
        if (name === 'read_file') {
          if (!READABLE.some((d) => norm(input.path || '').startsWith(d))) return err(`You can read ${READABLE.join(', ')}`);
          const c = ws.read(input.path || '');
          if (c == null) return err(`There is no file at ${input.path}. Use list_dir to see what exists.`);
          return c.length > MAX_FILE ? c.slice(0, MAX_FILE) + '\n\n[... cut: the file is longer ...]' : c;
        }
        if (name === 'business_numbers') {
          const d = await BW.mktInsights.load(), c = BW.mktInsights.compute(d);
          return JSON.stringify(Object.assign(BW.mktInsights.facts(c, d), { totalCustomersEver: c.customersEver, observations: BW.mktInsights.observations(d, c).map((o) => o.text),
            note: c.customersEver ? undefined : 'No sent invoices yet: ask the owner for their numbers instead.' }), null, 1);
        }
        if (name === 'operations_overview') return JSON.stringify(await operations(), null, 1);
        if (name === 'invoice_get') {
          const key = String(input.number || '').trim();
          const i = (await BW.store.all('invoices')).find((x) => x.id === key || x.number === key);
          if (!i) return err('No invoice or quote with that number. Use operations_overview to see them.');
          const t = BW.invoiceTotals(i);
          return JSON.stringify({ id: i.id, number: i.number, kind: i.kind, status: i.status, client: (i.client || {}).name || '', issued: i.issueDate, due: i.dueDate || '', validUntil: i.validUntil || '',
            lines: (i.items || []).map((it) => ({ desc: it.desc, qty: BW.num(it.qty), price: BW.num(it.price), vat: BW.num(it.vat) })), subtotal: t.subtotal, vat: t.vatTotal, total: t.total, stillOpen: i.kind === 'invoice' ? BW.balanceOf(i) : undefined,
            payments: BW.paymentsOf(i), reminders: i.reminders || [], notes: i.notes || '' }, null, 1);
        }
        if (name === 'invoice_draft') {
          const kind = input.kind === 'quote' ? 'quote' : 'invoice';
          const clients = await BW.store.all('clients'), want = String(input.client || '').trim().toLowerCase();
          const c = clients.find((x) => (x.name || '').toLowerCase() === want) || clients.find((x) => want && (x.name || '').toLowerCase().includes(want));
          if (!c) return err(`There is no client called "${input.client}". The Client Book has: ${clients.map((x) => x.name).join(', ') || 'nobody yet'}. Ask the owner to add them first.`);
          const items = (Array.isArray(input.items) ? input.items : []).filter((it) => it && it.desc);
          if (!items.length) return err('Give at least one line with a description and a price.');
          const usual = BW.vatRates()[0] != null ? BW.vatRates()[0] : 0, all = await BW.store.all('invoices'), today = BW.today();
          const rec = { kind, status: 'draft', currency: BW.settings.currency, clientId: c.id, lang: c.lang || '', notes: String(input.notes || ''), reverseCharge: false, issueDate: today,
            client: Object.fromEntries(['name', 'contact', 'email', 'address', 'postcode', 'city', 'country', 'vat'].map((f) => [f, c[f] || ''])),
            items: items.map((it) => ({ id: BW.uid(), desc: String(it.desc), qty: it.qty == null ? 1 : BW.num(it.qty), price: BW.num(it.price), vat: it.vat == null ? usual : BW.num(it.vat) })) };
          if (kind === 'quote') rec.validUntil = BW.addDays(today, BW.num(BW.settings.quoteDays) || 30); else rec.dueDate = BW.addDays(today, BW.num(c.paymentDays) || BW.num(BW.settings.paymentDays) || 14);
          rec.number = BW.nextNumber(all, kind, today.slice(0, 4));
          const saved = await BW.store.put('invoices', rec);
          return `A draft ${kind} ${saved.number} for ${c.name} is in Invoices & Quotes: ${BW.invoiceTotals(saved).total.toFixed(2)} ${BW.settings.currency} with VAT. The owner checks it and sends it.`;
        }
        if (name === 'document_add') {
          if (!String(input.title || '').trim() || !String(input.body || '').trim()) return err('A document needs a title and a text.');
          const clients = await BW.store.all('clients'), want = String(input.client || '').trim().toLowerCase();
          const c = want ? clients.find((x) => (x.name || '').toLowerCase() === want) || clients.find((x) => (x.name || '').toLowerCase().includes(want)) : null;
          const d = await BW.store.put('documents', { templateId: input.reminder ? 'reminder' : 'letter', clientId: c ? c.id : '', title: String(input.title).trim(), body: String(input.body) });
          return `Saved "${d.title}" in the Document Maker${c ? ' for ' + c.name : ''}. The owner reads it and sends it.`;
        }
        if (name === 'check_voice') return voiceCheck(String(input.text || ''));
        if (name === 'content_list') { const l = (await BW.store.all('mktcontent')).filter((x) => !input.from || x.date >= input.from).sort((a, b) => a.date.localeCompare(b.date)); return l.length ? JSON.stringify(l.map(({ id, date, channel, title, text, status, cep, by }) => ({ id, date, channel, title, text, status, cep, by })), null, 1) : 'The content calendar is empty.'; }
        if (name === 'content_add') {
          const list = Array.isArray(input.items) ? input.items : [], past = list.filter((x) => x && isDate(x.date) && x.date < BW.today());
          if (past.length) return err(`Nothing added. Today is ${BW.today()}, and these dates have passed: ${past.map((x) => `"${x.title}" on ${x.date}`).join(', ')}. Check the year, and add them all again.`);
          const n = await BW.mktContent.addMany(list, 'olaf');
          return n ? `Added ${n} items to the content calendar.${voiceNote(list.map((x) => x && x.text))}` : err('Nothing added: each item needs a date (YYYY-MM-DD) and a title, and it must not already be on the calendar.');
        }
        if (name === 'content_update') {
          const x = await BW.store.get('mktcontent', input.id);
          if (!x) return err('No item with that id. Use content_list.');
          ['text', 'date', 'channel', 'title', 'status'].forEach((k) => { if (input[k] != null) x[k] = String(input[k]); });
          if (input.text && !input.status && (x.status || 'idea') === 'idea') x.status = 'draft';
          await BW.store.put('mktcontent', x);
          return `Updated "${x.title}".${input.text ? voiceNote([input.text]) : ''}`;
        }
        if (name === 'brand_profile' || name === 'brand_profile_update') {
          const p = (await BW.store.all('mktprofile'))[0];
          if (name === 'brand_profile') return p ? JSON.stringify(Object.fromEntries(PROFILE.concat('ceps', 'assets', 'tone', 'barriers', 'competitors', 'channels').filter((k) => p[k] != null && p[k] !== '').map((k) => [k, p[k]])), null, 1) : 'There is no brand profile yet.';
          if (!p) return err('There is no brand profile yet. The owner makes it on the Brand Strategy page.');
          const change = PROFILE.filter((k) => typeof input[k] === 'string' && input[k].trim() && input[k].trim() !== String(p[k] || '').trim());
          if (!change.length) return err('Nothing to change: give at least one field with a new text.');
          const cut = (x) => { x = String(x || '').replace(/\s+/g, ' ').trim(); return x.length > 260 ? x.slice(0, 258) + '…' : x; };
          const info = { label: BW.t('change your brand profile'), plan: true, lines: change.map((k) => `${BW.t(PROFILE_SAYS[k])}: ${cut(input[k])}`) };
          const ask = (ctx && ctx.ask) || ((kind, i) => BW.confirm(i.lines.map((l) => BW.esc(l)).join('<br>'), { title: '✋ Your yes, please', ok: 'Yes, go ahead' }));
          if (!(await ask('final', info))) return err('The owner wants to keep the brand profile as it is.');
          change.forEach((k) => { p[k] = input[k].trim(); });
          p.changelog = (p.changelog || []).concat({ date: BW.today(), text: `Olaf: ${change.join(', ')}` });
          await BW.store.put('mktprofile', p);
          return `Changed in the brand profile: ${change.join(', ')}.`;
        }
        if (name === 'plan_list') { const l = await BW.store.all('mktplan'); return l.length ? JSON.stringify(l.map((a) => ({ id: a.id, month: a.month, title: a.title, channel: a.channel, cost: a.cost, cep: a.cep, status: a.status || 'planned', notes: a.notes })), null, 1) : 'The plan is empty.'; }
        if (name === 'plan_add') {
          const acts = (Array.isArray(input.activities) ? input.activities : []).filter((a) => a && a.title && /^\d{4}-\d{2}$/.test(String(a.month || '').slice(0, 7)))
            .map((a) => ({ month: String(a.month).slice(0, 7), title: String(a.title).slice(0, 140), channel: String(a.channel || ''), cost: BW.num(a.cost), cep: String(a.cep || ''), status: 'planned', fromAI: true, by: 'olaf' }));
          if (!acts.length) return err('No valid activities: each needs a month (YYYY-MM) and a title.');
          // Not twice: what is on the plan already, or said twice in one go, under (nearly) the same title.
          let there = await BW.store.all('mktplan'), swapped = '';
          const fresh = [], twice = [], s = ctx && ctx.session;
          // The owner asked for the plan again: what is still planned makes way, and is kept so it can be put back.
          if (s && s.replan === true) {
            const out = there.filter((a) => (a.status || 'planned') === 'planned' && (a.by === 'olaf' || a.fromAI));
            const rec = (await BW.store.all('olaf-setup'))[0] || { id: 'setup', skipped: [] };
            rec.oldPlan = { at: new Date().toISOString(), items: out };
            await BW.store.put('olaf-setup', rec);
            await BW.store.removeWhere('mktplan', (a) => out.some((x) => x.id === a.id));
            there = there.filter((a) => !out.includes(a)); s.replan = 'done';
            swapped = ` The ${out.length} activities that were still planned made way for the new plan.`;
          }
          acts.forEach((a) => { const d = there.concat(fresh).find((x) => alike(x.title, a.title)); if (d) twice.push(`"${a.title}" (the plan has "${d.title}", ${d.month})`); else fresh.push(a); });
          if (fresh.length) await BW.store.putMany('mktplan', fresh);
          const skipped = twice.length ? ` Already on the plan, so not added: ${twice.join(', ')}. Use plan_update to change those.` : '';
          return `Added ${fresh.length} activit${fresh.length === 1 ? 'y' : 'ies'} to the plan.${swapped}${skipped}`;
        }
        if (name === 'plan_update') {
          const a = await BW.store.get('mktplan', input.id);
          if (!a) return err('No activity with that id. Use plan_list.');
          // Done is the owner's to say: one press, so a small model cannot tick off what never happened.
          if (input.status === 'done' && a.status !== 'done' && ctx && ctx.ask && !(await ctx.ask('final', { label: BW.t('mark “{0}” as done').replace('{0}', a.title), plan: true }))) return err(`The owner says "${a.title}" is not done yet. Leave it on the plan.`);
          ['status', 'title', 'channel', 'notes', 'cep'].forEach((k) => { if (input[k] != null) a[k] = String(input[k]); });
          if (input.month) a.month = String(input.month).slice(0, 7);
          if (input.cost != null) a.cost = BW.num(input.cost);
          await BW.store.put('mktplan', a);
          return `Updated "${a.title}".`;
        }
        if (name === 'plan_remove') {
          const a = await BW.store.get('mktplan', input.id);
          if (!a) return err('No activity with that id. Use plan_list.');
          if (a.status === 'done') return err('That one is done: it stays on the plan as a record.');
          const label = BW.t('take “{0}” off your plan').replace('{0}', a.title);
          const ask = (ctx && ctx.ask) || ((kind, info) => BW.confirm(`${BW.esc(info.label)}?`, { title: '✋ Your yes, please', ok: 'Yes, go ahead' }));
          if (!(await ask('final', { label, plan: true }))) return err(`The owner wants to keep "${a.title}" on the plan.`);
          await BW.store.remove('mktplan', a.id);
          return `Took "${a.title}" off the plan.`;
        }
        if (name === 'log_numbers') {
          const m = String(input.month || '').slice(0, 7);
          if (!/^\d{4}-\d{2}$/.test(m)) return err('month must be YYYY-MM');
          const all = await BW.store.all('mktnumbers');
          const rec = all.find((x) => x.month === m) || { month: m };
          ['reviews', 'rating', 'visits', 'followers'].forEach((k) => { if (input[k] != null && input[k] !== '') rec[k] = BW.num(input[k]); });
          if (input.note) rec.note = String(input.note).slice(0, 200);
          rec.by = 'olaf';
          await BW.store.put('mktnumbers', rec);
          return `Recorded the numbers for ${m}.`;
        }
        if (name.startsWith('project_') || ['people_add', 'plan_items_add', 'task_update', 'milestone_update'].includes(name)) return await projectTool(name, input);
        return err('Unknown tool ' + name);
      } catch (e) { return err(e.message || String(e)); }
    },
    voiceCheck,
  });

  const err = (m) => ({ error: m });
  // The files a skill names come with the skill; those every conversation starts with are left out (agent.js).
  const namedIn = (body) => { const f = ws.named(body, ws.ALWAYS); return f ? `\n\n## The files this skill names, as they are now\n\n${f}` : ''; };
  // Text that goes out under the owner's name is checked here, not left to the model.
  const voiceNote = (texts) => { const bad = texts.map((t) => voiceCheck(String(t || ''))).filter((r) => !r.startsWith('Clean')); return bad.length ? ' ' + bad.join('\n') + '\nCorrect it with content_update.' : ''; };
  /* ---------- project tools ---------- */
  const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
  // Two titles for the same thing: nearly all the words of the shorter one are in the other.
  const titleWords = (t) => new Set(String(t || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2));
  const alike = (a, b) => { const x = titleWords(a), y = titleWords(b); if (!x.size || !y.size) return false; const [s, l] = x.size <= y.size ? [x, y] : [y, x]; let n = 0; s.forEach((w) => { if (l.has(w)) n++; }); return s.size < 3 ? n === s.size && x.size === y.size : n / s.size >= 0.8; };
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  async function projectTool(name, input) {
    const P = BW.pm;
    const d = await P.load();
    const findPerson = (n) => d.people.find((x) => same(x.name, n)) || d.people.find((x) => n && same(x.name.split(' ')[0], n));
    const proj = (id) => d.projects.find((x) => x.id === id);
    const dates = (o, keys) => { for (const k of keys) if (o[k] != null && o[k] !== '' && !isDate(o[k])) throw new Error(`${k} must be YYYY-MM-DD`); };
    if (name === 'project_list') {
      return JSON.stringify({ today: BW.today(), projects: d.projects.map((p) => {
        const x = P.of(d, p.id), h = P.health(x, d), pr = P.progress(x), next = x.milestones.find((m) => !m.done);
        return { id: p.id, name: p.name, client: x.client ? x.client.name : '', status: p.status || 'active', health: h.level, reasons: h.reasons, tasksDone: pr.done, tasks: pr.total, deadline: p.due || '', nextMilestone: next ? { title: next.title, due: next.due || '' } : null };
      }), people: d.people.map((x) => ({ name: x.name, role: x.role || '', hoursAWeek: BW.num(x.hours) || P.DEFAULT_WEEK })) }, null, 1);
    }
    if (name === 'project_get') {
      const x = P.of(d, input.id);
      if (!x) return err('No project with that id. Use project_list.');
      const h = P.health(x, d), u = P.weekly(x, d), title = (id) => (x.tasks.find((t) => t.id === id) || {}).title;
      const who = (id) => (d.people.find((y) => y.id === id) || {}).name || '';
      const ids = new Set(x.tasks.map((t) => t.assigneeId).filter(Boolean));
      return JSON.stringify({
        today: BW.today(),
        project: { id: x.p.id, name: x.p.name, client: x.client ? x.client.name : '', clientEmail: x.client ? x.client.email || '' : '', status: x.p.status || 'active', start: x.p.start || '', deadline: x.p.due || '',
          goal: x.p.goal || '', doneMeans: x.p.doneMeans || '', budgetHours: x.p.budgetHours || '', owner: who(x.p.ownerId), plannedHours: P.progress(x).hours },
        health: { level: h.level, setByHand: h.set, reasons: h.reasons, teamOnly: h.internal },
        milestones: x.milestones.map((m) => ({ id: m.id, title: m.title, due: m.due || '', done: !!m.done })),
        tasks: x.tasks.map((t) => ({ id: t.id, title: t.title, status: t.status || 'todo', start: t.start || '', due: t.due || '', doneAt: t.doneAt || '', milestone: (x.milestones.find((m) => m.id === t.milestoneId) || {}).title || '',
          who: who(t.assigneeId), hours: t.hours || '', waitsFor: (t.after || []).map(title).filter(Boolean), notes: t.notes || '' })),
        risks: x.log.filter((r) => r.kind === 'risk').map((r) => ({ id: r.id, title: r.title, likelihood: r.likelihood, impact: r.impact, level: P.riskLevel(r.likelihood, r.impact), next: r.next || '', owner: r.owner || '', state: r.state || 'open' })),
        decisions: x.log.filter((r) => r.kind === 'decision').map((r) => ({ date: r.date, title: r.title, why: r.text || '' })),
        recentUpdates: x.log.filter((r) => r.kind === 'update').slice(0, 3).map((r) => ({ date: r.date, health: r.health, text: r.text })),
        thisWeek: { done: u.done.map((t) => t.title), next: u.next.map((t) => t.title), late: u.late.map((t) => t.title), waitingOnSomeone: u.stuck.map((t) => t.title) },
        workload: P.workload(d, P.monday(BW.today()), 4).filter((r) => ids.has(r.person.id)).map((r) => ({ person: r.person.name, hoursAWeek: r.cap, weeks: r.weeks.map((w, i) => ({ week: w, hours: r.hours[i] })) })),
      }, null, 1);
    }
    if (name === 'project_create') {
      if (!String(input.name || '').trim()) return err('A project needs a name.');
      dates(input, ['start', 'due']);
      if (d.projects.some((p) => same(p.name, input.name) && (p.status || 'active') !== 'done')) return err('A project with that name already exists. Use project_list and project_update.');
      const client = input.client ? d.clients.find((c) => same(c.name, input.client)) : null;
      const owner = input.owner ? findPerson(input.owner) : null;
      const p = { name: String(input.name).trim().slice(0, 120), emoji: '📁', color: 'sky', status: 'active', start: input.start || BW.today(), due: input.due || '', goal: String(input.goal || ''), doneMeans: String(input.doneMeans || ''),
        budgetHours: input.budgetHours != null ? BW.num(input.budgetHours) : '', clientId: client ? client.id : '', ownerId: owner ? owner.id : '', by: 'olaf' };
      await BW.store.put('projects', p);
      return `Created "${p.name}" (id ${p.id}).${input.client && !client ? ` No client called "${input.client}" in the Client Book: left without a client.` : ''}${input.owner && !owner ? ` No person called "${input.owner}": add them with people_add.` : ''}`;
    }
    if (name === 'project_update') {
      const p = proj(input.id);
      if (!p) return err('No project with that id. Use project_list.');
      dates(input, ['start', 'due']);
      ['name', 'goal', 'doneMeans', 'start', 'due', 'status', 'health'].forEach((k) => { if (input[k] != null) p[k] = String(input[k]); });
      if (input.budgetHours != null) p.budgetHours = BW.num(input.budgetHours);
      let note = '';
      if (input.owner != null) { const o = findPerson(input.owner); p.ownerId = o ? o.id : ''; if (input.owner && !o) note = ` No person called "${input.owner}".`; }
      await BW.store.put('projects', p);
      return `Updated "${p.name}".${note}`;
    }
    if (name === 'people_add') {
      const list = (Array.isArray(input.people) ? input.people : []).filter((x) => x && String(x.name || '').trim());
      const fresh = list.filter((x) => !d.people.some((y) => same(y.name, x.name))).map((x, i) => ({ name: String(x.name).trim(), role: String(x.role || ''), email: String(x.email || ''),
        hours: x.hours != null ? BW.num(x.hours) : '', color: ['sky', 'grape', 'pink', 'sun', 'mint', 'teal', 'tomato'][(d.people.length + i) % 7] }));
      if (fresh.length) await BW.store.putMany('people', fresh);
      return fresh.length ? `Added ${fresh.map((x) => x.name).join(', ')}.` : 'Everyone named is already on the team.';
    }
    if (name === 'plan_items_add') {
      const x = P.of(d, input.projectId);
      if (!x) return err('No project with that id. Use project_list.');
      const notes = [];
      const ms = (Array.isArray(input.milestones) ? input.milestones : []).filter((m) => m && String(m.title || '').trim());
      ms.forEach((m) => dates(m, ['due']));
      const newMs = ms.filter((m) => !x.milestones.some((y) => same(y.title, m.title))).map((m, i) => ({ id: BW.uid(), projectId: x.p.id, title: String(m.title).trim().slice(0, 120), due: m.due || '', done: false, order: x.milestones.length + i }));
      const allMs = x.milestones.concat(newMs);
      const ts = (Array.isArray(input.tasks) ? input.tasks : []).filter((t) => t && String(t.title || '').trim());
      ts.forEach((t) => dates(t, ['start', 'due']));
      const fresh = ts.filter((t) => !x.tasks.some((y) => same(y.title, t.title))).map((t, i) => ({ id: BW.uid(), projectId: x.p.id, title: String(t.title).trim().slice(0, 160), status: ['todo', 'doing', 'waiting', 'done'].includes(t.status) ? t.status : 'todo',
        order: x.tasks.length + i, start: t.start || '', due: t.due || t.start || '', hours: t.hours != null ? BW.num(t.hours) : '', notes: String(t.notes || ''), by: 'olaf', _in: t }));
      const allTasks = x.tasks.concat(fresh);
      for (const t of fresh) {
        const i = t._in; delete t._in;
        if (i.milestone) { const m = allMs.find((y) => same(y.title, i.milestone)); if (m) t.milestoneId = m.id; else notes.push(`no milestone "${i.milestone}" for "${t.title}"`); }
        if (i.assignee) { const p = findPerson(i.assignee); if (p) t.assigneeId = p.id; else notes.push(`no person "${i.assignee}" for "${t.title}" (people_add first)`); }
        t.after = (Array.isArray(i.after) ? i.after : []).map((a) => { const y = allTasks.find((z) => same(z.title, a)); if (!y) notes.push(`"${t.title}" waits for unknown task "${a}"`); return y && y.id; }).filter(Boolean);
      }
      if (newMs.length) await BW.store.putMany('milestones', newMs);
      if (fresh.length) await BW.store.putMany('tasks', fresh);
      const skipped = ts.length - fresh.length;
      const clash = P.conflicts(allTasks).filter((c) => fresh.includes(c.task));
      return `Added ${newMs.length} milestone${newMs.length === 1 ? '' : 's'} and ${fresh.length} task${fresh.length === 1 ? '' : 's'}${skipped ? ` (${skipped} skipped: already in the project)` : ''}.`
        + (notes.length ? ' Check: ' + notes.join('; ') + '.' : '') + (clash.length ? ` These start before what they wait for is done: ${clash.map((c) => `"${c.task.title}" (waits for "${c.waitsFor.title}")`).join(', ')}.` : '');
    }
    if (name === 'task_update') {
      const t = d.tasks.find((y) => y.id === input.id);
      if (!t) return err('No task with that id. Use project_get.');
      dates(input, ['start', 'due']);
      const x = P.of(d, t.projectId);
      const notes = [];
      if (input.status) { t.status = input.status; t.doneAt = input.status === 'done' ? (t.doneAt || BW.today()) : ''; }
      if (input.title) t.title = String(input.title).slice(0, 160);
      if (input.hours != null) t.hours = BW.num(input.hours);
      if (input.assignee != null) { const p = findPerson(input.assignee); t.assigneeId = p ? p.id : ''; if (input.assignee && !p) notes.push(`no person "${input.assignee}"`); }
      if (input.milestone != null) { const m = x.milestones.find((y) => same(y.title, input.milestone)); t.milestoneId = m ? m.id : ''; if (input.milestone && !m) notes.push(`no milestone "${input.milestone}"`); }
      if (input.note) t.notes = ((t.notes ? t.notes + '\n' : '') + BW.today() + ': ' + String(input.note)).slice(-4000);
      let pushed = [];
      const ns = input.start != null ? input.start : t.start, nd = input.due != null ? input.due : t.due;
      if (ns !== t.start || nd !== t.due) {
        const moved = P.move(x.tasks.map((y) => (y.id === t.id ? t : y)), t.id, ns, nd);
        pushed = moved.filter((y) => y.id !== t.id);
        Object.assign(t, { start: ns || '', due: nd || ns || '' });
        if (pushed.length) await BW.store.putMany('tasks', pushed);
      }
      await BW.store.put('tasks', t);
      return `Updated "${t.title}".` + (pushed.length ? ` Moved along because they wait for it: ${pushed.map((y) => `"${y.title}" now ${y.start} to ${y.due}`).join(', ')}.` : '') + (notes.length ? ' Check: ' + notes.join('; ') + '.' : '');
    }
    if (name === 'milestone_update') {
      const x = P.of(d, input.projectId);
      if (!x) return err('No project with that id. Use project_list.');
      const m = x.milestones.find((y) => y.id === input.milestone) || x.milestones.find((y) => same(y.title, input.milestone));
      if (!m) return err(`No milestone "${input.milestone}" in this project. Use project_get.`);
      dates(input, ['due']);
      if (input.due != null) m.due = String(input.due);
      if (input.done != null) m.done = input.done === true || input.done === 'true';
      if (input.title) m.title = String(input.title).slice(0, 120);
      await BW.store.put('milestones', m);
      const late = x.tasks.filter((t) => t.milestoneId === m.id && (t.status || 'todo') !== 'done' && m.due && P.endOf(t) > m.due);
      return `Updated milestone "${m.title}"${m.due ? ` (${m.due})` : ''}${m.done ? ', reached' : ''}.` + (late.length ? ` These tasks still end after it: ${late.map((t) => `"${t.title}" (${P.endOf(t)})`).join(', ')}.` : '');
    }
    if (name === 'project_log_add') {
      const p = proj(input.projectId);
      if (!p) return err('No project with that id. Use project_list.');
      if (!['risk', 'decision', 'update'].includes(input.kind)) return err('kind must be risk, decision or update');
      const old = input.id ? d.log.find((r) => r.id === input.id && r.projectId === p.id) : null;
      if (input.id && !old) return err('No entry with that id in this project.');
      const r = old || { projectId: p.id, kind: input.kind, date: BW.today(), by: 'olaf' };
      ['title', 'text', 'next', 'owner', 'state', 'health'].forEach((k) => { if (input[k] != null) r[k] = String(input[k]).slice(0, 4000); });
      ['likelihood', 'impact'].forEach((k) => { if (input[k] != null) r[k] = String(Math.min(3, Math.max(1, Math.round(BW.num(input[k]) || 1)))); });
      if (r.kind === 'risk') { r.state = r.state || 'open'; r.likelihood = r.likelihood || '2'; r.impact = r.impact || '2'; }
      if (r.kind === 'update') { r.text = r.text || r.title || ''; r.health = r.health || P.health(P.of(d, p.id), d).level; }
      if (!r.title && r.kind !== 'update') return err('A risk or decision needs a title.');
      await BW.store.put('projectlog', r);
      return `${old ? 'Changed' : 'Added'} the ${r.kind}${r.title ? ` "${r.title}"` : ''} in "${p.name}".`;
    }
    return err('Unknown tool ' + name);
  }

  const norm = (p) => String(p || '').trim().replace(/^\.?\/+/, '').replace(/\/{2,}/g, '/');
  const idFor = (path) => 'f-' + path.replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-|-$/g, '');
  const rec = (path, content) => ({ id: idFor(path), path, content });

  // A readable copy of each file in the owner's folder (folder mode only; the browser would download).
  function mirror(path, content) {
    if (BW.store.kind !== 'folder') return;
    BW.store.writeFile('Olaf/' + path, new Blob([content], { type: 'text/markdown' }), { download: false }).catch(() => {});
  }

  function voiceCheck(text) {
    const v = LIB.voice, found = [];
    text.split('\n').forEach((line, n) => {
      if (/^\s*(```|\|)/.test(line)) return;
      const low = line.toLowerCase();
      if (/—|&mdash;|(?<!-)--(?!-)/.test(line)) found.push(`line ${n + 1}: em dash`);
      v.words.forEach((w) => { if (new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(low)) found.push(`line ${n + 1}: "${w}"`); });
      v.phrases.forEach(([rx, label]) => { if (new RegExp(rx, 'i').test(low)) found.push(`line ${n + 1}: ${label}`); });
    });
    return found.length ? 'Fix these before it goes out:\n' + found.slice(0, 40).join('\n') : 'Clean: no em dashes or stock phrases found.';
  }
})();
