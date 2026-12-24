({ werte: W, embleme: { emblem, offen, teamwappen }, auswertung: A, mehr, seiten: seitenBauen, mehrSeiten, bausteine: B }) => {
  // The training mode in the hub window (W-0023): a fourth tile on the start screen and the training's own menu with a rail
  // (Play, Challenges, Performance, Calendar, Ranks, Start rank), the week band and a test-match gate per even format. The tile only shows once the
  // main process has sent the training's data.
  const { t, h, einzeln, svg, sprache, zahl, ort } = B, M = mehr(A);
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
  const GLEICH = ['1v1', '2v2', '3v3'];
  const ART = { '1v1': () => t('Duel'), '2v2': () => t('Doubles'), '3v3': () => t('Standard') };
  const IKON = { spielen: 'M6 3l15 9-15 9z', leistung: 'M3 21V10h4v11zm7 0V3h4v18zm7 0v-7h4v7z', raenge: 'M12 1l9 3v8c0 6-4 9-9 11-5-2-9-5-9-11V4z',
    mehr: 'M12 1l3 7 7 .7-5.3 4.8L18.3 21 12 17l-6.3 4 1.6-7.5L2 8.7 9 8z', start: 'M3 5h9V3h3v2h6v3h-6v2h-3V8H3zm0 11h4v-2h3v2h11v3H10v2H7v-2H3z', schloss: 'M6 10V7a6 6 0 0 1 12 0v3h2v12H4V10zm3 0h6V7a3 3 0 0 0-6 0z',
    pokal: 'M6 2h12v2h4v4c0 3-2 5-5 5.3-.8 1.5-2 2.4-3.5 2.7v3H18v3H6v-3h4.5v-3c-1.5-.3-2.7-1.2-3.5-2.7C4 13 2 11 2 8V4h4zm0 4.5H4.5V8c0 1.2.6 2 1.7 2.5zm12 0l-.2 4c1.1-.5 1.7-1.3 1.7-2.5V6.5z',
    kalender: 'M6 2h3v3h6V2h3v3h3v17H3V5h3zm-.5 8v9.5h13V10z', plan: 'M3 4h4v4H3zm6 .5h12v3H9zM3 10h4v4H3zm6 .5h12v3H9zM3 16h4v4H3zm6 .5h12v3H9z',
    uhr: 'M9 1h6v3H9zm3 4a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm-1.5 3.5V15H17v-3h-3.5V8.5z', rueck: 'M12 3a9 9 0 1 1-8.7 11.3l3-.8A6 6 0 1 0 7.5 8L10 10.5H2V2.5l3.3 3.3A9 9 0 0 1 12 3zm-1.3 4.5h2.8V12l3 1.8-1.5 2.4-4.3-2.7z' };

  let daten = null, offenIst = false, teil = 'spielen', gewaehlt = '1v1', arenen = null, startet = false, frage = null;
  // After a match: the training fixture the window started, and the one the hub's result screen showed in this render.
  let trainingFx = null, nachFx = null;
  // The Performance page's tab, and its pages once built.
  let reiter = 'alle', seitenObj = null;
  // The match whose report is open over the Performance page: { key, n }, n the game of its series.
  let bericht = null;
  // Challenges: the format, the cup or session page over it, planning a new session, its focus, and the calendar's month back.
  let mehrFormat = null, unter = null, planen = false, schwerpunkt = 'abwehr', monatZurueck = 0;
  const opt = { bestOf: 1, matchLength: 'FiveMinutes', boost: 'NormalBoost', arena: null };
  const wahl = Object.fromEntries(GLEICH.map((k) => [k, { rl: 2, stufe: 0 }])), weiss = Object.fromEntries(GLEICH.map((k) => [k, false]));
  const rlVon = (k) => (weiss[k] ? null : { ...wahl[k] });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const senden = (x) => console.log(`rlhu-training:${JSON.stringify(x)}`);

  // ---- Ranks and pictures ----
  const rangName = (s) => { const r = W.rangVon(s); return `${t(W.RAENGE[r.t].name)}${r.t === 7 ? '' : ` ${STUFE[r.s]}`}`; };
  const punkte = (s) => Math.floor((s % 1) * 100 + 1e-9);
  const bis = (s) => (W.rangVon(s).t === 7 ? t('{n} points', { n: zahl(punkte(s)) })
    : t('{p} points · {n} to {r}', { p: zahl(punkte(s)), n: zahl(100 - punkte(s)), r: rangName(Math.floor(s) + 1) }));
  const grafik = (text, groesse, klasse = 'emb') => {
    const el = svg(text.replace(/^<svg[^>]*>|<\/svg>$/g, ''), '-8 -10 116 130');
    el.setAttribute('width', groesse); el.setAttribute('height', Math.round(groesse * 1.12)); el.setAttribute('class', klasse);
    return el;
  };
  const wappen = (s, groesse) => { const r = W.rangVon(s); return grafik(emblem(r.t, r.s, W.RAENGE[r.t].farbe, groesse), groesse); };
  const fragezeichen = (groesse) => grafik(offen(groesse), groesse, 'emb rlhu-offen');
  // In an Arabic sentence a Latin "2v2" keeps its own direction (LRI … PDI); other languages get it unchanged.
  const iso = (x) => (sprache() === 'ar' ? `\u2066${x}\u2069` : x);
  const ikon = (k) => svg(`<path d="${IKON[k]}"/>`, '0 0 24 24');
  const pfeil = () => { const el = svg('<path d="M2 9h12V3l9 9-9 9v-6H2z"/>', '0 0 24 24'); el.setAttribute('class', 'rlhu-t-pfeil'); return el; };
  const balken = (s) => h('div.bar', null, h('b', { style: { width: `${punkte(s)}%` } }));
  // Results as squares with a letter, so they do not rest on colour alone; open slots up to n, extra ones as rings.
  const form = (liste, { n = 0, extra = 0, gr = false } = {}) => h(`span.form${gr ? '.gr' : ''}`, null,
    liste.map((x) => h(`i.${x ? 's' : 'n'}`, null, x ? t('W') : t('L'))),
    Array.from({ length: Math.max(0, n - liste.length) }, (_, i) => h('i.l', null, zahl(liste.length + i + 1))),
    Array.from({ length: extra }, () => h('i.z', null, '+')));
  const platziert = (k) => { const f = daten.formate[k]; return !!f && f.tests === 0; };
  const eingerichtet = (k) => !!daten.formate[k] || k in (daten.rl || {});
  const testmatch = (k) => { const f = daten.formate[k], erg = f ? f.testErg.length : 0; return t('Test match {a}/{b}', { a: zahl(erg), b: zahl(f ? Math.max(3, erg + f.tests) : 3) }); };
  const rlName = (r) => `${(RL[sprache()] || RL.en)[r.rl]}${r.rl === 7 ? '' : ` ${STUFE[r.stufe]}`}`;
  const startVon = (k) => (daten.formate[k] ? daten.formate[k].s : W.start(k, rlVon(k) || {}).s);
  const botsStart = (k) => [t('Bots start at {r}', { r: rangName(startVon(k)) }), daten.rl && daten.rl[k] && t('from {rl}', { rl: rlName(daten.rl[k]) })].filter(Boolean).join(' · ');
  // The other side of a match: the rank's team, or the cup team it was played against.
  const gegnerVon = (e, groesse) => (e.gegner && W.TEAMS[e.gegner] ? { name: mehrVon().teamName(daten, e.gegner), bild: grafik(teamwappen(e.gegner, W.TEAMS[e.gegner].farbe, groesse), groesse) } : { name: W.RAENGE[W.rangVon(e.b).t].team, bild: wappen(e.b, groesse) });
  const artName = (e) => (mehrVon().NAME[e.art] ? ` · ${mehrVon().NAME[e.art]()}` : '');
  // The player's name as the game reported it in the last match.
  const spielerName = () => { for (const e of daten.spiele || []) { const ich = (e.spieler || []).find((p) => p && p.me); if (ich && ich.name) return ich.name; } return t('Me'); };
  // Some of our elements carry the hub's own classes too, so they look like its start screen.
  const wie = (el, klassen) => { el.className = `${klassen} ${el.className}`.trim(); return el; };

  // ---- The tile, between Kick Off and the World Editor ----
  const kachel = () => `<button type="button" class="pm-tile pm-door-training" data-rlhu-training="1"><span class="pm-art" aria-hidden="true"></span><span class="pm-text">`
    + `<span class="pm-title">${esc(t('Training'))}</span><span class="pm-desc">${esc(t('Against bots at your level, from 1v1 to 2v3. With progress'))}</span></span></button>`;
  const tuer = window.preDoorHtml;
  if (typeof tuer === 'function') {
    window.preDoorHtml = function () {
      const html = tuer.apply(this, arguments), welt = '<button class="pm-tile pm-door-world"';
      // Training matches run through Kick Off: without it there is no tile.
      const ohneKickOff = typeof S !== 'undefined' && S && S.kickOffAvailable === false;
      if (!daten || ohneKickOff || !html.includes(welt)) return html;
      return html.replace(welt, kachel() + welt).replace('pm-wrap pm-three', 'pm-wrap pm-three rlhu-t-vier').replace('pm-tiles three', 'pm-tiles three rlhu-t-vier');
    };
  }

  // ---- The frame: breadcrumb, week band, rail ----
  function krume() {
    const namen = { mehr: t('Challenges'), leistung: t('Performance'), kalender: t('Calendar'), raenge: t('Ranks'), start: t('Start rank') };
    const weg = ['RL Career Hub', t('Training'), namen[teil], teil === 'mehr' && unter && mehrVon().NAME[unter]()].filter(Boolean);
    return wie(h('div', null, weg.flatMap((x, i) => [i > 0 && wie(h('span', null, '›'), 'pm-crumb-sep'), wie(h('span', null, x), i < weg.length - 1 ? 'pm-crumb-b' : 'pm-crumb-a')])), 'pm-crumb');
  }

  function band() {
    const jetzt = new Date(), wo = A.woche(daten, jetzt);
    const ziel = (z) => {
      const fertig = z.stand >= z.ziel;
      return h(`div.mz${fertig ? '.fertig' : ''}`, null, h('span', null, `${fertig ? '✓ ' : ''}${t(z.text, { ...z.werte, ...(z.werte.format && { format: iso(z.werte.format) }), n: zahl(z.ziel) })}`),
        h('i', { style: { '--w': `${Math.round((100 * z.stand) / z.ziel)}%` } }), h('em', null, `${zahl(z.stand)} / ${zahl(z.ziel)}`));
    };
    return h('div.band', null,
      h('div.band-ich', null, h('b', null, spielerName()), h('span', null, wo.spiele ? t('This week: {n} played, {s} won', { n: zahl(wo.spiele), s: zahl(wo.siege) }) : t('This week: no game yet'))),
      h('div.band-serie', null, h('b', null, zahl(A.serie(daten))), h('span', null, t('Win streak'))),
      h('div.band-ziele', null, h('small', null, t('Weekly goals')), A.wochenziele(daten, jetzt).map(ziel)));
  }

  function rail() {
    const eintrag = (k, text, neu) => h(`button.ri${teil === k ? '.an' : ''}`, { onclick: () => { teil = k; frage = null; unter = null; bericht = null; planen = false; monatZurueck = 0; seite(); } }, ikon(k), text, neu && h('i.punkt'));
    // A dot while the weekly exam is open.
    const wartet = GLEICH.some((k) => M.geht(daten, k, 'pruefung', new Date()));
    const stand = (k) => h('div', null, h('b', null, k), platziert(k) ? h('em.ok', null, `✓ ${t('placed')}`) : h('em', null, testmatch(k)));
    return h('nav.rail', null, eintrag('spielen', t('Play')), eintrag('mehr', t('Challenges'), wartet), eintrag('leistung', t('Performance')), eintrag('kalender', t('Calendar')), eintrag('raenge', t('Ranks')), eintrag('start', t('Start rank')),
      h('div.rail-st', null, h('small', null, t('Placement')), GLEICH.map(stand)),
      h('button.esc', { onclick: zurueck }, h('span', null, 'Esc'), t('Back')));
  }

  // ---- Play: the even formats as rows, the chosen one on the right ----
  const kopfName = (k) => h('div.fz-n', null, h('b', null, k), h('em', null, ART[k]()));
  function zeile(k) {
    const f = daten.formate[k], waehlen = { onclick: () => { gewaehlt = k; seite(); } }, klasse = `div.fz${gewaehlt === k ? '.an' : ''}`;
    if (platziert(k)) {
      return h(klasse, waehlen, kopfName(k), wappen(f.s, 58),
        h('div.fz-r', null, h('span', null, rangName(f.s)), balken(f.s), h('small', null, bis(f.s))), form([...f.letzte].reverse()), h('i'));
    }
    return h(klasse, waehlen, kopfName(k), fragezeichen(58),
      h('div.fz-r', null, h('span.marke', null, t('Placement')), h('span', null, testmatch(k)), h('small', null, botsStart(k))), form(f ? f.testErg : [], { n: 3 }), h('i'));
  }

  // The real RL rank of a format as chips, its stage and "Not sure"; on Play for formats not set up yet, and on Start rank.
  function karte(k, aufSpielen) {
    const w = wahl[k], namen = RL[sprache()] || RL.en, f = daten.formate[k];
    const neu = (aenderung) => () => { Object.assign(w, aenderung); weiss[k] = false; if (aufSpielen) gewaehlt = k; seite(); };
    const chip = (name, i) => h(`button.chip${!weiss[k] && w.rl === i ? '.an' : ''}`, { onclick: neu({ rl: i }) }, name);
    const stufe = (s, i) => h(`button${!weiss[k] && w.stufe === i ? '.an' : ''}`, { onclick: neu({ stufe: i }) }, s);
    const links = h('div', null, h('div.chips', null, namen.map(chip)),
      h('div.ein-u', null, h('div.seg', null, STUFE.map(stufe)),
        h(`button.weiss${weiss[k] ? '.an' : ''}`, { onclick: () => { weiss[k] = !weiss[k]; if (aufSpielen) gewaehlt = k; seite(); } }, h('i'), t('Not sure: the test matches decide'))),
      !aufSpielen && f && f.spiele > 0 && h('small.hinweis', null, t('Takes effect when you reset the placement')));
    const rechts = !aufSpielen && platziert(k)
      ? h('div.ein-z', null, wappen(f.s, 50), h('div', null, h('small', null, t('Placed: {r}', { r: rangName(f.s) }))))
      : h('div.ein-z', null, fragezeichen(50), h('div', null, h('span.marke', null, testmatch(k)),
        h('small', null, t('Bots start at {r}', { r: rangName(f && !aufSpielen ? f.s : W.start(k, rlVon(k) || {}).s) }))));
    const zuruecksetzen = !aufSpielen && f && f.spiele > 0 && (frage === k
      ? h('div.frage', null, h('span', null, t('Really start {format} again with test matches?', { format: iso(k) })),
        h('button.knopf.hell', { onclick: () => { frage = null; senden({ art: 'zuruecksetzen', format: k, rl: rlVon(k) }); seite(); } }, t('Yes, start again')))
      : h('button.knopf.hell', { onclick: () => { frage = k; seite(); } }, t('Reset placement')));
    return h(`div.ein${aufSpielen && gewaehlt === k ? '.an' : ''}`, null, kopfName(k), links, h('div.ein-rechts', null, rechts, zuruecksetzen));
  }

  function gesperrt() {
    const box = (name, formate, text) => h('div.zu-k', null, ikon('schloss'), h('b', null, t(name), h('span', null, formate)), h('p.t', null, t(text)));
    return h('div.zu', null, h('div.h2', null, t('Outnumbered and outnumbering'), h('small', null, t('come later'))),
      h('div.zu-g', null, box('Outnumbered', '1v2 · 1v3 · 2v3', 'Starts from your ranks in 1v1 and 2v2, without test matches.'),
        box('Outnumbering', '2v1 · 3v1 · 3v2', 'Starts from your ranks in 2v2 and 3v3, without test matches.')));
  }

  function letzteMatches() {
    const alle = daten.spiele || [], liste = alle.slice(0, 5);
    if (!liste.length) return null;
    const zeileVon = (e, i) => {
      if (e.abgebrochen || !Array.isArray(e.tore)) return h('tr', null, h('td', null, h('b', null, e.format)), h('td', null, t('abandoned')), h('td', null, '–'), h('td', null, '–'));
      const n = alle.slice(i).filter((x) => x.format === e.format && x.test && !x.abgebrochen).length, sieg = A.gewonnen(e), g = gegnerVon(e, 24);
      return h('tr', null,
        h('td', null, h('b', null, e.format), e.test ? ` · ${t('Test match {n}', { n: zahl(n) })}` : artName(e)),
        h(`td.${sieg ? 'gut' : 'schlecht'}`, null, h('b', null, `${zahl(e.tore[0])} : ${zahl(e.tore[1])}`), ` ${sieg ? t('Win') : t('Loss')}`),
        h('td', null, h('span.mini', null, g.bild), g.name),
        h('td', null, (e.test && !e.einstufung) || e.ohneRang ? '–' : h('b', null, rangName(e.nachher))));
    };
    return h('div.lm', null, h('div.h2', null, t('Last matches')),
      h('table', null, h('thead', null, h('tr', null, [t('Format'), t('Result'), t('Opponents'), t('Rank after')].map((x) => h('th', null, x)))), h('tbody', null, liste.map(zeileVon))));
  }

  function optionen() {
    const seg = (werte, aktuell, setze) => h('div.seg', null, werte.map(([wert, text]) => h(`button${aktuell === wert ? '.an' : ''}`, { onclick: () => { setze(wert); seite(); } }, text)));
    const arena = h('select.arena', { onchange: (e) => { opt.arena = (e.target && e.target.value) || null; } },
      h('option', { value: '' }, t('Random')), (arenen || []).map((a) => h('option', { value: a.upk, selected: opt.arena === a.upk }, a.when ? `${a.name} (${a.when})` : a.name)));
    return h('div.opts', null,
      h('div.opt', null, h('span', null, t('Series')), seg([[1, 'Bo1'], [3, 'Bo3'], [5, 'Bo5']], opt.bestOf, (x) => { opt.bestOf = x; })),
      h('div.opt', null, h('span', null, t('Match length')), seg([['FiveMinutes', t('{n} min', { n: zahl(5) })], ['TenMinutes', t('{n} min', { n: zahl(10) })]], opt.matchLength, (x) => { opt.matchLength = x; })),
      h('div.opt', null, h('span', null, t('Arena')), arena),
      h('div.opt', null, h('span', null, t('Boost')), seg([['NormalBoost', t('Normal')], ['UnlimitedBoost', t('Unlimited')]], opt.boost, (x) => { opt.boost = x; })));
  }

  function detail(k) {
    const f = daten.formate[k], fertig = platziert(k), s = startVon(k), gegnerS = fertig ? W.gegner(f) : s, r = W.RAENGE[W.rangVon(gegnerS).t];
    const unter = h('small', null, `${k} · ${ART[k]()}`);
    const kopf = fertig
      ? h('div.kopf', null, wappen(f.s, 108), h('div', null, unter, h('b', null, rangName(f.s)), balken(f.s), h('span', null, bis(f.s))))
      : h('div.kopf', null, fragezeichen(108), h('div', null, unter, h('b', null, t('Placement')),
        h('div.slots', null, form(f ? f.testErg : [], { n: 3, extra: 2, gr: true }), h('em', null, testmatch(k), h('br'), t('Games 4 and 5 only if all three end the same way')))));
    const teams = h('div.teams', null,
      h('div.s', null, h('small', null, t('Your team')), h('b', null, 'Ultimate Training'), h('div.pl', null, h('i', { style: { background: '#3f8cff' } }), spielerName())),
      h('div.vs', null, 'VS'),
      h('div.s.r', null, h('small', null, t('Opponents')), h('b', null, r.team, wappen(gegnerS, 26)), h('div.pl', null, h('em', null, t(r.titel[0])), h('i', { style: { background: '#ff8a2a' } }))));
    const e = fertig && W.einsatz(f);
    return h('div.p.detail', null, kopf,
      fertig ? h('div.zl', null, h('span', null, t('Placement')), form(f.testErg), h('span.luft'), h('span', null, t('Best rank')), h('b', null, rangName(f.best)))
        : h('div.ablauf', null, [t('You play three test matches. The bots play exactly at your start rank: {r}.', { r: rangName(s) }),
          t('After that your training rank in {format} is set.', { format: iso(k) }), t('Only then come normal training matches in {format}, with points for wins and losses.', { format: iso(k) })]
          .map((x) => h('div', null, h('p.t', null, x)))),
      teams, optionen(),
      h('button.knopf.gross', { onclick: () => spielen(k) }, ikon('spielen'), fertig ? t('Play') : t('Play test match')),
      e && h('div.einsatz', null, h('div', null, h('span', null, t('Win')), h('b.gut', null, `+${zahl(e.sieg)}`)), h('div', null, h('span', null, t('Loss')), h('b.schlecht', null, `−${zahl(Math.abs(e.niederlage))}`))),
      h('div.tipp', null, h('small', null, fertig ? t('What comes next') : t('Each format on its own')),
        h('p.t', null, fertig ? t('The bots now play just above your level: hard, but doable. Every match moves your rank.') : t('The other formats have their own test matches. You can play them in any order.'))));
  }

  function spielenSeite() {
    const alleDa = GLEICH.every(eingerichtet);
    return h('div.tm-i.zwei', null,
      h('div.p.liste', null,
        alleDa ? h('div.h2', null, t('Even teams'), h('small', null, t('Every format has its own rank'))) : h('div.h2', null, t('Your rank in Rocket League'), h('small', null, t('sets only the start, the test matches decide'))),
        GLEICH.map((k) => (eingerichtet(k) ? zeile(k) : karte(k, true))), gesperrt(), letzteMatches()),
      detail(gewaehlt));
  }

  function startSeite() {
    const speichern = () => senden({ art: 'einrichten', rl: Object.fromEntries(GLEICH.map((k) => [k, rlVon(k)])) });
    return h('div.tm-i', null, h('div.p.liste', null,
      h('div.h2', null, t('Your rank in Rocket League'), h('small', null, t('sets only the start, the test matches decide'))),
      GLEICH.map((k) => karte(k, false)),
      h('div.fuss', null, h('span.luft'), h('button.knopf.hell', { onclick: speichern }, t('Save')))));
  }

  function seite() {
    const app = document.getElementById('app');
    if (!app || !daten) return;
    offenIst = true;
    if (!arenen && window.hub && typeof window.hub.kickoffSetup === 'function') {
      arenen = [];
      Promise.resolve(window.hub.kickoffSetup()).then((r) => { arenen = (r && r.arenas) || []; if (offenIst) seite(); }).catch(() => {});
    }
    try {
      const inhalt = teil === 'start' ? startSeite() : teil === 'leistung' ? leistungSeite()
        : teil === 'raenge' ? seitenVon().raenge(daten) : teil === 'mehr' ? mehrSeite() : teil === 'kalender' ? mehrVon().kalender(daten, monatZurueck, (n) => { monatZurueck = n; seite(); }) : spielenSeite();
      // The language on the page itself, so Arabic texts can run right to left inside the hub's left-to-right layout.
      app.replaceChildren(wie(h('div.seite', { lang: sprache() }, h('div.tm', null, krume(), band(), h('div.tm-k', null, rail(), inhalt))), 'pm'));
    } catch (e) { console.error('[RL Hub Ultimate] Training', e); }
  }

  // Performance, or the report of a recorded match over it.
  function leistungSeite() {
    const P = seitenVon(), e = bericht && (daten.spiele || []).find((x) => x.key === bericht.key && P.hatBericht(x)), oeffne = (x) => { bericht = x; seite(); };
    if (!e) bericht = null;
    return e ? P.bericht(daten, e, bericht.n, { waehle: (n) => oeffne({ key: e.key, n }), zeigen: (n, zeit) => senden({ art: 'zeigen', key: e.key, n, t: zeit }), zurueck: () => oeffne(null) })
      : P.leistung(daten, reiter, (k) => { reiter = k; seite(); }, (key) => oeffne({ key, n: 1 }));
  }

  // Challenges: the overview, or the cup's or the session's own page.
  function mehrSeite() {
    const P = mehrVon(), k = platziert(mehrFormat) ? mehrFormat : platziert(gewaehlt) ? gewaehlt : GLEICH.find(platziert);
    const setze = (f) => (...a) => { f(...a); seite(); }, zu = setze(() => { unter = null; planen = false; frage = null; }), fragen = setze(() => { frage = unter; });
    const neuerCup = (format) => setze(() => { unter = 'cup'; frage = null; senden({ art: 'cup', format }); });
    if (unter === 'cup' && daten.cup) {
      return P.cupSeite(daten, { spielen, zurueck: zu, neuerCup: neuerCup(daten.cup.format), frage: frage === 'cup', fragen, ende: setze(() => { unter = null; frage = null; senden({ art: 'cupEnde' }); }) });
    }
    if (unter === 'einheit' && k) {
      return P.einheitSeite(daten, k, { neu: planen, wahl: schwerpunkt, waehle: setze((x) => { schwerpunkt = x; }), starten: setze((x) => { planen = false; senden({ art: 'einheit', format: k, schwerpunkt: x }); }), spielen, zurueck: zu,
        planen: setze(() => { planen = true; }), frage: frage === 'einheit', fragen, ende: setze(() => { unter = null; frage = null; senden({ art: 'einheitEnde' }); }) });
    }
    return P.uebersicht(daten, k, { waehle: setze((x) => { mehrFormat = x; }), zuTests: setze(() => { teil = 'spielen'; }), spielen, neuerCup: neuerCup(k), oeffne: setze((x, neu) => { unter = x; planen = !!neu; }) });
  }

  const seitenVon = () => seitenObj || (seitenObj = seitenBauen({ h, t, zahl, ort, svg, feld: B.feld, torleiste: B.torleiste, W, A, emblem,
    hilfe: { wappen, grafik, fragezeichen, rangName, bis, balken, ikon, iso, ABZ, testmatch, platziert, ART, gegnerVon, artName, spielerName, rlNamen: () => RL[sprache()] || RL.en } }));
  let mehrObj = null;
  const mehrVon = () => mehrObj || (mehrObj = mehrSeiten({ h, einzeln, t, zahl, ort, W, A, M, teamwappen, hilfe: { wappen, grafik, rangName, ikon, iso, spielerName, platziert, ABZ } }));

  function zurueck() {
    if (teil === 'leistung' && bericht) { bericht = null; seite(); return; } // from the report to the list
    if (teil === 'mehr' && unter) { unter = null; planen = false; frage = null; seite(); return; } // from the cup or the session to the challenges
    offenIst = false;
    frage = null;
    if (window.render) window.render();
  }

  async function spielen(k, art) {
    if (startet) return; // one start at a time, a double click must not start two matches
    startet = true;
    // The rank chosen on the page goes along, even if it was not saved.
    const o = { rlhuTraining: { format: k, rl: { [k]: rlVon(k) }, ...(art && { art }) }, bestOf: opt.bestOf, matchLength: opt.matchLength, boost: opt.boost };
    if (opt.arena) o.arena = opt.arena;
    let r;
    try { r = await window.hub.kickoffStart(o); } catch (e) { r = { ok: false, error: e && e.message }; }
    startet = false;
    if (!r || r.ok === false) { if (window.showToast) window.showToast((r && r.error && t(r.error)) || t('The match could not be started.'), 'error'); return; }
    offenIst = false;
    frage = null;
    // The hub keeps its data in its own S and remembers the match it started; with them the start screen turns into the match screen.
    const fx = r.career && Array.isArray(r.career.fixtures) && r.career.fixtures[0];
    try { S = r; } catch { /* another hub: render shows what it has */ }
    if (fx) { trainingFx = fx.id; try { lastPlayFixtureId = fx.id; } catch { /* another hub */ } }
    if (window.render) window.render();
  }

  // ---- After a training match: our screen instead of Kick Off's result ----
  const ABZ = { eingestuft: () => t('Placed'), aufsteiger: () => t('Climber'), zunull: () => t('Clean sheet'), hattrick: () => t('Hat-trick'), serie5: () => t('Streak'),
    kapitaen: () => t('Captain'), allrounder: () => t('All-rounder'), torfest: () => t('Goal fest'), knapp: () => t('Narrow win'), hundert: () => t('Hundred'),
    pruefung: () => t('Exam passed'), pokal: () => t('Cup winner'), handicap: () => t('Handicap made'), einheit: () => t('Full session'),
    unterzahl: () => t('Outnumbered'), gegenalle: () => t('Against all') };
  // The Kick Off match the hub shows, through its own C().
  const kickoffFx = () => { try { const c = typeof C === 'function' ? C() : null; return c && c.kickoff && Array.isArray(c.fixtures) ? c.fixtures[0] || null : null; } catch { return null; } };
  const istTraining = (fx) => !!fx && (!!fx.rlhuTraining || fx.id === trainingFx);
  const koNach = window.koAfterHtml;
  if (typeof koNach === 'function') {
    window.koAfterHtml = function () {
      const fx = kickoffFx();
      // An interrupted series keeps the hub's own screen, which offers to carry on.
      if (!daten || !istTraining(fx) || !fx.played) return koNach.apply(this, arguments);
      nachFx = fx.id;
      return '<div class="pm"></div>'; // filled right after the hub's render
    };
  }
  const vollzeit = window.openFullTime;
  if (typeof vollzeit === 'function') {
    window.openFullTime = function (id) {
      const fx = kickoffFx();
      if (fx && fx.id === id && istTraining(fx)) return undefined; // our screen shows the match
      return vollzeit.apply(this, arguments);
    };
  }

  // Leaves Kick Off the way the hub's own "Main menu" does, then opens the menu.
  async function zumTraining(wohin = 'spielen', seite_ = null, key = null) {
    nachFx = null;
    teil = wohin;
    unter = seite_;
    bericht = key && { key, n: 1 };
    planen = false;
    try {
      if (typeof KO_ACTIONS !== 'undefined' && KO_ACTIONS && typeof KO_ACTIONS['ko-back-door'] === 'function') await KO_ACTIONS['ko-back-door']();
      else { const r = await window.hub.closeCareer(); if (r && r.ok !== false) try { S = r; } catch { /* another hub */ } }
    } catch (e) { console.error('[RL Hub Ultimate] Training', e); }
    seite();
  }

  function nachSeite() {
    const app = document.getElementById('app');
    if (!app || !daten) return;
    try { nachSeiteBauen(app); } catch (err) { console.error('[RL Hub Ultimate] Training', err); }
  }

  function nachSeiteBauen(app) {
    const fx = kickoffFx(), k = (fx && fx.rlhuTraining && fx.rlhuTraining.format) || gewaehlt;
    const e = (daten.spiele || [])[0], f = daten.formate[k];
    // The newest entry is this match when it names its fixture; older entries without one are taken by their format.
    const passt = !!e && !e.abgebrochen && Array.isArray(e.tore) && (e.fx != null ? !!fx && e.fx === fx.id : e.format === k);
    const sieg = passt && A.gewonnen(e), besonders = passt && !!mehrVon().NAME[e.art], naechster = besonders && mehrVon().weiter(daten, e);
    const ergebnis = h('div.ergebnis', null,
      h('div.seite', null, h('b', null, spielerName()), h('span', null, 'Ultimate Training')),
      h('div.stand', null, h('small', null, passt ? (sieg ? t('Win') : t('Loss')) : ''), passt ? `${zahl(e.tore[0])} : ${zahl(e.tore[1])}` : `${zahl((fx && fx.homeWins) || 0)} : ${zahl((fx && fx.awayWins) || 0)}`),
      h('div.seite.r', null, h('b', null, passt ? gegnerVon(e, 26).name : t('Opponents')), h('span', null, passt && !(e.test && !e.einstufung) ? rangName(e.b) : '')));
    let links;
    if (!passt) {
      links = h('div.p', null, h('div.h2', null, t('Result')),
        h('p.t', null, e && e.abgebrochen ? t('This match ended without a result and does not count.') : t('The result of this match has not arrived yet.')));
    } else if (e.einstufung) {
      const tests = (daten.spiele || []).filter((x) => x.format === k && x.test && !x.abgebrochen && Array.isArray(x.tore)).slice(0, f ? f.testErg.length : 3).reverse();
      links = h('div.p', null, h('div.h2', null, t('Placement complete'), h('small', null, t('{n} test matches in {format}', { n: zahl(tests.length), format: k }))),
        h('div.enth', null,
          h('div.enth-t', null, tests.map((x) => h('div', null, form([A.gewonnen(x)], { gr: true }), h('span', null, A.gewonnen(x) ? t('Win') : t('Loss')), h('b', null, `${zahl(x.tore[0])} : ${zahl(x.tore[1])}`)))),
          pfeil(), h('div.glanz', null, wappen(e.nachher, 236)),
          h('div.enth-r', null, h('small', null, t('Your training rank in {format}', { format: iso(k) })), h('b', null, rangName(e.nachher)), balken(e.nachher), h('span', null, bis(e.nachher)),
            h('p.t', null, t('Normal training matches in {format} are now open. From here the bots play just above your level, and every match moves your rank.', { format: iso(k) })))),
        h('div.mleiter', null, W.RAENGE.map((x, i) => h(`div${i === W.rangVon(e.nachher).t ? '.du' : ''}`, null, grafik(emblem(i, 2, x.farbe, 52), 52), t(x.name)))),
        dasSpiel(e, k));
    } else if (e.test) {
      links = h('div.p', null, h('div.h2', null, t('Placement'), h('small', null, testmatch(k))),
        f && h('div.slots', null, form(f.testErg, { n: Math.max(3, f.testErg.length + f.tests), gr: true })),
        h('p.t', null, t('The bots stay at your start rank until your placement in {format} is done.', { format: iso(k) })),
        dasSpiel(e, k));
    } else {
      const diff = Math.round((e.nachher - e.vorher) * 100);
      links = h('div.p', null, besonders && mehrVon().ergebnis(daten, e), !e.ohneRang && h('div.h2', null, e.test ? testmatch(k) : t('Rank change')),
        !e.ohneRang && h('div.wechsel', null, wappen(e.vorher, 120), pfeil(), wappen(e.nachher, 120),
          h('div', null, h('b', null, rangName(e.nachher)), h(`span.${diff >= 0 ? 'gut' : 'schlecht'}`, null, diff >= 0 ? `+${zahl(diff)}` : `−${zahl(-diff)}`), balken(e.nachher), h('small', null, bis(e.nachher)))),
        e.test && f && form(f.testErg, { n: Math.max(3, f.testErg.length + f.tests), gr: true }),
        dasSpiel(e, k));
    }
    const offenListe = GLEICH.filter((x) => x !== k && !platziert(x));
    const neueAbz = passt ? Object.keys(daten.abzeichen || {}).filter((x) => daten.abzeichen[x] === e.zeit && ABZ[x]) : [];
    const rechts = h('div.p', null,
      offenListe.length > 0 && h('div.h2', null, t('Not placed yet'), h('small', null, t('Every format has its own test matches'))),
      offenListe.length > 0 && h('div.weiter', null, offenListe.map((x) => h('div.fz', null, h('div.fz-n', null, h('b', null, x)), fragezeichen(42),
        h('div.fz-r', null, h('span', null, testmatch(x)), h('small', null, t('Bots start at {r}', { r: rangName(startVon(x)) }))), h('button.knopf.hell', { onclick: () => spielen(x) }, t('Place {format}', { format: iso(x) }))))),
      h('div.h2', null, t('Weekly goals')),
      h('div.ziele', null, A.wochenziele(daten, new Date()).map((z) => { const fertig = z.stand >= z.ziel; return h(`div.ziel${fertig ? '.fertig' : ''}`, null, h('span', null, `${fertig ? '✓ ' : ''}${t(z.text, { ...z.werte, ...(z.werte.format && { format: iso(z.werte.format) }), n: zahl(z.ziel) })}`), h('small', null, `${zahl(z.stand)} / ${zahl(z.ziel)}`), h('div.bar', null, h('b', { style: { width: `${Math.round((100 * z.stand) / z.ziel)}%` } }))); })),
      neueAbz.length > 0 && h('div.h2', null, t('New badges')),
      neueAbz.length > 0 && h('div.abliste', null, neueAbz.map((x) => h('div.ab', null, h('span', null, '★'), h('b', null, ABZ[x]())))));
    const naechstes = offenListe[0];
    {
      app.replaceChildren(wie(h('div.seite', { lang: sprache() }, h('div.tm.ohne', null,
        wie(h('div', null, wie(h('span', null, t('Training')), 'pm-crumb-b'), wie(h('span', null, '›'), 'pm-crumb-sep'), wie(h('span', null, `${k}${besonders ? artName(e) : ''} · ${t('Result')}`), 'pm-crumb-a')), 'pm-crumb'),
        h('div.tm-i.nach', null, ergebnis, links, rechts,
          h('div.fuss', null, naechster && h('button.knopf', { onclick: () => (naechster.art ? spielen(k, naechster.art) : zumTraining('mehr', naechster.seite)) }, ikon('spielen'), naechster.text),
            h(`button.knopf${naechster ? '.hell' : ''}`, { onclick: () => spielen(k) }, !naechster && ikon('spielen'), t('Play {format}', { format: iso(k) })),
            besonders && h('button.knopf.hell', { onclick: () => zumTraining('mehr') }, t('To the challenges')),
            !besonders && naechstes && h('button.knopf.hell', { onclick: () => spielen(naechstes) }, t('Place {format}', { format: iso(naechstes) })),
            passt && seitenVon().hatBericht(e) && h('button.knopf.hell', { onclick: () => zumTraining('leistung', null, e.key) }, t('Match report')),
            h('button.knopf.hell', { onclick: () => zumTraining() }, t('Back to training')))))), 'pm'));
    }
  }

  const unterschied = (d) => { const x = Math.round(d * 10) / 10; return x > 0 ? `▲ ${zahl(x)}` : x < 0 ? `▼ ${zahl(-x)}` : `= ${zahl(0)}`; };
  // The player's numbers in this match against his average in the format (the games before this one).
  function dasSpiel(e, k) {
    const ich = A.summe(e), spiele = A.partien(e);
    if (!ich || !Object.keys(ich).length) return null;
    const pro = (feld) => (ich[feld] || 0) / spiele, schnitt = A.leistung({ ...daten, spiele: (daten.spiele || []).slice(1) }, k), n = schnitt.n;
    const wert = (name, x, s) => h('div.kpi', null, h('b', null, zahl(Math.round((x || 0) * 10) / 10)), h('span', null, name),
      n ? h('em', null, unterschied((x || 0) - s)) : null);
    const schuesse = n ? (schnitt.treffer ? schnitt.tore / schnitt.treffer : 0) : 0;
    return [h('div.h2', null, t('Your game'), h('small', null, t('against your average in {format}', { format: iso(k) }))),
      h('div.kpis.fuenf', null, wert(t('Goals'), pro('goals'), schnitt.tore || 0), wert(t('Assists'), pro('assists'), schnitt.vorlagen || 0), wert(t('Saves'), pro('saves'), schnitt.paraden || 0),
        wert(t('Shots'), pro('shots'), schuesse), wert(t('Points'), pro('score'), schnitt.punkte || 0))];
  }

  // The hub draws #app anew on many occasions; an open menu is drawn again right after it, at the same part.
  if (typeof window.render === 'function') {
    const { render } = window;
    window.render = function (...a) {
      nachFx = null; // set again by koAfterHtml when this render shows a training match's result
      const r = render.apply(this, a);
      if (offenIst) seite(); else if (nachFx != null) nachSeite();
      return r;
    };
  }

  document.addEventListener('click', (e) => {
    const ziel = e.target && e.target.closest && e.target.closest('[data-rlhu-training]');
    if (!ziel) return;
    if (e.stopPropagation) e.stopPropagation();
    teil = 'spielen';
    unter = null;
    bericht = null;
    seite();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (!offenIst || e.key !== 'Escape') return;
    if (e.preventDefault) e.preventDefault();
    zurueck();
  }, true);

  // The main process answers with the data; the first answer brings the tile.
  window.__rlhuTraining = (neu) => {
    const erst = !daten, { meldung, ...d } = neu || {};
    if (meldung && window.showToast) window.showToast(t(meldung.text), meldung.fehler ? 'error' : undefined); // the answer to "watch in game"
    daten = neu && d;
    if (meldung && !erst) return; // nothing else has changed, and drawing again would scroll the page to its top
    if (erst) for (const k of GLEICH) { const r = d && d.rl && d.rl[k]; if (r) wahl[k] = { rl: r.rl, stufe: r.stufe }; weiss[k] = !!(d && d.rl && k in d.rl && !r); }
    if (offenIst) seite(); else if (nachFx != null) nachSeite(); else if (erst && window.render) window.render();
  };
  senden({ art: 'laden' });
}
