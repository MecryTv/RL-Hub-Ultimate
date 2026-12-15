A small fix for [0.6.0](https://github.com/MecryTv/RL-Hub-Ultimate/releases/tag/v0.6.0), which brought replays, press conferences, the 2v2 duo and games on orange.

- **League messages show the right place:** after a matchday of the Ultimate League, the message took your place in the group before the other matches of that day were counted, so it could say place 1 while the table showed place 4. Now it counts the whole matchday

The table on the league page was always right, only the message was off. Nothing in your save changes.

## Install

Already using RL Hub Ultimate? The hub offers this update by itself. Otherwise download `RL-Hub-Ultimate-Setup.exe` below and run it. Windows warns you because the file is not signed: click "More info", then "Run anyway".

## Good to know

- Tested with RL Career Hub 0.2.0-beta.38. Everything in the tabs "Ultimate", "Agency" and "Socials" is available in player careers.
- Replays come from a small BakkesMod plugin of RL Hub Ultimate, `ultimatereplays.dll`. It installs itself when the hub starts and only records career games. Like the career itself it only runs with Easy Anti-Cheat switched off. Uninstalling RL Hub Ultimate takes it out again.
- The hub 0.2.0-beta.38 lacks two allowed BakkesMod commands it needs to keep replays. RL Hub Ultimate adds them.
- Only games played after this update are recorded.
- If Rocket League is closed, watching a replay starts it for you without anticheat, like the hub does for a match. Press NO at its anticheat prompt, the replay then opens by itself.
- These parts write to your save. If you come from 0.4.0 or older, a copy of your career is stored in the `backups` folder of the installation first.
- 1v1 and 2v2 need the community bots, which the hub installs under "Setup".
- A translation sounds wrong, or you found a bug? Please open an [issue](https://github.com/MecryTv/RL-Hub-Ultimate/issues). For bugs, attach `log.txt` from the installation folder.
