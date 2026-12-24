# Training Challenges and Calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

> **Changed on 2026-12-24, after Task 4:** the user dropped the rival. Every match brings other team mates and opponents instead, see the spec. What this plan says about the rival (`rivale`, `rivaleNoch`, the badge, the seventh crest) no longer holds; the badge is now `handicap`, the crest `wand` (Wall Riders).

**Goal:** Rival, cup, session, weekly exam, earlier self, handicap and a calendar in the training mode (W-0025 to W-0029).

**Architecture:** One new pure module holds the rules of all six kinds; the main process asks it for the opponents' strength when a match is made and hands it the result when one is booked. The window draws from the same store and module. No new way into the hub: every match still goes through `kickoffStart({ rlhuTraining })`.

**Tech Stack:** Node 20 CommonJS, node:test, plain DOM in the hub's Electron window.

**Spec:** `docs/superpowers/specs/2026-12-24-training-challenges-design.md`

## Global Constraints

- The store keeps `v: 1`; stores of 0.7.x load without loss.
- No hub code, hub image or private path in the repo. All texts in `addon/sprachen.json` in de, es, pt, fr, ar, one line each.
- The main process decides strength, series, length and boost of every kind; the window only names the kind.
- Tests run through `ram.py run -- node --test --test-concurrency=3 --test-timeout=60000 "test/*.test.js"`.

## Review Focus

- A cup or session match that is quit: the round stays open and can be played again (Task 3).
- A format reset while its cup or session runs: both are gone, nothing refers to the old one (Task 1).
- Training around midnight and around a month or year change, in local time (Task 1).
- A broken or hand-edited optional part in `training.json`: dropped, the rest stays (Task 1).
- A store of 0.7.x with matches from several days: calendar and rival are there at once (Task 1).

### Task 1: Store and derived days

**Files:** Modify `addon/training-daten.js`, `addon/training-auswertung.js`; tests `test/training-daten.test.js`, `test/training-auswertung.test.js`.

**Produces:**
- `A.tag(date) -> 'YYYY-MM-DD'` (local), `A.gewertet(d)` (played, without `ohneRang`), `A.tagesserie(d, jetzt) -> n`, `A.monat(d, jahr, monat0) -> { tage: [{ tag, n, s, e } | null per day], spiele, siege, trainiert, einheiten, punkte: { '1v1': steps } }`, `A.frueher(d, k, jetzt) -> { s, tag, tage } | { ab: Date } | null`.
- `daten.buchen(d, { ..., art, ohneRang })` writes `art`/`ohneRang` into the entry and keeps the day; `serie`, `leistung`, `kurve` use `gewertet`.
- Four badges `pruefung`, `pokal`, `rivale`, `einheit`.

- [ ] Tests first, then code, then commit `feat(W-0029): the training keeps its days`.

### Task 2: Rules of the six kinds

**Files:** Create `addon/training-mehr.js`, `test/training-mehr.test.js`.

**Produces:** `module.exports = (A) => ({ ARTEN, VORGABE, rivale, rivaleNoch, stufe, geht, cupNeu, cupGegner, cupWeiter, SCHWERPUNKTE, einheitNeu, einheitZiel, nachMatch })`
- `rivale(d) -> { name, siege, niederlagen, serie }`; `rivaleNoch(d) -> 0..3` matches until he is back.
- `geht(d, k, art, jetzt) -> null | reason text`.
- `stufe(d, k, art, jetzt) -> raw step`.
- `cupNeu(k, zufall)`, `cupGegner(cup) -> team key`, `cupWeiter(cup, sieg, [a, b], zufall)`.
- `einheitNeu(k, schwerpunkt)`, `einheitZiel(schwerpunkt, k) -> { text, n, erreicht(entry) }`.
- `nachMatch(d, entry, { partien, zufall })` changes rival record, cup, trophies, session and day mark; called by `daten.buchen` before badges.

- [ ] Tests first, then code, then commit `feat(W-0025): rules of rival, cup, session, exam, earlier self and handicap`.

### Task 3: Matches

**Files:** Modify `addon/training.js`, `addon/training-teams.js`, `addon/training-embleme.js`; seven crests `addon/training-wappen-*.png`; tests `test/training.test.js`, `test/training-teams.test.js`, `test/training-embleme.test.js`.

**Produces:** `opts.rlhuTraining = { format, rl, art }`; `fx.rlhuTraining = { format, art }`; window messages `{ art: 'cup', format }`, `{ art: 'cupEnde' }`, `{ art: 'einheit', format, schwerpunkt }`, `{ art: 'einheitEnde' }`; `T.TEAMS[key]`, `teamwappen(key, size)`.

- [ ] Tests first, then code, then commit `feat(W-0026): the hub plays the new kinds of training matches`.

### Task 4: Window

**Files:** Create `addon/training-mehr-seiten.js`; modify `addon/training-fenster.js`, `addon/training-seiten.js`, `addon/training.css`, `addon/main.js`, `addon/sprachen.json`; tests `test/training-fenster.test.js`, `test/sprachen.test.js`.

**Produces:** rail entries Challenges and Calendar, cup and session pages, the screen after a match with the kind and the next step.

- [ ] Tests first, then code, translations, rendered views in German, French and Arabic, light and dark, 1920 and 1280, then commit.

### Task 5: Review and version

- [ ] Whole suite, fresh review of the branch, fixes, README, release notes, version 0.8.0. No upload without the user's OK.
