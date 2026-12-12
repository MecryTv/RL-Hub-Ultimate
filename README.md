<p align="center">
  <img src="docs/readme-logo.png" alt="RL Hub Ultimate" width="520">
</p>

# RL Hub Ultimate

Meine eigene Version des **RL Career Hub** für Rocket League. Sie startet den normalen Hub und bringt ein paar Dinge mit, die mir gefehlt haben.

> Inoffizielles Fanprojekt. Nicht von STA & Elekid, Psyonix oder Epic Games.

## Was dazukommt

- **Profil:** Ein Klick auf dein Namensschild zeigt deine besten Plätze, Statistik, Auszeichnungen und Stationen, dazu alles über dein Team.
- **Titel zum Auswählen:** Du bestimmst, welcher verdiente Titel im Spiel unter deinem Namen steht. Neu sind Titel für RLCS 1v1 und 2v2, vom Contender bis zum World Champion.
- **Blau oder Orange (noch ausgeschaltet):** Vor jeder Serie wird ausgelost, auf welcher Seite du spielst. So siehst du auch die anderen Car-Presets. Eingeschaltet wird das, sobald ein echtes Match auf Orange nachweislich richtig gezählt wurde.
- **Updates:** Gibt es eine neue Version, meldet sich der Hub. Ein Klick genügt.
- **Sechs Sprachen:** Deutsch, Englisch, Spanisch, Portugiesisch (Brasilien), Französisch und Arabisch, immer passend zur Einstellung im Hub.

## Installieren

Noch gibt es kein Release, die erste Version wird gerade getestet. Danach geht es so:

1. `RL-Hub-Ultimate-Setup.exe` von der [Release-Seite](https://github.com/MecryTv/RL-Hub-Ultimate/releases/latest) laden und starten.
2. Sprache wählen und den Schritten folgen.

Mehr brauchst du nicht: Fehlen der RL Career Hub oder BakkesMod, lädt das Setup beide von ihren offiziellen Seiten und richtet sie mit ein. Für BakkesMod fragt Windows einmal nach Administratorrechten, danach öffnet es sich von selbst. Nötig sind Windows 10 oder 11, Rocket League und Internet.

**Windows warnt beim ersten Start?** „Der Computer wurde durch Windows geschützt“ erscheint, weil die Datei nicht kostenpflichtig signiert ist. Über „Weitere Informationen“ und „Trotzdem ausführen“ geht es weiter. Die Prüfsumme (SHA-256) steht bei jedem Release neben der Datei.

### Vollinstallation oder Erweiterung

Hast du den RL Career Hub schon, kannst du wählen:

| | Vollinstallation | Erweiterung |
|---|---|---|
| Name und Symbol | RL Hub Ultimate | bleibt RL Career Hub |
| Dein bisheriger Hub | startet über sein Symbol weiter ohne Zusatz | startet über sein Symbol mit allen Funktionen |
| Sprache | die im Setup gewählte, für den ganzen Hub | die im Hub eingestellte |
| Spielstände | dieselben | dieselben |

Umstellen geht jederzeit: einfach das Setup noch einmal starten. Entfernen kannst du RL Hub Ultimate in Windows unter „Apps“. Hub, BakkesMod und Spielstände bleiben dabei erhalten.

## Wie es funktioniert

RL Hub Ultimate ändert keine Datei des RL Career Hub. Es startet ihn, lädt seine Funktionen dazu und beendet sich wieder. Danach läuft kein zusätzliches Programm. Passt eine Funktion nicht zur Hub-Version, schaltet sich nur diese Funktion ab. Was geladen wurde, steht in `log.txt` im Installationsordner.

Der Hub selbst gehört STA & Elekid. Er ist hier nicht enthalten, das Setup lädt ihn von [Elekid123/RLCareerHub-releases](https://github.com/Elekid123/RLCareerHub-releases/releases).

## Selbst bauen

Nötig sind [Rust](https://rustup.rs) mit den C++-Build-Tools von Visual Studio und für die Tests [Node.js](https://nodejs.org) ab Version 22.

```powershell
cargo build --release
cargo test
node --test "test/*.test.js"
```

Das fertige Programm liegt in `target\release\rl-hub-ultimate.exe`. Es ist Setup, Starter und Updater zugleich, das Addon aus `addon/` steckt darin.

### Neue Version veröffentlichen

1. Version in `Cargo.toml` erhöhen. Für einen neuen RL Career Hub auch `src/bestandteile.rs` und `addon/hub-version.json` anpassen.
2. Einen Tag wie `v0.2.0` hochladen. GitHub baut die Datei und legt ein Release als Entwurf an.
3. Den Entwurf prüfen und veröffentlichen. Erst dann melden sich die installierten Versionen. Die ersten drei Punkte aus dem Text erscheinen in der Meldung.

## Dank

- [RL Career Hub](https://github.com/Elekid123/RLCareerHub-releases) von STA & Elekid, ohne den es das hier nicht gäbe
- [BakkesMod](https://bakkesmod.com), [RLBot](https://rlbot.org)

[![Made with Slint](https://raw.githubusercontent.com/slint-ui/slint/master/logo/MadeWithSlint-logo-dark.svg)](https://slint.dev)

## Lizenz

[MIT](LICENSE). Rocket League ist eine Marke von Psyonix und Epic Games.
