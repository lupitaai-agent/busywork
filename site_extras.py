"""The website's consent banner for Google Analytics (through Google Tag Manager), its privacy text, and one product card
per page for the paid edition that fits it.

Owner, 30 November 2026: "add the product cards and build GA4, push it to github so it is live". Google Analytics runs
on the website's pages only, never under app/ (the tools, the demo, the downloads and the desktop apps never track: the
privacy page promises "no analytics inside the tools"). It sets cookies, so it loads only after the visitor says yes;
"Decline" loads nothing. The choice is kept in the browser (localStorage "busy.consent") and can be changed with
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
    "c_yes": tr("Accept", "Accepteren", "Akzeptieren", "Aceptar", "Accetta", "Aceitar"),
    "c_no": tr("Decline", "Weigeren", "Ablehnen", "Rechazar", "Rifiuta", "Recusar"),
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


def words(lang: str) -> dict:
    out = {}
    for v in T.values():
        out[v["en"]] = v[lang]
    return out


def write_words(folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for lang in LANGS:
        f = folder / f"{lang}.json"
        w = json.loads(f.read_text()) if f.exists() else {}
        w.update(words(lang))
        f.write_text(json.dumps(w, ensure_ascii=False, indent=0, sort_keys=True) + "\n")


def banner(prefix: str, gtm: str, e) -> str:
    """The slim bar at the bottom of the page: one question, the way to read more, and two equal answers."""
    return (f'<!-- consent --><div class="consent" id="consent" data-gtm="{e(gtm)}" role="region" aria-labelledby="consent-title" hidden>'
            f'<p><span id="consent-title">{e(T["c_title"]["en"])}</span> <a href="{prefix}privacy.html#analytics">{e(T["c_more"]["en"])}</a></p>'
            f'<div class="consent-buttons"><button type="button" class="btn" data-consent="no">{e(T["c_no"]["en"])}</button>'
            f'<button type="button" class="btn" data-consent="yes">{e(T["c_yes"]["en"])}</button></div></div><!-- /consent -->')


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
