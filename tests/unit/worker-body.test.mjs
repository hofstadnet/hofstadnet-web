// Enhetstester for den harde grensen på størrelsen av innkommende data i Workeren (worker/body.js og /api/csp).
// Kjøres med «npm run test:unit», uten nettverk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLimitedBody } from '../../worker/body.js';
import { handleCspReport } from '../../worker/csp-report.js';

// Forespørsel som sendes i biter (chunked), uten Content-Length
function chunked(parts) {
  const stream = new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
      controller.close();
    },
  });
  return new Request('https://hofstad.net/api/csp', { method: 'POST', body: stream, duplex: 'half' });
}

test('leser hele kroppen under grensen', async () => {
  const body = await readLimitedBody(chunked(['{"a":', '1}']), 100);
  assert.equal(new TextDecoder().decode(body), '{"a":1}');
});

test('stopper ved grensen uten Content-Length', async () => {
  const request = chunked(['a'.repeat(60), 'b'.repeat(60)]);
  assert.equal(request.headers.get('Content-Length'), null);
  assert.equal(await readLimitedBody(request, 100), null);
});

test('godtar kropp på nøyaktig grensen', async () => {
  const body = await readLimitedBody(chunked(['a'.repeat(100)]), 100);
  assert.equal(body.byteLength, 100);
});

test('tom kropp', async () => {
  const body = await readLimitedBody(new Request('https://hofstad.net/api/csp', { method: 'POST' }), 100);
  assert.equal(body.byteLength, 0);
});

test('grensen gjelder byte, ikke tegn', async () => {
  // «ø» er 2 byte i UTF-8
  assert.equal(await readLimitedBody(chunked(['ø'.repeat(60)]), 100), null);
});

test('/api/csp avviser rapporter over 16 kB uten Content-Length', async () => {
  const report = { 'csp-report': { 'document-uri': 'https://hofstad.net/', 'effective-directive': 'img-src', 'blocked-uri': 'https://eksempel.no/x.png' } };
  const errors = [];
  const original = console.error;
  console.error = (line) => errors.push(line);
  try {
    const small = JSON.stringify(report);
    assert.equal(await handleCspReport(chunked([small])), 1);
    const padded = JSON.stringify({ ...report, padding: 'x'.repeat(17 * 1024) });
    assert.equal(await handleCspReport(chunked([padded.slice(0, 9000), padded.slice(9000)])), 0);
  } finally {
    console.error = original;
  }
  assert.equal(errors.length, 1);
});

test('/api/csp logger bare kjente direktivnavn, aldri fritekst', async () => {
  const report = (directive) => JSON.stringify({ 'csp-report': { 'document-uri': 'https://hofstad.net/', 'violated-directive': directive, 'blocked-uri': 'inline' } });
  const lines = [];
  const original = console.error;
  console.error = (line) => lines.push(JSON.parse(line));
  try {
    await handleCspReport(chunked([report("img-src 'self'")]));
    await handleCspReport(chunked([report('hei, dette er fritekst')]));
  } finally {
    console.error = original;
  }
  assert.deepEqual(lines.map((l) => l.directive), ['img-src', 'other']);
});

test('/api/csp logger bare kjente verdier, og like brudd én gang', async () => {
  const report = (body) => ({ type: 'csp-violation', body: { documentURL: 'https://hofstad.net/om/', effectiveDirective: 'img-src', blockedURL: 'inline', ...body } });
  const lines = [];
  const original = console.error;
  console.error = (line) => lines.push(JSON.parse(line));
  try {
    assert.equal(await handleCspReport(chunked([JSON.stringify([
      report({}),
      report({}),
      report({ blockedURL: 'dette er fritekst' }),
      report({ blockedURL: 'https://eksempel.no/fritekst/i/stien?q=1' }),
      report({ blockedURL: 'data:text/html,fritekst' }),
      report({ blockedURL: 'trusted-types-sink', documentURL: 'https://hofstad.net/fritekst%20i%20stien' }),
    ])])), 5);
  } finally {
    console.error = original;
  }
  assert.deepEqual(lines.map((l) => l.blocked), ['inline', 'other', 'https://eksempel.no', 'data:', 'trusted-types-sink']);
  assert.deepEqual([lines[0].page, lines[4].page], ['https://hofstad.net/om/', 'https://hofstad.net/other']);
  assert.ok(!JSON.stringify(lines).includes('fritekst'));
});
