# Training mode, part 1: foundation and spike — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The pure parts of the training mode (ranks, the assessor, emblems, the store) and a spike: a 1v2 training match started from a new start-screen tile in the dev app, booked by the assessor, ready for the user's play test.

**Architecture:** New CommonJS modules in `addon/`: pure logic usable in the main process and in the window (`training-werte.js`, `training-embleme.js`), a store in the main process (`training-daten.js`), the hooks into the hub's Kick Off (`training.js`), and a window script with its CSS (`training-fenster.js`, `training.css`). The window starts matches through `window.hub.kickoffStart`; everything else between window and main runs over a console channel (window `console.log('rlhu-training:' + JSON)`, main `webContents.executeJavaScript('window.__rlhuTraining(...)')`). Part 2 (all screens, weekly goals, badges, recordings, languages in full) gets its own plan after the play test.

**Tech Stack:** Node (Electron main process of the hub), plain browser JS in the hub window, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-20-training-design.md`

## Global Constraints

- Code, comments, docs and commit messages in English; identifiers in German, as in the rest of `addon/`.
- Window texts go through `t('English text')` of `bausteine.js`, with an entry in `addon/sprachen.json` for de, es, pt, fr, ar (French vous, Spanish tú, Portuguese você; in Arabic numbers and Latin names wrapped in LRI/PDI `\u2066…\u2069`). Every new window file is added to `test/sprachen.test.js`.
- CSS classes of the window script start with `rlhu-t-`.
- No hub code and no hub image in the repo. The tile art is the add-on's own SVG.
- `<scratchpad>` is the local working folder named in the W-0023 handoff (`works handoff W-0023`). It holds the mockups, the emblem drawing and the decoded hub files; its path and contents never go into the repo.
- Never start the hub, Rocket League, BakkesMod or RLBot from the shell. Tests run through `python ~/.claude/skills/ram-bremse/scripts/ram.py run -- node --test --test-concurrency=3 --test-timeout=60000 "test/*.test.js"`.
- The training is switched on only in the dev app (`RLHU_DEV`) until the play test passes.
- Every hook passes through unchanged unless the match carries `rlhuTraining`: career and plain Kick Off matches must behave exactly as before.
- Commits: `type(W-0023): …`, author `-c user.email=125377912+MecryTv@users.noreply.github.com -c user.name=MecryTv`, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A career match or a plain Kick Off while the training hooks are installed: identical match file, bot ratings and result handling as without them (Task 4, test "pass-through").
2. `training.json` missing, empty or broken: the training starts fresh, keeps the broken file as `training.json.kaputt`, and nothing crashes (Task 3).
3. A training match with no result (quit, crash): nothing is booked, the next training starts normally (Task 4, test "no result").
4. A hub update that renames `createMatch`, `botRating` or `applyUserResult`: `aktivieren` throws a clear error, `funktionen` logs it, the rest of the add-on runs (Task 4).
5. The tile and the spike page in French and Arabic: text wraps, Arabic blocks run right to left (`unicode-bidi: plaintext`), nothing is cut (Task 5 render check).

---

### Task 1: Ranks, formats and the assessor (`addon/training-werte.js`)

**Files:**
- Create: `addon/training-werte.js`
- Test: `test/training-werte.test.js`

**Interfaces:**
- Produces:
  - `RAENGE`: 8 × `{ k, name, farbe: [hell, dunkel] }` in this order: spark `Spark` `['#f0a46a','#8a4a1e']`, flame `Flame` `['#ff7a4a','#a82a16']`, rocket `Rocket` `['#e3e8ee','#5f6b78']`, orbit `Orbit` `['#5fe0d2','#167a72']`, comet `Comet` `['#6fb0ff','#1c47a8']`, nova `Nova` `['#c690ff','#5420a8']`, pulsar `Pulsar` `['#ff6fb2','#9c1258']`, quasar `Quasar` `['#ffe28a','#b07a08']`.
  - `FORMATE`: 9 × `{ k, wir, sie, basis }`: 1v1, 2v2, 3v3 (basis = itself), 1v2 and 1v3 (basis 1v1), 2v3 and 2v1 (basis 2v2), 3v1 and 3v2 (basis 3v3). `art(format) → 'gleich' | 'unter' | 'ueber'`.
  - `rangVon(s: number) → { t, s }` (t 0..7, s 0..2; Quasar is t 7, s 0), `vonRL(rl: 0..7, stufe: 0..2) → step`.
  - `start(k, { rl, stufe, basis }) → { s, u, tests, testErg: [] }`, `chance(s, b) → p`, `wertung(sieg, tordiff) → r`, `lernen(f, { b, sieg, tordiff }) → { s, u, tests, testErg, auf, ab }`, `gegner(f) → b`, `rating(step) → number`, `einsatz(f) → { sieg, niederlage }`.
  - CommonJS, no `require`, so `fensterTeile`'s `modul()` can load it into the window.

- [ ] **Step 1: Write the failing tests** with exactly these values (spec, "The assessor and the bots"):

```js
assert.equal(vonRL(0, 1), 1); assert.equal(vonRL(3, 0), 9); assert.equal(vonRL(7, 2), 21);
assert.deepEqual(rangVon(9.64), { t: 3, s: 0 }); assert.deepEqual(rangVon(21.5), { t: 7, s: 0 }); assert.deepEqual(rangVon(2.99), { t: 0, s: 2 });
assert.deepEqual(start('1v1', { rl: 2, stufe: 1 }), { s: 7, u: 3, tests: 3, testErg: [] });
assert.deepEqual(start('2v2', {}), { s: 6, u: 4, tests: 3, testErg: [] });               // "I don't know"
assert.deepEqual(start('1v2', { basis: { s: 9 } }), { s: 7, u: 2, tests: 0, testErg: [] });
assert.equal(start('3v1', { basis: { s: 9 } }).s, 13); assert.equal(start('1v3', { basis: { s: 1 } }).s, 0);
assert.equal(chance(9, 9), 0.5); assert.ok(Math.abs(chance(9, 9.3) - 0.4502) < 1e-4);
assert.ok(Math.abs(wertung(true, 1) - 0.8333) < 1e-4); assert.equal(wertung(true, 3), 1);
assert.ok(Math.abs(wertung(false, -1) - 0.1667) < 1e-4); assert.equal(wertung(false, -5), 0);
const n = lernen({ s: 9, u: 0.5, tests: 0, testErg: [] }, { b: 9.3, sieg: true, tordiff: 1 });
assert.ok(Math.abs(n.s - 9.1916) < 1e-3); assert.equal(n.u, 0.5);
assert.equal(gegner({ s: 9, tests: 0 }), 9.3); assert.equal(gegner({ s: 9, tests: 2 }), 9);
assert.equal(rating(0), 30); assert.equal(rating(21), 118); assert.equal(rating(9), 67.7);
assert.deepEqual(einsatz({ s: 9, u: 0.5, tests: 0 }), { sieg: 19, niederlage: -14 });
```

Plus two tests for the test matches: three wins in a row from `start('2v2', {})` leave `tests` at 1 after the third (a fourth follows), a fourth win again 1 (a fifth), after the fifth 0; win, loss, win ends after the third with `tests` 0. And `auf`/`ab` are true when the whole step changes (9.95 → 10.1 is `auf`). `s` stays within 0 and 21.99.

- [ ] **Step 2:** Run `node --test test/training-werte.test.js` through ram.py. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement the module with the formulas of the spec: `chance = 1/(1+e^((b−s)/1.5))`, `wertung` win `0.75+0.25·min(1,d/3)`, loss `0.25−0.25·min(1,|d|/3)`, `lernen` `s += u·(r−p)` then `u = max(0.5, u·0.7)`, `gegner = tests > 0 ? s : s + 0.3`, `rating = round1(30 + step·88/21)`, `einsatz` `round(100·u·(0.83−p))` and `round(100·u·(0.17−p))`. Test-match rule: keep the results in `testErg`. When `tests` reaches 0 with fewer than 5 test results, all of them equal, set `tests` to 1.
- [ ] **Step 4:** Run the test again. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(W-0023): ranks, formats and the assessor of the training`.

### Task 2: Emblems (`addon/training-embleme.js`)

**Files:**
- Create: `addon/training-embleme.js`
- Test: `test/training-embleme.test.js`

**Interfaces:**
- Consumes: `RAENGE[t].farbe` from Task 1 (passed in, no `require`).
- Produces: `emblem(t: 0..7, s: 0..2, farbe: [hell, dunkel], groesse = 64) → string`, an `<svg class="emb" aria-hidden="true">`. The `<g>` of the wings carries `data-teil="fluegel"` (t ≥ 5), that of the crown `data-teil="krone"` (t = 7), every stage diamond `data-teil="stufe"`.

- [ ] **Step 1: Write the failing tests:**
  - the SVG contains `farbe[0]`;
  - `t < 7` has exactly 3 `data-teil="stufe"`, of which `s + 1` are filled with the gradient;
  - `t = 7` has none and has `data-teil="krone"`;
  - `t = 5` has wings, `t = 4` has none;
  - two calls never share a gradient id.
- [ ] **Step 2:** Run the test. Expected: FAIL.
- [ ] **Step 3:** Port `emblem` and the eight symbols from the approved mockups. The source is `<scratchpad>\training-entwurf\raenge.mjs`, our own drawing, not hub code. Take the colours as a parameter, and give each gradient id a module counter.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(W-0023): own emblems for the eight training ranks`.

### Task 3: The store (`addon/training-daten.js`)

**Files:**
- Create: `addon/training-daten.js`
- Test: `test/training-daten.test.js`

**Interfaces:**
- Consumes: Task 1 (`start`, `lernen`, `gegner`, `FORMATE`).
- Produces: `erstelle({ fs, path, datei, jetzt = () => new Date() })` → an object with:
  - `laden() → daten` (default `{ v: 1, rl: {}, formate: {}, spiele: [] }`);
  - `speichern(daten)`, which writes `<datei>.neu` and renames it, like `sicherung` in `main.js`;
  - `einrichten(daten, rl)` with `rl = { '1v1': { rl, stufe } | null, '2v2': …, '3v3': … }`, which starts only formats with no games;
  - `format(daten, k) → f`, which creates a missing format with `start`, uneven ones from their basis;
  - `buchen(daten, { format, b, tore: [wir, sie], spieler, key }) → { vorher, nachher, auf, ab }`;
  - `abgebrochen(daten, { format, key })`;
  - `alteAufnahmen(daten) → [key]`.

  A match entry is `{ zeit, format, tore, b, vorher, nachher, test, spieler, key }` or `{ zeit, format, abgebrochen: true, key }`. Newest first, at most 100 entries.

- [ ] **Step 1: Write the failing tests** in a temporary folder:
  - missing file gives the default;
  - save and load round-trip;
  - an empty or broken file gives the default and leaves `training.json.kaputt`;
  - `einrichten` with `{ '1v1': { rl: 3, stufe: 0 }, '2v2': null }` gives 1v1 `s` 9 and 2v2 `s` 6, both with 3 tests;
  - `format(d, '1v2')` after that has `s` 7;
  - `buchen` a 2:1 win at `b` 9.3 changes 1v1's `s` and adds one entry;
  - 105 bookings keep 100 entries;
  - `abgebrochen` adds an entry and leaves `s` alone;
  - `alteAufnahmen` returns the keys from the 21st entry on.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(W-0023): the training's own store`.

### Task 4: Hooks into Kick Off (`addon/training.js`, `addon/main.js`)

**Files:**
- Create: `addon/training.js`
- Modify: `addon/main.js` (one entry in `funktionen`, the console channel on the main window)
- Test: `test/training.test.js`

**Interfaces:**
- Consumes: Tasks 1 and 3; `hubModul('engine/kickoff.js')`, `hubModul('engine/league.js')`.
- Produces: `aktivieren({ kickoff, engine, daten, laden, fenster, log }) → { empfangen(text: string) → boolean }`.
  - `fenster.senden(obj)` calls `window.__rlhuTraining(obj)` in the main window.
  - `empfangen` takes console texts starting with `rlhu-training:`. Allowed `art`: `laden` (sends the data) and `einrichten` (with `rl`).
  - The match itself is started by the window with `window.hub.kickoffStart({ …, rlhuTraining: { format } })`.

- [ ] **Step 1: Pin the hub's shapes before writing code.** Read the decoded hub files in `<scratchpad>\training\dec\`, which are scratchpad only and never go into the repo:
  - `engine/kickoff.js` `createMatch(base, opts, id)`: the return value, and where the lineups of both sides and `teamSize` live in the fixture and in the teams;
  - `main.js`: the `kickoff-start` handler, `playMatchRlbot`/`botCarFor`/`botTomlFor` (how `fx.botShift` and `engine.botRating` reach a bot), `tryApplyResultFile` and the arguments of `engine.applyUserResult`;
  - `player-bots.js`: whether the ladder `floor` of 40 can be lowered for one match.

  Write the answers into the task's `decisions.md` (`works decisions W-0023`), as facts in your own words.
- [ ] **Step 2: Write the failing tests** with stand-ins for `kickoff` and `engine`, the way `test/teamfarbe.test.js` stands in for the hub:
  - "pass-through": without `rlhuTraining`, `createMatch`, `botRating` and `applyUserResult` return what the originals return, for the same arguments;
  - "1v2": with `{ rlhuTraining: { format: '1v2' } }` the match has 1 player on our side and 2 bots on theirs;
  - the opponents' target rating is `rating(gegner(f))` and the team mates' is `rating(f.s)`. Check this through the way Step 1 found, for example `fx.botShift` together with the bot players' rating;
  - "booking": the wrapped `applyUserResult` of a training match calls `daten.buchen` with the goals and sends the new data to the window;
  - "no result": a training match whose result never arrives books nothing, and the next training match starts normally;
  - "channel": `empfangen('rlhu-training:{"art":"laden"}')` sends the data; an unknown `art`, broken JSON or another prefix returns false and changes nothing;
  - `aktivieren` with a `kickoff` without `createMatch` throws `Error('training: this hub has no kickoff.createMatch')`, and the same for the other two functions.
- [ ] **Step 3:** Run. Expected: FAIL.
- [ ] **Step 4:** Implement `training.js`, as Step 1 found it. Lowering the ladder floor stays out unless Step 1 showed a clean way; then mark it with a `ponytail:` comment naming the limit.
- [ ] **Step 5:** In `main.js`, add `['Training', …]` to `funktionen`:
  - it throws `Error('only in the dev app until the play test')` without `dev`;
  - the store file is `path.join(app.getPath('userData'), 'rl-hub-ultimate', 'training.json')`;
  - `fenster.senden` goes through `mitHauptfenster` and `executeJavaScript`;
  - `empfangen` hangs on the main window's `console-message`, accepting both signatures `(event, level, message)` and `(event)` with `event.message`.
- [ ] **Step 6:** Run all tests. Expected: PASS, the count one file higher than before.
- [ ] **Step 7:** Commit: `feat(W-0023): training matches through the hub's Kick Off, booked by the assessor`.

### Task 5: Tile and spike page (`addon/training-fenster.js`, `addon/training.css`)

**Files:**
- Create: `addon/training-fenster.js`, `addon/training.css`
- Modify:
  - `addon/main.js`: `fensterTeile` gets the script and `training` in the CSS list;
  - `addon/sprachen.json`;
  - `test/sprachen.test.js`.
- Test: `test/training-fenster.test.js` (with `test/dom.js` like `test/replays-fenster.test.js`)

**Interfaces:**
- Consumes: Tasks 1 and 2 through `modul()`, and `window.__rlhuTraining(daten)` from Task 4.
- Produces: the tile `button.pm-tile.pm-door-training` after `.pm-door-kick`. It appears only once `window.__rlhuTraining` has received data, so never outside the dev app. It leads to the spike page:
  - the real RL rank for 1v1 as chips (Bronze … Supersonic Legend), stage I–III, and "I don't know";
  - next to it the emblem of the start rank;
  - the 1v1 estimate with its test matches left;
  - a button "Play 1v2", which calls `window.hub.kickoffStart` with the options Task 4 Step 1 found and `rlhuTraining: { format: '1v2' }`;
  - Esc back to the start screen.

- [ ] **Step 1: Write the failing tests:**
  - no tile before data arrives;
  - a tile after `__rlhuTraining({...})` with the title text `t('Training')`;
  - a click shows the page;
  - choosing Gold II and saving logs `rlhu-training:{"art":"einrichten","rl":{"1v1":{"rl":2,"stufe":1}}}`;
  - "Play 1v2" calls `kickoffStart` with `rlhuTraining.format === '1v2'`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - wrap the global `preDoorHtml` when it exists, and with the tile switch the grid to four columns (`repeat(4, minmax(0, 1fr))`, wrap width `min(94vw, calc(300vh + 18px))`, as in the approved mockup);
  - tile art: the add-on's own SVG from `<scratchpad>\training-entwurf\training-art.svg`, as a data URI in `training.css`;
  - Arabic: `.rlhu-t-… :is(span,b,small,p,h1) { unicode-bidi: plaintext }` under `[lang="ar"]`, or the hub's language marker if Step 1 of Task 4 found another one.
  - Add every new `t()` text to `sprachen.json` in five languages, and add `training-fenster.js` to the text check in `test/sprachen.test.js`.
- [ ] **Step 4:** Run all tests. Expected: PASS.
- [ ] **Step 5:** Render the start screen and the spike page invisibly with `<scratchpad>\training-entwurf\hub.mjs` in de, fr and ar, through `einzeln.py`, and look at the images. Expected: four tiles, nothing cut or overflowing.
- [ ] **Step 6:** Commit: `feat(W-0023): the training tile and a first page in the dev app`.

### Task 6: Play test (checkpoint, the user plays)

- [ ] **Step 1:** Run all tests and clippy. Expected: all green.
- [ ] **Step 2:** Ask the user to restart the dev app (it loads the add-on from the project folder), close any career, and do three things:
  - open Training;
  - enter his 1v1 rank;
  - play "1v2" once in Rocket League.

  Do not start anything for him.
- [ ] **Step 3:** After his match, read three files:
  - the dev log `D:\Development\RL Hub Ultimate\log.txt`;
  - `%APPDATA%\bakkesmod\bakkesmod\data\rlcareermode\last_result.json`;
  - the store `training.json` in the dev app's `daten\rl-hub-ultimate\`.

  Answer the spec's three unknowns:
  - did the hub count a 1v2 (players, goals, result booked);
  - did the bots go below rating 40, if Step 1 of Task 4 found a way;
  - did the strength feel right to the user.
- [ ] **Step 4:** Write the answers into the spec as "Spike findings", commit `docs(W-0023): what the 1v2 spike showed`, and stop. Part 2 gets its own plan from these findings.
