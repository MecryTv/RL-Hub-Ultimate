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

  // ---- Recorded games: for the career's Replays and the training's match report ----
  const uhr = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  // The field from above, our goal on the left. bahn: ball positions [along, across] in Unreal units,
  // innen: what lies on the field, in the picture's own units.
  function feld(bahn, klasse = 'feld', innen = '') {
    const x = (a) => Math.round(450 + (a / 5120) * 430), y = (b) => Math.round(200 + (b / 4096) * 180);
    const weg = (bahn || []).map(([a, b], i) => `${i ? 'L' : 'M'}${x(a)},${y(b)}`).join(' ');
    const ende = bahn && bahn.length ? bahn[bahn.length - 1] : null;
    const el = svg(`<path d="M60,20 H840 L880,60 V340 L840,380 H60 L20,340 V60 Z" fill="#1b2b41" stroke="#4f6c93" stroke-width="3"/>${innen}<line x1="450" y1="20" x2="450" y2="380" stroke="#4f6c93" stroke-width="2"/><circle cx="450" cy="200" r="55" fill="none" stroke="#4f6c93" stroke-width="2"/><rect x="2" y="150" width="18" height="100" fill="#2f6fd6"/><rect x="880" y="150" width="18" height="100" fill="#ff8a3d"/>${weg ? `<path d="${weg}" fill="none" stroke="#ffd257" stroke-width="7" stroke-linecap="round" stroke-dasharray="2 14"/>` : ''}${ende ? `<circle cx="${x(ende[0])}" cy="${y(ende[1])}" r="13" fill="#fff" stroke="#ffd257" stroke-width="5"/>` : ''}`, '0 0 900 400');
    el.setAttribute('class', `${VOR}${klasse}`);
    return el;
  }
  // Pressure: above the line we push, below they do.
  function druckKurve(werte) {
    if (!werte || !werte.length) return null;
    const n = werte.length, punkte = (vorz) => werte.map((v, i) => `L${Math.round((i / (n - 1 || 1)) * 1000)},${50 - Math.max(0, vorz * v) * 0.45}`).join(' ');
    const el = svg(`<path d="M0,50 ${punkte(1)} L1000,50 Z" fill="#24c6dc" opacity="0.75"/><path d="M0,50 ${punkte(-1)} L1000,50 Z" fill="#ff8a3d" opacity="0.7" transform="translate(0,100) scale(1,-1)"/>`, '0 0 1000 100');
    el.setAttribute('class', `${VOR}druck`);
    el.setAttribute('preserveAspectRatio', 'none');
    return el;
  }
  // The goals of a game (k) on its time, each with a button that plays it from there, and the pressure below. ohne: no replay to open.
  function torleiste(k, { klick, ohne }) {
    const ich = k.ich != null ? k.spieler[k.ich].team : 0, dauer = Math.max(k.dauer || 0, 60), stand = [0, 0];
    let zuletzt = -5; // a name in the first six percent would be cut off at the edge
    const marken = k.tore.map((g) => {
      const wo = Math.min(100, Math.max(0, ((g.t - k.start) / dauer) * 100)), eng = wo - zuletzt < 11;
      zuletzt = eng ? zuletzt : wo;
      const wir = g.team === ich;
      stand[wir ? 0 : 1]++;
      const wer = g.schuetze >= 0 && k.spieler[g.schuetze] ? k.spieler[g.schuetze].name : t('Own goal');
      // Goals close to the one before keep only their score, the name is in the tooltip.
      const text = `${wer} · ${uhr(g.t - k.start)}`, dreieck = svg('<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>', '0 0 24 24');
      dreieck.setAttribute('class', `${VOR}ic`);
      return h(`div.tor.${wir ? 'wir' : 'sie'}`, { style: { 'inset-inline-start': `${wo}%` } },
        h('button.pl', { onclick: () => klick(g.t), disabled: ohne, 'aria-label': `${t('Watch in game')}: ${text}`, title: text }, dreieck),
        h('b', { dir: 'ltr' }, stand.join(':')), h('small', eng ? { 'aria-hidden': 'true', style: { visibility: 'hidden' } } : null, text));
    });
    const minuten = Array.from({ length: Math.floor(dauer / 60) + 1 }, (_, m) => h('span', { style: { 'inset-inline-start': `${((m * 60) / dauer) * 100}%` } }, `${m}:00`));
    return [h('div.leiste', null, marken, h('div.achse', null, minuten)), druckKurve(k.druck)];
  }

  return { uhr, feld, torleiste, VOR, sprache, t, ort, zahl, geld, platz, reihe, h, einzeln, englisch, bild, ersatz, svg, gesicht, wappen, kasten, paare };
}
