// tagebuch.js – wandelt einen Tagesabschluss in Markdown um und zurück.
//
// Ein Tagesabschluss im Programm ist ein einfaches Objekt:
//   { datum: "2026-11-27", tagestyp: "Außendienst",
//     gemacht: "…", gelernt: "…", morgen: "…" }
// In GitHub liegt er als Textdatei: tagebuch/2026/11/2026-11-27.md
// Diese Datei hat einen Kopf (Frontmatter zwischen ---) und drei Abschnitte.

// Die drei Pflichtfragen. "schluessel" ist der Name im Programm,
// "titel" die Überschrift in der Datei.
export const FRAGEN = [
  { schluessel: 'gemacht', titel: 'Was habe ich heute gemacht?' },
  { schluessel: 'gelernt', titel: 'Was habe ich gelernt oder was ist mir aufgefallen?' },
  { schluessel: 'morgen', titel: 'Was ist morgen wichtig?' },
];

export const TAGESTYPEN = ['Außendienst', 'Innendienst'];

// ---------- Datum ----------

// Heutiges Datum als "JJJJ-MM-TT" in LOKALER Zeit.
// (Nicht toISOString() – das rechnet in Weltzeit und liefert kurz nach
// Mitternacht noch den Vortag.)
export function heuteAlsText() {
  const jetzt = new Date();
  const jahr = jetzt.getFullYear();
  const monat = String(jetzt.getMonth() + 1).padStart(2, '0');
  const tag = String(jetzt.getDate()).padStart(2, '0');
  return jahr + '-' + monat + '-' + tag;
}

// Prüft, ob ein Text ein echtes Datum im Format JJJJ-MM-TT ist.
// So kann über das Datum nie ein seltsamer Dateipfad entstehen.
export function istGueltigesDatum(text) {
  const teile = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!teile) {
    return false;
  }
  const jahr = Number(teile[1]);
  const monat = Number(teile[2]);
  const tag = Number(teile[3]);
  const datum = new Date(jahr, monat - 1, tag);
  // Gibt es den Tag wirklich? (z. B. kein 31.02.)
  return datum.getFullYear() === jahr && datum.getMonth() === monat - 1 && datum.getDate() === tag;
}

// "2026-11-27" → "27.11.2026"
export function datumDeutsch(text) {
  const [jahr, monat, tag] = text.split('-');
  return tag + '.' + monat + '.' + jahr;
}

// "2026-11-27" → "Freitag, 27.11.2026"
export function datumMitWochentag(text) {
  const [jahr, monat, tag] = text.split('-').map(Number);
  const wochentag = new Date(jahr, monat - 1, tag).toLocaleDateString('de-DE', { weekday: 'long' });
  return wochentag + ', ' + datumDeutsch(text);
}

// Erkennt Tagebuch-Dateien: "tagebuch/2026/11/2026-11-27.md" → "2026-11-27".
// Andere Dateien (z. B. README.md) ergeben null.
export function datumAusPfad(pfad) {
  const teile = /^tagebuch\/(\d{4})\/(\d{2})\/((\d{4})-(\d{2})-\d{2})\.md$/.exec(pfad);
  if (!teile) {
    return null;
  }
  const [, ordnerJahr, ordnerMonat, datum, jahr, monat] = teile;
  // Ordner und Dateiname müssen zusammenpassen, und das Datum muss echt sein
  if (ordnerJahr !== jahr || ordnerMonat !== monat || !istGueltigesDatum(datum)) {
    return null;
  }
  return datum;
}

// "2026-11-27" → "tagebuch/2026/11/2026-11-27.md"
export function pfadFuerDatum(datum) {
  if (!istGueltigesDatum(datum)) {
    throw new Error('Ungültiges Datum: ' + datum);
  }
  const [jahr, monat] = datum.split('-');
  return 'tagebuch/' + jahr + '/' + monat + '/' + datum + '.md';
}

// ---------- Markdown schreiben ----------

// Einheitliche Zeilenenden (\n) und keine Leerzeilen am Anfang/Ende.
function aufraeumen(text) {
  return String(text || '').replace(/\r\n?/g, '\n').trim();
}

// Tagesabschluss → Markdown-Text für die Datei
export function erzeugeMarkdown(eintrag) {
  const zeilen = [
    '---',
    'datum: ' + eintrag.datum,
    'tagestyp: ' + eintrag.tagestyp,
    '---',
    '',
    '# Tagesabschluss ' + datumDeutsch(eintrag.datum),
    '',
  ];
  for (const frage of FRAGEN) {
    zeilen.push('## ' + frage.titel, '', aufraeumen(eintrag[frage.schluessel]), '');
  }
  return zeilen.join('\n');
}

// ---------- Markdown lesen ----------

// Entfernt Anführungszeichen, falls jemand die Datei auf GitHub von Hand
// bearbeitet und z. B. tagestyp: "Innendienst" geschrieben hat.
function ohneAnfuehrungszeichen(wert) {
  return wert.trim().replace(/^(["'])(.*)\1$/, '$2');
}

// Markdown-Text aus der Datei → Tagesabschluss
// Ist die Datei anders aufgebaut als erwartet, bleiben die Felder einfach leer.
export function leseMarkdown(text) {
  const eintrag = { datum: '', tagestyp: '', gemacht: '', gelernt: '', morgen: '' };
  let inhalt = String(text || '').replace(/\r\n?/g, '\n');

  // 1. Kopf (Frontmatter) zwischen den beiden "---"-Zeilen lesen
  const kopf = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(inhalt);
  if (kopf) {
    for (const zeile of kopf[1].split('\n')) {
      const teil = /^([a-z]+):(.*)$/.exec(zeile);
      if (teil && teil[1] === 'datum') {
        eintrag.datum = ohneAnfuehrungszeichen(teil[2]);
      }
      if (teil && teil[1] === 'tagestyp') {
        eintrag.tagestyp = ohneAnfuehrungszeichen(teil[2]);
      }
    }
    inhalt = inhalt.slice(kopf[0].length);
  }

  // 2. Die drei Abschnitte anhand ihrer Überschriften einsammeln
  const schluesselZuUeberschrift = new Map(FRAGEN.map((frage) => ['## ' + frage.titel, frage.schluessel]));
  const gesammelt = {};
  let aktuell = null;
  for (const zeile of inhalt.split('\n')) {
    const ueberschrift = zeile.trim();
    if (schluesselZuUeberschrift.has(ueberschrift)) {
      aktuell = schluesselZuUeberschrift.get(ueberschrift);
      gesammelt[aktuell] = [];
    } else if (aktuell) {
      gesammelt[aktuell].push(zeile);
    }
  }
  for (const frage of FRAGEN) {
    if (gesammelt[frage.schluessel]) {
      eintrag[frage.schluessel] = gesammelt[frage.schluessel].join('\n').trim();
    }
  }
  return eintrag;
}
