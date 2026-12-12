({ karriere, worte }) => {
  // Profilfenster und Update-Meldung. Läuft im Hauptfenster des Hubs und nutzt dessen Daten (S), Bilder (logoSrc, photoOf) und Wörterbuch (I18N).
  // Namen kommen aus dem Spielstand, deshalb geht Text nur über textContent in die Seite.
  if (window.__rlhuProfil) return;
  window.__rlhuProfil = true;

  const VOR = 'rlhu-';
  const sprache = () => window.I18N.getLanguage();
  const fuelle = (text, werte) => text.replace(/\{(\w+)\}/g, (_, k) => werte[k] ?? '');
  const t = (text, werte = {}) => (worte[text] ? fuelle(worte[text][sprache()] || text, werte) : window.I18N.tl(text, werte));
  const ort = () => window.I18N.localeOf(sprache());
  const zahl = (n) => new Intl.NumberFormat(ort()).format(n || 0);
  const geld = (n) => new Intl.NumberFormat(sprache() === 'ar' ? 'en-US' : ort(), { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n || 0);
  const platz = (n) => window.I18N.ordinal(n);
  const reihe = (...teile) => teile.filter(Boolean).join(sprache() === 'ar' ? '، ' : ', ');

  // h('div.box.gross', { title: 'x', onclick: f }, kind, 'Text')
  function h(wahl, attr, ...kinder) {
    const [tag, ...klassen] = wahl.split('.');
    const el = document.createElement(tag);
    el.className = klassen.map((k) => VOR + k).join(' ');
    if (tag === 'button') el.type = 'button';
    for (const [k, v] of Object.entries(attr || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') Object.entries(v).forEach(([n, w]) => el.style.setProperty(n, w));
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kinder.flat(Infinity).filter((k) => k != null && k !== false));
    return el;
  }
  const englisch = (text) => h('span.en', { dir: 'ltr' }, text);
  const bild = (src, klasse) => h(`img.${klasse}`, { src, alt: '' });

  const svg = (inhalt, box = '0 0 48 48') => new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" aria-hidden="true">${inhalt}</svg>`, 'image/svg+xml').documentElement;
  const WAPPEN = '<path fill="currentColor" opacity=".35" d="M24 3l17 6v13c0 11-7 19-17 23C14 41 7 33 7 22V9z"/><path fill="currentColor" d="M24 12l3.500 7.400 8 1-5.900 5.600 1.500 8L24 30l-7.100 4 1.500-8-5.900-5.600 8-1z"/>';
  const POKAL = '<path fill="currentColor" d="M13 5h22v13c0 7-4.500 12-11 12s-11-5-11-12z"/><path fill="none" stroke="currentColor" stroke-width="3" d="M13 9H6v4c0 5 3 8 8 9M35 9h7v4c0 5-3 8-8 9"/><path fill="currentColor" d="M21.500 29h5v7h-5zM14 36h20v6H14z"/>';
  const WELTPOKAL = '<path fill="currentColor" d="M11 18h26c0 9-5 14-13 14s-13-5-13-14z"/><circle cx="24" cy="11" r="9" fill="#eef4fb"/><path d="M24 7.200l3.400 2v3.800L24 15l-3.400-2V9.200z" fill="none" stroke="#7e93b0" stroke-width="1.200"/><path fill="none" stroke="currentColor" stroke-width="3" d="M12 20H5c0 5 4 9 10 9M36 20h7c0 5-4 9-10 9"/><path fill="currentColor" d="M21.500 31h5v6h-5zM12 37h24v7H12z"/>';
  const BALL = '<defs><radialGradient id="rlhu-ball" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#e3ecf9"/><stop offset="1" stop-color="#a9bcd8"/></radialGradient></defs><circle cx="72" cy="72" r="72" fill="url(#rlhu-ball)"/><g fill="none" stroke="#8ea4c4" stroke-width="5.400"><path d="M72 38.900V2.200M100.700 55.400L132.500 37.100M100.700 88.600L132.500 106.900M72 105.100V141.800M43.300 88.600L11.500 106.900M43.300 55.400L11.500 37.100"/><path fill="#dfe9f8" d="M72 38.900l28.700 16.500v33.200L72 105.100 43.300 88.600V55.400z"/></g>';
  const FARBE = [0, 1, 1, 2, 2, 3];
  const symbol = (stufe) => svg([WAPPEN, POKAL, WAPPEN, POKAL, WAPPEN, WELTPOKAL][stufe]);

  const initialen = (name) => String(name || '?').trim().slice(0, 1).toUpperCase();
  function gesicht(id, name, ich, klasse) {
    const eigenes = ich && S.social && S.social.profile && S.social.profile.avatar;
    const foto = !ich && photoOf(id);
    const src = eigenes || (foto && (foto.src || 'players/' + encodeURIComponent(foto.file)));
    if (!src) return h(`span.${klasse}.ohne`, null, initialen(name));
    const el = bild(src, klasse);
    if (foto) el.style.objectPosition = `${foto.x}% ${foto.y}%`;
    return el;
  }
  function wappen(logo, name, klasse) {
    if (!logo) return h(`span.${klasse}.ohne`, null, initialen(name));
    const hell = (S.logoLums || {})[logo];
    return bild(logoSrc(logo), hell != null && hell < 0.34 ? `${klasse}.aufhell` : klasse);
  }

  const kasten = (titel, ...inhalt) => h('section.bx', null, titel && h('h4', null, titel), ...inhalt);
  const paare = (zeilen) => h('dl.kv', null, zeilen.filter(Boolean).flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)]));

  const ART = { worlds1v1: '1v1 World Championship', worlds2v2: '2v2 World Championship', worlds: '3v3 World Championship', open: 'Regional Open', major: 'Major', lcq: 'Last Chance Qualifier' };
  function platzZeile(p, mitClub) {
    const farbe = !p.platz ? 'leer' : p.platz <= 3 ? ['gold', 'silber', 'bronze'][p.platz - 1] : 'rest';
    let text = t('Not played yet');
    if (p.platz) {
      const clubs = !mitClub ? null : p.clubs.length > 1 ? reihe(...p.clubs.map((c) => t('{n} with {name}', { n: c.anzahl, name: c.name }))) : p.clubs.length ? t('with {name}', { name: p.clubs[0].name }) : null;
      text = p.platz === 1 && p.anzahl > 1
        ? [t('{n} wins', { n: p.anzahl }), clubs].filter(Boolean).join(': ')
        : reihe(p.name !== ART[p.art] && p.name, t('Season {n}', { n: p.saison }), clubs, p.partner && t('with {name}', { name: p.partner }));
    }
    return h('div.pr', null, h(`div.pl.${farbe}`, null, p.platz ? platz(p.platz) : '–'), h('div', null, h('b', null, t(ART[p.art])), h('small', null, text)));
  }

  function reiterIch({ ich }) {
    const { spieler: s, statistik } = ich;
    const werte = h('div.st');
    const knoepfe = [['saison', t('Season {n}', { n: S.career.season })], ['karriere', t('Career')], ['duelle', '1v1/2v2']].map(([k, text]) => h('button', { onclick: () => zeige(k), 'data-k': k }, text));
    function zeige(k) {
      const w = statistik[k];
      const quote = w.shots ? new Intl.NumberFormat(ort(), { style: 'percent' }).format(w.goals / w.shots) : '–';
      werte.replaceChildren(...[[zahl(w.games), t('Games')], [zahl(w.wins), t('Wins')], [zahl(w.mvps), 'MVP'], [quote, t('Accuracy')], [zahl(w.goals), t('Goals')], [zahl(w.shots), t('Shots')], [zahl(w.assists), t('Assists')], [zahl(w.saves), t('Saves')]]
        .map(([a, b]) => h('div', null, h('b', null, a), h('span', null, b))));
      knoepfe.forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k));
    }
    zeige('saison');
    const ehren = [...ich.auszeichnungen.map((a) => [t('Event MVP, season {n}', { n: a.saison }), zahl(a.anzahl)]), ...ich.saisonMvp.map((n) => [t('Season MVP'), t('Season {n}', { n })])];
    const von100 = (n) => (n == null ? null : t('{n} of 100', { n: zahl(Math.round(n)) }));
    return h('div.ich', null,
      kasten(t('My best finishes'), ich.plaetze.map((p) => platzZeile(p, true))),
      h('div.col', null,
        h('section.bx', null, h('h4', null, t('Stats'), h('span.seg', null, knoepfe)), werte),
        kasten(t('Awards'), ehren.length ? paare(ehren) : h('p.leise', null, t('None yet')))),
      h('div.col', null,
        kasten(t('Contract and status'), paare([
          s.contractSeasons != null && [t('Contract'), s.contractSeasons === 1 ? t('1 season left') : t('{n} seasons left', { n: s.contractSeasons })],
          [t('Wage'), geld(s.wage)],
          S.career.wallet && [t('Balance'), geld(S.career.wallet.balance)],
          [t('Followers'), zahl(s.followers)],
          s.morale != null && [t('Morale'), von100(s.morale)],
          S.career.trust != null && [t('Trust'), von100(S.career.trust)],
        ])),
        ich.stationen.length > 0 && kasten(t('Clubs'), ich.stationen.map((c) => h('div.way', null, wappen(c.logo, c.club, 'logo'),
          h('div', null, h('b', null, c.club), h('small', null, c.aktuell ? t('since season {n}', { n: c.saisonVon }) : t('Season {n}, until {name}', { n: c.saisonVon, name: c.bis }))))))));
  }

  function reiterTeam({ team }) {
    const region = (S.career.regions || []).find((r) => r.id === team.club.region);
    const gebiet = region && t(region.name);
    return h('div.team', null,
      h('section.bx', null,
        h('div.tmh', null, wappen(team.club.logo, team.club.name, 'gross'), h('div', null, h('b', null, team.club.name), gebiet && h('span', null, gebiet))),
        paare([
          team.rang && [t('World ranking'), t('{place} ({n} points)', { place: platz(team.rang), n: zahl(team.punkte) })],
          team.rangRegion && gebiet && [gebiet, platz(team.rangRegion)],
          team.club.manager && [t('Manager'), team.club.manager.name],
          [t('Followers'), zahl(team.club.followers)],
        ]),
        h('h4', null, t('Best finishes')),
        team.plaetze.map((p) => platzZeile(p, false)),
        team.laeuft && h('div.pr', null, h('div.pl.leer', null, '…'), h('div', null, h('b', null, team.laeuft.name), h('small', null, t('In progress')))),
        !team.plaetze.length && !team.laeuft && h('p.leise', null, t('None yet'))),
      kasten(t('Squad'), team.kader.map((k) => h(k.ich ? 'div.pp.ichzeile' : 'div.pp', null, gesicht(k.id, k.name, k.ich, 'foto'),
        h('div', null, k.name, h('small', null, k.start ? t('Starter') : t('Bench'))), h('b', null, zahl(k.rating))))),
      kasten(t('All events'), team.turniere.length
        ? h('table.tl', null, h('tbody', null, team.turniere.map((e) => h('tr', null, h('td', null, e.name + ' ', h('small', null, t('Season {n}', { n: e.saison }))), h(e.platz === 1 ? 'td.sieg' : 'td', null, platz(e.platz))))))
        : h('p.leise', null, t('None yet'))));
  }

  const ABSTAND = 118, RAND = 80, BREITE = 1172;
  function reiterTitel(p, nachWahl) {
    const alle = p.titel;
    // Halt auf dem Karriereweg: alle Titel aus demselben Turnier
    const halte = [];
    alle.forEach((x, i) => {
      const letzter = halte[halte.length - 1];
      if (letzter && letzter.turnier === x.turnier && letzter.saison === x.saison) letzter.titel.push(i);
      else halte.push({ turnier: x.turnier, saison: x.saison, titel: [i] });
    });
    const haltVon = (i) => halte.findIndex((x) => x.titel.includes(i));
    let aktiv = alle.findIndex((x) => x.key === p.aktiv);
    let blick = aktiv >= 0 ? aktiv : alle.length - 1;
    const { spieler } = p.ich;
    const club = p.team && p.team.club;
    const karte = (x, i) => {
      const abstand = i - blick, weit = Math.abs(abstand), mitte = !abstand;
      return h(`button.kt.k${x ? FARBE[x.stufe] : 0}${mitte ? '.mitte' : ''}`, {
        onclick: () => gehe(i), tabindex: mitte || !x ? -1 : 0, 'aria-label': x && x.text,
        style: { '--z': 10 - weit, filter: `brightness(${1 - weit * 0.26}) saturate(${1 - weit * 0.2})`, transform: `translateX(${abstand * 186 + Math.sign(abstand) * 34}px) translateZ(${-weit * 120}px) rotateY(${-abstand * 13}deg)` },
      }, h('span.in'), h('span.co', null,
        mitte ? [h('span.o', null, zahl(spieler.rating), club && club.logo && bild(logoSrc(club.logo), 'ologo')), gesicht(spieler.id, spieler.name, true, 'f'), h('span.n', null, spieler.name)]
          : [h('span.sy', null, symbol(x.stufe)), h('span.m', null, englisch(x.modus))],
        x && h('span.t', null, englisch(x.text)),
        x && h('span.w', null, x.saison ? reihe(x.turnier, t('Season {n}', { n: x.saison })) : String(x.jahr))));
    };

    const deck = h('div.deck'), knopf = h('button.go', { onclick: waehle }), fehler = h('p.fehler', { role: 'alert' });
    const links = h('button.ar.l', { onclick: () => gehe(blick - 1), 'aria-label': t('Previous title') }, '‹');
    const rechts = h('button.ar.r', { onclick: () => gehe(blick + 1), 'aria-label': t('Next title') }, '›');
    const stg = h('div.stg', null, links, rechts, deck, knopf, fehler);
    if (!alle.length) {
      deck.append(karte(null, blick));
      knopf.remove(); links.remove(); rechts.remove();
      return h('div.mix', { dir: 'ltr' }, stg, h('p.leer2', { dir: 'auto' }, t('No titles yet. Play an RLCS event to earn your first - Contender, Champion and the rest go here.')));
    }

    const breite = Math.max(BREITE, RAND * 2 + (halte.length - 1) * ABSTAND);
    const schritt = halte.length > 1 ? (breite - RAND * 2) / (halte.length - 1) : 0;
    const x0 = (i) => (halte.length > 1 ? RAND + i * schritt : BREITE / 2);
    const ball = h('span.ball', null, svg(BALL, '0 0 144 144')), schweif = h('span.schweif');
    const bahn = h('div.bahn', { style: { width: breite + 'px', '--len': breite - 48 + 'px' } }, h('span.gleis'), schweif,
      halte.map((halt, i) => [
        halt.saison && (i === 0 || halte[i - 1].saison !== halt.saison) && h('span.sz', { style: { left: (i ? x0(i) - schritt / 2 : 12) + 'px' } }, h('span', { dir: 'auto' }, t('Season {n}', { n: halt.saison }))),
        h('div.halt', { style: { left: x0(i) + 'px' } },
          h('div.ic', null, halt.titel.map((n) => h(`button.k${FARBE[alle[n].stufe]}`, { onclick: () => gehe(n), 'data-n': n, 'aria-label': alle[n].text, title: alle[n].text }, symbol(alle[n].stufe)))),
          h('i.pu'), h('div.na', null, englisch(halt.turnier || String(alle[halt.titel[0]].jahr)))),
      ]), ball);
    const weg = h('div.weg', { onwheel: (e) => { if (!e.deltaX) { weg.scrollLeft += e.deltaY; e.preventDefault(); } } }, bahn);

    function zeichne(sanft) {
      const hier = alle[blick], halt = haltVon(blick);
      stg.className = `${VOR}stg ${VOR}k${FARBE[hier.stufe]}`;
      deck.replaceChildren(...alle.map((y, i) => (Math.abs(i - blick) < 4 ? karte(y, i) : null)).filter(Boolean));
      knopf.textContent = blick === aktiv ? t('Active from your next match') : t('Wear this title');
      knopf.classList.toggle(VOR + 'ist', blick === aktiv);
      fehler.textContent = '';
      links.disabled = blick === 0;
      rechts.disabled = blick === alle.length - 1;
      bahn.querySelectorAll('[data-n]').forEach((b) => { b.setAttribute('aria-current', Number(b.dataset.n) === blick); b.classList.toggle(VOR + 'aktiv', Number(b.dataset.n) === aktiv); });
      ball.style.left = x0(halt) + 'px';
      ball.style.rotate = halt * 150 + 'deg';
      schweif.style.width = x0(halt) - 24 + 'px';
      weg.scrollTo({ left: x0(halt) - BREITE / 2, behavior: sanft ? 'smooth' : 'instant' });
    }
    function gehe(i) { if (i >= 0 && i < alle.length && i !== blick) { blick = i; zeichne(true); } }
    async function waehle() {
      if (blick === aktiv) return;
      const i = blick;
      try {
        S = await window.hub.lockerSave({ ...(S.career.locker || {}), title: alle[i].key });
        aktiv = i;
        nachWahl(alle[i]);
        zeichne(true);
      } catch { fehler.textContent = t('The title could not be saved.'); }
    }
    const el = h('div.mix', { dir: 'ltr' }, stg, weg);
    el.taste = (e) => { if (e.key === 'ArrowLeft') gehe(blick - 1); else if (e.key === 'ArrowRight') gehe(blick + 1); else return; e.preventDefault(); };
    el.sichtbar = () => zeichne(false);
    return el;
  }

  const archive = new Map();
  async function archiv() {
    const saisons = (S.career.seasonHistory || []).map((s) => s.season);
    return (await Promise.all(saisons.map(async (n) => {
      const key = `${S.saveId}|${S.career.startDate}|${n}`;
      if (!archive.has(key)) archive.set(key, await window.hub.getSeasonHistory(n));
      return archive.get(key);
    }))).filter(Boolean);
  }

  let offen = null;
  async function oeffne() {
    if (offen || !S || !S.career) return;
    offen = true;
    try {
      const p = karriere.profil(S.career, await archiv(), { starter: S.starters });
      const profil = (S.social && S.social.profile) || {};
      const titelText = h('div.pht', { dir: 'ltr' });
      const zeigeTitel = (x) => { titelText.textContent = x ? x.text : ''; titelText.className = `${VOR}pht ${VOR}k${x ? FARBE[x.stufe] : 0}`; };
      if (p.titel) zeigeTitel(p.titel.find((x) => x.key === p.aktiv));
      const reiter = [p.ich && [t('Me'), () => reiterIch(p)], p.team && [t('Team'), () => reiterTeam(p)], p.ich && [t('Titles'), () => reiterTitel(p, zeigeTitel)]].filter(Boolean);
      const inhalt = h('div.inhalt', { role: 'tabpanel' });
      let seite = null;
      const tabs = reiter.map(([name, bau], i) => h('button', { role: 'tab', onclick: () => wechsle(i, bau) }, name));
      function wechsle(i, bau) {
        tabs.forEach((b, n) => b.setAttribute('aria-selected', n === i));
        seite = bau();
        inhalt.replaceChildren(seite);
        if (seite.sichtbar) seite.sichtbar();
      }
      const ich = p.ich && p.ich.spieler, club = p.team && p.team.club;
      const kopf = h('header.ph', null, h('div.banner', { style: profil.banner ? { 'background-image': `url("${profil.banner}")` } : {} }),
        h('div.phi', null, ich ? gesicht(ich.id, ich.name, true, 'av') : club && wappen(club.logo, club.name, 'av'),
          h('div', null, h('div.phn', null, ich ? ich.name : club.name), titelText,
            ich && h('div.phc', null, reihe(club && club.name, t('{n} years old', { n: zahl(ich.age) }), ich.nation && window.I18N.nationName(ich.nation)))),
          ich && h('div.ovr', null, zahl(ich.rating))),
        h('button.px', { onclick: () => fenster.close(), 'aria-label': t('Close') }, '×'));
      const fenster = h('dialog.profil', { dir: window.I18N.dir(), lang: sprache(), 'aria-label': ich ? ich.name : club.name, tabindex: -1 }, h('div.prof', null, kopf, h('div.tabs', { role: 'tablist' }, tabs), inhalt));
      fenster.addEventListener('click', (e) => { if (e.target === fenster) fenster.close(); });
      fenster.addEventListener('close', () => { offen = null; fenster.remove(); removeEventListener('resize', groesse); const n = document.querySelector('.topbar .ident-wrap'); if (n) n.focus(); });
      const groesse = () => fenster.style.setProperty('--rlhu-zoom', Math.max(0.7, Math.min(innerWidth / 1280, innerHeight / 720)));
      fenster.taste = (e) => seite && seite.taste && seite.taste(e);
      addEventListener('resize', groesse);
      groesse();
      document.body.append(fenster);
      offen = fenster;
      fenster.showModal();
      wechsle(0, reiter[0][1]);
      fenster.focus();
    } catch (e) {
      if (offen && offen.remove) offen.remove();
      offen = null;
      console.error('[RL Hub Ultimate] Profil', e);
    }
  }

  // Meldung unten rechts. Die Antwort geht an addon/updater.js zurück.
  let letzteMeldung = null;
  window.__rlhuMeldung = ({ version, bisher, punkte }) => new Promise((antworten) => {
    if (letzteMeldung) letzteMeldung();
    const jetzt = h('button.b.haupt', { onclick: () => schluss('jetzt') });
    const karte = h('aside.meldung', { dir: window.I18N.dir(), lang: sprache(), role: 'status' }, h('div.mb', null,
      h('h4', null, t('Version {n} is here', { n: version })), h('p', null, t('You have {n}.', { n: bisher })),
      punkte.length > 0 && h('ul', null, punkte.map((x) => h('li', { dir: 'auto' }, x))),
      h('div.reihe', null, jetzt, h('button.b', { onclick: () => schluss('spaeter') }, t('Later')))));
    const stand = () => {
      const imMatch = !!(S && S.career && S.career.pendingMatch != null);
      jetzt.disabled = imMatch;
      jetzt.textContent = imMatch ? t('Possible after your match') : t('Update now');
    };
    const uhr = setInterval(stand, 2000);
    letzteMeldung = () => { clearInterval(uhr); karte.remove(); letzteMeldung = null; };
    const schluss = (wahl) => { letzteMeldung(); antworten(wahl); };
    stand();
    document.body.append(karte);
  });

  // Tasten gehören dem offenen Fenster, sonst reagiert der Hub darunter mit.
  addEventListener('keydown', (e) => {
    if (offen && offen.taste) { e.stopImmediatePropagation(); offen.taste(e); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.topbar .ident-wrap')) { e.preventDefault(); oeffne(); }
  }, true);
  document.addEventListener('click', (e) => { if (!offen && e.target.closest('.topbar .ident-wrap')) oeffne(); });

  // Der Hub zeichnet die Kopfzeile ständig neu, deshalb jedes Mal wieder anklickbar machen.
  const anklickbar = () => {
    const n = document.querySelector('.topbar .ident-wrap:not([role])');
    if (!n) return;
    n.setAttribute('role', 'button');
    n.setAttribute('tabindex', '0');
    n.setAttribute('aria-haspopup', 'dialog');
    n.title = t('Open profile');
  };
  new MutationObserver(anklickbar).observe(document.getElementById('app'), { childList: true, subtree: true });
  anklickbar();
}
