import { readdirSync, readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Sjekker alle sidene i nettstedskartet, i mørk og lys visning, på mobil (320 px) og pc (1280 px):
//  - ingen brudd på WCAG 2.2 A og AA som axe kan oppdage (kontrast, alt-tekster, navn på knapper og lenker …)
//  - siden blir ikke bredere enn skjermen (WCAG 1.4.10, reflow)
//  - ingen brudd på Content-Security-Policy og ingen JavaScript-feil
const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
const pages = [...sitemap.matchAll(/<loc>https:\/\/hofstad\.net([^<]*)<\/loc>/g)].map((m) => m[1]).concat('/finnes-ikke/', '/en/does-not-exist/');
// Et område uten innlegg og logosiden er ikke i nettstedskartet, men adressene virker og sjekkes likevel
for (const path of ['/omrade/vann/', '/en/area/water/', '/logo/', '/en/logo/']) if (!pages.includes(path)) pages.push(path);

const views = [
  { theme: 'dark', width: 1280, height: 900 },
  { theme: 'light', width: 1280, height: 900 },
  { theme: 'dark', width: 320, height: 740 },
  { theme: 'light', width: 320, height: 740 },
] as const;

for (const path of pages) {
  for (const v of views) {
    test(`${path} · ${v.theme} · ${v.width}px`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(`JavaScript: ${e.message}`));
      page.on('console', (m) => {
        // Web Analytics får ikke sende fra localhost, og flystatusen kan mangle nett i CI. Det er ikke feil på siden.
        if (m.type() === 'error' && !/cloudflareinsights|Failed to load resource|ERR_/i.test(m.text())) errors.push(m.text());
      });

      await page.setViewportSize({ width: v.width, height: v.height });
      await page.addInitScript((theme) => localStorage.setItem('hofstadnet-color-mode', theme), v.theme);
      await page.goto(path, { waitUntil: 'networkidle' });

      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        // Videorammer fra YouTube og Vimeo lastes først ved klikk og er ikke vår kode
        .exclude('iframe')
        .analyze();
      const violations = result.violations.map((b) => `${b.id} (${b.impact}): ${b.help} – ${b.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
      expect(violations, 'WCAG-brudd').toEqual([]);

      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, 'siden er bredere enn skjermen').toBeLessThanOrEqual(v.width);

      expect(errors, 'feil i konsollen').toEqual([]);
    });
  }
}

// Breddene mellom 320 og 1280 px: vanlige telefoner, og rundt bruddpunktene i stilarkene (380, 460, 500, 620, 720 og 900 px)
for (const path of ['/', '/en/', '/omrade/luft/', '/en/area/air/', '/innlegg/clug-roadie-mtb-sykkelstativ/', '/logo/', '/en/logo/']) {
  test(`${path} får plass på alle skjermbredder`, async ({ page }) => {
    await page.goto(path);
    const tooWide: string[] = [];
    for (const width of [320, 350, 351, 360, 375, 380, 381, 390, 402, 412, 430, 440, 460, 461, 480, 500, 501, 540, 620, 621, 720, 721, 768, 900, 901, 1024]) {
      await page.setViewportSize({ width, height: 844 });
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (extra > 0) tooWide.push(`${width} px: ${extra} px for bred`);
    }
    expect(tooWide).toEqual([]);
  });
}

// Søket og galleriet bygger elementer med JavaScript. Kjør dem med de samme hodene som i drift, så brudd på
// Trusted Types eller CSP (f.eks. innerHTML eller en ny Worker-adresse) blir oppdaget her og ikke av besøkende.
test('søk og galleri virker under Trusted Types', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`JavaScript: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/cloudflareinsights|Failed to load resource|ERR_/i.test(m.text())) errors.push(m.text());
  });

  await page.goto('/innlegg/clug-roadie-mtb-sykkelstativ/', { waitUntil: 'networkidle' });
  await page.locator('.v-next').click();
  await expect(page.locator('.v-count')).toHaveText(/^2 \/ \d+$/);

  await page.keyboard.press('/');
  await page.locator('#search-panel input').fill('sykkel');
  await expect(page.locator('.search-panel-results mark').first()).toBeVisible();

  expect(errors, 'feil i konsollen').toEqual([]);
});

// Rask skriving rett etter at panelet åpnes, før Pagefind er lastet, skal likevel gi treff og ikke bli stående
// på «Søker …».
test('søkefeltet gir treff ved rask skriving før indeksen er lastet', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-search-open]').click();
  await page.locator('#search-panel input').pressSequentially('paraglid', { delay: 0 });
  await expect(page.locator('.search-panel-results a').first()).toBeVisible();
  await expect(page.locator('.search-panel-status')).not.toHaveText(/Søker/);
});

// Enter rett etter at søket er endret skal åpne et treff for den nye teksten, ikke det første treffet fra forrige søk
test('Enter åpner ikke et treff fra forrige søk', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-search-open]').click();
  const input = page.locator('#search-panel input');
  await input.fill('sykkel');
  await expect(page.locator('.search-panel-results a').first()).toHaveAttribute('href', /clug-roadie/);
  await input.fill('paraglid');
  await input.press('Enter');
  await page.waitForURL((url) => url.pathname !== '/');
  expect(new URL(page.url()).pathname).not.toMatch(/clug-roadie/);
});

// Språkvelgeren i menyen lenker til den samme siden på det andre språket, og <html lang> følger språket.
// Ukjente adresser under /en/ får den engelske 404-siden.
const translations = [
  { nb: '/', en: '/en/' },
  { nb: '/innlegg/clug-roadie-mtb-sykkelstativ/', en: '/en/posts/clug-roadie-mtb-sykkelstativ/' },
  { nb: '/omrade/luft/', en: '/en/area/air/' },
  { nb: '/personvern/', en: '/en/privacy/' },
  { nb: '/logo/', en: '/en/logo/' },
];

for (const pair of translations) {
  test(`språkvelger ${pair.nb} ⇄ ${pair.en}`, async ({ page }) => {
    await page.goto(pair.nb);
    await expect(page.locator('html')).toHaveAttribute('lang', 'nb');
    const toEnglish = page.locator('header a.lang-switch');
    await expect(toEnglish).toHaveAttribute('href', pair.en);
    await expect(toEnglish).toHaveAttribute('hreflang', 'en');
    await expect(toEnglish).toHaveAccessibleName('EN – English version');
    await expect(page.locator('link[rel="alternate"][hreflang="en"]:not([type])')).toHaveAttribute('href', `https://hofstad.net${pair.en}`);

    await toEnglish.click();
    await expect(page).toHaveURL(pair.en);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const toNorwegian = page.locator('header a.lang-switch');
    await expect(toNorwegian).toHaveAttribute('href', pair.nb);
    await expect(toNorwegian).toHaveAttribute('hreflang', 'nb');
    await expect(toNorwegian).toHaveAccessibleName('NO – Norsk versjon');
    await expect(page.locator('link[rel="alternate"][hreflang="nb"]:not([type])')).toHaveAttribute('href', `https://hofstad.net${pair.nb}`);
  });
}

test('ukjente adresser under /en/ får den engelske 404-siden', async ({ page }) => {
  const response = await page.goto('/en/does-not-exist/');
  expect(response?.status()).toBe(404);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toHaveText('Nothing here.');
});

// Pagefind lager én indeks per språk ut fra <html lang>. Engelsk søk skal gi engelske innlegg, og norsk søk norske.
test('søket finner innlegg på språket til siden', async ({ page }) => {
  await page.goto('/en/search/?q=bike');
  const english = page.locator('.search-results a');
  await expect(english.first()).toHaveAttribute('href', /^\/en\/posts\/clug-roadie-mtb-sykkelstativ\/$/);
  expect(await english.evaluateAll((links) => links.every((a) => a.getAttribute('href')?.startsWith('/en/posts/')))).toBe(true);

  await page.goto('/en/');
  await page.keyboard.press('/');
  await page.locator('#search-panel input').fill('wind');
  await expect(page.locator('.search-panel-results a').first()).toHaveAttribute('href', /^\/en\/posts\//);
  await expect(page.locator('.search-panel-status')).toHaveText(/results?\.$/);

  await page.goto('/sok/?q=sykkel');
  const norwegian = page.locator('.search-results a');
  await expect(norwegian.first()).toHaveAttribute('href', /^\/innlegg\/clug-roadie-mtb-sykkelstativ\/$/);
  expect(await norwegian.evaluateAll((links) => links.every((a) => a.getAttribute('href')?.startsWith('/innlegg/')))).toBe(true);
});

// Områder uten innlegg er ikke i menyen, så besøkende ikke ender på en tom side. Tallet i menyen er antall innlegg.
test('områdemenyen har bare områder med innlegg', async ({ page }) => {
  for (const path of ['/', '/en/', '/innlegg/']) {
    await page.goto(path);
    const counts = await page.locator('.areas em').allTextContents();
    expect(counts.length).toBeGreaterThan(0);
    expect(counts.map(Number).every((n) => n > 0)).toBe(true);
  }
});

// Et søk uten treff gir en vei videre, og den forsvinner når søket treffer
test('søk uten treff lenker til alle innlegg', async ({ page }) => {
  await page.goto('/sok/?q=xyzxyz');
  const more = page.locator('[data-search-more]');
  await expect(more.locator('a')).toHaveAttribute('href', '/innlegg/');
  await expect(more).toBeVisible();
  await page.locator('#search-input').fill('sykkel');
  await expect(page.locator('.search-results a').first()).toBeVisible();
  await expect(more).toBeHidden();
});

// Søkeknappen er en lenke med role="button" og skal åpnes med både Enter og Mellomrom, som en vanlig knapp
test('søkeknappen åpnes med Mellomrom og Enter', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('[data-search-open]');
  const panel = page.locator('#search-panel');
  await button.focus();
  await page.keyboard.press('Space');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
});

// /api/csp tar bare imot POST, svarer alltid 204 uten innhold, og tåler både Reporting API og report-uri
test('CSP-rapporter tas imot uten å svare med innhold', async ({ request }) => {
  const reporting = await request.post('/api/csp', {
    headers: { 'Content-Type': 'application/reports+json' },
    data: [{ type: 'csp-violation', body: { documentURL: 'https://hofstad.net/?q=hemmelig', effectiveDirective: 'script-src-elem', blockedURL: 'inline', disposition: 'enforce' } }],
  });
  expect(reporting.status()).toBe(204);
  expect(await reporting.text()).toBe('');

  const legacy = await request.post('/api/csp', {
    headers: { 'Content-Type': 'application/csp-report' },
    data: { 'csp-report': { 'document-uri': 'https://hofstad.net/', 'violated-directive': 'img-src', 'blocked-uri': 'https://eksempel.no/bilde.png' } },
  });
  expect(legacy.status()).toBe(204);

  const invalid = await request.post('/api/csp', { headers: { 'Content-Type': 'application/json' }, data: 'ikke json' });
  expect(invalid.status()).toBe(204);

  const get = await request.get('/api/csp');
  expect(get.status()).toBe(405);
});

// Sider uten eget bilde deles med standardbildet, med taglinjen på sidens språk
test('delingsbildet følger språket på siden', async ({ page }) => {
  await page.goto('/personvern/');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og-image-1200x630\.png$/);
  await page.goto('/en/privacy/');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og-image-en-1200x630\.png$/);
  const response = await page.request.get('/og-image-en-1200x630.png');
  expect(response.status()).toBe(200);
});

// Målene oppgis i sidehodet, så bildet må ha dem
test('innlegg har riktige opplysninger for deling', async ({ page }) => {
  await page.goto('/innlegg/clug-roadie-mtb-sykkelstativ/');
  const meta = (property: string) => page.locator(`meta[property="${property}"]`);
  await expect(meta('og:type')).toHaveAttribute('content', 'article');
  await expect(meta('article:published_time')).toHaveAttribute('content', /^2015-10-16T/);
  await expect(meta('og:image:alt')).toHaveAttribute('content', /.+/);
  const path = new URL((await meta('og:image').getAttribute('content'))!).pathname;
  const size = await page.evaluate(async (src) => {
    const image = await createImageBitmap(await (await fetch(src)).blob());
    return [image.width, image.height].map(String);
  }, path);
  await expect(meta('og:image:width')).toHaveAttribute('content', size[0]);
  await expect(meta('og:image:height')).toHaveAttribute('content', size[1]);
});

// Forhåndsbildet er det største elementet øverst i videoinnlegg og skal ikke vente på layouten
test('forhåndsbildet i videoinnlegg lastes med en gang', async ({ page }) => {
  await page.goto('/innlegg/deltaker-i-foto-video-konk/');
  await expect(page.locator('.video-play img')).toHaveAttribute('loading', 'eager');
});

// Mørk visning er standard, også når operativsystemet er satt til lys. Bare valget i bryteren gir lys visning,
// og det huskes til neste side.
test('mørk som standard, også med lys visning i systemet', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('[data-theme-toggle]').first()).toHaveAttribute('aria-checked', 'true');
});

test('bryteren gir lys visning, og valget huskes', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-theme-toggle]:visible').first().click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.goto('/en/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('valget deles med de andre sidene på domenet (hn_visning)', async ({ page, context }) => {
  await page.goto('/');
  await page.locator('[data-theme-toggle]:visible').first().click();
  const c = (await context.cookies()).find((x) => x.name === 'hn_visning');
  expect(c?.value).toBe('light');
  // Et valg på en annen side (Flylogg, Været, Status) går foran det som er lagret her
  await context.addCookies([{ name: 'hn_visning', value: 'dark', url: page.url() }]);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // «Som systemet» fra Flylogg
  await context.addCookies([{ name: 'hn_visning', value: 'auto', url: page.url() }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('personvernsiden handler bare om bloggen, og gamle lenker til app-avsnittene sendes videre', async ({ page }) => {
  for (const path of ['/personvern/', '/en/privacy/']) {
    await page.goto(path);
    const html = await page.locator('main').innerHTML();
    for (const word of ['Flylogg', 'Været', 'app.hofstad', 'flights.', 'wx.', 'Konto']) expect(html).not.toContain(word);
  }
  await page.route('https://app.hofstad.net/**', (r) => r.fulfill({ body: 'app' }));
  await page.goto('/personvern/#flylogg');
  await page.waitForURL('https://app.hofstad.net/personvern/#flylogg');
  await page.goto('/en/privacy/#felles');
  await page.waitForURL('https://app.hofstad.net/personvern/#felles');
});

test('flystatusen: et svar som er sjekket for lenge siden, vises som ukjent', async ({ page }) => {
  const checked = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  let age = 1;
  await page.route('**/api/status', (r) => r.fulfill({ json: { status: 'live', checked: checked(age) } }));
  await page.goto('/');
  const card = page.locator('[data-flight-status]');
  await expect(card).toHaveAttribute('data-flight-status', 'live');
  age = 60;
  await page.reload();
  await expect(card).toHaveAttribute('data-flight-status', 'unknown');
});

// --- Logosiden (/logo/): åpen for den som har adressen, men ikke i meny, nettstedskart eller søkemotorer

function consoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`JavaScript: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/cloudflareinsights|Failed to load resource|ERR_/i.test(m.text())) errors.push(m.text());
  });
  return errors;
}

test('logosiden er ikke i søkemotorer, nettstedskartet eller på forsiden', async ({ page }) => {
  for (const path of ['/logo/', '/en/logo/']) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    expect(sitemap).not.toContain(`${path}<`);
  }
  for (const path of ['/', '/en/', '/personvern/']) {
    await page.goto(path);
    await expect(page.locator('a[href*="/logo/"]')).toHaveCount(0);
  }
});

// Adressene til logofilene er faste, og andre sider peker på dem. Alle filene i mappen skal stå på siden, alle filene
// på siden skal finnes, og adressen som kopieres, skal være adressen til filen ved siden av.
test('alle logofilene står på logosiden og kan hentes', async ({ page }) => {
  const inRepo = readdirSync('public/assets/logo').map((name) => `/assets/logo/${name}`).sort();
  const files = new Set<string>();
  for (const path of ['/logo/', '/en/logo/']) {
    await page.goto(path);
    const links = await page.locator('main a[download]').evaluateAll((list) => [...new Set(list.map((a) => a.getAttribute('href')!))]);
    expect(links.filter((f) => f.startsWith('/assets/')).sort()).toEqual(inRepo);
    for (const link of links) files.add(link);

    const tiles = await page.locator('.file').evaluateAll((list) => list.map((file) => ({
      href: file.querySelector('a')!.getAttribute('href')!, copy: file.querySelector<HTMLElement>('[data-copy]')?.dataset.copy,
    })));
    // Filer på rot kan ikke settes inn på andre nettsteder, og har ingen knapp for å kopiere adressen
    for (const { href, copy } of tiles) expect(copy).toBe(href.startsWith('/assets/') ? `https://hofstad.net${href}` : undefined);
  }
  const missing: string[] = [];
  for (const file of files) {
    const response = await page.request.get(file);
    const type = response.headers()['content-type'] ?? '';
    if (response.status() !== 200 || !type.startsWith('image/')) missing.push(`${file}: ${response.status()} ${type}`);
  }
  expect(missing).toEqual([]);
});

test('prøvefeltet viser varianten som er valgt, og kopierer adressen til den', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(baseURL!).origin });
  const errors = consoleErrors(page);
  await page.goto('/logo/', { waitUntil: 'networkidle' });
  const box = page.locator('[data-try]');
  const image = box.locator('[data-try-image]');
  const svg = box.locator('[data-try-file="SVG"]');
  const png = box.locator('[data-try-file="PNG"]');
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  await expect(image).toHaveAttribute('src', '/assets/logo/logo-horisontal-mork.svg');

  // Alle valgene har en variant med en fil
  for (const variant of ['Horisontal', 'Emblem', 'Stablet', 'Ordmerke', 'Profilbilde', 'Mikroikon']) {
    for (const color of ['Mørk bakgrunn', 'Lys bakgrunn', 'Sort', 'Hvit']) {
      await box.getByRole('radio', { name: variant }).check();
      await box.getByRole('radio', { name: color }).check();
      await expect(image).toHaveAttribute('alt', `${variant}: ${color}`);
      await expect(svg).toHaveAttribute('href', (await image.getAttribute('src'))!);
    }
  }
  // Mikroikonet finnes bare som SVG, og bare profilbildet kan beskjæres
  await expect(png).toBeHidden();
  await expect(box.getByRole('checkbox', { name: 'Rund beskjæring' })).toBeHidden();

  await box.getByRole('radio', { name: 'Stablet' }).check();
  await box.getByRole('radio', { name: 'Sort' }).check();
  await expect(png).toHaveAttribute('href', '/assets/logo/logo-stablet-sort-800.png');
  await box.getByRole('button', { name: 'Kopier adresse' }).click();
  await expect(page.getByRole('status')).toHaveText('Kopiert: https://hofstad.net/assets/logo/logo-stablet-sort.svg');
  expect(await clipboard()).toBe('https://hofstad.net/assets/logo/logo-stablet-sort.svg');

  // Bredden følger glideren, også fra tastaturet, og logoen holder seg innenfor feltet
  const range = box.getByRole('slider', { name: 'Bredde' });
  await range.focus();
  await page.keyboard.press('Home');
  await expect(box.locator('[data-try-width-text]')).toHaveText('16 px');
  expect((await image.boundingBox())!.width).toBe(16);
  await page.keyboard.press('End');
  const [logo, stage] = [(await image.boundingBox())!, (await box.locator('[data-try-stage]').boundingBox())!];
  expect(logo.height).toBeLessThan(stage.height);
  expect(logo.width).toBeLessThan(stage.width);

  // Knappene på flisene og fargene
  await page.getByRole('button', { name: 'Kopier adresse – Emblem: Rundt, PNG' }).click();
  expect(await clipboard()).toBe('https://hofstad.net/assets/logo/emblem-rund-1024.png');
  await page.getByRole('button', { name: 'Kopier #C8F238, Lime' }).click();
  expect(await clipboard()).toBe('#C8F238');

  expect(errors, 'feil i konsollen').toEqual([]);
});

// Flisene og prøvefeltet klipper det som stikker ut, så siden ruller ikke vannrett når noe er for bredt
test('ingenting på logosiden blir klippet på smale skjermer', async ({ page }) => {
  for (const path of ['/logo/', '/en/logo/']) {
    await page.goto(path);
    for (const width of [320, 360, 390, 620, 621, 900, 901, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const clipped = await page.locator('main').evaluate((main) => {
        const found: string[] = [];
        for (const box of main.querySelectorAll('.logo-tile, .preview, .try, .stage, .compare')) {
          const outer = box.getBoundingClientRect();
          for (const el of box.querySelectorAll('a, button, img, label, h3, code')) {
            const r = el.getBoundingClientRect();
            if (r.width === 0) continue;
            if (r.left < outer.left - 1 || r.right > outer.right + 1 || r.top < outer.top - 1 || r.bottom > outer.bottom + 1) {
              found.push(`${box.className}: ${el.getAttribute('aria-label') ?? el.getAttribute('src') ?? el.textContent!.trim()}`);
            }
          }
        }
        return found;
      });
      expect(clipped, `${path} på ${width} px`).toEqual([]);
    }
  }
});

test('logosiden kan brukes uten JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/logo/');
  await expect(page.locator('[data-try-image]')).toBeVisible();
  await expect(page.locator('[data-copy]:visible')).toHaveCount(0);
  await expect(page.locator('[data-try-choices]')).toHaveAttribute('inert', '');
  // Playwright søker ikke etter tekst i <noscript>, så avsnittet finnes med CSS
  await expect(page.locator('main noscript p')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'SVG – last ned Horisontal: På lys bakgrunn' }).click();
  expect((await download).suggestedFilename()).toBe('logo-horisontal-lys.svg');
  await context.close();
});
