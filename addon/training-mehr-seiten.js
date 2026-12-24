({ h, einzeln, t, zahl, ort, W, A, M, teamwappen, hilfe }) => {
  // The training menu's Challenges and Calendar pages (W-0025 to W-0029): cup, session, weekly exam, earlier self and
  // handicap. The menu (training-fenster.js) hands over its drawing helpers and what a click does.
  const { wappen, grafik, rangName, ikon, iso, spielerName, platziert, ABZ } = hilfe;
  const GLEICH = ['1v1', '2v2', '3v3'];
  const NAME = { cup: () => t('Training cup'), einheit: () => t('Training session'), pruefung: () => t('Weekly exam'), frueher: () => t('Earlier self'), handicap: () => t('Handicap') };
  const RUNDE = [() => t('Quarterfinal'), () => t('Semifinal'), () => t('Final')];
  const PUNKT = { abwehr: () => t('Defence'), abschluss: () => t('Finishing'), zusammenspiel: () => t('Teamplay') };
  const SCHRITT = { aufwaermen: [() => t('Warm-up'), () => t('Bots one stage below you')], schwerpunkt: [() => t('Focus'), () => t('Bots at your level')], abschluss: [() => t('Closing match'), () => t('Bots a little stronger than usual')] };
  const mit = (a, b) => t('{a}: {b}', { a, b }); // French puts a space before the colon
  const stand = (a, b) => `${zahl(a)} : ${zahl(b)}`;
  const punkte = (schritte) => { const n = Math.round(schritte * 100); return h(`b.${n >= 0 ? 'gut' : 'schlecht'}`, null, n >= 0 ? `+${zahl(n)}` : `−${zahl(-n)}`); };
  const knopf = (text, onclick, hell) => h(`button.knopf${hell ? '.hell' : ''}`, { onclick }, !hell && ikon('spielen'), text);
  const paar = (name, wert) => h('div.rbz', null, h('span', null, name), wert && typeof wert === 'object' ? wert : h('b', null, wert));

  // Who stands behind a key of the cup: the player or one of the teams.
  const teamName = (daten, k) => (k === 'ich' ? spielerName() : W.TEAMS[k].name);
  const teamBild = (daten, k, groesse) => (k === 'ich' ? wappen(daten.formate[daten.cup.format].s, groesse) : grafik(teamwappen(k, W.TEAMS[k].farbe, groesse), groesse));

  // ---- Overview: the format tabs and five cards ----
  function uebersicht(daten, k, { waehle, zuTests, spielen, oeffne, neuerCup }) {
    const da = GLEICH.filter(platziert);
    if (!da.length) {
      return h('div.tm-i', null, h('div.p.mehr-leer', null, h('div.h2', null, t('Challenges')),
        h('p.t', null, t('Finish the test matches in one format first. Then the cup and the other matches open here.')), knopf(t('To the test matches'), zuTests)));
    }
    const jetzt = new Date(), f = daten.formate[k], geht = (art) => M.geht(daten, k, art, jetzt);
    const karte = (art, bild, titel, text, inhalt, unten) => h(`div.p.mk.mk-${art}`, null, h('div.mk-k', null, bild, h('div', null, h('small', null, NAME[art]()), h('b', null, titel))), h('p.t', null, text), h('div.mk-i', null, inhalt), h('div.mk-f', null, unten));
    const zeichen = (x) => h('span.mk-z', null, x === '+2' ? x : ikon(x));
    const start = (art, text) => knopf(text, () => spielen(k, art));
    const warten = (text) => h('span.mk-w', null, ikon('schloss'), text);

    const c = daten.cup, cupLaeuft = c && !c.fertig, pokale = daten.pokale || [];
    const cup = karte('cup', zeichen('pokal'), cupLaeuft ? RUNDE[M.cupRunde(c)]() : t('Eight teams'), t('Three rounds in Bo3. One lost match and you are out.'),
      cupLaeuft ? [h('div.mk-gegner', null, teamBild(daten, M.cupGegner(c), 44), h('div', null, h('small', null, t('Next opponent')), h('b', null, teamName(daten, M.cupGegner(c)))))]
        : [h('div.mk-gross', null, zahl(pokale.length)), h('small', null, t('Trophies'))],
      cupLaeuft ? [knopf(t('To the bracket'), () => oeffne('cup')), c.format !== k && h('small', null, iso(c.format))] : [knopf(t('Start cup'), neuerCup), c && knopf(t('Last cup'), () => oeffne('cup'), true)]);

    const x = daten.einheit, laeuft = x && !x.fertig;
    const einheit = karte('einheit', zeichen('plan'), t('About 30 minutes'), t('Warm-up, two matches with a focus, closing match, then an evaluation.'),
      x ? [h('div.mk-gross', null, `${zahl(x.spiele.length)} / ${zahl(M.EINHEIT.length)}`), h('small', null, `${iso(x.format)} · ${PUNKT[x.schwerpunkt]()}`)] : null,
      laeuft ? knopf(t('Continue session'), () => oeffne('einheit')) : x ? [knopf(t('To the evaluation'), () => oeffne('einheit')), knopf(t('Plan session'), () => oeffne('einheit', true), true)] : knopf(t('Plan session'), () => oeffne('einheit')));

    const fertig = M.pruefung(daten, jetzt), bPruefung = W.klemmen(f.s + 3);
    const pruefung = karte('pruefung', zeichen('uhr'), t('One rank above you'), t('Ten minutes, once a week. Your rank stays as it is.'),
      fertig ? [h(`div.mk-gross.${A.gewonnen(fertig) ? 'gut' : 'schlecht'}`, null, stand(...fertig.tore)), h('small', null, A.gewonnen(fertig) ? t('Passed this week') : t('Not passed this week'))]
        : [h('div.mk-gegner', null, wappen(bPruefung, 44), h('div', null, h('small', null, t('Opponents')), h('b', null, rangName(bPruefung))))],
      fertig ? warten(t('The next one opens on Monday')) : start('pruefung', t('Take the exam')));

    const alt = A.frueher(daten, k, jetzt), datum = (z) => new Intl.DateTimeFormat(ort(), { day: 'numeric', month: 'long' }).format(z);
    const frueher = karte('frueher', zeichen('rueck'), t('You against you'), t('Bots as strong as you were back then. Your rank stays as it is.'),
      alt && alt.tag ? [h('div.mk-gegner', null, wappen(alt.s, 44), h('div', null, h('small', null, t('You {n} days ago', { n: zahl(alt.tage) })), h('b', null, rangName(alt.s))))] : null,
      geht('frueher') ? start('frueher', t('Play match')) : warten(alt && alt.ab ? t('Opens on {date}', { date: datum(alt.ab) }) : t('Opens after a week of training in {format}', { format: iso(k) })));

    const hc = M.handicap(daten);
    const handicap = karte('handicap', zeichen('+2'), t('Win by two goals'), t('The bots are weaker, but a narrow win is not enough.'),
      [h('div.mk-gross', null, `${zahl(hc.m)} / ${zahl(hc.n)}`), h('small', null, t('Handicaps made'))], start('handicap', t('Play match')));

    const reiter = (x_) => (platziert(x_) ? h(`button.tab${x_ === k ? '.an' : ''}`, { onclick: () => waehle(x_) }, x_) : h('span.tab.zu', null, ikon('schloss'), x_));
    return h('div.tm-i.mehr', null, h('div.tabs', null, GLEICH.map(reiter), h('span.hinweis', null, t('Opponents follow your rank in {format}: {r}', { format: iso(k), r: rangName(f.s) }))),
      h('div.mehr-g', null, cup, einheit, pruefung, frueher, handicap));
  }

  // Asks once before something is given up; frage: whether it was clicked.
  const aufgeben = (text, frage, fragen, ja) => (frage ? knopf(t('Yes, give up'), einzeln(ja), true) : knopf(text, fragen, true));

  // ---- The cup: the bracket from left to right, a round per column ----
  function cupSeite(daten, { spielen, zurueck, neuerCup, frage, fragen, ende }) {
    const c = daten.cup, pokale = daten.pokale || [], r = M.cupRunde(c);
    const team = (runde, i, erg) => {
      const k = (c.runden[runde] || [])[i], x = erg && erg[i >> 1], seite = i % 2, raus = x && x[seite] < x[1 - seite];
      if (!k) return h('div.bt.frei', null, h('b', null, '–'));
      return h(`div.bt${k === 'ich' ? '.ich' : ''}${raus ? '.raus' : ''}`, null, teamBild(daten, k, 30), h('b', null, teamName(daten, k)), x && h('em', null, zahl(x[seite])));
    };
    const spalte = (runde) => h('div.bs', null, h('small', null, RUNDE[runde]()), h('div.bs-i', null, Array.from({ length: 4 >> runde }, (_, p) => h(`div.bp${!c.fertig && runde === r && p === 0 ? '.jetzt' : ''}`, null, team(runde, 2 * p, c.ergebnisse[runde]), team(runde, 2 * p + 1, c.ergebnisse[runde])))));
    const sieger = c.fertig && c.runden[3][0];
    const kopf = c.fertig ? (c.sieg ? t('You won the training cup') : t('Knocked out: {round}', { round: RUNDE[c.runden.findIndex((x) => !x.includes('ich')) - 1]() })) : mit(RUNDE[r](), teamName(daten, M.cupGegner(c)));
    return h('div.tm-i.cup', null,
      h('div.p.baum', null, h('div.h2', null, kopf, h('small', null, `${iso(c.format)} · Bo3`)),
        h('div.bb', null, [0, 1, 2].map(spalte), h('div.bs.bs-s', null, h('small', null, t('Winner')), h('div.bs-i', null, h(`div.bw${sieger === 'ich' ? '.ich' : ''}`, null, sieger ? teamBild(daten, sieger, 96) : ikon('pokal'), h('b', null, sieger ? teamName(daten, sieger) : '?')))))),
      h('div.p.cup-r', null, h('div.h2', null, t('Trophies'), h('small', null, zahl(pokale.length))),
        pokale.length ? h('div.pokale', null, pokale.slice(0, 12).map((x) => h('div', null, ikon('pokal'), h('b', null, x.format), h('span', null, new Intl.DateTimeFormat(ort(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(x.zeit)))))) : h('p.t', null, t('No trophy yet. The bots get stronger with every round.'))),
      h('div.fuss', null, c.fertig ? knopf(t('Start new cup'), neuerCup) : knopf(t('Play {round}', { round: RUNDE[r]() }), () => spielen(c.format, 'cup')),
        knopf(t('To the challenges'), zurueck, true), h('span.luft'), !c.fertig && aufgeben(t('Give up cup'), frage, fragen, ende)));
  }

  // ---- The session: its four steps, the focus before the start, the evaluation after it ----
  function einheitSeite(daten, k, { neu, wahl, waehle, starten, spielen, zurueck, planen, frage, fragen, ende }) {
    const x = neu ? null : daten.einheit, format = x ? x.format : k, arten = M.schwerpunkte(format), sp = x ? x.schwerpunkt : arten.includes(wahl) ? wahl : arten[0];
    const zielText = (s) => { const z = M.einheitZiel(s, format); return t(z.text, { n: zahl(z.n) }); };
    const schritt = ({ art }, i) => {
      const e = x && x.spiele[i], dran = x && !x.fertig && i === x.spiele.length, [name, text] = SCHRITT[art];
      return h(`div.schritt${dran ? '.an' : ''}${e ? '.fertig' : ''}`, null, h('i', null, zahl(i + 1)),
        h('div', null, h('b', null, art === 'schwerpunkt' ? mit(name(), PUNKT[sp]()) : name()), h('span', null, art === 'schwerpunkt' ? zielText(sp) : text())),
        e && e.ziel != null && h(`span.mz2.${e.ziel ? 'gut' : 'schlecht'}`, null, e.ziel ? `✓ ${t('Goal reached')}` : `✗ ${t('Goal missed')}`),
        e && h(`b.erg.${e.sieg ? 'gut' : 'schlecht'}`, null, stand(...e.tore)));
    };
    let rechts;
    if (!x) {
      rechts = h('div.p', null, h('div.h2', null, t('Choose a focus'), h('small', null, t('counts in the second and third match'))),
        h('div.punkte', null, arten.map((s) => h(`button.punkt${s === sp ? '.an' : ''}`, { onclick: () => waehle(s) }, h('b', null, PUNKT[s]()), h('span', null, zielText(s))))));
    } else if (x.fertig) {
      const n = x.spiele.length, summe = (f) => x.spiele.reduce((a, e) => a + f(e), 0), l = A.leistung(daten, format), eins = (v) => zahl(Math.round(v * 10) / 10);
      rechts = h('div.p', null, h('div.h2', null, t('Evaluation')),
        h('div.kpis.zwei2', null, [[t('Wins'), `${zahl(summe((e) => (e.sieg ? 1 : 0)))} / ${zahl(n)}`], [t('Points'), punkte(summe((e) => e.nachher - e.vorher))]].map(([name, wert]) => h('div.kpi', null, h('b', null, wert), h('span', null, name)))),
        paar(t('Focus goals reached'), t('{n} of {m}', { n: zahl(x.spiele.filter((e) => e.ziel).length), m: zahl(2) })),
        paar(t('Goals per game'), t('{n} (average {m})', { n: eins(summe((e) => e.tor) / n), m: eins(l.tore || 0) })),
        paar(t('Saves per game'), t('{n} (average {m})', { n: eins(summe((e) => e.paraden) / n), m: eins(l.paraden || 0) })));
    } else {
      const b = W.klemmen(M.stufe(daten, format, 'einheit', new Date()));
      rechts = h('div.p', null, h('div.h2', null, t('Match {a} of {b}', { a: zahl(x.spiele.length + 1), b: zahl(M.EINHEIT.length) })), h('p.t', null, `${mit(t('Focus'), PUNKT[sp]())} · ${zielText(sp)}`),
        h('div.mk-gegner', null, wappen(b, 64), h('div', null, h('small', null, t('Opponents')), h('b', null, rangName(b)))), h('p.t', null, t('You can stop after any match and go on later.')));
    }
    return h('div.tm-i.einheit', null,
      h('div.p', null, h('div.h2', null, t('Training session'), h('small', null, `${iso(format)} · ${t('About 30 minutes')}`)), h('div.schritte', null, M.EINHEIT.map(schritt))), rechts,
      h('div.fuss', null, !x ? knopf(t('Start session'), () => starten(sp)) : x.fertig ? knopf(t('Plan the next session'), planen) : knopf(t('Play match {n}', { n: zahl(x.spiele.length + 1) }), () => spielen(format, 'einheit')),
        knopf(t('To the challenges'), zurueck, true), h('span.luft'), x && !x.fertig && aufgeben(t('Give up session'), frage, fragen, ende)));
  }

  // ---- After a match: what this kind of match brought, above the rank ----
  function ergebnis(daten, e) {
    const sieg = A.gewonnen(e), kasten = (gut, bild, titel, text) => h(`div.mb.${gut ? 'gut' : 'schlecht'}`, null, bild, h('div', null, h('b', null, titel), text && h('span', null, text)));
    const bleibt = t('Your rank stays {r}.', { r: rangName(e.nachher) });
    if (e.art === 'cup' && daten.cup) {
      const c = daten.cup;
      return kasten(sieg, h('span.mk-z', null, ikon('pokal')), c.sieg ? t('You won the training cup') : sieg ? t('Next round') : t('Knocked out'), c.fertig ? null : mit(RUNDE[M.cupRunde(c)](), teamName(daten, M.cupGegner(c))));
    }
    if (e.art === 'einheit' && daten.einheit) {
      const x = daten.einheit, letzt = x.spiele.at(-1) || {};
      return kasten(letzt.ziel ?? sieg, h('span.mk-z', null, ikon('plan')), x.fertig ? t('Session finished') : t('Match {a} of {b}', { a: zahl(x.spiele.length), b: zahl(M.EINHEIT.length) }), letzt.ziel == null ? null : letzt.ziel ? t('Goal reached') : t('Goal missed'));
    }
    if (e.art === 'pruefung') return kasten(sieg, h('span.mk-z', null, ikon('uhr')), sieg ? t('Exam passed') : t('Exam not passed'), bleibt);
    if (e.art === 'frueher') return kasten(sieg, h('span.mk-z', null, ikon('rueck')), sieg ? t('You beat your earlier self') : t('Your earlier self won'), bleibt);
    if (e.art === 'handicap') { const da = M.geschafft(e); return kasten(da, h('span.mk-z', null, '+2'), da ? t('Handicap made') : t('Handicap missed'), da ? null : t('It takes a win by two goals.')); }
    return null;
  }
  // The next step after it: { text, art } plays on, { text, seite } opens a page, null: nothing of its own.
  function weiter(daten, e) {
    if (e.art === 'cup' && daten.cup) return daten.cup.fertig ? { text: t('To the bracket'), seite: 'cup' } : { text: t('Play {round}', { round: RUNDE[M.cupRunde(daten.cup)]() }), art: 'cup' };
    if (e.art === 'einheit' && daten.einheit) return daten.einheit.fertig ? { text: t('To the evaluation'), seite: 'einheit' } : { text: t('Play match {n}', { n: zahl(daten.einheit.spiele.length + 1) }), art: 'einheit' };
    return null;
  }

  // ---- The calendar: a month, Monday first like the weekly goals. zurueck: months back from today. ----
  function kalender(daten, zurueck, blaettern) {
    const heute = new Date(), erster = new Date(heute.getFullYear(), heute.getMonth() - zurueck, 1), m = A.monat(daten, erster.getFullYear(), erster.getMonth());
    const fruehester = Object.keys(daten.tage || {}).sort()[0], ende = !fruehester || A.tag(erster).slice(0, 7) <= fruehester.slice(0, 7);
    const wochentag = (i) => new Intl.DateTimeFormat(ort(), { weekday: 'short' }).format(new Date(2026, 5, 1 + i)); // 1 June 2026 is a Monday
    const zelle = (x, i) => {
      const jetzt = x.tag === A.tag(heute), spaeter = x.tag > A.tag(heute);
      return h(`div.tag${x.n ? `.w${x.n >= 5 ? 3 : x.n >= 3 ? 2 : 1}` : ''}${jetzt ? '.heute' : ''}${spaeter ? '.spaeter' : ''}`, null, h('b', null, zahl(i + 1)), x.n > 0 && h('span', null, stand(x.s, x.n - x.s)), x.e > 0 && h('em', { title: t('Session finished') }, '✓'));
    };
    const pfeil = (richtung, zeichen, aus, name, ziel) => h('button.kpf', { 'data-monat': richtung, 'aria-label': name, disabled: aus, onclick: () => blaettern(ziel) }, zeichen);
    const serie = A.tagesserie(daten, heute), imMonat = (z) => A.tag(new Date(z)).slice(0, 7) === A.tag(erster).slice(0, 7);
    const pokale = (daten.pokale || []).filter((x) => imMonat(x.zeit)).length, abz = Object.entries(daten.abzeichen || {}).filter(([k, z]) => ABZ[k] && imMonat(z)).map(([k]) => ABZ[k]());
    return h('div.tm-i.kal', null,
      h('div.p.kal-m', null, h('div.kal-k', null, pfeil('zurueck', '‹', ende, t('Previous month'), zurueck + 1), h('b', null, new Intl.DateTimeFormat(ort(), { month: 'long', year: 'numeric' }).format(erster)), pfeil('vor', '›', zurueck === 0, t('Next month'), zurueck - 1)),
        h('div.kal-g', null, Array.from({ length: 7 }, (_, i) => h('small', null, wochentag(i))), Array.from({ length: (erster.getDay() + 6) % 7 }, () => h('div.leer')), m.tage.map(zelle)),
        h('div.kal-l', null, h('span', null, h('i.w1'), t('Training day')), h('span', null, h('i.w2'), t('from {n} matches', { n: zahl(3) })), h('span', null, h('i.w3'), t('from {n} matches', { n: zahl(5) })), h('span', null, t('Numbers: wins and losses')))),
      h('div.p.kal-r', null, h('div.tagserie', null, h('b', null, zahl(serie)), h('span', null, t('Training days in a row'))),
        h('div.h2', null, t('Month in review')),
        paar(t('Days trained'), zahl(m.trainiert)), paar(t('Matches'), zahl(m.spiele)), paar(t('Wins'), m.spiele ? `${zahl(m.siege)} (${zahl(Math.round((100 * m.siege) / m.spiele))} %)` : zahl(0)),
        paar(t('Sessions'), zahl(m.einheiten)), paar(t('Trophies'), zahl(pokale)),
        Object.entries(m.punkte).map(([k, x]) => paar(t('Points in {format}', { format: iso(k) }), punkte(x))),
        abz.length > 0 && [h('div.h2', null, t('New badges')), h('p.t', null, abz.join(' · '))]));
  }

  return { NAME, teamName, teamBild, uebersicht, cupSeite, einheitSeite, ergebnis, weiter, kalender };
}
