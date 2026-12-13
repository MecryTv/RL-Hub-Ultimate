'use strict';
// The own staff and the video channel in the hub's main process: wages, editing, uploading, booking, posts. The rules are in kanal.js.
// Everything is in rl.kanal and rl.team. Money is only touched after the entry has been changed, so nothing is ever booked twice.
// "letztes" is the last event: a text key with raw values (m money, n number, date), the window translates it.

function erstelle({ R, K, LEUTE, post, satz, log }) {
  const name = (r, stufe) => LEUTE[r][stufe].n;
  const konto = (state) => (state.wallet ? state.wallet.balance : 0);
  const geldDazu = (state, n) => { if (state.wallet) state.wallet.balance += n; };
  const versuch = (was, f) => { try { return f(); } catch (e) { log(`Channel, ${was}: ${e.stack}`); return false; } };
  const merke = (rl, tag, text, werte = {}) => { rl.kanal.letztes = { tag, text, werte }; };

  // Only adds what is missing.
  function anlegen(state, rl) {
    const tag = state.currentDate;
    rl.kanal ??= { abos: 0, videos: [], stapel: [], naechste: 1, benutzt: [], showBis: null, erster: true, summe: { videos: 0, auf: 0 }, einnahmen: { monat: K.monat(tag), geld: 0 }, letztes: null };
    rl.team ??= { heute: tag, monat: K.monat(tag), leute: Object.fromEntries(K.ROLLEN.map((r) => [r, null])), ton: 'respekt', ziel: { event: null, clubs: [] }, pause: false, post: null };
  }

  // ---- Wages ----
  // On the first day of a new month, and on every day of a break: pays everybody or nobody. true: the team has just started a break
  function zahltag(state, rl, tag) {
    const { team } = rl;
    if (K.monat(tag) <= team.monat && !team.pause) return false;
    team.monat = K.monat(tag);
    const summe = K.gehaelter(state, rl);
    if (konto(state) >= summe) {
      team.pause = false;
      if (!summe) return false;
      geldDazu(state, -summe);
      merke(rl, tag, '{m} in wages went out on {date}.', { m: summe, date: tag });
      return false;
    }
    if (team.pause) return false;
    team.pause = true;
    merke(rl, tag, 'There was not enough money for the wages on {date}. Your team takes a break.', { date: tag });
    post(state, satz('Your team takes a break'), satz('The wages are {m} a month, and you do not have that much. Nothing was paid. As soon as you can pay one month, everybody continues.', { m: summe }));
    return true;
  }

  // ---- One day ----
  // true: the player should have a look
  function tag(state, rl, heute) {
    const { team } = rl;
    // Each day once. After a gap the days before do not count.
    if (heute <= team.heute) return false;
    team.heute = heute;
    let neu = false;
    const schritt = (was, f) => { if (versuch(was, f)) neu = true; };
    schritt('payday', () => zahltag(state, rl, heute));
    return neu;
  }

  // ---- Special cases ----
  // The hub jumps to the preseason. The payday of a month in between comes on the next day, when the hub has booked its own income.
  function sprung(state, rl) {
    rl.team.heute = state.currentDate;
  }
  // The add-on was gone for more than a month: nothing is paid for that time.
  function luecke(state, rl) {
    if (R.tageBis(rl.team.heute, state.currentDate) <= 31) return;
    Object.assign(rl.team, { heute: R.plusTage(state.currentDate, -1), monat: K.monat(state.currentDate) });
  }

  // ---- What the player does. true, false (not possible anymore) or the reason ----
  const aktionen = {
    'k-nimm'(state, rl, { rolle, stufe }) {
      const { team } = rl, heute = state.currentDate;
      if (!K.ROLLEN.includes(rolle) || ![0, 1, 2].includes(stufe) || team.leute[rolle] === stufe || !K.frei(state, stufe)) return false;
      // Only if a day has not been caught up yet. Otherwise the new one would be paid twice for this month.
      zahltag(state, rl, heute);
      if (team.pause) return false;
      const preis = K.restlohn(state, rolle, stufe, heute);
      if (konto(state) < preis) return 'You do not have enough money for that.';
      team.leute[rolle] = stufe;
      geldDazu(state, -preis);
      merke(rl, heute, '{name} is on your team now. You paid {m} for the rest of the month.', { name: name(rolle, stufe), m: preis });
      return true;
    },
    'k-weg'(state, rl, { rolle }) {
      const { team } = rl, heute = state.currentDate;
      if (!K.ROLLEN.includes(rolle) || team.leute[rolle] == null) return false;
      merke(rl, heute, '{name} is no longer on your team. There are no more wages to pay.', { name: name(rolle, team.leute[rolle]) });
      team.leute[rolle] = null;
      if (team.pause) zahltag(state, rl, heute);
      return true;
    },
    'k-ton'(state, rl, { ton }) {
      if (!['respekt', 'frech'].includes(ton)) return false;
      rl.team.ton = ton;
      return true;
    },
  };

  return { anlegen, tag, sprung, luecke, aktionen };
}

module.exports = { erstelle };
