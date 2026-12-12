# Profil, Titel und Sprachen: Bauplan 2 von 4

> **Für Agenten:** Pflicht-Skill beim Umsetzen: superpowers:executing-plans. Schritte sind als Häkchen geführt.

**Ziel:** Ein Klick aufs Namensschild öffnet das Profil mit Ich, Team und Titel. Verdiente Titel, auch für 1v1 und 2v2, sind wählbar und stehen im Spiel unter dem Namen.

**Aufbau:** `addon/karriere.js` rechnet aus dem Spielstand alles aus, was das Profil zeigt, ohne Nebenwirkung und ohne Sprache. Dieselbe Datei läuft im Hauptprozess (Titel fürs Spiel) und im Hub-Fenster (Anzeige). `addon/profil.js` baut das Fenster, `addon/titel.js` hängt die Wahl an den Hub.

**Design:** `docs/superpowers/specs/2026-12-12-rl-hub-ultimate-design.md`, Mockups `entwurf-3.html` (Ich, Team) und `titel-3.html` (Titel)

Es gelten die Regeln aus Bauplan 1. Dazu: Text kommt nur über `textContent` in die Seite, nie über `innerHTML`, denn Namen stammen aus dem Spielstand.

## Was der Hub dafür bietet

Nachgelesen an 0.2.0-beta.38, im Hub-Fenster:

| Stelle | Inhalt |
|---|---|
| `S.career` | ganzer Spielstand, `seasonHistory` nur als Übersicht |
| `window.hub.getSeasonHistory(n)` | vollständiges Archiv einer Saison |
| `S.social.profile` | `avatar`, `banner` |
| `S.player` | `rating`, `trust` |
| `logoSrc(logo)`, `photoOf(id)` | Bilder von Clubs und Spielern |
| `window.hub.lockerSave(locker)` | speichert unter anderem `title` im Spielstand |
| `window.I18N` | `getLanguage()`, `tl(text, werte)`, `ordinal(n)`, `localeOf(code)`, `dir()` |

Die Titelauswahl des Hubs ist in dieser Version abgeschaltet. Er übergibt `engine.matchTitleLines` eine Kopie des Spielstands mit `locker: null` und nimmt dadurch immer den höchsten Titel. Direkt davor ruft er `engine.teamById` mit dem echten Spielstand auf.

## Worauf es beim Prüfen ankommt

1. Vereinswechsel mitten in der Saison: Plätze stehen beim richtigen Club. (Aufgabe 1)
2. Der Spielstand enthält in `regionEvents` noch Turniere der Vorsaison: Sie zählen nicht doppelt. (Aufgabe 1)
3. Neue Karriere ohne ein einziges Turnier und Manager-Karriere ohne eigenen Spieler: Das Fenster öffnet ohne Fehler. (Aufgabe 1 und 3)
4. Ein gewählter Titel, den es nicht mehr gibt, etwa nach dem Laden eines anderen Spielstands: Der Hub nimmt wieder den höchsten. (Aufgabe 2)
5. Namen mit HTML-Zeichen stehen als Text da. (Aufgabe 3)

---

### Aufgabe 1: Karriere auswerten

**Dateien:** neu `addon/karriere.js`, Tests `test/karriere.test.js`, `test/spielstand.js` (kleiner erfundener Spielstand)

**Schnittstellen**
- `profil(state, archiv) -> { ich, team, titel }`, `ich` und `titel` sind `null` ohne eigenen Spieler
- `ich.plaetze`: feste Reihenfolge `worlds1v1, worlds2v2, open, major, worlds, lcq`, je `{ art, platz, anzahl, clubs: [{ name, anzahl }], name, saison, partner }`, `platz: null` ohne Teilnahme
- `ich.statistik`: `{ saison, karriere, duelle }`, je `{ games, wins, mvps, goals, shots, assists, saves }`, `karriere` ist Vergangenes plus laufende Saison
- `ich.auszeichnungen`: `[{ saison, anzahl }]`, neueste zuerst
- `ich.stationen`: `[{ club, logo, saisonVon, bis, aktuell }]`, neueste zuerst
- `team`: `{ club, rang, rangRegion, punkte, kader, plaetze, turniere, laeuft }`
- `titel`: `[{ key, id, text, modus, stufe, jahr, saison, turnier }]`, zeitlich sortiert
- `duelTitel(state, archiv) -> titel` nur 1v1 und 2v2

- [x] Tests für jeden Punkt oben, dazu Fall 1 bis 3
- [x] Umsetzen, Tests bestehen
- [x] Gegen den echten Spielstand lesen und mit den bekannten Zahlen vergleichen

### Aufgabe 2: Titel ins Spiel bringen

**Dateien:** neu `addon/titel.js`, Test `test/titel.test.js`, Anbindung in `addon/main.js`

**Schnittstellen**
- `aktivieren({ engine, titles })`
- Schlüssel: 3v3 wie im Hub (`k:regional_champion:2027:`), Duelle `rlhu:1v1:worlds_champion:2027`

- [x] Tests: 3v3-Titel über den Schlüssel, 1v1-Titel ersetzt die Zeile `@you`, unbekannter Schlüssel lässt den Hub entscheiden, ohne Wahl bleibt alles gleich, Titel der Bots bleiben gleich
- [x] Umsetzen, gegen die echten Module prüfen

### Aufgabe 3: Profilfenster

**Dateien:** neu `addon/profil.js`, `addon/profil.css`, `addon/sprachen.js`

- [x] Fenster mit Ich, Team, Titel nach den Mockups; Klick aufs Namensschild, Enter und Leertaste öffnen; ×, Escape und Klick daneben schließen; der Fokus kehrt zurück
- [x] Größe folgt dem Hub-Fenster, gezeichnet für 1280 mal 720
- [x] Titel: Karte, Nachbarkarten, Karriereweg, Pfeile, Pfeiltasten, Mausrad, „Diesen Titel tragen“
- [x] Sechs Sprachen, Arabisch von rechts nach links, Wechsel wirkt sofort
- [x] Unsichtbar mit echtem Spielstand und echtem Wörterbuch prüfen: alle Reiter in allen Sprachen ohne Überlauf, Bilder mit den Mockups vergleichen
