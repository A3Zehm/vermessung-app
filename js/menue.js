// menue.js – die Menü-Schublade in der Handy-Ansicht.
//
// Am Handy liegen die Reiter (Tagebuch, Verlauf, Notizen, Wissen, Mehr und das
// Spiel) in einer Schublade links außerhalb des Bildschirms. Öffnen:
//  - Tipp auf den Menü-Knopf oben links, oder
//  - mit dem Daumen vom linken Rand nach rechts wischen (die Schublade folgt
//    dem Finger).
// Schließen: Tipp auf einen Reiter, Tipp neben die Schublade, nach links wischen
// oder die Escape-Taste.
// Am PC (ab 900 px) macht diese Datei nichts – dort ist die Leiste immer da.

import { istHandy, beiAnsichtWechsel } from './geraet.js';

const RAND = 24; // so nah am linken Rand muss der Finger aufsetzen (Pixel)
const SCHWELLE = 60; // so weit muss man wischen, damit es auf-/zugeht (Pixel)

export function initMenue() {
  const schublade = document.getElementById('hauptmenue');
  const knopf = document.getElementById('menue-knopf');
  const schleier = document.getElementById('menue-schleier');
  if (!schublade || !knopf || !schleier) return;

  let offen = false;

  function setzeOffen(neu) {
    offen = neu;
    document.body.classList.toggle('menue-offen', offen);
    knopf.setAttribute('aria-expanded', String(offen));
    knopf.setAttribute('aria-label', offen ? 'Menü schließen' : 'Menü öffnen');
    // Geschlossene Schublade am Handy: nicht antippbar und nicht per Tastatur
    // erreichbar („inert“).
    schublade.inert = istHandy() && !offen;
  }

  knopf.addEventListener('click', () => setzeOffen(!offen));
  schleier.addEventListener('click', () => setzeOffen(false));

  // Tipp auf einen Reiter: Seite wechselt (über die Adresse), Schublade geht zu
  for (const reiter of schublade.querySelectorAll('.reiter')) {
    reiter.addEventListener('click', () => {
      if (istHandy()) setzeOffen(false);
    });
  }

  document.addEventListener('keydown', (ereignis) => {
    if (ereignis.key === 'Escape' && offen) setzeOffen(false);
  });

  // Wechsel zwischen Handy- und PC-Ansicht: Schublade zurücksetzen
  beiAnsichtWechsel(() => setzeOffen(false));

  // --- Wischen -----------------------------------------------------------------
  // art: null (kein Wischen), 'auf' (vom Rand aufziehen), 'zu' (zuschieben)
  let art = null;
  let startX = 0;
  let startY = 0;
  let ziehen = false; // erst wenn klar ist, dass waagerecht gewischt wird
  let versatz = 0;

  function breite() {
    return schublade.getBoundingClientRect().width;
  }

  // Schublade während des Wischens direkt unter dem Finger zeigen
  function zeigeZwischenstand(x) {
    const b = breite();
    const anteil = Math.min(1, Math.max(0, (x + b) / b));
    schublade.style.transition = 'none';
    schublade.style.transform = 'translateX(' + Math.round(x) + 'px)';
    schleier.style.transition = 'none';
    schleier.style.opacity = String(anteil);
  }

  function zwischenstandWeg() {
    schublade.style.transition = '';
    schublade.style.transform = '';
    schleier.style.transition = '';
    schleier.style.opacity = '';
  }

  document.addEventListener(
    'touchstart',
    (ereignis) => {
      if (!istHandy() || ereignis.touches.length !== 1) return;
      const finger = ereignis.touches[0];
      if (!offen && finger.clientX <= RAND) {
        art = 'auf';
      } else if (offen) {
        art = 'zu';
      } else {
        art = null;
        return;
      }
      startX = finger.clientX;
      startY = finger.clientY;
      ziehen = false;
      versatz = 0;
    },
    { passive: true },
  );

  document.addEventListener(
    'touchmove',
    (ereignis) => {
      if (!art) return;
      const finger = ereignis.touches[0];
      const dx = finger.clientX - startX;
      const dy = finger.clientY - startY;

      if (!ziehen) {
        // Erst ab 10 Pixeln entscheiden: waagerecht = Schublade, sonst normal scrollen
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        const waagerecht = Math.abs(dx) > Math.abs(dy);
        const richtigeRichtung = art === 'auf' ? dx > 0 : dx < 0;
        if (!waagerecht || !richtigeRichtung) {
          art = null;
          return;
        }
        ziehen = true;
      }

      ereignis.preventDefault(); // Seite soll dabei nicht mitscrollen
      versatz = dx;
      const b = breite();
      const x = art === 'auf' ? Math.min(0, -b + dx) : Math.min(0, dx);
      zeigeZwischenstand(x);
    },
    { passive: false },
  );

  function wischEnde() {
    if (!art) return;
    const warZiehen = ziehen;
    const welcheArt = art;
    art = null;
    ziehen = false;
    if (!warZiehen) return; // nur getippt, nicht gewischt
    zwischenstandWeg();
    if (welcheArt === 'auf') {
      setzeOffen(versatz > SCHWELLE);
    } else {
      setzeOffen(versatz > -SCHWELLE);
    }
  }

  document.addEventListener('touchend', wischEnde);
  document.addEventListener('touchcancel', wischEnde);

  setzeOffen(false);
}
