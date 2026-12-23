A fix for [0.7.0](https://github.com/MecryTv/RL-Hub-Ultimate/releases/tag/v0.7.0), which brought the training mode.

- **Rocket League closes after a match again:** 0.7.0 kept the game open after a series. That was the wrong way round and is gone. The bug behind it is fixed instead: the hub closes the game a few seconds after the result, but left it open when you had already clicked away from the result by then, for example on the way back to the training menu. Now it closes after every series, in the career, Kick Off and training. If you start the next match right away, that match goes first.
- **The D-pad in training matches:** 0.7.0 tried to take the hub's career buttons (tactics, kickoff calls, team talk) off the D-pad and the keys 1 to 4 during training matches. That did not work, so it is out again, together with the BakkesMod command `bind` it had allowed over RCON.

Your training progress stays as it is.

## Install

Already using RL Hub Ultimate? The hub offers this update by itself. Otherwise download `RL-Hub-Ultimate-Setup.exe` below and run it. Windows warns you because the file is not signed: click "More info", then "Run anyway".

## Good to know

- Tested with RL Career Hub 0.2.0-beta.38.
- Training runs through the hub's Kick Off, so its tile is on the start screen while no career is open. Its progress lives in its own file and never touches your career.
- Replays come from a small BakkesMod plugin of RL Hub Ultimate, `ultimatereplays.dll`. It installs itself when the hub starts and only records career games. Like the career itself it only runs with Easy Anti-Cheat switched off.
- 1v1 and 2v2 need the community bots, which the hub installs under "Setup".
- A translation sounds wrong, or you found a bug? Please open an [issue](https://github.com/MecryTv/RL-Hub-Ultimate/issues). For bugs, attach `log.txt` from the installation folder.
