# Ultimate Tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tab "Ultimate" in the Hub where the player plans scrims and showmatches that then appear in the calendar and are played like normal matches.

**Architecture:** All rules are pure functions in `addon/regeln.js`, used by the main process and the window. `addon/ultimate.js` wraps a few engine functions, stores everything in `state.rlhu` and puts accepted dates into `state.fixtures` as Kick Off matches. `addon/ultimate-fenster.js` draws the tab and sends actions through the Hub's `set-day-note` call.

**Tech Stack:** Plain JavaScript without dependencies, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-13-ultimate-tab-design.md`

## Global Constraints

- No Hub code, images or logos in the repo. Tests use invented clubs and players.
- Every visible text is an English key in `addon/sprachen.json` with `de`, `es`, `pt`, `fr`, `ar`, and appears in the code as `'key'`.
- Names from the save only enter the page through `textContent`.
- Identifiers and file names are German, comments, logs and tests are English.
- Tests run through `ram.py`, `--test-concurrency=4`.
- Nobody who never opens the tab gets anything written into their save.
- Commits: `type(W-0002): …`.

## Review Focus

1. The save is loaded, another career is opened: the bonus and the daily work must use the new career.
2. The Hub passes several days on its own after the last match of an event: answers and checks for these days are caught up.
3. A match is left in the middle and continued or simulated later: rewards are booked exactly once.
4. You change clubs while a date is waiting, accepted or due today: the calendar must not get stuck.
5. The opponent or partner retires, moves or is injured between the acceptance and the match.

---

### Task 1: Calendar rules

**Files:** Create `addon/regeln.js`, `test/regeln.test.js`, extend `test/spielstand.js` with `laufend()`, a small save in the middle of a season.

**Interfaces produced** (all take the plain `state`, `rl = state.rlhu`):
`plusTage(tag, n)`, `montag(tag)`, `tageBis(a, b)`, `zufall(text) -> 0..1`, `turniere(state) -> [{name, von, bis, art}]`, `sperre(state, tag) -> turnier|null`, `freiAb(state, tag) -> tag`, `abende(rl, tag, ohneId) -> number`, `planbar(state, rl, tag, kosten, ohneId) -> null | 'soon' | 'late' | 'locked' | 'taken' | 'evenings' | 'away'`.

- [x] Tests: first and last tournament day are locked, the days next to it are free; duels of another region do not lock, finals do; the World Cup locks; three evenings per Monday to Sunday, a showmatch counts two, declined ones count nothing; earliest day is today + 2, latest is the end of the five weeks or the last tournament of the season; an absence blocks.
- [x] Implement, run, commit.

### Task 2: Scrim rules

**Interfaces produced:** `verfuegbar(player, tag)`, `staerke(state, clubId)`, `aufstellung(state, tag) -> [me, a, b] | null`, `scrimClubs(state) -> [clubId]` (next group first, then by strength), `gruppe(state) -> {event, clubs} | null`, `scrimChance(state, rl, clubId, tag) -> 15..95`, `scrimErtrag(bo, fokus, gespielt) -> {abst, wir, sie, xp, kickoff}`, `bonusStufe(abst) -> 0..3`, `bonus(state, rl, fixture, playerId) -> 0..3`.

- [x] Tests: the numbers from the table in the spec; chance with stronger opponent, same group, recent scrims, penalty; bonus only in 3v3 RLCS matches of the own club, +3 at most, opponent +1 at most.
- [x] Implement, run, commit.

### Task 3: Showmatch rules

**Interfaces produced:** `rivalenPunkte(state, archiv) -> {playerId: points}`, `rivale(state, rl) -> playerId|null`, `rivalitaet(rl, ids) -> 0..100`, `rangStart(state, modus)`, `rangWoche(state, rl)`, `rangNachShow(liste, gegnerZeile, gewonnen)`, `angebote(state, rl, modus) -> [{ids, club}]`, `showChance(state, rl, ids, partner, tag) -> 10..95`, `hype(eintrag)`, `showErtrag(state, rl, eintrag, gespielt) -> {zuschauer, sieg: {follower, geld}, niederlage: {follower, geld}}`.

- [x] Tests: points for group, semifinal, final, duel, defeat, decider, earlier season; own club is never offered; rival changes only at 15 % more; ranking swap at most three places, loss one place; chance and money examples.
- [x] Implement, run, commit.

### Task 4: Answers

**Interfaces produced:** `antwort(state, rl, eintrag) -> {zu: true} | {zu: false, grund, ersatz}`, `pruefe(state, eintrag) -> null | reason`.

- [x] Tests: the same entry always gets the same answer; another day is free, unlocked and within seven days; every reason from the spec cancels.
- [x] Implement, run, commit.

### Task 5: Hooks in the main process

**Files:** Create `addon/ultimate.js`, `test/ultimate.test.js`. Modify `addon/main.js`.

**Interfaces produced:** `aktivieren({engine, talk, kickoffCalls, scorebug, i18n, worte, sichern, log})`. Actions arrive as `engine.setDayNote(state, 'rlhu', json)`: `{art: 'start'}`, `{art: 'scrim', club, tag, bo, fokus}`, `{art: 'show', ids, partner, tag, bo}`, `{art: 'weg', id}`, `{art: 'ersatz', id}`, `{art: 'hype', id, was}`. Answer `{ok: true}` or `{ok: false, error}`.

- [x] Tests with a small fake engine: nothing is written before `start`; a request is answered one day later and stops the advance; an accepted date becomes a fixture and stops the calendar; after the result everything except the rewards is restored; rewards are booked once; the fixture is gone the next day; "next" walks day by day; skipped days are caught up; club change, retirement, season change; another career; every missing engine function turns the feature off.
- [x] Implement, run, commit.

### Task 6: Window

**Files:** Create `addon/bausteine.js` (helpers moved out of `profil.js`), `addon/ultimate-fenster.js`, `addon/ultimate.css`. Modify `addon/profil.js`, `addon/main.js`, `test/sprachen.test.js`.

- [x] Move the helpers, all existing tests and the profile stay as they are.
- [x] Season bar, scrims page, showmatch planner, showmatch poster, locked state, first opening.
- [x] Nav button, competition name, preview line-up, starters.
- [x] Check in a headless browser with the Hub's real style: six languages, 1280x720 to 2560x1440, light and dark, right to left.

### Task 7: Texts

- [x] All keys in five translations, existing tests for placeholders and leftovers pass.

### Task 8: Real engine, release preparation

- [x] Two seasons with the Hub's real engine and a copy of the save, outside the repo.
- [x] Independent review, fix findings.
- [x] README, release notes, version 0.2.0, test build for the user.
- [x] Three matches with the user, then release.
