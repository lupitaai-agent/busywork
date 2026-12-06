/* Set-up recipes: technical marketing jobs, one step at a time, each step with a check that proves it worked.
   Written from the same jobs done for busy.com.ai (4 December 2026) and kept general: any website builder, any
   business. They ship inside the app and change with each release.

   The free Set-up Guides tool shows them as checklists (no AI, nothing is reached from the app: the person opens
   each page in their own browser). In the paid edition the expert picks the right recipe, and in the app's own
   browser window points at each click (Guide) or does it with the person's yes (Do).

   A recipe:  { id, emoji, title, goal, time, need: [what you need first], after: [recipes that come first],
                steps: [{ id, title, at: the page to open, do: [what to do, line by line], check: how to see it worked,
                          yes: why this step needs the person's own yes (it is public, paid, permanent or a sign-in),
                          undo: how to take it back }] }
   Screens move: each step says what to look for, not only where it was. */
(function () {
  'use strict';
  const BW = (window.BW = window.BW || {});

  BW.recipes = [
    {
      id: 'google-analytics', emoji: '📊', title: 'Google Analytics on your website',
      goal: 'See how many people visit, where they come from and what they do, with a cookie question that keeps you within the rules.',
      time: 'About 30 minutes', need: ['A Google account', 'Access to your website or website builder'],
      steps: [
        { id: 'account', title: 'Make the Analytics account and property', at: 'https://analytics.google.com',
          do: ['Sign in with the Google account the business uses.', 'Click Start measuring (or Admin, then Create, then Account).', 'Account name: your business name. Property name: your website. Pick your time zone and currency.', 'Answer the questions about the business, choose "Get baseline reports" and accept the terms.'],
          check: 'Analytics now asks you to set up a data stream, or Admin shows your new property.', yes: 'Accepting Google’s terms is yours to do.' },
        { id: 'stream', title: 'Add your website as a web stream', at: 'https://analytics.google.com',
          do: ['Choose Web.', 'Type your website address and a stream name, for example "Website".', 'Leave Enhanced measurement on: it counts scrolls, clicks to other sites, file downloads and video plays without extra work.', 'Click Create stream.'],
          check: 'You see a Measurement ID that starts with G-. Copy it: the next step needs it.' },
        { id: 'tag', title: 'Put the tag on your website', at: '',
          do: ['Most website builders have a field for it: WordPress (the Site Kit plugin, or your theme’s settings), Wix, Squarespace and Shopify have a Google Analytics or Google tag setting. Paste the G- ID there.', 'No such field? In Analytics, open the web stream, choose "View tag instructions", then "Install manually", and paste the code into the head of every page.'],
          check: 'Open your website, then in Analytics go to Reports, Realtime: within a minute you see at least one visitor.', yes: 'This changes your live website.', undo: 'Remove the ID from the field, or the code from your pages.' },
        { id: 'consent', title: 'Ask visitors first', at: '',
          do: ['In the EU and the UK, visitors must say yes before analytics cookies are set.', 'Switch on your website builder’s cookie banner, or a consent tool that supports Google Consent Mode, and let Analytics wait for the yes.', 'Say in your privacy page that you use Google Analytics and why.'],
          check: 'Open your site in a private window: the question appears, and after your yes Realtime shows your visit.', yes: 'This changes your live website.' },
        { id: 'retention', title: 'Keep your data for 14 months', at: 'https://analytics.google.com',
          do: ['Admin, then Data collection and modification, then Data retention.', 'Set Event data retention to 14 months and save.'],
          check: 'Data retention shows 14 months. (The standard 2 months is too short to compare with last year.)' },
      ],
    },
    {
      id: 'search-console', emoji: '🔎', title: 'Google Search Console',
      goal: 'See which searches show your website and how often people click, and tell Google about every page.',
      time: 'About 20 minutes, plus a day for Google to read your sitemap', need: ['A Google account', 'Your website address', 'For the domain check: access to your domain’s DNS settings (where you bought the domain)'],
      after: ['google-analytics'],
      steps: [
        { id: 'property', title: 'Add your website', at: 'https://search.google.com/search-console',
          do: ['Click Add property (or Start now the first time).', 'Domain covers your whole website (with and without www) and is checked in your DNS. URL prefix covers one address and can be checked through Google Analytics, which is quicker if you did that recipe.', 'Type your domain (for example example.com) or your full address (https://www.example.com/).'],
          check: 'Search Console asks you to verify ownership.' },
        { id: 'verify', title: 'Prove it is yours', at: 'https://search.google.com/search-console',
          do: ['Domain: copy the TXT record, add it at your domain provider under DNS, save, wait a few minutes and click Verify.', 'URL prefix: choose Google Analytics (or HTML tag) and click Verify.'],
          check: 'You see "Ownership verified".', yes: 'Changing DNS is yours to do: one wrong change can take your email or website offline.', undo: 'The TXT record can be removed after verifying, but Google checks it again now and then: leave it in place.' },
        { id: 'sitemap', title: 'Send your sitemap', at: 'https://search.google.com/search-console/sitemaps',
          do: ['Most builders make a sitemap for you: try your address followed by /sitemap.xml (WordPress plugins often use /sitemap_index.xml).', 'Open Indexing, then Sitemaps, type the sitemap’s address and click Submit.'],
          check: 'The sitemap is listed with status Success (it can say "Couldn’t fetch" for the first hours).' },
        { id: 'link', title: 'Link Search Console to Analytics', at: 'https://analytics.google.com',
          do: ['In Analytics: Admin, then Product links, then Search Console links, then Link.', 'Choose your Search Console property, then your web stream, then Submit.'],
          check: 'The link is listed. After a day or two, Reports show a Search Console section (you may need to publish it from the Library in Reports).' },
        { id: 'index', title: 'Ask Google to read your most important pages', at: 'https://search.google.com/search-console',
          do: ['Paste a page address in the search bar at the top (URL inspection).', 'If it says the page is not on Google, click Request indexing.', 'Google takes about ten requests a day: start with your homepage and the pages that sell.'],
          check: 'The page says "Indexing requested". A few days later, URL inspection says "URL is on Google".' },
      ],
    },
    {
      id: 'key-events', emoji: '🎯', title: 'Count the results that matter',
      goal: 'Make Analytics count what earns you money (an enquiry, a booking, a sale, a download), not only visits.',
      time: 'About 20 minutes', need: ['Google Analytics on your website (the first recipe)'], after: ['google-analytics'],
      steps: [
        { id: 'choose', title: 'Choose one to three results', at: '',
          do: ['Pick the actions that show a real customer: a contact form sent, a booking made, a purchase, a quote asked for.', 'Most forms show a thank-you page afterwards: note its address (for example /thank-you).'],
          check: 'You have written down each result and how you can recognise it (a thank-you page, a button, a file).' },
        { id: 'create', title: 'Make an event for each result', at: 'https://analytics.google.com',
          do: ['Admin, then Events (under Data display), then Create event, then Create.', 'Name it in small letters with underscores, for example enquiry_sent.', 'Matching conditions: event_name equals page_view, and page_location contains /thank-you (your thank-you page).', 'Purchases from a shop builder (Shopify, WooCommerce) usually arrive as purchase already: skip this step for those.'],
          check: 'The new event is listed under Custom events.' },
        { id: 'mark', title: 'Mark them as key events', at: 'https://analytics.google.com',
          do: ['Admin, then Key events (or Events), then mark each result as a key event with the star or switch.'],
          check: 'Each one is listed under Key events.' },
        { id: 'test', title: 'Try it yourself', at: '',
          do: ['Do the action on your own website: send the form, reach the thank-you page.', 'Open Reports, then Realtime, and look under Key events.'],
          check: 'Your test shows within a few minutes. Reports catch up the next day.' },
      ],
    },
    {
      id: 'own-visits', emoji: '🙈', title: 'Leave your own visits out',
      goal: 'Stop your own visits (and your team’s) from counting, so the numbers are your customers.',
      time: 'About 10 minutes, plus a day of testing', need: ['Google Analytics on your website (the first recipe)'], after: ['google-analytics'],
      steps: [
        { id: 'define', title: 'Tell Analytics where you work from', at: 'https://analytics.google.com',
          do: ['Admin, then Data streams, then your web stream, then Configure tag settings, then Show more, then Define internal traffic.', 'Click Create. Rule name: "Office". traffic_type value: internal.', 'IP address: the address your office or home connection uses (search "what is my IP" on that connection). Add one rule per place you work from.'],
          check: 'The rule is listed. If your internet provider changes your IP address now and then, look again after a change.' },
        { id: 'test', title: 'Test the filter', at: 'https://analytics.google.com',
          do: ['Admin, then Data collection and modification, then Data filters. Open Internal Traffic and set it to Testing.', 'Visit your own website. A day later, compare the reports with and without the filter.'],
          check: 'In testing, your own visits are marked; nothing is removed yet.' },
        { id: 'active', title: 'Switch it on', at: 'https://analytics.google.com',
          do: ['Open the Internal Traffic filter again and set it to Active.'],
          check: 'Open your website: Realtime no longer shows your visit.', yes: 'An active filter leaves those visits out for good: they cannot be counted again later.', undo: 'Set the filter to Inactive. Visits left out while it was active stay out.' },
      ],
    },
    {
      id: 'bing', emoji: '🅱️', title: 'Bing Webmaster Tools',
      goal: 'Be found on Bing, and in the assistants that search with Bing (Copilot, ChatGPT search).',
      time: 'About 10 minutes', need: ['Search Console set up (the second recipe), or access to your website'], after: ['search-console'],
      steps: [
        { id: 'signin', title: 'Sign in', at: 'https://www.bing.com/webmasters',
          do: ['Sign in with a Microsoft, Google or Facebook account.'],
          check: 'You see "Add a site" or the list of your sites.', yes: 'Signing in is yours to do.' },
        { id: 'import', title: 'Import your website from Search Console', at: 'https://www.bing.com/webmasters',
          do: ['Choose Import from Google Search Console, then Continue, and allow Bing to read it.', 'Tick your website and click Import. Your verification and sitemaps come along.'],
          check: 'Your website is listed, and Sitemaps shows your sitemap.', yes: 'Giving Bing access to your Search Console is yours to allow.', undo: 'Remove Bing’s access in your Google account under Security, Third-party connections.' },
        { id: 'indexnow', title: 'Tell Bing about new pages straight away', at: '',
          do: ['If your website builder or SEO plugin offers IndexNow, switch it on: new and changed pages reach Bing within hours instead of days.'],
          check: 'In Bing Webmaster Tools, IndexNow shows URLs sent after your next change.' },
      ],
    },
    {
      id: 'alerts', emoji: '🔔', title: 'Hear when people write about you',
      goal: 'A free weekly email whenever your business name appears somewhere new on the web.',
      time: 'About 5 minutes', need: ['A Google account'],
      steps: [
        { id: 'name', title: 'An alert for your business name', at: 'https://www.google.com/alerts',
          do: ['Type your business name in quotation marks, for example "Bakery Jansen".', 'Click Show options: How often once a week, Sources automatic, Language any, Region any, How many all results.', 'Click Create alert.'],
          check: 'The alert is listed under My alerts.' },
        { id: 'more', title: 'Alerts for your products and your own name', at: 'https://www.google.com/alerts',
          do: ['Add one alert for each product name people search for, and one for your own name if you are the face of the business.', 'To leave out your own website, add -site:yourwebsite.com after the name.'],
          check: 'Each alert is listed. The first emails arrive within a week.' },
      ],
    },
  ];

  BW.recipeById = (id) => BW.recipes.find((r) => r.id === id) || null;
})();
