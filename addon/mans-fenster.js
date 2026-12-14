(w) => {
  // The page "Mans" in the tab "Ultimate". w are the tools of ultimate-fenster.js, M the rules (mans.js).
  // Until the teams stand everything only happens here: the queue fills up and the captains pick. Then the round becomes a match of the hub.
  const { R, M, t, h, einzeln, zahl, geld, datum, reihe, prozent, sprache, svg, bild, icon, foto, logo, karte, C, rl, heute, spieler, club, tu, sage, frei, zeichne, imMatch, sichtbar, spielen, simulieren } = w;
  const MODUS = { 1: 'One against one', 2: 'Two against two', 3: 'Three against three' };
  const RUHIG = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ui = { n: 3, phase: 'frei', leute: [], da: 0, zug: 0, meine: [], gelesen: null, sig: null, versucht: null };
  let uhr = null;

  const m = () => rl().mans, ich = () => C().userPlayerId, mmr = (id, n) => m().tab[id][n - 1][0], name = (id) => (spieler(id) || { name: '?' }).name;
  // In Arabic "6 Mans" and "+1" have to keep their order.
  const iso = (text) => (sprache() === 'ar' ? `\u2066${text}\u2069` : text), modus = (n) => iso(M.MODI[n]), vorzeichen = (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)}`;
  const runden = () => M.runden(rl(), heute()), partie = () => (m().offen && (C().fixtures || []).find((f) => f.rlhu === m().offen.id)) || null;
  const monatsname = (tag) => { const x = datum(tag, { month: 'long' }); return x.slice(0, 1).toUpperCase() + x.slice(1); };

  // ---- Queue and picks, only in this window ----
  const spaeter = (ms, f) => { clearTimeout(uhr); uhr = setTimeout(() => { uhr = null; if (sichtbar() && ui.phase !== 'frei') f(); else aus(); }, RUHIG() ? 0 : ms); };
  function aus() {
    clearTimeout(uhr);
    uhr = null;
    ui.phase = 'frei';
  }
  const signatur = () => `${S.saveId}|${heute()}|${runden()}`;
  function suchen() {
    const leute = M.lobbyHeute(C(), rl(), ui.n);
    if (!leute) { window.showToast(t('Nobody is available for that right now.'), 'error'); return; }
    Object.assign(ui, { phase: 'suche', leute, da: RUHIG() ? leute.length : 1, zug: 0, meine: [], sig: signatur(), gelesen: gelesen() });
    zeichne();
    spaeter(550, kommt);
  }
  function kommt() {
    if (ui.da < ui.leute.length) ui.da++;
    if (ui.da < ui.leute.length) { zeichne(); spaeter(300 + Math.random() * 400, kommt); return; }
    zeichne();
    spaeter(700, () => { ui.phase = 'wahl'; weiter(); });
  }
  const wahl = () => M.wahl(ui.leute, ich(), ui.meine, ui.zug);
  function weiter() {
    const x = wahl();
    if (x.dran == null) {
      zeichne();
      spaeter(ui.n === 1 ? 0 : 900, () => { const { n, meine } = ui; aus(); tu({ art: 'mans-start', n, runde: runden() + 1, meine }); });
    } else if (x.selbst) zeichne(); else { zeichne(); spaeter(1100, () => { ui.zug++; weiter(); }); }
  }
  function nimm(id) {
    const x = ui.phase === 'wahl' && wahl();
    if (!x || !x.selbst || !x.frei.some((p) => p.id === id)) return;
    ui.meine.push(id);
    ui.zug++;
    weiter();
  }

  // ---- What the page shows ----
  const gelesen = () => (m().ergebnis ? `${heute()}|${m().ergebnis.runde}` : null);
  function lage() {
    if (m().offen) return 'bereit';
    if (ui.phase !== 'frei' && ui.sig !== signatur()) aus();
    if (ui.phase !== 'frei') return ui.phase;
    if (m().ende) return 'monat';
    return m().ergebnis && ui.gelesen !== gelesen() ? 'ergebnis' : 'frei';
  }
  // null or the reason why it is closed, for the head of the tab and the page.
  function zu() {
    if (!R.meinClub(C())) return { titel: t('You have no club at the moment.'), text: '', ab: null };
    const z = M.zu(C(), rl());
    if (!z || z.grund === 'offen') return null;
    const heuteBelegt = rl().plan.find((e) => e.tag === heute() && [...R.OFFEN, 'played'].includes(e.st)), turnier = R.sperre(C(), heute());
    const text = {
      locked: () => [t('Closed: {event}', { event: turnier.name }), t('While {event} is running, the Mans are closed for everybody.', { event: turnier.name })],
      taken: () => [t(heuteBelegt.art === 'show' ? 'Showmatch against {name}' : 'Scrim against {name}', { name: heuteBelegt.art === 'show' ? heuteBelegt.gegner.map(name).join(' & ') : club(heuteBelegt.gegner).name }), t('The evening is already taken. There are Mans only on free evenings.')],
      league: () => [t('League match today'), t('The evening is already taken. There are Mans only on free evenings.')],
      camp: () => [t('Bootcamp'), t('You are away with your team this week.')],
      evenings: () => [t('No evening left this week'), t('Scrims, showmatches and Mans share the same evenings.')],
      runden: () => [t('That is enough for today'), m().weg === heute() ? t('You left after the teams were set. That costs {n} MMR and ends the evening.', { n: M.VERLASSEN })
        : t('Three rounds in one evening are enough. Won: {n}', { n: zahl(m().letzte.filter((e) => e.tag === heute() && e.wir > e.sie).length) })],
      away: () => [t('You are away that day.'), ''], late: () => [t('The season is over.'), ''],
    }[z.grund]();
    return { titel: text[0], text: text[1], ab: z.ab && t('Open again from {date}', { date: datum(z.ab) }) };
  }

  // ---- Small parts ----
  const rang = (wert, klasse = '') => h(`span.ma-ra.ma-r${M.rang(wert)}${klasse}`, null, M.rang(wert));
  const aenderung = (d) => h(d > 0 ? 'b.gut' : 'b.ma-ab', { dir: 'ltr' }, vorzeichen(d));
  const knopf = (klasse, rolle, f, text, mehr = {}) => h(`button.${klasse}`, { 'data-f': rolle, onclick: f, ...mehr }, text);
  function kurve(werte) {
    if (werte.length < 2) return null;
    const [b, hoch] = [120, 34], lo = Math.min(...werte) - 8, hi = Math.max(...werte) + 8, pt = werte.map((y, i) => [(i / (werte.length - 1)) * (b - 8) + 4, hoch - 4 - ((y - lo) / (hi - lo)) * (hoch - 8)].map((x) => x.toFixed(1)));
    const el = svg(`<path d="M${pt.map((x) => x.join(' ')).join('L')}"/><circle cx="${pt.at(-1)[0]}" cy="${pt.at(-1)[1]}" r="3.500"/>`, `0 0 ${b} ${hoch}`);
    el.setAttribute('class', `${w.VOR}ma-ku`);
    return el;
  }
  function modusKarte(n, phase) {
    const z = m().tab[ich()][n - 1], jetzt = m().offen ? m().offen.n : ui.n, eingestuft = M.eingestuft(z);
    return h('button.ma-mk', { 'data-f': `modus${n}`, 'aria-pressed': jetzt === n ? 'true' : 'false', disabled: jetzt !== n && (!!m().offen || ui.phase !== 'frei'), onclick: () => { ui.n = n; if (phase === 'ergebnis') ui.gelesen = gelesen(); zeichne(); } },
      h('span.ma-mt', null, h('b', null, modus(n)), h('small', null, t(MODUS[n]))),
      h('span.ma-wert', null, eingestuft ? rang(z[0], '.ma-gross') : h('span.ma-ra.ma-r0.ma-gross', null, '?'), h('strong', null, z[0]), kurve(m().verlauf[n])),
      h('small', null, eingestuft ? t('Place {n}, {a} won, {b} lost', { n: zahl(M.liste(m().tab, n).indexOf(ich()) + 1), a: zahl(z[1]), b: zahl(z[2]) }) : t('Placement: {n} of {m} rounds', { n: zahl(z[3]), m: zahl(M.EINSTUFUNG) })));
  }
  // Five weeks: red is closed, grey an evening that is taken. The name stands on the first day and on every Monday.
  function tage() {
    const montag = R.montag(heute()), wochentag = sprache() === 'ar' ? 'narrow' : 'short';
    const kurz = (e) => ({ lcq: 'LCQ', worlds: 'Worlds', major: 'Major', duel: (/\dv\d/.exec(e.name) || ['Duel'])[0], cup: 'Cup' }[e.art] || e.name);
    const termin = (tag) => {
      const turnier = R.sperre(C(), tag), camp = rl().camp && rl().camp.montag === R.montag(tag), abend = rl().plan.find((e) => e.tag === tag && [...R.OFFEN, 'played'].includes(e.st));
      const name = turnier ? ['rot', kurz(turnier), turnier.von] : camp ? ['rot', t('Camp'), rl().camp.montag] : abend ? ['abend', t(abend.art === 'show' ? 'Show' : 'Scrim'), tag] : rl().liga && rl().liga.belegt.includes(tag) ? ['abend', t('League'), tag] : m().tage.includes(tag) ? ['abend', iso('Mans'), tag] : null;
      // No name: the week is full, I am away, or the season is over.
      return name || (tag >= heute() && ['evenings', 'away', 'late'].includes(R.planbar(C(), rl(), tag, 1, null, 0)) ? ['abend'] : null);
    };
    return [...Array.from({ length: 7 }, (_, i) => h('span.ma-th', null, datum(R.plusTage(montag, i), { weekday: wochentag }).replace('.', ''))), ...Array.from({ length: R.WOCHEN * 7 }, (_, i) => {
      const tag = R.plusTage(montag, i), x = termin(tag);
      return h(`span${x ? '.ma-' + x[0] : ''}${tag < heute() ? '.ma-alt' : tag === heute() ? '.ma-heute' : ''}`, null, h('b', null, zahl(+tag.slice(8))), x && x[1] && (tag === x[2] || i % 7 === 0) && h('small', null, x[1]));
    })];
  }
  function kalender() {
    const frei = Math.max(0, R.abendeWoche(rl()) - R.abende(rl(), heute())), alle = R.abendeWoche(rl());
    return karte('ma-kk', t('When it is open'), null,
      h('p.ma-af', null, h('span.ma-ap', { role: 'img', 'aria-label': t('Evenings taken: {n} of {m}', { n: zahl(alle - frei), m: zahl(alle) }) }, Array.from({ length: alle }, (_, i) => h(i < alle - frei ? 'i.ma-an' : 'i'))), t('Evenings free: {n} of {m}', { n: zahl(frei), m: zahl(alle) })),
      h('div.ma-kal', { role: 'img', 'aria-label': t('Calendar, red days are closed') }, tage()));
  }
  function tabelle(n) {
    const { tab, gestern } = m(), liste = M.liste(tab, n), meiner = liste.indexOf(ich());
    const zeile = (id, i) => {
      const alt = gestern[n].indexOf(id), d = alt < 0 ? 0 : alt - i, z = tab[id][n - 1], p = spieler(id) || { name: '?' };
      return h(`li${id === ich() ? '.ma-ich' : ''}${i < 3 ? '.ma-vorn' : ''}`, null, h('em', null, zahl(i + 1)),
        h(`span.ma-pf${d > 0 ? '.ma-auf' : d < 0 ? '.ma-runter' : ''}`, { title: d ? t(d > 0 ? 'Up since yesterday: {n}' : 'Down since yesterday: {n}', { n: zahl(Math.abs(d)) }) : null }, d !== 0 && icon(d > 0 ? 'hoch' : 'runter')),
        foto(id, 'ma-fo'), h('span.ma-na', null, h('b', null, p.name), h('small', null, club(p.teamId).name)), h('span.ma-sn', { dir: 'ltr' }, `${z[1]}:${z[2]}`), rang(z[0]), h('strong', null, z[0]));
    };
    return [h('ol.ma-li.li', { 'data-rolle': `mans${n}`, tabindex: 0, 'aria-label': t('Ranking {mode}', { mode: modus(n) }) }, liste.slice(0, 100).map(zeile)),
      meiner < 0 ? h('p.ma-kl', null, t('You are in here after your first round.')) : meiner > 11 && h('ol.ma-li.ma-fest', null, zeile(ich(), meiner))];
  }
  const letzteRunden = () => h('div.ma-lr', null, h('h4', null, t('Your last rounds')), m().letzte.length
    ? h('ul', null, m().letzte.slice(0, 4).map((e) => h('li', null, h(e.wir > e.sie ? 'i.ma-g' : 'i.ma-v', null, t(e.wir > e.sie ? 'W' : 'L')), h('span.ma-mo', null, modus(e.n)), h('b', { dir: 'ltr' }, `${e.wir}:${e.sie}`), h('span.ma-ge', null, t('against {names}', { names: reihe(...e.gegen) })), aenderung(e.d))))
    : h('p.ma-kl', null, t('None yet. After five rounds you have your rank.')));

  // One seat, filled or still open.
  function sitz(id, n, o = {}) {
    if (id == null) return h('div.ma-si.ma-frei', null, h('span', null, o.text || t('Open seat')));
    const p = spieler(id) || { name: '?' }, wert = o.alt ?? mmr(id, n), inhalt = [
      foto(id, 'ma-fo'), o.kapitaen && h('span.ma-kap', { title: t('Captain') }, icon('krone')), h('span.ma-na', null, h('b', null, p.name), h('small', null, logo(p.teamId, 'ls'), h('span', null, club(p.teamId).name))),
      h('span.ma-mm', null, rang(wert), o.d != null ? [h('b', null, wert + o.d), aenderung(o.d)] : h('b', null, wert)),
    ];
    if (o.waehlen) return h('button.ma-si.ma-waehlbar', { 'data-f': `nimm${id}`, onclick: einzeln(() => nimm(id)) }, inhalt, h('em', null, t('Pick')));
    return h(`div.ma-si${id === ich() ? '.ma-ich' : ''}${o.neu ? '.ma-neu' : ''}`, null, inhalt, o.mvp && h('em', null, 'MVP'));
  }
  const team = (seite, ids, n, o) => h(`div.ma-sp.ma-s${seite}`, null,
    h('header', null, h('b', null, t(seite ? 'Team Orange' : 'Team Blue')), h('span', null, t('Average {n}', { n: Math.round(ids.reduce((x, id) => x + (o.alt ? o.alt[id] : mmr(id, n)), 0) / ids.length) }))),
    Array.from({ length: n }, (_, i) => sitz(ids[i], n, { kapitaen: n > 1 && i === 0, text: t('Still to be picked'), ...(o.alt ? { alt: o.alt[ids[i]], d: o.d[ids[i]], mvp: o.mvp === ids[i] } : {}) })));
  const staende = (a, b) => h('span.ma-stand', null, h('i', null, zahl(a)), ':', h('i', null, zahl(b)));
  const titel = (gross, klein) => h('div.ma-ti', null, h('h2', null, gross), h('p', null, klein));

  // ---- The middle ----
  function start() {
    const z = zu(), { n } = ui;
    if (z) return [h('div.ma-zu', null, icon('zu'), h('b', null, z.titel), h('p', null, z.text), z.ab && h('p.ma-wieder', null, z.ab)), letzteRunden()];
    const nah = M.liste(m().tab, n).filter((id) => id !== ich() && Math.abs(mmr(id, n) - mmr(ich(), n)) <= 100).sort((a, b) => Math.abs(mmr(a, n) - mmr(ich(), n)) - Math.abs(mmr(b, n) - mmr(ich(), n)) || a - b);
    return [h('div.ma-start', null, h('h2', null, modus(n)),
      h('p', null, `${t(n === 1 ? 'You play against a pro with about the same MMR.' : 'You play with pros of about the same MMR. The two best are captains and pick the teams.')} ${t('Every round is a best of 3.')}`),
      h('div.ma-da', null, nah.slice(0, 9).map((id) => foto(id, 'ma-fo')), h('span', null, t('Players at your level: {n}', { n: zahl(nah.length) }))),
      knopf('bt.haupt', 'los', suchen, t('Join the queue'), { disabled: imMatch() })), letzteRunden()];
  }
  function warteschlange() {
    const { n, leute, da } = ui;
    if (da === 1 || da === leute.length) sage(t('{n} of {m} are here', { n: zahl(da), m: zahl(leute.length) })); // not with every single one
    return [titel(t('{n} of {m} are here', { n: zahl(da), m: zahl(leute.length) }), t('It starts in a moment.')),
      h(`div.ma-warte.ma-n${n}`, null, leute.map((p, i) => sitz(i < da ? p.id : null, n, { neu: i === da - 1 && i > 0 }))),
      h('div.ma-kn', null, knopf('bt.ma-zweit', 'raus', () => { aus(); zeichne(); }, t('Leave the queue')))];
  }
  function waehlen() {
    const { n } = ui, x = wahl(), drehen = x.teams[1].some((p) => p.id === ich()), [blau, orange] = (drehen ? x.teams.slice().reverse() : x.teams).map((l) => l.map((p) => p.id)), reihen = M.REIHE[n];
    const zwei = x.selbst && reihen[x.zug] === reihen[x.zug + 1];
    if (x.selbst) sage(t('You are captain, your turn'), t(zwei ? 'Pick two players.' : 'Pick one player.')); else if (x.dran != null && x.teams[x.dran].length) sage(t('{name} is picking', { name: name(x.teams[x.dran][0].id) }));
    return [x.selbst ? titel(t('You are captain, your turn'), t(zwei ? 'Pick two players.' : 'Pick one player.')) : titel(x.dran == null ? t('The teams are set') : t('{name} is picking', { name: x.teams[x.dran].length ? name(x.teams[x.dran][0].id) : '' }), t('The captains put the teams together.')),
      h(`div.ma-ma.ma-n${n}.ma-mitpool`, null, team(0, blau, n, {}), h('div.ma-pool', null, x.frei.map((p) => sitz(p.id, n, { waehlen: x.selbst }))), team(1, orange, n, {})), h('div.ma-kn', null, knopf('bt.ma-zweit', 'raus', () => { aus(); zeichne(); }, t('Leave the queue')))];
  }
  function bereit() {
    const { n, teams } = m().offen, fx = partie(), laeuft = imMatch(), z = m().tab[ich()][n - 1], schnitt = teams.map((l) => l.reduce((x, id) => x + mmr(id, n), 0) / n), erwartet = M.erwartet(schnitt[0], schnitt[1]), angefangen = !!fx && fx.games.length > 0;
    if (!laeuft && !angefangen) sage(`${t('The teams are set')}.`, teams.map((l, i) => `${t(i ? 'Team Orange' : 'Team Blue')}: ${reihe(...l.map(name))}.`).join(' '));
    // The real chance comes from how good both teams are. What a win brings comes from the MMR.
    const gut = teams.map((l) => l.reduce((x, id) => x + (spieler(id) ? M.kraft(spieler(id)) : 0), 0) / n), chance = M.siegchance(gut[0], gut[1]);
    const mitte = laeuft ? h('div.ma-er.ma-vs', null, angefangen ? h('strong', null, staende(fx.homeWins, fx.awayWins)) : h('strong', null, 'VS'), h('i.ma-la', { 'aria-hidden': 'true' }))
      : angefangen ? h('div.ma-er', null, h('strong', null, staende(fx.homeWins, fx.awayWins)), h('ul', null, fx.games.map((g, i) => h('li', null, t('Game {n}', { n: zahl(i + 1) }), staende(g.homeGoals || 0, g.awayGoals || 0)))))
        : h('div.ma-er.ma-vs', null, h('strong', null, 'VS'), h('p', null, t('Chance to win')), h('b', null, prozent(Math.round(chance * 100))),
          h('ul', null, h('li', null, t('Win'), h('span', { dir: 'ltr' }, aenderung(M.schritt(z, erwartet, true)), ' MMR')), h('li', null, t('Loss'), h('span', { dir: 'ltr' }, aenderung(M.schritt(z, erwartet, false)), ' MMR'))));
    return [laeuft ? titel(t('The round is running in Rocket League'), t('The result comes here by itself.')) : titel(t('The teams are set'), `${t('Every round is a best of 3.')} ${t('Play it yourself or simulate it.')}`),
      h(`div.ma-ma.ma-n${n}`, null, team(0, teams[0], n, {}), mitte, team(1, teams[1], n, {})),
      h('div.ma-kn', null, !laeuft && fx && [knopf('bt.haupt', 'spielen', () => spielen(fx.id), angefangen ? t('Continue') : t('Start in game')), knopf('bt.ma-zweit', 'sim', () => simulieren(fx.id), t('Simulate')), knopf('kl.leise', 'gehen', () => tu({ art: 'mans-weg' }), t('Leave, costs {n} MMR', { n: M.VERLASSEN }))])];
  }
  function ergebnis() {
    const e = m().ergebnis, gewonnen = e.wir > e.sie, weg = () => { ui.gelesen = gelesen(); ui.n = e.n; };
    const o = { alt: e.vorher, d: e.d, mvp: e.mvp };
    sage(`${modus(e.n)}:`, t(gewonnen ? 'Won' : 'Lost'), `${e.wir}:${e.sie}`);
    return [titel(t('{mode}, round {n} of {m}', { mode: modus(e.n), n: zahl(e.runde), m: zahl(M.RUNDEN) }), [t(e.selbst ? '{n} XP for you.' : '{n} XP for you, simulated counts half.', { n: zahl(e.xp) }), e.rivale && t('Rivalry with {name} +1.', { name: e.rivale })].filter(Boolean).join(' ')),
      h(`div.ma-ma.ma-n${e.n}`, null, team(0, e.teams[0], e.n, o), h('div.ma-er', null, h(gewonnen ? 'b.gut' : 'b.ma-ab', null, t(gewonnen ? 'Won' : 'Lost')), h('strong', null, staende(e.wir, e.sie)), h('ul', null, e.spiele.map(([a, b], i) => h('li', null, t('Game {n}', { n: zahl(i + 1) }), staende(a, b))))), team(1, e.teams[1], e.n, o)),
      h('div.ma-kn', null, !zu() && knopf('bt.haupt', 'los', einzeln(() => { weg(); suchen(); }), t('Next round')), knopf('bt.ma-zweit', 'schluss', einzeln(() => { weg(); zeichne(); }), t('Done for today')))];
  }
  function monat() {
    const { ende } = m();
    return h('div.ma-mon', null, h('h2', null, t('{month} is over', { month: monatsname(`${ende.monat}-01`) })), h('div.ma-m3', null, ende.modi.map((x) => h('div', null, h('h4', null, modus(x.n)),
      h('b.ma-pl', null, x.p ? t('Place {n}', { n: zahl(x.p) }) : t('Not in the ranking')),
      h('p', null, x.preis ? h('span.gut', null, t('Prize money: {m}', { m: geld(x.preis) })) : x.p && !x.genug ? t('Prize money needs at least {n} rounds.', { n: zahl(M.MINDESTENS) }) : t('Prize money is for the first three.')),
      h('p', null, t('MMR {a}, now {b}', { a: x.r, b: x.neu })), x.erster && h('p', null, t('First: {name}', { name: x.erster }))))),
    h('p.ma-was', null, t('At the start of a month everybody moves a quarter of the way back to {n}. Wins and losses start at zero.', { n: zahl(M.START) })), knopf('bt.haupt', 'monat', () => tu({ art: 'mans-monat' }), t('Start the new month')));
  }

  function seite() {
    if (!m()) {
      if (!R.meinClub(C())) return karte('', modus(3), null, h('p.leer', null, t('You have no club at the moment.')));
      const versuch = `${S.saveId}|${heute()}`, neu = ui.versucht !== versuch;
      if (neu && frei()) { ui.versucht = versuch; tu({ art: 'mans' }); }
      return karte('', iso('Mans'), null, h('p.leer', null, t(neu ? 'Getting everything ready...' : 'This page could not be shown. The rest of the hub is not affected.')));
    }
    const phase = lage(), n = m().offen ? m().offen.n : phase === 'ergebnis' ? m().ergebnis.n : ui.n, tage = new Date(Date.UTC(+heute().slice(0, 4), +heute().slice(5, 7), 0)).getUTCDate() - +heute().slice(8) + 1;
    return h('div.ma', null, h('div.ma-links', null, [1, 2, 3].map((x) => modusKarte(x, phase)), kalender()),
      karte(`ma-feld.ma-p-${phase}`, null, null, { frei: start, suche: warteschlange, wahl: waehlen, bereit, ergebnis, monat }[phase]()),
      karte('ma-rl', t('Ranking {mode}', { mode: modus(n) }), t('{month}, days left: {n}', { month: monatsname(heute()), n: zahl(tage) }), h('p.ma-pr', null, t('For the first three: {list}', { list: reihe(...M.PREIS.map((x) => iso(geld(x * R.geldMal(C()))))) })), tabelle(n)));
  }
  // Name of a round for the hub's cards, also when it is over.
  const partieName = (fx) => (fx.stage === 'mans' ? M.MODI[fx.teamSize] : null);
  // For the head of the tab.
  function stand() {
    if (!m()) return null;
    const z = zu();
    return z ? { zu: true, titel: z.titel, text: z.ab || '' } : { zu: false, titel: t('Open tonight'), text: t('Rounds left today: {n}', { n: zahl(M.RUNDEN - runden()) }) };
  }
  // For the calendars: what I have played or am about to play on a day. From before the results were kept, only the day itself is known.
  function imHubKalender() {
    const x = m(), tage = {};
    for (const tag of x.tage) {
      const runden = x.letzte.filter((e) => e.tag === tag).reverse(), offen = x.offen && tag === heute() ? [x.offen.n] : [], arten = [...new Set([...runden.map((e) => e.n), ...offen])].sort();
      const text = arten.length ? iso(`${arten.map((n) => 2 * n).join(', ')} Mans`) : 'Mans';
      tage[tag] = { text, kurz: arten.length === 1 ? text : 'Mans', lang: [...runden.map((e) => iso(`${M.MODI[e.n]} ${e.wir}:${e.sie}`)), ...offen.map(modus)].join(', ') || 'Mans' };
    }
    return tage;
  }
  return { titel: 'Mans', seite, kalender: imHubKalender, stand, aus, partieName };
}
