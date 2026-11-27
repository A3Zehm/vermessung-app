// anzeige.js – kleine Helfer, um Meldungen sicher auf dem Bildschirm zu zeigen.
//
// Sicherheitsregel: Wir setzen Text immer mit textContent ein, nie als HTML.
// So kann ein Text (z. B. aus einer Datei) niemals Programmcode ausführen.

// Zeigt eine Meldung in einem Bereich an.
//   bereich: das HTML-Element, in dem die Meldung erscheinen soll
//   text:    die Meldung
//   art:     "gut" (grün), "schlecht" (rot), "warnung" (orange) oder "info" (grau)
export function zeigeMeldung(bereich, text, art = 'info') {
  bereich.textContent = text;
  bereich.className = 'meldung meldung-' + art;
  bereich.hidden = false;
}

// Blendet eine Meldung wieder aus.
export function versteckeMeldung(bereich) {
  bereich.textContent = '';
  bereich.hidden = true;
}
