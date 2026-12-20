({ werte: W, embleme: { emblem }, bausteine: B }) => {
  // The training mode in the hub window (W-0023), part 1: a fourth tile on the start screen and a first page with the
  // player's 1v1 rank and a 1v2 match. The tile only shows once the main process has sent the training's data,
  // so never outside the dev app until the play test.
  const { t, h, svg, sprache } = B;
  const STUFE = ['I', 'II', 'III'];
  // The real Rocket League ranks as the game calls them in each language. Kept here, because "Champion" already
  // stands in the dictionary with another meaning.
  const RL = {
    en: ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Champion', 'Grand Champion', 'Supersonic Legend'],
    de: ['Bronze', 'Silber', 'Gold', 'Platin', 'Diamant', 'Champion', 'Grand Champion', 'Supersonic Legend'],
    es: ['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Campeón', 'Gran Campeón', 'Leyenda Supersónica'],
    pt: ['Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Campeão', 'Grão-Campeão', 'Lenda Supersônica'],
    fr: ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant', 'Champion', 'Grand Champion', 'Légende Supersonique'],
    ar: ['برونزي', 'فضي', 'ذهبي', 'بلاتيني', 'ماسي', 'بطل', 'البطل الأكبر', 'أسطورة سوبرسونيك'],
  };
  // The even formats for now; outnumbered and outnumbering come later.
  const FORMATE = ['1v1', '2v2', '3v3'];
  let daten = null, offen = false;
  const wahl = Object.fromEntries(FORMATE.map((k) => [k, { rl: 2, stufe: 0 }])), weiss = Object.fromEntries(FORMATE.map((k) => [k, false]));
  const rlVon = (k) => (weiss[k] ? null : { ...wahl[k] });
  const SPIELEN = { '1v1': () => t('Play 1v1'), '2v2': () => t('Play 2v2'), '3v3': () => t('Play 3v3') };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const senden = (x) => console.log(`rlhu-training:${JSON.stringify(x)}`);
  const rang = (s) => { const r = W.rangVon(s); return `${t(W.RAENGE[r.t].name)}${r.t === 7 ? '' : ` ${STUFE[r.s]}`}`; };
  const bild = (s, groesse) => {
    const r = W.rangVon(s), el = svg(emblem(r.t, r.s, W.RAENGE[r.t].farbe, groesse).replace(/^<svg[^>]*>|<\/svg>$/g, ''), '-6 -8 112 124');
    el.setAttribute('width', groesse); el.setAttribute('height', Math.round(groesse * 1.16));
    return el;
  };
  // Some of our elements carry the hub's own classes too, so they look like its start screen.
  const wie = (el, klassen) => { el.className = `${klassen} ${el.className}`.trim(); return el; };

  // ---- The tile, between Kick Off and the World Editor ----
  const kachel = () => `<button type="button" class="pm-tile pm-door-training" data-rlhu-training="1"><span class="pm-art" aria-hidden="true"></span><span class="pm-text">`
    + `<span class="pm-title">${esc(t('Training'))}</span><span class="pm-desc">${esc(t('Against bots at your level, from 1v1 to 2v3. With progress'))}</span></span></button>`;
  const tuer = window.preDoorHtml;
  if (typeof tuer === 'function') {
    window.preDoorHtml = function () {
      const html = tuer.apply(this, arguments), welt = '<button class="pm-tile pm-door-world"';
      if (!daten || !html.includes(welt)) return html;
      return html.replace(welt, kachel() + welt).replace('pm-wrap pm-three', 'pm-wrap pm-three rlhu-t-vier').replace('pm-tiles three', 'pm-tiles three rlhu-t-vier');
    };
  }

  // ---- The page: one row per format, the real RL rank in, the training rank out, and Play ----
  function zeile(k) {
    const f = daten.formate[k], namen = RL[sprache()] || RL.en, w = wahl[k], start = weiss[k] ? null : W.start(k, w);
    const neu = (aenderung) => () => { Object.assign(w, aenderung); weiss[k] = false; seite(); };
    const chip = (name, i) => h(`button.chip${!weiss[k] && w.rl === i ? '.an' : ''}`, { 'data-rl': i, onclick: neu({ rl: i }) }, name);
    const stufe = (s, i) => h(`button.stufe${!weiss[k] && w.stufe === i ? '.an' : ''}`, { 'data-stufe': i, onclick: neu({ stufe: i }) }, s);
    // A format already played shows its training rank, one not yet played the rank it would start at.
    const kasten = f
      ? h('div.ziel', null, bild(f.s, 70), h('div', null, h('small', null, t('Your training rank')), h('b', null, rang(f.s)),
        h('span.mehr', null, t('{n} points', { n: Math.floor((f.s % 1) * 100) }), f.tests ? ` · ${t('{n} test matches left', { n: f.tests })}` : '')))
      : h('div.ziel', null, start ? bild(start.s, 70) : h('div.frage', null, '?'), h('div', null, h('small', null, t('You start as')), h('b', null, start ? rang(start.s) : t('After the test matches'))));
    return h('div.zeile', null,
      h('div.art', null, h('b', null, k)),
      h('div.wahl', null, h('div.chips', null, namen.map(chip)), h('div.unten', null, h('div.seg', null, STUFE.map(stufe)),
        h(`button.weiss${weiss[k] ? '.an' : ''}`, { onclick: () => { weiss[k] = !weiss[k]; seite(); } }, h('i'), t('Not sure: the test matches decide')))),
      kasten,
      h('button.spielen', { onclick: () => spielen(k) }, SPIELEN[k]()));
  }

  function seite() {
    const app = document.getElementById('app');
    if (!app || !daten) return;
    offen = true;
    // The language on the page itself, so Arabic texts can run right to left inside the hub's left-to-right layout.
    app.replaceChildren(wie(h('div.seite', { lang: sprache() },
      h('div.breit', null,
        wie(h('div', null, wie(h('span', null, 'RL Career Hub'), 'pm-crumb-b'), wie(h('span', null, '›'), 'pm-crumb-sep'), wie(h('span', null, t('Training')), 'pm-crumb-a')), 'pm-crumb'),
        h('div.feld', null,
          h('h1', null, t('Your rank in Rocket League')),
          h('p', null, t('The training has its own ranks. Your rank from Rocket League only sets where you start, then the assessor learns from every game.')),
          FORMATE.map(zeile)),
        h('div.fuss', null,
          h('button.zurueck', { onclick: () => { offen = false; if (window.render) window.render(); } }, t('Back')),
          h('span.luft'),
          h('button.hell', { onclick: () => senden({ art: 'einrichten', rl: Object.fromEntries(FORMATE.map((k) => [k, rlVon(k)])) }) }, t('Save'))))), 'pm'));
  }

  let startet = false; // one start at a time, a double click must not start two matches
  async function spielen(k) {
    if (startet) return;
    startet = true;
    let r;
    // The rank chosen on the page goes along, even if it was not saved.
    try { r = await window.hub.kickoffStart({ rlhuTraining: { format: k, rl: { [k]: rlVon(k) } }, bestOf: 1 }); } catch (e) { r = { ok: false, error: e && e.message }; }
    startet = false;
    if (!r || !r.ok) { if (window.showToast) window.showToast((r && r.error) || t('Training'), 'error'); return; }
    offen = false;
    // The hub keeps its data in its own S; with it the start screen turns into the match screen.
    try { S = r; } catch { /* another hub: render shows what it has */ }
    if (window.render) window.render();
  }

  document.addEventListener('click', (e) => {
    const ziel = e.target && e.target.closest && e.target.closest('[data-rlhu-training]');
    if (!ziel) return;
    if (e.stopPropagation) e.stopPropagation();
    seite();
  }, true);

  // The main process answers with the data; the first answer brings the tile.
  window.__rlhuTraining = (d) => {
    const erst = !daten;
    daten = d;
    if (erst) for (const k of FORMATE) { const r = d && d.rl && d.rl[k]; if (r) wahl[k] = { rl: r.rl, stufe: r.stufe }; weiss[k] = !!(d && d.rl && k in d.rl && !r); }
    if (offen) seite(); else if (erst && window.render) window.render();
  };
  senden({ art: 'laden' });
}
