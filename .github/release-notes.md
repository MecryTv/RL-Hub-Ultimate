A training mode next to the career, and Rocket League stays open after a match.

- **Training:** a fourth tile on the start screen, next to Kick Off. You play 1v1, 2v2 and 3v3 against the hub's own bots at your level, apart from your career.
  - Tell it your Rocket League rank, then three test matches per mode place you on the squad path, from Rookie to Icon. Every rank has its own crest.
  - The bots learn from every match: hard, but winnable, so you get better.
  - Choose series, match length, arena and boost. A week band shows three weekly goals and your win streak, a performance page your figures, points curve and twelve badges, and every match ends on its own screen, with the reveal of your rank after the last test match.
  - Training matches show invented teams, crests and bot names instead of real clubs and pros, the bots wear training titles, and there is no tactic display.
  - Outnumbered (1v2, 1v3, 2v3) and outnumbering come later.
- **Rocket League stays open:** after a series the hub used to close the game. Now it stays open, in the career, Kick Off and training, and the next match loads right into it. You decide when to stop. When you close the game, the bot server ends as well.

## Install

Already using RL Hub Ultimate? The hub offers this update by itself. Otherwise download `RL-Hub-Ultimate-Setup.exe` below and run it. Windows warns you because the file is not signed: click "More info", then "Run anyway".

## Good to know

- Tested with RL Career Hub 0.2.0-beta.38.
- Training runs through the hub's Kick Off, so its tile is on the start screen while no career is open. Its progress lives in its own file and never touches your career.
- During a match the hub's career buttons (tactics, kickoff calls, team talk) sit on the D-pad and the keys 1 to 4. In training matches RL Hub Ultimate takes them off for the match and puts them back afterwards, so the D-pad keeps its normal function. For that it allows BakkesMod's `bind` command over RCON, which only listens on your own PC.
- Replays come from a small BakkesMod plugin of RL Hub Ultimate, `ultimatereplays.dll`. It installs itself when the hub starts and only records career games. Like the career itself it only runs with Easy Anti-Cheat switched off.
- 1v1 and 2v2 need the community bots, which the hub installs under "Setup".
- A translation sounds wrong, or you found a bug? Please open an [issue](https://github.com/MecryTv/RL-Hub-Ultimate/issues). For bugs, attach `log.txt` from the installation folder.
