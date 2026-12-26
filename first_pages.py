"""The five pages people decide on: Home, Busy Business, Busy Business with an AI assistant, Apps & pricing and Download
(redesign, December 2026). build.py calls each with `b`, its own names (prices, links, head(), nav(), footer()), so a
price or a link is written in one place. The look is website/assets/core.css.

House rules for the words here:
- The promise: Busy is the one place where a small business owner and their AI assistant run the business together, and
  the owner stays in charge.
- "Your AI assistant" in the copy. The paid page says once what it is called in the app and on the payment page, because
  that is the name a buyer sees there.
- "Nothing is sent, published or paid without your yes." Saving is not in that line: the assistant saves drafts by itself.
- A buy button names the product and the price. The payment page is named in the questions, nowhere else."""

PROMISE = "Busy is the one place where a small business owner and their AI assistant run the business together, and you stay in charge."
YES = "Nothing is sent, published or paid without your yes."
GET_BUSINESS = "Get Busy Business with your AI assistant"
RUNS = "On your own computer with 32 GB of memory or more, through your Ollama account, or through your Claude account."

# The four other paid apps, in the order the site shows them: who it is for, what the assistant does, when to pick it.
APPS = {
    "wren": {"app": "Busy Rentals", "short": "Rentals", "word": "Rentals", "folder": "rentals", "for": "For landlords", "when": "You let a home, or a few.",
             "does": "Your AI assistant reads the tenancy, keeps the landlord's year and drafts every letter."},
    "ivy": {"app": "Busy Growth", "short": "Growth", "word": "Growth", "folder": "growth", "for": "For your career", "when": "A review or a job hunt is ahead.",
            "does": "Your AI assistant reads your skills and wins, and finds the words for a review, a raise or a job application."},
    "juno": {"app": "Busy Home", "short": "Home", "word": "Home", "folder": "home", "for": "For household papers", "when": "A pile of post is waiting.",
             "does": "Your AI assistant reads the letter, files it and drafts the reply."},
    "sal": {"app": "Busy Kitchen", "short": "Kitchen", "word": "Kitchen", "folder": "kitchen", "for": "For dinner tonight", "when": "Dinner needs deciding.",
            "does": "Your AI assistant plans the week and cooks with what is left in your fridge."},
}

STAGES = [("Know how you grow", "Who buys, the moments they need you, what they know you by, your budget and hours."),
          ("Be easy to find and buy", "Google profile, opening hours, prices, reviews, booking: often the cheapest growth there is."),
          ("Own your moments and assets", "Link your name to the common buying moments, and use the same colours and signs everywhere."),
          ("Plan always-on reach", "A small, steady presence every month beats one big burst. Reach new buyers as well as regulars."),
          ("Show up every month", "Posts, newsletter, press and offers, written with you and checked before they go out."),
          ("Measure and learn", "New customers per month from your invoices, a brand survey now and then, and what to change.")]

TOOL_JOBS = [("Grow your brand", "Built on a brand-growth-first approach grounded in marketing science.", ["marketing", "brand"]),
             ("Deliver your projects", "Every job on one page, from first sketch to done.", ["projects", "board"]),
             ("Run your money and admin", "They fill each other in, so you do the work once.", ["invoices", "time", "clients", "docs", "expenses", "money", "subscriptions", "trips", "stock"])]


# ---------- parts ----------
def live(b) -> list:
    """The other paid apps that are on sale in this build."""
    on = {"wren": b.RENTALS_LIVE, "ivy": b.GROWTH_LIVE, "juno": b.HOME_LIVE, "sal": b.KITCHEN_LIVE}
    return [k for k in APPS if on[k]]


def price(b, key: str) -> str:
    return b.PRODUCTS[key]["price"]


def buy(b, key: str, label: str, cls: str = "btn-primary") -> str:
    """The way to buy: the product's own page, in a new tab. The label names the product, the price follows."""
    return (f'<a class="btn {cls} out" href="{b.e(b.PRODUCTS[key]["url"])}" target="_blank" rel="noopener">'
            f'<span>{b.e(label)} · {price(b, key)} once</span></a>')


def shot(prefix: str, first: bool = False) -> str:
    """The app's real Today screen, with the pretend design studio of the demo. A phone gets the middle of it."""
    at = f"{prefix}assets/shots/busy-business-today"
    how = 'fetchpriority="high"' if first else 'loading="lazy"'
    return (f'<figure class="p-shot"><div class="p-frame"><div class="p-bar" aria-hidden="true"><i></i><i></i><i></i><span>Busy Business · Today</span></div>'
            f'<picture><source media="(max-width: 700px)" srcset="{at}-phone.webp" type="image/webp" width="860" height="837">'
            f'<source srcset="{at}.webp" type="image/webp"><img src="{at}.jpg" width="1800" height="936" {how} '
            f'alt="The Today screen of Busy Business: three things need your yes, a payment reminder, this week\'s post and a review request, each with a Yes and a Look button."></picture></div>'
            f'<figcaption>The Today screen, with a pretend design studio.</figcaption></figure>')


def head_of(eyebrow: str, h2: str, lead: str = "") -> str:
    return f'<div class="p-head"><p class="p-eyebrow">{eyebrow}</p><h2>{h2}</h2>{f"<p class=p-lead>{lead}</p>" if lead else ""}</div>'


def faq(b, items: list) -> str:
    rows = "".join(f"<details><summary>{b.e(q)}</summary><p>{b.e(a)}</p></details>" for q, a in items)
    return f'<section class="p-sec" id="faq"><div class="wrap">{head_of("Questions", "Questions, answered")}<div class="faq">{rows}</div></div></section>'


def free_app_ld(b, name: str, folder: str, desc: str, category: str = "BusinessApplication") -> str:
    return b.jsonld({"@context": "https://schema.org", "@type": "SoftwareApplication", "name": name, "applicationCategory": category,
                     "operatingSystem": "macOS, Windows, ChromeOS (in Chrome or Edge)", "description": desc, "url": f"{b.SITE_URL}/{folder}/index.html",
                     "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}})


def paid_app_ld(b, key: str) -> str:
    x = b.PRODUCTS[key]
    category, desc = {"olaf": ("BusinessApplication", "Busy Business with an AI assistant: the brand on one page, a 90-day marketing plan, a weekly check-in and drafts for the owner's yes."),
                      **{k: ("LifestyleApplication" if k in ("juno", "sal") else "BusinessApplication", v["does"]) for k, v in APPS.items()}}[key]
    return b.jsonld({"@context": "https://schema.org", "@type": "SoftwareApplication", "name": f'{x["suite"]} with your AI assistant', "alternateName": x["name"],
                     "applicationCategory": category, "operatingSystem": b.WREN_RUNS_ON, "url": f"{b.SITE_URL}/{b.EXPERT_PAGE[key]}", "description": desc,
                     "offers": {"@type": "Offer", "price": x["amount"], "priceCurrency": "USD", "url": x["url"]}})


def page(b, tools: list, title: str, desc: str, rel: str, body: str, ld: str, image: str = "og-busy.png") -> str:
    prefix = "../" * rel.count("/")
    css = f'<link rel="stylesheet" href="{prefix}assets/core.css">\n'
    return f"""{b.head(title, desc, rel, prefix, css + ld, image=image)}
<body class="site core app-sun">
{b.nav(prefix)}
<main id="main">
{body}
</main>
{b.footer(prefix, tools)}
<script src="{prefix}assets/site.js"></script>
</body>
</html>
"""


def app_cards(b) -> str:
    """Home: the four other paid apps, each to its own page."""
    return "".join(f'<article class="card p-card"><p class="p-app">{x["app"]}</p><h3>{x["for"]}</h3><p>{b.e(x["does"])}</p>'
                   f'<p class="p-price">{price(b, k)} <small>once</small></p><a class="btn" href="{b.EXPERT_PAGE[k]}">See {x["short"]}</a></article>'
                   for k in live(b) for x in (APPS[k],))


# ---------- Home ----------
def home_faq(b) -> list:
    others = "; ".join(f'{APPS[k]["app"]} {price(b, k)}' for k in live(b))
    return [
        ("What is Busy?", "Busy is the one place where a small business owner and their AI assistant run the business together, and the owner stays in charge. The main app is Busy Business, for Mac and Windows: thirteen tools for your brand, your projects and your admin, with an AI assistant in the paid edition."),
        ("Who is it for?", "Small business owners and freelancers: shops, makers, consultants and studios of up to about ten people. Busy also has apps for letting a home, your career, household papers and home cooking."),
        ("What does it cost?", f"Every Busy app is free. Busy Business with your AI assistant is {price(b, 'olaf')}, once." + (f" The other apps with an AI assistant: {others}, each once." if others else "") + " There is no subscription, and updates are free."),
        ("What does the AI assistant do?", "It puts your brand on one page, plans your next 90 days, checks in every week and drafts the work: posts, review requests, reminders and your newsletter. It also sets up your analytics and search tools with you, step by step. " + YES),
        ("Where does the AI run?", "You choose. On your own computer, if it has 32 GB of memory or more, through the free Ollama app. Or through your own Ollama account or your own Claude account, under their plans and prices. You can switch any time."),
        ("Is it safe to let the assistant click?", "You sign in yourself, and the assistant never types a password, a code or a card number. You watch every step in the browser inside Busy. On money sites, such as your bank or the tax office, it only points and you click. Every step goes into a log in your folder."),
        ("Where is my data?", "In a folder you choose on your own computer, as plain files. We have no copy and no way to see it. What your assistant needs for a job goes only to the AI you chose, and never to us."),
        ("Is the free app complete?", "Yes. All thirteen tools, no account, no trial and no time limit. You do the work yourself, with checklists to follow."),
        ("Which languages?", "English, Dutch, German, Spanish, Italian and Brazilian Portuguese, and Japanese and Korean in beta."),
    ]


def home_page(b, tools: list) -> str:
    p, q = price(b, "olaf"), home_faq(b)
    games = "The full Busy Street games are free until 1 March." if b.PROMO_3D else "Busy Street has six levels to play free."
    body = f"""  <section class="p-hero"><div class="wrap p-split">
    <div>
      <p class="p-pill">For small business owners and freelancers</p>
      <h1>You and your AI assistant, running your business <mark>together</mark>.</h1>
      <p class="p-lead">{PROMISE} Your assistant does the marketing, brand and admin work. Everything lands as records you can see, and nothing is sent, published or paid without your yes.</p>
      <div class="p-cta"><a class="btn btn-primary btn-big" href="business/olaf.html"><span>{GET_BUSINESS} · {p} once</span></a><a class="btn btn-big" href="business/download.html">Download the free app</a></div>
      <ul class="p-trust"><li>Mac and Windows</li><li>No account</li><li>Your files stay in your own folder</li><li>Pay once, no subscription</li></ul>
    </div>
    {shot("", first=True)}
  </div></section>
  <section class="p-sec p-white" id="how"><div class="wrap">
    {head_of("How it works", "You and your AI assistant, in three steps")}
    <ol class="p-grid3 p-steps">
      <li class="card"><p class="p-who">You</p><h3>Tell it about your business</h3><p>One line is enough to start. Your assistant asks a few questions, eight at most, and puts your brand on one page.</p></li>
      <li class="card"><p class="p-who y">Your assistant</p><h3>It prepares the work</h3><p>A plan for the next 90 days, this week's posts, review requests and the set-up of your analytics, saved in your folder as records.</p></li>
      <li class="card"><p class="p-who">You decide</p><h3>You say yes, or change it</h3><p>Today shows what is waiting on you. {YES}</p></li>
    </ol>
  </div></section>
  <section class="p-sec" id="why"><div class="wrap">
    {head_of("Why Busy", "Two things your assistant takes care of")}
    <div class="p-grid2">
      <article class="card p-pad"><p class="p-tag">Brand growth first</p><h3>Built on how brands really grow</h3><p>Everything in Busy Business follows a brand-growth-first approach grounded in marketing science: reach all potential buyers, be easy to think of and easy to buy.</p><p><a href="business/index.html#brand-growth">The six stages of brand growth</a></p></article>
      <article class="card p-pad"><p class="p-tag">Technical marketing, made simple</p><h3>Analytics, SEO and GEO, explained plainly</h3><p>Your assistant handles the technical marketing and analytics that often get put off, and helps you make sense of SEO and GEO: getting found in search and in AI answers.</p><p><a href="business/olaf.html#browser">How it works beside you</a></p></article>
    </div>
  </div></section>
  <section class="p-sec p-white" id="suites"><div class="wrap">
    {head_of("Paid apps", "An AI assistant for the rest of work and life, too" if live(b) else "Your AI assistant for the business", "Every Busy app is free. The paid edition adds an AI assistant that prepares the work for your yes. Pay once, and updates are free.")}
    <article class="card p-wide"><div><p class="p-eyebrow">Busy Business · for small businesses</p><h3>Business with your AI assistant</h3><p>Your brand on one page, a 90-day marketing plan, a weekly check-in and the admin kept moving. <b>{p} once.</b></p></div>
      <a class="btn btn-big p-dark" href="business/olaf.html">See Business with your AI assistant</a></article>
    <div class="p-grid4">{app_cards(b)}</div>
    <p class="p-note">Compare all apps and prices on <a href="pricing.html">Apps &amp; pricing</a>.</p>
  </div></section>
  {faq(b, q)}
  <section class="p-games" id="games-today"><div class="wrap"><div class="p-strip"><div><p class="p-eyebrow">Take a break</p><h2>Free daily puzzles and Busy Street</h2><p>Stars, Duo, Trail and Six: a new puzzle every day, free in your browser. {games}</p></div>
    <a class="btn" href="games/index.html">Play today's puzzle</a></div></div></section>"""
    ld = free_app_ld(b, "Busy Business", "business", "Thirteen free tools for small businesses and freelancers.") + paid_app_ld(b, "olaf") + b.faq_ld(q)
    return page(b, tools, "Busy: run your small business with an AI assistant",
                f"Busy is the one place where a small business owner and their AI assistant run the business together. Free app, or {p} once with your AI assistant.",
                "", body, ld)


# ---------- Busy Business ----------
COMPARE = [("The 13 tools", "Marketing Studio, Brand Kit, projects, invoices, time, clients, receipts and more", "Everything in the free app"),
           ("Your brand", "You fill in the brand profile yourself", "Your assistant asks a few questions and puts your brand on one page"),
           ("Marketing plan", "Playbooks and a year plan you work through", "A 90-day plan, then a weekly check-in with one to three steps that fit your hours"),
           ("The writing", "You write posts, review requests and newsletters", "Drafted for your yes and saved in your folder"),
           ("Your projects", "A planner and a board you keep up to date", "Your assistant writes the plan, checks in weekly and drafts the update for your client"),
           ("Analytics and SEO set-up", "Step-by-step checklists you follow yourself", "Done with you in the Busy browser, step by step"),
           ("Where the AI runs", "The free app has no AI", "On your own computer (32 GB of memory or more), or through your Ollama or Claude account")]


def compare(b, prefix: str = "") -> str:
    free, paid = "Free app", f"With your AI assistant · {price(b, 'olaf')} once"
    rows = "".join(f'<tr><th scope="row">{b.e(a)}</th><td data-label="{free}">{b.e(x)}</td><td class="y" data-label="{paid}">{b.e(y)}</td></tr>' for a, x, y in COMPARE)
    return f"""<table class="p-compare"><thead><tr><td></td><th scope="col">{free}</th><th scope="col" class="y">{paid}</th></tr></thead><tbody>{rows}</tbody></table>"""


def stages(b) -> str:
    return '<ol class="p-grid3 p-steps">' + "".join(f"<li class=card><h3>{b.e(s)}</h3><p>{b.e(w)}</p></li>" for s, w in STAGES) + "</ol>"


def business_faq(b) -> list:
    return [
        ("What is Busy Business?", "Busy Business is an app for Mac and Windows with thirteen tools for a small business: a marketing studio and a brand kit, a project planner and a board, invoices and quotes, time, clients, documents, receipts, a money dashboard, subscriptions, trips and stock. The paid edition adds an AI assistant that prepares the work for your yes."),
        ("Who is it for?", "Freelancers, shops, makers and small studios of up to about ten people, who run the business themselves and want one place for the brand, the projects and the admin."),
        ("What does it cost?", f"The app is free, with no account and no subscription. Busy Business with your AI assistant is {price(b, 'olaf')}, once, and updates are free."),
        ("What does the AI assistant do that the free app does not?", "The free Marketing Studio gives you the tools: a brand profile, a year plan, a content calendar and insights from your invoices. You do the work. In the paid edition your assistant works out where your business stands, makes a 90-day plan, checks in every week and prepares the work each step needs. Both use the same marketing science."),
        ("Where does the AI run, and what does it cost to run?", "On your own computer, with 32 GB of memory or more, it costs nothing to run. Through your Ollama account or your Claude account, their own plans and prices apply."),
        ("Where is my data?", "In plain files, in a folder you choose on your own computer. Put the folder in Google Drive, Dropbox or OneDrive for backups and syncing. We have no copy and no way to see it. Through your Ollama or Claude account, what your assistant reads goes there, under your own account."),
        ("Can I work on it with my team?", "Yes, by sharing the folder: everyone sees the same clients, plans and invoices. A Team Mode is being built."),
        ("Do the invoices meet the rules?", "They include what EU invoices need: numbers that count up, dates, both parties, VAT per rate and your VAT number. Check with your accountant for anything special."),
        ("Which languages?", "English, Dutch, German, Spanish, Italian and Brazilian Portuguese, and Japanese and Korean in beta. Invoices and quotes can be made in any of them."),
        ("Which computers?", "A Mac with macOS 13 or newer, or Windows 10 or 11. Without installing, a version that runs in Chrome or Edge is there too. The apps are in beta."),
    ]


def business_page(b, tools: list) -> str:
    p, q = price(b, "olaf"), business_faq(b)
    by_id = {t["id"]: t for t in tools}
    jobs = "".join(f'<article class="card p-pad"><h3>{h}</h3><p>{line}</p><ul class="p-chips">' + "".join(f'<li><a href="{i}.html">{b.e(by_id[i]["name"])}</a></li>' for i in ids) + "</ul></article>"
                   for h, line, ids in TOOL_JOBS)
    rel = b.APP_RELEASE
    tabs = [("#how", "How it works"), ("#brand-growth", "Brand growth"), ("#compare", "Free or with assistant"), ("#tools", "The 13 tools"), ("#faq", "Questions")]
    body = f"""  <section class="p-hero"><div class="wrap p-split">
    <div>
      <p class="p-pill">Busy Business · Mac and Windows · beta</p>
      <h1 class="p-h1s">Busy Business: your brand, your marketing and your admin, with an AI assistant beside you.</h1>
      <p class="p-lead">For small business owners who know they should market but never get to it. Your assistant plans the marketing, prepares the work and keeps the admin moving. You see every record and approve every step.</p>
      <div class="p-cta"><a class="btn btn-primary btn-big" href="olaf.html"><span>{GET_BUSINESS} · {p} once</span></a><a class="btn btn-big" href="download.html">Download the free app</a></div>
      <p class="p-sub">Paid once · Updates are free · Works on your own computer, or through your Ollama or Claude account · <a href="../app/index.html">Try the demo in your browser</a></p>
    </div>
    {shot("../", first=True)}
  </div>
  <nav class="wrap p-tabs" aria-label="On this page">{"".join(f'<a href="{h}">{n}</a>' for h, n in tabs)}</nav></section>
  <section class="p-sec p-ink" id="how"><div class="wrap">
    <div class="p-head left"><p class="p-eyebrow">You stay in charge</p><h2>Your assistant prepares. You decide.</h2></div>
    <div class="p-grid3">
      <article class="p-inkcard"><h3>One list of what waits on you</h3><p>Today opens with everything that needs your yes. Say yes, take a look first, or let it go, in one place.</p></article>
      <article class="p-inkcard"><h3>Every record is yours to open</h3><p>Reports, drafts and plans are saved as plain files in a folder you choose, so you can read, change or move each one.</p></article>
      <article class="p-inkcard"><h3>You give the yes</h3><p>{YES} You sign in yourself, and your assistant never types passwords or card numbers.</p></article>
    </div>
  </div></section>
  <section class="p-sec" id="brand-growth"><div class="wrap">
    {head_of("Brand growth", "Built on how brands really grow", "Six stages, in the order that grows a business. Your assistant works out where you are and starts there. Most businesses keep cycling through the last two.")}
    {stages(b)}
  </div></section>
  <section class="p-sec p-white" id="compare"><div class="wrap">
    {head_of("Free or with your AI assistant", "Two ways to use Busy Business")}
    {compare(b)}
    <div class="p-cta mid"><a class="btn btn-primary btn-big" href="olaf.html"><span>{GET_BUSINESS} · {p} once</span></a><a class="btn btn-big" href="download.html">Download free</a></div>
  </div></section>
  <section class="p-sec" id="tools"><div class="wrap">
    {head_of("What's inside", "Thirteen tools, in three jobs")}
    <div class="p-grid3">{jobs}</div>
    <p class="p-note"><a href="tools.html">See what each tool does</a></p>
  </div></section>
  <section class="p-sec p-white" id="get"><div class="wrap p-diy">
    <div><h2>Prefer to do it yourself?</h2><p class="p-lead">The free Busy Business app has all thirteen tools, with no account. Everything stays in a folder on your own computer.</p></div>
    <div class="p-cta"><a class="btn" href="{rel}Busy-Business-Beta-Mac.dmg" data-download data-suite="business" data-os="mac">Download free for Mac</a><a class="btn" href="{rel}Busy-Business-Beta-Windows.exe" data-download data-suite="business" data-os="windows">Download free for Windows</a></div>
  </div></section>
  {faq(b, q)}"""
    ld = free_app_ld(b, "Busy Business", "business", "Thirteen free tools for small businesses and freelancers.") + paid_app_ld(b, "olaf") + b.faq_ld(q)
    return page(b, tools, "Busy Business: run your small business with an AI assistant",
                f"Busy Business helps small business owners run their brand, marketing and admin with an AI assistant, and you stay in charge. Free app, or {p} once.",
                "business/index.html", body, ld, image="og-business.png")


# ---------- Busy Business with your AI assistant ----------
DOES = [("Looks at where you stand", "Reads your brand profile, your website and your reviews, and tells you plainly what is working and what is missing."),
        ("Plans your next 90 days", "A week-by-week plan that fits the hours you actually have."),
        ("Checks in every week", "Ten minutes: what got done, what's next, and one to three steps for this week."),
        ("Drafts the work", "Posts, review requests, the newsletter, a press pitch and your listing text, saved in your folder for your yes."),
        ("Researches for you", "Searches the web for your reviews, competitors, local media and the numbers it needs."),
        ("Reviews the month", "Counts new customers from your Busy invoices and adjusts the plan to what works."),
        ("Keeps projects on track", "Writes the project plan from a brief, sees what slipped each week, and lays out the options when a job runs late."),
        ("Does the paperwork", "Invoices from your hours, receipts into Expenses, and meeting notes turned into tasks. Drafts stay drafts until you send them."),
        ("Remembers", "Your profile, your plans, your results and every piece of work, so you never start from zero.")]
BESIDE = [("A plan first", "Your assistant shows the steps before it starts and ticks them off as it goes. At the end you see what changed, how to check it and how to undo it."),
          ("You stay in charge", "You sign in yourself, and it never types a password, a code or a card number. On money sites, such as your bank or a checkout, it only points and you click. Every step goes into a log in your folder."),
          ("Two ways to work", "Do it with me: your assistant clicks and types. Show me where: it points, and you click.")]


def paid_faq(b) -> list:
    x = b.PRODUCTS["olaf"]
    return [
        ("Is my AI assistant a person?", "No, it is an AI. It explains its reasoning in plain words, checks its writing, and never invents facts, reviews or numbers. You approve everything before it goes out."),
        ("What does it cost?", f"{x['price']}, once: an introductory price, in US dollars. Updates are free and there is no subscription. itch.io takes the payment and gives you the download, so we never see your card."),
        ("What does the AI cost to run?", "On your own computer, with 32 GB of memory or more, nothing. Through your Ollama account, Ollama's own plans apply. Through the Claude app, your assistant works within your paid Claude plan. With a Claude API key you pay for what it uses: in our own tests a weekly check-in cost about $0.10 to $0.15, and a full plan about $0.25 to $0.30. You see the cost of every conversation and set a monthly limit."),
        ("Can it work without paying for AI?", "Yes, on a computer with 32 GB of memory or more. It then runs on your own computer through the free Ollama app, with a model of about 23 GB to download once, and what it reads stays there. On Windows this is part of the beta."),
        ("Does it post for me?", "Your assistant writes and prepares the post, and can work in the Busy browser with you. Anything that goes out waits for your yes."),
        ("Where is my data?", "In your own business folder. On your own computer, what your assistant reads stays there. Through your Ollama account or your Claude account, it goes there under your own account, and never to us."),
        ("Do I need the Marketing Studio first?", "No. If you have filled in the Studio's brand profile, your assistant starts from it. If you have not, it asks the questions itself, one at a time."),
        ("Is the assistant in the free download?", "No. The free download has every Busy tool. When you buy the paid edition you get its own download, with all the tools included. The demo shows it with an example business."),
        ("Which computers does it work on?", "Mac (macOS 13 or newer) and Windows 10 or 11, 64-bit."),
    ]


def assistant_page(b, tools: list) -> str:
    p, q, lib = price(b, "olaf"), paid_faq(b), b.olaf_lib()
    n = len(lib["skills"])
    job = b.ONE_JOB["olaf"]

    def name(i: str) -> str:
        out = " ".join(w.capitalize() for w in i.split("-"))
        for a, c in (("Icp", "ICP"), ("Seo", "SEO"), ("Geo", "GEO"), ("Pr ", "PR "), ("Ab ", "A/B ")):
            out = out.replace(a, c)
        return out
    groups = "".join(f'<details class="card p-skill"><summary><b>{b.e(label)}</b><small>{len(ids)} skills</small></summary>'
                     f'<p>{b.e(next((line for k, line in b.OLAF_GROUP_LINES.items() if label.endswith(k)), ""))}</p><ul class="p-chips">'
                     + "".join(f"<li><span>{b.e(name(i))}</span></li>" for i in ids) + "</ul></details>" for label, ids in lib["groups"])
    cards = lambda rows: "".join(f'<article class="card p-pad"><h3>{b.e(h)}</h3><p>{b.e(t)}</p></article>' for h, t in rows)
    get = buy(b, "olaf", GET_BUSINESS, "btn-primary btn-big")
    demo = '<a class="btn btn-big" href="../app/index.html">Try the demo</a>'
    body = f"""  <section class="p-hero"><div class="wrap p-split">
    <div>
      <p class="p-pill">Paid edition · {p} once</p>
      <h1 class="p-h1s">Busy Business with your AI assistant: the marketing, brand and admin work, prepared for your yes.</h1>
      <p class="p-lead">Your assistant puts your brand on one page, plans your next 90 days and checks in every week. Then it prepares the work for your yes: the posts, the review requests, the reminders, the plan. Everything rests on marketing science about how people really buy.</p>
      <div class="p-cta">{get}{demo}</div>
      <p class="p-sub">{b.CLAUDE_LINE} <a href="../claude-key.html">How it connects</a></p>
      <p class="p-sub">In the app and on the payment page your assistant is called Olaf.</p>
    </div>
    {shot("../", first=True)}
  </div></section>
  <section class="p-sec p-white" id="one-job"><div class="wrap">
    {head_of("See it work", "One job, done")}
    <div class="p-job"><article class="card p-pad"><p class="p-who">You hand over</p><h3>{b.e(job["give_h"])}</h3><blockquote>{b.e(job["give"][0])}</blockquote></article>
      <article class="card p-pad"><p class="p-who y">Your assistant hands back</p><h3>{b.e(job["back_h"])}</h3><ul class="p-list">{"".join(f"<li>{b.e(x)}</li>" for x in job["back"])}</ul>
        <p class="p-yes"><b>Waiting for your yes</b> The three jobs, for this week's plan.</p></article></div>
    <p class="p-note">{b.e(job["pretend"])}</p>
  </div></section>
  <section class="p-sec" id="does"><div class="wrap">
    {head_of("Week after week", "What your assistant does")}
    <div class="p-grid3">{cards(DOES)}</div>
  </div></section>
  <section class="p-sec p-white" id="browser"><div class="wrap">
    {head_of("Analytics, SEO and GEO", "It works in the Busy browser, beside you", "Google Analytics, Search Console, the results that matter as key events, Bing Webmaster Tools and alerts when people write about you: set up with you, one step at a time.")}
    <div class="p-grid3">{cards(BESIDE)}</div>
  </div></section>
  <section class="p-sec" id="stages"><div class="wrap">
    {head_of("Brand growth", "Six stages, in the order that grows a business", "Your assistant works out where you are and starts there. Most businesses keep cycling through the last two.")}
    {stages(b)}
  </div></section>
  <section class="p-sec p-white" id="compare"><div class="wrap">
    {head_of("Free or with your AI assistant", "What the paid edition adds")}
    {compare(b)}
  </div></section>
  <section class="p-sec" id="skills"><div class="wrap">
    {head_of("Under the bonnet", f"{n} skills for marketing and projects", "Your assistant picks the right one for each step. You can also run any of them yourself.")}
    <div class="p-skills">{groups}</div>
  </div></section>
  <section class="p-sec p-yellow" id="get"><div class="wrap p-diy">
    <div><h2>Your marketing and your admin, prepared for your yes</h2><p class="p-lead">All thirteen tools, your AI assistant and every update. {p}, once.</p></div>
    <div class="p-cta">{buy(b, "olaf", GET_BUSINESS, "btn-big p-dark")}<a class="btn btn-big" href="download.html">Download the free app</a></div>
  </div></section>
  {faq(b, q)}"""
    return page(b, tools, f"Busy Business with your AI assistant · {p} once",
                f"Add an AI assistant to Busy Business: your brand on one page, a 90-day marketing plan, weekly check-ins and drafts for your yes. {p} once, updates free.",
                "business/olaf.html", body, paid_app_ld(b, "olaf") + b.faq_ld(q), image="og-business.png")


# ---------- Apps & pricing ----------
def pricing_faq(b) -> list:
    names = ", ".join(f'{b.PRODUCTS[k]["who"]} in {b.PRODUCTS[k]["suite"]}' for k in ["olaf"] + live(b))
    return [
        ("Do the free apps stay free?", "Yes. Every tool in every app is free, with no account, no trial and no time limit."),
        ("What exactly do I buy?", "The same app with an AI assistant inside, as its own download. You pay once and keep it, and updates are free."),
        ("What are the assistants called?", f"In the apps and on the payment pages each assistant has a name: {names}."),
        ("How does the assistant run?", b.EXPERT_RUNS.replace("the expert", "the assistant")),
        ("Can it work without paying for AI?", "Yes, on a computer with 32 GB of memory or more. The assistant then runs on your own computer through the free Ollama app, with a model of about 23 GB to download once. On a computer with less memory it runs through your Ollama account or your Claude account, under their own plans and prices."),
        ("Who handles the payment?", "itch.io takes the payment and gives you the download, so we never see your card. The buy buttons open the product's own page there, in a new tab."),
        ("I already bought an app with an assistant. Do I get updates?", "Yes, free. Download it again from your payment page and install it over the old one. Your folder stays where it is."),
        ("Are these the final prices?", "They are introductory prices. If they change, people who already bought keep what they have."),
        ("Which languages?", "English, Dutch, German, Spanish, Italian and Brazilian Portuguese, and Japanese and Korean in beta."),
        ("Mac or Windows?", "Both: macOS 13 or newer, and Windows 10 or 11." + (" The free Busy Kitchen also opens in your browser." if b.KITCHEN_LIVE else "") + " The apps are not signed by Apple or Microsoft yet, so your computer asks first when you open one."),
    ]


def pricing_page(b, tools: list) -> str:
    p, q, others = price(b, "olaf"), pricing_faq(b), live(b)
    tick = lambda items: '<ul class="p-ticks">' + "".join(f"<li>{x}</li>" for x in items) + "</ul>"
    cards = "".join(f'<article class="card p-card" id="{x["folder"]}"><p class="p-app">{x["app"]}</p><h3>{x["for"]}</h3><p>{b.e(x["does"])}</p>'
                    f'<dl class="p-prices"><div><dt>Free app</dt><dd>$0</dd></div><div><dt>With AI assistant</dt><dd>{price(b, k)} once</dd></div></dl>'
                    f'{buy(b, k, "Get " + x["short"] + " with AI assistant")}'
                    + f'<a class="btn" href="{x["folder"]}/index.html#get">Download {x["short"]} free</a>'
                    + f'<p class="p-more"><a href="{b.EXPERT_PAGE[k]}">More about {x["app"]}</a></p></article>' for k in others for x in (APPS[k],))
    first = "".join(f'<li class="card"><p>{w}</p><a href="{b.EXPERT_PAGE[k]}">{s} · {price(b, k)}</a></li>'
                    for k, w, s in [("olaf", "You run a business or work freelance.", "Business")] + [(k, APPS[k]["when"], APPS[k]["short"]) for k in others])
    games = "The full Busy Street games are free until 1 March." if b.PROMO_3D else f'The full Busy Street games: {b.GAME_LIST_PRICE["tuck"]} and {b.GAME_LIST_PRICE["street3d"]}, once.'
    more = f"""
  <section class="p-sec p-tight" id="apps"><div class="wrap">
    {head_of("More paid apps", "An AI assistant for your career, your home, your rentals and your kitchen")}
    <div class="p-grid4">{cards}</div>
  </div></section>""" if others else ""
    body = f"""  <section class="p-hero p-top"><div class="wrap">
    <div class="p-head"><p class="p-eyebrow">Apps &amp; pricing</p><h1 class="p-h1s">Every Busy app is free. Add an AI assistant with a single payment.</h1>
      <p class="p-lead">Free, you do the work with good tools. With an AI assistant, the work is prepared for you, and you say yes. No subscription: you pay once and updates are free.</p></div>
    <article class="card p-feature" id="business"><div><p class="p-pill w">For small business owners and freelancers</p><h2>Busy Business</h2>
        <p>You and your AI assistant, running your business together. Your assistant plans the marketing, prepares the work and keeps the admin moving. {YES}</p></div>
      <div class="p-options">
        <div class="p-option best"><h3>With your AI assistant</h3><p class="p-price">{p} <small>once</small></p>{buy(b, "olaf", "Get Business with AI assistant")}{tick(["Everything in the free app", "Your brand on one page", "A 90-day marketing plan", "Weekly check-in", "Posts and review requests drafted for your yes", "Analytics and SEO set-up, done with you"])}<p class="p-more"><a href="business/olaf.html">See all it does</a></p></div>
        <div class="p-option"><h3>Free app</h3><p class="p-price">$0 <small>forever</small></p><a class="btn" href="business/download.html">Download Business free</a>{tick(["All 13 tools", "Marketing Studio and Brand Kit", "No account", "Files in your own folder"])}</div>
      </div>{shot("")}</article>
  </div></section>{more}
  <div class="wrap"><p class="p-note">Prices in US dollars, charged by the payment page, which handles the payment and the download. {b.INTRO_PRICES}</p></div>
  <section class="p-sec p-white" id="which"><div class="wrap">
    {head_of("Which one first?", "Start with the one that fits today")}
    <ul class="p-first">{first}</ul>
    <div class="p-grid3 p-plain">
      <div><h3>Where the assistant runs</h3><p>{RUNS} <a href="claude-key.html">How it connects</a></p></div>
      <div><h3>Where your data lives</h3><p>In a folder you choose, as plain files. Put it in a cloud drive to sync it.</p></div>
      <div><h3>You stay in charge</h3><p>You sign in yourself. {YES}</p></div>
    </div>
  </div></section>
  <section class="p-games" id="games"><div class="wrap"><div class="p-strip"><p><b>Busy Games</b> · free daily puzzles in your browser. {games}</p><a class="btn" href="games/index.html">Play free</a></div></div></section>
  {faq(b, q)}"""
    small = sorted({price(b, k) for k in others})
    each = "; ".join(f'{APPS[k]["short"]} {price(b, k)}' for k in others)
    low = f" from {b.FROM_PRICE}" if others else f" {p}"
    return page(b, tools, f"Apps and pricing: free Busy apps, AI assistant{low}",
                f"Every Busy app is free. Add an AI assistant with a single payment: Business {p}{'; ' + each if small else ''}. No subscription.",
                "pricing.html", body, "".join(paid_app_ld(b, k) for k in ["olaf"] + others) + b.faq_ld(q))


# ---------- Download ----------
def installers(b, word: str, app: str, cls: str = "", long: bool = False) -> str:
    out = ""
    for system, name, ext in (("mac", "Mac", "Mac.dmg"), ("windows", "Windows", "Windows.exe")):
        file = f"Busy-{word}-Beta-{ext}"
        size = f' data-size="{b.e(b.DOWNLOAD_SIZES[file])}"' if file in b.DOWNLOAD_SIZES else ""
        label = f"Download for {name}" if long else f'<span class="p-sr">Download {app} for </span>{name}'
        out += f'<a class="btn {cls}" href="{b.APP_RELEASE}{file}" data-download data-suite="{word.lower()}" data-os="{system}"{size}>{label}</a>'
    return out


def download_page(b, tools: list) -> str:
    side = "".join(f'<li class="card"><div><h3>{x["app"]}</h3><p>Free · with AI assistant <a href="../{b.EXPERT_PAGE[k]}">{price(b, k)} once</a></p></div><div class="p-pair">{installers(b, x["word"], x["app"])}'
                   + ('<a class="btn" href="../app/kitchen.html"><span class="p-sr">Open Busy Kitchen in your </span>Browser</a>' if k == "sal" else "") + "</div></li>"
                   for k in live(b) for x in (APPS[k],))
    body = f"""  <section class="p-hero p-top"><div class="wrap">
    <div class="p-head"><p class="p-eyebrow">Download</p><h1 class="p-h1s">Download Busy for Mac and Windows</h1>
      <p class="p-lead">Every app is free. If you bought an edition with an AI assistant, download that app from your payment page and it opens with your assistant inside.</p></div>
    <div class="p-hub">
      <article class="card p-big"><h2>Busy Business, free</h2><p class="p-lead">All thirteen tools in one app. No account, no subscription, nothing sent to us.</p>
        <div class="p-cta">{installers(b, "Business", "Busy Business", "btn-primary btn-big", long=True)}</div>
        <p class="p-sub">macOS 13 or newer, Apple chip or Intel · Windows 10 or 11, 64-bit · beta · <a href="../app/index.html">Or try the demo with a pretend business first</a></p>
        <div class="p-aside"><p><b>Want the work prepared for you?</b> Busy Business with your AI assistant is {price(b, "olaf")}, once.</p><a class="btn" href="olaf.html">See Business with your AI assistant</a></div>
        <p class="p-sub"><b>Already bought it?</b> Download it from your payment page. It has the same tools, with your assistant inside.</p></article>
      <ul class="p-side">{side}<li class="dash"><div><h3>Linux or a Chromebook?</h3><p>Use Busy Business in Chrome or Edge: unzip it and open index.html.</p></div><a class="btn" href="../downloads/busy.zip" download>Get the browser version (zip)</a></li></ul>
    </div>
  </div></section>
  <section class="p-sec p-white" id="first-open"><div class="wrap">
    {head_of("After you download", "Up and running in three steps")}
    <ol class="p-grid3 p-steps">
      <li class="card"><h3>Install it</h3><p><b>Mac:</b> open the downloaded file and drag Busy Business into Applications.</p><p><b>Windows:</b> run the downloaded file.</p></li>
      <li class="card"><h3>Open it the first time</h3><p>The beta isn’t signed by Apple or Microsoft yet, so your computer asks once.</p><p><b>Mac:</b> click Done, open System Settings → Privacy &amp; Security, scroll down and click <b>Open Anyway</b>.</p><p><b>Windows:</b> click <b>More info</b>, then <b>Run anyway</b>.</p></li>
      <li class="card"><h3>Tell it about your business</h3><p>Add your business name, and your logo if you like. Then make your first invoice, or open the Marketing Studio.</p></li>
    </ol>
  </div></section>
  <section class="p-sec" id="good-to-know"><div class="wrap">
    {head_of("Good to know", "Your files, updates and the beta")}
    <div class="p-grid3 p-plain">
      <div><h3>Your folder</h3><p>Everything is saved as plain files in Documents/Busy/Business. You can choose another folder, for example inside Google Drive, Dropbox or OneDrive, for backups and syncing. More on the <a href="../privacy.html">privacy page</a>.</p></div>
      <div><h3>Updating</h3><p>Download the new version and install it over the old one. Your business folder is separate, so nothing is lost. See <a href="../updates.html">what's new</a>.</p></div>
      <div><h3>It’s a beta</h3><p>Everything works, and your files are plain files in your own folder, so you can always take them with you. Tell us what you run into.</p></div>
    </div>
  </div></section>"""
    ld = free_app_ld(b, "Busy Business", "business", "Thirteen free tools for small businesses and freelancers.") + paid_app_ld(b, "olaf")
    return page(b, tools, "Download Busy Business for Mac and Windows · Free",
                "Download Busy Business free for Mac or Windows, or get it with your AI assistant. No account. Your files stay in your own folder.",
                "business/download.html", body, ld, image="og-business.png")
