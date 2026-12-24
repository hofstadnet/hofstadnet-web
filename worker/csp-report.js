// POST /api/csp tar imot rapporter fra nettleseren når Content-Security-Policy eller Trusted Types stopper noe
// (se report-uri/report-to i public/_headers). Rapportene skrives til Workers Logs med console.warn. console.error
// ville laget en «issue» i Workers Observability, og der lagrer Cloudflare nettleserinfo og land for kallet.
//
// Personvern og angrepsflate:
//  - ingen IP-adresse, nettleserinfo eller spørrestrenger lagres, bare side, direktiv og hvor det blokkerte kom fra
//  - «sample» (utdrag av blokkert kode) lagres ikke, fordi det kan inneholde tekst fra siden eller skjemaer
//  - maks 16 kB per forespørsel, også uten Content-Length (body.js), og maks 10 rapporter per forespørsel
//  - like brudd i samme forespørsel logges én gang
//  - brudd fra nettleserutvidelser og andre opphav enn siden selv ignoreres, de er ikke feil på siden
//  - svaret er alltid 204 uten innhold, så endepunktet kan ikke brukes til å hente noe (svaret lages i index.js)

import { readLimitedBody } from './body.js';

const MAX_BYTES = 16 * 1024;
const MAX_REPORTS = 10;
const HOSTS = new Set(['hofstad.net', 'www.hofstad.net', 'localhost', '127.0.0.1']);
// Direktivet logges bare når det er et kjent navn, så rapporten ikke kan legge fritekst i loggen
const DIRECTIVES = new Set([
  'default-src', 'script-src', 'script-src-elem', 'script-src-attr', 'style-src', 'style-src-elem', 'style-src-attr',
  'img-src', 'font-src', 'connect-src', 'media-src', 'object-src', 'frame-src', 'child-src', 'worker-src',
  'manifest-src', 'base-uri', 'form-action', 'frame-ancestors', 'upgrade-insecure-requests',
  'require-trusted-types-for', 'trusted-types',
]);

// Det blokkerte kan være et nøkkelord i stedet for en adresse. Bare de kjente nøkkelordene logges.
const KEYWORDS = new Set(['inline', 'eval', 'wasm-eval', 'self', 'trusted-types-policy', 'trusted-types-sink']);
// Stiene på siden har bare disse tegnene. Andre stier logges som «/other».
const PATH = /^\/[\w./-]{0,120}$/;

// Gjør en adresse om til noe som kan logges: opphav og sti for siden selv, bare opphavet for andre nettsteder,
// skjemaet for data:, blob: o.l., og kjente nøkkelord. Alt annet blir «other».
function shorten(value) {
  if (typeof value !== 'string' || value === '') return undefined;
  if (KEYWORDS.has(value)) return value;
  try {
    const u = new URL(value);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return /^[a-z-]{1,20}:$/.test(u.protocol) ? u.protocol : 'other';
    if (!HOSTS.has(u.hostname)) return u.origin.slice(0, 100);
    return u.origin + (PATH.test(u.pathname) ? u.pathname : '/other');
  } catch {
    return 'other';
  }
}

function isFromSite(url) {
  try { return HOSTS.has(new URL(url).hostname); } catch { return false; }
}

// Støtter både Reporting API (application/reports+json, en liste) og det eldre report-uri (application/csp-report)
function parseReports(data) {
  const list = Array.isArray(data) ? data : [data];
  return list.slice(0, MAX_REPORTS).map((r) => {
    const b = r?.body ?? r?.['csp-report'] ?? {};
    return {
      page: b.documentURL ?? b['document-uri'],
      directive: b.effectiveDirective ?? b['effective-directive'] ?? b['violated-directive'],
      blocked: b.blockedURL ?? b['blocked-uri'],
      source: b.sourceFile ?? b['source-file'],
      line: b.lineNumber ?? b['line-number'],
      column: b.columnNumber ?? b['column-number'],
      disposition: b.disposition,
    };
  });
}

/**
 * Logger bruddene i forespørselen og gir antallet som ble logget (0 når forespørselen avvises eller ignoreres).
 * @param {Request} request
 * @returns {Promise<number>}
 */
export async function handleCspReport(request) {
  // Avviser tidlig når hodet sier at kroppen er for stor. Den harde grensen gjelder når kroppen leses under.
  const length = Number(request.headers.get('Content-Length') ?? 0);
  if (length > MAX_BYTES) return 0;

  let data;
  try {
    const body = await readLimitedBody(request, MAX_BYTES);
    if (body === null) return 0;
    data = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return 0;
  }

  const lines = new Set();

  for (const r of parseReports(data)) {
    if (!isFromSite(r.page)) continue;
    const source = shorten(r.source);
    // Utvidelser i nettleseren (chrome-extension:, moz-extension: …) er ikke feil på siden
    if (source && !/^https?:/.test(source) && source.endsWith(':')) continue;
    lines.add(JSON.stringify({
      type: 'csp-violation',
      page: shorten(r.page),
      // Eldre rapporter (violated-directive) kan ha verdiene etter navnet, f.eks. «img-src 'self'»
      directive: DIRECTIVES.has(String(r.directive ?? '').split(' ')[0]) ? String(r.directive).split(' ')[0] : 'other',
      blocked: shorten(r.blocked),
      source,
      line: Number.isSafeInteger(r.line) ? r.line : undefined,
      column: Number.isSafeInteger(r.column) ? r.column : undefined,
      disposition: r.disposition === 'report' ? 'report' : 'enforce',
    }));
  }
  for (const line of lines) console.warn(line);
  return lines.size;
}
