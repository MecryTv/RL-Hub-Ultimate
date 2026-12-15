({ regeln: R, kanal: K, leute: { LEUTE, KOMMENTARE, ZUSCHAUER }, bausteine }) => {
  // The video channel in the hub's tab "Socials" and the own staff in the tab "Agency". Decides nothing itself: the rules are in kanal.js, every action goes to ultimate.js.
  // Our pages take the place of the hub's page below its tabs. S is the hub's current data, tab the open tab.
  if (window.__rlhuKanal) return;
  const { VOR, sprache, t, ort, zahl, geld, h, einzeln, bild: foto, ersatz, svg, gesicht } = bausteine;
  const noetig = ['render', 'tabInnerHtml', 'socialsHtml', 'agencyHtml', 'fifaPanelHtml', 'isPlayerMode', 'fmtFollowers', 'showToast'];
  const fehlt = noetig.filter((name) => typeof window[name] !== 'function');
  if (fehlt.length) { console.error(`[RL Hub Ultimate] Videos and staff are off, missing: ${fehlt.join()}`); return; }
  window.__rlhuKanal = true;

  const ICON = {
    cutter: '<circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.6 8.6 20 18M8.6 15.4 20 6"/>', thumb: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4 3 2 4-4 4 4"/>',
    social: '<path d="M4 10v4h3l8 4V6L7 10H4zM18 9c1.6 1.6 1.6 4.4 0 6M8 14v5h3v-3.6"/>', analyst: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M8 12.5l2-2.5 1.6 1.4L13.5 9"/>',
    schloss: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', zurueck: '<path d="m14 6-6 6 6 6"/>', auge: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    abo: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c.8-4 3.7-6 7.5-6s6.7 2 7.5 6"/>', geld: '<circle cx="12" cy="12" r="9"/><path d="M15 8.5c-.7-.9-1.8-1.3-3-1.3-1.7 0-3 .9-3 2.3 0 3.2 6.2 1.5 6.2 4.8 0 1.5-1.4 2.5-3.2 2.5-1.4 0-2.6-.5-3.4-1.5M12 5.5v13"/>',
  };
  const icon = (name) => { const el = svg(ICON[name], '0 0 24 24'); el.setAttribute('class', `${VOR}ic`); return el; };
  const JOB = {
    cutter: ['Editor', 'Makes a video after every tournament, and once a month after a showmatch. Without an editor nothing appears.'],
    thumb: ['Thumbnail designer', 'Shows you three pictures for every video. You choose one.'],
    social: ['Social media manager', 'Writes posts for you and promotes your videos and showmatches.'],
    analyst: ['Analyst', 'Prepares you for opponents from your next group. You are stronger against them.'],
  };
  const STUFE = ['Beginner', 'Experienced', 'Pro'];
  const ART = {
    reiss: ['Sensational', 'Many click, but fewer of them stay as subscribers.'], ehrlich: ['Honest', 'Fewer clicks, but more people stay.'], rival: ['With the rival', 'A good middle, and {name} will see it.'],
  };
  const RUNDE = { group: 'Group stage', upper: 'Upper bracket', lower: 'Lower bracket', quarter: 'Quarter-final', semi: 'Semi-final', final: 'Final' };

  const C = () => S.career, rl = () => C().rlhu, kanal = () => rl().kanal, team = () => rl().team, heute = () => C().currentDate;
  const ich = () => R.spieler(C(), C().userPlayerId) || { name: '?' };
  const tagText = (tag, o = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(ort(), { ...o, timeZone: 'UTC' }).format(new Date(`${tag}T12:00Z`));
  const prozent = (n, vorzeichen = 'exceptZero') => h('bdi', { dir: 'ltr' }, new Intl.NumberFormat(ort(), { style: 'percent', signDisplay: vorzeichen, maximumFractionDigits: 1 }).format(n / 100));
  const plus = (n) => h('bdi', { dir: 'ltr' }, `+${n}`);
  // About: two digits are enough for a number nobody knows yet.
  const rund = (n) => { const s = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1); return zahl(Math.round(n / s) * s); };
  const vorn = (name) => name.split(' ')[0];
  const dran = (an) => ({ 'aria-pressed': an ? 'true' : 'false' });
  const titel = (x, art, riv) => { const [text, werte] = K.titel(x, art, riv); return t(text, werte); };
  // Prepared by this version of ultimate.js, in this version of the hub?
  const fertig = (s) => !!(s && s.career && s.career.rlhu && s.career.rlhu.hub === s.version && s.career.rlhu.v === R.STAND && s.career.rlhu.kanal && s.career.rlhu.team && s.career.rlhu.clubId === s.career.userTeamId);
  // Frozen while a match is running, the hub refuses everything then anyway.
  const imMatch = () => C().pendingMatch != null;
  const stufeVon = (r) => (fertig(S) ? team().leute[r] : null);

  // ---- State of the pages ----
  // seite: 'kanal' in Socials, 'team' in the agency, null: the page of the hub. Never remembered.
  const anfang = () => ({ seite: null, bild: 'reiss', weg: null, fokus: null });
  let ui = anfang(), spiel = null, laeuft = false, fehler = null;
  const amOrt = () => { try { return window.isPlayerMode() && (ui.seite === 'kanal' ? tab === 'socials' : ui.seite === 'team' && (tab === 'agency' || tab === 'inbox')); } catch { return false; } };
  async function tu(aktion, fokus) {
    if (laeuft) return;
    laeuft = true;
    let a;
    try { a = await window.hub.setDayNote({ day: 'rlhu', text: JSON.stringify(aktion) }); } catch (e) { a = { ok: false, error: String(e.message || e) }; }
    laeuft = false;
    const start = aktion.art === 'start';
    if (start && a && a.ok && !fertig(a)) a = { ok: false, error: t('This page could not be shown. The rest of the hub is not affected.') };
    if (a && a.ok) { S = a; fehler = null; Object.assign(ui, { weg: null, fokus }); } else if (start) fehler = (a && a.error) || '?'; else window.showToast((a && a.error) || '?', 'error');
    window.render();
  }
  function gehe(seite, fokus) {
    Object.assign(ui, { seite, weg: null, fokus });
    if (seite === 'team') tab = 'agency';
    window.render();
  }
  const knopf = (klasse, f, tue, mehr, ...kinder) => h(`button.${klasse}`, { 'data-f': f, disabled: imMatch(), onclick: tue, ...mehr }, ...kinder);

  // ---- Pictures of the videos. Every size in them is a part of their own width. ----
  const plakette = (id, name, klasse = 'lo') => {
    const c = R.club(C(), id), ohne = () => h('em', null, name || (c || {}).name || '?');
    if (!c || !c.logo) return ohne();
    const img = foto(logoSrc(c.logo), 'lgi');
    // Light logos need a dark plate.
    return ersatz(img, h(`span.${klasse}${(S.logoLums || {})[c.logo] > 0.72 ? '.dunkel' : ''}`, null, img), ohne);
  };
  function arena(x) {
    const art = S.art || {}, alle = (art.backgrounds || []).filter((b) => b !== art.backgroundLight), e = (C().events || []).find((y) => y.name === x.name) || { name: x.name };
    return (typeof window.eventBackground === 'function' && window.eventBackground(e)) || alle[Math.floor(R.zufall(`${x.name}|${x.tag}`) * alle.length)] || null;
  }
  const ANZAHL = { t: ['One goal', 'Two goals', '{n} goals'], v: ['One assist', 'Two assists', '{n} assists'], p: ['One save', 'Two saves', '{n} saves'] };
  const leistung = (x) => new Intl.ListFormat(ort(), { type: 'conjunction' }).format(Object.keys(ANZAHL).filter((k) => x[k] > 0).map((k) => t(ANZAHL[k][Math.min(x[k], 3) - 1], { n: zahl(x[k]) })));
  const GROSS = { t: ['TWO GOALS', '{n} GOALS'], p: ['{n} SAVES', '{n} SAVES'], v: ['TWO ASSISTS', '{n} ASSISTS'] };
  // Big words get smaller when they are long. --l is the length of the longest part that stays in one line.
  const wort = (klasse, text, ganz) => h(`b.${klasse}`, { dir: window.I18N.dir(), style: { '--l': Math.max(...(ganz ? [text] : text.split(' ')).map((w) => w.length)), '--g': text.length } }, text);
  function bild(x, art, riv) {
    const bg = arena(x), selbst = () => gesicht(C().userPlayerId, ich().name, true, 'av');
    const inhalt = {
      reiss: () => {
        const [was, n] = K.staerkste(x), pfeil = svg('<path d="M4 30C14 8 34 6 46 16l4-9 6 22-22-2 8-5C32 14 18 18 12 34z"/>', '0 0 60 40');
        pfeil.setAttribute('class', `${VOR}ka-pf`);
        return [h('i.strahl'), wort('g1', was ? t(GROSS[was][n === 2 ? 0 : 1], { n: zahl(n) }) : t('WOW'), true), wort('g2', was ? t('IN ONE MATCH?!') : t('WHAT A MATCH?!')), selbst(), pfeil];
      },
      ehrlich: () => [
        h('span.oben', null, x.name),
        h('span.stand', null, x.art === 'rlcs' ? plakette(x.mein) : selbst(), h('b', null, `${zahl(x.wir)}:${zahl(x.sie)}`), x.art === 'rlcs' ? plakette(x.clubId, x.gegner) : h('em', null, x.gegner)),
        h('span.unten', { dir: window.I18N.dir() }, leistung(x)),
      ],
      rival: () => [h('i.halb'), selbst(), wort('g3', t('WELL, {name}?', { name: riv ? riv.name : '?' })), riv && plakette(riv.clubId, '', 'lo.rl')],
    }[art]();
    return h(`span.ka-th.ka-th-${art}`, { dir: 'ltr', role: 'img', 'aria-label': titel(x, art, riv) }, h('i.bg', bg && { style: { 'background-image': `url("${encodeURI(bg)}")` } }), inhalt);
  }

  // ---- Staff, small ----
  const kopf = (r, stufe) => h(`span.ka-kb.s${stufe}`, { 'aria-hidden': 'true' }, LEUTE[r][stufe].n.split(' ').map((w) => w[0]).join(''));
  const mini = (mitLohn) => h('div.ka-mini', null, K.ROLLEN.map((r) => {
    const stufe = stufeVon(r);
    return h('span', null, stufe == null ? h('span.ka-kb.leer', { 'aria-hidden': 'true' }, icon(r)) : kopf(r, stufe), h('span', null, h('small', null, t(JOB[r][0])), h('b', null, stufe == null ? t('Nobody yet') : LEUTE[r][stufe].n)), mitLohn && stufe != null && h('b.ka-mr', null, geld(K.lohn(C(), r, stufe))));
  }));
  const pauseText = () => t('There was not enough money for the wages on {date}. Your team takes a break.', { date: tagText(`${team().monat}-01`) });

  // ---- Socials: the channel ----
  // The same switch on the hub's page and on ours.
  const umschalter = (jetzt) => h('span.ka-um', { role: 'group', 'aria-label': t('Posts or videos') }, [['posts', t('Posts')], ['kanal', t('Videos')]].map(([k, text]) => h('button', {
    'data-f': `um-${k}`, ...dran(k === jetzt),
    // The hub's whole panel can be clicked and would open its window.
    onclick: (e) => { if (e.stopPropagation) e.stopPropagation(); if (k !== jetzt) gehe(k === 'kanal' ? 'kanal' : null, `um-${k}`); },
  }, text)));
  const gewinn = (x) => h('div.ka-gew', null, [['abo', plus(zahl(x.abo)), t('Subscribers')], ['abo', plus(zahl(x.fol)), t('Followers')], ['geld', plus(geld(x.geld)), t('for you')]].map(([was, n, text]) => h('span', null, icon(was), h('b', null, n), h('small', null, text))));
  function tagebalken(v) {
    const werte = K.VERLAUF.map((_, i) => K.bisher(v, i + 1).auf - K.bisher(v, i).auf), max = Math.max(1, ...werte);
    return h('div.ka-tage', { role: 'img', 'aria-label': t('Views per day') }, werte.map((n, i) => h(`span${i < v.tage ? '' : '.leer'}`, null, h('em', null, i < v.tage ? zahl(n) : ''), h('i', { style: { height: `${Math.max(4, n / max * 100)}%` } }), h('small', null, tagText(R.plusTage(v.hoch, i), { weekday: 'short' })))));
  }
  // When the next video can come: the next tournament the club plays, a duel of the own region, or a showmatch.
  function naechstes() {
    const s = C(), region = (R.meinClub(s) || {}).region, bis = kanal().showBis, offen = (e) => e.stage !== 'done' && !e.skipped && e.startDate;
    const liste = [
      ...(s.events || []).filter((e) => offen(e) && (Array.isArray(e.field) ? e.field.includes(s.userTeamId) : e.kind === 'open')),
      ...((s.duels && s.duels.events) || []).filter((e) => offen(e) && e.kind === 'open' && e.regionId === region),
    ].map((e) => ({ name: e.name, tag: e.endDate || e.startDate }));
    for (const e of rl().plan) if (e.art === 'show' && e.st === 'accepted' && !(bis > e.tag)) liste.push({ name: `${e.von || R.GASTGEBER} Showmatch`, tag: e.tag });
    return liste.sort((a, b) => a.tag.localeCompare(b.tag))[0] || null;
  }
  // wahl: choose a picture, schnitt: being edited, laeuft: the first seven days, leer: nothing ever, ruhe: nothing new
  function lage() {
    const { stapel, videos } = kanal(), wahl = stapel.filter((e) => e.st === 'wahl'), [v] = videos, e = stapel.find((x) => x.st === 'schnitt');
    if (!team().pause && wahl.length) return { st: 'wahl', e: wahl[0], mehr: wahl.length - 1 };
    if (!team().pause && e) return { st: 'schnitt', e };
    return v ? { st: v.tage < K.TAGE ? 'laeuft' : 'ruhe', v } : { st: 'leer' };
  }
  const LEER = { art: 'rlcs', name: '', gegner: '?', clubId: null, mein: null, wir: 0, sie: 0, t: 0, v: 0, p: 0, modus: 3, punkte: 50, tag: '' };
  const gross = (picture, ...info) => h('div.ka-held.gross', null, picture, h('div.ka-info', null, info));
  const absatz = (text, klasse = '') => text && h(`p${klasse}`, null, text);
  const zumTeam = (klasse, text) => knopf(klasse, 'zum-team', () => gehe('team', 'zurueck'), { disabled: false }, text);
  const warteschlange = () => { const n = kanal().stapel.filter((e) => e.st === 'wartet').length; return n > 0 && absatz(t('Waiting for the editor: {n}', { n: zahl(n) }), '.ka-leise'); };
  function wahl({ e, mehr }) {
    const x = e.stoff, riv = K.rivale(C(), rl()), arten = Object.keys(K.ARTEN).filter((a) => a !== 'rival' || riv), designer = K.person(rl(), 'thumb');
    if (!arten.includes(ui.bild)) ui.bild = 'reiss';
    const karten = arten.map((a) => {
      const n = K.aussicht(C(), rl(), x, a);
      return knopf('ka-wa', `bild-${a}`, () => { ui.bild = a; zeichne(`bild-${a}`); }, dran(ui.bild === a), bild(x, a, riv), h('span.ka-wt', null, h('b', null, t(ART[a][0])), h('span', null, icon('auge'), t('about {n}', { n: rund(n.auf) })), h('span', null, icon('abo'), plus(rund(n.abo)), ' ', t('Subscribers')),
        a === 'rival' && h('span.ka-riv', null, t('Rivalry +{n}', { n: zahl(Math.round(R.RIVALE_WORT * 4)) }))));
    });
    return h('div.ka-held', null,
      h('div.ka-hh', null, h('b', null, t('New video: which picture?')), h('small', null, [mehr > 0 && t('More pictures to choose: {n}.', { n: zahl(mehr) }), t('Otherwise {name} takes the honest one on {date}.', { name: designer ? vorn(designer.n) : t('your editor'), date: tagText(R.plusTage(e.bis, 1)) })].filter(Boolean).join(' '))),
      h('div.ka-wahl', { role: 'group', 'aria-label': t('New video: which picture?') }, karten),
      h('div.ka-fuss', null, h('p', null, h('q', null, titel(x, ui.bild, riv)), h('span', null, t(ART[ui.bild][1], { name: riv ? riv.name : '' }))), knopf('ka-bk.ka-gr.haupt', 'hoch', () => tu({ art: 'k-hoch', id: e.id, bild: ui.bild }, 'zum-team'), {}, t('Upload'))));
  }
  function schnitt({ e }) {
    const x = e.stoff, cutter = K.person(rl(), 'cutter'), designer = K.person(rl(), 'thumb'), runde = x.art === 'show' ? t('Best of {n}', { n: x.runde }) : t(RUNDE[x.runde] || 'Group stage'), was = leistung(x);
    return gross(h('div.ka-roh', null, bild(x, 'ehrlich')), h('b.ka-ti', null, t('{name} is still editing', { name: cutter ? vorn(cutter.n) : '?' })),
      absatz(`${x.name}, ${runde}: ${t('{a}:{b} against {name}.', { a: zahl(x.wir), b: zahl(x.sie), name: x.gegner })}${was ? ` ${t('You: {what}.', { what: was })}` : ''}`),
      absatz(`${t('Done on {date}.', { date: tagText(e.fertig) })} ${designer ? t('After that you choose one of three pictures by {name}.', { name: vorn(designer.n) }) : t('Then it goes online with a simple picture.')}`), warteschlange());
  }
  function leer() {
    const erster = kanal().erster && K.ersterStoff(C(), heute()), editor = stufeVon('cutter') != null;
    return gross(h('div.ka-roh', null, bild(erster ? erster.stoff : LEER, 'reiss')), h('b.ka-ti', null, t('There is no video of you yet')),
      absatz(`${t('An editor turns your best matches into videos.')} ${erster ? t('The first one would come right away: {title}', { title: titel(erster.stoff, 'ehrlich') }) : t('The first one comes after your next tournament.')}`),
      team().pause && absatz(pauseText(), '.ka-warn'), !editor && zumTeam('ka-bk.ka-gr.haupt', t('Find an editor in the agency')));
  }
  function ruhig({ v }) {
    const n = naechstes(), bis = kanal().showBis, editor = stufeVon('cutter') != null, { pause } = team();
    const satz = pause ? pauseText() : !editor ? t('Without an editor there is no new video.') : n ? t('The next video comes after {event}, which ends on {date}.', { event: n.name, date: tagText(n.tag) }) : t('The next video comes after your next tournament.');
    return gross(bild(v.stoff, v.art, v.rivale), echt(v.stoff), h('b.ka-ti', null, titel(v.stoff, v.art, v.rivale)), h('div.ka-zahl', null, h('b', null, zahl(v.ganz.auf)), h('span', null, t('Views'))), gewinn(v.ganz), absatz(satz, pause ? '.ka-warn' : '.ka-zu2'),
      editor && !pause && bis > heute() && absatz(t('A showmatch can become a video again from {date}.', { date: tagText(bis) }), '.ka-leise'), !editor && zumTeam('ka-bk.ka-gr.haupt', t('Find an editor in the agency')));
  }
  function laufend({ v }) {
    const x = K.bisher(v);
    return gross(bild(v.stoff, v.art, v.rivale), echt(v.stoff), v.viral && h('span.ka-vi', null, t('Goes viral')), h('b.ka-ti', null, titel(v.stoff, v.art, v.rivale)), h('div.ka-zahl', null, h('b', null, zahl(x.auf)), h('span', null, t('Views, day {n} of {m}', { n: zahl(v.tage), m: zahl(K.TAGE) }))), gewinn(x),
      team().pause && absatz(pauseText(), '.ka-warn'), warteschlange(), tagebalken(v));
  }
  // A video made from a real scene of a replay says so.
  const echt = (x) => x && x.szene && h('span.ka-echt', null, t('Real scene from your replay'));
  // Recorded games of the last 30 days whose scene no video has used yet. "Next" makes one of them the next video.
  const SZENE = { tor: (s) => (s.luft ? 'Goal from the air' : 'Goal'), rettung: () => 'Save on the line', demo: () => 'Demolition' };
  function sichtet() {
    const r = rl().replays, cutter = K.person(rl(), 'cutter');
    if (!r || !r.spiele || !cutter || team().pause) return null;
    const k = kanal(), benutzt = new Set([...(k.szenen || []), ...k.stapel.map((e) => e.stoff && e.stoff.szene && e.stoff.szene.key).filter(Boolean)]), ab = R.plusTage(heute(), -30);
    const liste = Object.entries(r.spiele).filter(([key, e]) => e.fx && e.spiel && !e.weg && e.fx.date >= ab && !benutzt.has(key))
      .map(([key, e]) => ({ key, e, s: K.szeneVon(C(), ...key.split('-').map(Number)) })).filter((x) => x.s)
      .sort((a, b) => String(b.e.fx.date).localeCompare(String(a.e.fx.date))).slice(0, 3);
    if (!liste.length) return null;
    const besetzt = k.stapel.some((e) => e.stoff && e.stoff.wunsch && e.st !== 'wahl');
    return h('div.ka-sicht', null, h('h4', null, t('{name} is looking through your replays', { name: vorn(cutter.n) })),
      liste.map(({ key, e, s }) => h('div.ka-sz', null, h('span', null, h('b', null, t(SZENE[s.art](s))), h('small', null, [(R.club(C(), e.fx.gegner) || {}).name, s.kmh && t('{n} km/h', { n: zahl(s.kmh) }), tagText(e.fx.date)].filter(Boolean).join(', '))),
        knopf('ka-bk', `szene-${key}`, () => tu({ art: 'k-szene', key }), { disabled: besetzt || imMatch() }, t('Next up')))),
      besetzt && absatz(t('Your editor is already working on a scene.'), '.ka-leise'));
  }

  // Invented viewers, always the same ones for the same video.
  function kommentare(v) {
    const misch = (liste, was) => liste.map((x, i) => ({ x, w: R.zufall(`${C().startDate}|${v.id}|${was}|${i}`) })).sort((a, b) => a.w - b.w), { auf } = K.bisher(v);
    const texte = misch(KOMMENTARE[v.viral ? 'viral' : 'normal'], 'kommentar').slice(0, 3), namen = misch(ZUSCHAUER, 'name');
    return h('ul', null, texte.map(({ x, w }, i) => h('li', null, h('b', null, h('bdi', null, namen[i].x)), h('p', null, t(x)), h('small', null, t('Likes: {n}', { n: zahl(Math.max(1, Math.round(auf * [0.012, 0.007, 0.003][i] * (0.8 + w / 3)))) })))));
  }
  function rangliste() {
    const andere = (C().players || []).filter((p) => !p.retired && p.id !== C().userPlayerId).sort((a, b) => (b.followers || 0) - (a.followers || 0)).slice(0, K.KANAELE).map((p) => ({ name: p.name, n: K.abosVon(p) }));
    const alle = [...andere, { name: ich().name, n: kanal().abos, ich: true }].sort((a, b) => b.n - a.n), mein = alle.findIndex((x) => x.ich), von = Math.max(0, Math.min(mein - 3, alle.length - 7));
    // Whoever is last is not really on the list yet, so there is no number either.
    return h('ol', null, alle.slice(von, von + 7).map((x, i) => h(`li${x.ich ? '.ich' : ''}`, null, h('span', null, x.ich && mein === alle.length - 1 ? '' : zahl(von + i + 1)), h('b', null, h('bdi', null, x.name)), h('b', null, zahl(x.n)))));
  }
  function seiteKanal() {
    const l = lage(), k = kanal(), p = (S.social && S.social.profile) || {}, farben = (R.meinClub(C()) || {}).colors || [], farbe = (i, sonst) => (/^#[0-9a-f]{3,8}$/i.test(farben[i]) ? farben[i] : sonst), andere = k.videos.filter((v) => v !== l.v).slice(0, 4);
    const wert = (text, n) => h('span', null, text, ' ', h('b', null, zahl(n)));
    return h('div.ka-b', null,
      h('section.ka-pa.ka-kanal', null,
        h('div.ka-ban', { style: { 'background-image': p.banner ? `url("${p.banner}")` : `linear-gradient(115deg, ${farbe(0, '#7fd0c8')} 46%, ${farbe(1, '#22303a')} 46%)` } }),
        h('header', null, gesicht(C().userPlayerId, ich().name, true, 'ka-av'), h('div', null, h('b', null, h('bdi', null, ich().name)), h('small', null, wert(t('Subscribers'), k.abos), wert(t('Videos'), k.summe.videos), wert(t('Views'), k.summe.auf))), umschalter('kanal')),
        { wahl, schnitt, leer, ruhe: ruhig, laeuft: laufend }[l.st](l),
        sichtet(),
        andere.length > 0 && [h('h4', null, t('More videos')), h('div.ka-gal', null, andere.map((v) => h('div.ka-gk', null, bild(v.stoff, v.art, v.rivale), h('b', null, titel(v.stoff, v.art, v.rivale)), h('small', null, t('{date}, views: {n}', { n: zahl(K.bisher(v).auf), date: tagText(v.hoch) })))))]),
      h('section.ka-pa.ka-rg', null, h('h3', null, t('Most subscribers')), rangliste()),
      h('section.ka-pa.ka-ko', null, h('h3', null, l.v ? t('Comments') : t('Your team')), l.v ? kommentare(l.v) : mini(), zumTeam('ka-bk.ka-zurag', t('Your team in the agency'))));
  }

  // ---- Agency: the staff ----
  const fakten = (r, p) => ({
    cutter: () => [[t('Days per video'), zahl(p.tage)], [t('Views'), p.q === 1 ? t('normal') : prozent((p.q - 1) * 100)], [t('Share of the video money'), prozent(p.anteil, 'auto')]],
    thumb: () => [[t('Views'), prozent((p.q - 1) * 100)]],
    social: () => [[t('Views'), prozent(p.werb)], [t('New followers a month'), prozent(p.fol)]],
    analyst: () => [[t('Opponents per tournament'), zahl(p.gegner)], [t('Strength against them'), plus(zahl(1))]],
  }[r]());
  function person(r, stufe) {
    const p = LEUTE[r][stufe], hier = team().leute[r] === stufe, zu = !hier && !K.frei(C(), stufe), f = `${r}-${stufe}`;
    const taste = () => {
      if (hier && ui.weg === r) return h('div.ka-zwei', null, knopf('ka-bk', 'doch', () => { ui.weg = null; zeichne(f); }, {}, t('Keep')), knopf('ka-bk.rot', 'weg', einzeln(() => tu({ art: 'k-weg', rolle: r }, f)), {}, t('Really let go')));
      if (hier) return knopf('ka-bk', f, () => { ui.weg = r; zeichne('doch'); }, {}, t('On the team, let go'));
      if (zu) return h('p.ka-zu', null, icon('schloss'), t('From {n} followers', { n: zahl(K.AB[stufe]) }));
      const preis = { m: geld(K.restlohn(C(), r, stufe, heute())) };
      return knopf('ka-bk.haupt', f, () => tu({ art: 'k-nimm', rolle: r, stufe }, f), { disabled: imMatch() || team().pause }, team().leute[r] == null ? t('Hire, {m} for this month', preis) : t('Switch, {m} for this month', preis));
    };
    return h(`div.ka-ka${hier ? '.hier' : ''}${zu ? '.zu' : ''}`, null,
      h('header', null, kopf(r, stufe), h('div', null, h('b', null, h('bdi', null, p.n)), h('small.ka-sf', null, h('span.ka-pu', { 'aria-hidden': 'true' }, [0, 1, 2].map((n) => h(`i${n <= stufe ? '.an' : ''}`))), t(STUFE[stufe]))), h('span.ka-lo', null, h('b', null, geld(K.lohn(C(), r, stufe))), h('small', null, t('a month')))),
      h('p', null, t(p.t)), h('dl', null, fakten(r, p).map(([a, b]) => [h('dt', null, a), h('dd', null, b)])), taste());
  }
  function gegnerWahl() {
    const g = R.gruppe(C()), { ziel } = team(), n = team().leute.analyst + 1;
    if (!g) return h('p', null, t('Waits until your next group has been drawn.'));
    const beginnt = heute() >= g.event.startDate, clubs = ziel.event === g.event.id ? ziel.clubs.slice(0, n) : [], name = (id) => (R.club(C(), id) || { name: '?' }).name, stark = (id) => R.staerke(C(), id);
    if (!clubs.length) return h('p', null, beginnt ? t('{event} has already started. The preparation begins with the next tournament.', { event: g.event.name }) : t('Is looking at your next group. The result is there tomorrow.'));
    const liste = [...g.clubs].sort((a, b) => stark(b) - stark(a));
    return h('div.ka-st', null, clubs.map((id, i) => h('select.ka-sel', {
      'data-f': `ziel${i}`, 'aria-label': t('Opponent {n}', { n: zahl(i + 1) }), disabled: beginnt || imMatch(),
      onchange: (e) => tu({ art: 'k-ziel', clubs: clubs.map((x, j) => (j === i ? Number(e.target.value) : x)) }, `ziel${i}`),
    }, liste.map((x) => h('option', { value: x, selected: x === id, disabled: x !== id && clubs.includes(x) }, `${name(x)} (${zahl(Math.round(stark(x)))})`)))),
    h('p', null, t('You are one step stronger against them at {event}.', { event: g.event.name })));
  }
  // What somebody is doing right now, and their setting
  function arbeit(r) {
    const p = K.person(rl(), r), { stapel } = kanal(), e = stapel.find((x) => x.st === 'schnitt');
    if (team().leute[r] == null) return h('p', null, t('Nobody hired yet.'));
    if (ui.weg === r && r === 'cutter' && stapel.length) return h('p.ka-warn', null, t('Videos that are not online yet are gone then.'));
    if (!p) return h('p.ka-warn', null, t('Takes a break until you can pay the wages.'));
    return {
      cutter: () => h('p', null, e ? t('Is editing {event}, done on {date}.', { event: e.stoff.name, date: tagText(e.fertig) }) : t('Waits for your next tournament.')),
      thumb: () => h('p', null, stapel.some((x) => x.st === 'wahl') ? t('Three pictures are waiting for you under Socials.') : t('Makes three pictures as soon as a video is ready.')),
      social: () => h('div.ka-st', null, h('span.ka-um', { role: 'group', 'aria-label': t('Tone of the posts') }, [['respekt', t('Respectful')], ['frech', t('Cheeky')]].map(([ton, text]) => knopf('ka-ton', `ton-${ton}`, () => tu({ art: 'k-ton', ton }, `ton-${ton}`), dran(team().ton === ton), text))),
        h('p', null, team().ton === 'frech' ? t('A dig at your rival every week, rivalry +{n}.', { n: zahl(2) }) : t('Opponents accept showmatches more often, +{n} %.', { n: zahl(5) }))),
      analyst: gegnerWahl,
    }[r]();
  }
  function zuletzt() {
    const x = kanal().letztes;
    if (!x) return '';
    const { m, date, ...rest } = x.werte;
    return t(x.text, { ...rest, ...(m != null && { m: geld(m) }), ...(date && { date: tagText(date) }) });
  }
  function seiteTeam() {
    const ein = kanal().einnahmen, monat = heute().slice(0, 7), naechster = `${R.plusTage(`${monat}-28`, 5).slice(0, 8)}01`, { pause } = team();
    const zeile = (text, wert) => h('span.ka-kw', null, text, ' ', h('b', null, wert));
    return h('div.ka-tm', null,
      h('section.ka-pa.ka-tk', null, knopf('ka-bk.ka-zk', 'zurueck', () => gehe(null, 'kachel'), { disabled: false }, icon('zurueck'), t('Agency')), h('h3', null, t('Your team')),
        zeile(t('Wages a month'), geld(K.gehaelter(C(), rl()))), zeile(t('Video money in {month}', { month: tagText(heute(), { month: 'long' }) }), geld(ein.monat === monat ? ein.geld : 0)), zeile(t('Next payday'), tagText(naechster)),
        h(`p.ka-log${pause ? '.ka-warn' : ''}`, { role: 'status' }, pause ? pauseText() : zuletzt())),
      K.ROLLEN.map((r) => h('section.ka-pa.ka-sp', null, h('h3', null, icon(r), t(JOB[r][0])), h('p', null, t(JOB[r][1])), h('div.ka-wie', null, arbeit(r)), [0, 1, 2].map((stufe) => person(r, stufe)))));
  }

  // ---- Into the page of the hub ----
  const wurzel = () => document.querySelector(`.${VOR}ka`);
  // Drawn for 1868 by 800, the same as the tab "Ultimate". Below 0.7 the text gets too small, then the page scrolls instead.
  function zoomen(el) {
    const faktor = Math.max(0.7, Math.min(1.8, el.clientWidth / 1868, el.clientHeight / 800));
    el.style.setProperty('--rlhu-zoom', faktor);
    el.style.setProperty('--rlhu-w', `${el.clientWidth / faktor}px`);
    el.style.setProperty('--rlhu-h', `${el.clientHeight / faktor}px`);
  }
  const innen = (...inhalt) => h('div.innen', { onkeydown: (e) => { if (e.key === 'Escape' && ui.seite === 'team') gehe(null, 'kachel'); } }, inhalt);
  // fokus: which control gets the keyboard focus, otherwise the one that had it
  function zeichne(fokus) {
    const el = wurzel();
    if (!el || !S || !S.career) return;
    const oben = el.scrollTop, an = fokus || (el.contains(document.activeElement) ? document.activeElement.dataset.f : null);
    el.dir = window.I18N.dir();
    el.lang = sprache();
    zoomen(el);
    try {
      if (!fertig(S)) {
        el.replaceChildren(innen(h('section.ka-pa', null, h('h3', null, ui.seite === 'team' ? t('Your team') : t('Videos')), absatz(fehler || t('Getting everything ready...')), fehler && knopf('ka-bk.ka-gr.haupt', 'start', () => { fehler = null; tu({ art: 'start' }); }, {}, t('Try again')))));
        if (!fehler && !laeuft && !imMatch()) tu({ art: 'start' }, an);
      } else el.replaceChildren(innen(ui.seite === 'team' ? seiteTeam() : seiteKanal()));
    } catch (e) {
      console.error('[RL Hub Ultimate] Videos and staff', e);
      el.replaceChildren(innen(h('section.ka-pa', null, absatz(t('This page could not be shown. The rest of the hub is not affected.')))));
    }
    zoomen(el); // again, in small windows there is now a scroll bar
    el.scrollTop = oben;
    // If the button is gone, the first one of the page gets the focus.
    const ziel = an && (el.querySelector(`[data-f="${an}"]`) || el.querySelector('[data-f]'));
    if (ziel) ziel.focus({ preventScroll: true });
  }
  addEventListener('resize', () => { const el = wurzel(); if (el) zoomen(el); });

  // The hub's own pages get a switch, a tile and a dot.
  function amHub(fokus) {
    const kopfzeile = tab === 'socials' && !amOrt() ? document.querySelector('.fifa-main .panel-head') : null;
    if (kopfzeile) kopfzeile.append(umschalter('posts'));
    const kachel = document.querySelector(`.${VOR}ka-kachel`), auf = () => gehe('team', 'zurueck');
    if (kachel) {
      kachel.addEventListener('click', auf);
      kachel.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); auf(); } });
      const da = fertig(S), pause = da && team().pause;
      kachel.querySelector('.panel-body').replaceChildren(mini(true), h(`div.ka-su${pause ? '.ka-warn' : ''}`, null, h('span', null, pause ? t('Your team takes a break') : t('Wages a month')), h('b', null, geld(da ? K.gehaelter(C(), rl()) : 0))));
    }
    const nav = document.querySelector('.nav [data-tab="socials"]');
    if (nav && fertig(S) && !team().pause && kanal().stapel.some((e) => e.st === 'wahl')) {
      const punkt = h('span', { role: 'img', 'aria-label': t('New video: which picture?') });
      punkt.className = 'nav-badge dot bad';
      nav.append(' ', punkt);
    }
    const ziel = fokus === 'kachel' ? kachel : fokus && kopfzeile && kopfzeile.querySelector(`[data-f="${fokus}"]`);
    if (ziel) ziel.focus({ preventScroll: true });
  }

  const huelle = (name, f) => { const alt = window[name]; window[name] = function (...a) { return f(() => alt.apply(this, a)); }; };
  huelle('tabInnerHtml', (alt) => (amOrt() ? `<div class="${VOR}ult ${VOR}ka"></div>` : alt()));
  huelle('agencyHtml', (alt) => {
    const html = alt();
    if (!window.isPlayerMode()) return html;
    const kachel = window.fifaPanelHtml({ title: t('Your team'), cls: `clickable agency-panel ${VOR}ka-kachel`, attrs: ' role="button" tabindex="0"', body: '' });
    return html.replace(/<\/div>\s*$/, () => `${kachel}</div>`);
  });
  huelle('render', (alt) => {
    if (S && S.saveId !== spiel) { spiel = S.saveId; ui = anfang(); fehler = null; }
    if (ui.seite && !amOrt()) ui.seite = null;
    const el = wurzel(), vorher = el && el.contains(document.activeElement) ? document.activeElement.dataset.f : null, oben = el ? el.scrollTop : 0;
    const r = alt();
    try {
      if (S && S.career && window.isPlayerMode()) {
        const fokus = ui.fokus || vorher, neu = amOrt() && wurzel();
        ui.fokus = null;
        if (neu) { zeichne(fokus); neu.scrollTop = oben; }
        amHub(fokus);
      }
    } catch (e) { console.error('[RL Hub Ultimate] Videos and staff', e); }
    return r;
  });
  // A click on a tab of the hub always leads to the hub's page, also on the one that is already open.
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-action="tab"]')) ui.seite = null; }, true);
  if (typeof S !== 'undefined' && S && S.career) window.render();
}
