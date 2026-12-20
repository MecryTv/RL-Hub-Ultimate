'use strict';
// Emblems of the eight training ranks (W-0023), drawn for RL Hub Ultimate: a cut hexagon in the rank's colour round a dark disc
// with the rank's symbol, the stage as three diamonds below. Comet and up get a second rim, Nova and up wings, Quasar a crown.
// No require, so the hub window can load it too.

// The symbol of each rank in a 100 x 100 box round 50,50. "url(#SYM)" is the symbol's gradient, filled in per emblem.
const SYMBOL = [
  // Spark: a four-pointed star with two small ones
  '<path d="M50 20 L57 43 L80 50 L57 57 L50 80 L43 57 L20 50 L43 43 Z"/><path d="M73 22 L75.5 28.5 L82 31 L75.5 33.5 L73 40 L70.5 33.5 L64 31 L70.5 28.5 Z"/><path d="M28 66 L30 71 L35 73 L30 75 L28 80 L26 75 L21 73 L26 71 Z"/>',
  // Flame
  '<path d="M51 16 C62 30 74 40 71 58 C69 72 60 82 50 82 C39 82 29 73 30 59 C31 47 40 42 42 30 C47 37 49 43 51 49 C56 40 57 29 51 16 Z"/><path d="M50 52 C56 58 61 63 59 71 C58 77 54 80 50 80 C45 80 41 76 42 70 C43 64 48 61 50 52 Z" fill="#15181c" opacity=".55"/>',
  // Rocket, pointing up
  '<path d="M50 14 C61 25 64 40 62 60 L38 60 C36 40 39 25 50 14 Z"/><path d="M38 50 L27 64 L27 72 L38 64 Z"/><path d="M62 50 L73 64 L73 72 L62 64 Z"/><circle cx="50" cy="38" r="6.5" fill="#15181c"/><path d="M42 63 L58 63 L54 76 L50 86 L46 76 Z" opacity=".75"/>',
  // Orbit: a planet with a ring and a moon
  '<circle cx="50" cy="50" r="17"/><ellipse cx="50" cy="50" rx="34" ry="11" transform="rotate(-24 50 50)" fill="none" stroke-width="6" stroke="url(#SYM)"/><path d="M33 50 A17 17 0 0 0 67 50" fill="#15181c" opacity=".25"/><circle cx="78" cy="31" r="4"/>',
  // Comet: a bright head with a wide tail
  '<path d="M53.4 25.4 L12 88 L74.6 46.6 Z" opacity=".85"/><path d="M58 34 L24 84 L66 44 Z" fill="#15181c" opacity=".3"/><circle cx="64" cy="36" r="16"/><circle cx="59" cy="31" r="5" fill="#fff"/>',
  // Nova: an eight-pointed burst
  '<path d="M50 12 L56 38 L77 23 L62 44 L88 50 L62 56 L77 77 L56 62 L50 88 L44 62 L23 77 L38 56 L12 50 L38 44 L23 23 L44 38 Z"/><circle cx="50" cy="50" r="9" fill="#fff"/>',
  // Pulsar: a core with two beams and rings
  '<path d="M50 8 L55 42 L50 50 L45 42 Z"/><path d="M50 92 L45 58 L50 50 L55 58 Z"/><circle cx="50" cy="50" r="11"/><circle cx="50" cy="50" r="22" fill="none" stroke-width="4" stroke="url(#SYM)" opacity=".8"/><circle cx="50" cy="50" r="31" fill="none" stroke-width="2.5" stroke="url(#SYM)" opacity=".5"/>',
  // Quasar: a spiral galaxy round a bright core
  '<g fill="none" stroke="url(#SYM)" stroke-linecap="round"><path d="M50 50 C50 30 70 20 86 30" stroke-width="10"/><path d="M50 50 C50 70 30 80 14 70" stroke-width="10"/><path d="M50 50 C66 52 78 66 74 82" stroke-width="6" opacity=".8"/><path d="M50 50 C34 48 22 34 26 18" stroke-width="6" opacity=".8"/></g><circle cx="50" cy="50" r="13" fill="#fff"/>',
];

let nr = 0; // every emblem gets its own gradient ids, so many on one page do not mix

function emblem(t, s, [hell, dunkel], groesse = 64) {
  const id = `rlhu-e${nr++}`, rand = `url(#${id}r)`;
  const fluegel = t >= 5 ? `<g data-teil="fluegel" fill="${rand}"><path d="M14 48 L-2 36 L4 58 L-4 72 L16 66 Z"/><path d="M86 48 L102 36 L96 58 L104 72 L84 66 Z"/></g>` : '';
  const krone = t === 7 ? `<g data-teil="krone" fill="${rand}">${Array.from({ length: 12 }, (_, i) => `<path d="M50 -6 L53 8 L47 8 Z" transform="rotate(${i * 30} 50 50)"/>`).join('')}</g>` : '';
  const stufen = t === 7 ? '' : [0, 1, 2].map((i) => `<path data-teil="stufe" d="M${35 + i * 13} 108 l6.5 -6.5 l6.5 6.5 l-6.5 6.5 z" fill="${i <= s ? rand : '#9aa1a9'}" opacity="${i <= s ? 1 : 0.45}"/>`).join('');
  return `<svg class="emb" viewBox="-6 -8 112 124" width="${groesse}" height="${Math.round(groesse * 1.16)}" aria-hidden="true">`
    + `<defs><linearGradient id="${id}r" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${hell}"/><stop offset="1" stop-color="${dunkel}"/></linearGradient>`
    + `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="${hell}"/></linearGradient>`
    + `<radialGradient id="${id}d" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#2b3038"/><stop offset="1" stop-color="#101215"/></radialGradient></defs>`
    + krone + fluegel
    + `<path d="M50 2 L90 22 L90 74 L50 96 L10 74 L10 22 Z" fill="${rand}"/><path d="M50 2 L90 22 L50 30 L10 22 Z" fill="#fff" opacity=".28"/>`
    + (t >= 4 ? '<path d="M50 9 L84 26 L84 70 L50 89 L16 70 L16 26 Z" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>' : '')
    + `<circle cx="50" cy="49" r="35" fill="url(#${id}d)"/>`
    + `<g fill="url(#${id}s)" transform="translate(50 49) scale(0.68) translate(-50 -50)">${SYMBOL[t].replaceAll('url(#SYM)', `url(#${id}s)`)}</g>`
    + stufen + '</svg>';
}

module.exports = { emblem };
