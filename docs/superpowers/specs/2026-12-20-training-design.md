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
- Bot strength in the hub is a rating. Player ratings run from 40 to 99, `engine.botRating` halves the distance to 67 and never goes below 40, and stock bots reach about 118 (Galactus). Below 40 the hub has nothing; `resources/rlbot/start_match.py` also accepts Psyonix bots (`type: "psyonix"`, `skill`), which the hub does not use itself.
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

Every format has its own rank and points. The player's real RL ranks for 1v1, 2v2 and 3v3 (Bronze to SSL, stage I to III) set the start: the same tier and stage (Bronze II starts at Spark II). "I don't know" means three placement games at Rocket I, each win +3 steps, each loss −3 steps.

Outnumbered and outnumbering formats start, when first played, at the *current* step of the even format with the same number of own players (1v2 and 1v3 from 1v1, 2v3 and 2v1 from 2v2, 3v1 and 3v2 from 3v3). If that even format is still in placement, the uneven one runs its own three placement games. (My call.)

### Bot strength

The bots play at a target step:
- Opponents at the player's step; in outnumbered formats two steps lower per extra opponent; in outnumbering formats two steps higher per extra team mate.
- Team mates at the player's step.

Steps map to bots like this (a first calibration, adjusted after play tests):
- Spark I to III: Psyonix Rookie; Flame I and II: Psyonix Pro; Flame III: Psyonix All-Star.
- Rocket I to Quasar: hub bots at a target rating from 40 (Rocket I) rising evenly to 118 (Quasar), set directly instead of through `engine.botRating`.

### Points

- A win gives 20 points, a loss costs 20.
- The format's own offset (two steps per extra player) does not count: it is the handicap, not a harder match. Only a real difference counts, which happens when the target step is clamped at Spark I or Quasar. Each such step shifts the result by 4, limited to 8 to 40. (My call, after the review found that counting the offset would let 3v1 farm points.)
- Wins in outnumbered formats count double, applied after the limit, so up to 80. Losses there count normally.
- A series (Bo3, Bo5) counts as one result.
- A match without a result counts as nothing: the player quit, the game crashed or no `last_result.json` arrived. It shows as "abandoned" in the last matches and books no points, so a crash never costs a stage. Quitting while behind is possible, but it only cheats the player's own training. (My call.)

### Match flow

1. Training page → Play.
2. The add-on calls `kickoffStart` with a custom match: the player as `'me'`, own bot players for team mates and opponents, `teamSize` = the smaller side, the chosen `bestOf`, match length, arena and boost.
3. Hooks:
   - after `createMatch`, enlarge the bigger side's lineup;
   - give each bot its target rating;
   - replace cars with Psyonix bots in `rlbot_match.json` where the step asks for them;
   - arm the add-on's replay plugin for training matches under an own key.
4. After the match, the add-on reads the result (`last_result.json` or by wrapping `applyUserResult`) and books points, stats, goals and badges into its own file.
5. The after-match page replaces Kick Off's.
6. Leaving the training resets the throwaway Kick Off state the way the hub does (`reset-career`), so the start screen is clean again.

### Data

`<userData>/rl-hub-ultimate/training.json`:
- player name;
- per format: step, points, games, wins, last results, best step, start step, promotions;
- a list of the last 100 matches (format, score, opponent step, points, player stats, replay key);
- weekly goals with progress;
- badges with date.

It is written atomically like the add-on's other files. Weeks are calendar weeks of the real date, Monday to Sunday.

Recordings of training matches live in `<userData>/rl-hub-ultimate/replays/training/`. Their evaluation goes into `training.json` and stays. The raw recording and the RL replay file are kept for the last 20 training matches; older ones are deleted after the next match. Version one has no play button for training replays. (My call.)

### Screens (as in the approved mockups)

- **Start tile** with the add-on's own art (stopwatch, ball, cones), four tiles across.
- **Rank setup:**
  - real RL rank as text chips per 1v1, 2v2 and 3v3, stage I to III, "I don't know";
  - next to each, the training rank it starts at;
  - also reachable through "Change rank" later, which only moves the start of formats with no games yet, or resets a format after a confirm.
- **Rank ladder:** all eight emblems, their stages, the matching RL rank, and how points work.
- **Overview:**
  - a dark band with the week, the win streak and the weekly goals;
  - the nine formats as rows (emblem, rank, bar, points to the next stage, last five results, x2 for outnumbered);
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

The first piece is a spike: a single 1v2 training match started from the tile, with Psyonix and hub bots, played by the user in game. It answers the two unknowns:
- does the hub's plugin count uneven teams;
- does a step-to-bot mapping feel right.

Only then the full screens.

## Left to the builder

- Exact hook points and how to restore them.
- The four remaining badge names and the goal pool.
- How the play profile's six axes are computed from the replay values.
- The exact wording in five languages.
