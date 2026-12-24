// Første steg i «npm run build». Når Workers Builds bygger main, hentes de nyeste flytallene, som
// .github/workflows/flight-stats.yml legger som fil på utgivelsen «flight-stats» hver uke. Alle andre bygg (lokalt, CI og
// forhåndsvisninger) bruker src/data/flight-stats.json slik den er sjekket inn, så testene får de samme tallene hver gang.
//
// Svarer ikke GitHub, eller har filen feil form, brukes den innsjekkede filen. Bygget stopper aldri her.
import { writeFile } from 'node:fs/promises';
import { isValid } from './lib/flight-totals.mjs';

const SOURCE = 'https://github.com/hofstadnet/hofstadnet-web/releases/download/flight-stats/flight-stats.json';
const TARGET = 'src/data/flight-stats.json';

if (process.env.WORKERS_CI === '1' && process.env.WORKERS_CI_BRANCH === 'main') {
  try {
    const response = await fetch(SOURCE, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const data = await response.json();
    if (!isValid(data)) throw new Error('feil form');
    await writeFile(TARGET, JSON.stringify(data, null, 2) + '\n');
    console.log(`Flytallene er fra ${data.generated}.`);
  } catch (error) {
    console.warn(`Bruker flytallene i repoet: ${error instanceof Error ? error.message : 'ukjent feil'}`);
  }
}
