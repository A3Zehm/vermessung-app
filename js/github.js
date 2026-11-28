// github.js – der EINZIGE Ort, an dem die App mit GitHub spricht.
//
// Die App schickt Anfragen an die GitHub-REST-API (https://api.github.com).
// Jede Anfrage trägt den Token mit, damit GitHub weiß: Diese App darf
// das private Daten-Repository lesen und schreiben.
// Antwortet GitHub mit einem Fehler, übersetzen wir ihn in verständliches Deutsch.

const API = 'https://api.github.com';

// Eigene Fehlerart: enthält eine deutsche Meldung und den Statuscode von GitHub.
export class GitHubFehler extends Error {
  constructor(meldung, status) {
    super(meldung);
    this.name = 'GitHubFehler';
    this.status = status; // z. B. 401, 404 … (0 = keine Verbindung)
  }
}

// Baut den Anfang jeder Adresse: /repos/<benutzer>/<repo>
// encodeURIComponent sorgt dafür, dass Sonderzeichen die Adresse nicht verändern.
export function repoPfad(zugang) {
  return '/repos/' + encodeURIComponent(zugang.benutzer) + '/' + encodeURIComponent(zugang.repo);
}

// Schickt eine Anfrage an GitHub und gibt die Antwort (JSON) zurück.
//   pfad:    z. B. "/repos/name/repo"
//   zugang:  { benutzer, repo, token }
//   methode: "GET" (lesen) oder "PUT" (schreiben)
//   daten:   was beim Schreiben mitgeschickt wird
export async function githubAnfrage(pfad, zugang, { methode = 'GET', daten } = {}) {
  const optionen = {
    method: methode,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + zugang.token,
      'X-GitHub-Api-Version': '2022-11-28',
    },
    // Immer frische Daten holen, nie eine alte Kopie aus dem Browser-Speicher
    cache: 'no-store',
  };
  if (daten !== undefined) {
    optionen.headers['Content-Type'] = 'application/json';
    optionen.body = JSON.stringify(daten);
  }

  let antwort;
  try {
    antwort = await fetch(API + pfad, optionen);
  } catch {
    // fetch schlägt nur fehl, wenn gar keine Verbindung zustande kommt
    throw new GitHubFehler('Keine Verbindung zu GitHub. Bist du online?', 0);
  }

  if (!antwort.ok) {
    throw new GitHubFehler(fehlertext(antwort), antwort.status);
  }

  // 204 = Erfolg ohne Inhalt
  if (antwort.status === 204) {
    return null;
  }
  return antwort.json();
}

// Übersetzt den Statuscode von GitHub in eine verständliche Meldung.
function fehlertext(antwort) {
  switch (antwort.status) {
    case 401:
      return 'Der Token ist ungültig oder abgelaufen. Erstelle auf GitHub einen neuen und trage ihn ein.';
    case 403:
      if (antwort.headers.get('x-ratelimit-remaining') === '0') {
        return 'Zu viele Anfragen an GitHub. Bitte in einer Stunde erneut versuchen.';
      }
      return 'Der Token darf das nicht. Prüfe auf GitHub: Repository permissions → Contents → Read and write.';
    case 404:
      return 'Nicht gefunden. Prüfe Benutzername und Repository-Name – und ob der Token für genau dieses Repository freigegeben ist.';
    case 409:
      return 'Konflikt: Die Datei wurde inzwischen woanders geändert. Bitte die Seite neu laden und erneut speichern.';
    case 422:
      return 'GitHub hat die Anfrage abgelehnt (ungültige Daten).';
    default:
      if (antwort.status >= 500) {
        return 'GitHub hat gerade Probleme (Fehler ' + antwort.status + '). Bitte später erneut versuchen.';
      }
      return 'Unerwarteter Fehler von GitHub (Status ' + antwort.status + ').';
  }
}

// ---------- Dateien lesen und schreiben ----------

// GitHub verschickt Dateiinhalte als "Base64" (eine Art Buchstaben-Verpackung).
// Diese zwei Helfer packen Text ein und aus – mit korrekten Umlauten (UTF-8).
function textZuBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binaer = '';
  for (const byte of bytes) {
    binaer += String.fromCharCode(byte);
  }
  return btoa(binaer);
}

function base64ZuText(base64) {
  const binaer = atob(base64.replace(/\s/g, '')); // GitHub fügt Zeilenumbrüche ein
  const bytes = Uint8Array.from(binaer, (zeichen) => zeichen.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

// Adresse einer Datei im Repository, z. B. /repos/name/repo/contents/tagebuch/2026/…
function dateiAdresse(zugang, pfad) {
  return repoPfad(zugang) + '/contents/' + pfad.split('/').map(encodeURIComponent).join('/');
}

// Liest eine Datei. Ergebnis: { text, sha } – oder null, wenn es sie nicht gibt.
// "sha" ist die Kennung der aktuellen Version. GitHub braucht sie zum Aktualisieren.
export async function ladeDatei(zugang, pfad) {
  let antwort;
  try {
    antwort = await githubAnfrage(dateiAdresse(zugang, pfad), zugang);
  } catch (fehler) {
    if (fehler.status === 404) {
      return null; // Datei gibt es (noch) nicht
    }
    throw fehler;
  }
  if (Array.isArray(antwort) || antwort.type !== 'file') {
    throw new GitHubFehler('Unter „' + pfad + '“ liegt keine Datei, sondern ein Ordner.', 0);
  }
  return { text: base64ZuText(antwort.content), sha: antwort.sha };
}

// Legt eine Datei an (sha = null) oder aktualisiert sie (sha = Kennung der alten Version).
// Jedes Speichern wird im Daten-Repository als Commit mit "nachricht" abgelegt.
// Gibt die Kennung der neuen Version zurück.
export async function speichereDatei(zugang, pfad, text, nachricht, sha) {
  const daten = { message: nachricht, content: textZuBase64(text) };
  if (sha) {
    daten.sha = sha;
  }
  const antwort = await githubAnfrage(dateiAdresse(zugang, pfad), zugang, { methode: 'PUT', daten });
  return antwort.content.sha;
}

// Löscht eine Datei. Braucht die Kennung (sha) der aktuellen Version, damit nie
// aus Versehen eine inzwischen geänderte Datei verschwindet. Im Versionsverlauf
// des Daten-Repositorys bleibt sie trotzdem erhalten.
export async function loescheDatei(zugang, pfad, nachricht, sha) {
  await githubAnfrage(dateiAdresse(zugang, pfad), zugang, { methode: 'DELETE', daten: { message: nachricht, sha } });
}

// Liefert die Pfade ALLER Dateien im Repository mit einer einzigen Anfrage,
// z. B. ["README.md", "tagebuch/2026/11/2026-11-27.md", …].
export async function ladeDateiliste(zugang) {
  return (await ladeDateibaum(zugang)).map((datei) => datei.pfad);
}

// Wie ladeDateiliste, aber mit der Kennung (sha) jeder Datei:
// [{ pfad: "README.md", sha: "…" }, …]. Ändert sich eine Datei, ändert sich ihr sha –
// so erkennt die App, welche Dateien sie neu laden muss.
export async function ladeDateibaum(zugang) {
  // 1. Wie heißt der Hauptzweig (meistens "main")?
  const repo = await githubAnfrage(repoPfad(zugang), zugang);
  const zweig = encodeURIComponent(repo.default_branch);

  // 2. Den kompletten Dateibaum dieses Zweigs holen
  let baum;
  try {
    baum = await githubAnfrage(repoPfad(zugang) + '/git/trees/' + zweig + '?recursive=1', zugang);
  } catch (fehler) {
    if (fehler.status === 404 || fehler.status === 409) {
      return []; // Ganz leeres Repository – noch keine Dateien
    }
    throw fehler;
  }
  return baum.tree.filter((teil) => teil.type === 'blob').map((teil) => ({ pfad: teil.path, sha: teil.sha }));
}

// ---------- Verbindungstest ----------

// Prüft, ob Benutzer, Repository und Token zusammenpassen.
// Gibt bei Erfolg ein kleines Ergebnis zurück, sonst wirft es einen GitHubFehler.
export async function testeVerbindung(zugang) {
  // 1. Gibt es das Repository, und darf der Token es sehen?
  const repo = await githubAnfrage(repoPfad(zugang), zugang);

  // 2. Darf der Token die Dateien darin lesen?
  try {
    await githubAnfrage(repoPfad(zugang) + '/contents/', zugang);
  } catch (fehler) {
    if (fehler.status === 404) {
      // Ein ganz leeres Repository (ohne einzige Datei) meldet GitHub als "nicht gefunden".
      throw new GitHubFehler(
        'Das Repository ist noch ganz leer. Lege auf GitHub eine README-Datei an (Button "Add a README") und teste erneut.',
        404,
      );
    }
    throw fehler;
  }

  return {
    vollerName: repo.full_name, // z. B. "name/vermessung-daten"
    privat: repo.private === true,
    hauptzweig: repo.default_branch, // meistens "main"
  };
}
