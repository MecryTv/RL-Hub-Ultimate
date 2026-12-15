({ regeln: R, bausteine, seiten: fremde = {} }) => {
  // The tab "Ultimate" in the hub's main window. Decides nothing itself: the rules are in regeln.js, every action goes to ultimate.js.
  // Wraps a few global functions of the hub page. S is the hub's current data, tab the open tab.
  if (window.__rlhuUltimate) return;
  const { VOR, t, ort, zahl, geld, reihe, h, einzeln, bild, ersatz, svg, gesicht, sprache } = bausteine;
  const noetig = ['render', 'topbarHtml', 'tabInnerHtml', 'compOf', 'previewPitchHtml', 'squadStartingIds', 'nextMatchCardHtml', 'matchPreviewHtml', 'nextUserFixture', 'previewFixture', 'isPlayerMode', 'showToast'];
  const fehlt = noetig.filter((name) => typeof window[name] !== 'function');
  if (fehlt.length) { console.error(`[RL Hub Ultimate] Ultimate tab is off, missing: ${fehlt.join()}`); return; }
  window.__rlhuUltimate = true;

  const TAB = 'ultimate';
  const ICON = {
    team: '<path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 20v-2a4 4 0 0 0-3-3.900M16 3.100a4 4 0 0 1 0 7.800"/>',
    lesen: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    kick: '<circle cx="12" cy="12" r="9"/><path d="m12 7 4.500 3.300-1.700 5.400H9.200l-1.700-5.400Z"/>', ich: '<path d="m4 16 6-6 4 4 6-7"/><path d="M15 7h5v5"/>',
    zu: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', ok: '<path d="m5 13 4 4L19 7"/>',
    ank: '<path d="M3 11v2a1 1 0 0 0 1 1h3l7 4V6L7 10H4a1 1 0 0 0-1 1Z"/><path d="M18 9a4 4 0 0 1 0 6"/>', stream: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    haus: '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>', halle: '<path d="M3 20V9l9-5 9 5v11M3 20h18M8 20v-7h8v7M8 16h8"/>', welt: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    krone: '<path d="M4 8l4 4 4-7 4 7 4-4-2 11H6z"/>', hoch: '<path d="M12 19V5M6 11l6-6 6 6"/>', runter: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    wort: '<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z"/>', clip: '<path d="M7 4v16l13-8Z"/>',
  };
  const icon = (name) => { const el = svg(ICON[name], '0 0 24 24'); el.setAttribute('class', `${VOR}ic`); return el; };

  // ---- What is selected in the tab ----
  let ansicht = 'a';
  try { ansicht = localStorage.getItem('rlhu-showmatch') === 'b' ? 'b' : 'a'; } catch { /* no storage, then always the planner */ }
  const z = { seite: 'scrims', tag: null, club: null, fokus: 'team', bo: 5, geg: null, sbo: 7, stag: null, partner: null, marke: null, absage: null, woche: null, ort: 1 };
  let laeuft = false, fehler = null, spiel = null;

  const C = () => S.career, rl = () => C().rlhu;
  const spieler = (id) => R.spieler(C(), id), club = (id) => R.club(C(), id) || { name: '?' };
  const datum = (tag, o = { weekday: 'short', day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(ort(), { ...o, timeZone: 'UTC' }).format(new Date(`${tag}T12:00Z`));
  // Short numbers and money the way the hub writes them, 449K and $6.5K.
  const kurz = (n) => (typeof fmtFollowers === 'function' ? fmtFollowers(n || 0) : zahl(n));
  const geldKurz = (n) => (typeof fmtMoney === 'function' ? fmtMoney(n || 0) : geld(n));
  const prozent = (n) => t('{n} %', { n: zahl(n) });
  const heute = () => C().currentDate;
  const namen = (ids) => ids.map((id) => (spieler(id) || { name: '?' }).name).join(' & ');
  const dran = (an) => ({ 'aria-pressed': an ? 'true' : 'false' });
  const offene = () => rl().plan.filter((e) => R.OFFEN.includes(e.st));
  // Frozen while a match is running, the hub refuses everything then anyway.
  const imMatch = () => C().pendingMatch != null;

  // Prepared by this version of ultimate.js, in this version of the hub?
  const fertig = (s) => !!(s.career && s.career.rlhu && s.career.rlhu.hub === s.version && s.career.rlhu.v === R.STAND);
  async function tu(aktion) {
    if (laeuft) return;
    laeuft = true;
    let a;
    try { a = await window.hub.setDayNote({ day: 'rlhu', text: JSON.stringify(aktion) }); } catch (e) { a = { ok: false, error: String(e.message || e) }; }
    laeuft = false;
    const start = aktion.art === 'start';
    // Without our part in the main process the hub itself answers, with ok but without our data.
    if (start && a && a.ok && !fertig(a)) a = { ok: false, error: t('This page could not be shown. The rest of the hub is not affected.') };
    if (a && a.ok) { S = a; fehler = null; } else { fehler = start ? (a && a.error) || '?' : null; if (!start) window.showToast((a && a.error) || '?', 'error'); }
    window.render();
    return a;
  }

  // ---- Small parts ----
  // Dark logos need a light plate and the other way round.
  function logo(id, klasse = 'lg') {
    const c = club(id), hell = (S.logoLums || {})[c.logo];
    const ohne = () => h(`span.${klasse}.ohne`, null, c.name.slice(0, 1).toUpperCase());
    if (!c.logo) return ohne();
    const img = bild(logoSrc(c.logo), 'lgi');
    return ersatz(img, h(`span.${klasse}${hell > 0.72 ? '.dunkel' : ''}`, null, img), ohne);
  }
  const foto = (id, klasse) => gesicht(id, (spieler(id) || {}).name, id === C().userPlayerId, klasse);
  const karte = (klasse, titel, rechts, ...inhalt) => h(`section.k${klasse ? '.' + klasse : ''}`, null, titel && h('h3', null, h('span', null, titel), rechts != null && h('small', null, rechts)), ...inhalt);
  const balken = (n, klasse = '', extra = 0) => h(`div.ba${klasse}`, null, h('i', { style: { width: `${n}%` } }), extra > 0 && h('u', { style: { 'inset-inline-start': `${n}%`, width: `${Math.min(extra, 100 - n)}%` } }));
  const wahl = (liste, jetzt, waehle, aus) => h('div.seg', null, liste.map(([wert, text]) => h('button', { ...dran(wert === jetzt), disabled: !!aus, onclick: () => { waehle(wert); zeichne(); } }, text)));
  const beschriftet = (text, ...inhalt) => [h('div.lb', null, text), ...inhalt];
  const paar = (a, b, klasse = '') => [h('span', null, a), h(`b${klasse}`, { dir: 'ltr' }, b)];
  const STAND = { waiting: ['Waiting', 'wart'], accepted: ['Accepted', 'gut'], declined: ['Declined', 'ab'], cancelled: ['Cancelled', 'ab'], played: ['Played', 'neu'] };
  const stand = (e) => h(`span.ch.${STAND[e.st][1]}`, null, e.st === 'played' && e.ergebnis ? `${e.ergebnis.wir}:${e.ergebnis.sie}` : t(STAND[e.st][0]));
  const gesperrt = () => R.sperre(C(), heute());
  const schloss = (was) => h('div.schloss', null, icon('zu'), h('b', null, t('{event} is on', { event: gesperrt().name })), h('p', null, t(was, { date: datum(R.freiAb(C(), heute())) })));
  const GRUND = { soon: 'Too soon, the answer takes a day.', late: 'Too far ahead.', locked: 'There is an RLCS tournament on that day.', taken: 'There is already something in the calendar on that day.', away: 'You are away that day.', evenings: 'There are not enough free evenings left in that week.', camp: 'You are at a bootcamp that week.', league: 'There is a league match on that day.' };

  // ---- Matches of ours that do not come from a date, for the pages Mans and League ----
  async function spielen(id) {
    if (typeof launchFixture === 'function') return launchFixture(id);
    await window.hub.playMatch(id);
    S = await window.hub.getState();
    window.render();
  }
  async function simulieren(id) {
    if (laeuft) return;
    laeuft = true;
    try { S = await window.hub.simMyMatch(id, { chain: false }); } finally { laeuft = false; }
    window.render();
  }
  // What changes by itself on a page (queue, picks, draw) and how a match ended, for screen readers. Stands outside of the hub's page, because only a
  // place that stays is read out. sage() is called while drawing, so the same text again says nothing new.
  const ansage = h('div.ansage', { role: 'status' });
  if (document.body) document.body.append(ansage);
  const sage = (...teile) => { const text = teile.filter(Boolean).join(' '); ansage.lang = sprache(); if (ansage.textContent !== text) ansage.textContent = text; };

  // Pages in files of their own. Each gets the tools of this tab and gives back titel, seite(), stand() for the head, aus() when it is left and partieName(fx).
  const seiten = Object.fromEntries(Object.entries(fremde).map(([k, [f, M]]) => [k, f({ R, M, ...bausteine, icon, foto, logo, karte, prozent, datum, C, rl, heute, spieler, club, tu, sage, frei: () => !laeuft && !imMatch(), zeichne: () => zeichne(), imMatch, spielen, simulieren, sichtbar: () => z.seite === k && unserTab() && !!wurzel() })]));
  const gehZu = (k) => { if (k !== z.seite) { sage(); if (seiten[z.seite]) seiten[z.seite].aus(); } z.seite = k; zeichne(); };

  // ---- Season bar ----
  function leiste() {
    const s = C(), ende = R.saisonEnde(s), start = [...(s.events || []).map((e) => e.startDate), heute()].sort()[0].slice(0, 8) + '01';
    const bis = R.plusTage(`${ende.slice(0, 8)}28`, 4).slice(0, 8) + '01', lang = R.tageBis(start, bis), x = (tag) => (R.tageBis(start, tag) / lang) * 100;
    const alle = R.turniere(s).filter((e) => e.bis >= start && e.von < bis);
    let frei = -9;
    const bloecke = alle.map((e) => {
      const name = { lcq: 'LCQ', worlds: 'Worlds' }[e.art] || e.name.replace(/^RLCS /, ''), mitte = x(e.von) + (x(R.plusTage(e.bis, 1)) - x(e.von)) / 2, breit = name.length * 0.3;
      const zeigen = e.bis >= heute() && e.von > heute() && mitte - breit > frei;
      if (zeigen) frei = mitte + breit;
      return h(`div.ev${e.bis < heute() ? '.alt' : ''}`, { title: `${e.name}, ${datum(e.von)}`, style: { 'inset-inline-start': `${x(e.von)}%`, width: `${x(R.plusTage(e.bis, 1)) - x(e.von)}%` } }, zeigen && h('em', null, name));
    });
    const monate = [];
    for (let m = start; m < bis; m = R.plusTage(`${m.slice(0, 8)}28`, 4).slice(0, 8) + '01') monate.push(h('span.mo', { style: { 'inset-inline-start': `${x(m)}%` } }, datum(m, { month: 'short' })));
    const zu = gesperrt(), naechstes = alle.find((e) => e.von > heute());
    const tabs = [['scrims', t('Scrims')], ['show', t('Showmatches')], ['camp', t('Bootcamp')], ...Object.entries(seiten).map(([k, s]) => [k, s.titel]), ...(window.__rlhuWiki ? [['wiki', t('Wiki')]] : [])].map(([k, text]) => h('button', { ...dran(z.seite === k), onclick: () => gehZu(k) }, text));
    let eigen = null;
    try { eigen = seiten[z.seite] && seiten[z.seite].stand(); } catch { /* the page itself reports it */ }
    if (z.seite === 'wiki') return h('section.k.sb', null, h('div.st', null, tabs), window.__rlhuWiki.kopf());
    return h('section.k.sb', null, h('div.st', null, tabs),
      eigen ? h(`div.lage${eigen.zu ? '.zu' : ''}`, null, h('b', null, h('span', null, eigen.titel)), h('span', null, eigen.text)) : h(`div.lage${zu ? '.zu' : ''}`, null, h('b', null, zu ? t('Locked: {event}', { event: zu.name }) : naechstes ? t('Free until {date}', { date: datum(R.plusTage(naechstes.von, -1)) }) : t('Free')),
        h('span', null, zu ? t('Free again from {date}', { date: datum(R.freiAb(C(), heute())) }) : naechstes ? t('Then: {event}', { event: naechstes.name }) : '')),
      h('div.sa', { 'aria-hidden': 'true' }, h('div.spur'), bloecke, monate, h('div.heute', { style: { 'inset-inline-start': `${x(heute())}%` } }, h('span', null, t('Today')))));
  }

  // ---- Scrims ----
  const gegnerBild = (e) => (e.art === 'show' ? foto(e.gegner[0], 'fk') : logo(e.gegner, 'ls'));
  const gegnerName = (e) => (e.art === 'show' ? namen(e.gegner) : club(e.gegner).name);
  const KAL = { waiting: ['asked', 'wart'], declined: ['declined', 'ab'], played: ['', 'neu'] };
  function kalender() {
    const s = C(), montag = R.montag(heute()), zellen = [], mans = rl().mans ? seiten.mans.kalender() : {};
    for (let i = 0; i < 7; i++) zellen.push(h('div.th', null, datum(R.plusTage(montag, i), { weekday: 'short' })));
    zellen.push(h('div.th', null, t('Evenings')));
    for (let w = 0; w < R.WOCHEN; w++) {
      const anfang = R.plusTage(montag, w * 7), imCamp = rl().camp && rl().camp.montag === anfang;
      for (let i = 0; i < 7; i++) {
        const tag = R.plusTage(anfang, i), zu = R.sperre(s, tag), vorbei = tag < heute();
        const nummer = h('span.d', null, tag.endsWith('-01') || (w === 0 && i === 0) ? datum(tag, { day: 'numeric', month: 'short' }) : zahl(+tag.slice(8)));
        const inhalt = rl().plan.filter((e) => e.tag === tag && e.st !== 'cancelled').map((e) => h(`span.ei${e.st === 'declined' ? '.blass' : ''}`, null, gegnerBild(e),
          h('span', null, gegnerName(e), h(`i.${(KAL[e.st] || ['', 'gut'])[1]}`, null, e.st === 'played' ? `${e.ergebnis.wir}:${e.ergebnis.sie}` : e.st === 'accepted' ? reihe(t(e.art === 'show' ? 'Showmatch' : 'Scrim'), t('Bo{n}', { n: e.bo })) : t(KAL[e.st][0])))));
        if (imCamp) inhalt.push(h('span.bc-hier', null, t('Bootcamp')));
        if (mans[tag]) inhalt.push(h('span.ei', { title: mans[tag].lang }, h('span', null, mans[tag].text)));
        if (((rl().liga || {}).belegt || []).includes(tag)) inhalt.push(h('span.ei', null, h('span', null, t('League'))));
        const klasse = `${tag === heute() ? '.heut' : ''}${vorbei ? '.weg' : ''}`;
        if (zu) zellen.push(h(`div.tag.rl${klasse}`, null, nummer, h('b', null, zu.name)));
        else if (tag < R.plusTage(heute(), 2)) zellen.push(h(`div.tag${klasse}`, null, nummer, inhalt));
        else zellen.push(h(`button.tag${tag === z.tag ? '.wahl' : ''}`, { 'aria-label': datum(tag), ...dran(tag === z.tag), onclick: () => { z.tag = tag; zeichne(); } }, nummer, inhalt));
      }
      const teile = rl().plan.filter((e) => [...R.OFFEN, 'played'].includes(e.st) && R.montag(e.tag) === anfang).flatMap((e) => Array(R.ABENDE[e.art]).fill(e.art)).concat(((rl().mans || {}).tage || []).filter((d) => R.montag(d) === anfang).map(() => 'scrim')), uebrig = imCamp ? 0 : R.abendeWoche(rl()) - teile.length;
      zellen.push(h('div.ab', null, h('span.pi', null, Array.from({ length: R.abendeWoche(rl()) }, (_, i) => h(`i${teile[i] ? '.' + teile[i] : ''}`))), uebrig > 0 ? t('{n} free', { n: zahl(uebrig) }) : t('full')));
    }
    return h('div.kal', null, zellen);
  }

  // The next kickoff strat the club has not learned yet, from the hub's own book.
  function naechsteStrat() {
    const buch = typeof kickBook === 'function' ? kickBook() : null;
    if (!buch || !buch.strats) return { unbekannt: true };
    const s = buch.strats.find((x) => !x.learned);
    return s ? { name: typeof kickStratName === 'function' ? kickStratName(s.id) : s.id, done: s.done, weeks: s.weeks } : null;
  }

  function scrimPlaner() {
    if (gesperrt()) return karte('plan', null, null, schloss('No scrims during the RLCS. You can plan again from {date}.'));
    const s = C(), clubs = R.scrimClubs(s), gruppe = new Set((R.gruppe(s) || { clubs: [] }).clubs);
    if (!clubs.length || !R.meinClub(s)) return karte('plan', t('Plan a scrim'), null, h('p.leer', null, t('There is no club in your region to play against.')));
    if (!clubs.includes(z.club)) z.club = clubs[0];
    const strat = naechsteStrat();
    if (z.fokus === 'kick' && !strat) z.fokus = 'team';
    const grund = R.planbar(s, rl(), z.tag, R.ABENDE.scrim) || (R.aufstellung(s, z.tag) ? null : 'lineup'), c = club(z.club), e = R.scrimErtrag(z.bo, z.fokus, true, rl());
    const fokus = [['team', 'Teamwork', t('Twice the chemistry')], ['lesen', 'Read opponent', t('Twice the knowledge')],
      ['kick', 'Kickoffs', !strat ? t('Your club knows every strat') : strat.unbekannt ? t('Learn the next strat') : t('{name}: {a} of {b} weeks', { name: strat.name, a: strat.done + 1, b: strat.weeks })], ['ich', 'Own game', t('Three times the XP')]];
    return karte('plan', t('Plan a scrim'), datum(z.tag),
      beschriftet(t('Opponent'), h('div.li', { 'data-rolle': 'clubs' }, clubs.map((id, i) => h('button.ze', { ...dran(id === z.club), onclick: () => { z.club = id; zeichne(); } }, logo(id),
        h('span', null, h('b', null, club(id).name), h('small', null, reihe(t('Strength {n}', { n: zahl(Math.round(R.staerke(s, id))) }), gruppe.has(id) && t('your group')))),
        h('span.r', null, h('b', null, prozent(R.scrimChance(s, rl(), id, z.tag))), h('small', null, i === 0 ? t('chance to accept') : t('chance'))))))),
      beschriftet(t('Focus'), h('div.fo', null, fokus.map(([k, name, text]) => h('button', { ...dran(z.fokus === k), disabled: k === 'kick' && !strat, onclick: () => { z.fokus = k; zeichne(); } }, icon(k), h('span', null, h('b', null, t(name)), h('small', null, text)))))),
      beschriftet(t('Length'), wahl([3, 5, 7].map((n) => [n, t('Best of {n}', { n })]), z.bo, (n) => { z.bo = n; })),
      h('div.er', null, paar(t('Team chemistry'), `+${e.abst}`, '.gut'), paar(t('What you know about {name}', { name: c.name }), `+${prozent(e.wir)}`, '.gut'), paar(t('What they know about you'), `+${prozent(e.sie)}`, '.ab'), paar(t('XP for you'), `+${e.xp}`, '.gut')),
      h('button.bt.haupt', { disabled: !!grund || imMatch(), onclick: () => tu({ art: 'scrim', club: z.club, tag: z.tag, bo: z.bo, fokus: z.fokus }) }, t('Ask for a scrim')),
      h('p.hi', null, grund ? t(GRUND[grund] || R.TEXT.weg.lineup) : t('{name} answers the next day.', { name: c.name })));
  }

  function anfragen() {
    const liste = rl().plan.filter((e) => e.art === 'scrim' && e.st !== 'cancelled').sort((a, b) => R.OFFEN.includes(b.st) - R.OFFEN.includes(a.st) || b.id - a.id).slice(0, 12);
    return karte('anf', t('Requests'), liste.length ? zahl(liste.filter((e) => R.OFFEN.includes(e.st)).length) : null, !liste.length ? h('p.leer', null, t('Pick a free day and an opponent on the right.'))
      : h('div.li', { 'data-rolle': 'anfragen' }, liste.map((e) => h('div.ze', null, logo(e.gegner), h('span', null, h('b', null, club(e.gegner).name), h('small', null, reihe(datum(e.tag), e.st === 'declined' ? t(R.TEXT.grund[e.grund]) : null))), h('span.r', null, stand(e), knoepfe(e))))));
  }
  // Withdraw, cancel or accept the other day.
  function knoepfe(e) {
    if (e.st === 'declined' && e.ersatz && !gesperrt() && R.planbar(C(), rl(), e.ersatz, R.ABENDE[e.art], e.id, 1) === null) return h('button.kl', { onclick: () => tu({ art: 'ersatz', id: e.id }) }, t('Take {date}', { date: datum(e.ersatz) }));
    if (!R.absagbar(C(), e)) return null;
    const zugesagt = e.st === 'accepted', show = zugesagt && e.art === 'show';
    return h('button.kl.leise', { title: zugesagt && !show ? t('The club will accept less often for 30 days.') : '', onclick: () => { if (!show) { tu({ art: 'weg', id: e.id }); return; } z.absage = e.id; zeichne(); } }, zugesagt ? t('Call off') : t('Withdraw'));
  }

  function scrims() {
    const g = R.gruppe(C()), a = rl().abst, plus = R.scrimErtrag(z.bo, z.fokus, true, rl()).abst, stufe = R.bonusStufe(a);
    const zuletzt = [...rl().plan].reverse().find((e) => e.art === 'scrim' && e.st === 'played');
    return h('div.sc', null,
      karte('kalk', t('Training plan'), t('Click a free day.'), kalender()),
      scrimPlaner(),
      h('div.drei', null,
        karte('', t('Chemistry'), t('your three starters'), h('div.gr', null, h('b', null, zahl(a)), h('span', null, t('of 100')), h(`span.ch.${stufe ? 'gut' : 'neu'}`, null, stufe ? t('Strength +{n}', { n: zahl(stufe) }) : t('No bonus yet'))),
          balken(a, '', gesperrt() ? 0 : plus), h('div.sk', null, R.STUFEN.map((n, i) => h('span', { dir: 'ltr', style: { 'inset-inline-start': `${n}%` } }, `+${i + 1}`))),
          h('p.hi.li2', null, t('The bonus makes your team stronger in RLCS matches. A free week without a scrim costs 5, a new starter 15.')), zuletzt && zuletzt.ertrag && h('div.er', null, paar(t('Last scrim: {name}', { name: club(zuletzt.gegner).name }), `+${zuletzt.ertrag.abst}`, '.gut'))),
        karte('', t('What you know'), g ? t('Your group, {event}', { event: g.event.name }) : null, !g ? h('p.leer', null, t('Your club is not in the draw of the next tournament.'))
          : [h('div.gw.li', { 'data-rolle': 'gruppe' }, g.clubs.map((id) => [logo(id, 'ls'), h('span.nm', null, club(id).name), balken((rl().wissen[id] || { wir: 0 }).wir), h('b', null, prozent((rl().wissen[id] || { wir: 0 }).wir))])), h('p.hi.li2', null, t('From 80 % your team gets strength +1 against them. The same goes for them.'))]),
        anfragen()));
  }

  // ---- Showmatches ----
  const modus = () => (z.geg && z.geg.length === 2 ? 2 : 1);
  const gleich = (a, b) => !!a && !!b && a.join() === b.join();
  const aktuell = () => offene().find((e) => e.art === 'show' && gleich(e.gegner, z.geg)) || null;
  // Opponents on offer, plus those you already have a date with.
  function auswahl(m) {
    const liste = R.angebote(C(), rl(), m);
    for (const e of offene()) if (e.art === 'show' && e.gegner.length === m && !liste.some((a) => gleich(a.ids, e.gegner))) liste.unshift({ ids: e.gegner, club: (spieler(e.gegner[0]) || {}).teamId });
    return liste;
  }
  function showStand() {
    const s = C(), verabredet = offene().find((e) => e.art === 'show');
    if (!z.geg) z.geg = verabredet ? verabredet.gegner : (auswahl(1)[0] || auswahl(2)[0] || { ids: null }).ids;
    if (z.geg && !auswahl(modus()).some((a) => gleich(a.ids, z.geg))) z.geg = (auswahl(modus())[0] || { ids: null }).ids;
    if (!z.geg) return null;
    const e = aktuell(), partner = R.partner(s, z.stag || heute());
    if (!partner.includes(z.partner)) z.partner = partner[0] ?? null;
    const tage = Array.from({ length: R.WOCHEN * 7 }, (_, i) => R.plusTage(heute(), i + 2)).filter((tag) => R.planbar(s, rl(), tag, R.ABENDE.show) === null);
    if (!tage.includes(z.stag)) z.stag = tage.find((tag) => [0, 6].includes(new Date(`${tag}T12:00Z`).getUTCDay())) || tage[0] || null;
    const mit = modus() === 2 ? z.partner : null;
    // Partners that could present it, each of them once a month
    const marken = !e && z.stag && window.__rlhuSponsoren ? window.__rlhuSponsoren.praesentierbar(z.stag) : [], marke = marken.find(([k]) => k === z.marke) || [null, null];
    z.marke = marke[0];
    const entwurf = e || { art: 'show', gegner: z.geg, partner: mit, bo: z.sbo, tag: z.stag, aktionen: {}, ...(z.marke && { marke: marke[0], von: marke[1] }) };
    const abgelehnt = !e && [...rl().plan].reverse().find((x) => x.art === 'show' && gleich(x.gegner, z.geg) && x.st === 'declined' && R.tageBis(x.angefragt, heute()) <= 7);
    return { e, entwurf, tage, partner, mit, marken, abgelehnt, ertrag: R.showErtrag(s, rl(), entwurf, true), chance: R.showChance(s, rl(), z.geg, mit), rivale: R.istRivale(rl(), z.geg) };
  }
  const modusWahl = () => wahl([[1, '1v1'], [2, '2v2']], modus(), (m) => { const a = auswahl(m)[0]; if (a) z.geg = a.ids; else window.showToast(t('Nobody is available for that right now.'), 'error'); });

  function tagUndPartner(x) {
    const wochenende = x.tage.filter((tag) => [0, 6].includes(new Date(`${tag}T12:00Z`).getUTCDay())).slice(0, 3), knapp = (tag) => datum(tag, { weekday: 'short', day: 'numeric' });
    const anderer = x.e ? null : h('select', { 'aria-label': t('Another day'), ...dran(!wochenende.includes(z.stag)), onchange: (ev) => { z.stag = ev.target.value; zeichne(); } },
      wochenende.includes(z.stag) && h('option', { value: z.stag, selected: true }, t('Another day')), x.tage.filter((tag) => !wochenende.includes(tag)).map((tag) => h('option', { value: tag, selected: tag === z.stag }, datum(tag))));
    return [
      beschriftet(t('Day'), x.e ? h('div.seg', null, h('button', { disabled: true, ...dran(true) }, datum(x.e.tag))) : x.tage.length ? h('div.seg', null, wochenende.map((tag) => h('button', { ...dran(tag === z.stag), onclick: () => { z.stag = tag; zeichne(); } }, knapp(tag))), x.tage.length > wochenende.length && anderer) : h('p.leer', null, t('No free day with two evenings in the next five weeks.'))),
      modus() === 2 && beschriftet(t('Your partner'), duoWahl(x)),
    ];
  }
  // The chosen partner as a card with the chemistry of the two of you, the others as a small link to switch.
  // Goals set up for each other in recorded 2v2 games (W-0022).
  const verbindung = (id, k) => !!k.vb && k.vb[0] + k.vb[1] > 0 && h('small.vb', { title: t('{a} set up by you, {b} by {name}', { a: zahl(k.vb[0]), b: zahl(k.vb[1]), name: (spieler(id) || {}).name }) }, t('Connection: {n} goals together', { n: zahl(k.vb[0] + k.vb[1]) }));
  function duoWahl(x) {
    const ids = (x.e ? [x.e.partner] : x.partner).filter((id) => id != null), jetzt = x.e ? x.e.partner : z.partner;
    if (!ids.length) return h('p.leer', null, t('No team mate is free on that day.'));
    const chemie = (id) => R.chemie(rl(), id), stand = (id) => (rl().chemie || {})[id] || { spiele: 0, s: 0, n: 0 };
    const duo = ids.reduce((a, b) => (chemie(b) > chemie(a) ? b : a), ids[0]), c = chemie(jetzt), k = stand(jetzt);
    return h('div.duo', null,
      h('div.duo-k', null, foto(jetzt, 'duo-fo'),
        h('span', null, h('b', null, (spieler(jetzt) || {}).name, chemie(duo) > 0 && jetzt === duo && h('i', null, t('Your duo')), k.spiele > 0 && h('em', { dir: 'ltr' }, `${k.s}:${k.n}`)),
          balken(c), h('small', null, reihe(t('Chemistry {n} of 100', { n: zahl(c) }), R.duoStaerke(c) > 0 && t('+{n} strength', { n: zahl(R.duoStaerke(c)) }), R.duoZuschauer(c) > 0 && t('+{n} % viewers', { n: zahl(R.duoZuschauer(c)) }))), verbindung(jetzt, k))),
      !x.e && ids.filter((id) => id !== jetzt).map((id) => h('button.duo-alt', { onclick: () => { z.partner = id; zeichne(); } }, t('Switch partner: {name}, chemistry {n}', { name: (spieler(id) || {}).name, n: zahl(chemie(id)) }), ' ›')));
  }
  // One of my partners can present it. null if there is nobody who could.
  function praesentiert(x) {
    return (x.marken.length > 0 || (x.e && x.e.von)) ? beschriftet(t('Presented by'), h('select.pv', { 'aria-label': t('Presented by'), 'data-f': 'marke', disabled: !!x.e, onchange: (ev) => { z.marke = ev.target.value || null; zeichne(); } },
        x.e ? h('option', null, x.e.von) : [h('option', { value: '', selected: !z.marke }, t('Nobody')), x.marken.map(([k, name]) => h('option', { value: k, selected: k === z.marke }, t('{name}: +25 % fee, +10 % viewers', { name })))])) : null;
  }
  // Only in the dev app: a quick 1v1 for trying the replays, also while the RLCS locks the planner.
  const testKnopf = () => window.__rlhuDev && h('button.bt', { disabled: imMatch(), onclick: async () => { const a = await tu({ art: 'testspiel' }); if (a && a.ok) window.showToast(t('The test match is in your calendar for tomorrow. Continue once to play it.')); } }, t('Test match tomorrow: 1v1, best of 1'));
  function anfrageKnopf(x) {
    if (x.e) {
      return [h('div.zl', null, stand(x.e), knoepfe(x.e)), h('p.hi', null, x.e.st === 'accepted' ? t('In your calendar on {date}.', { date: datum(x.e.tag) }) : t('{name} answers the next day.', { name: namen(x.e.gegner) })), testKnopf()];
    }
    const nein = x.abgelehnt && h('p.hi.ab', null, t('Declined'), ': ', t(R.TEXT.grund[x.abgelehnt.grund]));
    return [x.abgelehnt && knoepfe(x.abgelehnt), nein, h('button.bt.haupt', { disabled: !z.stag || imMatch() || (modus() === 2 && z.partner == null), onclick: () => tu({ art: 'show', ids: z.geg, partner: x.mit, tag: z.stag, bo: z.sbo, ...(z.marke && { marke: z.marke }) }) }, t('Ask for a showmatch')),
      !nein && h('p.hi', null, t('{host} asks them. The answer comes the next day.', { host: x.entwurf.von || R.GASTGEBER })),
      testKnopf()];
  }
  function hypeKarte(x, klasse) {
    const an = x.e && x.e.st === 'accepted' && x.e.tag > heute(), getan = an && Object.values(x.e.aktionen).filter((tag) => tag === heute()).length >= (R.hat(rl(), 'aktion') ? 2 : 1);
    const liste = [['ank', 'Announce it', 'A post in Socials'], ['stream', 'Stream 1v1 practice', R.hat(rl(), 'stream') ? '150 XP for you' : '50 XP for you'], ['wort', 'Reply to the opponent', 'Heats up the rivalry'], ['clip', 'Post your best clip', 'From one of your matches']];
    const n = R.hype(x.entwurf, rl()), mehrClip = R.hat(rl(), 'clip') ? 10 : 0, amTag = R.hat(rl(), 'aktion') ? 2 : 1;
    return karte(`hy${klasse}`, t('Hype'), t('{n} viewers', { n: kurz(x.ertrag.zuschauer) }), h('div.gr', null, h('b', null, zahl(n)), balken(n, '.warm')),
      h('div.ak', null, liste.map(([k, name, text]) => { const fertig = !!x.entwurf.aktionen[k]; return h(`button${fertig ? '.fertig' : ''}`, { disabled: !an || fertig || getan || imMatch(), onclick: () => tu({ art: 'hype', id: x.e.id, was: k }) }, icon(fertig ? 'ok' : k), h('span', null, h('b', null, t(name)), h('small', null, t(text))), h('span.r', null, fertig ? t('done') : `+${R.HYPE[k] + (k === 'clip' ? mehrClip : 0)}`)); })),
      h('p.hi.li2', null, !an ? t('Starts as soon as the opponent has accepted.') : getan ? t('That was it for today. Tomorrow you can do more.') : amTag === 2 ? t('Two actions per day until the match.') : t('One action per day until the match.')));
  }
  function ertragKarte(x) {
    const platz = R.rangPlatz(rl().rang[modus()]);
    const nach = (sieg) => R.rangPlatz(R.rangNachShow(rl().rang[modus()], modus() === 1 ? z.geg[0] : (spieler(z.geg[0]) || {}).teamId, sieg));
    const zeile = (a, b, c) => h('tr', null, h('th', { scope: 'row' }, a), h('td.gut', null, h('bdi', null, b)), h('td', null, h('bdi', null, c))), rang = (n) => (n === platz ? t('stays {n}', { n: zahl(n) }) : t('{a} to {b}', { a: zahl(platz), b: zahl(n) }));
    return karte('', t('What it brings'), null, h('table.ta', null, h('thead', null, h('tr', null, h('td'), h('th', { scope: 'col' }, t('Win')), h('th', { scope: 'col' }, t('Loss')))), h('tbody', null,
      zeile(t('New followers'), `+${kurz(x.ertrag.sieg.follower)}`, `+${kurz(x.ertrag.niederlage.follower)}`), zeile(t('Fee and bonus'), geldKurz(x.ertrag.sieg.geld), geldKurz(x.ertrag.niederlage.geld)),
      zeile(t('Place in the ranking'), rang(nach(true)), rang(nach(false))), zeile(t('Rivalry'), `+${R.RIVALE_SHOW * 4}`, `+${R.RIVALE_SHOW * 4}`))),
      h('p.hi.li2', null, t('More hype means more viewers, and they bring followers and money. Simulated matches bring half the followers.')));
  }
  function rangKarte(anzahl) {
    const m = modus(), liste = rl().rang[m], ich = liste.findIndex((r) => r.k === 'ich'), oben = liste.map((r, i) => [r, i]).slice(0, anzahl);
    if (ich >= anzahl) oben[anzahl - 1] = [liste[ich], ich];
    const s = C(), name = (r) => (r.k === 'ich' ? namen([s.userPlayerId, ...(m === 2 && z.partner != null ? [z.partner] : [])]) : m === 1 ? namen([r.k]) : namen(R.duo(s, r.k)));
    const verein = (r) => club(r.k === 'ich' ? s.userTeamId : m === 1 ? (spieler(r.k) || {}).teamId : r.k).name;
    return karte('rk', t('{host} ranking {mode}', { host: R.GASTGEBER, mode: `${m}v${m}` }), t('Won : lost'), h('table.ra', null, h('tbody', null, oben.map(([r, i]) => h(`tr${r.k === 'ich' ? '.ich' : ''}`, null, h('td', null, zahl(i + 1)), h('td', null, h('b', null, name(r))), h('td', null, verein(r)), h('td', null, `${r.s}:${r.n}`))))));
  }
  // My record against these players. The career part comes from ultimate.js, for two players the one I have met more often counts.
  function bilanz(ids) {
    const k = ids.map((id) => rl().bilanz[id]).filter(Boolean).sort((a, b) => b.s + b.n - a.s - a.n)[0] || { s: 0, n: 0, a: 0, b: 0, l: [] };
    const shows = rl().shows.filter((x) => x.ids.some((id) => ids.includes(id))), plus = (f) => shows.reduce((n, x) => n + f(x), 0);
    const letzte = [...k.l.map(([tag, name, wir, sie]) => ({ tag, name: name || 'RLCS', wir, sie })), ...shows.map((x) => ({ tag: x.tag, name: t('Showmatch'), wir: x.wir, sie: x.sie }))];
    return { letzte: letzte.sort((a, b) => b.tag.localeCompare(a.tag)).slice(0, 8), siege: k.s + plus((x) => x.wir > x.sie), niederlagen: k.n + plus((x) => x.wir < x.sie), tore: [k.a + plus((x) => x.a), k.b + plus((x) => x.b)] };
  }
  const planKarte = (x, inhalt) => (gesperrt() ? karte('spl', null, null, schloss('No showmatches during the RLCS. You can plan again from {date}.'), testKnopf()) : inhalt(x));

  // My rivals. A click selects them, unless they are taking a break after a showmatch.
  function rivalenReihe() {
    const liste = auswahl(modus());
    return [h('div.lb', null, t('Your rivals')), h('div.rv', null, rl().rivalenListe.map((id) => {
      const p = spieler(id), bis = R.pauseBis(rl(), [id], heute());
      const ziel = p && liste.find((a) => (modus() === 1 ? a.ids[0] === id : a.club === p.teamId));
      return p && h('button', { ...dran(z.geg.includes(id)), disabled: !ziel || !!bis, title: bis ? t('After a showmatch an opponent takes a break of {n} days.', { n: zahl(R.PAUSE) }) : null, onclick: () => { z.geg = ziel.ids; zeichne(); } }, foto(id, 'fb'),
        h('span', null, h('b', null, p.name), h('small', null, bis ? t('from {date}', { date: datum(bis, { day: 'numeric', month: 'short' }) }) : t('{n} of 100', { n: zahl(R.rivalitaet(rl(), [id])) }))));
    })), h('p.hi.li2', null, t('Matches, showmatches and sharp posts make rivals.'))];
  }
  // Everything about the selected opponent, with two of them the numbers of the one I have met more often.
  function gegnerKarte(x) {
    const ids = z.geg, alle = ids.map((id) => spieler(id)).filter(Boolean), b = bilanz(ids), verein = (alle[0] || {}).teamId, mittel = (f) => alle.reduce((n, p) => n + (p[f] || 0), 0) / (alle.length || 1);
    const ausPosts = Math.round(Math.max(0, ...ids.map((id) => rl().zoff[id] || 0)) * 4);
    return h('section.k.ri', null, h('div.rb', null, h('div.rfs', null, ids.map((id) => foto(id, 'rf'))), h('div.rn', null, h(`span.ch.${x.rivale ? 'riv' : 'neu'}`, null, x.rivale ? t('Your rival') : t('Opponent')), h(`div${namen(ids).length > 13 ? '.lang' : ''}`, null, h('b', null, namen(ids)), h('b', null, zahl(Math.round(mittel('rating'))))))),
      h('div.ri2', null, h('div.zl', null, logo(verein, 'ls'), h('span', null, reihe(club(verein).name, t('{n} followers', { n: kurz(mittel('followers') * alle.length) })))),
        h('div.lb.zl', null, h('span', null, reihe(t('Rivalry'), ausPosts > 0 && t('{n} of it from posts', { n: zahl(ausPosts) }))), h('b', null, t('{n} of 100', { n: zahl(R.rivalitaet(rl(), ids)) }))), balken(R.rivalitaet(rl(), ids), '.heiss'),
        h('div.dz', null, [[`${b.siege}:${b.niederlagen}`, t('Wins')], [`${b.tore[0]}:${b.tore[1]}`, t('Goals')], [zahl(b.siege + b.niederlagen), t('Matches')]].map(([n, text]) => h('div', null, h('b', null, n), h('span', null, text)))),
        h('div.lb', null, t('Your last matches')), b.letzte.length ? h('div.li.du', { 'data-rolle': 'duelle' }, b.letzte.map((d) => h('div', null, h('span', null, d.name), h('small', null, datum(d.tag, { day: 'numeric', month: 'short', year: 'numeric' })), h(`b.${d.wir > d.sie ? 'gut' : 'ab'}`, null, `${d.wir}:${d.sie}`)))) : h('p.leer.du', null, t('You have not met yet.')),
        rivalenReihe()));
  }

  function planer(x) {
    return h('div.pa', null, gegnerKarte(x),
      h('div.mi', null, planKarte(x, () => h('section.k.spl', null, h('h3', null, h('span', null, t('Plan a showmatch')), modusWahl()),
        h('div.zw', null, h('div', null, beschriftet(t('Opponent'), h('div.li', { 'data-rolle': 'gegner' }, auswahl(modus()).map((a) => h('button.ze', { ...dran(gleich(a.ids, z.geg)), onclick: () => { z.geg = a.ids; zeichne(); } }, a.ids.map((id) => foto(id, 'fm')),
          h('span', null, h('b', null, namen(a.ids)), h('small', null, reihe(club(a.club).name, t('{n} followers', { n: kurz(a.ids.reduce((n, id) => n + ((spieler(id) || {}).followers || 0), 0)) })))), R.istRivale(rl(), a.ids) && h('span.ch.riv', null, t('Rival')),
          h('span.r', null, h('b', null, prozent(R.showChance(C(), rl(), a.ids, modus() === 2 ? z.partner : null))), h('small', null, t('chance'))))))), h('p.hi.li2', null, t('Whoever has many more followers than you declines more often. Rivals like to accept.'), ' ', t('After a showmatch an opponent takes a break of {n} days.', { n: zahl(R.PAUSE) }))),
          h(`div${modus() === 2 && praesentiert(x) ? '.dicht' : ''}`, null, h('p.ge', null, namen([C().userPlayerId, ...(x.entwurf.partner != null ? [x.entwurf.partner] : [])]), h('br'), t('against {name}', { name: namen(z.geg) })), beschriftet(t('Length'), wahl([3, 5, 7].map((n) => [n, t('Best of {n}', { n })]), x.e ? x.e.bo : z.sbo, (n) => { z.sbo = n; }, !!x.e)), tagUndPartner(x), praesentiert(x), h('div.ux', null, anfrageKnopf(x)))))), hypeKarte(x, '')),
      h('div.re', null, ertragKarte(x), rangKarte(11)));
  }

  function plakat(x) {
    const s = C(), m = modus(), wir = [s.userPlayerId, ...(x.entwurf.partner != null ? [x.entwurf.partner] : [])], b = bilanz(z.geg), mittel = (ids, f) => ids.reduce((n, id) => n + (f(spieler(id) || {}) || 0), 0) / ids.length;
    const rang = rl().rang[m], zeileVon = (k) => rang.find((r) => r.k === k), rek = (r) => (r ? `${r.s}:${r.n}` : '–');
    const werte = [[t('Rating'), mittel(wir, (p) => p.rating), mittel(z.geg, (p) => p.rating), (n) => zahl(Math.round(n))], [t('Followers'), mittel(wir, (p) => p.followers) * wir.length, mittel(z.geg, (p) => p.followers) * z.geg.length, kurz], [t('Wins'), b.siege, b.niederlagen, zahl], [t('Goals'), b.tore[0], b.tore[1], zahl]];
    const seite = (ids, klasse) => h(`div.${klasse}`, null, ids.map((id) => foto(id, 'pf')));
    const unter = (ids, vereinId, klasse, zusatz) => h(`div.pn.${klasse}${ids.length === 2 || namen(ids).length > 11 ? '.lang' : ''}`, { dir: 'ltr' }, h('small', null, zusatz, club(vereinId).name, logo(vereinId, 'ls')), h('b', null, namen(ids)));
    const tag = x.e ? x.e.tag : z.stag;
    return h('div.pb', null,
      h('section.k.po', null, seite(wir, 'pl'), seite(z.geg, 'pr'), h('div.dun'), unter(wir, s.userTeamId, 'nl'), unter(z.geg, (spieler(z.geg[0]) || {}).teamId, 'nr', x.rivale && h('span.ch.riv', null, t('Your rival'))),
        h('div.pm', null, h('b.pt', { dir: 'ltr' }, `${x.entwurf.von || R.GASTGEBER} Showmatch`.toUpperCase()), h('span', null, reihe(`${m}v${m}`, t('Best of {n}', { n: x.e ? x.e.bo : z.sbo }), tag && datum(tag))),
          h('div.tl', { dir: 'ltr' }, werte.map(([name, a, c, f]) => [h(`b${a < c ? '.matt' : ''}`, null, f(a)), h('span', null, name), h(`b${c < a ? '.matt' : ''}`, null, f(c))]), h('b', null, rek(zeileVon('ich'))), h('span', null, t('Showmatches')), h('b', null, rek(zeileVon(m === 1 ? z.geg[0] : (spieler(z.geg[0]) || {}).teamId)))),
          h('div.lb.zl', null, t('Rivalry'), h('b', null, t('{n} of 100', { n: zahl(R.rivalitaet(rl(), z.geg)) }))), balken(R.rivalitaet(rl(), z.geg), '.heiss'),
          h(`span.ch.gross.${gesperrt() ? 'ab' : x.e ? STAND[x.e.st][1] : 'neu'}`, null, gesperrt() ? t('Locked: {event}', { event: gesperrt().name }) : x.e ? (x.e.st === 'accepted' ? t('In your calendar on {date}.', { date: datum(x.e.tag) }) : t('Waiting')) : t('{n} chance to accept', { n: prozent(x.chance) })))),
      h('div.vier', null, planKarte(x, () => h('section.k.spl', null, h('h3', null, h('span', null, t('Plan')), wahl([3, 5, 7].map((n) => [n, t('Bo{n}', { n })]), x.e ? x.e.bo : z.sbo, (n) => { z.sbo = n; }, !!x.e), modusWahl()),
        h('div.gk', { 'data-rolle': 'gegner', onwheel: (ev) => { if (!ev.deltaX) { ev.currentTarget.scrollLeft += ev.deltaY; ev.preventDefault(); } } }, auswahl(m).map((a) => h(`button${R.istRivale(rl(), a.ids) ? '.rivale' : ''}`, { ...dran(gleich(a.ids, z.geg)), title: R.istRivale(rl(), a.ids) ? t('Rival') : null, onclick: () => { z.geg = a.ids; zeichne(); } }, h('span', null, a.ids.map((id) => foto(id, 'fb'))), h('b', null, namen(a.ids))))),
        h(`div.zw2${m === 2 ? '.zwei' : ''}`, null, tagUndPartner(x).map((teil) => teil && h('div', null, teil))), h(`div${praesentiert(x) ? '.zw3' : ''}`, null, praesentiert(x) && h('div', null, praesentiert(x)), h('div.ux', null, anfrageKnopf(x))))), hypeKarte(x, '.eng'), ertragKarte(x), rangKarte(7)));
  }

  function showmatches() {
    const x = showStand();
    if (!x) return karte('', t('Showmatches'), null, h('p.leer', null, t('Nobody is available for that right now.')));
    if (z.absage != null && !(x.e && x.e.id === z.absage && R.absagbar(C(), x.e))) z.absage = null;
    return z.absage != null ? h('div.pa', null, gegnerKarte(x), h('div.mi', null, absageKarte(x.e)), h('div.re', null, ertragKarte(x), rangKarte(11))) : (ansicht === 'b' ? plakat : planer)(x);
  }
  // Calling off: every reason with its price.
  function absageKarte(e) {
    const name = namen(e.gegner), gruende = [
      ['krank', 'I am ill', (x) => (x.gelogen ? t('You were ill not long ago. Nobody believes that again so soon.') : t('Most fans understand that. It does not work again for {n} days.', { n: zahl(R.KRANK.pause) }))],
      ['turnier', 'The tournament comes first', (x) => (x ? t('Your fans understand that. For {n} days it is harder to get a match against {name}.', { name, n: zahl(x.sauer) }) : t('Only possible in the two weeks before a tournament.'))],
      ['technik', 'Technical problems', () => t('It can happen, but some fans are annoyed.')],
      ['lust', 'I do not feel like it', (x) => t('That heats up the rivalry with {name}: +{n}.', { name, n: zahl(Math.round(x.streit * 4)) })],
    ];
    return karte('ab-ka', t('Call off the showmatch'), datum(e.tag), h('p.ge', null, t('against {name}', { name })), h('div.lb', null, t('Why do you call it off?')),
      h('div.ab-li', null, gruende.map(([k, text, folge]) => {
        const x = R.absage(C(), rl(), k);
        return h('button.ze', { 'data-f': `absage-${k}`, disabled: !x || imMatch(), onclick: einzeln(() => tu({ art: 'weg', id: e.id, warum: k })) }, h('span', null, h('b', null, t(text)), h('small', null, folge(x))),
          x && h('span.r', null, h(x.ab ? 'b.ab' : 'b.gut', { dir: 'ltr' }, x.ab ? `−${kurz(x.ab)}` : '0'), h('small', null, t('Followers'))));
      })), e.von && window.__rlhuSponsoren && h('p.hi.li2', null, t('That costs you {n} points with {name}.', { name: e.von, n: zahl(window.__rlhuSponsoren.preis) })), h('button.bt.haupt', { 'data-f': 'absage-nein', onclick: () => { z.absage = null; zeichne(); } }, t('Play after all')));
  }
  const umschalter = () => h('div.um', { role: 'group', 'aria-label': t('View') }, [['a', t('Planner')], ['b', t('Poster')]].map(([k, text]) => h('button', { ...dran(ansicht === k), onclick: () => { ansicht = k; try { localStorage.setItem('rlhu-showmatch', k); } catch { /* then only until the next start */ } zeichne(); } }, text)));

  // ---- Bootcamp ----
  const ORTE = [['Basement of {name}', 'Cramped, but everybody likes to come', 'haus'], ['Training center', 'Own rooms and an analyst', 'halle'], ['Camp in Europe', 'Test matches against the best clubs', 'welt']];
  const ABLAUF = ['Arrival', 'Teamwork', 'Teamwork', 'Read opponent', 'Own game', 'Test matches', 'Departure'];
  const WARUM = { soon: 'too soon', late: 'after the season', taken: 'something is planned', away: 'you are away', rest: 'too soon after the last one' };
  const trainer = () => ((R.meinClub(C()) || {}).manager || {}).name || t('The coach');
  const spanne = (montag) => t('{a} to {b}', { a: datum(montag, { day: 'numeric', month: 'short' }), b: datum(R.plusTage(montag, 6), { day: 'numeric', month: 'short' }) });
  function campWoche(w) {
    const fest = w.grund === 'camp', an = !rl().camp && z.woche === w.montag, s = C();
    const tage = ABLAUF.map((was, i) => {
      const tag = R.plusTage(w.montag, i), zu = R.sperre(s, tag), geplant = rl().plan.find((e) => e.tag === tag && R.OFFEN.includes(e.st)), liga = rl().liga && rl().liga.belegt.includes(tag);
      return h(`span.tag${zu ? '.rl' : ''}${w.grund && !fest && !zu ? '.weg' : ''}`, null, h('span.d', null, i === 0 || tag.endsWith('-01') ? datum(tag, { day: 'numeric', month: 'short' }) : zahl(+tag.slice(8))),
        zu ? h('b', null, zu.name) : geplant ? h('span.ei', null, h('span', null, gegnerName(geplant), h('i', null, t(geplant.art === 'show' ? 'Showmatch' : 'Scrim')))) : liga ? h('span.ei', null, t('League')) : (an || fest) && h('span.ei', null, h('span.bc-ab', null, t(was))));
    });
    const warum = fest ? t('Booked') : w.grund === 'locked' ? w.turnier.name : w.grund ? t(WARUM[w.grund]) : t('Free');
    return h(`button.bc-wo${an ? '.bc-an' : ''}${fest ? '.bc-fest' : ''}`, { ...dran(an), disabled: !!w.grund || !!rl().camp, 'aria-label': `${spanne(w.montag)}, ${warum}`, onclick: () => { z.woche = w.montag; zeichne(); } }, tage,
      h('span.bc-st', null, fest ? h('b.gut', null, warum) : w.grund ? h('small', null, warum) : h('b', null, warum)));
  }
  function bootcamp() {
    const s = C(), fest = rl().camp, wochen = R.campWochen(s, rl()), g = R.gruppe(s);
    if (!R.meinClub(s)) return karte('', t('Bootcamp'), null, h('p.leer', null, t('You have no club at the moment.')));
    if (!wochen.some((w) => w.montag === z.woche && !w.grund)) z.woche = (wochen.find((w) => !w.grund) || { montag: null }).montag;
    const ort = fest ? fest.ort : z.ort, c = R.campErtrag(s, rl(), ort), montag = fest ? fest.montag : z.woche, konto = (s.wallet || {}).balance || 0, preis = R.campPreis(s, rl(), ort), traut = (s.trust || 0) >= R.CAMP_VERTRAUEN;
    const a = rl().abst, danach = Math.min(100, a + c.abst), jetzt = R.bonusStufe(a), dann = R.bonusStufe(danach), name = (i) => t(ORTE[i][0], { name: trainer() }), turnier = g ? g.event.name : null, schonDa = rl().campBonus.rest > 0;
    const extra = c.st === 2 ? t('+1 at the next two tournaments') : c.st ? (turnier ? t('+1 at {event}', { event: turnier }) : t('+1 at the next tournament')) : t('none');
    const warumNicht = !montag ? t('None of the next five weeks is completely free.') : !traut ? t('Your coach does not trust you enough for that yet.') : konto < preis ? t('You do not have enough money for that.') : null;
    return h('div.bc', null,
      h('section.k.bc-kal', null, h('h3', null, h('span', null, t('Which week?')), h('small', null, t('The team needs a whole free week.'))), h('div.bc-th', null, Array.from({ length: 7 }, (_, i) => h('span.th', null, datum(R.plusTage(R.montag(heute()), i), { weekday: 'short' }))), h('span.th')), wochen.map(campWoche)),
      karte('bc-plan', fest ? t('Your bootcamp') : t('Plan a bootcamp'), montag ? spanne(montag) : null,
        fest ? h('div.bc-da2', null, icon('ok'), h('span', null, h('b', null, name(ort)), h('small', null, t('All your team mates and {name} are there.', { name: trainer() }))))
          : beschriftet(t('Where to?'), ORTE.map(([, text, bild], i) => h('button.ze.bc-ort', { ...dran(z.ort === i), onclick: () => { z.ort = i; zeichne(); } }, icon(bild), h('span', null, h('b', null, name(i)), h('small', null, t(text))), h('span.r', null, h('b', null, geld(R.campPreis(s, rl(), i))))))),
        h('div.lb', null, t('What you take home')),
        h('div.er', null, paar(t('Team chemistry'), `+${zahl(c.abst)}`, '.gut'), paar(t('Knowledge about every club in your group'), c.wissen ? `+${prozent(c.wissen)}` : t('none'), c.wissen ? '.gut' : ''), paar(t('XP for you'), `+${zahl(c.xp)}`, '.gut'), [h('span', null, t('Extra strength in the RLCS')), h(`b${c.st ? '.gut' : ''}`, null, extra)]),
        h('div.bc-geld', null, h('span', null, t('Your money')), h('b', null, geld(konto)), h('span', null, fest ? t('Already paid') : t('Afterwards')), h('b', null, geld(fest ? fest.preis : konto - preis))),
        fest ? [h('button.bt', { disabled: imMatch() || fest.montag <= heute(), onclick: () => tu({ art: 'camp-weg' }) }, t('Call off')), h('p.hi', null, t('You get half of it back. Possible until the day before.'))]
          : [h('button.bt.haupt', { disabled: !!warumNicht || imMatch(), onclick: () => tu({ art: 'camp', montag: z.woche, ort: z.ort }) }, t('Book for {m}', { m: geld(preis) })), h('p.hi', null, warumNicht || t('No scrims and showmatches in that week. Your coach joins in from 50 trust, you have {n}.', { n: zahl(s.trust || 0) }))]),
      karte('', turnier ? t('Strength at {event}', { event: turnier }) : t('Strength at the next tournament'), g ? t('{a} to {b}', { a: datum(g.event.startDate, { day: 'numeric', month: 'short' }), b: datum(g.event.endDate || g.event.startDate, { day: 'numeric', month: 'short' }) }) : null,
        h('div.bc-sk', { role: 'img', 'aria-label': t('Strength +{n}', { n: zahl(dann + (c.st || schonDa ? 1 : 0)) }) }, [1, 2, 3].map((i) => h(`i${i <= jetzt ? '.bc-da' : i <= dann ? '.bc-neu' : ''}`, { dir: 'ltr' }, `+${i}`)), h(`i.${c.st || schonDa ? 'bc-camp' : 'bc-zu'}`, { dir: 'ltr' }, '+4')),
        h('div.bc-le', null, h('span.bc-da', null, t('Already there from scrims')), h('span.bc-neu', null, t('Added by the chemistry')), h('span.bc-camp', null, t('Only from a bootcamp'))), h('p.hi.li2', null, t('Scrims alone end at +3.'))),
      karte('', t('Chemistry'), t('your three starters'), h('div.gr', null, h('b', null, zahl(a)), h('span', null, t('of 100')), h('span.ch.gut', null, t('then {n}', { n: zahl(danach) }))), balken(a, '', danach - a),
        h('div.sk', null, R.STUFEN.map((n, i) => h('span', { dir: 'ltr', style: { 'inset-inline-start': `${n}%` } }, `+${i + 1}`))), h('p.hi.li2', null, t('The next bootcamp is possible four weeks later at the earliest.'))));
  }

  // ---- Drawing ----
  const wurzel = () => document.querySelector(`.${VOR}ult`);
  function zoomen(el) {
    // Drawn for 1868 by 800. Below 0.7 the text gets too small, then the page scrolls instead.
    const faktor = Math.max(0.7, Math.min(1.8, el.clientWidth / 1868, el.clientHeight / 800));
    el.style.setProperty('--rlhu-zoom', faktor);
    el.style.setProperty('--rlhu-w', `${el.clientWidth / faktor}px`);
    el.style.setProperty('--rlhu-h', `${el.clientHeight / faktor}px`);
  }
  const kaputt = (e) => { console.error('[RL Hub Ultimate] Ultimate tab', e); return karte('start', 'Ultimate', null, h('p', null, t('This page could not be shown. The rest of the hub is not affected.'))); };
  function zeichne() {
    const el = wurzel();
    if (!el || !S || !S.career) return;
    // The error of one career says nothing about the next one.
    if (S.saveId !== spiel) { spiel = S.saveId; fehler = null; }
    const merken = new Map([...el.querySelectorAll('[data-rolle]')].map((x) => [x.dataset.rolle, [x.scrollTop, x.scrollLeft]])), oben = el.scrollTop, fokus = document.activeElement && el.contains(document.activeElement) ? [...el.querySelectorAll('button,select')].indexOf(document.activeElement) : -1, name = fokus >= 0 && document.activeElement.dataset.f;
    el.dir = window.I18N.dir();
    el.lang = sprache();
    zoomen(el);
    try {
      if (!fertig(S)) {
        el.replaceChildren(h('div.innen', null, karte('start', 'Ultimate', null, h('p', null, fehler || t('Getting everything ready...')), fehler && h('button.bt.haupt', { onclick: () => { fehler = null; tu({ art: 'start' }); } }, t('Try again')))));
        if (!fehler && !laeuft && !imMatch()) tu({ art: 'start' });
        return;
      }
      if (!z.tag || z.tag < R.plusTage(heute(), 2) || z.tag > R.plusTage(R.montag(heute()), R.WOCHEN * 7 - 1)) z.tag = Array.from({ length: R.WOCHEN * 7 }, (_, i) => R.plusTage(heute(), i + 2)).find((tag) => R.planbar(C(), rl(), tag, 1) === null) || R.plusTage(heute(), 2);
      // A page that fails keeps the head, so that the others can still be opened.
      let seite;
      try { seite = seiten[z.seite] ? seiten[z.seite].seite() : z.seite === 'show' ? showmatches() : z.seite === 'camp' ? bootcamp() : z.seite === 'wiki' ? window.__rlhuWiki.seite() : scrims(); } catch (e) { seite = kaputt(e); }
      el.replaceChildren(h('div.innen', null, h('div.kopf', null, leiste(), z.seite === 'show' && umschalter()), seite));
    } catch (e) { el.replaceChildren(h('div.innen', null, kaputt(e))); }
    zoomen(el); // again, in small windows there is now a scroll bar
    // With many tabs the season bar is short. A name that would touch "Today" or the one before is left out.
    const jetzt = [...el.querySelectorAll(`.${VOR}heute`)].map((x) => x.firstElementChild.getBoundingClientRect());
    let ende = -Infinity;
    for (const [e, r] of [...el.querySelectorAll(`.${VOR}ev em`)].map((x) => [x, x.getBoundingClientRect()]).sort((x, y) => x[1].left - y[1].left)) {
      if (r.left < ende + 4 || jetzt.some((j) => r.left < j.right + 4 && r.right > j.left - 4)) e.style.visibility = 'hidden'; else ende = r.right;
    }
    for (const x of el.querySelectorAll('[data-rolle]')) [x.scrollTop, x.scrollLeft] = merken.get(x.dataset.rolle) || [0, 0];
    el.scrollTop = oben;
    if (fokus >= 0) {
      // The button may be gone with its step, then the main one of the next step takes over.
      const ziel = name ? el.querySelector(`[data-f="${name}"]`) || el.querySelector('.rlhu-u-haupt[data-f]') || el.querySelector('.rlhu-u-ma-waehlbar') || el.querySelector('.rlhu-u-bt[data-f]') : el.querySelectorAll('button,select')[fokus];
      if (ziel) ziel.focus({ preventScroll: true });
    }
  }
  addEventListener('resize', () => { const el = wurzel(); if (el) zoomen(el); });

  // ---- In the hub's page ----
  const huelle = (name, f) => { const alt = window[name]; window[name] = function (...a) { return f((...b) => alt.apply(this, b.length ? b : a), ...a); }; };
  const unserTab = () => { try { return tab === TAB && window.isPlayerMode(); } catch { return false; } };

  // Without our data there is no league and nothing of ours in the calendar, so a career gets it as soon as it is open, whatever page is shown.
  // Once per career. If it fails, the pages say so when they are opened, and try it again there.
  let versucht = null;
  function vonSelbst() {
    if (!S || !S.career || !window.isPlayerMode() || fertig(S) || laeuft || imMatch() || versucht === S.saveId) return;
    versucht = S.saveId;
    tu({ art: 'start' });
  }

  huelle('tabInnerHtml', (alt) => (unserTab() ? `<div class="${VOR}ult"></div>` : alt()));
  huelle('render', (alt) => {
    const r = alt();
    try {
      const nav = document.querySelector('.topbar .nav, .navrow .nav');
      if (nav && window.isPlayerMode() && !nav.querySelector(`[data-tab="${TAB}"]`)) {
        const knopf = h('button', { 'data-action': 'tab', 'data-tab': TAB }, 'Ultimate');
        knopf.className = tab === TAB ? 'active' : '';
        nav.append(knopf);
      }
      if (unserTab()) zeichne(); else { sage(); if (seiten[z.seite]) seiten[z.seite].aus(); vonSelbst(); }
    } catch (e) { console.error('[RL Hub Ultimate] Ultimate tab', e); }
    return r;
  });

  const eintrag = (fx) => (fx && fx.rlhu != null && S && S.career && S.career.rlhu ? S.career.rlhu.plan.find((e) => e.id === fx.rlhu) : null) || null;
  // The name of a match of ours, null if it is one of the hub's.
  function partieName(fx) {
    const e = eintrag(fx);
    if (e) return e.art === 'show' ? `${e.von || R.GASTGEBER} Showmatch` : t('Scrim');
    return fx && fx.rlhu != null ? Object.values(seiten).map((s) => s.partieName(fx)).find(Boolean) || null : null;
  }
  huelle('compOf', (alt, fx) => { const name = partieName(fx); return name ? { name, kind: 'duel' } : alt(); });
  // The hub assumes the club's starting three. In our matches the line-up is in the fixture.
  let gezeigt = null;
  const waehrend = (name, welche) => huelle(name, (alt) => { const f = welche(); gezeigt = partieName(f) ? f : null; try { return alt(); } finally { gezeigt = null; } });
  waehrend('nextMatchCardHtml', () => window.nextUserFixture());
  waehrend('matchPreviewHtml', () => window.previewFixture());
  huelle('squadStartingIds', (alt, team) => (gezeigt && team && gezeigt.lineups[team.id] ? gezeigt.lineups[team.id].slice() : alt()));
  huelle('previewPitchHtml', (alt, ids, anzahl) => {
    if (!gezeigt) return alt();
    const mein = S.career.userTeamId, seite = previewSide === 'theirs' ? (gezeigt.homeId === mein ? gezeigt.awayId : gezeigt.homeId) : mein;
    const dabei = gezeigt.lineups[seite] || ids;
    return alt(dabei.slice(), dabei.length || anzahl);
  });

  // ---- The hub's calendar ----
  // The three calendars of the hub know our matches only as a crest, the league only on the day itself, and it clears them away the day after. So everything of ours comes from here:
  // { day: [{ text, kurz: for small cells, lang: in full, gegner: the club whose crest stands there, stand: the result }] }, worked out once per state of the career.
  let gemerkt = null;
  const unsereTage = () => {
    const teile = window.__rlhuSponsoren; // this part is loaded after us
    if (gemerkt && gemerkt.s === S && gemerkt.teile === teile) return gemerkt.tage;
    const tage = {}, dazu = (tag, x) => { (tage[tag] ||= []).push(x); };
    const lang = (was, gegen, stand) => [[was, gegen && t('against {name}', { name: gegen })].filter(Boolean).join(' '), stand].filter(Boolean).join(', ');
    try {
      if (window.isPlayerMode() && fertig(S)) {
        const { camp, liga, mans, plan } = rl();
        if (liga) for (const [tag, x] of Object.entries(seiten.liga.kalender())) dazu(tag, { ...x, kurz: t('League'), lang: `Ultimate League, ${lang(x.text, x.gegner != null && club(x.gegner).name, x.stand)}` });
        for (const e of plan) {
          if (!['accepted', 'played'].includes(e.st)) continue;
          const text = t(e.art === 'show' ? 'Showmatch' : 'Scrim'), stand = e.st === 'played' ? `${e.ergebnis.wir}:${e.ergebnis.sie}` : null;
          dazu(e.tag, { text, kurz: e.art === 'show' ? t('Show') : text, lang: lang(text, gegnerName(e), stand), gegner: e.art === 'show' ? (spieler(e.gegner[0]) || {}).teamId : e.gegner, stand });
        }
        if (mans) for (const [tag, x] of Object.entries(seiten.mans.kalender())) dazu(tag, x);
        for (const [tag, text] of Object.entries(teile ? teile.auftragsTage() : {})) dazu(tag, { text, kurz: t('Job'), lang: `${t('Job')}, ${text}` });
        if (camp) for (let i = 0; i < 7; i++) dazu(R.plusTage(camp.montag, i), { text: t('Bootcamp'), kurz: t('Camp'), lang: t('Bootcamp') });
      }
    } catch (e) { console.error('[RL Hub Ultimate] Calendar', e); }
    gemerkt = { s: S, teile, tage };
    return tage;
  };
  const sicher = (text) => String(text).replace(/[&<>"]/g, (z2) => `&#${z2.charCodeAt(0)};`);
  // Some clubs from other regions have a logo the hub does not ship. Then their first letter stands there.
  addEventListener('error', ({ target: img }) => { if (img && img.tagName === 'IMG' && img.closest('.cb-vs, .cal-vs, .adv-vs')) img.replaceWith(h('b', { title: img.alt || null }, (img.alt || '?').slice(0, 1).toUpperCase())); }, true);
  let gross = false; // the big calendar has room for the name of the day
  for (const name of ['calendarCardHtml', 'calBigGridHtml', 'dayPanelHtml', 'advanceCardHtml']) {
    if (typeof window[name] !== 'function') continue;
    huelle(name, (alt) => {
      const tage = unsereTage(), c = S && S.career, echte = c && c.fixtures;
      if (!Object.keys(tage).length) return alt();
      // The panel names our matches itself, the others show the crest. Mans have none, they are no match against a club.
      const unsere = name === 'dayPanelHtml' ? [] : Object.entries(tage).flatMap(([date, liste]) => liste.filter((x) => x.gegner != null).map((x) => ({ id: `rlhu-${date}`, date, homeId: c.userTeamId, awayId: x.gegner, played: !!x.stand, games: [] })));
      c.fixtures = [...echte.filter((f) => f.rlhu == null || !tage[f.date]), ...unsere];
      gross = name === 'calBigGridHtml';
      try { return alt(); } finally { c.fixtures = echte; gross = false; }
    });
  }
  if (typeof window.dayMarksHtml === 'function') huelle('dayMarksHtml', (alt, tag) => {
    const liste = unsereTage()[tag] || [], marke = (x, text) => `<span class="${VOR}kal-liga" title="${sicher(x)}">${sicher(text)}</span>`;
    if (gross) return alt() + liste.map((x) => marke(x.lang, x.text)).join('');
    return liste.length ? alt() + marke(liste.map((x) => x.lang).join(' · '), liste[0].kurz + (liste.length > 1 ? ` +${liste.length - 1}` : '')) : alt();
  });
  // The panel beside the big calendar says what it is. If the hub knows of nothing on that day, only ours stands there.
  if (typeof window.dayPanelHtml === 'function') huelle('dayPanelHtml', (alt, tag) => { const liste = unsereTage()[tag]; return liste ? alt().replace(/<div class="cb-when">([\s\S]*?)<\/div>/, (zeile, text) => (text === t('Nothing scheduled') ? '' : zeile) + liste.map((x) => `<div class="cb-when">${sicher(x.lang)}</div>`).join('')) : alt(); });
  // The five days of the card "Advance" on the start page, one after the other from today
  if (typeof window.advanceCardHtml === 'function') huelle('advanceCardHtml', (alt) => {
    const tage = unsereTage();
    let i = 0;
    return alt().replace(/<div class="adv-num">\d+<\/div>/g, (zeile) => { const liste = tage[R.plusTage(heute(), i++)]; return liste ? `${zeile}<div class="${VOR}kal-tage">${liste.map((x) => `<span title="${sicher(x.lang)}">${sicher(x.text)}</span>`).join('')}</div>` : zeile; });
  });

  if (typeof S !== 'undefined' && S && S.career) window.render();
}
