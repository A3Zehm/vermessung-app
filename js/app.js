// app.js – Startpunkt der App.
// Aufgabe: die richtige Seite anzeigen, wenn ein Reiter angetippt wird.
//
// So funktioniert die Navigation:
// Jeder Reiter ist ein Link auf eine "Sprungmarke" in der Adresse,
// z. B. ".../#verlauf". Ändert sich diese Marke, zeigen wir die passende
// Seite und verstecken die anderen. Vorteil: Der Zurück-Knopf des Handys
// funktioniert ganz normal.

import { initEinstellungen, istEingerichtet } from './einstellungen.js';
import { initHeute } from './heute.js';
import { initVerlauf } from './verlauf.js';

// Die drei Seiten der App (Namen wie in index.html: "seite-heute" usw.)
const SEITEN = ['heute', 'verlauf', 'mehr'];
const STANDARD_SEITE = 'heute';

// Zeigt die Seite, die gerade in der Adresse steht (#heute, #verlauf, #mehr).
function zeigeAktuelleSeite() {
  // location.hash ist z. B. "#verlauf" – das "#" schneiden wir ab.
  let name = location.hash.slice(1);

  // Unbekannte oder leere Marke? Dann die Startseite zeigen.
  if (!SEITEN.includes(name)) {
    name = STANDARD_SEITE;
  }

  for (const seite of SEITEN) {
    const istAktiv = seite === name;

    // Seite ein- oder ausblenden
    document.getElementById('seite-' + seite).hidden = !istAktiv;

    // Reiter unten markieren, damit man sieht, wo man ist
    const reiter = document.querySelector('[data-reiter="' + seite + '"]');
    if (istAktiv) {
      reiter.setAttribute('aria-current', 'page');
    } else {
      reiter.removeAttribute('aria-current');
    }
  }

  // Beim Seitenwechsel nach oben springen
  window.scrollTo(0, 0);
}

// Zeigt das heutige Datum in der Kopfzeile, z. B. "Freitag, 27. November 2026".
function zeigeHeutigesDatum() {
  const text = new Date().toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  // textContent setzt reinen Text – nie HTML. (Sicherheitsregel)
  document.getElementById('heute-datum').textContent = text;
}

// Meldet den Service Worker (sw.js) an. Er macht die App installierbar und
// sorgt dafür, dass sich die Oberfläche auch ohne Netz öffnet.
function meldeServiceWorkerAn() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((fehler) => {
      console.warn('Service Worker konnte nicht angemeldet werden:', fehler);
    });
  }
}

// --- Start ---
meldeServiceWorkerAn();
window.addEventListener('hashchange', zeigeAktuelleSeite);
zeigeHeutigesDatum();
initEinstellungen();
initHeute();
initVerlauf();

// Noch kein Zugang eingerichtet? Dann beim ersten Öffnen gleich die Einstellungen zeigen.
if (!istEingerichtet() && location.hash === '') {
  location.hash = 'mehr'; // löst "hashchange" aus → zeigeAktuelleSeite
}
zeigeAktuelleSeite();
