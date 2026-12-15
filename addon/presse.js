'use strict';
// Press conference after finals, games against a rival and long streaks (W-0014): three questions, three ways to answer, visible effects.
// Runs in the main process (ultimate.js) and in the hub window (presse-fenster.js). No side effects, texts are keys of sprachen.json.
module.exports = (R) => {
  const ARTEN = ['bescheiden', 'selbst', 'frech'];
  const MEDIEN = ['Boost Gazette', 'Kickoff Weekly', 'Aerial Times', 'Rotation Report', 'Demo Daily']; // invented
  const RIVALE = [
    ['How personal is this rivalry?', ['It is sport. Off the pitch we get along.', 'It drives me. I want to beat him every single time.', 'Personal? I barely think about him.']],
    ['When do you want to play him again?', ['Whenever the schedule says so.', 'As soon as possible.', 'Tomorrow. If he dares.']],
  ];
  // [question, [humble, confident, cheeky]] for each kind of occasion
  const FRAGEN = {
    sieg: [
      ['You won the {event}. When did you know it was yours?', ['Honestly, only at the very end. {club} never gave up.', 'Before the first kickoff. We were ready for this.', 'When I saw who was across from us.']],
      ['Who deserves the most credit for this?', ['My team mates. Without them I am nothing out there.', 'All of us, but I wanted the ball in the big moments.', 'Me. Next question.']],
      ['What does this mean for the rest of the season?', ['One win, nothing more. We keep working.', 'That we are the team to beat now.', 'The others can start practising for second place.']],
    ],
    niederlage: [
      ['{club} beat you in the {event}. What went wrong?', ['They were better today, simple as that.', 'Small things. We will fix them quickly.', 'Luck. They know it, we know it.']],
      ['Is there pressure on you now?', ['There always is. I have to deliver more.', 'Pressure is a privilege. I like it.', 'Only people who never won anything talk about pressure.']],
      ['What do you tell the fans?', ['Thank you for sticking with us. We owe you one.', 'Stay with us, we will be back stronger.', 'Enjoy their party while it lasts.']],
    ],
    rivale_sieg: [
      ['{rival} said you only got this far with luck. What do you tell him now?', ['He is a great player. Today we had the better day.', 'The scoreboard is my answer.', 'Luck? He can watch the replay.']],
      ...RIVALE,
    ],
    rivale_niederlage: [
      ['{rival} beat you again. Is he simply better?', ['Today, yes. Credit to him.', 'Today. Ask me again next time.', 'Better? He got lucky and he knows it.']],
      ...RIVALE,
    ],
  };
  // What one answer does. Followers in parts of my followers, rivalry and trust in points of 100.
  const FOLGEN = { bescheiden: { teil: 0.002, mind: 100, rivalitaet: -5, vertrauen: 2 }, selbst: { teil: 0.005, mind: 250, rivalitaet: 8, vertrauen: 0 }, frech: { teil: 0.009, mind: 400, rivalitaet: 15, vertrauen: -3 } };
  function folgen(state, art, mitRivale) {
    const f = FOLGEN[art], ich = R.spieler(state, state.userPlayerId) || {};
    return { follower: Math.max(f.mind, Math.round(((ich.followers || 0) * f.teil) / 50) * 50), rivalitaet: mitRivale ? f.rivalitaet : 0, vertrauen: f.vertrauen };
  }
  // A rival comes first, then a final or a streak of five.
  function anlass({ finale, rivale, gewonnen, serie }) {
    if (rivale != null) return gewonnen ? 'rivale_sieg' : 'rivale_niederlage';
    if (finale || serie >= 5) return gewonnen ? 'sieg' : 'niederlage';
    return null;
  }
  const medium = (seed, i) => MEDIEN[Math.floor(R.zufall(`${seed}|presse|${i}`) * MEDIEN.length)];
  // What the rival answers on social media, if I was not humble. Stays in English like every post in the hub.
  const ANTWORT = { selbst: ['confident words from @{me}. we will see about that.', 'enjoy it while it lasts @{me}.'], frech: ['talk is cheap @{me}. see you next time.', 'someone tell @{me} the replay shows something else.'] };
  return { ARTEN, MEDIEN, FRAGEN, FOLGEN, ANTWORT, folgen, anlass, medium };
};
