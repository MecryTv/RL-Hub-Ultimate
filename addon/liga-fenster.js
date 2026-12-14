(w) => {
  // The page "League" in the tab "Ultimate": overview, groups, bracket and draw. w are the tools of ultimate-fenster.js, M the rules (liga.js).
  // Decides nothing: draws and results are in the save, the draw is only shown once more, club by club.
  const { R, M: L, t, h, einzeln, zahl, geld, datum, reihe, prozent, sprache, svg, icon, foto, logo, karte, C, rl, heute, spieler, club, tu, sage, frei, zeichne, imMatch, sichtbar, spielen, simulieren } = w;
  const BUCH = 'ABCD', TITEL = { meister: ['Champion', 'gold'], finalist: ['Finalist', 'silber'], mvp: ['Best player of the season', 'lila'], tore: ['Top scorer', 'rot'], vorlagen: ['Most assists', 'blau'], paraden: ['Most saves', 'gruen'], ungeschlagen: ['Unbeaten', 'weiss'] };
  const ANSICHT = { uebersicht: 'Overview', gruppen: 'Groups', baum: 'Bracket', los: 'Draw' };
  const RUHIG = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ui = { sicht: 'uebersicht', div: null, n: null, laeuft: false, gelesen: null, versucht: null };
  let uhr = null, kraft = null;

  const l = () => rl().liga, mein = () => C().userTeamId, meine = () => L.divisionVon(l(), mein()), D = () => l().div[meine()] || null, gruppe = () => L.gruppeVon(D(), mein());
  const iso = (text) => (sprache() === 'ar' ? `\u2066${text}\u2069` : text), kurz = (tag) => datum(tag, { day: 'numeric', month: 'short' });
  const vorzeichen = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`, gebiet = (id) => (C().regions || []).find((r) => r.id === club(id).region) || { id: club(id).region || '', name: '' }, gebietName = (id) => { const { name } = gebiet(id); return name ? t(name) : ''; };
  // Strength of all clubs, worked out once per state of the career.
  const staerke = (id) => { if (!kraft || kraft.s !== S) kraft = { s: S, alle: new Map(L.welt(C()).map((c) => [c.id, c.s])) }; return kraft.alle.get(id) || 0; };
  // The three who play for a club. Mine are always me and the best two others.
  const drei = (id) => { const fx = partie(), leute = R.kader(C(), id).map((p) => p.id), mich = C().userPlayerId; return fx && fx.lineups[id] ? fx.lineups[id] : (id === mein() ? [mich, ...leute.filter((x) => x !== mich)] : leute).slice(0, 3); };
  const staerkeDrei = (id) => { const l = drei(id).map(spieler).filter(Boolean); return l.length ? l.reduce((n, p) => n + p.rating + (p.form || 0), 0) / l.length : 0; };
  const platz = (id = mein(), d = D()) => L.ordnen(d.g[L.gruppeVon(d, id)], d.tab).indexOf(id) + 1;
  const partie = () => (l().offen && (C().fixtures || []).find((f) => f.rlhu === l().offen.id)) || null;
  // My match in a round of the tree, and whoever I play there.
  const ko = (r) => L.koPartie(D(), mein(), r), anderer = (m) => (m[0] === mein() ? m[1] : m[0]), gewonnen = (m) => (m[0] === mein()) === (m[2] > m[3]);
  const runde = (r) => t(L.RUNDEN[r]), gelesen = () => (l().ergebnis ? `${S.saveId}|${heute()}` : null);

  // The two leagues of a season: which one, and when the next one begins
  const liga = (teil = l().teil, jahr = l().jahr) => t(teil === 'spring' ? 'Spring {y}' : 'Fall {y}', { y: String(jahr) }), diese = (x) => x.season === l().season && x.teil === l().teil;
  const frueh = () => L.termine(R.turniere(C()), 'spring');
  const danach = () => { const f = l().teil === 'fall' && frueh(); return f ? t('The next league begins on {date}.', { date: datum(f.los1) }) : t('The next league begins in October.'); };

  // ---- Small parts ----
  const knopf = (klasse, rolle, f, text, mehr = {}) => h(`button.${klasse}`, { 'data-f': rolle, onclick: f, ...mehr }, text);
  const gehe = (sicht) => () => { if (sicht !== ui.sicht) aus(); Object.assign(ui, { sicht, div: meine(), n: null }); zeichne(); };
  const stand = (a, b) => h('span.li-st', null, h('i', null, zahl(a)), ':', h('i', null, zahl(b)));
  const region = (id) => h('small.li-rg', { dir: 'ltr', title: gebietName(id) }, gebiet(id).short || String(gebiet(id).id).toUpperCase());
  const wappen = (id, klasse = '') => logo(id, `li-lo${klasse}`);
  const schild = (k, klein, div = meine(), jahr = l().jahr, teil = l().teil) => h(`span.li-sch.li-f-${TITEL[k][1]}${klein ? '.li-klein' : ''}`, { dir: 'ltr' }, !klein && h('b', null, (spieler(C().userPlayerId) || {}).name), h('em', null, L.titelText(k, div, jahr, teil)));
  const pokal = (klasse = '') => {
    const el = svg('<defs><linearGradient id="rlhu-li-gold" x1="0" x2="1"><stop offset="0" stop-color="#8a5a10"/><stop offset=".28" stop-color="#ffe9a0"/><stop offset=".55" stop-color="#e0a52c"/><stop offset="1" stop-color="#7d4e0c"/></linearGradient></defs><path d="M30 22C8 20 8 58 40 62M90 22c22-2 22 36-10 40" fill="none" stroke="url(#rlhu-li-gold)" stroke-width="7" stroke-linecap="round"/><path d="M28 10h64c0 44-12 66-32 66S28 54 28 10z" fill="url(#rlhu-li-gold)"/><ellipse cx="60" cy="10" rx="32" ry="5" fill="#6d430a"/><path d="M54 74h12l3 22H51z" fill="url(#rlhu-li-gold)"/><path d="M38 96h44l5 12H33z" fill="url(#rlhu-li-gold)"/><rect x="28" y="108" width="64" height="16" rx="2" fill="#20242e"/><rect x="42" y="112" width="36" height="8" rx="1" fill="url(#rlhu-li-gold)"/>', '0 0 120 130');
    el.setAttribute('class', `${w.VOR}li-po${klasse ? ` ${w.VOR}${klasse}` : ''}`);
    return el;
  };
  function tabelle(d, g, klein) {
    return h(`table.li-tab${klein ? '.li-klein' : ''}`, null, h('thead', null, h('tr', null, h('th'), h('th', { scope: 'col' }, t('Club')), !klein && h('th.li-m', { scope: 'col' }, t('Form')), h('th.li-z', { scope: 'col' }, t('Diff.')), h('th.li-z', { scope: 'col' }, t('Points')))),
      h('tbody', null, L.ordnen(g, d.tab).map((id, i) => {
        const z = d.tab[id];
        return h(`tr${id === mein() ? '.li-ich' : ''}${i < L.WEITER ? '.li-oben' : ''}${i === g.length - 1 && l().div.indexOf(d) < l().div.length - 1 ? '.li-unten' : ''}`, null, h('td.li-p', null, h('span', null, zahl(i + 1))),
          h('td', null, h('span.li-cl', null, wappen(id), h('b', { title: club(id).name }, club(id).name), region(id))),
          !klein && h('td.li-m', null, h('span.li-form', { dir: 'ltr' }, z[6].map((f) => h(f ? 'i.li-g' : 'i.li-v')))), h('td.li-z', { dir: 'ltr' }, vorzeichen(z[4])), h('td.li-z', null, h('strong', null, zahl(z[3]))));
      })));
  }
  const zonen = (d) => h('p.li-zo', null, h('span.li-oben', null, t('Bracket, places 1 to 4')), l().div.indexOf(d) < l().div.length - 1 && h('span.li-unten', null, t('Relegation')));
  // Two clubs with the score or "VS" between them.
  const zeile = (a, b, mitte) => h(`li${[a, b].includes(mein()) ? '.li-ich' : ''}`, null, h('span.li-l', null, h('b', null, club(a).name), wappen(a)), mitte || h('span.li-st.li-vs0', null, 'VS'), h('span.li-r', null, wappen(b), h('b', null, club(b).name)));
  const ergebnisse = (k) => h('ul.li-er', null, (l().letzte[k] || []).map(([a, b, x, y]) => zeile(a, b, stand(x, y))));
  const koListe = (r, ohne) => h('ul.li-er', null, D().baum[r].filter((m) => m !== ohne).sort((x, y) => y.includes(mein()) - x.includes(mein())).slice(0, 4).map((m) => zeile(m[0], m[1], m[2] != null && stand(m[2], m[3]))));

  // ---- The match, before and after ----
  function seiteVon(id, klein) {
    return h('div.li-se', null, wappen(id, '.li-gross'), h('h4', null, club(id).name), h('p', null, gebietName(id)), h('p', null, t('Strength {n}', { n: zahl(Math.round(staerkeDrei(id))) })),
      !klein && h('ul', null, drei(id).map((x) => h('li', null, foto(x, 'li-fo'), h('b', null, (spieler(x) || { name: '?' }).name), h('span', null, zahl((spieler(x) || {}).rating))))));
  }
  function gegen(g, siege, klein) {
    const wissen = rl().wissen[g] || { wir: 0, sie: 0 }, vorteil = Math.min(3, R.bonusStufe(rl().abst) + (wissen.wir >= 80 ? 1 : 0)) - (wissen.sie >= 80 ? 1 : 0);
    return h('div.li-vs', null, seiteVon(mein(), klein), h('div.li-mi', null, h('strong', null, 'VS'), h('p', null, t('Best of {n}', { n: siege * 2 - 1 })), h('p', null, t('Chance to win: {n}', { n: prozent(Math.round(L.serienchance(staerkeDrei(mein()) + vorteil - staerkeDrei(g), siege) * 100)) }))), seiteVon(g, klein));
  }
  const ti = (klein, gross, klasse = '') => h('div.li-ti', null, h('small', null, klein), h(`h2${klasse}`, null, gross));
  function heuteSpielen() {
    const fx = partie(), { art, n } = l().offen, g = fx.awayId, laeuft = imMatch(), angefangen = fx.games.length > 0, siege = (fx.bestOf + 1) / 2;
    const andere = art === 'tag' ? paarungen(n).filter((p) => !p.includes(mein())) : null;
    return [ti(art === 'ko' ? datum(heute()) : t('Matchday {n}', { n: zahl(n + 1) }), art === 'ko' ? runde(n) : datum(heute())), angefangen ? h('div.li-vs.li-erg', null, seiteVon(mein(), true), h('div.li-mi', null, h('strong', null, stand(fx.homeWins, fx.awayWins)), h('p', null, t('Best of {n}', { n: fx.bestOf }))), seiteVon(g, true)) : gegen(g, siege, art === 'ko' && n < 3),
      laeuft ? h('p.li-hi', null, t('The result comes here by itself.')) : h('div.li-kn', null, knopf('bt.haupt', 'spielen', () => spielen(fx.id), angefangen ? t('Continue') : t('Start in game')), knopf('bt.li-zweit', 'sim', () => simulieren(fx.id), t('Simulate'))),
      (andere ? andere.length > 0 : n < 3) && h('h4', null, t('Also today')), andere ? h('ul.li-er', null, andere.map(([a, b]) => zeile(a, b))) : n < 3 && koListe(n, ko(n))];
  }
  const paarungen = (k) => { const g = D().g[gruppe()]; return (L.spielplan(g.length)[k] || []).map(([a, b]) => [g[a], g[b]]); };
  function nachDemSpiel() {
    const e = l().ergebnis, sieg = e.wir > e.sie, istKo = e.art === 'ko', finale = istKo && e.n === 3, weiter = () => { ui.gelesen = gelesen(); zeichne(); };
    sage(`${istKo ? runde(e.n) : t('Matchday {n}', { n: zahl(e.n + 1) })}:`, t(sieg ? 'Won' : 'Lost'), `${e.wir}:${e.sie}`);
    return [ti(istKo ? runde(e.n) : t('Matchday {n}', { n: zahl(e.n + 1) }), finale ? t(sieg ? 'You are champions' : 'You lost the final') : istKo ? (sieg ? t('Into the next round') : t('Out in: {round}', { round: runde(e.n) })) : t(sieg ? 'Won' : 'Lost'), sieg ? '.gut' : '.li-ab'),
      h('div.li-vs.li-erg', null, seiteVon(mein(), true), h('div.li-mi', null, h('strong', null, stand(e.wir, e.sie)), e.punkte != null && h('p', null, t('{n} points', { n: iso(`+${e.punkte}`) }))), seiteVon(e.gegner, true)),
      h('p.li-hi', null, e.ich && t('You: goals {a}, assists {b}, saves {c}', { a: zahl(e.ich[1]), b: zahl(e.ich[2]), c: zahl(e.ich[3]) }), e.ich && h('br'), e.mvp != null && t('Best player: {name}', { name: (spieler(e.mvp) || { name: '?' }).name }), istKo && !finale && !sieg && [h('br'), t('The bracket goes on without you. The final is on {date}.', { date: datum(l().termine.ko[3]) })]),
      h('div.li-kn', null, knopf('bt.haupt', 'weiter', einzeln(weiter), t('Go on')), istKo && knopf('bt.li-zweit', 'zum-baum', gehe('baum'), t('Bracket'))),
      h('h4', null, istKo ? runde(e.n) : t('Results of matchday {n}', { n: zahl(e.n + 1) })), istKo ? koListe(e.n) : ergebnisse(e.n)];
  }
  function saisonEnde() {
    const d = D(), i = meine(), meineTitel = l().titel.filter(diese), letzte = [3, 2, 1, 0].find((r) => ko(r)), sieg = letzte === 3 && gewonnen(ko(3)), hoch = i > 0 && letzte >= 2, runter = !hoch && i < l().div.length - 1 && platz() === d.g[gruppe()].length;
    return h('div.li-en', null, sieg && pokal(), h('h2', null, sieg ? t('You are champions') : letzte === 3 ? t('You lost the final') : letzte == null ? t('Out after the groups') : t('Out in: {round}', { round: runde(letzte) })),
      (i > 0 || runter) && h(`p${hoch ? '.gut' : ''}`, null, hoch ? t('You go up to division {n}', { n: zahl(i) }) : runter ? t('You go down to division {n}', { n: zahl(i + 2) }) : t('You stay in division {n}', { n: zahl(i + 1) })),
      meineTitel.length ? [h('div.li-schs', null, meineTitel.map((x) => schild(x.k, false, x.div, x.jahr, x.teil))), h('p', null, t('Your titles are in your profile now. Pick one there for Rocket League.'))] : h('p', null, t('No title this time. The next season has a new draw.')), h('p', null, danach()),
      h('div.li-kn', null, knopf('bt.li-zweit', 'zum-baum', gehe('baum'), t('Bracket'))));
  }
  const ansagen = (titel, text, ...knoepfe) => h('div.li-en', null, h('h2', null, titel), text && h('p', null, text), knoepfe.length > 0 && h('div.li-kn', null, knoepfe));
  function mitte() {
    const x = l(), d = D(), { los1, tage, los2, ko: koTage } = x.termine;
    if (x.offen && partie()) return heuteSpielen();
    if (x.ergebnis && ui.gelesen !== gelesen()) return nachDemSpiel();
    // Only until the first matchday with me in it.
    if (x.neu && x.neu === x.tag && x.ko < 4) return h('div.li-en', null, pokal(), h('h2', null, t('The league is already running')), h('p', null, t('Matchdays your group has already played: {n}. From now on you are there.', { n: zahl(x.neu) })), h('div.li-kn', null, knopf('bt.haupt', 'neu', () => tu({ art: 'liga-gesehen', was: 'neu' }), t('Go on')), knopf('bt.li-zweit', 'zum-los', gehe('los'), t('See the draw'))));
    if (!d.g) return ansagen(t('Draw of the groups'), datum(los1));
    if (!x.tag && !x.gesehen.los1) return ansagen(t('Draw of the groups'), t('Every group gets one club out of every pot.'), knopf('bt.haupt', 'zum-los', gehe('los'), t('See the draw')));
    // The league came into the career after the final: nothing of it was mine.
    if (x.zuSpaet) return ansagen(t('This league is already over'), danach(), knopf('bt.li-zweit', 'zum-baum', gehe('baum'), t('Bracket')));
    if (x.ko === 4) return saisonEnde();
    if (d.baum) {
      const m = ko(x.ko);
      if (!x.ko && !x.gesehen.los2) return ansagen(t('Draw of the bracket'), t('Winners meet a fourth, seconds meet a third. Never two clubs of the same group.'), knopf('bt.haupt', 'zum-los', gehe('los'), t('See the draw')));
      if (!m) return ansagen(runde(x.ko), t('The bracket goes on without you. The final is on {date}.', { date: datum(koTage[3]) }), knopf('bt.li-zweit', 'zum-baum', gehe('baum'), t('Bracket')));
      return [ti(datum(koTage[x.ko]), runde(x.ko)), gegen(anderer(m), L.SIEGE[x.ko], x.ko < 3), x.ko > 0 && [h('h4', null, runde(x.ko - 1)), koListe(x.ko - 1)]];
    }
    if (x.tag >= L.SPIELTAGE) return ansagen(t('Draw of the bracket'), datum(los2));
    const g = L.gegnerAm(d, mein(), x.tag);
    return [ti(t('Matchday {n}', { n: zahl(x.tag + 1) }), datum(tage[x.tag])), g == null ? h('p.li-hi', null, t('Your club has no match on this day.')) : gegen(g, 3), x.tag > 0 && [h('h4', null, t('Results of matchday {n}', { n: zahl(x.tag) })), ergebnisse(x.tag - 1)]];
  }
  function naechste() {
    const x = l(), d = D(), liste = [];
    if (d.baum) return null;
    for (let k = x.tag + (x.offen ? 1 : 0); k < L.SPIELTAGE && liste.length < 4; k++) { const g = L.gegnerAm(d, mein(), k); if (g != null) liste.push([x.termine.tage[k], g]); }
    return [h('h4', null, t('Your next matches')), h('ul.li-ns', null, liste.map(([tag, g]) => h('li', null, h('span', null, kurz(tag)), wappen(g), h('b', null, club(g).name), region(g), h('small.li-e', null, t('Place {n}', { n: zahl(platz(g)) })))), h('li', null, h('span', null, kurz(x.termine.los2)), h('b', null, t('Draw of the bracket'))))];
  }

  // ---- The seven titles of the season ----
  function titelStand(k) {
    const x = l(), d = D(), ich = C().userPlayerId, aus = x.tag >= L.SPIELTAGE, { feld } = L.TITEL[k], hat = x.titel.some((y) => y.k === k && diese(y)), von = (name) => ({ art: 'anderer', text: t('Won by {name}', { name }) });
    if (feld) {
      const liste = L.beste(x.st, feld), n = (id) => (x.st[id] ? x.st[id][feld] : 0), vorn = liste[0] === ich, zeige = [liste[0], vorn ? liste[1] : ich].filter((id) => id != null).map((id) => [id, n(id)]);
      if (hat) return { art: 'deins', text: t('Yours'), zeige };
      if (aus && vorn) return { art: 'weg', text: t('Not possible anymore'), zeige }; // the league came into the career after the groups, there are no titles for them then
      if (aus && liste.length) return { ...von((spieler(liste[0]) || { name: '?' }).name), zeige };
      return vorn ? { art: 'fuehrt', text: t('You lead'), zeige } : { art: 'offen', text: liste.length ? t('{n} behind', { n: zahl(n(liste[0]) - n(ich)) }) : t('Still possible'), zeige: liste.length ? zeige : [] };
    }
    if (hat) return { art: 'deins', text: t('Yours') };
    if (k === 'ungeschlagen') return d && d.tab && !d.tab[mein()][2] && !aus ? { art: 'offen', text: t('Still possible') } : { art: d && d.tab ? 'weg' : 'offen', text: t(d && d.tab ? 'Not possible anymore' : 'Still possible') };
    const f = d && d.baum && d.baum[3][0];
    if (f && f[2] != null) return von(club((k === 'meister') === (f[2] > f[3]) ? f[0] : f[1]).name);
    return d && d.baum && !ko(x.ko) ? { art: 'weg', text: t('Not possible anymore') } : { art: 'offen', text: t('Decided on {date}', { date: kurz(x.termine.ko[3]) }) };
  }
  const titelListe = () => h('ul.li-tl', null, Object.keys(TITEL).map((k) => {
    const s = titelStand(k);
    return h(`li.li-t-${s.art}`, null, schild(k, true), h('div', null, h('b', null, t(TITEL[k][0])), h('span', null, s.text)), s.zeige && s.zeige.length > 0 && h('p', null, s.zeige.map(([id, n]) => [foto(id, 'li-fo'), h('span', null, (spieler(id) || { name: '?' }).name), h('strong', null, zahl(n))])));
  }));
  function uebersicht() {
    const d = D();
    if (!d) return h('section.k.li-k2', null, R.meinClub(C()) ? ansagen(t('Your club is not in the league this season.'), t('It joins with the next draw.')) : ansagen(t('You have no club at the moment.')));
    return h('div.li-a', null,
      karte('li-k1', d.g ? t('Group {x}', { x: BUCH[gruppe()] }) : t('Division {n}', { n: zahl(meine() + 1) }), null, d.g ? [tabelle(d, d.g[gruppe()]), zonen(d), naechste()] : h('ul.li-tf.li-alle', null, d.c.slice().sort((a, b) => staerke(b) - staerke(a) || a - b).map((id) => h(`li${id === mein() ? '.li-ich' : ''}`, null, wappen(id), h('b', null, club(id).name), region(id))))),
      h('section.k.li-k2', null, mitte()),
      karte('li-k3', t('Titles of this season'), null, h('p.li-hd', null, t('You wear a title under your name in Rocket League.')), titelListe()));
  }
  function gruppen() {
    const d = l().div[ui.div];
    if (!d.g) return h('section.k.li-k2', null, ansagen(t('Draw of the groups'), datum(l().termine.los1)));
    return [h('div.li-g4', null, d.g.map((g, i) => karte(`li-gk${g.includes(mein()) ? '.li-rahmen' : ''}`, t('Group {x}', { x: BUCH[i] }), null, tabelle(d, g, true)))), h('section.k.li-g5', null, zonen(d))];
  }

  // ---- The tree: eight clubs on each side, the final in the middle. Drawn for 1828 wide. ----
  const BX = [0, 268, 536, 794, 1052, 1320, 1588], BB = 240, BH = 76;
  // bis: while drawing only the first ones are shown.
  function baumBild(d, hoehe = 600, bis = 99) {
    const b = d.baum, y = (r, i) => (hoehe / [8, 4, 2][r]) * (2 * i + 1), kaesten = [], linien = [], px = (n) => `${n}px`;
    const kasten = (r, i, x, oben) => {
      const m = b ? b[r][i] : [null, null, null, null], fertig = m[2] != null;
      kaesten.push(h(`div.li-bm${r === 3 ? '.li-final' : ''}`, { style: { 'inset-inline-start': px(x), top: px(oben - BH / 2) } }, [0, 1].map((k) => {
        const id = r === 0 && i * 2 + k >= bis ? null : m[k], sieg = fertig && m[2 + k] > m[3 - k];
        return h(`div${fertig ? (sieg ? '.li-w' : '.li-x') : ''}${id != null && id === mein() ? '.li-ich' : ''}${r === 0 && i * 2 + k === bis - 1 ? '.li-neu' : ''}`, null, id != null ? [wappen(id), h('b', { title: club(id).name }, club(id).name), fertig ? h('span.li-zahl', null, zahl(m[2 + k])) : region(id)] : h('b.li-o', null, r ? '' : t('To be drawn')));
      })));
    };
    for (let s = 0; s < 2; s++) {
      for (let r = 0; r < 3; r++) {
        const n = [4, 2, 1][r];
        for (let i = 0; i < n; i++) {
          const x = s ? BX[6 - r] : BX[r], oben = y(r, i), m = b && b[r][s * n + i];
          kasten(r, s * n + i, x, oben);
          const x1 = s ? x : x + BB, x2 = s ? BX[5 - r] + BB : BX[r + 1], y2 = r === 2 ? hoehe / 2 : y(r + 1, i >> 1);
          linien.push(`<path${m && m[2] != null && m.includes(mein()) && gewonnen(m) ? ' data-ich="1"' : ''} d="M${x1} ${oben}H${(x1 + x2) / 2}V${y2}H${x2}"/>`);
        }
      }
    }
    kasten(3, 0, BX[3], hoehe / 2);
    const name = (r, x) => h(`small.li-rn${r ? '' : '.li-r0'}`, { style: { 'inset-inline-start': px(x), top: px(y(r, 0) - BH / 2 - (r ? 44 : 26)) } }, r ? [runde(r), h('br'), kurz(l().termine.ko[r])] : reihe(runde(0), kurz(l().termine.ko[0])));
    return h('div.li-ba', { style: { height: px(hoehe) } }, svg(linien.join(''), `0 0 1828 ${hoehe}`), kaesten, [0, 1, 2].flatMap((r) => [name(r, BX[r]), name(r, BX[6 - r])]),
      h('small.li-rn.li-rf', { style: { 'inset-inline-start': px(BX[3]), top: px(hoehe / 2 - BH / 2 - 52) } }, h('b', null, runde(3)), h('br'), kurz(l().termine.ko[3])), pokal('li-mitte'));
  }
  function baumSeite() {
    const d = l().div[ui.div], f = d.baum && d.baum[3][0], sieger = f && f[2] != null && (f[2] > f[3] ? f[0] : f[1]);
    return h('section.k.li-bs', { 'data-rolle': 'baum', tabindex: 0, 'aria-label': t('Bracket') }, baumBild(d), d.baum ? sieger && h('div.li-dr', null, h('h4', null, t('Champion')), h('p.li-sieger', null, wappen(sieger, '.li-mittel'), h('b', null, club(sieger).name)))
      : h('div.li-dr', null, h('h4', null, t('Draw on {date}', { date: datum(l().termine.los2) })), d.g && [h('p', null, t('These clubs would be in right now')), h('div.li-drin', null, d.g.flatMap((g) => L.ordnen(g, d.tab).slice(0, L.WEITER)).map((id) => h(`span${id === mein() ? '.li-ich' : ''}`, { title: club(id).name }, wappen(id))))]));
  }

  // ---- The draw, one club after the other ----
  function losFolge() {
    const d = D();
    return d.baum ? { art: 'los2', f: d.baum[0].flatMap((m) => [m[0], m[1]]).map((id) => [id, null]) } : { art: 'los1', f: d.folge || [] };
  }
  function aus() {
    clearTimeout(uhr);
    uhr = null;
    ui.laeuft = false;
  }
  function fertig() {
    const { art, f } = losFolge();
    aus();
    ui.n = f.length;
    if (l().gesehen[art]) zeichne(); else tu({ art: 'liga-gesehen', was: art });
  }
  function ziehen() {
    const { art, f } = losFolge();
    if (!sichtbar() || ui.sicht !== 'los') { aus(); return; }
    ui.n++;
    if (ui.n >= f.length) { fertig(); return; }
    ui.laeuft = true;
    zeichne();
    clearTimeout(uhr);
    uhr = setTimeout(ziehen, f[ui.n - 1][0] === mein() ? 1300 : art === 'los1' ? 330 : 520);
  }
  function los() {
    const d = D();
    if (!d || !d.g) return h('section.k.li-k2', null, ansagen(t('Draw of the groups'), datum(l().termine.los1)));
    const { art, f } = losFolge(), erste = art === 'los1';
    if (ui.n == null) ui.n = l().gesehen[art] || (erste && l().tag > 0 && !l().neu) || l().ko > 0 ? f.length : 0;
    const n = Math.min(ui.n, f.length), ende = n === f.length, jetzt = n ? f[n - 1] : null, i = f.findIndex(([id]) => id === mein()), gezogen = i >= 0 && i < n, topf = erste && !ende ? Math.floor(n / L.GRUPPEN) : null;
    const starte = () => { aus(); if (RUHIG()) { fertig(); return; } ui.n = 0; ziehen(); };
    const uns = !gezogen ? '' : erste ? t('Your group: {x}', { x: BUCH[f[i][1]] }) : n > (i ^ 1) ? t('Your opponent: {name}', { name: club(f[i ^ 1][0]).name }) : '';
    if (ui.laeuft || ende) sage(uns);
    const links = [h('h3', null, h('span', null, t(erste ? 'Draw of the groups' : 'Draw of the bracket'))), h('p.li-hd', null, t(erste ? 'Every group gets one club out of every pot.' : 'Winners meet a fourth, seconds meet a third. Never two clubs of the same group.')),
      h(`div.li-ku${jetzt && jetzt[0] === mein() ? '.li-kich' : ''}`, null, jetzt ? wappen(jetzt[0], '.li-gross') : h('span.li-frage', null, '?')), h('h2', null, jetzt ? club(jetzt[0]).name : ''), h('p.li-wo', null, jetzt ? reihe(gebietName(jetzt[0]), erste && t('Group {x}', { x: BUCH[jetzt[1]] })) : ''), h('p.li-uns', null, uns),
      h('div.li-kn', null, ende ? [knopf('bt.haupt', 'fertig', gehe('uebersicht'), t('Go on')), knopf('bt.li-zweit', 'nochmal', starte, t('Watch again'))] : ui.laeuft ? knopf('bt.li-zweit', 'ueberspringen', einzeln(fertig), t('Skip')) : knopf('bt.haupt', 'ziehen', starte, t('Start the draw')))];
    if (!erste) return h('div.li-lo2.li-zwei', null, h('section.k.li-lo1', null, links), h('section.k.li-bs', null, h('div.li-kleiner', null, baumBild(d, 830, n))));
    const rest = topf == null ? [] : f.slice(n).filter((_, k) => Math.floor((n + k) / L.GRUPPEN) === topf).map(([id]) => id).sort((a, b) => staerke(b) - staerke(a) || a - b);
    return h('div.li-lo2', null, h('section.k.li-lo1', null, links, h('div.li-topf', null, topf != null && [h('h4', null, t('Pot {n}', { n: zahl(topf + 1) })), h('ul.li-tf', null, rest.map((id) => h('li', null, wappen(id), h('b', null, club(id).name))))])),
      d.g.map((g, k) => karte(`li-gz${gezogen && g.includes(mein()) ? '.li-rahmen' : ''}`, t('Group {x}', { x: BUCH[k] }), null, h('ol', null, g.map((id, p) => {
        const da = f.findIndex((x) => x[0] === id) < n;
        return h(`li${!da ? '.li-leer' : id === mein() ? '.li-ich' : ''}${jetzt && jetzt[0] === id ? '.li-neu' : ''}`, null, da ? [wappen(id), h('b', null, club(id).name), region(id)] : h('small', null, t('Pot {n}', { n: zahl(p + 1) })));
      })))));
  }

  // ---- The page ----
  function leiste() {
    const x = l(), eigen = ['gruppen', 'baum'].includes(ui.sicht);
    return h('div.li-le', null, h('div.seg', { role: 'group', 'aria-label': t('League') }, Object.entries(ANSICHT).map(([k, name]) => knopf('li-an', `sicht-${k}`, gehe(k), t(name), { 'aria-pressed': ui.sicht === k ? 'true' : 'false' }))), h('b', null, 'Ultimate League'),
      h('span', null, reihe(liga(), (eigen || meine() >= 0) && t('Division {n}', { n: zahl((eigen ? ui.div : meine()) + 1) }))), h('span', null, t('Worldwide, {n} clubs', { n: zahl(x.div.reduce((n, d) => n + d.c.length, 0)) })),
      eigen && h('div.seg.li-dw', { role: 'group', 'aria-label': t('Division {n}', { n: '' }) }, x.div.map((_, i) => knopf('li-an', `div-${i}`, () => { ui.div = i; zeichne(); }, zahl(i + 1), { 'aria-pressed': ui.div === i ? 'true' : 'false', 'aria-label': t('Division {n}', { n: zahl(i + 1) }) }))));
  }
  function seite() {
    if (!(l() && l().termine) && !R.meinClub(C())) return karte('', t('League'), null, h('p.leer', null, t('You have no club at the moment.')));
    if (!l()) {
      const versuch = `${S.saveId}|${heute()}`, neu = ui.versucht !== versuch;
      // The league is there by itself. Only a career that has not gone on since the update has to be brought up to date.
      if (neu && frei()) { ui.versucht = versuch; tu({ art: 'start' }); }
      return karte('', t('League'), null, h('p.leer', null, t(neu ? 'Getting everything ready...' : 'This page could not be shown. The rest of the hub is not affected.')));
    }
    if (!l().termine) return karte('', t('League'), null, h('p.leer', null, t('There is no league this season')), h('p.leer', null, t('The calendar has too few free days, or there are too few clubs.')));
    if (ui.div == null || !l().div[ui.div]) ui.div = Math.max(0, meine());
    return h('div.li-s', null, leiste(), { uebersicht, gruppen, baum: baumSeite, los }[ui.sicht]());
  }
  const partieName = (fx) => (fx.stage === 'league' ? 'Ultimate League' : null);
  // For the head of the tab.
  function kopf() {
    const x = l(), d = x && x.termine && D();
    if (!x || !x.termine || !d) return null;
    const { los1, tage, los2, ko: koTage } = x.termine;
    if (!d.g) return { zu: false, titel: t('Draw of the groups'), text: datum(los1) };
    if (x.ko === 4) return { zu: false, titel: t('Season over'), text: danach() };
    if (x.offen) return { zu: false, titel: x.offen.art === 'ko' ? runde(x.offen.n) : t('Matchday {n} today', { n: zahl(x.offen.n + 1) }), text: t('Best of {n}', { n: L.SIEGE[x.offen.art === 'ko' ? x.offen.n : 0] * 2 - 1 }) };
    if (d.baum) return ko(x.ko) ? { zu: false, titel: runde(x.ko), text: t('Next: {date}', { date: datum(koTage[x.ko]) }) } : { zu: false, titel: runde(3), text: datum(koTage[3]) };
    return { zu: false, titel: reihe(t('Place {n}', { n: zahl(platz()) }), t('Group {x}', { x: BUCH[gruppe()] })), text: x.tag >= L.SPIELTAGE ? t('Draw on {date}', { date: kurz(los2) }) : t('Next: {date}', { date: datum(tage[x.tag]) }) };
  }
  // Every day of the league for the hub's calendar: { day: { text, gegner, stand } }. Only days that concern me, in autumn also those of the league in January.
  function kalender() {
    const x = l(), d = x && x.termine && D(), tage = {}, f = x && x.teil === 'fall' && frueh();
    if (f) { tage[f.los1] = { text: t('Draw of the groups') }; f.tage.forEach((tag, k) => { tage[tag] = { text: t('Matchday {n}', { n: zahl(k + 1) }) }; }); }
    if (!d) return tage;
    const { los1, tage: spiele, los2, ko: koTage } = x.termine, mitMir = ([a, b, sa, sb]) => (a === mein() ? `${sa}:${sb}` : b === mein() ? `${sb}:${sa}` : null);
    tage[los1] = { text: t('Draw of the groups') };
    tage[los2] = { text: t('Draw of the bracket') };
    spiele.forEach((tag, k) => {
      const gegner = d.g ? L.gegnerAm(d, mein(), k) : null;
      if (!d.g || gegner != null) tage[tag] = { text: t('Matchday {n}', { n: zahl(k + 1) }), gegner, stand: k < x.tag ? (x.letzte[k] || []).map(mitMir).find(Boolean) : null };
    });
    koTage.forEach((tag, r) => {
      const m = d.baum && ko(r);
      // Out of the tree, or not even in it
      if (d.baum && !m && (r <= x.ko || !ko(x.ko))) return;
      tage[tag] = { text: runde(r), gegner: m ? anderer(m) : null, stand: m && m[2] != null ? mitMir(m) : null };
    });
    return tage;
  }
  return { get titel() { return t('League'); }, seite, kalender, stand: kopf, aus: () => { aus(); ui.n = null; }, partieName };
}
