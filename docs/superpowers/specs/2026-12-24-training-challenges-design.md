# Training: challenges and calendar (W-0025 to W-0029)

An addition to the training mode (`2026-12-20-training-design.md`). The user picked these from two lists of ideas on 2026-12-24 and released the building in the same message: a rival, a training cup, a training session, a match against the player's earlier self, a weekly exam, a handicap match and a training calendar. Recordings with the play profile (W-0030) follow on their own.

Changed by the user the same day, while it was being built: no rival (W-0025). Instead every match brings other team mates and other opponents, so the player has to adjust each time.

## Why

A normal training match always feels the same: bots just above the player's level, points up or down. These matches give a reason to come back (a cup, a weekly exam), a plan for half an hour, and proof that practice works (the earlier self, the calendar).

## Not included

Named by the user as not wanted: a ladder, a promotion exam, a focus outside the session, coach comments, a fixed team mate, a fixed opponent. Uneven formats stay locked as before.

## Rules

Every match here needs a placed format (no test matches left). Only even formats exist so far.

| Kind (`art`) | Opponents, in steps from the estimate s | Match | Rank |
|---|---|---|---|
| `cup` | quarterfinal s - 0.5, semifinal s + 0.2, final s + 0.8 | Bo3, 5 min | moves |
| `einheit` | warm-up s - 1, two focus matches at the normal level, closing match s + 0.6 | Bo1, 5 min | moves |
| `handicap` | s - 1, the player has to win by two goals | Bo1, 5 min | moves |
| `pruefung` | s + 3 (one rank above) | Bo1, 10 min | stays |
| `frueher` | the estimate of four weeks ago | Bo1, 5 min | stays |

One rule behind the last column: matches against bots near the level teach the assessor something, the other two are far off on purpose. Matches that leave the rank alone also stay out of the win streak, the performance figures and the points curve; they count for the calendar and for weekly goals.

- **Other bots in every match.** This holds for every training match, not only the special ones. The hub picks the bot behind a player by his name, and it has ten that each play their own way. So a name is chosen by its bot: the one that has not played on that side for the longest time, with at least six others in between where there are enough. From Captain II on fewer and fewer of the ten reach the strength and the hub sends a stand-in for the rest; at Icon the stand-in plays everybody, and only the names change.
- **Cup.** Eight teams: the player and seven invented teams. Every other match of a round is drawn when the player's match ends. A lost match ends the cup, the rest is drawn so the bracket shows a winner. A won cup is a trophy with date and format. A cup match without a result can be played again.
- **Session.** Four matches, about 30 minutes: warm-up, two with a focus, closing match. The focus is chosen at the start: defence (concede two goals at most), finishing (score three yourself in 1v1, two otherwise) or teamplay (two assists, not in 1v1). Afterwards an evaluation: the four results, focus goals reached, points moved, own goals and saves per game against the average.
- **Weekly exam.** Once per week from Monday, in one format of the player's choice. Passed means won. An exam without a result does not use up the week.
- **Earlier self.** The estimate at the end of the last training day at least 28 days ago. Until there is one, the oldest day at least seven days back; before that the card says when it opens.
- **Handicap.** Made means won by two or more. The rank learns from the real result.

Starting a format again from the start-rank page ends a cup or a session in it.

## Data

`training.json` keeps version 1; every new part is optional, so released stores load unchanged. A part with a wrong type is dropped on loading.

- `tage`: `{ '2026-12-24': { n, s, r: { '1v1': 11.4 }, p: { '1v1': 0.2 }, e } }`, per local day: matches, wins, the estimate of each placed format after its last match that day, the steps it moved that day, finished sessions. A format that starts again loses its `r`, so the earlier self starts again too; its `p` stays. The match list only keeps 100 entries, so the calendar and the earlier self need this. A store without it gets it from the matches it has.
- `zuletzt`: `{ mates, gegner }`, the last six names on each side, newest first. Kept when a match starts, so one without a result counts too.
- `cup`: `{ format, runden, ergebnisse, fertig, sieg }`; `runden[0]` holds the eight teams, each next round the winners.
- `pokale`: `[{ zeit, format }]`, newest first.
- `einheit`: `{ format, schwerpunkt, spiele, fertig }`.
- Match entries get `art` and, when the rank stays, `ohneRang`.

Whether the exam is open and the handicap record come from the match list.

## Screens

The rail gets "Challenges" and "Calendar". Challenges shows the format tabs and five cards; cup and session open their own page with the bracket or the four steps. The calendar shows one month with a mark per training day, the day streak and a review of the month (matches, wins, days, points moved per format). The screen after a match names the kind and offers the next step: next round, next session match, evaluation.

Four more badges: exam passed, cup won, handicap made, session finished. That makes 16.

## Left to the builder

Exact texts, crests of the seven new teams, card layout.
