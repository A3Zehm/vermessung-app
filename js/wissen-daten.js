// wissen-daten.js – wandelt eine Wissensseite (Almanach) in Markdown um und zurück.
//
// Eine Wissensseite im Programm ist ein einfaches Objekt:
//   { titel: "Grenzherstellung", kuerzel: "GH", reihenfolge: 2, inhalt: "## …" }
// kuerzel und reihenfolge sind freiwillig ("" bzw. null). Das Kürzel wird seit
// 28.11.2026 nicht mehr angezeigt oder abgefragt; steht es noch in einer Datei,
// bleibt es dort beim Speichern unverändert erhalten.
// In GitHub liegt sie als Textdatei, z. B. wissen/aussendienst/gh.md:
//
//   ---
//   titel: Grenzherstellung
//   kuerzel: GH
//   reihenfolge: 2
//   ---
//
//   # Grenzherstellung
//
//   ## Vermarkungsarten
//   …
//
//   ## Besondere Fälle
//
// "inhalt" ist alles unter der Hauptüberschrift (#). Die Hauptüberschrift
// selbst wird beim Speichern aus dem Titel neu gebildet.

// Die Bereiche im Reiter „Wissen“ = die Unterordner von wissen/. Man kann
// beliebig viele eigene Bereiche anlegen. Ein Bereich kann eine kleine Datei
// wissen/<ordner>/_bereich.md mit seinem Namen haben:
//
//   ---
//   titel: Glossar
//   ---
//
// Diese drei Bereiche gibt es immer (auch ohne _bereich.md):
export const STANDARD_BEREICHE = [
  { ordner: 'aussendienst', titel: 'Außendienst', reihenfolge: 1 },
  { ordner: 'innendienst', titel: 'Innendienst', reihenfolge: 2 },
  { ordner: 'allgemeines', titel: 'Allgemeines', reihenfolge: 3 },
];

const MUSTER_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function istGueltigerName(name) {
  return MUSTER_NAME.test(name);
}

// Name eines Bereichs, wenn er keine _bereich.md hat
export function standardTitel(ordner) {
  const bekannt = STANDARD_BEREICHE.find((bereich) => bereich.ordner === ordner);
  if (bekannt) {
    return bekannt.titel;
  }
  const text = ordner.replace(/-/g, ' ');
  return text.charAt(0).toLocaleUpperCase('de') + text.slice(1);
}

// "wissen/glossar/_bereich.md" → "glossar"; andere Dateien → null
export function bereichAusPfad(pfad) {
  const teile = /^wissen\/([a-z0-9-]+)\/_bereich\.md$/.exec(pfad);
  return teile && MUSTER_NAME.test(teile[1]) ? teile[1] : null;
}

export function pfadFuerBereich(ordner) {
  if (!MUSTER_NAME.test(ordner)) {
    throw new Error('Ungültiger Bereichsname: ' + ordner);
  }
  return 'wissen/' + ordner + '/_bereich.md';
}

export function erzeugeBereich(bereich) {
  const zeilen = ['---', 'titel: ' + einzeilig(bereich.titel)];
  const reihenfolge = leseReihenfolge(bereich.reihenfolge);
  if (reihenfolge !== null) {
    zeilen.push('reihenfolge: ' + reihenfolge);
  }
  zeilen.push('---', '');
  return zeilen.join('\n');
}

// Liest titel und reihenfolge aus einer _bereich.md
export function leseBereich(text, ordner) {
  const bereich = { ordner, titel: '', reihenfolge: null };
  const kopf = /^---\n([\s\S]*?)\n---/.exec(String(text || '').replace(/\r\n?/g, '\n'));
  if (kopf) {
    for (const zeile of kopf[1].split('\n')) {
      const teil = /^([a-z_]+):(.*)$/.exec(zeile);
      if (teil && teil[1] === 'titel') {
        bereich.titel = ohneAnfuehrungszeichen(teil[2]);
      }
      if (teil && teil[1] === 'reihenfolge') {
        bereich.reihenfolge = leseReihenfolge(teil[2]);
      }
    }
  }
  if (!bereich.titel) {
    bereich.titel = standardTitel(ordner);
  }
  return bereich;
}

// ---------- Pfade ----------

// Erkennt Wissensseiten: "wissen/aussendienst/gh.md" → { ordner: "aussendienst", name: "gh" }.
// Andere Dateien ergeben null.
export function seiteAusPfad(pfad) {
  const teile = /^wissen\/([a-z0-9-]+)\/([a-z0-9-]+)\.md$/.exec(pfad);
  if (!teile || !MUSTER_NAME.test(teile[1]) || !MUSTER_NAME.test(teile[2])) {
    return null;
  }
  return { ordner: teile[1], name: teile[2] };
}

// { ordner, name } → "wissen/aussendienst/gh.md" (mit Prüfung, damit kein seltsamer Pfad entsteht)
export function pfadFuerSeite(ordner, name) {
  if (!MUSTER_NAME.test(ordner) || !MUSTER_NAME.test(name)) {
    throw new Error('Ungültiger Seitenname: ' + ordner + '/' + name);
  }
  return 'wissen/' + ordner + '/' + name + '.md';
}

// Macht aus einem Titel einen Dateinamen: "Digital-Nivellement" → "digital-nivellement"
export function nameAusText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

// ---------- Vorlagen ----------

// Inhalt einer neuen, leeren Seite. In den Bäumen Außendienst und Innendienst
// steht ganz unten immer „Besondere Fälle“ („Was tun, wenn …“); die übrigen
// Zwischenüberschriften legst du selbst an.
export function vorlageInhalt(ordner) {
  if (ordner === 'aussendienst' || ordner === 'innendienst') {
    return '## Besondere Fälle\n';
  }
  return '## Notizen\n';
}

// Reihenfolge: ganze Zahl ab 1, sonst null (= keine Angabe, kommt ans Ende)
export function leseReihenfolge(wert) {
  const text = String(wert === null || wert === undefined ? '' : wert).trim();
  return /^\d{1,3}$/.test(text) && Number(text) > 0 ? Number(text) : null;
}

// ---------- Markdown schreiben ----------

// Kopfangaben dürfen nur eine Zeile lang sein.
function einzeilig(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

// Überschrift einer Seite = nur der Titel (ohne Kürzel)
export function hauptueberschrift(seite) {
  return einzeilig(seite.titel);
}

// Wissensseite → Markdown-Text für die Datei
export function erzeugeSeite(seite) {
  const zeilen = ['---', 'titel: ' + einzeilig(seite.titel)];
  if (einzeilig(seite.kuerzel)) {
    zeilen.push('kuerzel: ' + einzeilig(seite.kuerzel));
  }
  const reihenfolge = leseReihenfolge(seite.reihenfolge);
  if (reihenfolge !== null) {
    zeilen.push('reihenfolge: ' + reihenfolge);
  }
  zeilen.push('---', '', '# ' + hauptueberschrift(seite), '');
  const inhalt = String(seite.inhalt || '').replace(/\r\n?/g, '\n').trim();
  if (inhalt) {
    zeilen.push(inhalt, '');
  }
  return zeilen.join('\n');
}

// ---------- Markdown lesen ----------

function ohneAnfuehrungszeichen(wert) {
  return wert.trim().replace(/^(["'])(.*)\1$/, '$2');
}

// Markdown-Text aus der Datei → Wissensseite.
// "ersatzTitel" wird genommen, wenn die Datei keinen Titel hat (z. B. von Hand angelegt).
export function leseSeite(text, ersatzTitel) {
  const seite = { titel: '', kuerzel: '', reihenfolge: null, inhalt: '' };
  let inhalt = String(text || '').replace(/\r\n?/g, '\n');

  const kopf = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(inhalt);
  if (kopf) {
    for (const zeile of kopf[1].split('\n')) {
      const teil = /^([a-z_]+):(.*)$/.exec(zeile);
      if (!teil) {
        continue;
      }
      const wert = ohneAnfuehrungszeichen(teil[2]);
      if (teil[1] === 'titel') {
        seite.titel = wert;
      }
      if (teil[1] === 'kuerzel') {
        seite.kuerzel = wert;
      }
      if (teil[1] === 'reihenfolge') {
        seite.reihenfolge = leseReihenfolge(wert);
      }
    }
    inhalt = inhalt.slice(kopf[0].length);
  }

  // Die Hauptüberschrift (# …) gehört nicht zum Inhalt. Hat die Datei keinen
  // Titel im Kopf, nehmen wir sie als Titel.
  const erste = /^\s*# (.+)\n?/.exec(inhalt);
  if (erste) {
    if (!seite.titel) {
      seite.titel = erste[1].trim();
    }
    inhalt = inhalt.slice(erste[0].length);
  }

  if (!seite.titel) {
    seite.titel = ersatzTitel || 'Ohne Titel';
  }
  seite.inhalt = inhalt.trim();
  return seite;
}

// ---------- Für die Anzeige zerlegen ----------

// Zerlegt den Inhalt in Bausteine, die die Anzeige mit createElement baut
// (nie als HTML – Sicherheitsregel):
//   { art: 'abschnitt', text }            ## Überschrift
//   { art: 'unterabschnitt', text }       ### Überschrift
//   { art: 'punkt', text, ebene }         - Aufzählung (ebene 0, 1, 2 … nach Einrückung)
//   { art: 'absatz', text }               normaler Text (mehrere Zeilen möglich)
export function zerlegeInhalt(inhalt) {
  const bausteine = [];
  let absatz = null;

  const absatzBeenden = () => {
    if (absatz) {
      bausteine.push({ art: 'absatz', text: absatz.join('\n') });
      absatz = null;
    }
  };

  for (const zeile of String(inhalt || '').replace(/\r\n?/g, '\n').split('\n')) {
    const ueberschrift = /^\s*(#{2,6})\s+(.*)$/.exec(zeile);
    const punkt = /^(\s*)(?:[-*•]\s*|\d+[.)]\s+)(.*)$/.exec(zeile);

    if (zeile.trim() === '') {
      absatzBeenden();
    } else if (ueberschrift) {
      absatzBeenden();
      bausteine.push({
        art: ueberschrift[1].length === 2 ? 'abschnitt' : 'unterabschnitt',
        text: ueberschrift[2].trim(),
      });
    } else if (punkt && punkt[2].trim() !== '') {
      absatzBeenden();
      // Tab oder 2 Leerzeichen = eine Ebene tiefer
      const einrueckung = punkt[1].replace(/\t/g, '  ').length;
      bausteine.push({ art: 'punkt', text: punkt[2].trim(), ebene: Math.min(3, Math.floor(einrueckung / 2)) });
    } else {
      if (!absatz) {
        absatz = [];
      }
      absatz.push(zeile.trim());
    }
  }
  absatzBeenden();
  return bausteine;
}
