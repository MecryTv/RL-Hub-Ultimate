# Foundation and Team Color: Plan 1 of 4

> **For agents:** Required skill when implementing: superpowers:executing-plans (or superpowers:subagent-driven-development). Steps are tracked as checkboxes.

**Goal:** `RL Hub Ultimate.exe` starts the installed RL Career Hub, loads the add-on, shows the label and draws the team color per series.

**Structure:** A Rust program starts the Hub with the inspector open on a free local port, loads `addon/main.js` into the main process through it and exits. The add-on closes the inspector and attaches itself to the Hub's modules without changing any of the Hub's files. Team color swaps the sides in the files the Hub writes for a match, and in two modules that prepare cars and score bug.

**Tools:** Rust stable (MSVC), `tungstenite` (without TLS), `serde_json`; JavaScript without dependencies, tests with `node --test`.

**Design:** `docs/superpowers/specs/2026-12-12-rl-hub-ultimate-design.md`

## The four plans

| Plan | Contents | Result |
|---|---|---|
| 1 (this one) | Start, add-on foundation, label, team color | Hub runs with the add-on, test match on orange |
| 2 | Profile with Me, Team, Title; 1v1 and 2v2 titles; six languages | Nameplate is clickable |
| 3 | Installer with both types, uninstall | one `.exe` sets up everything |
| 4 | Updater, GitHub Actions, README, release 0.1.0 | Version 0.1.0 as a draft on GitHub |

Plans 2 to 4 are written once the previous one is done.

## Applies everywhere

- Code, images and logos of the Hub never go into the repo. Also no excerpts in comments or tests.
- No file in the Hub's folder is changed.
- The save is only read.
- If a feature fails, the Hub keeps running without it.
- Tested Hub version: `0.2.0-beta.38`. Team color only runs with it.
- If Rocket League runs in fullscreen, nothing opens a window in the foreground.
- Tests and builds run through `python ~/.claude/skills/ram-bremse/scripts/ram.py run --`, at most 4 workers.
- Comments and messages in English. Commit form `feat(W-0001): …`.

## What matters in review

Cases that the design only hints at and where someone can get stuck:

1. The Hub crashes in the middle of a match on orange and restarts without the add-on: the result still counts correctly. (Tasks 3 and 5)
2. A best-of-5 series with a restart between games: the color stays the same. (Task 2)
3. Spectated match: it stays on blue, because the Hub always takes team 0 as its own there. (Task 3)
4. Hub version untested or a place in the Hub is missing: no team color, but everything else. (Task 4)
5. The Hub is already running, or its path contains spaces and umlauts: a clear message instead of a silent abort. (Task 1)

## Files

| File | Purpose |
|---|---|
| `Cargo.toml` | Package `rl-hub-ultimate`, program icon via `build.rs` |
| `src/main.rs` | Evaluate the call, show messages |
| `src/hub.rs` | Find the Hub, read the version, check whether it is running |
| `src/anhaengen.rs` | Start the Hub, talk to the inspector, load the add-on |
| `addon/main.js` | Entry point in the main process, loads features one by one |
| `addon/seiten.js` | Draw and conversion of the files, without side effects |
| `addon/teamfarbe.js` | attaches `seiten.js` to the Hub |
| `addon/ui.js`, `addon/ui.css` | Label in the Hub window |
| `addon/hub-version.json` | `{ "getestet": "0.2.0-beta.38" }` |
| `test/*.test.js` | Tests for the add-on |

## What interfaces the Hub offers

Read up on 0.2.0-beta.38. All calls in the main process go through the module object, so they can be wrapped from outside.

| Place | Behavior |
|---|---|
| `engine/league.js` `userSideId(state, fx)` | called with the match before every car build and before every car change |
| `setup/presets.js` `dress(livery, preset, team, opt)`, `onAnotherBody(name, carId, team)` | choose the car preset by team 0 or 1 |
| `setup/scorebug.js` `specFor({ state, fx, … })` | returns `left` (own team) and `right` (opponent). The left box is called `blue` |
| `<userData>/rlbot_match.json` | `cars[].team`, own player `type: "human"`. Written through `fs.writeFileSync` and read with `fs.readFileSync` before every further game |
| `<BakkesMod>/data/rlcareermode/kickoff.json` | `teams["1"]` are the opponent's kickoff styles, written with `fs.writeFileSync` |
| `last_result.json` | The Hub assigns the players through the team of the player with `me: true`. Without `me` (spectating), team 0 counts as its own |

---

### Task 1: Find the Hub and start it with the add-on

**Files:** new `Cargo.toml`, `build.rs`, `src/main.rs`, `src/hub.rs`, `src/anhaengen.rs`, `assets/icon.ico` (from `assets/logo.svg`, for 16 to 40 pixels `assets/logo-klein.svg`), `addon/main.js` (for now only a log)

**Interfaces**
- `hub::finden(argument: Option<PathBuf>) -> Option<PathBuf>`: order is argument, uninstall entry under `HKCU` and `HKLM` with a `DisplayName` that starts with `RL Career Hub` (folder from `UninstallString`, `InstallLocation` is empty), `%LOCALAPPDATA%\Programs\RL Career Hub`, `C:\Program Files\RL Career Hub`. Returns the path to `RL Career Hub.exe`.
- `hub::pfad_aus_uninstall(s: &str) -> Option<PathBuf>`
- `hub::laeuft() -> bool`
- `anhaengen::ausdruck(addon: &Path) -> String`
- `anhaengen::starten(hub: &Path, addon: &Path) -> Result<(), String>`
- `addon/main.js` exports `attach({ ordner }) -> "ok" | "schon da"`

- [x] Write tests, in `src/hub.rs` and `src/anhaengen.rs`:

```rust
assert_eq!(pfad_aus_uninstall(r#""D:\RLCareer\RL Career Hub\Uninstall RL Career Hub.exe" /currentuser"#),
           Some(PathBuf::from(r"D:\RLCareer\RL Career Hub\RL Career Hub.exe")));
assert_eq!(pfad_aus_uninstall(r"C:\Spiele\Überordner\Uninstall RL Career Hub.exe"),
           Some(PathBuf::from(r"C:\Spiele\Überordner\RL Career Hub.exe")));
assert_eq!(pfad_aus_uninstall(""), None);
// Paths with backslash, quotation marks and umlaut end up as a valid string in the expression
assert!(ausdruck(Path::new(r"D:\Spiele\Für 'mich'\addon")).contains(r#""D:\\Spiele\\Für 'mich'\\addon\\main.js""#));
```

- [x] `cargo test` fails because the functions are missing
- [x] Implement `hub.rs` and `anhaengen.rs`. `starten` looks for a free port on `127.0.0.1`, starts the Hub with `--inspect=127.0.0.1:<port>` and its own folder as the working folder, fetches `webSocketDebuggerUrl` from `/json/list` (up to 30 s, every 100 ms) and sends `Runtime.evaluate` with `includeCommandLineAPI: true` until the result is `ok` or `schon da` (up to 30 s). `ELECTRON_RUN_AS_NODE` is removed from the Hub's environment.
- [x] `main.rs`: one message each (`MessageBoxW`) for no Hub, a running Hub and errors, no console window (`windows_subsystem = "windows"`). If the Hub is already running: "RL Career Hub is already running. Close it and start again."
- [x] `cargo test` passes, `cargo clippy -- -D warnings` is clean

### Task 2: Draw and conversion

**Files:** new `addon/seiten.js`, test `test/seiten.test.js`

**Interfaces**
- `orange(state, fx) -> boolean`: from `state.startDate` and `fx.id`, 32-bit FNV-1a, then mixed, top bit. Always `false` with `fx.spectating` or without `state.userPlayerId`.
- `tauscheAutos(spec) -> spec`: new copy, `team` 0 and 1 swapped, `ultimateOrange: true` set or removed
- `tauscheAnstoss(daten) -> daten`: keys `"0"` and `"1"` in `teams` swapped
- `tauschePunktezeile(spec) -> spec`: `left` and `right` swapped

- [x] Tests:

```js
test('same series, same color', () => { for (let i = 0; i < 50; i++) assert.equal(orange(s, { id: 3518 }), orange(s, { id: 3518 })); });
test('roughly 50 to 50 and not alternating', () => {
  const r = Array.from({ length: 2000 }, (_, i) => orange(s, { id: 3000 + i }));
  const n = r.filter(Boolean).length; assert.ok(n > 900 && n < 1100, String(n));
  const wechsel = r.filter((x, i) => i && x !== r[i - 1]).length; assert.ok(wechsel > 850 && wechsel < 1150, String(wechsel));
});
test('spectating stays blue', () => { for (let i = 0; i < 200; i++) assert.equal(orange(s, { id: i, spectating: true }), false); });
test('cars there and back', () => {
  const a = { map: 'x', cars: [{ type: 'human', team: 0 }, { type: 'rlbot', team: 1, name: 'B' }] };
  const b = tauscheAutos(a);
  assert.deepEqual(b.cars.map((c) => c.team), [1, 0]); assert.equal(b.ultimateOrange, true);
  assert.deepEqual(tauscheAutos(b), a); assert.equal(a.cars[0].team, 0);
});
test('kickoff', () => assert.deepEqual(tauscheAnstoss({ seed: 1, teams: { 1: { lean: 'x' } } }), { seed: 1, teams: { 0: { lean: 'x' } } }));
test('score bug', () => assert.deepEqual(tauschePunktezeile({ game: 1, left: 'MIB', right: 'M80' }), { game: 1, left: 'M80', right: 'MIB' }));
```

- [x] `node --test test/seiten.test.js` fails
- [x] Implement `seiten.js`, test passes

### Task 3: Team color at the Hub

**Files:** new `addon/teamfarbe.js`, test `test/teamfarbe.test.js`

**Interfaces**
- `aktivieren({ engine, presets, scorebug, fs, matchDatei, anstossDatei, log }) -> void`, throws on a missing function before anything is wrapped
- uses all functions from `seiten.js`

Behavior:
- `userSideId(state, fx)` remembers the match when `state.pendingMatch === fx.id`.
- If orange is drawn for the remembered match: `presets.dress` and `presets.onAnotherBody` get the other team, `scorebug.specFor` returns swapped sides (the `fx` passed there counts).
- `fs.writeFileSync(matchDatei, …)`: if the setup contains a car `type: "human"` and orange is drawn, the swapped version ends up on disk. `fs.readFileSync(matchDatei, …)`: if the file carries `ultimateOrange`, the Hub gets it swapped back. The comparison of paths is case-insensitive.
- `fs.writeFileSync(anstossDatei, …)` swaps the keys.
- Everything else passes through unchanged, including buffers, other paths and broken JSON.
- If one of our own conversions throws, it is logged and the unchanged call runs.

- [x] Tests with replicated modules and `fs` in a temp folder: sequence of writing game 1, file on disk shows `human` in team 1, reading back shows team 0; `dress` gets team 1 for own teammates and team 0 for opponents; a match on blue stays identical byte for byte; foreign path stays the same; spectating stays the same; if `presets.dress` is missing, `aktivieren` throws and `fs.writeFileSync` is still the old one
- [x] Test for the crash: the file from disk, read without the add-on, is valid JSON with the same cars, only swapped. The Hub assigns the result through `me`, so no swap back is needed.
- [x] Implement, tests pass

### Task 4: Add-on entry point and label

**Files:** `addon/main.js`, new `addon/ui.js`, `addon/ui.css`, `addon/hub-version.json`, test `test/main.test.js`

**Interfaces**
- `attach({ ordner })`: remembers the start on `globalThis`, waits every 200 ms for `engine/league.js`, `setup/presets.js` and `setup/scorebug.js` in the `require` cache and closes the inspector after 1 s
- `funktionen(liste, log)`: runs each function on its own, an error stops only that one
- `darfTeamfarbe(version, getestet) -> boolean`
- Log: `<ordner>\..\log.txt`, truncated at start if larger than 1 MB

Label: In the main window (`renderer/index.html`), `.version-label` gets a `<b class="rlhu-marke" data-text="RL Hub Ultimate">`, for the extension `+ Ultimate` (type from `install.json`, otherwise full installation). Text via `textContent`, style from `entwurf-3.html`: color `#8ef0ff`, three shadows in `#38e2ff` and `#1f7bff`, streak of light every 7 s, off with `prefers-reduced-motion`.

- [x] Tests: a throwing function does not stop the next one and appears in the log; `darfTeamfarbe('0.2.0-beta.38', '0.2.0-beta.38')` is true, `darfTeamfarbe('0.2.0-beta.39', '0.2.0-beta.38')` false; calling `attach` twice returns `schon da`
- [x] Implement, tests pass
- [x] Compare the label invisibly in the headless browser against the draft

### Task 5: Test match with the user

**Preparation**
- [ ] Copy the save to `D:\RLCareer\Spielstand-Sicherung <Datum> vor Testmatch`
- [x] Switch for the test: environment variable `RLHU_FARBE=orange` or `blau` forces the side, `Testmatch Orange.cmd` in the project folder, backs up the save beforehand

**Check in the game**, record each with yes or no in the task:
- [ ] You start on orange and stay there
- [ ] Teammates are with you, opponents on blue
- [ ] Names and logos in the score bug are on the right side, goals count for the right team
- [ ] Scoreboard shows the right team names, titles and pictures
- [ ] Tactic and kickoff calls act on your team
- [ ] After the game, result, goals and stats in the Hub are correct
- [ ] Second game of the series: orange again, series score correct
- [ ] A lost game or one ending in overtime counts correctly

**Afterwards**
- [ ] All yes: switch the draw live. A no: look for the cause, otherwise switch the feature off for this game mode according to the design and let the user decide.
