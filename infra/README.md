# Infrastruktur (OpenTofu)

Cloudflare-oppsettet for hofstad.net som kode: DNS, CAA, DNSSEC, soneinnstillinger, WAF-regel, rate limiting,
videresending fra www, vern mot KI-roboter og varsler. Workeren, sikkerhetshodene og videresendingene på selve
siden ligger i `wrangler.jsonc` og `public/`.

```
infra/
  modules/cloudflare-zone/   gjenbrukbar modul, alt kommer inn som variabler
  hofstad.net/               oppsettet for denne sonen
    terraform.tfvars         verdiene (ingen hemmeligheter)
    versions.tf              provider, backend (R2) og kryptering
    main.tf                  kaller modulen
    variables.tf             variablene modulen trenger
    .terraform.lock.hcl      sjekksummer for provideren
```

## Valg

- **OpenTofu, ikke Terraform.** Åpen lisens (MPL-2.0, Linux Foundation) og innebygd kryptering av state. Språket og
  Cloudflare-provideren er de samme som for Terraform.
- **Modul og tfvars.** Alt som er spesielt for hofstad.net, står i `terraform.tfvars`. Et annet domene får en egen mappe
  ved siden av `hofstad.net/` og bruker samme modul.
- **State i R2, kryptert.** State er OpenTofus oversikt over hvilke ressurser koden eier. Den ligger i R2-bøtta
  `hofstadnet-tofu` (`hofstad.net/terraform.tfstate`), låses under kjøring (`use_lockfile`) og krypteres med
  AES-GCM før opplasting. Den legges aldri i git.
- **Låste versjoner.** OpenTofu-versjonen er låst i `.github/workflows/infra.yml`, provideren i `versions.tf` og
  sjekksummene i `.terraform.lock.hcl`. Dependabot foreslår nye versjoner av provideren.
- **Ingen hemmeligheter eller e-postadresser i repoet.** API-tokenene, R2-nøklene, passfrasen og adressen for
  varsler ligger som secrets i GitHub-miljøene `tofu-plan` og `cloudflare`, ikke på repoet.
- **Lesing og skriving er skilt.** `plan` og `drift` kjører i miljøet `tofu-plan`, med et Cloudflare-token og et
  R2-token som bare kan lese. `apply` kjører i miljøet `cloudflare`, som krever godkjenning, med tokenene som kan
  endre sonen og skrive state. Begge miljøene tillater bare `main`, så ingen branch eller pull request får nøklene,
  passfrasen eller `ALERT_EMAIL`. Prisen er at planen ikke vises på pull requests, bare i kjøringen etter merge,
  før apply godkjennes.
- **Én rate limiting-regel for hele sonen.** Gratisplanen gir én regel, bare feltet Path, telling per IP og 10 sekunder.
  Regelen dekker derfor både `/api/status` og `/api/csp` her og det åpne API-et til flyloggen på
  `flights.hofstad.net` (`/api/mcp` og alt under `/api/v1/`, se hofstadnet/flights), med felles teller. Stier med
  variabel del står i `path_prefixes`. Regelen treffer også API-et til Været på `wx.hofstad.net`, som ligger under
  `/api/v1/`. Kartflisene der (`/api/v1/basemap/` og `/api/v1/overlay/`) står i `exclude_path_prefixes` og telles
  ikke: ett kart henter 20–60 fliser på en gang, og med dem i telleren ble kartet tomt og resten av siden stoppet i
  10 sekunder (desember 2026). Kamerabildene i Været (`/api/v1/cameras/`) er unntatt av samme grunn: lista og
  stasjonssiden viser flere bilder på en gang. Flisene og bildene står bak Access.
  Den samlede siden (`app.hofstad.net`, hofstadnet/app) viser de samme API-ene under `/flylogg/`, `/vaeret/` og
  `/status/`, så de samme stiene og unntakene står også med den stien foran.

## Flyt

`.github/workflows/infra.yml`:

1. **check** på alle endringer i `infra/`, også pull requests: `tofu fmt -check` og `tofu validate`. Trenger ingen
   nøkler.
2. **plan** på `main`, etter merge, med Run workflow og hver mandag, i miljøet `tofu-plan`. Oppsummeringen av
   kjøringen viser antall endringer og hver ressurs med før- og etter-verdier (sensitive verdier er skjult). R2-tokenet kan bare lese, så planen kjører med `-lock=false`. Den skriver ikke state,
   og concurrency-gruppen `infra` hindrer at den kjører samtidig med apply.
3. **apply** etter merge til `main`, bare når planen har endringer. Krever godkjenning i miljøet `cloudflare`, og
   bruker skrivetokenet derfra. Apply gjennomfører den lagrede planen fra plan-jobben (artefakten `tofu-plan`,
   kryptert med passfrasen og slettet etter ett døgn), så det som godkjennes, er det som utføres. Har state endret
   seg i mellomtiden, stopper OpenTofu, og kjøringen må startes på nytt for en ny plan.
4. **drift** hver mandag: planen kjøres mot Cloudflare. Viser den endringer, er noe endret utenfor koden, og det
   opprettes en issue. Ingenting endres automatisk.

`plan` og `apply` kjører bare når repovariabelen `TOFU_ENABLED` er `true`. Plan og apply sender maks 4 forespørsler
samtidig, så Cloudflare-API-et ikke svarer med rate limiting.

Endringer gjort i dashbordet blir rapportert av avvikssjekken og overskrevet ved neste apply.

## Utenfor koden

- **Worker-varselet** «hofstadnet-web: ny feil i Workeren» (`workers_observability_real_time_issue`): Cloudflare-
  provideren godtar ikke varseltypen ennå. Legg det inn i `alerts` i `terraform.tfvars` og importer det når den gjør det.
- **Regelen som starter Worker-varselet:** en «issue automation» for hofstadnet-web, med samme navn som varselet, som
  slår inn ved første forekomst (`afterOccurrences: 1`). Uten den sendes det ingen e-post. Den ligger under
  `/accounts/{konto}/workers/observability/issues/automations` i API-et. Ikke bruk regelen for feil som kommer tilbake
  (`afterInactivitySeconds`): den varsler også hver gang en robot leter etter kjente svakheter, selv om issuen er satt
  til «Ignored».
- **Email Routing:** målet for videresendingen er en privat e-postadresse som ikke skal stå i et offentlig repo.
- **Postene for selve siden** (hofstad.net og www) lages av Workeren som custom domain.
- **API-tokenene og R2-bøtta** for OpenTofu, fordi koden ikke skal kunne lage sine egne nøkler.

## Oppsett for en ny sone eller konto

Nøklene lages manuelt i Cloudflare-dashbordet, fordi et token som kan lage tokens, gir nesten full tilgang til kontoen.

1. **R2:** slå på R2 Object Storage og lag en privat bøtte for state, uten offentlig adresse.
2. **R2-tokens:** R2 → Manage API tokens → Create Account API token, to tokens på bare den bøtta, med samme
   utløpsdato som Cloudflare-tokenene:
   - `hofstadnet-tofu-state` (skriv): *Object Read & Write*.
   - `hofstadnet-tofu-state-read` (les): *Object Read only*.
3. **Cloudflare-tokens:** Manage Account → Account API Tokens → Create Token, to tokens med samme utløpsdato:
   - `hofstadnet-tofu` (skriv): *Specified Domains* → sonen: DNS, Zone Settings, Zone WAF, Bot Management og Dynamic
     URL Redirects (Edit), og Zone (Read). *Entire Account*: Notifications (Edit).
   - `hofstadnet-tofu-read` (les): de samme tilgangene, men alle som Read.

   `token-expiry.yml` sjekker lesetokenet og varsler 30 dager før. Skrivetokenet ligger i miljøet og kan ikke sjekkes
   av en planlagt jobb uten godkjenning, så det får samme utløpsdato.
4. **Passfrase** for kryptering av state, minst 16 tegn, lagret i en passordbehandler. Uten den kan state ikke leses,
   og ressursene må importeres på nytt.
5. **GitHub-secrets og variabel:**

   Miljøene står i innstillingene i [operations](https://github.com/hofstadnet/operations) og lages derfra. R2-nøklene har samme navn i begge miljøene, men er
   forskjellige tokens.

   ```bash
   # tofu-plan: lesetokenene
   gh secret set CLOUDFLARE_API_TOKEN_READ --env tofu-plan
   gh secret set R2_ACCESS_KEY_ID --env tofu-plan       # hofstadnet-tofu-state-read
   gh secret set R2_SECRET_ACCESS_KEY --env tofu-plan
   gh secret set TOFU_STATE_PASSPHRASE --env tofu-plan
   gh secret set ALERT_EMAIL --env tofu-plan
   # cloudflare: skrivetokenene
   gh secret set CLOUDFLARE_API_TOKEN --env cloudflare
   gh secret set R2_ACCESS_KEY_ID --env cloudflare      # hofstadnet-tofu-state
   gh secret set R2_SECRET_ACCESS_KEY --env cloudflare
   gh secret set TOFU_STATE_PASSPHRASE --env cloudflare
   gh secret set ALERT_EMAIL --env cloudflare
   gh variable set TOFU_ENABLED --body true
   ```

6. **Import:** finnes ressursene allerede, legg til en midlertidig `importer.tf` med `import`-blokker. Første plan
   skal vise bare import, uten endringer eller slettinger. Slett filen etter første apply.

## Lokalt

```bash
cd infra/hofstad.net
# Lesetokenene holder for plan, med -lock=false
export CLOUDFLARE_API_TOKEN=… AWS_ACCESS_KEY_ID=… AWS_SECRET_ACCESS_KEY=… TF_VAR_state_passphrase=…
tofu init
tofu plan -lock=false
```
