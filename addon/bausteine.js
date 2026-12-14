(worte, VOR) => {
  // Building blocks for our parts of the hub window: elements, language, pictures. Uses the hub's data (S), images (logoSrc, photoOf) and dictionary (I18N).
  const sprache = () => window.I18N.getLanguage();
  // In Arabic a name like "Atow." would show its dot in front. An invisible mark behind it keeps it at the end.
  // Not in an Arabic sentence that ends with a Latin word: that dot belongs to the sentence.
  const halte = (x) => (typeof x === 'string' && sprache() === 'ar' && !/[\u0600-\u06ff]/.test(x) ? x.replace(/[A-Za-z][.!?)]+$/, '$&\u200e') : x);
  const fuelle = (text, werte) => text.replace(/\{(\w+)\}/g, (_, k) => halte(werte[k]) ?? '');
  const t = (text, werte = {}) => (worte[text] ? fuelle(worte[text][sprache()] || text, werte) : window.I18N.tl(text, werte));
  const ort = () => window.I18N.localeOf(sprache());
  const zahl = (n) => new Intl.NumberFormat(ort()).format(n || 0);
  const geld = (n) => new Intl.NumberFormat(sprache() === 'ar' ? 'en-US' : ort(), { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n || 0);
  const platz = (n) => window.I18N.ordinal(n);
  const reihe = (...teile) => teile.filter(Boolean).map(halte).join(sprache() === 'ar' ? '، ' : ', ');

  // h('div.box.gross', { title: 'x', onclick: f }, kind, 'Text')
  function h(wahl, attr, ...kinder) {
    const [tag, ...klassen] = wahl.split('.');
    const el = document.createElement(tag);
    el.className = klassen.map((k) => VOR + k).join(' ');
    if (tag === 'button') el.type = 'button';
    for (const [k, v] of Object.entries(attr || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') Object.entries(v).forEach(([n, w]) => el.style.setProperty(n, w));
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kinder.flat(Infinity).filter((k) => k != null && k !== false).map(halte));
    return el;
  }
  // For buttons that give way to another one in the same place: the second click of a double click was not meant for the new one.
  const einzeln = (f) => (e) => { if (!(e.detail > 1)) f(e); };
  const englisch = (text) => h('span.en', { dir: 'ltr' }, text);
  const bild = (src, klasse) => h(`img.${klasse}`, { src, alt: '' });
  // A few clubs name a logo that the hub does not ship. Then they look like a club without one.
  const ersatz = (img, el, ohne) => { img.addEventListener('error', () => el.replaceWith(ohne())); return el; };

  const svg = (inhalt, box = '0 0 48 48') => new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" aria-hidden="true">${inhalt}</svg>`, 'image/svg+xml').documentElement;

  const initialen = (name) => String(name || '?').trim().slice(0, 1).toUpperCase();
  function gesicht(id, name, ich, klasse) {
    const eigenes = ich && S.social && S.social.profile && S.social.profile.avatar;
    const foto = !ich && photoOf(id);
    const src = eigenes || (foto && (foto.src || 'players/' + encodeURIComponent(foto.file)));
    if (!src) return h(`span.${klasse}.ohne`, null, initialen(name));
    const el = bild(src, klasse);
    if (foto) el.style.objectPosition = `${foto.x}% ${foto.y}%`;
    return el;
  }
  function wappen(logo, name, klasse) {
    const ohne = () => h(`span.${klasse}.ohne`, null, initialen(name));
    if (!logo) return ohne();
    const hell = (S.logoLums || {})[logo], el = bild(logoSrc(logo), hell != null && hell < 0.34 ? `${klasse}.aufhell` : klasse);
    return ersatz(el, el, ohne);
  }

  const kasten = (titel, ...inhalt) => h('section.bx', null, titel && h('h4', null, titel), ...inhalt);
  const paare = (zeilen) => h('dl.kv', null, zeilen.filter(Boolean).flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)]));

  return { VOR, sprache, t, ort, zahl, geld, platz, reihe, h, einzeln, englisch, bild, ersatz, svg, gesicht, wappen, kasten, paare };
}
