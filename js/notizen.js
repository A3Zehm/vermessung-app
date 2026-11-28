// notizen.js – der Reiter „Notizen“: eine Liste, neueste oben.
//
// Oben das Feld für eine neue Notiz, darunter alle Notizen, die noch keiner
// Wissensseite zugeordnet sind. Jede Notiz kann man
//  - „Zuordnen“: eine Wissensseite wählen → die Notiz verschwindet hier und steht
//    auf der Seite oben bei den neuen Notizen, bis sie eingearbeitet ist;
//  - „Löschen“.
// Die Liste lädt bei jedem Öffnen des Reiters neu (nur geänderte Notizen).
//
// Die Notizen liegen im privaten Daten-Repository unter
// notizen/JJJJ/MM/JJJJ-MM-TT-SSMMSS.md (Aufbau siehe notizen-daten.js).

import { ladeZugang } from './einstellungen.js';
import { ladeDateibaum, ladeDatei, speichereDatei } from './github.js';
import { zeigeMeldung, versteckeMeldung } from './anzeige.js';
import { neueKennung, erzeugeNotiz, leseNotiz, zeitpunktDeutsch } from './notizen-daten.js';
import { ladeAlleNotizen, alleNotizen, merkeNotiz, ordneZu, entferneNotiz } from './notizen-laden.js';
import { ladeSeitenAuswahl } from './wissen.js';

let auswahl = []; //         Wissensseiten zum Zuordnen: [{ bereich, seiten: [{ pfad, titel }] }]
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

// Gibt es die Seite, der eine Notiz zugeordnet ist? (Sonst bleibt sie hier sichtbar.)
function seiteGibtEs(pfad) {
  return auswahl.some((gruppe) => gruppe.seiten.some((seite) => seite.pfad === pfad));
}

function titelVon(pfad) {
  for (const gruppe of auswahl) {
    const seite = gruppe.seiten.find((eintrag) => eintrag.pfad === pfad);
    if (seite) {
      return gruppe.bereich + ' → ' + seite.titel;
    }
  }
  return '';
}

// Notizen, die hier im Reiter stehen: noch nicht (gültig) zugeordnet
function offeneNotizen() {
  return alleNotizen().filter((eintrag) => !eintrag.notiz.zugeordnet || !seiteGibtEs(eintrag.notiz.zugeordnet));
}

// ---------- Liste anzeigen ----------

function baueKarte(eintrag) {
  const karte = neu('article', 'karte notiz');
  karte.append(neu('p', 'notiz-zeit', zeitpunktDeutsch(eintrag.notiz.erstellt)));
  karte.append(neu('p', 'eintrag-text notiz-text', eintrag.notiz.text || '(leer)'));

  const reihe = neu('div', 'knopfreihe knopfreihe-klein');
  const zuordnen = neu('button', 'knopf knopf-klein', 'Zuordnen');
  zuordnen.type = 'button';
  const loeschen = neu('button', 'knopf knopf-leise knopf-klein', 'Löschen');
  loeschen.type = 'button';
  loeschen.addEventListener('click', () => loescheNotiz(eintrag, loeschen));
  reihe.append(zuordnen, loeschen);
  karte.append(reihe);

  zuordnen.addEventListener('click', () => {
    reihe.hidden = true;
    karte.append(baueZuordnung(eintrag, () => {
      reihe.hidden = false;
    }));
  });
  return karte;
}

// Auswahl „Welche Wissensseite?“ direkt in der Karte
function baueZuordnung(eintrag, abbrechen) {
  const bereich = neu('div', 'zuordnung');

  if (auswahl.length === 0) {
    bereich.append(neu('p', 'hinweis klein', 'Es gibt noch keine Wissensseiten. Lege zuerst im Reiter „Wissen“ eine an.'));
    const ok = neu('button', 'knopf knopf-zweit knopf-klein', 'OK');
    ok.type = 'button';
    ok.addEventListener('click', () => {
      bereich.remove();
      abbrechen();
    });
    bereich.append(ok);
    return bereich;
  }

  const id = 'zuordnung-' + eintrag.kennung;
  const label = neu('label', 'zuordnung-label', 'Zu welcher Wissensseite gehört die Notiz?');
  label.htmlFor = id;
  const liste = neu('select');
  liste.id = id;
  const leer = neu('option', '', 'Seite wählen …');
  leer.value = '';
  liste.append(leer);
  for (const gruppe of auswahl) {
    const optgroup = document.createElement('optgroup');
    optgroup.label = gruppe.bereich;
    for (const seite of gruppe.seiten) {
      const option = neu('option', '', seite.titel);
      option.value = seite.pfad;
      optgroup.append(option);
    }
    liste.append(optgroup);
  }

  const reihe = neu('div', 'knopfreihe knopfreihe-klein');
  const ok = neu('button', 'knopf knopf-klein', 'Zuordnen');
  ok.type = 'button';
  const weg = neu('button', 'knopf knopf-zweit knopf-klein', 'Abbrechen');
  weg.type = 'button';
  reihe.append(ok, weg);

  weg.addEventListener('click', () => {
    bereich.remove();
    abbrechen();
  });
  ok.addEventListener('click', async () => {
    const pfad = liste.value;
    if (!pfad) {
      liste.focus();
      return;
    }
    const zugang = ladeZugang();
    if (!zugang) {
      return;
    }
    ok.disabled = true;
    weg.disabled = true;
    try {
      const titel = titelVon(pfad);
      await ordneZu(zugang, eintrag, pfad, titel);
      zeigeListe();
      zeigeMeldung(el.meldung, 'Zugeordnet zu ' + titel + ' ✓ – dort steht die Notiz jetzt oben.', 'gut');
    } catch (fehler) {
      ok.disabled = false;
      weg.disabled = false;
      zeigeMeldung(el.meldung, fehler.message, 'schlecht');
    }
  });

  bereich.append(label, liste, reihe);
  return bereich;
}

// Zeigt die Liste an (ohne neu zu laden).
function zeigeListe() {
  const offen = offeneNotizen();
  el.liste.replaceChildren(...offen.map(baueKarte));

  if (offen.length === 0) {
    el.anzahl.textContent = 'Keine offenen Notizen. Neue Notizen erscheinen hier.';
  } else {
    el.anzahl.textContent = offen.length === 1 ? '1 Notiz zum Zuordnen' : offen.length + ' Notizen zum Zuordnen';
  }
}

async function ladeListe() {
  const zugang = ladeZugang();
  if (!zugang) {
    el.liste.replaceChildren();
    el.anzahl.textContent = '';
    zeigeMeldung(el.meldung, 'Noch kein GitHub-Zugang eingerichtet – siehe Reiter „Mehr“.', 'info');
    return;
  }

  const nummer = ++ladeNummer;
  if (alleNotizen().length === 0) {
    zeigeMeldung(el.meldung, 'Lade deine Notizen …', 'info');
  }
  try {
    const baum = await ladeDateibaum(zugang);
    const [seiten] = await Promise.all([ladeSeitenAuswahl(zugang, baum), ladeAlleNotizen(zugang, baum)]);
    if (nummer !== ladeNummer) {
      return;
    }
    auswahl = seiten;
    versteckeMeldung(el.meldung);
    zeigeListe();
  } catch (fehler) {
    if (nummer === ladeNummer) {
      zeigeMeldung(el.meldung, fehler.message, 'schlecht');
    }
  }
}

// ---------- Neue Notiz ----------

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

  el.bereich.disabled = true;
  melde(el.formularMeldung, 'Speichere …', 'info');
  try {
    // Datei mit dem jetzigen Zeitpunkt (bis auf die Sekunde)
    const kennung = neueKennung();
    if (await ladeDatei(zugang, kennung.pfad)) {
      melde(el.formularMeldung, 'Gerade eben wurde schon eine Notiz gespeichert. Bitte in ein paar Sekunden noch einmal tippen.', 'schlecht');
      return;
    }
    const inhalt = erzeugeNotiz({ erstellt: kennung.erstellt, text });
    const sha = await speichereDatei(zugang, kennung.pfad, inhalt, 'Notiz ' + kennung.erstellt, null);

    merkeNotiz(kennung.pfad, sha, leseNotiz(inhalt));
    el.text.value = '';
    passeHoeheAn(el.text);
    zeigeListe();
    melde(el.formularMeldung, 'Notiz gespeichert ✓', 'gut');
  } catch (fehler) {
    melde(el.formularMeldung, fehler.message + ' Dein Text bleibt im Feld.', 'schlecht');
  } finally {
    el.bereich.disabled = false;
  }
}

// ---------- Löschen ----------

async function loescheNotiz(eintrag, knopf) {
  const vorschau = eintrag.notiz.text.split('\n')[0].slice(0, 60);
  if (!confirm('Diese Notiz wirklich löschen?\n\n„' + vorschau + '“\n\n(Im Versionsverlauf auf GitHub bleibt sie erhalten.)')) {
    return;
  }
  const zugang = ladeZugang();
  if (!zugang) {
    return;
  }
  knopf.disabled = true;
  try {
    await entferneNotiz(zugang, eintrag, 'gelöscht');
    zeigeListe();
  } catch (fehler) {
    knopf.disabled = false;
    zeigeMeldung(el.meldung, fehler.message, 'schlecht');
  }
}

// ---------- Start ----------

export function initNotizen() {
  el.formular = document.getElementById('notiz-formular');
  el.bereich = document.getElementById('notiz-bereich');
  el.text = document.getElementById('notiz-text');
  el.formularMeldung = document.getElementById('notiz-formular-meldung');
  el.meldung = document.getElementById('notizen-meldung');
  el.anzahl = document.getElementById('notizen-anzahl');
  el.liste = document.getElementById('notizen-liste');

  el.formular.addEventListener('submit', speichereNotiz);
  el.text.addEventListener('input', () => {
    passeHoeheAn(el.text);
    versteckeMeldung(el.formularMeldung);
  });

  // Nicht aus Versehen ungespeicherten Text verlieren
  window.addEventListener('beforeunload', (ereignis) => {
    if (el.text.value.trim() !== '') {
      ereignis.preventDefault();
    }
  });

  // Bei jedem Öffnen des Reiters frisch laden
  window.addEventListener('hashchange', () => {
    if (istSichtbar()) {
      ladeListe();
    }
  });
  if (istSichtbar()) {
    ladeListe();
  }
}
