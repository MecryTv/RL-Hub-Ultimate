({ regeln: R, partner: P, sponsoren: X, marken: MARKEN, vorteil: VORTEIL, bausteine }) => {
  // The page "Sponsors" in the hub's tab "Agency": partners, the hub's one-off jobs, a calendar, and how well every brand knows the player.
  // Decides nothing itself: the rules are in partner.js and sponsoren.js, every action goes to ultimate.js. S is the hub's current data, tab the open tab.
  if (window.__rlhuSponsoren) return;
  const { VOR, sprache, t, ort, zahl, reihe, h, einzeln, svg } = bausteine;
  const noetig = ['render', 'tabInnerHtml', 'agencySponsorsPanelHtml', 'fifaPanelHtml', 'isPlayerMode', 'fmtMoney', 'showToast'];
  const fehlt = noetig.filter((name) => typeof window[name] !== 'function');
  if (fehlt.length) { console.error(`[RL Hub Ultimate] Sponsors are off, missing: ${fehlt.join()}`); return; }

  const C = () => S.career, rl = () => C().rlhu, pt = () => rl().partner, sp = () => rl().sponsor, heute = () => C().currentDate;
  const ich = () => R.spieler(C(), C().userPlayerId) || { name: '?' }, verein = () => R.meinClub(C());
  const name = (k) => (MARKEN[k] || { n: '?' }).n, geld = (n) => window.fmtMoney(n || 0);
  const tagText = (tag, o = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(ort(), { ...o, timeZone: 'UTC' }).format(new Date(`${tag}T12:00Z`));
  const kurzTag = (tag) => tagText(tag, { day: 'numeric', month: 'short' });
  const komma = (n) => new Intl.NumberFormat(ort(), { maximumFractionDigits: 1 }).format(n);
  const prozent = (n) => t('{n} %', { n: zahl(Math.round(n * 100)) });
  const trainer = () => ((verein() || {}).manager || {}).name || t('The coach');
  const imMatch = () => C().pendingMatch != null; // the hub refuses everything then anyway
  const dran = (an) => ({ 'aria-pressed': an ? 'true' : 'false' });
  // Prepared by this version of ultimate.js, in this version of the hub?
  const fertig = (s) => !!(s && s.career && s.career.rlhu && s.career.rlhu.hub === s.version && s.career.rlhu.v === R.STAND && s.career.rlhu.sponsor && s.career.rlhu.clubId === s.career.userTeamId);
  // For the page about showmatches: which partners could present one on this day, with their names
  // and for the calendars of the hub: the days I am away for a job, with the name of the brand.
  function auftragsTage() {
    const tage = {}, a = ich().absence, z = sp().termin, o = z && (C().mediaOffers || []).find((y) => y.id === z.id);
    if (a && a.media) for (let d = heute(); d <= a.until; d = R.plusTage(d, 1)) if (R.fehlt(a, d)) tage[d] = a.brand || t('Job');
    if (o) for (const d of X.tage(C(), o, z.ab)) tage[d] = z.n;
    return tage;
  }
  window.__rlhuSponsoren = { preis: -X.PUNKTE.showweg, auftragsTage: () => (fertig(S) ? auftragsTage() : {}), praesentierbar: (tag) => { if (!fertig(S)) return []; X.kenne(rl()); return X.praesentierbar(rl(), tag).map((k) => [k, name(k)]); } };

  const ICON = { post: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', tun: '<path d="M7 5l12 7-12 7z"/>', ok: '<path d="M5 12l5 5 9-10"/>', zurueck: '<path d="m14 6-6 6 6 6"/>' };
  const icon = (was) => { const el = svg(ICON[was], '0 0 24 24'); el.setAttribute('class', `${VOR}ic`); return el; };
  const STUFEN = ['New', 'Known', 'Regular', 'Ambassador'];

  // ---- State of the page ----
  // seite: null the page of the hub, otherwise 'uebersicht', 'marken' or 'club'. wahl: 'p0' to 'p2' a place, 'o-…' an offer, 'j-…' a job.
  const anfang = () => ({ seite: null, wahl: { uebersicht: null, club: null }, filter: 'alle', stufe: 1, was: null, ab: null, weg: null, fokus: null });
  let ui = anfang(), spiel = null, laeuft = false, fehler = null;
  const amOrt = () => { try { return !!ui.seite && window.isPlayerMode() && (tab === 'agency' || tab === 'inbox'); } catch { return false; } };
  const frisch = { stufe: 1, was: null, ab: null, weg: null };
  async function tu(aktion, danach, fokus) {
    if (laeuft) return;
    laeuft = true;
    let a;
    try { a = await window.hub.setDayNote({ day: 'rlhu', text: JSON.stringify(aktion) }); } catch (e) { a = { ok: false, error: String(e.message || e) }; }
    laeuft = false;
    const start = aktion.art === 'start';
    if (start && a && a.ok && !fertig(a)) a = { ok: false, error: t('This page could not be shown. The rest of the hub is not affected.') };
    if (a && a.ok) { S = a; fehler = null; Object.assign(ui, frisch, { fokus }); if (danach) danach(); } else if (start) fehler = (a && a.error) || '?'; else window.showToast((a && a.error) || '?', 'error');
    window.render();
  }
  function gehe(seite, fokus) {
    Object.assign(ui, frisch, { seite, fokus });
    if (seite) tab = 'agency';
    window.render();
  }
  const waehle = (was) => { Object.assign(ui, frisch); ui.wahl[ui.seite] = was; zeichne(`w-${was}`); };
  // What a screen reader hears after something has been decided. Stands outside of the page, only a place that stays is read out.
  const ansage = h('div.ansage', { role: 'status' });
  if (document.body) document.body.append(ansage);
  const sage = (text) => { ansage.lang = sprache(); ansage.textContent = text; };

  // ---- Small parts ----
  const eigen = (text) => h('bdi', { dir: 'ltr' }, text);
  const bild = (inhalt) => { const el = svg(inhalt, '0 0 48 48'); el.setAttribute('fill', 'currentColor'); return el; };
  // Brands of the hub come with the logo the hub has for them.
  function platte(m, id, klasse = '') {
    const logo = id && ((S.art || {}).brandMarks || {})[id];
    return h(`span.sx-pl${klasse}`, { 'aria-hidden': 'true', style: { background: m.f, color: m.i } }, m.m ? bild(m.m) : logo ? h('img', { src: logo, alt: '' }) : String(m.n).slice(0, 2));
  }
  const marke = (k, klasse) => platte(MARKEN[k] || { n: '?', f: '#444', i: '#fff' }, (MARKEN[k] || {}).hub, klasse);
  const vomAuftrag = (o) => ({ n: o.brandName, f: o.colour || '#333', i: o.ink || '#fff' });
  const balken = (stand, ziel, text) => { const p = ziel ? Math.max(0, Math.min(100, Math.round(stand / ziel * 100))) : 100; return h(`div.sx-ba${p >= 100 ? '.sx-voll' : ''}`, { role: 'progressbar', 'aria-valuenow': p, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': text || null }, h('i', { style: { width: `${p}%` } })); };
  const von = (a, b) => t('{a} of {b}', { a: zahl(Math.max(0, Math.min(a, b))), b: zahl(b) });
  const karte = (klasse, titel, rechts, ...inhalt) => h(`section.k${klasse}`, null, titel && h('h3', null, h('span', null, titel), rechts != null && h('small', null, rechts)), inhalt);
  const knopf = (wahl, f, tue, mehr, ...kinder) => h(`button.${wahl}`, { 'data-f': f, disabled: imMatch(), onclick: tue, ...mehr }, kinder);
  const pips = (k) => { const n = R.stufe(rl(), k); return h('span.sx-st', { role: 'img', 'aria-label': t(STUFEN[n]), title: t(STUFEN[n]) }, [1, 2, 3].map((i) => h(`i${i <= n ? '.sx-an1' : ''}`))); };
  const chip = (art, text) => h(`span.sx-ch.sx-c-${art}`, null, text);
  const kurzName = (x) => x.name.replace(/^RLCS /, '');
  const fakten = (...liste) => h('div.sx-fa', null, liste.map(([was, wert]) => h('div', null, h('small', null, was), h('b', null, wert))));
  const absatz = (text, klasse = '') => text && h(`p.sx-te${klasse}`, null, text);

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
    return t(x.text, { ...rest, ...(m != null && { m: geld(m) }), ...(n != null && { n: zahl(n) }), ...(date && { date: tagText(date) }) });
  }
  const bisTag = (tag) => { const n = R.tageBis(heute(), tag); return n <= 0 ? t('ends today') : n === 1 ? t('ends tomorrow') : n <= 14 ? t('ends in {n} days', { n: zahl(n) }) : t('until {date}', { date: tagText(tag) }); };
  const tageText = (tag) => { const n = R.tageBis(heute(), tag); return n <= 0 ? t('until today') : n === 1 ? t('until tomorrow') : t('{n} days', { n: zahl(n) }); };
  const art = (k) => (MARKEN[k].h ? t('Main partner') : t('Partner'));
  function wegText(o) {
    const n = o.kind === 'campaign' ? X.wochenenden(C(), o) : o.days;
    if (o.kind === 'campaign') return n === 1 ? t('1 weekend') : t('{n} weekends', { n: zahl(n) });
    return n === 1 ? t('1 day') : t('{n} days', { n: zahl(n) });
  }
  const AUFGABE = { post: 'Post about {name}', mans: 'Play 2 rounds of Mans', scrim: 'Win a scrim', liga: 'Win a league match', show: 'Let {name} present a showmatch' };

  // ---- Requests: jobs of the hub and offers of partners in one list ----
  const gesperrt = () => !((S.player && S.player.sponsors) || {}).open;
  const auftraege = () => (gesperrt() ? [] : X.offeneAuftraege({ mediaOffers: S.mediaOffers || C().mediaOffers, currentDate: heute() }));
  const zugesagt = () => sp().termin;
  // Why no job can be taken right now, null if it can.
  function zu(o) {
    const z = zugesagt(), a = ich().absence, frei = ich().mediaFreeOn, pause = () => t('After a job you take a break until {date}.', { date: tagText(frei) });
    if (z) return z.id === o.id ? null : t('You have agreed to the job with {name} on {date}.', { name: z.n, date: tagText(z.ab) });
    if (o.rlhu && o.rlhu.ab > heute()) return frei > o.rlhu.ab ? pause() : null;
    if (a && a.until >= heute()) return t('You are away until {date}.', { date: tagText(a.until) });
    return frei > heute() ? pause() : null;
  }
  function auftragAlsAnfrage(o) {
    const stoss = X.stoesse(C(), o), z = zugesagt(), gebucht = !!z && z.id === o.id, sonder = o.rlhu && o.rlhu.sonder;
    return { f: `j-${o.id}`, art: 'auftrag', k: X.schluessel(o), o, lohn: o.fee, titel: t(o.short), stoss, zu: zu(o), gebucht, sonder, rang: gebucht || sonder ? 0 : stoss.length ? 3 : 2 };
  }
  function anfragen() {
    const liste = [
      ...pt().ich.plaetze.flatMap((v, i) => (v && v.neu ? [{ f: `p${i}`, art: 'partner', k: v.k, lohn: v.neu.lohn, titel: t('Would like to extend'), stoss: [], rang: 1 }] : [])),
      ...pt().ich.angebote.map((o) => ({ f: `o-${o.k}`, art: 'partner', k: o.k, o, lohn: o.lohn, titel: t('Would like to be your partner'), stoss: [], rang: o.sonder ? 0 : 1, sonder: o.sonder })),
      ...auftraege().map(auftragAlsAnfrage),
    ];
    return liste.sort((a, b) => a.rang - b.rang || b.lohn - a.lohn);
  }
  const FILTER = { alle: ['All', () => true], passt: ['Fits the calendar', (x) => !x.stoss.length], auftrag: ['Jobs', (x) => x.art === 'auftrag'], partner: ['Partners', (x) => x.art === 'partner'] };
  // If the selection is gone: what can be answered first, otherwise the first partner.
  function auswahl(liste) {
    const w = ui.wahl.uebersicht;
    if (w && (/^p[012]$/.test(w) || liste.some((x) => x.f === w))) return w;
    return (ui.wahl.uebersicht = (liste[0] || { f: 'p0' }).f);
  }
  function anfrageKarte(x, gewaehlt) {
    const job = x.art === 'auftrag', stand = x.gebucht ? chip('gr', t('agreed for {date}', { date: kurzTag(zugesagt().ab) })) : !job ? chip('pa', art(x.k)) : x.stoss.length ? chip('ro', t('misses {event}', { event: kurzName(x.stoss[0]) })) : chip('gr', t('fits'));
    return h(`button.sx-a${x.zu ? '.sx-matt' : ''}`, { 'data-f': `w-${x.f}`, ...dran(gewaehlt === x.f), onclick: () => waehle(x.f) }, job ? platte(vomAuftrag(x.o), x.o.brandId, '.sx-k') : marke(x.k, '.sx-k'),
      h('span.sx-am', null, h('b.sx-t', { title: x.titel }, x.titel), h('span.sx-u', null, h('small', null, eigen(job ? x.o.brandName : name(x.k))), pips(x.k), stand, x.sonder && chip('pa', t('Special offer')))),
      h('span.sx-e', null, h('b', null, geld(x.lohn)), h('small', null, job ? t('{time} away', { time: wegText(x.o) }) : t('a month'))));
  }

  // ---- Left: my partners ----
  function platz(s, i, gewaehlt) {
    const v = pt()[s].plaetze[i], f = `p${i}`, meins = s === 'ich', titel = i === 0 ? t('Main partner') : t('Partner');
    if (!v) return h('button.sx-p.sx-leer', { 'data-f': `w-${f}`, ...dran(gewaehlt === f), onclick: () => waehle(f) }, h('b', null, t('Place free')), h('small', null, titel));
    const laufend = v.st === 'laeuft', ziel = laufend ? P.zielJetzt(C(), rl(), v) : v.ziel, stand = laufend ? P.stand(C(), rl(), s, v) : v.erreicht || 0;
    const ergebnis = { geschafft: () => t('Goal reached.'), verfehlt: () => t('Goal missed'), ohne: () => t('No result') }[v.st];
    return h(`div.sx-p${''}${gewaehlt === f ? '.sx-an1' : ''}`, { style: { '--f': MARKEN[v.k].f } },
      h('button.sx-pk', { 'data-f': `w-${f}`, ...dran(gewaehlt === f), onclick: () => waehle(f) },
        h('span.sx-z', null, marke(v.k, i ? '.sx-k' : ''), h('span', null, h('b', null, eigen(name(v.k))), h('small', null, reihe(titel, ergebnis ? ergebnis().replace(/\.$/, '') : bisTag(v.ende)))), h('em', null, geld(v.lohn), h('small', null, t('a month')))),
        h('span.sx-zi', null, h('span', null, zielText(ziel)), h('span', null, von(stand, ziel.n)))),
      balken(stand, ziel.n, zielText(ziel)), meins && laufend && v.auf && aufgabe(v, i));
  }
  function aufgabe(v, i) {
    const a = v.auf, da = a.st === 'fertig', weit = X.erledigt(rl(), a);
    return h(`div.sx-auf${da ? '.sx-ok' : ''}`, null, icon(da ? 'ok' : a.art === 'post' ? 'post' : 'tun'), h('span', null, h('b', null, t(AUFGABE[a.art], { name: name(v.k) })), h('small', null, reihe(t('Task of the month'), da ? t('done') : a.n > 1 ? von(weit, a.n) : t('until {date}', { date: kurzTag(a.bis) })))),
      h('u', { dir: 'ltr' }, `+${geld(da ? a.m : X.aufgabenlohn(v, a.art))}`), a.art === 'post' && !da && knopf('kl', `post-${i}`, einzeln(() => tu({ art: 's-post', platz: i }, () => sage(t('Posted.')), `w-p${i}`)), {}, t('Post')));
  }

  // ---- Calendar of eight weeks ----
  const WOCHEN = 8;
  const gruppen = (tage) => tage.reduce((g, tag) => { const l = g.at(-1); if (l && R.plusTage(l[1], 1) === tag) l[1] = tag; else g.push([tag, tag]); return g; }, []);
  const block = (a, b, klasse, text = '') => ({ a, b, klasse, text });
  // What the line "Job" shows: where I am right now, or the selected job with the break after it
  function jobBahn(o) {
    const z = zugesagt(), jetzt = o || (z && auftraege().find((y) => y.id === z.id)), a = ich().absence, frei = ich().mediaFreeOn, pause = (b, c) => block(b, c, 'sx-b-pa', t('Break, no jobs'));
    if (a && a.media && a.until >= heute()) {
      const daheim = sp().frei === a.until ? X.wichtig(C()) : [], tage = Array.from({ length: R.tageBis(heute(), a.until) + 1 }, (_, i) => R.plusTage(heute(), i)).filter((d) => R.fehlt(a, d) && !daheim.some((y) => d >= y.von && d <= y.bis));
      return [...gruppen(tage).map(([b, c]) => block(b, c, 'sx-b-jo')), ...(frei > heute() ? [pause(R.plusTage(a.until, 1), R.plusTage(frei, -1))] : [])];
    }
    const davor = frei > heute() ? [pause(heute(), R.plusTage(frei, -1))] : [];
    if (!jetzt) return davor;
    // While "later" is selected, the chosen day counts. Days that are left out stay visible.
    const ab = ui.was === 'spaeter' && ui.ab ? ui.ab : X.beginn(C(), jetzt), tage = X.spanne(jetzt, ab), weg = jetzt.rlhu && jetzt.rlhu.frei, wichtig = X.wichtig(C()), raus = R.plusTage(ab, jetzt.kind === 'campaign' ? jetzt.weeks * 7 : jetzt.days);
    return [...davor, ...gruppen(tage).map(([b, c]) => block(b, c, wichtig.some((y) => y.von <= c && y.bis >= b) ? (weg ? 'sx-b-jo.sx-b-raus' : 'sx-b-jo.sx-b-weg') : 'sx-b-jo')), pause(raus, R.plusTage(raus, (C().realism >= 1 ? 30 : 7) - 1))];
  }
  function kalender(o) {
    const beginn = R.montag(heute()), lang = WOCHEN * 7, ende = R.plusTage(beginn, lang), x = (tag) => Math.max(0, Math.min(100, R.tageBis(beginn, tag) / lang * 100)), camp = rl().camp;
    const eigene = [
      ...rl().plan.filter((e) => R.OFFEN.includes(e.st)).map((e) => block(e.tag, e.tag, 'sx-b-te', e.art === 'show' ? t('Showmatch') : t('Scrim'))), ...((rl().liga || {}).belegt || []).filter((d) => d >= heute()).map((d) => block(d, d, 'sx-b-te', t('League'))),
      ...(camp ? [block(camp.montag, R.plusTage(camp.montag, 6), 'sx-b-te', t('Bootcamp'))] : []),
    ].sort((a, b) => a.a.localeCompare(b.a));
    const bahnen = [[t('Tournaments'), X.wichtig(C()).map((y) => block(y.von, y.bis, 'sx-b-tu', kurzName(y)))], [t('Your dates'), eigene], [t('Job'), jobBahn(o)]].map(([titel, l]) => [titel, l.filter((y) => y.b >= beginn && y.a < ende)]);
    // A name stands in its block if it fits, otherwise behind it, otherwise only in the tooltip.
    const zeile = ([titel, liste]) => [h('span.sx-wer', null, titel), h('span.sx-bahn', null, liste.map((y, i) => {
      const l = x(y.a), r = x(R.plusTage(y.b, 1)), dahinter = (liste[i + 1] ? x(liste[i + 1].a) : 100) - r, braucht = y.text.length * 0.95 + 1.5, innen = y.text && r - l > braucht;
      return [h(`i.${y.klasse}`, { title: y.text ? `${y.text}, ${kurzTag(y.a)}` : null, style: { 'inset-inline-start': `${l}%`, width: `${r - l}%` } }, innen && y.text), !innen && y.text && dahinter > braucht && h('em', { style: { 'inset-inline-start': `${r}%` } }, y.text)];
    }))];
    const worte = bahnen.filter(([, l]) => l.some((y) => y.text)).map(([titel, l]) => `${titel}: ${l.filter((y) => y.text).map((y) => `${y.text} ${kurzTag(y.a)}`).join(', ')}`).join('. ');
    return karte('', t('Calendar'), t('next {n} weeks', { n: zahl(WOCHEN) }), h('div.sx-kal', { role: 'img', 'aria-label': worte || t('Calendar') }, bahnen.map(zeile),
      h('span'), h('span.sx-mo', null, Array.from({ length: WOCHEN }, (_, i) => h('span', null, kurzTag(R.plusTage(beginn, i * 7))))), h('s', { style: { '--x': x(heute()) / 100 } })));
  }

  // ---- Right: what is selected ----
  const kopf = (plakette, titel, unter) => h('div.sx-z.sx-gross', null, plakette, h('span', null, h('b', null, eigen(titel)), h('small', null, unter)));
  const weite = (k) => { const n = R.stufe(rl(), k); return n === 3 ? 1 : Math.min(1, (X.punkte(rl(), k) - R.BEZIEHUNG[n]) / (R.BEZIEHUNG[n + 1] - R.BEZIEHUNG[n])); };
  // How well the brand knows me, and what comes next
  function leiter(k) {
    const stufe = R.stufe(rl(), k), n = X.fehlen(rl(), k);
    const danach = [() => t('then you can negotiate.'), () => t('then they pay 10 % more.'), () => t('then they pay 25 % more and their benefit stays.')][stufe];
    const satz = stufe === 3 ? t('You are their ambassador: 25 % more money, and the benefit stays.') : X.bereit(rl(), k) ? t('They want you as ambassador. You can accept on the page Brands.')
      : `${n === 1 ? t('1 more point until {level}:', { level: t(STUFEN[stufe + 1]) }) : t('{n} more points until {level}:', { n: zahl(n), level: t(STUFEN[stufe + 1]) })} ${danach()}`;
    return [h('div.sx-lei', { role: 'img', 'aria-label': t('Relationship: {level}', { level: t(STUFEN[stufe]) }) }, STUFEN.map((text, i) => h(`div${i <= stufe ? '.sx-an1' : ''}`, null, h('i', null, h('u', { style: { width: `${i < stufe ? 100 : i === stufe ? Math.round(weite(k) * 100) : 0}%` } })), h('span', null, t(text))))), absatz(satz, '.sx-leise')];
  }
  const vorteil = (v) => h('p.sx-te', null, h('b', null, t('What it brings you:')), ' ', t(VORTEIL[v][0]));
  const fuss = (...k) => h('div.sx-fuss', null, k), reihen = (...k) => h('div.sx-kn', null, k);
  const gross = (f, text, tue, mehr) => knopf('bt.haupt', f, einzeln(tue), mehr, text);
  const neben = (f, text, tue, mehr) => knopf('bt', f, einzeln(tue), mehr, text);
  const anlass = (x) => x && absatz(x.was === 'titel' ? t('Special offer because you won {event}.', { event: x.name }) : t('Special offer because you were the MVP of {event}.', { event: x.name }), '.sx-tg');
  // Asks a second time before something is gone. f names the question.
  function doppelt(f, text, frage, ja, tue) {
    if (ui.weg !== f) return reihen(neben(f, text, () => { ui.weg = f; zeichne('doch'); }));
    return [absatz(frage, '.sx-warn'), reihen(neben('doch', t('Keep it'), () => { ui.weg = null; zeichne(f); }), gross('wirklich', ja, tue))];
  }

  function auftragLesen(x) {
    const { o, k } = x, z = zugesagt(), ab = X.beginn(C(), o), spaeter = !!(o.rlhu && o.rlhu.ab > heute()), firma = { name: o.brandName };
    const geplant = X.tage(C(), o, ui.was === 'spaeter' && ui.ab ? ui.ab : ab).filter((tag) => rl().plan.some((e) => R.OFFEN.includes(e.st) && e.tag === tag) || ((rl().liga || {}).belegt || []).includes(tag));
    // The letter comes from the hub as HTML, only its paragraphs are taken over as text.
    const mail = () => (typeof window.sponsorMailHtml === 'function' ? h('div.sx-brief', { 'data-rolle': 'brief', tabindex: 0, 'aria-label': t('Letter') }, [...new DOMParser().parseFromString(window.sponsorMailHtml(o), 'text/html').querySelectorAll('p')].map((p) => h('p', { dir: 'auto' }, p.textContent))) : null);
    const oben = [kopf(platte(vomAuftrag(o), o.brandId, '.sx-g'), o.brandName, t(o.short)), leiter(k), anlass(x.sonder), fakten([t('Fee'), geld(o.fee)], [t('You are away'), wegText(o)], x.gebucht || spaeter ? [t('Starts on'), kurzTag(x.gebucht ? z.ab : ab)] : [t('Still open'), tageText(o.expires)])];
    const warnung = absatz(x.stoss.length ? t(x.stoss.some((y) => !['duel', 'cup'].includes(y.art)) ? 'You would miss {events}. Your club plays without you, and your coach will not forget that.' : 'You would miss {events}.', { events: x.stoss.map(kurzName).join(', ') }) : geplant.length ? t('You have something planned on {date} and could not be there.', { date: geplant.map(kurzTag).join(', ') }) : null, '.sx-warn');
    if (x.gebucht) return karte('.sx-d', null, null, oben, absatz(t('You have agreed. On {date} it starts by itself, and the money comes on the same day.', { date: tagText(z.ab) })), warnung, mail(), fuss(doppelt('weg', t('Call off'), t('That costs you {n} points with {name}.', { ...firma, n: zahl(-X.PUNKTE.geplatzt) }), t('Call it off'), () => tu({ art: 's-weg' }))));
    const ja = spaeter ? t('Agree for {date}', { date: kurzTag(ab) }) : t('Accept {m}', { m: geld(o.fee) });
    return karte('.sx-d', null, null, oben, warnung, verhandeln(x), !ui.was && mail(), fuss(absatz(x.zu, '.sx-leise'), reihen(
      neben('nein', t('Decline'), () => tu({ art: 's-nein', id: o.id })), X.verhandelbar(rl(), o) && neben('reden', t('Negotiate'), () => reden(x), { disabled: imMatch() || !ui.was || (ui.was === 'spaeter' && !ui.ab) }),
      gross('ja', ja, () => tu({ art: 's-ja', id: o.id }, () => sage(t('Signed with {name}.', firma))), { disabled: imMatch() || !!x.zu }))));
  }
  const WAS = { geld: 'More money', kurz: 'Shorter', spaeter: 'Start later' };
  const antwort = (o) => { const { ok } = o.rlhu.v, n = { name: o.brandName }; return ok ? t('{name} agrees.', n) : t('{name} does not agree. The offer stays as it was.', n); };
  const reden = ({ o }) => {
    const { was, ab } = ui;
    tu({ art: 's-rede', id: o.id, was, ...(was === 'spaeter' && { ab }) }, () => { const neu = auftraege().find((y) => y.id === o.id); if (neu) sage(antwort(neu)); }, 'ja');
  };
  function verhandeln({ o, k, stoss }) {
    const v = o.rlhu && o.rlhu.v;
    if (v) return h(`p.sx-te.sx-${v.ok ? 'gut' : 'warn'}`, null, h('b', null, `${t(WAS[v.was])}: `), antwort(o));
    if (R.stufe(rl(), k) < 1) return absatz(t('You can negotiate as soon as you have worked for them once.'), '.sx-leise');
    const geht = X.wasGeht(C(), o), frei = o.kind === 'campaign' && stoss.length, tage = ui.was === 'spaeter' ? X.starttage(C(), o) : [], berater = sp().berater;
    if (ui.was === 'spaeter' && !ui.ab) ui.ab = (tage.find((d) => !d.stoss.length) || tage[0] || {}).tag || null;
    const unter = {
      geld: () => t('{a} instead of {b}', { a: geld(X.gage(rl(), { ...o, rlhu: { ...o.rlhu, geld: true } })), b: geld(o.fee) }), spaeter: () => t('On a day you choose'),
      kurz: () => (frei ? t('Free for {event}, you miss no match', { event: stoss.map(kurzName).join(', ') }) : o.kind === 'campaign' ? t('One weekend less') : t('One day less')),
    };
    return [h('div.lb', null, t('Negotiate, one try. If they say no, the offer stays as it is.')),
      h('div.sx-ve', { role: 'group', 'aria-label': t('Negotiate') }, Object.keys(WAS).filter((w) => geht[w]).map((w) => knopf('sx-vo', `was-${w}`, () => { Object.assign(ui, { was: ui.was === w ? null : w, ab: null }); zeichne(`was-${w}`); }, dran(ui.was === w), h('span', null, h('b', null, t(WAS[w])), h('small', null, unter[w]())), h('em', null, prozent(X.chance(rl(), o, w)))))),
      ui.was === 'spaeter' && h('select.sx-tag', { 'data-f': 'ab', 'aria-label': t('First day'), onchange: (e) => { ui.ab = e.target.value; zeichne('ab'); } }, tage.map((d) => h('option', { value: d.tag, selected: d.tag === ui.ab }, reihe(tagText(d.tag, { weekday: 'short', day: 'numeric', month: 'long' }), d.stoss.length ? t('misses {event}', { event: kurzName(d.stoss[0]) }) : t('fits'))))),
      berater && absatz(t('With {name} on your side: +{n} %.', { name: berater.name, n: zahl(Math.round(berater.pay * 100)) }), '.sx-leise')];
  }

  const versprechen = (o) => [h('div.lb', null, t('What do you promise {name}?', { name: name(o.k) })), h('div.sx-ve', { role: 'group', 'aria-label': t('What do you promise {name}?', { name: name(o.k) }) },
    o.ziele.map((z, n) => knopf('sx-vo', `stufe${n}`, () => { ui.stufe = n; zeichne(`stufe${n}`); }, dran(ui.stufe === n), h('span', null, h('b', null, zielText(z)), h('small', null, t(['Safe', 'Normal', 'Bold'][n]))), h('em', null, t('{m} bonus', { m: geld(P.bonus({ lohn: o.lohn, stufe: n })) })))))];
  // More money from a partner: one click, one try
  function mehrLohn(o) {
    const k = o.k;
    if (o.rede) return absatz(o.rede.ok ? t('{name} agrees.', { name: name(k) }) : t('{name} does not agree. The offer stays as it was.', { name: name(k) }), o.rede.ok ? '.sx-gut' : '.sx-warn');
    if (R.stufe(rl(), k) < 1) return null;
    return h('div.sx-ve.sx-oben', null, knopf('sx-vo', 'reden', einzeln(() => tu({ art: 's-rede', k }, () => { const neu = X.offerte(rl(), k); if (neu && neu.rede) sage(neu.rede.ok ? t('{name} agrees.', { name: name(k) }) : t('{name} does not agree. The offer stays as it was.', { name: name(k) })); }, 'ja')), {}, h('span', null, h('b', null, t('Negotiate, one try')), h('small', null, t('{a} instead of {b}', { a: geld(X.lohnMehr(o)), b: geld(o.lohn) }))), h('em', null, prozent(X.chanceBei(rl(), k, 'geld')))));
  }
  const brief = (k) => h('div.sx-brief', { 'data-rolle': 'brief', tabindex: 0, 'aria-label': t('Letter') }, h('p', null, reihe(t('Hello {name}', { name: ich().name }), t(MARKEN[k].brief, { rival: (R.spieler(C(), rl().rivalenListe[0]) || { name: '?' }).name }))));
  const markenKopf = (k) => kopf(marke(k, '.sx-g'), name(k), reihe(t(MARKEN[k].br), art(k)));
  function angebotLesen(s, o) {
    const frei = P.freierPlatz(rl(), o.k), voll = frei == null, fakt = fakten([t('a month'), geld(o.lohn)], [t('Contract until'), tagText(o.ende)], [t('Still open'), tageText(o.bis)]);
    const besetzt = voll && absatz(MARKEN[o.k].h ? t('The main place is taken at the moment') : t('Both small places are taken at the moment'), '.sx-warn');
    if (s === 'club') {
      const emp = pt().club.empf === o.k;
      return karte('.sx-d', null, null, markenKopf(o.k), fakt, vorteil(o.v), absatz(t('Goal for the club: {goal}. The bonus would be {m}.', { goal: zielText(o.ziele[1]), m: geld(P.bonus({ lohn: o.lohn, stufe: 1 })) })),
        absatz(t('{name} signs with one partner every Monday. From 50 trust your recommendation decides, you have {n}.', { name: trainer(), n: zahl(C().trust || 0) })),
        fuss(besetzt || absatz(t('The money goes to the club, the benefit to the whole team.'), '.sx-leise'), reihen(gross('ja', emp ? t('Recommended') : t('Recommend'), () => tu({ art: 'p-empf', k: emp ? null : o.k }), { disabled: imMatch() || voll, ...dran(emp) }))));
    }
    return karte('.sx-d', null, null, markenKopf(o.k), leiter(o.k), anlass(o.sonder), fakt, vorteil(o.v), versprechen(o), mehrLohn(o), brief(o.k), fuss(besetzt || absatz(hinweis(o.k, o), '.sx-leise'), reihen(neben('nein', t('Decline'), () => tu({ art: 'p-nein', k: o.k })),
      gross('ja', t('Sign'), () => tu({ art: 'p-ja', k: o.k, stufe: ui.stufe }, () => { ui.wahl.uebersicht = `p${frei}`; sage(t('Signed with {name}.', { name: name(o.k) })); }), { disabled: imMatch() || voll }))));
  }
  function vertragLesen(s, i, v) {
    const meins = s === 'ich', laufend = v.st === 'laeuft', ziel = laufend ? P.zielJetzt(C(), rl(), v) : v.ziel, stand = laufend ? P.stand(C(), rl(), s, v) : v.erreicht || 0, weit = von(stand, ziel.n), bonus = geld(P.bonus(v)), ende = () => tu({ art: 'p-ende', platz: i }), letztes = absatz(zuletztText(s), '.sx-leise');
    const oben = [markenKopf(v.k), meins && leiter(v.k), fakten([t('a month'), geld(v.neu ? v.neu.lohn : v.lohn)], laufend ? [t('Payments left'), zahl(v.raten)] : v.neu ? [t('Still open'), tageText(v.bis)] : [t('Contract'), t('over')], [t('Bonus'), bonus])];
    if (laufend) {
      return karte('.sx-d', null, null, oben, h('div.sx-zi.sx-frei', null, h('span', null, zielText(ziel)), h('span', null, weit)), balken(stand, ziel.n, zielText(ziel)),
        absatz(stand >= ziel.n ? t('Goal reached. {m} bonus follow at the end of the contract.', { m: bonus }) : t('If you reach the goal, there is a bonus of {m} at the end.', { m: bonus })), vorteil(v.v), absatz(`${t('Contract until')} ${tagText(v.ende)}.`, '.sx-leise'),
        fuss(letztes, meins && doppelt('weg', t('End the contract'), `${t('Really end the contract? The bonus is gone then, and {name} will not be back for half a year.', { name: name(v.k) })} ${t('That costs you {n} points with {name}.', { name: name(v.k), n: zahl(-X.PUNKTE.ende) })}`, t('End it'), ende)));
    }
    const ergebnis = { geschafft: () => [h('b.gut', null, t('Goal reached.')), ' ', meins ? t('{m} bonus is on your account.', { m: bonus }) : t('{m} bonus for the club.', { m: bonus })], verfehlt: () => [h('b.ab', null, t('Goal missed:')), ' ', weit, '. ', t('No bonus.')], ohne: () => [t('No tournament in that time, so there is no result.')] }[v.st]();
    if (!meins) return karte('.sx-d', null, null, oben, absatz(ergebnis), v.neu && absatz(t('{name} extends on Monday.', { name: trainer() })), fuss(letztes));
    if (!v.neu) return karte('.sx-d', null, null, oben, absatz(ergebnis), fuss(letztes, reihen(gross('frei', t('Clear the place'), ende))));
    return karte('.sx-d', null, null, oben, absatz([...ergebnis, ' ', t('We would like to go on and pay 15 % more a month.')]), vorteil(v.v), versprechen(v.neu), mehrLohn(v.neu),
      fuss(absatz(hinweis(v.k, v.neu), '.sx-leise'), reihen(neben('frei', t('No, thanks'), ende), gross('ja', t('Extend'), () => tu({ art: 'p-weiter', platz: i, stufe: ui.stufe }, () => sage(t('Signed with {name}.', { name: name(v.k) })))))));
  }
  function freiLesen(s, i) {
    return karte('.sx-d', t('Place free'), null, absatz(i === 0 ? t('A main partner stays for six months and pays the most.') : t('A partner stays for three months. You have two places for them.')),
      absatz(s === 'ich' ? t('Partners pay every month and bring a benefit. You are never away for them.') : t('The money goes to the club, the benefit to the whole team.')), absatz(t('New offers come on Mondays.')),
      !verein() && absatz(t('Without a club nobody asks at the moment. It goes on as soon as you have signed somewhere. You take your own partners along to the new club.')), fuss(absatz(zuletztText(s), '.sx-leise')));
  }

  // ---- The pages ----
  function uebersicht() {
    const alle = anfragen(), w = auswahl(alle), x = alle.find((y) => y.f === w), gezeigt = alle.filter(FILTER[ui.filter][1]), i = Number(w[1]), da = pt().ich.plaetze.filter((v) => v && !P.platzFrei(v)).length;
    const rechts = /^p\d/.test(w) ? (pt().ich.plaetze[i] ? vertragLesen('ich', i, pt().ich.plaetze[i]) : freiLesen('ich', i)) : x.art === 'partner' ? angebotLesen('ich', x.o) : auftragLesen(x);
    const knoepfe = Object.entries(FILTER).map(([k, [text]]) => h('button', { 'data-f': `f-${k}`, ...dran(ui.filter === k), onclick: () => { ui.filter = k; zeichne(`f-${k}`); } }, t(text)));
    return h('div.sx-drei', null, karte('.sx-li', t('Your partners'), t('{a} of {b} places', { a: zahl(da), b: zahl(3) }), [0, 1, 2].map((n) => platz('ich', n, w))),
      h('div.sx-mitte', null, kalender(x && x.art === 'auftrag' ? x.o : null), karte('', t('Requests'), t('{n} open', { n: zahl(alle.length) }), h('div.sx-fi', { role: 'group', 'aria-label': t('Show') }, knoepfe),
        h('div.sx-an', { 'data-rolle': 'anfragen' }, gezeigt.map((y) => anfrageKarte(y, w)), !gezeigt.length && absatz(t('Nothing here at the moment.'), '.sx-leise'), gesperrt() && absatz(t('Jobs only come to players with {n} followers on Y.', { n: zahl(((S.player || {}).sponsors || {}).need || 50000) }), '.sx-leise')))), rechts);
  }
  // Every brand in one of four columns. Brands of the hub appear once they have asked or I have worked for them.
  function marken() {
    const x = pt().ich, jobs = new Map(auftraege().map((o) => [X.schluessel(o), o])), fragt = new Set([...jobs.keys(), ...x.angebote.map((o) => o.k)]), platzDa = sp().botschafter.length < X.BOTSCHAFTER;
    const alle = [...new Set([...Object.keys(MARKEN).filter((k) => MARKEN[k].s === 'ich' && !MARKEN[k].hub), ...jobs.keys(), ...Object.keys(sp().hub)])].filter((k) => MARKEN[k] || jobs.has(k)).map((k) => {
      const m = MARKEN[k] || vomAuftrag(jobs.get(k)), hubs = k.startsWith('h-'), stufe = R.stufe(rl(), k), p = X.punkte(rl(), k), [hat, braucht] = hubs ? [1, 1] : P.interesse(C(), rl(), k), weit = Math.min(1, hat / braucht), fehlen = X.fehlen(rl(), k);
      const [rang, stand] = x.plaetze.some((v) => v && v.k === k && v.st === 'laeuft') ? [0, art(k)] : fragt.has(k) ? [1, t('is asking')] : x.pause[k] > heute() ? [4, t('again from {date}', { date: kurzTag(x.pause[k]) })]
        : stufe ? [2, fehlen === 1 ? t('1 more point') : t('{n} more points', { n: zahl(fehlen) })] : weit >= 1 ? [3, hubs ? '' : t('interested')] : [5 - weit / 2, prozent(Math.floor(weit * 100) / 100)];
      return { k, m, hubs, stufe, p, weit, stand, rang: rang - p / 100 };
    }).sort((a, b) => a.rang - b.rang || a.m.n.localeCompare(b.m.n));
    function taste({ k, m, stufe, stand }) {
      if (stufe === 3 && ui.weg === k) return h('span.sx-zwei', null, knopf('kl', 'doch', () => { ui.weg = null; zeichne(`amt-${k}`); }, {}, t('Keep it')), knopf('kl', 'wirklich', einzeln(() => tu({ art: 's-botweg', k })), {}, t('Really step down')));
      if (stufe === 3) return knopf('kl.leise', `amt-${k}`, () => { ui.weg = k; zeichne('doch'); }, {}, t('Step down'));
      if (X.bereit(rl(), k)) return platzDa ? knopf('kl.sx-gold', `bot-${k}`, einzeln(() => tu({ art: 's-bot', k }, () => sage(t('You are the ambassador of {name} now.', { name: m.n })), `amt-${k}`)), {}, t('Become ambassador')) : h('em', null, t('Both places taken'));
      return h('em', null, stand);
    }
    const zeile = (e) => h('li', null, platte(e.m, e.hubs ? e.k.slice(2) : null, '.sx-k'), h('span.sx-am', null, h('b', null, eigen(e.m.n)), h('small', null, e.stufe === 3 && ui.weg === e.k ? t('You fall back to {n} points.', { n: zahl(R.BEZIEHUNG[3] - X.ABGEBEN) }) : !e.hubs && e.stufe === 0 && e.weit < 1 ? sucht(e.k) : MARKEN[e.k] && (!e.hubs || e.stufe > 1) ? t(VORTEIL[MARKEN[e.k].v][1]) : t('Jobs')),
      e.p > 0 && e.stufe < 3 && balken(Math.round(weite(e.k) * 100), 100, t('Relationship: {level}', { level: t(STUFEN[e.stufe]) }))), taste(e));
    const TEXT = ['Pays the normal price. After the first job you know each other.', 'You can negotiate: more money, shorter or later.', 'Pays 10 % more. Brands from the jobs can become your partner now.', 'Pays 25 % more, and their benefit stays without a contract.'];
    return h('div.sx-vier', null, STUFEN.map((titel, i) => {
      const hier = alle.filter((e) => e.stufe === i), leer = i === 3 ? t('From {n} points a brand asks you. Jobs and reached goals bring 3, tasks 1.', { n: zahl(R.BEZIEHUNG[3]) }) : t('Nobody here yet.');
      return karte(`.sx-sp.sx-s${i}`, t(titel), i === 3 ? t('{a} of {b}', { a: zahl(hier.length), b: zahl(X.BOTSCHAFTER) }) : zahl(hier.length), absatz(t(TEXT[i]), '.sx-leise'), hier.length ? h('ul', { 'data-rolle': `marken${i}`, tabindex: 0, 'aria-label': t(titel) }, hier.map(zeile)) : absatz(leer));
    }));
  }
  function club() {
    if (!verein()) return karte('', t('You have no club at the moment.'), null, absatz(t('The partners of a club stay with the club. This page starts again with your next one.')));
    const x = pt().club, da = (w) => /^p[012]$/.test(w || '') || x.angebote.some((o) => `o-${o.k}` === w);
    if (!da(ui.wahl.club)) ui.wahl.club = x.angebote.length ? `o-${x.angebote[0].k}` : 'p0';
    const w = ui.wahl.club, i = Number(w[1]), rechts = w.startsWith('o-') ? angebotLesen('club', x.angebote.find((o) => `o-${o.k}` === w)) : x.plaetze[i] ? vertragLesen('club', i, x.plaetze[i]) : freiLesen('club', i);
    const zeile = (o) => h('button.sx-a', { 'data-f': `w-o-${o.k}`, ...dran(w === `o-${o.k}`), onclick: () => waehle(`o-${o.k}`) }, marke(o.k, '.sx-k'), h('span.sx-am', null, h('b.sx-t', null, eigen(name(o.k))), h('span.sx-u', null, h('small', null, t(VORTEIL[o.v][1])), chip('pa', art(o.k)), x.empf === o.k && chip('gr', t('Recommended')))), h('span.sx-e', null, h('b', null, geld(o.lohn)), h('small', null, t('a month'))));
    const andere = Object.keys(MARKEN).filter((k) => MARKEN[k].s === 'club' && !x.angebote.some((o) => o.k === k) && !x.plaetze.some((v) => v && v.k === k)).map((k) => { const [a, b] = P.interesse(C(), rl(), k); return { k, p: Math.min(1, a / b) }; }).sort((a, b) => b.p - a.p);
    return h('div.sx-drei', null, karte('.sx-li', t('Partners of the club'), null, [0, 1, 2].map((n) => platz('club', n, w))),
      h('div.sx-mitte', null, karte('', t('Requests'), t('{n} open', { n: zahl(x.angebote.length) }), h('div.sx-an', null, x.angebote.map(zeile), !x.angebote.length && absatz(t('There is no open offer at the moment. New ones come on Mondays, as long as a place is free.'), '.sx-leise'))),
        karte('.sx-sp', t('Who looks for what'), null, h('ul.sx-zweisp', { 'data-rolle': 'clubmarken', tabindex: 0, 'aria-label': t('Who looks for what') }, andere.map(({ k, p }) => h('li', null, marke(k, '.sx-k'), h('span.sx-am', null, h('b', null, eigen(name(k))), h('small', null, p < 1 ? sucht(k) : t(VORTEIL[MARKEN[k].v][1]))), h('em', null, x.pause[k] > heute() ? t('again from {date}', { date: kurzTag(x.pause[k]) }) : p >= 1 ? t('interested') : prozent(Math.floor(p * 100) / 100))))))), rechts);
  }
  const laufende = (s) => pt()[s].plaetze.filter((v) => v && v.st === 'laeuft'), summe = (s) => laufende(s).reduce((n, v) => n + v.lohn, 0);
  const wartet = () => (fertig(S) ? P.offen(rl()) + (gesperrt() ? 0 : X.neu(C(), rl())) : 0);
  function kopfzeile() {
    const wert = (text, n) => h('div.sx-we', null, h('small', null, text), h('b', null, n)), s = ui.seite === 'club' ? 'club' : 'ich', naechster = `${R.plusTage(`${heute().slice(0, 8)}28`, 5).slice(0, 8)}01`, g = sp().geld;
    return h('section.k.sx-kopf', null, knopf('kl.sx-zur', 'zurueck', () => gehe(null, 'kachel'), { disabled: false }, icon('zurueck'), t('Agency')), h('h2', null, t('Sponsors')),
      wert(t('Partners a month'), geld(summe(s))), wert(t('Next payment'), tagText(naechster)), wert(t('Possible bonus'), geld(laufende(s).reduce((n, v) => n + P.bonus(v), 0))), s === 'ich' && wert(t('This season'), geld(g.saison === C().season ? g.n : 0)),
      h('div.seg.sx-seg', { role: 'group', 'aria-label': t('Sponsors') }, [['uebersicht', t('Overview')], ['marken', t('Brands')], ['club', (verein() || {}).name || t('Club')]].map(([k, text]) => h('button', { 'data-f': `s-${k}`, ...dran(ui.seite === k), onclick: () => gehe(k, `s-${k}`) }, text))));
  }

  // ---- Drawing ----
  const wurzel = () => document.querySelector(`.${VOR}sx`);
  // Drawn for 1868 by 800, the same as the tab "Ultimate". Below 0.7 the text gets too small, then the page scrolls instead.
  function zoomen(el) {
    const faktor = Math.max(0.7, Math.min(1.8, el.clientWidth / 1868, el.clientHeight / 800));
    el.style.setProperty('--rlhu-zoom', faktor);
    el.style.setProperty('--rlhu-w', `${el.clientWidth / faktor}px`);
    el.style.setProperty('--rlhu-h', `${el.clientHeight / faktor}px`);
  }
  const innen = (...inhalt) => h('div.innen', { onkeydown: (e) => { if (e.key === 'Escape') gehe(null, 'kachel'); } }, inhalt);
  let berater = null; // the agent we have asked for last, see below
  function zeichne(fokus) {
    const el = wurzel();
    if (!el || !S || !S.career) return;
    const rollen = new Map([...el.querySelectorAll('[data-rolle]')].map((x) => [x.dataset.rolle, x.scrollTop])), oben = el.scrollTop, an = fokus || (el.contains(document.activeElement) ? document.activeElement.dataset.f : null);
    el.dir = window.I18N.dir();
    el.lang = sprache();
    zoomen(el);
    try {
      if (!fertig(S)) {
        el.replaceChildren(innen(karte('', t('Sponsors'), null, absatz(fehler || t('Getting everything ready...')), fehler && gross('start', t('Try again'), () => { fehler = null; tu({ art: 'start' }); }))));
        if (!fehler && !laeuft && !imMatch()) tu({ art: 'start' }, null, an);
      } else {
        X.kenne(rl());
        el.replaceChildren(innen(kopfzeile(), { uebersicht, marken, club }[ui.seite]()));
        // The hub has another agent than we know of: bring our side up to date, once.
        const jetzt = (C().agent || {}).tier || null;
        if (jetzt !== ((sp().berater || {}).tier || null) && berater !== jetzt && !laeuft && !imMatch()) { berater = jetzt; tu({ art: 's-blick' }, null, an); }
      }
    } catch (e) {
      console.error('[RL Hub Ultimate] Sponsors', e);
      el.replaceChildren(innen(karte('', t('Sponsors'), null, absatz(t('This page could not be shown. The rest of the hub is not affected.')), knopf('kl', 'zurueck', () => gehe(null, 'kachel'), { disabled: false }, t('Agency')))));
    }
    zoomen(el); // again, in small windows there is now a scroll bar
    for (const x of el.querySelectorAll('[data-rolle]')) x.scrollTop = x.dataset.rolle === 'brief' ? 0 : rollen.get(x.dataset.rolle) || 0;
    el.scrollTop = oben;
    // If the button is gone, the selected request gets the focus, otherwise the first button of the page.
    const nimm = (wahl) => { const x = el.querySelector(wahl); return x && !x.disabled ? x : null; };
    const ziel = an && (nimm(`[data-f="${an}"]`) || nimm(`[data-f="w-${ui.wahl[ui.seite]}"]`) || nimm('[data-f]'));
    if (ziel) ziel.focus({ preventScroll: true });
  }
  addEventListener('resize', () => { const el = wurzel(); if (el) zoomen(el); });

  // ---- The tile in the agency ----
  function kachelInhalt() {
    if (!fertig(S)) return [h('p.sx-te', null, t('Partners, jobs and what brands think of you.'))];
    X.kenne(rl());
    const n = wartet(), auf = X.offeneAufgaben(rl()).length, jobs = auftraege().length;
    const zeile = (v, i) => {
      if (!v) return h('div', null, h('span.sx-pl.sx-k.sx-leer', { 'aria-hidden': 'true' }, '+'), h('span', null, h('small', null, i ? t('Partner') : t('Main partner')), h('b', null, t('Place free'))));
      const laufend = v.st === 'laeuft', ziel = laufend ? P.zielJetzt(C(), rl(), v) : v.ziel, stand = laufend ? P.stand(C(), rl(), 'ich', v) : v.erreicht || 0;
      return h('div', null, marke(v.k, '.sx-k'), h('span', null, h('span', null, h('b', null, eigen(name(v.k))), h('b', null, geld(v.lohn))), balken(stand, ziel.n, zielText(ziel))));
    };
    return [h('div.sx-mini', null, pt().ich.plaetze.map(zeile)),
      h('div.sx-chips', null, n > 0 && chip('neu', n === 1 ? t('1 waits for your answer') : t('{n} wait for your answer', { n: zahl(n) })), auf > 0 && chip('gold', auf === 1 ? t('1 task open') : t('{n} tasks open', { n: zahl(auf) })), jobs > 0 && chip('ruhig', jobs === 1 ? t('1 job') : t('{n} jobs', { n: zahl(jobs) }))),
      h('div.sx-su', null, h('span', null, t('Partners a month')), h('b', null, geld(summe('ich'))))];
  }
  function amHub(fokus) {
    const kachel = document.querySelector(`.${VOR}sx-kachel`), auf = () => gehe('uebersicht', 'zurueck');
    if (!kachel) return;
    kachel.addEventListener('click', auf);
    kachel.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); auf(); } });
    const el = kachel.querySelector('.panel-body');
    if (el) { el.dir = window.I18N.dir(); el.replaceChildren(...kachelInhalt()); }
    if (fokus === 'kachel') kachel.focus({ preventScroll: true });
  }

  const huelle = (was, f) => { const alt = window[was]; window[was] = function (...a) { return f(() => alt.apply(this, a)); }; };
  huelle('tabInnerHtml', (alt) => (amOrt() ? `<div class="${VOR}ult ${VOR}sx"></div>` : alt()));
  // Opens our page instead of the hub's window, whose button does not work for players. The hub locks the tile below 50,000 followers, partners start much earlier.
  huelle('agencySponsorsPanelHtml', (alt) => (window.isPlayerMode() ? window.fifaPanelHtml({ title: t('Sponsors'), cls: `clickable agency-panel ${VOR}sx-kachel`, attrs: ' role="button" tabindex="0"', body: '<div></div>' }) : alt()));
  huelle('render', (alt) => {
    if (S && S.saveId !== spiel) { spiel = S.saveId; ui = anfang(); fehler = null; berater = null; }
    if (ui.seite && !amOrt()) ui.seite = null;
    const el = wurzel(), vorher = el && el.contains(document.activeElement) ? document.activeElement.dataset.f : null, oben = el ? el.scrollTop : 0, rollen = el ? [...el.querySelectorAll('[data-rolle]')].map((x) => [x.dataset.rolle, x.scrollTop]) : [];
    const r = alt();
    try {
      if (S && S.career && window.isPlayerMode()) {
        const fokus = ui.fokus || vorher, neu = amOrt() && wurzel();
        ui.fokus = null;
        if (neu) {
          zeichne(fokus);
          neu.scrollTop = oben;
          for (const [rolle, y] of rollen) { const x = rolle !== 'brief' && neu.querySelector(`[data-rolle="${rolle}"]`); if (x) x.scrollTop = y; }
        } else amHub(fokus);
      }
    } catch (e) { console.error('[RL Hub Ultimate] Sponsors', e); }
    return r;
  });
  // A click on a tab of the hub always leads to the hub's page, also on the one that is already open.
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-action="tab"]')) ui.seite = null; }, true);
  if (typeof S !== 'undefined' && S && S.career) window.render();
}
