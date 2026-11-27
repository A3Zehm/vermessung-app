# Digitaler Kollege

Eine kleine Web-App für den Arbeitsalltag in der Vermessung: Jeden Arbeitstag mit
drei Fragen kurz dokumentieren – *Was habe ich gemacht? Was habe ich gelernt?
Was ist morgen wichtig?* Später sollen Fachwissen, Auftragsarten und
„Was tun, wenn …“-Szenarien dazukommen.

**Status:** Prototyp.

## So funktioniert es

- Die App ist eine installierbare Web-App (PWA) und läuft über GitHub Pages.
- **In diesem Repository liegt nur Programmcode – keine Inhalte.**
- Die Einträge werden als Markdown-Dateien in einem **eigenen privaten**
  GitHub-Repository gespeichert (`tagebuch/JJJJ/MM/JJJJ-MM-TT.md`).
- Zugriff über einen *Fine-grained Personal Access Token*, der nur für dieses
  private Repository gilt (Contents: Read and write). Der Token wird nur im
  Browser des jeweiligen Geräts gespeichert, nie im Code.

## Technik

HTML, CSS und JavaScript ohne Build-Schritt und ohne Framework. Keine fremden
Skripte; eine Content-Security-Policy erlaubt Verbindungen nur zur GitHub-API.

Lokal ausprobieren: `app-starten.cmd` (Windows) oder

```
python -m http.server 8000 --bind 127.0.0.1
```

und dann `http://localhost:8000` öffnen.
