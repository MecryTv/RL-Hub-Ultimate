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
  let daten = null, offen = false, wahl = { rl: 2, stufe: 0 }, weiss = false;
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

  // ---- The page ----
  function seite() {
    const app = document.getElementById('app');
    if (!app || !daten) return;
    offen = true;
    const f = daten.formate['1v1'], namen = RL[sprache()] || RL.en, start = weiss ? null : W.start('1v1', wahl);
    const neu = (aenderung) => () => { Object.assign(wahl, aenderung); weiss = false; seite(); };
    const chip = (name, i) => h(`button.chip${!weiss && wahl.rl === i ? '.an' : ''}`, { 'data-rl': i, onclick: neu({ rl: i }) }, name);
    const stufe = (s, i) => h(`button.stufe${!weiss && wahl.stufe === i ? '.an' : ''}`, { 'data-stufe': i, onclick: neu({ stufe: i }) }, s);
    const kasten = (s, oben, unten) => h('div.ziel', null, s == null ? h('div.frage', null, '?') : bild(s, 70), h('div', null, h('small', null, oben), h('b', null, unten)));
    // The language on the page itself, so Arabic texts can run right to left inside the hub's left-to-right layout.
    app.replaceChildren(wie(h('div.seite', { lang: sprache() },
      h('div.breit', null,
        wie(h('div', null, wie(h('span', null, 'RL Career Hub'), 'pm-crumb-b'), wie(h('span', null, '›'), 'pm-crumb-sep'), wie(h('span', null, t('Training')), 'pm-crumb-a')), 'pm-crumb'),
        h('div.feld', null,
          h('h1', null, t('Your rank in Rocket League')),
          h('p', null, t('The training has its own ranks. Your rank from Rocket League only sets where you start, then the assessor learns from every game.')),
          h('div.zeile', null,
            h('div.art', null, h('b', null, '1v1')),
            h('div.wahl', null, h('div.chips', null, namen.map(chip)), h('div.unten', null, h('div.seg', null, STUFE.map(stufe)),
              h(`button.weiss${weiss ? '.an' : ''}`, { onclick: () => { weiss = !weiss; seite(); } }, h('i'), t('Not sure: the test matches decide')))),
            kasten(start && start.s, t('You start as'), start ? rang(start.s) : t('After the test matches')))),
        f && h('div.feld.stand', null,
          kasten(f.s, t('Your 1v1 training rank'), rang(f.s)),
          h('p', null, t('{n} points', { n: Math.floor((f.s % 1) * 100) }), f.tests ? ` · ${t('{n} test matches left', { n: f.tests })}` : '')),
        h('div.fuss', null,
          h('button.zurueck', { onclick: () => { offen = false; if (window.render) window.render(); } }, t('Back')),
          h('span.luft'),
          h('button.hell', { onclick: () => senden({ art: 'einrichten', rl: { '1v1': weiss ? null : { ...wahl } } }) }, t('Save')),
          h('button.spielen', { onclick: spielen }, t('Play 1v2'))))), 'pm'));
  }

  let startet = false; // one start at a time, a double click must not start two matches
  async function spielen() {
    if (startet) return;
    startet = true;
    let r;
    // The rank chosen on the page goes along, even if it was not saved.
    try { r = await window.hub.kickoffStart({ rlhuTraining: { format: '1v2', rl: { '1v1': weiss ? null : { ...wahl } } }, bestOf: 1 }); } catch (e) { r = { ok: false, error: e && e.message }; }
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
    const r = d && d.rl && d.rl['1v1'];
    if (erst) { if (r) wahl = { rl: r.rl, stufe: r.stufe }; weiss = !!(d && d.rl && '1v1' in d.rl && !r); }
    if (offen) seite(); else if (erst && window.render) window.render();
  };
  senden({ art: 'laden' });
}
