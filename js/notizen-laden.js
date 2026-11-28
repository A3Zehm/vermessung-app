// notizen-laden.js – Notizen aus dem Daten-Repository holen, zuordnen, löschen.
//
// Wird von zwei Reitern benutzt:
//  - „Notizen“ zeigt alle Notizen, die noch KEINER Wissensseite zugeordnet sind.
//  - „Wissen“ zeigt auf jeder Seite oben die Notizen, die ihr zugeordnet sind.
//
// Bereits geladene Notizen merken wir uns (Pfad → { sha, notiz }). Eine Datei wird
// nur neu geladen, wenn sich ihr sha (ihre Versionskennung) geändert hat.

import { ladeDatei, speichereDatei, loescheDatei, GitHubFehler } from './github.js';
import { notizAusPfad, erzeugeNotiz, leseNotiz } from './notizen-daten.js';

const zwischenspeicher = new Map();

// "2026-11-28-184205" → "2026-11-28 18:42" (falls die Datei keinen Zeitpunkt im Kopf hat)
function ersatzZeit(kennung) {
  return kennung.slice(0, 10) + ' ' + kennung.slice(11, 13) + ':' + kennung.slice(13, 15);
}

// Alle bekannten Notizen: [{ pfad, kennung, datum, sha, notiz }], neueste zuerst
export function alleNotizen() {
  return [...zwischenspeicher.entries()]
    .map(([pfad, eintrag]) => ({ ...notizAusPfad(pfad), ...eintrag }))
    .sort((a, b) => (a.kennung < b.kennung ? 1 : a.kennung > b.kennung ? -1 : 0));
}

// Lädt alle Notizen (nur geänderte neu).
//   baum: der Dateibaum aus ladeDateibaum (wird vom Aufrufer einmal geholt)
export async function ladeAlleNotizen(zugang, baum) {
  const dateien = baum
    .map((datei) => ({ sha: datei.sha, ort: notizAusPfad(datei.pfad) }))
    .filter((datei) => datei.ort !== null);

  await Promise.all(
    dateien.map(async (datei) => {
      const bekannt = zwischenspeicher.get(datei.ort.pfad);
      if (bekannt && bekannt.sha === datei.sha) {
        return;
      }
      const geladen = await ladeDatei(zugang, datei.ort.pfad);
      if (geladen) {
        zwischenspeicher.set(datei.ort.pfad, { sha: geladen.sha, notiz: leseNotiz(geladen.text, ersatzZeit(datei.ort.kennung)) });
      }
    }),
  );

  // Gelöschte Dateien auch hier vergessen
  const vorhanden = new Set(dateien.map((datei) => datei.ort.pfad));
  for (const pfad of zwischenspeicher.keys()) {
    if (!vorhanden.has(pfad)) {
      zwischenspeicher.delete(pfad);
    }
  }
  return alleNotizen();
}

// Neue Notiz merken (nach dem Speichern), ohne neu zu laden
export function merkeNotiz(pfad, sha, notiz) {
  zwischenspeicher.set(pfad, { sha, notiz });
}

// Holt die neueste Version und prüft, dass sie seit dem Anzeigen nicht geändert wurde.
async function frischeVersion(zugang, eintrag) {
  const vorhanden = await ladeDatei(zugang, eintrag.pfad);
  if (!vorhanden) {
    zwischenspeicher.delete(eintrag.pfad);
    throw new GitHubFehler('Diese Notiz gibt es nicht mehr (woanders gelöscht?).', 404);
  }
  if (vorhanden.sha !== eintrag.sha) {
    throw new GitHubFehler('Die Notiz wurde inzwischen woanders geändert. Bitte die Seite neu öffnen und es noch einmal versuchen.', 409);
  }
  return vorhanden;
}

// Ordnet eine Notiz einer Wissensseite zu (oder mit seitenPfad = '' wieder zurück zu „Notizen“).
//   seitenTitel: nur für die Commit-Nachricht
export async function ordneZu(zugang, eintrag, seitenPfad, seitenTitel) {
  const vorhanden = await frischeVersion(zugang, eintrag);
  const notiz = { ...leseNotiz(vorhanden.text, eintrag.notiz.erstellt), zugeordnet: seitenPfad };
  const text = erzeugeNotiz(notiz);
  const nachricht = seitenPfad
    ? 'Notiz ' + notiz.erstellt + ' zugeordnet: ' + seitenTitel
    : 'Notiz ' + notiz.erstellt + ' zurück zu den Notizen';
  const sha = await speichereDatei(zugang, eintrag.pfad, text, nachricht, vorhanden.sha);
  zwischenspeicher.set(eintrag.pfad, { sha, notiz: leseNotiz(text) });
}

// Löscht eine Notiz. grund: „gelöscht“ oder z. B. „eingearbeitet in Lageplan“
export async function entferneNotiz(zugang, eintrag, grund) {
  const vorhanden = await frischeVersion(zugang, eintrag);
  await loescheDatei(zugang, eintrag.pfad, 'Notiz ' + eintrag.notiz.erstellt + ' ' + grund, vorhanden.sha);
  zwischenspeicher.delete(eintrag.pfad);
}
