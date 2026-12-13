({ regeln: R, partner: P, marken: MARKEN, vorteil: VORTEIL, bausteine }) => {
  // The page "Partners" in the profile window (profil.js opens it). Decides nothing itself: goals and pay are in the save, every action goes to ultimate.js.
  const { t, ort, zahl, geld, reihe, h, svg } = bausteine;
  const C = () => S.career, rl = () => C().rlhu, pt = () => rl().partner;
  const spieler = (id) => R.spieler(C(), id) || { name: '?' }, verein = () => R.meinClub(C());
  const name = (k) => MARKEN[k].n;
  const datum = (tag) => new Intl.DateTimeFormat(ort(), { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${tag}T12:00Z`));
  const komma = (n) => new Intl.NumberFormat(ort(), { maximumFractionDigits: 1 }).format(n);
  const trainer = () => ((verein() || {}).manager || {}).name || t('The coach');
  // Prepared by this version of ultimate.js, in this version of the hub?
  const fertig = (s) => !!(s && s.career && s.career.rlhu && s.career.rlhu.hub === s.version && s.career.rlhu.v === R.STAND && s.career.rlhu.partner);
  const imMatch = () => C().pendingMatch != null;

  const IC = {
    extra: 'M13 2 4 14h7l-1 8 9-12h-7z', uhr: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1 4h2.200v5.400l3.800 2.200-1.100 1.900-4.900-2.900z', ok: 'm9.500 18.500-6-6 2.100-2.100 3.900 3.900 9-9 2.100 2.100z',
    ziel: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 3.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
    nein: 'M6.300 4.200 12 9.900l5.700-5.700 2.100 2.100-5.700 5.700 5.700 5.700-2.100 2.100-5.700-5.700-5.700 5.700-2.100-2.100L9.900 12 4.200 6.300z',
  };
  const bild = (inhalt, box, klasse) => { const el = svg(inhalt, box); el.setAttribute('fill', 'currentColor'); if (klasse) el.setAttribute('class', `rlhu-${klasse}`); return el; };
  const ic = (n) => bild(`<path fill-rule="evenodd" d="${IC[n]}"/>`, '0 0 24 24', 'sp-ic');
  const mark = (k, klasse = '') => h(`span.sp-mk${klasse}`, { style: { '--f': MARKEN[k].f, '--i': MARKEN[k].i } }, bild(MARKEN[k].m, '0 0 48 48'));
  // Brand names stay as they are in every language.
  const eigen = (text) => h('bdi', { dir: 'ltr' }, text);

  // ---- Texts ----
  const zielText = ({ g, n, top }) => ({
    siege: () => t('Win {n} RLCS series', { n }), tore: () => t('{n} goals in RLCS matches', { n }), vorlagen: () => t('{n} assists in RLCS matches', { n }), paraden: () => t('{n} saves in RLCS matches', { n }),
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

  // ---- State of the page ----
  const ui = { seite: 'ich', liste: 'angebote', offen: null, stufe: 1, weg: null, neu: null };
  let wurzel = null, laeuft = false, fehler = null, melden = () => {};
  async function tu(aktion, danach = {}) {
    if (laeuft) return;
    laeuft = true;
    let a;
    try { a = await window.hub.setDayNote({ day: 'rlhu', text: JSON.stringify(aktion) }); } catch (e) { a = { ok: false, error: String(e.message || e) }; }
    laeuft = false;
    const start = aktion.art === 'start';
    if (start && a && a.ok && !fertig(a)) a = { ok: false, error: t('This page could not be shown. The rest of the hub is not affected.') };
    if (a && a.ok) { S = a; fehler = null; Object.assign(ui, { weg: null }, danach); } else fehler = (a && a.error) || '?';
    // The money in the header of the hub has changed as well.
    if (a && a.ok && typeof window.render === 'function') window.render();
    melden();
    zeichne(danach.fokus);
  }
  const knopf = (klasse, f, inhalt, tue, mehr = {}) => h(`button.sp-b${klasse}`, { 'data-f': f, onclick: tue, disabled: imMatch(), ...mehr }, inhalt);
  const geldBlock = (m, darunter = t('a month')) => h('div.sp-geld', null, h('b', null, geld(m)), h('small', null, darunter));
  const balken = (stand, ziel, text) => { const p = Math.min(100, Math.round(stand / ziel * 100)); return h(`div.sp-ba${p >= 100 ? '.sp-fertig' : ''}`, { role: 'progressbar', 'aria-valuenow': p, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': text }, h('i', { style: { width: `${p}%` } })); };
  const mini = (p) => h('span.sp-mini', { role: 'img', 'aria-label': t('{n} %', { n: zahl(Math.round(p * 100)) }) }, h('i', { style: { width: `${Math.round(p * 100)}%` } }));
  const oeffne = (was) => { Object.assign(ui, { offen: was, stufe: 1, weg: null }); zeichne('brief'); };

  // ---- Left: the three places ----
  function karte(s, i) {
    const v = pt()[s].plaetze[i], haupt = i === 0, klasse = `article.sp-vk${haupt ? '.sp-haupt' : ''}${ui.neu === `${s}${i}` ? '.sp-neu' : ''}`, art = haupt ? t('Main partner') : t('Partner');
    if (!v) return h(`${klasse}.sp-leer`, null, h('small.sp-art', null, art), h('p', null, t('Place free')));
    const m = MARKEN[v.k], meins = s === 'ich', frage = meins && ui.weg === i, ziel = v.st === 'laeuft' ? P.zielJetzt(C(), rl(), v) : v.ziel, stand = v.st === 'laeuft' ? P.stand(C(), rl(), s, v) : v.erreicht || 0;
    const weit = t('{a} of {b}', { a: zahl(Math.min(stand, ziel.n)), b: zahl(ziel.n) }), weiter = () => meins && v.neu && h('div.sp-kn', null, knopf('.sp-haupt', `weiter${i}`, t('Extend'), () => oeffne(`v${i}`)), knopf('', `frei${i}`, t('No, thanks'), () => tu({ art: 'p-ende', platz: i }, { fokus: `platz${i}` })));
    let fuss;
    if (v.st === 'geschafft') fuss = h('div.sp-ende.sp-gut', null, h('p', null, ic('ok'), h('span', null, h('b', null, t('Goal reached.')), ' ', meins ? t('{m} bonus is on your account.', { m: geld(P.bonus(v)) }) : t('{m} bonus for the club.', { m: geld(P.bonus(v)) }))), weiter(), !meins && v.neu && h('p.sp-le', null, t('{name} extends on Monday.', { name: trainer() })));
    else if (v.st === 'ohne') fuss = h('div.sp-ende', null, h('p', null, t('No tournament in that time, so there is no result.')), weiter(), !meins && v.neu && h('p.sp-le', null, t('{name} extends on Monday.', { name: trainer() })));
    else if (v.st === 'verfehlt') fuss = h('div.sp-ende.sp-schlecht', null, h('p', null, ic('nein'), h('span', null, h('b', null, t('Goal missed:')), ' ', weit, '. ', t('No bonus.'))), meins && h('div.sp-kn', null, knopf('', `frei${i}`, t('Clear the place'), () => tu({ art: 'p-ende', platz: i }, { fokus: `platz${i}` }))));
    else if (frage) fuss = h('div.sp-ende', null, h('p', null, t('Really end the contract? The bonus is gone then.')), h('div.sp-kn', null, knopf('', `ende${i}`, t('End it'), () => tu({ art: 'p-ende', platz: i }, { fokus: `platz${i}` })), knopf('', `doch${i}`, t('Keep it'), () => { ui.weg = null; zeichne(`weg${i}`); })));
    else {
      const rest = R.tageBis(C().currentDate, v.ende);
      fuss = h('div.sp-fu', null, h(`span${rest <= 14 ? '.sp-bald' : ''}`, null, ic('uhr'), rest <= 0 ? t('ends today') : rest === 1 ? t('ends tomorrow') : rest <= 14 ? t('ends in {n} days', { n: zahl(rest) }) : t('until {date}', { date: datum(v.ende) })),
        h('span', null, stand >= ziel.n ? t('Bonus is safe:') : t('Bonus:'), ' ', h('b', null, geld(P.bonus(v)))), meins && h('button.sp-weg', { 'data-f': `weg${i}`, disabled: imMatch(), 'aria-label': t('End the contract with {name}', { name: m.n }), onclick: () => { ui.weg = i; zeichne(`doch${i}`); } }, t('End it')));
    }
    return h(klasse, null, h('header', null, mark(v.k, haupt ? '.sp-gr' : ''), h('div', null, h('small.sp-art', null, art), h('b.sp-na', null, eigen(m.n)), h('small', null, t(m.br))), geldBlock(v.lohn)),
      h('p.sp-ex', null, ic('extra'), h('span', null, t(VORTEIL[v.v][haupt ? 0 : 1]))),
      v.st === 'laeuft' && !frage && h('div.sp-zi', null, h('div.sp-zz', null, ic('ziel'), h('span', null, zielText(ziel)), h('b', null, weit)), balken(stand, ziel.n, zielText(ziel))), fuss);
  }

  // ---- Right: offers, brands, the letter ----
  function angebot(s, o) {
    const m = MARKEN[o.k], club = s === 'club', voll = P.freierPlatz(rl(), o.k) == null, emp = club && pt().club.empf === o.k, tage = R.tageBis(C().currentDate, o.bis);
    const zeile = voll ? (m.h ? t('The main place is taken at the moment') : t('Both small places are taken at the moment'))
      : reihe(m.h ? t('Main partner for {n} months', { n: P.monate(o.k) }) : t('Partner for {n} months', { n: P.monate(o.k) }), !club && (tage > 0 ? t('offer valid for {n} days', { n: zahl(tage) }) : t('offer valid until today')));
    const kern = [mark(o.k), h('span.sp-an', null, h('b', null, eigen(m.n), ' ', h('i', null, t(m.br))), h('small', null, zeile), h('small.sp-exk', null, ic('extra'), t(VORTEIL[o.v][1]))), geldBlock(o.lohn)];
    if (!club) return h('li', null, h('button.sp-ang', { 'data-f': `o-${o.k}`, disabled: voll || imMatch(), onclick: () => oeffne(o.k) }, kern));
    return h(`li.sp-ang.sp-club${emp ? '.sp-emp' : ''}`, null, kern, knopf(emp ? '.sp-an2' : '', `e-${o.k}`, emp ? t('Recommended') : t('Recommend'), () => tu({ art: 'p-empf', k: emp ? null : o.k }), { 'aria-pressed': emp ? 'true' : 'false', disabled: voll || imMatch() }));
  }
  const weite = (k) => { const [hat, braucht] = P.interesse(C(), rl(), k); return Math.min(1, hat / braucht); };
  const marken = (s) => Object.keys(MARKEN).filter((k) => MARKEN[k].s === s);
  function beobachter(s) {
    const x = pt()[s], anzahl = x.angebote.length ? Math.max(0, Math.floor((s === 'club' ? 3 : 5) - x.angebote.length * (s === 'club' ? 1 : 1.3))) : 5;
    const liste = marken(s).map((k) => ({ k, p: weite(k) })).filter(({ k, p }) => p < 1 && (p > 0 || MARKEN[k].sucht[0] !== 'region') && !x.plaetze.some((v) => v && v.k === k)).sort((a, b) => b.p - a.p).slice(0, anzahl);
    return liste.length > 0 && [h('h4.sp-bh', null, t('Not interested yet')), h('ul.sp-beo', null, liste.map(({ k, p }) => h('li', null, mark(k, '.sp-kl.sp-grau'), h('span', null, h('b', null, eigen(name(k))), ' ', h('small', null, sucht(k))), mini(p))))];
  }
  // Every brand with its benefit and what is still missing. Partners first, then offers, then whoever is interested.
  function alle(s) {
    const x = pt()[s], heute = C().currentDate, da = new Set([...x.plaetze.filter((v) => v && !P.platzFrei(v)), ...x.angebote].map((v) => v.v));
    const zeilen = marken(s).map((k) => {
      const p = weite(k), partner = x.plaetze.some((v) => v && v.k === k && v.st === 'laeuft'), fragt = x.angebote.some((o) => o.k === k);
      const [rang, text, klasse] = partner ? [0, t('Partner'), '.sp-gut'] : fragt ? [1, t('is asking'), '.sp-an2'] : x.pause[k] > heute ? [4, t('again from {date}', { date: datum(x.pause[k]) }), ''] : p >= 1 && da.has(MARKEN[k].v) ? [3, t('benefit already there'), ''] : p >= 1 ? [2, t('interested'), '.sp-hell'] : [5, '', ''];
      return { k, p, rang: rang - p / 10, text, klasse };
    }).sort((a, b) => a.rang - b.rang || MARKEN[b.k].h - MARKEN[a.k].h || name(a.k).localeCompare(name(b.k)));
    return h('ul.sp-alle', { tabindex: 0, 'aria-label': t('All brands'), 'data-rolle': 'marken' }, zeilen.map(({ k, p, text, klasse }) => h('li', null, mark(k, p < 1 ? '.sp-kl.sp-grau' : '.sp-kl'),
      h('span', null, h('b', null, eigen(name(k)), ' ', h('i', null, reihe(t(MARKEN[k].br), MARKEN[k].h && t('Main partner')))), h('small', null, p < 1 ? sucht(k) : t(VORTEIL[MARKEN[k].v][1]))), p < 1 ? mini(p) : h(`em${klasse}`, null, text))));
  }
  function brief() {
    const verl = /^v\d$/.test(ui.offen), i = verl ? Number(ui.offen[1]) : null, v = verl ? pt().ich.plaetze[i] : null, o = verl ? v && v.neu : pt().ich.angebote.find((a) => a.k === ui.offen);
    if (!o) { ui.offen = null; return null; }
    const m = MARKEN[o.k], zu = () => { ui.offen = null; zeichne(verl ? `weiter${i}` : `o-${o.k}`); };
    const gruss = reihe(t('Hello {name}', { name: spieler(C().userPlayerId).name }), verl ? t('that went well with us. We would like to go on and pay 15 % more a month.') : t(m.brief, { rival: spieler(rl().rivalenListe[0]).name }));
    const fertigOeffnen = (platz) => ({ offen: null, neu: `ich${platz}`, fokus: `platz${platz}` });
    return h('section.sp-brief', { 'aria-label': t('Offer from {name}', { name: m.n }) },
      h('header', null, mark(o.k), h('div', null, h('b.sp-na', null, eigen(m.n)), h('small', null, t(m.br))), geldBlock(o.lohn, t('a month, until {date}', { date: datum(o.ende) })), h('button.sp-zu', { 'data-f': 'brief', 'aria-label': t('Close the offer'), onclick: zu }, '×')),
      h('p.sp-text', null, gruss), h('p.sp-ex', null, ic('extra'), h('span', null, h('b', null, t('What it brings you:')), ' ', t(VORTEIL[o.v][0]))),
      h('div.sp-st', { role: 'group', 'aria-label': t('What do you promise {name}?', { name: m.n }) }, h('p', null, t('What do you promise {name}?', { name: m.n })),
        o.ziele.map((z, n) => h('button', { 'data-f': `stufe${n}`, 'aria-pressed': ui.stufe === n ? 'true' : 'false', onclick: () => { ui.stufe = n; zeichne(`stufe${n}`); } }, h('small', null, t(['Safe', 'Normal', 'Bold'][n])), h('b', null, zielText(z)), h('span', null, t('{m} bonus', { m: geld(P.bonus({ lohn: o.lohn, stufe: n })) }))))),
      h('p.sp-hin', null, hinweis(o.k, o)), fehler && h('p.sp-fehler', { role: 'alert' }, fehler),
      h('div.sp-kn', null, verl
        ? [knopf('.sp-haupt', 'ja', t('Extend'), () => tu({ art: 'p-weiter', platz: i, stufe: ui.stufe }, fertigOeffnen(i))), knopf('', 'spaeter', t('Later'), zu, { disabled: false })]
        : [knopf('.sp-haupt', 'ja', t('Sign'), () => tu({ art: 'p-ja', k: o.k, stufe: ui.stufe }, fertigOeffnen(P.freierPlatz(rl(), o.k)))), knopf('', 'nein', t('Decline'), () => tu({ art: 'p-nein', k: o.k }, { offen: null, fokus: 'angebote' }))]));
  }
  function rechts(s) {
    const b = s === 'ich' && ui.offen && brief();
    if (b) return b;
    if (s === 'ich' && !verein()) return h('section.bx.sp-re', null, h('h4', null, t('Offers')), h('p.sp-le', null, t('Without a club nobody asks at the moment. It goes on as soon as you have signed somewhere. You take your own partners along to the new club.')));
    const o = pt()[s].angebote, liste = ui.liste === 'alle', wahl = (k, text) => h('button', { 'data-f': k, 'aria-pressed': ui.liste === k ? 'true' : 'false', onclick: () => { ui.liste = k; zeichne(k); } }, text);
    return h('section.bx.sp-re', null, h('h4', null, liste ? t('All brands') : t('Offers'), h('span.seg', null, wahl('angebote', o.length ? `${t('Offers')} (${zahl(o.length)})` : t('Offers')), wahl('alle', `${t('All brands')} (${zahl(marken(s).length)})`))),
      liste ? alle(s) : [
        o.length ? h('ul.sp-liste', null, o.map((x) => angebot(s, x))) : h('p.sp-le', null, t('There is no open offer at the moment. New ones come on Mondays, as long as a place is free.')),
        o.length > 0 && s === 'club' && h('p.sp-hin', null, t('{name} signs with one partner every Monday. From 50 trust your recommendation decides, you have {n}.', { name: trainer(), n: zahl(C().trust || 0) })), beobachter(s)]);
  }

  // ---- The whole page ----
  function kasse(s) {
    const summe = pt()[s].plaetze.filter((v) => v && v.st === 'laeuft').reduce((n, v) => n + v.lohn, 0), ich = spieler(C().userPlayerId);
    if (s === 'ich') return h('p.sp-kasse', null, h('b', null, geld(summe)), ' ', t('a month from partners'), verein() && h('span', null, t('plus {a} wage and {b} from Y', { a: geld(Math.round((ich.wage || 0) * 52 / 1200) * 100), b: geld(Math.round((ich.followers || 0) * 0.045)) })));
    return verein() && h('p.sp-kasse', null, h('b', null, geld(summe)), ' ', t('a month for the club funds'), typeof S.sponsor === 'number' && h('span', null, t('plus {m} sponsorship at the end of the season', { m: geld(S.sponsor) })));
  }
  function inhalt() {
    if (!fertig(S)) return [h('div.sp-ohne', null, h('b', null, t('Partners')), h('p', null, fehler || t('Getting everything ready...')), fehler && knopf('.sp-haupt', 'start', t('Try again'), () => { fehler = null; tu({ art: 'start' }); }))];
    const s = ui.seite, club = verein(), seite = (k, text) => h('button', { 'data-f': `s-${k}`, 'aria-pressed': s === k ? 'true' : 'false', onclick: () => { Object.assign(ui, { seite: k, offen: null, weg: null }); zeichne(`s-${k}`); } }, text);
    const oben = h('div.sp-oben', null, h('div.seg.sp-um', { role: 'group', 'aria-label': t('Whose partners') }, seite('ich', t('My partners')), seite('club', club ? club.name : t('Club'))), kasse(s));
    if (s === 'club' && !club) return [oben, h('div.sp-ohne', null, h('b', null, t('You have no club at the moment')), h('p', null, t('The partners of a club stay with the club. This page starts again with your next one.')))];
    return [oben, h('p.sp-log', { 'aria-live': 'polite' }, fehler && !ui.offen ? fehler : zuletztText(s)), h('div.sp-gi', null, h('div.sp-li', null, [0, 1, 2].map((i) => karte(s, i))), rechts(s))];
  }
  // fokus: which button gets the keyboard focus, otherwise the one that had it
  function zeichne(fokus) {
    if (!wurzel) return;
    const an = wurzel.contains(document.activeElement) ? document.activeElement.dataset.f : null, liste = wurzel.querySelector('[data-rolle]'), oben = liste ? liste.scrollTop : 0;
    try {
      const teile = inhalt().filter(Boolean);
      wurzel.className = `rlhu-sp-a${teile.length < 3 ? ' rlhu-sp-kurz' : ''}`;
      wurzel.replaceChildren(...teile);
    } catch (e) {
      console.error('[RL Hub Ultimate] Partners', e);
      wurzel.className = 'rlhu-sp-a rlhu-sp-kurz';
      wurzel.replaceChildren(h('div.sp-ohne', null, h('p', null, t('This page could not be shown. The rest of the hub is not affected.'))));
    }
    ui.neu = null;
    const neu = wurzel.querySelector('[data-rolle]');
    if (neu) neu.scrollTop = oben;
    const ziel = [fokus, an].filter(Boolean).map((f) => wurzel.querySelector(`[data-f="${f}"]`)).find(Boolean) || (fokus && wurzel.querySelector('[aria-pressed="true"]'));
    if (ziel) ziel.focus({ preventScroll: true });
  }

  return {
    // neu: is called whenever the red number may have changed
    seite(neu) {
      melden = neu || (() => {});
      Object.assign(ui, { seite: 'ich', liste: 'angebote', offen: null, stufe: 1, weg: null, neu: null });
      fehler = null;
      wurzel = h('div.sp-a');
      wurzel.taste = (e) => { if (e.key !== 'Escape' || !ui.offen) return; e.preventDefault(); const f = ui.offen; ui.offen = null; zeichne(/^v\d$/.test(f) ? `weiter${f[1]}` : `o-${f}`); };
      wurzel.sichtbar = () => { zeichne(); if (!fertig(S) && !imMatch()) tu({ art: 'start' }); };
      return wurzel;
    },
    // The red number on the tab and on the nameplate
    offen: () => (typeof S !== 'undefined' && fertig(S) ? P.offen(S.career.rlhu) : 0),
  };
}
