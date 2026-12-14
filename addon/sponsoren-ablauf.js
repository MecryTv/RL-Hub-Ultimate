'use strict';
// Relationship with brands, jobs, tasks of the month and special offers in the hub's main process. The rules are in sponsoren.js.
// Everything is in rl.sponsor, the task of a partner in its contract (v.auf), what belongs to a job in the offer itself (o.rlhu).
// Money is only touched after the entry has been changed, so nothing is ever paid twice.

function erstelle({ R, P, S, MARKEN, engine, post, satz, t, tweet, mansDa, log }) {
  const ich = (state) => R.spieler(state, state.userPlayerId);
  const name = (k) => (MARKEN[k] || { n: '?' }).n;
  const wurf = (state, ...teile) => R.zufall([state.startDate, 'sponsor', ...teile].join('|'));
  const monatsende = (tag) => R.plusTage(`${R.plusTage(`${tag.slice(0, 8)}28`, 4).slice(0, 8)}01`, -1);
  const merke = (rl, tag, text, werte) => { rl.partner.ich.letztes = { tag, text, werte }; };
  const laufende = (rl) => rl.partner.ich.plaetze.filter((v) => v && v.st === 'laeuft');
  const auftrag = (state, id) => (state.mediaOffers || []).find((o) => o.id === id) || null;

  // ---- Money and points ----
  // What sponsors have brought this season, for the head of the page
  function verdient(state, rl, betrag) {
    if (!rl.sponsor) return;
    if (rl.sponsor.geld.saison !== state.season) rl.sponsor.geld = { saison: state.season, n: 0 };
    rl.sponsor.geld.n += betrag;
  }
  function zahlen(state, rl, betrag) {
    if (state.wallet) state.wallet.balance += betrag;
    verdient(state, rl, betrag);
  }
  function punkte(state, rl, k, was) {
    if (!rl.sponsor) return; // an older save, before it gets its relationships
    const x = (rl.sponsor.marken[k] ||= { p: 0, seit: state.currentDate }), vorher = R.stufe(rl, k);
    x.p = Math.max(0, x.p + S.PUNKTE[was]);
    if (x.p < R.BEZIEHUNG[2]) rl.sponsor.botschafter = rl.sponsor.botschafter.filter((b) => b.k !== k);
    const jetzt = R.stufe(rl, k), n = { name: name(k) };
    if (jetzt > vorher && jetzt === 1) post(state, satz('{name} knows you now', n), satz('From now on you can negotiate their jobs: more money, fewer days or a later start.'));
    if (jetzt > vorher && jetzt === 2) post(state, satz('You are a regular of {name}', n), satz('They pay you 10 % more from now on.'), MARKEN[k] && MARKEN[k].hub && satz('They can also become your partner.'));
    if (S.bereit(rl, k) && !x.gefragt) {
      x.gefragt = state.currentDate;
      post(state, satz('{name} wants you as ambassador', n), satz('That means 25 % more money, and the benefit of the brand stays without a contract. You can answer under Sponsors in the agency.'));
    }
  }

  // ---- Beginning ----
  function anlegen(state, rl) {
    const s = { marken: {}, hub: {}, botschafter: [], berater: null, termin: null, frei: null, geld: { saison: state.season, n: 0 }, gefeiert: rl.partner.turniere.map((x) => x.id), mvps: mvps(state) };
    for (const was of Object.values(S.ZAEHLER)) rl.partner.zaehler[was] ??= 0;
    // Partners from before already know the player.
    for (const v of laufende(rl)) s.marken[v.k] = { p: S.PUNKTE.vertrag + S.PUNKTE.ziel * (v.r || 0), seit: v.seit };
    rl.sponsor = s;
    angleichen(state, rl);
    for (const v of laufende(rl)) ersteAufgabe(state, rl, v, state.currentDate);
  }
  // Before every day and every action, and after the hub has made new offers.
  function angleichen(state, rl) {
    if (!rl.sponsor) return;
    S.kenne(rl);
    const a = typeof engine.agentOf === 'function' && engine.agentOf(state);
    rl.sponsor.berater = a ? { tier: a.tier, name: a.name, pay: a.pay || 0, bids: a.bids || 1 } : null;
    for (const o of state.mediaOffers || []) {
      if (o.accepted) continue;
      const neu = S.gage(rl, o);
      if (neu !== o.fee) { o.rlhu = { ...o.rlhu, grund: (o.rlhu || {}).grund ?? o.fee }; o.fee = neu; }
    }
    freihalten(state, rl);
  }

  // ---- Jobs ----
  const kannAuftraege = () => typeof engine.acceptMediaOffer === 'function';
  // The hub's engine signs: it pays the fee and notes the days away. Its own window refuses that for players.
  function unterschreiben(state, rl, o) {
    const k = S.schluessel(o), antwort = engine.acceptMediaOffer(state, o.id);
    if (!antwort || antwort.ok === false) return (antwort && antwort.error) || false;
    rl.sponsor.hub[k] ||= { n: o.brandName, f: o.colour, i: o.ink };
    S.kenne(rl);
    // The hub looks back one day for matches I have missed. What has been played today is over, so the job begins tomorrow.
    const a = ich(state).absence;
    if (a && a.since === state.currentDate && (state.fixtures || []).some((f) => f.played && f.date === a.since && f.eventId != null && !f.kickoff && f.duelId == null && f.wcId == null && [f.homeId, f.awayId].includes(state.userTeamId))) a.since = R.plusTage(a.since, 1);
    if (o.rlhu && o.rlhu.frei) rl.sponsor.frei = (ich(state).absence || {}).until || null;
    verdient(state, rl, o.fee);
    punkte(state, rl, k, 'auftrag');
    freihalten(state, rl);
    return true;
  }
  // Agreed to be at home for the tournaments: as soon as no day of the job is left before the next one, the hub gets a later beginning.
  function freihalten(state, rl) {
    const s = rl.sponsor, a = (ich(state) || {}).absence, heute = state.currentDate;
    if (!s.frei) return;
    if (!a || !a.media || a.until !== s.frei || s.frei < heute) { s.frei = null; return; }
    const x = S.wichtig(state).find((e) => e.von <= a.until);
    if (!x) return;
    const morgen = R.plusTage(heute, 1); // the hub looks at the next day before we do
    for (let tag = x.von === morgen ? morgen : heute; tag < x.von; tag = R.plusTage(tag, 1)) if (!a.weekendsOnly || S.wochenende(tag)) return;
    const danach = R.plusTage(x.bis, 1);
    if (!(a.since >= danach)) a.since = danach;
  }
  // A job that has been agreed for later. true: the player should have a look
  function termin(state, rl, heute) {
    const s = rl.sponsor, x = s.termin;
    if (!x) return false;
    const o = auftrag(state, x.id);
    if (o && !o.accepted && heute < x.ab) return false;
    s.termin = null;
    if (o && !o.accepted && unterschreiben(state, rl, o) === true) return true;
    if (o && o.accepted) return false;
    post(state, satz('The job with {name} does not happen', { name: x.n }), satz('You could not be there on the agreed day. It costs you nothing.'));
    return true;
  }

  // ---- Tasks of the month ----
  function aufgabe(state, rl, v, tag) {
    const ende = monatsende(tag), rest = Array.from({ length: R.tageBis(tag, ende) + 1 }, (_, i) => R.plusTage(tag, i)), frei = rest.filter((d) => !R.sperre(state, d)).length, club = !!R.meinClub(state);
    const vergeben = laufende(rl).filter((x) => x !== v && x.auf && x.auf.monat === P.monat(tag)).map((x) => x.auf.art);
    const geht = {
      post: true, mans: mansDa(state) && frei >= S.FREIE_TAGE, scrim: club && frei >= S.FREIE_TAGE && R.scrimClubs(state).length > 0,
      liga: !!rl.liga && (rl.liga.belegt || []).some((d) => d > tag && d <= ende), show: club && frei >= S.FREIE_TAGE,
    };
    const liste = Object.keys(S.AUFGABEN).filter((art) => geht[art] && !vergeben.includes(art)), art = liste[Math.floor(wurf(state, 'aufgabe', v.k, P.monat(tag)) * liste.length)] || 'post';
    v.auf = { monat: P.monat(tag), art, n: S.AUFGABEN[art].n, start: S.ZAEHLER[art] ? rl.partner.zaehler[S.ZAEHLER[art]] : 0, bis: ende, st: 'offen' };
  }
  const ersteAufgabe = (state, rl, v, tag) => { if (R.tageBis(tag, monatsende(tag)) >= 10) aufgabe(state, rl, v, tag); };
  function neuerVertrag(state, rl, v, tag) {
    if (!rl.sponsor) return;
    if (!v.r) punkte(state, rl, v.k, 'vertrag');
    ersteAufgabe(state, rl, v, tag);
  }
  function fertig(state, rl, v) {
    const m = S.aufgabenlohn(v, v.auf.art);
    Object.assign(v.auf, { st: 'fertig', m });
    zahlen(state, rl, m);
    merke(rl, state.currentDate, 'Task for {name} done, {m} on top.', { name: name(v.k), m });
    punkte(state, rl, v.k, 'aufgabe');
  }
  const pruefen = (state, rl) => { if (rl.sponsor) for (const v of S.offeneAufgaben(rl)) if (S.ZAEHLER[v.auf.art] && S.erledigt(rl, v.auf) >= v.auf.n) fertig(state, rl, v); };

  // ---- Special offers ----
  const mvps = (state) => ((ich(state) || {}).awards || []).filter((a) => a.kind === 'mvp').length;
  // true: somebody is asking
  function feiern(state, rl, heute) {
    const s = rl.sponsor, neue = rl.partner.turniere.filter((x) => !s.gefeiert.includes(x.id)), sieg = neue.find((x) => x.platz === 1 && x.dabei), n = mvps(state), mvp = n > s.mvps;
    s.gefeiert = [...s.gefeiert, ...neue.map((x) => x.id)].slice(-30);
    s.mvps = n;
    if (!sieg && !mvp) return false;
    const letztes = sieg || rl.partner.turniere.at(-1), turnier = (letztes && (state.events || []).find((e) => e.id === letztes.id)) || { name: 'RLCS' };
    return sonder(state, rl, heute, { was: sieg ? 'titel' : 'mvp', name: turnier.name });
  }
  function sonder(state, rl, heute, anlass) {
    const belegt = rl.sponsor.termin && rl.sponsor.termin.id, offen = S.offeneAuftraege(state).filter((o) => !(o.rlhu && o.rlhu.sonder) && o.id !== belegt), gefallen = (o) => S.punkte(rl, S.schluessel(o)) + wurf(state, 'sonder', anlass.name, o.id);
    const text = anlass.was === 'titel' ? 'You won {event}. That is worth more to them now.' : 'You were the MVP of {event}. That is worth more to them now.';
    if (offen.length && kannAuftraege()) {
      const o = offen.sort((a, b) => gefallen(b) - gefallen(a))[0], frei = (engine.mediaFreeOn && engine.mediaFreeOn(state, ich(state))) || heute;
      o.rlhu = { ...o.rlhu, grund: (o.rlhu || {}).grund ?? o.fee, sonder: anlass };
      o.fee = S.gage(rl, o);
      o.expires = R.plusTage(frei > heute ? frei : heute, 5);
      post(state, satz('{name} raises its offer', { name: o.brandName }), satz(text, { event: anlass.name }), satz('They pay {m} for a job. The offer is open until {date}.', { m: o.fee, date: o.expires }));
      return true;
    }
    const liste = P.kandidaten(state, rl, 'ich', heute);
    if (!liste.length) return false;
    const k = liste[Math.floor(wurf(state, 'sonderpartner', anlass.name, heute) * liste.length)], o = P.angebot(state, rl, k, heute);
    Object.assign(o, { lohn: Math.round(o.lohn * 1.3 / 100) * 100, sonder: anlass });
    rl.partner.ich.angebote.push(o);
    post(state, satz('{name} would like to be your partner', { name: name(k) }), satz(text, { event: anlass.name }), satz('They pay {m} a month. You can find the offer under Sponsors in the agency.', { m: o.lohn }));
    return true;
  }

  // ---- One day ----
  function tag(state, rl, heute) {
    if (!rl.sponsor) return false;
    let neu = false;
    const schritt = (was, f) => { try { if (f()) neu = true; } catch (e) { log(`Sponsors, ${was}: ${e.stack}`); } };
    schritt('prices', () => { angleichen(state, rl); });
    schritt('tasks', () => { for (const v of laufende(rl)) if (!v.auf ? heute.endsWith('-01') : v.auf.monat < P.monat(heute)) aufgabe(state, rl, v, heute); });
    schritt('special offer', () => feiern(state, rl, heute));
    schritt('agreed job', () => termin(state, rl, heute));
    return neu;
  }
  // The add-on was gone for more than a month: an agreed job is off, the tasks start again.
  function luecke(state, rl, tage) {
    if (tage <= 31 || !rl.sponsor) return;
    rl.sponsor.termin = null;
    for (const v of laufende(rl)) aufgabe(state, rl, v, state.currentDate);
  }

  // ---- Results of our own matches ----
  function zaehle(state, rl, was) {
    if (!rl.sponsor) return;
    rl.partner.zaehler[was]++;
    pruefen(state, rl);
  }
  // A showmatch that a partner has presented
  function show(state, rl, k, gewonnen) {
    if (!k || !rl.sponsor) return;
    punkte(state, rl, k, gewonnen ? 'showsieg' : 'show');
    const v = laufende(rl).find((x) => x.k === k);
    if (v && v.auf && v.auf.art === 'show' && v.auf.st === 'offen') fertig(state, rl, v);
  }
  const abgesagt = (state, rl, k) => { if (k) punkte(state, rl, k, 'showweg'); };
  // Nobody presents this showmatch anymore.
  function ohneMarke(state, e) {
    delete e.marke;
    delete e.von;
    const fx = state.fixtures.find((f) => f.rlhu === e.id);
    if (fx) delete fx.von;
  }
  // The contract has been ended before the match.
  const vertragWeg = (state, rl, k) => { for (const e of rl.plan) if (e.marke === k && R.OFFEN.includes(e.st)) ohneMarke(state, e); };

  // ---- What the player does. true, false or the reason why not ----
  const TWEET = ['Shoutout to {name}. Proud to have them by my side.', 'New month, same partner. Thank you, {name}.', 'Practice, coffee and {name}. That is my day.'];
  const offener = (state, rl, id) => { const x = rl.sponsor.termin; return (!(x && x.id === id) && S.offeneAuftraege(state).find((o) => o.id === id)) || null; };
  const ablehnen = (o) => { o.rlhu = { ...o.rlhu, grund: (o.rlhu || {}).grund ?? o.fee, weg: true }; };
  const aktionen = {
    // Only brings everything up to date, for example after a new agent.
    's-blick': () => true,
    's-ja'(state, rl, { id }) {
      const o = offener(state, rl, id);
      if (!o || !kannAuftraege()) return false;
      if (rl.sponsor.termin) return 'You have already agreed to another job.';
      const ab = o.rlhu && o.rlhu.ab;
      if (!(ab > state.currentDate)) return unterschreiben(state, rl, o);
      if (ab < S.frei(state)) return false;
      o.expires = ab; // otherwise the hub clears it away before
      rl.sponsor.hub[S.schluessel(o)] ||= { n: o.brandName, f: o.colour, i: o.ink };
      rl.sponsor.termin = { id: o.id, ab, k: S.schluessel(o), n: o.brandName };
      S.kenne(rl);
      return true;
    },
    's-nein'(state, rl, { id }) {
      const o = offener(state, rl, id);
      if (o) ablehnen(o);
      return !!o;
    },
    // One try per offer. The answer depends on the offer only, so loading the save again does not help.
    's-rede'(state, rl, { id, was, ab, k }) {
      if (k != null) {
        const x = S.offerte(rl, k);
        if (!x || x.rede || R.stufe(rl, k) < 1) return false;
        x.rede = { ok: wurf(state, 'rede', k, x.tag) < S.chanceBei(rl, k, 'geld') };
        if (x.rede.ok) x.lohn = S.lohnMehr(x);
        return true;
      }
      const o = offener(state, rl, id);
      if (!o || !S.verhandelbar(rl, o) || !['geld', 'kurz', 'spaeter'].includes(was) || !S.wasGeht(state, o)[was]) return false;
      if (was === 'spaeter' && !S.starttage(state, o).some((x) => x.tag === ab)) return false;
      const ok = wurf(state, 'rede', o.id, o.brandId, was) < S.chance(rl, o, was), x = { ...o.rlhu, grund: (o.rlhu || {}).grund ?? o.fee, v: { was, ok } };
      if (ok && was === 'geld') x.geld = true;
      if (ok && was === 'spaeter') x.ab = ab;
      if (ok && was === 'kurz') { if (o.kind !== 'campaign') o.days--; else if (S.stoesse(state, o).length) x.frei = true; else o.weeks--; }
      o.rlhu = x;
      o.fee = S.gage(rl, o);
      return true;
    },
    // Calling off the job that has been agreed for later
    's-weg'(state, rl) {
      const x = rl.sponsor.termin;
      if (!x) return false;
      rl.sponsor.termin = null;
      const o = auftrag(state, x.id);
      if (o) ablehnen(o);
      punkte(state, rl, x.k, 'geplatzt');
      return true;
    },
    's-post'(state, rl, { platz }) {
      const v = rl.partner.ich.plaetze[platz];
      if (!v || v.st !== 'laeuft' || !v.auf || v.auf.art !== 'post' || v.auf.st !== 'offen') return false;
      // The hub takes followers away for a second post on the same day. This one is work.
      const p = ich(state), vorher = p.followers;
      tweet(state, t(TWEET[Math.floor(wurf(state, 'post', v.k, v.auf.monat) * TWEET.length)], { name: name(v.k) }));
      p.followers = Math.max(p.followers, vorher);
      fertig(state, rl, v);
      return true;
    },
    's-bot'(state, rl, { k }) {
      const { botschafter } = rl.sponsor;
      if (!MARKEN[k] || !S.bereit(rl, k) || botschafter.length >= S.BOTSCHAFTER) return false;
      botschafter.push({ k, v: MARKEN[k].v, seit: state.currentDate });
      angleichen(state, rl);
      return true;
    },
    's-botweg'(state, rl, { k }) {
      const { botschafter } = rl.sponsor;
      if (!botschafter.some((b) => b.k === k)) return false;
      rl.sponsor.botschafter = botschafter.filter((b) => b.k !== k);
      // Otherwise it would pay to change ambassadors before every job.
      rl.sponsor.marken[k].p = Math.min(S.punkte(rl, k), R.BEZIEHUNG[3]) - S.ABGEBEN;
      angleichen(state, rl);
      return true;
    },
  };

  return { anlegen, angleichen, tag, luecke, verdient, punkte, neuerVertrag, zaehle, show, abgesagt, ohneMarke, vertragWeg, aktionen };
}

module.exports = { erstelle };
