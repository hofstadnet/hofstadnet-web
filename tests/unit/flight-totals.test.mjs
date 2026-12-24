// Enhetstester for summene fra Flylogg (scripts/lib/flight-totals.mjs), med oppdiktede turer.
// Kjøres med «npm run test:unit», uten nettverk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isValid, summarize } from '../../scripts/lib/flight-totals.mjs';

const flight = (date, over = {}) => ({
  own: true, visibility: 'offentlig', date, start: `${date}T10:00:00.000Z`, glider: 'Vinge A', durationSec: 3600, takeoff: 'Hemmelig sted', notes: 'hemmelig',
  stats: { maxAltM: 1000.4, maxAboveTakeoffM: 500, trackKm: 12.34, takeoff: { lat: 60.1, lon: 10.1 } }, ...over,
});

test('summerer turer, timer, år og vinger', () => {
  const s = summarize([
    flight('2026-05-02', { glider: 'Vinge B', durationSec: 1800 }), flight('2020-04-09'), flight('2026-05-01', { stats: null }),
  ], '2026-06-01');
  assert.deepEqual(s.totals, { flights: 3, hours: 2.5, highestM: 1000, bestAltitudeGainM: 500 });
  assert.deepEqual(s.perYear, [{ year: 2020, flights: 1, hours: 1 }, { year: 2026, flights: 2, hours: 1.5 }]);
  assert.deepEqual(s.wings, [{ name: 'Vinge A', flights: 2 }, { name: 'Vinge B', flights: 1 }]);
  assert.deepEqual(s.lastFlight, { date: '2026-05-02', minutes: 30, altitudeM: 1000, trackKm: 12.3, wing: 'Vinge B' });
  assert.equal(s.firstFlight, '2020-04-09');
  assert.ok(isValid(s));
});

test('tar bare med egne turer fra 2020 til i dag', () => {
  const s = summarize([flight('2019-12-31'), flight('2020-01-01'), flight('2027-01-01'), flight('2021-01-01', { own: false })], '2026-06-01');
  assert.equal(s.totals.flights, 1);
});

test('siste tur er den siste med høyde og sporlengde', () => {
  const s = summarize([flight('2026-05-01'), flight('2026-05-03', { stats: null })], '2026-06-01');
  assert.equal(s.lastFlight.date, '2026-05-01');
  assert.equal(s.totals.flights, 2);
});

test('turer som ikke er offentlige, teller bare i summene', () => {
  const hidden = flight('2026-05-03', { visibility: 'privat', stats: { maxAltM: 4000, maxAboveTakeoffM: 3000, trackKm: 99 } });
  const s = summarize([flight('2026-05-01'), hidden], '2026-06-01');
  assert.deepEqual(s.totals, { flights: 2, hours: 2, highestM: 1000, bestAltitudeGainM: 500 });
  assert.equal(s.lastFlight.date, '2026-05-01');
});

test('steder, posisjoner og notater kommer aldri med', () => {
  const text = JSON.stringify(summarize([flight('2026-05-01')], '2026-06-01'));
  for (const secret of ['emmelig', '60.1', '10.1', 'T10:00']) assert.ok(!text.includes(secret), secret);
});

test('ingen turer er en feil, så gode tall ikke blir byttet ut med tomme', () => {
  assert.throws(() => summarize([], '2026-06-01'));
});

test('filen i repoet er gyldig, og feil form avvises', () => {
  const data = JSON.parse(readFileSync('src/data/flight-stats.json', 'utf8'));
  assert.ok(isValid(data));
  for (const bad of [null, {}, { ...data, totals: { ...data.totals, flights: '289' } }, { ...data, lastFlight: null }, { ...data, wings: [{ name: 'x'.repeat(61), flights: 1 }] }]) {
    assert.ok(!isValid(bad));
  }
});
