# RL Hub Ultimate 0.1.0

Stand 2026-12-12, Aufgabe W-0001. Status: vom Nutzer freigegeben am 2026-12-12, samt Titel-Reiter.

Legende: **[Nutzer]** hat der Nutzer so entschieden. **[Vorschlag]** ist von Claude ergänzt und mit diesem Dokument zur Abnahme gestellt.

## Worum es geht

RL Hub Ultimate ist die eigene Version des RL Career Hub von MecryTv. Wer sie will, lädt eine `.exe` von GitHub, klickt sich durch wenige Schritte und hat alles, was dazugehört. Wer den RL Career Hub schon benutzt, kann ihn stattdessen nur erweitern und startet ihn weiter wie gewohnt.

Der Nutzer wollte ausdrücklich die schlanke Fassung: den normalen Hub plus wenige eigene Funktionen. Aus RL Career+ wird nichts übernommen.

## Ziele

1. Installer als eine `.exe`, Assistent Schritt für Schritt, installiert auch den RL Career Hub. Wer den Hub schon hat, wählt zwischen Vollinstallation und Erweiterung. [Nutzer]
2. Updater, der neue Releases selbst erkennt, meldet und nach einem Klick installiert. [Nutzer]
3. Zufällige Teamfarbe, auch für den Nutzer selbst. [Nutzer]
4. Profilfenster hinter dem Namensschild mit den Reitern Ich, Team und Titel. [Nutzer]
5. Titel für RLCS 1v1 und 2v2. [Nutzer]
6. „RL Hub Ultimate“ in Hellblau mit Glow unter der Versionsnummer. [Nutzer]
7. Alle Texte folgen der Sprache, die im Hub eingestellt ist. [Nutzer]

## Was es nicht wird

- Kein selbst getippter Titel. [Nutzer]
- Keine Funktionen aus RL Career+ (Overlay, Crowd, EWC, Pro Life und so weiter).
- Keine Änderung an den Dateien des Hubs und keine am Spielstand, außer dem gewählten Titel. Das gilt auch für die Erweiterung, sie ändert nur Verknüpfungen.
- Kein macOS, kein Linux.

## Was nie passieren darf

- Code, Bilder oder Logos aus dem Hub landen im öffentlichen Repo. Das gilt auch für Screenshots in der README, auf denen Club-Logos oder Spielerfotos zu sehen sind.
- Ein Match wird mit vertauschtem Ergebnis gezählt.
- Ein Spielstand geht verloren.
- Der Hub startet nicht mehr, weil eine Zusatzfunktion kaputt ist.
- Ein Fenster holt sich den Vordergrund, während Rocket League im Vollbild läuft.

## Was der Bauende wissen muss

Geprüft am RL Career Hub 0.2.0-beta.38:

- Der Hub ist eine Electron-App von STA & Elekid, Closed Source, verschleierter Code, keine Lizenz. Releases liegen öffentlich unter `Elekid123/RLCareerHub-releases`. `beta/build-config.json` steht auf `accessMode: public`. Der frühere Beta-Key dürfte damit entfallen, das ist auf einem frischen System zu prüfen.
- Der offizielle Installer ist ein NSIS-Paket von electron-builder (278 MB) und läuft still mit `/S /currentuser /D=<Ordner>` (`/D=` als letztes Argument, ohne Anführungszeichen). Es gibt pro Windows-Benutzer nur eine Installation: Ein zweiter Ordner würde die vorhandene ersetzen.
- Der Hub lässt sich mit `--inspect=<Port>` starten. Darüber kann man im Hauptprozess ein eigenes Modul laden und den Inspector wieder schließen. Die alte Version (privates Repo `MecryTv/RL-Career-Hub`, `src/launcher.js`, `src/inproc.js`) macht das seit beta.36 so und taugt als Nachschlagewerk.
- Die Module des Hubs sind im Hauptprozess über den `require`-Cache erreichbar, etwa `engine/league.js` und `engine/titles.js` (Export `choices`, `chosen`, `matchLines`).
- Im Hub-Fenster gibt es `window.I18N` mit `getLanguage()`, `setLanguage()`, `tl(text)` und `dir()`. Sprachen: Englisch, Deutsch, Spanisch, Portugiesisch, Französisch, Arabisch (von rechts nach links).
- BakkesMod ist nötig, damit Ergebnisse gezählt werden. Offizielles Setup: `BakkesModSetup.exe` (11 MB) unter `bakkesmodorg/BakkesModInjectorCpp`. Es braucht Administratorrechte.
- Die Bots, PyTorch und alles Weitere richtet der Hub selbst in seinem Einrichten-Reiter ein. Das bleibt so.

## Wege, die zur Wahl standen

**Wie RL Hub Ultimate und der Hub zusammenkommen**

1. **Zusatz zum offiziellen Hub (gewählt).** Der Installer holt den Hub beim Installieren von der offiziellen Release-Seite, RL Hub Ultimate lädt sich beim Start dazu. Der Nutzer merkt davon nichts außer dem Download. Nachteil: Ändert ein Hub-Update wichtige Stellen, muss nachgezogen werden.
2. **Hub in die `.exe` einpacken.** Gleiches Ergebnis für den Spieler, auch ohne Internet. Dafür bräuchte es die Erlaubnis von STA & Elekid, denn das Repo ist öffentlich und der Hub hat keine Lizenz. Mit schriftlicher Erlaubnis ließe sich das später umstellen, ohne dass sich am Installer sonst etwas ändert.
3. **Alles selbst nachbauen.** Monate Arbeit für etwas, das es schon gibt.

Der Wunsch des Nutzers war „der Hub soll schon drin sein, sodass man nur meine Version installieren muss“. Weg 1 erfüllt den zweiten Teil wörtlich, den ersten durch den automatischen Download.

**Womit die Fenster gebaut werden**

1. **Rust mit Slint (gewählt).** Natives Fenster ohne Browser, kleine Datei, wenig RAM. Rahmenloses Fenster, Verläufe und Bilder sind vorgesehen. Gezeichnet wird mit dem Software-Renderer, der braucht keine Grafikkarte. Arabisch ist damit geprüft.
2. **Rust mit Tauri/WebView2.** Die Entwürfe ließen sich eins zu eins übernehmen, dafür läuft ein Browser mit. Der Nutzer wollte Rust gerade wegen des RAM-Verbrauchs.

## Aufbau

```
RL-Hub-Ultimate-Setup.exe   (von GitHub)
        |  installiert
        v
<Ordner>\RL Hub Ultimate.exe   gleiche Datei, startet den Hub und beendet sich
<Ordner>\addon\                JavaScript, das im Hub läuft
<Ordner>\install.json          Version, Art, Hub-Ordner, installierte Dateien, Sprache
<Ordner>\RL Career Hub\        nur, wenn vorher keiner da war
```

Ein Rust-Programm mit vier Aufgaben. Ohne `install.json` daneben zeigt es den Assistenten, sonst startet es den Hub. `--update` und `--uninstall` gehören dazu, `--silent <Ordner>` für Tests. [Vorschlag]

### Installer

Entwurf B, siehe Mockup. Die allererste Frage ist die Sprache, voreingestellt ist immer Englisch. [Nutzer] Danach folgen Ordner, Verknüpfungen, Installieren und Fertig. Ist schon ein Hub da, kommt nach der Sprache der Schritt „Art“:

| | Vollinstallation | Erweiterung |
|---|---|---|
| Gedacht für | eine eigene App | alle, die ihren RL Career Hub behalten wollen |
| Name und Symbol | RL Hub Ultimate, auch im Fenstertitel und in der Taskleiste | RL Career Hub, alles wie bisher |
| Verknüpfungen | eigene auf Desktop und im Startmenü, wählbar | keine neuen, die vorhandenen des Hubs starten ihn jetzt mit den Funktionen |
| Der vorhandene Hub | startet über sein eigenes Symbol weiter ohne Zusatz | startet über sein Symbol mit Zusatz |
| Unter der Versionsnummer | „RL Hub Ultimate“ | „+ Ultimate“ [Vorschlag] |
| Sprache | Die gewählte gilt für alles, auch für den Hub selbst. [Nutzer] | Es bleibt die Sprache, die im RL Career Hub eingestellt ist. [Nutzer] |
| Funktionen, Updates, Spielstände | gleich | gleich |

Vorausgewählt ist die Vollinstallation. Startet man das Setup später noch einmal, kann man umstellen. [Vorschlag]

Technisch unterscheiden sich beide nur in Verknüpfungen, Name und Symbol. Bei der Erweiterung zeigen die vorhandenen Verknüpfungen „RL Career Hub“ (Desktop, Startmenü, Taskleiste) auf das Programm von RL Hub Ultimate, mit dem Symbol des Hubs. Die alten Ziele stehen in `install.json` und kommen beim Deinstallieren zurück. Wer die `RL Career Hub.exe` direkt im Ordner startet, bekommt den Hub ohne Zusatz.

Die Schritte im Einzelnen:

1. **Ordner.** Installationsordner mit „Ändern“. Darunter, was dazugehört: RL Career Hub und BakkesMod, jeweils „schon da“ oder „wird geladen“ mit Größe.
   - Vorgabe: neben einem vorhandenen Hub, sonst `%LOCALAPPDATA%\Programs\RL Hub Ultimate`. Ein Ordner ohne Schreibrechte wird mit Hinweis abgelehnt.
2. **Verknüpfungen.** Desktop und Startmenü, beide vorausgewählt. Entfällt bei der Erweiterung.
3. **Installieren.** Fortschritt als Boost-Schweif mit rollendem Ball. Abbrechen lässt keine halbe Installation zurück.
4. **Fertig.** Häkchen „jetzt starten“.

Regeln:

- Ist ein Hub da, bleibt er in seinem Ordner. Ist er älter als die getestete Version, wird er dort aktualisiert. Ist er neuer, bleibt er unangetastet.
- Ist keiner da, kommt die getestete Version nach `<Ordner>\RL Career Hub`. Die Verknüpfungen, die der Hub-Installer dabei selbst anlegt, entfernt RL Hub Ultimate wieder, damit es nur ein Symbol gibt. Nach dem Deinstallieren steht der Hub dafür im Startmenü. [Vorschlag]
- Adresse, Größe und SHA-Prüfsumme des Hub-Installers und des BakkesMod-Setups stehen fest in der jeweiligen Version von RL Hub Ultimate. Stimmt die Prüfsumme nicht, wird nichts ausgeführt.
- BakkesMod läuft über sein offizielles Setup, Windows fragt dafür einmal nach Administratorrechten. Lehnt man ab, geht die Installation ohne BakkesMod weiter und Schritt 4 sagt, was fehlt.
- Ist die getestete Hub-Version nicht mehr online, nimmt der Installer die neueste offizielle und prüft sie mit der Prüfsumme, die GitHub zu deren Release nennt. Sie gilt dann als nicht getestet, siehe Teamfarbe.
- Fragt der Hub beim ersten Start doch nach einem Beta-Key, ist das seine eigene Abfrage. Der Installer fragt nie danach.
- Abgebrochene Downloads werden fortgesetzt.
- Rocket League selbst wird nicht installiert. Fehlt es, sagt Schritt 4 das.
- Eintrag unter Windows „Apps“. Die Deinstallation entfernt nur eigene Dateien. Hub, BakkesMod und Spielstände bleiben, das Fenster sagt das dazu. [Vorschlag]
- Die `.exe` ist nicht signiert, ein Zertifikat kostet jährlich Geld. Windows zeigt deshalb beim ersten Start „Der Computer wurde durch Windows geschützt“. Die README erklärt, wie man weiterkommt.

### Start

- Läuft der Hub schon, fragt RL Hub Ultimate, ob es ihn neu starten soll. Während eines Matches wird nicht neu gestartet.
- Es startet den Hub, lädt das Addon, schließt den Inspector und beendet sich. Danach läuft kein eigener Prozess mehr.
- Klappt das Laden nicht, läuft der Hub normal ohne Zusatz weiter, und eine Meldung sagt das.
- Jede Funktion prüft beim Laden, ob sie ihre Stellen im Hub findet. Wenn nicht, schaltet sich nur diese Funktion ab und schreibt es ins Protokoll (`<Ordner>\log.txt`).

### Updater

Abgenommen wie im Mockup.

- Prüft beim Hub-Start und danach stündlich das neueste normale Release von `MecryTv/RL-Hub-Ultimate`. Vorabversionen und Entwürfe zählen nicht.
- Meldung unten rechts im Hub: Version, die ersten Punkte aus dem Release-Text, „Jetzt aktualisieren“ und „Später“. „Später“ gilt bis zum nächsten Hub-Start.
- Während eines Matches ist „Jetzt aktualisieren“ gesperrt.
- Nach dem Klick: herunterladen, Prüfsumme gegen die Angabe von GitHub prüfen, Hub schließen, Dateien tauschen, neu starten. Braucht das Release einen neueren Hub, wird er im selben Durchgang aktualisiert.
- Geht etwas schief, bleibt die alte Version startbar.
- Die eigene Update-Funktion des Hubs bleibt, wie sie ist. Aktualisiert sich der Hub damit selbst, startet er danach einmal ohne Zusatz. Ab dem nächsten Start über die Verknüpfung ist alles wieder da. Schreibt der Hub-Installer dabei die Verknüpfungen neu, stellt RL Hub Ultimate die Erweiterung wieder her. [Vorschlag]

### Teamfarbe

Heute sitzt der Nutzer immer in Team 0, also Blau. Der Hub schreibt das in die Match-Vorgabe (`rlbot_match.json`, Feld `team` je Auto), das Plugin meldet das Ergebnis über `last_result.json` zurück (`teamGoals`, `oppGoals`, `team` je Spieler).

- Für jede Serie wird ausgelost, ob die eigene Mannschaft Blau oder Orange ist, 50 zu 50. Innerhalb einer Serie bleibt die Farbe, auch nach einem Neustart des Hubs. [Vorschlag]
- Die Auslosung hängt fest an der Serie, sie lässt sich also jederzeit neu ausrechnen und muss nicht gespeichert werden.
- Sie läuft nur mit einer Hub-Version, die für das jeweilige Release getestet wurde. Bei jeder anderen bleibt man Blau, alles Übrige funktioniert weiter. [Vorschlag]
- Das gilt für 3v3, 2v2 und 1v1 in der Karriere. Beim Zusehen bleibt es bei Blau, denn dort nimmt der Hub fest Team 0 als eigenes und würde das Ergebnis vertauschen. Trainings bleiben, wie sie sind.
- Getauscht werden müssen: die Teams der Autos, Namen und Farben auf der Anzeigetafel, die Punktezeile oben, Taktik- und Anstoßbefehle an das eigene Team. Das Ergebnis braucht keinen Rücktausch, der Hub ordnet es über den eigenen Spieler zu.
- Was dafür spricht, dass es geht: Das Plugin führt die Seite als Angabe mit (`tactic balanced for team 0`, `kickoff call … for team 0`). Was dagegen sprechen könnte: Es enthält auch die Meldung `moved you to the blue side (your club)`.

Deshalb bleibt die Teamfarbe ausgeschaltet (`"teamfarbe": false` in `addon/hub-version.json`), bis eine Probe mit einem echten Match auf Orange bestanden ist. Das Testmatch schaltet sie über `RLHU_FARBE` ein. Geprüft wird: Man startet auf Orange und bleibt dort, die Anzeigetafel zeigt die richtigen Namen und Farben, Ergebnis und Statistik stimmen nach Sieg und Niederlage, Taktik und Anstoß wirken auf das eigene Team.

Dazu kommt eine harte Bedingung: Ein Match auf Orange muss auch dann richtig gezählt werden, wenn der Hub mittendrin abstürzt und ohne Zusatz neu startet. Meldet das Plugin `teamGoals` und `oppGoals` aus Sicht des Spielers, ist das von selbst so. Wenn nicht, und es findet sich kein sicherer Weg, gibt es keine Teamfarbe.

Ausgeliefert wird sie nur für die Spielarten, in denen alles stimmt. Klappt es in 3v3, aber nicht beim Zusehen, bleibt das Zusehen auf Blau. Klappt 3v3 nicht, kommt die Funktion nicht in 0.1.0, und der Nutzer entscheidet, wie es weitergeht.

### Profil

Abgenommen wie im Mockup A (`entwurf-3.html`), ohne eigenen Titeltext. Der Titel-Reiter ist neu, siehe `titel-3.html`.

Das Namensschild oben links wird anklickbar, auch mit der Tastatur. Das Fenster schließt mit ×, Escape oder Klick daneben.

**Ich**

| Bereich | Woher |
|---|---|
| Kopf: Banner, Bild, Name, Titel, Club, Alter, Land, Wertung | `state.profile`, Spieler aus `state.players` |
| Meine besten Plätze: 1v1-WM, 2v2-WM, Regional Open, Major, WM 3v3, Last Chance Qualifier | `standings` und `placings` der Turniere aus `state.events`, `state.duels.events` und `state.seasonHistory` |
| Statistik: Saison, Karriere, 1v1/2v2 | `player.season`, `player.career`, `player.duels.stats`. Karriere ist `career` plus laufende Saison, weil der Hub die Saison erst am Ende dazuzählt |
| Auszeichnungen | `player.awards`, Saison-MVP |
| Vertrag und Werte | Vertrag, Gehalt, Konto, Follower, Moral, Vertrauen |
| Stationen | Clubs je Saison |

„Ich“ zählt jeden Platz mit dem Club, für den man bei diesem Turnier gespielt hat. Der Club ergibt sich aus den Spielen mit `userPlayed`. Beispiel: Ein Spieler gewinnt in Saison 1 ein Open mit Club A und wechselt dann zu Club B. Der Sieg steht unter „Ich“, aber nicht unter „Team“. Ein Turnier ohne ein einziges eigenes Spiel zählt nicht für „Ich“. Enthält eine alte Saison keine Einzelspiele mehr, gilt der Club am Saisonende.

**Team**: Club, Region, Ranglistenplätze, Manager, Follower, Kader mit Wertung, beste Plätze des Clubs und eine Liste aller Turniere, neueste zuerst. Zählt auch Turniere vor dem eigenen Wechsel.

**Titel**: Mischung aus Spielerkarte, Bühne und Karriereweg. [Nutzer]

- In der Mitte steht die eigene Spielerkarte mit Wertung, Club, Bild und Name. Sie zeigt den Titel, das Turnier und die Saison, und ihre Farbe richtet sich nach der Stufe: Silber für Contender, Blau für Regional Champion und Major Contender, Lila für Major Champion und World Championship Contender, Gold für World Champion.
- Links und rechts stehen die Titel davor und danach als dunklere Karten mit Symbol.
- Darunter läuft der Karriereweg: alle Turniere mit Titel in zeitlicher Reihenfolge, nach Saison getrennt, jeder Titel ein Symbol zum Anklicken. Der Boost-Schweif füllt sich bis zum angezeigten Titel, der Ball aus dem Logo rollt dorthin. Passt nicht alles in die Breite, scrollt der Weg mit, auch mit dem Mausrad.
- Blättern geht mit Pfeilknöpfen, Pfeiltasten, den Karten daneben und dem Weg. Blättern allein ändert nichts. Erst „Diesen Titel tragen“ legt ihn fest, er gilt ab dem nächsten Match. Ein grüner Punkt zeigt auf dem Weg den aktiven.
- Beim Öffnen steht der aktive Titel in der Mitte. Ohne einen verdienten Titel zeigt die Karte den Namen ohne Titel und sagt, dass der erste mit einem RLCS-Turnier kommt.
- Die Laufrichtung des Weges bleibt auch auf Arabisch von links nach rechts.

Längere Listen scrollen innerhalb ihres Kastens. In einer Manager-Karriere gibt es keinen eigenen Spieler, dann zeigt das Fenster nur „Team“. [Vorschlag]

### Titel für 1v1 und 2v2

Gleiche Stufen und Schreibweise wie bei den 3v3-Titeln des Hubs, jeweils für 1v1 und 2v2:

| Leistung | Titel |
|---|---|
| Weltmeisterschaft gewonnen | RLCS 2027 1v1 World Champion |
| Bei der Weltmeisterschaft dabei | RLCS 2027 1v1 World Championship Contender |
| Regionales Open gewonnen | RLCS 2027 1v1 Regional Champion |
| Beim Open im Hauptfeld dabei | RLCS 2027 1v1 Contender |

- Das Jahr ist das Jahr, in dem das Turnier endet. Der Hub schickt ID und Text getrennt ans Spiel (`RLCS_2026_Regional_Champion` mit „RLCS 2028 Regional Champion“), das Jahr stimmt also trotz der 2026 in der ID.
- Wer dabei war, steht in den Platzierungen der Turniere (`placings` mit `playerIds`). Titel aus abgeschlossenen Saisons zählen rückwirkend, soweit der Spielstand sie enthält.
- Die World-Champion-Titel nutzen die echten Titel-IDs von Rocket League (`RLCS_2026_1v1_World_Champion`, `RLCS_2026_2v2_World_Champion`), die übrigen die der passenden 3v3-Titel.
- Die Titelauswahl des Hubs ist in 0.2.0-beta.38 noch abgeschaltet, er nimmt immer den höchsten 3v3-Titel. RL Hub Ultimate macht die Wahl möglich. Schaltet der Hub seinen Locker frei, erscheinen die Titel auch dort. Gewählt wird an einer Stelle, beide Ansichten zeigen dasselbe.
- Titel bleiben in allen Sprachen englisch, wie im Spiel.
- Sie gelten für den eigenen Spieler, nicht für die Bots. [Vorschlag]
- Startet man später den normalen Hub ohne RL Hub Ultimate, darf ein gewählter 1v1-Titel dort keinen Fehler auslösen.

### Sprachen

- Englisch, Spanisch, Portugiesisch (Brasilien), Französisch, Deutsch und Arabisch. Es gilt immer die Sprache, die im Hub unter Einrichtung gewählt ist. [Nutzer]
- Das Addon fragt zuerst das Wörterbuch des Hubs (`I18N.tl`), damit Begriffe wie „Paraden“ überall gleich heißen. Was dort fehlt, steht in eigenen Sprachdateien unter `addon/lang/`. Das sind ungefähr 60 kurze Texte, die Claude übersetzt. Ein DeepL-Key ist dafür nicht nötig.
- Wechselt man die Sprache unter Einrichtung, ziehen Profil, Update-Meldung und Update-Fenster ohne Neustart nach. Arabisch läuft von rechts nach links.
- Zahlen, Geld und Platzierungen folgen der Sprache („1.“ und „1st“).
- Installer und Update-Fenster haben dieselben sechs Sprachen. Nach der Installation zählt nur noch die Einstellung des Hubs (`language.json` in seinem Datenordner), nach ihr richten sich Profil, Meldung, Update-Fenster und Deinstallation.
- Fehlt ein Text, erscheint Englisch.

### Kennzeichnung

Unter `v0.2.0-beta.38` steht „RL Hub Ultimate“, bei der Erweiterung „+ Ultimate“, kursiv, hellblau, mit Glow. Alle sieben Sekunden läuft ein Lichtstreifen durch, außer Windows hat Animationen abgeschaltet. Nur im Hauptfenster des Hubs. Der Schriftzug fängt keine Klicks ab.

## Repo und Veröffentlichung

- `MecryTv/RL-Hub-Ultimate`, öffentlich. README mit Bild 1, Programmsymbol aus Bild 2. Beide liegen unter `docs/readme-logo.png` und `assets/`.
- Die README nennt den RL Career Hub mit Link, sagt klar „inoffiziell, nicht von STA & Elekid“ und erklärt die Windows-Warnung.
- Lizenz für den eigenen Code: MIT. [Vorschlag]
- Ein Versions-Tag baut über GitHub Actions die `.exe` und legt ein Release als Entwurf an. Der Nutzer gibt es mit einem Klick frei, erst dann melden die Updater es. [Vorschlag]
- Jede Version nennt die Hub-Version, mit der sie getestet wurde.

## Prüfen

- Beste Plätze, Clubzuordnung, Titel und Auslosung: automatische Tests mit einem kleinen, selbst gebauten Spielstand. Der echte Spielstand des Nutzers kommt nicht ins Repo.
- Versionsvergleich, Prüfsummen und Deinstallation: Tests in Rust.
- Erweiterung einrichten, umstellen und entfernen: Danach zeigen alle Verknüpfungen wieder auf ihr altes Ziel.
- Installation auf leerem System: im Lauf von GitHub Actions oder in der Windows-Sandbox, nie auf dem PC des Nutzers, weil der Hub-Installer dort die vorhandene Installation ersetzen würde.
- Teamfarbe und Titel im Spiel: Testmatches mit dem Nutzer. Vorher wird der Spielstand gesichert.
- Jede Sprache einmal als Bild, dazu der Vergleich mit den Mockups.

## Reihenfolge

1. Probe Teamfarbe
2. Start, Addon-Grundlage, Kennzeichnung
3. Profil, Titel, Sprachen
4. Installer mit beiden Arten, Deinstallation
5. Updater
6. Teamfarbe fertig, GitHub Actions, README, Release 0.1.0

## Dem Bauenden überlassen

Dateiaufteilung, Namen im Code, an welcher Stelle im Hub die Teams getauscht werden, Protokollformat, Feinheiten der Animationen, solange das Ergebnis den Mockups entspricht.

## Mockups

`.superpowers/brainstorm/…/content/entwurf-3.html` und für den Titel-Reiter `titel-3.html`, nur lokal, weil Club-Logos und Spielerfotos darin sind.
