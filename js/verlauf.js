// verlauf.js – der Reiter „Verlauf“: ein Monatskalender.
//
// Jeder Tag mit Tagebuch-Eintrag ist farbig – die Farbe zeigt die Auftragsart
// (Liste und Farben in tagebuch.js). Tippt man auf einen Tag, öffnet sich ein
// Fenster mit allen Angaben dieses Tages und dem Knopf „Bearbeiten“.
//
// Laden: Eine Anfrage holt die Liste aller Dateien (mit Versionskennung „sha“).
// Geladen werden nur die Einträge des angezeigten Monats – und nur, wenn sie
// neu sind oder sich geändert haben.

import { ladeZugang } from './einstellungen.js';
import { ladeDateibaum, ladeDatei } from './github.js';
import { zeigeMeldung, versteckeMeldung } from './anzeige.js';
import {
  FRAGEN,
  AUFTRAGSARTEN,
  farbeVon,
  kuerzelVon,
  heuteAlsText,
  datumAusPfad,
  datumMitWochentag,
  pfadFuerDatum,
  leseMarkdown,
} from './tagebuch.js';
import { oeffneTag } from './heute.js';

const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

// Kurze Überschriften im Fenster (die Fragen selbst sind recht lang)
const KURZTITEL = {
  gemacht: 'Gemacht',
  gelernt: 'Gelernt / aufgefallen',
  morgen: 'Morgen wichtig',
};

const el = {};
let ladeNummer = 0; //            Schutz, falls mehrmals schnell hintereinander geladen wird
let shaNachDatum = new Map(); //  Datum → sha aller Tagebuch-Dateien (aus dem Dateibaum)
const eintraege = new Map(); //   Datum → { sha, eintrag } (bereits geladene Einträge)
let jahr; //                      Angezeigter Monat
let monat; //                     (0 = Januar)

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

// Jahr, Monat (0–11) und Tag → "JJJJ-MM-TT"
function alsDatum(j, m, t) {
  return j + '-' + String(m + 1).padStart(2, '0') + '-' + String(t).padStart(2, '0');
}

function monatsName(j, m) {
  return new Date(j, m, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}

// ---------- Kalender zeichnen ----------

function baueKalender() {
  el.monatTitel.textContent = monatsName(jahr, monat);
  const heute = heuteAlsText();

  const zellen = WOCHENTAGE.map((name) => neu('div', 'kal-wochentag', name));

  // Leere Felder vor dem 1. (Woche beginnt am Montag)
  const ersterWochentag = (new Date(jahr, monat, 1).getDay() + 6) % 7;
  for (let i = 0; i < ersterWochentag; i++) {
    zellen.push(neu('div', 'kal-leer'));
  }

  const tageImMonat = new Date(jahr, monat + 1, 0).getDate();
  const genutzteArten = new Set();
  let anzahl = 0;

  for (let tag = 1; tag <= tageImMonat; tag++) {
    const datum = alsDatum(jahr, monat, tag);
    const wochentag = (ersterWochentag + tag - 1) % 7;
    const knopf = neu('button', 'kal-tag');
    knopf.type = 'button';
    knopf.append(neu('span', 'kal-zahl', String(tag)));

    if (wochentag >= 5) {
      knopf.classList.add('kal-wochenende');
    }
    if (datum === heute) {
      knopf.classList.add('kal-heute');
    }

    let beschreibung = datumMitWochentag(datum);
    if (shaNachDatum.has(datum)) {
      anzahl++;
      knopf.classList.add('kal-eintrag');
      const geladen = eintraege.get(datum);
      const arten = geladen ? geladen.eintrag.auftraege.map((auftrag) => auftrag.art).filter(Boolean) : [];
      const farben = arten.map(farbeVon).filter(Boolean);
      arten.forEach((art) => genutzteArten.add(art));
      if (farben.length > 0) {
        knopf.style.setProperty('--tagfarbe', farben[0]);
      }
      if (farben.length > 1) {
        // Mehrere Aufträge: schräge Streifen, jeder Auftrag in seiner Farbe
        const schritt = 100 / farben.length;
        const streifen = farben.map((farbe, i) =>
          'color-mix(in srgb, ' + farbe + ' 30%, transparent) ' + (i * schritt) + '% ' + ((i + 1) * schritt) + '%');
        knopf.style.setProperty('--tagverlauf', 'linear-gradient(135deg, ' + streifen.join(', ') + ')');
      }
      if (arten.length > 0) {
        // Im Kalender nur die Kürzel (z. B. „GH FAB“), die vollen Namen stehen in der Legende
        knopf.append(neu('span', 'kal-art', arten.map(kuerzelVon).join(' ')));
      }
      beschreibung += ', Eintrag' + (arten.length ? ': ' + arten.join(', ') : '');
    }
    knopf.setAttribute('aria-label', beschreibung);
    knopf.addEventListener('click', () => oeffneFenster(datum));
    zellen.push(knopf);
  }
  el.raster.replaceChildren(...zellen);

  // Legende: nur die Farben, die in diesem Monat vorkommen
  const legende = AUFTRAGSARTEN.filter((art) => genutzteArten.has(art.name)).map((art) => {
    const punkt = neu('span', 'legende-eintrag');
    const farbe = neu('span', 'legende-farbe');
    farbe.style.setProperty('--tagfarbe', art.farbe);
    punkt.append(farbe, neu('span', '', art.kuerzel + ' – ' + art.name));
    return punkt;
  });
  el.legende.replaceChildren(...legende);

  el.anzahl.textContent = anzahl === 0
    ? 'In diesem Monat noch keine Einträge.'
    : anzahl === 1 ? '1 Eintrag in diesem Monat' : anzahl + ' Einträge in diesem Monat';
}

// ---------- Laden ----------

// Lädt die Einträge des angezeigten Monats (nur neue oder geänderte).
async function ladeMonat(zugang) {
  const praefix = alsDatum(jahr, monat, 1).slice(0, 8); // "2026-11-"
  const imMonat = [...shaNachDatum.entries()].filter(([datum]) => datum.startsWith(praefix));
  await Promise.all(
    imMonat.map(async ([datum, sha]) => {
      const bekannt = eintraege.get(datum);
      if (bekannt && bekannt.sha === sha) {
        return;
      }
      const datei = await ladeDatei(zugang, pfadFuerDatum(datum));
      if (datei) {
        eintraege.set(datum, { sha: datei.sha, eintrag: leseMarkdown(datei.text) });
      }
    }),
  );
}

// Holt die Dateiliste neu und zeigt den Monat an.
async function ladeVerlauf() {
  const zugang = ladeZugang();
  baueKalender();
  if (!zugang) {
    zeigeMeldung(el.meldung, 'Noch kein GitHub-Zugang eingerichtet – siehe Reiter „Mehr“.', 'info');
    return;
  }

  const nummer = ++ladeNummer;
  el.knopf.disabled = true;
  zeigeMeldung(el.meldung, 'Lade deine Einträge …', 'info');
  try {
    const baum = await ladeDateibaum(zugang);
    const neueListe = new Map();
    for (const datei of baum) {
      const datum = datumAusPfad(datei.pfad);
      if (datum) {
        neueListe.set(datum, datei.sha);
      }
    }
    shaNachDatum = neueListe;
    await ladeMonat(zugang);
    if (nummer !== ladeNummer) {
      return;
    }
    baueKalender();
    versteckeMeldung(el.meldung);
  } catch (fehler) {
    if (nummer === ladeNummer) {
      zeigeMeldung(el.meldung, fehler.message, 'schlecht');
    }
  } finally {
    if (nummer === ladeNummer) {
      el.knopf.disabled = false;
    }
  }
}

// Anderen Monat zeigen (schritt: -1 = zurück, +1 = vor, 0 = aktueller Monat)
async function wechsleMonat(schritt) {
  if (schritt === 0) {
    const jetzt = new Date();
    jahr = jetzt.getFullYear();
    monat = jetzt.getMonth();
  } else {
    const ziel = new Date(jahr, monat + schritt, 1);
    jahr = ziel.getFullYear();
    monat = ziel.getMonth();
  }
  baueKalender();

  const zugang = ladeZugang();
  if (!zugang || shaNachDatum.size === 0) {
    return;
  }
  const nummer = ++ladeNummer;
  try {
    await ladeMonat(zugang);
    if (nummer === ladeNummer) {
      baueKalender();
    }
  } catch (fehler) {
    if (nummer === ladeNummer) {
      zeigeMeldung(el.meldung, fehler.message, 'schlecht');
    }
  }
}

// ---------- Fenster mit den Details eines Tages ----------

function zeile(titel, wert) {
  const block = neu('div', 'tag-angabe');
  block.append(neu('span', 'tag-angabe-titel', titel), neu('span', 'tag-angabe-wert', wert));
  return block;
}

function oeffneFenster(datum) {
  el.fensterTitel.textContent = datumMitWochentag(datum);
  const teile = [];

  if (!shaNachDatum.has(datum)) {
    teile.push(neu('p', 'hinweis', 'Für diesen Tag gibt es noch keinen Eintrag.'));
    el.fensterBearbeiten.textContent = 'Eintrag schreiben';
  } else {
    const geladen = eintraege.get(datum);
    if (!geladen) {
      teile.push(neu('p', 'hinweis', 'Wird noch geladen … bitte gleich noch einmal antippen.'));
    } else {
      const eintrag = geladen.eintrag;
      // Jeder Auftrag: Abzeichen mit der Auftragsart, daneben der Ort
      for (const auftrag of eintrag.auftraege) {
        const block = neu('div', 'tag-auftrag');
        if (auftrag.art) {
          const abzeichen = neu('span', 'abzeichen tag-art', auftrag.art);
          const farbe = farbeVon(auftrag.art);
          if (farbe) {
            abzeichen.style.setProperty('--tagfarbe', farbe);
          }
          block.append(abzeichen);
        }
        const ort = [auftrag.strasse, auftrag.stadtteil].filter(Boolean).join(', ');
        if (ort) {
          block.append(neu('span', 'tag-auftrag-ort', ort));
        }
        teile.push(block);
      }
      if (eintrag.tagestyp) {
        teile.push(neu('span', 'abzeichen abzeichen-zeit', eintrag.tagestyp));
      }
      const angaben = neu('div', 'tag-angaben');
      if (eintrag.ankunftMorgens) {
        angaben.append(zeile('Ankunft morgens', eintrag.ankunftMorgens + ' Uhr'));
      }
      if (eintrag.ankunftNachmittags) {
        angaben.append(zeile('Ankunft nachmittags', eintrag.ankunftNachmittags + ' Uhr'));
      }
      if (angaben.childElementCount > 0) {
        teile.push(angaben);
      }
      for (const frage of FRAGEN) {
        const antwort = eintrag[frage.schluessel];
        teile.push(neu('h4', 'eintrag-frage', KURZTITEL[frage.schluessel]));
        teile.push(neu('p', antwort ? 'eintrag-text' : 'eintrag-text hinweis', antwort || '(leer)'));
      }
    }
    el.fensterBearbeiten.textContent = 'Bearbeiten';
  }

  el.fensterInhalt.replaceChildren(...teile);
  el.fensterBearbeiten.onclick = () => {
    el.fenster.close();
    oeffneTag(datum);
  };
  el.fenster.showModal();
}

// ---------- Start ----------

function istVerlaufSichtbar() {
  return location.hash === '#verlauf';
}

export function initVerlauf() {
  el.raster = document.getElementById('kalender-raster');
  el.monatTitel = document.getElementById('kalender-monat');
  el.legende = document.getElementById('kalender-legende');
  el.anzahl = document.getElementById('kalender-anzahl');
  el.meldung = document.getElementById('verlauf-meldung');
  el.knopf = document.getElementById('knopf-verlauf-laden');
  el.fenster = document.getElementById('tag-fenster');
  el.fensterTitel = document.getElementById('tag-fenster-titel');
  el.fensterInhalt = document.getElementById('tag-fenster-inhalt');
  el.fensterBearbeiten = document.getElementById('tag-fenster-bearbeiten');

  const jetzt = new Date();
  jahr = jetzt.getFullYear();
  monat = jetzt.getMonth();

  el.knopf.addEventListener('click', ladeVerlauf);
  document.getElementById('kalender-zurueck').addEventListener('click', () => wechsleMonat(-1));
  document.getElementById('kalender-vor').addEventListener('click', () => wechsleMonat(1));
  document.getElementById('kalender-heute').addEventListener('click', () => wechsleMonat(0));
  document.getElementById('tag-fenster-schliessen').addEventListener('click', () => el.fenster.close());
  // Tippen auf den dunklen Rand schließt das Fenster
  el.fenster.addEventListener('click', (ereignis) => {
    if (ereignis.target === el.fenster) {
      el.fenster.close();
    }
  });

  // Bei jedem Öffnen der Seite frisch laden – so sind neue Einträge sofort da.
  window.addEventListener('hashchange', () => {
    if (istVerlaufSichtbar()) {
      ladeVerlauf();
    } else if (el.fenster.open) {
      el.fenster.close();
    }
  });
  if (istVerlaufSichtbar()) {
    ladeVerlauf();
  }
}
