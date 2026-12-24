'use strict';
// The training's ranks, formats and its assessor (W-0023). Pure numbers without require, so the hub window can load it too.
// The assessor keeps per format an estimate s in steps (0 to 21.99) and an uncertainty u, and learns after every match.

// Each rank with its opponent team (name, short name) and the titles its bots show in the game, three per rank
// (English keys, translated in sprachen.json).
const RAENGE = [
  { k: 'rookie', name: 'Rookie', farbe: ['#d9dee4', '#7b8591'], team: 'Rookie Rollers', kurz: 'ROK', titel: ['Cone Dodger', 'Warmup Partner', 'First Lap'] },
  { k: 'trainee', name: 'Trainee', farbe: ['#ffa35c', '#b3521a'], team: 'Trainee Racers', kurz: 'TRN', titel: ['Drill Buddy', 'Bench Warmer', 'Extra Shift'] },
  { k: 'talent', name: 'Talent', farbe: ['#7be08a', '#1f8a3c'], team: 'Talent Factory', kurz: 'TAL', titel: ['Academy Talent', 'Rising Prospect', 'Scouting Tip'] },
  { k: 'starter', name: 'Starter', farbe: ['#5fe0d2', '#167a72'], team: 'Starter Squad', kurz: 'STR', titel: ['Sparring Partner', 'Lineup Regular', 'Rotation Player'] },
  { k: 'playmaker', name: 'Playmaker', farbe: ['#6fb0ff', '#1c47a8'], team: 'Playmaker Lab', kurz: 'PLM', titel: ['Drill Sergeant', 'Tactics Fox', 'Set Piece Expert'] },
  { k: 'captain', name: 'Captain', farbe: ['#c690ff', '#5420a8'], team: 'Captains Club', kurz: 'CPT', titel: ['Locker Room Boss', 'Training Leader', 'Assistant Coach'] },
  { k: 'pro', name: 'Professional', farbe: ['#ff6fb2', '#9c1258'], team: 'Pro Circuit', kurz: 'PRO', titel: ['Head Coach', 'Sparring Pro', 'Benchmark'] },
  { k: 'icon', name: 'Icon', farbe: ['#ffe28a', '#b07a08'], team: 'Icon Society', kurz: 'ICN', titel: ['Final Exam', 'Training Legend', 'The Last Drill'] },
];
// The teams of the training cup and the rival's (W-0025, W-0026). The rival's team carries his own name in a match.
const TEAMS = {
  kegel: { name: 'Cone Crushers', kurz: 'CCR', farbe: ['#ffb84d', '#a34a00'] }, boost: { name: 'Boost Bandits', kurz: 'BBA', farbe: ['#ffe14f', '#b98300'] },
  nacht: { name: 'Night Shift', kurz: 'NSH', farbe: ['#9aa5ff', '#2b2f8f'] }, verlaengerung: { name: 'Overtime Club', kurz: 'OTC', farbe: ['#4fd8ff', '#0b5f86'] },
  latte: { name: 'Crossbar Crew', kurz: 'CBC', farbe: ['#f2f5f8', '#66707e'] }, mitte: { name: 'Halfway Heroes', kurz: 'HWH', farbe: ['#ff9db0', '#a1284c'] },
  rivale: { name: 'Rival', kurz: 'RIV', farbe: ['#d4ff4a', '#4f7300'] },
};
const OBEN = 21.99; // Icon is a single step, the estimate never passes it
const TALENT_I = 6; // the start when the player does not know his rank

const FORMATE = [['1v1', 1, 1, '1v1'], ['2v2', 2, 2, '2v2'], ['3v3', 3, 3, '3v3'], ['1v2', 1, 2, '1v1'], ['1v3', 1, 3, '1v1'],
  ['2v3', 2, 3, '2v2'], ['2v1', 2, 1, '2v2'], ['3v1', 3, 1, '3v3'], ['3v2', 3, 2, '3v3']].map(([k, wir, sie, basis]) => ({ k, wir, sie, basis }));
const formatVon = (k) => FORMATE.find((f) => f.k === k);
const art = (k) => { const f = formatVon(k); return f.wir === f.sie ? 'gleich' : f.wir < f.sie ? 'unter' : 'ueber'; };

const klemmen = (s) => Math.min(OBEN, Math.max(0, s));
const vonRL = (rl, stufe) => (rl === 7 ? 21 : rl * 3 + stufe);
function rangVon(s) {
  const t = Math.min(7, Math.floor(s / 3));
  return { t, s: t === 7 ? 0 : Math.floor(s) % 3 };
}

// Even formats start at the real RL rank (or Talent I with three test matches), uneven ones from their even basis:
// two steps lower per extra opponent, two higher per extra team mate.
function start(k, { rl, stufe, basis } = {}) {
  const f = formatVon(k);
  if (f.wir !== f.sie) return { s: klemmen(basis.s + 2 * (f.wir - f.sie)), u: 2, tests: 0, testErg: [] };
  return rl == null ? { s: TALENT_I, u: 4, tests: 3, testErg: [] } : { s: vonRL(rl, stufe), u: 3, tests: 3, testErg: [] };
}

const chance = (s, b) => 1 / (1 + Math.exp((b - s) / 1.5));
// A clear win counts more than a narrow one; tordiff is own goals minus theirs over the whole series.
const wertung = (sieg, tordiff) => (sieg ? 0.75 + 0.25 * Math.min(1, tordiff / 3) : 0.25 - 0.25 * Math.min(1, Math.abs(tordiff) / 3));

function lernen(f, { b, sieg, tordiff }) {
  const s = klemmen(f.s + f.u * (wertung(sieg, tordiff) - chance(f.s, b)));
  let tests = f.tests, testErg = f.testErg || [];
  if (tests > 0) {
    testErg = [...testErg, sieg];
    tests -= 1;
    // Three test matches, up to five while every one of them ended the same way.
    if (tests === 0 && testErg.length < 5 && testErg.every((x) => x === testErg[0])) tests = 1;
  }
  return { ...f, s, u: Math.max(0.5, f.u * 0.7), tests, testErg, auf: Math.floor(s) > Math.floor(f.s), ab: Math.floor(s) < Math.floor(f.s) };
}

// Opponents a little above the estimate (about 45 % wins), exactly at it during test matches. Team mates play at s.
const gegner = (f) => (f.tests > 0 ? f.s : klemmen(f.s + 0.3));
// The hub's bot rating for a step, evenly from 30 (Rookie I) to 118 (Icon). A first calibration.
const rating = (step) => Math.round((30 + step * 88 / 21) * 10) / 10;
// What a one-goal win and a one-goal loss would change, in points.
function einsatz(f) {
  const p = chance(f.s, gegner(f));
  return { sieg: Math.round(100 * f.u * (0.83 - p)), niederlage: Math.round(100 * f.u * (0.17 - p)) };
}

module.exports = { RAENGE, TEAMS, klemmen, FORMATE, formatVon, art, vonRL, rangVon, start, chance, wertung, lernen, gegner, rating, einsatz };
