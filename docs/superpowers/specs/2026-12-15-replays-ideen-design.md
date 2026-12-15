# Five additions on top of the replays (W-0018 to W-0022)

The user asked for all five ideas, priority P2, inside 0.6.0. Mockups: `.superpowers/brainstorm/1405-1797343485/content/ideen-entwurf.html` (m1 to m5).

## Why

The recordings already know positions, touches, goals and assists of every career game. These five parts turn that data into things to do between matches: a goal for the week, a look at the next opponent, records to chase, a reel to watch and a reason to keep a 2v2 partner.

## Approaches

For each part there was one obvious place in what exists, so the choice was mainly where it shows:
- Homework in the coach card (chosen) or a new card. A new card would push the report off the screen at 1080p.
- Scouting as an inbox message (chosen) or a card on the league page. The message reaches the player for finals of the hub too, which the league page does not show.
- Records as a fifth sub page of Replays (chosen) or in the tab "Ich". Replays is where the play button works.
- Highlights by one plugin command that walks a list (chosen) or by the add-on sending one command per scene. The add-on cannot see when a replay has finished loading; the plugin can.
- Duo connection on the duo card and in the press conference (chosen), the two places where the partner already matters.

## 1. Homework from the coach (W-0018)

- Source: the first weakness of `W.trainer` for the newest recorded game of mine, when no homework is running. One at a time, until Sunday of that week.
- Goals by weakness: out of position → no goal against while I am in their half; few shots go in → at least one in four shots is a goal; much boost → boost per minute not above my team mates; few touches → touches at least those of my team mates; hardly in the air → at least 6 % in the air.
- Done when three recorded games of the week meet the goal: +150 XP, coach trust +3 (clamped 0 to 100), message. Not done by Sunday: a message, nothing lost.
- Shows in the coach card instead of the second remark, with three dots for the games and the drill of the hub below.

## 2. Scouting before big matches (W-0019)

- The day before a league match of mine and before every final of mine (league final, finals of hub events), if at least two recorded games against that club exist.
- Message "Scouting: <club> before <stage>": their best scorer against us from the recordings, when they press (first or second half of the pressure curve), the last results against them, one drill of the hub. Once per fixture.

## 3. Personal records (W-0020)

- Fifth sub page "Records" with eight cards: fastest goal (km/h), highest goal (m), fastest goal after kick-off, most goals in a game, goal from the air in a final, most saves in a game, 100 career goals (the hub's numbers), goal at 0:00.
- Each reached record has a play button (replay at the moment) and date, opponent, event. A new record sends a message and shows "NEW" until the page is opened.
- Titles for the profile: Rocket shot (a goal of 140 km/h or more), Hat-trick, Final flyer, Hundred.

## 4. Season highlights in Rocket League (W-0021)

- Button "Watch highlights in game" in the season review, next to the pager of the best scenes.
- The add-on writes the list (replay path, seconds) of the ten best scenes whose replay still exists to `data/ultimatereplays/reel.json` and sends `ultimatereplays_reel`. The plugin plays each from 5 s before to 3 s after, loads the next one, and draws "Highlights season N · k of 10" with the scene's text at the bottom left. Leaving the replay ends it. Refused during a match, like "Watch in game".
- Plugin version 1.1.0. Without the game this part cannot be tested by us; the in-game test of the user decides.

## 5. Duo connection (W-0022)

- From 2v2 recordings: goals where my partner assisted me or I assisted him, counted per partner (`rl.chemie[id].vb = [mine, his]`).
- Every such goal gives +1 chemistry on top, at most +3 per game. Shown on the duo card as "Connection: n goals together", the split in the tooltip.
- Press: after a 2v2 win, with five or more goals together this season, one of the three questions can be about the duo. Its answers add chemistry (+2 humble, +4 confident, +4 cheeky) besides their usual effects.

## Left to the builder

Exact wording of all texts in five languages, the order of cards on the records page, how the plugin draws its text.
