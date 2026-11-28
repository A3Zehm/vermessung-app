// heute.js – das Formular im Reiter „Tagebuch“ (Adresse #heute).
//
// Ablauf:
// 1. Beim Öffnen steht das heutige Datum im Formular.
// 2. Die App fragt GitHub, ob es für dieses Datum schon einen Eintrag gibt.
//    Wenn ja, erscheint er im Formular – Speichern aktualisiert ihn dann.
// 3. "Speichern" legt die Datei an oder aktualisiert sie (nie doppelt).
// Geht etwas schief, bleibt dein Text im Formular stehen.

import { ladeZugang } from './einstellungen.js';
import { ladeDatei, speichereDatei } from './github.js';
import { zeigeMeldung, versteckeMeldung } from './anzeige.js';
import {
  FRAGEN,
  AUFTRAGSARTEN,
  heuteAlsText,
  istGueltigesDatum,
  istGueltigeUhrzeit,
  datumDeutsch,
  pfadFuerDatum,
  erzeugeMarkdown,
  leseMarkdown,
} from './tagebuch.js';

// ---------- Was sich die Seite merkt ----------
let geladenesDatum = null; // Für welches Datum wurde zuletzt bei GitHub nachgesehen?
let geladenerSha = null; //   Kennung der Datei beim Nachsehen (null = gab es noch nicht)
let ungespeichert = false; // Wurde seitdem etwas getippt?
let ladeNummer = 0; //         Schutz, falls schnell hintereinander das Datum gewechselt wird
let alterTagestyp = ''; //     Tagestyp eines älteren Eintrags – wird beim Speichern mitgeschrieben

const el = {}; // Die Elemente der Seite (werden in initHeute gefüllt)

// ---------- Formular lesen und füllen ----------

function leseFormular() {
  const eintrag = {
    datum: el.datum.value,
    auftragsart: el.auftragsart.value,
    ankunftMorgens: el.ankunftMorgens.value,
    ankunftNachmittags: el.ankunftNachmittags.value,
    strasse: el.strasse.value.trim(),
    stadtteil: el.stadtteil.value.trim(),
    tagestyp: alterTagestyp,
  };
  for (const frage of FRAGEN) {
    eintrag[frage.schluessel] = el.felder[frage.schluessel].value.trim();
  }
  return eintrag;
}

function fuelleFormular(eintrag) {
  el.ankunftMorgens.value = eintrag.ankunftMorgens || '';
  el.ankunftNachmittags.value = eintrag.ankunftNachmittags || '';
  setzeAuftragsart(eintrag.auftragsart || '');
  el.strasse.value = eintrag.strasse || '';
  el.stadtteil.value = eintrag.stadtteil || '';
  alterTagestyp = eintrag.tagestyp || '';
  for (const frage of FRAGEN) {
    el.felder[frage.schluessel].value = eintrag[frage.schluessel] || '';
    passeHoeheAn(el.felder[frage.schluessel]);
  }
}

// Auftragsart auswählen. Steht in einer Datei eine unbekannte (von Hand
// geschriebene) Auftragsart, wird sie als zusätzliche Auswahl angeboten.
function setzeAuftragsart(wert) {
  if (wert && ![...el.auftragsart.options].some((option) => option.value === wert)) {
    const option = document.createElement('option');
    option.value = wert;
    option.textContent = wert;
    el.auftragsart.append(option);
  }
  el.auftragsart.value = wert;
}

function leereFormular() {
  fuelleFormular({});
}

function hatText() {
  return FRAGEN.some((frage) => el.felder[frage.schluessel].value.trim() !== '');
}

// Textfelder wachsen mit, damit man beim Tippen alles sieht.
function passeHoeheAn(feld) {
  feld.style.height = 'auto';
  feld.style.height = feld.scrollHeight + 'px';
}

// Prüft die Pflichtangaben. Gibt { text, feld } zurück, wenn etwas fehlt.
function pruefeEintrag(eintrag) {
  if (!istGueltigesDatum(eintrag.datum)) {
    return { text: 'Bitte ein gültiges Datum wählen.', feld: el.datum };
  }
  // Die Uhrzeit ist freiwillig – aber wenn eine da ist, muss sie stimmen
  for (const [wert, feld] of [[eintrag.ankunftMorgens, el.ankunftMorgens], [eintrag.ankunftNachmittags, el.ankunftNachmittags]]) {
    if (wert && !istGueltigeUhrzeit(wert)) {
      return { text: 'Bitte die Ankunftszeit vollständig eingeben (Stunden und Minuten) oder das Feld leeren.', feld };
    }
  }
  for (const frage of FRAGEN) {
    if (!eintrag[frage.schluessel]) {
      return { text: 'Bitte noch ausfüllen: „' + frage.titel + '“', feld: el.felder[frage.schluessel] };
    }
  }
  return null;
}

// Aktuelle Uhrzeit als "SS:MM" in lokaler Zeit (für den Knopf „Jetzt“)
function jetztAlsText() {
  const jetzt = new Date();
  return String(jetzt.getHours()).padStart(2, '0') + ':' + String(jetzt.getMinutes()).padStart(2, '0');
}

// ---------- Vorhandenen Eintrag laden ----------

async function ladeEintrag(datum) {
  const zugang = ladeZugang();
  if (!zugang) {
    el.status.textContent = 'Noch kein GitHub-Zugang eingerichtet – siehe Reiter „Mehr“.';
    return;
  }
  if (!istGueltigesDatum(datum)) {
    el.status.textContent = 'Bitte ein gültiges Datum wählen.';
    return;
  }

  const nummer = ++ladeNummer;
  el.status.textContent = 'Sehe nach, ob es für den ' + datumDeutsch(datum) + ' schon einen Eintrag gibt …';
  el.bereich.disabled = true; // Während des Ladens nichts eintippen

  try {
    const datei = await ladeDatei(zugang, pfadFuerDatum(datum));
    if (nummer !== ladeNummer) {
      return; // Inzwischen wurde ein anderes Datum gewählt – diese Antwort ist veraltet
    }

    if (datei) {
      // Es gibt schon einen Eintrag. Ungespeicherten Text nie ungefragt überschreiben.
      const zeigen = !ungespeichert || !hatText() ||
        confirm('Für den ' + datumDeutsch(datum) + ' gibt es schon einen gespeicherten Eintrag. ' +
          'Soll er angezeigt werden? Dein ungespeicherter Text geht dabei verloren.\n\n' +
          '„Abbrechen“ behält deinen Text – Speichern überschreibt dann den alten Eintrag.');
      if (zeigen) {
        fuelleFormular(leseMarkdown(datei.text));
        ungespeichert = false;
        el.status.textContent = 'Für diesen Tag gibt es schon einen Eintrag. Speichern aktualisiert ihn.';
      } else {
        el.status.textContent = 'Achtung: Speichern überschreibt den vorhandenen Eintrag vom ' + datumDeutsch(datum) + '.';
      }
      geladenerSha = datei.sha;
    } else {
      // Noch kein Eintrag. Bereits getippter Text bleibt stehen.
      if (ungespeichert && hatText()) {
        el.status.textContent = 'Neuer Eintrag – dein getippter Text bleibt erhalten.';
      } else {
        leereFormular();
        ungespeichert = false;
        el.status.textContent = 'Neuer Eintrag.';
      }
      geladenerSha = null;
    }
    geladenesDatum = datum;
  } catch (fehler) {
    if (nummer !== ladeNummer) {
      return;
    }
    geladenesDatum = null;
    el.status.textContent = 'Konnte nicht nachsehen, ob es schon einen Eintrag gibt.';
    zeigeMeldung(el.meldung, fehler.message, 'schlecht');
  } finally {
    if (nummer === ladeNummer) {
      el.bereich.disabled = false;
    }
  }
}

// ---------- Speichern ----------

// Zeigt eine Meldung unter dem Speichern-Knopf und rollt sie ins Bild,
// damit sie nicht hinter der Reiterleiste versteckt bleibt.
function melde(text, art) {
  zeigeMeldung(el.meldung, text, art);
  el.meldung.scrollIntoView({ block: 'nearest' });
}

async function speichern(ereignis) {
  ereignis.preventDefault(); // Seite nicht neu laden
  versteckeMeldung(el.meldung);

  const zugang = ladeZugang();
  if (!zugang) {
    melde('Bitte zuerst unter „Mehr“ deinen GitHub-Zugang eintragen.', 'schlecht');
    return;
  }

  const eintrag = leseFormular();
  const fehlt = pruefeEintrag(eintrag);
  if (fehlt) {
    melde(fehlt.text, 'schlecht');
    fehlt.feld.focus();
    return;
  }

  el.bereich.disabled = true;
  melde('Speichere …', 'info');

  try {
    const pfad = pfadFuerDatum(eintrag.datum);

    // Direkt vor dem Speichern frisch nachsehen: Gibt es die Datei schon?
    const vorhanden = await ladeDatei(zugang, pfad);
    const aktuellerSha = vorhanden ? vorhanden.sha : null;

    // Wurde der Eintrag inzwischen woanders angelegt oder geändert (z. B. am Handy)?
    const bekannterSha = geladenesDatum === eintrag.datum ? geladenerSha : undefined;
    if (aktuellerSha && aktuellerSha !== bekannterSha) {
      const ueberschreiben = confirm('Für den ' + datumDeutsch(eintrag.datum) + ' gibt es inzwischen einen ' +
        'gespeicherten Eintrag, den du hier nicht siehst (z. B. von einem anderen Gerät). ' +
        'Mit deinem Text überschreiben?');
      if (!ueberschreiben) {
        melde('Nicht gespeichert. Wähle das Datum neu, um den vorhandenen Eintrag zu sehen.', 'info');
        return;
      }
    }

    const nachricht = 'Tagesabschluss ' + eintrag.datum + (aktuellerSha ? ' aktualisiert' : '');
    const neuerSha = await speichereDatei(zugang, pfad, erzeugeMarkdown(eintrag), nachricht, aktuellerSha);

    geladenesDatum = eintrag.datum;
    geladenerSha = neuerSha;
    ungespeichert = false;
    el.status.textContent = 'Für diesen Tag gibt es einen Eintrag. Speichern aktualisiert ihn.';
    melde(
      aktuellerSha ? 'Eintrag aktualisiert ✓' : 'Tagebuch gespeichert ✓ Feierabend!',
      'gut',
    );
  } catch (fehler) {
    melde(fehler.message + ' Dein Text bleibt im Formular.', 'schlecht');
  } finally {
    el.bereich.disabled = false;
  }
}

// ---------- Einen bestimmten Tag öffnen (z. B. „Bearbeiten“ im Verlauf) ----------

export function oeffneTag(datum) {
  el.datum.value = datum;
  if (location.hash === '#heute' || location.hash === '') {
    ladeEintrag(datum);
  } else {
    location.hash = 'heute'; // Der Seitenwechsel lädt den Tag automatisch (siehe unten)
  }
}

// ---------- Start ----------

export function initHeute() {
  el.formular = document.getElementById('tagesabschluss-formular');
  el.bereich = document.getElementById('tagesabschluss-bereich');
  el.datum = document.getElementById('feld-datum');
  el.status = document.getElementById('eintrag-status');
  el.meldung = document.getElementById('heute-meldung');
  el.ankunftMorgens = document.getElementById('feld-ankunft-morgens');
  el.ankunftNachmittags = document.getElementById('feld-ankunft-nachmittags');
  el.auftragsart = document.getElementById('feld-auftragsart');
  el.strasse = document.getElementById('feld-strasse');
  el.stadtteil = document.getElementById('feld-stadtteil');
  for (const art of AUFTRAGSARTEN) {
    const option = document.createElement('option');
    option.value = art.name;
    option.textContent = art.name;
    el.auftragsart.append(option);
  }
  el.felder = {};
  for (const frage of FRAGEN) {
    el.felder[frage.schluessel] = document.getElementById('feld-' + frage.schluessel);
  }

  el.datum.value = heuteAlsText();

  // Merken, dass getippt wurde, und Textfelder mitwachsen lassen
  el.formular.addEventListener('input', (ereignis) => {
    if (ereignis.target === el.datum) {
      return;
    }
    ungespeichert = true;
    versteckeMeldung(el.meldung);
    if (ereignis.target.tagName === 'TEXTAREA') {
      passeHoeheAn(ereignis.target);
    }
  });

  // „Jetzt“ trägt die aktuelle Uhrzeit in das Feld daneben ein
  for (const knopf of document.querySelectorAll('.knopf-jetzt')) {
    knopf.addEventListener('click', () => {
      document.getElementById(knopf.dataset.feld).value = jetztAlsText();
      ungespeichert = true;
      versteckeMeldung(el.meldung);
    });
  }

  el.datum.addEventListener('change', () => ladeEintrag(el.datum.value));
  el.formular.addEventListener('submit', speichern);

  // Wurde der Zugang gerade erst eingerichtet? Beim Wechsel auf „Heute“ nachholen.
  window.addEventListener('hashchange', () => {
    const aufHeute = location.hash === '' || location.hash === '#heute';
    if (aufHeute && geladenesDatum !== el.datum.value) {
      ladeEintrag(el.datum.value);
    }
  });

  // Warnung beim Schließen, wenn noch nicht gespeichert wurde
  window.addEventListener('beforeunload', (ereignis) => {
    if (ungespeichert && hatText()) {
      ereignis.preventDefault();
    }
  });

  ladeEintrag(el.datum.value);
}
