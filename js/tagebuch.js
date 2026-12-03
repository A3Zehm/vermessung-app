// tagebuch.js – wandelt einen Tagesabschluss in Markdown um und zurück.
//
// Ein Tagesabschluss im Programm ist ein einfaches Objekt:
//   { datum: "2026-11-27",
//     auftraege: [{ art: "Grenzherstellung", strasse: "Musterweg", stadtteil: "Innenstadt" },
//                 { art: "Feinabsteckung", strasse: "", stadtteil: "" }],
//     ankunftMorgens: "07:15", ankunftNachmittags: "16:45",
//     gemacht: "…", gelernt: "…", morgen: "…" }
// Mehrere Aufträge an einem Tag (seit 03.12.2026): In der Datei steht der
// erste Auftrag wie früher als auftragsart/strasse/stadtteil, jeder weitere
// mit Nummer: auftragsart_2, strasse_2, stadtteil_2, auftragsart_3 …
// So lesen sich alte Dateien unverändert, und ältere App-Stände sehen
// wenigstens den ersten Auftrag.
// Alle Angaben außer Datum und den drei Fragen sind freiwillig ("" = nicht angegeben).
// Ältere Einträge haben nur „ankunft_buero“: Vor 12 Uhr zählt sie als Ankunft
// morgens, ab 12 Uhr als Ankunft nachmittags. Beim Speichern wird sie in das
// passende neue Feld geschrieben.
// Datenschutz: Straße ohne Hausnummer, keine Namen.
// Ältere Einträge haben stattdessen einen tagestyp ("Außendienst"/"Innendienst").
// Er wird beim Lesen übernommen und beim Speichern wieder mitgeschrieben,
// damit beim Bearbeiten alter Einträge nichts verloren geht.
// In GitHub liegt er als Textdatei: tagebuch/2026/11/2026-11-27.md
// Diese Datei hat einen Kopf (Frontmatter zwischen ---) und drei Abschnitte.

// Die drei Pflichtfragen. "schluessel" ist der Name im Programm,
// "titel" die Überschrift in der Datei.
export const FRAGEN = [
  { schluessel: 'gemacht', titel: 'Was habe ich heute gemacht?' },
  { schluessel: 'gelernt', titel: 'Was habe ich gelernt oder was ist mir aufgefallen?' },
  { schluessel: 'morgen', titel: 'Was ist morgen wichtig?' },
];

// Nur noch für ältere Einträge (siehe oben)
export const TAGESTYPEN = ['Außendienst', 'Innendienst'];

// Auftragsarten zum Auswählen, jede mit eigener Farbe (für den Kalender im
// Verlauf) und einem Kürzel (steht im Kalender statt des langen Namens).
// Reihenfolge wie im Konzept; dazu Tage ohne Messung.
export const AUFTRAGSARTEN = [
  { name: 'Topographische Vermessung', kuerzel: 'TOP', farbe: '#2bb3a3' },
  { name: 'Grenzherstellung', kuerzel: 'GH', farbe: '#e5534b' },
  { name: 'Teilung', kuerzel: 'T', farbe: '#e3893f' },
  { name: 'Gebäudeeinmessung', kuerzel: 'AM', farbe: '#5b8def' },
  { name: 'Grobabsteckung', kuerzel: 'GAB', farbe: '#a371f7' },
  { name: 'Feinabsteckung', kuerzel: 'FAB', farbe: '#d16ac6' },
  { name: 'Grenzanzeige', kuerzel: 'GA', farbe: '#e3b341' },
  { name: 'Nivellement', kuerzel: 'NIV', farbe: '#57ab5a' },
  { name: 'Digital-Nivellement', kuerzel: 'DNIV', farbe: '#8ddb8c' },
  { name: 'Innendienst (nur Büro)', kuerzel: 'ID', farbe: '#8fa8ae' },
  { name: 'Berufsschule', kuerzel: 'BS', farbe: '#c69026' },
  { name: 'Frei / Urlaub / krank', kuerzel: 'FREI', farbe: '#545d68' },
  { name: 'Sonstiges', kuerzel: 'SO', farbe: '#b0b8c0' },
];

// Frühere Namen von Auftragsarten → heutiger Name. Alte Einträge werden beim
// Lesen umbenannt und beim nächsten Speichern mit dem neuen Namen geschrieben.
// „Lageplan“ ist dasselbe wie die Topographische Vermessung (03.12.2026).
const ALTE_NAMEN = {
  Lageplan: 'Topographische Vermessung',
};

// Alter Name → heutiger Name (alles andere bleibt, wie es ist)
export function heutigerName(auftragsart) {
  return Object.hasOwn(ALTE_NAMEN, auftragsart) ? ALTE_NAMEN[auftragsart] : auftragsart;
}

// Farbe einer Auftragsart (unbekannte oder leere: null)
export function farbeVon(auftragsart) {
  const art = AUFTRAGSARTEN.find((eintrag) => eintrag.name === heutigerName(auftragsart));
  return art ? art.farbe : null;
}

// Kürzel einer Auftragsart, z. B. „GH“. Unbekannte (von Hand in die Datei
// geschrieben) erscheinen mit ihrem Namen, leere als "".
export function kuerzelVon(auftragsart) {
  const art = AUFTRAGSARTEN.find((eintrag) => eintrag.name === heutigerName(auftragsart));
  return art ? art.kuerzel : String(auftragsart || '');
}

// Höchstens so viele Aufträge an einem Tag
export const MAX_AUFTRAEGE = 9;

// Ein Auftrag zählt, sobald Auftragsart, Straße oder Stadtteil angegeben ist.
export function istLeererAuftrag(auftrag) {
  return !einzeilig(auftrag.art) && !einzeilig(auftrag.strasse) && !einzeilig(auftrag.stadtteil);
}

// Freitext für den Dateikopf: eine Zeile, nicht zu lang
export function einzeilig(text, laenge = 80) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, laenge);
}

// ---------- Uhrzeit ----------

// Prüft, ob ein Text eine Uhrzeit im Format SS:MM ist (00:00 bis 23:59).
export function istGueltigeUhrzeit(text) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(text);
}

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
  const zeilen = ['---', 'datum: ' + eintrag.datum];
  // Freiwillige Angaben nur schreiben, wenn sie da und gültig sind
  const auftraege = (eintrag.auftraege || []).filter((auftrag) => !istLeererAuftrag(auftrag)).slice(0, MAX_AUFTRAEGE);
  auftraege.forEach((auftrag, index) => {
    const nummer = index === 0 ? '' : '_' + (index + 1); // 1. Auftrag ohne Nummer (wie früher)
    for (const [schluessel, wert] of [['auftragsart', auftrag.art], ['strasse', auftrag.strasse], ['stadtteil', auftrag.stadtteil]]) {
      if (einzeilig(wert)) {
        zeilen.push(schluessel + nummer + ': ' + einzeilig(wert));
      }
    }
  });
  if (istGueltigeUhrzeit(eintrag.ankunftMorgens)) {
    zeilen.push('ankunft_morgens: ' + eintrag.ankunftMorgens);
  }
  if (istGueltigeUhrzeit(eintrag.ankunftNachmittags)) {
    zeilen.push('ankunft_nachmittags: ' + eintrag.ankunftNachmittags);
  }
  if (TAGESTYPEN.includes(eintrag.tagestyp)) {
    zeilen.push('tagestyp: ' + eintrag.tagestyp);
  }
  zeilen.push('---', '', '# Tagesabschluss ' + datumDeutsch(eintrag.datum), '');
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
  const eintrag = {
    datum: '', auftraege: [], ankunftMorgens: '', ankunftNachmittags: '', tagestyp: '',
    gemacht: '', gelernt: '', morgen: '',
  };
  const auftragNr = []; // Index 1 … 9 → { art, strasse, stadtteil }
  let inhalt = String(text || '').replace(/\r\n?/g, '\n');
  let altAnkunft = '';

  // 1. Kopf (Frontmatter) zwischen den beiden "---"-Zeilen lesen
  const kopf = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(inhalt);
  if (kopf) {
    for (const zeile of kopf[1].split('\n')) {
      const teil = /^([a-z_]+?)(?:_([1-9]))?:(.*)$/.exec(zeile);
      if (!teil) {
        continue;
      }
      const wert = ohneAnfuehrungszeichen(teil[3]);
      // Angaben zu einem Auftrag (ohne Nummer = 1. Auftrag)
      if (['auftragsart', 'strasse', 'stadtteil'].includes(teil[1])) {
        const nr = Number(teil[2] || 1);
        auftragNr[nr] = auftragNr[nr] || { art: '', strasse: '', stadtteil: '' };
        const feld = teil[1] === 'auftragsart' ? 'art' : teil[1];
        auftragNr[nr][feld] = feld === 'art' ? heutigerName(einzeilig(wert)) : einzeilig(wert);
        continue;
      }
      if (teil[2]) {
        continue; // andere Felder haben keine Nummer
      }
      if (teil[1] === 'datum') {
        eintrag.datum = wert;
      }
      if (teil[1] === 'ankunft_morgens' && istGueltigeUhrzeit(wert)) {
        eintrag.ankunftMorgens = wert;
      }
      if (teil[1] === 'ankunft_nachmittags' && istGueltigeUhrzeit(wert)) {
        eintrag.ankunftNachmittags = wert;
      }
      if (teil[1] === 'ankunft_buero' && istGueltigeUhrzeit(wert)) {
        altAnkunft = wert; // ältere Einträge – wird unten einsortiert
      }
      if (teil[1] === 'tagestyp') {
        eintrag.tagestyp = wert;
      }
    }
    inhalt = inhalt.slice(kopf[0].length);
  }
  // Aufträge der Reihe nach (Lücken in der Nummerierung werden übersprungen)
  eintrag.auftraege = auftragNr.filter((auftrag) => auftrag && !istLeererAuftrag(auftrag));
  // Alte „ankunft_buero“ nach der Uhrzeit einsortieren (nur wenn das Feld noch frei ist)
  if (altAnkunft) {
    if (altAnkunft < '12:00' && !eintrag.ankunftMorgens) {
      eintrag.ankunftMorgens = altAnkunft;
    } else if (altAnkunft >= '12:00' && !eintrag.ankunftNachmittags) {
      eintrag.ankunftNachmittags = altAnkunft;
    }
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
