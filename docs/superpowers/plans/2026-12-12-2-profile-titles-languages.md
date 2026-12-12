# Profile, Titles and Languages: Plan 2 of 4

> **For agents:** Required skill when implementing: superpowers:executing-plans. Steps are tracked as checkboxes.

**Goal:** A click on the nameplate opens the profile with Me, Team and Title. Earned titles, including for 1v1 and 2v2, can be chosen and appear in the game under the name.

**Structure:** `addon/karriere.js` computes everything the profile shows from the save, without side effects and without language. The same file runs in the main process (title for the game) and in the Hub window (display). `addon/profil.js` builds the window, `addon/titel.js` attaches the choice to the Hub.

**Design:** `docs/superpowers/specs/2026-12-12-rl-hub-ultimate-design.md`, mockups `entwurf-3.html` (Me, Team) and `titel-3.html` (Title)

The rules from plan 1 apply. In addition: text enters the page only through `textContent`, never through `innerHTML`, because names come from the save.

## What the Hub offers for this

Read up on 0.2.0-beta.38, in the Hub window:

| Place | Contents |
|---|---|
| `S.career` | the whole save, `seasonHistory` only as an overview |
| `window.hub.getSeasonHistory(n)` | complete archive of a season |
| `S.social.profile` | `avatar`, `banner` |
| `S.player` | `rating`, `trust` |
| `logoSrc(logo)`, `photoOf(id)` | pictures of clubs and players |
| `window.hub.lockerSave(locker)` | saves `title`, among other things, in the save |
| `window.I18N` | `getLanguage()`, `tl(text, values)`, `ordinal(n)`, `localeOf(code)`, `dir()` |

The Hub's title selection is switched off in this version. It passes `engine.matchTitleLines` a copy of the save with `locker: null` and therefore always takes the highest title. Right before that it calls `engine.teamById` with the real save.

## What matters in review

1. Club change in the middle of a season: finishes are listed under the right club. (Task 1)
2. The save still contains tournaments of the previous season in `regionEvents`: they do not count twice. (Task 1)
3. New career without a single tournament and manager career without a player of your own: the window opens without an error. (Tasks 1 and 3)
4. A chosen title that no longer exists, for example after loading a different save: the Hub takes the highest one again. (Task 2)
5. Names with HTML characters appear as text. (Task 3)

---

### Task 1: Evaluate the career

**Files:** new `addon/karriere.js`, tests `test/karriere.test.js`, `test/spielstand.js` (small invented save)

**Interfaces**
- `profil(state, archiv) -> { ich, team, titel }`, `ich` and `titel` are `null` without a player of your own
- `ich.plaetze`: fixed order `worlds1v1, worlds2v2, open, major, worlds, lcq`, each `{ art, platz, anzahl, clubs: [{ name, anzahl }], name, saison, partner }`, `platz: null` without participation
- `ich.statistik`: `{ saison, karriere, duelle }`, each `{ games, wins, mvps, goals, shots, assists, saves }`, `karriere` is the past plus the current season
- `ich.auszeichnungen`: `[{ saison, anzahl }]`, newest first
- `ich.stationen`: `[{ club, logo, saisonVon, bis, aktuell }]`, newest first
- `team`: `{ club, rang, rangRegion, punkte, kader, plaetze, turniere, laeuft }`
- `titel`: `[{ key, id, text, modus, stufe, jahr, saison, turnier }]`, sorted chronologically
- `duelTitel(state, archiv) -> titel` only 1v1 and 2v2

- [x] Tests for every point above, plus cases 1 to 3
- [x] Implement, tests pass
- [x] Read against the real save and compare with the known numbers

### Task 2: Bring titles into the game

**Files:** new `addon/titel.js`, test `test/titel.test.js`, connection in `addon/main.js`

**Interfaces**
- `aktivieren({ engine, titles })`
- Keys: 3v3 as in the Hub (`k:regional_champion:2027:`), duels `rlhu:1v1:worlds_champion:2027`

- [x] Tests: 3v3 title through the key, 1v1 title replaces the line `@you`, unknown key lets the Hub decide, without a choice everything stays the same, the bots' titles stay the same
- [x] Implement, check against the real modules

### Task 3: Profile window

**Files:** new `addon/profil.js`, `addon/profil.css`, `addon/sprachen.js`

- [x] Window with Me, Team, Title according to the mockups; a click on the nameplate, Enter and Space open it; ×, Escape and a click outside close it; focus returns
- [x] Size follows the Hub window, drawn for 1280 by 720
- [x] Title: card, neighboring cards, career path, arrows, arrow keys, mouse wheel, "Wear this title"
- [x] Six languages, Arabic from right to left, switching takes effect immediately
- [x] Check invisibly with the real save and the real dictionary: all tabs in all languages without overflow, compare images with the mockups
