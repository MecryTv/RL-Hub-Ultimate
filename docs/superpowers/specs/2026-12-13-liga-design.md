# Ultimate League

As of 2026-12-13, task W-0009. Status: draft 1 chosen by the user and extended on their wish (worldwide, draws, tournament tree). Approved by the user on 2026-12-13 ("Ja, weiter zum Wiki").

**Changed on 2026-12-14 [user]:** the league runs twice a year, and its matches stand in the hub's calendar. What differs from the text below:

- A season of the hub goes from October to September. The first league (`teil: 'fall'`) ends before Christmas, the second one (`'spring'`) begins on 2 January and ends in March. Each has its own draws, tree, promotion, relegation and titles (`ULTIMATE LEAGUE SPRING 2028 CHAMPION`). On 1 January, or with the new season of the hub, the next one takes over.
- 7 matchdays instead of 14, everybody plays everybody once. With the knockout that is 11 match days per league and 22 a year, before there were 18. Two leagues with 18 each would be too many next to the RLCS.
- Matchdays on Wednesdays, the knockout on Wednesdays and Saturdays. Spring counts forward from January, autumn backward from the last free Saturday before 20 December. After a World Cup in October the season begins later, then a few matchdays are on Saturdays.
- A rest of less than 16 clubs shares with the last division instead of joining it. Today that is 32, 32, 32, 32, 22 and 22, so no group has more than eight clubs.
- The hub's calendar only knows a match on the day itself. Until then the window adds the known opponents while the calendar is drawn, and marks every day of the league. Nothing of that is stored. The same goes for the card "Advance" on the start page.
- All our dates come to these calendars from one place, `unsereTage` in `ultimate-fenster.js`: league, accepted and played scrims and showmatches, Mans (2, 4 or 6, with their results, for 15 days), bootcamps and the days of a sponsor job. Our real fixtures are left out while a calendar is drawn, so a crest stands there once and stays after the hub has cleared the match away. Mans have no crest, the club of the other captain says nothing about them.
- Nobody starts the league (`vonSelbst`). It is there as soon as a career is open in which the player has a club, whatever page is shown (the window asks for our data by itself, `vonSelbst` in `ultimate-fenster.js`), and a message says which division it is. A career that comes in the middle of a league joins it with everything played so far. After the final, the page says when the next league begins.
- Saves from 0.4.0 with the one league of before keep their titles, dates and money. Their running league ends, they join the one of today.

Legend: **[user]** means the user decided this. **[proposal]** was added by Claude and is approved with this document.

## What this is about

The user wants a new league system with titles. It should be open for the whole world, it should be drawn who plays in which group, and there should be a bracket like in a tournament.

## What the Hub already has

Checked in 0.2.0-beta.38, partly with the real engine.

| | Finding | Consequence |
|---|---|---|
| League | none, only tournaments on weekends | nothing is doubled |
| Fixture with `kickoff: true` and `lineups` | a match of my club against a club of another region is found by `nextUserSeries`, `advance` stops with `matchday`, the result has goals, assists, saves and shots per player and an `mvpId` | league matches of the player are friendlies of the Hub, like scrims |
| `ranking`, `splitRanking`, `computeTable` | not changed by such a fixture | the RLCS is not touched |
| `events`, `duels`, `intl` | all dates of a season are known from its first day | the league calendar can be calculated once |
| Titles | `zusatzTitel` in `karriere.js` already adds titles the Hub does not know, `titel.js` brings them into the game with a free text | league titles take the same way |
| `R.bonus` | is 0 for friendlies | needs an exception for league matches |

## Goals

1. One league for all clubs of the world, page "League" in the Ultimate tab, look of draft 1. [user]
2. Groups and tree are drawn, the draw can be watched. [user]
3. A tournament tree with round of 16, quarterfinals, semifinals and final. [user]
4. Titles for Rocket League. [user]
5. Five divisions with promotion and relegation. [proposal]
6. No influence on the RLCS except through XP and team chemistry. [proposal]
7. Everything in the Hub's six languages. [user]

## What it will not be

- No league points for the RLCS, no change of rankings, form, morale or followers.
- No transfers, budgets or prize money for clubs because of the league.
- No play of other clubs' matches by the Hub's engine, they are calculated.
- No league for national teams, 1v1 or 2v2.

## What must never happen

- A league match on a day with a tournament, or two matches of the player on one day.
- A match, a prize or a title booked twice.
- A second look at a draw gives another result.
- The Hub cannot start the next season because of us.
- Clubs get lost or doubled between divisions when the Hub adds or removes clubs.

## Rules

All numbers are in `quelle/regeln.js` and `quelle/termine.cjs`. Draft and simulation run on these files.

**Divisions.** All clubs with a region and at least three players, sorted by `R.staerke` (rating and form). 32 per division, a rest below 16 joins the last one. Today that is 32, 32, 32, 32 and 44. This sorting is only used in the first season, later by clubs that are new.

**First draw.** Four groups. Pots of four by strength, every group gets one club of every pot. Order and result come from one seeded generator.

**Group stage.** Eight clubs, everybody twice, 14 matchdays, best of 5. 3:0 and 3:1 give 3 points, 3:2 gives 2 and 1. Order: points, games won minus lost, goals, id. A group with more than eight clubs plays one round only.

**Second draw.** Places 1 to 4 of every group. Winners get a fourth, seconds a third, never from the same group. Every quarter of the tree has one winner and one second.

**Tree.** Best of 5, final best of 7, one match per round.

**Dates.** From the tournaments of the season (`termine()`): free is a Wednesday that is not within two days before and one day after any tournament, and not between 20 December and 2 January. 14 of them are spread evenly between the first Open and the second draw. The final is the last free Saturday at least eight days before the Worlds, semifinals, quarterfinals and round of 16 on free Wednesdays before that. First draw three days before the first Open. Checked with both seasons of the test career: 32 possible Wednesdays, 18 match days in the right order, none on a tournament day.

**Strength of others.** Single game `1 / (1 + 10 ^ (-d / 17))`, plus up to 5 points of luck per series. Goals of a player per game `0.54 + (strength - 56) * 0.042`, 1.25 times that in a won game and 0.8 times in a lost one. Both fitted to 2,300 games of the real engine (4 points more win 65 % of the games, 8 74 %, 12 81 %, 16 95 %).

**My match.** Through the engine. Chemistry and knowledge count (`R.bonus`), the bonus of the bootcamp does not, it belongs to the RLCS.

**Titles.**

| Key | Text in the game | Counts |
|---|---|---|
| `meister`, `finalist` | `ULTIMATE LEAGUE {year} CHAMPION`, `FINALIST` | final |
| `mvp` | `MVP` | most matches as best player |
| `tore`, `vorlagen`, `paraden` | `TOP SCORER`, `PLAYMAKER`, `GOLDEN GLOVE` | group stage of the division |
| `ungeschlagen` | `UNBEATEN` | all matchdays of the group won |

Below division 1 the text starts with `DIVISION {n} {year}`. The year is the year of the final. Ties go to the player with fewer games, then the lower id.

**Rewards.** Title 15,000, lost final 8,000, single title 2,000, times 1, 0.5, 0.3, 0.2, 0.1 by division and `geldMal`. Per match 100 XP for a win and 50 for a loss, half if simulated. Team chemistry +4.

**Up and down.** The four semifinalists go up, the last of every group goes down. The last division has no relegation.

## Numbers

`node quelle/simulation.cjs`, 4,000 seasons each, real clubs, everything simulated:

| Club | Through the group | Semifinal | Final | Title |
|---|---|---|---|---|
| as it is now (88) | 100 % | 47 % | 20 % | 6 % |
| 4 points stronger | 100 % | 76 % | 45 % | 22 % |
| 8 points weaker | 22 % | below 1 % | 0 % | 0 % |

The top scorer needs about 146 goals in the group stage. A whole season of the world takes about 9 ms.

Money: in division 1 at most 15,000 plus 8,000 for four single titles and 2,000 for "unbeaten" in one season, less than one monthly wage of the test career (38,100). XP: 18 matches bring up to 1,800 XP, at strength 90 a bit more than a quarter of a point.

## Screens

`liga.html`, pictures `bilder/<language>-*.png`.

- **Line above the page:** Overview, Groups, Bracket, Draw. On Groups and Bracket also the division.
- **Overview:** own group with the next matches, the match with both line-ups, the seven titles with the leader and the player.
- **Groups:** all four, places 1 to 4 green, relegation red.
- **Bracket:** eight clubs on each side, the final in the middle, the player's way highlighted. Before the draw it shows who would be in right now.
- **Draw:** one club after the other into groups or tree, the player's club stops a bit longer. "Skip" and "Watch again". With `prefers-reduced-motion` the result is there at once.

**Languages.** Texts in `texte.json`, 89 keys. Titles are always English in the game, the translation stands next to them. No plurals in sentences with numbers. Right to left like the rest of our tab, the tree is mirrored with its lines. Scores between two clubs are single elements that follow the direction, own results in lists stay left to right. Regions as short names in lists, full names in the match.

**Head of the tab.** With five tabs the season bar has little room. Names of tournaments that would touch the one before are left out.

## How it attaches

| Where | What |
|---|---|
| `addon/liga.js` (new) | rules: divisions, draws, schedule, dates, matches of others, tables, titles. Pure |
| `addon/liga-ablauf.js` (new) | season, matchday, result, draw, end. Called from `ultimate.js` like `partner-ablauf.js` |
| `addon/liga-fenster.js`, `addon/liga.css` (new) | page |
| `addon/regeln.js` | `planbar`: reason `league`; `bonus`: counts in league matches |
| `addon/ultimate.js` | catch-up, fixtures, results, change of club, new season |
| `addon/karriere.js` | `zusatzTitel` and the profile also give league titles |
| `addon/ultimate-fenster.js` | tab, `compOf`, calendar of the scrims |

Matchdays and draws are calendar days. `nachholen` plays the matches of others when the day comes. The player's fixture is created on the morning of the matchday, with `rlhu: 'l' + matchday`.

## Options that were considered

- **Only the own region:** smaller and closer to the first draft, but the user wants the whole world.
- **Divisions of eight without groups:** then nothing is drawn. Not taken.
- **Two seasons a year:** 36 matches a year next to the RLCS are too many. Not taken at first, came on 2026-12-14 with shorter groups.
- **Evenings of the week for league matches:** would punish scrims and Mans for a date nobody chose. Not taken.
- **The Hub's engine for all matches:** 88 series a day cost about a second and change form and followers of everybody. Not taken.

## Left to the builder

Exact animation of the draw, wording of the messages, and whether the matches of others on a matchday are shown one after the other after the player's own.
