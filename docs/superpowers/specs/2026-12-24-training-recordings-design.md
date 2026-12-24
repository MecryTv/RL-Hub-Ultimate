# Training: recordings and play profile (W-0030)

An addition to the training mode (`2026-12-20-training-design.md`, `2026-12-24-training-challenges-design.md`). The user picked it from the ideas of 2026-12-24 ("record training matches like in the career, watch the goals, strengths and weaknesses") and released the building with the others. It replaces what the first training design says about recordings.

## Why

After a training match the player sees goals, shots and saves. They do not say why a match was lost: too slow, no boost, always in the own half. The add-on's BakkesMod plugin already measures that in the career, and the hub already saves a replay of every training match.

## What it does

- **Recording.** Every game of a training match is recorded by the plugin, test matches included. Nothing to switch on. Without the plugin or BakkesMod's answer the match goes on as before, only without a recording.
- **Match report.** A row in "Last matches" with a recording opens a report: per game the goals and best scenes with a button that opens the replay in Rocket League a few seconds before, the player's figures next to the bots' average (touches, speed, supersonic, air, boost, thirds of the field), the pressure over the game and the heat map.
- **After a match.** The result screen links to the report as soon as the recording is there.
- **Play profile.** On the performance page, per format: a radar with six axes against the bots of the same matches, and one sentence with the strongest and the weakest axis. It shows from five recorded games on and says so before.

## The play profile

Every recorded game holds all players, and the bots play at the player's level, so their average in the same games is the yardstick. For each axis: value = 50 x mine / theirs, between 0 and 100. 50 means as good as the bots, 100 means twice as good. The figures of the last 20 recorded games of the format count together (sums, not averages of averages).

| Axis | Figure |
|---|---|
| Attack | share of the time in the attacking third |
| Finishing | goals per shot (from the hub's result) |
| Defence | saves per shot that would have gone in: saves / (saves + goals against), from the hub's result |
| Teamplay | assists per goal of the team; in 1v1 the axis is On the ball: touches |
| Boost | boost used per minute |
| In the air | share of the time in the air |

Exams and matches against the earlier self stay out, their bots are not at the player's level. Where both have nothing, the axis is 50; where only the bots have nothing, it is 100. If one side has no shot at all, finishing and defence have nothing to compare and stay at 50.

## Data

- A match gets a key when it starts (`Date.now()` in base 36). The plugin is armed as `training-<key>-<game>` right after the hub arms its own, and writes `<bakkes>/data/ultimatereplays/training-<key>-<game>.json` at the end of the game.
- The recordings are collected every ten seconds for half an hour after a match was armed, and when the hub's window loads. A recording is evaluated once with `auswerten` from `replays.js`; the raw file (about 250 KB) is deleted afterwards. (My call: the first design kept the raw files, nothing would read them again.)
- `training.json` stays version 1. A match entry with a recording gets `aufnahmen: [{ n, kurz, replay }]`, for the last 20 matches with one, and `werte`, the small sums for the profile, which stay with the entry.
- `replay` is the hub's file below `Documents/RL Career Replays`. The hub writes its path into the match a few seconds after the game, but not if the player has already left the result. Then the report shows without the buttons that open the replay. (My call: searching the hub's folder by name and time could open the wrong game.)
- The hub's replay files are never deleted. (My call: they are in the user's documents, and the hub has saved them before.)

## Limits

- Opening a replay needs Rocket League; if it is not running it is started the way the career does it. Right after a series the game is being closed: the replay then waits until it is gone and starts it anew.
- An abandoned match has no result, so its recording is deleted.
- Recordings of matches before this version do not exist; the profile starts empty.
