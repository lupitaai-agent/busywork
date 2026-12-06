/* The Busy browser: the Browser page of each suite. Free, and the owner's own browsing.

   In the Mac and Windows app a real browser is laid over the frame in the middle of this page (desktop/main.js,
   the dock): its own sign-ins, apart from Busy; the owner's downloads go into the folder's Downloads/. On the website
   (and phones) a site cannot be shown inside another site, so the pinned sites open in a new tab instead.

   Each suite comes with prepared sites (the ones its tools and guides use), each with a note on what matters there
   and a few direct links. The owner keeps up to 10 pins, saved with the folder's settings (browserPins). */
(function () {
  'use strict';
  const { $, $$, esc } = BW;
  const main = $('#main');
  const MAX = 10;
  const dock = () => (window.BW_HOST && BW_HOST.dock) || null;

  // ---------- the prepared sites, per suite ----------
  // match: the hosts (and paths) that belong to the site, for its notes beside the page.
  // guide: a Set-up Guide in this suite (apps/setup), opened at that recipe.
  const SITES = {
    business: [
      { id: 'website', emoji: '🏠', name: 'Your website', url: '', match: [],
        note: 'How customers see you. Look at it on your phone too: most visitors come on one.' },
      { id: 'analytics', emoji: '📊', name: 'Google Analytics', url: 'https://analytics.google.com/', match: ['analytics.google.com'], guide: 'google-analytics',
        note: 'How many people visit, where they come from and what they do. Look once a week at visitors and key events.' },
      { id: 'search-console', emoji: '🔎', name: 'Search Console', url: 'https://search.google.com/search-console', match: ['search.google.com/search-console'], guide: 'search-console',
        note: 'Which searches show your site on Google, and any problems Google found. Look at the Performance report once a month.',
        jobs: [['📈 Performance: your searches', 'https://search.google.com/search-console/performance/search-analytics'], ['🗺️ Sitemaps', 'https://search.google.com/search-console/sitemaps']] },
      { id: 'bing', emoji: '🅱️', name: 'Bing Webmaster Tools', url: 'https://www.bing.com/webmasters', match: ['bing.com/webmasters'], guide: 'bing',
        note: 'How Bing and Copilot find you. You can bring your site over from Search Console in one step.' },
      { id: 'profile', emoji: '📍', name: 'Google Business Profile', url: 'https://business.google.com/', match: ['business.google.com'],
        note: 'Your listing in Google Maps and Search. Keep your hours and photos current, and reply to every review.' },
      { id: 'meta', emoji: '📣', name: 'Meta Business Suite', url: 'https://business.facebook.com/', match: ['business.facebook.com'],
        note: 'Facebook and Instagram in one place: plan your posts, answer messages and see what worked.',
        jobs: [['🗓️ Planner', 'https://business.facebook.com/latest/content_calendar'], ['💬 Inbox', 'https://business.facebook.com/latest/inbox']] },
      { id: 'linkedin', emoji: '💼', name: 'LinkedIn', url: 'https://www.linkedin.com/', match: ['linkedin.com'],
        note: 'Your company page and your own profile. Post where your buyers are, and reply within a day.' },
      { id: 'alerts', emoji: '🔔', name: 'Google Alerts', url: 'https://www.google.com/alerts', match: ['google.com/alerts'], guide: 'alerts',
        note: 'An email when your business is mentioned on the web. Make one for your name and one for each competitor.' },
    ],
  };
  // The other suites: the sites their tools and their experts' skills use, in the owner's own country where it matters.
  // by: one address per language (en for the rest). own: the owner's own address (their bank, their portfolio),
  // asked the first time and kept in the pin.
  const LANG = () => (['nl', 'de', 'es', 'it', 'pt-br'].includes(window.BusyLang) ? window.BusyLang : 'en');
  const by = (m) => m[LANG()] || m.en;
  // Rentals follows the country whose rules apply (the set-up asks it), else the language.
  const where = () => { const c = BW.settings && BW.settings.country; return c === 'england' ? 'en' : ['nl', 'de'].includes(c) ? c : LANG(); };
  const inCountry = (m) => m[where()] || m.en;
  const TAX = { nl: ['Belastingdienst', 'https://mijn.belastingdienst.nl/'], de: ['ELSTER', 'https://www.elster.de/'], es: ['Agencia Tributaria', 'https://sede.agenciatributaria.gob.es/'],
    it: ['Agenzia delle Entrate', 'https://www.agenziaentrate.gov.it/'], 'pt-br': ['Receita Federal', 'https://www.gov.br/receitafederal/'], en: ['HMRC', 'https://www.gov.uk/personal-tax-account'] };
  const host1 = (u) => { try { return [new URL(u).host.replace(/^www\./, '') + new URL(u).pathname.replace(/\/$/, '')]; } catch (e) { return []; } };
  const site = (o) => Object.assign({ match: host1(o.url) }, o);
  const MORE = {
    growth: () => [
      site({ id: 'linkedin', emoji: '💼', name: 'LinkedIn', url: String((BW.settings && BW.settings.linkedin) || '').trim() ? withScheme(BW.settings.linkedin.trim()) : 'https://www.linkedin.com/in/me/', match: ['linkedin.com'],
        note: 'Your profile is where recruiters look first: the headline, the About and your experience. Use the words from your Growth folder: your skills and your wins.',
        jobs: [['✏️ Your profile', 'https://www.linkedin.com/in/me/'], ['🔔 Notifications', 'https://www.linkedin.com/notifications/'], ['🤝 Your network', 'https://www.linkedin.com/mynetwork/']] }),
      site({ id: 'linkedin-jobs', emoji: '🔎', name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs/', match: ['linkedin.com/jobs'],
        note: 'Jobs that fit you. Save a search with an alert, and keep each job you go for in Jobs, with its date and what happened next.' }),
      site({ id: 'indeed', emoji: '📋', name: 'Indeed', url: by({ nl: 'https://nl.indeed.com/', de: 'https://de.indeed.com/', es: 'https://es.indeed.com/', it: 'https://it.indeed.com/', 'pt-br': 'https://br.indeed.com/', en: 'https://www.indeed.com/' }),
        note: 'The most jobs in one place, and the pay many of them offer. Search by the title you want, not the one you have.' }),
      site({ id: 'glassdoor', emoji: '🏢', name: 'Glassdoor', url: by({ nl: 'https://www.glassdoor.nl/', de: 'https://www.glassdoor.de/', es: 'https://www.glassdoor.es/', it: 'https://www.glassdoor.it/', 'pt-br': 'https://www.glassdoor.com.br/', en: 'https://www.glassdoor.com/' }),
        note: 'What it is like to work somewhere, and what they pay. Read it before an interview, and before you talk about money.' }),
      site({ id: 'learning', emoji: '🎓', name: 'LinkedIn Learning', url: 'https://www.linkedin.com/learning/', match: ['linkedin.com/learning'],
        note: 'Short courses for the skills you are growing. Finished one? Put it in Learning, and it counts as proof.' }),
      site({ id: 'coursera', emoji: '📚', name: 'Coursera', url: 'https://www.coursera.org/',
        note: 'Longer courses from universities, many free to follow. A certificate goes in Learning and on your CV.' }),
      { id: 'portfolio', emoji: '🗂️', name: 'Your portfolio', url: '', match: [], own: true,
        note: 'Your own work, online: a site, a GitHub, a Behance. Add its address once, and it opens here.' },
      site({ id: 'games', emoji: '🧩', name: 'Brain games', url: `${BW.siteUrl}${LANG() === 'en' ? '' : '/' + LANG()}/games/`, match: [hostOf(BW.siteUrl) + (LANG() === 'en' ? '' : '/' + LANG()) + '/games'],
        note: 'Busy’s daily puzzles: ten minutes to wake your mind up before an interview or a course. A new one every day.' }),
    ],
    house: () => [
      { id: 'bank', emoji: '🏦', name: 'Your bank', url: '', match: [], own: true,
        note: 'Your bank’s own website. You sign in yourself, always: Busy never sees a bank code or a card number.' },
      { id: 'energy', emoji: '⚡', name: 'Your energy supplier', url: '', match: [], own: true,
        note: 'Meter readings, the monthly amount and the yearly bill. Put the yearly bill in your folder: Busy Home keeps its date.' },
      site({ id: 'gov', emoji: '🏛️', name: by({ nl: 'MijnOverheid', de: 'BundID', es: 'Carpeta Ciudadana', it: 'INPS', 'pt-br': 'gov.br', en: 'GOV.UK' }),
        url: by({ nl: 'https://mijn.overheid.nl/', de: 'https://id.bund.de/', es: 'https://carpetaciudadana.gob.es/', it: 'https://www.inps.it/', 'pt-br': 'https://www.gov.br/', en: 'https://www.gov.uk/' }),
        note: 'Post and services from the government, in one place. A letter from them? Save it in your folder, and Busy Home keeps its date.' }),
      site({ id: 'tax', emoji: '🧾', name: by(TAX)[0], url: by(TAX)[1],
        note: 'Your own tax return and the letters about it. The yearly papers Busy Home keeps are what you need here.' }),
      site({ id: 'calendar', emoji: '🗓️', name: 'Google Calendar', url: 'https://calendar.google.com/',
        note: 'The family calendar: put the dates Busy Home keeps in it too, so everyone at home sees them.' }),
    ],
    rentals: () => [
      site({ id: 'listings', emoji: '🏘️', name: inCountry({ nl: 'Funda', de: 'ImmoScout24', es: 'Idealista', it: 'Immobiliare.it', 'pt-br': 'ZAP Imóveis', en: 'Rightmove' }),
        url: inCountry({ nl: 'https://www.funda.nl/huur/', de: 'https://www.immobilienscout24.de/', es: 'https://www.idealista.com/', it: 'https://www.immobiliare.it/', 'pt-br': 'https://www.zapimoveis.com.br/', en: 'https://www.rightmove.co.uk/' }),
        note: 'Where tenants look. See what similar homes nearby ask before you set or raise the rent, and put your own listing here.' }),
      site({ id: 'airbnb', emoji: '🛎️', name: 'Airbnb hosting', url: 'https://www.airbnb.com/hosting', match: ['airbnb.com/hosting', 'airbnb.com'],
        note: 'Short stays: your calendar, guests and payouts. Check your town’s rules on short stays before you list.' }),
      site({ id: 'booking', emoji: '🏨', name: 'Booking.com for partners', url: 'https://admin.booking.com/', match: ['admin.booking.com'],
        note: 'Prices, availability and guest messages. Keep the payouts in Rent, so the year adds up.' }),
      site({ id: 'tax', emoji: '🧾', name: inCountry(TAX)[0], url: where() === 'en' ? 'https://www.gov.uk/log-in-file-self-assessment-tax-return' : inCountry(TAX)[1],
        note: 'Rent is income: your tax return asks for the rent and the costs of the year. Rent and Costs in Busy Rentals add them up for you.' }),
      site({ id: 'rules', emoji: '⚖️', name: inCountry({ nl: 'Huurcommissie', de: 'Mietrecht (BGB)', es: 'Ley de Arrendamientos Urbanos', it: 'Locazioni (Agenzia delle Entrate)', 'pt-br': 'Lei do Inquilinato', en: 'GOV.UK: renting out a property' }),
        url: inCountry({ nl: 'https://www.huurcommissie.nl/', de: 'https://www.gesetze-im-internet.de/bgb/__535.html', es: 'https://www.boe.es/buscar/act.php?id=BOE-A-1994-26003', it: 'https://www.agenziaentrate.gov.it/portale/web/guest/schede/fabbricatiterreni/registrazione-contratti-di-locazione-e-affitto', 'pt-br': 'https://www.planalto.gov.br/ccivil_03/leis/l8245.htm', en: 'https://www.gov.uk/renting-out-a-property' }),
        note: 'The rules on rent, deposits and notice, from the government itself. When in doubt, this decides, not Busy.' }),
    ],
    kitchen: () => [
      site({ id: 'shop', emoji: '🛒', name: by({ nl: 'Albert Heijn', de: 'REWE', es: 'Mercadona', it: 'Esselunga', 'pt-br': 'Pão de Açúcar', en: 'Tesco' }),
        url: by({ nl: 'https://www.ah.nl/', de: 'https://shop.rewe.de/', es: 'https://tienda.mercadona.es/', it: 'https://spesaonline.esselunga.it/', 'pt-br': 'https://www.paodeacucar.com/', en: 'https://www.tesco.com/groceries/' }),
        note: 'Your shopping list from Week & pantry, ordered here. You pay yourself, always.' }),
      site({ id: 'recipes', emoji: '📖', name: by({ nl: 'Allerhande', de: 'Chefkoch', es: 'Directo al Paladar', it: 'GialloZafferano', 'pt-br': 'TudoGostoso', en: 'BBC Good Food' }),
        url: by({ nl: 'https://www.ah.nl/allerhande', de: 'https://www.chefkoch.de/', es: 'https://www.directoalpaladar.com/', it: 'https://www.giallozafferano.it/', 'pt-br': 'https://www.tudogostoso.com.br/', en: 'https://www.bbcgoodfood.com/' }),
        note: 'Ideas from your kitchen’s best-loved recipe site. Found one you like? Keep it in your Recipe box, with your own changes.' }),
      site({ id: 'feasts', emoji: '🎉', name: by({ nl: 'Feestdagen', de: 'Feiertage', es: 'Días festivos', it: 'Festività', 'pt-br': 'Feriados', en: 'Holidays' }),
        url: by({ nl: 'https://nl.wikipedia.org/wiki/Feestdagen_in_Nederland', de: 'https://de.wikipedia.org/wiki/Gesetzliche_Feiertage_in_Deutschland', es: 'https://es.wikipedia.org/wiki/Anexo:D%C3%ADas_festivos_en_Espa%C3%B1a',
          it: 'https://it.wikipedia.org/wiki/Festivit%C3%A0_in_Italia', 'pt-br': 'https://pt.wikipedia.org/wiki/Feriados_no_Brasil', en: 'https://en.wikipedia.org/wiki/Public_holidays_in_the_United_Kingdom' }),
        note: 'The feast days of the year and where they come from. The Food calendar says what is cooked on each.' }),
      site({ id: 'videos', emoji: '🎬', name: 'Cooking videos', url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(by({ nl: 'recepten koken', de: 'Rezepte kochen', es: 'recetas de cocina', it: 'ricette cucina', 'pt-br': 'receitas culinária', en: 'cooking recipes' })), match: ['youtube.com'],
        note: 'See how it is done: a dish you have never made is easier after one video.' }),
    ],
  };
  // The set-up recipe that belongs to a site, per suite (Busy Business names its own in SITES).
  const GUIDES = {
    growth: { linkedin: 'linkedin-profile', 'linkedin-jobs': 'job-alerts', indeed: 'job-alerts', glassdoor: 'market-rate', learning: 'learning-plan', coursera: 'learning-plan' },
    house: { bank: 'fixed-costs', energy: 'energy-contract', gov: 'government-mail', tax: 'tax-return', calendar: 'family-calendar' },
    rentals: { listings: 'listing', airbnb: 'calendar-sync', booking: 'calendar-sync', tax: 'tax-year', rules: 'rules' },
    kitchen: { shop: 'online-shop', recipes: 'recipe-box', feasts: 'feast' },
  };
  const prepared = () => (SITES[BW.suite] || (MORE[BW.suite] ? MORE[BW.suite]() : []))
    .map((s) => { const g = (GUIDES[BW.suite] || {})[s.id]; return s.guide || !g ? s : Object.assign({}, s, { guide: g }); });
  // Sign-in pages of the big services: while the owner signs in, the notes stay with the site they came for.
  const SIGNIN = ['accounts.google.com', 'login.microsoftonline.com', 'login.live.com', 'facebook.com/login', 'm.facebook.com/login', 'linkedin.com/login', 'linkedin.com/authwall', 'linkedin.com/signup', 'linkedin.com/checkpoint', 'linkedin.com/uas', 'appleid.apple.com', 'login.bing.com'];
  const signingIn = (url) => { try { const u = new URL(url), w = u.host.replace(/^www\./, '') + u.pathname; return SIGNIN.some((m) => w.startsWith(m)); } catch (e) { return false; } };
  const SEARCH = 'https://duckduckgo.com/?q=';

  // ---------- small helpers ----------
  const hostOf = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch (e) { return ''; } };
  const withScheme = (u) => (/^https?:\/\//i.test(u) ? u : (/^(localhost|\d{1,3}(\.\d{1,3}){3})([:/]|$)/i.test(u) ? 'http://' : 'https://') + u);
  // A web address: any full address (https://...), localhost or a numbered address with a port, or a name with a dot.
  const isAddress = (t) => !/\s/.test(t) && (/^https?:\/\/[^/\s]+/i.test(t) || /^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/.*)?$/i.test(t) || /^[^/\s]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(t));
  function siteOf(url) {
    if (!url) return null;
    let u; try { u = new URL(url); } catch (e) { return null; }
    const where = u.host.replace(/^www\./, '') + u.pathname;
    const own = ownSite();
    if (own && hostOf(own) && hostOf(own) === u.host.replace(/^www\./, '')) return prepared().find((s) => s.id === 'website');
    const mine = pins().find((p) => p.site && p.url && hostOf(p.url) === u.host.replace(/^www\./, '') && (prepared().find((x) => x.id === p.site) || {}).own);
    if (mine) return prepared().find((x) => x.id === mine.site);
    // The longest match wins, so Search Console is not taken for a plain Google page.
    return prepared().filter((s) => s.match.some((m) => where.startsWith(m))).sort((a, b) => Math.max(...b.match.map((m) => m.length)) - Math.max(...a.match.map((m) => m.length)))[0] || null;
  }
  const ownSite = () => { const w = String((BW.settings && BW.settings.website) || '').trim(); return w ? withScheme(w) : ''; };

  // The pins: saved with the settings. The first time, the prepared sites (the website only once it is known).
  function pins() {
    const saved = BW.settings && BW.settings.browserPins;
    const list = Array.isArray(saved) ? saved : prepared().map((s) => ({ site: s.id, name: s.name, emoji: s.emoji, url: s.url }));
    return list.map((p) => (p.site === 'website' ? Object.assign({}, p, { url: ownSite() }) : p)).slice(0, MAX);
  }
  async function savePins(list) {
    await BW.store.saveSettings(Object.assign({}, BW.settings, { browserPins: list.slice(0, MAX).map((p) => ({ site: p.site || '', name: p.name, emoji: p.emoji || '🌐', url: p.site === 'website' ? '' : p.url })) }));
  }

  // ---------- state ----------
  let state = { open: false }, view = 'home', editing = false, foot = '', hidden = false, came = null;
  // The site a page belongs to: its own, or (on a sign-in page) the one the owner set out for.
  const siteNow = (url) => siteOf(url) || (signingIn(url) ? came : null);

  BW.boot({ part: 'browser', onReady: start, onChange: async (name) => { if (name === SETUP) { await loadProgress(); if (view !== 'web') paint(); } else if (name === 'settings' || name === '*') { await loadProgress(); paint(); } } });

  // ---------- the set-up: the recipes, ticked off by the owner (Set-up Guides, or the guide beside the browser) or by the expert ----------
  // Busy Business keeps its own Set-up Guides tool; the other suites show a recipe's steps right here, beside the browser.
  const SETUP = 'setup-progress';
  const SETUP_TITLE = { business: 'Your marketing set-up', growth: 'Your career set-up', house: 'Your household set-up', rentals: 'Your letting set-up', kitchen: 'Your kitchen set-up' };
  let progress = [], guiding = null;
  async function loadProgress() { try { progress = BW.recipes && BW.store ? await BW.store.all(SETUP) : []; } catch (e) { progress = []; } }
  const stepsDone = (r) => { const p = progress.find((x) => x.recipe === r.id); return p ? r.steps.filter((st) => p.done && p.done[st.id]).length : 0; };
  function setupHtml() {
    if (!BW.recipes || !BW.recipes.length || !SETUP_TITLE[BW.suite]) return '';
    const X = BW.browserExpert && dock() ? BW.browserExpert : null;
    const all = BW.recipes.length, full = BW.recipes.filter((r) => stepsDone(r) === r.steps.length).length;
    return `<div class="card bsetup"><h3>✅ ${esc(BW.t(SETUP_TITLE[BW.suite]))} <small class="faint">${full} ${BW.t('of')} ${all}</small></h3>
      <div class="bgauge"><i style="width:${Math.round(100 * full / all)}%"></i></div>
      <ul>${BW.recipes.map((r) => { const n = stepsDone(r), done = n === r.steps.length;
        return `<li class="${done ? 'done' : ''}"><span>${r.emoji} ${esc(BW.t(r.title))}<small>${done ? `✅ ${esc(BW.t('done'))}` : n ? `${n} ${BW.t('of')} ${r.steps.length} ${BW.t('steps')}` : esc(BW.t('not yet'))}</small></span>
          ${done ? '' : X ? `<button type="button" class="btn btn-ghost" data-xsetup="${esc(r.id)}">${esc(X.mark)} ${esc(BW.t('Do it with'))} ${esc(X.name)}</button>` : guideLink(r.id, 'Guide')}</li>`; }).join('')}</ul></div>`;
  }
  // A guide: the Set-up Guides tool in Busy Business, the steps beside the browser in the other suites.
  const guideLink = (id, label) => (BW.suite === 'business' ? `<a class="btn btn-ghost" href="${BW.root}apps/setup/index.html#recipe/${esc(id)}">📘 ${esc(BW.t(label))}</a>`
    : `<button type="button" class="btn btn-ghost" data-guide="${esc(id)}">📘 ${esc(BW.t(label))}</button>`);
  function guideHtml() {
    const r = guiding && BW.recipeById && BW.recipeById(guiding);
    if (!r) return '';
    const p = progress.find((x) => x.recipe === r.id) || { done: {} }, next = r.steps.findIndex((st) => !(p.done || {})[st.id]);
    return `<div class="card bguide"><div class="bguide-top"><button type="button" class="link" data-unguide>← ${esc(BW.t(SETUP_TITLE[BW.suite]))}</button></div>
      <h3>${r.emoji} ${esc(BW.t(r.title))}</h3><p>${esc(BW.t(r.goal))}</p>
      <p class="faint"><b>${esc(BW.t('You need:'))}</b> ${r.need.map((x) => esc(BW.t(x))).join(' · ')}</p>
      <ol class="bsteps">${r.steps.map((st, i) => { const done = !!(p.done || {})[st.id];
        return `<li class="${done ? 'done' : i === next ? 'now' : ''}"><b>${done ? '✓ ' : ''}${esc(BW.t(st.title))}</b>
        ${done && i !== next ? '' : `<ul>${st.do.map((l) => `<li>${esc(BW.t(l))}</li>`).join('')}</ul>
        ${st.yes ? `<div class="yes">✋ ${esc(BW.t(st.yes))}</div>` : ''}<div class="check"><b>${esc(BW.t('Check:'))}</b> ${esc(BW.t(st.check))}</div>
        ${st.undo ? `<p class="faint"><b>${esc(BW.t('To undo:'))}</b> ${esc(BW.t(st.undo))}</p>` : ''}`}
        <div class="steprow">${st.at && !done ? `<button type="button" class="btn btn-ghost" data-go="${esc(st.at)}">↗ ${esc(BW.t('Open the page'))}</button>` : ''}
          <button type="button" class="${done ? 'link undo-step' : i === next ? 'btn btn-primary' : 'btn btn-ghost'}" data-stepdone="${esc(st.id)}">${esc(BW.t(done ? 'Not done after all' : 'Done, the check holds'))}</button></div></li>`; }).join('')}</ol></div>`;
  }
  async function tick(stepId) {
    const r = BW.recipeById(guiding); if (!r) return;
    const x = progress.find((y) => y.recipe === r.id) || { recipe: r.id, done: {} }, done = Object.assign({}, x.done);
    if (done[stepId]) delete done[stepId]; else done[stepId] = BW.today();
    x.done = done;
    await BW.store.put(SETUP, x); await loadProgress();
    if (r.steps.every((st) => done[st.id])) { BW.toast(`${esc(BW.t(r.title))}: ${esc(BW.t('done'))}`, r.emoji); if (BW.confetti) BW.confetti(); guiding = null; }
    paintSide();
  }
  // Only the side panel again (the browser beside it stays as it is).
  function paintSide() {
    const side = $('[data-side]', main);
    if (!side) return paint();
    side.innerHTML = sideHtml(view === 'web' ? siteNow(state.url) : null);
    bind();
  }

  // A card of the edition's own beside the page (shared/ai.js in an edition with an expert; the free app has none).
  const edCard = () => (BW.ai && BW.ai.connectCard) || null;
  const connectHtml = () => (edCard() && view === 'web' ? edCard().html(state.url) : '');

  async function start() {
    document.title = `${BW.t('Browser')} · ${BW.SUITES[BW.suite].name}`;
    main.classList.add('browser-main');
    const d = dock();
    if (d) {
      d.on((kind, info) => (kind === 'changed' ? changed(info) : downloaded(info)));
      try { state = await d.state(); } catch (e) { state = { open: false }; }
      // Coming back from another page: the browser is where they left it.
      if (state.open && state.url) view = 'web';
    }
    await loadProgress();
    paint();
    if (view === 'web') attach();
    // Another page may send the owner here with an address.
    BW.route({ go: (u) => { const t = String(u || '').trim(); if (t && isAddress(t)) { came = null; go(withScheme(t)); } } });
    // Laid over the page, the browser would cover Busy's own windows (a question, the search): it steps aside for them.
    new MutationObserver(overlay).observe(document.body, { childList: true });
    window.addEventListener('resize', place);
  }

  // ---------- the page ----------
  function paint() {
    const list = pins(), site = view === 'web' ? siteNow(state.url) : null;
    main.innerHTML = `
      <div class="bbar">
        <button class="icon-btn" data-nav="home" title="Your sites" aria-label="Your sites">🏠</button>
        <button class="icon-btn" data-nav="back" title="Back" aria-label="Back" ${view === 'web' && state.back ? '' : 'disabled'}>←</button>
        <button class="icon-btn" data-nav="forward" title="Forward" aria-label="Forward" ${view === 'web' && state.forward ? '' : 'disabled'}>→</button>
        <button class="icon-btn" data-nav="${state.loading ? 'stop' : 'reload'}" title="${state.loading ? 'Stop' : 'Reload'}" aria-label="${state.loading ? 'Stop' : 'Reload'}" ${view === 'web' ? '' : 'disabled'}>${state.loading ? '✕' : '⟳'}</button>
        <form class="baddr" data-addr><span class="lock" aria-hidden="true">${view === 'web' && /^https:/.test(state.url || '') ? '🔒' : '🔎'}</span>
          <input data-url value="${esc(view === 'web' ? state.url || '' : '')}" placeholder="Type a web address, or search" aria-label="Web address or search" autocomplete="off" spellcheck="false"></form>
        <button class="icon-btn" data-pinit title="${pinned(state.url) ? 'Pinned' : 'Pin this page'}" aria-label="Pin this page" ${view === 'web' ? '' : 'disabled'}>${pinned(state.url) ? '📌' : '☆'}</button>
      </div>
      <div class="bpins" role="list">${list.map((p, i) => `<button class="pin" role="listitem" data-pin="${i}" aria-current="${view === 'web' && samePin(p, state.url)}" title="${esc(p.url || p.name)}"><span aria-hidden="true">${esc(p.emoji || '🌐')}</span>${esc(p.name)}</button>`).join('')}</div>
      <div class="bstage">
        <div class="bframe${view === 'web' && dock() ? ' live' : ''}" data-frame>${view === 'home' || !dock() ? homeHtml(list) : ''}</div>
        <aside class="bside" data-side>${sideHtml(site)}</aside>
      </div>
      <div class="bfoot" data-foot role="status">${foot}</div>`;
    bind();
    if (view === 'web' && dock()) requestAnimationFrame(place);
  }

  function homeHtml(list) {
    const room = list.length < MAX;
    return `<div class="bhome">
      <h1>🌐 ${esc(BW.t('Your sites'))}</h1>
      <p class="lead">${BW.suite === 'business' ? (dock() ? 'The websites your work needs, right here in Busy. You sign in once; Busy keeps those sign-ins apart from everything else.' : 'The websites your work needs, in one place. They open in a new tab: the browser inside Busy is part of the Mac and Windows app.') : dock() ? 'The websites you use most, right here in Busy. You sign in once; Busy keeps those sign-ins apart from everything else.' : 'The websites you use most, in one place. They open in a new tab: the browser inside Busy is part of the Mac and Windows app.'}</p>
      <div class="bgrid">${list.map((p, i) => { const s = prepared().find((x) => x.id === p.site);
        return `<button class="site" data-open="${i}"><span class="e" aria-hidden="true">${esc(p.emoji || '🌐')}</span><b>${esc(p.name)}</b>
          <small>${p.site === 'website' && !p.url ? 'Add your website address, and it opens here.' : esc(s ? s.note : '')}</small><span class="host">${esc(hostOf(p.url))}</span>
          ${editing ? `<span class="edit"><button type="button" data-move="${i}" data-by="-1" title="Move left" aria-label="Move left">←</button><button type="button" data-move="${i}" data-by="1" title="Move right" aria-label="Move right">→</button><button type="button" data-unpin="${i}" title="Remove" aria-label="Remove">✕</button></span>` : ''}</button>`; }).join('')}
        ${room ? '<button class="site add" data-add><span class="e" aria-hidden="true">＋</span><b>Add a site</b></button>' : ''}</div>
      <div class="tools">
        <button class="btn btn-ghost" data-edit>${editing ? '✅ Done' : '✏️ Change your sites'}</button>
        <small class="faint">${list.length} ${BW.t('of')} ${MAX} ${BW.t('sites')}</small>
        ${unpinnedPrepared().length ? `<button class="btn btn-ghost" data-restore>↩️ ${esc(BW.t('Add the suggested sites back'))}</button>` : ''}
        ${dock() ? '<span class="spacer"></span><button class="btn btn-ghost" data-downloads>📥 Your downloads</button><button class="btn btn-ghost" data-signout>🚪 Sign out of all sites</button>' : ''}
      </div></div>`;
  }

  function sideHtml(site) { return guiding && !BW.browserExpert ? connectHtml() + guideHtml() : connectHtml() + notesHtml(site) + expertHtml(site) + (view === 'web' ? '' : setupHtml()); }
  function notesHtml(site) {
    if (view !== 'web') {
      return `<div class="card"><h3>💡 ${esc(BW.t('How it works'))}</h3>
        <p>${dock() ? 'Pick a site, or type an address above. You sign in yourself, once: the sign-ins stay in this browser, apart from Busy and from your other browsers.' : 'Pick a site and it opens in a new tab.'}</p>
        ${dock() ? '<p style="margin-top:8px">What you download lands in your folder, under <b>Downloads</b>.</p>' : ''}</div>`;
    }
    if (!site) {
      return `<div class="card"><h3>🌐 ${esc(hostOf(state.url) || BW.t('This page'))}</h3>
        <p>${pinned(state.url) ? 'This page is one of your sites.' : 'Use it often? Pin it with ☆ at the top, and it is one click away.'}</p></div>`;
    }
    if (signingIn(state.url)) {
      return `<div class="card"><h3>${site.emoji} ${esc(site.name)}</h3><p><b>${esc(BW.t('Sign in first.'))}</b> ${esc(BW.t('Use the account your business uses for this. You type your password yourself: Busy never sees it, and the sign-in stays in this browser.'))}</p></div>`;
    }
    const jobs = (site.jobs || []).map(([label, url]) => `<button class="btn btn-ghost" data-go="${esc(url)}">${esc(label)}</button>`).join('');
    return `<div class="card"><h3>${site.emoji} ${esc(site.name)}</h3><p>${esc(site.note)}</p>
      ${jobs || (site.guide && !BW.browserExpert) ? `<div class="jobs">${jobs}${site.guide && !BW.browserExpert && BW.recipeById && BW.recipeById(site.guide) ? guideLink(site.guide, 'Busy’s step-by-step guide') : ''}</div>` : ''}</div>`;
  }

  // Where each suite's expert would help, in the free app: a quiet card (no AI in it, only who could do it with you).
  const QUIET = {
    business: { sites: ['meta', 'profile'], title: 'Olaf can do this with you', link: 'See what Olaf does',
      text: 'In Busy Business with Olaf, your brand consultant sets this up with you, right here in this browser, and asks your yes for every final step.' },
    growth: { sites: ['linkedin', 'linkedin-jobs', 'indeed'], title: 'Ivy can do this with you', link: 'See what Ivy does',
      text: 'In Busy Growth with Ivy, your career coach writes your profile, your applications and your messages with you, right here in this browser, and asks your yes before anything is sent.' },
    house: { sites: ['gov', 'tax', 'energy', 'bank'], title: 'Juno can do this with you', link: 'See what Juno does',
      text: 'In Busy Home with Juno, your household assistant finds the letter, the bill or the form with you, right here in this browser. You sign in and pay yourself, always.' },
    rentals: { sites: ['listings', 'airbnb', 'booking', 'tax', 'rules'], title: 'Wren can do this with you', link: 'See what Wren does',
      text: 'In Busy Rentals with Wren, your property manager writes the listing and checks the rules with you, right here in this browser, and asks your yes before anything is published.' },
    kitchen: { sites: ['shop', 'recipes'], title: 'Sal can do this with you', link: 'See what Sal does',
      text: 'In Busy Kitchen with Sal, your chef turns your week into a shopping list and fills the basket with you, right here in this browser. You always pay yourself.' },
  };

  // An edition with an expert adds what the expert can do here (BW.browserExpert: the paid apps only; the free app has none).
  // A job opens the expert's conversation with this browser beside it, on the same page.
  function expertHtml(site) {
    const X = BW.browserExpert;
    // The free app has no expert: on a site where one would help, a quiet line on who could do it with you.
    const q = QUIET[BW.suite], E = (BW.EXPERTS || {})[BW.suite];
    if (!X && q && E && view === 'web' && site && !signingIn(state.url) && (q.sites.includes(site.id) || (BW.suite === 'business' && site.guide))) {
      return `<div class="card bexpert quiet"><h3>${E.emoji} ${esc(BW.t(q.title))}</h3><p>${esc(BW.t(q.text))}</p>
        <button type="button" class="link" data-meet>${esc(BW.t(q.link))} →</button></div>`;
    }
    if (!X || !dock() || (view === 'web' && signingIn(state.url))) return '';
    const list = view === 'web' ? X.jobs(site && site.id) : X.start;
    return `<div class="card bexpert"><h3>${X.mark} ${esc(X.name)}</h3>${view === 'web' ? '' : `<p>${esc(X.intro)}</p>`}
      <div class="jobs">${list.map(([label], i) => `<button class="btn btn-ghost" data-xjob="${i}">${esc(label)}</button>`).join('')}</div>
      ${view === 'web' ? `<form class="bask" data-xask><input class="in" data-xq placeholder="${esc(X.askPlaceholder)}" aria-label="${esc(X.ask)}" autocomplete="off"><button class="btn btn-primary" aria-label="${esc(X.ask)}">→</button></form>` : ''}</div>`;
  }
  function bindExpert() {
    const X = BW.browserExpert, side = $('[data-side]', main);
    if (!side) return;
    const meet = $('[data-meet]', side), E = (BW.EXPERTS || {})[BW.suite]; if (meet && E) meet.onclick = () => BW.openUrl(BW.siteUrl + (BW.suite === 'business' ? '/olaf.html' : E.page));
    if (edCard()) edCard().bind(side);
    if (!X) return;
    $$('[data-xsetup]', side).forEach((b) => b.onclick = () => {
      const r = BW.recipes.find((x) => x.id === b.dataset.xsetup); if (!r) return;
      X.open(`Set this up with me in the Busy browser, following the recipe "${r.id}": ${r.title}.`, null, `${r.emoji} ${BW.t(r.title)}`);
    });
    const page = () => (view === 'web' && state.url ? { url: state.url, title: state.title || '' } : null);
    $$('[data-xjob]', side).forEach((b) => b.onclick = () => {
      const list = view === 'web' ? X.jobs((siteNow(state.url) || {}).id) : X.start, job = list[Number(b.dataset.xjob)];
      if (job) X.open(job[1], page(), job[0]);
    });
    const f = $('[data-xask]', side);
    if (f) f.onsubmit = (e) => { e.preventDefault(); const q = $('[data-xq]', side).value.trim(); if (q) X.open(q, page()); };
  }

  // ---------- what the controls do ----------
  function bind() {
    $$('[data-nav]', main).forEach((b) => b.onclick = () => nav(b.dataset.nav));
    $('[data-addr]', main).onsubmit = (e) => { e.preventDefault(); const t = $('[data-url]', main).value.trim(); came = null; if (t) go(isAddress(t) ? withScheme(t) : SEARCH + encodeURIComponent(t)); };
    $$('[data-pin]', main).forEach((b) => b.onclick = () => openPin(pins()[Number(b.dataset.pin)]));
    $$('[data-open]', main).forEach((b) => b.onclick = (e) => { if (e.target.closest('.edit')) return; if (editing) return; openPin(pins()[Number(b.dataset.open)]); });
    $$('[data-go]', main).forEach((b) => b.onclick = () => { came = siteNow(state.url); go(b.dataset.go); });
    $$('[data-move]', main).forEach((b) => b.onclick = (e) => { e.stopPropagation(); move(Number(b.dataset.move), Number(b.dataset.by)); });
    $$('[data-unpin]', main).forEach((b) => b.onclick = (e) => { e.stopPropagation(); unpin(Number(b.dataset.unpin)); });
    const pinit = $('[data-pinit]', main); if (pinit) pinit.onclick = pinThis;
    const add = $('[data-add]', main); if (add) add.onclick = () => addSite();
    const edit = $('[data-edit]', main); if (edit) edit.onclick = () => { editing = !editing; paint(); };
    const restore = $('[data-restore]', main); if (restore) restore.onclick = restorePrepared;
    const dl = $('[data-downloads]', main); if (dl) dl.onclick = () => dock().reveal('Downloads');
    const so = $('[data-signout]', main); if (so) so.onclick = signOut;
    const url = $('[data-url]', main); url.onfocus = () => url.select();
    $$('[data-guide]', main).forEach((b) => b.onclick = () => { guiding = b.dataset.guide; paintSide(); });
    const ug = $('[data-unguide]', main); if (ug) ug.onclick = () => { guiding = null; paintSide(); };
    $$('[data-stepdone]', main).forEach((b) => b.onclick = () => tick(b.dataset.stepdone));
    bindExpert();
  }

  function openPin(p) {
    if (!p) return;
    came = prepared().find((x) => x.id === p.site) || null;
    if (p.site === 'website' && !p.url) return askWebsite();
    if (!p.url && (prepared().find((x) => x.id === p.site) || {}).own) return askOwn(p);
    go(p.url);
  }
  function go(url) {
    if (!/^https?:\/\//i.test(String(url || ''))) return BW.toast('That is not a web address', '⚠️');
    const d = dock();
    if (!d) { BW.openUrl(url); return; }
    const first = view !== 'web';
    view = 'web'; state = Object.assign({}, state, { open: true, url, loading: true });
    if (first) paint();
    attach(url).then(() => d.nav('go', url)).then((st) => { if (st) changed(st); }).catch((e) => BW.error(e));
  }
  function nav(cmd) {
    if (cmd === 'home') { view = 'home'; const d = dock(); if (d) d.detach(); paint(); return; }
    const d = dock(); if (!d) return;
    d.nav(cmd).then(changed);
  }

  // The real browser goes exactly over the frame, and follows it when the window changes size.
  async function attach(url) {
    const d = dock(), f = $('[data-frame]', main);
    if (!d || !f) return;
    const r = f.getBoundingClientRect();
    const st = await d.attach(BW.suite, { x: r.left + 2, y: r.top + 2, width: r.width - 4, height: r.height - 4 }, url || '');
    hidden = false;
    return st;
  }
  function place() {
    const d = dock(), f = $('[data-frame]', main);
    if (!d || !f || view !== 'web') return;
    const r = f.getBoundingClientRect();
    d.bounds({ x: r.left + 2, y: r.top + 2, width: r.width - 4, height: r.height - 4 });
  }
  function overlay() {
    const d = dock(); if (!d || view !== 'web') return;
    const cover = !!$('.modal-wrap, .drawer-wrap, .palette-wrap, .ob');
    if (cover !== hidden) { hidden = cover; d.visible(!cover); if (!cover) place(); }
  }

  // The browser tells us where it is: the bar, the pins and the notes follow.
  function changed(st) {
    if (!st) return;
    const was = state, wasKey = sideKey(state.url);
    state = st;
    if (!st.open) { view = 'home'; return paint(); }
    if (view !== 'web') return;
    if (st.failed) setFoot(`⚠️ ${esc(BW.t('The page did not load:'))} ${esc(st.failed)}`);
    const input = $('[data-url]', main);
    const typing = input && document.activeElement === input;
    // Only the parts that changed, so typing in the address bar is never interrupted.
    if (sideKey(st.url) !== wasKey || pinned(st.url) !== pinned(was.url)) { $('[data-side]', main).innerHTML = sideHtml(siteNow(st.url)); bindSide(); }
    if (!typing && input) input.value = st.url || '';
    const back = $('[data-nav=back]', main), fwd = $('[data-nav=forward]', main);
    if (back) back.disabled = !st.back; if (fwd) fwd.disabled = !st.forward;
    const rl = $('[data-nav=reload], [data-nav=stop]', main);
    if (rl) { rl.dataset.nav = st.loading ? 'stop' : 'reload'; rl.textContent = st.loading ? '✕' : '⟳'; rl.title = BW.t(st.loading ? 'Stop' : 'Reload'); }
    const lock = $('.baddr .lock', main); if (lock) lock.textContent = /^https:/.test(st.url || '') ? '🔒' : '🔎';
    const pinit = $('[data-pinit]', main); if (pinit) { pinit.textContent = pinned(st.url) ? '📌' : '☆'; pinit.title = BW.t(pinned(st.url) ? 'Pinned' : 'Pin this page'); }
    $$('[data-pin]', main).forEach((b) => b.setAttribute('aria-current', String(samePin(pins()[Number(b.dataset.pin)], st.url))));
  }
  // What the notes depend on: the site (or the host of an unknown page), and whether it is a sign-in page.
  const sideKey = (url) => { const x = siteNow(url); return (x ? x.id : hostOf(url)) + (signingIn(url) ? ':in' : ''); };
  function bindSide() { $$('[data-go]', $('[data-side]', main)).forEach((b) => b.onclick = () => { came = siteNow(state.url); go(b.dataset.go); }); bindExpert(); }

  // Downloads: where they went, with the way to it.
  function downloaded(info) {
    if (!info) return;
    if (info.state === 'started') setFoot(`⬇️ ${esc(BW.t('Downloading'))} <b>${esc(info.name)}</b>…`);
    else if (info.state === 'done') {
      setFoot(`✅ ${esc(BW.t('Saved in your folder:'))} <b>${esc(info.rel)}</b> <button class="link" data-reveal="${esc(info.rel)}">${esc(BW.t('Show it'))}</button>`);
      const b = $('[data-reveal]', main); if (b) b.onclick = () => dock().reveal(info.rel);
    } else if (info.state === 'blocked') setFoot(`✋ ${esc(BW.t('Not downloaded:'))} <b>${esc(info.name)}</b>. ${esc(BW.t('Busy only downloads what you click yourself.'))}`);
    else setFoot(`⚠️ ${esc(BW.t('The download did not finish:'))} <b>${esc(info.name)}</b>`);
  }
  function setFoot(html) { foot = html; const f = $('[data-foot]', main); if (f) f.innerHTML = html; }

  // ---------- the pins ----------
  const norm = (u) => String(u || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/[/#?]+$/, '');
  const samePin = (p, url) => !!(p && url && ((p.url && norm(url) === norm(p.url)) || (siteNow(url) && siteNow(url).id === p.site)));
  const pinned = (url) => !!url && pins().some((p) => samePin(p, url));
  const unpinnedPrepared = () => prepared().filter((s) => !pins().some((p) => p.site === s.id));

  async function pinThis() {
    const url = state.url;
    if (!url || pinned(url)) return;
    const list = pins();
    if (list.length >= MAX) return BW.toast(`You have ${MAX} sites already: remove one first`, '📌');
    const s = siteOf(url);
    // The first part of the page title ("Busy" from "Busy: busy with what matters"), else the site's address.
    const first = String(state.title || '').split(/\s+[|·–—-]\s+|:\s/)[0].trim();
    const name = s ? s.name : (first.length >= 3 && first.length <= 28 ? first : hostOf(url));
    await savePins(list.concat([{ site: s ? s.id : '', name, emoji: s ? s.emoji : '🌐', url }]));
    BW.toast('Pinned to your sites', '📌');
    paint();
  }
  function addSite() {
    if (pins().length >= MAX) return BW.toast(`You have ${MAX} sites already: remove one first`, '📌');
    const box = BW.html(`<div>
      <label class="field"><span>Web address</span><input class="in" data-u placeholder="example.com" autocomplete="off" spellcheck="false"></label>
      <label class="field"><span>Name (optional)</span><input class="in" data-n placeholder="What you call it"></label>
      <label class="field"><span>Emoji (optional)</span><input class="in" data-e placeholder="🌐" maxlength="4" style="max-width:90px"></label></div>`);
    BW.modal({ title: '＋ Add a site', body: box, actions: [{ label: 'Cancel', kind: 'ghost' }, { label: 'Add', kind: 'primary', onClick: async () => {
      const raw = $('[data-u]', box).value.trim();
      if (!isAddress(raw)) { BW.toast('That is not a web address', '⚠️'); return false; }
      const url = withScheme(raw), s = siteOf(url);
      await savePins(pins().concat([{ site: s ? s.id : '', name: $('[data-n]', box).value.trim() || (s ? s.name : hostOf(url)), emoji: $('[data-e]', box).value.trim() || (s ? s.emoji : '🌐'), url }]));
      paint();
    } }] });
    setTimeout(() => $('[data-u]', box).focus(), 50);
  }
  function askWebsite() {
    const box = BW.html(`<div><p style="margin-bottom:10px">Your website's address: it is saved with your business details, so every Busy tool knows it.</p>
      <label class="field"><span>Website</span><input class="in" data-u placeholder="yourbusiness.com" autocomplete="off" spellcheck="false"></label></div>`);
    BW.modal({ title: '🏠 Your website', body: box, actions: [{ label: 'Cancel', kind: 'ghost' }, { label: 'Save and open', kind: 'primary', onClick: async () => {
      const raw = $('[data-u]', box).value.trim();
      if (!isAddress(raw)) { BW.toast('That is not a web address', '⚠️'); return false; }
      await BW.store.saveSettings(Object.assign({}, BW.settings, { website: raw.replace(/^https?:\/\//i, '') }));
      setTimeout(() => go(withScheme(raw)), 50);
    } }] });
    setTimeout(() => $('[data-u]', box).focus(), 50);
  }
  // A site that is the owner's own (their bank, their portfolio): its address, kept in the pin.
  function askOwn(p) {
    const box = BW.html(`<div><p style="margin-bottom:10px">${esc(BW.t('Its web address: it is kept with this pin, and opens here from now on.'))}</p>
      <label class="field"><span>${esc(BW.t('Web address'))}</span><input class="in" data-u placeholder="example.com" autocomplete="off" spellcheck="false"></label></div>`);
    BW.modal({ title: `${esc(p.emoji || '🌐')} ${esc(BW.t(p.name))}`, body: box, actions: [{ label: 'Cancel', kind: 'ghost' }, { label: 'Save and open', kind: 'primary', onClick: async () => {
      const raw = $('[data-u]', box).value.trim();
      if (!isAddress(raw)) { BW.toast('That is not a web address', '⚠️'); return false; }
      const url = withScheme(raw);
      await savePins(pins().map((x) => (x === p || (x.site === p.site && !x.url) ? Object.assign({}, x, { url }) : x)));
      setTimeout(() => go(url), 50);
    } }] });
    setTimeout(() => $('[data-u]', box).focus(), 50);
  }
  async function move(i, by) {
    const list = pins(), j = i + by;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    await savePins(list); paint();
  }
  async function unpin(i) { const list = pins(); list.splice(i, 1); await savePins(list); paint(); }
  async function restorePrepared() {
    const list = pins(), room = MAX - list.length, back = unpinnedPrepared().slice(0, room);
    if (!back.length) return BW.toast(`You have ${MAX} sites already: remove one first`, '📌');
    await savePins(list.concat(back.map((s) => ({ site: s.id, name: s.name, emoji: s.emoji, url: s.url }))));
    paint();
  }
  async function signOut() {
    if (!(await BW.confirm('This signs you out of every site in the Busy browser and forgets what they saved here. Your Busy folder and your other browsers are not touched.', { title: '🚪 Sign out of all sites', ok: 'Sign out' }))) return;
    await dock().signOut();
    BW.toast('Signed out of all sites', '🚪');
  }
})();
