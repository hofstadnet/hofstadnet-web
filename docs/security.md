# Sikkerhet

Prinsippene er ingen implisitt tillit, minst mulig tilgang og alt som kode. Rapportering av sårbarheter er
beskrevet i [SECURITY.md](../SECURITY.md).

## Angrepsflate

- Ingen server, database, innlogging eller adminpanel. Siden er statiske filer hos Cloudflare.
- Én Worker med to adresser: `GET /api/status` og `POST /api/csp`. Ingen parametere, ingen hemmeligheter, og
  adressen Workeren henter fra er fast i koden.
- Ingen skjemaer som sender data utenfor siden. Søket skjer i nettleseren.

## Nettleseren

Hodene ligger i `public/_headers` og følger med hver publisering. Workeren setter egne hoder på sine svar.

- **Content-Security-Policy** uten innebygd kode. Alt lastes fra siden selv, med disse unntakene:
  - videorammer fra `www.youtube-nocookie.com` og `player.vimeo.com`, først når den besøkende trykker på spill av
  - skriptet til Cloudflare Web Analytics fra `static.cloudflareinsights.com`, som sender måletall til
    `cloudflareinsights.com`

  `'wasm-unsafe-eval'` trengs fordi søket kjører WebAssembly fra siden selv. `form-action 'self'` trengs fordi
  søkefeltet på 404-siden sender til `/sok/`. `scripts/check-csp.mjs` stopper bygget hvis HTML-en får innebygd kode.
- **Trusted Types** er påkrevd: skript kan ikke sette inn HTML som tekst (`innerHTML` o.l.) eller sette
  skriptadresser fra tekst. Eneste policy er «default» i `src/scripts/search-engine.js`, og den slipper bare gjennom
  `/pagefind/pagefind-worker.js`.
- **HSTS** i to år med `includeSubDomains` og `preload`, `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy` og `Cross-Origin-Opener-Policy`.
- **HSTS preload:** hofstad.net er meldt inn på preload-listen i nettleserne (hstspreload.org). Nettleserne bruker da
  alltid HTTPS for domenet og alle underdomener, også ved første besøk. Alle nye underdomener må derfor ha HTTPS fra
  start, og `includeSubDomains` og `preload` må bli stående i `public/_headers`. Å komme ut av listen tar måneder.
- **Cross-Origin-Resource-Policy: same-origin**, unntatt `/_astro/*` og `/assets/*` (`cross-origin`), så bilder og
  logoer vises i RSS-lesere og ved deling.
- Ingen informasjonskapsler. Valget av lys eller mørk visning lagres bare i nettleseren.

### Rapporter om brudd

CSP-en har `report-uri /api/csp` og `report-to csp` (`Reporting-Endpoints`), så nettlesere melder fra når noe blir
stoppet. `worker/csp-report.js` logger side, direktiv, blokkert opphav og kildefil i Workers Logs med
`console.warn`. Bruddene gir ikke varsel, se [Logger](#logger).

Alle kan sende til adressen, så bare kjente verdier logges: direktiver og nøkkelord fra en fast liste, stier bare for
siden selv og bare med vanlige tegn, og bare opphavet for andre nettsteder. Resten blir `other`. Like brudd i samme
forespørsel logges én gang.

Det lagres ikke IP, nettleserinfo, spørrestrenger, fragmenter eller kodeutdrag (`sample`). Rapporter fra
nettleserutvidelser og andre nettsteder ignoreres. Maks 16 kB og 10 rapporter per forespørsel, og svaret er alltid
204 uten innhold. Grensen på 16 kB gjelder det som faktisk leses (`worker/body.js`), så den virker også når
`Content-Length` mangler eller er feil.

## Logger

Workers Logs inneholder bare linjene Workeren skriver selv, og ingen personopplysninger:

| Linje | Eksempel |
|---|---|
| Én linje per kall til `/api/` (`console.log`) | `api path=/api/status status=200 result=not-live cache=hit`, `api path=/api/csp status=204 reports=1` |
| Overvåkingen hvert 5. minutt (`console.log`, eller `console.error` ved feil) | `monitor result=ok`, `monitor check=forside result=status-503 dag=25desember26` |
| Brudd på CSP og Trusted Types (`console.warn`) | Se [Rapporter om brudd](#rapporter-om-brudd) |
| Ukjent svar fra LiveTrack24 (`console.warn`) | `LiveTrack24: unknown-format (5120 tegn)`, `LiveTrack24: http-error 503`, `LiveTrack24: no-response TimeoutError`. Fast årsakskode og lengde, aldri innholdet i svaret |

- Linjen per kall har bare faste verdier fra koden: adressen, statuskoden, resultatet, mellomlageret og antall
  rapporter. Ukjente adresser under `/api/` logges som `path=other`. Aldri IP, nettleserinfo, spørrestrenger eller
  innhold fra forespørselen.
- Cloudflares egen logg per kall (`invocation_logs`) er slått av i `wrangler.jsonc`, fordi den tar med IP-adresse,
  nettleserinfo og hele adressen.
- Sporing (`traces`) er slått av, fordi Cloudflare tar med nettleserinfo (`user_agent.original`), hele adressen med
  spørrestreng (`url.full`) og hoder som `accept-language` i sporene.
- **Issues** (feilgrupperingen i Workers Observability) lagrer nettleserinfo (`user-agent`) og land (`cf-ipcountry`) for
  kall fra besøkende som ender med `console.error`, en feil i koden eller en 5xx-kode. Kall til `/api/` gjør derfor ingen
  av delene: uventede feil fanges, og svaret er «unknown» eller 204. Bare overvåkingen bruker `console.error`, og den
  kjører uten noen besøkende. To unntak styrer Cloudflare selv: et kall som stoppes, for eksempel ved for høyt
  minnebruk, og kall som ligner leting etter svakheter («Potential vulnerability scan»). Detaljene slettes etter 7 dager.
- Loggene lagres hos Cloudflare i inntil 7 dager (gratisplanen).

## Cloudflare-sonen

Oppsettet er kode i `infra/` og endres bare via pull request. Se [infra/README.md](../infra/README.md).

- **DNSSEC** med DS-posten hos registraren. TLS 1.2 som minimum, TLS 1.3, «Always Use HTTPS». Får sonen en opprinnelse
  bak Cloudflare, må den ha et gyldig sertifikat («Full (strict)»). I dag svarer Workeren uten noen opprinnelse.
- **CAA:** `infra/` legger inn `letsencrypt.org`, `pki.goog` og `ssl.com`. Cloudflare legger i tillegg automatisk til
  `comodoca.com` og `digicert.com` når sonen har egne CAA-poster, så Universal SSL kan bytte utsteder. Andre utstedere
  kan ikke lage sertifikater for domenet. Det er ingen `iodef`-adresse: få utstedere sender slike rapporter, og
  sertifikatsjekken i hofstadnet/operations dekker behovet.
- **Nye sertifikater:** sertifikatsjekken i [hofstadnet/operations](https://github.com/hofstadnet/operations) leser
  Certificate Transparency-loggene hver dag og lager en issue for sertifikater fra ukjente utstedere eller for ukjente
  navn. Den erstatter CT-varslingen i Cloudflare. Eieren kan slå av CT-varslingen når sjekken kjører.
- **E-post:** domenet tar bare imot (Email Routing). SPF, DKIM og DMARC med `p=reject` og streng samsvar, så e-post
  som utgir seg for å komme fra `@hofstad.net`, avvises. `www` har «null MX». SPF slutter med `~all`, som er
  Cloudflares verdi for Email Routing. DMARC gjør at forfalsket e-post likevel avvises.
- **GitHub Pages:** domenet er verifisert for organisasjonen hofstadnet, så ingen andre kan ta i bruk
  `status.hofstad.net` eller andre underdomener på GitHub Pages.
- **Google Search Console:** eierskapet er bekreftet med en TXT-post (`google-site-verification`) i `infra/`. Den må
  bli liggende, ellers mister eieren tilgangen i Search Console.
- **WAF:** Cloudflares gratis regelsett og én egen regel som blokkerer `.php`, `/wp-admin`, `/wp-includes`,
  `/wp-json`, `/.env` og `/.git`.
- **Forhåndsvisninger** av pull requests ligger på `workers.dev`, utenfor WAF og rate limiting. De viser bare statiske
  filer: Workeren svarer 404 på `/api/` uten å logge, så ingen kan fylle loggen eller sende trafikk til LiveTrack24 den
  veien. De er åpne for alle, som repoet, og Cloudflare ber søkemotorer om ikke å indeksere dem.
- **Rate limiting:** over 20 kall på 10 sekunder fra samme IP til `/api/status`, `/api/csp`, `/api/mcp` og `/api/v1/`
  blokkeres i 10 sekunder. Kartflisene i Været (`/api/v1/basemap/`, `/api/v1/overlay/`) telles ikke
  ([infra/README.md](../infra/README.md)).
- **Roboter:** KI-roboter som henter innhold til trening blokkeres. Bot Fight Mode er av, fordi den legger inn et
  innebygd skript som CSP-en stopper, og fordi den kan stoppe RSS-lesere.
- **DDoS-vern** er inkludert i gratisplanen.

## Tilganger og nøkler

Ingen nøkler ligger i repoet. Tokens som brukes av GitHub Actions, ligger som secrets i tre GitHub-miljøer som bare
`main` kan bruke: lesetokenene i `tofu-plan`, og tokenene som kan endre sonen og skrive state, i `cloudflare`, som
krever godkjenning. Repoet har ingen secrets.

| Nøkkel | Type | Tilgang | Brukes av |
|---|---|---|---|
| `hofstadnet-tofu-read` (`CLOUDFLARE_API_TOKEN_READ`, miljøet `tofu-plan`) | Cloudflare-kontotoken | hofstad.net: DNS, Zone Settings, Zone WAF, Bot Management, Dynamic URL Redirects og Zone (Read). Kontoen: Notifications (Read). | `plan` og `drift` i `infra.yml`, tokenutløp i `token-expiry.yml` |
| `hofstadnet-tofu` (`CLOUDFLARE_API_TOKEN`, miljøet `cloudflare`) | Cloudflare-kontotoken | hofstad.net: DNS, Zone Settings, Zone WAF, Bot Management og Dynamic URL Redirects (Edit), Zone (Read). Kontoen: Notifications (Edit). | `apply` i `infra.yml` |
| `hofstadnet-tofu-state-read` (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, miljøet `tofu-plan`) | R2-kontotoken | Object Read på bøtta `hofstadnet-tofu` | `plan` og `drift`: leser state |
| `hofstadnet-tofu-state` (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, miljøet `cloudflare`) | R2-kontotoken | Object Read & Write på bøtta `hofstadnet-tofu` | `apply`: skriver og låser state |
| `TOFU_STATE_PASSPHRASE` (`tofu-plan` og `cloudflare`) | Passfrase | Krypterer og dekrypterer state og den lagrede planen | OpenTofu, både plan og apply |
| `ALERT_EMAIL` (`tofu-plan` og `cloudflare`) | E-postadresse | Mottaker av varsler fra Cloudflare. Ligger som secret så den ikke står i det offentlige repoet, og er merket `sensitive` så den ikke vises i planer. | OpenTofu |
| `hofstadnet-web-builds` | Cloudflare-brukertoken, styrt av Workers Builds | Kontoen: Workers Scripts (Edit), Account Settings (Read). hofstad.net: Workers Routes (Edit). Bruker: Memberships og User Details (Read). | Publisering fra `main` og forhåndsvisninger |

- Tokenene for OpenTofu har samme utløpsdato. `token-expiry.yml` sjekker lesetokenet og oppretter en issue 30 dager
  før. Skrivetokenet sjekkes ikke av en planlagt jobb, fordi jobber i miljøet `cloudflare` venter på godkjenning.
- Pull requests får ingen nøkler: de kjører bare `check`. Planen kan bare lese Cloudflare og state. Bare `apply` i
  miljøet `cloudflare` kan endre sonen og skrive state.
- En endret arbeidsflyt i en branch kan ikke hente nøklene, fordi miljøene bare tillater `main`, og `main`
  krever pull request med grønne sjekker.
- Byggetokenet er et brukertoken fordi Workers Builds ennå ikke støtter kontotokens. Det har ingen utløpsdato, fordi
  publiseringen ellers ville stoppet.
- Apply i OpenTofu kjører i miljøet `cloudflare`, som krever godkjenning og bare tillater `main`.
- Bare `TOFU_STATE_PASSPHRASE` lagres utenfor GitHub (i passordbehandleren), fordi state ikke kan dekrypteres uten
  den. Tokenene lagres ikke andre steder: trengs en verdi på nytt, rulles tokenet
  ([operations.md](operations.md#fornye-tokenene)).
- Kontoene hos GitHub og Cloudflare skal ha passnøkkel eller sikkerhetsnøkkel som tofaktor, med
  gjenopprettingskoder lagret utenfor begge tjenestene.

## Forsyningskjede og endringer

- `main` er sannheten: det som ligger der, er i drift. Tilbakerulling er `git revert`.
- Regelsettet på `main` krever pull request og grønne sjekker (`build`, `accessibility`, `lighthouse`,
  `dependency-review`, `workflow-security`), stopper ved CodeQL-funn med høy alvorlighet, og blokkerer force-push
  og sletting.
- Actions er låst til commit-SHA. npm-pakker installeres fra låsefil uten installasjonsskript, både i
  arbeidsflytene (`npm ci --ignore-scripts`) og i Workers Builds og lokalt (`ignore-scripts` i `.npmrc`), og
  `npm audit signatures` stopper bygget hvis en pakke mangler gyldig signatur fra registeret. Svarer registeret med
  feil, prøves det tre ganger før bygget stopper.
- `overrides` i `package.json` løfter underavhengigheter der pakken som bruker dem, selv krever en eldre versjon:
  `css-select` og `css-what` i `svgo` (via `astro`), og `ws` i `miniflare` (via `wrangler`). De står som minsteversjon
  (`^`), så låsefilen kan løftes videre uten at de endres. En overstyring fjernes når pakken selv krever minst den
  versjonen.
- Dependabot foreslår nye versjoner én gang i måneden, tidligst 7 dager etter utgivelse, og 30 dager for
  major-versjoner av npm-pakker.
  Patch og minor for npm og Actions merges automatisk når alle sjekker er grønne, etter kriteriene i
  [hofstadnet/guidelines](https://github.com/hofstadnet/guidelines/blob/main/github-security.md#automatisk-merge).
  `wrangler` er med, fordi bygget pakker Workeren med den uten å publisere. OpenTofu-provideren (endrer Cloudflare)
  og major-versjoner merges manuelt.
- `npm install` velger bare versjoner som har vært ute i minst 7 dager, også for underavhengigheter
  (`min-release-age` i `.npmrc`). Sikkerhetsoppdateringer fra Dependabot venter ikke, og `npm ci` installerer låsefilen
  som den er. Haster en sikkerhetsrettelse som legges inn for hånd, unntas bare den pakken, med
  `--min-release-age-exclude=<pakke>`. Grensen krever npm 11.10 eller nyere, og unntaket npm 11.17.
- Arbeidsflyter har bare lesetilgang som utgangspunkt og `persist-credentials: false`. Jobber som trenger mer, ber om
  det selv.
- Ingen arbeidsflyt bruker `pull_request_target`, som GitHub blokkerer i offentlige repoer. Automatisk merge av
  Dependabot kjører på `pull_request` ([0008](decisions/0008-no-pull-request-target.md)).
- Secret scanning med push protection, Dependabot-varsler og sikkerhetsoppdateringer er slått på.
- `.gitleaks.toml` unntar tokenet til Cloudflare Web Analytics, som er offentlig og står i HTML-en, så en kjøring
  av gitleaks på repoet ikke gir falske treff.
- CodeQL kjører på pull requests, på `main` og hver uke. OpenSSF Scorecard kjører hver uke.
- `/.well-known/security.txt` peker til [SECURITY.md](../SECURITY.md). Bygget stopper når den har under 30 dager igjen.
