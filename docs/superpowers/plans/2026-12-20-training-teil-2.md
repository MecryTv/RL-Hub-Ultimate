# Training mode, part 2: menu, squad-path ranks, test-match gate — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the training page into the approved round-3 menu: squad-path ranks and crests, own bot titles, a test-match gate per even format, weekly goals, badges, an after-match screen, performance and rank pages.

**Architecture:** Pure modules shared by the main process and the window (`training-werte.js`, `training-embleme.js`, new `training-auswertung.js`) carry ranks, drawings and all derived numbers. The main process (`training.js`, `training-daten.js`) books results, badges and titles. The window (`training-fenster.js` for frame, play page, start rank and after-match; new `training-seiten.js` for performance and ranks) draws DOM with `bausteine` and hooks the hub's `render`, `koAfterHtml` and `openFullTime`.

**Tech Stack:** Node (CommonJS), node:test, the hub's Electron renderer (no framework), headless Chrome via the scratchpad's `hub.mjs` for render checks.

**Spec:** `docs/superpowers/specs/2026-12-20-training-design.md` (sections "Round 3" and "Spike findings"; earlier sections still hold). Mockups: `.superpowers/brainstorm/59183-1797792248/content/*.png`, their source `<scratchpad>/training-entwurf/entwuerfe3.mjs`, `entwurf3.css`, `raenge3.mjs` (`<scratchpad>` = the session scratchpad, private).

## Global Constraints

- No hub code or hub images in the repo; mockups and decoded hub files stay in the scratchpad or `.superpowers/`. Grep for private paths before each commit.
- Every new user-facing text goes through `t()` and `sprachen.json` with de, es, pt, fr, ar; English keys contain no apostrophe; French vous, Spanish tú, Portuguese você.
- Arabic: the hub keeps left to right; text blocks use `unicode-bidi: plaintext`; numbers and "2v2" stay isolated. The page root carries `lang`.
- Light and dark design: colours through the `--t-*` variables with `.career-dark` overrides.
- Rank structure unchanged: 8 tiers, stages I–III, the last single, 22 steps; `training.json` stays `v: 1` and part-1 files load unchanged.
- Uneven formats are shown locked and cannot be started.
- Run tests through `python ~/.claude/skills/ram-bremse/scripts/ram.py run -- node --test --test-concurrency=3 --test-timeout=60000 "test/*.test.js"`.
- Commit author `MecryTv <125377912+MecryTv@users.noreply.github.com>`, messages `type(W-0023): …` with the Claude trailer.

## Review Focus

1. The hub redraws `#app` (status line, refresh after `match-recorded`, toasts) while the menu is open: the menu must stay, at the page the player was on. Test in Task 4.
2. A `training.json` from part 1 (no `abzeichen`, entries without `bestOf`) must load, book and show without errors. Test in Task 3.
3. The after-match screen with a last entry that does not belong to the finished match (abandoned, other format, data not arrived yet) must still show Back and not throw. Test in Task 5.
4. Weekly goals count Monday 00:00 to Sunday 24:00 in local time, while entries are stored as UTC ISO strings. Test in Task 3.
5. A double click on Play, Again or Play test match starts one match only. Test in Task 4.

---

### Task 1: Squad-path ranks and emblems

**Files:**
- Modify: `addon/training-werte.js` (RAENGE), `addon/training-embleme.js` (whole drawing), `addon/sprachen.json`
- Test: `test/training-werte.test.js`, `test/training-embleme.test.js`, `test/sprachen.test.js` (existing checks)

**Interfaces:**
- Produces: `RAENGE[t] = { k, name, farbe: [hell, dunkel] }` with k/name `rookie/Rookie, trainee/Trainee, talent/Talent, starter/Starter, playmaker/Playmaker, captain/Captain, pro/Pro, icon/Icon` and the colours of `raenge3.mjs` theme a. `emblem(t, s, [hell, dunkel], groesse = 64) -> string` (unchanged signature, viewBox `-8 -10 116 130`, height `groesse * 1.12`), new `offen(groesse = 64) -> string` (the dashed "not placed" shield).

- [ ] **Step 1: Write the failing tests.** In `training-werte.test.js`: `assert.deepEqual(W.RAENGE.map((r) => r.name), ['Rookie', 'Trainee', 'Talent', 'Starter', 'Playmaker', 'Captain', 'Pro', 'Icon'])`. In `training-embleme.test.js` replace the old marker tests: `data-teil="rand"` exactly for t ≥ 4, `"fluegel"` for t ≥ 5, `"stern"` only t = 6, `"strahlen"` only t = 7, three `"stufe"` marks for t < 7 of which s + 1 carry the tier gradient, none for t = 7; `offen()` contains `stroke-dasharray` and `data-teil="frage"`; two emblems on one page never share a gradient id.
- [ ] **Step 2:** Run the suite; expected FAIL on the new names and markers.
- [ ] **Step 3:** Port theme a of `raenge3.mjs` (`RAHMEN.a`, `THEMEN.a.symbol`, `offen`) into `training-embleme.js` without `require`, adding the `data-teil` markers above and drawing the captain's armband with a plain "C" arc (no letters that read "ICI"). Put the new names and colours into `RAENGE`. In `sprachen.json` add Rookie, Trainee, Talent, Starter, Playmaker, Icon (Captain and Pro exist and match) with the spec's names and remove Spark, Flame, Rocket, Orbit, Comet, Nova, Pulsar, Quasar. Update `training-fenster.js` texts that name old ranks in tests only.
- [ ] **Step 4:** Run the suite; expected PASS.
- [ ] **Step 5:** Commit `feat(W-0023): the training's ranks become a squad path, from Rookie to Icon`.

### Task 2: Teams, crests and bot titles

**Files:**
- Modify: `addon/training-teams.js`, `addon/training.js`, `addon/main.js` (pass `titles`, `i18n`, `worte`), `addon/sprachen.json`
- Replace: `addon/training-wappen-{spark…quasar}.png` by `addon/training-wappen-{rookie…icon}.png` (rendered with `<scratchpad>/training-entwurf/wappen.mjs`, adapted to the new emblem), `training-wappen-heim.png` stays
- Test: `test/training-teams.test.js`, `test/training.test.js`

**Interfaces:**
- Consumes: `RAENGE`, `emblem` (Task 1).
- Produces: `GEGNER[t] = { k, name, abbrev, colors }` with the spec's eight teams and abbrevs; `TITEL[t] = [en, en, en]` (English keys, translations in `sprachen.json`); `TITEL_ID[t]` = `RLCS_2026_Challenger` for t 0–2, `RLCS_2026_Contender` for t 3–5, `RLCS_2026_Regional_Champion` for t 6, `RLCS_2026_World_Champion` for t 7; `botTitel(t, seed, i) -> string` (English, deterministic). `training.aktivieren({ …, titles, i18n, worte })`: wraps `engine.matchTitleLines(state, ids)`.

- [ ] **Step 1: Write the failing tests.** Teams: names and abbrevs as in the spec, every `GEGNER[k]` has its PNG in `addon/`, `botTitel` is the same for the same seed and index and always one of `TITEL[t]`, every title ≤ 20 characters. Training: after a training `createMatch` the wrapped `matchTitleLines(state, ids)` returns, for each bot of the match, `"<keyOf(name)>\t<TITEL_ID[tier]>\t<title in the hub language>"` with the opponents' tier from `rangVon(gegner(ft))` and the team mates' from `rangVon(ft.s)`, keeps the `@you` line, drops the hub's own lines for those bots; with language `ar` the text is English; a Kick Off match gets the hub's lines unchanged.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement. `keyOf` comes from the hub's `titles.keyOf`, falling back to `name.toLowerCase().replace(/[^a-z0-9]+/g, '')`. The tier per bot is stored on `aktuell.titel = { [pid]: t }` in `createMatch`. Add the 24 titles (spec list in `entwuerfe3.mjs` `TITEL`) to `sprachen.json` with de, es, pt, fr, ar. Render the eight crests with the adapted `wappen.mjs` (256 px), delete the old PNGs.
- [ ] **Step 4:** Run; expected PASS.
- [ ] **Step 5:** Commit `feat(W-0023): squad-path opponents, crests and own bot titles in training matches`.

### Task 3: Evaluation: placement, weekly goals, badges, performance

**Files:**
- Create: `addon/training-auswertung.js` (pure, no `require`, loaded by the window too)
- Modify: `addon/training-daten.js` (booking stores `bestOf`, `einstufung`, stamps badges; `zuruecksetzen`), `addon/training.js` (pass `bestOf`), `addon/main.js` (window gets the module)
- Test: `test/training-auswertung.test.js` (new), `test/training-daten.test.js`

**Interfaces:**
- Produces in `training-auswertung.js`:
  - `montag(jetzt: Date) -> Date` local Monday 00:00.
  - `wochenziele(d, jetzt) -> [{ k, text, werte, ziel, stand }]` three goals; pool: `einstufung` (finish a placement, 1, only while an even format has `tests > 0` or was placed this week), `siege:<fmt>` (win 2 in 1v1/2v2/3v3), `zunull` (win without conceding, 1), `hattrick` (the player scored 3 in one game, 1), `serie` (win a Bo3 or Bo5, 1), `spiele` (play 5 matches). Chosen by a hash of the Monday's date; abandoned entries count for nothing.
  - `woche(d, jetzt) -> { spiele, siege }`; `serie(d) -> number` current win streak across formats, abandoned entries skipped.
  - `ABZEICHEN` = 12 keys in the spec's order: `eingestuft, aufsteiger, zunull, hattrick, serie5, kapitaen, allrounder, torfest, knapp, hundert, unterzahl, gegenalle`; `abzeichenNeu(d) -> string[]` keys newly earned by the state of `d` (not yet in `d.abzeichen`).
  - `leistung(d, tab) -> { n, quote, tore, treffer, paraden, vorlagen, punkte, trend: {…same keys} }` over the last 30 non-abandoned games of `tab` (`'alle'` or a format) against the 30 before; per game values from the entry's own player (`spieler.find((p) => p.me)`).
  - `kurve(d, k) -> [{ s, auf, sieg }]` the estimate after each game of format k, oldest first.
- Produces in `training-daten.js`: entries get `bestOf` and `einstufung: true` when that booking ended the format's test matches; `buchen` stamps `d.abzeichen[k] = jetzt ISO` for `abzeichenNeu(d)` and returns `{ vorher, nachher, auf, ab, einstufung, neu: [keys] }`; `zuruecksetzen(d, k)` restarts an even format from `d.rl[k]` (games of the list stay).

- [ ] **Step 1: Write the failing tests** (`training-auswertung.test.js`), each with a hand-built `d`:
  - the same week gives the same three goals, the next Monday may differ, `einstufung` never appears once 1v1, 2v2 and 3v3 are placed and none was placed this week;
  - with `jetzt = new Date(2026, 11, 21, 0, 30)` (local Monday), an entry at local Sunday 23:30 (`new Date(2026, 11, 20, 23, 30).toISOString()`) does not count and one at local Monday 00:10 does, whatever the machine's time zone;
  - `serie` = 2 for [win, win, abandoned, loss], 0 after a loss;
  - `abzeichenNeu` gives `eingestuft` for an entry with `einstufung`, `zunull` for a win 3:0, `hattrick` for own goals 3, `knapp` only at the third one-goal win, `kapitaen` when a format's `s` ≥ 15, nothing already in `d.abzeichen`;
  - `leistung(d, '1v1')` on three games: `quote` 1/3, `tore` (9+5+5)/3, `treffer` goals/shots of the player, trend `null` while fewer than 31 games;
  - a part-1 store (no `abzeichen`, no `bestOf`) works in every function.
  In `training-daten.test.js`: the booking that ends the third test match has `einstufung: true` and returns it; `buchen` stamps new badges once; `zuruecksetzen('2v2')` restarts 2v2 at its RL start with 3 tests.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement. Hash: sum of char codes of the Monday's `YYYY-MM-DD` times 2654435761, unsigned, picking without repeats from the available pool.
- [ ] **Step 4:** Run; expected PASS.
- [ ] **Step 5:** Commit `feat(W-0023): placement, weekly goals, badges and performance numbers for the training`.

### Task 4: The menu: frame, Play, Start rank

**Files:**
- Rewrite: `addon/training-fenster.js`, `addon/training.css`
- Modify: `addon/main.js` (`fensterTeile` passes `auswertung` and `seiten`), `addon/sprachen.json`
- Test: `test/training-fenster.test.js`

**Interfaces:**
- Consumes: `W`, `emblem`, `offen`, `auswertung` (Tasks 1–3); the hub globals `render`, `S`, `lastPlayFixtureId`, `window.hub.kickoffStart`, `window.hub.kickoffSetup` (arenas `[{ upk, name }]`), `window.hub.closeCareer`, `window.hub.getState`.
- Produces: `seite(teil)` with `teil` in `spielen | leistung | raenge | start`; `spielen(k, { bestOf, matchLength, boost, arena })` sending `kickoffStart({ rlhuTraining: { format, rl }, bestOf, matchLength, boost, arena })`; the window state `{ teil, format, optionen }` kept across hub redraws.

- [ ] **Step 1: Write the failing tests** (rewrite the window tests for the menu):
  - the tile still appears between Kick Off and the World Editor only after data;
  - the menu shows the rail (Spielen, Leistung, Ränge, Startrang), the week band with three weekly goals and the placement state "1v1 ✓ eingestuft · 2v2 Testmatch 0/3";
  - a placed 1v1 row shows "Stammspieler III" for s = 11.39 and the button "Spielen"; an unplaced 2v2 row shows "Testmatch 0/3", the dashed crest, and the detail button "Testmatch spielen" without a stake;
  - a fresh store (no `rl`) shows the RL rank chips inline; "Startrang" shows them for all three formats and a reset asks before sending `{ art: 'zuruecksetzen', format }`;
  - the uneven formats show as two locked boxes and offer no button;
  - Play sends the chosen options (Bo3, 10 min, an arena from `kickoffSetup`, unlimited boost) as `{ bestOf: 3, matchLength: 'TenMinutes', boost: 'UnlimitedBoost', arena: '<upk>' }`, sets `S` and `lastPlayFixtureId`;
  - two clicks on Play start one match;
  - after the hub's `render()` runs while the menu is open, the menu is drawn again at the same part;
  - Esc in the menu goes back to the start screen;
  - with `S.kickOffAvailable === false` there is no tile.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement, porting the layout and CSS of `entwuerfe3.mjs` / `entwurf3.css` (frame `.tm`, `.band`, `.rail`, `.fz` rows, `.detail`, `.opts`, `.zu`) under the `rlhu-t-` prefix with `--t-*` colours for light and dark. The arena choice is a native `<select>` filled from `kickoffSetup()` (first option "Zufall"). `training.js` `empfangen` learns `zuruecksetzen`. Add every new text to `sprachen.json`.
- [ ] **Step 4:** Run; expected PASS. Render the menu with an adapted `<scratchpad>/training-entwurf/pruefen.mjs` (de dark, de light, fr light, ar dark), look at each image, fix cut text.
- [ ] **Step 5:** Commit `feat(W-0023): the training's own menu with a test-match gate per format`.

### Task 5: After the match

**Files:**
- Modify: `addon/training-fenster.js`, `addon/training.css`, `addon/sprachen.json`
- Test: `test/training-fenster.test.js`

**Interfaces:**
- Consumes: `buchen` result fields stored on the entry (`einstufung`, `vorher`, `nachher`), `auswertung.leistung`, `wochenziele`.
- Produces: wraps the hub's global `koAfterHtml` (returns a placeholder for a training fixture: `fx.rlhuTraining` or the fixture id the window started) and `openFullTime` (skipped for a training fixture); fills the placeholder after `render`.

- [ ] **Step 1: Write the failing tests:**
  - with a training fixture, `koAfterHtml()` returns the placeholder and, after `render`, the page shows the score, "Einstufung abgeschlossen" and "Stammspieler III" when the last entry has `einstufung`; a normal game shows the old and new rank and "+39"/"−29" style point change;
  - a Kick Off fixture gets the hub's own `koAfterHtml` output unchanged and `openFullTime` runs;
  - with the last entry abandoned or of another format, the page still offers "Zurück zum Training" and does not throw;
  - "Nochmal" starts the same format with the same options once; "Zum Training" calls `closeCareer`, then shows the menu.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement as in `m3-einstufung-de-dunkel.png`.
- [ ] **Step 4:** Run; expected PASS; render and look (de dark, ar dark).
- [ ] **Step 5:** Commit `feat(W-0023): the training's own screen after a match, with the placement reveal`.

### Task 6: Performance and Ranks pages

**Files:**
- Create: `addon/training-seiten.js` (window module: `(B, W, E, A) => ({ leistung(d, tab), raenge(d) })` returning DOM)
- Modify: `addon/training-fenster.js`, `addon/main.js`, `addon/training.css`, `addon/sprachen.json`
- Test: `test/training-fenster.test.js`

**Interfaces:**
- Consumes: `auswertung.leistung`, `kurve`, `ABZEICHEN`, `d.abzeichen`.
- Produces: `seite('leistung')`, `seite('raenge')`.

- [ ] **Step 1: Write the failing tests:** Performance shows tabs Alle, 1v1, 2v2, 3v3 and locked Unterzahl/Überzahl, the rank box (best rank, placement, promotions), six figures, the points curve only on a format tab, the last matches and 12 badges with earned ones lit; Ranks shows eight crests with names and "Du · 1v1" on the player's tier.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement as in `m4-leistung-de-dunkel.png` and `r-a-kaderweg.png`, without the play profile (spec: comes with recordings).
- [ ] **Step 4:** Run; expected PASS; render and look (de dark, fr light).
- [ ] **Step 5:** Commit `feat(W-0023): performance and rank pages in the training menu`.

### Task 7: Part-1 minors and play test

**Files:** as the ledger's `minor (deferred)` lines of `.superpowers/sdd/2026-12-20-training-teil-1/progress.md` name them.

- [ ] **Step 1:** For each deferred minor still open after Tasks 4–6, write its test, see it fail, fix it, see it pass. A minor the new menu made moot gets a ledger ruling instead.
- [ ] **Step 2:** Full suite; expected PASS.
- [ ] **Step 3:** Commit `fix(W-0023): the small findings of part 1`.
- [ ] **Step 4:** Final whole-branch review by a fresh reviewer, one fix pass, then the user's play test in the dev app: open the menu, play the 2v2 test matches, check the after-match screen, bot titles and crests in game, RL staying open (W-0024).
