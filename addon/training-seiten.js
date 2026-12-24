({ h, t, zahl, svg, W, A, emblem, hilfe }) => {
  // The training menu's Performance and Ranks pages (W-0023). The menu (training-fenster.js) hands over its drawing helpers.
  const { wappen, grafik, fragezeichen, rangName, bis, balken, ikon, iso, ABZ, testmatch, platziert, ART, rlNamen, gegnerVon, artName } = hilfe;
  const GLEICH = ['1v1', '2v2', '3v3'], STUFE = ['I', 'II', 'III'];
  const ZEICHEN = { eingestuft: '✓', aufsteiger: '↑', zunull: '0', hattrick: '3', serie5: '5', kapitaen: '★', allrounder: '3×', torfest: '10', knapp: '1', hundert: '100', pruefung: '10′', pokal: '♛', handicap: '+2', einheit: '4/4', unterzahl: '1:2', gegenalle: '1:3' };
  const gespielt = (daten, tab) => A.gespielt(daten).filter((e) => tab === 'alle' || e.format === tab);
  const prozent = (x) => (x == null ? '–' : `${zahl(Math.round(x * 100))} %`);
  const eins = (x) => (x == null ? '–' : zahl(Math.round(x * 10) / 10));
  const ganz = (x) => (x == null ? '–' : zahl(Math.round(x)));
  const trend = (x, zeige) => (x == null ? null : h(`em.${x >= 0 ? 'gut' : 'schlecht'}`, null, `${x > 0 ? '▲' : x < 0 ? '▼' : '='} ${zeige(Math.abs(x))}`));

  function rangbox(daten, tab) {
    if (tab === 'alle') {
      const zahlAbz = Object.keys(daten.abzeichen || {}).length;
      return h('div.p.rangbox', null, h('div', null, h('small', null, t('All formats')),
        GLEICH.map((k) => h('div.rbz', null, h('span', null, k), h('b', null, platziert(k) ? rangName(daten.formate[k].s) : testmatch(k)))),
        h('div.rbz', null, h('span', null, t('Badges')), h('b', null, t('{n} of {m}', { n: zahl(zahlAbz), m: zahl(A.ABZEICHEN.length) })))));
    }
    const f = daten.formate[tab];
    if (!platziert(tab)) return h('div.p.rangbox', null, fragezeichen(96), h('div', null, h('small', null, `${tab} · ${ART[tab]()}`), h('b', null, t('Placement')), h('span', null, testmatch(tab))));
    const ein = (daten.spiele || []).find((e) => e.format === tab && e.einstufung);
    return h('div.p.rangbox', null, wappen(f.s, 96), h('div', null, h('small', null, `${tab} · ${ART[tab]()}`), h('b', null, rangName(f.s)), balken(f.s), h('span', null, bis(f.s)),
      h('div.rbz', null, h('span', null, t('Best rank')), h('b', null, rangName(f.best))),
      h('div.rbz', null, h('span', null, t('Placement')), h('b', null, ein ? rangName(ein.nachher) : '–')),
      h('div.rbz', null, h('span', null, t('Promotions')), h('b', null, zahl(f.aufstiege || 0)))));
  }

  function kennzahlen(daten, tab) {
    const l = A.leistung(daten, tab), tr = l.trend || {};
    const kpi = (wert, name, x) => h('div.kpi', null, h('b', null, wert), h('span', null, name), x);
    return h('div.p.kpis', null,
      kpi(prozent(l.quote), t('Win rate'), trend(tr.quote, (x) => `${zahl(Math.round(x * 100))} %`)),
      kpi(eins(l.tore), t('Goals per game'), trend(tr.tore, eins)),
      kpi(prozent(l.treffer), t('Shots on target'), trend(tr.treffer, (x) => `${zahl(Math.round(x * 100))} %`)),
      kpi(eins(l.paraden), t('Saves per game'), trend(tr.paraden, eins)),
      kpi(eins(l.vorlagen), t('Assists per game'), trend(tr.vorlagen, eins)),
      kpi(ganz(l.punkte), t('Points per game'), trend(tr.punkte, ganz)));
  }

  // The estimate after each game of a format, one band per stage with its crest on the axis; wins red, losses grey.
  function kurve(daten, tab) {
    const kopf = h('div.h2', null, t('Training points'), h('small', null, t('red dots are wins, grey ones losses')));
    if (tab === 'alle') return h('div.p.kurve', null, kopf, h('p.t', null, t('Choose a format to see its points curve.')));
    const punkte = A.kurve(daten, tab);
    if (!punkte.length) return h('div.p.kurve', null, kopf, h('p.t', null, t('No match in {format} yet.', { format: iso(tab) })));
    const werte = punkte.map((p) => p.s), unten = Math.max(0, Math.floor(Math.min(...werte))), oben = Math.min(22, Math.floor(Math.max(...werte)) + 1);
    const B = 1300, H = 220, L = 70, px = (i) => (punkte.length === 1 ? (L + B) / 2 : L + (i * (B - L - 24)) / (punkte.length - 1)), py = (s) => H - 14 - ((s - unten) * (H - 28)) / (oben - unten);
    let inhalt = '';
    for (let s = unten; s < oben; s++) {
      const r = W.rangVon(s);
      inhalt += `<rect class="rlhu-t-b${s % 2}" x="${L - 10}" y="${py(s + 1)}" width="${B - L + 10}" height="${py(s) - py(s + 1)}"/>`;
      inhalt += `<g transform="translate(6 ${(py(s) + py(s + 1)) / 2 - 20})">${emblem(r.t, r.s, W.RAENGE[r.t].farbe, 36)}</g>`;
    }
    inhalt += `<path d="${punkte.map((p, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)},${py(p.s).toFixed(1)}`).join(' ')}" fill="none" stroke="#E8343F" stroke-width="4" stroke-linejoin="round"/>`;
    inhalt += punkte.map((p, i) => `<circle class="rlhu-t-${p.sieg ? 'ps' : 'pn'}" cx="${px(i)}" cy="${py(p.s)}" r="6"/>`).join('');
    const fahne = String(t('Promotion')).replace(/[&<>"]/g, '').toUpperCase();
    inhalt += punkte.map((p, i) => (p.auf ? `<g class="rlhu-t-fahne" transform="translate(${Math.max(L - 10, px(i) - 48)} ${Math.max(0, py(p.s) - 40)})"><rect width="96" height="24"/><text x="48" y="17" text-anchor="middle" font-size="13">${fahne}</text></g>` : '')).join('');
    return h('div.p.kurve', null, kopf, svg(inhalt, `0 0 ${B} ${H}`));
  }

  function spiele(daten, tab) {
    const liste = gespielt(daten, tab).slice(0, 8);
    const zeile = (e) => {
      const sieg = A.gewonnen(e), g = gegnerVon(e, 24), ich = (e.spieler || []).find((p) => p && p.me) || {}, diff = Math.round((e.nachher - e.vorher) * 100);
      return h('tr', null, h('td', null, h('b', null, e.format), artName(e)), h(`td.${sieg ? 'gut' : 'schlecht'}`, null, h('b', null, `${zahl(e.tore[0])} : ${zahl(e.tore[1])}`)),
        h('td', null, h('span.mini', null, g.bild), `${g.name} · ${rangName(e.b)}`),
        e.test || e.ohneRang ? h('td', null, '–') : h(`td.${diff >= 0 ? 'gut' : 'schlecht'}`, null, h('b', null, diff >= 0 ? `+${zahl(diff)}` : `−${zahl(-diff)}`)),
        h('td', null, zahl(ich.goals || 0)), h('td', null, zahl(ich.saves || 0)));
    };
    return h('div.p.spiele', null, h('div.h2', null, t('Last matches')), liste.length ? h('table', null,
      h('thead', null, h('tr', null, [t('Format'), t('Result'), t('Opponents'), t('Points'), t('Goals'), t('Saves')].map((x) => h('th', null, x)))), h('tbody', null, liste.map(zeile))) : null);
  }

  function abzeichen(daten) {
    const da = daten.abzeichen || {}, n = A.ABZEICHEN.filter((k) => da[k]).length;
    return h('div.p.abz', null, h('div.h2', null, t('Badges'), h('small', null, t('{n} of {m}', { n: zahl(n), m: zahl(A.ABZEICHEN.length) }))),
      h('div.abliste', null, A.ABZEICHEN.map((k) => h(`div.ab${da[k] ? '' : '.aus'}`, null, h('span', null, ZEICHEN[k]), h('b', null, ABZ[k]())))));
  }

  function leistung(daten, tab, waehle) {
    const reiter = (k, text) => h(`button.tab${tab === k ? '.an' : ''}`, { onclick: () => waehle(k) }, text);
    const zu = (text) => h('span.tab.zu', null, ikon('schloss'), text);
    return h('div.tm-i.leist', null,
      h('div.tabs', null, reiter('alle', t('All')), GLEICH.map((k) => reiter(k, k)), zu(t('Outnumbered')), zu(t('Outnumbering')),
        h('span.hinweis', null, t('Last 30 games · against the 30 before'))),
      h('div.leist-g', null, rangbox(daten, tab), kennzahlen(daten, tab), kurve(daten, tab), spiele(daten, tab), abzeichen(daten)));
  }

  function raenge(daten) {
    const du = {};
    for (const k of GLEICH) if (platziert(k)) (du[W.rangVon(daten.formate[k].s).t] ||= []).push(k);
    return h('div.tm-i.raenge', null,
      h('div.p', null, h('h1.h1', null, t('The squad path: from {a} to {b}', { a: t('Rookie'), b: t('Icon') })),
        h('p.t', null, t('From newcomer on the training ground to icon: ranks like roles in a squad. Eight ranks with stages I to III, only Icon stands alone. Your rank follows the estimate of the assessor, and 100 points make a stage.'))),
      h('div.leiter', null, W.RAENGE.map((r, i) => h(`div.st${du[i] ? '.du' : ''}`, null,
        du[i] && h('span.dumarke', null, t('You · {formats}', { formats: du[i].join(', ') })),
        grafik(emblem(i, 2, r.farbe, 124), 124), h('b', null, t(r.name)), h('small', null, i === 7 ? t('one stage') : t('Stages I to III')),
        h('em', null, t('about {rl}', { rl: rlNamen()[i] })),
        h('div.drei', null, (i === 7 ? [0] : [0, 1, 2]).map((s) => h('div', null, grafik(emblem(i, s, r.farbe, 46), 46), i === 7 ? '' : STUFE[s])))))),
      h('div.p.lfuss', null,
        h('div', null, h('div.h2', null, t('How points work')), h('p.t', null, t('100 points make a stage. A win above your level brings more, a narrow loss costs little. Your test matches set the start.'))),
        h('div', null, h('div.h2', null, t('Bot titles in the game'), h('small', null, t('instead of RLCS titles, by rank'))), h('div.titel', null, W.RAENGE.map((r) => h('span', null, t(r.titel[0])))))));
  }

  return { leistung, raenge };
}
