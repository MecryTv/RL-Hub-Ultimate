# Wiki

As of 2026-12-13, task W-0010. Status: draft 1 was taken as the base and rebuilt on the user's wish with the structure of a large esports wiki. Approved by the user on 2026-12-13 ("Ja, passt so").

Legend: **[user]** means the user decided this. **[proposal]** was added by Claude and is approved with this document.

## What this is about

The user wants an esports wiki inside the Hub. The wiki describes the world of their own career: players, clubs, tournaments, matches, transfers. It is generated, nobody writes it.

## What the Hub already has

Checked in 0.2.0-beta.38 with a copy of the save.

| | Finding | Consequence |
|---|---|---|
| Data in the window | `S.career` has `players`, `teams`, `fixtures` with the lines of every player, `events`, `regionEvents`, `ranking`, `duels`, `news` | no new channel to the main process |
| Older seasons | `S.career.seasonHistory` has only number, start and end. `window.hub.getSeasonHistory(n)` gives the whole season, about 1 MB. `profil.js` already uses it with a cache | read once per season, keep in memory |
| Archive of a season | `teams`, `players` (with club and statistics of that season), `fixtures`, `events`, `regionEvents`, `ranking`, `table` | former clubs and rosters come from here |
| Tournaments with 3v3 | always 16 clubs, two groups of 8, two wins or two defeats decide, then 2 + 2 matches, quarterfinals, semifinals, final. 29 slots with fixed ids | one layout for all trees |
| 1v1 and 2v2 | sides have ids from 90000 on, the finals only have semifinals and final | a side is shown as its players, the tree has a short form |
| `regionEvents` | groups, tree and `standings`, no fixtures. Contains the last season as well | no scores, sort out by date |
| Nations | also ids from 90000 on, in `intl.nations`, matches with `wcId` | must not be mixed up with sides of 1v1 and 2v2 |
| `signedDate` | only for players who changed clubs in the running season, 11 real transfers in the test career | older transfers are shown with the season |

## Goals

1. Structure of a large esports wiki: navigation and contents on the left, tabs above the article, fact box on the right, coloured places, participant cards, groups, tree with lines, link boxes and categories at the end. [user]
2. Everything comes from the save. [proposal, named to the user twice]
3. Page "Wiki" in the Ultimate tab, in the Hub's six languages. [user]
4. Every name is a link, there is a search and a way back. [proposal]
5. Mans and league appear in it when they exist. [proposal]

## What it will not be

- No content, name, logo or picture of an existing wiki, no request to the internet.
- Nothing is written into the save or on the disk.
- No editing, no comments, no charts.
- No scrims and showmatches.

## What must never happen

- A wrong fact. What the save does not know is left out, never guessed: no line-ups for tournaments without stored matches, no date for old transfers.
- A name from the save is interpreted as HTML.
- The window stutters while a match is running or while the Hub draws again.
- The wiki keeps the Hub from working when the archive cannot be read. It then shows the running season.

## Approaches

| | Approach | |
|---|---|---|
| A | Collect everything in the window from `S.career` and the archive | **chosen**: the data is already there, nothing to store, nothing to migrate |
| B | Collect in the main process and send pages | a second copy of 4 MB and a new channel, for nothing the window cannot do |
| C | Keep an own history in `state.rlhu` | would know more about transfers, but makes the save bigger and only starts on the day of installation |

## Parts

- **`addon/wiki.js`**: pure functions, no DOM. `sammle(career, archiv)` builds an index: clubs, players, tournaments, matches, all by id, plus derived lists (stations, placements, transfers, records). Runs in the tests with Node.
- **`addon/wiki-fenster.js`**: the pages, built with `h()`.
- **`addon/wiki.css`**: after `quelle/wiki.css`.

The index is built when the page is opened and again when `currentDate`, the number of played fixtures or the club of a player has changed. Archived seasons never change and are only collected once.

**Ids.** Tournaments of the own region and the world use their id. Those of other regions get `r<id>`. Ids of different seasons do not overlap in the test career, the index still uses the season as part of the key.

**Sides.** Below 90000 a club. From 90000 on: a nation if the fixture has a `wcId`, otherwise the players of the side.

## Pages

| Page | Tabs | Sections |
|---|---|---|
| Player | Overview, Results, Matches, Statistics | Achievements (ten best by tier and place, in the order of their date), Statistics, Latest matches, Head to head, Titles |
| Club | the same | Active players, Former players, Transfers, Achievements, Latest matches, clubs of the region |
| Tournament | Overview, Matches, Statistics | Format, Prize money, Participants, Group stage, Playoffs, Statistics, tournaments of the season |
| Match | – | score, single games, statistics of both clubs, Head to head |
| Lists | filter by region | tournaments per season, clubs as cards per region, players, matches, transfers, world ranking |

Empty sections are left out, also from the contents. Lists show 60 rows, "Show more" adds 120.

**Tier.** S: Major and Worlds. A: Open, Last Chance Qualifier, finals in 1v1 and 2v2. B: opens in 1v1 and 2v2.

**Places.** With 16 clubs whoever goes out in the same round shares the place: 3–4, 5–6, 7–8, 9–12, 13–16. This fits the points and the money of all 14 tournaments with prize money in the test career.

**Tree.** The winner of an upper match meets the winner of a quarterfinal in the semifinal. Which half is which is read from the result, because the Hub crosses them. The lines are borders in the grid, positioned with logical properties, so that they turn in Arabic. Pointing at a club marks all its matches. The button of a match opens its games, a second click, a click beside it or Escape closes it.

**Prize money of a player** is the money of the clubs he played for in that tournament. It is labelled like that, because the Hub does not know a player's share.

**Search.** Ignores case and accents. Names that start with the text come first, then the strongest. Enter opens the first, Escape closes.

## Languages

`texte.json`, 132 keys. Tournament names and titles stay English. Countries through `Intl.DisplayNames`, England, Scotland and Wales have their own texts. No plurals in sentences with numbers. Scores between two clubs are two elements that follow the direction. The arrow of a transfer is mirrored in Arabic.

## Screens

`wiki.html`, pictures `bilder/<language>-*.png`. The draft was checked by a script: 1,489 pages opened, 38,296 links, none broken, no text below 12 px or 4.5 contrast in six languages, dark and light.
