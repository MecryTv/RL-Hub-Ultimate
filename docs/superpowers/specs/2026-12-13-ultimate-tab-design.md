# Ultimate tab: scrims and showmatches (0.2.0)

As of 2026-12-13, task W-0002. Status: drafts chosen by the user. Read by an independent reviewer, whose twelve questions are answered below. Approved by the user on 2026-12-13.

Legend: **[user]** means the user decided this. **[proposal]** was added by Claude and approved with this document.

## What this is about

RLCS tournaments only fill a few days of the career. After the Birmingham Major there are 32 days without a single match until Open 4. Pros use that time for scrims against other clubs and for showmatches in front of an audience. The Hub has neither.

A new tab "Ultimate" next to "Setup" adds both, each with its own page. The player plans, the opponent answers, the date appears in the calendar, and on the day it is played like any other match.

## Goals

1. A tab "Ultimate" next to "Setup" with the two pages "Scrims" and "Showmatches". [user]
2. Scrims: the club plays other clubs while there are no league matches. [user]
3. Showmatches by Feer, 1v1 or 2v2, with your rival on display. They bring reach on social media and more. [user]
4. Both have to be planned. The opponent can decline. Once accepted, the date is in the calendar like a normal match and gets the same "Play match" and "Sim match" buttons. [user]
5. Neither can be planned for or played on RLCS tournament days. The weeks between two Opens stay free. [user]
6. Scrims look like draft A (weekly plan). Showmatches offer draft A (planner) and draft B (poster), the player switches between them. [user]
7. Every text exists in the Hub's six languages. [proposal, same rule as 0.1.0]

## What it will not be

- No opponent book page (scrim draft B). [user]
- Player careers only. In a manager career the tab does not appear. [proposal]
- No ranked modes, no new league, no 2, 4 or 6 mans. Those are separate ideas.
- No result that counts for RLCS: no ranking points, trust, objectives, season statistics, national team statistics or form.
- No invented quotes from real players. Reasons for declining are short neutral notes such as "prepares for Open 4".

## What must never happen

- A save is lost or can no longer be opened without the add-on.
- The calendar gets stuck on a match that cannot be played.
- An RLCS match is blocked, moved or counted differently because of this feature.
- Code, images or logos from the Hub end up in the public repo. The drafts contain both and stay local.
- An error in this feature stops the rest of the add-on or the Hub.

So far the add-on changed nothing in the save except the chosen title. **This feature writes to the save.** Before its first write, and again before the first write under each new Hub version, it stores one full copy of the career in `backups/` inside the installation folder. [proposal]

## Rules

All numbers here are starting values in one place in the code, so they can be tuned later. [proposal]

### Free days and evenings

- A day is locked if an RLCS tournament runs on it: every entry in `state.events`, the 1v1/2v2 Opens of your region and the 1v1/2v2 finals, and the nations' World Cup. First and last day included. While today is locked, the planning panels show a lock with the next free date: no new requests and no accepting of another day. Hype actions and cancelling still work.
- Every week (Monday to Sunday) has three evenings. A scrim costs one, a showmatch two. Waiting and accepted dates count, declined ones do not.
- Planning covers the five weeks shown in the calendar, starting with the current week, but not beyond the last day of the season's last tournament. The earliest day is two days from now, because the answer takes one day. One entry per day.
- Days on which you are away (the Hub's `absence`) cannot be planned.
- You need a club. The Hub does not let days pass without one anyway.

### Asking and answering

States: `waiting`, `accepted`, `declined`, `played`, `cancelled`.

- The answer comes when the next day starts and is rolled from a fixed seed (career start, entry id, date). Loading the save again does not change it.
- A declined request has a reason. In 60 % of the cases it also has another day: the first free one within the seven days after the requested day. One click accepts it immediately. The offer stays open until the day before.
- Each answer and each result creates one message in the Hub's inbox. The automatic "Advance" stops when an answer arrives, so no offer is missed.
- A waiting request can be withdrawn for free.
- An accepted entry can be cancelled until the day before. A scrim costs 10 % chance with that club for 30 days. What a showmatch costs depends on the reason, see below.
- **Daily check.** Every waiting or accepted entry is checked each day against the rules above. If it could no longer be planned for its day, it is cancelled with a message and without a penalty. This covers a day that becomes locked (for example after a move to another region), your absence, fewer than two available teammates for a scrim, a partner who left, an opponent who retired, has no club or joined yours, and the end of the season.
- If you change clubs, scrims and 2v2 showmatches are cancelled, a 1v1 stays. If an opponent changes clubs, the showmatch stays and uses the new club.

### Scrims

3v3, your club against a club from your region. You always play yourself, together with the two strongest available teammates, even if you are on the bench in the RLCS.

Chance to accept, limited to 15 to 95 %:
`90 - 3 x (their strength - yours, if positive) - 10 per scrim with them in the last 14 days - 15 if they are in your group at the next tournament + mood`. The mood is a fixed value from -20 to +10 per club and week.

Choices: opponent, day, best of 3, 5 or 7 (factor 0.6, 1, 1.4) and one focus. Simulated scrims count half.

| Reward for a best of 5 | Normal | With the matching focus |
|---|---|---|
| Team chemistry (German: "Abstimmung") | +6 | Teamwork: +12 |
| Knowledge about the opponent | +20 % | Read opponent: +40 % |
| XP for you | +100 | Own game: +300 |
| One week on the next unlearned kickoff strat | no | Kickoffs: yes |

- The result does not matter for the reward. Losing a scrim is not a mistake.
- The opponent always gets +20 % knowledge about your club.
- If the club already knows all kickoff strats, that focus is disabled and says why. This is the case in the user's career.
- Chemistry goes from 0 to 100 and starts at 30. It drops by 5 for every full free week without a scrim. Weeks with a tournament do not cost anything. A new starter costs 15 once, when they first start an RLCS series. Whoever has started before or played a scrim with you is known and costs nothing when they come back.
- From 40, 65 and 85 chemistry, your team gets strength +1, +2 and +3.
- Knowledge goes from 0 to 100 % per club. After three weeks without a scrim against them it drops by 10 a week. From 80 % your team gets another +1 against that club. The same applies in reverse: from 80 % knowledge about you, they get +1.
- The bonus only counts in your club's 3v3 RLCS matches (Opens, Majors, Last Chance Qualifier, Worlds), not in 1v1/2v2 tournaments or the World Cup. Chemistry and knowledge together give +3 at most, the opponent gets +1 at most.
- If you change clubs, chemistry goes back to 30 and all knowledge in both directions is cleared.
- "Your group" is the group of the next tournament your club plays in. The Hub draws it on the last day of the tournament before, so it is known during the whole free time. If your club is not in the field, the panel says so and the 15 % deduction does not apply.
- Scrims are private: no posts, no followers, no news.

**Why strength and not form:** the drafts showed "form +1 to +3". Form stops at +5 and does not fall in free weeks. All three starters in the user's career are already at +5, the reward would do nothing. The Hub has a second value for this, the boost from team talks, which adds up with form. Measured in 3,000 simulated best of 5 against FURIA: 64 % wins without a boost, 70 % with +1, 75 % with +2, 80 % with +3. In matches you play yourself it only makes your two teammates (or the opponents) stronger. [proposal]

### Showmatches

Hosted by "Feer", 1v1 or 2v2, best of 3, 5 or 7. A best of 3 brings 30 % fewer viewers. [user, 2026-12-14]

**Names and photos** [user, 2026-12-14]. Both sides are called like their players, not like the clubs. The photo of the player takes the place of the logo, in 2v2 both share it. Below it a band with the logo and the name of the club, on the small score board in the game its short name. The same goes for the Mans, where three players are "Team" and the captain. The hub's own 1v1 and 2v2 do it with names only.

**Calling off** [user, 2026-12-14]. Until the first game is played, also on the day itself, with one of four reasons: ill (0.5 % of the followers, again within 60 days 2 %), the tournament comes first (free, only within 14 days before one, the opponent accepts 10 points less often for 30 days), technical problems (1 %), no desire to play (2 %, rivalry +5).

**Rivals.** Calculated from the whole career, across archived seasons: per series played against a player 1 point, semifinal 2, final 3, doubled for 1v1/2v2 tournaments, +2 for a defeat, +1 if it went to the last game, and 0.7 times the value for earlier seasons. The add-on stores extra points on top: +2.5 for every showmatch against them, won or lost, +1.25 for a reply during the hype, and the points from posts. "Rivalry" from 0 to 100 is the same score, 25 points are 100. So a showmatch adds 10 and a reply 5.

There are up to three rivals [user, 2026-12-13]: the highest scores, at most two per club, the second and third from 5 points. Players from your own club are excluded. Somebody new has to be 15 % ahead of a current rival. If you have not met anyone yet, the strongest player in your region takes the place.

**Posts make rivals too** [user, 2026-12-13]. The Hub gives its posts a tone. Attacking somebody by name or in a reply brings 2 points, a cocky line 1, respect takes 1 away. What others write about you counts three quarters of that, trash talk after a match counts as an attack. For posts you type yourself a short word list in all six languages decides. Posts alone bring 10 points at most per player and lose 10 % every Monday. Every post counts once. Posts from before the first opening are included, the older the less.

**Opponents on offer** [user, 2026-12-13: more than four]. Up to eight. 1v1: your rivals, then those ranked directly above you in Feer's ranking and then those below, with at least two from your region. 2v2: the two best of your rivals' clubs, then the strongest clubs, also with at least two from your region. Players from your own club are never on offer. Your partner is one of your two best teammates.

**Break.** After a showmatch somebody is not available for 30 days, neither alone nor in a pair. They disappear from the list. If they are a rival, the row of rivals shows from when they are free again. [user, 2026-12-13]

Chance to accept, limited to 10 to 95 %:
`70 - 25 x log2(their followers / yours, if they have more) + 12 for a rival`. In 2v2 the average followers of both sides count.

**Hype** starts at 15 and is capped at 100. From the acceptance until the day before the match you can do one action per day, each once per showmatch: announce it (+20), stream 1v1 practice (+15, and 50 XP), reply to the opponent (+15, and rivalry +5), post a clip (+15). Announcement, reply and clip create a real post through the Hub's own posting function.

| Result | Win | Loss |
|---|---|---|
| Viewers | `(your followers + theirs) x 3.5 % x (0.5 + hype/100) x (1 + rivalry/200)` | same |
| New followers | 25 % of the viewers | 5 % of the viewers |
| Fee | 0.05 $ per viewer, rounded to 100 | same |
| Win bonus | the fee once more | none |
| Feer ranking | you take their place, at most three places at once | one place down if they were ranked below you |

- In 2v2 the viewer formula uses the average followers of each side, times 1.25.
- These new followers are yours. Your partner and the opponents keep what the Hub gives them for the match.
- Followers, fee and bonus were nearly halved after the user's first test. [user, 2026-12-13]
- New followers are capped at 5 % of your followers plus 1,000. In careers without the real economy the money is multiplied by 30, like the Hub does for its duels.
- Simulated showmatches bring half the followers. The fee stays.
- More followers also make the Hub's own brand deals better paid. The drafts promised "+2 brand requests". The Hub fills its eight slots by itself, so that line becomes "Rivalry +10". [proposal]
- **Feer ranking**, worldwide and separate for 1v1 and 2v2: 20 places, at first sorted by rating. You always have a place, the last one if your rating is not enough. A 1v1 row is a player. A 2v2 row is a club with its two best players. Your 2v2 row is you with your current partner and replaces your club's row, it keeps its place when the partner or the club changes. Whoever retires or dissolves drops out, and the best one not listed joins at the end. Once a week Feer hosts one match between two neighbours, so the ranking moves without you. The page shows the first eight, your own row is always visible.
- After the match the Hub's own posts appear as usual, plus one news article.

## Screens

The drafts are the reference for look and content: `Scrims-A`, `Showmatches-A`, `Showmatches-B` in the task folder of W-0002 (local only).

- **Season bar** on top of both pages: page switch, "free until" or "locked", and a bar from February to October with the tournaments and today. The bar covers the months of the running season.
- **Scrims:** training plan with five weeks and evenings per week, planning panel, chemistry, your group at the next tournament with knowledge per club, requests. The opponent list scrolls through all clubs of the region, clubs of the next group first.
- **Showmatches:** a switch "Planner / Poster" next to the page switch. The choice is remembered per PC. Both views show the same data and use the same planning logic. The card on the left of the planner shows the selected opponent: picture, rivalry, record and your last matches against each other, and below that all your rivals. [user, 2026-12-13]
- **Match day:** nothing new is drawn. The date is in the Hub's calendar tile, and on the day the Hub shows its "Play match" and "Sim match" buttons in the place where they always are (top left on "Home", instead of "Advance"). The competition name reads "Scrim" or "Feer Showmatch", in the preview and in the in-game score bug too.
- Colors, spacing and fonts come from the Hub's CSS variables, so the tab follows every club theme, light and dark mode, window size and right-to-left text.

## How it attaches

Checked on 2026-12-13 with Hub 0.2.0-beta.38, with the Hub's real engine and a copy of a real save, not yet in a running Hub:

- **The match.** A fixture with `kickoff: true`, `teamSize`, `lineups`, `bestOf` and an own marker `rlhu: <entry id>` in `state.fixtures`. The engine already supports all these fields for its "Kick Off" mode. The calendar stops on that day, the result is counted for 3v3, 1v1 and 2v2, simulating works, and no following series is started. Trust, objectives and morale ignore such fixtures. The save passes the Hub's own migration with them.
- **Side effects.** After a series the Hub changes form, followers, XP progress and the national team statistics (`intl`) of all players in the match, and writes posts. The add-on remembers these values before each result and restores them, then books its own rewards. For showmatches the posts stay. With this, all players were identical before and after a scrim.
- **Cleaning up.** The result screen needs the fixture, so it stays until the next day starts. Then the add-on removes it, otherwise it would count in the Hub's internal table.
- **Passing days.** The add-on wraps `engine.advance`. "Advance until next match" jumps up to 200 days inside the engine, so the add-on walks day by day and handles answers, weekly decay and changes in between. Everything is calculated by date, so days the Hub skips on its own are caught up.
- **Strength bonus.** `boostFor(fixture, playerId)` in `engine/team-talk.js` and its second name `engine.talkBoostFor`. Both simulated and played matches ask there.
- **From the window to the engine.** The Hub's `set-day-note` call passes `state` to `engine.setDayNote`, then saves and returns fresh data. The add-on wraps `setDayNote` and treats the day `"rlhu"` as its own message. No new IPC is needed, and the Hub's lock during a running match applies automatically.
- **In the window.** `topbarHtml`, `tabInnerHtml`, `compOf`, `previewPitchHtml` and `squadStartingIds` are global functions of the Hub page and get wrapped. The tab button uses the Hub's own `data-action="tab"`.
- **Own data** is in `state.rlhu`: entries, chemistry, knowledge, rankings, rival, history (last 50). It arrives in the window with the Hub's normal snapshot.

If one of these functions is missing, the whole tab stays off and the log says why. Unlike the team color, the tab is not tied to the tested Hub version: it would disappear with every Hub update, and its own data plus one temporary fixture cannot damage the rest of the save. The backup per Hub version covers the remaining risk. [proposal] The other features keep working. Without the add-on, the save still opens: an accepted date then shows up as a normal "Kick Off" match that can be played or simulated.

## Options that were considered

**How the matches get into the Hub**

1. **Kick Off fixtures in the career (chosen).** Calendar, buttons, launching, counting and simulating are the Hub's own. Downside: the side effects have to be restored.
2. **Own tournament in the Hub's duel system.** Would label 1v1/2v2 correctly by itself, but has no 3v3, and the fake tournament would show up in the season view, the statistics and the titles.
3. **Leave the career and use the Kick Off mode.** No side effects at all, but no calendar, and the Hub refuses Kick Off while a career is open.

**What scrims improve:** form, morale or strength bonus. See above, the strength bonus is the only one that also helps a team that is already doing well.

## Files

- `addon/ultimate.js` (main process): hooks, entries, answers, rewards, cleaning up.
- `addon/regeln.js`: all rules as pure functions without side effects, with the numbers on top. Used by the main process and the window, like `karriere.js`.
- `addon/ultimate-fenster.js` and `addon/ultimate.css`: the tab.
- `addon/sprachen.json`: new texts. `addon/main.js`: one more feature in the list.

## How it is tested

- Unit tests for every rule in `regeln.js` and for the hooks with a small fake engine, in the repo.
- Locally, outside the repo, with the Hub's real engine and a copy of the save: right before and after every scrim and showmatch, everything outside a short list of allowed values (own data, inbox, XP, kickoff strats, and for showmatches followers, money, posts and news) must be identical. Then two whole seasons with planned matches all the way through: the calendar never gets stuck, every RLCS match is played, nothing is left over after the season change. Own matches are simulated with their own random numbers, so they do not shift the Hub's.
- The tab in a headless browser with the Hub's real style in six languages and several window sizes.
- With the user in the real game, before the release: one scrim, one 1v1 and one 2v2 showmatch, one of them simulated, plus the next RLCS match afterwards.

The random team color stays off and independent of this.

## Left to the builder

Wording of messages, reasons and posts, exact animation, splitting the files further if they get too long, and how the demo numbers from the drafts are replaced by real ones.

## Open point outside the code

"Feer" is a real caster who hosts real showmatches. The repo is public, so the user should ask him whether the name may be used. Until then the name is in one place (`regeln.js`) and can be exchanged.
