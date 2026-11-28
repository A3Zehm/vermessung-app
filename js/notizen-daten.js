// notizen-daten.js – wie eine Notiz als Datei aussieht.
//
// Jede Notiz ist eine eigene Markdown-Datei im privaten Daten-Repository:
//   notizen/2026/11/2026-11-28-184205.md   (Datum und Uhrzeit mit Sekunden)
//
// Inhalt:
//   ---
//   erstellt: 2026-11-28 18:42
//   zugeordnet: wissen/aussendienst/top.md   ← erst nach „Zuordnen“
//   (ältere Notizen können noch „von:“ und „wichtig:“ haben – das bleibt erhalten)
//   ---
//
//   Der Text der Notiz …
//
// Keine HTML-Anzeige: Der Text wird später nur mit textContent gezeigt.

import { istGueltigesDatum } from './tagebuch.js';
import { seiteAusPfad } from './wissen-daten.js';

// Erkennt Notiz-Dateien und prüft Ordner und Namen.
// "notizen/2026/11/2026-11-28-184205.md" → { pfad, kennung: "2026-11-28-184205", datum: "2026-11-28" }
export function notizAusPfad(pfad) {
  const teile = /^notizen\/(\d{4})\/(\d{2})\/(((\d{4})-(\d{2})-\d{2})-\d{6})\.md$/.exec(pfad);
  if (!teile) {
    return null;
  }
  const [, ordnerJahr, ordnerMonat, kennung, datum, jahr, monat] = teile;
  if (ordnerJahr !== jahr || ordnerMonat !== monat || !istGueltigesDatum(datum)) {
    return null;
  }
  return { pfad, kennung, datum };
}

// Neue Kennung aus dem jetzigen Zeitpunkt, in LOKALER Zeit (nicht toISOString).
// Ergebnis: { kennung: "2026-11-28-184205", erstellt: "2026-11-28 18:42", pfad: "notizen/…" }
export function neueKennung(jetzt = new Date()) {
  const zwei = (zahl) => String(zahl).padStart(2, '0');
  const datum = jetzt.getFullYear() + '-' + zwei(jetzt.getMonth() + 1) + '-' + zwei(jetzt.getDate());
  const zeit = zwei(jetzt.getHours()) + zwei(jetzt.getMinutes()) + zwei(jetzt.getSeconds());
  const kennung = datum + '-' + zeit;
  return {
    kennung,
    erstellt: datum + ' ' + zwei(jetzt.getHours()) + ':' + zwei(jetzt.getMinutes()),
    pfad: pfadFuerKennung(kennung),
  };
}

export function pfadFuerKennung(kennung) {
  return 'notizen/' + kennung.slice(0, 4) + '/' + kennung.slice(5, 7) + '/' + kennung + '.md';
}

// Ein Kürzel darf nur eine Zeile sein und keine Zeichen haben, die den Dateikopf stören.
export function sauberesKuerzel(text) {
  return String(text || '').replace(/[\r\n:]/g, ' ').trim().slice(0, 10);
}

// Notiz → Markdown-Text für die Datei
export function erzeugeNotiz(notiz) {
  const zeilen = ['---', 'erstellt: ' + notiz.erstellt];
  const von = sauberesKuerzel(notiz.von);
  if (von) {
    zeilen.push('von: ' + von);
  }
  if (notiz.wichtig) {
    zeilen.push('wichtig: ja');
  }
  if (notiz.zugeordnet && seiteAusPfad(notiz.zugeordnet)) {
    zeilen.push('zugeordnet: ' + notiz.zugeordnet);
  }
  zeilen.push('---', '', String(notiz.text || '').replace(/\r\n?/g, '\n').trim(), '');
  return zeilen.join('\n');
}

function ohneAnfuehrungszeichen(wert) {
  return wert.trim().replace(/^(["'])(.*)\1$/, '$2');
}

// Markdown-Text aus der Datei → Notiz { erstellt, von, wichtig, text }
// "ersatzErstellt" gilt, wenn die Datei (z. B. von Hand angelegt) keinen Zeitpunkt hat.
export function leseNotiz(text, ersatzErstellt = '') {
  const notiz = { erstellt: ersatzErstellt, von: '', wichtig: false, zugeordnet: '', text: '' };
  let rest = String(text || '').replace(/\r\n?/g, '\n');

  const kopf = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(rest);
  if (kopf) {
    for (const zeile of kopf[1].split('\n')) {
      const teil = /^([a-z_]+):(.*)$/.exec(zeile);
      if (!teil) {
        continue;
      }
      const wert = ohneAnfuehrungszeichen(teil[2]);
      if (teil[1] === 'erstellt' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(wert)) {
        notiz.erstellt = wert;
      }
      if (teil[1] === 'von') {
        notiz.von = sauberesKuerzel(wert);
      }
      if (teil[1] === 'zugeordnet' && seiteAusPfad(wert)) {
        notiz.zugeordnet = wert; // nur ein gültiger Pfad einer Wissensseite
      }
      if (teil[1] === 'wichtig') {
        notiz.wichtig = /^(ja|true|1)$/i.test(wert);
      }
    }
    rest = rest.slice(kopf[0].length);
  }
  notiz.text = rest.trim();
  return notiz;
}

// "2026-11-28 18:42" → "28.11.2026, 18:42"
export function zeitpunktDeutsch(erstellt) {
  const teile = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?$/.exec(erstellt || '');
  if (!teile) {
    return '';
  }
  return teile[3] + '.' + teile[2] + '.' + teile[1] + (teile[4] ? ', ' + teile[4] : '');
}
