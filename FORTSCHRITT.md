# FORTSCHRITT.md

Stand: 03.12.2026

> Diese Datei liegt im öffentlichen Repository – hier stehen keine privaten Angaben.

## Ziel dieser Phase

Erster Prototyp zum Ausprobieren: Einstellungen (Token), Formular „Tagesabschluss“,
Speichern im privaten Daten-Repo, Liste der letzten 7 Einträge, installierbar am
Handy.

## Fertig

- [x] Schritt 0 – Grundlagen: Git-Repository, `.gitignore`, `CLAUDE.md`,
      `FORTSCHRITT.md`, lokaler Schutz vor versehentlichem Commit von
      `KONZEPT.md` und Tokens (pre-commit-Haken)
- [x] Schritt 1 – App-Gerüst: `index.html`, `css/style.css`, `js/app.js`;
      dunkle Oberfläche, Reiterleiste (damals Heute, Verlauf, Mehr) mit Sprungmarken
      (`#heute` …), Datum in der Kopfzeile, Inhaltsschutz (CSP)

- [x] Startdatei `app-starten.cmd` (Doppelklick startet Server + Browser)
- [x] Schritt 2 – Einstellungen + „Verbindung testen“: `js/einstellungen.js`
      (Zugang im localStorage, Prüfung der Eingaben, nur Fine-grained Tokens,
      Token löschen), `js/github.js` (alle API-Anfragen, Fehler auf Deutsch,
      Warnung bei öffentlichem Repo), `js/anzeige.js` (Meldungen sicher anzeigen).
      Ohne Zugang öffnet die App direkt die Einstellungen.
      Getestet: Fehlermeldungen und 401 mit erfundenem Token. Test mit echtem
      Token macht der Nutzer selbst. → Verbindungstest mit echtem Token: ok (privat).
- [x] Schritt 3 – Tagesabschluss speichern: `js/tagebuch.js` (Markdown erzeugen/
      lesen, Pfad aus Datum, Datumsprüfung), `js/heute.js` (Formular, lädt
      vorhandenen Eintrag des gewählten Tages, Speichern = anlegen oder
      aktualisieren, Schutz vor Überschreiben, Text bleibt bei Fehlern),
      `js/github.js` um `ladeDatei`/`speichereDatei` (UTF-8/Base64) ergänzt.
      Getestet: Markdown-Rundreise mit Umlauten, Pflichtfelder, Fehlerfälle.
      Echtes Speichern testet der Nutzer. → Mit echtem Token getestet: anlegen
      und aktualisieren klappt, eine Datei pro Tag.
- [x] Schritt 4 – Verlauf: `js/verlauf.js` holt die Dateiliste mit einer Anfrage
      (Git-Trees-API, `ladeDateiliste` in `github.js`), filtert Tagebuch-Dateien
      (`datumAusPfad` in `tagebuch.js`), zeigt die neuesten 7 als Karten
      (Datum mit Wochentag, Tagestyp, drei Antworten als reiner Text).
      „Bearbeiten“ öffnet den Tag im Formular. Lädt bei jedem Öffnen neu.
      Getestet mit nachgespielten GitHub-Antworten (Reihenfolge, Filter,
      eingeschleuster HTML-Code wird nur als Text gezeigt).
- [x] Schritt 5 – Installierbar: `manifest.json`, `sw.js` (erst Netz, sonst
      Zwischenspeicher; GitHub-API wird nie gespeichert), Anmeldung in `app.js`,
      buntes Weltraum-Symbol (Planet + Sternbild-Dreieck) als SVG und PNG,
      erzeugt mit `werkzeuge/icons-erzeugen.ps1`.
      Getestet in Edge: Service Worker aktiv, 14 Dateien gespeichert, keine
      GitHub-Antworten im Speicher, App öffnet sich auch bei abgeschaltetem Server.

- [x] Schritt 6 – Sicherheitsprüfung (gesamte Git-Geschichte sauber), `README.md`,
      `.nojekyll`, hochgeladen nach `A3Zehm/vermessung-app`, GitHub Pages aktiv:
      **https://a3zehm.github.io/vermessung-app/** (läuft, am PC getestet).

**Prototyp fertig (27.11.2026).**

- [x] Schritt 7 – „Ankunft im Büro“ statt Außendienst/Innendienst (28.11.2026):
      Uhrzeit-Feld mit Knopf „Jetzt“, freiwillig. In der Datei als
      `ankunft_buero: SS:MM`. Verlauf zeigt „🏢 16:45“. Alte Einträge behalten
      ihren `tagestyp` (Anzeige + beim Bearbeiten mitgeschrieben).
      Service Worker → `v2`. Getestet mit nachgespielten GitHub-Antworten
      (anlegen, alten Eintrag bearbeiten, Verlauf, Handy-Ansicht).
      Hochgeladen.
- [x] Schritt 8 (A) – Reiter „Wissen“ (28.11.2026): `js/wissen.js` (Übersicht nach
      Bereichen, Seite ansehen, bearbeiten, neue Seite anlegen),
      `js/wissen-daten.js` (Dateiformat, Pfade, sichere Zerlegung für die
      Anzeige), `ladeDateibaum` in `github.js` (lädt nur geänderte Seiten neu).
      Adressen `#wissen` und `#wissen/<bereich>/<name>` (Zurück-Knopf klappt).
      Schutz vor Überschreiben und vor Verlassen mit ungespeicherten Änderungen.
      Service Worker → `v3`. Getestet mit nachgespielten GitHub-Antworten
      (Liste, Anzeige, eingeschleuster HTML-Code nur als Text, Bearbeiten,
      Konflikt, neue Seite, doppelte Seite, ungültige Adresse, Handy-Ansicht).
      Startinhalt aus dem eigenen Glossar-Entwurf liegt vorbereitet bereit
      (kommt ins private Daten-Repo, nicht hierher).
- [x] Schritt 8b – Wissen auf zwei Bäume umgebaut (28.11.2026): Bereiche
      `aussendienst`, `innendienst`, `allgemeines`; Kürzel freiwillig; neue
      Kopfangabe `reihenfolge` (Sortierung); neue Seiten enden mit
      „Besondere Fälle“. Service Worker → `v4`. Getestet mit nachgespielten
      Antworten (Reihenfolge, Seiten ohne Kürzel, alter Bereich wird ignoriert,
      `reihenfolge` bleibt beim Speichern, eingeschleustes `<script>` nur als
      Text, Handy-Ansicht). Startseiten (9 Auftragsarten je Baum + eine Programm-Seite +
      Allgemeines, 23 Dateien) ins private Daten-Repo hochgeladen. App
      hochgeladen (v4 live).

- [x] Schritt 9 – Notizen, „Tagebuch“, neues Aussehen (28.11.2026):
      Reiter „Heute“ heißt jetzt „Tagebuch“ (Adresse bleibt `#heute`).
      Neuer Reiter „Notizen“ (`js/notizen.js`, `js/notizen-daten.js`): neue Notiz
      mit Text, „von“ (Kürzel) und „wichtig“ (in 9b wieder entfernt); Liste neueste oben; Suche (Umlaute
      egal, kurze Wörter nur am Wortanfang); Filter „Nur wichtige“; Bearbeiten
      und Löschen (mit Rückfrage und Schutz vor Überschreiben). Eine Datei pro
      Notiz unter `notizen/JJJJ/MM/JJJJ-MM-TT-SSMMSS.md`. `loescheDatei` in
      `github.js`. Farbwelt Petrol/Türkis statt Schwarz/Orange.
      Service Worker → `v5`. Getestet mit nachgespielten GitHub-Antworten
      (anlegen, leere Notiz, eingeschleuster HTML-Code nur als Text, Kopfzeilen-
      Trick im „von“-Feld abgefangen, Bearbeiten mit Konflikt, Löschen, Suche,
      Handy-Ansicht mit 5 Reitern). Hochgeladen (v5 live).

- [x] Schritt 9b – Vereinfacht (28.11.2026): Kürzel im Reiter „Wissen“ entfernt
      (kein Kürzelfeld, keine Abzeichen, Überschrift nur aus dem Titel; ein
      vorhandenes `kuerzel:` bleibt in der Datei). Notizen nur noch Textfeld
      und Liste: „von“, „wichtig“ und Suche/Filter entfernt (vorhandene Angaben
      bleiben beim Bearbeiten in der Datei). Service Worker → `v6`. Getestet
      mit nachgespielten Antworten.

- [x] Schritt 10 – Zuordnen, Wissen als Explorer, PC-Ansicht (28.11.2026):
      Notizen haben „Zuordnen“ (Wissensseite wählen) statt „Bearbeiten“; die
      Notiz bekommt `zugeordnet:` und steht dann oben auf der Seite im Kasten
      „Neue Notizen“ mit „Eingearbeitet ✓“ (löscht) und „Zurück zu Notizen“.
      Gemeinsames Laden in `js/notizen-laden.js`. Wissen: erst Ordner
      (`#wissen`), dann Seiten (`#wissen/<bereich>`); eigene Bereiche über
      „+ Neu“ → „+ Neuer Bereich …“ (`_bereich.md`); Seite = großes,
      ziehbares Textfeld ohne Bearbeiten-Knopf, Titel bleibt fest.
      PC-Ansicht ab 900 px (Reiter links, kompakt). Service Worker → `v7`.
      Getestet mit nachgespielten Antworten (Zuordnen, Zähler „neu“,
      Eingearbeitet, Speichern, neuer Bereich + Seite, HTML im Namen nur als
      Text, Handy- und PC-Ansicht). Hochgeladen (v7 live).

- [x] Schritt 11 – Tagebuch-Felder und Kalender (28.11.2026): Überschrift
      „Tagebuch“; neue freiwillige Felder Auftragsart (Auswahl mit Farben),
      Ankunft im Büro (morgens), Straße (ohne Hausnummer), Stadtteil.
      Verlauf ist jetzt ein Monatskalender (Tage farbig nach Auftragsart,
      Legende, Monat vor/zurück, „Heute“); Tag antippen öffnet ein Fenster
      mit allen Angaben und „Bearbeiten“ bzw. „Eintrag schreiben“. Lädt nur
      die Einträge des angezeigten Monats. Schreibhilfe im Wissen entfernt.
      Service Worker → `v9`. Getestet mit nachgespielten Antworten (Speichern
      mit neuen Feldern, alter Eintrag mit Tagestyp, HTML im Text nur als
      Text, Monatswechsel, leerer Tag, Handy und PC). Hochgeladen (v9 live).

- [x] Schritt 12 – Zwei Ankunftszeiten (28.11.2026): „Ankunft im Büro
      (morgens)“ und „(nachmittags)“, je mit „Jetzt“; in der Datei
      `ankunft_morgens`/`ankunft_nachmittags`. Alte `ankunft_buero` wird nach
      Uhrzeit einsortiert (vor/ab 12 Uhr). Hinweistext darunter entfernt.
      Kalender-Fenster zeigt beide. Service Worker → `v10`. Getestet mit
      nachgespielten Antworten. Hochgeladen (v10 live).

- [x] Schritt 13 – Minispiel „Grenzstein ausgraben“ (28.11.2026, Prototyp):
      `js/minispiel.js`, in der Seitenleiste unter „Mehr“ (nur PC-Ansicht).
      Pixel-Vermesser mit Helm und Warnweste gräbt per Klick; nach 90–110
      Stichen ist der Stein frei → 1 Punkt. Punkte bleiben im localStorage
      (`vermessung-app.spiel.*`). Bewegung über Gelenk-Posen (Einstechen,
      Hebeln, Anheben, Werfen). Service Worker → `v11`. Getestet in Edge.
      Danach: blauer Himmel (Boden tiefer), sehr langsam ziehende Wolken,
      Figur und Stein kleiner (3 statt 4 Bildpunkte je Pixel), bunte Vögel
      fliegen von links quer über die ganze App (Fläche lässt Klicks durch).
      Service Worker → `v13`.

- [x] Schritt 14 – iPhone-Ansicht mit Menü-Schublade (28.11.2026): keine
      Reiterleiste unten mehr; Schublade von links (`js/menue.js`): vom linken
      Rand wischen oder ☰ oben links, Tipp auf Reiter schließt sie. Minispiel in
      der Schublade (läuft nur, wenn offen). `js/geraet.js` für Unterschiede
      Handy/PC/Homescreen-App. Service Worker → `v14`. Getestet in Edge als
      iPhone 15 (393 × 852, Touch) und am PC (unverändert).

- [x] Schritt 15 – Tag-Fenster im Verlauf (03.12.2026): Die obere Zeile mit
      Datum und ✕ bleibt beim Scrollen stehen, nur der Text darunter scrollt
      (iPhone: Höhe nach sichtbarer Fläche, `100dvh`). Service Worker → `v15`.
      Getestet in der Handy-Ansicht (375 × 812) mit langem Text.

- [x] Schritt 16 – Kürzel im Kalender (03.12.2026): Jede Auftragsart hat ein
      Kürzel (`kuerzel` in `AUFTRAGSARTEN`, `kuerzelVon` in `tagebuch.js`); im
      Kalender steht nur das Kürzel, die Legende zeigt „GH – Grenzherstellung“.
      „Lageplan“ heißt jetzt „Topographische Vermessung“ (TOP); alte Einträge
      werden beim Lesen umbenannt (`heutigerName`) und beim nächsten Speichern
      neu geschrieben. Service Worker → `v16`. Getestet mit nachgespielten
      Antworten (alter Lageplan-Eintrag → TOP, Handy-Ansicht).

- [x] Schritt 17 – Mehrere Aufträge pro Tag (03.12.2026): Im Tagebuch je
      Auftrag eine Auswahl, darunter Straße und Stadtteil (erscheinen erst mit
      gewählter Auftragsart). Ist eine Auftragsart gewählt, gleitet darunter
      die Auswahl für den nächsten Auftrag herein; leer = kein weiterer.
      Datei: `auftragsart`/`strasse`/`stadtteil`, weitere mit `_2`, `_3` …
      Kalender: Kürzel untereinander („GH FAB“), Tag schräg gestreift in allen
      Farben; Tag-Fenster zeigt jeden Auftrag mit Ort. Getestet mit
      nachgespielten Antworten (anlegen, alter Eintrag, 3 Aufträge, Auftrag
      wieder leeren, Handy-Ansicht).

- [x] Schritt 18 – Wissen am Handy und Formatieren (03.12.2026): Neues
      Schreibfeld `js/editor.js` mit Knöpfen F (fett), K (kursiv), U
      (unterstrichen); Formatierung direkt sichtbar, in der Datei als
      `**…**`, `*…*`, `<u>…</u>`. Das Feld wächst mit dem Text. Am Handy:
      Text über die volle Breite, Schrift 15 px, Speichern/Verwerfen nur ganz
      unten, Knopfleiste bleibt beim Schreiben oben stehen. Kopfzeile
      „Digitaler Kollege“ scrollt überall weg. Service Worker → `v18`.
      Getestet mit nachgespielten Antworten (Laden mit Formatierung,
      `<script>` nur als Text, Fett/Unterstrichen per Knopf, Einfügen von
      HTML → nur Text, Speichern ändert sonst nichts außer `2 \* 3`,
      Handy und PC). Schritte 15–18 hochgeladen (v18 live, 03.12.2026).

Wünsche vom 03.12.2026, Reihenfolge: ~~1 Kreuz im Tag-Fenster~~, ~~2 Kürzel im
Kalender (Lageplan → TOP)~~, ~~3 mehrere Aufträge pro Tag mit Straße/Stadtteil je
Auftrag~~, ~~4 Wissen am Handy platzsparender (volle Breite, kleinere Schrift,
Speichern nur unten, Kopfzeile scrollt überall weg)~~, ~~5 fett/kursiv/
unterstrichen~~, 6 Bilder (noch nicht – erst später besprechen).

## Als Nächstes

- [x] App am Handy installieren und testen → läuft, auf dem Startbildschirm
      hinzugefügt (28.11.2026)
- [ ] Ab jetzt täglich nutzen – Erfahrungen sammeln, was stört oder fehlt
- [ ] Neue Reihenfolge (28.11.2026, Wissen vorgezogen):
      ~~A Reiter „Wissen“~~ (fertig), B Glossar, ~~C Schnellerfassung~~ (als Reiter „Notizen“ fertig), ~~D Einsortieren~~ (Zuordnen fertig),
      danach Serie (Streak) und Backup

## Offene Fragen

- `KONZEPT.md` hat keine Sicherung (absichtlich nicht in Git). Vorschlag: Kopie
  im PRIVATEN Daten-Repo ablegen (`konzept/KONZEPT.md`).
- Klärung im Betrieb: Was darf privat gespeichert werden (Auftragsnummern,
  Straßen, Fotos)?

- Projektordner später von `vermessung-daten` in `vermessung-app` umbenennen
  (bei geschlossenem Claude), damit er nicht mit dem Daten-Repo verwechselt wird.
- ~~Gibt es weitere eigene Apps unter `a3zehm.github.io`?~~ Ja: das
  Ausbildungs-Tagebuch (`/Tagebuch-/`). Regeln dazu stehen jetzt in `CLAUDE.md`
  (eigene Speicher-Schlüssel, keine fremden Skripte, Import nur per Backup-Datei).
- Almanach-Aufbau geändert (28.11.2026): Bäume `aussendienst`/`innendienst` statt
  `auftragsarten`, Abschnitt „Besondere Fälle“. Der Reiter „Wissen“ muss daran
  angepasst werden (siehe Zielbild in `CLAUDE.md`).

## Ideen für später

- Entwurf automatisch auf dem Gerät sichern (falls im Außendienst kein Netz)
- Serie (Streak) und Punkte
- Optionale Felder: Was lief nicht gut, Fun Fact, Stimmung 1–5
- Eingang / Schnellerfassung mit Foto
- ~~Auftragsart beim Tagesabschluss antippen~~ (fertig, Schritt 11)
- Karte (Phase 3): Orte als Pins auf Straßenebene (Straßenmitte oder auf ca.
  100 m gerundete Koordinate), farbig nach Auftragsart – nie hausgenau.
  Später evtl. besuchte Straßen farbig einfärben (Straßenverläufe aus OSM).
- Datenschutz-Linie bis zur Klärung im Betrieb: Straße + Stadtteil ok, keine
  Hausnummern, keine Namen von Eigentümern/Nachbarn/Kunden.

## Hinweise zum Testen

- **Zwei Versionen:** `http://localhost:8000` = Test-Version (zeigt jeden
  Zwischenstand), `https://a3zehm.github.io/vermessung-app/` = Alltags-Version
  (nur Hochgeladenes). Jede hat ihren eigenen Token-Speicher.
- **Neue Version veröffentlichen:** committen → `git push` (nur nach OK) →
  GitHub Pages baut in ca. 1–2 Minuten neu (Reiter „Actions“). Dank Service
  Worker erscheint die neue Version beim nächsten Öffnen der App.

- Nach Code-Änderungen im Browser **Strg + F5** drücken, sonst zeigt er evtl.
  noch alte Dateien aus seinem Zwischenspeicher. (Beim Service Worker in
  Schritt 5 beachten: Dateien immer frisch vom Server holen.)

- Lokal: Doppelklick auf `app-starten.cmd` (öffnet Server-Fenster und Browser).
  Zum Beenden das Server-Fenster schließen. Ein Doppelklick auf `index.html`
  funktioniert NICHT (Browser blockiert dann die Skripte).
- Von Hand: `python -m http.server 8000 --bind 127.0.0.1` im Projektordner, dann
  `http://localhost:8000` öffnen.
- Den Token nur im eigenen Browser eingeben, nie in einen Chat.
