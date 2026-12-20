# Training mode (W-0023)

A training mode next to the career: free matches against bots, from 1v1 to 2v3, at the player's own level, with ranks, progress and performance. The user asked for it on 2026-12-20, picked priority P2 and wants it fully separate from the career. Mockups of the approved round: `.superpowers/brainstorm/22996-1797736795/content/training-entwurf-2.html` (local only, they contain hub art).

## Why

The career decides opponents by story, not by skill. The user wants to practise against bots that match his real Rocket League rank, in more formats than the career offers (outnumbered and outnumbering), and see whether he gets better.

## Goals

- A fourth tile "Training" on the hub's start screen, between Kick Off and the World Editor.
- Nine formats: 1v1, 2v2, 3v3 (even), 1v2, 1v3, 2v3 (outnumbered), 2v1, 3v1, 3v2 (outnumbering).
- Own ranks with own emblems; the player's real RL rank only sets the start.
- Bot strength follows the player's results.
- Progress and performance pages, weekly goals and badges.
- All texts in the add-on's five languages plus English, Arabic included.

## Non-goals

- Nothing in the career save changes, and training matches count nowhere in the career.
- More than three players per side.
- Reading the real RL rank automatically (BakkesMod runs with EAC off, so the online rank is not reliable to read). The player enters it.
- The hub's drills (saving, shooting, ...). They are tied to the player career and stay there.

## Anti-goals

- Using Psyonix's rank names or icons for the training ranks, or any hub image or hub code in this public repo.
- A training match that leaves the hub in a broken state (a career half loaded, a stale pending match).

## Constraints (from reading the hub, 2026-12-20)

- The hub already has **Kick Off**: a free match without a save. `window.hub.kickoffStart(opts)` builds a throwaway state through `engine/kickoff.js createMatch` and calls the hub's normal `playMatch`. Its options cover home/away clubs or `'custom'`, lineups with `'me'`, `me {name, rating, nation}`, `teamSize` 1 to 3, `bestOf`, `matchLength`, `boost`, `arena` and `difficulty`. It refuses while a career is open, so training does too.
- `createMatch` cuts both lineups to one `teamSize`. Uneven teams need the add-on to enlarge one lineup after `createMatch`. The hub's BakkesMod plugin is armed with one `size=N`; whether it counts a 1v3 right is unknown until tested in game.
- Bot strength in the hub is a rating. Player ratings run from 40 to 99, `engine.botRating` halves the distance to 67 and never goes below 40, and stock bots reach about 118 (Galactus). Its bot ladders (`data/bot-ladders.json`) have rungs far below 40, but `engine.botRating` and the ladder's `floor` cut there. The user wants the hub's own bots and difficulty used, not Psyonix bots.
- The result of a match arrives as `<bakkesmod>/data/rlcareermode/last_result.json` (team and opponent goals and per player goals, assists, saves, shots, demos, score) and goes through `engine.applyUserResult`.
- The start screen is built by the global `preDoorHtml()` in the hub's renderer, in a `.pm-tiles.three` grid. The add-on's window scripts run in that renderer.
- The hub keeps a left-to-right layout in Arabic. Text blocks may run right to left inside it.
- Everything here rests on obfuscated hub internals and can break with a hub update, like the rest of the add-on. The add-on's version check (`hub-version.json`) already guards that.

## Approaches

1. **An own tile "Training", built on Kick Off (chosen by the user).** The add-on draws its own pages and starts matches through `kickoffStart` with its own options, hooking in where Kick Off cannot do what training needs. Least new machinery; the career stays untouched by construction, because Kick Off never saves.
2. **Extend the Kick Off menu.** Less own UI, but no room for ranks and progress, and the hub owns that menu.
3. **Training inside the career's Ultimate tab.** Out: the hub starts no match beside an open career, and the user wants it separate.

## Design

### Ranks

Eight tiers, each with stages I to III, the last one single: Spark, Flame, Rocket, Orbit, Comet, Nova, Pulsar, Quasar (German Funke, Flamme, Rakete, Orbit, Komet, Nova, Pulsar, Quasar; names in all languages in `sprachen.json`). That makes 22 steps. Each step is 100 points; reaching 100 moves up a stage, falling below 0 moves down one (never below Spark I).

Emblems are SVG drawn by the add-on: a cut hexagon in the tier colour round a dark disc with the tier's symbol (spark, flame, rocket, planet with ring, comet, burst, pulsar, spiral galaxy). Comet and up get a second rim, Nova and up wings, Quasar a crown of rays. Stages show as three diamonds below. The approved drawing is in the mockups (`raenge.mjs` in the session scratchpad); the builder ports it into an add-on module.

Every format has its own rank. The rank is not earned by fixed points: it shows the assessor's estimate of the player's level in that format (see below), like a rank follows the MMR in Rocket League. The step is the whole part of the estimate, the points are its fraction times 100 (an estimate of 9.64 is Orbit I with 64 points).

### The assessor and the bots

Added on 2026-12-20 at the user's request: the training uses the hub's own bots and difficulty, finds a fitting strength in three to five test matches, and keeps learning after every match, so that it is never easy but the player wins often enough to get better.

Per format the assessor keeps a skill estimate `s` in steps (continuous, 0 to 21.99) and an uncertainty `u` in steps.

- **Start.** The real RL rank gives the start of 1v1, 2v2 and 3v3: the same tier and stage (Bronze II starts at Spark II, SSL at Quasar), `u` = 3. "I don't know" starts at Rocket I with `u` = 4. An uneven format starts, when first played, at the current estimate of the even format with the same number of own players (1v2 and 1v3 from 1v1, 2v3 and 2v1 from 2v2, 3v1 and 3v2 from 3v3), two steps lower per extra opponent and two steps higher per extra team mate, with `u` = 2. (My call.)
- **Test matches.** The first three matches of 1v1, 2v2 and 3v3 are test matches, shown as such. If all three were won, or all three lost, up to two more follow while the result stays the same, so three to five in all. During test matches the bots play exactly at `s`. Uneven formats have no labelled test matches; their higher start `u` lets them settle in their first games. (My call.)
- **Expected result.** Against bots at strength `b`, the chance to win is `p = 1 / (1 + e^((b − s) / 1.5))`.
- **Result.** A win counts `r = 0.75 + 0.25 × min(1, goal difference / 3)`, a loss `r = 0.25 − 0.25 × min(1, |goal difference| / 3)`, so a narrow win counts less than a clear one. A series counts its games' goals together.
- **Learning.** After every match `s ← s + u × (r − p)`, clamped to 0 to 21.99, then `u ← max(0.5, u × 0.7)`.
- **Strength of the next match.** Opponents at `b = s + 0.3` (about 45 % chance to win: hard, not hopeless), team mates at `s`. During test matches `b = s`.
- **Stake.** The overview shows what a win and a loss would change: `u × (0.83 − p)` and `u × (0.17 − p)` times 100, rounded (a one-goal win and a one-goal loss).

Steps map to the hub's own bots through the hub's bot rating, rising evenly from 30 (Spark I) to 118 (Quasar): `rating = 30 + step × 88 / 21`. The hub then picks its bots and their handicaps (delay, hesitation, Nexto's and Ripple's strength) the way its difficulties do. The hub cuts bot ratings at 40, so below Flame II all training bots would play alike; its bot ladders have rungs far below 40, and the spike finds out whether the add-on can lower that cut for training matches. If not, the lowest steps share rating 40 and the assessor still finds the player's level above it. The mapping is a first calibration, tuned after play tests.

A match without a result counts as nothing: the player quit, the game crashed or no `last_result.json` arrived. It shows as "abandoned" in the last matches and changes no estimate, so a crash never costs a stage. Quitting while behind is possible, but it only cheats the player's own training. (My call.)

### Match flow

1. Training page → Play.
2. The add-on calls `kickoffStart` with a custom match: the player as `'me'`, own bot players for team mates and opponents, `teamSize` = the smaller side, the chosen `bestOf`, match length, arena and boost.
3. Hooks:
   - after `createMatch`, enlarge the bigger side's lineup;
   - give the opponents and the team mates their target rating (above);
   - arm the add-on's replay plugin for training matches under an own key.
4. After the match, the add-on reads the result (`last_result.json` or by wrapping `applyUserResult`) and books points, stats, goals and badges into its own file.
5. The after-match page replaces Kick Off's.
6. Leaving the training resets the throwaway Kick Off state the way the hub does (`reset-career`), so the start screen is clean again.

### Data

`<userData>/rl-hub-ultimate/training.json`:
- player name;
- per format: the assessor's estimate `s` and uncertainty `u`, test matches left, games, wins, last results, best step, start step, promotions;
- a list of the last 100 matches (format, score, bot strength, estimate before and after, player stats, replay key);
- weekly goals with progress;
- badges with date.

It is written atomically like the add-on's other files. Weeks are calendar weeks of the real date, Monday to Sunday.

Recordings of training matches live in `<userData>/rl-hub-ultimate/replays/training/`. Their evaluation goes into `training.json` and stays. The raw recording and the RL replay file are kept for the last 20 training matches; older ones are deleted after the next match. Version one has no play button for training replays. (My call.)

### Screens (as in the approved mockups)

- **Start tile** with the add-on's own art (stopwatch, ball, cones), four tiles across.
- **Rank setup:**
  - real RL rank as text chips per 1v1, 2v2 and 3v3, stage I to III, "I don't know" (then the test matches decide);
  - next to each, the training rank it starts at;
  - also reachable through "Change rank" later, which only moves the start of formats with no games yet, or resets a format after a confirm.
- **Rank ladder:** all eight emblems, their stages, the matching RL rank, and how points work.
- **Overview:**
  - a dark band with the week, the win streak and the weekly goals;
  - the nine formats as rows (emblem, rank, bar, points to the next stage, last five results, a mark while the test matches run);
  - the chosen format on the right: big emblem, best rank, teams with bot steps, series, match length, arena and boost, Play, the stake (points for a win and a loss) and a tip from the play profile.
- **Performance:**
  - tabs All, 1v1, 2v2, 3v3, outnumbered, outnumbering;
  - rank box;
  - six figures with their trend over the previous 30 games: win rate, goals, shot accuracy, saves, assists and score per game;
  - the points curve with emblems on the axis and a mark at each promotion;
  - the play profile (attack, finishing, defence, teamplay, boost, aerials) against the average of the rank, from the replay recordings. That average is the bots' own values in the player's recordings at that rank, since the recordings hold every player. It shows after five recorded games at the rank and says so before. (My call.);
  - the last matches;
  - 12 badges.
- **After the match:** score, promotion with old and new emblem, the player's stats against his average in that format, weekly goals and new badges, and Again, Other format, Back to training.

### Weekly goals and badges

- **Weekly goals:** three each Monday from a pool. Examples: win three games in a format, win once outnumbered, keep a clean sheet in 1v1, score three goals in one game, win a Bo5.
- **Twelve badges.** The approved round names eight: Climber (first promotion), Outnumbered (1v2 won), Clean sheet, Hat-trick, Streak (five wins in a row), Against all (1v3 won), Comet (a format at Comet), Hundred (100 training games). Four more come from the same kind.

### Languages

- All texts go into `sprachen.json` (de, es, pt, fr, ar) like the rest of the add-on: French vous, Spanish tú, Portuguese você.
- Layouts wrap and never cut text; the French overview was checked for that.
- In Arabic, text blocks use `unicode-bidi: plaintext` so they run right to left inside the hub's left-to-right layout. Numbers, "2v2" and Latin names stay isolated.

## Order of work

The first piece is a spike: a single 1v2 training match started from the tile with the hub's bots, played by the user in game. It answers the three unknowns:
- does the hub's plugin count uneven teams;
- can training matches go below the hub's bot rating of 40;
- does the step-to-bot mapping feel roughly right.

Only then the full screens.

Changed by the user on 2026-12-21, after seeing the first page: the spike offers 1v1, 2v2 and 3v3, each with its own Play, and the outnumbered and outnumbering formats come later. Training matches show no real clubs and no real pros: the player's side is "Ultimate Training", the opponents are one invented team per rank (Spark Rookies to Quasar Legends) with the rank's emblem as crest, and the bots get invented names. The crests are PNGs of the add-on, copied into the hub's own art folder (`<userData>/custom-art/<20 hex>.png`, shown as `custom:<id>`).

## Left to the builder

- Exact hook points and how to restore them.
- The four remaining badge names and the goal pool.
- How the play profile's six axes are computed from the replay values.
- The exact wording in five languages.

## Spike findings (play test, 2026-12-20)

The user played the three 1v1 test matches from the training page in the dev app (log and `training.json`):
- All three were booked: 9:8 won, 5:7 and 5:9 lost. The estimate went 12 → 13 → 12.13 → 11.39, `u` from 3 to 1.03. Opponents were at hub rating 80 to 85, all three games were close, so the step-to-rating mapping fits at this level. Ratings below 40 were not reached and stay untested.
- Invented bot names reached the game and the result file. Uneven formats were not played (they come later).
- The hub closes Rocket League after every series. The user wants that nowhere, which became its own task (W-0024, the add-on keeps the game and the bot server open).
- The hub's score line showed the bots' tactic ("Attacking"); training matches show none now.

## Round 3 (approved by the user on 2026-12-20)

Mockups: `.superpowers/brainstorm/59183-1797792248/content/` (local only, they contain hub art). Asked for: an own menu with everything in it, test matches before normal matches, rank names and emblems that feel like training, own bot titles instead of RLCS titles.

- **Ranks: theme A "Squad path"** (chosen from three themes). Rookie, Trainee, Talent, Starter, Playmaker, Captain, Pro, Icon (German Neuling, Anwärter, Talent, Stammspieler, Spielmacher, Kapitän, Profi, Ikone; es/pt/fr/ar in `sprachen.json`). Emblem: a club-crest shield in the tier colour round a dark field with the tier's symbol (cone, whistle, rising star, jersey, tactics board, captain's armband, medal, crown), stage marks as sleeve chevrons, a white rim from Playmaker, wings from Captain, a star on Pro, rays on Icon. "Not placed yet" is the same shield as a dashed outline with a question mark. Same 22 steps as before; only names and drawings change, the data stays.
- **Opponent teams** per tier: Rookie Rollers, Trainee Racers, Talent Factory, Starter Squad, Playmaker Lab, Captains Club, Pro Circuit, Icon Society (ROK, TRN, TAL, STR, PLM, CPT, PRO, ICN), crests from the new emblems. The home side stays "Ultimate Training".
- **Bot titles** in game: three per tier, chosen per bot from the tier of the strength it plays at (e.g. "Sparring Partner", "Drill Sergeant", "Final Exam"), in the hub's language; Arabic shows the English title, because the game draws titles in its own font. (My call.)
- **The menu.** The tile opens the training's own menu: breadcrumb, a dark week band (name, games and wins this week, win streak, three weekly goals), a rail on the left (Play, Performance, Ranks, Start rank, and below them the placement state of 1v1, 2v2 and 3v3), Esc goes back.
  - **Play:** the even formats as rows; a selected format's detail panel on the right with teams (bot title before the bot name), series Bo1/Bo3/Bo5, match length 5/10 min, arena (random or one from the hub's Kick Off list), boost normal/unlimited, Play, the stake and a line on what comes next; the last matches below the rows.
  - **Test-match gate:** until 1v1, 2v2 or 3v3 is placed, its row shows the dashed crest, "Placement", "Test match n/3", result slots and where the bots start; the button says "Play test match" and there is no stake. Normal matches in that format only exist after its test matches. Uneven formats show as two locked boxes ("come later").
  - **Fresh start:** with no rank set yet, each even format shows the RL rank chips (and "Not sure") inline; **Start rank** shows them for all three formats, changes the start of formats without games and resets a format after a confirm.
  - **After the match** the training's own screen replaces Kick Off's result: score, then either the placement reveal (the three test results, the new crest, the rank and what is unlocked) or the rank change, the player's stats against his average in that format, weekly goals, and Again, the next open placement, Back to training.
  - **Performance:** tabs All, 1v1, 2v2, 3v3 (uneven locked), the rank box with best rank, placement and promotions, six figures with their trend against the games before, the points curve with promotions marked, the last matches and twelve badges. The play profile from recordings comes later with the recordings themselves. (My call: training matches are not recorded yet.)
  - **Ranks:** the ladder with all eight crests, stages, the rough RL rank and the player's place.
- **Weekly goals** come from a pool, three per calendar week (Monday to Sunday), chosen by the week and only from what can be played: finish a placement, win games in a format, keep a clean sheet, score three goals in a game, win a Bo3 or Bo5, play matches. Progress is counted from the match list.
- **Badges (12):** Placed, Climber, Clean sheet, Hat-trick, Streak (five wins in a row), Captain (a format at Captain), All-rounder (1v1, 2v2 and 3v3 placed), Goal fest (ten goals in a game), Narrow win (three wins by one goal), Hundred (100 games), Outnumbered (1v2 won) and Against all (1v3 won); the last two wait for the uneven formats. Each keeps the date it was earned.
