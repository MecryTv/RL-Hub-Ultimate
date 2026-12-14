'use strict';
// The twelve people the player can hire, what they post and what viewers write. Data only, all names are invented.
// lohn: dollars a month. cutter: share of the video money in %, views, days per video. thumb: views. social: views and followers a month in %. analyst: opponents per tournament.
const LEUTE = {
  cutter: [
    { n: 'Juna Fewick', t: 'Edits in the evening on an old laptop', lohn: 600, anteil: 10, q: 0.8, tage: 3 },
    { n: 'Milo Tarnbeck', t: 'Has edited for three pros before', lohn: 2000, anteil: 15, q: 1, tage: 2 },
    { n: 'Sanne Overquist', t: 'Knows exactly where people click away', lohn: 4500, anteil: 20, q: 1.3, tage: 1 },
  ],
  thumb: [
    { n: 'Pip Larkwell', t: 'Loves big red arrows', lohn: 300, q: 1.1 },
    { n: 'Yara Zindel', t: 'Tests every picture on friends first', lohn: 1200, q: 1.25 },
    { n: 'Ossian Plumb', t: 'Makes few pictures, but good ones', lohn: 2500, q: 1.45 },
  ],
  social: [
    { n: 'Nele Brockfink', t: 'Is online all day anyway', lohn: 700, werb: 5, fol: 0.2 },
    { n: 'Dario Velmonte', t: 'Knows when your fans are awake', lohn: 2500, werb: 15, fol: 0.4 },
    { n: 'Imke Sunderhall', t: 'Runs a small agency of her own', lohn: 5000, werb: 25, fol: 0.7 },
  ],
  analyst: [
    { n: 'Theo Grablow', t: 'Watches matches with pen and paper', lohn: 700, gegner: 1 },
    { n: 'Keira Moorfin', t: 'Keeps a list on every opponent', lohn: 2500, gegner: 2 },
    { n: 'Anselm Rooktree', t: 'Used to be a coach himself', lohn: 5000, gegner: 3 },
  ],
};

// One post a week from the social media manager. No handles and none of the words regeln.js listens to, otherwise the rules for posts would count them too.
const POSTS = {
  respekt: [
    'Good training today. Slowly it all comes together.',
    'Every match teaches me something. The lost ones most of all.',
    'Whoever we meet next, I am looking forward to it.',
    'Watched a few old matches today. Crazy how fast everybody has become.',
    'Read your messages today. That really gives me energy.',
    'Rest day today. Even the car needs one.',
    'Our region gets better every month. I like that.',
    'My teammates had the better day today. I will get them tomorrow.',
    'A small step every day. That is the whole secret.',
  ],
  frech: [
    'My rivals are quiet this week. Suspiciously quiet.',
    'Somebody should tell the others that the season has already started.',
    'I heard somebody is training extra because of me. Good idea.',
    'I would wave at my rivals, but they only know me from behind.',
    'Free advice for my rivals: the ball belongs in the goal.',
    'Some people talk about the next match. I just play it.',
    'There is still room in my next video. Who wants to be in it?',
    'Greetings to everybody who had already written me off.',
    'I sleep very well before matches. How about my rivals?',
  ],
};

const KOMMENTARE = {
  normal: [
    'I watched that one move ten times.',
    'In training I do not even hit the open net.',
    'When is the next video coming?',
    'My coffee got cold because of this video.',
    'I paused at every touch and still do not get it.',
    'Can somebody please explain to me how that works?',
    'The editor has earned a raise.',
    'Now I want to play again right away.',
    'Too short. I would have watched an hour of this.',
  ],
  viral: [
    'Who else is here because everybody is sharing it?',
    'I do not even play this game and I am still watching.',
    'My grandma sent me this video.',
    'That is the third time today that somebody shows me this.',
    'I was here before it went viral. Nobody believes me.',
    'Came for a minute, stayed for the whole channel.',
    'Even my teacher talked about it today.',
    'I see nothing but this one picture everywhere.',
  ],
};
const ZUSCHAUER = ['ballkontakt', 'kickoffkid', 'nachspielzeit', 'lowboost12', 'goalpost_3', 'slowturbo', 'mintcar', 'pfostentreffer', 'airdribbly', 'lastminute9'];

module.exports = { LEUTE, POSTS, KOMMENTARE, ZUSCHAUER };
