// wissen.js – der Reiter „Wissen“ (dein Almanach).
//
// Zwei Ansichten, gesteuert über die Adresse:
//   #wissen                      → die Ordner (Bereiche), wie im Datei-Explorer
//   #wissen/aussendienst         → die Seiten in einem Ordner
//   #wissen/aussendienst/gh      → eine einzelne Seite: oben die zugeordneten Notizen,
//                                  darunter ein großes Textfeld, in dem man direkt schreibt
// So funktioniert auch der Zurück-Knopf des Handys.
//
// Die Seiten liegen als Markdown-Dateien im privaten Daten-Repository unter
// wissen/<bereich>/<name>.md (Aufbau siehe wissen-daten.js).

import { ladeZugang } from './einstellungen.js';
import { ladeDateibaum, ladeDatei, speichereDatei } from './github.js';
import { erstelleEditor } from './editor.js';
import { zeigeMeldung, versteckeMeldung } from './anzeige.js';
import { ladeAlleNotizen, alleNotizen, entferneNotiz, ordneZu } from './notizen-laden.js';
import { zeitpunktDeutsch } from './notizen-daten.js';
import {
  STANDARD_BEREICHE,
  standardTitel,
  bereichAusPfad,
  pfadFuerBereich,
  erzeugeBereich,
  leseBereich,
  seiteAusPfad,
  istGueltigerName,
  pfadFuerSeite,
  nameAusText,
  vorlageInhalt,
  hauptueberschrift,
  erzeugeSeite,
  leseSeite,
} from './wissen-daten.js';

// ---------- Was sich der Reiter merkt ----------

// Bereits geladene Seiten: Pfad → { sha, seite }. Spart Anfragen: Eine Datei
// wird nur neu geladen, wenn sich ihr sha (ihre Versionskennung) geändert hat.
const zwischenspeicher = new Map();

let aktuell = null; //       Die gerade geöffnete Seite: { ordner, name, pfad, sha, seite }
let bearbeitet = false; //   Wurde im Bearbeiten-Formular etwas getippt?
let ladeNummer = 0; //       Schutz vor veralteten Antworten bei schnellem Wechseln
let letzteAdresse = ''; //   Für „Änderungen verwerfen?“ beim Verlassen
let offenerOrdner = ''; //   Welcher Ordner gerade offen ist ('' = oberste Ebene)
let letzteSeiten = []; //    Zuletzt geladene Seiten (für die Anzeige)
let neueProSeite = new Map(); // Seitenpfad → Anzahl zugeordneter, noch nicht eingearbeiteter Notizen
let bereiche = [...STANDARD_BEREICHE]; // Alle Bereiche (Standard + eigene), sortiert
const bereichDateien = new Map(); // Pfad der _bereich.md → { sha, bereich }

const NEUER_BEREICH = '__neu__'; // Wert der Auswahl „+ Neuer Bereich …“

const el = {};
let editor = null; // Schreibfeld mit Fett/Kursiv/Unterstrichen (editor.js)

// Kleiner Helfer: neues Element mit Klasse und (reinem!) Text anlegen.
function neu(tag, klasse, text) {
  const element = document.createElement(tag);
  if (klasse) {
    element.className = klasse;
  }
  if (text !== undefined) {
    element.textContent = text; // nie innerHTML – Sicherheitsregel
  }
  return element;
}

function melde(ziel, text, art) {
  zeigeMeldung(ziel, text, art);
  ziel.scrollIntoView({ block: 'nearest' });
}

// ---------- Adresse auswerten ----------

// "#wissen/aussendienst/gh" → { ordner: "aussendienst", name: "gh" }
// "#wissen" → { uebersicht: true }; andere Reiter → null
function leseAdresse() {
  const teile = location.hash.slice(1).split('/');
  if (teile[0] !== 'wissen') {
    return null;
  }
  if (teile.length === 1) {
    return { uebersicht: true };
  }
  if (teile.length === 2 && istGueltigerName(teile[1])) {
    return { uebersicht: true, ordner: teile[1] };
  }
  const pfad = teile.length === 3 ? 'wissen/' + teile[1] + '/' + teile[2] + '.md' : '';
  const seite = seiteAusPfad(pfad); // prüft Bereich und Namen
  return seite || { uebersicht: true };
}

// ---------- Übersicht ----------

// Lädt alle Wissensseiten (nur geänderte neu) und gibt sie zurück:
// [{ ordner, name, pfad, sha, seite }, …]
//   baum: der Dateibaum aus ladeDateibaum
async function ladeAlleSeiten(zugang, baum) {
  const dateien = baum
    .map((datei) => ({ ...datei, ort: seiteAusPfad(datei.pfad) }))
    .filter((datei) => datei.ort !== null);

  await Promise.all(
    dateien.map(async (datei) => {
      const bekannt = zwischenspeicher.get(datei.pfad);
      if (bekannt && bekannt.sha === datei.sha) {
        return;
      }
      const geladen = await ladeDatei(zugang, datei.pfad);
      if (geladen) {
        zwischenspeicher.set(datei.pfad, { sha: geladen.sha, seite: leseSeite(geladen.text, datei.ort.name) });
      }
    }),
  );

  await ladeBereiche(zugang, baum, dateien.map((datei) => datei.ort.ordner));

  return dateien
    .filter((datei) => zwischenspeicher.has(datei.pfad))
    .map((datei) => ({ ...datei.ort, pfad: datei.pfad, ...zwischenspeicher.get(datei.pfad) }));
}

// Ermittelt alle Bereiche: die drei Standard-Bereiche, jeder Ordner mit Seiten
// und jeder Ordner mit einer _bereich.md (Name und Reihenfolge stehen darin).
async function ladeBereiche(zugang, baum, ordnerMitSeiten) {
  const dateien = baum
    .map((datei) => ({ ...datei, ordner: bereichAusPfad(datei.pfad) }))
    .filter((datei) => datei.ordner !== null);

  await Promise.all(
    dateien.map(async (datei) => {
      const bekannt = bereichDateien.get(datei.pfad);
      if (bekannt && bekannt.sha === datei.sha) {
        return;
      }
      const geladen = await ladeDatei(zugang, datei.pfad);
      if (geladen) {
        bereichDateien.set(datei.pfad, { sha: geladen.sha, bereich: leseBereich(geladen.text, datei.ordner) });
      }
    }),
  );

  const nachOrdner = new Map();
  STANDARD_BEREICHE.forEach((bereich) => nachOrdner.set(bereich.ordner, { ...bereich }));
  ordnerMitSeiten.forEach((ordner) => {
    if (!nachOrdner.has(ordner)) {
      nachOrdner.set(ordner, { ordner, titel: standardTitel(ordner), reihenfolge: null });
    }
  });
  for (const datei of dateien) {
    const eintrag = bereichDateien.get(datei.pfad);
    if (eintrag) {
      const vorher = nachOrdner.get(datei.ordner);
      nachOrdner.set(datei.ordner, {
        ...eintrag.bereich,
        reihenfolge: eintrag.bereich.reihenfolge ?? (vorher ? vorher.reihenfolge : null),
      });
    }
  }
  bereiche = [...nachOrdner.values()].sort((a, b) => {
    const ra = a.reihenfolge ?? Infinity;
    const rb = b.reihenfolge ?? Infinity;
    return ra !== rb ? ra - rb : a.titel.localeCompare(b.titel, 'de');
  });
  fuelleBereichAuswahl();
}

// Die Auswahl „Bereich“ im Formular „Neue Seite“ mit allen Bereichen füllen
function fuelleBereichAuswahl() {
  const vorher = el.neuOrdner.value;
  const optionen = bereiche.map((bereich) => {
    const option = neu('option', '', bereich.titel);
    option.value = bereich.ordner;
    return option;
  });
  const neuOption = neu('option', '', '+ Neuer Bereich …');
  neuOption.value = NEUER_BEREICH;
  el.neuOrdner.replaceChildren(...optionen, neuOption);
  if ([...el.neuOrdner.options].some((option) => option.value === vorher)) {
    el.neuOrdner.value = vorher;
  }
  passeNeuFormularAn();
}

// Erst nach „reihenfolge“ (Seiten ohne Angabe ans Ende), dann nach Titel
function vergleicheSeiten(a, b) {
  const ra = a.seite.reihenfolge ?? Infinity;
  const rb = b.seite.reihenfolge ?? Infinity;
  if (ra !== rb) {
    return ra - rb;
  }
  const na = a.seite.titel.toLocaleLowerCase('de');
  const nb = b.seite.titel.toLocaleLowerCase('de');
  return na.localeCompare(nb, 'de');
}

// Für den Reiter „Notizen“ (Zuordnen): alle Seiten, nach Bereich und Reihenfolge sortiert.
// Ergebnis: [{ bereich: "Außendienst", seiten: [{ pfad, titel }, …] }, …]
export async function ladeSeitenAuswahl(zugang, baum) {
  const seiten = await ladeAlleSeiten(zugang, baum);
  return bereiche.map((bereich) => ({
    bereich: bereich.titel,
    seiten: seiten
      .filter((eintrag) => eintrag.ordner === bereich.ordner)
      .sort(vergleicheSeiten)
      .map((eintrag) => ({ pfad: eintrag.pfad, titel: eintrag.seite.titel })),
  })).filter((gruppe) => gruppe.seiten.length > 0);
}

function bereichTitel(ordner) {
  const bereich = bereiche.find((eintrag) => eintrag.ordner === ordner);
  return bereich ? bereich.titel : standardTitel(ordner);
}

// Eine Zeile in der Liste: ganze Zeile antippbar, rechts „›“
function baueZeile(href, symbol, titel, zusatz) {
  const link = neu('a', 'wissen-link');
  link.href = href;
  link.append(neu('span', 'wissen-symbol', symbol));
  link.append(neu('span', 'wissen-link-titel', titel));
  if (zusatz) {
    link.append(zusatz);
  }
  const punkt = neu('li');
  punkt.append(link);
  return punkt;
}

// Zeigt entweder die Ordner (oberste Ebene) oder die Seiten im offenen Ordner.
function baueUebersicht() {
  const seiten = letzteSeiten;
  const block = neu('section', 'karte wissen-bereich');
  const liste = neu('ul', 'wissen-liste');

  if (!offenerOrdner) {
    // Oberste Ebene: nur die Ordner
    el.titel.textContent = 'Wissen';
    el.ordnerZurueck.hidden = true;
    for (const bereich of bereiche) {
      const inOrdner = seiten.filter((eintrag) => eintrag.ordner === bereich.ordner);
      const neuImOrdner = inOrdner.reduce((summe, eintrag) => summe + (neueProSeite.get(eintrag.pfad) || 0), 0);
      const zusatz = neu('span', 'wissen-anzahl', inOrdner.length === 1 ? '1 Seite' : inOrdner.length + ' Seiten');
      const zeile = baueZeile('#wissen/' + bereich.ordner, '📁', bereich.titel, zusatz);
      if (neuImOrdner) {
        zeile.firstChild.insertBefore(neu('span', 'abzeichen abzeichen-neu', neuImOrdner + ' neu'), zusatz);
      }
      liste.append(zeile);
    }
  } else {
    // Ein Ordner ist offen: seine Seiten
    el.titel.textContent = bereichTitel(offenerOrdner);
    el.ordnerZurueck.hidden = false;
    const inOrdner = seiten.filter((eintrag) => eintrag.ordner === offenerOrdner).sort(vergleicheSeiten);
    for (const eintrag of inOrdner) {
      const anzahlNeu = neueProSeite.get(eintrag.pfad);
      const zusatz = anzahlNeu ? neu('span', 'abzeichen abzeichen-neu', anzahlNeu + ' neu') : null;
      liste.append(baueZeile('#wissen/' + eintrag.ordner + '/' + eintrag.name, '📄', eintrag.seite.titel, zusatz));
    }
    if (inOrdner.length === 0) {
      block.append(neu('p', 'hinweis klein', 'Dieser Ordner ist noch leer. Tippe oben auf „+ Neu“.'));
    }
  }

  if (liste.childElementCount > 0) {
    block.append(liste);
  }
  el.liste.replaceChildren(block);
}

async function zeigeUebersicht(ordner) {
  offenerOrdner = ordner || '';
  el.uebersicht.hidden = false;
  el.seiteAnsicht.hidden = true;
  aktuell = null;

  const zugang = ladeZugang();
  if (!zugang) {
    el.liste.replaceChildren();
    zeigeMeldung(el.meldung, 'Noch kein GitHub-Zugang eingerichtet – siehe Reiter „Mehr“.', 'info');
    return;
  }

  const nummer = ++ladeNummer;
  zeigeMeldung(el.meldung, 'Lade deine Wissensseiten …', 'info');
  try {
    const baum = await ladeDateibaum(zugang);
    const seiten = await ladeAlleSeiten(zugang, baum);
    const notizen = await ladeAlleNotizen(zugang, baum);
    if (nummer !== ladeNummer) {
      return;
    }
    // Wie viele neue Notizen hängen an jeder Seite?
    neueProSeite = new Map();
    for (const eintrag of notizen) {
      if (eintrag.notiz.zugeordnet) {
        neueProSeite.set(eintrag.notiz.zugeordnet, (neueProSeite.get(eintrag.notiz.zugeordnet) || 0) + 1);
      }
    }
    letzteSeiten = seiten;
    baueUebersicht();
    versteckeMeldung(el.meldung);
  } catch (fehler) {
    if (nummer === ladeNummer) {
      zeigeMeldung(el.meldung, fehler.message, 'schlecht');
    }
  }
}

// ---------- Eine Seite ansehen ----------

function zeigeGeladeneSeite() {
  el.seiteTitel.textContent = hauptueberschrift(aktuell.seite);
  el.seiteZurueck.href = '#wissen/' + aktuell.ordner;
  el.seiteZurueck.textContent = '← ' + bereichTitel(aktuell.ordner);
  zeigeNeueNotizen();
  zeigeEditor();
}

// Das Textfeld mit dem gespeicherten Stand der Seite füllen und zeigen
function zeigeEditor() {
  editor.setzeText(aktuell.seite.inhalt);
  bearbeitet = false;
  versteckeMeldung(el.bearbeitenMeldung);
  el.laden.hidden = true;
  el.bearbeitenFormular.hidden = false;
}

async function zeigeSeite(ort) {
  el.uebersicht.hidden = true;
  el.seiteAnsicht.hidden = false;
  versteckeMeldung(el.seiteMeldung);
  versteckeMeldung(el.bearbeitenMeldung);

  const pfad = pfadFuerSeite(ort.ordner, ort.name);
  const bekannt = zwischenspeicher.get(pfad);

  // Schon einmal geladen? Dann sofort zeigen, während im Hintergrund frisch geladen wird.
  if (bekannt) {
    aktuell = { ...ort, pfad, sha: bekannt.sha, seite: bekannt.seite };
    zeigeGeladeneSeite();
  } else {
    aktuell = null;
    el.neueNotizen.hidden = true;
    el.seiteTitel.textContent = '';
    el.laden.hidden = false;
    el.bearbeitenFormular.hidden = true;
  }

  const zugang = ladeZugang();
  if (!zugang) {
    melde(el.seiteMeldung, 'Noch kein GitHub-Zugang eingerichtet – siehe Reiter „Mehr“.', 'info');
    return;
  }

  const nummer = ++ladeNummer;
  ladeNeueNotizen(zugang); // läuft nebenher
  try {
    const datei = await ladeDatei(zugang, pfad);
    if (nummer !== ladeNummer || bearbeitet) {
      return; // veraltet – oder es wird schon bearbeitet: dann nichts überschreiben
    }
    if (!datei) {
      zwischenspeicher.delete(pfad);
      aktuell = null;
      el.neueNotizen.hidden = true;
      el.seiteTitel.textContent = 'Seite nicht gefunden';
      el.laden.hidden = true;
      el.bearbeitenFormular.hidden = true;
      melde(el.seiteMeldung, 'Diese Seite gibt es (nicht mehr). Zurück zur Übersicht über „← Wissen“.', 'info');
      return;
    }
    const seite = leseSeite(datei.text, ort.name);
    zwischenspeicher.set(pfad, { sha: datei.sha, seite });
    aktuell = { ...ort, pfad, sha: datei.sha, seite };
    zeigeGeladeneSeite();
  } catch (fehler) {
    if (nummer === ladeNummer) {
      melde(el.seiteMeldung, fehler.message, 'schlecht');
    }
  }
}

// ---------- Neue Notizen oben auf der Seite ----------

// Zeigt die Notizen, die der geöffneten Seite zugeordnet sind (aus dem Zwischenspeicher).
function zeigeNeueNotizen() {
  if (!aktuell) {
    el.neueNotizen.hidden = true;
    return;
  }
  const passend = alleNotizen()
    .filter((eintrag) => eintrag.notiz.zugeordnet === aktuell.pfad)
    .reverse(); // älteste zuerst – so wie sie reingekommen sind
  // Der Kasten steht immer da – auch leer, damit man sieht, wo Notizen ankommen.
  el.neueNotizen.hidden = false;
  if (passend.length === 0) {
    el.neueNotizenTitel.textContent = 'Neue Notizen';
    el.neueNotizenHinweis.textContent = 'Noch keine. Im Reiter „Notizen“ bei einer Notiz auf „Zuordnen“ tippen und diese Seite wählen – dann erscheint sie hier.';
  } else {
    el.neueNotizenTitel.textContent = passend.length === 1 ? '1 neue Notiz' : passend.length + ' neue Notizen';
    el.neueNotizenHinweis.textContent = 'Schreib das Wissen unten an der richtigen Stelle in den Text, speichere und tippe dann „Eingearbeitet ✓“.';
  }

  el.neueNotizenListe.replaceChildren(
    ...passend.map((eintrag) => {
      const block = neu('div', 'neue-notiz');
      block.append(neu('p', 'notiz-zeit', zeitpunktDeutsch(eintrag.notiz.erstellt)));
      block.append(neu('p', 'eintrag-text', eintrag.notiz.text));

      const reihe = neu('div', 'knopfreihe knopfreihe-klein');
      const fertig = neu('button', 'knopf knopf-klein', 'Eingearbeitet ✓');
      fertig.type = 'button';
      fertig.addEventListener('click', () => notizEingearbeitet(eintrag, fertig));
      const zurueck = neu('button', 'knopf knopf-zweit knopf-klein', 'Zurück zu Notizen');
      zurueck.type = 'button';
      zurueck.addEventListener('click', () => notizZurueck(eintrag, zurueck));
      reihe.append(fertig, zurueck);
      block.append(reihe);
      return block;
    }),
  );
}

// Lädt die Notizen frisch (nur geänderte) und zeigt die passenden an.
async function ladeNeueNotizen(zugang) {
  try {
    await ladeAlleNotizen(zugang, await ladeDateibaum(zugang));
    zeigeNeueNotizen();
  } catch (fehler) {
    melde(el.seiteMeldung, 'Neue Notizen konnten nicht geladen werden: ' + fehler.message, 'schlecht');
  }
}

// „Eingearbeitet ✓“: Die Notiz hat ihren Platz im Text gefunden → Datei löschen.
async function notizEingearbeitet(eintrag, knopf) {
  const zugang = ladeZugang();
  if (!zugang || !aktuell) {
    return;
  }
  if (!confirm('Ist die Notiz in die Seite eingearbeitet? Sie verschwindet dann hier oben.\n\n(Im Versionsverlauf auf GitHub bleibt sie erhalten.)')) {
    return;
  }
  knopf.disabled = true;
  try {
    await entferneNotiz(zugang, eintrag, 'eingearbeitet in ' + aktuell.seite.titel);
    zeigeNeueNotizen();
  } catch (fehler) {
    knopf.disabled = false;
    melde(el.seiteMeldung, fehler.message, 'schlecht');
  }
}

// „Zurück zu Notizen“: falsch zugeordnet → Zuordnung aufheben.
async function notizZurueck(eintrag, knopf) {
  const zugang = ladeZugang();
  if (!zugang) {
    return;
  }
  knopf.disabled = true;
  try {
    await ordneZu(zugang, eintrag, '', '');
    zeigeNeueNotizen();
    melde(el.seiteMeldung, 'Die Notiz liegt wieder im Reiter „Notizen“.', 'gut');
  } catch (fehler) {
    knopf.disabled = false;
    melde(el.seiteMeldung, fehler.message, 'schlecht');
  }
}

// ---------- Bearbeiten ----------

// „Änderungen verwerfen“: zurück zum gespeicherten Stand
function verwirfAenderungen() {
  if (bearbeitet && !confirm('Deine Änderungen an dieser Seite verwerfen?')) {
    return;
  }
  if (aktuell) {
    zeigeEditor();
  }
}

async function speichereSeite(ereignis) {
  ereignis.preventDefault();
  versteckeMeldung(el.bearbeitenMeldung);

  const zugang = ladeZugang();
  if (!zugang || !aktuell) {
    melde(el.bearbeitenMeldung, 'Bitte zuerst unter „Mehr“ deinen GitHub-Zugang eintragen.', 'schlecht');
    return;
  }

  const seite = {
    titel: aktuell.seite.titel, // der Titel bleibt (wird beim Anlegen festgelegt)
    kuerzel: aktuell.seite.kuerzel, // wird nicht mehr angezeigt, bleibt aber in der Datei
    reihenfolge: aktuell.seite.reihenfolge, // bleibt, wie sie war
    inhalt: editor.leseText(),
  };
  const seiteVorher = aktuell;
  el.bearbeitenBereich.disabled = true;
  editor.sperre(true);
  melde(el.bearbeitenMeldung, 'Speichere …', 'info');

  try {
    // Direkt vor dem Speichern nachsehen: Wurde die Seite inzwischen woanders geändert?
    const vorhanden = await ladeDatei(zugang, seiteVorher.pfad);
    const aktuellerSha = vorhanden ? vorhanden.sha : null;
    if (aktuellerSha && aktuellerSha !== seiteVorher.sha) {
      const ueberschreiben = confirm('Diese Seite wurde inzwischen geändert (z. B. auf einem anderen Gerät). ' +
        'Mit deinem Text überschreiben? „Abbrechen“ lässt dich weiter schreiben.');
      if (!ueberschreiben) {
        melde(el.bearbeitenMeldung, 'Nicht gespeichert. Tipp: deinen Text kopieren und die Seite neu öffnen.', 'info');
        return;
      }
    }

    const nachricht = 'Wissen: ' + hauptueberschrift(seite) + (aktuellerSha ? ' aktualisiert' : '');
    const text = erzeugeSeite(seite);
    const neuerSha = await speichereDatei(zugang, seiteVorher.pfad, text, nachricht, aktuellerSha);

    // So weiterarbeiten, wie die Datei jetzt aussieht
    const gespeichert = leseSeite(text, seiteVorher.name);
    zwischenspeicher.set(seiteVorher.pfad, { sha: neuerSha, seite: gespeichert });
    aktuell = { ...seiteVorher, sha: neuerSha, seite: gespeichert };
    bearbeitet = false;
    melde(el.bearbeitenMeldung, 'Gespeichert ✓', 'gut');
  } catch (fehler) {
    melde(el.bearbeitenMeldung, fehler.message + ' Dein Text bleibt im Feld.', 'schlecht');
  } finally {
    el.bearbeitenBereich.disabled = false;
    editor.sperre(false);
  }
}

// ---------- Neue Seite ----------

function zeigeNeuFormular(anzeigen) {
  el.neuFormular.hidden = !anzeigen;
  el.knopfNeu.hidden = anzeigen;
  versteckeMeldung(el.neuMeldung);
  if (anzeigen) {
    el.neuTitel.value = '';
    el.neuBereichName.value = '';
    if (offenerOrdner) {
      el.neuOrdner.value = offenerOrdner;
    }
    passeNeuFormularAn();
    el.neuTitel.focus();
  }
}

// Bei „+ Neuer Bereich …“ das Feld für den Namen des Bereichs zeigen
function passeNeuFormularAn() {
  el.neuBereichGruppe.hidden = el.neuOrdner.value !== NEUER_BEREICH;
}

async function legeSeiteAn(ereignis) {
  ereignis.preventDefault();
  versteckeMeldung(el.neuMeldung);

  const zugang = ladeZugang();
  if (!zugang) {
    melde(el.neuMeldung, 'Bitte zuerst unter „Mehr“ deinen GitHub-Zugang eintragen.', 'schlecht');
    return;
  }

  // Bereich: ein vorhandener – oder ein neuer, dessen Ordnername aus dem Namen entsteht
  let ordner = el.neuOrdner.value;
  let neuerBereichTitel = '';
  if (ordner === NEUER_BEREICH) {
    neuerBereichTitel = el.neuBereichName.value.trim();
    ordner = nameAusText(neuerBereichTitel);
    if (!ordner) {
      melde(el.neuMeldung, 'Bitte einen Namen für den neuen Bereich eingeben (mit Buchstaben oder Ziffern).', 'schlecht');
      el.neuBereichName.focus();
      return;
    }
    if (bereiche.some((bereich) => bereich.ordner === ordner)) {
      neuerBereichTitel = ''; // gibt es schon – dann einfach diesen nehmen
    }
  }
  const titel = el.neuTitel.value.trim();
  if (!titel) {
    melde(el.neuMeldung, 'Bitte einen Titel eingeben.', 'schlecht');
    el.neuTitel.focus();
    return;
  }
  // Dateiname aus dem Titel, z. B. „Digital-Nivellement“ → digital-nivellement.md
  const name = nameAusText(titel);
  if (!name) {
    melde(el.neuMeldung, 'Bitte Buchstaben oder Ziffern im Titel verwenden.', 'schlecht');
    return;
  }
  const pfad = pfadFuerSeite(ordner, name);

  el.neuBereich.disabled = true;
  melde(el.neuMeldung, 'Lege an …', 'info');
  try {
    if (await ladeDatei(zugang, pfad)) {
      melde(el.neuMeldung, 'Eine Seite „' + titel + '“ gibt es schon in diesem Bereich.', 'schlecht');
      return;
    }
    if (neuerBereichTitel) {
      const bereichPfad = pfadFuerBereich(ordner);
      if (!(await ladeDatei(zugang, bereichPfad))) {
        const bereichText = erzeugeBereich({ titel: neuerBereichTitel });
        const bereichSha = await speichereDatei(zugang, bereichPfad, bereichText, 'Wissen: neuer Bereich ' + neuerBereichTitel, null);
        bereichDateien.set(bereichPfad, { sha: bereichSha, bereich: leseBereich(bereichText, ordner) });
      }
    }
    const seite = { titel, kuerzel: '', inhalt: vorlageInhalt(ordner) };
    const text = erzeugeSeite(seite);
    const sha = await speichereDatei(zugang, pfad, text, 'Wissen: neue Seite ' + hauptueberschrift(seite), null);
    zwischenspeicher.set(pfad, { sha, seite: leseSeite(text, name) });
    zeigeNeuFormular(false);
    location.hash = 'wissen/' + ordner + '/' + name; // neue Seite öffnen
  } catch (fehler) {
    melde(el.neuMeldung, fehler.message, 'schlecht');
  } finally {
    el.neuBereich.disabled = false;
  }
}

// ---------- Seitenwechsel ----------

function aufAdresseReagieren() {
  const adresse = location.hash;

  // Wird gerade bearbeitet und die Seite verlassen? Erst nachfragen.
  if (bearbeitet) {
    if (adresse === letzteAdresse) {
      return; // wieder zurück auf der bearbeiteten Seite – Formular bleibt, wie es ist
    }
    if (!confirm('Du hast ungespeicherte Änderungen. Seite trotzdem verlassen?')) {
      location.hash = letzteAdresse.slice(1); // zurück zur bearbeiteten Seite
      return;
    }
    bearbeitet = false;
  }
  letzteAdresse = adresse;

  const ort = leseAdresse();
  if (!ort) {
    return; // anderer Reiter
  }
  if (ort.uebersicht) {
    zeigeUebersicht(ort.ordner);
  } else {
    zeigeSeite(ort);
  }
}

// ---------- Start ----------

export function initWissen() {
  el.uebersicht = document.getElementById('wissen-uebersicht');
  el.titel = document.getElementById('titel-wissen');
  el.ordnerZurueck = document.getElementById('wissen-ordner-zurueck');
  el.seiteZurueck = document.getElementById('wissen-seite-zurueck');
  el.liste = document.getElementById('wissen-liste');
  el.meldung = document.getElementById('wissen-meldung');
  el.knopfNeu = document.getElementById('knopf-wissen-neu');
  el.neuFormular = document.getElementById('wissen-neu-formular');
  el.neuBereich = document.getElementById('wissen-neu-bereich');
  el.neuOrdner = document.getElementById('neu-ordner');
  el.neuTitel = document.getElementById('neu-titel');
  el.neuBereichGruppe = document.getElementById('neu-bereich-gruppe');
  el.neuBereichName = document.getElementById('neu-bereich-name');
  el.neuMeldung = document.getElementById('wissen-neu-meldung');

  el.seiteAnsicht = document.getElementById('wissen-seite');
  el.seiteTitel = document.getElementById('wissen-seite-titel');
  el.seiteMeldung = document.getElementById('wissen-seite-meldung');
  el.laden = document.getElementById('wissen-seite-laden');
  el.neueNotizen = document.getElementById('wissen-neue-notizen');
  el.neueNotizenTitel = document.getElementById('neue-notizen-titel');
  el.neueNotizenListe = document.getElementById('neue-notizen-liste');
  el.neueNotizenHinweis = document.getElementById('neue-notizen-hinweis');
  el.bearbeitenFormular = document.getElementById('wissen-bearbeiten-formular');
  el.bearbeitenBereich = document.getElementById('wissen-bearbeiten-bereich');
  el.bearbInhalt = document.getElementById('bearb-inhalt');
  editor = erstelleEditor(el.bearbInhalt, document.getElementById('editor-leiste'));
  el.bearbeitenMeldung = document.getElementById('wissen-bearbeiten-meldung');

  el.knopfNeu.addEventListener('click', () => zeigeNeuFormular(true));
  document.getElementById('knopf-neu-abbrechen').addEventListener('click', () => zeigeNeuFormular(false));
  el.neuFormular.addEventListener('submit', legeSeiteAn);
  el.neuOrdner.addEventListener('change', () => {
    passeNeuFormularAn();
    if (el.neuOrdner.value === NEUER_BEREICH) {
      el.neuBereichName.focus(); // läuft direkt im Ereignis → iPhone öffnet die Tastatur
    }
  });

  document.getElementById('knopf-bearbeiten-abbrechen').addEventListener('click', verwirfAenderungen);
  el.bearbeitenFormular.addEventListener('submit', speichereSeite);
  el.bearbeitenFormular.addEventListener('input', (ereignis) => {
    bearbeitet = true;
    versteckeMeldung(el.bearbeitenMeldung);
  });

  window.addEventListener('beforeunload', (ereignis) => {
    if (bearbeitet) {
      ereignis.preventDefault();
    }
  });

  window.addEventListener('hashchange', aufAdresseReagieren);
  aufAdresseReagieren();
}
