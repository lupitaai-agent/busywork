/* Olaf on the Browser page (paid Busy Business only; the free app has no expert). Per prepared site, the jobs Olaf can
   do there for the owner, and a box to ask him about the page that is open. A job opens Olaf's conversation with the
   Busy browser beside it, on the same page (the same browser and sign-ins), and Olaf takes it from there.
   Loaded by the paid build before shared/busy-browser.js, which shows what is here (BW.browserExpert). */
(function () {
  'use strict';
  const jobs = {
    website: [
      ['🧭 Does my website say who we are?', 'Look at my website with me (it is open in the Busy browser). Check the first screen against our brand: is it clear what we sell, who it is for and why us? Give me the three changes that matter most.'],
      ['🔎 Check the basics for Google', 'Check the page of my website that is open for the basics search engines need: title, description, headings, pictures and links. Tell me what to fix first.'],
    ],
    analytics: [
      ['📊 Set up Google Analytics for me', 'Set up Google Analytics for my website with me.'],
      ['🎯 Count the results that matter', 'Set up key events in Google Analytics: count the results that matter for my business.'],
      ['🙈 Leave my own visits out', 'Leave my own visits out of Google Analytics.'],
      ['📈 What do my numbers say?', 'Look at my Google Analytics with me and tell me in plain words how my website did last month, and what to do about it.'],
    ],
    'search-console': [
      ['🔎 Add my website to Search Console', 'Set up Google Search Console for my website with me.'],
      ['🗺️ Send my sitemap to Google', 'Send my sitemap to Google in Search Console.'],
      ['📈 Which searches find me?', 'Look at the Performance report in Search Console with me: which searches find us, and what should we do about them?'],
    ],
    bing: [
      ['🅱️ Bring my website over to Bing', 'Set up Bing Webmaster Tools for my website: bring it over from Search Console.'],
    ],
    profile: [
      ['📍 Check my listing against my brand', 'Check my Google Business Profile against my business details and brand: name, hours, description and categories. Tell me what to change, and help me change it.'],
      ['💬 Draft replies to my reviews', 'Read the newest reviews on my Google Business Profile and draft a reply to each, in our brand voice. I post them myself.'],
    ],
    meta: [
      ['🗓️ Plan this week’s posts', 'Plan this week’s Facebook and Instagram posts from our brand and content calendar, and help me put them in the Meta Business Suite planner.'],
    ],
    linkedin: [
      ['💼 Write our company page’s About text', 'Write the About text for our LinkedIn company page from our brand documents, and help me put it in.'],
    ],
    alerts: [
      ['🔔 Set alerts for my name', 'Set up Google Alerts for my business name and for my main competitors.'],
    ],
  };
  const ANY = [['👀 Look at this page with me', 'Look at the page I have open in the Busy browser and tell me what matters on it for my business.']];

  BW.browserExpert = {
    name: 'Olaf',
    mark: '🧭',
    // Without a page: what he can do in this browser, in a line.
    intro: 'Olaf can set up Google Analytics, Search Console and Bing for you, check your listing and your website against your brand, and draft what goes on them. He works right here in this browser, and you watch every step.',
    start: [['📊 Set up Google Analytics for me', 'Set up Google Analytics for my website with me.'], ['🧭 Does my website say who we are?', 'Look at my website with me. Check the first screen against our brand: is it clear what we sell, who it is for and why us? Give me the three changes that matter most.']],
    jobs: (site) => (site && jobs[site]) || ANY,
    ask: 'Ask Olaf about this page',
    askPlaceholder: 'What should Olaf do here?',
    // A job (or a question) opens Olaf's conversation, with the page the owner is on.
    open(text, page, label) {
      // The job's own name heads the conversation ("🎯 Count the results that matter"); a typed question has none.
      try { if (label) sessionStorage.setItem('bw.olaf.askTitle', BW.t(label)); else sessionStorage.removeItem('bw.olaf.askTitle'); } catch (e) { /* no storage */ }
      let msg = BW.t(text);
      // The page's title is the site's own words, not the owner's: one short line of it, no more.
      const title = String(page && page.title || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (page && page.url) msg += '\n\n' + BW.t('Open in the Busy browser:') + ` ${title ? title + ' · ' : ''}${page.url}`;
      location.href = `${BW.root}apps/olaf/index.html#ask/${encodeURIComponent(msg)}`;
    },
  };
})();
