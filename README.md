<p align="center">
  <img src="docs/readme-logo.png" alt="RL Hub Ultimate" width="520">
</p>

# RL Hub Ultimate

My own take on **RL Career Hub** for Rocket League. It starts the normal hub and adds a few things I was missing.

> Unofficial fan project. Not made or endorsed by STA & Elekid, Psyonix or Epic Games.

## What it adds

- **Profile:** Click your nameplate to see your best placements, stats, awards and former clubs, plus everything about your team.
- **Pick your title:** Choose which of your earned titles shows under your name in game. There are new titles for RLCS 1v1 and 2v2, from Contender to World Champion. Titles you earned before installing count too, as long as the tournament is in your save.
- **Blue or orange (still switched off):** Before every series it draws which side you play on, so you get to see the other car presets too. I will switch it on once a real match on orange has been counted correctly.
- **Updates:** The hub tells you when a new version is out. One click installs it.
- **Six languages:** English, Spanish, Portuguese (Brazil), French, German and Arabic. It follows the language you set in the hub.

## Install

1. Download `RL-Hub-Ultimate-Setup.exe` from the [release page](https://github.com/MecryTv/RL-Hub-Ultimate/releases/latest) and run it.
2. Pick your language and follow the steps.

That is all you need. If RL Career Hub or BakkesMod is missing, the setup downloads both from their official sources and installs them for you. Windows asks for administrator rights once for BakkesMod, which then opens by itself. You need Windows 10 or 11, Rocket League and an internet connection.

**Windows shows a warning?** "Windows protected your PC" appears because the file is not signed with a paid certificate. Click "More info", then "Run anyway". Every release lists the SHA-256 checksum next to the file if you want to compare it.

### Full installation or extension

If you already have RL Career Hub, you can choose:

| | Full installation | Extension |
|---|---|---|
| Name and icon | RL Hub Ultimate | stays RL Career Hub |
| Your existing hub | its icon still starts it without the extras | its icon starts it with all features |
| Language | the one you pick in the setup, for the whole hub | the one set in the hub |
| Saves | the same | the same |

You can switch at any time by running the setup again. To remove RL Hub Ultimate, use "Apps" in the Windows settings. The hub, BakkesMod and your saves stay.

## How it works

RL Hub Ultimate does not change any RL Career Hub files. It starts the hub, loads its features into it and exits, so no extra program keeps running. If a feature does not fit your hub version, only that feature turns itself off. `log.txt` in the installation folder lists what was loaded.

The hub itself belongs to STA & Elekid. It is not included here, the setup downloads it from [Elekid123/RLCareerHub-releases](https://github.com/Elekid123/RLCareerHub-releases/releases).

## Found a bug?

Please open an [issue](https://github.com/MecryTv/RL-Hub-Ultimate/issues) and attach `log.txt`. If something breaks with RL Hub Ultimate running, check whether it also happens in the normal hub before you report it to its developers.

## Build it yourself

You need [Rust](https://rustup.rs) with the Visual Studio C++ build tools, and [Node.js](https://nodejs.org) 22 or newer for the tests.

```powershell
cargo build --release
cargo test
node --test "test/*.test.js"
```

The program ends up in `target\release\rl-hub-ultimate.exe`. It is setup, launcher and updater in one, with the addon from `addon/` built in. Names in the code are German, comments and docs are English.

### Publishing a new version

1. Raise the version in `Cargo.toml`. For a new RL Career Hub version, also update `src/bestandteile.rs` and `addon/hub-version.json`.
2. Describe the changes in `.github/release-notes.md`.
3. Push a tag such as `v0.2.0`. GitHub builds the file and creates a draft release.
4. Check the draft and publish it. Only then do installed versions offer the update. The first three bullet points of the release text appear in that message.

## Thanks

- [RL Career Hub](https://github.com/Elekid123/RLCareerHub-releases) by STA & Elekid, without which this would not exist
- [BakkesMod](https://bakkesmod.com) and [RLBot](https://rlbot.org)

[![Made with Slint](https://raw.githubusercontent.com/slint-ui/slint/master/logo/MadeWithSlint-logo-dark.svg)](https://slint.dev)

## License

[MIT](LICENSE). Rocket League is a trademark of Psyonix and Epic Games.
