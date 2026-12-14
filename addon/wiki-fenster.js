({ wiki: W, regeln: R, bausteine }) => {
  // The page "Wiki" in the tab "Ultimate". It only reads: S.career and the archived seasons, nothing is stored and nothing is asked from the internet.
  // ultimate-fenster.js puts kopf() and seite() into its page. Names from the save only get in through h(), never as HTML.
  if (window.__rlhuWiki) return;
  const { VOR, sprache, t, ort, zahl, geld, h, englisch, bild, svg, gesicht, wappen } = bausteine;

  const POKAL = '<path d="M7 3h10v2h4v3a5 5 0 0 1-4.600 5A5 5 0 0 1 13 15.900V18h4v3H7v-3h4v-2.100A5 5 0 0 1 7.600 13 5 5 0 0 1 3 8V5h4zm0 4H5v1a3 3 0 0 0 2 2.800zm10 0v3.800A3 3 0 0 0 19 8V7z"/>';
  const PFEIL = '<path d="M4 12h15M13 6l6 6-6 6"/>', LUPE = '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', INFO = '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.2"/>';
  const icon = (inhalt, klasse) => { const el = svg(inhalt, '0 0 24 24'); el.setAttribute('class', VOR + klasse); return el; };
  // The titles of the game stay English.
  const TITEL = {
    worlds_champion: 'World Champion', major_champion: 'Major Champion', worlds_contender: 'World Championship Contender', major_contender: 'Major Contender', regional_champion: 'Regional Champion', contender: 'Contender', challenger: 'Challenger',
    season_champion: 'Season Champion', solo_champion: 'Solo Champion', worlds_finalist: 'Worlds Finalist', worlds_elite: 'Worlds Elite', major_finalist: 'Major Finalist', season_finalist: 'Season Finalist', major_elite: 'Major Elite', season_elite: 'Season Elite',
    wildcard_contender: 'Wildcard Contender', regional_finalist: 'Regional Finalist',
  };

  // ---- What is open, and the index ----
  // One entry per visited page, the last one is open. oben: how far it is scrolled
  const anfang = () => ({ typ: 'haupt', id: null, reiter: '', filter: 'alle', mehr: 60, oben: 0 });
  let weg = [anfang()], spiel = null, ix = null, gezeichnet = null, offen = null, auf = null, zeilen = [], haupt = null, fokus = null;
  const archiv = new Map(); // earlier seasons, already reduced by W.saison
  let laedt = false, wieder = 0;
  const C = () => S.career, hier = () => weg.at(-1);
  const imMatch = () => C().pendingMatch != null;
  const stand = (c) => [c.currentDate, (c.fixtures || []).filter((f) => f.played).length, (c.players || []).reduce((n, p) => (n * 31 + p.teamId) | 0, 0), archiv.size, ...(({ liga, mans } = {}) => [liga ? `${liga.teil}-${liga.tag}-${liga.ko}` : '', !!mans])(c.rlhu)].join();

  function aktuell() {
    const c = C(), wer = [S.saveId, c.startDate, c.userPlayerId].join();
    if (wer !== spiel) { spiel = wer; ix = gezeichnet = null; weg = [anfang()]; offen = null; wieder = 0; archiv.clear(); such.value = ''; }
    // Nothing is worked out while a match is running.
    if (ix && imMatch()) return;
    const jetzt = stand(c);
    if (!ix || ix.stand !== jetzt) { ix = W.sammle(c, [...archiv.values()]); ix.stand = jetzt; }
    lade();
  }
  // Earlier seasons one after the other. Until they are there, and if that fails, the page shows the running season.
  async function lade() {
    const fehlen = (C().seasonHistory || []).map((s) => s.season).filter((n) => n < C().season && !archiv.has(n)), fuer = spiel;
    if (laedt || !fehlen.length || Date.now() < wieder) return;
    laedt = true;
    try {
      for (const n of fehlen) {
        const s = await window.hub.getSeasonHistory(n);
        if (fuer !== spiel) break;
        if (!s) throw new Error(`season ${n} is missing`);
        archiv.set(n, W.saison(s));
      }
    } catch (e) { wieder = Date.now() + 10000; console.error('[RL Hub Ultimate] Wiki, earlier seasons', e); }
    laedt = false;
    if (wurzel.isConnected && !imMatch()) { aktuell(); zeichne(); }
  }

  const gibt = (typ, id) => ({ spieler: ix.spieler, club: ix.clubs, turnier: ix.turniere, partie: ix.partien, liga: { has: (i) => !!ix.liga && !!ix.liga.div[i] } }[typ] || { has: () => !!SEITEN[typ] }).has(id);
  function gehe(typ, id = null, mehr = {}) {
    if (!gibt(typ, id)) { console.error(`[RL Hub Ultimate] Wiki, no page ${typ} ${id}`); return; }
    const neu = { ...anfang(), typ, id, ...mehr };
    if (typ === hier().typ && id === hier().id) weg.pop();
    weg = [...weg, neu].slice(-50);
    offen = null;
    such.value = '';
    zeichne();
    haupt.focus({ preventScroll: true });
  }
  const aendere = (was) => { Object.assign(hier(), was); offen = null; zeichne(); };
  function zufall() {
    const l = [...[...ix.spieler.values()].filter((p) => p.staerke > 55).map((p) => ['spieler', p.id]), ...[...ix.clubs.keys()].map((id) => ['club', id]), ...W.gespielte(ix).map((x) => ['turnier', x.key])];
    gehe(...l[Math.floor(Math.random() * l.length)]);
  }

  // ---- Texts and numbers ----
  const formate = new Map();
  function format(o) {
    const k = sprache() + JSON.stringify(o);
    if (!formate.has(k)) formate.set(k, new Intl.DateTimeFormat(ort(), { timeZone: 'UTC', ...o }));
    return formate.get(k);
  }
  const GANZ = { day: 'numeric', month: 'short', year: 'numeric' }, mittag = (tag) => new Date(`${tag}T12:00Z`);
  const dat = (tag) => format(GANZ).format(mittag(tag)), tagMonat = (tag) => format({ day: 'numeric', month: 'short' }).format(mittag(tag)), spanne = (a, b) => format(GANZ).formatRange(mittag(a), mittag(b));
  const eineStelle = (n) => new Intl.NumberFormat(ort(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n), prozent = (n) => new Intl.NumberFormat(ort(), { style: 'percent' }).format(n);
  const komma = () => (sprache() === 'ar' ? '، ' : ', '), betrag = (n) => englisch(geld(n));
  const land = (nation) => window.I18N.nationName(nation), gebiet = (r) => t(ix.regionen.get(r).name), kuerzel = (r) => englisch(ix.regionen.get(r).kurz);
  // A sentence with elements in it
  const satz = (text, teile) => t(text, Object.fromEntries(Object.keys(teile).map((k) => [k, `\u0001${k}\u0001`]))).split('\u0001').map((x, i) => (i % 2 ? teile[x] : x));
  // The result as two elements that follow the direction of the page, and the result from one side's view
  const ergebnis = (a, b) => h('span.st', null, h('i', null, zahl(a)), ':', h('i', null, zahl(b))), gegen = (wir, sie) => englisch(`${wir}:${sie}`);

  // ---- Links and pictures ----
  const link = (typ, id, inhalt, klasse = '') => h(`button.link${klasse}`, { onclick: () => gehe(typ, id) }, inhalt);
  const eigen = (name) => h('bdi', null, name);
  const spielerVon = (id) => ix.spieler.get(id) || { name: '?' };
  const zuSpieler = (id) => (ix.spieler.has(id) ? link('spieler', id, eigen(spielerVon(id).name)) : null);
  const zuTurnier = (x, text = x.voll) => link('turnier', x.key, englisch(text));
  // A side is a club, the players of a 1v1 or 2v2, or a nation.
  const nameVon = (id) => { const s = ix.clubs.get(id) || ix.seiten.get(id) || { name: '?' }; return s.nation ? land(s.nation) : s.name; };
  function zuSeite(id) {
    if (ix.clubs.has(id)) return link('club', id, eigen(nameVon(id)));
    const s = ix.seiten.get(id), da = s ? s.spieler.filter((x) => ix.spieler.has(x)) : [];
    return da.length ? h('span.paar', null, da.map((x, i) => [i > 0 && ' & ', zuSpieler(x)])) : eigen(nameVon(id));
  }
  const fahne = (nation) => nation && (S.flags || {})[nation];
  const flagge = (nation) => (fahne(nation) ? h('img.fahne', { src: `flags/${encodeURI(fahne(nation))}`, alt: '', title: land(nation) }) : null);
  const foto = (id, klasse = 'foto') => { const el = gesicht(id, spielerVon(id).name, id === ix.ich, klasse); el.setAttribute('loading', 'lazy'); return el; };
  function logo(id, klasse = '') {
    const c = ix.clubs.get(id), s = ix.seiten.get(id);
    const buchstabe = () => h(`span.wk.ohne${klasse}`, null, nameVon(id).slice(0, 1).toUpperCase());
    if (c) return wappen(c.logo, c.name, `wk${klasse}`);
    if (s && s.spieler.length) return foto(s.spieler.find((x) => x === ix.ich || photoOf(x)) ?? s.spieler[0], `wk.voll${klasse}`);
    return s && fahne(s.nation) ? bild(`flags/${encodeURI(fahne(s.nation))}`, `wk.voll${klasse}`) : buchstabe();
  }
  const mitFlagge = (id) => h('span.mit', null, flagge(spielerVon(id).nation), zuSpieler(id)), mitFoto = (id) => h('span.mit', null, foto(id), zuSpieler(id)), mitLogo = (id) => h('span.mit', null, logo(id), zuSeite(id));
  const ohneClub = () => h('span.leise', null, t('Without a club'));
  // The poster of the hub. An open has the one of the next major, if it has none of its own.
  function plakat(x) {
    if (x.modus < 3) return `art/events/duels/${x.modus}v${x.modus}.jpg`;
    const major = x.art !== 'open' ? x : [...ix.turniere.values()].find((y) => y.saison === x.saison && y.art === 'major' && y.von > x.von);
    let datei = x.bild;
    try { datei ||= major && posterFileFor({ kind: major.art, name: major.name }); } catch { /* then the picture of the arena */ }
    return datei ? `art/events/${datei}` : (S.art || {}).background;
  }
  const plakatBild = (x) => { const src = plakat(x); return src && bild(encodeURI(src), 'plakat'); };

  // ---- Tables and lists ----
  const leer = (text = 'Nothing here yet.') => h('p.leer', null, t(text));
  const z = (text) => ({ text }); // a column of numbers
  const zelle = (n) => h('td.z', null, n), tag = (text) => h('td.d', null, text);
  const reihe = (ich, ...zellen) => h(`tr${ich ? '.ich' : ''}`, null, zellen);
  const ueberschrift = (k) => (k.text ? h('th.z', { scope: 'col' }, t(k.text)) : k ? h('th', { scope: 'col' }, t(k)) : h('td'));
  const tabelle = (kopf, inhalt, klasse = '') => (inhalt.length ? h('div.rolle', null, h(`table.tab${klasse}`, null, h('thead', null, h('tr', null, kopf.map(ueberschrift))), h('tbody', null, inhalt))) : leer());
  const stufe = (x) => h(`span.stufe.t${W.stufe(x)}`, { dir: 'ltr' }, `${W.stufe(x)}-Tier`);
  const platzText = ([a, b]) => englisch(a === b ? a : `${a}–${b}`), platzVon = (r) => W.platz(r.turnier, r.eintrag);
  const platzZelle = (p, attr) => h(`td.platz.p${p[0]}`, attr, p[0] === 1 && icon(POKAL, 'pokal'), platzText(p));
  const rang = (n, text = zahl(n)) => h(`span.rang.p${n}`, null, text);

  // fuer: says on which side the player or club of the page was, to colour wins and defeats
  const alsSpieler = (id) => (p) => p.zeilen.find((y) => y.id === id).seite, alsSeite = (id) => (p) => (p.heim === id ? 0 : 1);
  function partien(liste, fuer) {
    return h('ul.partien', null, liste.map((p) => {
      const heim = p.hs > p.gs, x = fuer && fuer(p);
      return h('li', null, h('button', { onclick: () => gehe('partie', p.id) }, h('span.d', null, (hier().typ === 'haupt' ? tagMonat : dat)(p.tag)), h('span.heim', null, h(`b${heim ? '.s' : ''}`, null, eigen(nameVon(p.heim))), logo(p.heim)),
        h(`strong${!fuer ? '' : (x === 0) === heim ? '.gut' : '.ab'}`, null, ergebnis(p.hs, p.gs)), h('span.gast', null, logo(p.gast), h(`b${heim ? '' : '.s'}`, null, eigen(nameVon(p.gast)))),
        h('small', null, englisch(p.turnier ? ix.turniere.get(p.turnier).voll : p.pokal || ''))));
    }));
  }
  const ergebnisse = (liste, mitClub) => tabelle(['Date', 'Place', 'Tier', 'Tournament', ...(mitClub ? ['Club'] : []), 'Last opponent', z('Prize')], liste.map((r) => {
    const p = W.letzte(ix, r), daheim = p && p.heim === r.seite, wir = p && (daheim ? p.hs : p.gs), sie = p && (daheim ? p.gs : p.hs);
    return reihe(false, tag(dat(r.turnier.bis)), platzZelle(platzVon(r)), h('td', null, stufe(r.turnier)), h('td', null, zuTurnier(r.turnier)), mitClub && h('td', null, mitLogo(r.seite)),
      h('td', null, p && h('span.mit', null, h(`b.${wir > sie ? 'gut' : 'ab'}`, null, gegen(wir, sie)), mitLogo(daheim ? p.gast : p.heim))), zelle(r.eintrag.preis ? betrag(r.eintrag.preis) : ''));
  }), '.ergebnisse');
  const KLEIN = ['goals', 'assists', 'saves', 'shots'];
  function statistik(p) {
    const saisons = Object.entries(p.werte).filter(([, w]) => w.games > 0).reverse(), WERTE = ['games', 'wins', 'losses', ...KLEIN, 'mvps'];
    if (!saisons.length) return leer();
    const ges = Object.fromEntries(WERTE.map((k) => [k, saisons.reduce((n, [, w]) => n + (w[k] || 0), 0)]));
    // The hub counts wins and losses by matches, everything else by single games.
    const zeile = (name, w, klasse = '', alle = (w.wins || 0) + (w.losses || 0)) => h(`tr${klasse}`, null, h('th', { scope: 'row' }, name), zelle(zahl(alle)), zelle(zahl(w.wins)), zelle(alle ? prozent((w.wins || 0) / alle) : ''), zelle(zahl(w.games)), [...KLEIN, 'mvps'].map((k) => zelle(zahl(w[k]))));
    return tabelle(['', z('All matches'), z('Wins'), z('%'), z('Games played'), z('Goals'), z('Assists'), z('Saves'), z('Shots'), z('MVPs')], [...saisons.map(([n, w]) => zeile(t('Season {n}', { n }), w)), zeile(t('All games'), ges, '.ges'),
      h('tr.je', null, h('th', { scope: 'row' }, t('Per game')), h('td'), h('td'), h('td'), h('td'), KLEIN.map((k) => zelle(eineStelle(ges[k] / ges.games))), h('td'))]);
  }
  const besteListe = (liste, n, seite) => tabelle(['Player', z('Games played'), z('Goals'), z('Assists'), z('Saves'), z('Per game')], W.summe(liste, seite).slice(0, n)
    .map((x) => reihe(x.id === ix.ich, h('td', null, mitFlagge(x.id)), ['spiele', 'tore', 'vorlagen', 'paraden'].map((k) => zelle(zahl(x[k]))), zelle(eineStelle(x.tore / x.spiele)))));
  const landZelle = (p) => h('td', null, p.nation && h('span.mit', null, flagge(p.nation), land(p.nation)));
  const seit = (id) => { const s = W.stationen(ix, id).at(-1), p = ix.spieler.get(id); return s && s.jetzt && p.seit && s.von === p.seit ? dat(p.seit) : null; };
  const kader = (ids) => tabelle(['Player', 'Country', z('Age'), z('Strength'), 'Since'], [...ids].sort(W.nachStaerke(ix)).map((id) => { const p = ix.spieler.get(id); return reihe(id === ix.ich, h('td', null, mitFoto(id)), landZelle(p), zelle(p.alter), zelle(h('b', null, p.staerke)), tag(seit(id))); }));
  const wechselListe = (liste) => tabelle(['Date', 'Player', 'From', '', 'To'], liste.map((w) => reihe(w.spieler === ix.ich, tag(w.tag ? dat(w.tag) : t('Season {n}', { n: w.saison })), h('td', null, mitFlagge(w.spieler)), h('td', null, w.von != null ? mitLogo(w.von) : w.von === null && ohneClub()), h('td.mitte', null, icon(PFEIL, 'pfeil')), h('td', null, mitLogo(w.zu)))));
  const preise = (x) => {
    const geldDa = W.topf(x) > 0, punkteDa = x.plaetze.some((y) => y.punkte != null);
    let vor = '';
    return tabelle(['Place', ...(geldDa ? [z('Prize')] : []), ...(punkteDa ? [z('Points')] : []), x.modus < 3 ? 'Player' : 'Club'], x.plaetze.map((y) => {
      const p = W.platz(x, y), neu = p.join() !== vor, rowspan = p[1] - p[0] + 1;
      vor = p.join();
      return reihe(dabeiIch(y.seite), neu && [platzZelle(p, { rowspan }), geldDa && h('td.z', { rowspan }, h('b', null, betrag(y.preis))), punkteDa && h('td.z', { rowspan }, y.punkte)], h('td', null, mitLogo(y.seite)));
    }), '.ergebnisse');
  };
  // My club now, or a side I played in
  const dabeiIch = (seite) => (ix.clubs.has(seite) ? ix.clubs.get(seite).kader : (ix.seiten.get(seite) || { spieler: [] }).spieler).includes(ix.ich);
  const turnierListe = (liste) => tabelle(['Tier', 'Tournament', 'Date', z('Prize money'), z('Participants'), 'Winner', 'Runner-up'], liste.map((x) => {
    const erster = W.sieger(x), zweiter = W.zweiter(x);
    return reihe(false, h('td', null, stufe(x)), h('td', null, zuTurnier(x)), tag(spanne(x.von, x.bis)), zelle(W.topf(x) ? betrag(W.topf(x)) : ''), zelle(teilnehmerZahl(x) || ''), h('td', null, erster != null && mitLogo(erster)), h('td', null, zweiter != null && mitLogo(zweiter)));
  }));
  const teilnehmerZahl = (x) => x.plaetze.length || x.gruppen.flatMap((g) => g.seiten).length;
  const titelListe = (liste) => {
    const jahre = new Map();
    for (const x of liste) if (TITEL[x.k]) jahre.set(x.y, [...(jahre.get(x.y) || []), `RLCS ${x.h ? `${x.h} ` : ''}${TITEL[x.k]}`]);
    return jahre.size ? h('dl.titel', { dir: 'ltr' }, [...jahre].sort((a, b) => b[0] - a[0]).map(([jahr, l]) => [h('dt', null, jahr), h('dd', null, l.map((x) => h('span', null, x)))])) : null;
  };
  const rangTabelle = (liste) => tabelle(['Place', 'Club', 'Region', z('Points')], liste.map(({ club: c, platz }) => reihe(c.kader.includes(ix.ich), h('td', null, rang(platz)), h('td', null, mitLogo(c.id)), h('td', null, c.region && kuerzel(c.region)), zelle(h('b', null, zahl(c.punkte))))));
  function rekorde() {
    const r = W.rekorde(ix), zeile = (text, wert, wer, p) => h('li', null, h('small', null, t(text)), h('b', null, wert), wer, link('partie', p.id, dat(p.tag), '.leise'));
    return h('ul.rekorde', null, r.tore && zeile('Most goals in one match', zahl(r.tore.n), mitFlagge(r.tore.spieler), r.tore.partie), r.paraden && zeile('Most saves in one match', zahl(r.paraden.n), mitFlagge(r.paraden.spieler), r.paraden.partie),
      r.sieg && zeile('Highest win', gegen(...r.sieg.stand), mitLogo(r.sieg.seite), r.sieg.partie));
  }
  const vergleich = (id) => tabelle(['Player', 'Club', z('Wins'), z('All matches')], W.gegner(ix, id).map((g) => { const p = spielerVon(g.id); return reihe(g.id === ix.ich, h('td', null, mitFoto(g.id)), h('td', null, p.club != null && mitLogo(p.club)), zelle(h('b', null, zahl(g.siege))), zelle(zahl(g.partien.length))); }));

  // ---- Playoffs ----
  function schliesse() {
    if (!auf) return;
    auf.fenster.remove();
    auf.el.classList.toggle(`${VOR}auf`, false);
    auf.knopf.setAttribute('aria-expanded', 'false');
    auf = offen = null;
  }
  function oeffne(key, el, knopf, p) {
    schliesse();
    const fenster = h('div.einzeln', null, h('header', null, logo(p.heim), h('b', null, ergebnis(p.hs, p.gs)), logo(p.gast)), h('small', null, dat(p.tag), komma(), englisch(t('Bo{n}', { n: p.bo }))), spiele(p, 'ol'),
      p.mvp != null && h('p', null, h('span.mvp', null, 'MVP'), mitFlagge(p.mvp)), link('partie', p.id, t('To the match')));
    el.append(fenster);
    el.classList.toggle(`${VOR}auf`, true);
    knopf.setAttribute('aria-expanded', 'true');
    auf = { el, knopf, fenster };
    offen = key;
  }
  const spiele = (p, wahl) => h(wahl, null, p.spiele.map(([a, b, lang], i) => h(`li.${a > b ? 'h' : 'a'}`, null, h('span', null, t('Game {nr}', { nr: zahl(i + 1) })), h('b', null, ergebnis(a, b)), h('small', null, lang && t('Overtime')))));
  // Pointing at a club marks its way through the tree.
  const zeige = (seite) => zeilen.forEach((x) => x.el.classList.toggle(`${VOR}da`, seite != null && x.seite === seite));
  // wo: the tree and the box both show the final
  function begegnung(x, wo, name) {
    if (!x) return null;
    const p = ix.partien.get(x.partie), key = `${wo} ${x.id}`;
    const el = h('div.spiel', null, name && h('small', null, t(name)), [x.a, x.b].map((seite, k) => {
      const punkte = p ? (p.heim === seite ? p.hs : p.gs) : x.stand && x.stand[k], hinweis = seite != null && wo === 'baum' ? { onmouseenter: () => zeige(seite), onmouseleave: () => zeige(null), onfocusin: () => zeige(seite), onfocusout: () => zeige(null) } : null;
      const zeile = h(`span${seite != null && x.sieger === seite ? '.s' : ''}`, hinweis, seite != null && [logo(seite), zuSeite(seite)], h('em', null, punkte));
      if (wo === 'baum') zeilen.push({ seite, el: zeile });
      return zeile;
    }));
    if (!p) return el;
    const knopf = h('button.info', { 'aria-expanded': 'false', 'aria-label': t('Show match'), onclick: () => (offen === key ? schliesse() : oeffne(key, el, knopf, p)) }, icon(INFO, 'linie'));
    el.append(knopf);
    if (offen === key) oeffne(key, el, knopf, p);
    return el;
  }
  function baum(x) {
    const b = W.baum(x);
    if (!b) return null;
    const kopf = (liste) => h('div.runden', null, liste.map(([name, s]) => h('b', null, name, s && h('small', null, englisch(t('Bo{n}', { n: s.bo }))))));
    const kasten = (wo, inhalt) => h(`div.feld.${wo}`, null, inhalt), linie = (wo) => h(`i.${wo}`);
    const [a, c] = b.haelften;
    if (!a) return h('div.baum.kurz', null, kopf([[t('Final'), b.finale]]), kasten('h1', begegnung(b.finale, 'baum')));
    if (!a.viertel) return h('div.baum.kurz', null, kopf([[t('Semifinals'), a.halb], [t('Final'), b.finale]]), kasten('h1', begegnung(a.halb, 'baum')), kasten('h2', begegnung(c && c.halb, 'baum')), linie('v'), kasten('f', begegnung(b.finale, 'baum')));
    return h('div.baum', null, kopf([[t('Round {n}', { n: zahl(1) }), a.oben], [t('Quarterfinals'), a.viertel], [t('Semifinals'), a.halb], [t('Final'), b.finale]]), b.haelften.map((y, i) => [
      kasten(`o${i}`, begegnung(y.oben, 'baum', 'Upper bracket')), linie(`g.o${i}`), kasten(`u${i}`, begegnung(y.unten, 'baum', 'Lower bracket')), linie(`k.u${i}`), kasten(`q${i}`, begegnung(y.viertel, 'baum')), linie(`v.v${i}`), kasten(`s${i}`, begegnung(y.halb, 'baum')),
    ]), linie('v.vf'), kasten('f', begegnung(b.finale, 'baum')));
  }

  // ---- Parts of a tournament ----
  const RUNDE = { open: 'Opening matches', win: 'Matches of the winners', elim: 'Matches of the losers', dec: 'Deciding matches' };
  const gruppen = (x) => [h('div.zwei', null, W.gruppen(x).map((g) => h('div', null, h('h4', null, t('Group {x}', { x: g.name })),
    h('table.tab.eng', null, h('tbody', null, g.tabelle.map((y, i) => h(`tr${y.siege === 2 ? (y.niederlagen ? '.unten' : '.oben') : y.niederlagen === 2 ? '.raus' : ''}`, null, h('td.mitte', null, zahl(i + 1)), h('td', null, mitLogo(y.seite)), zelle(h('b', null, gegen(y.siege, y.niederlagen))))))),
    g.runden.map((r) => [h('h5', null, t(RUNDE[r.art])), h('ul.gruppe', null, r.slots.map((s) => {
      const p = ix.partien.get(s.partie), heim = p ? p.heim : s.a, gast = p ? p.gast : s.b, seite = (id, wo, ...inhalt) => h(`span.${wo}${s.sieger === id ? '.s' : ''}`, null, inhalt);
      const was = p ? link('partie', p.id, ergebnis(...(p.spiele.length === 1 ? p.spiele[0] : [p.hs, p.gs]))) : h('b', null, s.stand && ergebnis(...s.stand));
      return h('li', null, seite(heim, 'heim', zuSeite(heim), logo(heim)), was, seite(gast, 'gast', logo(gast), zuSeite(gast)));
    }))])))),
  h('p.legende', null, [['oben', 'Upper bracket'], ['unten', 'Lower bracket'], ['raus', 'Eliminated']].map(([k, text]) => [h(`i.${k}`), t(text)]))];
  const clubKarte = (id, ids, marke) => h(`article.karte${ids.includes(ix.ich) ? '.ich' : ''}`, null, h('header', null, logo(id, '.m'), zuSeite(id), marke), ids.length > 0 && h('ul', null, ids.map((y) => h('li', null, mitFlagge(y)))));
  // Only with the line-ups from stored matches
  function teilnehmer(x) {
    const da = x.plaetze.length ? x.plaetze : x.gruppen.flatMap((g) => g.seiten).map((seite) => ({ seite }));
    if (!da.length || !ix.vonTurnier.has(x.key)) return null;
    return h('div.karten', null, da.map((y) => { const p = y.platz && W.platz(x, y); return clubKarte(y.seite, x.modus < 3 ? [] : W.aufstellung(ix, x.key, y.seite), p && rang(p[0], platzText(p))); }));
  }
  function modus(x) {
    const bo = (n) => ({ bo: englisch(t('Bo{n}', { n })) }), alle = (n) => satz('All matches are {bo}', bo(n)), [gruppe, playoff, ende] = x.bo;
    const punkt = (name, ...liste) => h('li', null, h('b', null, t(name)), h('ul', null, liste.map((y) => h('li', null, y))));
    const playoffs = playoff && [playoff === ende ? alle(playoff) : [alle(playoff), komma(), t('Final'), ' ', bo(ende).bo]];
    if (x.gruppen.length) {
      const werte = { g: zahl(x.gruppen.length), n: zahl(x.gruppen[0].seiten.length) };
      return h('ul.modus', null, x.modus < 3 ? punkt('Group stage', t('{g} groups of {n}', werte), t('Two wins and you are through, two defeats and you are out'), alle(gruppe)) : punkt('Group stage', t('{g} groups with {n} clubs each', werte), t('Two wins and a club is through, two defeats and it is out'), alle(gruppe)),
        punkt('Playoffs', t('Whoever stays unbeaten starts in the upper bracket'), ...playoffs));
    }
    return x.art === 'finals' && playoffs ? h('ul.modus', null, punkt('Playoffs', ...playoffs)) : null;
  }

  // ---- Ultimate League: one page per division ----
  // Which of the two leagues of the season
  const ligaZeit = (l) => (l.teil ? t(l.teil === 'spring' ? 'Spring {y}' : 'Fall {y}', { y: l.jahr }) : l.jahr);
  const ligaStufe = (i) => h(`span.stufe.${i ? 'tB' : 'tA'}`, { dir: 'ltr' }, i ? 'B-Tier' : 'A-Tier');
  const division = (i) => t('Division {n}', { n: zahl(i + 1) }), zuLiga = (i, text = division(i)) => link('liga', i, text);
  const ligaGruppen = (d, letzteDivision) => h('div.zwei', null, d.gruppen.map((g) => h('div', null, h('h4', null, t('Group {x}', { x: g.name })), tabelle(['Place', 'Club', z('Wins'), z('Losses'), z('Points')], g.tabelle.map((y, i) => h(`tr${i < 4 ? '.oben' : !letzteDivision && i === g.tabelle.length - 1 ? '.raus' : ''}`, null,
    h('td.mitte', null, zahl(i + 1)), h('td', null, mitLogo(y.seite)), zelle(zahl(y.siege)), zelle(zahl(y.niederlagen)), zelle(h('b', null, zahl(y.punkte)))))))));
  const ligaBaum = (d) => d.baum && h('div.ligabaum', null, d.baum.map((runde, r) => h('div', null, h('b.ligarunde', null, t(['Round of 16', 'Quarterfinals', 'Semifinals', 'Final'][r]), h('small', null, tagMonat(ix.liga.runden[r]))), runde.map((m) => {
    const sieger = m.stand && (m.stand[0] > m.stand[1] ? m.a : m.b);
    return h('div.spiel', null, [m.a, m.b].map((seite, k) => h(`span${seite != null && seite === sieger ? '.s' : ''}`, null, seite != null && [logo(seite), zuSeite(seite)], h('em', null, m.stand && zahl(m.stand[k])))));
  }))));

  // ---- Box with the facts. One line per fact: label and value, without a value the line is left out. ----
  const FAKTEN = {
    spieler(p, erg) {
      const preis = erg.reduce((n, r) => n + (r.turnier.modus === 3 ? r.eintrag.preis : 0), 0);
      return [['Country', p.nation && h('span.mit', null, flagge(p.nation), land(p.nation))], ['Age', p.alter], ['Club', p.club != null ? mitLogo(p.club) : p.club === null && t('Without a club')], ['Strength', p.staerke && h('b', null, p.staerke)],
        ['Followers', p.follower && zahl(p.follower)], ['Since', seit(p.id)], ['Prize money of the clubs', preis > 0 && betrag(preis)],
        ...(W.mans(C(), p.id) || []).map((m) => [englisch(m.modus), [h('b', null, m.r), komma(), t('Place {n}', { n: zahl(m.platz) })]])];
    },
    club(c, erg) {
      const staerke = Math.round(R.staerke(C(), c.id)), r = W.rangliste(ix).find((x) => x.club === c), preis = erg.reduce((n, x) => n + x.eintrag.preis, 0);
      const l = W.ligaVon(ix, c.id);
      return [['Region', c.region && gebiet(c.region)], [englisch('Ultimate League'), l && [zuLiga(l.div), komma(), t('Place {n}', { n: zahl(l.platz) })]], ['Manager', c.leiter && eigen(c.leiter)], ['Strength', staerke > 0 && h('b', null, staerke)], ['World ranking', r && t('Place {n}', { n: zahl(r.platz) })], ['World ranking points', r && zahl(c.punkte)],
        ['Followers', c.follower && zahl(c.follower)], ['Prize money', preis > 0 && betrag(preis)]];
    },
    turnier: (x) => [['Date', spanne(x.von, x.bis)], ['Tier', stufe(x)], ['Region', x.region ? gebiet(x.region) : !['open', 'duell'].includes(x.art) && t('Worldwide')], ['Format', englisch(`${x.modus}v${x.modus}`)], ['Prize money', W.topf(x) > 0 && betrag(W.topf(x))], ['Participants', teilnehmerZahl(x) > 0 && zahl(teilnehmerZahl(x))],
      ['Winner', W.sieger(x) != null && mitLogo(W.sieger(x))], ['Best player', x.mvp != null && mitFlagge(x.mvp)]],
    partie: (p) => [['Tournament', p.turnier ? zuTurnier(ix.turniere.get(p.turnier)) : p.pokal && englisch(p.pokal)], ['Date', dat(p.tag)], ['Format', englisch(t('Bo{n}', { n: p.bo }))], ['Winner', mitLogo(p.hs > p.gs ? p.heim : p.gast)], ['Best player', p.mvp != null && mitFlagge(p.mvp)]],
  };
  const kasten = (name, oben, titel, fakten, ...unten) => h('aside.kasten', null, h('h3', null, name), oben, h('h4', null, t(titel)), h('dl', null, fakten.filter(([, wert]) => wert != null && wert !== false && wert !== 0).map(([text, wert]) => [h('dt', null, typeof text === 'string' ? t(text) : text), h('dd', null, wert)])), unten);
  function pokale(erg) {
    const l = erg.filter((r) => r.eintrag.platz === 1).sort(W.besser);
    return l.length > 0 && [h('h4', null, t('Trophies')), h('div.pokale', null, l.map(({ turnier: x }) => h(`button.t${W.stufe(x)}`, { title: `${x.voll} ${x.jahr}`, 'aria-label': `${x.voll} ${x.jahr}`, onclick: () => gehe('turnier', x.key) }, icon(POKAL, 'pokal'))))];
  }
  function stationen(id) {
    const l = W.stationen(ix, id).reverse();
    return l.length > 0 && [h('h4', null, t('Stations')), h('ol.stationen', null, l.map((s) => h('li', null, h('small', null, s.von ? dat(s.von) : t('Season {n}', { n: s.saison }), s.von && s.bis && s.bis !== s.von && [h('br'), dat(s.bis)]), mitLogo(s.club))))];
  }
  function naechste(region) {
    const l = W.kommende(ix, region).slice(0, 4);
    return l.length > 0 && [h('h4', null, t('Next tournaments')), h('ul.naechste', null, l.map((x) => h('li', null, stufe(x), zuTurnier(x), h('small', null, tagMonat(x.von)))))];
  }

  // ---- Article: header, sections, links to related pages ----
  // titel also becomes the entry in the contents.
  const teil = (titel, inhalt, rechts) => inhalt && Object.assign(h('section.teil', null, h('h3', null, t(titel), rechts), inhalt), { titel });
  const alleZeigen = (reiter, noetig) => noetig && h('button.link', { onclick: () => aendere({ reiter, oben: 0 }) }, t('Show all'));
  const reiter = (liste) => h('div.reiter', { role: 'tablist' }, liste.map(([k, text]) => h('button', { role: 'tab', 'aria-selected': k === hier().reiter ? 'true' : 'false', onclick: () => aendere({ reiter: k, oben: 0, mehr: 60 }) }, t(text))));
  const VIER = [['', 'Overview'], ['ergebnisse', 'Results'], ['partien', 'All matches'], ['statistik', 'Statistics']];
  const linkbox = (titel, reihen) => h('section.linkbox', null, h('h4', null, titel), reihen.filter(([, l]) => l.length).map(([name, l]) => h('div', null, h('b', null, name), h('p', null, l.map((x, i) => [i > 0 && h('i'), x])))));
  const fuss = (kategorien) => h('footer.fuss', null, kategorien.length > 0 && h('b', null, t('Categories'), ':'), kategorien.map(([typ, text, filter], i) => [i > 0 && h('i'), h('button.link', { onclick: () => gehe(typ, null, filter ? { filter } : {}) }, text)]), h('small', null, t('Updated: {date}', { date: dat(ix.heute) })));
  function artikel(titel, unter, inhalt, box = null, einleitung = null, kategorien = []) {
    const teile = [inhalt].flat(Infinity).filter(Boolean), eng = box && schmal.matches;
    haupt = h('main.artikel', { tabindex: -1, onscroll: () => { hier().oben = haupt.scrollTop; } }, h('header', null, h('h2', null, titel), unter, [einleitung].flat(Infinity).some(Boolean) && h('p', null, einleitung)), eng && box, teile, fuss(kategorien));
    return { teile, inhalt: [haupt, box && !eng && box] };
  }
  // A window this narrow has no room for the box next to the article, so it moves under the header.
  const schmal = matchMedia('(max-width: 1172px)');
  // Long lists show the first 60, a button brings more.
  const lang = (liste, bau) => (liste.length ? [bau(liste.slice(0, hier().mehr)), liste.length > hier().mehr && h('button.mehr', { onclick: () => aendere({ mehr: hier().mehr + 120 }) }, t('Show more'))] : leer());
  const regionen = () => h('div.wahl', { role: 'group', 'aria-label': t('Region') }, ['alle', ...ix.regionen.keys()].map((r) => h('button', { 'aria-pressed': hier().filter === r ? 'true' : 'false', onclick: () => aendere({ filter: r, mehr: 60, oben: 0 }) }, r === 'alle' ? t('All') : kuerzel(r))));
  const imFilter = (r) => hier().filter === 'alle' || r === hier().filter;
  const besterPlatz = (erg) => { const b = [...erg].sort((x, y) => x.eintrag.platz - y.eintrag.platz || y.eintrag.preis - x.eintrag.preis)[0]; return b ? [' ', satz('Best result: {place} at {event}.', { place: satz('Place {n}', { n: platzText(platzVon(b)) }), event: zuTurnier(b.turnier) })] : null; };
  const letzte = (liste, fuer) => liste.length > 0 && teil('Latest matches', partien(liste.slice(0, 6), fuer), alleZeigen('partien', liste.length > 6));
  const neueste = (map, id) => [...(map.get(id) || [])].reverse();

  const kurz = (liste, mitSieger) => h(`ul.turniere${mitSieger ? '.mitsieger' : ''}`, null, liste.map((x) => h('li', null, stufe(x), zuTurnier(x), mitSieger ? h('span.mit', null, icon(POKAL, 'pokal'), mitLogo(W.sieger(x))) : h('small', null, spanne(x.von, x.bis)))));
  const SEITEN = {
    haupt() {
      const arenen = ((S.art || {}).backgrounds || []).filter((x) => !/white|light/i.test(x)), blatt = (titel, ...inhalt) => h('section.blatt', null, h('h3', null, t(titel)), inhalt);
      const heute = W.anDiesemTag(ix), laeuft = W.laufende(ix), kommt = W.kommende(ix).slice(0, 4), war = W.gespielte(ix).slice(0, 9), neu = W.wechsel(ix).slice(0, 7), liste = W.rangliste(ix).slice(0, 8);
      const drei = [...ix.partien.values()].filter((p) => p.turnier && ix.turniere.get(p.turnier).modus === 3).slice(-8).reverse(), wappenLink = (id) => h('button', { title: nameVon(id), 'aria-label': nameVon(id), onclick: () => gehe('club', id) }, logo(id));
      haupt = h('main.haupt', { tabindex: -1, onscroll: () => { hier().oben = haupt.scrollTop; } },
        h('section.blatt.gruss', null, h('h2', null, t('Welcome to the wiki')), h('p', null, t('The encyclopedia of your career. It has {n} articles and writes itself.', { n: zahl(anzahl()) })),
          h('nav', { 'aria-label': t('Wiki') }, LISTEN.slice(1).map(([typ, text], i) => h('button', { onclick: () => gehe(typ), style: arenen.length ? { 'background-image': `linear-gradient(0deg, rgba(8, 11, 20, 0.92), rgba(8, 11, 20, 0.25)), url("${encodeURI(arenen[i % arenen.length])}")` } : {} }, h('b', null, t(text)))))),
        h('div', null, blatt('Tournaments', h('h4', null, t('Running')), laeuft.length ? kurz(laeuft) : leer('No tournament is running right now.'), kommt.length > 0 && [h('h4', null, t('Coming up')), kurz(kommt)], war.length > 0 && [h('h4', null, t('Finished')), kurz(war, true)])),
        h('div', null, drei.length > 0 && blatt('Latest matches', partien(drei)), heute.length > 0 && blatt('On this day', h('p.leer', null, dat(heute[0].tag), komma(), zuTurnier(ix.turniere.get(heute[0].turnier))), partien(heute.filter((p) => p.turnier === heute[0].turnier).slice(0, 4))), drei.length > 0 && blatt('Records', rekorde())),
        h('div', null, neu.length > 0 && blatt('Latest transfers', h('ul.wechsel', null, neu.map((w) => h('li', null, h('small', null, w.tag && tagMonat(w.tag)), mitFlagge(w.spieler), h('span', null, w.von != null ? wappenLink(w.von) : h('span.wk.ohne', { title: w.von === null ? t('Without a club') : null }, '–'), icon(PFEIL, 'pfeil'), wappenLink(w.zu)))))),
          liste.length > 0 && blatt('World ranking', rangTabelle(liste))));
      return { teile: [], inhalt: [haupt] };
    },
    spieler({ id, reiter: r }) {
      const p = ix.spieler.get(id), l = neueste(ix.vonSpieler, id), erg = W.spielerErgebnisse(ix, id), region = p.club != null ? ix.clubs.get(p.club).region : null;
      const inhalt = r === 'partien' ? teil('All matches', lang(l, (x) => partien(x, alsSpieler(id)))) : r === 'ergebnisse' ? teil('Results', ergebnisse(erg, true)) : r === 'statistik' ? [teil('Statistics', statistik(p)), l.length > 0 && teil('Head to head', vergleich(id))]
        : [teil('Achievements', ergebnisse(W.groesste(erg), true), alleZeigen('ergebnisse', erg.length > 10)), teil('Statistics', statistik(p)), letzte(l, alsSpieler(id)), l.length > 0 && teil('Head to head', vergleich(id)), teil('Titles', titelListe(p.titel || []))];
      const spielt = p.club != null ? satz('{name} plays for {club}.', { name: eigen(p.name), club: zuSeite(p.club) }) : p.club === null && satz('{name} is without a club at the moment.', { name: eigen(p.name) });
      return artikel([flagge(p.nation), eigen(p.name)], reiter(VIER), inhalt, kasten(eigen(p.name), foto(id, 'foto.x'), 'Player information', FAKTEN.spieler(p, erg), pokale(erg), stationen(id), region && naechste(region)), [spielt, besterPlatz(erg)],
        [['spielerliste', t('Players')], ...(region ? [['spielerliste', t('Players from this region: {region}', { region: gebiet(region) }), region]] : [])]);
    },
    club({ id, reiter: r }) {
      const c = ix.clubs.get(id), l = neueste(ix.vonSeite, id), erg = W.clubErgebnisse(ix, id), weg_ = W.wechsel(ix).filter((w) => w.von === id || w.zu === id).slice(0, 12), alte = r ? [] : W.frueher(ix, id);
      const andere = c.region ? [...ix.clubs.values()].filter((x) => x.region === c.region && x.kader.length).sort(nachPunkten) : [];
      const inhalt = r === 'partien' ? teil('All matches', lang(l, (x) => partien(x, alsSeite(id)))) : r === 'ergebnisse' ? teil('Results', ergebnisse(erg)) : r === 'statistik' ? teil('Statistics', besteListe(l, 10, id))
        : [c.kader.length > 0 && teil('Active players', kader(c.kader)), alte.length > 0 && teil('Former players', kader(alte)), weg_.length > 0 && teil('Transfers', wechselListe(weg_)), teil('Achievements', ergebnisse(W.groesste(erg)), alleZeigen('ergebnisse', erg.length > 10)), letzte(l, alsSeite(id)),
          andere.length > 0 && linkbox(t('Clubs from this region: {region}', { region: gebiet(c.region) }), [[kuerzel(c.region), andere.map((x) => (x === c ? h('strong', null, eigen(c.name)) : zuSeite(x.id)))]])];
      return artikel([logo(id, '.m'), eigen(c.name)], reiter(VIER), inhalt, kasten(eigen(c.name), logo(id, '.x'), 'Club information', FAKTEN.club(c, erg), pokale(erg), c.region && naechste(c.region)), [c.region && satz('{club} is a club from this region: {region}.', { club: eigen(c.name), region: gebiet(c.region) }), besterPlatz(erg)],
        [['clubs', t('All clubs')], ...(c.region ? [['clubs', t('Clubs from this region: {region}', { region: gebiet(c.region) }), c.region]] : [])]);
    },
    turnier({ id, reiter: r }) {
      const x = ix.turniere.get(id), l = neueste(ix.vonTurnier, id), erster = W.sieger(x), f = x.slots.find((y) => y.id === 'P-final'), p = f && ix.partien.get(f.partie);
      const inhalt = r === 'partien' ? teil('All matches', lang(l, (y) => partien(y))) : r === 'statistik' ? teil('Statistics', besteListe(l, 24))
        : [teil('Format', modus(x)), x.plaetze.length > 0 && teil(W.topf(x) ? 'Prize money' : 'Results', preise(x)), teil('Participants', teilnehmer(x)), x.gruppen.length > 0 && teil('Group stage', gruppen(x)), teil('Playoffs', baum(x)), l.length > 0 && teil('Statistics', besteListe(l, 6), alleZeigen('statistik', true)), turnierLeiste(x)];
      const wer = { club: erster != null && zuSeite(erster), event: englisch(x.voll), other: W.zweiter(x) != null && zuSeite(W.zweiter(x)) };
      const text = erster == null ? (!x.fertig && x.von > ix.heute ? t('This tournament has not been played yet.') : null) : W.zweiter(x) == null ? null : p ? satz('{club} won {event}. The final against {other} ended {score}.', { ...wer, score: gegen(Math.max(p.hs, p.gs), Math.min(p.hs, p.gs)) }) : satz('{club} won {event} in the final against {other}.', wer);
      return artikel([englisch(x.voll), ' ', h('small', null, x.jahr)], l.length > 0 && reiter([['', 'Overview'], ['partien', 'All matches'], ['statistik', 'Statistics']]), inhalt,
        kasten(englisch(x.voll), plakatBild(x), 'Tournament information', FAKTEN.turnier(x), p && [h('h4', null, t('Final')), h('div.endspiel', null, begegnung(f, 'kasten'))]), text, [['turniere', t('Tournaments')], ...(x.region ? [['turniere', t('Tournaments in this region: {region}', { region: gebiet(x.region) }), x.region]] : [])]);
    },
    liga({ id }) {
      const l = ix.liga, d = l.div[id], f = d.baum && d.baum[3][0], sieger = f && f.stand && (f.stand[0] > f.stand[1] ? f.a : f.b), meine = d.clubs.some((c) => ix.clubs.has(c) && ix.clubs.get(c).kader.includes(ix.ich)), name = [englisch('Ultimate League'), ' ', h('small', null, ligaZeit(l))];
      const beste = meine && l.statistik.length > 0 && tabelle(['Player', z('Games played'), z('Goals'), z('Assists'), z('Saves'), z('Per game')], l.statistik.filter((x) => ix.spieler.has(x.id)).slice(0, 12).map((x) => reihe(x.id === ix.ich, h('td', null, mitFlagge(x.id)), ['spiele', 'tore', 'vorlagen', 'paraden'].map((k) => zelle(zahl(x[k]))), zelle(eineStelle(x.tore / x.spiele)))));
      return artikel([name, ' ', h('small', null, division(id))], null, [teil('Playoffs', ligaBaum(d)), teil('Group stage', ligaGruppen(d, id === l.div.length - 1)), beste && teil('Statistics', beste), linkbox([englisch('Ultimate League'), ' ', ligaZeit(l)], [[t('Divisions'), l.div.map((_, i) => (i === id ? h('strong', null, division(i)) : zuLiga(i)))]])],
        kasten(englisch('Ultimate League'), null, 'Tournament information', [['Date', spanne(l.von, l.bis)], ['Tier', ligaStufe(id)], ['Region', t('Worldwide')], ['Format', englisch('3v3')], ['Participants', zahl(d.clubs.length)], ['Winner', sieger != null && sieger !== false && mitLogo(sieger)]]),
        sieger ? satz('{club} won {event} in the final against {other}.', { club: zuSeite(sieger), event: englisch('Ultimate League'), other: zuSeite(sieger === f.a ? f.b : f.a) }) : null, [['turniere', t('Tournaments')]]);
    },
    partie({ id }) {
      const p = ix.partien.get(id), x = p.turnier && ix.turniere.get(p.turnier), clubs = ix.clubs.has(p.heim) && ix.clubs.has(p.gast);
      const frueher = clubs ? neueste(ix.vonSeite, p.heim).filter((y) => y !== p && (y.heim === p.gast || y.gast === p.gast)).slice(0, 8) : [];
      const tafel = (k) => tabelle(['Player', z('Points'), z('Goals'), z('Assists'), z('Saves'), z('Shots')], p.zeilen.filter((y) => y.seite === k).sort((a, b) => b.punkte - a.punkte)
        .map((y) => reihe(y.id === ix.ich, h('td', null, mitFlagge(y.id), y.id === p.mvp && h('span.mvp', null, 'MVP')), zelle(zahl(y.punkte)), zelle(h('b', null, zahl(y.tore))), zelle(zahl(y.vorlagen)), zelle(zahl(y.paraden)), zelle(zahl(y.schuesse)))));
      const seite = (s) => h('span', null, logo(s, '.x'), zuSeite(s));
      return artikel([eigen(nameVon(p.heim)), ' – ', eigen(nameVon(p.gast))], null, [h('div.ergebnis', null, seite(p.heim), h('strong', null, ergebnis(p.hs, p.gs)), seite(p.gast)), spiele(p, 'ol.spiele'), p.zeilen.length > 0 && teil('Statistics', h('div.zwei', null, h('div', null, tafel(0)), h('div', null, tafel(1)))), frueher.length > 0 && teil('Head to head', partien(frueher, alsSeite(p.heim)))],
        kasten(t('Match'), x && plakatBild(x), 'Match information', FAKTEN.partie(p)), null, [['partienliste', t('All matches')]]);
    },
    turniere() {
      const f = hier().filter, alleT = [...W.kommende(ix, f === 'alle' ? ix.region : f).reverse(), ...W.laufende(ix), ...W.gespielte(ix)].filter((x) => !x.region || imFilter(x.region));
      const l = ix.liga, eigene = l && f === 'alle' && h('section.teil', null, h('h3', null, englisch('Ultimate League'), ' ', ligaZeit(l)), tabelle(['Tier', 'Division', 'Date', z('Participants'), 'Winner'], l.div.map((d, i) => {
        const e = d.baum && d.baum[3][0], erster = e && e.stand ? (e.stand[0] > e.stand[1] ? e.a : e.b) : null;
        return reihe(d.clubs.some((c) => ix.clubs.has(c) && ix.clubs.get(c).kader.includes(ix.ich)), h('td', null, ligaStufe(i)), h('td', null, zuLiga(i)), tag(spanne(l.von, l.bis)), zelle(zahl(d.clubs.length)), h('td', null, erster != null && mitLogo(erster)));
      })));
      return artikel(t('Tournaments'), regionen(), [eigene, ...[...new Set(alleT.map((x) => x.saison))].sort((a, b) => b - a).map((n) => h('section.teil', null, h('h3', null, t('Season {n}', { n })), turnierListe(alleT.filter((x) => x.saison === n))))]);
    },
    clubs: () => artikel(t('All clubs'), regionen(), [...ix.regionen].filter(([r]) => imFilter(r)).map(([r, { name }]) => {
      const l = [...ix.clubs.values()].filter((c) => c.region === r && c.kader.length).sort(nachPunkten);
      return l.length > 0 && teil(name, h('div.karten', null, l.map((c) => clubKarte(c.id, [...c.kader].sort(W.nachStaerke(ix)).slice(0, 4)))));
    })),
    spielerliste: () => artikel(t('Players'), regionen(), lang([...ix.spieler.values()].filter((p) => p.club != null && imFilter(ix.clubs.get(p.club).region)).map((p) => p.id).sort(W.nachStaerke(ix)), (ids) => tabelle(['Player', 'Country', 'Club', z('Age'), z('Strength')], ids.map((id) => {
      const p = ix.spieler.get(id);
      return reihe(id === ix.ich, h('td', null, mitFoto(id)), landZelle(p), h('td', null, mitLogo(p.club)), zelle(p.alter), zelle(h('b', null, p.staerke)));
    })))),
    partienliste: () => artikel(t('All matches'), null, lang([...ix.partien.values()].reverse(), (l) => partien(l))),
    wechsel: () => artikel(t('Transfers'), regionen(), lang(W.wechsel(ix).filter((w) => imFilter(ix.clubs.get(w.zu).region)), wechselListe)),
    rangliste: () => artikel(t('World ranking'), regionen(), lang(W.rangliste(ix).filter((x) => imFilter(x.club.region)), rangTabelle)),
  };
  const nachPunkten = (a, b) => (b.punkte || 0) - (a.punkte || 0) || a.id - b.id;
  // All tournaments of the season
  function turnierLeiste(x) {
    const l = [...ix.turniere.values()].filter((y) => y.saison === x.saison).sort((a, b) => (a.bis < b.bis ? -1 : a.bis > b.bis ? 1 : 0));
    const links = (f, text) => l.filter(f).map((y) => (y === x ? h('strong', null, englisch(text(y))) : zuTurnier(y, text(y)))), name = (y) => y.name, voll = (y) => y.voll;
    return linkbox([englisch('RLCS'), ' ', t('Season {n}', { n: x.saison })], [[englisch('S-Tier'), links((y) => W.stufe(y) === 'S', name)], ...[...ix.regionen.keys()].map((r) => [kuerzel(r), links((y) => y.region === r && y.art === 'open', name)]), [t('More'), links((y) => y.art === 'lcq' || y.modus < 3, voll)]]);
  }

  // ---- Frame ----
  const LISTEN = [['haupt', 'Main page'], ['turniere', 'Tournaments'], ['clubs', 'All clubs'], ['spielerliste', 'Players'], ['partienliste', 'All matches'], ['wechsel', 'Transfers'], ['rangliste', 'World ranking']];
  const anzahl = () => ix.spieler.size + ix.clubs.size + ix.turniere.size + ix.partien.size;
  const treffer = h('div.treffer'), gesamt = h('small.gesamt'), zurueck = h('button.zurueck', { onclick: () => { weg.pop(); offen = null; such.value = ''; zeichne(); } });
  const such = h('input', { type: 'search', oninput: () => finde(), onkeydown: (e) => {
    e.stopPropagation(); // the hub has its own plans for Enter and Escape
    if (e.key === 'Enter' && gefunden[0]) gehe(gefunden[0].typ, gefunden[0].id);
    if (e.key === 'Escape') { such.value = ''; finde(); }
  } });
  const leiste = h('div.leiste', null, zurueck, h('div.suche', null, h('label', null, icon(LUPE, 'linie'), such), treffer), gesamt), wurzel = h('div.seite');
  let gefunden = [];
  function finde() {
    gefunden = W.suche(ix, such.value);
    const bei = ({ typ, id }) => (typ === 'spieler' ? [foto(id), ix.spieler.get(id).club != null && eigen(nameVon(ix.spieler.get(id).club))] : typ === 'club' ? [logo(id), ix.clubs.get(id).region && kuerzel(ix.clubs.get(id).region)] : typ === 'liga' ? [ligaStufe(id), dat(ix.liga.bis)] : [stufe(ix.turniere.get(id)), dat(ix.turniere.get(id).bis)]);
    const zeile = (x) => { const [links, rechts] = bei(x); return h('li', null, h('button', { onclick: () => gehe(x.typ, x.id) }, links, h('b', null, eigen(x.name)), h('small', null, rechts))); };
    treffer.replaceChildren(...(such.value.trim() ? [h('ul', null, gefunden.length ? gefunden.map(zeile) : h('li.leer', null, t('Nothing found')))] : []));
  }
  function inhalt(teile) {
    const da = hier(), knopf = (typ, text, id = null) => h('button', { 'aria-current': da.typ === typ && da.id === id ? 'page' : null, onclick: () => gehe(typ, id) }, t(text));
    const titel = teile.filter((x) => x.titel);
    return h('nav.menue', { 'aria-label': t('Wiki') }, LISTEN.map(([typ, text]) => knopf(typ, text)), h('hr'), ix.spieler.has(ix.ich) && knopf('spieler', 'Your page', ix.ich), h('button', { onclick: zufall }, t('Random page')),
      titel.length > 1 && [h('h4', null, t('Contents')), h('ol', null, titel.map((x) => h('li', null, h('button', { onclick: () => { haupt.scrollTop = x.offsetTop - 12; } }, t(x.titel)))))]);
  }
  function zeichne() {
    while (weg.length > 1 && !gibt(hier().typ, hier().id)) weg.pop(); // the page went away with the last update
    if (!gibt(hier().typ, hier().id)) weg = [anfang()];
    gezeichnet = ix.stand + sprache();
    zeilen = [];
    auf = null;
    zurueck.textContent = t('Back');
    zurueck.disabled = weg.length < 2;
    such.setAttribute('placeholder', t('Search for players, clubs and tournaments'));
    such.setAttribute('aria-label', t('Search for players, clubs and tournaments'));
    gesamt.textContent = t('Articles: {n}', { n: zahl(anzahl()) });
    finde();
    try {
      const { teile, inhalt: spalten } = SEITEN[hier().typ](hier());
      wurzel.className = `${VOR}seite${spalten[1] ? '' : ` ${VOR}breit`}`;
      wurzel.replaceChildren(inhalt(teile), ...spalten.filter(Boolean));
    } catch (e) {
      console.error('[RL Hub Ultimate] Wiki', e);
      haupt = h('main.artikel', { tabindex: -1 }, h('p.leer', null, t('This page could not be shown. The rest of the hub is not affected.')));
      wurzel.className = `${VOR}seite ${VOR}breit`;
      wurzel.replaceChildren(inhalt([]), haupt);
    }
    haupt.scrollTop = hier().oben;
  }

  schmal.addEventListener('change', () => { if (wurzel.isConnected) zeichne(); });
  addEventListener('click', (e) => {
    if (auf && !auf.el.contains(e.target)) schliesse();
    if (such.value && !leiste.contains(e.target)) { such.value = ''; finde(); }
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !auf || !wurzel.isConnected) return;
    e.stopImmediatePropagation();
    const { knopf } = auf;
    schliesse();
    knopf.focus();
  }, true);
  // The hub draws its whole page again on every update. Our elements are put back in, and whatever had the focus gets it again.
  const render = window.render;
  window.render = function (...a) {
    const jetzt = document.activeElement;
    fokus = jetzt && (leiste.contains(jetzt) || wurzel.contains(jetzt)) ? jetzt : null;
    return render.apply(this, a);
  };

  window.__rlhuWiki = {
    gehe,
    kopf() { aktuell(); return leiste; },
    seite() {
      aktuell();
      if (gezeichnet !== ix.stand + sprache()) zeichne();
      // Outside of the page an element forgets how far it was scrolled.
      const { oben } = hier();
      Promise.resolve().then(() => { haupt.scrollTop = oben; if (fokus && fokus.isConnected) fokus.focus({ preventScroll: true }); fokus = null; });
      return wurzel;
    },
  };
}
