// einstellungen.js – die Einstellungsseite und das Speichern des Zugangs.
//
// Wo landen die Angaben? Im "localStorage" – einem kleinen Speicher IM BROWSER
// dieses Geräts. Sie verlassen das Gerät nie, außer als Ausweis bei Anfragen an
// GitHub. Auf jedem Gerät (PC, Handy) trägst du den Zugang einmal ein.

import { testeVerbindung } from './github.js';
import { zeigeMeldung, versteckeMeldung } from './anzeige.js';

// Namen der Fächer im Browser-Speicher
const SCHLUESSEL_EINSTELLUNGEN = 'vermessung-app.einstellungen';
const SCHLUESSEL_TOKEN = 'vermessung-app.token';

// Erlaubte Zeichen (so verhindern wir, dass jemand die Adresse manipuliert)
const MUSTER_BENUTZER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const MUSTER_REPO = /^[A-Za-z0-9._-]{1,100}$/;

// ---------- Speichern und Laden ----------

// Liefert { benutzer, repo, token } – oder null, wenn noch etwas fehlt.
export function ladeZugang() {
  let einstellungen = {};
  try {
    einstellungen = JSON.parse(localStorage.getItem(SCHLUESSEL_EINSTELLUNGEN)) || {};
  } catch {
    einstellungen = {};
  }
  const token = localStorage.getItem(SCHLUESSEL_TOKEN) || '';
  if (!einstellungen.benutzer || !einstellungen.repo || !token) {
    return null;
  }
  return { benutzer: einstellungen.benutzer, repo: einstellungen.repo, token };
}

export function istEingerichtet() {
  return ladeZugang() !== null;
}

function speichereZugang(zugang) {
  localStorage.setItem(
    SCHLUESSEL_EINSTELLUNGEN,
    JSON.stringify({ benutzer: zugang.benutzer, repo: zugang.repo }),
  );
  localStorage.setItem(SCHLUESSEL_TOKEN, zugang.token);
}

function loescheToken() {
  localStorage.removeItem(SCHLUESSEL_TOKEN);
}

// ---------- Prüfen der Eingaben ----------

// Liest das Formular und prüft es. Gibt { zugang } oder { fehler } zurück.
// Ist das Token-Feld leer, wird der schon gespeicherte Token verwendet.
function leseFormular(felder) {
  const benutzer = felder.benutzer.value.trim();
  const repo = felder.repo.value.trim();
  const neuerToken = felder.token.value.trim();
  const token = neuerToken || localStorage.getItem(SCHLUESSEL_TOKEN) || '';

  if (!MUSTER_BENUTZER.test(benutzer)) {
    return { fehler: 'Bitte einen gültigen GitHub-Benutzernamen eintragen (nur Buchstaben, Ziffern, Bindestrich).' };
  }
  if (!MUSTER_REPO.test(repo) || repo === '.' || repo === '..') {
    return { fehler: 'Bitte einen gültigen Repository-Namen eintragen (z. B. vermessung-daten).' };
  }
  if (!token) {
    return { fehler: 'Bitte den Token eintragen.' };
  }
  if (/\s/.test(token)) {
    return { fehler: 'Der Token enthält Leerzeichen oder Zeilenumbrüche. Bitte nochmal sauber einfügen.' };
  }
  if (!token.startsWith('github_pat_')) {
    // Klassische Tokens (ghp_…) gelten oft für ALLE Repositories – zu gefährlich.
    return {
      fehler: 'Das ist kein Fine-grained Token. Bitte einen Fine-grained Token verwenden (er beginnt mit "github_pat_") – nur der lässt sich auf das Daten-Repository beschränken.',
    };
  }
  return { zugang: { benutzer, repo, token } };
}

// ---------- Die Seite ----------

// Füllt das Formular mit den gespeicherten Werten und zeigt den Token-Status.
function zeigeGespeichertes(felder, tokenStatus) {
  let einstellungen = {};
  try {
    einstellungen = JSON.parse(localStorage.getItem(SCHLUESSEL_EINSTELLUNGEN)) || {};
  } catch {
    einstellungen = {};
  }
  felder.benutzer.value = einstellungen.benutzer || '';
  felder.repo.value = einstellungen.repo || '';
  felder.token.value = ''; // Den Token zeigen wir nie wieder an

  const token = localStorage.getItem(SCHLUESSEL_TOKEN);
  if (token) {
    // Nur die letzten 4 Zeichen, damit du erkennst, welcher Token gespeichert ist
    tokenStatus.textContent = 'Token ist auf diesem Gerät gespeichert (endet auf …' + token.slice(-4) + '). Feld leer lassen, um ihn zu behalten.';
    felder.token.placeholder = 'Gespeichert – nur für neuen Token ausfüllen';
  } else {
    tokenStatus.textContent = 'Noch kein Token auf diesem Gerät gespeichert.';
    felder.token.placeholder = 'github_pat_…';
  }
}

// Wird einmal beim Start der App aufgerufen.
export function initEinstellungen() {
  const formular = document.getElementById('einstellungen-formular');
  const felder = {
    benutzer: document.getElementById('feld-benutzer'),
    repo: document.getElementById('feld-repo'),
    token: document.getElementById('feld-token'),
  };
  const tokenStatus = document.getElementById('token-status');
  const meldung = document.getElementById('einstellungen-meldung');
  const knopfTesten = document.getElementById('knopf-testen');
  const knopfLoeschen = document.getElementById('knopf-token-loeschen');

  zeigeGespeichertes(felder, tokenStatus);

  // "Speichern": Eingaben prüfen und im Browser ablegen
  formular.addEventListener('submit', (ereignis) => {
    ereignis.preventDefault(); // Seite nicht neu laden
    const { zugang, fehler } = leseFormular(felder);
    if (fehler) {
      zeigeMeldung(meldung, fehler, 'schlecht');
      return;
    }
    speichereZugang(zugang);
    zeigeGespeichertes(felder, tokenStatus);
    zeigeMeldung(meldung, 'Gespeichert. Tipp: Jetzt „Verbindung testen“ drücken.', 'gut');
  });

  // "Verbindung testen": fragt GitHub, ob alles passt (speichert nichts)
  knopfTesten.addEventListener('click', async () => {
    const { zugang, fehler } = leseFormular(felder);
    if (fehler) {
      zeigeMeldung(meldung, fehler, 'schlecht');
      return;
    }
    knopfTesten.disabled = true;
    zeigeMeldung(meldung, 'Verbinde mit GitHub …', 'info');
    try {
      const ergebnis = await testeVerbindung(zugang);
      if (!ergebnis.privat) {
        zeigeMeldung(
          meldung,
          'ACHTUNG: Verbindung klappt, aber das Repository „' + ergebnis.vollerName + '“ ist ÖFFENTLICH! ' +
            'Jeder könnte deine Einträge lesen. Stelle es auf GitHub auf privat um ' +
            '(Settings → ganz unten „Change visibility“), bevor du etwas speicherst.',
          'warnung',
        );
      } else {
        zeigeMeldung(
          meldung,
          'Verbindung ok: „' + ergebnis.vollerName + '“ ist erreichbar und privat. ' +
            'Ob der Token auch schreiben darf, zeigt sich beim ersten Speichern.' +
            (felder.token.value.trim() ? ' Vergiss nicht, auf „Speichern“ zu drücken.' : ''),
          'gut',
        );
      }
    } catch (fehlerBeimTest) {
      zeigeMeldung(meldung, fehlerBeimTest.message, 'schlecht');
    } finally {
      knopfTesten.disabled = false;
    }
  });

  // "Token löschen": entfernt den Token von DIESEM Gerät
  knopfLoeschen.addEventListener('click', () => {
    if (!localStorage.getItem(SCHLUESSEL_TOKEN)) {
      zeigeMeldung(meldung, 'Auf diesem Gerät ist kein Token gespeichert.', 'info');
      return;
    }
    if (!confirm('Token wirklich von diesem Gerät löschen? Danach kann die App nichts mehr lesen oder speichern, bis du ihn neu einträgst.')) {
      return;
    }
    loescheToken();
    zeigeGespeichertes(felder, tokenStatus);
    zeigeMeldung(meldung, 'Token wurde von diesem Gerät gelöscht.', 'info');
  });

  // Tipp-Fehler-Meldung ausblenden, sobald man wieder tippt
  formular.addEventListener('input', () => versteckeMeldung(meldung));
}
