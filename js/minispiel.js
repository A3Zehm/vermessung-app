// minispiel.js – kleines Spiel unten in der Reiter-Leiste
// (am PC links, am Handy in der Menü-Schublade).
//
// Ein Vermesser in Pixel-Optik gräbt einen Grenzstein aus. Jeder Klick ist ein
// Spatenstich. Nach rund 100 Stichen ist der Stein frei → 1 Punkt.
// Der Punktestand bleibt im Browser gespeichert (localStorage) und wird nie
// zurückgesetzt.
//
// So ist das Bild aufgebaut:
//  - Wir malen auf ein winziges Bild (z. B. 52 × 150 Punkte) und lassen es vom
//    Browser 4-fach vergrößern, ohne Weichzeichnen. Dadurch entsteht der
//    8-Bit-Look mit sichtbaren Pixeln.
//  - Die Figur hat „Gelenke“ (Hüfte, Knie, Schulter, Ellbogen). Für jede Phase
//    des Spatenstichs gibt es eine Pose; dazwischen wird weich übergeblendet.
//    Knie und Ellbogen werden ausgerechnet, damit Hände und Füße an Spaten und
//    Boden bleiben. So wirkt die Bewegung echt, obwohl alles aus Pixeln ist.

import { istHandy } from './geraet.js';

const PIXEL = 3; // ein Spiel-Pixel = 3 Bildschirm-Pixel

// Himmel von oben (dunkleres Blau) bis zum Horizont (hell), in Stufen wie bei
// alten Spielkonsolen; an den Übergängen ein Schachbrett-Muster.
const HIMMEL = ['#2f6fc9', '#3c7fd6', '#4b8fdf', '#5d9fe7', '#72afed', '#8bc0f1', '#a6d0f4'];

// Vogelarten: Flügel, Körper, Bauch/Brust, Schnabel
const VOGELARTEN = [
  { fluegel: '#59606e', koerper: '#6e7684', bauch: '#d8dee6', schnabel: '#f0b030' }, // Grau
  { fluegel: '#2f63c8', koerper: '#3f7ae0', bauch: '#f2f2f2', schnabel: '#2a2a2a' }, // Blau (Meise)
  { fluegel: '#7a4a22', koerper: '#9a5f2c', bauch: '#ff7a3a', schnabel: '#2a2a2a' }, // Rotkehlchen
  { fluegel: '#d9a400', koerper: '#f5c518', bauch: '#fff0a0', schnabel: '#e07a10' }, // Gelb
  { fluegel: '#2f7a3a', koerper: '#3f9a48', bauch: '#c9f0b0', schnabel: '#2a2a2a' }, // Grün
  { fluegel: '#b8323a', koerper: '#d8434b', bauch: '#ffb0a8', schnabel: '#2a2a2a' }, // Rot
];

// Gespeicherte Werte – Vorsatz „vermessung-app.“, damit sich nichts mit der
// Nachbar-App auf derselben Adresse überschneidet.
const SCHLUESSEL_PUNKTE = 'vermessung-app.spiel.grenzsteine';
const SCHLUESSEL_STICHE = 'vermessung-app.spiel.stiche';
const SCHLUESSEL_ZIEL = 'vermessung-app.spiel.ziel';

// Farben (8-Bit-Palette)
const F = {
  umriss: '#10181b',
  helm: '#f2c230',
  helmHell: '#ffe27a',
  haut: '#e3a77a',
  hautDunkel: '#b97c55',
  haar: '#4a2e1c',
  auge: '#1a1a1a',
  weste: '#ff7a1a',
  westeDunkel: '#c85a0e',
  streifen: '#dfe8ea',
  aermel: '#34557f',
  aermelDunkel: '#243c5c',
  hose: '#2b3a52',
  hoseDunkel: '#1d283a',
  stiefel: '#4a3222',
  stiel: '#a8763e',
  stielDunkel: '#7a5229',
  griff: '#5b3d1f',
  blatt: '#b8c4c8',
  blattDunkel: '#7d8a8f',
  gras: '#4f8a3a',
  grasHell: '#73b04c',
  stein: '#a9aaa3',
  steinHell: '#cfd0c8',
  steinDunkel: '#6e6f69',
  steinSprenkel: '#8b8c85',
  funkeln: '#ffffff',
  punkt: '#ffe27a',
};

// Bodenschichten von oben nach unten (Anteil der Tiefe, Farbe als RGB)
const SCHICHTEN = [
  { bis: 0.05, farbe: [74, 48, 32] }, // Mutterboden
  { bis: 0.3, farbe: [138, 90, 53] }, // Lehm
  { bis: 0.55, farbe: [196, 146, 90] }, // heller Sand
  { bis: 0.75, farbe: [169, 120, 69] }, // dunkler Sand
  { bis: 1.01, farbe: [142, 90, 58] }, // Ton
];

// Posen eines Spatenstichs. t = Zeitpunkt (0 … 1).
// hx/hy = Hüfte relativ zu den Füßen, neigung = Oberkörper nach vorn (Grad),
// gx/gy = Griff des Spatens, winkel = Spaten-Richtung (0 = senkrecht nach unten,
// positiv = nach vorn gekippt).
const POSEN = [
  { t: 0.0, hx: 0, hy: -10, neigung: 12, gx: 1, gy: -16, winkel: 24 }, // bereit
  { t: 0.22, hx: 1, hy: -8.6, neigung: 26, gx: 3.5, gy: -12.5, winkel: 18 }, // einstechen
  { t: 0.42, hx: -0.5, hy: -9, neigung: 14, gx: -0.5, gy: -14.5, winkel: 34 }, // hebeln
  { t: 0.62, hx: -0.5, hy: -8, neigung: 22, gx: 0, gy: -13, winkel: 58 }, // anheben
  { t: 0.8, hx: 0.5, hy: -10.5, neigung: 4, gx: 2, gy: -17, winkel: 82 }, // werfen
  { t: 1.0, hx: 0, hy: -10, neigung: 12, gx: 1, gy: -16, winkel: 24 }, // bereit
];
const POSE_JUBEL = { hx: 0, hy: -10, neigung: 0, gx: 1, gy: -20, winkel: 176 };

const STICH_DAUER = 0.62; // Sekunden für einen Spatenstich
const OBERSCHENKEL = 5.3;
const UNTERSCHENKEL = 5.3;
const OBERARM = 4.5;
const UNTERARM = 4.5;
const RUMPF = 8;
const SPATEN_LAENGE = 16;
const STIEL_LAENGE = 11;
const HAND_ABSTAND = 5.5; // Abstand der unteren Hand vom Griff

// ---------------------------------------------------------------------------
// Kleine Rechen-Helfer
// ---------------------------------------------------------------------------

function glatt(x) {
  return x * x * (3 - 2 * x); // weiches Anfahren und Abbremsen
}

function mische(a, b, x) {
  return a + (b - a) * x;
}

// Zufallszahlen mit festem Startwert: gleicher Startwert = gleicher Boden.
function zufallMitStart(start) {
  let s = start >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

// Zwei-Gelenk-Rechnung: Wo liegt das Knie (bzw. der Ellbogen), wenn Anfang und
// Ende feststehen? richtung = +1 oder -1 legt fest, in welche Seite es knickt.
function gelenk(a, b, l1, l2, richtung) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let d = Math.hypot(dx, dy);
  d = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const grund = Math.atan2(dy, dx);
  const knick = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const w = grund + richtung * knick;
  const mitte = { x: a.x + l1 * Math.cos(w), y: a.y + l1 * Math.sin(w) };
  const ende = { x: a.x + d * Math.cos(grund), y: a.y + d * Math.sin(grund) };
  return { mitte, ende };
}

function zahlLesen(schluessel, standard) {
  const wert = Number.parseInt(localStorage.getItem(schluessel) ?? '', 10);
  return Number.isFinite(wert) && wert >= 0 ? wert : standard;
}

function neuesZiel() {
  return 90 + Math.floor(Math.random() * 21); // 90 … 110 Stiche
}

// ---------------------------------------------------------------------------
// Zeichen-Helfer (alles auf ganze Pixel gerundet)
// ---------------------------------------------------------------------------

function punkt(ctx, x, y, farbe) {
  ctx.fillStyle = farbe;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

function rechteck(ctx, x, y, b, h, farbe) {
  ctx.fillStyle = farbe;
  ctx.fillRect(Math.round(x), Math.round(y), b, h);
}

// Dicke Pixel-Linie (Bresenham-Verfahren)
function linie(ctx, a, b, dicke, farbe) {
  ctx.fillStyle = farbe;
  let x0 = Math.round(a.x);
  let y0 = Math.round(a.y);
  const x1 = Math.round(b.x);
  const y1 = Math.round(b.y);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let fehler = dx + dy;
  const versatz = Math.floor(dicke / 2);
  for (;;) {
    ctx.fillRect(x0 - versatz, y0 - versatz, dicke, dicke);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * fehler;
    if (e2 >= dy) {
      fehler += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      fehler += dx;
      y0 += sy;
    }
  }
}

// Mini-Schrift 3 × 5 Pixel für „+1“
const SCHRIFT = {
  '+': ['...', '.#.', '###', '.#.', '...'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
};

function schrift(ctx, text, x, y, farbe) {
  let px = Math.round(x);
  for (const zeichen of text) {
    const muster = SCHRIFT[zeichen];
    if (!muster) continue;
    muster.forEach((zeile, zy) => {
      [...zeile].forEach((z, zx) => {
        if (z === '#') {
          rechteck(ctx, px + zx - 1, y + zy - 1, 3, 3, F.umriss); // dunkler Rand
        }
      });
    });
    muster.forEach((zeile, zy) => {
      [...zeile].forEach((z, zx) => {
        if (z === '#') punkt(ctx, px + zx, y + zy, farbe);
      });
    });
    px += 4;
  }
}

// ---------------------------------------------------------------------------
// Das Spiel
// ---------------------------------------------------------------------------

export function initMinispiel() {
  const feld = document.getElementById('minispiel-feld');
  const leinwand = document.getElementById('minispiel-bild');
  const anzeige = document.getElementById('minispiel-punkte');
  if (!feld || !leinwand || !anzeige) return;

  const ctx = leinwand.getContext('2d');

  // Figur wird erst auf eine eigene kleine Fläche gemalt, damit wir ihr einen
  // dunklen Umriss geben können (typisch für 8-Bit-Figuren).
  const figurFlaeche = document.createElement('canvas');
  figurFlaeche.width = 48;
  figurFlaeche.height = 48;
  const fctx = figurFlaeche.getContext('2d', { willReadFrequently: true });
  const FIGUR_X = 20; // Fußpunkt der Figur auf der Figur-Fläche
  const FIGUR_Y = 38;

  // Spielstand
  let punkte = zahlLesen(SCHLUESSEL_PUNKTE, 0);
  let stiche = zahlLesen(SCHLUESSEL_STICHE, 0);
  let ziel = zahlLesen(SCHLUESSEL_ZIEL, 0) || neuesZiel();
  localStorage.setItem(SCHLUESSEL_ZIEL, String(ziel));

  // Größe und Boden
  let oberflaeche = 30; // Höhe der Erdoberfläche (in Spiel-Pixeln von oben)
  let himmel = null; // vorberechnetes Himmelsbild
  let wolken = [];
  let breite = 0;
  let hoehe = 0;
  let boden = null; // vorberechnetes Bodenbild
  let bodenDunkel = null; // Rückwand der Grube
  let grasHalme = [];
  let grubeLinks = 0;
  let grubeRechts = 0;
  let fussX = 0;
  let steinX = 0;
  let steinY = 0;
  const STEIN_B = 10;
  const STEIN_H = 15;
  let maxTiefe = 0;
  let tiefeAngezeigt = 0;
  let bodenStart = Math.floor(Math.random() * 1e9);

  // Bewegung
  let stichLaeuft = false;
  let stichT = 0;
  let offeneStiche = 0;
  let zustand = stiche >= ziel ? 'jubel' : 'graben'; // graben | jubel | ueberblenden
  let zustandZeit = 0;
  let zeit = 0;
  let teilchen = [];
  let hintergrund = '#15262c';

  function zeigePunkte() {
    anzeige.textContent = 'Grenzsteine: ' + punkte;
  }

  // Boden-Bilder neu berechnen (bei neuer Größe oder neuer Runde)
  function baueBoden() {
    const zufall = zufallMitStart(bodenStart);
    const tiefe = hoehe - oberflaeche;

    boden = document.createElement('canvas');
    bodenDunkel = document.createElement('canvas');
    boden.width = bodenDunkel.width = breite;
    boden.height = bodenDunkel.height = hoehe;
    const hell = boden.getContext('2d');
    const dunkel = bodenDunkel.getContext('2d');
    const bildHell = hell.createImageData(breite, hoehe);
    const bildDunkel = dunkel.createImageData(breite, hoehe);
    const welle = zufall() * 10;

    // Kieselsteine vorab verteilen
    const kiesel = new Set();
    const anzahlKiesel = Math.round((breite * tiefe) / 90);
    for (let i = 0; i < anzahlKiesel; i++) {
      const kx = Math.floor(zufall() * breite);
      const ky = oberflaeche + 4 + Math.floor(zufall() * (tiefe - 4));
      kiesel.add(ky * breite + kx);
      if (zufall() < 0.5) kiesel.add(ky * breite + kx + 1);
    }

    for (let y = oberflaeche; y < hoehe; y++) {
      for (let x = 0; x < breite; x++) {
        // Schichtgrenzen leicht wellig
        const wellig = Math.sin(x * 0.35 + welle + y * 0.02) * 1.4;
        const anteil = (y - oberflaeche + wellig) / tiefe;
        const schicht = SCHICHTEN.find((s) => anteil < s.bis) ?? SCHICHTEN[SCHICHTEN.length - 1];
        let [r, g, b] = schicht.farbe;
        const rauschen = 0.9 + zufall() * 0.18;
        r *= rauschen;
        g *= rauschen;
        b *= rauschen;
        if (kiesel.has(y * breite + x)) {
          const grau = zufall() < 0.5 ? 140 : 176;
          r = grau;
          g = grau;
          b = grau - 8;
        }
        const i = (y * breite + x) * 4;
        bildHell.data[i] = r;
        bildHell.data[i + 1] = g;
        bildHell.data[i + 2] = b;
        bildHell.data[i + 3] = 255;
        bildDunkel.data[i] = r * 0.38;
        bildDunkel.data[i + 1] = g * 0.36;
        bildDunkel.data[i + 2] = b * 0.36;
        bildDunkel.data[i + 3] = 255;
      }
    }
    hell.putImageData(bildHell, 0, 0);
    dunkel.putImageData(bildDunkel, 0, 0);

    // Grashalme an der Oberfläche
    grasHalme = [];
    for (let x = 0; x < breite; x++) {
      const h = zufall() < 0.55 ? 1 : zufall() < 0.7 ? 2 : 0;
      grasHalme.push({ x, h, hell: zufall() < 0.4 });
    }
  }

  // Himmel in Farbstufen malen (mit Schachbrett-Übergang wie bei 8-Bit-Spielen)
  function baueHimmel() {
    himmel = document.createElement('canvas');
    himmel.width = breite;
    himmel.height = oberflaeche + 1;
    const hctx = himmel.getContext('2d');
    const muster = [
      [0.2, 0.7],
      [0.95, 0.45],
    ];
    for (let y = 0; y <= oberflaeche; y++) {
      const t = (y / oberflaeche) * (HIMMEL.length - 1);
      const stufe = Math.floor(t);
      const rest = Math.min(1, Math.max(0, (t - stufe - 0.7) / 0.3)); // nur kurz vor der nächsten Stufe mischen
      for (let x = 0; x < breite; x++) {
        const naechste = rest > muster[y % 2][x % 2] && stufe < HIMMEL.length - 1;
        hctx.fillStyle = HIMMEL[naechste ? stufe + 1 : stufe];
        hctx.fillRect(x, y, 1, 1);
      }
    }

    // Wolken behalten ihre Lage, wenn sie schon da sind
    if (wolken.length === 0) {
      const anzahl = Math.max(2, Math.round(breite / 24));
      for (let i = 0; i < anzahl; i++) {
        wolken.push(neueWolke((breite / anzahl) * i + Math.random() * 8));
      }
    }
    for (const w of wolken) {
      w.y = Math.min(w.y, Math.max(2, oberflaeche - 22));
    }
  }

  // Eine Wolke aus mehreren runden „Beulen“ zusammensetzen
  function neueWolke(startX) {
    const b = 14 + Math.floor(Math.random() * 12);
    const h = 9;
    const bild = document.createElement('canvas');
    bild.width = b;
    bild.height = h;
    const c = bild.getContext('2d');
    const beulen = [];
    const anzahl = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < anzahl; i++) {
      const r = 2.5 + Math.random() * 2.2;
      beulen.push({ x: 3 + ((b - 6) * (i + 0.5)) / anzahl + (Math.random() - 0.5) * 2, y: h - 1.5 - r * 0.8, r });
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < b; x++) {
        const unten = y >= h - 3 && x >= 2 && x < b - 2; // flache Unterseite
        const drin = unten || beulen.some((p) => (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2 <= p.r * p.r);
        if (!drin) continue;
        c.fillStyle = y >= h - 2 ? '#d3e1ee' : '#ffffff';
        c.fillRect(x, y, 1, 1);
      }
    }
    return {
      bild,
      x: startX,
      y: 2 + Math.floor(Math.random() * Math.max(1, oberflaeche - 24)),
      tempo: 0.5 + Math.random() * 0.9, // Spiel-Pixel pro Sekunde: sehr langsam
    };
  }

  function bewegeWolken(dt) {
    for (const w of wolken) {
      w.x += w.tempo * dt;
      if (w.x > breite) {
        const neu = neueWolke(0);
        Object.assign(w, neu, { x: -neu.bild.width - Math.random() * 20 });
      }
    }
  }

  // Größe an die Seitenleiste anpassen
  function passeGroesseAn() {
    const neueBreite = Math.floor(feld.clientWidth / PIXEL);
    const neueHoehe = Math.floor(feld.clientHeight / PIXEL);
    if (neueBreite === breite && neueHoehe === hoehe) return;
    breite = neueBreite;
    hoehe = neueHoehe;
    if (breite < 30 || hoehe < 80) {
      leinwand.hidden = true;
      return;
    }
    leinwand.hidden = false;
    leinwand.width = breite;
    leinwand.height = hoehe;
    leinwand.style.width = breite * PIXEL + 'px';
    leinwand.style.height = hoehe * PIXEL + 'px';
    leinwand.style.left = Math.floor((feld.clientWidth - breite * PIXEL) / 2) + 'px';

    // Boden beginnt tiefer (gut 40 % Himmel), aber es bleibt genug zum Graben
    oberflaeche = Math.max(30, Math.min(Math.round(hoehe * 0.42), hoehe - 55));
    baueHimmel();

    const grubeBreite = Math.min(26, breite - 12);
    grubeLinks = Math.floor((breite - grubeBreite) / 2);
    grubeRechts = grubeLinks + grubeBreite;
    fussX = grubeLinks + 7;
    steinX = fussX - 2;
    steinY = hoehe - 3 - STEIN_H;
    maxTiefe = steinY - oberflaeche;
    tiefeAngezeigt = zielTiefe();
    hintergrund = getComputedStyle(feld).getPropertyValue('--flaeche').trim() || hintergrund;
    baueBoden();
  }

  function zielTiefe() {
    return maxTiefe * Math.min(1, stiche / ziel);
  }

  // --- Eingabe ---------------------------------------------------------------

  function graben() {
    if (zustand !== 'graben' || stiche >= ziel) return;
    stiche += 1;
    localStorage.setItem(SCHLUESSEL_STICHE, String(stiche));
    offeneStiche = Math.min(offeneStiche + 1, 5);
    if (!stichLaeuft) {
      stichLaeuft = true;
      stichT = 0;
    }
    if (stiche >= ziel) {
      // Geschafft! Punkt sofort sichern.
      punkte += 1;
      localStorage.setItem(SCHLUESSEL_PUNKTE, String(punkte));
      zeigePunkte();
    }
  }

  feld.addEventListener('click', graben);

  // --- Erdbrocken -----------------------------------------------------------

  function brocken(x, y, anzahl, vx, vy, streuung) {
    for (let i = 0; i < anzahl; i++) {
      teilchen.push({
        x: x + (Math.random() - 0.5) * 2,
        y: y + (Math.random() - 0.5) * 2,
        vx: vx + (Math.random() - 0.5) * streuung,
        vy: vy + (Math.random() - 0.5) * streuung,
        leben: 0.7 + Math.random() * 0.6,
        farbe: Math.random() < 0.5 ? '#8a5a35' : '#c4925a',
      });
    }
  }

  // --- Pose berechnen ------------------------------------------------------------

  function poseZu(t) {
    for (let i = 0; i < POSEN.length - 1; i++) {
      const a = POSEN[i];
      const b = POSEN[i + 1];
      if (t <= b.t) {
        const x = glatt((t - a.t) / (b.t - a.t));
        return {
          hx: mische(a.hx, b.hx, x),
          hy: mische(a.hy, b.hy, x),
          neigung: mische(a.neigung, b.neigung, x),
          gx: mische(a.gx, b.gx, x),
          gy: mische(a.gy, b.gy, x),
          winkel: mische(a.winkel, b.winkel, x),
        };
      }
    }
    return { ...POSEN[0] };
  }

  // Malt die Figur samt Spaten auf die Figur-Fläche (Fußpunkt FIGUR_X/FIGUR_Y)
  function maleFigur(pose, mitErde) {
    fctx.clearRect(0, 0, figurFlaeche.width, figurFlaeche.height);
    const o = { x: FIGUR_X, y: FIGUR_Y };
    const P = (x, y) => ({ x: o.x + x, y: o.y + y });

    const neig = (pose.neigung * Math.PI) / 180;
    const huefte = P(pose.hx, pose.hy);
    const schulter = { x: huefte.x + RUMPF * Math.sin(neig), y: huefte.y - RUMPF * Math.cos(neig) };
    const hals = { x: schulter.x + 1.2 * Math.sin(neig), y: schulter.y - 1.2 * Math.cos(neig) };

    const w = (pose.winkel * Math.PI) / 180;
    const richtung = { x: Math.sin(w), y: Math.cos(w) };
    const griff = P(pose.gx, pose.gy);
    const untereHand = { x: griff.x + richtung.x * HAND_ABSTAND, y: griff.y + richtung.y * HAND_ABSTAND };
    const stielEnde = { x: griff.x + richtung.x * STIEL_LAENGE, y: griff.y + richtung.y * STIEL_LAENGE };
    const spitze = { x: griff.x + richtung.x * SPATEN_LAENGE, y: griff.y + richtung.y * SPATEN_LAENGE };
    const quer = { x: -richtung.y, y: richtung.x };

    const fussHinten = P(-2, 0);
    const fussVorn = P(3, 0);
    const beinHinten = gelenk(huefte, fussHinten, OBERSCHENKEL, UNTERSCHENKEL, -1);
    const beinVorn = gelenk(huefte, fussVorn, OBERSCHENKEL, UNTERSCHENKEL, -1);
    const armHinten = gelenk(schulter, griff, OBERARM, UNTERARM, 1);
    const armVorn = gelenk(schulter, untereHand, OBERARM, UNTERARM, 1);

    // 1. Hinteres Bein und hinterer Arm (dunkler, liegen hinten)
    linie(fctx, huefte, beinHinten.mitte, 2, F.hoseDunkel);
    linie(fctx, beinHinten.mitte, beinHinten.ende, 2, F.hoseDunkel);
    rechteck(fctx, fussHinten.x - 1, fussHinten.y - 1, 3, 1, F.stiefel);
    linie(fctx, schulter, armHinten.mitte, 2, F.aermelDunkel);
    linie(fctx, armHinten.mitte, armHinten.ende, 2, F.aermelDunkel);
    punkt(fctx, armHinten.ende.x, armHinten.ende.y, F.hautDunkel);

    // 2. Spaten: Stiel, Griff, Blatt
    linie(fctx, griff, stielEnde, 1, F.stiel);
    linie(
      fctx,
      { x: griff.x + quer.x * 1.2, y: griff.y + quer.y * 1.2 },
      { x: griff.x - quer.x * 1.2, y: griff.y - quer.y * 1.2 },
      1,
      F.griff,
    );
    for (let s = 0; s <= SPATEN_LAENGE - STIEL_LAENGE; s += 0.5) {
      const m = { x: stielEnde.x + richtung.x * s, y: stielEnde.y + richtung.y * s };
      const halb = s < 1 ? 1 : 1.5;
      linie(
        fctx,
        { x: m.x + quer.x * halb, y: m.y + quer.y * halb },
        { x: m.x - quer.x * halb, y: m.y - quer.y * halb },
        1,
        s > 3.5 ? F.blattDunkel : F.blatt,
      );
    }
    if (mitErde) {
      // Erdklumpen auf dem Blatt
      const m = { x: stielEnde.x + richtung.x * 2.5, y: stielEnde.y + richtung.y * 2.5 };
      rechteck(fctx, m.x - 1, m.y - 2, 3, 2, '#8a5a35');
      punkt(fctx, m.x, m.y - 3, '#c4925a');
      punkt(fctx, m.x + 1, m.y - 2, '#6b4428');
    }

    // 3. Vorderes Bein
    linie(fctx, huefte, beinVorn.mitte, 2, F.hose);
    linie(fctx, beinVorn.mitte, beinVorn.ende, 2, F.hose);
    rechteck(fctx, fussVorn.x - 1, fussVorn.y - 1, 3, 1, F.stiefel);
    punkt(fctx, fussVorn.x + 2, fussVorn.y - 1, F.stiefel);

    // 4. Rumpf mit Warnweste und Reflexstreifen
    linie(fctx, huefte, schulter, 4, F.weste);
    const unten = { x: huefte.x, y: huefte.y };
    linie(fctx, unten, { x: unten.x + 2 * Math.sin(neig), y: unten.y - 2 * Math.cos(neig) }, 4, F.hose);
    for (const anteil of [0.45, 0.7]) {
      const m = { x: mische(huefte.x, schulter.x, anteil), y: mische(huefte.y, schulter.y, anteil) };
      linie(
        fctx,
        { x: m.x - 2 * Math.cos(neig), y: m.y - 2 * Math.sin(neig) },
        { x: m.x + 1 * Math.cos(neig), y: m.y + 1 * Math.sin(neig) },
        1,
        F.streifen,
      );
    }
    punkt(fctx, schulter.x - 2, schulter.y, F.westeDunkel);

    // 5. Kopf mit Bauhelm
    const kx = Math.round(hals.x);
    const ky = Math.round(hals.y);
    rechteck(fctx, kx - 2, ky - 3, 4, 3, F.haut); // Gesicht
    punkt(fctx, kx - 2, ky - 2, F.haar);
    punkt(fctx, kx - 2, ky - 1, F.haar);
    punkt(fctx, kx + 1, ky - 2, F.auge);
    punkt(fctx, kx + 2, ky - 1, F.haut); // Nase
    punkt(fctx, kx, ky, F.hautDunkel); // Kinn/Hals
    rechteck(fctx, kx - 2, ky - 5, 4, 2, F.helm); // Helm
    punkt(fctx, kx - 1, ky - 6, F.helm);
    punkt(fctx, kx, ky - 6, F.helm);
    punkt(fctx, kx, ky - 5, F.helmHell);
    rechteck(fctx, kx - 3, ky - 3, 6, 1, F.helm); // Schirm
    rechteck(fctx, kx - 2, ky - 3, 4, 1, F.helm);
    punkt(fctx, kx + 1, ky - 2, F.auge);

    // 6. Vorderer Arm liegt vorn über allem
    linie(fctx, schulter, armVorn.mitte, 2, F.aermel);
    linie(fctx, armVorn.mitte, armVorn.ende, 2, F.aermel);
    rechteck(fctx, armVorn.ende.x - 1, armVorn.ende.y - 1, 2, 2, F.haut);

    // 7. Dunkler Umriss um alles
    umreisse();

    return { spitze, stielEnde, richtung };
  }

  function umreisse() {
    const b = figurFlaeche.width;
    const h = figurFlaeche.height;
    const bild = fctx.getImageData(0, 0, b, h);
    const d = bild.data;
    const voll = (x, y) => x >= 0 && y >= 0 && x < b && y < h && d[(y * b + x) * 4 + 3] > 0;
    const rand = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < b; x++) {
        if (!voll(x, y) && (voll(x - 1, y) || voll(x + 1, y) || voll(x, y - 1) || voll(x, y + 1))) {
          rand.push(x, y);
        }
      }
    }
    fctx.fillStyle = F.umriss;
    for (let i = 0; i < rand.length; i += 2) {
      fctx.fillRect(rand[i], rand[i + 1], 1, 1);
    }
  }

  // --- Szene malen ---------------------------------------------------------------

  function maleStein() {
    const x = steinX;
    const y = steinY;
    rechteck(ctx, x, y + 1, STEIN_B, STEIN_H - 1, F.steinDunkel);
    rechteck(ctx, x + 1, y, STEIN_B - 2, STEIN_H, F.steinDunkel);
    rechteck(ctx, x + 1, y + 1, STEIN_B - 2, STEIN_H - 2, F.stein);
    rechteck(ctx, x + 1, y + 1, STEIN_B - 2, 2, F.steinHell); // Kopf, oben behauen
    // Sprenkel im Granit
    const zufall = zufallMitStart(7);
    for (let i = 0; i < 12; i++) {
      punkt(ctx, x + 1 + Math.floor(zufall() * (STEIN_B - 2)), y + 4 + Math.floor(zufall() * (STEIN_H - 6)), F.steinSprenkel);
    }
    // eingemeißeltes Kreuz auf dem Kopf
    const mx = x + Math.floor(STEIN_B / 2);
    rechteck(ctx, mx - 2, y + 1, 4, 1, F.steinDunkel);
    rechteck(ctx, mx - 1, y, 1, 3, F.steinDunkel);
  }

  function maleSzene(dt) {
    ctx.clearRect(0, 0, breite, hoehe);
    const tiefe = Math.round(tiefeAngezeigt);
    const grubenBoden = oberflaeche + tiefe;

    // Himmel und langsam ziehende Wolken
    ctx.drawImage(himmel, 0, 0);
    for (const w of wolken) {
      ctx.drawImage(w.bild, Math.round(w.x), w.y);
    }

    // Boden (seitliche Wände) und Rückwand der Grube
    ctx.drawImage(boden, 0, oberflaeche, breite, hoehe - oberflaeche, 0, oberflaeche, breite, hoehe - oberflaeche);
    if (tiefe > 0) {
      const b = grubeRechts - grubeLinks;
      ctx.drawImage(bodenDunkel, grubeLinks, oberflaeche, b, tiefe, grubeLinks, oberflaeche, b, tiefe);
      // Schatten an den Kanten der Grube
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(grubeLinks, oberflaeche, 2, tiefe);
      ctx.fillRect(grubeLinks, oberflaeche, b, 2);
      // lockerer Sand auf dem Grubenboden
      ctx.fillStyle = 'rgba(255,220,170,0.25)';
      ctx.fillRect(grubeLinks, grubenBoden, b, 1);
    }

    // Aushub-Haufen rechts neben der Grube
    const haufenHoehe = 7 * Math.min(1, stiche / ziel);
    if (haufenHoehe >= 1) {
      const mitte = (grubeRechts + breite) / 2;
      const halb = (breite - grubeRechts) / 2 + 2;
      for (let x = grubeRechts; x < breite; x++) {
        const a = (x - mitte) / halb;
        const h = Math.round(haufenHoehe * Math.max(0, 1 - a * a));
        for (let y = 1; y <= h; y++) {
          punkt(ctx, x, oberflaeche - y, (x * 7 + y * 3) % 5 === 0 ? '#c4925a' : '#8a5a35');
        }
      }
    }

    // Gras auf der Oberfläche (nicht über der ausgehobenen Grube)
    for (const halm of grasHalme) {
      const inGrube = halm.x >= grubeLinks && halm.x < grubeRechts;
      if (inGrube && tiefe > 0) continue;
      if (halm.x >= grubeRechts && haufenHoehe >= 1) continue;
      punkt(ctx, halm.x, oberflaeche, F.gras);
      for (let y = 1; y <= halm.h; y++) {
        punkt(ctx, halm.x, oberflaeche - y, halm.hell ? F.grasHell : F.gras);
      }
    }

    maleStein();

    // Figur
    let pose;
    let mitErde = false;
    let hupfer = 0;
    if (zustand === 'jubel') {
      pose = { ...POSE_JUBEL };
      const h = Math.sin(zustandZeit * Math.PI * 3);
      hupfer = zustandZeit < 2 ? Math.max(0, h) * 3 : 0;
      pose.gy += Math.sin(zustandZeit * 12) * 0.8;
    } else if (stichLaeuft) {
      pose = poseZu(stichT);
      mitErde = stichT > 0.42 && stichT < 0.8;
    } else {
      pose = poseZu(0);
      pose.hy += Math.sin(zeit * 2.2) * 0.35; // ruhiges Atmen
    }
    const teile = maleFigur(pose, mitErde);
    const fx = fussX - FIGUR_X;
    const fy = grubenBoden - FIGUR_Y - Math.round(hupfer);
    ctx.drawImage(figurFlaeche, fx, fy);

    // Erdbrocken fliegen lassen
    teilchen = teilchen.filter((t) => (t.leben -= dt) > 0);
    for (const t of teilchen) {
      t.vy += 220 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      punkt(ctx, t.x, t.y, t.farbe);
    }

    // Stein funkelt, wenn er frei ist
    if (zustand === 'jubel') {
      const blink = Math.floor(zustandZeit * 6) % 3;
      const sx = steinX + (blink === 0 ? 8 : blink === 1 ? 2 : 6);
      const sy = steinY + (blink === 1 ? 2 : 1);
      punkt(ctx, sx, sy, F.funkeln);
      punkt(ctx, sx - 1, sy, F.steinHell);
      punkt(ctx, sx + 1, sy, F.steinHell);
      punkt(ctx, sx, sy - 1, F.steinHell);
      punkt(ctx, sx, sy + 1, F.steinHell);
      // „+1“ steigt auf
      const steigen = Math.min(zustandZeit, 1.6) * 8;
      schrift(ctx, '+1', fussX + 8, grubenBoden - 26 - steigen, F.punkt);
    }

    // Überblenden in die nächste Runde
    if (zustand === 'ueberblenden') {
      const a = zustandZeit < 0.4 ? zustandZeit / 0.4 : Math.max(0, 1 - (zustandZeit - 0.4) / 0.4);
      ctx.globalAlpha = a;
      ctx.fillStyle = hintergrund;
      ctx.fillRect(0, 0, breite, hoehe);
      ctx.globalAlpha = 1;
    }

    return teile;
  }

  // --- Ablauf pro Bild --------------------------------------------------------

  let letzteZeit = performance.now();

  function schritt(jetzt) {
    requestAnimationFrame(schritt);
    const dt = Math.min(0.05, (jetzt - letzteZeit) / 1000);
    letzteZeit = jetzt;

    // Nicht zu sehen (Handy mit geschlossener Schublade, Fenster im
    // Hintergrund)? Dann nichts tun – spart Akku. Fliegende Vögel verschwinden.
    const sichtbar =
      feld.offsetParent !== null &&
      !document.hidden &&
      (!istHandy() || document.body.classList.contains('menue-offen'));
    if (!sichtbar) {
      if (hatteVoegel) {
        vctx.clearRect(0, 0, voegelFlaeche.width, voegelFlaeche.height);
        voegel = [];
        hatteVoegel = false;
      }
      return;
    }
    passeGroesseAn();
    if (leinwand.hidden) return;

    zeit += dt;
    zustandZeit += dt;

    // Spatenstich weiterlaufen lassen (schneller, wenn viele Klicks warten)
    let vorher = stichT;
    if (stichLaeuft) {
      const tempo = 1 + Math.min(offeneStiche - 1, 3) * 0.45;
      stichT += dt / (STICH_DAUER / tempo);
    }

    // Tiefe weich nachführen
    tiefeAngezeigt += (zielTiefe() - tiefeAngezeigt) * Math.min(1, dt * 8);

    const teile = maleSzene(dt);

    // Ereignisse innerhalb des Stichs: Einstechen (Sand spritzt) und Werfen
    if (stichLaeuft) {
      const grubenBoden = oberflaeche + tiefeAngezeigt;
      const basisX = fussX - FIGUR_X;
      const basisY = grubenBoden - FIGUR_Y;
      if (vorher < 0.22 && stichT >= 0.22) {
        brocken(basisX + teile.spitze.x, grubenBoden - 1, 3, 10, -40, 30);
      }
      if (vorher < 0.8 && stichT >= 0.8) {
        brocken(basisX + teile.stielEnde.x + teile.richtung.x * 2.5, basisY + teile.stielEnde.y - 2, 9, 45, -150, 50);
      }
      if (stichT >= 1) {
        offeneStiche -= 1;
        if (offeneStiche > 0) {
          stichT -= 1;
        } else {
          stichLaeuft = false;
          stichT = 0;
          if (stiche >= ziel) {
            zustand = 'jubel';
            zustandZeit = 0;
          }
        }
      }
    }

    // Jubeln → Überblenden → neue Runde
    if (zustand === 'jubel' && zustandZeit > 2.8) {
      zustand = 'ueberblenden';
      zustandZeit = 0;
    } else if (zustand === 'ueberblenden' && zustandZeit >= 0.4 && stiche >= ziel) {
      // Mitten im Dunkel: Boden zuschütten, neuer Stein
      stiche = 0;
      ziel = neuesZiel();
      localStorage.setItem(SCHLUESSEL_STICHE, '0');
      localStorage.setItem(SCHLUESSEL_ZIEL, String(ziel));
      bodenStart = Math.floor(Math.random() * 1e9);
      baueBoden();
      tiefeAngezeigt = 0;
      teilchen = [];
    } else if (zustand === 'ueberblenden' && zustandZeit > 0.8) {
      zustand = 'graben';
      zustandZeit = 0;
    }

    bewegeWolken(dt);
    bewegeVoegel(dt);
  }

  // --- Vögel: starten links im Spiel-Himmel und fliegen quer über den Bildschirm ---
  // Dafür liegt eine durchsichtige Fläche über der ganzen App. Sie lässt alle
  // Klicks durch (pointer-events: none), man merkt sie also nicht.

  const voegelFlaeche = document.createElement('canvas');
  voegelFlaeche.className = 'minispiel-voegel';
  voegelFlaeche.setAttribute('aria-hidden', 'true');
  document.body.append(voegelFlaeche);
  const vctx = voegelFlaeche.getContext('2d');
  let voegel = [];
  let naechsterSchwarm = 2 + Math.random() * 4;
  let hatteVoegel = false;

  function passeVoegelFlaecheAn() {
    const b = Math.ceil(window.innerWidth / PIXEL);
    const h = Math.ceil(window.innerHeight / PIXEL);
    if (voegelFlaeche.width === b && voegelFlaeche.height === h) return;
    voegelFlaeche.width = b;
    voegelFlaeche.height = h;
    voegelFlaeche.style.width = b * PIXEL + 'px';
    voegelFlaeche.style.height = h * PIXEL + 'px';
  }

  // Vogel-Bildchen (Blick nach rechts), drei Flügelstellungen
  const FLUEGEL = {
    oben: [[0, -1], [-1, -2], [-2, -3], [0, -2]],
    mitte: [[0, -1], [-1, -1], [-2, -1]],
    unten: [[-1, 1], [-1, 2], [-2, 2]],
  };

  function maleVogel(v) {
    const art = VOGELARTEN[v.art];
    const x = Math.round(v.x);
    const y = Math.round(v.y + Math.sin(v.zeit * 2.5 + v.phase) * 1.5);
    // Flügelschlag, ab und zu kurz gleiten
    const gleiten = Math.sin(v.zeit * 0.9 + v.phase) > 0.75;
    const schlag = Math.sin(v.zeit * 14 + v.phase);
    const stellung = gleiten ? 'mitte' : schlag > 0.35 ? 'oben' : schlag < -0.35 ? 'unten' : 'mitte';
    const P = (dx, dy, farbe) => punkt(vctx, x + dx, y + dy, farbe);
    P(-3, 0, art.fluegel); // Schwanz
    P(-2, 0, art.fluegel);
    P(-1, 0, art.koerper);
    P(0, 0, art.koerper);
    P(1, 0, art.koerper);
    P(0, 1, art.bauch);
    P(1, 1, art.bauch);
    P(2, -1, art.koerper); // Kopf
    P(2, 0, art.bauch);
    P(3, 0, art.schnabel);
    for (const [dx, dy] of FLUEGEL[stellung]) P(dx, dy, art.fluegel);
  }

  function bewegeVoegel(dt) {
    passeVoegelFlaecheAn();

    // Ab und zu startet ein kleiner Schwarm (1–3 Vögel) links im Himmel
    naechsterSchwarm -= dt;
    if (naechsterSchwarm <= 0) {
      naechsterSchwarm = 6 + Math.random() * 12;
      const rahmen = leinwand.getBoundingClientRect();
      const startY = Math.round(rahmen.top / PIXEL) + 4 + Math.random() * Math.max(1, oberflaeche - 14);
      const anzahl = 1 + Math.floor(Math.random() * 3);
      const tempo = 16 + Math.random() * 10;
      for (let i = 0; i < anzahl; i++) {
        voegel.push({
          x: -5 - i * (7 + Math.random() * 4),
          y: startY + (i % 2 === 0 ? 0 : 3 + Math.random() * 3) * (i > 1 ? -1 : 1),
          vx: tempo + (Math.random() - 0.5) * 2,
          vy: -0.6 + Math.random() * 1.2,
          zeit: 0,
          phase: Math.random() * 10,
          art: Math.floor(Math.random() * VOGELARTEN.length),
        });
      }
    }

    voegel = voegel.filter((v) => v.x < voegelFlaeche.width + 6);
    if (voegel.length === 0 && !hatteVoegel) return;
    vctx.clearRect(0, 0, voegelFlaeche.width, voegelFlaeche.height);
    for (const v of voegel) {
      v.zeit += dt;
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      maleVogel(v);
    }
    hatteVoegel = voegel.length > 0;
  }

  zeigePunkte();
  requestAnimationFrame(schritt);
}
