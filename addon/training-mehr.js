'use strict';
// The training's special matches (W-0025 to W-0028): the rival, the cup, the session, the weekly exam, the earlier self and
// the handicap match. Pure rules without require, so the hub window can load them too; A is training-auswertung.js.
// d is the training's store. The parts kept here: d.rivale, d.cup, d.pokale, d.einheit.
module.exports = (A) => {
  const ARTEN = ['rivale', 'cup', 'einheit', 'pruefung', 'frueher', 'handicap'];
  const ohneRang = (art) => art === 'pruefung' || art === 'frueher';
  const vorgabe = (art) => ({ bestOf: art === 'cup' ? 3 : 1, matchLength: art === 'pruefung' ? 'TenMinutes' : 'FiveMinutes', boost: 'NormalBoost' });

  // ---- The rival. Invented names, none of them a real pro; the first training day picks one, so it never changes. ----
  const NAMEN = ['Vexar', 'Ravok', 'Kaltor', 'Drexx', 'Nerro', 'Morvan'], PAUSE = 3;
  function rivale(d) {
    const tag = Object.keys(d.tage || {}).sort()[0] || '';
    return { siege: 0, niederlagen: 0, serie: 0, ...d.rivale, name: NAMEN[[...tag].reduce((n, c) => n + c.charCodeAt(0), 0) % NAMEN.length] };
  }
  // Matches until he is back: three others after each duel.
  function rivaleNoch(d) {
    const i = A.gespielt(d).findIndex((e) => e.art === 'rivale');
    return i < 0 ? 0 : Math.max(0, PAUSE - i);
  }

  // ---- The cup: runden[0] are the eight teams, every next round the winners in the same order. The player is always first. ----
  const TEAMS = ['kegel', 'boost', 'nacht', 'verlaengerung', 'latte', 'mitte'], CUP = [-0.5, 0.2, 0.8], RIVALE_SIEGT = 0.65;
  function mischen(liste, zufall) {
    const rest = [...liste], raus = [];
    while (rest.length) raus.push(rest.splice(Math.floor(zufall() * rest.length), 1)[0]);
    return raus;
  }
  function cupNeu(k, zufall = Math.random) {
    const andere = mischen(TEAMS, zufall);
    return { format: k, runden: [['ich', ...andere.slice(0, 3), ...mischen([...andere.slice(3), 'rivale'], zufall)]], ergebnisse: [], fertig: false, sieg: false };
  }
  const cupRunde = (cup) => cup.runden.length - 1;
  const cupGegner = (cup) => cup.runden.at(-1)[1];
  // Ends the round with the player's match; the others are drawn. After a loss the rest of the cup is drawn too.
  function cupWeiter(cup, sieg, partien = sieg ? [2, 0] : [0, 2], zufall = Math.random) {
    do {
      const r = cup.runden.at(-1), erg = [], weiter = [];
      for (let i = 0; i < r.length; i += 2) {
        const [a, b] = [r[i], r[i + 1]], meins = a === 'ich';
        const gewinnt = meins ? sieg : zufall() < (a === 'rivale' ? RIVALE_SIEGT : b === 'rivale' ? 1 - RIVALE_SIEGT : 0.5);
        const knapp = meins ? 0 : zufall() < 0.5 ? 1 : 0;
        erg.push(meins ? partien : gewinnt ? [2, knapp] : [knapp, 2]);
        weiter.push(gewinnt ? a : b);
      }
      cup.ergebnisse.push(erg);
      cup.runden.push(weiter);
    } while (!sieg && cup.runden.at(-1).length > 1);
    cup.fertig = cup.runden.at(-1).length === 1;
    cup.sieg = cup.fertig && sieg;
  }

  // ---- The session: warm-up, two matches with a focus, closing match. ----
  const EINHEIT = [{ art: 'aufwaermen', plus: -1 }, { art: 'schwerpunkt', plus: 0.3 }, { art: 'schwerpunkt', plus: 0.3 }, { art: 'abschluss', plus: 0.6 }];
  const ich = (e, k) => A.summe(e)[k] || 0;
  const ZIEL = {
    abwehr: { text: 'Concede {n} goals at most', n: () => 2, erreicht: (e, n) => e.tore[1] <= n },
    abschluss: { text: 'Score {n} goals yourself', n: (k) => (k === '1v1' ? 3 : 2), erreicht: (e, n) => ich(e, 'goals') >= n },
    zusammenspiel: { text: 'Give {n} assists', n: () => 2, erreicht: (e, n) => ich(e, 'assists') >= n },
  };
  const schwerpunkte = (k) => (k === '1v1' ? ['abwehr', 'abschluss'] : ['abwehr', 'abschluss', 'zusammenspiel']);
  function einheitZiel(schwerpunkt, k) {
    const z = ZIEL[schwerpunkt], n = z.n(k);
    return { text: z.text, n, erreicht: (e) => z.erreicht(e, n) };
  }
  const einheitNeu = (k, schwerpunkt) => (schwerpunkte(k).includes(schwerpunkt) ? { format: k, schwerpunkt, spiele: [], fertig: false } : null);

  // ---- Weekly exam and handicap, both from the match list ----
  const pruefung = (d, jetzt) => { const ab = A.montag(jetzt).getTime(); return A.gespielt(d).find((e) => e.art === 'pruefung' && Date.parse(e.zeit) >= ab) || null; };
  const geschafft = (e) => e.tore[0] - e.tore[1] >= 2;
  const handicap = (d) => { const alle = A.gespielt(d).filter((e) => e.art === 'handicap'); return { n: alle.length, m: alle.filter(geschafft).length }; };

  // Whether a match of this kind can be played now in a format.
  function geht(d, k, art, jetzt) {
    const f = d.formate[k], laeuft = (x) => !!x && !x.fertig && x.format === k;
    if (!f || f.tests !== 0) return false;
    if (art === 'rivale') return rivaleNoch(d) === 0;
    if (art === 'cup') return laeuft(d.cup);
    if (art === 'einheit') return laeuft(d.einheit);
    if (art === 'pruefung') return !pruefung(d, jetzt);
    if (art === 'frueher') return Number.isFinite((A.frueher(d, k, jetzt) || {}).s);
    return art === 'handicap';
  }

  // The opponents' strength in steps; the caller keeps it inside the ladder.
  function stufe(d, k, art, jetzt) {
    const { s } = d.formate[k];
    if (art === 'rivale') return s + 0.3 + 0.3 * Math.min(3, Math.max(-1, rivale(d).serie));
    if (art === 'cup') return s + CUP[cupRunde(d.cup)];
    if (art === 'einheit') return s + EINHEIT[d.einheit.spiele.length].plus;
    if (art === 'pruefung') return s + 3;
    if (art === 'frueher') return A.frueher(d, k, jetzt).s;
    return s - 1;
  }

  // What a booked match changes besides the rank. e: its entry, partien: games won and lost in the series.
  function nachMatch(d, e, { partien, zufall } = {}) {
    if (e.art === 'rivale') {
      const { siege, niederlagen, serie } = rivale(d);
      d.rivale = e.sieg ? { siege: siege + 1, niederlagen, serie: Math.max(0, serie) + 1 } : { siege, niederlagen: niederlagen + 1, serie: Math.min(0, serie) - 1 };
    } else if (e.art === 'cup' && d.cup && !d.cup.fertig) {
      cupWeiter(d.cup, e.sieg, partien, zufall);
      if (d.cup.sieg) d.pokale = [{ zeit: e.zeit, format: e.format }, ...(d.pokale || [])];
    } else if (e.art === 'einheit' && d.einheit && !d.einheit.fertig) {
      const x = d.einheit, mitZiel = EINHEIT[x.spiele.length].art === 'schwerpunkt';
      x.spiele.push({ tore: e.tore, sieg: e.sieg, vorher: e.vorher, nachher: e.nachher, tor: ich(e, 'goals'), paraden: ich(e, 'saves'), ...(mitZiel && { ziel: einheitZiel(x.schwerpunkt, e.format).erreicht(e) }) });
      x.fertig = x.spiele.length === EINHEIT.length;
      const tag = (d.tage || {})[A.tag(new Date(e.zeit))];
      if (x.fertig && tag) tag.e = (tag.e || 0) + 1;
    }
  }

  return { ARTEN, ohneRang, vorgabe, rivale, rivaleNoch, cupNeu, cupRunde, cupGegner, EINHEIT, schwerpunkte, einheitZiel, einheitNeu, pruefung, geschafft, handicap, geht, stufe, nachMatch };
};
