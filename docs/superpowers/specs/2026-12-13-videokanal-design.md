# Video channel and your own staff

As of 2026-12-13, task W-0005. Status: draft 2 chosen by the user. Read by an independent reviewer against the code of commit 8317329, the findings are worked in. Approved by the user on 2026-12-13 ("Ja, passt so").

Legend: **[user]** means the user decided this. **[proposal]** was added by Claude and is approved with this document.

## What this is about

The user wants people of their own, and more to do around social media so that these people make sense. The best moments of their own matches should be uploaded by their editor.

Running costs were the reason to put this idea aside while the partners were designed. The user has now decided how it should work: a fixed monthly wage plus a share of what each video makes.

## What the Hub already has

Checked in the code of 0.2.0-beta.38. All of it stays untouched.

| | What it is | Why this feature does not double it |
|---|---|---|
| Socials | posts, followers, $45 per 1,000 followers a month. The Hub calls the network "Y" | there are no videos and no streams anywhere in the code |
| `state.staff`, `state.creators` | scouts and content creators with a weekly wage | their wages only count in a manager career (`processWages` asks `!isPlayerCareer`) |
| `COACHES`, agent | one coach with an XP factor, one agent | bought once or paid by a cut, other effects |
| Injuries | `processAbsences` skips the player (`if (p.isUser) continue`) | a physio would only help the two other starters, who are away less than once a year together (chance 0.001 a day and player) |
| Morale | `processMoraleDrift` skips the player as well | a mental coach would do nothing either |
| Per game | `goals, assists, saves, shots, points`, overtime, score, stage | enough for a video. How a goal looked is not stored |

## Goals

1. A channel with videos of the player's own best matches, made by an editor they hire. [user]
2. Four jobs: editor, thumbnail designer, social media manager, analyst. [user]
3. The editor gets a fixed wage and a share of what a video makes. [user] The others get a fixed wage. [proposal]
4. The channel is in "Socials" next to the posts, the staff is in "Agency", as in draft 2. [user]
5. The switch says "Posts" and "Videos". Our texts never say "Y" or "YouTube". [user wanted a better name than Y; the names are a proposal]
6. The team with everybody on the top level costs more than it makes for years, so that the choice stays a choice. [proposal]
7. Every text in the Hub's six languages. [proposal, same rule as before]

## What it will not be

- No streaming. [user]
- No real videos: no clips from a recording program, no cut replays. A video is a picture and numbers. [user]
- No physio and no mental coach, see the table above.
- No page in the tab "Ultimate" (draft 1). [user]
- Player careers only.
- No channel for other players beyond a number in the ranking. No invented quotes from real players. Comments come from invented viewers.
- No real names for the staff. All twelve names were searched on the web on 2026-12-13 without a hit.

## What must never happen

- A save is lost or can no longer be opened without the add-on.
- A wage or the income of a video is booked twice, for example after loading a save again.
- The balance goes below zero because of a wage.
- The channel grows without a limit. In the first version of the numbers the top team made over $700,000 a year from the third year on.
- An error in this feature stops scrims, showmatches, partners, the Hub's own pages "Socials" and "Agency", or the start of a season.

## Rules

All numbers are in one place in the code. [proposal, unless marked]

### The staff

Four jobs with three people each. Level 1 is always there, level 2 from 25,000 followers, level 3 from 150,000. Whoever is already hired stays if the followers drop.

| Job | Level 1 | Level 2 | Level 3 |
|---|---|---|---|
| `cutter` editor | Juna Fewick, $600, 10 %, 3 days, views x0.8 | Milo Tarnbeck, $2,000, 15 %, 2 days, x1 | Sanne Overquist, $4,500, 20 %, 1 day, x1.3 |
| `thumb` thumbnail designer | Pip Larkwell, $300, views x1.1 | Yara Zindel, $1,200, x1.25 | Ossian Plumb, $2,500, x1.45 |
| `social` social media manager | Nele Brockfink, $700, views +5 %, followers +0.2 % a month | Dario Velmonte, $2,500, +15 %, +0.4 % | Imke Sunderhall, $5,000, +25 %, +0.7 % |
| `analyst` analyst | Theo Grablow, $700, one opponent | Keira Moorfin, $2,500, two | Anselm Rooktree, $5,000, three |

- Level 1 asks for less while the player is unknown: `wage x clamp(sqrt(followers / 100000), 0.25, 1)`, rounded to $50. With 1,400 followers: 150, 100, 200, 200. The wage is worked out again on every payday.
- In careers without the real economy wages and video money are multiplied by 30, like showmatches.
- **Hiring** costs the rest of the running month, but at least half a month: `wage x max(0.5, days left including today / days of the month)`, rounded up to $10. Without enough money it is not possible. So nobody can be hired for free on the 2nd, or for a few dollars on the 31st just for one upload.
- **Payday** is the 1st of the month. It comes after the Hub has booked the player's own wage and the payout of the network. Checked with the real engine: both are in the wallet when `advance` returns. In the jump to the preseason it is the other way round, the Hub books them a day later. So there is no payday inside the jump, it follows on the next day.
- **Not enough money:** the whole team takes a break, nothing is booked, the player gets one message and "Advance" stops. Every day the balance is checked again, and as soon as it covers one month, it is paid and everybody continues. During a break nothing new is edited, promoted or prepared, and nobody can be hired. Letting people go is possible, and if the rest is affordable or nobody is left, the break is over. Videos that are online keep running.
- **Letting go** works at any time and costs nothing more. With the editor the unfinished videos are gone. Changing to another person means paying the rest of the month for the new one.

### From a match to a video

- Material: every RLCS tournament (3v3), every 1v1 and 2v2 tournament, and every showmatch in which the player has a line in at least one game. Scrims are private, the World Cup is left out because the Hub shows it on its own page.
- A tournament becomes material when its `stage` is `done`, a showmatch when its result is booked. Each one once.
- **One showmatch video in 30 days.** The player can play about 40 showmatches a year, and with a video from each one the top team would make over $700,000 in the fifth year. So after a showmatch video the next 30 days bring none, and the page says from when on there is one again. Tournaments are never limited.
- The best game of it is used. Points, at most 100: `20 + 10 x goals x mode + 6 x assists + 4 x saves + 10 for overtime + 5 for a win + 15 in a final or 8 in a semifinal`. Mode is 1 in 3v3, 0.6 in 2v2 and 0.35 in 1v1, because goals come more easily there. From the user's career: 5 goals, 1 assist, 1 save against PWR give 85, 5 goals and 3 saves in the semifinal against FURIA give 95.
- The editor works on one video at a time and goes on with the next one while a picture is still being chosen. At most three are waiting, after that the weakest of the waiting ones is dropped. If several pictures have to be chosen, the page shows the oldest first and says how many are left.
- The numbers depend on who is hired when the video goes online.
- On hiring the first editor the last tournament of the past 30 days is used right away, so the page does not start empty.

**The picture.** With a designer there are three to choose from, for three days. "Advance" stops once when they are ready, and "Socials" gets the Hub's red dot. Without an answer the honest one is taken on the fourth day. Days the Hub skips at the end of the season do not count, the picture of the last tournament can still be chosen in the preseason. Without a designer the video goes online right away with the honest picture.

| Key | Views | Subscribers per view | Also |
|---|---|---|---|
| `reiss` sensational | x1.3 | x0.6 | |
| `ehrlich` honest | x1 | x1.4 | |
| `rival` with the rival | x1.15 | x1 | rivalry +5 (1.25 points, like a reply in the hype) |

`rival` is only offered if there is a rival. Their name is stored with the video, so an old title never changes. The title names the strongest number of the game: goals from 2, otherwise saves from 3, otherwise assists from 2, otherwise only the opponent.

**The numbers of a video**, fixed when it goes online:

```
reach  = 47 x sqrt(followers) + 40 x sqrt(subscribers)
views  = reach x (0.5 + points / 80) x editor x designer x picture x (1 + promotion) x luck
subscribers = views x 5 % x picture / (1 + subscribers / 150,000)
followers   = views x 2 %, at most 2 % of the followers plus 300
money       = views x $0.04, minus the editor's share
```

- Luck is between 0.75 and 1.25. 6 % of the videos go viral, 2.5 times as many views. Both from a fixed seed, so loading the save again changes nothing. The page shows the expected views without luck as "about".
- Square roots on both sides of the reach are what keeps the channel from growing without a limit. The pay of the partners works the same way.
- The numbers arrive over seven days: 38, 20, 13, 10, 8, 6, 5 %. The first day counts when the video goes online.

### The social media manager

- Acts at the end of a day, when the player clicks "Advance" and before the date changes. So the player always comes first, with posts and with hype.
- Promotes every video, see `promotion` above, with one post on the day it goes online, if nothing has been posted that day.
- Brings followers every Monday: a quarter of the monthly share.
- Writes one post a week on Wednesday, unless the player has already posted that day. The Hub takes followers away for a second post on one day (`chargeForSpam`), so the manager never writes one. On days the Hub skips nothing is posted.
- Before a showmatch they take over hype actions, one a day and only if the player has not done one that day: level 1 the announcement, level 2 also the clip, level 3 also the reply. The stream stays with the player.
- Tone, changed at any time. `respekt`: opponents accept showmatches more often, +5. `frech`: every week +2 rivalry (0.5 points) with the strongest rival, within the existing limit for posts. The text of these posts contains no handle, otherwise the rules for posts would count it a second time.

### The analyst

- Prepares the team for one, two or three clubs of the group of the next tournament (`R.gruppe`). At first the strongest ones are set, the player can change them until the day before the tournament. With a new group the strongest ones are set again. Whoever is hired after the first day of a tournament starts with the next one. With a lower level only the first ones of the list count.
- In this tournament the player's club gets +1 strength against them, in the group and later. It comes on top of the limit of +3 from scrims. Together with the extra strength of a bootcamp it is still only one step, so +4 at most. Measured for the bootcamp in 2,000 simulated best of 5 each, +3 against +4: Gentle Mates 59 / 67 %, Team Vitality 50 / 56 %, FURIA 81 / 85 %.
- If the club is not in the field or the group is not drawn yet, the page says so.
- Why not knowledge, as the scrims have it: with chemistry from 85 the team already has +3, and knowledge does not add anything above that.

### Subscribers and the ranking

- "Most subscribers" shows seven places around the player. The others have 35 % of their followers in the Hub as subscribers, so the list moves with their careers. Today: zen 284,000, Vatira 206,000. It contains the 14 players with the most followers, and the player.
- Below the last one the player has no number.

### Special cases

- **Change of club:** the staff belongs to the player and stays. The analyst starts again with the group of the new club.
- **New season:** the last tournament is turned into material before the Hub clears its matches. The payday of a month the Hub jumps into comes on the day after. Dates of videos that are not online yet move by the days the Hub skips.
- **No club:** the Hub does not let days pass, so everything waits.
- **Simulated matches** count the same. Their games have the same lines, checked with the real engine.
- **Add-on removed:** money, followers and posts stay. After more than 31 missing days the running videos are finished without booking, waiting ones are dropped, and no wages are paid for that time. After a shorter gap everything is caught up, wages too.
- **First start after the update:** the data is added to the existing `state.rlhu`. Earlier tournaments do not become videos, apart from the one for the first editor.

## Five years in three careers

Median of 300 runs with the rules above: the nine tournaments of the user's first season with their real numbers, plus eight showmatches a year, at most twelve become a video. Own followers without this feature grow by 13,000 a month, as they did lately.

| User's career, whole team on | Wages a year | Video money, year 1 / 3 / 5 | New followers, year 1 | Subscribers after 1 / 3 / 5 years |
|---|---|---|---|---|
| Level 1 | $27,600 | $36,000 / 55,000 / 70,000 | 30,000 | 44,000 / 134,000 / 219,000 |
| Level 2 | $98,400 | $54,000 / 88,000 / 112,000 | 53,000 | 66,000 / 195,000 / 312,000 |
| Level 3 | $204,000 | $88,000 / 151,000 / 204,000 | 94,000 | 104,000 / 294,000 / 464,000 |

Everything else the player earns is $746,000 a year, partners add about $122,000. So level 3 costs about 13 % of the income in the first year after its own income, and pays for itself after about five years.

With twelve showmatch videos a year, the most there can be, level 3 makes $110,000 in the first and $251,000 in the fifth year.

A young career with 2,000 followers and four people on level 1: $7,800 wages and $4,800 video money in the first year.

The simulation is `quelle/jahre.cjs`, not a run of the finished code. The builder repeats it with the real rules, see the plan.

## Screens

The drafts are the reference for look and content: `.superpowers/mitarbeiter/kanal.html` (draft 2 opens first) and the pictures `bilder/2-*.png`. Local only, they contain the Hub's images. The class names `ka-…` in `quelle/kanal.css` and the parts in `quelle/kanal.js` and `quelle/b.js` can be taken over.

- **Socials:** a switch "Posts / Videos" at the top right of the Hub's panel. "Posts" is the Hub's page, unchanged.
- **Videos:** the player's banner, picture and name, subscribers, videos and views. Below that what is going on right now, and up to four earlier videos. On the right "Most subscribers", and the comments or a short list of the staff, with a button to the staff.
- **States of the main area:** no video yet, being edited, choose a picture, running with a bar per day, viral, nothing new with the date of the next chance, break.
- **Agency:** a sixth tile "Your team" with the four jobs and the wages. The Hub's bottom row then has three tiles.
- **Your team:** opened by the tile. Four columns with three people each, what the job does, and its setting: the tone, the opponents. On top the wages, the video money of this month, the next payday and the last event.
- **Pictures** are drawn from the player's own picture, club logos and the Hub's arena images that the page already has. No photos of other players. The add-on ships none of it. Without an arena image there is a plain background.
- Both pages follow the theme, light and dark, small windows and right-to-left text.

## How it attaches

Tried out on 2026-12-13 in the Hub's real page in a headless browser, with the add-on as of commit 8317329, and with the real engine and a copy of a real save. Not yet in a running Hub.

- **Own pages:** `tabInnerHtml` is wrapped, as the tab "Ultimate" already does. For `socials` and `agency` it returns an own container while our page is open. It survives a redraw by the Hub. A click on a tab of the Hub goes back to the Hub's page.
- **The switch** is appended to `.fifa-main .panel-head` after `render`. The whole panel is clickable in the Hub, so the switch has to stop the click.
- **The tile:** `agencyHtml` is wrapped and gets one more `fifaPanelHtml` with the class `agency-panel`. The grid needs one rule: `.agency-page:has(> .panel:nth-child(6)) > .panel:nth-child(n + 4) { grid-column: span 2; }`. Checked at 1920, 1366 and 1080 wide. Below the Hub's own limit it becomes one column by itself.
- **Passing days:** the existing catch-up (`nachholen` in `ultimate.js`) handles every day by date, `startNextSeason` handles the jump. This feature hooks in next to the partners.
- **Results:** `state.events` and `state.duels.events` with `stage === 'done'`, `state.fixtures` with `eventId` or `duelId`. An RLCS tournament is `done` on its last day, the catch-up sees it the day after. Showmatches are handed over where their reward is booked (`werten`), because their fixture is removed the next day.
- **Money and followers:** `state.wallet.balance` and `player.followers`, as for showmatches.
- **Posts:** `alt.postTweet(state, text)`.
- **Strength:** `R.bonus`, which already feeds `boostFor` and `talkBoostFor`.
- **Actions:** `setDayNote` with the day `rlhu`, like the existing ones.
- **The red dot** on "Socials": the Hub's class `nav-badge dot` in the tab button, added after `render`.

Partners have moved into the Hub's window "Sponsors" in the agency while this was written. That does not collide, this feature only adds a tile.

## Options that were considered

**Where it goes.** 1. One page in the tab "Ultimate" with everything at a glance. 2. The channel in "Socials", the staff in "Agency" (chosen by the user): looks like a real video page, has room for a ranking, and the tab "Ultimate" does not get a fourth page. Downside: one change of tab to get to the staff.

**How the editor is paid.** Only a share: the best editor would almost always be right. Per video: no running costs, but no decision either. Wage plus share (chosen by the user): in months without a tournament the wage runs on.

**What the analyst brings.** Knowledge about the group would do nothing above chemistry 85. A step above the limit works for everybody, and choosing the opponent is a decision before every tournament.

**Real videos.** Playing the clips of a recording program one after another would be possible, cutting replays would need the game to play them again. The user decided against both.

## Files

- `addon/leute.js`: the twelve people, data only.
- `addon/kanal.js`: all rules of the channel and the staff, pure functions, used by the main process and the window.
- `addon/kanal-ablauf.js` (main process): material, editing, uploading, booking, wages, posts.
- `addon/kanal-fenster.js` and `addon/kanal.css`: switch, channel, tile, staff page.
- Changed: `regeln.js` (analyst, tone), `ultimate.js` (hooks, migration), `main.js`, `sprachen.json`.

## How it is tested

- Unit tests for every rule and for the daily work with the small fake engine, in the repo.
- Locally with the real engine and a copy of the save: two seasons with the whole team. After each month the wallet must match the Hub's own bookings, the partners, the wages and the video money to the dollar.
- The pages in a headless browser with the Hub's real style in six languages, light and dark, four window sizes.
- With the user in the real game before the release: hire an editor after a tournament, choose a picture, look at the next payday.

## Left to the builder

Wording in the other five languages, the sentences of the weekly posts and the comments (at least eight each, so that they do not repeat at once), exact animation, and how the zoom of the tab "Ultimate" is shared with the two new pages.
