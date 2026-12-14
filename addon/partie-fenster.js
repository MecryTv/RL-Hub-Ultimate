({ regeln: R, spielerkarte, nurKarte }) => {
  // Where players meet, both sides carry their names and their photos, with the club in a band below. Runs in the hub's window and, as "nurKarte",
  // in the invisible one that draws the cards between two games of a series.
  if (window.__rlhuPartie) return;
  const fehlt = ['sideOf', 'teamById', 'mySideTeam', 'crest', 'logoSrc'].filter((name) => typeof window[name] !== 'function');
  if (fehlt.length) { console.error(`[RL Hub Ultimate] Player cards are off, missing: ${fehlt.join()}`); return; }
  window.__rlhuPartie = true;
  const huelle = (name, f) => { const alt = window[name]; window[name] = function (...a) { return f((...b) => alt.apply(this, b.length ? b : a), ...a); }; };
  const C = () => S.career;

  function person(id) {
    const p = R.spieler(C(), id) || { name: '?' }, eigenes = id === C().userPlayerId && S.social && S.social.profile && S.social.profile.avatar, foto = !eigenes && typeof window.photoOf === 'function' && window.photoOf(id);
    return { name: p.name, foto: eigenes || (foto ? foto.src || `players/${encodeURIComponent(foto.file)}` : null), x: foto ? foto.x : 50, y: foto ? foto.y : 50 };
  }
  // The hub always asks first which side of a match I am (sideOf) and right after that for the other club (teamById). My own side comes from mySideTeam.
  let gefragt = null;
  function umbenannt(team, fx) {
    const neu = team && R.seitenName(C(), fx, team.id);
    if (!neu) return team;
    const ids = fx.lineups[team.id], clubs = [...new Set(ids.map((id) => (R.spieler(C(), id) || {}).teamId))].map((id) => R.club(C(), id)).filter(Boolean);
    // The short name stays the one of the club, the hub uses it for its kit.
    return { ...team, name: neu.name, rlhuKarte: {
      leute: ids.map(person), farbe: team.colorHex || (team.colors || [])[0],
      clubs: clubs.map((c) => ({ name: c.name, kurz: c.abbrev, logo: c.logo && window.logoSrc(c.logo), dunkel: typeof window.crestIsDark === 'function' && !!window.crestIsDark(c), teil: (S.logoCrops || {})[c.logo] })),
    } };
  }
  huelle('sideOf', (alt, fx) => { gefragt = fx || null; return alt(); });
  huelle('teamById', (alt, id) => {
    const fx = gefragt;
    gefragt = null; // only for the very next question
    if (id && id.fx) return umbenannt(alt(id.club), id.fx);
    return fx && id !== C().userTeamId && [fx.homeId, fx.awayId].includes(id) ? umbenannt(alt(), fx) : alt();
  });
  huelle('mySideTeam', (alt, fx) => { const team = umbenannt(alt(), fx); gefragt = fx || null; return team; });
  // These only search through the matches.
  for (const name of ['nextUserFixture', 'nextFixture', 'matchToday']) if (typeof window[name] === 'function') huelle(name, (alt) => { const r = alt(); gefragt = null; return r; });
  // The list of "Sim to this date" only keeps the club.
  if (typeof window.simResult === 'function') huelle('simResult', (alt, fx) => { const r = alt(); return r && R.seitenName(C(), fx, r.oppId) ? { ...r, oppId: { club: r.oppId, fx } } : r; });

  // The card instead of the logo. The big places are between 60 and 170 pixels wide, below 120 only the short name of the club can be read.
  huelle('crest', (alt, team, groesse) => {
    if (!team || !team.rlhuKarte) return alt();
    const karte = (art, klasse) => spielerkarte(team.rlhuKarte, art).replace('<svg ', `<svg class="rlhu-k-${klasse}" style="display:block;width:100%;height:100%" `), gross = groesse === 'big';
    return `<div class="crest logo ${groesse || ''} rlhu-karte" title="${[team.name, ...team.rlhuKarte.clubs.map((c) => c.name)].join(', ').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}"${gross ? ' style="container-type:inline-size"' : ''}>${
      gross ? `<style>@container (min-width:120px){.rlhu-k-kurz{display:none!important}}@container (max-width:119.9px){.rlhu-k-lang{display:none!important}}</style>${karte('gross', 'lang')}${karte('tafel', 'kurz')}` : karte('klein', 'foto')}</div>`;
  });

  if (!nurKarte) return;
  huelle('compOf', (alt, fx) => { const name = R.partieArt(fx); return name ? { name, kind: 'duel' } : alt(); });
  // The page draws its card as soon as it has the career. If it was faster than we are, it has to do that again. Until then it is not ready.
  const el = document.documentElement, was = typeof window.cardParams === 'function' && window.cardParams();
  const unsere = was && typeof S !== 'undefined' && S && S.career && (S.career.fixtures || []).some((f) => f.id === was.fx && R.seitenName(S.career, f, f.homeId));
  if (!unsere || !el.classList.contains('card') || typeof window.bootCard !== 'function') return;
  const bereit = () => el.classList.remove('card-ready'), wache = new MutationObserver(() => { if (el.classList.contains('card-ready')) bereit(); });
  bereit();
  wache.observe(el, { attributes: true, attributeFilter: ['class'] });
  const fertig = () => { wache.disconnect(); el.classList.add('card-ready'); };
  Promise.resolve(window.bootCard(was)).then(fertig, fertig);
}
