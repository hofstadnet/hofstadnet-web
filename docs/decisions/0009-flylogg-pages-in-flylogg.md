# 0009: Sidene for Flylogg ligger i Flylogg

- **Status:** Vedtatt. Erstatter [0007](0007-flylogg-pages.md). Delen om personvernsiden er erstattet av
  [0013](0013-shared-privacy-page.md).

## Bakgrunn
[0007](0007-flylogg-pages.md) la hjemmesiden og personvernsiden for Flylogg på hofstad.net, fordi alt på
flights.hofstad.net lå bak innlogging. Flylogg har nå en åpen forside og en åpen personvernside selv, og bare API-et
ligger bak innloggingen.

## Beslutning
- Hofstad.NET har ingen sider om Flylogg. `/flylogg/` og `/en/flylogg/` med personvernsidene er fjernet, uten
  videresending.
- Forsiden og personvernsiden til Flylogg ligger på flights.hofstad.net, i repoet
  [hofstadnet/flights](https://github.com/hofstadnet/flights).

## Konsekvenser
- Flylogg har det den trenger selv, og kan flyttes uten at hofstad.net endres.
- Hofstad.NET trenger ikke oppdateres når Flylogg endrer hva den lagrer.

## Alternativer som ble vurdert
**Beholde sidene på hofstad.net:** blander Flylogg inn i hovedsiden, og personvernteksten måtte holdes i takt med en
tjeneste i et annet repo.
