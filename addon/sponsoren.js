'use strict';
// Rules for the relationship with brands, the hub's one-off jobs and the tasks of the month. No side effects, no language.
// Runs in the main process (sponsoren-ablauf.js) and in the hub window (sponsoren-fenster.js). R are the rules of regeln.js, P those of partner.js.
// A job is an offer of the hub (state.mediaOffers). What we know about it is in o.rlhu: grund the fee the hub has set, v the negotiation { was, ok },
// geld (more money), frei (tournaments are left out), ab (starts later), sonder (a special offer: { was, name }).
module.exports = (R, MARKEN) => {
  const CHANCE = { geld: 0.45, kurz: 0.6, spaeter: 0.75 };
  const BONUS = [0, 0, 0.1, 0.2]; // by level
  const GELD = 1.15;
  const SONDER = 1.6;
  const SPAETER = 42; // days a job can be put off
  const BOTSCHAFTER = 2;
  const ABGEBEN = 5; // points below the level of an ambassador, for whoever steps down
  // n: how much, p: share of the monthly pay
  const AUFGABEN = { post: { n: 1, p: 0.2 }, mans: { n: 2, p: 0.35 }, scrim: { n: 1, p: 0.4 }, liga: { n: 1, p: 0.4 }, show: { n: 1, p: 0.5 } };
  const FREIE_TAGE = 12; // left in the month for a task that needs an evening
  const PUNKTE = { auftrag: 3, vertrag: 2, ziel: 3, aufgabe: 1, showsieg: 2, show: 1, verfehlt: -2, geplatzt: -2, ende: -3, showweg: -3 };

  const schluessel = (o) => `h-${o.brandId}`;
  const punkte = (rl, k) => ((rl.sponsor || { marken: {} }).marken[k] || {}).p || 0;
  // Points until the next level, null at the top.
  const fehlen = (rl, k) => { const n = R.BEZIEHUNG[R.stufe(rl, k) + 1]; return n == null ? null : Math.max(0, n - punkte(rl, k)); };
  const bereit = (rl, k) => punkte(rl, k) >= R.BEZIEHUNG[3] && R.stufe(rl, k) < 3;

  // ---- Brands of the hub that can become partners ----
  // They only bring a name and two colors. Goal, benefit and pay are always the same for the same brand.
  const ZIELE = ['shows', 'follower', 'siege', 'tore', 'vorlagen', 'paraden', 'platz', 'rivale'];
  const VORTEILE = [...new Set(Object.values(MARKEN).filter((m) => m.s === 'ich').map((m) => m.v))];
  function ausHub(k, { n, f, i }) {
    const aus = (liste, was) => liste[Math.floor(R.zufall(`${k}|${was}`) * liste.length)];
    return {
      n, f, i, m: '', hub: k.slice(2), br: 'Known from your jobs', s: 'ich', h: aus([1, 0, 0], 'platz'), z: aus([0.95, 1.05, 1.15], 'geld'), g: aus(ZIELE, 'ziel'), v: aus(VORTEILE, 'vorteil'), sucht: ['nichts', null],
      brief: 'we have worked together so often that we should make it official. A contract, money every month, and you are our face in Rocket League.',
    };
  }
  // Adds the brands this career knows to the list of all brands.
  const kenne = (rl) => { for (const [k, b] of Object.entries((rl.sponsor || {}).hub || {})) MARKEN[k] ||= ausHub(k, b); };

  // ---- Jobs ----
  const wochenende = (tag) => [0, 6].includes(new Date(`${tag}T12:00Z`).getUTCDay());
  // The first day without another job and without the break after it
  function frei(state) {
    const { mediaFreeOn, absence } = R.spieler(state, state.userPlayerId) || {}, weg = absence && absence.until >= state.currentDate ? R.plusTage(absence.until, 1) : '';
    return [state.currentDate, mediaFreeOn || '', weg].sort().at(-1);
  }
  // When a job would begin: on the agreed day, otherwise as soon as it can
  const beginn = (state, o) => (o.rlhu && o.rlhu.ab > state.currentDate ? o.rlhu.ab : frei(state));
  const spanne = (o, ab) => Array.from({ length: o.kind === 'campaign' ? (o.weeks || 1) * 7 : o.days || 1 }, (_, i) => R.plusTage(ab, i)).filter((tag) => o.kind !== 'campaign' || wochenende(tag));
  // Tournaments the club plays or could still play.
  const wichtig = (state) => R.turniere(state).filter((x) => x.mit !== false && !x.aus && x.bis >= state.currentDate);
  const trifft = (tage, turniere) => turniere.filter((x) => tage.some((tag) => tag >= x.von && tag <= x.bis));
  // The days the player is away for this job, without the ones that are left out.
  function tage(state, o, ab = beginn(state, o)) {
    const alle = spanne(o, ab);
    if (!(o.rlhu && o.rlhu.frei)) return alle;
    const aus = wichtig(state);
    return alle.filter((tag) => !aus.some((x) => tag >= x.von && tag <= x.bis));
  }
  const stoesse = (state, o, ab) => trifft(tage(state, o, ab), wichtig(state));
  const wochenenden = (state, o) => new Set(tage(state, o).map((tag) => R.montag(tag))).size;

  const rund = (n) => { const s = n >= 10000 ? 500 : 50; return Math.round(n / s) * s; };
  function gage(rl, o) {
    const x = o.rlhu || {}, grund = x.grund ?? o.fee, mal = (1 + R.MEHR[R.stufe(rl, schluessel(o))]) * (x.geld ? GELD : 1) * (x.sonder ? SONDER : 1);
    return mal === 1 ? grund : rund(grund * mal);
  }
  const verhandelbar = (rl, o) => !o.accepted && R.stufe(rl, schluessel(o)) >= 1 && !(o.rlhu && o.rlhu.v);
  // rl.sponsor.berater: { pay, bids } of the hub's agent, null without one
  const chanceBei = (rl, k, was) => Math.min(0.95, CHANCE[was] + BONUS[R.stufe(rl, k)] + ((rl.sponsor.berater || {}).pay || 0));
  const chance = (rl, o, was) => chanceBei(rl, schluessel(o), was);
  // Partners: once more money in an offer or an extension that is still open
  const offerte = (rl, k) => rl.partner.ich.angebote.find((o) => o.k === k) || (rl.partner.ich.plaetze.find((v) => v && v.k === k && v.neu) || {}).neu || null;
  const lohnMehr = (o) => Math.round(o.lohn * GELD / 100) * 100;
  const wasGeht = (state, o) => ({ geld: true, kurz: o.kind === 'campaign' ? o.weeks > 1 : o.days > 1, spaeter: starttage(state, o).length > 0 });
  // Days a job could start later, with the tournaments it hits then. A campaign starts on a Saturday.
  function starttage(state, o) {
    const ende = R.saisonEnde(state), erster = frei(state);
    return Array.from({ length: SPAETER }, (_, i) => R.plusTage(state.currentDate, i + 1)).filter((tag) => tag >= erster && tag <= ende && (o.kind !== 'campaign' || new Date(`${tag}T12:00Z`).getUTCDay() === 6)).map((tag) => ({ tag, stoss: stoesse(state, o, tag) }));
  }
  // A job that has been turned down keeps its place in the hub's list until it expires. Otherwise the hub would fill the place up at once, and declining would
  // be a free new offer.
  const offeneAuftraege = (state) => (state.mediaOffers || []).filter((o) => !o.accepted && o.expires >= state.currentDate && !(o.rlhu && o.rlhu.weg));

  // ---- Tasks of the month ----
  const aufgabenlohn = (v, art) => Math.max(50, Math.round(v.lohn * AUFGABEN[art].p / 50) * 50);
  const ZAEHLER = { mans: 'mans', scrim: 'scrimsiege', liga: 'liga' };
  const erledigt = (rl, a) => (a.st === 'fertig' ? a.n : ZAEHLER[a.art] ? Math.min(a.n, rl.partner.zaehler[ZAEHLER[a.art]] - a.start) : 0);
  const offeneAufgaben = (rl) => rl.partner.ich.plaetze.filter((v) => v && v.st === 'laeuft' && v.auf && v.auf.st === 'offen');

  // ---- Presented showmatches: each partner once a month ----
  const praesentierbar = (rl, tag) => rl.partner.ich.plaetze.filter((v) => v && v.st === 'laeuft' && v.ende >= tag && !rl.plan.some((e) => e.marke === v.k && [...R.OFFEN, 'played'].includes(e.st) && e.tag.slice(0, 7) === tag.slice(0, 7))).map((v) => v.k);

  // The red number: what waits for an answer besides the normal jobs. An invitation to be ambassador stays open, but only counts for two weeks.
  const neu = (state, rl) => offeneAuftraege(state).filter((o) => o.rlhu && o.rlhu.sonder && !(rl.sponsor.termin && rl.sponsor.termin.id === o.id)).length
    + (rl.sponsor.botschafter.length < BOTSCHAFTER ? Object.entries(rl.sponsor.marken).filter(([k, m]) => bereit(rl, k) && m.gefragt && R.tageBis(m.gefragt, state.currentDate) <= 14).length : 0);

  return {
    PUNKTE, AUFGABEN, ZAEHLER, FREIE_TAGE, BOTSCHAFTER, ABGEBEN, frei, GELD, schluessel, punkte, fehlen, bereit, ausHub, kenne, wochenende, spanne, tage, beginn, wichtig, stoesse, wochenenden, gage, rund,
    verhandelbar, chance, chanceBei, offerte, lohnMehr, wasGeht, starttage, offeneAuftraege, aufgabenlohn, erledigt, offeneAufgaben, praesentierbar, neu,
  };
};
