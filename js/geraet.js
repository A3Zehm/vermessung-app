// geraet.js – erkennt, auf welchem Gerät die App gerade läuft.
//
// Es ist überall dieselbe App. Damit Handy und PC trotzdem unterschiedliche
// Dinge zeigen können, gibt es hier zwei Fragen:
//  - istHandy():          schmaler Bildschirm (unter 900 px) → Handy-Ansicht
//  - istHomescreenApp():  als App vom Homescreen/Startmenü gestartet
//                          (nicht im normalen Browser-Fenster)
//
// Außerdem bekommt <body> passende Klassen. So kann man später in der CSS
// einfach schreiben: „.ist-handy .irgendwas { display: none; }“.

const handyAbfrage = window.matchMedia('(max-width: 899px)');
const appAbfrage = window.matchMedia('(display-mode: standalone)');

export function istHandy() {
  return handyAbfrage.matches;
}

export function istHomescreenApp() {
  // navigator.standalone gibt es nur auf dem iPhone/iPad
  return appAbfrage.matches || window.navigator.standalone === true;
}

// Ruft „rueckruf“ auf, wenn zwischen Handy- und PC-Ansicht gewechselt wird
// (z. B. Fenster am PC schmal gezogen).
export function beiAnsichtWechsel(rueckruf) {
  handyAbfrage.addEventListener('change', rueckruf);
}

function setzeKlassen() {
  const b = document.body.classList;
  b.toggle('ist-handy', istHandy());
  b.toggle('ist-pc', !istHandy());
  b.toggle('ist-homescreen-app', istHomescreenApp());
}

export function initGeraet() {
  setzeKlassen();
  handyAbfrage.addEventListener('change', setzeKlassen);
  appAbfrage.addEventListener('change', setzeKlassen);
}
