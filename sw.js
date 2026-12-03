// sw.js – der Service Worker.
//
// Was ist das? Ein kleines Hilfsprogramm, das der Browser im Hintergrund für
// diese App bereithält. Es sitzt zwischen App und Internet und kann Dateien
// zwischenspeichern. Dadurch:
//  - lässt sich die App auf dem Handy installieren,
//  - öffnet sich die Oberfläche auch ohne Netz (Speichern braucht trotzdem Netz).
//
// Strategie "erst Netz, sonst Zwischenspeicher":
//  Online holen wir jede App-Datei frisch vom Server – so siehst du Änderungen
//  sofort. Nur wenn das nicht klappt (offline), nehmen wir die gespeicherte Kopie.
//
// SICHERHEIT: Anfragen an die GitHub-API (deine Daten, dein Token) fasst der
// Service Worker NICHT an. Er kümmert sich nur um Dateien dieser Seite selbst.
//
// WICHTIG beim Weiterbauen: Neue Dateien unten in APP_DATEIEN eintragen und
// die VERSION erhöhen.

const VERSION = 'v19';
const CACHE_NAME = 'digitaler-kollege-' + VERSION;

const APP_DATEIEN = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/app.js',
  './js/anzeige.js',
  './js/editor.js',
  './js/einstellungen.js',
  './js/geraet.js',
  './js/github.js',
  './js/heute.js',
  './js/menue.js',
  './js/minispiel.js',
  './js/notizen.js',
  './js/notizen-daten.js',
  './js/notizen-laden.js',
  './js/tagebuch.js',
  './js/verlauf.js',
  './js/wissen.js',
  './js/wissen-daten.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

// 1. Installieren: alle App-Dateien einmal vorab speichern
self.addEventListener('install', (ereignis) => {
  ereignis.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_DATEIEN.map((adresse) => new Request(adresse, { cache: 'no-cache' }))))
      .then(() => self.skipWaiting()), // neue Version sofort aktiv werden lassen
  );
});

// 2. Aktivieren: Zwischenspeicher alter Versionen löschen
self.addEventListener('activate', (ereignis) => {
  ereignis.waitUntil(
    caches
      .keys()
      .then((namen) =>
        Promise.all(
          namen
            .filter((name) => name.startsWith('digitaler-kollege-') && name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()), // offene Fenster sofort übernehmen
  );
});

// 3. Jede Anfrage der App läuft hier vorbei
self.addEventListener('fetch', (ereignis) => {
  const anfrage = ereignis.request;
  const adresse = new URL(anfrage.url);

  // Nur Lese-Anfragen an DIESE Seite behandeln.
  // Alles andere (z. B. api.github.com) geht unverändert ins Internet.
  if (anfrage.method !== 'GET' || adresse.origin !== self.location.origin) {
    return;
  }
  ereignis.respondWith(erstNetzSonstSpeicher(anfrage));
});

async function erstNetzSonstSpeicher(anfrage) {
  const cache = await caches.open(CACHE_NAME);
  try {
    // "no-cache": beim Server nachfragen, ob es eine neuere Version gibt
    const antwort = await fetch(anfrage.url, { cache: 'no-cache' });
    if (antwort.ok) {
      cache.put(anfrage, antwort.clone()); // Kopie für offline aufheben
    }
    return antwort;
  } catch {
    // Offline: gespeicherte Kopie nehmen (Zusätze wie "?v=2" ignorieren)
    const gespeichert = await cache.match(anfrage, { ignoreSearch: true });
    if (gespeichert) {
      return gespeichert;
    }
    // Seite selbst angefragt, aber nicht gefunden? Dann die Startseite zeigen.
    if (anfrage.mode === 'navigate') {
      const start = await cache.match('./');
      if (start) {
        return start;
      }
    }
    return Response.error();
  }
}
