({ regeln: R, partner: P, marken: MARKEN, vorteil: VORTEIL, bausteine }) => {
  // Partners in the hub's own window "Sponsors" (tab Agency): next to the hub's one-off jobs there are two more pages, the player's partners and the club's.
  // Decides nothing itself: goals and pay are in the save, every action goes to ultimate.js. The cards use the hub's own class names, so they look like the jobs.
  if (window.__rlhuPartner) return;
  const { t, ort, zahl, reihe, h, svg } = bausteine;
  const noetig = ['render', 'mediaWindowHtml', 'agencySponsorsPanelHtml', 'fifaPanelHtml', 'isPlayerMode', 'fmtMoney', 'showToast'];
  const fehlt = noetig.filter((name) => typeof window[name] !== 'function');
  if (fehlt.length) { console.error(`[RL Hub Ultimate] Partners are off, missing: ${fehlt.join()}`); return; }
  window.__rlhuPartner = true;

  const C = () => S.career, rl = () => C().rlhu, pt = () => rl().partner;
  const spieler = (id) => R.spieler(C(), id) || { name: '?' }, verein = () => R.meinClub(C());
  const name = (k) => MARKEN[k].n, geld = (n) => window.fmtMoney(n || 0);
  const datum = (tag) => new Intl.DateTimeFormat(ort(), { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${tag}T12:00Z`));
  const komma = (n) => new Intl.NumberFormat(ort(), { maximumFractionDigits: 1 }).format(n);
  const trainer = () => ((verein() || {}).manager || {}).name || t('The coach');
  // Prepared by this version of ultimate.js, in this version of the hub?
  const fertig = (s) => !!(s && s.career && s.career.rlhu && s.career.rlhu.hub === s.version && s.career.rlhu.v === R.STAND && s.career.rlhu.partner && s.career.rlhu.clubId === s.career.userTeamId);
  const imMatch = () => C().pendingMatch != null;

  // ---- Elements ----
  // An element with a class name of the hub and, if needed, our own ones: hub('div.mo-card.on', '.sp-breit', …)
  function hub(wahl, eigene, attr, ...kinder) {
    const [tag, ...klassen] = wahl.split('.'), el = h(tag + eigene, attr, ...kinder);
    el.className = [...klassen, el.className].join(' ').trim();
    return el;
  }
  // The hub does not mirror its windows for Arabic, only the text runs the other way.
  const dir = () => window.I18N.dir();
  const bild = (inhalt, box) => { const el = svg(inhalt, box); el.setAttribute('fill', 'currentColor'); return el; };
  const platte = (k, mitName) => hub('div.mo-mark', '.sp-platte', { style: { background: MARKEN[k].f, color: MARKEN[k].i } }, bild(MARKEN[k].m, '0 0 48 48'), mitName && h('bdi', { dir: 'ltr' }, name(k)));
  // Brand names stay as they are in every language.
  const eigen = (text) => h('bdi', { dir: 'ltr' }, text);
  const balken = (stand, ziel) => { const p = Math.min(100, Math.round(stand / ziel * 100)); return h(`div.sp-ba${p >= 100 ? '.sp-voll' : ''}`, { role: 'progressbar', 'aria-valuenow': p, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { width: `${p}%` } })); };

  // ---- Texts ----
  const zielText = ({ g, n, top }) => ({
    siege: () => (n > 1 ? t('Win {n} RLCS series', { n }) : t('Win an RLCS series')), tore: () => (n > 1 ? t('{n} goals in RLCS matches', { n }) : t('One goal in RLCS matches')),
    vorlagen: () => (n > 1 ? t('{n} assists in RLCS matches', { n }) : t('One assist in RLCS matches')), paraden: () => (n > 1 ? t('{n} saves in RLCS matches', { n }) : t('One save in RLCS matches')),
    platz: () => (top > 1 ? t('Reach the top {n} at an RLCS tournament', { n: top }) : n > 1 ? t('Win two RLCS tournaments') : t('Win an RLCS tournament')),
    follower: () => t('{n} new followers', { n: zahl(n) }), shows: () => t('Play {n} showmatches', { n }), rivale: () => (n > 1 ? t('Beat a rival {n} times', { n }) : t('Beat a rival')), scrims: () => t('Play {n} scrims', { n }),
  }[g]());
  const sucht = (k) => {
    const [art, n] = MARKEN[k].sucht;
    return {
      follower: () => t('looks for {n} followers', { n: zahl(n) }), wertung: () => t('looks for a rating of {n} or more', { n }), titel: () => t('looks for a tournament win this season'), mvp: () => t('looks for an event MVP this season'),
      major: () => t('looks for a start at a Major this season'), top: () => t('looks for a top {n} this season', { n }), rival: () => t('looks for a rivalry of {n} or more', { n }), shows: () => t('looks for {n} played showmatches', { n }),
      scrims: () => t('looks for {n} played scrims', { n }), camp: () => t('looks for a completed bootcamp'),
      region: () => (n === 'rest' ? t('looks for {n} followers outside Europe and America', { n: zahl(10000) }) : t('looks for {n} followers, only in {region}', { n: zahl(10000), region: t({ eu: 'Europe', na: 'North America', sam: 'South America' }[n]) })),
      kader: () => t('looks for {n} followers in the whole squad', { n: zahl(n) }), welt: () => t('looks for one of the best {n} clubs in the world', { n }), nichts: () => t('takes anybody'),
    }[art]();
  };
  // One sentence on how realistic the goals are.
  function hinweis(k, o) {
    const g = o.ziele[0].g, form = pt().form.ich, n = o.sicher;
    const zuletzt = { siege: 'Lately you won {a} series per tournament.', tore: 'Lately you scored {a} goals per tournament.', vorlagen: 'Lately you had {a} assists per tournament.', paraden: 'Lately you had {a} saves per tournament.', platz: 'Lately you finished in place {a} on average.' }[g];
    const satz = zuletzt ? [t('You are certain to play {n} RLCS tournaments until then.', { n }), form.length > 0 && t(zuletzt, { a: komma(P.form(rl(), 'ich', g)) })]
      : [{ follower: () => t('That is about {n} a month.', { n: zahl(Math.round(o.ziele[0].n / P.monate(k))) }), shows: () => t('Lost showmatches count as well.'), rivale: () => t('Showmatches and RLCS series against your rivals count.'), scrims: () => t('Lost scrims count as well.') }[g]()];
    return [...satz, t('If you miss the goal, only the bonus is lost.')].filter(Boolean).join(' ');
  }
  // The last event is stored as a key with raw values.
  function zuletztText(s) {
    const x = pt()[s].letztes;
    if (!x) return '';
    const { m, date, n, ...rest } = x.werte;
    return t(x.text, { ...rest, ...(m != null && { m: geld(m) }), ...(n != null && { n: zahl(n) }), ...(date && { date: datum(date) }) });
  }
  const bisTag = (tag) => { const n = R.tageBis(C().currentDate, tag); return n <= 0 ? t('ends today') : n === 1 ? t('ends tomorrow') : n <= 14 ? t('ends in {n} days', { n: zahl(n) }) : t('until {date}', { date: datum(tag) }); };
  const frist = (tag) => { const n = R.tageBis(C().currentDate, tag); return n <= 0 ? t('Offer valid until today') : n === 1 ? t('Offer valid until tomorrow') : t('Offer valid for {n} days', { n: zahl(n) }); };
  const art = (k) => (MARKEN[k].h ? t('Main partner') : t('Partner'));

  // ---- State of the window ----
  // wahl: 'p0' to 'p2' a place, 'o-…' an offer, 'alle' the list of all brands
  // seite: 'auftraege', 'ich' or 'club'. Not chosen yet: the jobs, or the partners as long as the hub has no jobs for this player.
  const anfang = (spiel) => ({ spiel, seite: null, wahl: { ich: null, club: null }, stufe: 1, weg: false });
  let ui = anfang(), laeuft = false, fehler = null;
  const gesperrt = () => !((S.player && S.player.sponsors) || {}).open;
  const seite = () => ui.seite || (gesperrt() ? 'ich' : 'auftraege');
  const offen = () => (fertig(S) ? P.offen(rl()) : 0);
  async function tu(aktion, danach) {
    if (laeuft) return;
    laeuft = true;
    let a;
    try { a = await window.hub.setDayNote({ day: 'rlhu', text: JSON.stringify(aktion) }); } catch (e) { a = { ok: false, error: String(e.message || e) }; }
    laeuft = false;
    const start = aktion.art === 'start';
    if (start && a && a.ok && !fertig(a)) a = { ok: false, error: t('This page could not be shown. The rest of the hub is not affected.') };
    if (a && a.ok) { S = a; fehler = null; Object.assign(ui, { stufe: 1, weg: false }); if (danach) danach(); } else if (start) fehler = (a && a.error) || '?'; else window.showToast((a && a.error) || '?', 'error');
    window.render();
  }
  const waehle = (s, was) => { Object.assign(ui, { stufe: 1, weg: false }); ui.wahl[s] = was; zeichne(`w-${was}`); };
  // If the selection is gone: the first thing that can be answered, otherwise the main place.
  function auswahl(s) {
    const x = pt()[s], da = (w) => w === 'alle' || /^p[012]$/.test(w || '') || x.angebote.some((o) => `o-${o.k}` === w);
    if (da(ui.wahl[s])) return ui.wahl[s];
    const i = x.plaetze.findIndex((v) => v && v.neu), o = x.angebote.find((a) => P.freierPlatz(rl(), a.k) != null);
    return (ui.wahl[s] = i >= 0 ? `p${i}` : o ? `o-${o.k}` : 'p0');
  }

  // ---- Left: cards like the jobs of the hub ----
  function karte(s, was, { klasse = '', eigene = '', breit, titel, klein, lohn, k, mehr }) {
    const an = auswahl(s) === was;
    return hub(`button.mo-card${an ? '.on' : ''}${klasse}`, `${breit ? '.sp-breit' : ''}${eigene}`, { 'data-f': `w-${was}`, 'aria-pressed': an ? 'true' : 'false', onclick: () => waehle(s, was) },
      hub('span.mo-card-text', '', { dir: dir() }, hub('span.mo-card-title', '', null, titel), mehr, hub('span.mo-card-away', '', null, klein), lohn != null && hub('span.mo-card-fee', '', null, geld(lohn), h('small', null, ` ${t('a month')}`))),
      hub('span.mo-card-art', '', null, k ? platte(k, true) : h('span.sp-leer', null, '+')));
  }
  function platzKarte(s, i) {
    const v = pt()[s].plaetze[i], breit = i === 0;
    if (!v) return karte(s, `p${i}`, { breit, eigene: '.sp-frei', titel: t('Place free'), klein: breit ? t('Main partner') : t('Partner') });
    const ziel = v.st === 'laeuft' ? P.zielJetzt(C(), rl(), v) : v.ziel, stand = v.st === 'laeuft' ? P.stand(C(), rl(), s, v) : v.erreicht || 0;
    const ergebnis = { geschafft: () => t('Goal reached.'), verfehlt: () => t('Goal missed'), ohne: () => t('No result') }[v.st];
    return karte(s, `p${i}`, { breit, klasse: v.st === 'laeuft' ? '.taken' : '', titel: zielText(ziel), klein: reihe(art(v.k), ergebnis ? ergebnis().replace(/\.$/, '') : bisTag(v.ende)), lohn: v.lohn, k: v.k, mehr: v.st === 'laeuft' && h('span.sp-fort', null, balken(stand, ziel.n), h('span', null, t('{a} of {b}', { a: zahl(Math.min(stand, ziel.n)), b: zahl(ziel.n) }))) });
  }
  function angebotKarte(s, o) {
    const voll = P.freierPlatz(rl(), o.k) == null, emp = s === 'club' && pt().club.empf === o.k, tage = R.tageBis(C().currentDate, o.bis);
    return karte(s, `o-${o.k}`, { klasse: voll ? '.resting' : '', titel: t(VORTEIL[o.v][1]), klein: reihe(art(o.k), voll ? t('Place taken') : emp ? t('Recommended') : tage > 1 ? t('{n} days left', { n: zahl(tage) }) : bisTag(o.bis)), lohn: o.lohn, k: o.k });
  }
  const marken = (s) => Object.keys(MARKEN).filter((k) => MARKEN[k].s === s);
  const weite = (k) => { const [hat, braucht] = P.interesse(C(), rl(), k); return Math.min(1, hat / braucht); };
  function karten(s) {
    const o = pt()[s].angebote;
    return [[0, 1, 2].map((i) => platzKarte(s, i)), o.map((x) => angebotKarte(s, x)), !o.length && h('p.sp-keine', null, t('There is no open offer at the moment. New ones come on Mondays, as long as a place is free.')),
      hub(`button.mo-card${auswahl(s) === 'alle' ? '.on' : ''}`, o.length % 2 ? '' : '.sp-breit', { 'data-f': 'w-alle', 'aria-pressed': auswahl(s) === 'alle' ? 'true' : 'false', onclick: () => waehle(s, 'alle') },
        hub('span.mo-card-text', '', { dir: dir() }, hub('span.mo-card-title', '', null, t('All brands')), hub('span.mo-card-away', '', null, t('Who looks for what')), hub('span.mo-card-fee', '', null, zahl(marken(s).length))),
        h('span.sp-reihe', null, marken(s).slice(0, 9).map((k) => platte(k))))];
  }

  // ---- Right: what is selected ----
  const fakt = (was, wert) => hub('div.mo-fact', '', null, h('span', null, was), h('b', null, wert));
  function kopf(k, lohn, unter, fakten, dringend) {
    return hub('div.mo-head', '', null,
      hub('div.mo-side', '', null, hub('div.mo-from', '', null, platte(k), hub('div.mo-from-text', '', null, hub('div.mo-from-brand', '', null, eigen(name(k))), hub('div.mo-from-job', '', null, t(MARKEN[k].br))))),
      hub('div.mo-money', '', null, hub('div.mo-fee-big', '', null, geld(lohn), h('small', null, ` ${t('a month')}`)), hub(`div.mo-closes-big${dringend ? '.urgent' : ''}`, '', null, unter)),
      hub('div.mo-who', '', null, hub('div.mo-who-text', '', null, hub('div.mo-facts', '', null, fakten))));
  }
  const gross = (f, text, tue, mehr = {}, klasse = '') => hub(`button.mo-accept${klasse}`, '', { 'data-f': f, onclick: tue, disabled: imMatch(), ...mehr }, hub('span.mo-accept-word', '', null, text));
  const klein = (f, text, tue) => h('button.sp-klein', { 'data-f': f, onclick: tue, disabled: imMatch() }, text);
  const fuss = (warnung, nebenbei, haupt) => hub('div.mo-foot-row', '', null, h('div.sp-neben', null, h('p', { dir: dir() }, warnung), nebenbei), haupt);
  const vorteil = (v) => h('p.sp-vorteil', null, h('b', null, t('What it brings you:')), ' ', t(VORTEIL[v][0]));
  const stufen = (o) => h('div.sp-stufen', { role: 'group', 'aria-label': t('What do you promise {name}?', { name: name(o.k) }) }, h('p', null, h('b', null, t('What do you promise {name}?', { name: name(o.k) }))),
    o.ziele.map((z, n) => h('button', { 'data-f': `stufe${n}`, 'aria-pressed': ui.stufe === n ? 'true' : 'false', onclick: () => { ui.stufe = n; zeichne(`stufe${n}`); } }, h('small', null, t(['Safe', 'Normal', 'Bold'][n])), h('b', null, zielText(z)), h('span', null, t('{m} bonus', { m: geld(P.bonus({ lohn: o.lohn, stufe: n })) })))));
  const lesen = (kopfteil, brief, fussteil) => hub('div.mo-read', '', null, kopfteil, hub('div.mo-mail', '', { 'data-rolle': 'brief', dir: dir() }, brief), fussteil);

  function angebotLesen(s, o) {
    const m = MARKEN[o.k], voll = P.freierPlatz(rl(), o.k) == null, tage = R.tageBis(C().currentDate, o.bis), club = s === 'club', emp = club && pt().club.empf === o.k;
    const oben = kopf(o.k, o.lohn, frist(o.bis), [fakt(art(o.k), t('{n} months', { n: P.monate(o.k) })), fakt(t('Contract until'), datum(o.ende))], tage <= 3);
    const besetzt = voll && (m.h ? t('The main place is taken at the moment') : t('Both small places are taken at the moment'));
    if (club) {
      return lesen(oben, [vorteil(o.v), h('p', null, t('Goal for the club: {goal}. The bonus would be {m}.', { goal: zielText(o.ziele[1]), m: geld(P.bonus({ lohn: o.lohn, stufe: 1 })) })),
        h('p', null, t('{name} signs with one partner every Monday. From 50 trust your recommendation decides, you have {n}.', { name: trainer(), n: zahl(C().trust || 0) }))],
      fuss(besetzt || t('The money goes to the club, the benefit to the whole team.'), null, gross('ja', emp ? t('Recommended') : t('Recommend'), () => tu({ art: 'p-empf', k: emp ? null : o.k }), { disabled: imMatch() || voll, 'aria-pressed': emp ? 'true' : 'false' }, emp ? '.taken' : '')));
    }
    const platz = P.freierPlatz(rl(), o.k);
    return lesen(oben, [h('p', null, reihe(t('Hello {name}', { name: spieler(C().userPlayerId).name }), t(m.brief, { rival: spieler(rl().rivalenListe[0]).name }))), vorteil(o.v), stufen(o)],
      fuss(besetzt || hinweis(o.k, o), klein('nein', t('Decline'), () => tu({ art: 'p-nein', k: o.k }, () => { ui.wahl.ich = null; })), gross('ja', t('Sign'), () => tu({ art: 'p-ja', k: o.k, stufe: ui.stufe }, () => { ui.wahl.ich = `p${platz}`; }), { disabled: imMatch() || voll })));
  }
  function vertragLesen(s, i, v) {
    const meins = s === 'ich', ziel = v.st === 'laeuft' ? P.zielJetzt(C(), rl(), v) : v.ziel, stand = v.st === 'laeuft' ? P.stand(C(), rl(), s, v) : v.erreicht || 0, weit = t('{a} of {b}', { a: zahl(Math.min(stand, ziel.n)), b: zahl(ziel.n) });
    const oben = kopf(v.k, v.neu ? v.neu.lohn : v.lohn, v.st === 'laeuft' ? bisTag(v.ende) : v.neu ? frist(v.bis) : t('Contract is over'), [v.neu ? fakt(art(v.k), t('{n} months', { n: P.monate(v.k) })) : v.st === 'laeuft' ? fakt(t('Payments left'), zahl(v.raten)) : fakt(art(v.k), weit), fakt(t('Bonus'), geld(P.bonus(v)))], v.st === 'laeuft' && R.tageBis(C().currentDate, v.ende) <= 14);
    const ende = () => tu({ art: 'p-ende', platz: i });
    if (v.st === 'laeuft') {
      const brief = [h('p', null, h('b', null, zielText(ziel))), h('div.sp-fort.sp-gross', null, balken(stand, ziel.n), h('span', null, weit)), h('p', null, stand >= ziel.n ? t('Goal reached. {m} bonus follow at the end of the contract.', { m: geld(P.bonus(v)) }) : t('If you reach the goal, there is a bonus of {m} at the end.', { m: geld(P.bonus(v)) })), vorteil(v.v)];
      if (!meins) return lesen(oben, brief, fuss(zuletztText(s), null, null));
      if (ui.weg) return lesen(oben, brief, fuss(t('Really end the contract? The bonus is gone then, and {name} will not be back for half a year.', { name: name(v.k) }), klein('doch', t('Keep it'), () => { ui.weg = false; zeichne('weg'); }), gross('ende', t('End it'), ende)));
      return lesen(oben, brief, fuss(zuletztText(s), klein('weg', t('End it'), () => { ui.weg = true; zeichne('doch'); }), null));
    }
    const ergebnis = { geschafft: () => [h('b.sp-gut', null, t('Goal reached.')), ' ', meins ? t('{m} bonus is on your account.', { m: geld(P.bonus(v)) }) : t('{m} bonus for the club.', { m: geld(P.bonus(v)) })], verfehlt: () => [h('b.sp-schlecht', null, t('Goal missed:')), ' ', weit, '. ', t('No bonus.')], ohne: () => t('No tournament in that time, so there is no result.') }[v.st]();
    if (!meins) return lesen(oben, [h('p', null, ergebnis), v.neu && h('p', null, t('{name} extends on Monday.', { name: trainer() }))], fuss(zuletztText(s), null, null));
    if (!v.neu) return lesen(oben, [h('p', null, ergebnis)], fuss(zuletztText(s), null, gross('frei', t('Clear the place'), ende)));
    return lesen(oben, [h('p', null, ergebnis, ' ', t('We would like to go on and pay 15 % more a month.')), vorteil(v.v), stufen(v.neu)],
      fuss(hinweis(v.k, v.neu), klein('frei', t('No, thanks'), ende), gross('ja', t('Extend'), () => tu({ art: 'p-weiter', platz: i, stufe: ui.stufe }))));
  }
  // Every brand with its benefit and what is still missing. Partners first, then offers, then whoever is interested.
  function alleLesen(s) {
    const x = pt()[s], heute = C().currentDate, da = new Set([...x.plaetze.filter((v) => v && !P.platzFrei(v)), ...x.angebote].map((v) => v.v));
    const zeilen = marken(s).map((k) => {
      const p = weite(k), partner = x.plaetze.some((v) => v && v.k === k && v.st === 'laeuft'), fragt = x.angebote.some((o) => o.k === k);
      const [rang, text, klasse] = partner ? [0, t('Partner'), '.sp-gut'] : fragt ? [1, t('is asking'), '.sp-neu'] : x.pause[k] > heute ? [4, t('again from {date}', { date: datum(x.pause[k]) }), ''] : p >= 1 && da.has(MARKEN[k].v) ? [3, t('benefit already there'), ''] : p >= 1 ? [2, t('interested'), ''] : [5, t('{n} %', { n: zahl(Math.floor(p * 100)) }), ''];
      return { k, p, rang: rang - p / 10, text, klasse };
    }).sort((a, b) => a.rang - b.rang || MARKEN[b.k].h - MARKEN[a.k].h || name(a.k).localeCompare(name(b.k)));
    return hub('div.mo-read', '', null, h('h3.sp-titel', null, t('All brands')), h('ul.sp-alle', { dir: dir(), tabindex: 0, 'aria-label': t('All brands'), 'data-rolle': 'marken' }, zeilen.map(({ k, p, text, klasse }) => h(`li${p < 1 ? '.sp-grau' : ''}`, null, platte(k),
      h('span', null, h('b', null, eigen(name(k)), ' ', h('i', null, reihe(t(MARKEN[k].br), MARKEN[k].h && t('Main partner')))), h('small', null, t(VORTEIL[MARKEN[k].v][1])), p < 1 && h('small', null, sucht(k))), h(`em${klasse}`, null, text)))));
  }
  function rechts(s) {
    const w = auswahl(s), x = pt()[s];
    if (w === 'alle') return alleLesen(s);
    if (w.startsWith('o-')) return angebotLesen(s, x.angebote.find((o) => `o-${o.k}` === w));
    const i = Number(w[1]);
    if (x.plaetze[i]) return vertragLesen(s, i, x.plaetze[i]);
    const lang = i === 0 ? t('A main partner stays for six months and pays the most.') : t('A partner stays for three months. You have two places for them.');
    return hub('div.mo-read', '', { dir: dir() }, h('h3.sp-titel', null, t('Place free')), h('p.sp-text', null, lang), h('p.sp-text', null, s === 'ich' ? t('Partners pay every month and bring a benefit. You are never away for them.') : t('The money goes to the club, the benefit to the whole team.')),
      !verein() && h('p.sp-text', null, t('Without a club nobody asks at the moment. It goes on as soon as you have signed somewhere. You take your own partners along to the new club.')), h('p.sp-text.sp-leise', null, zuletztText(s)));
  }

  // ---- Into the window of the hub ----
  const summe = (s) => pt()[s].plaetze.filter((v) => v && v.st === 'laeuft').reduce((n, v) => n + v.lohn, 0);
  const rot = (n) => n > 0 && h('span.sp-zahl', { 'aria-label': t('{n} open offers', { n: zahl(n) }) }, zahl(n));
  function reiter() {
    const club = verein(), knopf = (k, text, n) => h('button', { 'data-f': `s-${k}`, 'aria-pressed': seite() === k ? 'true' : 'false', onclick: () => { ui.seite = k; ui.weg = false; window.render(); } }, text, rot(n));
    return h('div.sp-reiter', { role: 'group', 'aria-label': t('Sponsors') }, knopf('auftraege', t('Jobs'), 0), knopf('ich', t('My partners'), offen()), knopf('club', (club && club.name) || t('Club'), 0),
      seite() !== 'auftraege' && fertig(S) && h('span.sp-summe', null, t('{m} a month', { m: geld(summe(seite())) })));
  }
  const fenster = () => document.querySelector('.two-blocks.media-screen');
  // fokus: which button gets the keyboard focus, otherwise the one that had it
  function zeichne(fokus) {
    const el = fenster();
    if (!el || !S || !S.career || !window.isPlayerMode()) return;
    const s = seite(), links = el.querySelector('.mo-cards'), feld = el.querySelector('.tb-scroll'), spalte = el.querySelector('.tb-col');
    const vorher = merke || lage(el), an = fokus || vorher.f;
    for (const r of [...spalte.children]) if (r.dataset.rlhu) r.remove();
    const titel = spalte.querySelector('.tb-title');
    if (titel && s !== 'auftraege') titel.textContent = t('Sponsors');
    const leiste = reiter();
    leiste.dataset.rlhu = '1';
    spalte.append(leiste);
    if (s === 'auftraege') {
      if (gesperrt()) { feld.replaceChildren(); links.replaceChildren(h('p.sp-keine', { dir: dir() }, t('Brands only come to players with {n} followers on Y.', { n: zahl(((S.player || {}).sponsors || {}).need || 50000) }))); }
    } else {
      try {
        if (!fertig(S)) {
          feld.replaceChildren();
          links.replaceChildren(h('div.sp-keine', null, h('p', null, fehler || t('Getting everything ready...')), fehler && h('button.sp-klein', { 'data-f': 'start', onclick: () => { fehler = null; tu({ art: 'start' }); } }, t('Try again'))));
          if (!fehler && !laeuft && !imMatch()) tu({ art: 'start' });
        } else if (s === 'club' && !verein()) {
          feld.replaceChildren();
          links.replaceChildren(h('div.sp-keine', null, h('p', null, h('b', null, t('You have no club at the moment.')), ' ', t('The partners of a club stay with the club. This page starts again with your next one.'))));
        } else {
          links.replaceChildren(...karten(s).flat().filter(Boolean));
          feld.replaceChildren(rechts(s));
        }
      } catch (e) {
        console.error('[RL Hub Ultimate] Partners', e);
        links.replaceChildren(h('p.sp-keine', null, t('This page could not be shown. The rest of the hub is not affected.')));
      }
    }
    const neu = el.querySelector('[data-rolle]');
    if (vorher.seite === s && s !== 'auftraege') links.scrollTop = vorher.karten;
    if (neu && vorher.seite === s && neu.dataset.rolle === vorher.rolle) neu.scrollTop = vorher.text;
    // If the button is gone, the selected card gets the focus.
    const ziel = an && (el.querySelector(`[data-f="${an}"]`) || (s !== 'auftraege' && el.querySelector(`[data-f="w-${ui.wahl[s]}"]`)));
    if (ziel) ziel.focus({ preventScroll: true });
    gezeigt = s;
  }
  // Where the window is right now: the button with the focus and how far the cards and the text are scrolled
  function lage(el) {
    const text = el.querySelector('[data-rolle]');
    return { seite: gezeigt, f: el.contains(document.activeElement) ? document.activeElement.dataset.f : null, karten: el.querySelector('.mo-cards').scrollTop, rolle: text && text.dataset.rolle, text: text ? text.scrollTop : 0 };
  }
  let gezeigt = null, merke = null; // merke: the position before the hub drew everything again

  const huelle = (was, f) => { const alt = window[was]; window[was] = function (...a) { return f(() => alt.apply(this, a)); }; };
  // Our pages use the frame of the hub's window, the cards come after it has been drawn.
  huelle('mediaWindowHtml', (alt) => {
    if (!window.isPlayerMode() || seite() === 'auftraege') return alt();
    return `<div class="two-blocks media-screen rlhu-sp-fenster"><button class="ow-close tb-close" data-action="big-close" aria-label="×">&times;</button><div class="tb-light"><div class="tb-col"><div class="tb-title"></div></div><div class="mo-cards"></div></div><div class="tb-dark"><div class="tb-scroll"></div></div></div>`;
  });
  // The hub locks the panel below 50,000 followers. Our partners start much earlier.
  huelle('agencySponsorsPanelHtml', (alt) => {
    if (!window.isPlayerMode() || !gesperrt()) return alt();
    return window.fifaPanelHtml({ title: t('Sponsors'), cls: 'clickable agency-panel', attrs: ' data-action="see-all" data-key="media" role="button" tabindex="0"', body: '' });
  });
  huelle('render', (alt) => {
    if (S && S.saveId !== ui.spiel) { ui = anfang(S.saveId); fehler = null; }
    const el = fenster();
    merke = el && lage(el);
    const r = alt();
    try {
      if (!fenster()) Object.assign(ui, { stufe: 1, weg: false });
      zeichne();
      merke = null;
      const titel = document.querySelector('.agency-panel[data-key="media"] .panel-title');
      if (titel && window.isPlayerMode() && !titel.querySelector('.rlhu-sp-zahl')) { const n = rot(offen()); if (n) titel.append(n); }
    } catch (e) { console.error('[RL Hub Ultimate] Partners', e); }
    return r;
  });
  if (typeof S !== 'undefined' && S && S.career) window.render();
}
