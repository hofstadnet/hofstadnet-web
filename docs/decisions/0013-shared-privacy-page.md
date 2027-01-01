# 0013: Én felles personvernside for alle sidene

- **Status:** Erstattet av [0015](0015-privacy-page-for-the-blog-only.md). Erstattet delen om personvern i
  [0009](0009-flylogg-pages-in-flylogg.md).

## Bakgrunn
Hofstad.NET, Flylogg, Været og Status deler domene, innlogging (Cloudflare Access og hintet `hn_innlogget`) og
drift. Flylogg hadde sin egen personvernside, Været hadde ingen, og Status hadde ingen. Den som bruker flere av sidene,
måtte lese flere steder for å se hva som gjelder, og det som er felles (innloggingen, informasjonskapselen og
underleverandørene), sto bare delvis noen av stedene.

## Beslutning
- `/personvern/` og `/en/privacy/` på hofstad.net er personvernsiden for alle fire, med ett avsnitt per side og et
  felles avsnitt først. Avsnittene har faste ankre: `#felles`, `#hofstad-net`, `#flylogg`, `#vaeret` og `#status`.
- Flylogg, Været og Status lenker fra bunnen av sidene sine til sitt avsnitt. Flylogg sender `/personvern` videre hit.
- Teksten står i `src/i18n/nb.ts` og `src/i18n/en.ts` (`privacy`) og sier bare det koden i hvert repo viser.
- Forsiden til Flylogg ligger fortsatt i Flylogg ([0009](0009-flylogg-pages-in-flylogg.md)).

## Konsekvenser
- Én side å lese og én side å holde oppdatert. Det felles står ett sted.
- Endrer Flylogg, Været eller Status hva som lagres, eller hvilke tjenester de bruker, må det komme en pull request her
  samtidig. Reglene i de tre repoene sier det.
- Teksten finnes på to språk, og begge må endres.

## Alternativer som ble vurdert
**En side i hvert repo:** det felles måtte stått tre eller fire steder og kommet ut av takt, slik det allerede hadde
gjort (Været manglet side). **En felles side med bare lenker videre:** gir fortsatt flere sider å lese og vedlikeholde.
