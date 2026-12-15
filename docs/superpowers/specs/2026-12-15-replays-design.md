# Replays with an own BakkesMod plugin (W-0013)

Approved on 2026-12-15 with drafts: "Alle Design sachen sehen gut aus, nur das Play button fixen, sodass es nicht über Spiel 2 liegt. Baue alles so, aber erst baue das Bakkesmod Plugin und die automatische installation dafür, damit es funktioniert." Earlier the same day: variant C, replays under the profile, all seven extras, ideas P (press conference, W-0014) and D (fixed 2v2 partner, W-0015).

## Why

Hub 0.2.0-beta.38 is meant to keep every career game as a replay in `Documents\RL Career Replays`. It keeps none: its list of BakkesMod commands (`RCON_COMMANDS` in `setup/bakkes.js`) lacks `rlcareer_save_replays` and `rlcareer_replay_name`, BakkesMod rejects both ("RCON tried to execute command that is not allowed"). And even with replays, the hub only shows a list. The player wants to see what happened in a game, how they develop, and jump into the game at a goal.

## Approaches

1. **Fix the hub's list only.** Replays arrive, a list with goals and the hub's own player lines. No positions, no boost, no jumping to a moment.
2. **Read the replay files ourselves.** Positions and boost without a plugin, but every larger game update can change the replay format and break the reading until we follow.
3. **Own BakkesMod plugin (chosen).** It records while the game runs, so it only depends on BakkesMod's SDK, which the hub's plugin needs anyway. It can also open a replay at a moment. It only runs without Easy Anti-Cheat, like the career itself.

## Parts and order

1. **Plugin and installation** (this step). Everything after builds on its data.
2. **Profile → Replays**: games with report and coach, form curve, rival file, season review, clean-up.
3. **Tor des Monats** and **video channel with real scenes**.
4. Press conference (W-0014) and fixed 2v2 partner (W-0015), own tasks.

## 1. The plugin `ultimatereplays.dll`

Source in `plugin/ultimatereplays.cpp`, built with the BakkesMod SDK (plugin API 95, the public SDK at commit `479e8f5` matches the one BakkesMod 231 ships). The DLL is not in git. `plugin/bauen.ps1` builds it into `addon/ultimatereplays.dll`; from there `build.rs` embeds it like every addon file. CI builds it in Check and Release, Release refuses to go on without it.

Console commands, also reachable over RCON:

| Command | Does |
|---|---|
| `ultimatereplays_arm <token>` | The next match (or the running one, if it has not been recorded yet) is recorded under `token`. Token: letters, digits, `-`, `_`, at most 64. |
| `ultimatereplays_play "<path>" <seconds>` | Opens the `.replay` at `path` at `seconds` replay time. Refused while a match runs or when the file is missing. |
| `ultimatereplays_status` | Writes `status.json` again. |

The plugin writes only into `<BakkesMod>/data/ultimatereplays/`:

- `status.json` on load and on `ultimatereplays_status`: `{ "plugin": "1.0.0", "geladen": "<ISO time>" }`. Ultimate sees from it that the plugin runs and which version.
- `<token>.json` at the end of a recorded match, written to `<token>.json.tmp` first and then renamed.

What a match file holds (whole numbers wherever possible, so a five-minute game stays below about 1 MB):

```json
{
  "v": 1, "token": "…", "plugin": "1.0.0", "karte": "Stadium_P", "start": "<ISO>", "ende": "<ISO>", "fertig": true,
  "hz": 10, "stand": [2, 1], "verlaengerung": false,
  "spieler": [{ "name": "MecryTv", "team": 0, "bot": false, "ich": true }],
  "t": [0.0, 0.1],
  "uhr": [300, 300],
  "ball": [[x, y, z]],
  "autos": [[[x, y, z, kmh, boost]]],
  "beruehrungen": [[t, spieler]],
  "tore": [{ "t": 43.2, "uhr": 257, "team": 0, "schuetze": 0, "vorlage": 1, "kmh": 112, "hoehe": 321 }],
  "demos": [[t, taeter, opfer]]
}
```

- `t` is the replay time, read from the replay the game records (`ServerWrapper::GetReplayDirector().GetReplay()`), so `ultimatereplays_play` can jump to it. If the game gives none, seconds since the start of the match.
- One sample every 0.1 s while the match runs, not during goal replays. `autos[i][j]` is player `j` at sample `i`, `null` while they have no car (after a demo).
- Scorer: the last touch of the scoring team before the goal; assist: the touch of a team mate before that, within 5 s. Ball speed and height are those of the sample before the goal.
- `fertig` is false when the player left the match early. Ultimate keeps such files only as long as the hub counts the game.

## 2. Installation, by itself

At every hub start and every ten minutes, `addon/plugin.js` checks and repairs, the same way the hub does for its own plugin:

1. `plugins/ultimatereplays.dll` equal to the one in `addon/`, byte for byte. If not, copy it. While Rocket League has it loaded, the file is locked: then try again at the next check and log it once.
2. `cfg/plugins.cfg` has `plugin load ultimatereplays`, before `writeplugins` like the hub's lines.
3. `data/rcon_commands.cfg` has `ultimatereplays_arm`, `ultimatereplays_play`, `ultimatereplays_status`, and the two commands the hub forgets. Our commands also go into the hub's own `RCON_COMMANDS` array (the same object), so its repair keeps them.
4. Writes the BakkesMod folder into `<installation>/bakkesmod.json`, so that uninstalling knows where to clean up.

Without BakkesMod nothing happens, the next check tries again. In the dev app the DLL comes from the project folder.

**Uninstalling** (`src/installation.rs`, `entfernen`) removes the DLL, the line in `plugins.cfg`, our three lines in `rcon_commands.cfg` and `data/ultimatereplays/`. The hub's two commands stay, the hub needs them.

## 3. From the match to the career

- Ultimate already wraps the hub's `rcon.send`. When a batch contains `rlcareer_arm <fixture>`, it adds `ultimatereplays_arm <career>-<fixture>-<game>` right after it. `<career>` is a key of eight letters that the career gets once (`rl.replays.schluessel`). `<game>` is the number of the game in the series, as the hub counts it for its replay names.
- After a match Ultimate collects `<token>.json` (it looks every 10 s for 30 minutes after arming, and once at start for leftovers of this career), moves it to `<hub user data>/rl-hub-ultimate/replays/<career>/<fixture>-<game>.json` and notes it in `rl.replays.spiele["<fixture>-<game>"] = { datei, kurz }`. `kurz` is the evaluation the pages need (goals, player values, pressure curve, heat map of the player, scenes), so they never load the big file.
- Files of other careers stay in the folder until their career is loaded. Files without a career key that is still known are deleted after 30 days.
- "Watch in game": the window sends `{ art: 'replay', fx, spiel, t }` via `setDayNote`. Ultimate looks up the hub's replay of that game (`fx.games[spiel-1].replay`, relative to `Documents\RL Career Replays`) and sends `ultimatereplays_play` over RCON. Without a hub replay, or while a match runs, the button says why it cannot.

## 4. Profile → Replays (part 2)

A fourth tab in the profile window, added through `window.__rlhuProfilReiter` in `profil.js` (only with the Ultimate part, like every page that needs the main process). Sub pages and clean-up sit on the right of the tab bar (`seite.leiste`). Logic without DOM in `addon/replays-werte.js`, used by the window and the tests; the page in `addon/replays-fenster.js`, styles in `addon/replays.css` with the prefix `rlhu-r-`.

- **Snapshot.** Ultimate takes its own played matches out of the hub's list on the next day (ultimate.js, `advance`). So every entry keeps a copy of what the pages need: `fx` (date, stage, event, best of, both clubs, series score) and `spiel` (goals, the hub's replay path, the hub's lines of all players). Recordings are collected right before that clean-up, and on every collection the copies of entries whose fixture still exists are refreshed.
- **Games:** list with filters (all, RLCS, league, scrims, showmatches, Mans, favourites), header with "Watch in game" and star (marks the whole series), timeline with every goal to click (close goals keep only their score, the name is in the tooltip), pressure curve, player values per team with the hub's points as rating (2 + points / 90, A+ to F), coach with at most two remarks and one drill of the hub (rings, saving, shooting, dribbling, parkour).
- **Form curve:** rating, speed and accuracy of this season's recorded games, smoothed over three, with what changed between the first and the last third (from six games on).
- **Rival file:** the rivals of Ultimate (`rl.rivalenListe`, `rl.bilanz`), their duels with a play button where a replay exists, goals, saves and speed against me from the recordings, my best scenes against him.
- **Season review:** the hub's season numbers and titles, my ten best scenes (five per page), game of the season (best rating), rival of the season, rating from the first recorded game until today.
- **Clean-up:** delete after one season, two (default) or never; always keep favourites, finals, games against rivals and goals of the month (the design showed "simulated games" there, but those never have a replay). Runs by itself once at the start of every season and on "Clean up now" with a second click. Deletes our recording and the hub's .replay, keeps the evaluation, so statistics and the review keep working.

## 5. Goal of the month and real scenes in the video channel (part 3)

The goal of the month was built and removed again on 2026-12-15 at the user's wish. The video channel part stays.

- **Goal of the month** (`replays.js monat`): on the first new day of a month, every goal of the month before in all recorded games competes, mine and everyone else's. Value: km/h / 10, +6 from the air (above 3 m), +4 in a final, +2 in a semi-final. The winner is kept in `rl.replays.tdm` (last 24) and its entry is protected from clean-up.
- If it is mine: a message, and the title "Goal of the Month <Month Year>" to wear (`karriere.js tdmTitel`, regional champion style). Its text stays English like every title in the game.
- For seven days the start page shows it in place of the news picture (`newsHeroHtml`): the field with the ball's path, speed, height, game time, "Watch in game", and "Wear as title" if it is mine. The hub builds the start page as text, so the card is escaped text too.
- **Video channel** (`kanal.js`): a game with a recording brings my best scene. The editor values it 10 points higher, the title names it ("I score from the AIR against …"), and the video gets 30 % more views. A label "Real scene from your replay" shows on the video.
- "<Editor> is looking through your replays": up to three recorded games of the last 30 days whose scene no video has used. "Next up" turns one into the next video (`k-szene`), one at a time, from the copy in the entry, since Ultimate's own matches leave the hub's list.

## Checks

- Unit tests for `addon/plugin.js` (DLL copy, locked file, both cfg files, idempotent, no BakkesMod), for the token in the rcon wrapper, for collecting and for the evaluation (`kurz`) from a recorded sample file.
- Rust test: `entfernen` cleans up the BakkesMod folder named in `bakkesmod.json` and leaves foreign lines alone.
- The plugin builds without warnings in CI. Whether it records and jumps correctly can only be checked in the real game, by the player.
