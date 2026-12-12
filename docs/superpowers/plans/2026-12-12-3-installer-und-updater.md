# Installer und Updater: Bauplan 3 und 4

> **Für Agenten:** Pflicht-Skill beim Umsetzen: superpowers:executing-plans. Schritte sind als Häkchen geführt.

**Ziel:** Eine `.exe` von GitHub richtet alles ein, hält sich selbst aktuell und lässt sich sauber entfernen.

**Aufbau:** Dieselbe EXE ist Setup, Starter, Updater und Deinstallation. Das Addon steckt in der EXE. Fenster mit Slint, Arbeit in einem eigenen Thread. Das Addon im Hub fragt GitHub nach neuen Releases und zeigt die Meldung, ausgetauscht wird von der EXE.

**Design:** `docs/superpowers/specs/2026-12-12-rl-hub-ultimate-design.md`, Mockup `entwurf-3.html`

Es gelten die Regeln aus Bauplan 1. Dazu: Auf dem PC des Nutzers läuft nie ein Hub- oder BakkesMod-Installer zum Testen.

## Aufrufe der EXE

| Aufruf | Wirkung |
|---|---|
| ohne, mit `install.json` daneben | Hub starten |
| ohne, sonst | Assistent |
| `--update [--sprache de]` | Update-Fenster |
| `--nach-update` | Hub bei Bedarf nachziehen, dann starten |
| `--uninstall` | kopiert sich nach `%TEMP%` und ruft von dort `--entfernen <Ordner>` |
| `--entfernen <Ordner> [--still]` | fragt nach und entfernt, mit `--still` ohne Fenster |
| `--auffrischen` | packt nach einem Update das neue Addon aus |
| `--bilder <Ordner>` | nur mit dem Feature `bilder`: speichert alle Fenster als Bild |
| `--silent <Ordner> [erweiterung] [--sprache de]` | ohne Fenster, für Tests und GitHub Actions |

## Dateien

| Datei | Aufgabe |
|---|---|
| `src/bestandteile.rs` | Hub und BakkesMod: Version, Adresse, Größe, SHA-256 |
| `src/laden.rs` | fortsetzbarer Download mit Prüfsumme |
| `src/verknuepfung.rs` | `.lnk` lesen und schreiben, Desktop, Startmenü, Taskleiste |
| `src/installation.rs` | `install.json`, Dateien, Windows-Eintrag, Einrichten und Entfernen |
| `src/aktualisierung.rs` | neuestes Release lesen, EXE tauschen |
| `src/texte.rs`, `src/texte.json` | sechs Sprachen |
| `src/fenster.rs`, `ui/fenster.slint` | Assistent und kleines Fenster für Update und Deinstallation |
| `addon/updater.js` | Release prüfen, Meldung im Hub, EXE rufen |

## Worauf es beim Prüfen ankommt

1. Download bricht ab, der nächste Versuch macht weiter. Eine falsche Prüfsumme führt nie zum Ausführen.
2. Administratorrechte für BakkesMod abgelehnt: Die Installation läuft zu Ende und sagt, was fehlt.
3. Erweiterung einrichten, umstellen, entfernen: Jede Verknüpfung hat am Ende ihr altes Ziel.
4. Update scheitert mittendrin: Die alte Version startet weiter.
5. Im Installationsordner liegen fremde Dateien: Die Deinstallation lässt sie liegen.

### Aufgabe 1: Download, Verknüpfungen, Installation ohne Fenster
- [x] Tests mit lokalem Server, Temp-Ordnern und echten `.lnk`-Dateien im Temp-Ordner
- [x] `--silent` richtet in einen Temp-Ordner ein, Entfernen stellt alles zurück

### Aufgabe 2: Fenster
- [x] Assistent mit und ohne vorhandenen Hub, Erweiterung, Abbruch, Fehler, Fertig
- [x] Kleines Fenster für Update und Deinstallation
- [x] Bilder jeder Seite ohne sichtbares Fenster, Vergleich mit dem Mockup, alle sechs Sprachen

### Aufgabe 3: Updater
- [x] Release lesen, Versionen vergleichen, EXE tauschen und zurückrollen
- [x] Meldung im Hub, während eines Matches gesperrt
- [x] Eigener Name und eigenes Symbol bei der Vollinstallation

### Aufgabe 4: Veröffentlichung
- [x] README, Lizenz, GitHub Actions: Tests bei jedem Push, Release-Entwurf bei einem Versions-Tag
- [x] Stille Installation auf leerem Windows in GitHub Actions
