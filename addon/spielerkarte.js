'use strict';
// The player card: a photo, and below it a band with the logo and the name of the club. It takes the place of the club's logo where players meet (showmatches, Mans).
// One SVG with everything in it: the game gets it as a file (spielerbilder.js), the hub's window as a part of the page (partie-fenster.js).
// art: 'gross' with the full name of the club, 'tafel' with its short name (the score board in the game is only about 117 pixels high), 'klein' only the photo.
const B = 304, H = 336, SCHRAEG = 20;
const BAND = { gross: { hoehe: 62, linie: 5, logo: [62, 38], schrift: 30, luft: 10 }, tafel: { hoehe: 92, linie: 8, logo: [84, 58], schrift: 60, luft: 12 } };

const esc = (x) => String(x ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const farbeOk = (x) => (/^#[0-9a-f]{6}$/i.test(x || '') ? x : '#3a4150');

// leute: [{ name, foto, x, y }] with the position of the face in percent, clubs: [{ name, kurz, logo, dunkel, teil }]. teil: the part of a wide logo that the hub shows. Pictures are addresses or data.
function spielerkarte({ leute, clubs, farbe }, art = 'gross') {
  const band = BAND[art], hoch = band ? H : B, F = hoch - (band ? band.hoehe : 0), ton = farbeOk(farbe);
  // Three faces are too narrow on the score board, there the captain is enough.
  const wer = leute.length > 2 && art !== 'gross' ? leute.slice(0, 1) : leute, n = wer.length;
  const bild = (p, i) => {
    const von = (B * i) / n - (i ? SCHRAEG : 0), bis = (B * (i + 1)) / n + (i < n - 1 ? SCHRAEG : 0), l = i ? `${2 * SCHRAEG}px` : '0', r = i < n - 1 ? `calc(100% - ${2 * SCHRAEG}px)` : '100%';
    return `<div style="position:absolute;top:0;left:${von}px;width:${bis - von}px;height:${F}px;clip-path:polygon(${l} 0,100% 0,${r} 100%,0 100%);background:linear-gradient(135deg,${ton},#0d0f12);display:flex;align-items:center;justify-content:center;color:#fff;font-size:${n > 1 ? 80 : 120}px">${
      p.foto ? `<img src="${esc(p.foto)}" alt="" style="width:100%;height:100%;max-width:none;max-height:none;object-fit:cover;object-position:${Number(p.x ?? 50)}% ${Number(p.y ?? 50)}%"/>` : esc([...String(p.name || '?')][0].toUpperCase())}</div>`;
  };
  const schnitte = Array.from({ length: n - 1 }, (_, i) => (B * (i + 1)) / n).map((x) => `<path d="M${x + SCHRAEG} 0L${x - SCHRAEG} ${F}" stroke="#fff" stroke-width="5"/>`).join('');
  const unten = () => {
    const eins = clubs.length === 1 && clubs[0], name = !eins ? '' : art === 'gross' || String(eins.name).length <= 6 ? eins.name : eins.kurz || eins.name, [breit, lh] = band.logo;
    const groesse = Math.min(band.schrift, (B - 40 - breit) / Math.max(1, String(name).length * 0.54));
    const weiss = (c) => (c.dunkel ? ';filter:brightness(0) invert(1)' : '');
    const logos = clubs.filter((c) => c.logo).map((c) => {
      const { x, y, w, h, iw, ih } = c.teil || {}, m = Math.min(breit / w, lh / h), px = (n) => `${(n * m).toFixed(1)}px`;
      if ([x, y, w, h, iw, ih].every(Number.isFinite) && w > 0 && h > 0) return `<div style="flex:none;position:relative;overflow:hidden;width:${px(w)};height:${px(h)}"><img src="${esc(c.logo)}" alt="" style="position:absolute;left:${px(-x)};top:${px(-y)};width:${px(iw)};height:${px(ih)};max-width:none;max-height:none${weiss(c)}"/></div>`;
      return `<img src="${esc(c.logo)}" alt="" style="flex:none;max-width:${breit}px;max-height:${lh}px;${/svg/.test(String(c.logo).slice(0, 200)) ? `height:${lh}px;` : ''}object-fit:contain${weiss(c)}"/>`;
    }).join('');
    return `<div style="position:absolute;left:0;right:0;bottom:0;height:${band.hoehe}px;box-sizing:border-box;border-top:${band.linie}px solid ${ton};background:#171b21;color:#f0f2f5;display:flex;align-items:center;justify-content:center;gap:${band.luft}px;font-size:${groesse.toFixed(1)}px;line-height:1;white-space:nowrap">${logos}${name ? `<span>${esc(name)}</span>` : ''}</div>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${B} ${hoch}" width="${B}" height="${hoch}"><foreignObject width="${B}" height="${hoch}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${B}px;height:${hoch}px;border-radius:10px;overflow:hidden;background:#171b21;font-family:Bahnschrift,'Segoe UI',sans-serif;font-weight:700;font-style:normal;letter-spacing:normal;text-transform:none;text-align:center">${
    wer.map(bild).join('')}${schnitte ? `<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;left:0;top:0" width="${B}" height="${F}">${schnitte}</svg>` : ''}${band ? unten() : ''}</div></foreignObject></svg>`;
}

module.exports = { spielerkarte };
