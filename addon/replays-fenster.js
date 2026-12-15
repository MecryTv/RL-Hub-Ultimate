({ werte: W, bausteine }) => {
  // Profile → Replays: the recordings of the plugin (rl.replays), as games with report and coach, form curve, rival file and season review.
  // Adds itself as a tab of the profile window (profil.js). Every action goes to ultimate.js, names only enter through textContent.
  if (window.__rlhuReplays) return;
  window.__rlhuReplays = true;
  const { VOR, t, ort, zahl, reihe, h, svg, gesicht, wappen } = bausteine;

  const ICON = {
    play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    stern: '<path d="M12 3l2.700 5.600 6.100.900-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.900z"/>',
    besen: '<path d="M14 4l6 6M4 20l7-7M9 9l6 6-4 4H5v-6z"/>',
    hut: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11v5c3 2 7 2 10 0v-5"/>',
    pfeil: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  };
  const icon = (name) => { const el = svg(ICON[name], '0 0 24 24'); el.setAttribute('class', `${VOR}ic`); return el; };
  const C = () => S.career, rl = () => C() && C().rlhu, r = () => (rl() && rl().replays) || { spiele: {} };
  const club = (id) => (C().teams || []).find((x) => x.id === id) || { name: '?' };
  const spieler = (id) => (C().players || []).find((x) => x.id === id) || { name: '?' };
  const datum = (tag, o = { day: 'numeric', month: 'long', year: 'numeric' }) => (tag ? new Intl.DateTimeFormat(ort(), { ...o, timeZone: 'UTC' }).format(new Date(`${tag}T12:00Z`)) : '');
  const uhr = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  const dran = (an) => ({ 'aria-pressed': an ? 'true' : 'false' });
  const logo = (id, klasse = 'lg') => { const c = club(id); return wappen(c.logo, c.name, klasse); };
  const foto = (id, klasse) => gesicht(id, spieler(id).name, id === C().userPlayerId, klasse);
  const karte = (klasse, titel, rechts, ...inhalt) => h(`section.k${klasse ? '.' + klasse : ''}`, null, titel && h('h3', null, h('span', null, titel), rechts), ...inhalt);

  const ART = { rlcs: 'RLCS', liga: 'Ultimate League', scrim: 'Scrim', show: 'Showmatch', mans: 'Mans' };
  const FILTER = [['alle', 'All'], ['rlcs', 'RLCS'], ['liga', 'League'], ['scrim', 'Scrims'], ['show', 'Showmatches'], ['mans', 'Mans'], ['stern', null]];
  const STUFE = { final: 'Final', grand_final: 'Final', semi: 'Semi-final', quarter: 'Quarter-final', group: 'Group stage', swiss: 'Swiss stage', upper: 'Upper bracket', lower: 'Lower bracket' };
  const UEBUNG = { rings: 'Aerial rings', saving: 'Saving', shooting: 'Shooting', dribbling: 'Dribbling', parkour: 'Parkour' };
  const titelVon = (fx) => reihe(fx.event || t(ART[W.artVon(fx.stage)]), STUFE[fx.stage] && t(STUFE[fx.stage]));

  // What is selected. Stays while the profile is open again and again.
  const z = { unter: 'spiele', art: 'alle', serie: null, spiel: 1, team: true, rivale: null, blatt: 0, pop: false, sicher: false };
  let laeuft = false, neuZeichnen = () => {};
  async function tu(aktion) {
    if (laeuft) return false;
    laeuft = true;
    let a;
    try { a = await window.hub.setDayNote({ day: 'rlhu', text: JSON.stringify(aktion) }); } catch (e) { a = { ok: false, error: String(e.message || e) }; }
    laeuft = false;
    if (a && a.ok && a.career) S = a; else if (!a || !a.ok) window.showToast((a && a.error) || '?', 'error');
    neuZeichnen();
    return !!(a && a.ok);
  }
  // Rocket League may have to start first (the hub closes it after a match): then the hint about its anticheat prompt.
  const imSpiel = async (aktion) => { if (await tu(aktion)) window.showToast(r().startet ? t('Rocket League is starting without anticheat. Press NO at its prompt, the replay then opens by itself.') : t('The replay opens in Rocket League.')); };
  const ansehen = (fx, spiel, zeit) => imSpiel({ art: 'replay', fx, spiel, t: zeit });
  const imMatch = () => C().pendingMatch != null;

  // ---- Small pictures ----
  // The field from above, our goal on the left. bahn: ball positions [along, across] in Unreal units.
  function feld(bahn, klasse = 'feld') {
    const x = (a) => Math.round(450 + (a / 5120) * 430), y = (b) => Math.round(200 + (b / 4096) * 180);
    const weg = (bahn || []).map(([a, b], i) => `${i ? 'L' : 'M'}${x(a)},${y(b)}`).join(' ');
    const ende = bahn && bahn.length ? bahn[bahn.length - 1] : null;
    const el = svg(`<path d="M60,20 H840 L880,60 V340 L840,380 H60 L20,340 V60 Z" fill="#1b2b41" stroke="#4f6c93" stroke-width="3"/><line x1="450" y1="20" x2="450" y2="380" stroke="#4f6c93" stroke-width="2"/><circle cx="450" cy="200" r="55" fill="none" stroke="#4f6c93" stroke-width="2"/><rect x="2" y="150" width="18" height="100" fill="#2f6fd6"/><rect x="880" y="150" width="18" height="100" fill="#ff8a3d"/>${weg ? `<path d="${weg}" fill="none" stroke="#ffd257" stroke-width="7" stroke-linecap="round" stroke-dasharray="2 14"/>` : ''}${ende ? `<circle cx="${x(ende[0])}" cy="${y(ende[1])}" r="13" fill="#fff" stroke="#ffd257" stroke-width="5"/>` : ''}`, '0 0 900 400');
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

  // ---- Games ----
  function zeileSerie(s) {
    const [w, l] = s.fx.siege || [0, 0];
    return h(`button.sp${s.id === z.serie ? '.an' : ''}`, { onclick: () => { z.serie = s.id; z.spiel = s.spiele[0].n; neuZeichnen(); } },
      logo(s.fx.gegner), h('span', null, h('b', null, club(s.fx.gegner).name), h('small', null, titelVon(s.fx))),
      h(`span.er.${w > l ? 'gut' : w < l ? 'ab' : 'gleich'}`, { dir: 'ltr' }, `${w}:${l}`),
      h('span.n', null, s.stern && h('i.st', null, icon('stern')), s.spiele.length === 1 ? t('1 replay') : t('{n} replays', { n: s.spiele.length })));
  }

  function zeitleiste(s, e) {
    const k = e.kurz, ich = k.ich != null ? k.spieler[k.ich].team : 0, dauer = Math.max(k.dauer || 0, 60), stand = [0, 0];
    let zuletzt = -1;
    // The golden ring: the best goal of the running month so far, or the decided goal of the month.
    const key = `${s.id}-${z.spiel}`, monat = String(s.fx.date || '').slice(0, 7), heute = (C() && C().currentDate) || '';
    const sieger = (r().tdm || []).find((x) => x.key === key), best = !sieger && monat && heute.startsWith(monat) ? W.kandidat(r(), monat) : null;
    const gold = sieger || (best && best.key === key ? best : null);
    const marken = k.tore.map((g) => {
      const wo = Math.min(100, Math.max(0, ((g.t - k.start) / dauer) * 100)), eng = wo - zuletzt < 11;
      zuletzt = eng ? zuletzt : wo;
      const wir = g.team === ich;
      stand[wir ? 0 : 1]++;
      const wer = g.schuetze >= 0 && k.spieler[g.schuetze] ? k.spieler[g.schuetze].name : t('Own goal');
      // Goals close to the one before keep only their score, the name is in the tooltip.
      const text = `${wer} · ${uhr(g.t - k.start)}`;
      return h(`div.tor.${wir ? 'wir' : 'sie'}${gold && Math.abs(g.t - gold.t) < 0.05 ? '.gold' : ''}`, { style: { 'inset-inline-start': `${wo}%` } },
        h('button.pl', { onclick: () => ansehen(s.id, z.spiel, g.t), disabled: !e.spiel || !e.spiel.replay || imMatch(), 'aria-label': `${t('Watch in game')}: ${text}`, title: text }, icon('play')),
        h('b', { dir: 'ltr' }, stand.join(':')), h('small', eng ? { 'aria-hidden': 'true', style: { visibility: 'hidden' } } : null, text));
    });
    const minuten = Array.from({ length: Math.floor(dauer / 60) + 1 }, (_, m) => h('span', { style: { 'inset-inline-start': `${((m * 60) / dauer) * 100}%` } }, `${m}:00`));
    return karte('zeit', null, null,
      h('div.zk', null,
        h('div.spiele', null, s.spiele.map((x) => h('button', { ...dran(x.n === z.spiel), onclick: () => { z.spiel = x.n; neuZeichnen(); } }, t('Game {n}', { n: x.n }), ' ', h('b', { dir: 'ltr' }, x.e.spiel ? x.e.spiel.tore.join(':') : `${x.e.kurz.stand[ich]}:${x.e.kurz.stand[1 - ich]}`)))),
        h('span.leg', null, h('i.wir'), t('Pressure {name}', { name: club(s.fx.wir).name }), h('i.sie'), t('Pressure {name}', { name: club(s.fx.gegner).name }),
          gold && h('span.tdm', null, icon('stern'), t(sieger ? 'Goal of the month' : 'Candidate for the goal of the month')))),
      h('div.leiste', null, marken, h('div.achse', null, minuten)),
      druckKurve(k.druck),
      !k.fertig && h('p.hin', null, t('This game was left before the end, the recording stops there.')));
  }

  function spielerKarte(e) {
    const alle = W.spielerWerte(e), zeilen = alle.filter((w) => w.wir === z.team), s = '–';
    const umschalten = h('span.um', null, [[true, club(e.fx.wir).name], [false, club(e.fx.gegner).name]].map(([wert, text]) => h('button', { ...dran(z.team === wert), onclick: () => { z.team = wert; neuZeichnen(); } }, text)));
    return karte('werte', t('Player values'), umschalten,
      h('table.tab', null, h('thead', null, h('tr', null, h('th'), [t('Goals'), t('Assists'), t('Saves'), t('Shots'), t('Boost/min'), 'km/h', t('Rating')].map((x) => h('th', null, x)))),
        h('tbody', null, zeilen.map((w) => h(w.ich ? 'tr.ich' : 'tr', null, h('td', { dir: 'auto' }, w.name),
          [w.tore, w.vorlagen, w.paraden ?? s, w.schuesse ?? s, zahl(w.boostMin), zahl(w.kmh)].map((x) => h('td', null, typeof x === 'number' ? zahl(x) : x)),
          h('td', null, w.buchstabe ? h('i.note', null, w.buchstabe) : s))))));
  }

  // Homework of the week (W-0018), in the place of the second remark and the drill.
  function hausaufgabe() {
    const x = rl().hausaufgabe;
    if (!x || x.bis < C().currentDate) return null;
    const ok = Math.min(3, x.spiele.filter(Boolean).length), stand = t('{n} of 3', { n: zahl(ok) });
    return h('div.hw', null,
      h('span.hk', null, h('span', null, x.fertig ? t('Homework done') : t('Homework until {date}', { date: datum(x.bis, { weekday: 'long' }) })),
        h('span.pk', { role: 'img', 'aria-label': stand }, [0, 1, 2].map((i) => h(`i${i < ok ? '.ok' : ''}`)), h('b', null, stand))),
      h('b', null, t(W.AUFGABE[x.uebung])),
      h('small', null, reihe(t('Drill: {name}', { name: t(UEBUNG[x.uebung]) }), t('Done: +{n} XP, trust of your coach +{m}', { n: zahl(150), m: zahl(3) }))));
  }
  function trainerKarte(e) {
    const a = W.trainer(e);
    if (!a) return karte('tr', [icon('hut'), t('Your coach says')], null, h('p.hin', null, t('You only watched this game.')));
    const hw = hausaufgabe(), punkte = hw ? a.punkte.slice(0, 1) : a.punkte;
    return karte('tr', [icon('hut'), t('Your coach says')], null,
      punkte.length ? h('ul', null, punkte.map((p) => h(`li.${p.gut ? 'gut' : 'ab'}`, null, t(p.text, Object.fromEntries(Object.entries(p.w).map(([k, v]) => [k, zahl(v)])))))) : h('p.hin', null, t('Nothing that stands out in this game.')),
      hw || a.uebung && h('div.drill', null, icon('pfeil'), h('span', null, h('b', null, t('Drill: {name}', { name: t(UEBUNG[a.uebung]) })), h('small', null, t('Pick it in the training of the hub.')))));
  }

  function spiele() {
    const liste = W.serien(rl(), z.art);
    if (!W.serien(rl()).length) return h('div.leer', null, icon('play'), h('b', null, t('No replays yet')), h('p', null, t('From your next career game on, the plugin records every game you play yourself. It installs itself with BakkesMod and only runs without Easy Anti-Cheat, like the career.')));
    const s = liste.find((x) => x.id === z.serie) || liste[0];
    if (s && s.id !== z.serie) { z.serie = s.id; z.spiel = s.spiele[0].n; }
    const e = s && (s.spiele.find((x) => x.n === z.spiel) || s.spiele[0]).e;
    if (s && !s.spiele.some((x) => x.n === z.spiel)) z.spiel = s.spiele[0].n;
    const filter = h('div.fi', null, FILTER.map(([k, name]) => h('button', { ...dran(z.art === k), onclick: () => { z.art = k; z.serie = null; neuZeichnen(); }, 'aria-label': name ? null : t('Favourites') }, name ? t(name) : icon('stern'))));
    const links = karte('li', null, null, filter, h('div.liste', null, liste.length ? liste.map(zeileSerie) : h('p.hin', null, t('No games of this kind yet.'))));
    if (!s) return h('div.spiele', null, links, h('div'));
    const [w, l] = s.fx.siege || [0, 0], replay = e.spiel && e.spiel.replay;
    const kopf = karte('kopf', null, null,
      h('div.paar', null, logo(s.fx.wir), h('b.gross', { dir: 'ltr' }, `${w}:${l}`), logo(s.fx.gegner)),
      h('span.titel', null, h('b', null, titelVon(s.fx)), h('small', null, reihe(t('against {name}', { name: club(s.fx.gegner).name }), t('Best of {n}', { n: s.fx.bestOf }), datum(s.fx.date)))),
      h('button.ansehen', { onclick: () => ansehen(s.id, z.spiel, 0), disabled: !replay || imMatch(), title: !replay ? t('There is no replay of this game.') : imMatch() ? t('Possible after your match') : null }, icon('play'), t('Watch in game')),
      h(`button.stern${s.stern ? '.an' : ''}`, { onclick: () => tu({ art: 'replay-stern', fx: s.id }), 'aria-label': s.stern ? t('Remove from favourites') : t('Add to favourites'), ...dran(s.stern) }, icon('stern')));
    return h('div.spiele', null, links, h('div.re', null, kopf, zeitleiste(s, e), h('div.zwei', null, spielerKarte(e), trainerKarte(e))));
  }

  // ---- Form curve ----
  function kurve(titel, reihe_, max, farbe, wert, einheit, trend, marken) {
    const n = reihe_.length, glatt = reihe_.map((_, i) => { const teil = reihe_.slice(Math.max(0, i - 2), i + 1).filter((v) => v != null); return teil.length ? teil.reduce((a, b) => a + b, 0) / teil.length : null; });
    const p = glatt.map((v, i) => (v == null ? null : [Math.round((i / (n - 1 || 1)) * 1000), Math.round(182 - (v / max) * 170)])).filter(Boolean);
    const linien = [0.25, 0.5, 0.75].map((y) => `<line x1="0" x2="1000" y1="${190 * y}" y2="${190 * y}" stroke="#ffffff14"/>`).join('');
    const trenner = marken.map(([, i]) => `<line x1="${Math.round((i / (n - 1 || 1)) * 1000)}" x2="${Math.round((i / (n - 1 || 1)) * 1000)}" y1="0" y2="190" stroke="#ffffff22" stroke-dasharray="4 6"/>`).join('');
    const bild = svg(`${linien}${trenner}<path d="M${p.map((q) => q.join(',')).join(' L')}" fill="none" stroke="${farbe}" stroke-width="4" stroke-linejoin="round"/>${p.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="${farbe}"/>`).join('')}`, '0 0 1000 190');
    bild.setAttribute('preserveAspectRatio', 'none');
    return karte('kurve', titel, trend && h(`small.${trend.gut ? 'gut' : 'ab'}`, null, trend.text),
      h('div.kz', null, h('b', null, wert), h('span', null, einheit)), bild,
      h('div.tu', null, marken.map(([name, i]) => h('span', { style: { 'inset-inline-start': `${(i / (n - 1 || 1)) * 100}%` } }, name))));
  }
  function formkurve() {
    const f = W.form(rl(), C().season);
    if (f.length < 3) return h('div.leer', null, icon('pfeil'), h('b', null, t('Not enough games yet')), h('p', null, t('The form curve starts with three recorded games of this season. So far: {n}.', { n: zahl(f.length) })));
    const marken = [], gesehen = new Set();
    f.forEach((x, i) => { const name = x.event || t(ART[x.art]); if (!gesehen.has(name)) { gesehen.add(name); marken.push([name, i]); } });
    const schnitt = (k, teil) => { const v = teil.map((x) => x[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const letzte = f.slice(-3), erste = f.slice(0, 3);
    const trend = (k, einheit, stellen = 0) => {
      const a = schnitt(k, erste), b = schnitt(k, letzte);
      if (a == null || b == null) return null;
      const d = Math.round((b - a) * 10 ** stellen) / 10 ** stellen;
      return { gut: d >= 0, text: `${d >= 0 ? '▲' : '▼'} ${new Intl.NumberFormat(ort(), { maximumFractionDigits: stellen }).format(Math.abs(d))}${einheit}` };
    };
    const n1 = (x) => new Intl.NumberFormat(ort(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(x);
    const note = schnitt('note', letzte), kmh = schnitt('kmh', letzte), quote = schnitt('quote', letzte);
    const was = W.veraenderung(f);
    return h('div.form', null,
      kurve(t('Rating'), f.map((x) => x.note), 10, '#24c6dc', note == null ? '–' : n1(note), t('on average in the last three games'), trend('note', '', 1), marken),
      kurve(t('Speed'), f.map((x) => x.kmh), 100, '#ffd257', zahl(Math.round(kmh)), t('km/h on average'), trend('kmh', ' km/h'), marken),
      kurve(t('Accuracy'), f.map((x) => x.quote), 100, '#8fe388', quote == null ? '–' : t('{n} %', { n: zahl(Math.round(quote)) }), t('goals per shot'), trend('quote', ' %'), marken),
      karte('bilanz', t('What has changed'), null,
        was.length ? h('ul', null, was.map((x) => h(`li.${x.gut === false ? 'ab' : x.gut ? 'gut' : 'neutral'}`, null, t(x.text, { n: n1(x.w.n).replace(/[.,]0$/, '') })))) : h('p.hin', null, t('After six recorded games this shows what changed.')),
        h('p.hin', null, t('The values come from the replays of the games you played yourself. Simulated games do not count.'))));
  }

  // ---- Rival file ----
  function akte() {
    const ids = (rl().rivalenListe || []).filter((id) => spieler(id).name !== '?');
    if (!ids.length) return h('div.leer', null, icon('stern'), h('b', null, t('No rivals yet')), h('p', null, t('Close series, lost finals and sharp words on social media make rivals.')));
    if (!ids.includes(z.rivale)) z.rivale = ids[0];
    const b = (id) => (rl().bilanz || {})[id] || { s: 0, n: 0, a: 0, b: 0, l: [] };
    const id = z.rivale, er = spieler(id), bil = b(id), daten = W.rivale(rl(), id, er.name);
    const mitReplay = (tag) => daten.spiele.find((x) => x.fx.date === tag && x.e.spiel && x.e.spiel.replay);
    const chips = [
      daten.spiele.length && t('{n} goals against you in recorded games', { n: zahl(daten.tore) }),
      daten.paraden && t('{n} saves against you', { n: zahl(daten.paraden) }),
      daten.kmh != null && t('{n} km/h on average', { n: zahl(daten.kmh) }),
    ].filter(Boolean);
    return h('div.akte', null,
      karte('wahl', t('Your rivals'), null, ids.map((x) => h(`button.ri${x === id ? '.an' : ''}`, { onclick: () => { z.rivale = x; neuZeichnen(); } }, foto(x, 'fo'),
        h('span', null, h('b', { dir: 'auto' }, spieler(x).name), h('small', null, club(spieler(x).teamId).name)), h('em', { dir: 'ltr' }, `${b(x).s}:${b(x).n}`)))),
      h('div.ak', null,
        karte('duell', null, null, foto(C().userPlayerId, 'gf'),
          h('div.vs', null, h('small', null, t('Wins')), h('b', { dir: 'ltr' }, `${bil.s}:${bil.n}`), h('small', null, t('Goals {n}', { n: `${bil.a}:${bil.b}` }))),
          foto(id, 'gf'),
          h('div.dt', null, h('h2', null, t('You against {name}', { name: er.name })), h('p', null, t('{n} duels, {m} of them with a replay.', { n: zahl(bil.s + bil.n), m: zahl(daten.spiele.length) })),
            chips.length > 0 && h('div.chips', null, chips.map((c) => h('span', null, c))))),
        h('div.zwei3', null,
          karte('du', t('Your duels'), null, bil.l.length ? h('table.tab', null, h('tbody', null, bil.l.map(([tag, name, w, s]) => {
            const x = mitReplay(tag);
            return h('tr', null, h('td', null, datum(tag, { day: 'numeric', month: 'short', year: 'numeric' })), h('td', { dir: 'auto' }, name || '–'), h(`td.${w > s ? 'gut' : 'ab'}`, { dir: 'ltr' }, `${w}:${s}`),
              h('td', null, x ? h('button.mini', { onclick: () => ansehen(x.fx.id, x.n, 0), disabled: imMatch(), 'aria-label': t('Watch in game') }, icon('play')) : h('small', null, t('no replay'))));
          }))) : h('p.hin', null, t('None yet'))),
          karte('best', t('Best scenes against him'), null, daten.szenen.length ? h('div.szn', null, daten.szenen.map(szene)) : h('p.hin', null, t('Scenes appear here once you have played him with the plugin.'))))));
  }
  const SZENE = { tor: (s) => (s.luft ? 'Goal from the air' : 'Goal'), rettung: () => 'Save on the line', demo: () => 'Demolition' };
  function szene(s) {
    return h('button.sz', { onclick: () => ansehen(s.fx.id, s.n, s.t), disabled: imMatch() || !(r().spiele[s.key] && r().spiele[s.key].spiel && r().spiele[s.key].spiel.replay) },
      feld(s.bahn), h('span', null, h('b', null, t(SZENE[s.art](s))), h('small', null, reihe(club(s.fx.gegner).name, s.kmh && t('{n} km/h', { n: zahl(s.kmh) })))));
  }

  // ---- Season review ----
  function rueckblick(p) {
    const saison = C().season, b = W.rueckblick(rl(), saison, p.ich.spieler.rating), w = p.ich.statistik.saison;
    const titel = (p.titel || []).filter((x) => x.saison === saison).slice(-3);
    const quote = w.shots ? new Intl.NumberFormat(ort(), { style: 'percent' }).format(w.goals / w.shots) : '–';
    const proSeite = 5, seiten = Math.max(1, Math.ceil(b.szenen.length / proSeite));
    z.blatt = Math.min(z.blatt, seiten - 1);
    const zeigen = b.szenen.slice(z.blatt * proSeite, (z.blatt + 1) * proSeite);
    const ids = rl().rivalenListe || [], rival = ids[0], bil = rival != null && (rl().bilanz || {})[rival];
    return h('div.rb', null,
      karte('held', null, null,
        h('div', null, h('small', null, t('Season {n}', { n: saison })), h('h2', null, t('Your year in scenes')),
          h('div.zahlen', null, [[zahl(w.games), t('Games')], [zahl(w.wins), t('Wins')], [zahl(w.goals), t('Goals')], [zahl(w.mvps), 'MVP'], [quote, t('Accuracy')], [zahl(w.saves), t('Saves')]].map(([a, c]) => h('span', null, h('b', null, a), c)))),
        titel.length > 0 && h('div.titel2', null, titel.map((x) => h('span', { dir: 'auto' }, x.text)))),
      karte('top', t('Your best scenes'), h('span.hr', null, b.szenen.length > 0 && h('button.hl', { onclick: () => imSpiel({ art: 'replay-highlights' }), disabled: imMatch() || !b.szenen.some((s) => replayDa(s.key)), title: imMatch() ? t('Possible after your match') : null }, icon('play'), t('Watch highlights in game')),
        b.szenen.length > proSeite && h('span.blatt', null,
        h('button', { onclick: () => { z.blatt = Math.max(0, z.blatt - 1); neuZeichnen(); }, disabled: z.blatt === 0, 'aria-label': t('Back') }, '‹'),
        t('{a} to {b} of {n}', { a: zahl(z.blatt * proSeite + 1), b: zahl(Math.min(b.szenen.length, (z.blatt + 1) * proSeite)), n: zahl(b.szenen.length) }),
        h('button', { onclick: () => { z.blatt = Math.min(seiten - 1, z.blatt + 1); neuZeichnen(); }, disabled: z.blatt >= seiten - 1, 'aria-label': t('Next') }, '›'))),
      b.szenen.length ? h('div.zehn', null, zeigen.map((s, i) => h('div.platz', null, h('i', null, zahl(z.blatt * proSeite + i + 1)), szene(s)))) : h('p.hin', null, t('Your best scenes of the season appear here once you play with the plugin.'))),
      h('div.zwei4', null,
        karte('ein', t('Game of the season'), null, b.bestes ? [h('div.paar', null, logo(b.bestes.fx.wir), h('b.gross', { dir: 'ltr' }, (b.bestes.fx.siege || []).join(':')), logo(b.bestes.fx.gegner)),
          h('p', null, reihe(titelVon(b.bestes.fx), t('against {name}', { name: club(b.bestes.fx.gegner).name }), t('Rating {n}', { n: b.bestes.buchstabe })))] : h('p.hin', null, t('None yet'))),
        karte('ein', t('Your rival of the season'), null, bil ? [h('div.paar', null, foto(rival, 'fo'), h('b.gross', { dir: 'ltr' }, `${bil.s}:${bil.n}`)), h('p', { dir: 'auto' }, t('{name}. You met {n} times.', { name: spieler(rival).name, n: zahl(bil.s + bil.n) }))] : h('p.hin', null, t('None yet'))),
        karte('ein', t('How you have grown'), null, b.wertung ? [h('div.paar', null, h('b.gross', { dir: 'ltr' }, `${zahl(b.wertung[0])} → ${zahl(b.wertung[1])}`)), h('p', null, t('Your rating from your first recorded game of the season until today.'))] : h('p.hin', null, t('None yet')))));
  }

  // ---- Clean-up ----
  function aufraeumen(seite) {
    const regeln = W.regelnVon(r()), weg = W.wegDamit(r(), C().season, rl().rivalenListe || []), platz = r().platz || { mb: 0, anzahl: 0 };
    const setze = (neu) => tu({ art: 'replay-regeln', regeln: neu });
    const haken = (k, text) => h('label', null, h('input', { type: 'checkbox', checked: regeln[k] || null, onchange: (ev) => setze({ [k]: ev.target.checked }) }), text);
    const los = h('button.bt.haupt', { disabled: !weg.length || null, onclick: async () => {
      if (!z.sicher) { z.sicher = true; neuZeichnen(); return; }
      z.sicher = false;
      await tu({ art: 'replay-aufraeumen' });
    } }, z.sicher ? t('Delete {n} replays for good', { n: zahl(weg.length) }) : t('Clean up now'));
    return h('div.pop', { role: 'dialog', 'aria-label': t('Clean up replays') },
      h('h3', null, icon('besen'), t('Clean up replays')),
      h('p', null, t('{mb} MB in {n} replays.', { mb: new Intl.NumberFormat(ort(), { maximumFractionDigits: 1 }).format(platz.mb), n: zahl(platz.anzahl) })),
      h('div.op', null, h('span', null, t('Delete old replays after')), h('div.seg', null, [[1, t('one season')], [2, t('two seasons')], [0, t('never')]].map(([n, text]) => h('button', { ...dran(regeln.nach === n), onclick: () => setze({ nach: n }) }, text)))),
      h('div.op', null, h('span', null, t('Always keep')), h('div.ha', null, haken('fav', t('Favourites')), haken('finale', t('Finals')), haken('rivale', t('Games against rivals')), haken('tdm', t('Goals of the month')))),
      h('p.hin', null, weg.length ? t('Cleaning up now removes {n} replays. It also happens by itself at the start of every season.', { n: zahl(weg.length) }) : t('Nothing to clean up right now. It also happens by itself at the start of every season.')),
      h('div.kn', null, h('button.bt', { onclick: () => { z.pop = false; z.sicher = false; neuZeichnen(); seite.focus(); } }, t('Close')), los));
  }

  // ---- The page ----
  // ---- Records (W-0020) ----
  const REKORD = { tempo: 'Fastest goal', hoehe: 'Highest goal', anstoss: 'Fastest goal after a kickoff', tore: 'Most goals in a game', luftFinale: 'Goal from the air in a final', paraden: 'Most saves in a game', hundert: '100 career goals', letzte: 'Goal at 0:00' };
  const OFFEN = { luftFinale: 'A goal from the air in a final.', letzte: 'A goal when the clock shows 0:00.', hundert: 'Goals in your whole career.' };
  const TITEL_VON = { tempo: 'rakete', tore: 'hattrick', luftFinale: 'finalflieger', hundert: 'hundert' };
  const REKORD_TITEL = { rakete: 'Rocket Shot', hattrick: 'Hat-trick', finalflieger: 'Final Flyer', hundert: '100 Career Goals' };
  const replayDa = (key) => { const e = r().spiele[key]; return !!(e && !e.weg && e.spiel && e.spiel.replay); };
  function rekorde(p) {
    const tore = (p.ich && p.ich.statistik && p.ich.statistik.karriere && p.ich.statistik.karriere.goals) || 0, liste = W.rekorde(rl(), tore);
    const titel = (r().titel || []).map((x) => x.k), heute = C().currentDate, eins = (n) => new Intl.NumberFormat(ort(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);
    const wert = (x) => ({ tempo: `${zahl(x.wert)} km/h`, hoehe: `${eins(x.wert)} m`, anstoss: uhr(x.wert), luftFinale: t('Done'), letzte: t('Done'), hundert: x.erreicht ? zahl(x.wert) : t('{a} of {b}', { a: zahl(x.wert), b: zahl(100) }) })[x.art] || zahl(x.wert);
    return h('div.rek', null, W.REKORDE.map((art, i) => {
      const x = liste[i], da = !!x && (art !== 'hundert' || x.erreicht), ti = TITEL_VON[art] && titel.includes(TITEL_VON[art]);
      const neu = da && x.fx && Date.parse(heute) - Date.parse(x.fx.date) <= 7 * 864e5;
      return h(`section.rk${da ? '' : '.zu'}`, null,
        neu && h('span.neu', null, t('NEW')),
        h('small', null, t(REKORD[art])),
        h('b.w', null, x ? h('span', { dir: ['luftFinale', 'letzte'].includes(art) || (art === 'hundert' && !x.erreicht) ? null : 'ltr' }, wert(x)) : t('Not yet')),
        h('p', null, x && x.fx ? reihe(t('against {name}', { name: club(x.fx.gegner).name }), titelVon(x.fx), datum(x.fx.date, { day: 'numeric', month: 'short', year: 'numeric' })) : t(OFFEN[art] || 'Comes with your recorded games.')),
        ti && h('span.ti', null, t('Title: {name}', { name: REKORD_TITEL[TITEL_VON[art]] })),
        art === 'hundert' && !da && h('span.bar', null, h('i', { style: { width: `${Math.min(100, x ? x.wert : 0)}%` } })),
        da && x.key && h('button.pl', { onclick: () => ansehen(x.fx.id, x.n, x.t || 0), disabled: imMatch() || !replayDa(x.key), 'aria-label': `${t('Watch in game')}: ${t(REKORD[art])}` }, icon('play')));
    }));
  }

  const UNTER = [['spiele', 'Games'], ['form', 'Form curve'], ['akte', 'Rival file'], ['rueckblick', 'Season review'], ['rekorde', 'Records']];
  function seite(p) {
    const el = h('div.seite', { tabindex: -1 }), leiste = h('div.leiste2');
    el.leiste = leiste;
    neuZeichnen = () => {
      if (!el.isConnected && el.parentNode) return;
      const platz = r().platz || { mb: 0 };
      leiste.replaceChildren(
        h('div.unter', null, UNTER.map(([k, name]) => h('button', { ...dran(z.unter === k), onclick: () => { z.unter = k; neuZeichnen(); } }, t(name)))),
        h('button.auf', { onclick: () => { z.pop = !z.pop; z.sicher = false; neuZeichnen(); }, ...dran(z.pop) }, t('Clean up'), ' ', h('b', null, t('{mb} MB', { mb: new Intl.NumberFormat(ort(), { maximumFractionDigits: 0 }).format(platz.mb) }))));
      const inhalt = { spiele, form: formkurve, akte, rueckblick: () => rueckblick(p), rekorde: () => rekorde(p) }[z.unter]();
      el.replaceChildren(inhalt, z.pop ? aufraeumen(el) : '');
    };
    el.taste = (e) => { if (e.key === 'Escape' && z.pop) { z.pop = false; neuZeichnen(); e.preventDefault(); } };
    neuZeichnen();
    holen();
    return el;
  }
  // A game just played: the main process has its recording a second after the end, the page asks for it when it opens.
  let geholt = 0;
  const holen = () => { if (Date.now() - geholt < 5000 || imMatch()) return; geholt = Date.now(); Promise.resolve().then(() => tu({ art: 'replay-holen' })); };

  // ---- Goal of the month on the start page ----
  // For a week after the pick it takes the place of the news picture. The hub builds the start page as text, so this is text too.
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
  const plusTage = (tag, n) => new Date(Date.parse(`${tag}T12:00Z`) + n * 864e5).toISOString().slice(0, 10);
  function tdmJetzt() {
    const x = (r().tdm || []).at(-1), heute = C() && C().currentDate;
    return x && heute >= x.datum && heute < plusTage(x.datum, 7) ? x : null;
  }
  function tdmHtml(x) {
    const monat = new Intl.DateTimeFormat(ort(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${x.monat}-15T12:00Z`));
    const e = r().spiele[x.key], start = e && e.kurz ? e.kurz.start || 0 : 0, replay = e && e.spiel && e.spiel.replay && !imMatch();
    const zahlen = [[zahl(x.kmh), 'km/h'], [`${new Intl.NumberFormat(ort(), { maximumFractionDigits: 1 }).format((x.hoehe || 0) / 100)} m`, t('Height')], [uhr(x.t - start), t('Game time')]];
    const satz = `${t(x.luft ? 'From the air, with {n} km/h, at {event}.' : 'With {n} km/h, at {event}.', { n: zahl(x.kmh), event: x.event || t(ART[W.artVon(x.stage)]) })} ${t('Chosen from {n} goals of the month.', { n: zahl(x.anzahl) })}`;
    return `<div class="hero ${VOR}tdm" dir="${window.I18N.dir()}"><div class="${VOR}tdm-bild">${feld(x.bahn).outerHTML}<div class="${VOR}tdm-werte">${zahlen.map(([a, b]) => `<span><b dir="ltr">${esc(a)}</b>${esc(b)}</span>`).join('')}</div></div>`
      + `<div class="${VOR}tdm-text"><small>${esc(t('Goal of the month'))} · ${esc(monat)}</small><h2 dir="auto">${esc(t('{name} against {club}', { name: x.name, club: club(x.gegen).name }))}</h2><p>${esc(satz)}</p>`
      + (x.ich ? `<div class="${VOR}tdm-titel">${esc(t('New title:'))} <b dir="ltr">Goal of the Month ${esc(new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${x.monat}-15T12:00Z`)))}</b></div>` : '')
      + `<div class="${VOR}tdm-kn"><button type="button" class="${VOR}tdm-an" data-rlhu-tdm="play"${replay ? '' : ' disabled'}>${esc(t('Watch in game'))}</button>`
      + (x.ich ? `<button type="button" class="${VOR}tdm-tr" data-rlhu-tdm="tragen">${esc(t('Wear as title'))}</button>` : '') + '</div></div></div>';
  }
  if (typeof window.newsHeroHtml === 'function') {
    const alt = window.newsHeroHtml;
    window.newsHeroHtml = function (...a) {
      try { const x = rl() && tdmJetzt(); if (x) return tdmHtml(x); } catch (e) { console.error('[RL Hub Ultimate] Goal of the month', e); }
      return alt.apply(this, a);
    };
    document.addEventListener('click', async (ev) => {
      const b = ev.target && ev.target.closest && ev.target.closest('[data-rlhu-tdm]'), was = b && b.dataset && b.dataset.rlhuTdm, x = was && tdmJetzt();
      if (!x) return;
      if (was === 'play') { const [fx, n] = x.key.split('-').map(Number); await ansehen(fx, n, x.t); return; }
      try { S = await window.hub.lockerSave({ ...(C().locker || {}), title: `rlhu:tdm:${x.monat}` }); window.showToast(t('You are wearing the title now.'), 'success'); } catch { window.showToast(t('The title could not be saved.'), 'error'); }
      window.render();
    });
  }

  (window.__rlhuProfilReiter ||= []).push({ name: () => t('Replays'), wenn: (p) => !!p.ich && !!rl(), bau: seite });
}
