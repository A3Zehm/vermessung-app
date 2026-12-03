# CLAUDE.md – Projektregeln für „Digitaler Kollege“ (vermessung-app)

Diese Datei wird zu Beginn jeder Claude-Code-Sitzung gelesen. Sie liegt im
**öffentlichen** Repository: Hier stehen **keine** Namen von Personen, keine Namen
von Arbeitgebern oder Kunden und keine Inhalte aus der Arbeit.

## Zweck

Eine Web-App für einen angehenden Vermessungstechniker: ein „digitaler Kollege“, in
dem Fachwissen gesammelt und jeder Arbeitstag kurz dokumentiert wird
(Tagesabschluss mit drei Pflichtfeldern). Das Gesamtkonzept steht in `KONZEPT.md`
(nur lokal, wird nie committet).

**Kernidee „So wächst das Wissen“:** Tagsüber eine Notiz im Reiter „Notizen“ →
abends einer Almanach-Seite zuordnen → dort steht sie **oben** bei den neuen Notizen →
der Nutzer arbeitet sie **selbst** an der richtigen Stelle der Seite ein → die Notiz
verschwindet oben. Claude sortiert oder schreibt keine Inhalte automatisch um.

**Aufbau des Almanachs** (Reiter „Wissen“):

- Aufgebaut **wie ein Datei-Explorer**: oben nur die Ordner (Bereiche), darin die
  Seiten. **Außendienst**, **Innendienst** und **Allgemeines** gibt es immer; der
  Nutzer kann beliebig viele **eigene Bereiche** anlegen (z. B. Glossar). Alles
  soll sehr anpassbar sein.
- Eine Seite ist **ein großes Textfeld**, in dem man direkt schreibt (wie eine
  .txt-Datei, kein Bearbeiten-Knopf). Darüber steht immer der Kasten
  **„Neue Notizen“** mit den zugeordneten, noch nicht eingearbeiteten Notizen.
- Seiten in Außen-/Innendienst starten mit **„Besondere Fälle“** („Was tun,
  wenn …“). Checklisten zum Abhaken sind geplant.
- Berufsschul-Unterlagen werden **nicht** importiert (vielleicht später).

## Wer hier mitarbeitet

Der Auftraggeber kann **nicht programmieren**. Deshalb:

- Alles in **einfachen deutschen Worten** erklären, Fachbegriffe kurz übersetzen.
- In **kleinen Schritten** arbeiten. Vor dem Programmieren einen Plan zeigen.
- Nach jedem Schritt anhalten: in 2–3 Sätzen erklären, was gebaut wurde, und
  sagen, wie man es testet (erst lokal am PC, später am Handy über GitHub Pages).
- Jeden funktionierenden Stand mit einem Git-Commit sichern und `FORTSCHRITT.md`
  aktualisieren.
- Entscheidet oder erklärt der Auftraggeber im Gespräch etwas Neues (Funktion,
  Reihenfolge, Felder), **`KONZEPT.md` gleich mit anpassen**, ohne extra zu fragen,
  und kurz sagen, was geändert wurde.
- Das Handy ist ein **iPhone** (Safari / Homescreen-App). Daraus folgt:
  - `focus()` öffnet die Tastatur nur, wenn es direkt im Tipp-Ereignis läuft.
  - Die Homescreen-App hat einen **eigenen Speicher**, getrennt von Safari: Der
    Token muss in der installierten App eingegeben werden.
  - Eine neue Version erscheint oft erst beim zweiten Öffnen der App.

## Architektur

- **App-Code:** öffentliches Repository `A3Zehm/vermessung-app`, ausgeliefert über
  GitHub Pages (`https://a3zehm.github.io/vermessung-app/`).
- **Daten:** privates Repository `A3Zehm/vermessung-daten` mit Markdown-Dateien.
- Die App liest und schreibt die Daten direkt im Browser über die
  GitHub-REST-API (Contents-API, Git-Trees-API).
- Zugriff mit einem **Fine-grained Personal Access Token**, der nur für das
  Daten-Repository gilt (Repository permissions → Contents: Read and write).
- Installierbar als PWA (Manifest, Service Worker, App-Symbol).

> Hinweis: Der lokale Projektordner heißt (noch) `vermessung-daten`, enthält aber
> den App-Code für `vermessung-app`. Nicht verwechseln!

**Nachbar-App auf derselben Adresse:** Unter `https://a3zehm.github.io/Tagebuch-/`
läuft die ältere eigene App „Ausbildungs-Tagebuch“ (Daten nur im localStorage des
Handys). Beide Apps teilen sich den Browser-Speicher von `a3zehm.github.io`.
Deshalb:

- Eigene localStorage-Schlüssel immer mit Vorsatz `vermessung-app.` (z. B.
  `vermessung-app.token`); Schlüssel der anderen App (`ausbildungstagebuch…`) nie
  lesen, ändern oder löschen.
- In **keiner** der beiden Apps fremde Skripte einbinden – jedes Skript auf dieser
  Adresse könnte den Token lesen.
- Ihre Inhalte werden später **über eine Backup-Datei** importiert (Tipps →
  Schnellnotizen), nicht über den gemeinsamen Speicher.

## Sicherheitsregeln (nicht verhandelbar)

1. **Der Token steht nie** im Code, in einer Projektdatei, in einem Commit oder im
   Chat. Er wird nur im Browser des jeweiligen Geräts gespeichert (localStorage,
   eingegeben auf der Einstellungsseite). Claude fragt nie nach dem Token und liest
   ihn nie aus (auch nicht im eingebauten Browser).
2. **Im öffentlichen Repository steht nur Programmcode**, keine Inhalte, keine
   Tagebucheinträge, keine Arbeitsdaten.
3. **`KONZEPT.md` wird nie committet** (steht in `.gitignore`).
4. **Sichere Anzeige:** Daten werden nur mit `textContent` bzw. `createElement`
   eingesetzt. **`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`
   und `eval` sind verboten.** Markdown wird nicht als HTML gerendert.
5. **Keine fremden Skripte, Schriften oder CDNs.** Alles liegt im Repository.
6. **Content-Security-Policy** im `<meta>`-Tag von `index.html` beibehalten:
   Skripte nur von der eigenen Seite, Verbindungen nur zu `https://api.github.com`.
7. **Eingaben prüfen**, bevor sie in eine API-Adresse kommen (Benutzer- und
   Repo-Name per Muster, Datum nur als `JJJJ-MM-TT`).
8. Der **Service Worker** speichert nur App-Dateien zwischen, nie Antworten der
   GitHub-API.
9. **Vor jedem Commit** `git status` prüfen. Ein lokaler pre-commit-Haken
   (`.git/hooks/pre-commit`) blockiert `KONZEPT.md` und Token-Muster
   (`github_pat_…`, `ghp_…`). Haken nie umgehen (`--no-verify` ist verboten).
10. **Hochladen (`git push`) nur nach ausdrücklichem OK** des Auftraggebers.

## Datenschutz bei Inhalten (für spätere Funktionen)

- Keine Namen oder Kontaktdaten von Eigentümern, Kunden oder Nachbarn.
- Keine Original-Messdaten, Pläne oder Scans – eigene Notizen und die
  Auftragsnummer als Verweis.
- Ortsangaben nur so genau wie nötig (Straße/Stadtteil, gerundete Koordinate).
- Kollegen nur mit Kürzel als Quelle, keine Bewertungen von Personen.

## Technik-Regeln

- **HTML, CSS und JavaScript ohne Build-Schritt und ohne Framework.**
  JavaScript als Module (`<script type="module">`), eine Datei = eine Aufgabe.
- Kommentare und Oberfläche **auf Deutsch**. Funktionsnamen dürfen deutsch sein,
  wenn es das Verständnis erleichtert.
- **PC und Handy (iPhone 15) sind beide im Fokus** (seit 28.11.2026 abends; die
  PC-Ansicht passt dem Auftraggeber). PC = Browser und die im Windows-Startmenü
  angepinnte App „Digitaler Kollege“.
- **PC-Ansicht** ab 900 px Breite (`@media (min-width: 900px)` in `css/style.css`):
  Reiter als Leiste links, darunter das Minispiel.
- **Handy-Ansicht** unter 900 px (`@media (max-width: 899px)` am Ende von
  `css/style.css`): keine Reiterleiste unten, sondern eine **Schublade** von links
  (`js/menue.js`): Wischen vom linken Rand (24 px) oder Menü-Knopf ☰ oben links;
  Tipp auf einen Reiter schließt sie. Darin auch das Minispiel (läuft nur bei
  offener Schublade). Große Tipp-Flächen (mind. 48 px), Schrift in
  Eingabefeldern mind. 16 px (Ausnahme: Schreibfeld der Wissensseite 15 px;
  `maximum-scale=1` im viewport-Tag verhindert das Hineinzoomen), eine Spalte.
  Die Kopfzeile „Digitaler Kollege“ scrollt mit weg (seit 03.12.2026).
- **Geräte-Unterschiede** über `js/geraet.js` (`istHandy()`,
  `istHomescreenApp()`, Klassen `ist-handy`/`ist-pc`/`ist-homescreen-app` am
  `<body>`).
- **Dark Mode** als Standard, Farbwelt **Petrol/Türkis** (Farben stehen oben in
  `css/style.css`). Reiter: Tagebuch (`#heute`) · Verlauf (Monatskalender, Tag antippen → Fenster
  mit allen Angaben) · Notizen · Wissen · Mehr.
- Alle Pfade **relativ** (`./…`), weil die App unter `/vermessung-app/` läuft.
- Datum immer in **lokaler Zeit** bilden, nicht mit `toISOString()` (UTC).
- **Service Worker (`sw.js`):** Neue App-Dateien in `APP_DATEIEN` eintragen und
  `VERSION` erhöhen. Strategie „erst Netz, sonst Zwischenspeicher“ beibehalten;
  Anfragen an andere Adressen (GitHub-API) nie abfangen oder speichern.
- **App-Symbole** werden mit `werkzeuge/icons-erzeugen.ps1` erzeugt (SVG + PNG
  aus einer Beschreibung). Symbol ändern = Skript ändern und neu ausführen.
- Der eingebaute Claude-Browser kann keine Service Worker starten. PWA-Tests
  laufen in Edge (unsichtbar, über die Entwickler-Schnittstelle) oder beim Nutzer.

## Datenformat im Daten-Repository

Tagesabschluss: `tagebuch/JJJJ/MM/JJJJ-MM-TT.md`, eine Datei pro Tag. Gibt es die
Datei schon, wird sie aktualisiert (mit ihrer `sha`), nie doppelt angelegt.

```markdown
---
datum: 2026-01-15
auftragsart: Lageplan
ankunft_morgens: 07:15
ankunft_nachmittags: 16:45
strasse: Musterweg
stadtteil: Innenstadt
---

# Tagesabschluss 15.01.2026

## Was habe ich heute gemacht?

…

## Was habe ich gelernt oder was ist mir aufgefallen?

…

## Was ist morgen wichtig?

…
```

- `auftragsart`, `ankunft_morgens` und `ankunft_nachmittags` (Ankunft im Büro,
  `SS:MM`), `strasse`
  (ohne Hausnummer) und `stadtteil` sind freiwillig; fehlt die Angabe, fehlt die
  Zeile. Die Auftragsarten mit **Farben** und **Kürzeln** (Kalender im Verlauf
  zeigt nur die Kürzel) stehen in `AUFTRAGSARTEN` in `js/tagebuch.js`.
- **Mehrere Aufträge pro Tag** (seit 03.12.2026): Der erste Auftrag steht ohne
  Nummer (`auftragsart`, `strasse`, `stadtteil`), jeder weitere mit Nummer
  (`auftragsart_2`, `strasse_2`, `stadtteil_2`, `auftragsart_3` …, höchstens 9).
  Im Programm: `eintrag.auftraege = [{ art, strasse, stadtteil }, …]`.
- „Lageplan“ heißt seit 03.12.2026 „Topographische Vermessung“ (TOP). Alte
  Dateien werden beim Lesen umbenannt (`ALTE_NAMEN` in `js/tagebuch.js`).
- Im Reiter heißt es „Tagebuch“; in der Datei bleiben `# Tagesabschluss …` und
  die Commit-Nachrichten wie bisher (damit alte und neue Dateien gleich sind).
- Ältere Einträge haben `ankunft_buero`: vor 12:00 gilt sie als morgens, ab
  12:00 als nachmittags; beim Speichern landet sie im passenden neuen Feld.
- Ältere Einträge haben stattdessen `tagestyp: Außendienst`/`Innendienst`. Die App
  zeigt ihn weiter an und schreibt ihn beim Bearbeiten wieder mit.
- Text in UTF-8 (Umlaute!), Zeilenenden `\n`.
- Commit-Nachricht im Daten-Repo: `Tagesabschluss JJJJ-MM-TT` bzw.
  `Tagesabschluss JJJJ-MM-TT aktualisiert`.

Notizen (Reiter „Notizen“: nur ein Textfeld und die Liste der noch nicht
zugeordneten Notizen, neueste oben; je Notiz „Zuordnen“ und „Löschen“ – ohne
„von“, „wichtig“ und Suche): eine Datei pro Notiz unter
`notizen/JJJJ/MM/JJJJ-MM-TT-SSMMSS.md` (lokale Zeit, mit Sekunden).

```markdown
---
erstellt: 2026-11-28 18:42
zugeordnet: wissen/aussendienst/top.md
---

Text der Notiz …
```

- `zugeordnet` fehlt, solange die Notiz nicht zugeordnet ist. Zugeordnete
  Notizen stehen oben auf der Wissensseite (nicht mehr im Reiter „Notizen“).
  „Eingearbeitet ✓“ löscht die Datei, „Zurück zu Notizen“ entfernt die Zeile.

- Ältere Notizen können noch `von:` und `wichtig:` haben. Die App zeigt sie
  nicht an, schreibt sie beim Bearbeiten aber unverändert wieder mit.
- Commit-Nachricht: `Notiz JJJJ-MM-TT SS:MM`, `… zugeordnet: <Bereich> → <Seite>`,
  `… zurück zu den Notizen`, `… eingearbeitet in <Seite>`, `… gelöscht`.

Wissensseiten (Reiter „Wissen“, Almanach): `wissen/<bereich>/<name>.md`, Name nur
`a-z`, `0-9`, `-` (z. B. `gh.md`). Bereiche = Ordner unter `wissen/`:
immer `aussendienst`, `innendienst`, `allgemeines`, dazu eigene (Ordnername aus
dem Bereichsnamen). Ein eigener Bereich hat `wissen/<bereich>/_bereich.md` mit
`titel:` (und freiwillig `reihenfolge:`); Commit `Wissen: neuer Bereich <Name>`.

```markdown
---
titel: Grenzherstellung
reihenfolge: 2
---

# Grenzherstellung

## (freie Zwischenüberschriften)

## Besondere Fälle
```

- **Keine Kürzel mehr** in der App (entschieden am 28.11.2026): kein Kürzelfeld,
  keine Kürzel-Abzeichen. Ältere Dateien mit `kuerzel:` behalten die Zeile beim
  Speichern, angezeigt wird sie nicht. Dateiname neuer Seiten aus dem Titel.
- `reihenfolge` ist freiwillig. Sortiert wird nach `reihenfolge`, dann Titel.
- Die `#`-Überschrift wird beim Speichern aus dem Titel neu gebildet.
- Neue Seiten: Außen-/Innendienst mit `## Besondere Fälle` (immer ganz unten),
  Allgemeines mit `## Notizen`.
- Zugeordnete Notizen bleiben eigene Dateien in `notizen/` (Zeile `zugeordnet:`),
  die Seitendatei wird dafür nicht verändert (entschieden am 28.11.2026).
- Der Seitentext steht im Schreibfeld aus `js/editor.js` (contenteditable mit
  Knöpfen **F**/*K*/U, seit 03.12.2026). In der Datei bleibt er Markdown:
  `**fett**`, `*kursiv*`, `<u>unterstrichen</u>`; ein echtes Sternchen wird
  als `\*` gespeichert. Das Feld wird nur mit `createElement`/Textknoten
  aufgebaut und beim Speichern ausgelesen – nie über `innerHTML`; Einfügen
  nimmt nur reinen Text. Zeilen mit `#` werden nur hervorgehoben.
  Namen und Titel nur mit `createElement`/`textContent`.
- Commit-Nachricht: `Wissen: <Überschrift>` bzw. `… aktualisiert` bzw.
  `Wissen: neue Seite <Überschrift>`.

## Lokal testen

Am einfachsten: Doppelklick auf `app-starten.cmd`. Das startet den Server in
einem eigenen Fenster und öffnet den Browser. Zum Beenden das Server-Fenster
schließen.

Von Hand: im Projektordner einen kleinen Server starten (nur für diesen PC erreichbar):

```
python -m http.server 8000 --bind 127.0.0.1
```

Dann `http://localhost:8000` in Chrome oder Edge öffnen. Handy-Ansicht: F12 →
Handy-Symbol. (Direktes Öffnen der Datei per Doppelklick funktioniert nicht, weil
Module und Service Worker einen Server brauchen.)

## Projektgedächtnis

- `CLAUDE.md` – diese Regeln
- `FORTSCHRITT.md` – was fertig ist, nächster Schritt, offene Fragen
  (öffentlich, also ebenfalls ohne private Angaben)
- `KONZEPT.md` – Gesamtkonzept (nur lokal). Eine Sicherungskopie
  `KONZEPT.backup.md` wird ebenfalls von Git ignoriert.

## Andere Systeme des Nutzers

Es gibt weitere eigene Ordner des Nutzers (das Ausbildungs-Tagebuch und ein
„Second Brain“ für Ausbildung und Schule). Für dieses Projekt gilt:

- **Nur lesen und nur mit Erlaubnis** des Auftraggebers; dort nie etwas ändern.
- Nur übernehmen, was zur **Arbeit** passt – keine Schulunterlagen.
- Was daraus kommt, landet höchstens in `KONZEPT.md` (lokal), nie in öffentlichen
  Dateien. Auch dort: **keine Namen oder persönlichen Angaben von Kollegen** und
  kein Name des Arbeitgebers.
