# RL Hub Ultimate 0.1.0

As of 2026-12-12, task W-0001. Status: approved by the user on 2026-12-12, including the Title tab.

Legend: **[user]** means the user decided this. **[proposal]** was added by Claude and is submitted with this document for approval.

## What this is about

RL Hub Ultimate is MecryTv's own take on RL Career Hub, the app by STA & Elekid. Anyone who wants it downloads an `.exe` from GitHub, clicks through a few steps and has everything that belongs to it. Anyone who already uses the RL Career Hub can extend it instead and keeps starting it the usual way.

The user explicitly wanted the slim version: the normal Hub plus a few features of its own. Nothing is taken over from RL Career+.

## Goals

1. Installer as a single `.exe`, a step-by-step wizard that also installs the RL Career Hub. If the Hub is already there, the user chooses between full installation and extension. [user]
2. Updater that detects new releases on its own, announces them and installs after one click. [user]
3. Random team color, for the user's own team too. [user]
4. Profile window behind the nameplate with the tabs Me, Team and Title. [user]
5. Titles for RLCS 1v1 and 2v2. [user]
6. "RL Hub Ultimate" in light blue with a glow under the version number. [user]
7. All texts follow the language set in the Hub. [user]

## What it will not be

- No self-typed title. [user]
- No features from RL Career+ (overlay, crowd, EWC, Pro Life and so on).
- No changes to the Hub's files and none to the save, except the chosen title. This also applies to the extension, which only changes shortcuts.
- No macOS, no Linux.

## What must never happen

- Code, images or logos from the Hub end up in the public repo. This includes screenshots in the README that show club logos or player photos.
- A match is counted with the result swapped.
- A save is lost.
- The Hub no longer starts because an add-on feature is broken.
- A window grabs the foreground while Rocket League runs in fullscreen.

## What the builder needs to know

Checked against RL Career Hub 0.2.0-beta.38:

- The Hub is an Electron app by STA & Elekid, closed source, obfuscated code, no license. Releases are public under `Elekid123/RLCareerHub-releases`. `beta/build-config.json` is set to `accessMode: public`. The former beta key should therefore no longer be needed, which has to be checked on a fresh system.
- The official installer is an NSIS package from electron-builder (278 MB) and runs silently with `/S /currentuser /D=<folder>` (with spaces in the path, the whole `/D=` argument has to be in quotation marks). There is only one installation per Windows user: a second folder would replace the existing one.
- The Hub can be started with `--inspect=<port>`. This lets you load your own module in the main process and close the inspector again. An earlier private version has done it this way since beta.36.
- The Hub's modules can be reached in the main process through the `require` cache, for example `engine/league.js` and `engine/titles.js` (exports `choices`, `chosen`, `matchLines`).
- The Hub window has `window.I18N` with `getLanguage()`, `setLanguage()`, `tl(text)` and `dir()`. Languages: English, German, Spanish, Portuguese, French, Arabic (right to left).
- BakkesMod is needed for results to be counted. Official setup: `BakkesModSetup.exe` (11 MB) under `bakkesmodorg/BakkesModInjectorCpp`. It requires administrator rights.
- The bots, PyTorch and everything else are set up by the Hub itself in its Setup tab. That stays as it is.

## Options that were considered

**How RL Hub Ultimate and the Hub come together**

1. **Add-on to the official Hub (chosen).** The installer fetches the Hub from the official release page during installation, and RL Hub Ultimate attaches itself at startup. The user notices nothing except the download. Downside: if a Hub update changes important places, the add-on has to be adjusted.
2. **Bundle the Hub into the `.exe`.** Same result for the player, even without internet. This would need permission from STA & Elekid, because the repo is public and the Hub has no license. With written permission this could be switched later without changing anything else in the installer.
3. **Rebuild everything ourselves.** Months of work for something that already exists.

The user's wish was "the Hub should already be inside, so that you only have to install my version". Option 1 fulfills the second part literally and the first part through the automatic download.

**What the windows are built with**

1. **Rust with Slint (chosen).** Native window without a browser, small file, little RAM. Borderless windows, gradients and images are supported. Drawing uses the software renderer, which needs no graphics card. Arabic has been tested with it.
2. **Rust with Tauri/WebView2.** The drafts could be taken over one to one, but a browser runs along with it. The user wanted Rust precisely because of RAM usage.

## Structure

```
RL-Hub-Ultimate-Setup.exe   (from GitHub)
        |  installs
        v
<folder>\RL Hub Ultimate.exe   same file, starts the Hub and exits
<folder>\addon\                JavaScript that runs inside the Hub
<folder>\install.json          version, type, Hub folder, installed files, language
<folder>\RL Career Hub\        only if there was none before
```

One Rust program with four jobs. Without an `install.json` next to it, it shows the wizard, otherwise it starts the Hub. `--update` and `--uninstall` are part of it, and `--silent <folder>` for tests. [proposal]

### Installer

Draft B, see mockup. The very first question is the language, with English always preselected. [user] Then come folder, shortcuts, install and done. If a Hub is already there, the "Type" step comes after the language:

| | Full installation | Extension |
|---|---|---|
| Meant for | an app of its own | everyone who wants to keep their RL Career Hub |
| Name and icon | RL Hub Ultimate, also in the window title and in the taskbar | RL Career Hub, everything as before |
| Shortcuts | its own on the desktop and in the Start menu, selectable | no new ones, the Hub's existing ones now start it with the features |
| The existing Hub | keeps starting through its own icon without the add-on | starts through its icon with the add-on |
| Under the version number | "RL Hub Ultimate" | "+ Ultimate" [proposal] |
| Language | The chosen one applies to everything, including the Hub itself. [user] | The language set in the RL Career Hub stays. [user] |
| Features, updates, saves | the same | the same |

Full installation is preselected. If you run the setup again later, you can switch. [proposal]

Technically the two differ only in shortcuts, name and icon. With the extension, the existing "RL Career Hub" shortcuts (desktop, Start menu, taskbar) point to the RL Hub Ultimate program, with the Hub's icon. The old targets are stored in `install.json` and come back on uninstall. Anyone who starts `RL Career Hub.exe` directly in its folder gets the Hub without the add-on.

The steps in detail:

1. **Folder.** Installation folder with "Change". Below it, what belongs to it: RL Career Hub and BakkesMod, each either "already there" or "will be downloaded" with its size.
   - Default: next to an existing Hub, otherwise `%LOCALAPPDATA%\Programs\RL Hub Ultimate`. A folder without write permission is rejected with a note.
2. **Shortcuts.** Desktop and Start menu, both preselected. Skipped for the extension.
3. **Install.** Progress shown as a boost trail with a rolling ball. Canceling leaves no half-finished installation behind.
4. **Done.** Checkbox "start now".

Rules:

- If a Hub is there, it stays in its folder. If it is older than the tested version, it is updated there. If it is newer, it is left untouched.
- If none is there, the tested version goes to `<folder>\RL Career Hub`. The shortcuts that the Hub installer creates on its own are removed again by RL Hub Ultimate, so that there is only one icon. After uninstalling, the Hub is available in the Start menu for that reason. [proposal]
- Address, size and SHA checksum of the Hub installer and of the BakkesMod setup are fixed in the respective version of RL Hub Ultimate. If the checksum does not match, nothing is run.
- BakkesMod runs through its official setup, and Windows asks once for administrator rights. If the user declines, the installation continues without BakkesMod and step 4 says what is missing.
- If the tested Hub version is no longer online, the installer takes the newest official one and checks it against the checksum that GitHub lists for that release. It then counts as untested, see Team color.
- If the Hub asks for a beta key on first start after all, that is its own prompt. The installer never asks for one.
- Interrupted downloads are resumed.
- Rocket League itself is not installed. If it is missing, step 4 says so.
- Entry under Windows "Apps". Uninstalling removes only our own files. Hub, BakkesMod and saves stay, and the window says so. [proposal]
- The `.exe` is not signed, because a certificate costs money every year. Windows therefore shows "Windows protected your PC" on first start. The README explains how to get past it.

### Start

- If the Hub is already running, RL Hub Ultimate asks whether it should restart it. It does not restart during a match.
- It starts the Hub, loads the add-on, closes the inspector and exits. After that no process of its own keeps running.
- If loading fails, the Hub keeps running normally without the add-on, and a message says so.
- Each feature checks on loading whether it finds its places in the Hub. If not, only that feature switches itself off and writes this to the log (`<folder>\log.txt`).

### Updater

Approved as in the mockup.

- Checks at Hub start and then every hour for the newest regular release of `MecryTv/RL-Hub-Ultimate`. Pre-releases and drafts do not count.
- Notice at the bottom right of the Hub: version, the first points from the release text, "Update now" and "Later". "Later" applies until the next Hub start.
- "Update now" is disabled during a match.
- After the click: download, check the checksum against the one given by GitHub, close the Hub, swap the files, restart. If the release needs a newer Hub, it is updated in the same pass.
- If something goes wrong, the old version stays startable.
- The Hub's own update function stays as it is. If the Hub updates itself with it, it starts once without the add-on afterwards. From the next start through the shortcut, everything is back. If the Hub installer rewrites the shortcuts in the process, RL Hub Ultimate restores the extension. [proposal]

### Team color

Today the user always sits in team 0, which is blue. The Hub writes this into the match setup (`rlbot_match.json`, field `team` per car), and the plugin reports the result back through `last_result.json` (`teamGoals`, `oppGoals`, `team` per player).

- For each series it is drawn whether the user's own team is blue or orange, 50 to 50. Within a series the color stays, even after a restart of the Hub. [proposal]
- The draw is tied to the series, so it can be recomputed at any time and does not need to be stored.
- It only runs with a Hub version that was tested for the respective release. With any other, you stay blue and everything else keeps working. [proposal]
- This applies to 3v3, 2v2 and 1v1 in the career. When spectating it stays blue, because there the Hub always takes team 0 as its own and would swap the result. Training sessions stay as they are.
- What has to be swapped: the teams of the cars, names and colors on the scoreboard, the score bug at the top, tactic and kickoff commands to the own team. The result needs no swap back, because the Hub assigns it through the user's own player.
- What speaks for it working: the plugin carries the side as a parameter (`tactic balanced for team 0`, `kickoff call … for team 0`). What might speak against it: it also contains the message `moved you to the blue side (your club)`.

Therefore team color stays switched off (`"teamfarbe": false` in `addon/hub-version.json`) until a trial with a real match on orange has passed. The test match switches it on through `RLHU_FARBE`. What is checked: you start on orange and stay there, the scoreboard shows the right names and colors, result and stats are correct after a win and after a loss, tactics and kickoff act on the own team.

There is also a hard condition: a match on orange must be counted correctly even if the Hub crashes in the middle and restarts without the add-on. If the plugin reports `teamGoals` and `oppGoals` from the player's point of view, this holds automatically. If not, and no safe way is found, there is no team color.

It is shipped only for the game modes in which everything is correct. If it works in 3v3 but not when spectating, spectating stays on blue. If 3v3 does not work, the feature does not make it into 0.1.0, and the user decides how to proceed.

### Profile

Approved as in mockup A (`entwurf-3.html`), without a title text of its own. The Title tab is new, see `titel-3.html`.

The nameplate at the top left becomes clickable, also with the keyboard. The window closes with ×, Escape or a click outside it.

**Me**

| Area | Source |
|---|---|
| Header: banner, picture, name, title, club, age, country, rating | `state.profile`, player from `state.players` |
| My best finishes: 1v1 Worlds, 2v2 Worlds, Regional Open, Major, 3v3 Worlds, Last Chance Qualifier | `standings` and `placings` of the tournaments from `state.events`, `state.duels.events` and `state.seasonHistory` |
| Stats: season, career, 1v1/2v2 | `player.season`, `player.career`, `player.duels.stats`. Career is `career` plus the current season, because the Hub only adds the season at its end |
| Awards | `player.awards`, season MVP |
| Contract and values | contract, salary, account, followers, morale, trust |
| Stations | clubs per season |

"Me" counts every finish with the club the user played for at that tournament. The club follows from the games with `userPlayed`. Example: a player wins an Open in season 1 with club A and then moves to club B. The win appears under "Me" but not under "Team". A tournament without a single game of the user's own does not count for "Me". If an old season no longer contains individual games, the club at the end of the season applies.

**Team**: club, region, ranking positions, manager, followers, roster with rating, the club's best finishes and a list of all tournaments, newest first. Also counts tournaments from before the user's own move.

**Title**: a mix of player card, stage and career path. [user]

- In the middle is the user's own player card with rating, club, picture and name. It shows the title, the tournament and the season, and its color depends on the tier: silver for Contender, blue for Regional Champion and Major Contender, purple for Major Champion and World Championship Contender, gold for World Champion.
- Left and right are the titles before and after, as darker cards with an icon.
- Below runs the career path: all tournaments with a title in chronological order, separated by season, each title an icon to click. The boost trail fills up to the displayed title, and the ball from the logo rolls there. If it does not all fit in the width, the path scrolls along, also with the mouse wheel.
- Browsing works with arrow buttons, arrow keys, the neighboring cards and the path. Browsing alone changes nothing. Only "Wear this title" sets it, and it applies from the next match. A green dot on the path marks the active one.
- On opening, the active title is in the middle. Without an earned title, the card shows the name without a title and says that the first one comes with an RLCS tournament.
- The direction of the path stays left to right in Arabic too.

Longer lists scroll inside their box. In a manager career there is no player of your own, so the window shows only "Team". [proposal]

### Titles for 1v1 and 2v2

Same tiers and spelling as the Hub's 3v3 titles, each for 1v1 and 2v2:

| Achievement | Title |
|---|---|
| World Championship won | RLCS 2027 1v1 World Champion |
| Took part in the World Championship | RLCS 2027 1v1 World Championship Contender |
| Regional Open won | RLCS 2027 1v1 Regional Champion |
| Took part in the main field of the Open | RLCS 2027 1v1 Contender |

- The year is the year in which the tournament ends. The Hub sends ID and text separately to the game (`RLCS_2026_Regional_Champion` with "RLCS 2028 Regional Champion"), so the year is right despite the 2026 in the ID.
- Who took part is in the tournament placings (`placings` with `playerIds`). Titles from completed seasons count retroactively, as far as the save contains them. [user] This includes 3v3 titles, which the Hub itself only adds for the current season. They can be worn, but are never put on automatically.
- The World Champion titles use Rocket League's real title IDs (`RLCS_2026_1v1_World_Champion`, `RLCS_2026_2v2_World_Champion`), the others use those of the matching 3v3 titles.
- The Hub's title selection is still switched off in 0.2.0-beta.38, and it always takes the highest 3v3 title. RL Hub Ultimate makes the choice possible. If the Hub unlocks its locker, the titles show up there as well. The choice is made in one place, and both views show the same thing.
- Titles stay in English in all languages, as in the game.
- They apply to the user's own player, not to the bots. [proposal]
- If the user later starts the normal Hub without RL Hub Ultimate, a chosen 1v1 title must not cause an error there.

### Languages

- English, Spanish, Portuguese (Brazil), French, German and Arabic. The language chosen in the Hub under Setup always applies. [user]
- The add-on asks the Hub's dictionary (`I18N.tl`) first, so that terms like "Saves" are called the same everywhere. What is missing there is in language files of our own under `addon/lang/`. That is about 60 short texts, which Claude translates. A DeepL key is not needed for this.
- If the language is changed under Setup, profile, update notice and update window follow without a restart. Arabic runs from right to left.
- Numbers, money and placings follow the language ("1." and "1st").
- Installer and update window have the same six languages. After installation only the Hub's setting counts (`language.json` in its data folder), and profile, notice, update window and uninstall follow it.
- If a text is missing, English appears.

### Label

Under `v0.2.0-beta.38` it says "RL Hub Ultimate", for the extension "+ Ultimate", in italics, light blue, with a glow. Every seven seconds a streak of light runs through, unless Windows has animations turned off. Only in the Hub's main window. The lettering does not catch clicks.

## Repo and publication

- `MecryTv/RL-Hub-Ultimate`, public. README with image 1, program icon from image 2. Both are in `docs/readme-logo.png` and `assets/`.
- The README names the RL Career Hub with a link, states clearly "unofficial, not from STA & Elekid" and explains the Windows warning.
- License for our own code: MIT. [proposal]
- A version tag builds the `.exe` through GitHub Actions and creates a release as a draft. The user approves it with one click, and only then do the updaters announce it. [proposal]
- Each version names the Hub version it was tested with.

## Testing

- Best finishes, club assignment, titles and the draw: automatic tests with a small, self-built save. The user's real save does not go into the repo.
- Version comparison, checksums and uninstall: tests in Rust.
- Setting up, switching and removing the extension: afterwards all shortcuts point to their old target again.
- Installation on an empty system: during a GitHub Actions run or in Windows Sandbox, never on the user's PC, because the Hub installer would replace the existing installation there.
- Team color and titles in the game: test matches with the user. The save is backed up beforehand.
- Each language once as an image, plus the comparison with the mockups.

## Order

1. Trial of team color
2. Start, add-on foundation, label
3. Profile, titles, languages
4. Installer with both types, uninstall
5. Updater
6. Team color finished, GitHub Actions, README, release 0.1.0

## Left to the builder

File layout, names in the code, where in the Hub the teams are swapped, log format, fine points of the animations, as long as the result matches the mockups.

## Mockups

`.superpowers/brainstorm/…/content/entwurf-3.html` and, for the Title tab, `titel-3.html`, local only because club logos and player photos are in them.
