// Enhetstester for overvåkingen i Workeren (worker/monitor.js), uten nettverk og uten ventetid.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { monitor, RETRY_MS } from '../../worker/monitor.js';

let lines;
let errors;
let waits;
const original = { log: console.log, error: console.error };
const wait = async (ms) => { waits.push(ms); };

beforeEach(() => {
  lines = [];
  errors = [];
  waits = [];
  console.log = (line) => lines.push(String(line));
  console.error = (line) => errors.push(String(line));
});
afterEach(() => Object.assign(console, original));

const HEADERS = { 'content-security-policy': "default-src 'self'", 'strict-transport-security': 'max-age=1' };
const healthy = {
  'https://hofstad.net/': () => new Response('ok', { headers: HEADERS }),
  'https://hofstad.net/en/': () => new Response('ok', { headers: HEADERS }),
  'https://hofstad.net/pagefind/pagefind.js': () => new Response('ok'),
  'https://hofstad.net/rss.xml': () => new Response('ok'),
  'https://www.hofstad.net/': () => new Response(null, { status: 301, headers: { location: 'https://hofstad.net/' } }),
  'https://hofstad.net/api/status': () => Response.json({ status: 'not-live', checked: new Date().toISOString() }),
};
const site = (overrides = {}) => async (url) => ({ ...healthy, ...overrides })[url]();
const statusReply = (data) => ({ 'https://hofstad.net/api/status': () => Response.json(data) });

test('alt i orden gir én linje og ingen venting', async () => {
  assert.deepEqual(await monitor(site(), wait), []);
  assert.deepEqual(lines, ['monitor result=ok']);
  assert.deepEqual([errors, waits], [[], []]);
});

test('en feil som går over ved nytt forsøk, varsles ikke', async () => {
  let calls = 0;
  const flaky = site({
    'https://hofstad.net/': () => (++calls === 1 ? new Response('', { status: 503 }) : healthy['https://hofstad.net/']()),
  });
  assert.deepEqual(await monitor(flaky, wait), []);
  assert.deepEqual(waits, [RETRY_MS]);
  assert.deepEqual(errors, []);
});

test('feil som står seg, logges én gang hver med faste verdier', async () => {
  await monitor(site({
    'https://hofstad.net/': () => new Response('hemmelig', { status: 503 }),
    'https://hofstad.net/en/': () => new Response('ok'),
    'https://www.hofstad.net/': () => new Response(null, { status: 301, headers: { location: 'https://example.com/' } }),
    'https://hofstad.net/rss.xml': () => { throw new TypeError('hemmelig'); },
    'https://hofstad.net/pagefind/pagefind.js': () => { throw new DOMException('hemmelig', 'TimeoutError'); },
  }), wait);
  assert.deepEqual(errors.sort(), [
    'monitor check=forside result=status-503',
    'monitor check=forside-en result=mangler-content-security-policy',
    'monitor check=rss result=ingen-kontakt',
    'monitor check=sok result=tidsavbrudd',
    'monitor check=www result=feil-adresse',
  ]);
  assert.deepEqual(lines, []);
});

test('/api/status: unknown, ukjent verdi, gammelt og ugyldig tidspunkt er feil', async () => {
  const now = new Date().toISOString();
  for (const [data, expected] of [
    [{ status: 'unknown', checked: now }, 'unknown'],
    [{ status: 'hemmelig', checked: now }, 'ugyldig-svar'],
    [{ status: 'live', checked: '2020-01-01T00:00:00Z' }, 'gammelt-svar'],
    [{ status: 'live' }, 'gammelt-svar'],
  ]) {
    assert.deepEqual(await monitor(site(statusReply(data)), wait), [['api-status', expected]]);
  }
});
