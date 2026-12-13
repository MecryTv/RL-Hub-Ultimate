# 2, 4 and 6 Mans

As of 2026-12-13, task W-0008. Status: draft 1 chosen by the user, then asked whether something should change, the user went on to the league. Counts as approved.

Legend: **[user]** means the user decided this. **[proposal]** was added by Claude and is approved with this document.

## What this is about

The user wants "2, 4 & 6 Mans with an own system and an own MMR", in the Ultimate tab, and closed whenever the RLCS or anything else is running. It gives the player something to do for themselves on the free evenings between tournaments. Scrims stay the thing to do for the team.

## What the Hub already has

Checked in the code of 0.2.0-beta.38 and with the real engine.

| | Finding | Consequence |
|---|---|---|
| Ranked, MMR, queue | nothing anywhere in the code | nothing is doubled |
| Fixture with `kickoff: true`, `lineups`, `teamSize` | `lineupFor` and `sideLineup` take the ids from `lineups` without asking for the club. Simulated in 1v1, 2v2 and 3v3 with players of five clubs, also against a team mate | mixed teams work |
| `matchScoreboard` | matches the players of a played game by name against `lineups` | goals of a played round go to the right people. Read in the code, not tried in the game |
| `nextUserSeries`, `advance` | a fixture pushed today is found on the same evening, `advance` answers `matchday` until it is played | a round can start at once and cannot be skipped |
| `play-match`, `sim-my-match` | take any fixture id. `sim-my-match` with `chain: false` does not go on to another series | both buttons of the lobby use what is there |
| `playMatch` | sends the club names of `homeId` and `awayId` to the game | names on the scoreboard, see "Open question" |
| `R.sperre`, `R.planbar` | know the RLCS, 1v1, 2v2, the national cup, the bootcamp, absences, taken evenings and the three evenings a week | the closing rule is mostly there |

## Goals

1. Own page "Mans" in the Ultimate tab, look of draft 1. [user]
2. Own MMR, separate for 2, 4 and 6 Mans. [user wanted an own MMR, separate ones are a proposal]
3. Closed during the RLCS and everything else in the calendar. [user]
4. The others play as well, so the ranking lives without the player. [proposal]
5. Worth less XP than scrims, so that both stay a choice. [proposal]
6. Everything in the Hub's six languages, including right to left. [user]

## What it will not be

- No chat and no server (draft 2, not chosen). [user]
- No effect on form, morale, followers, team chemistry, knowledge or the strength in RLCS matches. No posts and no news.
- No tasks of the partners (W-0004) count Mans.
- No players of other regions, no players without a club.

## What must never happen

- A round on a day with a tournament, in the bootcamp, or on the evening of a scrim or showmatch.
- MMR, XP or prize money booked twice for the same round or month, also after loading an older save of the same day.
- A better lobby by leaving the queue, restarting the Hub or loading again.
- A save that no longer loads without the add-on.

## Rules

All numbers are in `quelle/regeln.js`, the draft and the simulation run on this file.

**Open.** `R.planbar(state, rl, today, 1, null, 0)` is `null`, or the only thing in the way is `evenings` and there was already a round today. Less than three rounds today. No fixture of ours is open. `pendingMatch` is empty.

**Evenings.** `abende()` in `regeln.js` adds one for every day of the week that is in `rl.mans.tage`. So Mans take an evening away from scrims and showmatches and the other way round. A partner benefit with a fourth evening (`abendeWoche`) counts here too.

**Lobby.** Candidates are the active players with a club in the player's region who are available today (`R.verfuegbar`). Sorted by distance of MMR plus up to 160 points of luck, the first `2n - 1` come. The luck comes from `R.wurf(state, 'mans', today, round of today, n)`, so the same evening always gives the same people.

**Teams.** With two or three a side the two highest MMR are captains. Picks: 4 Mans first captain one; 6 Mans first captain one, second captain two; whoever is left goes to the side that is short. Other captains take the highest MMR, a club mate counts 40 more. No luck involved, so the window can show the picks and the main process can check them. The player's side is always home and blue.

**Result.** Best of 3 through the engine. Expected score from the average MMR of both teams with the usual 400 scale, K 40. The player's first five rounds in a mode use K 110, once in a career. Everybody on a team gets the same change, at least 1. Never below 100.

**The others.** On every day without a tournament 40 rounds of 2 Mans, 24 of 4 Mans and 20 of 6 Mans among the players of the region. Winner from the average strength with `1 / (1 + 10 ^ (-d / 11))`. This curve was fitted to 400 simulated best of 3 per mode with the real engine: 4 points more win about 68 %, 8 about 85 %, 12 about 94 %.

**Ranks.** C, B from 950, A from 1100, S from 1250. **Reward** 40 XP for a win, 20 for a loss, half if no game was played by the player. `rl.zoff` +0.25 with the other captain, that is +1 on the scale of 100, it fades by 10 % a week like the rest of `zoff`.

**Month.** On the 1st: the first three of each mode get 2000, 1000 and 500 (`geldMal`) if it is the player and they have at least ten rounds in that mode. One message with the three places. Then everybody moves a quarter of the way to 1000, wins and losses start at zero.

**Leaving.** Before the teams stand nothing is stored, so nothing happens. After that 30 MMR less, one loss more, the fixture is removed and the evening is over. The Hub's own forfeit button does the same.

## Half a year in three careers

`node quelle/simulation.cjs`, real players of South America with their real strength, eight runs, nine rounds of each mode a month, all simulated:

| Strength | MMR after week 1 | Place in 6 Mans after month 1 / 2 / 3 / 6 |
|---|---|---|
| 90 | 1111 | 22 / 13 / 12 / 10 |
| 78 | 1042 | 35 / 30 / 25 / 27 |
| 66 | 1000 | 70 / 82 / 82 / 76 |

S has 7 people, A 23, B 54, C 43 at the end of a month. The first ten have strengths from 72 to 90, most of them above 80.

One day of the others takes about 1.4 ms, the four months of history on the first visit about 0.15 s.

Money: 6,000 a month at most, if somebody wins all three. The player's wage in the test career is 38,100. XP: nine rounds a week over 44 free weeks with half of them won are about 11,900 XP, at strength 90 a bit less than two points in a year. Three scrims a week with the focus on oneself bring up to 900 XP a week.

## Screens

`mans.html`, pictures `bilder/<language>-*.png`.

- **Left:** three cards with rank, MMR, curve of the last 16 rounds, place. Below them the calendar of five weeks: green open, red closed, grey a scrim or showmatch, plus the dots of the three evenings.
- **Middle:** start, queue, picking, teams with the chance to win, result, closed, new month.
- **Right:** ranking of the chosen mode, arrows compared with yesterday, the player's own line fixed at the bottom if they are further down than 12.
- The queue fills with short pauses. With `prefers-reduced-motion` everything is there at once.
- "2 Mans", "4 Mans" and "6 Mans" stay as they are in every language.

## Languages

The draft runs in `de`, `en`, `es`, `pt`, `fr` and `ar`. All texts are in `texte.json` in the form of `addon/sprachen.json`: the key is the English text.

- **Same in every language:** Mans, 2 Mans, 4 Mans, 6 Mans, MMR, XP, MVP, the rank letters, names of players, clubs and tournaments.
- **Form of address:** like the texts that exist: du, tú, você, vous, masculine singular in Arabic.
- **No plurals in sentences with numbers.** "Rounds left today: {n}" instead of "{n} rounds left". Arabic has a form for two, and the add-on has no plural rules. Two exceptions are fixed sentences ("Pick two players.").
- **Right to left:** checked with the Hub's real page in Arabic. The Hub keeps its own layout and turns only the texts, our Ultimate tab turns completely. The Mans do the same as our tab, with logical properties only. The blue team is on the right. A score like `2:0` would keep its order there and then stand next to the wrong team, so in the big result both numbers are elements of their own. Lists ("2:1 against …", won to lost), MMR changes and money stay left to right, as on the pages that exist.
- **Isolate everything that is not Arabic:** "6 Mans", names, clubs, "40 XP", "+1". Without `<bdi dir="ltr">` or the isolate characters U+2066 and U+2069 the draft showed "Mans 6" and ".1+". The Arabic texts in `texte.json` contain these characters, do not strip them.
- **Head of the tab:** with the fourth tab the season bar has less room in Arabic. The tabs need 8 px padding and the status 236 px there, otherwise the names of the tournaments overlap.
- **Dates, months, weekdays, percent, money:** `Intl` with `ort()` from `bausteine.js`. Weekdays are short, in Arabic only one letter because the cells are 48 px wide. Months start with a capital letter where they stand alone.
- **Length:** French and Portuguese are up to 60 % longer than English. Buttons grow with the text, headings may take two lines.

## How it attaches

| Where | What |
|---|---|
| `addon/mans.js` (new) | all rules, pure, used by the main process and the window |
| `addon/mans-ablauf.js` (new) | day, month, fixture, result, leaving. Called from `ultimate.js` like `partner-ablauf.js` |
| `addon/regeln.js` | `abende()` counts the Mans evenings |
| `addon/ultimate.js` | `nachholen`, `clubWechsel`, `ohneSpuren`, `unsere`, `specFor`, four actions |
| `addon/mans-fenster.js`, `addon/mans.css` (new) | the page, called by `ultimate-fenster.js` as a fourth tab |
| `addon/ultimate-fenster.js` | tab, `compOf` and `gezeigt` for our fixtures, calendar of the scrims shows evenings with Mans |

**Fixtures.** `rlhu: 'm12'` instead of a number, so `eintrag()` never finds them in `rl.plan`. Every place that decides with `e.art === 'scrim' ? … : …` would otherwise treat a round as a showmatch. Played ones disappear with the next "Advance" like all fixtures of ours.

**Without the add-on** an open round stays a friendly of the Hub and can be played or simulated there.

## Options that were considered

- **Rounds as entries in `rl.plan`:** less new code, but 20 places treat everything that is no scrim as a showmatch. Not taken.
- **MMR of the others calculated from their strength:** nothing to store, but the ranking would never move by itself and a surprise would be impossible. Not taken.
- **No limit of evenings:** Mans would then be free XP on top of everything. Not taken.
- **Storing the lobby:** not needed, it can be calculated again at any time.

## Open question for the builder

The game and the overlay show club names. `scorebug.specFor` gives `left` and `right` with an `abbrev`, the add-on already changes the header there. Try `BLUE` and `ORANGE` (translated) without logos. If the match card or the plugin still shows the clubs, keep the clubs everywhere rather than mixing both.

## How it is tested

Rules with `node --test`, the flow with the copied engine of the tests, one run over a whole season with the real engine in the local harness, then one round of each size in the real game before the release.
