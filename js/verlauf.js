// verlauf.js – die Seite „Verlauf“: zeigt die letzten 7 Tagesabschlüsse.
//
// Ablauf beim Öffnen der Seite:
// 1. Eine Anfrage holt die Liste aller Dateien im Daten-Repository.
// 2. Wir behalten nur Tagebuch-Dateien, sortieren sie (neueste zuerst)
//    und nehmen die ersten 7.
// 3. Diese 7 Dateien werden gleichzeitig geladen und als Karten angezeigt.

import { ladeZugang } from './einstellungen.js';
import { ladeDateiliste, ladeDatei } from './github.js';
import { zeigeMeldung, versteckeMeldung } from './anzeige.js';
import { FRAGEN, datumAusPfad, datumMitWochentag, pfadFuerDatum, leseMarkdown } from './tagebuch.js';
import { oeffneTag } from './heute.js';

const ANZAHL = 7;

// Kurze Überschriften für die Karten (die Fragen selbst sind recht lang)
const KURZTITEL = {
  gemacht: 'Gemacht',
  gelernt: 'Gelernt / aufgefallen',
  morgen: 'Morgen wichtig',
};

const el = {};
let ladeNummer = 0; // Schutz, falls mehrmals schnell hintereinander geladen wird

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

// Baut die Karte für einen Tag.
function baueKarte(datum, eintrag) {
  const karte = neu('article', 'karte eintrag');

  const kopf = neu('div', 'eintrag-kopf');
  kopf.append(neu('h3', 'eintrag-datum', datumMitWochentag(datum)));
  if (eintrag.ankunftBuero) {
    const zeit = neu('span', 'abzeichen abzeichen-zeit', '🏢 ' + eintrag.ankunftBuero);
    zeit.title = 'Ankunft im Büro';
    zeit.setAttribute('aria-label', 'Ankunft im Büro ' + eintrag.ankunftBuero + ' Uhr');
    kopf.append(zeit);
  }
  // Ältere Einträge haben noch einen Tagestyp
  if (eintrag.tagestyp) {
    const art = eintrag.tagestyp === 'Außendienst' ? 'aussen' : 'innen';
    kopf.append(neu('span', 'abzeichen abzeichen-' + art, eintrag.tagestyp));
  }
  karte.append(kopf);

  for (const frage of FRAGEN) {
    karte.append(neu('h4', 'eintrag-frage', KURZTITEL[frage.schluessel]));
    const antwort = eintrag[frage.schluessel];
    karte.append(neu('p', antwort ? 'eintrag-text' : 'eintrag-text hinweis', antwort || '(leer)'));
  }

  const knopf = neu('button', 'knopf knopf-zweit knopf-klein', 'Bearbeiten');
  knopf.type = 'button';
  knopf.addEventListener('click', () => oeffneTag(datum));
  karte.append(knopf);

  return karte;
}

// Lädt die Liste neu und zeigt sie an.
async function ladeVerlauf() {
  const zugang = ladeZugang();
  if (!zugang) {
    el.liste.replaceChildren();
    zeigeMeldung(el.meldung, 'Noch kein GitHub-Zugang eingerichtet – siehe Reiter „Mehr“.', 'info');
    return;
  }

  const nummer = ++ladeNummer;
  el.knopf.disabled = true;
  zeigeMeldung(el.meldung, 'Lade deine Einträge …', 'info');

  try {
    // 1. + 2. Tagebuch-Dateien finden, neueste zuerst
    const alleDaten = (await ladeDateiliste(zugang))
      .map(datumAusPfad)
      .filter((datum) => datum !== null)
      .sort()
      .reverse();
    const neueste = alleDaten.slice(0, ANZAHL);

    // 3. Die Dateien gleichzeitig laden
    const dateien = await Promise.all(neueste.map((datum) => ladeDatei(zugang, pfadFuerDatum(datum))));
    if (nummer !== ladeNummer) {
      return; // Inzwischen wurde neu geladen – diese Antwort ist veraltet
    }

    const karten = [];
    neueste.forEach((datum, i) => {
      if (dateien[i]) {
        karten.push(baueKarte(datum, leseMarkdown(dateien[i].text)));
      }
    });
    el.liste.replaceChildren(...karten);

    if (alleDaten.length === 0) {
      zeigeMeldung(el.meldung, 'Noch keine Einträge. Dein erster Tagesabschluss erscheint hier.', 'info');
    } else if (alleDaten.length > ANZAHL) {
      zeigeMeldung(el.meldung, 'Die letzten ' + ANZAHL + ' von insgesamt ' + alleDaten.length + ' Einträgen.', 'info');
    } else {
      versteckeMeldung(el.meldung);
    }
  } catch (fehler) {
    if (nummer !== ladeNummer) {
      return;
    }
    zeigeMeldung(el.meldung, fehler.message, 'schlecht');
  } finally {
    if (nummer === ladeNummer) {
      el.knopf.disabled = false;
    }
  }
}

function istVerlaufSichtbar() {
  return location.hash === '#verlauf';
}

export function initVerlauf() {
  el.liste = document.getElementById('verlauf-liste');
  el.meldung = document.getElementById('verlauf-meldung');
  el.knopf = document.getElementById('knopf-verlauf-laden');

  el.knopf.addEventListener('click', ladeVerlauf);

  // Bei jedem Öffnen der Seite frisch laden – so sind neue Einträge sofort da.
  window.addEventListener('hashchange', () => {
    if (istVerlaufSichtbar()) {
      ladeVerlauf();
    }
  });
  if (istVerlaufSichtbar()) {
    ladeVerlauf();
  }
}
