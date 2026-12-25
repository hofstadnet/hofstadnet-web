// Overvåking av hofstad.net fra Cloudflare, hvert 5. minutt («triggers» i wrangler.jsonc).
//
// GitHub kjører planlagte arbeidsflyter når det er ledig kapasitet, ofte timer for sent. Cron i Cloudflare går til rett
// tid. Sjekken henter siden gjennom den offentlige adressen (global_fetch_strictly_public i wrangler.jsonc), så DNS i
// Cloudflare, regler og videresendinger er med. Den går i samme Worker som siden og ser derfor ikke at hele Cloudflare
// eller Workeren er nede. Det ser health.yml og status.hofstad.net, som sjekker utenfra.
//
// En sjekk som feiler, prøves én gang til etter 70 sekunder. Feiler den igjen, logges den med console.error. Det gir en
// issue i Workers Observability, og Cloudflare sender e-post (docs/operations.md, «Når overvåkingen varsler»).
// Cloudflare sender bare e-post første gang en issue oppstår. Linjen slutter derfor med dagen, så samme feil gir en ny
// issue og en ny e-post neste dag den oppstår. Loggen har bare faste verdier fra koden, aldri innhold fra svaret.

const SITE = 'https://hofstad.net';
const TIMEOUT_MS = 20_000;
// Lenger enn mellomlagringen av /api/status (60 s), så et nytt forsøk får et nytt svar
export const RETRY_MS = 70_000;
const MAX_AGE_MS = 5 * 60_000;

const get = (fetcher, url) =>
  fetcher(url, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });

/** Siden svarer 200, og sikkerhetshodene er med. */
const page = (path) => async (fetcher) => {
  const response = await get(fetcher, SITE + path);
  await response.body?.cancel();
  if (response.status !== 200) return `status-${response.status}`;
  for (const header of ['content-security-policy', 'strict-transport-security']) {
    if (!response.headers.has(header)) return `mangler-${header}`;
  }
};

const file = (path) => async (fetcher) => {
  const response = await get(fetcher, SITE + path);
  await response.body?.cancel();
  if (response.status !== 200) return `status-${response.status}`;
};

async function www(fetcher) {
  const response = await get(fetcher, 'https://www.hofstad.net/');
  await response.body?.cancel();
  if (![301, 308].includes(response.status)) return `status-${response.status}`;
  if (!response.headers.get('location')?.startsWith(`${SITE}/`)) return 'feil-adresse';
}

async function status(fetcher) {
  const response = await get(fetcher, `${SITE}/api/status`);
  if (response.status !== 200) {
    await response.body?.cancel();
    return `status-${response.status}`;
  }
  const data = await response.json().catch(() => null);
  if (data?.status === 'unknown') return 'unknown';
  if (!['live', 'not-live'].includes(data?.status)) return 'ugyldig-svar';
  // NaN (ugyldig tidspunkt) gir også feil
  if (!(Math.abs(Date.now() - Date.parse(data.checked)) <= MAX_AGE_MS)) return 'gammelt-svar';
}

const CHECKS = {
  forside: page('/'),
  'forside-en': page('/en/'),
  sok: file('/pagefind/pagefind.js'),
  rss: file('/rss.xml'),
  www,
  'api-status': status,
};

async function run(names, fetcher) {
  const results = await Promise.all(names.map(async (name) => {
    try {
      return [name, await CHECKS[name](fetcher)];
    } catch (error) {
      return [name, error?.name === 'TimeoutError' ? 'tidsavbrudd' : 'ingen-kontakt'];
    }
  }));
  return results.filter(([, problem]) => problem);
}

const MONTHS = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober',
  'november', 'desember'];

/**
 * Dagen i UTC, for eksempel «25desember26». Cloudflare bytter ut vanlige datoer (2026-12-25) og årstall med
 * fire sifre når feil grupperes, og da ville flere dager blitt samme issue.
 */
export const day = (date) => `${date.getUTCDate()}${MONTHS[date.getUTCMonth()]}${date.getUTCFullYear() % 100}`;

/** Kjører sjekkene og logger resultatet. Returnerer feilene som sto seg etter nytt forsøk. */
export async function monitor(fetcher, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))) {
  let problems = await run(Object.keys(CHECKS), fetcher);
  if (problems.length) {
    await wait(RETRY_MS);
    problems = await run(problems.map(([name]) => name), fetcher);
  }
  if (!problems.length) console.log('monitor result=ok');
  for (const [name, problem] of problems) console.error(`monitor check=${name} result=${problem} dag=${day(new Date())}`);
  return problems;
}
