// wissen.js – der Reiter „Wissen“ (dein Almanach).
//
// Zwei Ansichten, gesteuert über die Adresse:
//   #wissen                      → Übersicht aller Seiten, nach Bereichen
//   #wissen/aussendienst/gh      → eine einzelne Seite (ansehen und bearbeiten)
// So funktioniert auch der Zurück-Knopf des Handys.
//
// Die Seiten liegen als Markdown-Dateien im privaten Daten-Repository unter
// wissen/<bereich>/<name>.md (Aufbau siehe wissen-daten.js).

import { ladeZugang } from './einstellungen.js';
import { ladeDateibaum, ladeDatei, speichereDatei } from './github.js';
import { zeigeMeldung, versteckeMeldung } from './anzeige.js';
import {
  BEREICHE,
  bereichNach,
  seiteAusPfad,
  pfadFuerSeite,
  nameAusText,
  vorlageInhalt,
  hauptueberschrift,
  erzeugeSeite,
  leseSeite,
  zerlegeInhalt,
} from './wissen-daten.js';

// ---------- Was sich der Reiter merkt ----------

// Bereits geladene Seiten: Pfad → { sha, seite }. Spart Anfragen: Eine Datei
// wird nur neu geladen, wenn sich ihr sha (ihre Versionskennung) geändert hat.
const zwischenspeicher = new Map();

let aktuell = null; //       Die gerade geöffnete Seite: { ordner, name, pfad, sha, seite }
let bearbeitet = false; //   Wurde im Bearbeiten-Formular etwas getippt?
let ladeNummer = 0; //       Schutz vor veralteten Antworten bei schnellem Wechseln
let letzteAdresse = ''; //   Für „Änderungen verwerfen?“ beim Verlassen

const el = {};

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

// Textfelder wachsen mit, damit man beim Tippen alles sieht.
function passeHoeheAn(feld) {
  feld.style.height = 'auto';
  feld.style.height = feld.scrollHeight + 'px';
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
  const pfad = teile.length === 3 ? 'wissen/' + teile[1] + '/' + teile[2] + '.md' : '';
  const seite = seiteAusPfad(pfad); // prüft Bereich und Namen
  return seite || { uebersicht: true };
}

// ---------- Übersicht ----------

// Lädt alle Wissensseiten (nur geänderte neu) und gibt sie zurück:
// [{ ordner, name, pfad, sha, seite }, …]
async function ladeAlleSeiten(zugang) {
  const dateien = (await ladeDateibaum(zugang))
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

  return dateien
    .filter((datei) => zwischenspeicher.has(datei.pfad))
    .map((datei) => ({ ...datei.ort, pfad: datei.pfad, ...zwischenspeicher.get(datei.pfad) }));
}

// Erst nach „reihenfolge“ (Seiten ohne Angabe ans Ende), dann nach Kürzel bzw. Titel
function vergleicheSeiten(a, b) {
  const ra = a.seite.reihenfolge ?? Infinity;
  const rb = b.seite.reihenfolge ?? Infinity;
  if (ra !== rb) {
    return ra - rb;
  }
  const na = (a.seite.kuerzel || a.seite.titel).toLocaleLowerCase('de');
  const nb = (b.seite.kuerzel || b.seite.titel).toLocaleLowerCase('de');
  return na.localeCompare(nb, 'de');
}

function baueUebersicht(seiten) {
  const teile = [];
  for (const bereich of BEREICHE) {
    const block = neu('section', 'karte wissen-bereich');
    block.append(neu('h3', 'wissen-bereich-titel', bereich.titel));

    const inBereich = seiten
      .filter((eintrag) => eintrag.ordner === bereich.ordner)
      .sort(vergleicheSeiten);

    if (inBereich.length === 0) {
      block.append(neu('p', 'hinweis klein', 'Noch keine Seiten. Tippe oben auf „+ Neue Seite“.'));
    } else {
      const liste = neu('ul', 'wissen-liste');
      for (const eintrag of inBereich) {
        const link = neu('a', 'wissen-link');
        link.href = '#wissen/' + eintrag.ordner + '/' + eintrag.name;
        if (eintrag.seite.kuerzel) {
          link.append(neu('span', 'abzeichen abzeichen-aussen', eintrag.seite.kuerzel));
        }
        link.append(neu('span', 'wissen-link-titel', eintrag.seite.titel));
        const punkt = neu('li');
        punkt.append(link);
        liste.append(punkt);
      }
      block.append(liste);
    }
    teile.push(block);
  }
  el.liste.replaceChildren(...teile);
}

async function zeigeUebersicht() {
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
    const seiten = await ladeAlleSeiten(zugang);
    if (nummer !== ladeNummer) {
      return;
    }
    baueUebersicht(seiten);
    versteckeMeldung(el.meldung);
  } catch (fehler) {
    if (nummer === ladeNummer) {
      zeigeMeldung(el.meldung, fehler.message, 'schlecht');
    }
  }
}

// ---------- Eine Seite ansehen ----------

// Baut den Inhalt einer Seite aus Bausteinen (Überschriften, Punkte, Absätze).
function baueInhalt(seite) {
  const bausteine = zerlegeInhalt(seite.inhalt);
  const teile = [];

  bausteine.forEach((baustein, i) => {
    if (baustein.art === 'abschnitt') {
      teile.push(neu('h3', 'wissen-abschnitt', baustein.text));
      // Folgt direkt der nächste Abschnitt (oder nichts mehr)? Dann ist dieser leer.
      const naechster = bausteine[i + 1];
      if (!naechster || naechster.art === 'abschnitt') {
        teile.push(neu('p', 'hinweis klein', '(noch leer)'));
      }
    } else if (baustein.art === 'unterabschnitt') {
      teile.push(neu('h4', 'wissen-unterabschnitt', baustein.text));
    } else if (baustein.art === 'punkt') {
      teile.push(neu('p', 'wissen-punkt ebene-' + baustein.ebene, baustein.text));
    } else {
      teile.push(neu('p', 'wissen-absatz', baustein.text));
    }
  });

  if (teile.length === 0) {
    teile.push(neu('p', 'hinweis', 'Diese Seite ist noch leer. Tippe auf „Bearbeiten“.'));
  }
  el.inhalt.replaceChildren(...teile);
}

function zeigeGeladeneSeite() {
  el.seiteTitel.textContent = hauptueberschrift(aktuell.seite);
  zeigeAnsicht();
}

function zeigeAnsicht() {
  baueInhalt(aktuell.seite);
  el.inhalt.hidden = false;
  el.knopfBearbeiten.hidden = false;
  el.bearbeitenFormular.hidden = true;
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
    el.seiteTitel.textContent = '';
    el.inhalt.replaceChildren(neu('p', 'hinweis', 'Lade …'));
    el.knopfBearbeiten.hidden = true;
    el.bearbeitenFormular.hidden = true;
  }

  const zugang = ladeZugang();
  if (!zugang) {
    melde(el.seiteMeldung, 'Noch kein GitHub-Zugang eingerichtet – siehe Reiter „Mehr“.', 'info');
    return;
  }

  const nummer = ++ladeNummer;
  try {
    const datei = await ladeDatei(zugang, pfad);
    if (nummer !== ladeNummer || bearbeitet) {
      return; // veraltet – oder es wird schon bearbeitet: dann nichts überschreiben
    }
    if (!datei) {
      zwischenspeicher.delete(pfad);
      aktuell = null;
      el.seiteTitel.textContent = 'Seite nicht gefunden';
      el.inhalt.replaceChildren(neu('p', 'hinweis', 'Diese Seite gibt es (nicht mehr). Zurück zur Übersicht über „← Wissen“.'));
      el.knopfBearbeiten.hidden = true;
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

// ---------- Bearbeiten ----------

function starteBearbeiten() {
  if (!aktuell) {
    return;
  }
  const mitKuerzel = bereichNach(aktuell.ordner).mitKuerzel;
  el.kuerzelGruppe.hidden = !mitKuerzel;
  el.bearbKuerzel.value = aktuell.seite.kuerzel;
  el.bearbTitel.value = aktuell.seite.titel;
  el.bearbInhalt.value = aktuell.seite.inhalt;
  bearbeitet = false;
  versteckeMeldung(el.seiteMeldung);
  versteckeMeldung(el.bearbeitenMeldung);

  el.inhalt.hidden = true;
  el.knopfBearbeiten.hidden = true;
  el.bearbeitenFormular.hidden = false;
  passeHoeheAn(el.bearbInhalt);
  el.bearbTitel.focus();
}

function beendeBearbeiten() {
  bearbeitet = false;
  if (aktuell) {
    zeigeAnsicht();
  }
}

function brichBearbeitenAb() {
  if (bearbeitet && !confirm('Deine Änderungen an dieser Seite verwerfen?')) {
    return;
  }
  beendeBearbeiten();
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
    titel: el.bearbTitel.value.trim(),
    kuerzel: bereichNach(aktuell.ordner).mitKuerzel ? el.bearbKuerzel.value.trim() : '',
    reihenfolge: aktuell.seite.reihenfolge, // bleibt, wie sie war
    inhalt: el.bearbInhalt.value,
  };
  if (!seite.titel) {
    melde(el.bearbeitenMeldung, 'Bitte einen Titel eingeben.', 'schlecht');
    el.bearbTitel.focus();
    return;
  }

  const seiteVorher = aktuell;
  el.bearbeitenBereich.disabled = true;
  melde(el.bearbeitenMeldung, 'Speichere …', 'info');

  try {
    // Direkt vor dem Speichern nachsehen: Wurde die Seite inzwischen woanders geändert?
    const vorhanden = await ladeDatei(zugang, seiteVorher.pfad);
    const aktuellerSha = vorhanden ? vorhanden.sha : null;
    if (aktuellerSha && aktuellerSha !== seiteVorher.sha) {
      const ueberschreiben = confirm('Diese Seite wurde inzwischen geändert (z. B. auf einem anderen Gerät). ' +
        'Mit deinem Text überschreiben? „Abbrechen“ lässt dich weiter bearbeiten.');
      if (!ueberschreiben) {
        melde(el.bearbeitenMeldung, 'Nicht gespeichert. Tipp: deinen Text kopieren, abbrechen und die Seite neu öffnen.', 'info');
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
    el.seiteTitel.textContent = hauptueberschrift(gespeichert);
    beendeBearbeiten();
    melde(el.seiteMeldung, 'Gespeichert ✓', 'gut');
  } catch (fehler) {
    melde(el.bearbeitenMeldung, fehler.message + ' Dein Text bleibt im Formular.', 'schlecht');
  } finally {
    el.bearbeitenBereich.disabled = false;
  }
}

// ---------- Neue Seite ----------

function zeigeNeuFormular(anzeigen) {
  el.neuFormular.hidden = !anzeigen;
  el.knopfNeu.hidden = anzeigen;
  versteckeMeldung(el.neuMeldung);
  if (anzeigen) {
    el.neuKuerzel.value = '';
    el.neuTitel.value = '';
    passeNeuFormularAn();
    (el.neuKuerzelGruppe.hidden ? el.neuTitel : el.neuKuerzel).focus();
  }
}

function passeNeuFormularAn() {
  el.neuKuerzelGruppe.hidden = !bereichNach(el.neuOrdner.value).mitKuerzel;
}

async function legeSeiteAn(ereignis) {
  ereignis.preventDefault();
  versteckeMeldung(el.neuMeldung);

  const zugang = ladeZugang();
  if (!zugang) {
    melde(el.neuMeldung, 'Bitte zuerst unter „Mehr“ deinen GitHub-Zugang eintragen.', 'schlecht');
    return;
  }

  const ordner = el.neuOrdner.value;
  const bereich = bereichNach(ordner);
  if (!bereich) {
    return;
  }
  const kuerzel = bereich.mitKuerzel ? el.neuKuerzel.value.trim() : '';
  const titel = el.neuTitel.value.trim();
  if (!titel) {
    melde(el.neuMeldung, 'Bitte einen Titel eingeben.', 'schlecht');
    el.neuTitel.focus();
    return;
  }
  // Dateiname: aus dem Kürzel, wenn es eines gibt (gh.md), sonst aus dem Titel
  const name = nameAusText(kuerzel || titel);
  if (!name) {
    melde(el.neuMeldung, 'Bitte Buchstaben oder Ziffern im ' + (kuerzel ? 'Kürzel' : 'Titel') + ' verwenden.', 'schlecht');
    return;
  }
  const pfad = pfadFuerSeite(ordner, name);

  el.neuBereich.disabled = true;
  melde(el.neuMeldung, 'Lege an …', 'info');
  try {
    if (await ladeDatei(zugang, pfad)) {
      melde(el.neuMeldung, 'Eine Seite „' + (kuerzel || titel) + '“ gibt es schon in diesem Bereich.', 'schlecht');
      return;
    }
    const seite = { titel, kuerzel, inhalt: vorlageInhalt(ordner) };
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
    zeigeUebersicht();
  } else {
    zeigeSeite(ort);
  }
}

// ---------- Start ----------

export function initWissen() {
  el.uebersicht = document.getElementById('wissen-uebersicht');
  el.liste = document.getElementById('wissen-liste');
  el.meldung = document.getElementById('wissen-meldung');
  el.knopfNeu = document.getElementById('knopf-wissen-neu');
  el.neuFormular = document.getElementById('wissen-neu-formular');
  el.neuBereich = document.getElementById('wissen-neu-bereich');
  el.neuOrdner = document.getElementById('neu-ordner');
  el.neuKuerzelGruppe = document.getElementById('neu-kuerzel-gruppe');
  el.neuKuerzel = document.getElementById('neu-kuerzel');
  el.neuTitel = document.getElementById('neu-titel');
  el.neuMeldung = document.getElementById('wissen-neu-meldung');

  el.seiteAnsicht = document.getElementById('wissen-seite');
  el.seiteTitel = document.getElementById('wissen-seite-titel');
  el.seiteMeldung = document.getElementById('wissen-seite-meldung');
  el.inhalt = document.getElementById('wissen-seite-inhalt');
  el.knopfBearbeiten = document.getElementById('knopf-seite-bearbeiten');
  el.bearbeitenFormular = document.getElementById('wissen-bearbeiten-formular');
  el.bearbeitenBereich = document.getElementById('wissen-bearbeiten-bereich');
  el.kuerzelGruppe = document.getElementById('bearb-kuerzel-gruppe');
  el.bearbKuerzel = document.getElementById('bearb-kuerzel');
  el.bearbTitel = document.getElementById('bearb-titel');
  el.bearbInhalt = document.getElementById('bearb-inhalt');
  el.bearbeitenMeldung = document.getElementById('wissen-bearbeiten-meldung');

  el.knopfNeu.addEventListener('click', () => zeigeNeuFormular(true));
  document.getElementById('knopf-neu-abbrechen').addEventListener('click', () => zeigeNeuFormular(false));
  el.neuOrdner.addEventListener('change', passeNeuFormularAn);
  el.neuFormular.addEventListener('submit', legeSeiteAn);

  el.knopfBearbeiten.addEventListener('click', starteBearbeiten);
  document.getElementById('knopf-bearbeiten-abbrechen').addEventListener('click', brichBearbeitenAb);
  el.bearbeitenFormular.addEventListener('submit', speichereSeite);
  el.bearbeitenFormular.addEventListener('input', (ereignis) => {
    bearbeitet = true;
    versteckeMeldung(el.bearbeitenMeldung);
    if (ereignis.target === el.bearbInhalt) {
      passeHoeheAn(el.bearbInhalt);
    }
  });

  window.addEventListener('beforeunload', (ereignis) => {
    if (bearbeitet) {
      ereignis.preventDefault();
    }
  });

  window.addEventListener('hashchange', aufAdresseReagieren);
  aufAdresseReagieren();
}
