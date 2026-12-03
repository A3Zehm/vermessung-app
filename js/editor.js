// editor.js – das Schreibfeld der Wissensseiten mit Fett, Kursiv und Unterstrichen.
//
// Das Feld ist ein bearbeitbarer Bereich (contenteditable) statt eines
// einfachen Textfelds, damit man die Formatierung direkt sieht.
// Gespeichert wird weiterhin reiner Text (Markdown) in der Datei:
//   **fett**   *kursiv*   <u>unterstrichen</u>
// Ein echtes Sternchen im Text wird als \* gespeichert, damit es beim
// nächsten Öffnen nicht zur Formatierung wird.
//
// Sicherheit: Der Text wird NIE als HTML eingesetzt. Beim Öffnen baut das
// Programm jede Zeile selbst mit createElement/Textknoten auf; beim Speichern
// liest es nur den Text und die drei Formatierungen wieder aus. Eingefügter
// Text (Einfügen aus der Zwischenablage) kommt immer als reiner Text hinein.

const FORMATE = ['b', 'i', 'u']; // fett, kursiv, unterstrichen
const MARKE = { b: '**', i: '*', u: '<u>' };
const MARKE_ENDE = { b: '**', i: '*', u: '</u>' };
const ELEMENT = { b: 'strong', i: 'em', u: 'u' };

// ---------- Markdown → Anzeige ----------

// Gibt es ab Stelle "ab" noch ein passendes Schlusszeichen in der Zeile?
function hatSchluss(zeile, zeichen, ab) {
  let stelle = zeile.indexOf(zeichen, ab);
  while (stelle > 0 && zeile[stelle - 1] === '\\') {
    stelle = zeile.indexOf(zeichen, stelle + 1);
  }
  return stelle >= 0;
}

// Eine Zeile → Abschnitte mit Formatierung: [{ text, b, i, u }, …]
export function zerlegeZeile(zeile) {
  const teile = [];
  const an = { b: false, i: false, u: false };
  let puffer = '';
  const abschliessen = () => {
    if (puffer) {
      teile.push({ text: puffer, ...an });
      puffer = '';
    }
  };
  const umschalten = (format) => {
    abschliessen();
    an[format] = !an[format];
  };

  let i = 0;
  while (i < zeile.length) {
    const rest = zeile.slice(i);
    const danach = (laenge) => zeile[i + laenge];
    if (rest[0] === '\\' && (rest[1] === '*' || rest[1] === '<' || rest[1] === '\\')) {
      puffer += rest[1]; // geschütztes Zeichen, z. B. \* = echtes Sternchen
      i += 2;
    } else if (rest.startsWith('<u>') && !an.u && hatSchluss(zeile, '</u>', i + 3)) {
      umschalten('u');
      i += 3;
    } else if (rest.startsWith('</u>') && an.u) {
      umschalten('u');
      i += 4;
    } else if (rest.startsWith('**') && (an.b || (danach(2) && danach(2) !== ' ' && hatSchluss(zeile, '**', i + 2)))) {
      umschalten('b');
      i += 2;
    } else if (rest[0] === '*' && !(i === 0 && danach(1) === ' ') &&
      (an.i || (danach(1) && danach(1) !== ' ' && hatSchluss(zeile, '*', i + 1)))) {
      umschalten('i');
      i += 1;
    } else {
      puffer += rest[0];
      i += 1;
    }
  }
  abschliessen();
  return teile;
}

// Eine Zeile als Element (<div>) mit Textknoten und <strong>/<em>/<u>
function baueZeile(zeile) {
  const div = document.createElement('div');
  for (const teil of zerlegeZeile(zeile)) {
    let knoten = document.createTextNode(teil.text);
    for (const format of FORMATE.slice().reverse()) {
      if (teil[format]) {
        const huelle = document.createElement(ELEMENT[format]);
        huelle.append(knoten);
        knoten = huelle;
      }
    }
    div.append(knoten);
  }
  if (!div.firstChild) {
    div.append(document.createElement('br')); // leere Zeile braucht einen Platzhalter
  }
  return div;
}

// ---------- Anzeige → Markdown ----------

const BLOCK = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE']);

// Welche Formate setzt dieses Element? (auch Safari/Chrome-Varianten wie <b>, <i>)
function formateVon(element, geerbt) {
  const neu = { ...geerbt };
  const tag = element.tagName;
  if (tag === 'B' || tag === 'STRONG') neu.b = true;
  if (tag === 'I' || tag === 'EM') neu.i = true;
  if (tag === 'U') neu.u = true;
  const stil = element.style;
  if (stil) {
    if (stil.fontWeight === 'bold' || Number(stil.fontWeight) >= 600) neu.b = true;
    if (stil.fontStyle === 'italic') neu.i = true;
    if ((stil.textDecoration || '').includes('underline') || (stil.textDecorationLine || '').includes('underline')) neu.u = true;
  }
  return neu;
}

// Liest den bearbeitbaren Bereich in Zeilen aus Abschnitten [{ text, b, i, u }]
function leseZeilen(wurzel) {
  const zeilen = [];
  let aktuell = [];
  const zeileFertig = () => {
    zeilen.push(aktuell);
    aktuell = [];
  };

  function lauf(knoten, formate) {
    for (const kind of knoten.childNodes) {
      if (kind.nodeType === Node.TEXT_NODE) {
        // geschützte Leerzeichen und unsichtbare Zeichen → normale Leerzeichen bzw. weg
        const text = kind.nodeValue.replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '').replace(/\r?\n/g, ' ');
        if (text) {
          aktuell.push({ text, ...formate });
        }
      } else if (kind.nodeType === Node.ELEMENT_NODE) {
        if (kind.tagName === 'BR') {
          // Ein <br> am Ende eines Blocks ist nur der Platzhalter der leeren Zeile
          const istPlatzhalter = !kind.nextSibling && BLOCK.has(knoten.tagName) && knoten !== wurzel;
          if (!istPlatzhalter) {
            zeileFertig();
          }
        } else if (BLOCK.has(kind.tagName)) {
          if (aktuell.length > 0) {
            zeileFertig(); // Text davor gehört in eine eigene Zeile
          }
          lauf(kind, formateVon(kind, formate));
          zeileFertig();
        } else {
          lauf(kind, formateVon(kind, formate));
        }
      }
    }
  }

  lauf(wurzel, { b: false, i: false, u: false });
  if (aktuell.length > 0 || zeilen.length === 0) {
    zeileFertig();
  }
  return zeilen;
}

// Zeichen schützen, die sonst als Formatierung gelesen würden
function schuetze(text) {
  return text.replace(/\\(?=[*<\\])/g, '\\\\').replace(/\*/g, '\\*').replace(/<(\/?u>)/g, '\\<$1');
}

// Abschnitte einer Zeile → Markdown-Text mit **, * und <u>
function zeileAlsText(abschnitte) {
  // Leerzeichen am Rand eines formatierten Stücks ohne Formatierung schreiben
  // (sonst wird „** fett**“ beim nächsten Öffnen nicht erkannt)
  const stuecke = [];
  for (const teil of abschnitte) {
    const formatiert = FORMATE.some((format) => teil[format]);
    const rand = /^(\s*)([\s\S]*?)(\s*)$/.exec(teil.text);
    if (formatiert && rand[2] && (rand[1] || rand[3])) {
      if (rand[1]) stuecke.push({ text: rand[1], b: false, i: false, u: false });
      stuecke.push({ ...teil, text: rand[2] });
      if (rand[3]) stuecke.push({ text: rand[3], b: false, i: false, u: false });
    } else if (formatiert && !rand[2]) {
      stuecke.push({ text: teil.text, b: false, i: false, u: false });
    } else {
      stuecke.push(teil);
    }
  }
  // Benachbarte Stücke mit gleicher Formatierung zusammenlegen
  const zusammen = [];
  for (const teil of stuecke) {
    const vorher = zusammen[zusammen.length - 1];
    if (vorher && FORMATE.every((format) => vorher[format] === teil[format])) {
      vorher.text += teil.text;
    } else {
      zusammen.push({ ...teil });
    }
  }

  let text = '';
  const offen = []; // Reihenfolge der geöffneten Formate (zum richtigen Schließen)
  for (const teil of zusammen) {
    // Formate schließen, die hier nicht mehr gelten (dahinterliegende danach neu öffnen)
    const ersterFalscher = offen.findIndex((format) => !teil[format]);
    if (ersterFalscher >= 0) {
      for (let k = offen.length - 1; k >= ersterFalscher; k--) {
        text += MARKE_ENDE[offen[k]];
      }
      offen.length = ersterFalscher;
    }
    for (const format of FORMATE) {
      if (teil[format] && !offen.includes(format)) {
        text += MARKE[format];
        offen.push(format);
      }
    }
    text += schuetze(teil.text);
  }
  for (let k = offen.length - 1; k >= 0; k--) {
    text += MARKE_ENDE[offen[k]];
  }
  // Aufzählung „* Punkt“ am Zeilenanfang bleibt ein normales Sternchen
  return text.replace(/^\\\* /, '* ');
}

// ---------- Das Schreibfeld ----------

// Macht aus einem <div> das Schreibfeld. leiste: Element mit Knöpfen
// [data-format="bold|italic|underline"]. Gibt Befehle zurück.
export function erstelleEditor(feld, leiste) {
  feld.contentEditable = 'true';

  // Zeilen, die mit # beginnen, als Überschrift hervorheben (die # bleiben stehen)
  function markiereUeberschriften() {
    for (const zeile of feld.children) {
      zeile.classList.toggle('editor-ueberschrift', /^#{1,6} /.test(zeile.textContent));
    }
  }

  // Einfügen: immer nur reiner Text, nie fremdes HTML
  feld.addEventListener('paste', (ereignis) => {
    ereignis.preventDefault();
    const text = (ereignis.clipboardData && ereignis.clipboardData.getData('text/plain')) || '';
    document.execCommand('insertText', false, text);
  });
  feld.addEventListener('drop', (ereignis) => ereignis.preventDefault());
  feld.addEventListener('input', markiereUeberschriften);

  // Knöpfe: Fett, Kursiv, Unterstrichen
  const knoepfe = [...leiste.querySelectorAll('[data-format]')];
  for (const knopf of knoepfe) {
    // Beim Antippen nicht den Fokus aus dem Feld nehmen (sonst ist die Auswahl weg)
    knopf.addEventListener('pointerdown', (ereignis) => ereignis.preventDefault());
    knopf.addEventListener('mousedown', (ereignis) => ereignis.preventDefault());
    knopf.addEventListener('click', () => {
      if (document.activeElement !== feld) {
        feld.focus();
      }
      document.execCommand('styleWithCSS', false, false);
      document.execCommand(knopf.dataset.format, false, null);
      zeigeZustand();
    });
  }

  // Leuchten die Knöpfe? (Steht die Schreibmarke in fettem Text, leuchtet „F“.)
  function zeigeZustand() {
    const imFeld = feld.contains(document.getSelection().anchorNode);
    for (const knopf of knoepfe) {
      let aktiv = false;
      try {
        aktiv = imFeld && document.queryCommandState(knopf.dataset.format);
      } catch {
        aktiv = false;
      }
      knopf.setAttribute('aria-pressed', aktiv ? 'true' : 'false');
    }
  }
  document.addEventListener('selectionchange', zeigeZustand);
  feld.addEventListener('blur', () => {
    for (const knopf of knoepfe) {
      knopf.setAttribute('aria-pressed', 'false');
    }
  });

  return {
    // Markdown-Text der Seite ins Feld setzen
    setzeText(text) {
      const zeilen = String(text || '').replace(/\r\n?/g, '\n').split('\n');
      feld.replaceChildren(...zeilen.map(baueZeile));
      markiereUeberschriften();
    },
    // Inhalt des Felds als Markdown-Text
    leseText() {
      return leseZeilen(feld).map(zeileAlsText).join('\n');
    },
    // Während des Speicherns nichts ändern lassen
    sperre(gesperrt) {
      feld.contentEditable = gesperrt ? 'false' : 'true';
      for (const knopf of knoepfe) {
        knopf.disabled = gesperrt;
      }
    },
  };
}
