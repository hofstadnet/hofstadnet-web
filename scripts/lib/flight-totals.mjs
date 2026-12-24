// Summene i src/data/flight-stats.json, regnet ut fra turene i Flylogg (scripts/fetch-flight-stats.mjs).
// Bare summer og nøkkeltallene fra siste tur kommer ut: ingen spor, koordinater, steder, klokkeslett eller notater.

export const FROM = '2020-01-01';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const number = (n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0);
const hours = (seconds) => Math.round((seconds / 3600) * 10) / 10;
const count = (map, key, seconds) => {
  const row = map.get(key) ?? { flights: 0, seconds: 0 };
  row.flights++;
  row.seconds += seconds;
  map.set(key, row);
};

/**
 * @param {Array<Record<string, any>>} flights turer fra /api/v1/flights
 * @param {string} today YYYY-MM-DD
 */
export function summarize(flights, today) {
  const own = flights
    .filter((f) => f.own === true && ISO_DATE.test(f.date) && f.date >= FROM && f.date <= today)
    // Uten klokkeslett (turer uten spor) står turen først den dagen
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? '').localeCompare(b.start ?? ''));
  if (!own.length) throw new Error('ingen turer');

  const years = new Map();
  const wings = new Map();
  for (const f of own) {
    count(years, Number(f.date.slice(0, 4)), number(f.durationSec));
    if (f.glider) count(wings, String(f.glider).slice(0, 60), 0);
  }
  // Tall som kommer fra én bestemt tur, hentes bare fra turer som er offentlige i Flylogg. De andre teller bare i summene.
  const open = own.filter((f) => f.visibility === 'offentlig');
  const highest = (key) => Math.round(open.reduce((max, f) => Math.max(max, number(f.stats?.[key])), 0));
  // Siste tur med alle tallene kortet på forsiden viser. En tur ført for hånd har verken høyde eller sporlengde.
  const last = open.findLast((f) => number(f.durationSec) && number(f.stats?.maxAltM) && number(f.stats?.trackKm));

  return {
    source: 'Flylogg',
    generated: today,
    firstFlight: own[0].date,
    lastFlight: last
      ? {
          date: last.date,
          minutes: Math.round(last.durationSec / 60),
          altitudeM: Math.round(last.stats.maxAltM),
          trackKm: Math.round(last.stats.trackKm * 10) / 10,
          wing: last.glider ? String(last.glider).slice(0, 60) : null,
        }
      : null,
    totals: {
      flights: own.length,
      hours: hours(own.reduce((sum, f) => sum + number(f.durationSec), 0)),
      highestM: highest('maxAltM'),
      bestAltitudeGainM: highest('maxAboveTakeoffM'),
    },
    perYear: [...years].sort(([a], [b]) => a - b).map(([year, r]) => ({ year, flights: r.flights, hours: hours(r.seconds) })),
    wings: [...wings].sort(([, a], [, b]) => b.flights - a.flights).map(([name, r]) => ({ name, flights: r.flights })),
  };
}

const isNumber = (n, max) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max;
const isDate = (d) => typeof d === 'string' && ISO_DATE.test(d) && !Number.isNaN(Date.parse(d));
const isName = (s) => typeof s === 'string' && s.length > 0 && s.length <= 60;

/** Sant når filen har nøyaktig den formen og de grensene siden trenger. Bygget bruker den aldri ellers. */
export function isValid(data) {
  try {
    const { lastFlight: l, totals: t, perYear, wings } = data;
    return isDate(data.generated) && isDate(data.firstFlight)
      && isDate(l.date) && isNumber(l.minutes, 1440) && isNumber(l.altitudeM, 10000) && isNumber(l.trackKm, 1000)
      && (l.wing === null || isName(l.wing))
      && isNumber(t.flights, 100000) && t.flights > 0 && isNumber(t.hours, 100000)
      && isNumber(t.highestM, 10000) && isNumber(t.bestAltitudeGainM, 10000)
      && Array.isArray(perYear) && perYear.length > 0 && perYear.length <= 100
      && perYear.every((y) => Number.isInteger(y.year) && y.year >= 2020 && y.year <= 2100 && isNumber(y.flights, 10000) && isNumber(y.hours, 10000))
      && Array.isArray(wings) && wings.length <= 100 && wings.every((w) => isName(w.name) && isNumber(w.flights, 100000));
  } catch {
    return false;
  }
}
