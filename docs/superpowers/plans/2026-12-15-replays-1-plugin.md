# Replays, part 1: plugin and installation (W-0013)

**Goal:** Career games are recorded by an own BakkesMod plugin, the data lands in the career, and a replay can be opened at a moment.

**Spec:** `docs/superpowers/specs/2026-12-15-replays-design.md`

**Tech:** C++20 with the BakkesMod SDK (MSVC, `cl`), Node in the hub's main process, Rust for uninstalling.

## Global constraints

- Plugin name `ultimatereplays`, data folder `<BakkesMod>/data/ultimatereplays/`, commands `ultimatereplays_arm`, `ultimatereplays_play`, `ultimatereplays_status`.
- The DLL is not in git (`addon/ultimatereplays.dll` in `.gitignore`), CI builds it.
- `addon/` stays flat: `build.rs` embeds every file of it.
- Tests and builds through the RAM brake, at most 4 workers. The real game is never started from here.

## Task 1: plugin source and build

- Create `plugin/ultimatereplays.cpp`, `plugin/bauen.ps1`.
- `bauen.ps1 [-Sdk <folder>]`: finds `vcvars64.bat` with `vswhere`, default SDK `%APPDATA%\bakkesmod\bakkesmod\bakkesmodsdk`, builds with `/W4 /WX`, writes `addon/ultimatereplays.dll`.
- Check: builds without warnings; `dumpbin /exports` shows the plugin entry points.

## Task 2: `addon/plugin.js`

- `einrichten({ fs, path, bakkes, dll, hub, ziel, log }) -> { ok, kopiert, gesperrt, cfg, liste }`.
- `BEFEHLE`, `HUB_FEHLT` constants.
- Tests `test/plugin.test.js`: fresh folder, second run changes nothing, other DLL is replaced, locked DLL is reported and retried, `writeplugins` stays last, foreign lines stay, hub array gets our commands once, no BakkesMod folder.

## Task 3: token, collecting, evaluating

- `addon/replays.js`: `token(state, rl, fx)`, `mitReplay(befehle, …)` (adds the arm command), `einsammeln({ fs, path, quelle, ziel, rl, log })`, `auswerten(daten, ichIndex) -> kurz`, `abspielen(...)`.
- Hook into `ultimate.js`: rcon wrapper, the `replay` action, collecting after arming and at start.
- Tests `test/replays.test.js` with a recorded sample built in the test.

## Task 4: uninstalling

- `src/installation.rs`: `entfernen` reads `bakkesmod.json` and cleans up; test with a temporary folder.

## Task 5: CI and docs

- `check.yml` and `release.yml` build the plugin with the public SDK at `479e8f5`; release fails without the DLL.
- README: what the plugin does, that it installs itself, that it only runs without anti-cheat.
