// notizen.js – der Reiter „Notizen“: eine Liste, neueste oben.
//
// Oben das Formular für eine neue Notiz (Text, „von“ als Kürzel, wichtig ja/nein),
// darunter Suche, Filter „Nur wichtige“ und die Notizen als Karten.
// Jede Notiz kann bearbeitet oder gelöscht werden.
//
// Die Notizen liegen im privaten Daten-Repository unter
// notizen/JJJJ/MM/JJJJ-MM-TT-SSMMSS.md (Aufbau siehe notizen-daten.js).
// Später werden sie einer Almanach-Seite zugeordnet („So wächst das Wissen“).

import { ladeZugang } from './einstellungen.js';
import { ladeDateibaum, ladeDatei, speichereDatei, loescheDatei } from './github.js';
import { zeigeMeldung, versteckeMeldung } from './anzeige.js';
import {
  notizAusPfad,
  neueKennung,
  erzeugeNotiz,
  leseNotiz,
  zeitpunktDeutsch,
  passtZurSuche,
} from './notizen-daten.js';

// Bereits geladene Notizen: Pfad → { sha, notiz }. Eine Datei wird nur neu
// geladen, wenn sich ihr sha (ihre Versionskennung) geändert hat.
const zwischenspeicher = new Map();

let alle = []; //            Alle Notizen: [{ pfad, kennung, sha, notiz }], neueste zuerst
let bearbeite = null; //     Die Notiz, die gerade im Formular bearbeitet wird (sonst null = neue Notiz)
let ladeNummer = 0; //       Schutz vor veralteten Antworten bei schnellem Neuladen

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

// Textfeld wächst mit, damit man beim Tippen alles sieht.
function passeHoeheAn(feld) {
  feld.style.height = 'auto';
  feld.style.height = feld.scrollHeight + 'px';
}

function istSichtbar() {
  return location.hash === '#notizen';
}

function hatUngespeichertes() {
  if (bearbeite) {
    const n = bearbeite.notiz;
    return el.text.value.trim() !== n.text || el.von.value.trim() !== n.von || el.wichtig.checked !== n.wichtig;
  }
  return el.text.value.trim() !== '';
}

// ---------- Liste laden und anzeigen ----------

async function ladeAlleNotizen(zugang) {
  const dateien = (await ladeDateibaum(zugang))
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

  // Gelöschte Dateien auch aus dem Zwischenspeicher nehmen
  const vorhanden = new Set(dateien.map((datei) => datei.ort.pfad));
  for (const pfad of zwischenspeicher.keys()) {
    if (!vorhanden.has(pfad)) {
      zwischenspeicher.delete(pfad);
    }
  }
  return alleAusZwischenspeicher();
}

// "2026-11-28-184205" → "2026-11-28 18:42" (falls die Datei keinen Zeitpunkt im Kopf hat)
function ersatzZeit(kennung) {
  return kennung.slice(0, 10) + ' ' + kennung.slice(11, 13) + ':' + kennung.slice(13, 15);
}

function alleAusZwischenspeicher() {
  return [...zwischenspeicher.entries()]
    .map(([pfad, eintrag]) => ({ ...notizAusPfad(pfad), ...eintrag }))
    .sort((a, b) => (a.kennung < b.kennung ? 1 : a.kennung > b.kennung ? -1 : 0)); // neueste zuerst
}

function baueKarte(eintrag) {
  const { notiz } = eintrag;
  const karte = neu('article', notiz.wichtig ? 'karte notiz notiz-wichtig' : 'karte notiz');

  const kopf = neu('div', 'eintrag-kopf');
  kopf.append(neu('span', 'notiz-zeit', zeitpunktDeutsch(notiz.erstellt)));
  if (notiz.von) {
    const von = neu('span', 'abzeichen abzeichen-von', 'von ' + notiz.von);
    kopf.append(von);
  }
  if (notiz.wichtig) {
    const stern = neu('span', 'abzeichen abzeichen-wichtig', '⭐ wichtig');
    kopf.append(stern);
  }
  karte.append(kopf);

  karte.append(neu('p', 'eintrag-text notiz-text', notiz.text || '(leer)'));

  const reihe = neu('div', 'knopfreihe knopfreihe-klein');
  const bearbeiten = neu('button', 'knopf knopf-zweit knopf-klein', 'Bearbeiten');
  bearbeiten.type = 'button';
  bearbeiten.addEventListener('click', () => starteBearbeiten(eintrag));
  const loeschen = neu('button', 'knopf knopf-leise knopf-klein', 'Löschen');
  loeschen.type = 'button';
  loeschen.addEventListener('click', () => loescheNotiz(eintrag));
  reihe.append(bearbeiten, loeschen);
  karte.append(reihe);

  return karte;
}

// Zeigt die Liste mit Suche und Filter an (ohne neu zu laden).
function zeigeListe() {
  const suche = el.suche.value;
  const nurWichtig = el.nurWichtig.checked;
  const treffer = alle.filter((eintrag) => (!nurWichtig || eintrag.notiz.wichtig) && passtZurSuche(eintrag.notiz, suche));

  el.liste.replaceChildren(...treffer.map(baueKarte));
  versteckeMeldung(el.meldung);

  if (alle.length === 0) {
    el.anzahl.textContent = 'Noch keine Notizen. Deine erste Notiz erscheint hier.';
  } else if (treffer.length === 0) {
    el.anzahl.textContent = 'Keine Notiz passt zur Suche.';
  } else if (treffer.length < alle.length) {
    el.anzahl.textContent = treffer.length + ' von ' + alle.length + ' Notizen';
  } else {
    el.anzahl.textContent = alle.length === 1 ? '1 Notiz' : alle.length + ' Notizen';
  }
}

async function ladeListe() {
  const zugang = ladeZugang();
  if (!zugang) {
    alle = [];
    el.liste.replaceChildren();
    el.anzahl.textContent = '';
    zeigeMeldung(el.meldung, 'Noch kein GitHub-Zugang eingerichtet – siehe Reiter „Mehr“.', 'info');
    return;
  }

  const nummer = ++ladeNummer;
  el.knopfLaden.disabled = true;
  if (alle.length === 0) {
    zeigeMeldung(el.meldung, 'Lade deine Notizen …', 'info');
  }
  try {
    const geladen = await ladeAlleNotizen(zugang);
    if (nummer !== ladeNummer) {
      return;
    }
    alle = geladen;
    zeigeListe();
  } catch (fehler) {
    if (nummer === ladeNummer) {
      zeigeMeldung(el.meldung, fehler.message, 'schlecht');
    }
  } finally {
    if (nummer === ladeNummer) {
      el.knopfLaden.disabled = false;
    }
  }
}

// ---------- Formular: neue Notiz oder bearbeiten ----------

function leereFormular() {
  bearbeite = null;
  el.text.value = '';
  el.von.value = '';
  el.wichtig.checked = false;
  el.textLabel.textContent = 'Neue Notiz';
  el.knopfSpeichern.textContent = 'Notiz speichern';
  el.knopfAbbrechen.hidden = true;
  passeHoeheAn(el.text);
}

function starteBearbeiten(eintrag) {
  if (hatUngespeichertes() && !confirm('Den Text im Formular verwerfen und diese Notiz bearbeiten?')) {
    return;
  }
  bearbeite = eintrag;
  el.text.value = eintrag.notiz.text;
  el.von.value = eintrag.notiz.von;
  el.wichtig.checked = eintrag.notiz.wichtig;
  el.textLabel.textContent = 'Notiz vom ' + zeitpunktDeutsch(eintrag.notiz.erstellt) + ' bearbeiten';
  el.knopfSpeichern.textContent = 'Änderung speichern';
  el.knopfAbbrechen.hidden = false;
  versteckeMeldung(el.formularMeldung);
  passeHoeheAn(el.text);
  el.formular.scrollIntoView({ block: 'start' });
  el.text.focus(); // läuft direkt im Tipp-Ereignis → iPhone öffnet die Tastatur
}

function brichBearbeitenAb() {
  if (hatUngespeichertes() && !confirm('Deine Änderungen an dieser Notiz verwerfen?')) {
    return;
  }
  leereFormular();
  versteckeMeldung(el.formularMeldung);
}

async function speichereNotiz(ereignis) {
  ereignis.preventDefault();
  versteckeMeldung(el.formularMeldung);

  const zugang = ladeZugang();
  if (!zugang) {
    melde(el.formularMeldung, 'Bitte zuerst unter „Mehr“ deinen GitHub-Zugang eintragen.', 'schlecht');
    return;
  }
  const text = el.text.value.trim();
  if (!text) {
    melde(el.formularMeldung, 'Bitte etwas in die Notiz schreiben.', 'schlecht');
    el.text.focus();
    return;
  }

  const vorher = bearbeite;
  el.bereich.disabled = true;
  melde(el.formularMeldung, 'Speichere …', 'info');

  try {
    let pfad;
    let erstellt;
    let alterSha = null;

    if (vorher) {
      // Bearbeiten: Wurde die Notiz inzwischen woanders geändert oder gelöscht?
      pfad = vorher.pfad;
      erstellt = vorher.notiz.erstellt;
      const vorhanden = await ladeDatei(zugang, pfad);
      if (!vorhanden) {
        melde(el.formularMeldung, 'Diese Notiz gibt es nicht mehr (woanders gelöscht?). Dein Text bleibt im Formular.', 'schlecht');
        return;
      }
      if (vorhanden.sha !== vorher.sha &&
          !confirm('Diese Notiz wurde inzwischen woanders geändert. Mit deinem Text überschreiben?')) {
        melde(el.formularMeldung, 'Nicht gespeichert. Dein Text bleibt im Formular.', 'info');
        return;
      }
      alterSha = vorhanden.sha;
    } else {
      // Neue Notiz: Datei mit dem jetzigen Zeitpunkt (bis auf die Sekunde)
      const kennung = neueKennung();
      pfad = kennung.pfad;
      erstellt = kennung.erstellt;
      if (await ladeDatei(zugang, pfad)) {
        melde(el.formularMeldung, 'Gerade eben wurde schon eine Notiz gespeichert. Bitte in ein paar Sekunden noch einmal tippen.', 'schlecht');
        return;
      }
    }

    const notiz = { erstellt, von: el.von.value.trim(), wichtig: el.wichtig.checked, text };
    const inhalt = erzeugeNotiz(notiz);
    const nachricht = 'Notiz ' + erstellt + (vorher ? ' aktualisiert' : '');
    const neuerSha = await speichereDatei(zugang, pfad, inhalt, nachricht, alterSha);

    zwischenspeicher.set(pfad, { sha: neuerSha, notiz: leseNotiz(inhalt) });
    alle = alleAusZwischenspeicher();
    leereFormular();
    zeigeListe();
    melde(el.formularMeldung, vorher ? 'Änderung gespeichert ✓' : 'Notiz gespeichert ✓', 'gut');
  } catch (fehler) {
    melde(el.formularMeldung, fehler.message + ' Dein Text bleibt im Formular.', 'schlecht');
  } finally {
    el.bereich.disabled = false;
  }
}

// ---------- Löschen ----------

async function loescheNotiz(eintrag) {
  const vorschau = eintrag.notiz.text.split('\n')[0].slice(0, 60);
  if (!confirm('Diese Notiz wirklich löschen?\n\n„' + vorschau + '“\n\n(Im Versionsverlauf auf GitHub bleibt sie erhalten.)')) {
    return;
  }
  const zugang = ladeZugang();
  if (!zugang) {
    return;
  }
  zeigeMeldung(el.meldung, 'Lösche …', 'info');
  try {
    // Die neueste Version holen – gelöscht wird nur, was du auch gesehen hast
    const vorhanden = await ladeDatei(zugang, eintrag.pfad);
    if (vorhanden) {
      if (vorhanden.sha !== eintrag.sha) {
        zeigeMeldung(el.meldung, 'Die Notiz wurde inzwischen woanders geändert. Bitte erst „Aktualisieren“ und dann erneut löschen.', 'schlecht');
        return;
      }
      await loescheDatei(zugang, eintrag.pfad, 'Notiz ' + eintrag.notiz.erstellt + ' gelöscht', vorhanden.sha);
    }
    zwischenspeicher.delete(eintrag.pfad);
    alle = alleAusZwischenspeicher();
    if (bearbeite && bearbeite.pfad === eintrag.pfad) {
      leereFormular();
    }
    zeigeListe();
  } catch (fehler) {
    zeigeMeldung(el.meldung, fehler.message, 'schlecht');
  }
}

// ---------- Start ----------

export function initNotizen() {
  el.formular = document.getElementById('notiz-formular');
  el.bereich = document.getElementById('notiz-bereich');
  el.textLabel = document.getElementById('notiz-text-label');
  el.text = document.getElementById('notiz-text');
  el.von = document.getElementById('notiz-von');
  el.wichtig = document.getElementById('notiz-wichtig');
  el.knopfSpeichern = document.getElementById('knopf-notiz-speichern');
  el.knopfAbbrechen = document.getElementById('knopf-notiz-abbrechen');
  el.formularMeldung = document.getElementById('notiz-formular-meldung');
  el.suche = document.getElementById('notiz-suche');
  el.nurWichtig = document.getElementById('notiz-nur-wichtig');
  el.knopfLaden = document.getElementById('knopf-notizen-laden');
  el.meldung = document.getElementById('notizen-meldung');
  el.anzahl = document.getElementById('notizen-anzahl');
  el.liste = document.getElementById('notizen-liste');

  el.formular.addEventListener('submit', speichereNotiz);
  el.knopfAbbrechen.addEventListener('click', brichBearbeitenAb);
  el.text.addEventListener('input', () => {
    passeHoeheAn(el.text);
    versteckeMeldung(el.formularMeldung);
  });
  el.suche.addEventListener('input', zeigeListe);
  el.nurWichtig.addEventListener('change', zeigeListe);
  el.knopfLaden.addEventListener('click', ladeListe);

  // Nicht aus Versehen ungespeicherten Text verlieren
  window.addEventListener('beforeunload', (ereignis) => {
    if (hatUngespeichertes()) {
      ereignis.preventDefault();
    }
  });

  // Bei jedem Öffnen des Reiters frisch laden (nur geänderte Notizen werden geholt)
  window.addEventListener('hashchange', () => {
    if (istSichtbar()) {
      ladeListe();
    }
  });
  if (istSichtbar()) {
    ladeListe();
  }
}
