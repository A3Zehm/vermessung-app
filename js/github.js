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
