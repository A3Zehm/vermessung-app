# CLAUDE.md – Projektregeln für „Digitaler Kollege“ (vermessung-app)

Diese Datei wird zu Beginn jeder Claude-Code-Sitzung gelesen. Sie liegt im
**öffentlichen** Repository: Hier stehen **keine** Namen von Personen, keine Namen
von Arbeitgebern oder Kunden und keine Inhalte aus der Arbeit.

## Zweck

Eine Web-App für einen angehenden Vermessungstechniker: ein „digitaler Kollege“, in
dem Fachwissen gesammelt und jeder Arbeitstag kurz dokumentiert wird
(Tagesabschluss mit drei Pflichtfeldern). Das Gesamtkonzept steht in `KONZEPT.md`
(nur lokal, wird nie committet).

## Wer hier mitarbeitet

Der Auftraggeber kann **nicht programmieren**. Deshalb:

- Alles in **einfachen deutschen Worten** erklären, Fachbegriffe kurz übersetzen.
- In **kleinen Schritten** arbeiten. Vor dem Programmieren einen Plan zeigen.
- Nach jedem Schritt anhalten: in 2–3 Sätzen erklären, was gebaut wurde, und
  sagen, wie man es testet (erst lokal am PC, später am Handy über GitHub Pages).
- Jeden funktionierenden Stand mit einem Git-Commit sichern und `FORTSCHRITT.md`
  aktualisieren.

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
- **Handy zuerst:** große Tipp-Flächen (mind. 48 px), Schriftgröße in Eingabefeldern
  mind. 16 px, eine Spalte.
- **Dark Mode** als Standard.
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
ankunft_buero: 16:45
---

# Tagesabschluss 15.01.2026

## Was habe ich heute gemacht?

…

## Was habe ich gelernt oder was ist mir aufgefallen?

…

## Was ist morgen wichtig?

…
```

- `ankunft_buero` (Ankunft im Büro, `SS:MM`) ist freiwillig; fehlt die Angabe,
  fehlt die Zeile.
- Ältere Einträge haben stattdessen `tagestyp: Außendienst`/`Innendienst`. Die App
  zeigt ihn weiter an und schreibt ihn beim Bearbeiten wieder mit.
- Text in UTF-8 (Umlaute!), Zeilenenden `\n`.
- Commit-Nachricht im Daten-Repo: `Tagesabschluss JJJJ-MM-TT` bzw.
  `Tagesabschluss JJJJ-MM-TT aktualisiert`.

Wissensseiten (Reiter „Wissen“, Almanach): `wissen/<bereich>/<name>.md`, Bereich
`auftragsarten` oder `allgemeines`, Name nur `a-z`, `0-9`, `-` (z. B. `gh.md`).

```markdown
---
titel: Grenzherstellung
kuerzel: GH
---

# GH – Grenzherstellung

## Worum geht es?

## Außendienst

## Innendienst

## Worauf muss ich achten?

## Neu einsortiert
```

- `kuerzel` nur bei Auftragsarten. Die `#`-Überschrift wird beim Speichern aus
  Kürzel und Titel neu gebildet. Allgemeine Seiten starten mit `## Notizen`.
- Anzeige nur über `zerlegeInhalt` (Überschriften `##`/`###`, Punkte `-` mit
  Einrückung, Absätze) und `createElement`/`textContent`.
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
- `KONZEPT.md` – Gesamtkonzept (nur lokal)
