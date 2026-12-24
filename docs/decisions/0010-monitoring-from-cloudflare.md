# 0010: Overvåking med cron i Workeren

- **Status:** Vedtatt

## Bakgrunn
Oppetidssjekken og helsesjekken er planlagte arbeidsflyter i GitHub, satt til hvert 5. minutt og hver time. GitHub
utsetter dem, og i praksis går de oftest med tre til åtte timers mellomrom. Et avbrudd kan derfor gå ubemerket.

## Beslutning
Workeren sjekker siden hvert 5. minutt med en Cron Trigger (`worker/monitor.js`). Feil som står seg etter et nytt forsøk,
logges med `console.error` og varsles på e-post gjennom varselet for nye feil i Workeren, som finnes fra før.
`health.yml` og status.hofstad.net fortsetter som før.

## Konsekvenser
- Varsel etter omtrent fem til ti minutter, uten ny tjeneste, konto, hemmelighet eller kostnad.
- Sjekken ser ikke at hele Cloudflare eller Workeren selv er nede. Det gjør de to sjekkene fra GitHub, men senere.
- Cloudflare varsler når en feil er ny eller kommer tilbake etter at den er merket som løst. En issue må derfor merkes
  «Resolved» når feilen er rettet, ellers kommer det ikke e-post neste gang.
- Sertifikatet kan ikke leses fra en Worker og sjekkes fortsatt av `health.yml`.

## Alternativer som ble vurdert
- **Ekstern overvåkingstjeneste:** ser også feil hos Cloudflare, men er en ny konto og en ny leverandør.
- **Egen Worker for overvåkingen:** tåler at Workeren til siden er ødelagt, men krever flere tilganger på tokenene
  eller et nytt bygg i dashbordet.
- **Egen e-post fra Workeren:** gir varsel hver gang, men krever at adressen legges inn som hemmelighet i Workeren og et
  lager for hva som allerede er varslet.
- **Starte helsesjekken i GitHub fra Cloudflare:** krever et GitHub-token med skrivetilgang i Workeren.
