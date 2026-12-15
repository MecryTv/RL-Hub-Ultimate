({ presse: P, bausteine }) => {
  // The press conference as a window over the hub (W-0014). Shows itself while one is open in the career (rl.presse.offen),
  // every answer goes to ultimate.js. Names only enter through textContent.
  if (window.__rlhuPresse || typeof window.render !== 'function') return;
  window.__rlhuPresse = true;
  const { VOR, t, zahl, h, svg } = bausteine;
  const C = () => S.career, offen = () => { const rl = C() && C().rlhu; return rl && rl.presse && rl.presse.offen; };
  const spieler = (id) => ((C() && C().players) || []).find((p) => p.id === id) || { name: '?' };
  const MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
  const ANLASS = { sieg: 'after the win', niederlage: 'after the defeat', rivale_sieg: 'after the win against your rival', rivale_niederlage: 'after the defeat against your rival', duo: 'after the 2v2 win' };
  const ART = { bescheiden: 'Humble', selbst: 'Confident', frech: 'Cheeky' };

  let fenster = null, laeuft = false, gezeigt = null;
  const zu = () => { if (fenster) { const f = fenster; fenster = null; f.remove(); } };
  async function tu(aktion) {
    if (laeuft) return;
    laeuft = true;
    let a;
    try { a = await window.hub.setDayNote({ day: 'rlhu', text: JSON.stringify(aktion) }); } catch (e) { a = { ok: false, error: String(e.message || e) }; }
    laeuft = false;
    if (a && a.ok && a.career) S = a; else if (!a || !a.ok) window.showToast((a && a.error) || '?', 'error');
    window.render();
  }

  function inhalt(o) {
    const i = o.antworten.length, [frage, antworten] = P.FRAGEN[o.anlass][i], k = o.kontext;
    const werte = { event: k.event || '', club: k.club || '', rival: k.rivale != null ? spieler(k.rivale).name : '', partner: k.partner != null ? spieler(k.partner).name : '', n: zahl(k.n || 0) };
    const zeichen = (n) => (n > 0 ? `+${zahl(n)}` : `−${zahl(-n)}`);
    const karten = P.ARTEN.map((art, j) => {
      const f = P.folgen(C(), art, k.rivale != null, k.partner != null);
      const chips = [
        [t('{n} followers', { n: `+${zahl(f.follower)}` }), 'gut'],
        f.rivalitaet && [t('Rivalry with {name} {n}', { name: werte.rival, n: zeichen(f.rivalitaet) }), f.rivalitaet > 0 ? 'heiss' : ''],
        f.vertrauen && [t('Trust of your coach {n}', { n: zeichen(f.vertrauen) }), f.vertrauen > 0 ? 'gut' : 'ab'],
        f.chemie && [t('Chemistry with {name} {n}', { name: werte.partner, n: zeichen(f.chemie) }), 'gut'],
      ].filter(Boolean);
      return h('button.pk-a', { onclick: () => tu({ art: 'presse', wahl: art }) }, h('b', null, t(ART[art])), h('p', null, `„${t(antworten[j], werte)}“`), h('span', null, chips.map(([text, klasse]) => h(`i${klasse ? `.${klasse}` : ''}`, null, text))));
    });
    const mic = svg(MIC, '0 0 24 24');
    mic.setAttribute('class', `${VOR}pk-mic`);
    return h('div.pk', null,
      h('div.pk-kopf', null, mic, h('div', null, h('small', null, `${t('Press conference')} · ${t(ANLASS[o.anlass])}`), h('h2', { dir: 'auto' }, k.rivale != null ? t('You against {name}', { name: werte.rival }) : [werte.event, werte.club].filter(Boolean).join(' · '))),
        h('span.pk-fort', { 'aria-label': t('Question {n} of {m}', { n: zahl(i + 1), m: zahl(3) }) }, [0, 1, 2].map((n) => h(`i${n <= i ? '.an' : ''}`)))),
      h('div.pk-frage', null, h('span', null, P.medium(`${o.seit}|${o.anlass}`, i)), h('p', null, `„${t(frage, werte)}“`)),
      h('div.pk-ant', null, karten),
      h('div.pk-fuss', null, h('p', null, t('What you say ends up in the news and in the posts of others.')), h('button.pk-weg', { onclick: () => tu({ art: 'presse-weg' }) }, t('Skip'))));
  }

  // Only while no match is running and in a player career; it waits otherwise.
  function zeige() {
    const o = offen();
    if (!o || C().pendingMatch != null || (typeof window.isPlayerMode === 'function' && !window.isPlayerMode())) { zu(); return; }
    const stand = `${o.seit}|${o.anlass}|${o.antworten.length}`;
    if (fenster && gezeigt === stand) return;
    // Built before the dialog opens: a fault leaves no empty window without its Skip button.
    const teile = inhalt(o);
    gezeigt = stand;
    if (!fenster) {
      fenster = h('dialog.pk-dlg', { dir: window.I18N.dir(), 'aria-label': t('Press conference') });
      fenster.addEventListener('cancel', (e) => e.preventDefault());
      document.body.append(fenster);
      fenster.showModal();
    }
    fenster.replaceChildren(teile);
  }
  const { render } = window;
  window.render = function (...a) {
    const r = render.apply(this, a);
    try { zeige(); } catch (e) { console.error('[RL Hub Ultimate] Press conference', e); }
    return r;
  };
}
