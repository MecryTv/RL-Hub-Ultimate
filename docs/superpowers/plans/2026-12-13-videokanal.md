# Video Channel and Staff Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A channel with videos of the player's best matches in "Socials", and four kinds of staff in "Agency" that make, promote and prepare.

**Architecture:** People are data (`addon/leute.js`), rules are pure functions (`addon/kanal.js`), both used by the main process and the window. The daily work (`addon/kanal-ablauf.js`) hangs on the existing catch-up in `addon/ultimate.js`, next to the partners. The two pages are one window file of their own (`addon/kanal-fenster.js`).

**Tech Stack:** Plain JavaScript without dependencies, `node --test`.

**Design:** `docs/superpowers/specs/2026-12-13-videokanal-design.md`.

**Drafts:** `kanal.html` and `bilder/2-*.png` in this folder (local only). Styles `quelle/kanal.css`, parts `quelle/kanal.js` and `quelle/b.js`. Simulation `quelle/jahre.cjs`.

**Start only after W-0004 is public.** This plan was written against commit 8317329 while W-0004 was still being changed. Before Task 1 compare `nachholen`, `startNextSeason`, `anpassen`, `werten`, `R.bonus`, `R.showChance`, `fensterTeile` and `R.STAND` with what is described here. If `R.STAND` is not 3 any more, the new version is one higher than it is then.

## Global Constraints

- No Hub code, images or logos in the repo. The drafts contain both and stay local.
- Every visible text is an English key in `addon/sprachen.json` with `de`, `es`, `pt`, `fr`, `ar`, and appears in the code as `'key'`. So no apostrophes in keys.
- Our texts never contain "Y" as a name or "YouTube".
- Names from the save only enter the page through `textContent`.
- Identifiers and file names are German, comments, logs and tests are English.
- Tests run through `ram.py`, `--test-concurrency=4` before the file pattern.
- Nobody who never opens the tab "Ultimate", "Sponsors" with our pages, the videos or the staff gets anything written into their save.
- Everything random goes through `R.zufall` with the career start, never through the Hub's `rand`.
- Commits: `type(W-0005): …`.

## Review Focus

1. Loading the save again on the 1st of a month, or a fault half way: wages and the income of a video are booked at most once. Set `monat` and `tage` before touching any money.
2. The balance never goes below zero because of us, also with a payday in the jump to the preseason.
3. The last tournament of the season ends on the day before the Hub replaces `state.fixtures`. Its material has to be taken before that.
4. The worlds of 1v1, 2v2 and 3v3 end within two days. All three become a video, one after another.
5. "Advance" stops once for a finished video, not on each of the three days.
6. The manager acts before `alt.advance`, on every pass of the loop, for the day that is about to end. In `nachholen` the date has already changed and the player has had no chance to act.
7. `postTweet` always writes the current date of the Hub. Nothing is posted for a day that is only caught up.
8. The window shows the same numbers the main process books. A finished video carries its numbers, the window calculates only the preview without luck.
9. A 0.3.0 save with partners, a booked bootcamp and running dates stays as it was, only `kanal` and `team` are added.

## Data

Added to `state.rlhu`, version 4:

```js
kanal: {
  abos: 0,
  videos: [{ id, stoff, art: 'reiss' | 'ehrlich' | 'rival', rivale: { id, name, clubId } | null, hoch: '2028-02-24', tage: 3, viral: false, ganz: { auf, abo, fol, geld } }], // newest first, last 40
  stapel: [{ id, stoff, st: 'wartet' | 'schnitt' | 'wahl', fertig: tag | null, bis: tag | null }],  // at most one 'schnitt', three 'wartet', any number of 'wahl'
  naechste: 1,                       // next id
  benutzt: ['e1013', 'd15'],         // tournaments already looked at, last 60
  showBis: null,                     // no showmatch video before this day
  erster: true,                      // nobody has been hired as editor yet
  summe: { videos: 0, auf: 0 },      // everything ever, the list is cut
  einnahmen: { monat: '2028-02', geld: 0 },
  letztes: { tag, text: 'key', werte: {} },
},
team: {
  monat: '2028-02',                  // last month that has been paid
  leute: { cutter: null, thumb: null, social: null, analyst: null },   // level 0 to 2
  ton: 'respekt',                    // 'respekt' | 'frech'
  ziel: { event: null, clubs: [] },  // the analyst
  pause: false,
  post: null,                        // Monday of the week with the last weekly post
},
```

`stoff`: `{ art: 'rlcs' | 'duell' | 'show', name, runde, gegner, clubId, wir, sie, t, v, p, s, modus: 1 | 2 | 3, punkte, tag }`. `gegner` is the name at that time, `clubId` is there for the logo. It is complete, so a video can still be shown when the match is long gone.

---

### Task 1: People and the numbers of a video

**Files:** Create `addon/leute.js`, `addon/kanal.js`, `test/kanal.test.js`.

`kanal.js` is `module.exports = (R, LEUTE) => ({…})`, so that it also works in the window, where there is no `require`.

**Interfaces produced:** `LEUTE: { cutter: [3], thumb: [3], social: [3], analyst: [3] }` with `n, t, lohn` and per job `anteil, q, tage` / `q` / `werb, fol` / `gegner`. `AB = [0, 25000, 150000]`, `ARTEN`, `VERLAUF`, `lohn(state, r, i) -> number`, `restlohn(state, r, i, tag) -> number`, `gehaelter(state, rl) -> number`, `frei(state, r, i) -> boolean`, `person(rl, r) -> object | null` (null during a break), `punkte(game) -> number`, `aussicht(state, rl, stoff, art) -> { auf, abo, fol, geld }`, `video(state, rl, id, stoff, art, tag) -> entry`, `titel(stoff, art, rivale) -> [key, werte]`.

- [ ] Tests, people:
  - `there are three people for each of the four jobs, and no name twice`
  - `a better person costs more and does more` (for every number of every job)
  - `level 2 starts at 25,000 followers, level 3 at 150,000` (24,999 and 25,000)
  - `beginners ask for less in a young career` (1,400 followers: 150, 100, 200, 200; 40,000: 400, 200, 450, 450; 100,000 and more: 600, 300, 700, 700)
  - `hiring costs the rest of the month in full tens, at least half a month` ($2,000 on 2028-03-01: 2000; on 2028-03-11: 1360; on 2028-02-22 and 2028-03-31: 1000)
  - `without the real economy wages and video money are 30 times as much`
- [ ] Tests, points:
  - `the points of a game` (3v3, 5 goals, 1 assist, 1 save, won, group: 85; 5 goals, 3 saves, won, semifinal: 95; 1v1, 12 goals, won, final: 82; 6 goals, 2 assists, 2 saves, won, group: 100)
  - `the points never go above 100`
- [ ] Tests, numbers with luck 1, 338,256 followers, no subscribers, 85 points, level 2 for editor, designer and manager:
  - `the three pictures differ as promised` (views 79816, 61397, 70607; subscribers 2394, 4298, 3530; followers 1596, 1228, 1412)
  - `the share of the editor is taken off` (honest: 61397 x 0.04 x 0.85 = 2088)
  - `more subscribers bring more views and fewer new subscribers per view` (100,000: views 89808, subscribers 3772)
  - `a young career gets small numbers` (1,400 followers, 75 points, only Juna Fewick, honest: 2022 views, 142 subscribers, 40 followers)
  - `new followers of one video are limited to 2 percent plus 300`
  - `about 6 of 100 videos go viral and luck stays between 0.75 and 1.25` (2,000 ids)
  - `the same save always gives the same video`
  - `a team on a break does not promote` (designer and manager count as missing)
- [ ] Tests, titles:
  - `the title names the strongest number` (2 goals: goals; 1 goal and 3 saves: saves; 1 goal and 2 assists: assists; nothing of it: the opponent)
  - `the title with the rival changes when the rival was the opponent`
- [ ] Implement, run, commit.

### Task 2: The channel does not run away

**Files:** Extend `test/kanal.test.js`.

- [ ] Port `quelle/jahre.cjs` to the real functions of `kanal.js`, 60 runs per case, fixed seed, with 8 and with 12 showmatches a year, as tests:
  - `five years with the top team stay within bounds` (338,256 followers plus 13,000 a month: video money of year 5 between $150,000 and $300,000, of year 1 below the wages)
  - `the beginners pay for themselves in an established career` (video money of year 1 at least the wages)
  - `the top of the ranking takes more than two years` (level 3, subscribers after two years below 284,000)
  - `a young career does not lose more than $6,000 in its first year with four beginners`
- [ ] If one of them fails, stop and show the user the table before changing a number.
- [ ] Commit.

### Task 3: Analyst and tone in the existing rules

**Files:** Modify `addon/regeln.js`, `test/regeln.test.js`.

**Interfaces produced:** `vorbereitet(rl, eventId, clubId) -> boolean` (team not on a break, analyst hired, `ziel.event` matches, club among the first `gegner` of `ziel.clubs`, as many as the level allows; `false` without `rl.team`). `bonus` returns `min(3, …) + max(camp, vorbereitet)`. `showChance` adds 5 with a manager on duty and tone `respekt`.

- [ ] Tests:
  - `without staff every number is the same as before` (existing expectations, with and without an empty `rl.team`)
  - `the analyst gives one step against the chosen clubs, in the group and later`, `not against others`, `not at another tournament`
  - `analyst and bootcamp together are one step` (chemistry 85, both: 4)
  - `a break and letting go take the step away at once`
  - `after a change from level 3 to level 1 only the first club counts`
  - `a respectful manager raises the chance by 5, the limit of 95 stays`
- [ ] Implement, run the whole existing suite, commit.

### Task 4: Hiring and payday

**Files:** Create `addon/kanal-ablauf.js`, `test/kanal-ablauf.test.js`. Modify `addon/ultimate.js`.

**Interfaces produced:** `erstelle({ R, K, LEUTE, engine, post, tweet, hype, t, geld, log }) -> { anlegen(state, rl), sammeln(state, rl, tag), show(state, rl, e, fx), tag(state, rl, tag) -> boolean, abend(state, rl), clubWechsel(rl), verschieben(state, rl, tage), aktionen }`. `tag` returns true if the player should have a look. `abend` is the end of a day, called before `alt.advance`.

Actions through `setDayNote(state, 'rlhu', json)`: `{ art: 'k-nimm', rolle, stufe }`, `{ art: 'k-weg', rolle }`, `{ art: 'k-hoch', id, bild }`, `{ art: 'k-ton', ton }`, `{ art: 'k-ziel', clubs }`. Checked like the existing ones: unknown job, level still locked, same person again, unknown picture, wrong number of clubs, a club outside the group answer "This is not possible anymore."

Payday inside `tag`: only if `monat(tag) > team.monat`. `team.monat` is set first. Then with enough money `wallet.balance -= sum`, otherwise `pause = true` and one message. On every other day with `pause`: if the balance covers one month of whoever is left, pay it and end the break. With nobody left it ends for free. `k-nimm` is refused during a break. The loop for the skipped days in `startNextSeason` does not call the payday, `monat(tag) > team.monat` fires on the next day.

- [ ] Tests:
  - `hiring costs the rest of the month, the 1st costs the whole wage`
  - `without enough money nobody is hired and nothing changes`
  - `changing to another person pays only the new one`
  - `the same day twice pays once` (also with a deep copy of the state)
  - `the wages come after the income of the hub` (balance $5,000, wage income $38,100 on the 1st, wages $8,200: no break)
  - `too little money: a break, one message, the balance stays` and `the balance never goes below zero`
  - `the break ends on the first day with enough money, and that day is paid once`
  - `somebody hired stays when the followers drop below the limit`
  - `the payday of a skipped month comes after the income of the hub, and once`
  - `nobody can be hired during a break, and letting go can end it`
  - `one upload with the top team hired on the last day costs more than it brings`
  - `after more than 31 missing days nothing is paid for that time`
- [ ] Implement, run, commit.

### Task 5: From a match to a video

**Files:** Modify `addon/kanal-ablauf.js`, `addon/ultimate.js`, `test/kanal-ablauf.test.js`. Extend `test/laufend.js` with duel events and games with `homeLines`.

`sammeln` runs where `ablauf.ergebnisse` runs, in `nachholen` for the day before and in front of the Hub's `startNextSeason`, there in a `try` of its own. It looks at `state.events` and `state.duels.events` with `stage === 'done'` that are not in `benutzt`. `show` is called in `werten` after the rewards, in its own `try`.

Order inside one day in `tag`: payday, running videos, editor, pictures nobody chose, manager, analyst. Every step has its own `versuch`. While on a break only the running videos move.

- [ ] Tests, material:
  - `the best game of a tournament becomes the video` (three series, the best game is the second of the second series)
  - `a tournament without a game of the player is skipped for good`
  - `simulated matches count the same`
  - `the 1v1 and 2v2 tournaments and a showmatch become videos, a scrim and the World Cup do not`
  - `every tournament is used once` (stage `done` on several days)
  - `the tournament that ends on the last day of the season still becomes a video`
  - `without an editor or on a break nothing is collected`, and hiring later does not bring it back
  - `one showmatch video in 30 days, tournaments are not limited` (day 29 and day 30)
  - `the first editor takes the last tournament of the past 30 days, and only that one`, although it is in `benutzt`, and from `seasonHistory` if the Hub has already cleared its matches. The second editor does not
- [ ] Tests, editing:
  - `the editor needs three, two or one day` and `works on one video at a time`
  - `a fourth waiting video drops the weakest`
  - `three tournaments within two days become three videos`
  - `with a designer there are three days to choose, then the honest picture is taken`
  - `the editor goes on while a picture is being chosen`, and two open choices both keep their three days
  - `the jump to the preseason does not use up the days for choosing or editing`
  - `an old title keeps its rival`
  - `without a designer it goes online right away with the honest picture`
  - `the picture with the rival is only there with a rival, and brings 1.25 points once`
  - `a finished video stops the advance once`
  - `letting the editor go drops what is not online yet`
- [ ] Tests, numbers:
  - `the seven days add up to the whole` (subscribers, followers and dollars exactly, with rounding)
  - `the first day is booked when uploading`
  - `several days in one catch-up book the same as one after another`
  - `a running video goes on during a break`
  - `followers of a video count for the follower goal of a partner`
- [ ] Implement, run, commit.

### Task 6: Manager and analyst day by day

**Files:** Modify `addon/kanal-ablauf.js`, `addon/ultimate.js`, `test/kanal-ablauf.test.js`.

The existing action `hype` is split so that `ablauf` can use its core with a date and without an answer for the player.

`abend` runs at the top of every pass of the loop in `engine.advance`, for `state.currentDate`, only if the date is going to change.

- [ ] Tests, manager:
  - `the player comes first`: a post or a hype action of the day by the player keeps the manager from doing the same
  - `the stream stays possible on a day the manager has used`: the manager acts after the player has clicked "Advance"
  - `nothing is posted for days that are only caught up`
  - `new followers come on Mondays, a quarter of the monthly share`
  - `one post a week on Wednesday, not on a day the player has already posted` (`social.mine` with today's date), then on the next free day of that week
  - `the post about a video comes on the day it goes online and replaces the one of that week`
  - `two posts on one day never happen`
  - `a cheeky week brings 0.5 points with the strongest rival and stays within the limit for posts`
  - `the posts of the manager are not counted a second time by the rules for posts`
  - `before a showmatch level 1 announces, level 2 also posts a clip, level 3 also replies, one a day`
  - `what the player has already done is left out, and their own action of the day comes first`
- [ ] Tests, analyst:
  - `the strongest clubs of the group are set when the group is known, as many as the level allows`
  - `the choice can be changed until the day before the tournament`, and an analyst hired during it starts with the next one
  - `a new group and a new club reset the choice`
  - `without a group or without the club in the field there is nothing to prepare`
- [ ] Implement, run, commit.

### Task 7: Old saves

**Files:** Modify `addon/regeln.js` (`STAND`), `addon/ultimate.js`, `test/ultimate.test.js`.

`anpassen` gets one more step. `anlegen` puts every tournament that is already done into `benutzt` and sets `team.monat` to the current month.

- [ ] Tests:
  - `a save with partners keeps everything and gets an empty channel` (compare everything except `v`, `kopie`, `kanal`, `team`)
  - `a save from version 1 goes through all steps`
  - `the update makes one copy of the career`
  - `a fault in the channel does not keep the season from starting, and partners are still paid`
  - `a manager career and a career without rlhu stay untouched`
- [ ] Implement, run, commit.

### Task 8: The channel in "Socials"

**Files:** Create `addon/kanal-fenster.js`, `addon/kanal.css`. Modify `addon/main.js`, `test/main.test.js`, `test/sprachen.test.js`.

`kanal-fenster.js` is a function `({ regeln, kanal, leute, bausteine }) => {…}` like `partner-fenster.js`. It checks `render, tabInnerHtml, socialsHtml, agencyHtml, fifaPanelHtml, isPlayerMode, fmtFollowers, showToast` first and stays off with one log line if something is missing. `main.js` adds it only together with the Ultimate tab, in its own `try`.

- [ ] Switch "Posts / Videos" in the Hub's panel. The click does not open the Hub's window behind it. A click on a tab of the Hub goes back to "Posts". The choice is not remembered.
- [ ] First opening: sends `{ art: 'start' }`, shows "Getting everything ready..." and the error with "Try again".
- [ ] All states of the drafts: `leer, schnitt, wahl, laeuft, viral, ruhe, pause`. With videos waiting in the queue or more pictures to choose one line says how many. After a showmatch without a video: from when on there is one again.
- [ ] The three pictures with "about" numbers, and the sentence below. Nothing is uploaded before the button.
- [ ] The picture as a part of its own that scales with its width. Player's picture from the profile, logos and arenas from what the Hub page already loads, a plain background if there is none. Goals, saves, assists or only the opponent, as the title says. An `aria-label` with the title.
- [ ] "Most subscribers" from the followers of the 14 best-known players, seven rows around the player, no number below the last one.
- [ ] Comments: invented names, chosen by a fixed seed per video, different ones for a normal and a viral video.
- [ ] Red dot on the tab "Socials" while a picture has to be chosen, also when the Hub shows its own number there.
- [ ] Disabled while a match is running.
- [ ] Headless with the Hub's real page: six languages, 1280x720 to 2560x1440, light and dark, right to left. Compare with `bilder/2-kanal-*.png`.

### Task 9: The staff in "Agency"

**Files:** Modify `addon/kanal-fenster.js`, `addon/kanal.css`.

- [ ] The sixth tile and the rule for the grid from the design. The Hub's five tiles keep working, also "Sponsors" with our partners.
- [ ] The staff page with four columns, locked people with the number of followers, the price for the rest of this month on the button before hiring.
- [ ] Tone and opponents, and what the analyst waits for if there is no group.
- [ ] Wages, video money of this month, next payday, last event.
- [ ] A break is visible on the tile, on the staff page and in the channel.
- [ ] Keyboard: everything reachable with Tab, the focus stays on the same control after an action, Escape goes back to the agency.
- [ ] Headless check as in Task 8. Compare with `bilder/2-agentur-*.png` and `bilder/2-team-*.png`.

### Task 10: Texts

- [ ] All keys in five translations, German from the drafts.
- [ ] Video titles are stored as key and values, never as finished text, so that they change with the language. The same for the words on the pictures.
- [ ] Words on the pictures are short sentences of their own per language, not literal translations. Check every one at the smallest size the pictures have on the page, in Arabic from right to left.
- [ ] No plurals in sentences with numbers ("Subscribers: {n}" instead of "{n} subscribers"), Arabic has a form for two. Exception: "{n} goals" on the pictures, with keys of their own for one, two and more.
- [ ] Both pages in all six languages, dark and light: nothing cut off, nothing overlapping.
- [ ] At least eight weekly posts per tone and eight comments per kind. The posts contain no handle and none of the words in `SCHARF` or `NETT` of `regeln.js`.
- [ ] `no text of the channel contains Y as a name or YouTube` in `test/sprachen.test.js`.
- [ ] Run `test/sprachen.test.js`.

### Task 11: Real engine and release preparation

- [ ] Outside the repo, with the Hub's engine and a copy of the save: two seasons with the whole team on each level, partners, scrims, showmatches and a bootcamp, at least five seeds. Checks:
  - every change of the wallet is explained by a booking of the Hub, a partner, a showmatch, a bootcamp, a wage or a video
  - everything outside `rlhu`, inbox, money, followers and posts is the same as in a run without staff
  - saving and loading on every day of a month with a payday, a running video and the season change gives the same state
  - every tournament with a game of the player gives one video or a waiting one that was dropped, none gives two
  - "Advance" stops at most once per video and once per break
  - the year in numbers: compare wages, video money, followers and subscribers with the table in the design
- [ ] The save opens without the add-on.
- [ ] Independent review, fix findings.
- [ ] README and release notes, test build for the user: hire an editor after a tournament, choose a picture, look at the next payday.
