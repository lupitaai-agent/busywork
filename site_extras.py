"""The website's consent banner for Google Analytics (through Google Tag Manager), its privacy text, and one product card
per page for the paid edition that fits it.

Owner, 30 November 2026: "add the product cards and build GA4, push it to github so it is live". Google Analytics runs
on the website's pages only, never under app/ (the tools, the demo, the downloads and the desktop apps never track: the
privacy page promises "no analytics inside the tools"). It sets cookies, so it loads only after the visitor says yes;
"No thanks" loads nothing. The choice is kept in the browser (localStorage "busy.consent") and can be changed with
"Cookie settings" in every page's footer. The Cloudflare counter (site_counter in build.py) needs no consent and keeps
counting everyone. The loading and the click events (downloads, itch.io, opening an app, film plays) are in
website/assets/site.js; the container id comes from GTM_ID in build.py.

Words: T (the banner, the privacy section, the cards) in six languages; build.py adds them to i18n/data/<lang>.json."""
import json
import re
from pathlib import Path

LANGS = ["nl", "de", "es", "it", "pt-br"]


def tr(en, nl, de, es, it, pt):
    return {"en": en, "nl": nl, "de": de, "es": es, "it": it, "pt-br": pt}


T = {
    "c_title": tr("May we count visits with cookies?", "Mogen we bezoeken tellen met cookies?", "Dürfen wir Besuche mit Cookies zählen?",
                  "¿Podemos contar las visitas con cookies?", "Possiamo contare le visite con i cookie?", "Podemos contar as visitas com cookies?"),
    "c_text": tr("With your yes, Google Analytics shows us which pages help people. It sets cookies. Say no, and it sets no cookies and keeps nothing that knows you. The tools never track you.",
                 "Met jouw ja laat Google Analytics ons zien welke pagina's mensen helpen. Het zet cookies. Zeg je nee, dan zet het geen cookies en bewaart het niets dat jou herkent. De tools volgen je nooit.",
                 "Mit deinem Ja zeigt uns Google Analytics, welche Seiten Menschen helfen. Es setzt Cookies. Sagst du nein, setzt es keine Cookies und speichert nichts, das dich erkennt. Die Tools verfolgen dich nie.",
                 "Con tu sí, Google Analytics nos muestra qué páginas ayudan a la gente. Usa cookies. Si dices que no, no usa cookies ni guarda nada que te reconozca. Las herramientas nunca te rastrean.",
                 "Con il tuo sì, Google Analytics ci mostra quali pagine aiutano le persone. Usa i cookie. Se dici di no, non usa cookie e non conserva nulla che ti riconosca. Gli strumenti non ti tracciano mai.",
                 "Com o seu sim, o Google Analytics mostra quais páginas ajudam as pessoas. Ele usa cookies. Se você disser não, ele não usa cookies nem guarda nada que reconheça você. As ferramentas nunca rastreiam você."),
    "c_yes": tr("Yes, that's fine", "Ja, prima", "Ja, gern", "Sí, de acuerdo", "Sì, va bene", "Sim, tudo bem"),
    "c_no": tr("No thanks", "Nee, dank je", "Nein, danke", "No, gracias", "No, grazie", "Não, obrigado"),
    "c_more": tr("How we use it", "Hoe we het gebruiken", "Wie wir es nutzen", "Cómo lo usamos", "Come lo usiamo", "Como usamos"),
    "c_settings": tr("Cookie settings", "Cookie-instellingen", "Cookie-Einstellungen", "Ajustes de cookies", "Impostazioni dei cookie", "Configurações de cookies"),
    "p_h": tr("Google Analytics", "Google Analytics", "Google Analytics", "Google Analytics", "Google Analytics", "Google Analytics"),
    "p_text": tr("If you agree, the website's pages use Google Analytics, through Google Tag Manager, to see which pages are visited and which buttons are clicked, such as a download, a link to itch.io or a film. It sets cookies, and Google processes the data for us. Google Tag Manager is on every page, but until you agree it is told to set no cookies and to keep nothing that recognises you: Google then only learns, without any ID, that a page was opened. If you say no, it stays that way. Change your choice any time with Cookie settings at the bottom of every page. It never runs inside the tools.",
                 "Als je akkoord gaat, gebruiken de pagina's van de website Google Analytics, via Google Tag Manager, om te zien welke pagina's bezocht worden en op welke knoppen geklikt wordt, zoals een download, een link naar itch.io of een film. Het zet cookies, en Google verwerkt de gegevens voor ons. Google Tag Manager staat op elke pagina, maar tot je akkoord gaat, krijgt het de opdracht geen cookies te zetten en niets te bewaren dat jou herkent: Google hoort dan alleen, zonder ID, dat er een pagina geopend is. Zeg je nee, dan blijft dat zo. Je kunt je keuze altijd veranderen met Cookie-instellingen onderaan elke pagina. Het draait nooit in de tools.",
                 "Wenn du zustimmst, nutzen die Seiten der Website Google Analytics über den Google Tag Manager, um zu sehen, welche Seiten besucht und welche Knöpfe geklickt werden, etwa ein Download, ein Link zu itch.io oder ein Film. Es setzt Cookies, und Google verarbeitet die Daten für uns. Der Google Tag Manager ist auf jeder Seite, aber bis du zustimmst, ist er angewiesen, keine Cookies zu setzen und nichts zu speichern, das dich erkennt: Google erfährt dann nur, ohne jede ID, dass eine Seite geöffnet wurde. Sagst du nein, bleibt es dabei. Du kannst deine Wahl jederzeit mit Cookie-Einstellungen unten auf jeder Seite ändern. In den Tools läuft es nie.",
                 "Si aceptas, las páginas del sitio web usan Google Analytics, a través de Google Tag Manager, para ver qué páginas se visitan y qué botones se pulsan, como una descarga, un enlace a itch.io o un vídeo. Usa cookies, y Google trata los datos por nosotros. Google Tag Manager está en cada página, pero hasta que aceptes tiene la orden de no usar cookies ni guardar nada que te reconozca: Google solo sabe entonces, sin ningún identificador, que se abrió una página. Si dices que no, sigue así. Puedes cambiar tu elección cuando quieras con Ajustes de cookies, al pie de cada página. Nunca funciona dentro de las herramientas.",
                 "Se accetti, le pagine del sito usano Google Analytics, tramite Google Tag Manager, per vedere quali pagine vengono visitate e quali pulsanti vengono cliccati, come un download, un link a itch.io o un video. Usa i cookie, e Google tratta i dati per nostro conto. Google Tag Manager è su ogni pagina, ma finché non accetti ha l'ordine di non usare cookie e di non conservare nulla che ti riconosca: Google sa solo, senza alcun identificativo, che è stata aperta una pagina. Se dici di no, resta così. Puoi cambiare la tua scelta quando vuoi con Impostazioni dei cookie in fondo a ogni pagina. Non funziona mai dentro gli strumenti.",
                 "Se você concordar, as páginas do site usam o Google Analytics, por meio do Google Tag Manager, para ver quais páginas são visitadas e em quais botões se clica, como um download, um link para o itch.io ou um vídeo. Ele usa cookies, e o Google trata os dados para nós. O Google Tag Manager está em todas as páginas, mas até você concordar ele tem a ordem de não usar cookies nem guardar nada que reconheça você: o Google só fica sabendo, sem nenhum identificador, que uma página foi aberta. Se você disser não, continua assim. Você pode mudar sua escolha quando quiser em Configurações de cookies, no fim de cada página. Ele nunca funciona dentro das ferramentas."),
    "get": tr("Get it on itch.io", "Koop het op itch.io", "Auf itch.io holen", "Consíguelo en itch.io", "Prendilo su itch.io", "Compre no itch.io"),
    "more": tr("Read more", "Lees meer", "Mehr lesen", "Leer más", "Scopri di più", "Saiba mais"),
    "promo_line": tr("Free until 1 March, to celebrate Meshy's Z-Axis Awards and AI creators around the world.",
                     "Gratis tot 1 maart, om de Z-Axis Awards van Meshy en AI-makers over de hele wereld te vieren.",
                     "Kostenlos bis 1. März, zur Feier von Meshys Z-Axis Awards und KI-Kreativen auf der ganzen Welt.",
                     "Gratis hasta el 1 de marzo, para celebrar los Z-Axis Awards de Meshy y a los creadores con IA de todo el mundo.",
                     "Gratis fino al 1° marzo, per celebrare gli Z-Axis Awards di Meshy e chi crea con l'IA in tutto il mondo.",
                     "Grátis até 1º de março, para celebrar os Z-Axis Awards da Meshy e quem cria com IA no mundo todo."),
    "promo_get": tr("Get it · free until 1 March", "Koop het · gratis tot 1 maart", "Holen · kostenlos bis 1. März", "Consíguelo · gratis hasta el 1 de marzo", "Prendilo · gratis fino al 1° marzo", "Pegue · grátis até 1º de março"),
    "promo_itch": tr("itch.io · free until 1 March", "itch.io · gratis tot 1 maart", "itch.io · kostenlos bis 1. März", "itch.io · gratis hasta el 1 de marzo", "itch.io · gratis fino al 1° marzo", "itch.io · grátis até 1º de março"),
    "promo_dot": tr("· free until 1 March", "· gratis tot 1 maart", "· kostenlos bis 1. März", "· gratis hasta el 1 de marzo", "· gratis fino al 1° marzo", "· grátis até 1º de março"),
    "promo_foot": tr("Busy Street 3D · free until 1 March", "Busy Street 3D · gratis tot 1 maart", "Busy Street 3D · kostenlos bis 1. März", "Busy Street 3D · gratis hasta el 1 de marzo", "Busy Street 3D · gratis fino al 1° marzo", "Busy Street 3D · grátis até 1º de março"),
    "promo_foot2": tr("Busy Street 3D · free until 1 March ↗", "Busy Street 3D · gratis tot 1 maart ↗", "Busy Street 3D · kostenlos bis 1. März ↗", "Busy Street 3D · gratis hasta el 1 de marzo ↗", "Busy Street 3D · gratis fino al 1° marzo ↗", "Busy Street 3D · grátis até 1º de março ↗"),
    "promo_mac": tr("Busy Street 3D for Mac · free until 1 March", "Busy Street 3D voor Mac · gratis tot 1 maart", "Busy Street 3D für Mac · kostenlos bis 1. März", "Busy Street 3D para Mac · gratis hasta el 1 de marzo", "Busy Street 3D per Mac · gratis fino al 1° marzo", "Busy Street 3D para Mac · grátis até 1º de março"),
    "promo_faq": tr("Busy Games is free: every puzzle and every level, in your browser or in the free app for Mac and Windows, with no account. The full Busy Street: Tuck's Errand and Busy Street 3D for Mac are both free on itch.io until 1 March 2027; after that they cost $1.99 and $3.99 once.",
                    "Busy Games is gratis: elke puzzel en elk level, in je browser of in de gratis app voor Mac en Windows, zonder account. De volledige Busy Street: Tuck's Errand en Busy Street 3D voor Mac zijn allebei gratis op itch.io tot 1 maart 2027; daarna kosten ze $1.99 en $3.99 eenmalig.",
                    "Busy Games ist kostenlos: jedes Rätsel und jedes Level, im Browser oder in der kostenlosen App für Mac und Windows, ohne Konto. Das vollständige Busy Street: Tuck's Errand und Busy Street 3D für Mac sind beide bis 1. März 2027 auf itch.io kostenlos; danach kosten sie einmalig $1.99 und $3.99.",
                    "Busy Games es gratis: todos los puzles y todos los niveles, en tu navegador o en la app gratuita para Mac y Windows, sin cuenta. La edición completa de Busy Street: Tuck's Errand y Busy Street 3D para Mac son gratis en itch.io hasta el 1 de marzo de 2027; después cuestan $1.99 y $3.99, una sola vez.",
                    "Busy Games è gratis: ogni rompicapo e ogni livello, nel browser o nell’app gratuita per Mac e Windows, senza account. La versione completa di Busy Street: Tuck's Errand e Busy Street 3D per Mac sono entrambi gratis su itch.io fino al 1° marzo 2027; poi costano $1.99 e $3.99 una tantum.",
                    "O Busy Games é grátis: todos os quebra-cabeças e todos os níveis, no navegador ou no app grátis para Mac e Windows, sem conta. A edição completa de Busy Street: Tuck's Errand e Busy Street 3D para Mac são grátis no itch.io até 1º de março de 2027; depois custam $1.99 e $3.99, uma única vez."),
    # the full Tuck's Errand is in the same sale (owner, 1 December 2026; build.py PROMO_3D turns both on and off)
    "promo_2d_line": tr("The full game is free until 1 March, to celebrate Meshy's Z-Axis Awards and AI creators around the world.",
                        "Het hele spel is gratis tot 1 maart, om de Z-Axis Awards van Meshy en AI-makers over de hele wereld te vieren.",
                        "Das ganze Spiel ist bis 1. März kostenlos, zur Feier von Meshys Z-Axis Awards und KI-Kreativen auf der ganzen Welt.",
                        "El juego completo es gratis hasta el 1 de marzo, para celebrar los Z-Axis Awards de Meshy y a los creadores con IA de todo el mundo.",
                        "Il gioco completo è gratis fino al 1° marzo, per celebrare gli Z-Axis Awards di Meshy e chi crea con l'IA in tutto il mondo.",
                        "O jogo completo é grátis até 1º de março, para celebrar os Z-Axis Awards da Meshy e quem cria com IA no mundo todo."),
    "promo_both_line": tr("Both Busy Street games are free until 1 March, to celebrate Meshy's Z-Axis Awards and AI creators around the world.",
                          "Beide Busy Street-spellen zijn gratis tot 1 maart, om de Z-Axis Awards van Meshy en AI-makers over de hele wereld te vieren.",
                          "Beide Busy-Street-Spiele sind bis 1. März kostenlos, zur Feier von Meshys Z-Axis Awards und KI-Kreativen auf der ganzen Welt.",
                          "Los dos juegos de Busy Street son gratis hasta el 1 de marzo, para celebrar los Z-Axis Awards de Meshy y a los creadores con IA de todo el mundo.",
                          "Tutti e due i giochi di Busy Street sono gratis fino al 1° marzo, per celebrare gli Z-Axis Awards di Meshy e chi crea con l'IA in tutto il mondo.",
                          "Os dois jogos de Busy Street são grátis até 1º de março, para celebrar os Z-Axis Awards da Meshy e quem cria com IA no mundo todo."),
    "promo_2d_get": tr("The full game · free until 1 March", "Het hele spel · gratis tot 1 maart", "Das ganze Spiel · kostenlos bis 1. März", "El juego completo · gratis hasta el 1 de marzo", "Il gioco completo · gratis fino al 1° marzo", "O jogo completo · grátis até 1º de março"),
    "promo_2d_foot": tr("Tuck's Errand, the full game · free until 1 March ↗", "Tuck's Errand, het hele spel · gratis tot 1 maart ↗", "Tuck's Errand, das ganze Spiel · kostenlos bis 1. März ↗", "Tuck's Errand, el juego completo · gratis hasta el 1 de marzo ↗", "Tuck's Errand, il gioco completo · gratis fino al 1° marzo ↗", "Tuck's Errand, o jogo completo · grátis até 1º de março ↗"),
    "promo_2d_name": tr("Busy Street: Tuck's Errand · free until 1 March", "Busy Street: Tuck's Errand · gratis tot 1 maart", "Busy Street: Tuck's Errand · kostenlos bis 1. März", "Busy Street: Tuck's Errand · gratis hasta el 1 de marzo", "Busy Street: Tuck's Errand · gratis fino al 1° marzo", "Busy Street: Tuck's Errand · grátis até 1º de março"),
    "promo_chip": tr("Busy Street · free until 1 March", "Busy Street · gratis tot 1 maart", "Busy Street · kostenlos bis 1. März", "Busy Street · gratis hasta el 1 de marzo", "Busy Street · gratis fino al 1° marzo", "Busy Street · grátis até 1º de março"),
    "promo_2d_q": tr("Is the full game free too?", "Is het hele spel ook gratis?", "Ist das ganze Spiel auch kostenlos?", "¿El juego completo también es gratis?", "Anche il gioco completo è gratis?", "O jogo completo também é grátis?"),
    "promo_2d_a": tr("Until 1 March 2027, yes: the full game, with all 24 levels, is free on itch.io to celebrate Meshy's Z-Axis Awards, and once you have it, it stays yours. After that it costs $1.99 once.",
                     "Tot 1 maart 2027 wel: het hele spel, met alle 24 levels, is gratis op itch.io ter ere van de Z-Axis Awards van Meshy, en als je het hebt, blijft het van jou. Daarna kost het eenmalig $1.99.",
                     "Bis 1. März 2027 ja: Das ganze Spiel, mit allen 24 Leveln, ist auf itch.io kostenlos, zur Feier von Meshys Z-Axis Awards, und wenn du es hast, bleibt es deins. Danach kostet es einmalig $1.99.",
                     "Hasta el 1 de marzo de 2027, sí: el juego completo, con los 24 niveles, es gratis en itch.io para celebrar los Z-Axis Awards de Meshy, y una vez que lo tienes, es tuyo. Después cuesta $1.99, un solo pago.",
                     "Fino al 1° marzo 2027 sì: il gioco completo, con tutti i 24 livelli, è gratis su itch.io per celebrare gli Z-Axis Awards di Meshy, e una volta che lo hai resta tuo. Dopo costa $1.99, una volta sola.",
                     "Até 1º de março de 2027, sim: o jogo completo, com todas as 24 fases, é grátis no itch.io para celebrar os Z-Axis Awards da Meshy, e depois que você pega, ele é seu. Depois custa $1.99, pagamento único."),
    "once": tr("once", "eenmalig", "einmalig", "un solo pago", "una volta", "pagamento único"),
}
CARDS = {  # (emoji, kicker, headline, line, product page from the root)
    "olaf": ("🧭", tr("Busy Business with Olaf", "Busy Business met Olaf", "Busy Business mit Olaf", "Busy Business con Olaf", "Busy Business con Olaf", "Busy Business com Olaf"),
             tr("Olaf, your brand consultant", "Olaf, je merkadviseur", "Olaf, dein Markenberater", "Olaf, tu consultor de marca", "Olaf, il tuo consulente di marca", "Olaf, seu consultor de marca"),
             tr("He reads your brand profile, your website and your reviews, and tells you plainly what is working and what is missing.",
                "Hij leest je merkprofiel, je website en je reviews, en zegt je eerlijk wat werkt en wat er ontbreekt.",
                "Er liest dein Markenprofil, deine Website und deine Bewertungen und sagt dir klar, was funktioniert und was fehlt.",
                "Lee tu perfil de marca, tu web y tus reseñas, y te dice con claridad qué funciona y qué falta.",
                "Legge il tuo profilo di marca, il tuo sito e le tue recensioni, e ti dice chiaramente cosa funziona e cosa manca.",
                "Ele lê o seu perfil de marca, o seu site e as suas avaliações, e diz com clareza o que funciona e o que falta."), "business/olaf.html"),
    "ivy": ("🌿", tr("Busy Growth with Ivy", "Busy Growth met Ivy", "Busy Growth mit Ivy", "Busy Growth con Ivy", "Busy Growth con Ivy", "Busy Growth com Ivy"),
            tr("Ivy, your career coach", "Ivy, je loopbaancoach", "Ivy, dein Karrierecoach", "Ivy, tu coach de carrera", "Ivy, la tua coach di carriera", "Ivy, sua coach de carreira"),
            tr("She turns your wins into a CV, interview stories and your case for a raise, from what you have really done.",
               "Ze maakt van je successen een cv, sollicitatieverhalen en je pleidooi voor een loonsverhoging, uit wat je echt gedaan hebt.",
               "Sie macht aus deinen Erfolgen einen Lebenslauf, Geschichten fürs Vorstellungsgespräch und dein Argument für eine Gehaltserhöhung, aus dem, was du wirklich getan hast.",
               "Convierte tus logros en un CV, historias para la entrevista y tus argumentos para un aumento, a partir de lo que de verdad has hecho.",
               "Trasforma i tuoi successi in un CV, storie per il colloquio e le tue ragioni per un aumento, partendo da ciò che hai fatto davvero.",
               "Ela transforma suas conquistas em um currículo, histórias para entrevistas e seus argumentos para um aumento, a partir do que você realmente fez."), "growth/ivy.html"),
    "juno": ("🏡", tr("Busy Home with Juno", "Busy Home met Juno", "Busy Home mit Juno", "Busy Home con Juno", "Busy Home con Juno", "Busy Home com Juno"),
             tr("Juno, your household assistant", "Juno, je huishoudassistent", "Juno, deine Haushaltsassistentin", "Juno, tu asistente del hogar", "Juno, la tua assistente di casa", "Juno, sua assistente da casa"),
             tr("She keeps the deadlines, drafts the letters and plans the move with you. She prepares; you decide.",
                "Ze houdt de deadlines bij, schrijft de brieven voor en plant de verhuizing met je. Zij bereidt voor, jij beslist.",
                "Sie behält die Fristen im Blick, entwirft die Briefe und plant den Umzug mit dir. Sie bereitet vor, du entscheidest.",
                "Vigila los plazos, prepara las cartas y planifica la mudanza contigo. Ella prepara y tú decides.",
                "Tiene d'occhio le scadenze, prepara le lettere e pianifica il trasloco con te. Lei prepara, tu decidi.",
                "Ela acompanha os prazos, prepara as cartas e planeja a mudança com você. Ela prepara, você decide."), "home/juno.html"),
    "wren": ("🔑", tr("Busy Rentals with Wren", "Busy Rentals met Wren", "Busy Rentals mit Wren", "Busy Rentals con Wren", "Busy Rentals con Wren", "Busy Rentals com Wren"),
             tr("Wren, your property manager", "Wren, je beheerder", "Wren, deine Hausverwaltung", "Wren, tu administrador de fincas", "Wren, il tuo amministratore", "Wren, seu administrador de imóveis"),
             tr("Wren keeps every certificate, rent payment and tenant letter on time, for every home you let.",
                "Wren houdt elk certificaat, elke huurbetaling en elke brief aan je huurders op tijd bij, voor elke woning die je verhuurt.",
                "Wren hält jeden Nachweis, jede Mietzahlung und jeden Brief an deine Mieter pünktlich im Blick, für jede Wohnung, die du vermietest.",
                "Wren tiene al día cada certificado, cada pago del alquiler y cada carta a tus inquilinos, para cada vivienda que alquilas.",
                "Wren tiene in ordine ogni certificato, ogni pagamento dell'affitto e ogni lettera agli inquilini, per ogni casa che affitti.",
                "Wren mantém em dia cada certificado, cada pagamento de aluguel e cada carta aos inquilinos, para cada imóvel que você aluga."), "rentals/wren.html"),
    "sal": ("🧂", tr("Busy Kitchen with Sal", "Busy Kitchen met Sal", "Busy Kitchen mit Sal", "Busy Kitchen con Sal", "Busy Kitchen con Sal", "Busy Kitchen com Sal"),
            tr("Sal, your chef", "Sal, je kok", "Sal, dein Koch", "Sal, tu cocinero", "Sal, il tuo cuoco", "Sal, o seu cozinheiro"),
            tr("He cooks with what you have, plans your week and turns the family's handwritten recipes into your Recipe Box.",
               "Hij kookt met wat je hebt, plant je week en zet de handgeschreven recepten van de familie in je receptenbox.",
               "Er kocht mit dem, was du da hast, plant deine Woche und bringt die handgeschriebenen Rezepte der Familie in deine Rezeptbox.",
               "Cocina con lo que tienes, planifica tu semana y pasa a tu recetario las recetas escritas a mano de la familia.",
               "Cucina con quello che hai, pianifica la tua settimana e porta nel tuo ricettario le ricette scritte a mano della famiglia.",
               "Ele cozinha com o que você tem, planeja a sua semana e passa as receitas escritas à mão da família para o seu caderno de receitas."), "kitchen/sal.html"),
    "street3d": ("🎮", tr("Busy Games", "Busy Games", "Busy Games", "Busy Games", "Busy Games", "Busy Games"),
                 tr("Busy Street 3D", "Busy Street 3D", "Busy Street 3D", "Busy Street 3D", "Busy Street 3D", "Busy Street 3D"),
                 tr("The whole street in 3D: 32 levels, eight worlds and nine cities, and six friends to swap between. A cozy puzzle adventure for Mac.",
                    "De hele straat in 3D: 32 levels, acht werelden en negen steden, en zes vrienden om tussen te wisselen. Een gezellig puzzelavontuur voor Mac.",
                    "Die ganze Straße in 3D: 32 Level, acht Welten und neun Städte, und sechs Freunde, zwischen denen du wechselst. Ein gemütliches Rätselabenteuer für den Mac.",
                    "Toda la calle en 3D: 32 niveles, ocho mundos y nueve ciudades, y seis amigos entre los que cambiar. Una acogedora aventura de puzles para Mac.",
                    "Tutta la strada in 3D: 32 livelli, otto mondi e nove città, e sei amici tra cui scegliere. Un'accogliente avventura a enigmi per Mac.",
                    "A rua inteira em 3D: 32 fases, oito mundos e nove cidades, e seis amigos para alternar. Uma aventura de quebra-cabeças aconchegante para Mac."), "games/busy-street-3d.html"),
}
# The card's second button names what it leads to, so the link says where it goes (search engines and screen readers).
CARD_NAME = {"olaf": "Olaf", "ivy": "Ivy", "juno": "Juno", "wren": "Wren", "sal": "Sal", "street3d": "Busy Street 3D"}
MORE_ABOUT = tr("More about {n}", "Meer over {n}", "Mehr über {n}", "Más sobre {n}", "Di più su {n}", "Mais sobre {n}")

FOLDER_CARD = {"business": "olaf", "growth": "ivy", "home": "juno", "rentals": "wren", "kitchen": "sal", "games": "street3d"}
NO_CARD = {"index.html", "olaf.html", "ivy.html", "juno.html", "wren.html", "sal.html", "download.html", "tools.html", "workshop.html",
           "busy-street-3d.html", "characters.html", "worlds.html", "the-wrong-year.html"}


def words(lang: str) -> dict:
    out = {}
    for v in T.values():
        out[v["en"]] = v[lang]
    for n in CARD_NAME.values():
        out[MORE_ABOUT["en"].format(n=n)] = MORE_ABOUT[lang].format(n=n)
    for _, kicker, head, line, _ in CARDS.values():
        for x in (kicker, head, line):
            out[x["en"]] = x[lang]
    return out


def write_words(folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for lang in LANGS:
        f = folder / f"{lang}.json"
        w = json.loads(f.read_text()) if f.exists() else {}
        w.update(words(lang))
        f.write_text(json.dumps(w, ensure_ascii=False, indent=0, sort_keys=True) + "\n")


def card_for(rel: str) -> str:
    """Which product's card a page gets, or ''."""
    parts = rel.split("/")
    if len(parts) != 2 or parts[1] in NO_CARD:
        return ""
    return FOLDER_CARD.get(parts[0], "")


def card(key: str, prefix: str, products: dict, e, claude_line) -> str:
    emoji, kicker, head, line, page = CARDS[key]
    p = products[key]
    claude = claude_line() if key != "street3d" else ""
    return (f'<!-- card --><section class="section"><div class="wrap"><aside class="card ivy-card product-card" data-card="{key}">'
            f'<span style="font-size:3rem" aria-hidden="true">{emoji}</span><div><p class="kicker">{e(kicker["en"])}</p><h2>{e(head["en"])}</h2><p>{e(line["en"])}</p>'
            f'<p class="row-flex" style="margin-top:12px"><a class="btn btn-primary" href="{p["url"]}" target="_blank" rel="noopener"><span>{e(T["get"]["en"])}</span> · {p["price"]}</a>'
            f'<a class="btn" href="{prefix}{page}">{e(MORE_ABOUT["en"].format(n=CARD_NAME[key]))}</a></p>{claude}</div></aside></div></section><!-- /card -->')


def banner(prefix: str, gtm: str, e) -> str:
    return (f'<!-- consent --><div class="consent" id="consent" data-gtm="{e(gtm)}" role="dialog" aria-labelledby="consent-title" hidden>'
            f'<p id="consent-title" class="consent-title">{e(T["c_title"]["en"])}</p><p>{e(T["c_text"]["en"])} <a href="{prefix}privacy.html#analytics">{e(T["c_more"]["en"])}</a></p>'
            f'<div class="consent-buttons"><button type="button" class="btn" data-consent="no">{e(T["c_no"]["en"])}</button>'
            f'<button type="button" class="btn btn-primary" data-consent="yes">{e(T["c_yes"]["en"])}</button></div></div><!-- /consent -->')


def head_tag(gtm: str, e) -> str:
    """Google's tag for the Tag Manager container, as Google asks: right after <head> on every page. Consent Mode comes
    first and says no to everything; a yes kept from an earlier visit (or given in the banner, site.js) turns on
    analytics_storage only. Ads storage is never turned on."""
    g = e(gtm)
    return ("<!-- gtag --><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}"
            "gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});"
            "try{if(localStorage.getItem('busy.consent')==='yes')gtag('consent','update',{analytics_storage:'granted'});}catch(e){}"
            "dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});</script>\n"
            f'<script async src="https://www.googletagmanager.com/gtm.js?id={g}"></script>\n'
            "<script>\n  window.dataLayer = window.dataLayer || [];\n  function gtag(){dataLayer.push(arguments);}\n  gtag('js', new Date());\n</script><!-- /gtag -->")


def privacy_section(e) -> str:
    return f'<!-- ga --><h2 id="analytics">{e(T["p_h"]["en"])}</h2>\n  <p>{e(T["p_text"]["en"])}</p>\n  <!-- /ga -->'


def settings_link(e) -> str:
    return f'<li><button type="button" class="linklike" data-consent-open>{e(T["c_settings"]["en"])}</button></li>'
