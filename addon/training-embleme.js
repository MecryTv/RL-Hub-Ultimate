'use strict';
// Emblems of the eight training ranks (W-0023), the squad path from Rookie to Icon, drawn for RL Hub Ultimate: a club crest in
// the rank's colour round a dark field with the rank's symbol, the stage as three sleeve chevrons below. Playmaker and up get
// a white rim, Captain and up wings, Pro a star on top, Icon rays. No require, so the hub window can load it too.

const D = '#15181c';
const stern = (cx, cy, R, r = R * 0.42) => `M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; return `${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}`; }).join(' L')} Z`;
const LINIE = 'fill="none" stroke="url(#SYM)" stroke-linecap="round" stroke-linejoin="round"';

// The symbol of each rank in a 100 x 100 box round 50,50. "url(#SYM)" is the symbol's gradient, filled in per emblem.
const SYMBOL = [
  // Rookie: a training cone
  `<path d="M44 16 L56 16 L74 72 L26 72 Z"/><rect x="14" y="72" width="72" height="12" rx="3"/><path d="M39 34 L61 34 L65 47 L35 47 Z" fill="${D}" opacity=".6"/>`,
  // Trainee: a whistle
  `<circle cx="40" cy="60" r="25"/><path d="M40 35 L90 35 L90 52 L62 52 Z"/><circle cx="40" cy="60" r="9" fill="${D}"/><path d="M26 18 L32 27 M42 12 L43 24 M58 16 L53 26" ${LINIE} stroke-width="5"/>`,
  // Talent: a rising star
  `<path d="${stern(50, 38, 30)}"/><path d="M28 80 L50 62 L72 80 L72 92 L50 74 L28 92 Z" opacity=".8"/>`,
  // Starter: a jersey with the number one
  `<path d="M34 14 L44 14 C46 23 54 23 56 14 L66 14 L90 30 L81 47 L70 40 L70 88 L30 88 L30 40 L19 47 L10 30 Z"/><path d="M46 52 L54 47 L54 78 L47 78 L47 57 Z" fill="${D}"/>`,
  // Playmaker: a tactics board, a circle, a cross and the run between them
  `<circle cx="24" cy="72" r="12" ${LINIE} stroke-width="8"/><path d="M62 60 L84 84 M84 60 L62 84" ${LINIE} stroke-width="8"/><path d="M26 50 C30 18 66 16 72 40" ${LINIE} stroke-width="7" stroke-dasharray="1 13"/><path d="M60 36 L74 52 L84 32 Z"/>`,
  // Captain: the armband with a C
  `<path d="M10 34 L90 26 L90 70 L10 78 Z"/><path d="M60 40 A14 14 0 1 0 60 62" fill="none" stroke="${D}" stroke-width="8" stroke-linecap="round"/>`,
  // Pro: a medal on its ribbon
  `<path d="M28 6 L46 6 L57 38 L44 44 Z"/><path d="M72 6 L54 6 L43 38 L56 44 Z" opacity=".75"/><circle cx="50" cy="64" r="27"/><path d="${stern(50, 64, 16)}" fill="${D}"/>`,
  // Icon: a crown
  '<path d="M12 36 L32 54 L50 22 L68 54 L88 36 L79 76 L21 76 Z"/><rect x="21" y="80" width="58" height="10" rx="2"/><circle cx="12" cy="31" r="6.5"/><circle cx="50" cy="16" r="6.5"/><circle cx="88" cy="31" r="6.5"/>',
];
const SCHILD = 'M50 1 L91 11 L91 52 C91 76 71 91 50 99 C29 91 9 76 9 52 L9 11 Z';
const CHEVRON = (i) => `M${33 + i * 12.5} 112 l5 -6 l5 6 l0 5 l-5 -6 l-5 6 z`;

let nr = 0; // every emblem gets its own gradient ids, so many on one page do not mix

function emblem(t, s, [hell, dunkel], groesse = 64) {
  const id = `rlhu-e${nr++}`, rand = `url(#${id}r)`;
  const strahlen = t === 7 ? `<g data-teil="strahlen" fill="${rand}">${Array.from({ length: 12 }, (_, i) => `<path d="M50 -9 L53.5 6 L46.5 6 Z" transform="rotate(${i * 30} 50 48)"/>`).join('')}</g>` : '';
  const fluegel = t >= 5 ? `<g data-teil="fluegel" fill="${rand}"><path d="M12 44 L-4 30 L2 54 L-5 70 L15 64 Z"/><path d="M88 44 L104 30 L98 54 L105 70 L85 64 Z"/></g>` : '';
  const stufen = t === 7 ? '' : [0, 1, 2].map((i) => `<path data-teil="stufe" d="${CHEVRON(i)}" ${i <= s ? `fill="${rand}"` : 'fill="#8b94a1" opacity=".45"'}/>`).join('');
  return `<svg class="emb" viewBox="-8 -10 116 130" width="${groesse}" height="${Math.round(groesse * 1.12)}" aria-hidden="true">`
    + `<defs><linearGradient id="${id}r" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${hell}"/><stop offset="1" stop-color="${dunkel}"/></linearGradient>`
    + `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="${hell}"/></linearGradient>`
    + `<radialGradient id="${id}d" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#2f3540"/><stop offset="1" stop-color="#101215"/></radialGradient></defs>`
    + strahlen + fluegel
    + `<path d="${SCHILD}" fill="${rand}"/><path d="M50 1 L91 11 L91 20 L50 10 L9 20 L9 11 Z" fill="#fff" opacity=".3"/>`
    + `<path d="M50 11 L82 19 L82 52 C82 70 66 82 50 89 C34 82 18 70 18 52 L18 19 Z" fill="url(#${id}d)"/>`
    + (t >= 4 ? '<path data-teil="rand" d="M50 6 L86.5 15 L86.5 52 C86.5 73 68 87 50 94 C32 87 13.5 73 13.5 52 L13.5 15 Z" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6"/>' : '')
    + (t === 6 ? `<path data-teil="stern" d="${stern(50, 3, 9)}" fill="#fff"/>` : '')
    + `<g fill="url(#${id}s)" transform="translate(50 49) scale(0.5) translate(-50 -50)">${SYMBOL[t].replaceAll('url(#SYM)', `url(#${id}s)`)}</g>`
    + stufen + '</svg>';
}

// Not placed yet: the shield as a dashed outline with a question mark, in the text colour.
function offen(groesse = 64) {
  return `<svg class="emb rlhu-offen" viewBox="-8 -10 116 130" width="${groesse}" height="${Math.round(groesse * 1.12)}" aria-hidden="true">`
    + '<path d="M50 3 L89 12.5 L89 52 C89 75 70 89 50 97 C30 89 11 75 11 52 L11 12.5 Z" fill="none" stroke="currentColor" stroke-width="3.5" stroke-dasharray="7 6"/>'
    + '<g data-teil="frage"><path d="M39 38 C39 24 61 24 61 38 C61 48 50 48 50 60" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="73" r="4.6" fill="currentColor"/></g>'
    + [0, 1, 2].map((i) => `<path d="${CHEVRON(i)}" fill="currentColor" opacity=".5"/>`).join('') + '</svg>';
}

module.exports = { emblem, offen };
