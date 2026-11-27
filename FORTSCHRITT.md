# FORTSCHRITT.md

Stand: 27.11.2026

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
      dunkle Oberfläche, Reiterleiste (Heute, Verlauf, Mehr) mit Sprungmarken
      (`#heute` …), Datum in der Kopfzeile, Inhaltsschutz (CSP)

- [x] Startdatei `app-starten.cmd` (Doppelklick startet Server + Browser)
- [x] Schritt 2 – Einstellungen + „Verbindung testen“: `js/einstellungen.js`
      (Zugang im localStorage, Prüfung der Eingaben, nur Fine-grained Tokens,
      Token löschen), `js/github.js` (alle API-Anfragen, Fehler auf Deutsch,
      Warnung bei öffentlichem Repo), `js/anzeige.js` (Meldungen sicher anzeigen).
      Ohne Zugang öffnet die App direkt die Einstellungen.
      Getestet: Fehlermeldungen und 401 mit erfundenem Token. Test mit echtem
      Token macht der Nutzer selbst.

## Als Nächstes

- [ ] Schritt 3 – Tagesabschluss speichern (anlegen oder aktualisieren)
- [ ] Schritt 4 – Verlauf: letzte 7 Einträge
- [ ] Schritt 5 – Installierbar (Manifest, Service Worker, App-Symbol)
- [ ] Schritt 6 – Hochladen, GitHub Pages aktivieren, Test am Handy

## Offene Fragen

- Projektordner später von `vermessung-daten` in `vermessung-app` umbenennen
  (bei geschlossenem Claude), damit er nicht mit dem Daten-Repo verwechselt wird.
- Gibt es weitere eigene Apps unter `a3zehm.github.io`? Sie teilen sich den
  Browser-Speicher mit dieser App – dort keine fremden Skripte einbinden.

## Ideen für später

- Entwurf automatisch auf dem Gerät sichern (falls im Außendienst kein Netz)
- Serie (Streak) und Punkte
- Optionale Felder: Was lief nicht gut, Fun Fact, Stimmung 1–5
- Eingang / Schnellerfassung mit Foto
- Auftragsart beim Tagesabschluss antippen

## Hinweise zum Testen

- Lokal: Doppelklick auf `app-starten.cmd` (öffnet Server-Fenster und Browser).
  Zum Beenden das Server-Fenster schließen. Ein Doppelklick auf `index.html`
  funktioniert NICHT (Browser blockiert dann die Skripte).
- Von Hand: `python -m http.server 8000 --bind 127.0.0.1` im Projektordner, dann
  `http://localhost:8000` öffnen.
- Den Token nur im eigenen Browser eingeben, nie in einen Chat.
