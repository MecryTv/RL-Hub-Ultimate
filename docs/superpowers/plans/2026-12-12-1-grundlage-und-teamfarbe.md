# Grundlage und Teamfarbe: Bauplan 1 von 4

> **Für Agenten:** Pflicht-Skill beim Umsetzen: superpowers:executing-plans (oder superpowers:subagent-driven-development). Schritte sind als Häkchen geführt.

**Ziel:** `RL Hub Ultimate.exe` startet den installierten RL Career Hub, lädt das Addon, zeigt die Kennzeichnung und lost die Teamfarbe pro Serie aus.

**Aufbau:** Ein Rust-Programm startet den Hub mit geöffnetem Inspector auf einem freien lokalen Port, lädt darüber `addon/main.js` in den Hauptprozess und beendet sich. Das Addon schließt den Inspector und hängt sich an die Module des Hubs, ohne Dateien des Hubs zu ändern. Die Teamfarbe tauscht die Seiten in den Dateien, die der Hub für ein Match schreibt, und in zwei Modulen, die Autos und Punktezeile vorbereiten.

**Werkzeuge:** Rust stable (MSVC), `tungstenite` (ohne TLS), `serde_json`; JavaScript ohne Abhängigkeiten, Tests mit `node --test`.

**Design:** `docs/superpowers/specs/2026-12-12-rl-hub-ultimate-design.md`

## Die vier Pläne

| Plan | Inhalt | Ergebnis |
|---|---|---|
| 1 (dieser) | Start, Addon-Grundlage, Kennzeichnung, Teamfarbe | Hub läuft mit Zusatz, Testmatch auf Orange |
| 2 | Profil mit Ich, Team, Titel; 1v1- und 2v2-Titel; sechs Sprachen | Namensschild ist anklickbar |
| 3 | Installer mit beiden Arten, Deinstallation | eine `.exe` richtet alles ein |
| 4 | Updater, GitHub Actions, README, Release 0.1.0 | Version 0.1.0 als Entwurf auf GitHub |

Plan 2 bis 4 entstehen jeweils, wenn der vorherige steht.

## Überall gültig

- Code, Bilder und Logos des Hubs kommen nie ins Repo. Auch keine Auszüge in Kommentaren oder Tests.
- Keine Datei im Ordner des Hubs wird verändert.
- Der Spielstand wird nur gelesen.
- Fällt eine Funktion aus, läuft der Hub ohne sie weiter.
- Getestete Hub-Version: `0.2.0-beta.38`. Die Teamfarbe läuft nur mit ihr.
- Läuft Rocket League im Vollbild, öffnet nichts ein Fenster im Vordergrund.
- Tests und Builds laufen über `python ~/.claude/skills/ram-bremse/scripts/ram.py run --`, höchstens 4 Worker.
- Kommentare und Meldungen auf Deutsch. Commit-Form `feat(W-0001): …`.

## Worauf es beim Prüfen ankommt

Fälle, die das Design nur andeutet und an denen jemand hängen bleiben kann:

1. Der Hub stürzt mitten in einem Match auf Orange ab und startet ohne Zusatz: Das Ergebnis zählt trotzdem richtig. (Aufgabe 3 und 5)
2. Eine Best-of-5-Serie mit Neustart zwischen den Spielen: Die Farbe bleibt gleich. (Aufgabe 2)
3. Zugeschautes Match: Es bleibt auf Blau, weil der Hub dort fest Team 0 als eigenes nimmt. (Aufgabe 3)
4. Hub-Version ungetestet oder eine Stelle im Hub fehlt: keine Teamfarbe, aber alles andere. (Aufgabe 4)
5. Der Hub läuft schon, oder sein Pfad enthält Leerzeichen und Umlaute: klare Meldung statt stillem Abbruch. (Aufgabe 1)

## Dateien

| Datei | Aufgabe |
|---|---|
| `Cargo.toml` | Paket `rl-hub-ultimate`, Programmsymbol über `build.rs` |
| `src/main.rs` | Aufruf auswerten, Meldungen zeigen |
| `src/hub.rs` | Hub finden, Version lesen, prüfen, ob er läuft |
| `src/anhaengen.rs` | Hub starten, Inspector ansprechen, Addon laden |
| `addon/main.js` | Einstieg im Hauptprozess, lädt Funktionen einzeln |
| `addon/seiten.js` | Auslosung und Umrechnung der Dateien, ohne Nebenwirkung |
| `addon/teamfarbe.js` | hängt `seiten.js` an den Hub |
| `addon/ui.js`, `addon/ui.css` | Kennzeichnung im Hub-Fenster |
| `addon/hub-version.json` | `{ "getestet": "0.2.0-beta.38" }` |
| `test/*.test.js` | Tests für das Addon |

## Was der Hub an Schnittstellen bietet

Nachgelesen an 0.2.0-beta.38. Alle Aufrufe im Hauptprozess laufen über das Modulobjekt, lassen sich also von außen umhüllen.

| Stelle | Verhalten |
|---|---|
| `engine/league.js` `userSideId(state, fx)` | wird vor jedem Bau der Autos und vor jedem Autowechsel mit dem Match aufgerufen |
| `setup/presets.js` `dress(livery, preset, team, opt)`, `onAnotherBody(name, carId, team)` | wählen das Auto-Preset nach Team 0 oder 1 |
| `setup/scorebug.js` `specFor({ state, fx, … })` | liefert `left` (eigenes Team) und `right` (Gegner). Der linke Kasten heißt `blue` |
| `<userData>/rlbot_match.json` | `cars[].team`, eigener Spieler `type: "human"`. Wird über `fs.writeFileSync` geschrieben und vor jedem weiteren Spiel mit `fs.readFileSync` gelesen |
| `<BakkesMod>/data/rlcareermode/kickoff.json` | `teams["1"]` sind die Anstoß-Stile des Gegners, geschrieben mit `fs.writeFileSync` |
| `last_result.json` | Der Hub ordnet die Spieler über das Team des Spielers mit `me: true` zu. Ohne `me` (Zuschauen) gilt Team 0 als eigenes |

---

### Aufgabe 1: Hub finden und mit Addon starten

**Dateien:** neu `Cargo.toml`, `build.rs`, `src/main.rs`, `src/hub.rs`, `src/anhaengen.rs`, `assets/icon.ico` (aus `assets/logo.svg`, für 16 bis 40 Pixel `assets/logo-klein.svg`), `addon/main.js` (vorerst nur Log)

**Schnittstellen**
- `hub::finden(argument: Option<PathBuf>) -> Option<PathBuf>`: Reihenfolge Argument, Deinstallationseintrag unter `HKCU` und `HKLM` mit `DisplayName`, der mit `RL Career Hub` beginnt (Ordner aus `UninstallString`, `InstallLocation` ist leer), `%LOCALAPPDATA%\Programs\RL Career Hub`, `C:\Program Files\RL Career Hub`. Liefert den Pfad zu `RL Career Hub.exe`.
- `hub::pfad_aus_uninstall(s: &str) -> Option<PathBuf>`
- `hub::laeuft() -> bool`
- `anhaengen::ausdruck(addon: &Path) -> String`
- `anhaengen::starten(hub: &Path, addon: &Path) -> Result<(), String>`
- `addon/main.js` exportiert `attach({ ordner }) -> "ok" | "schon da"`

- [x] Tests schreiben, in `src/hub.rs` und `src/anhaengen.rs`:

```rust
assert_eq!(pfad_aus_uninstall(r#""D:\RLCareer\RL Career Hub\Uninstall RL Career Hub.exe" /currentuser"#),
           Some(PathBuf::from(r"D:\RLCareer\RL Career Hub\RL Career Hub.exe")));
assert_eq!(pfad_aus_uninstall(r"C:\Spiele\Überordner\Uninstall RL Career Hub.exe"),
           Some(PathBuf::from(r"C:\Spiele\Überordner\RL Career Hub.exe")));
assert_eq!(pfad_aus_uninstall(""), None);
// Pfade mit Backslash, Anführungszeichen und Umlaut landen als gültige Zeichenkette im Ausdruck
assert!(ausdruck(Path::new(r"D:\Spiele\Für 'mich'\addon")).contains(r#""D:\\Spiele\\Für 'mich'\\addon\\main.js""#));
```

- [x] `cargo test` schlägt fehl, weil die Funktionen fehlen
- [x] `hub.rs` und `anhaengen.rs` umsetzen. `starten` sucht einen freien Port auf `127.0.0.1`, startet den Hub mit `--inspect=127.0.0.1:<port>` und seinem eigenen Ordner als Arbeitsordner, holt `webSocketDebuggerUrl` von `/json/list` (bis 30 s, alle 100 ms) und schickt `Runtime.evaluate` mit `includeCommandLineAPI: true`, bis das Ergebnis `ok` oder `schon da` ist (bis 30 s). `ELECTRON_RUN_AS_NODE` wird aus der Umgebung des Hubs entfernt.
- [x] `main.rs`: Ohne Hub, bei laufendem Hub und bei Fehlern je eine Meldung (`MessageBoxW`), kein Konsolenfenster (`windows_subsystem = "windows"`). Läuft der Hub schon: „Der RL Career Hub läuft schon. Schließ ihn und starte RL Hub Ultimate noch einmal.“
- [x] `cargo test` besteht, `cargo clippy -- -D warnings` ist sauber

### Aufgabe 2: Auslosung und Umrechnung

**Dateien:** neu `addon/seiten.js`, Test `test/seiten.test.js`

**Schnittstellen**
- `orange(state, fx) -> boolean`: aus `state.startDate` und `fx.id`, FNV-1a mit 32 Bit, danach gemischt, oberstes Bit. Immer `false` bei `fx.spectating` oder ohne `state.userPlayerId`.
- `tauscheAutos(spec) -> spec`: neue Kopie, `team` 0 und 1 vertauscht, `ultimateOrange: true` gesetzt oder entfernt
- `tauscheAnstoss(daten) -> daten`: Schlüssel `"0"` und `"1"` in `teams` vertauscht
- `tauschePunktezeile(spec) -> spec`: `left` und `right` vertauscht

- [x] Tests:

```js
test('gleiche Serie, gleiche Farbe', () => { for (let i = 0; i < 50; i++) assert.equal(orange(s, { id: 3518 }), orange(s, { id: 3518 })); });
test('ungefähr 50 zu 50 und nicht abwechselnd', () => {
  const r = Array.from({ length: 2000 }, (_, i) => orange(s, { id: 3000 + i }));
  const n = r.filter(Boolean).length; assert.ok(n > 900 && n < 1100, String(n));
  const wechsel = r.filter((x, i) => i && x !== r[i - 1]).length; assert.ok(wechsel > 850 && wechsel < 1150, String(wechsel));
});
test('Zuschauen bleibt Blau', () => { for (let i = 0; i < 200; i++) assert.equal(orange(s, { id: i, spectating: true }), false); });
test('Autos hin und zurück', () => {
  const a = { map: 'x', cars: [{ type: 'human', team: 0 }, { type: 'rlbot', team: 1, name: 'B' }] };
  const b = tauscheAutos(a);
  assert.deepEqual(b.cars.map((c) => c.team), [1, 0]); assert.equal(b.ultimateOrange, true);
  assert.deepEqual(tauscheAutos(b), a); assert.equal(a.cars[0].team, 0);
});
test('Anstoß', () => assert.deepEqual(tauscheAnstoss({ seed: 1, teams: { 1: { lean: 'x' } } }), { seed: 1, teams: { 0: { lean: 'x' } } }));
test('Punktezeile', () => assert.deepEqual(tauschePunktezeile({ game: 1, left: 'MIB', right: 'M80' }), { game: 1, left: 'M80', right: 'MIB' }));
```

- [x] `node --test test/seiten.test.js` schlägt fehl
- [x] `seiten.js` umsetzen, Test besteht

### Aufgabe 3: Teamfarbe am Hub

**Dateien:** neu `addon/teamfarbe.js`, Test `test/teamfarbe.test.js`

**Schnittstellen**
- `aktivieren({ engine, presets, scorebug, fs, matchDatei, anstossDatei, log }) -> void`, wirft bei fehlender Funktion, bevor irgendetwas umhüllt ist
- nutzt alle Funktionen aus `seiten.js`

Verhalten:
- `userSideId(state, fx)` merkt sich das Match, wenn `state.pendingMatch === fx.id`.
- Ist für das gemerkte Match Orange gelost: `presets.dress` und `presets.onAnotherBody` bekommen das andere Team, `scorebug.specFor` liefert vertauschte Seiten (dort zählt das übergebene `fx`).
- `fs.writeFileSync(matchDatei, …)`: Enthält die Vorgabe ein Auto `type: "human"` und ist Orange gelost, landet die getauschte Fassung auf der Platte. `fs.readFileSync(matchDatei, …)`: Trägt die Datei `ultimateOrange`, bekommt der Hub sie zurückgetauscht. Der Vergleich der Pfade ist unabhängig von Groß- und Kleinschreibung.
- `fs.writeFileSync(anstossDatei, …)` tauscht die Schlüssel.
- Alles andere geht unverändert durch, auch Buffer, andere Pfade und kaputtes JSON.
- Wirft eine eigene Umrechnung, wird sie protokolliert und der unveränderte Aufruf läuft.

- [x] Tests mit nachgebauten Modulen und `fs` im Temp-Ordner: Ablauf Spiel 1 schreiben, Datei auf der Platte zeigt `human` in Team 1, Rücklesen zeigt Team 0; `dress` bekommt für eigene Mitspieler Team 1 und für Gegner Team 0; Match mit Blau bleibt Byte für Byte gleich; fremder Pfad bleibt gleich; Zuschauen bleibt gleich; fehlt `presets.dress`, wirft `aktivieren` und `fs.writeFileSync` ist noch das alte
- [x] Test zum Absturz: Die Datei von der Platte ohne Addon gelesen ist gültiges JSON mit denselben Autos, nur getauscht. Das Ergebnis rechnet der Hub über `me` zu, es braucht keinen Rücktausch.
- [x] Umsetzen, Tests bestehen

### Aufgabe 4: Addon-Einstieg und Kennzeichnung

**Dateien:** `addon/main.js`, neu `addon/ui.js`, `addon/ui.css`, `addon/hub-version.json`, Test `test/main.test.js`

**Schnittstellen**
- `attach({ ordner })`: merkt sich den Start auf `globalThis`, wartet alle 200 ms auf `engine/league.js`, `setup/presets.js` und `setup/scorebug.js` im `require`-Cache und schließt den Inspector nach 1 s
- `funktionen(liste, log)`: führt jede Funktion einzeln aus, ein Fehler stoppt nur diese
- `darfTeamfarbe(version, getestet) -> boolean`
- Protokoll: `<ordner>\..\log.txt`, beim Start gekürzt, wenn größer als 1 MB

Kennzeichnung: Im Hauptfenster (`renderer/index.html`) bekommt `.version-label` ein `<b class="rlhu-marke" data-text="RL Hub Ultimate">`, bei der Erweiterung `+ Ultimate` (Art aus `install.json`, sonst Vollinstallation). Text per `textContent`, Stil aus `entwurf-3.html`: Farbe `#8ef0ff`, drei Schatten in `#38e2ff` und `#1f7bff`, Lichtstreifen alle 7 s, aus bei `prefers-reduced-motion`.

- [x] Tests: Eine werfende Funktion stoppt die nächste nicht und steht im Protokoll; `darfTeamfarbe('0.2.0-beta.38', '0.2.0-beta.38')` ist wahr, `darfTeamfarbe('0.2.0-beta.39', '0.2.0-beta.38')` falsch; zweimal `attach` liefert `schon da`
- [x] Umsetzen, Tests bestehen
- [x] Kennzeichnung unsichtbar im Headless-Browser gegen den Entwurf vergleichen

### Aufgabe 5: Testmatch mit dem Nutzer

**Vorbereitung**
- [ ] Spielstand nach `D:\RLCareer\Spielstand-Sicherung <Datum> vor Testmatch` kopieren
- [x] Schalter für den Test: Umgebungsvariable `RLHU_FARBE=orange` oder `blau` erzwingt die Seite, `Testmatch Orange.cmd` im Projektordner, sichert vorher den Spielstand

**Im Spiel prüfen**, jedes mit Ja oder Nein in der Aufgabe festhalten:
- [ ] Du startest auf Orange und bleibst dort
- [ ] Mitspieler sind bei dir, Gegner auf Blau
- [ ] Namen und Logos in der Punktezeile stehen auf der richtigen Seite, die Tore zählen beim richtigen Team
- [ ] Anzeigetafel zeigt die richtigen Teamnamen, Titel und Bilder
- [ ] Taktik und Anstoß-Rufe wirken auf dein Team
- [ ] Nach dem Spiel stimmen Ergebnis, Tore und Statistik im Hub
- [ ] Zweites Spiel der Serie: wieder Orange, Serienstand richtig
- [ ] Ein verlorenes oder ein mit Verlängerung beendetes Spiel zählt richtig

**Danach**
- [ ] Alles Ja: Auslosung scharf schalten. Ein Nein: Ursache suchen, sonst nach Design die Funktion für diese Spielart abschalten und den Nutzer entscheiden lassen.
