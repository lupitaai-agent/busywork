/* Skills: one place for everything Olaf can do with you. It replaces the pop-up in the sidebar, the list in the chat and the
   tab in Marketing. Each card says in plain words what comes out of it; Start opens the conversation (or passes the
   question to the assistant the owner chose). */
(function () {
  'use strict';
  const { $, $$, esc } = BW;
  const main = $('#main'), t = (s) => BW.t(s);
  const FIRST = 6; // a group opens with its first cards
  let query = '';
  const open = new Set();

  // [where it goes, name, what you get]. "skill/<id>" is a skill, "job/<id>" a job with the browser, both opened by app.js.
  const GROUPS = [
    ['found', 'Get found', 'Help buyers find you when they look', [
      ['skill/local-presence', 'Be easy to find on Google', 'Check whether your website and Google listing show up for what buyers search.'],
      ['job/basics', 'Check the basics for Google', 'A short checklist of what search engines need to read your site.'],
      ['skill/word-of-mouth', 'Get more reviews', 'Ask happy customers for honest reviews, in a way that feels natural.'],
      ['job/site', 'Does my website say who we are?', 'A look at your first screen: is it clear what you sell, who it is for and why you.'],
      ['skill/geo-content-optimizer', 'Be named by AI assistants', 'Get recommended in ChatGPT, Gemini, Perplexity and Google’s AI answers.'],
      ['skill/keyword-research', 'What do buyers search for?', 'Find the words people type when they need what you sell.'],
      ['skill/page-audit', 'Check one page', 'Can people quickly see who you are, what you offer and how to buy?'],
      ['skill/meta-tags-optimizer', 'Better titles in Google', 'Titles and descriptions that make people click your result.'],
      ['skill/technical-seo-checker', 'Check the technical side', 'Speed, phones and indexing: what slows your website down.'],
      ['skill/serp-analysis', 'Who shows up instead of you?', 'See what Google and AI search show for the searches that matter, and how to get in.'],
      ['skill/content-gap-analysis', 'Topics you are missing', 'Questions and situations your competitors cover and you do not.'],
      ['skill/content-refresher', 'Refresh an old page', 'Bring an older page or post up to date, so it works again.'],
      ['skill/internal-linking-optimizer', 'Link your own pages', 'Links between your pages, so visitors and Google find the important ones.'],
      ['skill/backlink-analyzer', 'Links from other websites', 'Find and earn mentions on websites your buyers visit.'],
      ['skill/domain-authority-auditor', 'How trusted is my website?', 'How trusted your website looks to search engines, and what to do about it.'],
      ['skill/entity-optimizer', 'The same name everywhere', 'Make sure search engines and AI know exactly who your business is.'],
      ['skill/schema-markup-generator', 'Tell Google who you are', 'The bit of code that explains your business to Google and AI assistants.'],
      ['skill/rank-tracker', 'Follow your place in Google', 'Keep an eye on where you show up for the searches that matter.'],
    ]],
    ['brand', 'Grow your brand', 'Be remembered when buyers think of buying', [
      ['skill/category-entry-points', 'Buying moments', 'Find the moments that make people think of buying what you sell, and pick the ones to own.'],
      ['skill/brand-session', 'Brand on one page', 'Write down what you sell, to whom, and what makes you different.'],
      ['skill/brand-health', 'Brand health', 'See how easily your business comes to mind, and track it over time.'],
      ['skill/distinctive-assets', 'What people recognise you by', 'Which colours, logo and phrases people really link to you, and how to use them.'],
      ['skill/customer-research', 'Ask your customers', 'Questions that show why people buy, what stops them and the words they use.'],
      ['skill/case-studies', 'Tell a customer’s story', 'Turn a happy customer into a story you can use everywhere.'],
      ['skill/onboarding', 'Get to know my business', 'Olaf asks about your business once, so his work fits you from then on.'],
      ['skill/brand-positioning', 'What do we want to be known for?', 'Your place in the market on one page, in buyers’ words.'],
      ['skill/positioning-icp', 'Who buys from us?', 'Who your buyers are, and what brings them to you.'],
      ['skill/competitor-analysis', 'Look at your competitors', 'Where they show up, what they say and how easy they are to buy from.'],
      ['skill/competitive-battlecards', 'When buyers compare you', 'One card per competitor: what to say when a buyer brings them up.'],
      ['skill/author-authority', 'Be known as the expert', 'Make you or someone in your team a name people think of.'],
      ['skill/pr-local-press', 'Get in the local news', 'Stories for local papers, trade magazines and podcasts.'],
    ]],
    ['plan', 'Plan your marketing', 'Stay visible every month, within your budget', [
      ['replan', 'Make the plan again', 'Build or refresh your year plan, month by month.'],
      ['skill/social-media', 'This week’s posts', 'Draft posts for the week, linked to your buying moments.'],
      ['skill/newsletter', 'Write a newsletter', 'A friendly regular newsletter people actually open.'],
      ['skill/creative-check', 'Check before it goes out', 'An ad, post or flyer checked against what makes people notice and remember it.'],
      ['skill/offers-promotions', 'Make an offer', 'Offers that bring in new buyers, without teaching people to wait for a discount.'],
      ['skill/content-writer', 'Write an article or page', 'A full article or website page that people find and remember you by.'],
      ['skill/reach-planner', 'Where to spend the budget', 'The channels that reach the most buyers near you for your money.'],
      ['skill/copywriting', 'Better headlines and buttons', 'Short texts that get noticed and sound like you.'],
      ['skill/newsroom', 'What is in the news?', 'News and seasons your business can say something about.'],
      ['skill/inbox-writer', 'Turn my notes into content', 'Drop notes or files in the inbox, and Olaf makes them into finished text.'],
      ['skill/image-prompts', 'Pictures that look like you', 'Prompts for picture tools, in your colours and style.'],
      ['skill/email-sequence', 'A series of emails', 'Welcome, follow-up and win-back emails for people who gave permission.'],
      ['skill/social-selling', 'Stay in touch on LinkedIn', 'Stay in the minds of future clients, one real message at a time.'],
      ['skill/product-launch', 'Launch something new', 'A plan for a new product, service or place.'],
      ['skill/paid-ads', 'Set up ads', 'Google, Meta and LinkedIn ads on a small budget.'],
      ['skill/ad-creative', 'Ideas for ads', 'Ideas and texts for ads people remember as yours.'],
      ['skill/content-quality-auditor', 'Is this text good enough?', 'A last check of a piece of content, with what to fix.'],
      ['skill/wordpress-article', 'Ready for your website', 'An article with its title, description, pictures and links, ready to publish.'],
    ]],
    ['numbers', 'Understand your numbers', 'Know what is working', [
      ['job/numbers', 'What do my numbers say?', 'Olaf reads your analytics and explains what changed, in plain words.'],
      ['skill/marketing-journey/Weekly check-in', 'Weekly check-in', 'Ten minutes: what you did, what Olaf did, and what comes next.'],
      ['skill/marketing-journey/Monthly review', 'Monthly review', 'A short look back at the month and what to do next.'],
      ['skill/today', 'What needs me today?', 'The three things that need you most, with a first step for each.'],
      ['skill/marketing-analytics', 'Set up simple tracking', 'See which marketing brings people in, without a big system.'],
      ['skill/cohort-analysis', 'Do customers come back?', 'How groups of customers behave over time.'],
      ['skill/ab-test-setup', 'Try two versions', 'Test two versions of a page or email to learn what works.'],
      ['skill/alert-manager', 'What to keep an eye on', 'Reviews, mentions and competitors: what to watch, and when to act.'],
    ]],
    ['projects', 'Run your projects', 'From first idea to a finished job', [
      ['skill/project-kickoff', 'Start a project', 'Turn an idea or a client job into a plan with dates and tasks.'],
      ['skill/project-weekly-checkin', 'Check a project', 'What is late, what is stuck, and what to do this week.'],
      ['skill/project-status-update', 'Write an update', 'A clear update for your client, from what is really in the plan.'],
      ['skill/project-meeting-actions', 'Meeting notes to tasks', 'Tasks, dates and decisions from your notes of a meeting or call.'],
      ['skill/project-risk-review', 'What could go wrong?', 'The real risks of a project, and a first step for each.'],
      ['skill/project-recovery', 'Get back on track', 'A late project, the honest options, and a plan you can keep.'],
      ['skill/project-task-brief', 'Hand over a task', 'A clear brief for a colleague or freelancer.'],
      ['skill/project-close', 'Finish a project', 'The last checks, the hand-over and what you learned.'],
    ]],
  ];

  BW.boot({ onReady: () => { render(); BW.route({ find: (q) => { query = q; render(); } }); } });

  // Olaf works in the conversation here; with the Claude app or Grok Bot the question goes there.
  function start(to, at) {
    const link = BW.expertLink, [kind, id, ...more] = to.split('/');
    if (at !== 'here' && link && link.viaClaude && link.viaClaude() && kind === 'skill') return link.askSkill(id, more.join('/'));
    if (at !== 'here' && link && link.viaClaude && link.viaClaude() && kind === 'replan') return link.askSkill('marketing-plan', '');
    location.href = `index.html#${to}`;
    return null;
  }
  // An assistant and quick help both set up: two buttons on a card, the one that suits the job first. A job in the Busy browser is done here.
  const both = (to) => { const L = BW.expertLink; return !!(L && L.helper && BW.olafEdition !== 'demo' && L.helper() && L.quick() && !/^job\//.test(to)); };
  function buttons(to, name) {
    if (!both(to)) return `<button type="button" class="link" data-start="${esc(to)}" aria-label="${esc(`${t(name)}: ${t('Start with Olaf')}`)}">${esc(t('Start with Olaf'))} →</button>`;
    const L = BW.expertLink, words = { here: t('Do it here'), give: t('Give to {0}').replace('{0}', L.helperName()) }, first = L.suits(to.split('/')[1]);
    return `<div class="row-flex sk-two">${[first, first === 'here' ? 'give' : 'here'].map((at, i) => `<button type="button" class="btn ${i ? 'btn-ghost' : ''}" data-start="${esc(to)}" data-at="${at}" aria-label="${esc(`${t(name)}: ${words[at]}`)}">${esc(words[at])}</button>`).join('')}</div>`;
  }

  function render() {
    const words = query.toLowerCase().split(/[\s-]+/).filter(Boolean);
    const hit = (g, s) => { const text = `${s[1]} ${s[2]} ${t(s[1])} ${t(s[2])} ${s[0].replace(/[-/]/g, ' ')} ${g[1]} ${t(g[1])}`.toLowerCase(); return words.every((w) => text.includes(w)); };
    const card = ([to, name, what]) => `<article class="card sk"><h3>${esc(t(name))}</h3><p>${esc(t(what))}</p>${buttons(to, name)}</article>`;
    const groups = GROUPS.map((g) => { const l = g[3].filter((s) => hit(g, s)), all = words.length || open.has(g[0]), shown = all ? l : l.slice(0, FIRST);
      return l.length ? `<section class="sk-group" id="${g[0]}" aria-labelledby="h-${g[0]}"><header><h2 id="h-${g[0]}">${esc(t(g[1]))}</h2><p>${esc(t(g[2]))}</p></header><div class="sk-grid">${shown.map(card).join('')}</div>
        ${l.length > shown.length ? `<p style="margin-top:12px"><button type="button" class="btn" data-more="${g[0]}">${esc(t('Show {0} more').replace('{0}', l.length - shown.length))}</button></p>` : ''}</section>` : ''; }).join('');
    main.innerHTML = `<div class="page-head"><div><p class="eyebrow">${esc(t('One place for everything Olaf can do with you'))}</p><h1>${esc(t('Skills'))}</h1></div><div class="spacer"></div>
        <label class="search" style="min-width:min(360px,100%)"><input class="in" type="search" data-q value="${esc(query)}" placeholder="${esc(t('Search skills, e.g. reviews, Google, newsletter…'))}" aria-label="${esc(t('Search skills'))}"></label></div>
      <div role="status">${groups || `<section class="card empty"><h2>${esc(t('Nothing found.'))}</h2><p>${esc(t('Ask Olaf in your own words. He picks the right skill himself.'))}</p><a class="btn btn-primary" href="index.html">${esc(t('Chat with Olaf'))}</a></section>`}</div>`;
    const q = $('[data-q]', main);
    q.oninput = BW.debounce(() => { query = q.value; render(); const n = $('[data-q]', main); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 150);
    $$('[data-start]', main).forEach((b) => { b.onclick = () => start(b.dataset.start, b.dataset.at); });
    $$('[data-more]', main).forEach((b) => { b.onclick = () => { const id = b.dataset.more, n = $$(`#${id} .sk`, main).length; open.add(id); render(); const next = $$(`#${id} [data-start]`, main)[n]; if (next) next.focus(); }; });
  }
})();
