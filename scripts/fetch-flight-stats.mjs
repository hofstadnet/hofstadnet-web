// Henter turene fra Flylogg og skriver summene til en fil. Kjøres av .github/workflows/flight-stats.yml hver uke:
//
//   FLYLOGG_TOKEN=… node scripts/fetch-flight-stats.mjs <utfil>
//
// Tokenet kan bare lese. Loggen har bare antallet turer, aldri innholdet i svaret.
import { writeFile } from 'node:fs/promises';
import { FROM, isValid, summarize } from './lib/flight-totals.mjs';

const API = 'https://flights.hofstad.net/api/v1/flights';
const LIMIT = 500;
const MAX_PAGES = 20;

const out = process.argv[2];
const token = process.env.FLYLOGG_TOKEN;
if (!out || !token) {
  console.error('Bruk: FLYLOGG_TOKEN=… node scripts/fetch-flight-stats.mjs <utfil>');
  process.exit(1);
}

const flights = [];
let total = 0;
for (let page = 0; page < MAX_PAGES; page++) {
  const response = await fetch(`${API}?from=${FROM}&limit=${LIMIT}&offset=${flights.length}`, {
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'error', // tokenet sendes aldri videre til en annen adresse
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Flylogg svarte ${response.status}`);
  const data = await response.json();
  flights.push(...data.flights);
  total = data.total;
  if (!data.flights.length || flights.length >= total) break;
}
// Heller de gamle tallene enn for lave
if (!(flights.length >= total)) throw new Error('Fikk ikke alle turene fra Flylogg');

const stats = summarize(flights, new Date().toISOString().slice(0, 10));
if (!isValid(stats)) throw new Error('Summene har feil form');
await writeFile(out, JSON.stringify(stats, null, 2) + '\n');
console.log(`${stats.totals.flights} turer summert.`);
