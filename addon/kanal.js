'use strict';
// All rules of the video channel and the own staff. No side effects, no language.
// Runs in the main process (kanal-ablauf.js) and in the hub window (kanal-fenster.js). R are the rules of regeln.js, LEUTE the people of leute.js.
module.exports = (R, LEUTE) => {
  const ROLLEN = Object.keys(LEUTE);
  const AB = [0, 25000, 150000]; // followers it takes for level 1, 2 and 3
  const ARTEN = { reiss: { auf: 1.3, abo: 0.6 }, ehrlich: { auf: 1, abo: 1.4 }, rival: { auf: 1.15, abo: 1 } }; // views, subscribers per view
  const VERLAUF = [0.38, 0.2, 0.13, 0.1, 0.08, 0.06, 0.05]; // what comes on each of the seven days
  const TAGE = VERLAUF.length;
  const VIRAL = { chance: 0.06, mal: 2.5 };
  const WAHL = 3; // days to choose a picture
  const WARTEN = 3; // videos waiting for the editor
  const SHOW_PAUSE = 30; // days without another video of a showmatch
  const KANAELE = 14; // other channels in the ranking, those of the players with the most followers
  const MODUS = { 1: 0.35, 2: 0.6, 3: 1 }; // what a goal is worth, they come more easily in 1v1
  const ECHT = { punkte: 10, auf: 1.3 }; // a real scene from a replay: the editor prefers it, and it gets more views

  const ich = (state) => R.spieler(state, state.userPlayerId) || {};
  const follower = (state) => ich(state).followers || 0;
  const monat = (tag) => tag.slice(0, 7);

  // ---- People ----
  const frei = (state, stufe) => follower(state) >= AB[stufe];
  function lohn(state, r, stufe) {
    const basis = LEUTE[r][stufe].lohn;
    // Beginners ask for less while nobody knows the player yet.
    const n = stufe ? basis : Math.max(50, Math.round(basis * Math.min(1, Math.max(0.25, Math.sqrt(follower(state) / 100000))) / 50) * 50);
    return n * R.geldMal(state);
  }
  // Hiring costs the rest of the running month, but never less than half of it.
  function restlohn(state, r, stufe, tag) {
    const voll = lohn(state, r, stufe), tage = new Date(Date.UTC(Number(tag.slice(0, 4)), Number(tag.slice(5, 7)), 0)).getUTCDate(), rest = tage - Number(tag.slice(8)) + 1;
    return Math.ceil(Math.max(voll / 20, voll * rest / (tage * 10))) * 10;
  }
  const stufeVon = (rl, r) => rl.team.leute[r];
  const gehaelter = (state, rl) => ROLLEN.reduce((n, r) => n + (stufeVon(rl, r) == null ? 0 : lohn(state, r, stufeVon(rl, r))), 0);
  // Whoever does this job right now. Nobody during a break.
  const person = (rl, r) => (rl.team.pause || stufeVon(rl, r) == null ? null : LEUTE[r][stufeVon(rl, r)]);

  // ---- From a match to a video ----
  // A season in the archive looks like the running one, only that the duels are among its events.
  const turniere = (s) => [...(s.events || []), ...((s.duels && s.duels.events) || [])].filter((e) => e.stage === 'done');
  const kennung = (e) => `${e.mode ? 'd' : 'e'}${e.id}`;
  // My best scene of a game that the plugin recorded (replays.js), or null.
  function szeneVon(state, fx, n) {
    const e = state.rlhu && state.rlhu.replays && state.rlhu.replays.spiele && state.rlhu.replays.spiele[`${fx}-${n}`], k = e && e.kurz;
    if (!k || k.ich == null) return null;
    const s = (k.szenen || []).filter((x) => x.spieler === k.ich).sort((a, b) => (b.wert || 0) - (a.wert || 0))[0];
    return s ? { art: s.art, luft: !!s.luft, kmh: s.kmh || null, t: s.t, key: `${fx}-${n}`, bahn: s.bahn || [] } : null;
  }
  // The best game of the player in these series, with everything a video needs when the match is long gone. null if they were in none.
  function stoff(state, serien, { art, name, modus, clubs }) {
    let bestes = null;
    for (const f of serien) {
      for (const [nr, g] of (f.games || []).entries()) {
        const zeile = (seite) => (g[seite] || []).find((z) => z && z.id === state.userPlayerId), daheim = !!zeile('homeLines'), z = zeile('homeLines') || zeile('awayLines');
        if (!z) continue;
        const tore = (seite) => g[`${seite}Goals`] ?? (g[`${seite}Lines`] || []).reduce((n, x) => n + (x.goals || 0), 0);
        const [wir, sie] = daheim ? [tore('home'), tore('away')] : [tore('away'), tore('home')], x = { t: z.goals || 0, v: z.assists || 0, p: z.saves || 0, modus, runde: art === 'show' ? f.bestOf : f.stage };
        const szene = szeneVon(state, f.id, nr + 1), n = Math.min(100, punkte({ ...x, sieg: wir > sie, verl: !!g.overtime }) + (szene ? ECHT.punkte : 0));
        if (bestes && bestes.punkte >= n) continue;
        const [mein, sein] = daheim ? [f.homeId, f.awayId] : [f.awayId, f.homeId], andere = (g[daheim ? 'awayLines' : 'homeLines'] || []).filter(Boolean).map((l) => R.spieler(state, l.id) || l);
        // In duels and showmatches the sides are players, so the club is the one they belong to.
        const gegen = art === 'rlcs' ? { gegner: ((clubs || state.teams).find((c) => c.id === sein) || {}).name || '?', clubId: sein, mein } : { gegner: andere.map((p) => p.name).join(' & ') || '?', clubId: (andere[0] || {}).teamId ?? null, mein: state.userTeamId };
        bestes = { art, name, runde: x.runde, ...gegen, wir, sie, t: x.t, v: x.v, p: x.p, s: z.shots || 0, modus, punkte: n, tag: f.date, ...(szene && { szene }) };
      }
    }
    return bestes;
  }
  const ausTurnier = (state, saison, e) => stoff(state, (saison.fixtures || []).filter((f) => f.played && !f.kickoff && f.wcId == null && (e.mode ? f.duelId === e.id : f.duelId == null && f.eventId === e.id)), { art: e.mode ? 'duell' : 'rlcs', name: e.name, modus: e.mode || 3, clubs: saison.teams });
  // What the first editor starts with: the last tournament of the past 30 days. At the beginning of a season it is in the archive.
  function ersterStoff(state, tag) {
    const alle = [...(state.seasonHistory || []).filter((h) => h && h.season < state.season), state].flatMap((s) => turniere(s).map((e) => ({ s, e })));
    for (const { s, e } of alle.filter(({ e: x }) => x.endDate >= R.plusTage(tag, -30)).sort((a, b) => b.e.endDate.localeCompare(a.e.endDate))) {
      const x = ausTurnier(state, s, e);
      if (x) return { stoff: x, id: kennung(e) };
    }
    return null;
  }

  // ---- Numbers of a video ----
  const punkte = ({ t, v, p, modus, runde, sieg, verl }) => Math.min(100, Math.round(20 + 10 * t * MODUS[modus] + 6 * v + 4 * p + (verl ? 10 : 0) + (sieg ? 5 : 0) + ({ final: 15, semi: 8 }[runde] || 0)));
  // Square roots on both sides of the reach, otherwise the channel would grow without a limit.
  function zahlen(state, rl, x, art, glueck) {
    const [cutter, thumb, social] = ['cutter', 'thumb', 'social'].map((r) => person(rl, r)), { abos } = rl.kanal;
    const reichweite = 47 * Math.sqrt(follower(state)) + 40 * Math.sqrt(abos);
    const auf = reichweite * (0.5 + x.punkte / 80) * (x.szene ? ECHT.auf : 1) * (cutter ? cutter.q : 1) * (thumb ? thumb.q : 1) * ARTEN[art].auf * (1 + (social ? social.werb : 0) / 100) * glueck;
    return {
      auf: Math.round(auf), abo: Math.round(auf * 0.05 * ARTEN[art].abo / (1 + abos / 150000)), fol: Math.round(Math.min(auf * 0.02, follower(state) * 0.02 + 300)),
      geld: Math.round(auf * 0.04 * (1 - (cutter ? cutter.anteil : 0) / 100) * R.geldMal(state)),
    };
  }
  const aussicht = (state, rl, x, art) => zahlen(state, rl, x, art, 1);
  function rivale(state, rl) {
    const p = R.spieler(state, (rl.rivalenListe || [])[0]);
    return p ? { id: p.id, name: p.name, clubId: p.teamId } : null;
  }
  function video(state, rl, id, x, art, tag) {
    const wurf = (was) => R.zufall([state.startDate, 'video', id, was].join('|')), viral = wurf('viral') < VIRAL.chance;
    const ganz = zahlen(state, rl, x, art, (0.75 + wurf('glueck') / 2) * (viral ? VIRAL.mal : 1));
    return { id, stoff: x, art, rivale: art === 'rival' ? rivale(state, rl) : null, hoch: tag, tage: 0, viral, ganz };
  }
  // What a video has brought after so many days. The last day takes what rounding has left.
  function bisher({ ganz, tage }, n = tage) {
    const teil = n >= TAGE ? 1 : VERLAUF.slice(0, n).reduce((a, b) => a + b, 0);
    return Object.fromEntries(Object.entries(ganz).map(([k, x]) => [k, Math.round(x * teil)]));
  }

  // Part of the followers of another player are subscribers, so the ranking moves with their careers.
  const abosVon = (p) => Math.round((p.followers || 0) * 0.35);

  // ---- Titles: a text key and its values, so they follow the language ----
  const staerkste = ({ t, v, p }) => (t >= 2 ? ['t', t] : p >= 3 ? ['p', p] : v >= 2 ? ['v', v] : [null, 0]);
  function titel(x, art, riv) {
    const [was, n] = staerkste(x), zwei = n === 2, werte = { name: x.gegner };
    if (art === 'rival' && riv) {
      const gegen = x.art === 'rlcs' ? x.clubId === riv.clubId : x.gegner.split(' & ').includes(riv.name);
      return [gegen ? '{name} asked for it' : '{name}, did you see that?', { name: riv.name }];
    }
    // A real scene gives the video its title.
    if (x.szene) {
      const welche = x.szene.art === 'tor' ? (x.szene.luft ? 'luft' : 'tor') : x.szene.art;
      const SZENE = { luft: ['I score from the AIR against {name} | {event}', 'From the AIR against {name}?!'], tor: ['What a goal against {name} | {event}', 'This goal against {name}?!'], rettung: ['Saved on the line against {name} | {event}', 'Saved on the LINE against {name}?!'], demo: ['Demo against {name} | {event}', 'This demo against {name}?!'] }[welche];
      if (SZENE) return [SZENE[art === 'reiss' ? 1 : 0], { name: x.gegner, event: x.name }];
    }
    if (art === 'reiss') {
      return {
        t: () => (zwei ? ['Two goals in ONE match?!', {}] : ['{n} goals in ONE match?!', { n }]), p: () => ['{n} saves in ONE match?!', { n }],
        v: () => (zwei ? ['Two assists in ONE match?!', {}] : ['{n} assists in ONE match?!', { n }]), null: () => ['This match against {name}?!', werte],
      }[was]();
    }
    const alles = { n, ...werte, event: x.name }, { n: _, ...ohne } = alles;
    return {
      t: () => (zwei ? ['Two goals against {name} | {event}', ohne] : ['{n} goals against {name} | {event}', alles]), p: () => ['{n} saves against {name} | {event}', alles],
      v: () => (zwei ? ['Two assists against {name} | {event}', ohne] : ['{n} assists against {name} | {event}', alles]), null: () => ['Against {name} | {event}', ohne],
    }[was]();
  }

  return { ECHT, szeneVon, ROLLEN, AB, ARTEN, VERLAUF, TAGE, WAHL, WARTEN, SHOW_PAUSE, KANAELE, abosVon, monat, frei, lohn, restlohn, gehaelter, person, punkte, turniere, kennung, stoff, ausTurnier, ersterStoff, aussicht, rivale, video, bisher, staerkste, titel };
};
