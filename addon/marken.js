'use strict';
// The 40 invented brands that can become partners, and what they bring. Data only, the rules are in partner.js.
// n name, br trade, s side (the player 'ich' or the club), h main partner, z factor for the pay, g goal, v benefit, sucht what it looks for,
// f and i color of the plate and of the mark on it, m mark (48 by 48, drawn for this project), brief the letter to the player.
// All texts are English keys of sprachen.json.
const MARKEN = {
  flinqo: {
    n: 'Flinqo', br: 'Internet provider', s: 'ich', h: 1, z: 1.1, g: 'follower', v: 'zuschauer', sucht: ['follower', 100000], f: '#2463eb', i: '#fff',
    m: '<path fill-rule="evenodd" d="M8 36l4-12h6l-4 12zM19 36l7-20h6l-7 20zM30 36l9-28h6l-9 28z"/>',
    brief: 'your audience grows faster than our network. We would like to come along for six months. In return your showmatches run at the very top of our home page.',
  },
  tidewick: {
    n: 'Tidewick', br: 'Watches', s: 'ich', h: 1, z: 0.95, g: 'platz', v: 'praemie', sucht: ['titel', null], f: '#e0b04a', i: '#231a05',
    m: '<path fill-rule="evenodd" d="M24 6a18 18 0 1 0 0 36 18 18 0 0 0 0-36zm0 5a13 13 0 0 1 12.600 9.700c-4.600-2.600-8.300-1-12.600 1.600s-8 4-12.700 1.900A13 13 0 0 1 24 11z"/><path fill-rule="evenodd" d="M19 2h10v5H19zM19 41h10v5H19z"/>',
    brief: 'you have won a tournament, and right on time. We are looking for someone like that. Win with our watch on your wrist and we pay the win bonus a second time.',
  },
  quillhopper: {
    n: 'Quillhopper', br: 'Monitors', s: 'ich', h: 1, z: 1.05, g: 'tore', v: 'scrimxp', sucht: ['wertung', 85], f: '#0c7c8d', i: '#fff',
    m: '<path fill-rule="evenodd" d="M8 7h32a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V11a4 4 0 0 1 4-4zm1 5v18h30V12z"/><path fill-rule="evenodd" d="M19 35h10v4h6v4H13v-4h6zM13 27l7-10 5 7 4-4 6 7z"/>',
    brief: 'somebody who sees balls as early as you do needs no new monitor. Take it anyway. We will go through your scrims together in slow motion.',
  },
  zingaroo: {
    n: 'Zingaroo', br: 'E-scooters', s: 'ich', h: 1, z: 1.15, g: 'shows', v: 'aktion', sucht: ['follower', 250000], f: '#b7e34b', i: '#1a2403',
    m: '<path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M27 8h8l5 26M9 34h17c0-6 4-10 9-10"/><ellipse cx="9" cy="38" rx="5.5" ry="5.5"/><ellipse cx="40" cy="38" rx="5.5" ry="5.5"/>',
    brief: 'we are fast, but only up to 20. You are faster. With our team you can manage two appearances in one day before a showmatch.',
  },
  orbunkel: {
    n: 'Orbunkel', br: 'Phones', s: 'ich', h: 1, z: 1, g: 'vorlagen', v: 'clip', sucht: ['mvp', null], f: '#5b3fc4', i: '#fff',
    m: '<path fill-rule="evenodd" d="M15 3h18a4 4 0 0 1 4 4v34a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm9 10a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-4 24v3h8v-3z"/>',
    brief: 'best player of the tournament, and your phone has a crack. We cannot watch that. Film your clips with us from now on and somebody will actually watch them.',
  },
  glimmotter: {
    n: 'Glimmotter', br: 'Lamps', s: 'ich', h: 1, z: 0.85, g: 'siege', v: 'stream', sucht: ['follower', 25000], f: '#ffd45e', i: '#2a1f02',
    m: '<path fill-rule="evenodd" d="M14 6h20l7 18H7z"/><path fill-rule="evenodd" d="M22 24h4v14h-4zM14 38h20v5H14z"/>',
    brief: 'in the last stream one could only see your forehead. We will light up the rest. People who see you stay longer, and you practice longer.',
  },
  hushmoth: {
    n: 'Hushmoth', br: 'Headsets', s: 'ich', h: 0, z: 1.1, g: 'shows', v: 'hype', sucht: ['wertung', 80], f: '#7048ea', i: '#fff',
    m: '<path fill-rule="evenodd" d="M22.500 21C18 10 5 8 4 16c0 9 7 12 13 12-5 3-6 9-1.500 11.500S23 37 22.500 31zM25.500 21C30 10 43 8 44 16c0 9-7 12-13 12 5 3 6 9 1.500 11.500S25 37 25.500 31z"/><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M22 15c-1-5-4-8-7-9M26 15c1-5 4-8 7-9"/>',
    brief: 'our headsets are quiet, our advertising is not. Before each of your showmatches we make noise for a whole week.',
  },
  thumblewick: {
    n: 'Thumblewick', br: 'Controller grips', s: 'ich', h: 0, z: 1, g: 'tore', v: 'scrimxp', sucht: ['wertung', 65], f: '#f9783c', i: '#2a0f02',
    m: '<path fill-rule="evenodd" d="M24 5a19 19 0 1 0 0 38 19 19 0 0 0 0-38zm0 7a12 12 0 1 1 0 24 12 12 0 0 1 0-24z"/><ellipse cx="24" cy="24" rx="7" ry="7"/>',
    brief: 'no normal grip survives as many goals as you score. We will send you new ones. In return our engineers watch your scrims, and you learn something from it too.',
  },
  nappalo: {
    n: 'Nappalo', br: 'Mattresses', s: 'ich', h: 0, z: 0.9, g: 'siege', v: 'woche', sucht: ['top', 4], f: '#3fb8b0', i: '#04211f',
    m: '<path fill-rule="evenodd" d="M30 5a13 13 0 1 0 10 19A14 14 0 0 1 30 5z"/><rect x="5" y="33" width="38" height="9" rx="4.500"/>',
    brief: 'whoever sleeps at night learns faster during the day. Sounds boring, but it is true. You get a bed, we get a photo of it.',
  },
  rumblepelt: {
    n: 'Rumblepelt', br: 'Sportswear', s: 'ich', h: 0, z: 1, g: 'rivale', v: 'rivale', sucht: ['rival', 40], f: '#d93a45', i: '#fff',
    m: '<path fill-rule="evenodd" d="M9 6c3 12 2 23-3 36 8-9 12-21 11-36zM21 5c3 13 2 25-3 38 9-10 13-22 12-38zM34 6c3 12 2 23-4 36 9-9 14-21 13-36z"/>',
    brief: '{rival} and you, everybody watches that. We will tease your rivals a little so that they say yes more often. The winning is up to you.',
  },
  loopadoo: {
    n: 'Loopadoo', br: 'Clip app', s: 'ich', h: 0, z: 0.9, g: 'follower', v: 'follower', sucht: ['shows', 2], f: '#e24d97', i: '#24030f',
    m: '<path fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" d="M24 24c-4-6-8-9-12-9a9 9 0 0 0 0 18c4 0 8-3 12-9s8-9 12-9a9 9 0 0 1 0 18c-4 0-8-3-12-9z"/>',
    brief: 'your showmatches are already running as clips in our app. With a contract at least your name would be below them.',
  },
  crumbolt: {
    n: 'Crumbolt', br: 'Cereal bars', s: 'ich', h: 0, z: 0.8, g: 'siege', v: 'verlosung', sucht: ['follower', 2000], f: '#f2cf3f', i: '#272003',
    m: '<path fill-rule="evenodd" d="M6 13a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v7a4 4 0 0 0-1 7.800V35a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5zm20-1L15 26h7l-2 10 12-15h-8z"/>',
    brief: 'every month we raffle a box of bars on your channel. Whoever wants to take part has to follow you. That is enough for us, hopefully for you too.',
  },
  pudgewing: {
    n: 'Pudgewing', br: 'Gaming chairs', s: 'ich', h: 0, z: 1, g: 'paraden', v: 'stream', sucht: ['wertung', 70], f: '#2d3b8f', i: '#fff',
    m: '<path fill-rule="evenodd" d="M15 4h18l2 21H13zM8 21h5l2 8h18l2-8h5l-4 14H12zM22 35h4v5h9v4H13v-4h9z"/>',
    brief: 'you save everything except your posture. Our chair does that for you. Then three hours of streaming in one go are no problem.',
  },
  mintoffel: {
    n: 'Mintoffel', br: 'Slippers', s: 'ich', h: 0, z: 0.85, g: 'scrims', v: 'rabatt', sucht: ['follower', 5000], f: '#8fe0c0', i: '#06251a',
    m: '<path fill-rule="evenodd" d="M4 33c0-4 3-6 7-6l14-2c3-8 9-12 15-11 4 1 4 6 4 10v9a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zm25-7c4 1 8 1 11-1 0-4 0-7-2-7-4 0-7 3-9 8z"/>',
    brief: 'everybody wears slippers at a bootcamp, few people know that. We fit out your team and pay part of the rent.',
  },
  krispolino: {
    n: 'Krispolino', br: 'Popcorn', s: 'ich', h: 0, z: 1, g: 'shows', v: 'zuschauer', sucht: ['region', 'na'], f: '#d2382b', i: '#fff',
    m: '<path fill-rule="evenodd" d="M11 20h26l-4 25H15z"/><ellipse cx="15" cy="14" rx="6" ry="6"/><ellipse cx="24" cy="10" rx="7" ry="7"/><ellipse cx="33" cy="14" rx="6" ry="6"/>',
    brief: 'people eat popcorn when you play, and a lot of it. We invite our customers, they bring friends.',
  },
  wobblegum: {
    n: 'Wobblegum', br: 'Chewing gum', s: 'ich', h: 0, z: 0.85, g: 'vorlagen', v: 'clip', sucht: ['follower', 10000], f: '#f58bc4', i: '#2b0419',
    m: '<path fill-rule="evenodd" d="M20 5a16 16 0 1 0 0 32 16 16 0 0 0 0-32zm-5 6a6 6 0 0 0-6 7h4a3 3 0 0 1 3-3z"/><path fill-rule="evenodd" d="M31 33c5-1 9 2 12 8-6 2-12 1-16-4z"/>',
    brief: 'a good assist is like a good bubble: timing is everything. Send us your best clips and we will stick them everywhere.',
  },
  toastrich: {
    n: 'Toastrich', br: 'Toasters', s: 'ich', h: 0, z: 0.8, g: 'siege', v: 'woche', sucht: ['wertung', 55], f: '#c98a4b', i: '#1f1002',
    m: '<path fill-rule="evenodd" d="M12 6h24c6 0 9 4 9 8 0 3-2 5-4 6v20a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V20c-2-1-4-3-4-6 0-4 3-8 9-8zm4 16v4h4v-4zm12 0v4h4v-4zm-11 9c3 5 11 5 14 0z"/>',
    brief: 'no training before breakfast. That is our only tip, and it works. The toaster is on us.',
  },
  gripmunk: {
    n: 'Gripmunk', br: 'Mouse pads', s: 'ich', h: 0, z: 0.95, g: 'paraden', v: 'zusage', sucht: ['wertung', 75], f: '#7a4a25', i: '#fff',
    m: '<path fill-rule="evenodd" d="M10 18c0-7 6-11 14-11s14 4 14 11v3H10zM22 2h4v6h-4zM12 24h24c0 10-6 17-12 21-6-4-12-11-12-21z"/>',
    brief: 'yes, you play with a controller. We do not care, the pad looks good. We know many players and will put in a good word for you.',
  },
  noodlarm: {
    n: 'Noodlarm', br: 'Instant noodles', s: 'ich', h: 0, z: 0.85, g: 'scrims', v: 'trost', sucht: ['scrims', 5], f: '#ff9d2e', i: '#2a1300',
    m: '<path fill-rule="evenodd" d="M5 22h38c0 10-6 16-12 18v4H17v-4C11 38 5 32 5 22z"/><path fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" d="M16 17c-3-4 3-6 0-11M24 17c-3-4 3-6 0-11M32 17c-3-4 3-6 0-11"/>',
    brief: 'noodles help after a defeat. We will tell your fans exactly that, so they stay even when it is not going well.',
  },
  kettlewisp: {
    n: 'Kettlewisp', br: 'Tea', s: 'ich', h: 0, z: 0.95, g: 'paraden', v: 'hype', sucht: ['region', 'rest'], f: '#4d7a3a', i: '#fff',
    m: '<path fill-rule="evenodd" d="M14 18h20c4 4 5 9 4 15-1 5-4 8-8 8H18c-4 0-7-3-8-8l-1-6-6-7 3-3 6 5zM20 11h8v5h-8z"/><path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M38 22c8-1 9 9 0 11"/>',
    brief: 'our tea needs three minutes, your showmatches last longer. We will put pots everywhere beforehand.',
  },
  duskpaw: {
    n: 'Duskpaw', br: 'Backpacks', s: 'ich', h: 0, z: 1.05, g: 'platz', v: 'rabatt', sucht: ['major', null], f: '#3d4a63', i: '#fff',
    m: '<ellipse cx="24" cy="33" rx="11" ry="9"/><ellipse cx="9" cy="22" rx="4.5" ry="6"/><ellipse cx="19" cy="12" rx="4.5" ry="6.5"/><ellipse cx="30" cy="12" rx="4.5" ry="6.5"/><ellipse cx="40" cy="22" rx="4.5" ry="6"/>',
    brief: 'whoever travels to Majors needs a backpack. Whoever goes to a bootcamp does too. We will chip in for the camp.',
  },
  squintelope: {
    n: 'Squintelope', br: 'Glasses', s: 'ich', h: 0, z: 1.1, g: 'vorlagen', v: 'gage', sucht: ['wertung', 88], f: '#14b87a', i: '#03230f',
    m: '<g fill="none" stroke="currentColor" stroke-width="4.500" stroke-linecap="round"><circle cx="14" cy="27" r="8.500"/><circle cx="34" cy="27" r="8.500"/><path d="M21 23c2-2 4-2 6 0M6 23L3 14M42 23l3-9"/></g>',
    brief: 'you see team mates that others miss. We can advertise with that. At showmatches we join the negotiations for you, because contracts have very small print.',
  },
  tucanela: {
    n: 'Tucanela', br: 'Fruit gums', s: 'ich', h: 0, z: 1, g: 'follower', v: 'verlosung', sucht: ['region', 'sam'], f: '#ffb02e', i: '#2b1500',
    m: '<path fill-rule="evenodd" d="M6 24C6 12 14 6 24 6c14 0 20 8 20 15-6-3-12-3-17 1v20h-9C10 40 6 33 6 24zm12-8a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/>',
    brief: 'South America has a player like you, and we have the fruit gums to match. Every month we raffle a bag that fits into no suitcase.',
  },
  fjordelina: {
    n: 'Fjordelina', br: 'Woolen hats', s: 'ich', h: 0, z: 1, g: 'platz', v: 'zusage', sucht: ['region', 'eu'], f: '#4aa3df', i: '#03182a',
    m: '<path fill-rule="evenodd" d="M24 8c10 0 16 8 17 20H7C8 16 14 8 24 8zM5 31h38v9H5z"/><ellipse cx="24" cy="6" rx="5" ry="5"/>',
    brief: 'in cold halls the one with warm ears wins. With our hat everybody recognizes you, and some say yes for that reason alone.',
  },
  torvanta: {
    n: 'Torvanta', br: 'Coach trips', s: 'club', h: 1, z: 1.1, g: 'platz', v: 'abende', sucht: ['major', null], f: '#15774a', i: '#fff',
    m: '<path fill-rule="evenodd" d="M7 10a5 5 0 0 1 5-5h24a5 5 0 0 1 5 5v25a3 3 0 0 1-3 3h-2v5h-6v-5H18v5h-6v-5h-2a3 3 0 0 1-3-3zm5 2v12h24V12zm1 17v4h7v-4zm15 0v4h7v-4z"/><path fill-rule="evenodd" d="M2 14h3v9H2zM43 14h3v9h-3z"/>',
  },
  stitchmoor: {
    n: 'Stitchmoor', br: 'Team wear', s: 'club', h: 1, z: 0.95, g: 'siege', v: 'abst', sucht: ['kader', 200000], f: '#dfe5e8', i: '#161d21',
    m: '<path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M9 10l12 12M21 10L9 22M27 26l12 12M39 26L27 38"/><path fill-rule="evenodd" d="M27 9h13v5H27zM8 33h13v5H8z"/>',
  },
  skyotter: {
    n: 'Skyotter', br: 'Airline', s: 'club', h: 1, z: 1.15, g: 'platz', v: 'camp', sucht: ['welt', 10], f: '#1173c7', i: '#fff',
    m: '<path fill-rule="evenodd" d="M3 22L45 5 36 42 23 32l-5 10-3-14z"/>',
  },
  grandolph: {
    n: 'Grandolph', br: 'Furniture', s: 'club', h: 1, z: 0.85, g: 'siege', v: 'halten', sucht: ['kader', 50000], f: '#8a4b2f', i: '#fff',
    m: '<path fill-rule="evenodd" d="M11 11h26a5 5 0 0 1 5 5v5a6 6 0 0 0-6 6v3H12v-3a6 6 0 0 0-6-6v-5a5 5 0 0 1 5-5z"/><path fill-rule="evenodd" d="M4 25a4 4 0 0 1 5 4v4h30v-4a4 4 0 1 1 6 3v8h-4v4h-5v-4H12v4H7v-4H3v-8a4 4 0 0 1 1-7z"/>',
  },
  bytebadger: {
    n: 'Bytebadger', br: 'Analysis software', s: 'club', h: 0, z: 1.1, g: 'scrims', v: 'wissen', sucht: ['top', 4], f: '#4560dd', i: '#fff',
    m: '<path fill-rule="evenodd" d="M8 8l8 4c5-3 11-3 16 0l8-4 1 12c0 12-8 21-17 22C15 41 7 32 7 20zm9 8l-5 5 6 10 2-13zm14 0l-3 2 2 13 6-10z"/>',
  },
  scrimhalla: {
    n: 'Scrimhalla', br: 'Training center', s: 'club', h: 0, z: 1, g: 'scrims', v: 'zusagen', sucht: ['scrims', 3], f: '#f0983a', i: '#2a1500',
    m: '<path fill-rule="evenodd" d="M24 5l20 13v5H4v-5zM8 27h6v12H8zM21 27h6v12h-6zM34 27h6v12h-6zM5 41h38v4H5z"/>',
  },
  fizzlewood: {
    n: 'Fizzlewood', br: 'Juice spritzers', s: 'club', h: 0, z: 0.9, g: 'siege', v: 'halten', sucht: ['top', 4], f: '#56b64c', i: '#071d05',
    m: '<path fill-rule="evenodd" d="M41 6C22 6 9 15 9 29c0 4 1 7 3 9 5-12 13-19 22-23-8 6-15 14-18 25 15 3 27-10 25-34z"/><ellipse cx="8" cy="10" rx="3.5" ry="3.5"/><ellipse cx="16" cy="6" rx="2.5" ry="2.5"/>',
  },
  rainbeaver: {
    n: 'Rainbeaver', br: 'Insurance', s: 'club', h: 0, z: 0.9, g: 'platz', v: 'neu', sucht: ['nichts', null], f: '#2f8fe0', i: '#04121f',
    m: '<path fill-rule="evenodd" d="M24 5C12 5 4 14 4 25c3-3 7-3 10 0 3-3 7-3 10 0 3-3 7-3 10 0 3-3 7-3 10 0C44 14 36 5 24 5z"/><path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M24 25v12a5 5 0 0 0 9 2"/>',
  },
  crustavio: {
    n: 'Crustavio', br: 'Bakery', s: 'club', h: 0, z: 0.8, g: 'siege', v: 'zusagen', sucht: ['nichts', null], f: '#d9a45b', i: '#231302',
    m: '<path fill-rule="evenodd" d="M6 30c0-14 14-20 28-20 8 0 9 8 5 14-6 9-14 16-25 16-6 0-8-5-8-10zm9 1l4-8 4-1-4 9zm10-4l4-8 4-1-4 9z"/>',
  },
  mufflemole: {
    n: 'Mufflemole', br: 'Soundproofing', s: 'club', h: 0, z: 1.05, g: 'siege', v: 'geheim', sucht: ['welt', 20], f: '#4a3a5e', i: '#fff',
    m: '<path fill-rule="evenodd" d="M5 18h8L24 8v32L13 30H5z"/><path fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" d="M31 19l11 11M42 19L31 30"/>',
  },
  notefinch: {
    n: 'Notefinch', br: 'Notes app', s: 'club', h: 0, z: 1, g: 'scrims', v: 'merken', sucht: ['scrims', 5], f: '#f4e06a', i: '#262003',
    m: '<path fill-rule="evenodd" d="M9 4h22l9 9v31H9zm6 15v4h18v-4zm0 8v4h18v-4zm0 8v4h11v-4z"/>',
  },
  heatherpuff: {
    n: 'Heatherpuff', br: 'Heat patches', s: 'club', h: 0, z: 0.9, g: 'siege', v: 'abst', sucht: ['kader', 20000], f: '#a84c90', i: '#fff',
    m: '<path fill-rule="evenodd" d="M26 3c2 9 12 13 12 25a14 14 0 0 1-28 0c0-6 3-10 6-13 0 5 2 7 4 8 1-8 2-14 6-20z"/>',
  },
  trophymoss: {
    n: 'Trophymoss', br: 'Trophies', s: 'club', h: 0, z: 1.1, g: 'platz', v: 'camp', sucht: ['titel', null], f: '#6b7a1e', i: '#fff',
    m: '<path fill-rule="evenodd" d="M13 5h22v12c0 7-4 12-11 12s-11-5-11-12z"/><path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M13 9H6c0 8 3 11 8 11M35 9h7c0 8-3 11-8 11"/><path fill-rule="evenodd" d="M21 28h6v8h-6zM14 36h20v7H14z"/>',
  },
  cablesnail: {
    n: 'Cablesnail', br: 'Network hardware', s: 'club', h: 0, z: 1, g: 'scrims', v: 'sim', sucht: ['top', 8], f: '#26707a', i: '#fff',
    m: '<path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M5 41h32c4 0 7-3 7-7V20M24 41a15 15 0 1 1 13-15 9 9 0 1 1-9-9 5 5 0 1 1-1 10"/>',
  },
  gondolux: {
    n: 'Gondolux', br: 'Cable cars', s: 'club', h: 0, z: 1.05, g: 'platz', v: 'abst', sucht: ['camp', null], f: '#c9332b', i: '#fff',
    m: '<path fill-rule="evenodd" d="M2 8l44-5v4L2 12zM22 8h4v9h-4z"/><path fill-rule="evenodd" d="M12 17h24a5 5 0 0 1 5 5v17a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V22a5 5 0 0 1 5-5zm0 6v9h10v-9zm14 0v9h10v-9z"/>',
  },
  burrowtown: {
    n: 'Burrowtown', br: 'Youth hostels', s: 'club', h: 0, z: 0.8, g: 'scrims', v: 'neu', sucht: ['nichts', null], f: '#9c6b3f', i: '#fff',
    m: '<path fill-rule="evenodd" d="M24 5l20 17v21H4V22zm0 17a8 8 0 0 0-8 8v13h16V30a8 8 0 0 0-8-8z"/>',
  },
};

// Every benefit exists once in the rules, several brands can bring the same one: [long text, short text].
const VORTEIL = {
  zuschauer: ['20 % more viewers at your showmatches', '+20 % viewers'],
  praemie: ['Win bonus at showmatches doubled', 'Win bonus x2'],
  gage: ['50 % more fee at showmatches', '+50 % fee'],
  hype: ['Hype for showmatches starts at 30 instead of 15', 'Hype starts at 30'],
  clip: ['Clips bring 25 hype instead of 15', 'Clips: 25 hype'],
  aktion: ['Two hype actions a day instead of one', 'Two hype actions a day'],
  stream: ['Streams bring 150 XP instead of 50', 'Streams: 150 XP'],
  scrimxp: ['50 % more XP from scrims', '+50 % scrim XP'],
  woche: ['100 XP every week, even without a scrim', '+100 XP a week'],
  rivale: ['Your rivals accept showmatches more often (+15 %)', 'Rivals: +15 % acceptance'],
  zusage: ['All other opponents accept showmatches more often (+10 %)', '+10 % showmatch acceptance'],
  follower: ['15 % more new followers from showmatches', '+15 % followers'],
  trost: ['Lost showmatches bring more than twice as many followers', 'Defeats: x2.5 followers'],
  verlosung: ['A raffle every month: 500 new followers and 0.3 % on top', 'Monthly raffle'],
  rabatt: ['Bootcamps cost you 20 % less', 'Bootcamp -20 %'],
  abende: ['Four free evenings a week instead of three', '4 evenings a week'],
  abst: ['25 % more chemistry from every scrim', '+25 % chemistry'],
  wissen: ['10 % more knowledge about the opponent per scrim', '+10 % knowledge'],
  zusagen: ['Scrims are accepted more often (+10 %)', '+10 % scrim acceptance'],
  halten: ['Chemistry does not drop in free weeks', 'Chemistry stays'],
  neu: ['New starters cost no chemistry (otherwise 15)', 'New starters for free'],
  geheim: ['Opponents learn only half as much about you', 'Opponents learn half'],
  merken: ['Knowledge about opponents does not fade', 'Knowledge stays'],
  camp: ['Bootcamps bring 20 more chemistry', 'Bootcamp: +20 chemistry'],
  sim: ['Simulated scrims count 75 % instead of half', 'Simulated scrims: 75 %'],
};

module.exports = { MARKEN, VORTEIL };
