/* A small PDF writer, so invoices become real PDF files without any library.
   It draws text in the built-in Helvetica fonts and embeds the logo as JPEG.
   Text widths come from the browser's Arial/Helvetica, which share the same metrics. */
(function () {
  'use strict';
  const BW = window.BW;
  const W = 595.28, H = 841.89; // A4 in points

  // Helvetica speaks WinAnsi, not Unicode: map the characters that differ and replace the rest.
  const WIN = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F, 0x202F: 0x20, 0x2009: 0x20, 0x2007: 0x20, 0x2212: 0x2D };
  function winAnsi(str) {
    let out = '';
    for (const ch of String(str)) {
      const c = ch.codePointAt(0);
      // Emoji and other symbols are dropped rather than printed as "?".
      if (WIN[c] === undefined && c >= 0x2000) continue;
      const b = WIN[c] !== undefined ? WIN[c] : (c >= 0x20 && c < 0x7F) || (c >= 0xA0 && c <= 0xFF) ? c : c < 0x20 ? 0x20 : 0x3F;
      out += String.fromCharCode(b);
    }
    return out;
  }
  function pdfString(s) {
    let o = '(';
    for (const ch of s) {
      const c = ch.charCodeAt(0);
      if (ch === '(' || ch === ')' || ch === '\\') o += '\\' + ch;
      else if (c < 32 || c > 126) o += '\\' + c.toString(8).padStart(3, '0');
      else o += ch;
    }
    return o + ')';
  }
  // Japanese, Chinese and Korean letters are not in Helvetica. Each one used becomes a small picture in a font of the file's
  // own (Type 3), drawn with the computer's font, with a table that keeps the text searchable and easy to copy.
  const asian = (ch) => { const c = ch.codePointAt(0); return (c >= 0x2E80 && c <= 0x9FFF) || (c >= 0xAC00 && c <= 0xD7A3) || (c >= 0xF900 && c <= 0xFAFF) || (c >= 0xFF01 && c <= 0xFFEF) || c === 0x203B || c === 0x20A9 || c === 0x3000; };
  const hasAsian = (s) => [...String(s)].some(asian);
  const STACK = 'Helvetica, Arial, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", Meiryo, "Noto Sans CJK JP", "Noto Sans JP", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  const hex4 = (c) => c.toString(16).toUpperCase().padStart(4, '0');
  const utf16 = (s) => { let o = ''; for (let i = 0; i < s.length; i++) o += hex4(s.charCodeAt(i)); return o; };
  const infoString = (s) => (hasAsian(s) ? `<FEFF${utf16(String(s))}>` : pdfString(winAnsi(s)));
  const PX = 96, UP = 100, TALL = 128; // a letter of 96 dots, its baseline 100 dots under the top of a box 128 dots high
  const drawn = {};
  function glyph(ch, bold) {
    const key = (bold ? 'b' : 'n') + ch;
    if (drawn[key]) return drawn[key];
    const adv = width(ch, 1000, bold), w = Math.ceil(Math.max(8, adv * PX / 1000 + 4) / 8) * 8, cv = document.createElement('canvas');
    cv.width = w; cv.height = TALL;
    const g = cv.getContext('2d');
    g.font = (bold ? 'bold ' : '') + PX + 'px ' + STACK; g.fillText(ch, 0, UP);
    const px = g.getImageData(0, 0, w, TALL).data;
    let top = TALL, end = -1;
    for (let y = 0; y < TALL; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 110) { if (y < top) top = y; end = y; break; }
    let hex = '';
    for (let y = top; y <= end; y++) for (let x = 0; x < w; x += 8) { let b = 0; for (let k = 0; k < 8; k++) b = (b << 1) | (px[(y * w + x + k) * 4 + 3] > 110 ? 1 : 0); hex += b.toString(16).padStart(2, '0'); }
    const u = 1000 / PX, rows = end - top + 1;
    const body = rows > 0 ? `q ${n(w * u)} 0 0 ${n(rows * u)} 0 ${n((UP - end - 1) * u)} cm BI /W ${w} /H ${rows} /IM true /BPC 1 /D [1 0] /F /AHx ID ${hex}> EI Q` : '';
    return (drawn[key] = { ch, adv, proc: `${n(adv)} 0 0 -300 ${n(w * u)} 1050 d1 ${body}` });
  }
  const n = (v) => (Math.round(v * 100) / 100).toString();
  function rgb(hex) {
    hex = String(hex || '#000').replace('#', '');
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(hex.substr(i, 2), 16) / 255 || 0);
  }
  const rgbOp = (hex, op) => rgb(hex).map((v) => v.toFixed(3)).join(' ') + ' ' + op;
  // Mix a colour with white: t=0 is white, t=1 is the colour.
  BW.tint = (hex, t) => '#' + rgb(hex).map((v) => Math.round(255 - (255 - v * 255) * t).toString(16).padStart(2, '0')).join('');
  // True when dark ink reads better on this colour than white does (WCAG contrast).
  BW.isLight = (hex) => {
    const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return (lum + 0.05) / 0.0626 > 1.05 / (lum + 0.05); // 0.0626 = luminance of the ink colour #1E1B2E + 0.05
  };

  const measure = document.createElement('canvas').getContext('2d');
  function width(str, size, bold) {
    measure.font = (bold ? 'bold ' : '') + '100px ' + STACK;
    return (measure.measureText(String(str)).width / 100) * size;
  }

  // Glyph widths in 1/1000 em for the WinAnsi codes 32 to 255, measured like the layout measures text.
  const UNI = {}; Object.entries(WIN).forEach(([u, b]) => { if (b >= 0x80) UNI[b] = Number(u); });
  const widthsCache = {};
  function widths(bold) {
    if (widthsCache[bold]) return widthsCache[bold];
    const out = [];
    for (let c = 32; c <= 255; c++) { const u = c >= 0x80 && c <= 0x9F ? UNI[c] : c; out.push(u ? Math.round(width(String.fromCharCode(u), 1000, bold)) : 0); }
    return (widthsCache[bold] = out.join(' '));
  }
  function Doc() { this.pages = []; this.images = []; this.links = []; this.glyphs = []; this.glyphAt = {}; this.addPage(); }
  Doc.prototype = {
    W, H,
    addPage() { this.page = []; this.pages.push(this.page); },
    op(s) { this.page.push(s); },
    width,
    // y is the text baseline, measured from the top of the page.
    text(str, x, y, o = {}) {
      const size = o.size || 10, bold = !!o.bold;
      str = String(str == null ? '' : str);
      const w = width(str, size, bold);
      if (o.align === 'right') x -= w; else if (o.align === 'center') x -= w / 2;
      const say = (font, at, shown) => this.op(`BT /${font} ${n(size)} Tf ${rgbOp(o.color || '#1E1B2E', 'rg')} ${n(at)} ${n(H - y)} Td ${shown} Tj ET`);
      if (!hasAsian(str)) { say(bold ? 'F2' : 'F1', x, pdfString(winAnsi(str))); return w; }
      let at = x;
      for (const run of str.match(/[\u2E80-\u9FFF\uAC00-\uD7A3\uF900-\uFAFF\uFF01-\uFFEF\u203B]+|[^\u2E80-\u9FFF\uAC00-\uD7A3\uF900-\uFAFF\uFF01-\uFFEF\u203B]+/g)) {
        if (!hasAsian(run)) { say(bold ? 'F2' : 'F1', at, pdfString(winAnsi(run))); at += width(run, size, bold); continue; }
        // a font of the file holds 256 letters: a run that needs two fonts is written in two parts
        let font = -1, codes = '', from = at;
        const flush = () => { if (codes) say('A' + font, from, `<${codes}>`); codes = ''; from = at; };
        for (const ch of run) {
          const key = (bold ? 'b' : 'n') + ch;
          if (this.glyphAt[key] === undefined) { this.glyphAt[key] = this.glyphs.length; this.glyphs.push(glyph(ch, bold)); }
          const k = this.glyphAt[key], f = k >> 8;
          if (f !== font) { flush(); font = f; }
          codes += (k & 255).toString(16).padStart(2, '0'); at += this.glyphs[k].adv * size / 1000;
        }
        flush();
      }
      return w;
    },
    wrap(str, maxW, size, bold) {
      const fits = (s) => width(s, size, bold) <= maxW;
      // A word wider than the line (a long web address) is broken after / - _ . ? = &, or else letter by letter.
      const byChars = (s) => { const out = []; let c = ''; for (const ch of s) { if (fits(c + ch) || !c || /[、。，．・：；？！」』）］｝】〉》ー々ぁぃぅぇぉっゃゅょァィゥェォッャュョ,.)]/.test(ch)) c += ch; else { out.push(c); c = ch; } } if (c) out.push(c); return out; };
      const pieces = (word) => {
        if (fits(word)) return [word];
        const out = []; let cur = '';
        for (const tok of word.match(/[^/_.?=&-]*[/_.?=&-]?/g).filter(Boolean)) { if (fits(cur + tok) || !cur) cur += tok; else { out.push(cur); cur = tok; } }
        if (cur) out.push(cur);
        return out.flatMap((p) => (fits(p) ? [p] : byChars(p)));
      };
      const lines = [];
      for (const para of String(str || '').split(/\r?\n/)) {
        let line = '';
        for (const word of para.split(/\s+/)) {
          pieces(word).forEach((w, i) => {
            if (i) { lines.push(line); line = w; return; }
            const tryLine = line ? line + ' ' + w : w;
            if (fits(tryLine) || !line) line = tryLine;
            else { lines.push(line); line = w; }
          });
        }
        lines.push(line);
      }
      return lines;
    },
    rect(x, y, w, h, o = {}) {
      const r = Math.min(o.r || 0, w / 2, h / 2), b = H - y - h, k = 0.5523 * r;
      let path;
      if (!r) path = `${n(x)} ${n(b)} ${n(w)} ${n(h)} re`;
      else path = [
        `${n(x + r)} ${n(b)} m`, `${n(x + w - r)} ${n(b)} l`, `${n(x + w - r + k)} ${n(b)} ${n(x + w)} ${n(b + r - k)} ${n(x + w)} ${n(b + r)} c`,
        `${n(x + w)} ${n(b + h - r)} l`, `${n(x + w)} ${n(b + h - r + k)} ${n(x + w - r + k)} ${n(b + h)} ${n(x + w - r)} ${n(b + h)} c`,
        `${n(x + r)} ${n(b + h)} l`, `${n(x + r - k)} ${n(b + h)} ${n(x)} ${n(b + h - r + k)} ${n(x)} ${n(b + h - r)} c`,
        `${n(x)} ${n(b + r)} l`, `${n(x)} ${n(b + r - k)} ${n(x + r - k)} ${n(b)} ${n(x + r)} ${n(b)} c`, 'h',
      ].join(' ');
      const paint = o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S';
      this.op(`q ${o.fill ? rgbOp(o.fill, 'rg') : ''} ${o.stroke ? rgbOp(o.stroke, 'RG') + ' ' + n(o.lw || 1) + ' w' : ''} ${path} ${paint} Q`);
    },
    line(x1, y1, x2, y2, o = {}) {
      this.op(`q ${rgbOp(o.color || '#DDDDDD', 'RG')} ${n(o.lw || 0.75)} w ${n(x1)} ${n(H - y1)} m ${n(x2)} ${n(H - y2)} l S Q`);
    },
    // A clickable area (x, y from the top) that opens url in the reader's browser.
    link(x, y, w, h, url) { this.links.push({ page: this.pages.length - 1, rect: [x, H - y - h, x + w, H - y], url }); },
    // dataUrl must be a JPEG.
    image(dataUrl, pw, ph, x, y, w, h) {
      const bin = atob(dataUrl.split(',')[1]); const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      this.images.push({ bytes, w: pw, h: ph });
      this.op(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(H - y - h)} cm /Im${this.images.length - 1} Do Q`);
    },
    blob(title) {
      const parts = []; let len = 0; const offsets = [];
      const put = (p) => { if (typeof p === 'string') { const b = new Uint8Array(p.length); for (let i = 0; i < p.length; i++) b[i] = p.charCodeAt(i) & 255; p = b; } parts.push(p); len += p.length; };
      const I = this.images.length, P = this.pages.length;
      const imgId = (i) => 5 + i, pageId = (p) => 5 + I + p * 2, infoId = 5 + I + P * 2, linkId = (i) => infoId + 1 + i;
      const fonts = []; for (let i = 0; i < this.glyphs.length; i += 256) fonts.push(this.glyphs.slice(i, i + 256));
      const fontId = (f) => linkId(this.links.length) + f * 258;
      const obj = (id, body) => { offsets[id] = len; put(`${id} 0 obj\n`); (Array.isArray(body) ? body : [body]).forEach(put); put('\nendobj\n'); };

      put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
      obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
      obj(2, `<< /Type /Pages /Kids [${this.pages.map((_, p) => pageId(p) + ' 0 R').join(' ')}] /Count ${P} >>`);
      // The widths the lines were laid out with go into the file, so every reader spaces the letters the same way
      // (without them, a reader's own Helvetica can draw "€" over the space that follows it).
      obj(3, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths [${widths(false)}] >>`);
      obj(4, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths [${widths(true)}] >>`);
      this.images.forEach((im, i) => obj(imgId(i), [
        `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`,
        im.bytes, '\nendstream',
      ]));
      const xobj = I ? `/XObject << ${this.images.map((_, i) => `/Im${i} ${imgId(i)} 0 R`).join(' ')} >>` : '';
      this.pages.forEach((ops, p) => {
        const content = ops.join('\n');
        const annots = this.links.map((l, i) => (l.page === p ? `${linkId(i)} 0 R` : '')).filter(Boolean);
        obj(pageId(p), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R${fonts.map((_, f) => ` /A${f} ${fontId(f)} 0 R`).join('')} >> ${xobj} >> /Contents ${pageId(p) + 1} 0 R${annots.length ? ` /Annots [${annots.join(' ')}]` : ''} >>`);
        obj(pageId(p) + 1, [`<< /Length ${content.length} >>\nstream\n`, content, '\nendstream']);
      });
      obj(infoId, `<< /Title ${infoString(title || '')} /Producer ${pdfString(BW.brand.name)} >>`);
      this.links.forEach((l, i) => obj(linkId(i), `<< /Type /Annot /Subtype /Link /Rect [${l.rect.map(n).join(' ')}] /Border [0 0 0] /A << /S /URI /URI ${pdfString(winAnsi(l.url))} >> >>`));
      let last = infoId + this.links.length;
      fonts.forEach((set, f) => {
        const id = fontId(f), code = (k) => k.toString(16).toUpperCase().padStart(2, '0');
        obj(id, `<< /Type /Font /Subtype /Type3 /FontBBox [0 -300 1100 1050] /FontMatrix [0.001 0 0 0.001 0 0] /Resources << >> /FirstChar 0 /LastChar ${set.length - 1} /Widths [${set.map((g) => n(g.adv)).join(' ')}] `
          + `/Encoding << /Type /Encoding /Differences [0 ${set.map((_, k) => '/g' + k).join(' ')}] >> /CharProcs << ${set.map((_, k) => `/g${k} ${id + 2 + k} 0 R`).join(' ')} >> /ToUnicode ${id + 1} 0 R >>`);
        let map = '/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /Busy def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange\n';
        for (let i = 0; i < set.length; i += 100) { const part = set.slice(i, i + 100); map += `${part.length} beginbfchar\n${part.map((g, k) => `<${code(i + k)}> <${utf16(g.ch)}>`).join('\n')}\nendbfchar\n`; }
        map += 'endcmap CMapName currentdict /CMap defineresource pop end end';
        obj(id + 1, `<< /Length ${map.length} >>\nstream\n${map}\nendstream`);
        set.forEach((g, k) => obj(id + 2 + k, `<< /Length ${g.proc.length} >>\nstream\n${g.proc}\nendstream`));
        last = id + 1 + set.length;
      });

      const xref = len;
      put(`xref\n0 ${last + 1}\n0000000000 65535 f \n`);
      for (let id = 1; id <= last; id++) put(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
      put(`trailer\n<< /Size ${last + 1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF`);
      return new Blob(parts, { type: 'application/pdf' });
    },
  };

  BW.pdf = { Doc };

  // ---------- invoice and quote layout ----------
  const LABELS = {
    en: { invoice: 'Invoice', quote: 'Quote', no: 'No.', from: 'From', billTo: 'Bill to', quoteFor: 'Prepared for', date: 'Date', due: 'Due date', valid: 'Valid until',
      desc: 'Description', qty: 'Qty', price: 'Price', vat: 'VAT', amount: 'Amount', subtotal: 'Subtotal', total: 'Total', vatLine: 'VAT {r}%',
      reverse: 'VAT reverse-charged', pay: 'Please transfer {total} before {due} to {iban} in the name of {name}, mentioning {number}.',
      validNote: 'This quote is valid until {valid}.', page: 'Page', reg: 'Reg. no.', vatNo: 'VAT no.', bic: 'BIC',
      credit: 'Credit note', creditFor: 'This credit note corrects invoice {number}.', discount: 'Discount {p}%', paid: 'Already paid', due2: 'Still to pay',
      scan: 'Scan to pay with your banking app', payOnline: 'Pay online:' },
    nl: { invoice: 'Factuur', quote: 'Offerte', no: 'Nr.', from: 'Van', billTo: 'Factuur aan', quoteFor: 'Offerte voor', date: 'Datum', due: 'Vervaldatum', valid: 'Geldig tot',
      desc: 'Omschrijving', qty: 'Aantal', price: 'Prijs', vat: 'Btw', amount: 'Bedrag', subtotal: 'Subtotaal', total: 'Totaal', vatLine: 'Btw {r}%',
      reverse: 'Btw verlegd', pay: 'Graag {total} vóór {due} overmaken naar {iban} t.n.v. {name}, onder vermelding van {number}.',
      validNote: 'Deze offerte is geldig tot {valid}.', page: 'Pagina', reg: 'KvK', vatNo: 'Btw-nr.', bic: 'BIC',
      credit: 'Creditnota', creditFor: 'Deze creditnota corrigeert factuur {number}.', discount: 'Korting {p}%', paid: 'Al betaald', due2: 'Nog te betalen',
      scan: 'Scan en betaal met je bank-app', payOnline: 'Online betalen:' },
    de: { invoice: 'Rechnung', quote: 'Angebot', no: 'Nr.', from: 'Von', billTo: 'Rechnung an', quoteFor: 'Angebot für', date: 'Datum', due: 'Fällig am', valid: 'Gültig bis',
      desc: 'Beschreibung', qty: 'Menge', price: 'Preis', vat: 'USt.', amount: 'Betrag', subtotal: 'Zwischensumme', total: 'Gesamt', vatLine: 'USt. {r}%',
      reverse: 'Steuerschuldnerschaft des Leistungsempfängers', pay: 'Bitte überweisen Sie {total} bis zum {due} auf {iban}, Kontoinhaber {name}, mit dem Verwendungszweck {number}.',
      validNote: 'Dieses Angebot ist gültig bis {valid}.', page: 'Seite', reg: 'Handelsreg.', vatNo: 'USt-IdNr.', bic: 'BIC',
      credit: 'Gutschrift', creditFor: 'Diese Gutschrift korrigiert Rechnung {number}.', discount: 'Rabatt {p}%', paid: 'Bereits bezahlt', due2: 'Noch zu zahlen',
      scan: 'Scannen und mit Ihrer Banking-App bezahlen', payOnline: 'Online bezahlen:' },
    es: { invoice: 'Factura', quote: 'Presupuesto', no: 'N.º', from: 'De', billTo: 'Facturar a', quoteFor: 'Preparado para', date: 'Fecha', due: 'Vencimiento', valid: 'Válido hasta',
      desc: 'Concepto', qty: 'Cant.', price: 'Precio', vat: 'IVA', amount: 'Importe', subtotal: 'Base imponible', total: 'Total', vatLine: 'IVA {r}%',
      reverse: 'Inversión del sujeto pasivo', pay: 'Por favor, transfiera {total} antes del {due} a {iban} a nombre de {name}, indicando {number}.',
      validNote: 'Este presupuesto es válido hasta el {valid}.', page: 'Página', reg: 'Reg. Mercantil', vatNo: 'NIF/CIF', bic: 'BIC',
      credit: 'Factura rectificativa', creditFor: 'Esta factura rectifica la factura {number}.', discount: 'Descuento {p}%', paid: 'Ya pagado', due2: 'Pendiente de pago',
      scan: 'Escanea para pagar con la app de tu banco', payOnline: 'Pagar en línea:' },
    it: { invoice: 'Fattura', quote: 'Preventivo', no: 'N.', from: 'Da', billTo: 'Fatturare a', quoteFor: 'Preparato per', date: 'Data', due: 'Scadenza', valid: 'Valido fino al',
      desc: 'Descrizione', qty: 'Q.tà', price: 'Prezzo', vat: 'IVA', amount: 'Importo', subtotal: 'Imponibile', total: 'Totale', vatLine: 'IVA {r}%',
      reverse: 'Inversione contabile (reverse charge)', pay: 'Si prega di bonificare {total} entro il {due} su {iban} intestato a {name}, con causale {number}.',
      validNote: 'Questo preventivo è valido fino al {valid}.', page: 'Pagina', reg: 'REA', vatNo: 'P. IVA', bic: 'BIC',
      credit: 'Nota di credito', creditFor: 'Questa nota di credito rettifica la fattura {number}.', discount: 'Sconto {p}%', paid: 'Già pagato', due2: 'Ancora da pagare',
      scan: 'Inquadra per pagare con l’app della tua banca', payOnline: 'Paga online:' },
    'pt-br': { invoice: 'Fatura', quote: 'Orçamento', no: 'Nº', from: 'De', billTo: 'Faturar para', quoteFor: 'Preparado para', date: 'Data', due: 'Vencimento', valid: 'Válido até',
      desc: 'Descrição', qty: 'Qtd.', price: 'Preço', vat: 'Imposto', amount: 'Valor', subtotal: 'Subtotal', total: 'Total', vatLine: 'Imposto {r}%',
      reverse: 'Imposto devido pelo destinatário', pay: 'Por favor, transfira {total} até {due} para {iban} em nome de {name}, informando {number}.',
      validNote: 'Este orçamento é válido até {valid}.', page: 'Página', reg: 'CNPJ', vatNo: 'Inscrição', bic: 'BIC',
      credit: 'Nota de crédito', creditFor: 'Esta nota de crédito corrige a fatura {number}.', discount: 'Desconto {p}%', paid: 'Já pago', due2: 'Ainda a pagar',
      scan: 'Escaneie para pagar com o app do seu banco', payOnline: 'Pagar online:' },
    // Japan: a qualified invoice (適格請求書) names the seller's registration number (T and 13 digits), and per rate the amount it is counted over and the tax.
    ja: { invoice: '請求書', quote: '見積書', no: 'No.', from: '発行元', billTo: 'ご請求先', quoteFor: 'お見積先', date: '発行日・取引日', due: 'お支払期限', valid: '有効期限',
      desc: '品目・内容', qty: '数量', price: '単価', vat: '税率', amount: '金額（税抜）', subtotal: '小計（税抜）', total: '合計（税込）', vatLine: '消費税 {r}%（対象 {b}）',
      reverse: 'リバースチャージ（お客様側での納税）', pay: '{due}までに、下記の口座へ{total}をお振込みください。 振込先：{iban}　名義：{name}　請求書番号：{number}',
      validNote: 'この見積書の有効期限は{valid}です。', page: 'ページ', reg: '法人番号', vatNo: '登録番号', bic: 'BIC',
      credit: '返還請求書', creditFor: 'この書類は、請求書{number}を訂正（返還）するものです。', discount: '値引き {p}%', paid: 'お支払い済み', due2: '残りのご請求額',
      scan: '銀行のアプリで読み取ってお支払いください', payOnline: 'オンラインでのお支払い：' },
    // Korea: the tax invoice itself (전자세금계산서) goes through Hometax; this is the bill that goes with it.
    ko: { invoice: '청구서', quote: '견적서', no: '번호', from: '공급자', billTo: '공급받는 자', quoteFor: '견적 받는 분', date: '작성일', due: '납부 기한', valid: '유효 기간',
      desc: '품목·내용', qty: '수량', price: '단가', vat: '세율', amount: '공급가액', subtotal: '공급가액 합계', total: '합계(부가세 포함)', vatLine: '부가가치세 {r}% (과세 {b})',
      reverse: '부가가치세 공급받는 자 납부', pay: '{due}까지 아래 계좌로 {total}을 입금해 주세요. 입금 계좌: {iban} 예금주: {name} 청구서 번호: {number}',
      validNote: '이 견적서는 {valid}까지 유효합니다.', page: '쪽', reg: '법인등록번호', vatNo: '사업자등록번호', bic: 'BIC',
      credit: '환급 청구서', creditFor: '이 문서는 청구서 {number}을(를) 정정하는 문서입니다.', discount: '할인 {p}%', paid: '입금 완료', due2: '남은 금액',
      scan: '은행 앱으로 스캔하여 결제하세요', payOnline: '온라인 결제:' },
  };
  BW.docLabels = (lang) => LABELS[lang] || LABELS.en;
  const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => (o[k] == null ? '' : o[k]));

  BW.pdf.invoice = (inv, s) => {
    const L = BW.docLabels(s.docLang), d = new Doc();
    const accent = s.brandColor || '#FF6B4A', ink = '#1E1B2E', grey = '#6B6880', faint = '#9A97AC';
    const M = 50, R = W - M;
    const money = (v) => BW.money(v, inv.currency || s.currency, s.docLang);
    const date = (iso) => BW.fmtDate(iso, { day: 'numeric', month: 'long', year: 'numeric' }, s.docLang);
    const t = BW.invoiceTotals(inv);
    const c = inv.client || {};
    const isQuote = inv.kind === 'quote', isCredit = inv.kind === 'credit';
    const title = isQuote ? L.quote : isCredit ? L.credit : L.invoice;

    const footer = (pageNo) => {
      d.line(M, H - 48, R, H - 48, { color: '#E6E3EE' });
      const bits = [s.businessName, s.regNumber && `${L.reg} ${s.regNumber}`, s.vatNumber && `${L.vatNo} ${s.vatNumber}`, s.email, s.website].filter(Boolean).join('  ·  ');
      d.text(bits, M, H - 32, { size: 7.5, color: faint });
      d.text(`${L.page} ${pageNo}`, R, H - 32, { size: 7.5, color: faint, align: 'right' });
    };

    // header band
    d.rect(0, 0, W, 10, { fill: accent });
    let y = 46;
    if (s.logo && s.logoW) {
      const k = Math.min(170 / s.logoW, 58 / s.logoH);
      d.image(s.logo, s.logoW, s.logoH, M, y, s.logoW * k, s.logoH * k);
    } else {
      d.text(s.businessName, M, y + 24, { size: 20, bold: true, color: ink });
    }
    d.text(title.toUpperCase(), R, y + 22, { size: 24, bold: true, color: accent, align: 'right' });
    d.text(`${L.no} ${inv.number}`, R, y + 40, { size: 10, color: grey, align: 'right' });
    y = 140;

    // parties and dates
    const block = (x, label, lines, maxW) => {
      d.text(label.toUpperCase(), x, y, { size: 7.5, bold: true, color: faint });
      let yy = y + 16;
      lines.filter(Boolean).forEach((ln, i) => {
        for (const part of d.wrap(ln, maxW, 9.5, i === 0)) { d.text(part, x, yy, { size: 9.5, bold: i === 0, color: i === 0 ? ink : grey }); yy += 13; }
      });
      return yy;
    };
    const fromEnd = block(M, L.from, [s.businessName, s.ownerName !== s.businessName && s.ownerName, s.address, [s.postcode, s.city].filter(Boolean).join(' '), s.country, s.email, s.phone], 160);
    const toEnd = block(M + 175, isQuote ? L.quoteFor : L.billTo, [c.name && (s.docLang === 'ja' ? c.name + (c.contact || /会社|法人|組合|協会|銀行|大学|学校|病院|商店|書店|事務所|工房|店$/.test(c.name) ? ' 御中' : ' 様') : s.docLang === 'ko' ? c.name + ' 귀하' : c.name), c.contact && s.docLang === 'ja' ? c.contact + ' 様' : c.contact && s.docLang === 'ko' ? c.contact + ' 님' : c.contact, c.address, [c.postcode, c.city].filter(Boolean).join(' '), c.country, c.vat && `${L.vatNo} ${c.vat}`], 160);
    const dates = [[L.date, date(inv.issueDate)], [isQuote ? L.valid : L.due, date(isQuote ? inv.validUntil : inv.dueDate)]];
    dates.forEach(([k, v], i) => {
      d.text(k.toUpperCase(), R, y + i * 34, { size: 7.5, bold: true, color: faint, align: 'right' });
      d.text(v, R, y + i * 34 + 15, { size: 9.5, bold: true, color: ink, align: 'right' });
    });
    y = Math.max(fromEnd, toEnd, y + 60) + 26;

    // line items
    const col = { desc: M + 12, qty: 340, price: 410, vat: 460, amt: R - 12 };
    const head = () => {
      d.rect(M, y, R - M, 26, { fill: BW.tint(accent, 0.14), r: 8 });
      const o = { size: 8, bold: true, color: ink };
      d.text(L.desc.toUpperCase(), col.desc, y + 17, o);
      d.text(L.qty.toUpperCase(), col.qty, y + 17, { ...o, align: 'right' });
      d.text(L.price.toUpperCase(), col.price, y + 17, { ...o, align: 'right' });
      if (!inv.reverseCharge) d.text(L.vat.toUpperCase(), col.vat, y + 17, { ...o, align: 'right' });
      d.text(L.amount.toUpperCase(), col.amt, y + 17, { ...o, align: 'right' });
      y += 38;
    };
    head();
    let pageNo = 1;
    for (const it of (inv.items || []).filter((i) => i.desc || BW.num(i.price))) {
      const lines = d.wrap(it.desc || '-', col.qty - col.desc - 50, 9.5);
      const rowH = lines.length * 13 + 12;
      if (y + rowH > H - 170) { footer(pageNo++); d.addPage(); y = 50; head(); }
      lines.forEach((ln, i) => d.text(ln, col.desc, y + i * 13, { size: 9.5, color: ink }));
      const qty = BW.num(it.qty);
      d.text(String(qty).replace('.', ['en', 'ja', 'ko'].includes(s.docLang || 'en') ? '.' : ','), col.qty, y, { size: 9.5, color: grey, align: 'right' });
      d.text(money(BW.num(it.price)), col.price, y, { size: 9.5, color: grey, align: 'right' });
      if (!inv.reverseCharge) d.text(BW.num(it.vat) + '%' + (s.docLang === 'ja' && BW.num(it.vat) === 8 ? '※' : ''), col.vat, y, { size: 9.5, color: grey, align: 'right' });
      d.text(money(qty * BW.num(it.price)), col.amt, y, { size: 9.5, bold: true, color: ink, align: 'right' });
      y += rowH;
      d.line(M + 12, y - 10, R - 12, y - 10, { color: '#EEEBF3' });
    }

    // totals
    if (y > H - 230) { footer(pageNo++); d.addPage(); y = 60; }
    y += 6;
    const tx = R - 210;
    const trow = (k, v) => { d.text(k, tx, y, { size: 9.5, color: grey }); d.text(v, col.amt, y, { size: 9.5, color: ink, align: 'right' }); y += 18; };
    trow(L.subtotal, money(t.lines));
    if (t.discount) trow(fill(L.discount, { p: BW.num(inv.discount) }), '- ' + money(t.discount));
    t.vat.forEach((v) => trow(fill(L.vatLine, { r: v.rate, b: money(v.base) }), money(v.amount)));
    if (inv.reverseCharge) trow(L.reverse, money(0));
    const onAccent = BW.isLight(accent) ? ink : '#FFFFFF';
    d.rect(tx - 12, y - 6, R - tx + 12, 34, { fill: accent, r: 10 });
    d.text(L.total, tx, y + 15, { size: 11, bold: true, color: onAccent });
    d.text(money(t.total), col.amt, y + 15, { size: 13, bold: true, color: onAccent, align: 'right' });
    y += 56;
    const paid = BW.paymentsOf(inv).reduce((a, p) => a + BW.num(p.amount), 0), balance = BW.balanceOf(inv);
    if (!isQuote && !isCredit && paid > 0 && balance > 0) { trow(L.paid, '- ' + money(paid)); d.text(L.due2, tx, y, { size: 10.5, bold: true }); d.text(money(balance), col.amt, y, { size: 10.5, bold: true, align: 'right' }); y += 30; }

    // scan-to-pay QR code (SEPA, euro only) and pay-now link
    const canQr = !isQuote && !isCredit && s.iban && (inv.currency || s.currency) === 'EUR' && balance > 0 && BW.qr;
    const payLink = !isQuote && !isCredit && balance > 0 && inv.payLink;
    // The QR code sits on the right; the payment sentence and pay-now link wrap beside it on the left.
    let textW = R - M, qrBottom = 0;
    if (canQr || payLink) {
      if (y > H - 190) { footer(pageNo++); d.addPage(); y = 60; }
      const qs = 78;
      if (canQr) {
        try {
          BW.qr.pdf(d, BW.qr.epc({ name: s.businessName, iban: s.iban, bic: s.bic, amount: balance, text: `${title} ${inv.number}` }), R - qs, y - 8, qs);
          d.text(L.scan, R - qs / 2, y + qs + 6, { size: 7, color: grey, align: 'center' });
          textW = R - M - qs - 24; qrBottom = y + qs + 20;
        } catch (e) { /* the bank details are still printed below */ }
      }
      if (payLink) {
        d.text(L.payOnline, M, y, { size: 9.5, bold: true, color: ink });
        const shown = inv.payLink.replace(/^https?:\/\//, '').slice(0, 60);
        const w = d.text(shown, M, y + 14, { size: 9.5, color: '#2a5bd7' });
        d.line(M, y + 16, M + w, y + 16, { color: '#2a5bd7', lw: 0.5 });
        d.link(M, y + 4, w, 14, /^https?:/.test(inv.payLink) ? inv.payLink : 'https://' + inv.payLink);
        y += 34;
      }
    }

    // payment line and notes
    const say = (text, o = {}) => {
      for (const ln of d.wrap(text, y < qrBottom ? textW : R - M, o.size || 9.5, o.bold)) {
        if (y > H - 70) { footer(pageNo++); d.addPage(); y = 60; }
        d.text(ln, M, y, { size: o.size || 9.5, bold: o.bold, color: o.color || grey }); y += 14;
      }
      y += 8;
    };
    if (isCredit && inv.creditFor) say(fill(L.creditFor, { number: inv.creditForNumber || '' }), { color: ink });
    if (!isQuote && !isCredit && s.iban && balance > 0) {
      say(fill(L.pay, { total: money(balance), due: date(inv.dueDate), iban: s.iban + (s.bic ? ` (${L.bic} ${s.bic})` : ''), name: s.businessName, number: inv.number }), { color: ink });
    }
    if (isQuote && inv.validUntil) say(fill(L.validNote, { valid: date(inv.validUntil) }), { color: ink });
    if (s.docLang === 'ja' && !inv.reverseCharge && (inv.items || []).some((it) => BW.num(it.vat) === 8)) say('※は軽減税率（8%）の対象です。');
    if (inv.notes) say(inv.notes);
    y = Math.max(y, qrBottom);
    footer(pageNo);
    return d.blob(`${title} ${inv.number}`);
  };
})();
