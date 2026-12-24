# 0012: Ingen flystatistikk på hofstad.net

- **Status:** Vedtatt. Erstatter [0011](0011-flight-totals-from-flylogg.md).

## Bakgrunn
«I lufta» viste turer, timer, vinger og siste tur, hentet fra Flylogg hver uke. Flylogg har fått sin egen side på
flights.hofstad.net, så de samme tallene sto to steder.

## Beslutning
Hofstad.NET viser bare om sporingen er aktiv akkurat nå. Statistikken, siste tur og den ukentlige hentingen er fjernet.

## Konsekvenser
- Siden trenger ikke noe token til Flylogg, og ingen tall kan bli gamle.
- «I lufta» viser innleggene, som de andre områdene.

## Alternativer som ble vurdert
**Beholde tallene med automatisk henting:** virket, men krevde et token, en utgivelse med tallene og et nytt bygg hver
uke for noe som finnes i Flylogg.
