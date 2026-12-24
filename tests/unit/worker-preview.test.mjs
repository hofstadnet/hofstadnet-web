// Enhetstester for forhåndsvisninger av pull requests (worker/index.js): /api/ svarer bare på egne domener.
// Kjøres med «npm run test:unit», uten nettverk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../worker/index.js';

const ctx = { waitUntil() {} };
const PREVIEW = 'https://en-gren-hofstadnet-web.konto.workers.dev';

test('/api/ svarer 404 på workers.dev, uten å hente status eller logge noe', async (t) => {
  const log = t.mock.method(console, 'log', () => {});
  const error = t.mock.method(console, 'error', () => {});
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('skal ikke kalles'); });

  const status = await worker.fetch(new Request(`${PREVIEW}/api/status`), {}, ctx);
  const csp = await worker.fetch(new Request(`${PREVIEW}/api/csp`, {
    method: 'POST',
    body: JSON.stringify({ 'csp-report': { 'document-uri': 'https://hofstad.net/', 'effective-directive': 'img-src', 'blocked-uri': 'https://example.com/a.png' } }),
  }), {}, ctx);

  assert.equal(status.status, 404);
  assert.equal(csp.status, 404);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(error.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 0);
});

test('statiske filer vises på workers.dev', async () => {
  const env = { ASSETS: { fetch: async () => new Response('side') } };
  const response = await worker.fetch(new Request(`${PREVIEW}/`), env, ctx);
  assert.equal(await response.text(), 'side');
});
