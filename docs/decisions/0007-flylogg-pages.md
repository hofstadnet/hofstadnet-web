# 0007: Offentlige sider for Flylogg på hofstad.net

- **Status:** Erstattet av [0008](0008-flylogg-pages-in-flylogg.md)

## Bakgrunn
Flylogg på flights.hofstad.net ligger bak Cloudflare Access, så ingenting der kan leses uten innlogging. Google krever
en offentlig hjemmeside og personvernside før appen for innloggingen kan publiseres. Nye piloter trenger også en side
som forklarer hva Flylogg er, før de sendes videre til innloggingen.

## Beslutning
- `/flylogg/` og `/flylogg/personvern/`, på engelsk `/en/flylogg/` og `/en/flylogg/privacy/`, er hjemmesiden og
  personvernsiden til Flylogg, også i Google-appen.
- «Logg inn med Google» er en vanlig lenke til flights.hofstad.net. Hofstad.NET har fortsatt ingen innlogging,
  skjemaer eller informasjonskapsler ([0005](0005-no-forms-or-cookies.md)).

## Konsekvenser
- Adressene står i Google-appen og flyttes ikke uten at den oppdateres.
- Personvernsiden for Flylogg oppdateres når flyloggen endrer hva den lagrer eller sender til andre.

## Alternativer som ble vurdert
**Offentlige sider på flights.hofstad.net:** krever unntak fra Access for noen adresser, og gjør grensen for hva som
er offentlig der mindre tydelig.
