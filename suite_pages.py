"""The pages of the four other apps (redesign, December 2026): each app's own page (Busy Growth, Home, Rentals, Kitchen)
and its paid page with the AI assistant, one template each, and the two cards that lead people on: the hand-off at the end
of the games and the calm end block of tool pages, guides, films and moment pages.

build.py calls each with `b`, its own names, like first_pages.py, whose parts and house rules these pages share. A sentence
that is the same for every app is written once, with the app's name or price filled in, so it is translated once
(i18n/<lang>.json has it with {0})."""
from first_pages import APPS, BESIDE, RUNS, YES, buy, faq, free_app_ld, head_of, installers, live, page, paid_app_ld, price

# What the paid page says that differs per app. feats and answers are lists in build.py, or here.
PAID = {
    "ivy": {"h1": "Busy Growth: your career, with an AI assistant that finds the words.",
            "lead": "Know what you’re worth, and say it well. Your assistant reads your skills, your wins and what you learned, and finds the words for a review, a raise or a job application. Every line waits for your yes.",
            "desc": "Your assistant reads your skills and wins, and finds the words for a review, a raise or a job application. Every line waits for your yes.",
            "feats": "IVY_FEATS", "feats_lead": "From your own record in Busy Growth: your skills, your wins, what you learned and the adverts you saved.",
            "care": ("Only what is true", "Your assistant never invents experience, skills, results or numbers: every line comes from your own record or from what you tell it. Where a role asks for something you have not done yet, it says so plainly. A salary range comes with its sources and is never a guarantee."),
            "free": "Nine tools: you keep the record of your wins, skills and applications, and write from it.",
            "paid": "Everything in the free app, plus an AI assistant that writes it for you, from your own record, for your yes.",
            "faq": [("Does it make things up for my CV?", "No. Every line comes from your own wins, career and learning, and your assistant says plainly where a role asks for something you have not done yet."),
                    ("Does it apply for jobs or send messages?", "In the Busy browser it can fill in an application form or a message with you, from your own records. You sign in yourself, and nothing is sent without your yes.")]},
    "juno": {"h1": "Busy Home: household papers, with an AI assistant that reads, files and replies.",
             "lead": "Get your evenings back. Your assistant reads the letter, files it and drafts the reply, and waits for your yes.",
             "desc": "Get your evenings back. Your assistant reads the letter, files it and drafts the reply, and waits for your yes.",
             "feats": "JUNO_FEATS", "feats_lead": "From your own papers, contracts and dates in Busy Home.",
             "care": ("Where the help ends", "Your assistant explains and drafts. It never gives legal, tax, financial, insurance or medical advice, and never recommends an insurer, a bank or a loan. When the stakes are high it says so and names who to ask. It never asks for passwords or PINs."),
             "free": "Eight tools: you file the papers, keep the dates and fill in the letters.",
             "paid": "Everything in the free app, plus an AI assistant that reads the letter, files it and drafts the reply, for your yes.",
             "faq": [("Does it give legal or financial advice?", "No. It explains what a letter, a contract or a policy says and drafts the reply. For advice it tells you who to ask: a legal advice desk, your insurer, a tax adviser or debt counselling."),
                     ("Does it send letters or cancel contracts?", "Only after your yes. It first shows you what will be sent, signed or cancelled. On your bank's site and the government's, you sign in and click yourself.")]},
    "wren": {"h1": "Busy Rentals: your rentals, with an AI assistant that keeps them in order.",
             "lead": "Be the landlord people hope for. Your assistant reads the tenancy, keeps the landlord's year and drafts every letter for your yes.",
             "desc": "Be the landlord people hope for. Your assistant reads the tenancy, keeps the landlord's year and drafts every letter for your yes.",
             "feats": "WREN_FEATS", "feats_lead": "From your own records in Busy Rentals and your country's rules, with the official source for each.",
             "care": ("Fair to both sides", "Your assistant never helps to refuse a tenant unlawfully, to skip a required check or to pressure someone out of their home. Letters are polite, clear and specific. It says when to ask a solicitor, an accountant or the tribunal."),
             "free": "Four tools and your country's landlord year: you keep the homes, the rent, the deposits and the costs.",
             "paid": "Everything in the free app, plus an AI assistant that reads the tenancy, prepares the checks and drafts every letter, for your yes.",
             "faq": [("Does it send letters to my tenants?", "Only after your yes. It drafts every letter, and you send it the way you always do."),
                     ("Does it give legal or tax advice?", "No. It explains what the official guidance says, with its source, and tells you when to ask a solicitor, an accountant or the tribunal."),
                     ("Which countries does it know?", "England, the Netherlands and Germany, from the same country rules as the free app. Elsewhere it keeps your records and points you to your country's official guidance.")]},
    "sal": {"h1": "Busy Kitchen: dinner tonight, with an AI assistant that cooks with what you have.",
            "lead": "Bring the world to your table. Your assistant plans the week and cooks with what is left in your fridge, and you decide.",
            "desc": "Bring the world to your table. Your assistant plans the week and cooks with what is left in your fridge, and you decide.",
            "feats": "SAL_FEATS", "feats_lead": "From Busy Kitchen's dishes and your own Recipe Box, pantry and week plan.",
            "care": ("Your health and your basket", "Your assistant gives no medical or diet advice and makes no health claims: for that, a dietitian or a doctor is the right person. A recipe it creates or adapts is marked new and not yet cooked by us. It lists the allergens and never calls a dish safe for an allergy: always check the labels of what you buy. It fills a basket and stops before checkout: you order and pay yourself."),
            "free": "All six kitchens and every tool: you pick the dish, plan the week and write the list.",
            "paid": "Everything in the free app, plus an AI assistant that cooks with what is left, plans the week and fills your basket, for your yes.",
            "faq": [("Are its own recipes tested?", "No. A recipe your assistant creates or adapts is marked as new and not yet cooked by us. Busy's house recipes are checked against written rules, and are also not yet cooked by us."),
                    ("Does it give diet or medical advice?", "No. It can leave gluten or dairy out of the ingredients, and it lists the allergens. Managing an allergy, an illness or a diet is for a dietitian or a doctor."),
                    ("Does it order the shopping?", "It can fill your supermarket basket from the shopping list in the Busy browser. You sign in, order and pay yourself, and your assistant stops before checkout.")]},
}

# What each app's own page says.
SUITE = {
    "ivy": {"title": "Busy Growth: career tools with an AI assistant",
            "h1": "Busy Growth: your skills, your wins and your next job in one place, with an AI assistant if you want one.",
            "lead": "For anyone with a review, a raise or a job change ahead. The free app keeps the record: what you learned, what you can do and what you achieved. With your AI assistant, the words are found for you, and you say yes.",
            "desc": "Free tools for your skills, wins, CV and job hunt, for Mac and Windows. Add an AI assistant that finds the words, for {0} once.",
            "tools": "GROWTH_TOOLS", "tools_h": "Nine tools that work together", "tools_lead": "A gap in your skills becomes a plan, the plan becomes a win, the win becomes a CV line and an interview story.",
            "answers": "GROWTH_ANSWERS", "app": "growth", "zip": "busy-growth.zip", "cat": "BusinessApplication", "image": "og-ivy.png",
            "alt": "The Today screen of Busy Growth: three things need your yes, each with a Yes and a Look button.", "cap": "The Today screen, with a pretend career switcher.",
            "start": [("Install it", "The free app for Mac and Windows, in beta. No account, no AI."), ("Start from LinkedIn", "Download your own data from LinkedIn and Busy fills in your jobs, education, skills and certificates in minutes."),
                      ("Your own folder", "Your library, skills, wins and CVs are saved as plain files in Documents/Busy/Growth. Move it into Google Drive or Dropbox to sync it.")]},
    "juno": {"title": "Busy Home: household papers with an AI assistant",
             "h1": "Busy Home: every paper, contract and date of your household in order, with an AI assistant if you want one.",
             "lead": "For households with a pile of post. The free app keeps the passports, the policies, the contracts and the last day to cancel. With your AI assistant, the letter is read, filed and answered for your yes.",
             "desc": "Free tools for documents, contracts, upkeep and letters, for Mac and Windows. Add an AI assistant that reads the post, for {0} once.",
             "tools": "HOME_TOOLS", "tools_h": "Eight tools that work together", "tools_lead": "A contract knows its cancellation letter, the move knows your contracts, and the Just in Case binder knows where every document is.",
             "answers": "HOME_ANSWERS", "app": "home", "zip": "busy-home.zip", "cat": "LifestyleApplication", "image": "og-juno.png",
             "alt": "The This week screen of Busy Home: three things need your yes, each with a Yes and a Look button.", "cap": "The This week screen, with a pretend household.",
             "start": [("Install it", "The free app for Mac and Windows, in beta. No account, no AI."), ("Start with your passports", "Add them with their expiry dates. Then your contracts: Busy shows the last day to cancel each one."),
                       ("Your own folder", "Your documents, scans and photos are saved as plain files in Documents/Busy/Home. Move it into Google Drive or Dropbox to share it with your partner.")]},
    "wren": {"title": "Busy Rentals: landlord admin with an AI assistant",
             "h1": "Busy Rentals: every date, deposit, payment and receipt in order, with an AI assistant if you want one.",
             "lead": "For people who let one home or a few. The free app keeps the landlord's year for England, the Netherlands and Germany. With your AI assistant, the tenancy is read and every letter is drafted for your yes.",
             "desc": "Free landlord app for dates, deposits, rent and receipts, for Mac and Windows. Add an AI assistant that drafts every letter, for {0} once.",
             "tools": "RENTALS_TOOLS", "tools_h": "Four tools that work together", "tools_lead": "This month shows at most three things to do. The landlord's year shows every date.",
             "answers": "RENTALS_ANSWERS", "more": "RENTALS_MORE_FAQ", "app": "rentals", "zip": "busy-rentals.zip", "cat": "BusinessApplication", "image": "og-wren.png",
             "alt": "The This month screen of Busy Rentals: three things to do, each with a button that opens it.", "cap": "The This month screen, with a pretend landlord.",
             "start": [("Install it", "The free app for Mac and Windows, in beta. No account, no AI."), ("Add the home you let", "Its address and its country: Busy loads that country's duties."),
                       ("Record what is done", "The last gas check or energy label, the rent, the deposit: Busy keeps every next date.")]},
    "sal": {"title": "Busy Kitchen: home cooking with an AI assistant",
            "h1": "Busy Kitchen: home cooking from six kitchens, matched to your fridge, with an AI assistant if you want one.",
            "lead": "For home cooks who want dinner from what is in the fridge. The free app finds the dish, plans the week and writes the shopping list. With your AI assistant, the week is prepared for you, and you decide.",
            "desc": "Free recipes from six kitchens, matched to your fridge, in your browser or as an app. Add an AI assistant that plans the week, for {0} once.",
            "tools": "KITCHEN_TOOLS", "tools_h": "What's in your fridge, and what's for dinner", "tools_lead": "Type what you have in any of the eight languages: aardappelen, Kartoffeln, patatas or potatoes all find the same dishes.",
            "answers": "KITCHEN_ANSWERS", "more": "KITCHEN_MORE_FAQ", "app": "kitchen", "zip": "busy-kitchen.zip", "cat": "LifestyleApplication", "image": "og-kitchen.png",
            "start": [("Install it", "The free app for Mac and Windows, in beta. No account, no AI."), ("Tell it what you have", "Type what is in your fridge, in your own language, and see what you can cook tonight."),
                      ("Your own folder", "Choose a folder for your recipes, week plan, shopping list and pantry. In a synced folder, the list reaches your phone.")]},
}

# The end block of a page about one job: the line that fits it, by the app's folder.
END_LINES = {"business": "Busy Business with your AI assistant drafts the reminder, the post and the project update.",
             "home": "Busy Home with your AI assistant reads the letter and drafts the reply.",
             "rentals": "Busy Rentals with your AI assistant keeps the landlord's year and drafts every letter.",
             "growth": "Busy Growth with your AI assistant finds the words for your review, your raise and your next job.",
             "kitchen": "Busy Kitchen with your AI assistant plans the week and cooks with what is left in your fridge."}
KEY_OF = {"business": "olaf", **{x["folder"]: k for k, x in APPS.items()}}
KEY_FOLDER = {k: f for f, k in KEY_OF.items()}
TILES = {"olaf": ("Business", "Marketing, brand and admin, prepared for your yes"), "wren": ("Rentals", "Tenancies, dates and letters"), "ivy": ("Growth", "Reviews, CVs and job applications"),
         "juno": ("Home", "Letters and household papers"), "sal": ("Kitchen", "Dinner from what is in your fridge")}


# ---------- parts ----------
def get_label(key: str) -> str:
    return f'Get {APPS[key]["app"]} with your AI assistant'


def cards(b, rows, n: int = 3) -> str:
    return f'<div class="p-grid{n}">' + "".join(f'<article class="card p-pad"><h3>{b.e(h)}</h3><p>{b.e(t)}</p></article>' for h, t in rows) + "</div>"


def shot(b, key: str) -> str:
    """The app's real first screen, with the demo's pretend people; Busy Kitchen shows a picture of one of its kitchens."""
    s = SUITE[key]
    if "cap" not in s:
        pic = b.KITCHEN["kitchens"][3]["pictures"][0] if len(b.KITCHEN["kitchens"]) > 3 else {"id": "", "title": ""}
        return (f'<figure class="p-shot"><div class="p-frame">{b.kitchen_img(pic["id"], pic["title"], "../", "(max-width: 700px) calc(100vw - 40px), 620px", lazy=False)}</div>'
                "<figcaption>Pictures made with AI, to show each kitchen's places and customs.</figcaption></figure>")
    at = f'../assets/shots/busy-{s["app"]}-today'
    return (f'<figure class="p-shot"><div class="p-frame"><picture><source media="(max-width: 700px)" srcset="{at}-phone.webp" type="image/webp" width="860" height="784">'
            f'<source srcset="{at}.webp" type="image/webp"><img src="{at}.jpg" width="1600" height="832" fetchpriority="high" alt="{b.e(s["alt"])}"></picture></div>'
            f'<figcaption>{b.e(s["cap"])}</figcaption></figure>')


def options(b, key: str, own: bool = False) -> str:
    """Free, or with the AI assistant: two cards, each with its price and its button. own: on the app's own page."""
    d, p, app = PAID[key], price(b, key), APPS[key]["app"]
    more = f'<p class="p-more"><a href="{b.EXPERT_PAGE[key].split("/")[1]}">See all it does</a></p>' if own else ""
    return f"""<div class="p-options p-two">
      <div class="p-option"><h3>Free app</h3><p class="p-price">$0 <small>forever</small></p><p>{b.e(d["free"])}</p><a class="btn" href="{"" if own else "index.html"}#get">Download free</a></div>
      <div class="p-option best"><h3>With your AI assistant</h3><p class="p-price">{p} <small>once</small></p><p>{b.e(d["paid"])}</p>{buy(b, key, get_label(key))}{more}</div></div>
    <p class="p-note">Run a business as well? <a href="../business/olaf.html">Busy Business gives you an AI assistant for your marketing, brand and admin. {price(b, "olaf")} once.</a></p>"""


def charge() -> str:
    """The dark band: the assistant prepares, the person decides."""
    a, c, d = BESIDE
    return ('<section class="p-sec p-ink" id="in-charge"><div class="wrap"><div class="p-head left"><p class="p-eyebrow">You stay in charge</p><h2>Your assistant prepares. You decide.</h2></div><div class="p-grid3">'
            + "".join(f'<article class="p-inkcard"><h3>{h}</h3><p>{t}</p></article>' for h, t in (a, ("You sign in yourself", c[1]), d)) + "</div></div></section>")


def film(b, key: str) -> str:
    """The app's 3.0 film: the assistant at work in the Busy browser. Our own file; nothing loads until play."""
    name = b.FILM_3_OF[APPS[key]["folder"]]
    if name not in b.FILMS:
        return ""
    return f"""
  <section class="p-sec p-white" id="film"><div class="wrap">
    {head_of("See it work", "Your assistant in the Busy browser")}
    <figure class="film p-film"><video controls playsinline preload="none" poster="../assets/films/{name}.jpg" src="../assets/films/{name}.mp4" aria-label="{b.e(b.FILMS[name][0])}"></video>
      <figcaption><span>{b.film_seconds(name)} seconds.</span> <span>{b.e(b.FILM_NOTE)}</span> <a href="../films/{name}.html">The film on its own page</a></figcaption></figure>
  </div></section>"""


# ---------- the paid page ----------
def paid_faq(b, key: str) -> list:
    return [("Is my AI assistant a person?", "No, it is an AI. It explains its reasoning in plain words, checks its writing, and never invents facts, reviews or numbers. You approve everything before it goes out."),
            *PAID[key]["faq"],
            ("What does it cost?", f"{price(b, key)}, once: an introductory price, in US dollars. Updates are free and there is no subscription. itch.io takes the payment and gives you the download, so we never see your card."),
            ("Can it work without paying for AI?", "Yes, on a computer with 32 GB of memory or more. It then runs on your own computer through the free Ollama app, with a model of about 23 GB to download once, and what it reads stays there. On Windows this is part of the beta."),
            ("Where is my data?", "In your own folder on your computer. What your assistant needs for a job goes only to the AI you chose: on your own computer nothing leaves it, and through your Ollama or Claude account it goes there, under your own account. Nothing goes to us."),
            ("Is the assistant in the free download?", "No. The free app has every tool and no AI. When you buy the paid edition you get its own download, with all the tools included."),
            ("Which computers does it work on?", "Mac (macOS 13 or newer) and Windows 10 or 11, 64-bit.")]


def paid_page(b, key: str, tools: list) -> str:
    d, x, job, p, q = PAID[key], APPS[key], b.ONE_JOB[key], price(b, key), paid_faq(b, key)
    name = f'{x["app"]} with your AI assistant · {p} once'
    get = buy(b, key, get_label(key), "btn-primary btn-big")
    body = f"""  <section class="p-hero"><div class="wrap p-split p-paid">
    <div>
      <nav class="p-crumbs" aria-label="Breadcrumb"><a href="../pricing.html">Apps &amp; pricing</a> <span aria-hidden="true">›</span> <a href="index.html">{x["app"]}</a></nav>
      <p class="p-pill">{name}</p>
      <h1 class="p-h1s">{b.e(d["h1"])}</h1>
      <p class="p-lead">{b.e(d["lead"])}</p>
      <div class="p-cta">{get}<a class="btn btn-big" href="index.html#get">Download the free app</a></div>
      <p class="p-sub">{b.CLAUDE_LINE} <a href="../claude-key.html">How it connects</a></p>
      <p class="p-sub">In the app and on the payment page your assistant is called {b.PRODUCTS[key]["who"]}.</p>
    </div>
    <article class="card p-onejob" id="one-job"><p class="p-eyebrow">One job, done</p>
      <div class="p-hand"><p class="p-who">You hand over</p><h2>{b.e(job["give_h"])}</h2>{"".join(f"<p>{b.e(t)}</p>" for t in job["give"])}</div>
      <div class="p-hand"><p class="p-who y">Your assistant hands back</p><h2>{b.e(job["back_h"])}</h2><ul class="p-list">{"".join(f"<li>{b.e(t)}</li>" for t in job["back"])}</ul></div>
      <p class="p-yes"><b>Waiting for your yes</b> <span>{b.e(job["yes"])}</span></p>
      <p class="p-sub">{b.e(job["pretend"])}</p></article>
  </div></section>
  {charge()}
  <section class="p-sec" id="does"><div class="wrap">
    {head_of(x["app"], "What your assistant does", b.e(d["feats_lead"]))}
    {cards(b, [(h, t) for _, h, t in getattr(b, d["feats"])], 4)}
  </div></section>{film(b, key)}
  <section class="p-sec" id="good-to-know"><div class="wrap">
    {head_of("Good to know", "What you can count on")}
    <div class="p-grid2"><article class="card p-pad"><h3>{b.e(d["care"][0])}</h3><p>{b.e(d["care"][1])}</p></article>
      <article class="card p-pad"><h3>Where the assistant runs</h3><p>{RUNS} <a href="../claude-key.html">How it connects</a></p><p>{YES}</p></article></div>
  </div></section>
  <section class="p-sec p-white" id="compare"><div class="wrap">
    {head_of("Free or with your AI assistant", f'Two ways to use {x["app"]}')}
    <div id="get">{options(b, key)}</div>
  </div></section>
  {faq(b, q)}"""
    return page(b, tools, name, d["desc"], b.EXPERT_PAGE[key], body, paid_app_ld(b, key) + b.faq_ld(q), image=SUITE[key]["image"])


# ---------- the app's own page ----------
def suite_faq(b, key: str) -> list:
    """The app's short answers, with the price and the AI question in today's words."""
    s, app = SUITE[key], APPS[key]["app"]
    now = {"What does it cost?": f"The app is free, with no account and no subscription. {app} with your AI assistant is {price(b, key)}, once, and updates are free.",
           "Is there AI in the free version?": "No. The free app has no AI and sends nothing about you anywhere. Only the paid edition uses AI: on your own computer, through your Ollama account or through your Claude account.",
           "Which languages?": "English, Dutch, German, Spanish, Italian and Brazilian Portuguese, and Japanese and Korean in beta."}
    out, seen = [], set()
    for q, a in getattr(b, s["answers"]) + getattr(b, s.get("more", ""), []):
        if q not in seen and q not in ("Can the expert work without paying for AI?", "Is it safe to let the expert click?", "What is groundwork?"):
            seen.add(q)
            out.append((q, a if q == "Which languages?" and "Juno" not in a else now.get(q, a)))
    return out + [b.FAQ_3[2]]


def extra(b, key: str) -> str:
    """The part only this app has."""
    if key == "wren":
        mark = lambda ch, opt: (' <span class="chip chip-grey">Changing</span>' if ch else "") + (' <span class="chip chip-grey">Applies to some homes</span>' if opt else "")
        rows = "".join(f'<article class="card p-pad"><h3><span aria-hidden="true">{flag}</span> <span>{b.e(name)}</span></h3><ul class="p-list">'
                       + "".join(f'<li>{b.e(t)}{mark(ch, opt)} ' + " ".join(f'<a class="out" href="{b.e(u)}" target="_blank" rel="noopener">Official page ↗</a>' for u in links) + "</li>" for t, links, ch, opt in b.rentals_facts(name, facts))
                       + "</ul></article>" for flag, name, facts in b.RENTALS_COUNTRIES)
        return f"""
  <section class="p-sec" id="countries"><div class="wrap">
    {head_of("England, the Netherlands and Germany", "Your country's landlord year, built in", "A few of the dates Busy keeps for you. Every duty in the app links its official page and shows when Busy last checked it. Rules marked as changing are checked again before each release.")}
    <div class="p-grid3">{rows}</div><p class="p-note">{b.rentals_checked_line()}</p>
  </div></section>"""
    if key == "ivy":
        return f"""
  <section class="p-sec" id="linkedin"><div class="wrap">
    {head_of("Works with LinkedIn, the honest way", "Your LinkedIn in, and back out", "LinkedIn lets every member download their own data. Busy reads that file on your computer and fills in your career, skills, certificates and, if you like, your connections. Then the CV Builder gives your profile back: headline, About and every job as text to paste, within LinkedIn's limits, with a checklist of what recruiters look for. No password, no extension, nothing sent anywhere.")}
  </div></section>"""
    if key == "juno":
        rows = "".join(f'<article class="card p-pad"><h3><a href="{b.HOME_NEW_LINKS[n]}">{b.e(n)}</a></h3><p>{b.e(t)}</p></article>' for _, n, t, _ in b.HOME_NEW)
        return f"""
  <section class="p-sec" id="new"><div class="wrap">
    {head_of("Free, like the rest", "For a household of any size")}
    <div class="p-grid3">{rows}</div>
  </div></section>"""
    ks, count = b.KITCHEN["kitchens"], {}
    for x in b.KITCHEN["dishes"]:
        count[x["k"]] = count.get(x["k"], 0) + 1
    tiles = "".join(f'<a class="card kitchen-tile" href="{b.KS.PAGES[k["id"]]}.html">{b.kitchen_img(k["pictures"][0]["id"], k["pictures"][0]["title"], "../", "(max-width: 580px) 50vw, 400px")}'
                    f'<span class="txt"><b>{k["flag"]} {b.e(k["name"])}</b><span>{b.e(k["line"])}</span><small>{count[k["id"]]} dishes</small></span></a>' for k in ks if k["pictures"])
    links = "".join(f'<li><a href="{h}">{b.e(n)}</a></li>' for h, n in b.KS.links())
    return f"""
  <section class="p-sec" id="kitchens"><div class="wrap">
    {head_of("Six languages, six kitchens", "The dishes each language grew up with", f"At home and on its feast days: {b.KITCHEN_DISHES} dishes in all.")}
    <div class="kitchen-tiles">{tiles}</div>
    <p class="p-note">Pictures made with AI, to show each kitchen's places and customs.</p>
    <ul class="p-chips mid">{links}</ul>
  </div></section>
  <section class="p-sec p-white" id="recipes"><div class="wrap">
    {head_of("Checked by rules", "A recipe for every dish, not yet cooked by us", "Busy wrote every recipe in its own words, the way the dish is made at home in its region, and checked each one against written rules: the amounts, the oven, the EU's 14 allergens and how to know meat is cooked through. For a ham, a cheese or a café drink there is a short note on how to enjoy it instead. Nobody at Busy has cooked them all yet, and each recipe says so.")}
    <p class="p-note">Cooked one? <a class="out" href="{b.KITCHEN_FEEDBACK}" target="_blank" rel="noopener">Tell us how it went, in the comments</a></p>
  </div></section>"""


def suite_page(b, key: str, tools: list) -> str:
    s, x, p, q = SUITE[key], APPS[key], price(b, key), suite_faq(b, key)
    paid = b.EXPERT_PAGE[key].split("/")[1]
    ids = [t["id"] for t in b.suite_tools(x["folder"])] if key != "sal" else []
    rows = "".join(f'<article class="card p-pad"><h3>{f"<a href={chr(34)}{ids[i]}.html{chr(34)}>{b.e(n)}</a>" if i < len(ids) else b.e(n)}</h3><p>{b.e(t)}</p></article>'
                   for i, (_, n, t) in enumerate(getattr(b, s["tools"]) + (b.KITCHEN_EXTRAS if key == "sal" else [])))
    new = b.NEW3[x["folder"]]
    demo = f'../app/{s["app"]}.html'
    second = f'<a class="btn btn-big" href="{demo}">Open free in your browser</a>' if key == "sal" else '<a class="btn btn-big" href="#get">Download the free app</a>'
    third = '<a href="#get">Or download the free app</a>' if key == "sal" else f'<a href="{demo}">Try the demo in your browser</a>'
    word = x["word"]
    body = f"""  <section class="p-hero"><div class="wrap p-split">
    <div>
      <p class="p-pill"><span>{x["app"]}</span> · <span>Mac and Windows</span> · <span>beta</span></p>
      <h1 class="p-h1s">{b.e(s["h1"])}</h1>
      <p class="p-lead">{b.e(s["lead"])}</p>
      <div class="p-cta"><a class="btn btn-primary btn-big" href="{paid}"><span>{get_label(key)} · {p} once</span></a>{second}</div>
      <p class="p-sub">No account · No subscription · Your files stay in your own folder · {third}</p>
    </div>
    {shot(b, key)}
  </div></section>
  <section class="p-sec p-white" id="tools"><div class="wrap">
    {head_of("What's inside", b.e(s["tools_h"]), b.e(s["tools_lead"]))}
    <div class="p-grid3">{rows}<article class="card p-pad"><h3>The Busy browser</h3><p>{b.e(new["browser"])}</p></article><article class="card p-pad"><h3>Groundwork</h3><p>{b.e(new["groundwork"])}</p></article></div>
  </div></section>{extra(b, key)}
  <section class="p-sec p-white" id="{key}"><div class="wrap">
    {head_of("Free or with your AI assistant", f'Two ways to use {x["app"]}')}
    {options(b, key, own=True)}
  </div></section>
  <section class="p-sec" id="get"><div class="wrap">
    {head_of("Download", f'Get {x["app"]}, free', "The whole set, for Mac and Windows. No account, no subscription, nothing sent to us.")}
    <div class="p-cta mid">{installers(b, word, x["app"], "btn-big", long=True)}</div>
    <p class="p-note">Free · Beta · Mac: macOS 13 or newer, Apple chip or Intel · Windows 10 or 11, 64-bit</p>
    <ol class="p-grid3 p-steps">{"".join(f'<li class="card"><h3>{b.e(h)}</h3><p>{b.e(t)}</p></li>' for h, t in s["start"])}</ol>
    <div class="p-open"><h3>Opening it the first time</h3><p>The beta isn’t signed by Apple or Microsoft yet, so your computer asks once.</p>
      <p><b>Mac:</b> click Done, open System Settings → Privacy &amp; Security, scroll down and click <b>Open Anyway</b>.</p><p><b>Windows:</b> click <b>More info</b>, then <b>Run anyway</b>.</p>
      <p>Can’t install apps? <a href="../downloads/{s["zip"]}" download>Use the browser version (zip)</a> in Chrome or Edge.</p></div>
  </div></section>
  {faq(b, q)}"""
    desc = s["desc"].replace("{0}", p)
    return page(b, tools, s["title"], desc, f'{x["folder"]}/index.html', body, free_app_ld(b, x["app"], x["folder"], desc, s["cat"]) + paid_app_ld(b, key) + b.faq_ld(q), image=s["image"])


# ---------- the cards that lead on ----------
def handoff(b, prefix: str) -> str:
    """The one card at the end of every games page, after the game: what else Busy makes. Never during play, no pop-up."""
    tiles = "".join(f'<li><a href="{prefix}{b.EXPERT_PAGE[k]}"><b>{TILES[k][0]} · {price(b, k)} once</b> <span>{TILES[k][1]}</span></a></li>' for k in ["olaf"] + live(b))
    return f"""<section class="end-card hand-off" id="more-from-busy"><div>
      <p class="end-eyebrow">From the makers of Busy Games</p><h2>Busy also makes apps that do the boring part of work and life.</h2>
      <p>Every app is free. With an AI assistant, the work is prepared for you, and you say yes. Busy Business is for small business owners: you and your AI assistant run the business together, and you stay in charge.</p>
      <p class="end-buttons"><a class="btn btn-primary" href="{prefix}business/index.html">See Busy Business</a><a class="btn" href="{prefix}pricing.html">See all apps and prices</a></p></div>
    <ul class="end-tiles">{tiles}</ul></section>"""


def end_block(b, folder: str, prefix: str = "../") -> str:
    """Near the end of a page about one job: the paid edition of the matching app, in two sentences and one button."""
    key = KEY_OF[folder]
    app = b.PRODUCTS[key]["suite"]
    return f"""  <section class="wrap end-wrap"><div class="end-card one"><div><h2>Want this done for you?</h2><p>{b.e(END_LINES[folder])} {YES}</p><p class="end-small">{b.CLAUDE_LINE}</p></div>
    <a class="btn" href="{prefix}{b.EXPERT_PAGE[key]}">{app} with your AI assistant · {price(b, key)} once</a></div></section>"""
