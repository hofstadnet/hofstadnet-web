# Drift

Publisering, automatiske kontroller, overvåking og fremgangsmåter for vanlige oppgaver.

## Publisering

- **Siden:** Cloudflare Workers Builds bygger med `npm run build` og publiserer med `npx wrangler deploy` hver gang
  `main` endres. Pull requests får en egen forhåndsvisning på
  `workers.dev`, med lenken i en kommentar på pull requesten. Der viser flystatusen den nøytrale teksten, fordi `/api/`
  ikke svarer. Oppsettet ligger i `wrangler.jsonc`.
- **Cloudflare-sonen:** `infra.yml` kjører OpenTofu. Pull requests får formatering og validering. Etter merge
  vises planen i kjøringen, og apply krever godkjenning i miljøet `cloudflare`. Se [infra/README.md](../infra/README.md).
- **Statussiden:** [status.hofstad.net](https://status.hofstad.net) er Workeren `hofstadnet-status` i repoet
  [hofstadnet/status](https://github.com/hofstadnet/status), med adressen som custom domain (Cloudflare lager
  DNS-posten, så den står ikke i `infra/`). Upptime i samme repo er reserve på GitHub Pages
  (https://hofstadnet.github.io/status/).

## Arbeidsflyter

| Arbeidsflyt | Når | Hva |
|---|---|---|
| `ci.yml` (Bygg) | PR og `main` | `npm audit signatures`, enhetstester, bygg med typesjekk, ingen innebygd kode, gyldig `security.txt`, kontroll av dokumentasjonen |
| `security.yml` | PR | `dependency-review` og `workflow-security` (zizmor) |
| `code-scanning.yml` | PR, `main`, mandager | CodeQL for JavaScript, TypeScript og arbeidsflyter |
| `scorecard.yml` | Mandager | OpenSSF Scorecard |
| `quality.yml` | PR | Lighthouse med poenggrenser og ytelsesbudsjett, Playwright med tilgjengelighet og skjermbilder |
| `link-check.yml` | PR og mandager | lychee: interne lenker på PR, også eksterne lenker på mandager |
| `health.yml` | Hver time | Sikkerhetshoder på `/` og `/en/`, sertifikatets utløp, videresending fra www, og at `/api/status` gir en kjent status med ferskt tidspunkt. Åpner og lukker en issue. |
| `production.yml` | Mandager | Lighthouse og tilgjengelighetstestene mot https://hofstad.net |
| `infra.yml` | Endringer i `infra/`, mandager | OpenTofu: sjekk, plan, apply (med godkjenning) og ukentlig avvikssjekk |
| `token-expiry.yml` | Mandager | Varsler når lesetokenet til OpenTofu har under 30 dager igjen. Skrivetokenet har samme utløpsdato. |
| `dependabot-automerge.yml` | Dependabot-PR | Automatisk merge av patch og minor for npm og Actions, også `wrangler` (bygget pakker Workeren med den). OpenTofu-provideren og major merges manuelt. |

Påkrevde sjekker før merge til `main`: `build`, `accessibility`, `lighthouse`, `dependency-review`, `workflow-security`
og CodeQL. Dermed må også Kvalitet være grønn før en Dependabot-oppdatering merges automatisk.

### Grenser i kvalitetssjekkene

- **Lighthouse** (`lighthouserc.json`, `lighthouserc.production.json`): tilgjengelighet og SEO minst 95 stopper.
  I pull requests stopper også beste praksis under 95, og ytelse under 90 gir advarsel. Der blokkeres Cloudflare Web
  Analytics, som ikke kan sende fra `localhost`, og `/api/status`, som bare finnes i Workeren, så målingen gjelder
  siden selv. Den ukentlige målingen i drift tar med begge, og der gir ytelse og beste praksis under 90 advarsel.
  Ytelsesbudsjett per side: JavaScript 40 kB, CSS 25 kB, skrift 60 kB, bilder 400 kB, totalt 600 kB og maks 5
  forespørsler til tredjeparter.
- **Tilgjengelighet** (`tests/accessibility.spec.ts`): axe mot WCAG 2.2 AA på alle sider i nettstedskartet og på
  logosiden, på norsk og engelsk, i mørk og lys visning, på 320 og 1280 px. Stopper også ved horisontal rulling,
  CSP-brudd og JavaScript-feil. Hovedsidene sjekkes for horisontal rulling på bredder fra 320 til 1024 px. Egne tester
  søker på begge språk, sjekker språkvelgeren og `<html lang>`, blar i galleriet, sjekker at mørk visning er standard
  også når systemet er lyst, henter alle logofilene, prøver logosiden med og uten JavaScript, og sender rapporter til
  `/api/csp`.
- **Skjermbilder** (`tests/visual.spec.ts`): forside, innlegg og «I lufta» i mørk og lys visning på pc og mobil,
  den engelske forsiden i mørk visning på pc, og søkepanelet. Flystatusen er dekket til. Maks 1 % avvik.
  Testene lager et eget bygg med innleggene til og med datoen i `playwright.config.ts`, så et nytt innlegg ikke krever nye
  skjermbilder.

## Overvåking og varsler

| Hva | Hvor | Varsel |
|---|---|---|
| Forsidene med sikkerhetshoder, søket, RSS, videresending fra www og `/api/status` | Workeren (`worker/monitor.js`), hvert 5. minutt | E-post fra Cloudflare |
| Oppetid for forsiden, `/api/status`, søket og RSS (de norske adressene) | status.hofstad.net, satt til hvert 5. minutt | Issue i `hofstadnet/status` |
| Sikkerhetshoder, sertifikat, videresending fra www og `/api/status` | `health.yml`, satt til hver time | Issue (etikett «bug»), lukkes når alt er i orden |
| Besøk og Core Web Vitals | Cloudflare Web Analytics | — |
| Logger og feil i Workeren (én linje per kall, uten IP) | Workers & Pages → hofstadnet-web → Observability | E-post ved ny feiltype |
| Brudd på CSP og Trusted Types hos besøkende | Workers Logs (`type: csp-violation`) | — |
| DDoS-angrep mot sonen | Cloudflare Notifications | E-post |
| Nye sertifikater for hofstad.net | Sertifikatsjekken i hofstadnet/operations, daglig | Issue i `hofstadnet/operations` |
| Avvik mellom Cloudflare og `infra/` | `infra.yml`, mandager | Issue |
| Tokenutløp | `token-expiry.yml`, mandager | Issue |
| Ytelse og tilgjengelighet i drift | `production.yml`, mandager | Feilet kjøring |
| Døde eksterne lenker | `link-check.yml`, mandager | Feilet kjøring |
| Innstillinger i GitHub (regelsett, tilganger, miljøer, sikkerhet) | Revisjonen i hofstadnet/operations, mandager | Issue i `hofstadnet/operations` |
| Utløp av domenet, tokens og nøkler | Varsler om utløp i hofstadnet/operations | Issue i `hofstadnet/operations` |

GitHub kjører planlagte arbeidsflyter når det er ledig kapasitet, og hopper over kjøringer. Oppetidssjekken og
helsesjekken går i praksis med flere timers mellomrom, oftest tre til åtte, og oppetiden på statussiden bygger på få
målinger. Workeren sjekker derfor siden selv hvert 5. minutt
([beslutning 0010](decisions/0010-monitoring-from-cloudflare.md)). Sjekkene fra GitHub dekker det den ikke ser:
sertifikatet, og at hele Cloudflare eller Workeren er nede. De kan kjøres for hånd (Run workflow) for svar med en gang.

Varsler fra Cloudflare går til adressen i secreten `ALERT_EMAIL`. Adressen står ikke i repoet.

Kontrollene som gjelder flere repoer, ligger i [hofstadnet/operations](https://github.com/hofstadnet/operations), ikke
her. Sertifikatsjekken der erstatter CT-varslingen (Certificate Transparency) i Cloudflare. Eieren kan slå av
CT-varslingen under Notifications i Cloudflare når sertifikatsjekken kjører. Varselet ligger ikke i `infra/`.

## Fremgangsmåter

### Endre utseendet

Når en endring skal endre skjermbildene:

1. Kjør Actions → Kvalitet → Run workflow på grenen med «update_screenshots».
2. Last ned artefakten «screenshots» og se gjennom bildene.
3. Legg dem i `tests/screenshots/` i samme PR.

### Endre eller legge til en logofil

Andre sider peker på filene i `public/assets/logo/`, så en fil får aldri nytt navn og fjernes ikke
([beslutning 0016](decisions/0016-logo-page.md)).

- **Ny utgave av en logo:** legg den nye filen over den gamle, med samme navn og samme mål.
- **Ny variant:** legg filen i mappen, før den opp i `src/lib/logos.ts`, og gi varianten et navn på begge språk i
  «logo» i `src/i18n/nb.ts` og `src/i18n/en.ts`. Testene stopper hvis en fil i mappen ikke står på siden.

Filene skal være uten metadata og uten intern tekst i `<title>` og `<desc>`, fordi repoet er offentlig.

### Endre Cloudflare-oppsettet

Endre `infra/hofstad.net/terraform.tfvars` (eller modulen) i en PR, merge når `check` er grønn, les
planen i kjøringen på `main`, og godkjenn apply. Er planen ikke som ventet, avvis apply og rett i en ny PR. Endringer
gjort direkte i dashbordet blir rapportert av avvikssjekken og overskrevet ved neste apply.

### Når helsesjekken lager en issue

Issuen lister det som er galt. Den oppdateres når listen endrer seg, og lukkes av seg selv når alt er i orden igjen.

- **Hoder mangler:** sjekk `public/_headers` og siste publisering i Workers & Pages → hofstadnet-web → Deployments.
  Rull tilbake ved behov (se [Rulle tilbake](#rulle-tilbake)).
- **`/api/status` svarer feil:** se loggene i Workers & Pages → hofstadnet-web → Observability.
- **`/api/status` gir «unknown»:** siden viser en nøytral tekst, men LiveTrack24 har svart feil i over to minutter.
  Loggene viser årsaken: `http-error` og `no-response` går som regel over av seg selv; `unknown-format` eller
  `user-missing` betyr at LiveTrack24 har endret siden. Åpne adressen i `SOURCE` i `src/lib/livetrack-status.js`, og
  rett `parseStatus`.
- **www videresender ikke:** sjekk videresendingsregelen i `infra/` og kjør Infrastruktur → Run workflow.
- **Sertifikatet utløper snart:** Cloudflare fornyer Universal SSL selv. Sjekk SSL/TLS → Edge Certificates, og at
  CAA-postene i `infra/` tillater utstederne (se [security.md](security.md#cloudflare-sonen)).

### Når overvåkingen varsler

E-posten fra Cloudflare har emnet «[Alert] Workers real-time issue detected» og overskriften «Issue detected in
hofstadnet-web». Den sier ikke hva som feilet. Trykk «Review the issue» for å se linjen, for eksempel
`monitor check=forside result=status-503 dag=25desember26`. Den betyr at sjekken har feilet to ganger med 70 sekunder
mellom. Det kommer én e-post per feil per dag (UTC), også når feilen varer i flere dager.

1. Åpne siden selv, og kjør «Helsesjekk» for hånd for flere detaljer.
2. `check` sier hva som feilet, og `result` hvorfor: en statuskode, `mangler-<hode>`, `tidsavbrudd`, `ingen-kontakt`, eller
   for `/api/status` `unknown` (LiveTrack24 svarer ikke), `ugyldig-svar` og `gammelt-svar`.
3. Kom feilen med en publisering, [rull tilbake](#rulle-tilbake).
4. Merk gjerne issuen som **Resolved** når feilen er rettet: Workers & Pages → hofstadnet-web → Observability → Issues.
   Det holder listen ryddig, men har ikke noe å si for varslene.

### Når avvikssjekken lager en issue

Les planen i kjøringen som issuen lenker til. Skal endringen beholdes, legges den inn i `infra/`. Skal den bort, kjøres
Infrastruktur → Run workflow på `main`, og apply godkjennes.

### Fornye tokenene

1. Rull eller lag `hofstadnet-tofu-read` og `hofstadnet-tofu` på nytt under Manage Account → Account API Tokens, med
   tilgangene i [security.md](security.md#tilganger-og-nøkler) og samme utløpsdato. Legg verdiene inn med
   `gh secret set CLOUDFLARE_API_TOKEN_READ --env tofu-plan` og `gh secret set CLOUDFLARE_API_TOKEN --env cloudflare`.
2. Gjør det samme for R2-tokenene (R2 → Manage API tokens): `hofstadnet-tofu-state-read` med `gh secret set
   R2_ACCESS_KEY_ID --env tofu-plan` og `gh secret set R2_SECRET_ACCESS_KEY --env tofu-plan`, og
   `hofstadnet-tofu-state` med de samme kommandoene og `--env cloudflare`.
3. Kjør Infrastruktur → Run workflow. Planen skal vise «No changes».

### Se etter brudd på CSP

Bruddene gir ikke varsel (se [security.md](security.md#logger)). Se etter dem når utseende, skript eller hoder er endret.

Søk etter `csp-violation` i Workers Logs. `directive` viser hvilken regel som slo inn, og `source` og `line` hvor.
`blocked: trusted-types-sink` betyr at et skript har prøvd å sette inn HTML som tekst.

### Rulle tilbake

- **Siden:** `git revert` av endringen i en PR, eller tilbakerulling til en tidligere versjon i Workers & Pages →
  hofstadnet-web → Deployments ved hastverk.
- **Cloudflare-sonen:** `git revert` av endringen i `infra/`, og godkjenn apply.

### Utsatt til provideren støtter det

Worker-varselet «hofstadnet-web: ny feil i Workeren» (`workers_observability_real_time_issue`) ligger i Cloudflare,
men ikke i `infra/`, fordi Cloudflare-provideren ennå ikke godtar den varseltypen. Varselet sender ingenting uten
regelen som starter det (se [infra/README.md](../infra/README.md#utenfor-koden)). Dependabot foreslår nye versjoner
av provideren. Når typen støttes, legges varselet inn i `terraform.tfvars` og importeres.
