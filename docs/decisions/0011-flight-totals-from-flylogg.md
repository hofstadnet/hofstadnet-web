# 0011: Flytall fra Flylogg, som summer

- **Status:** Vedtatt

## Bakgrunn
Flytallene ble regnet ut for hånd fra IGC-filer, og ble fort gamle. Flylogg har turene, også de som er ført uten spor.

## Beslutning
`flight-stats.yml` henter egne turer fra og med 2020 hver mandag og regner ut summene. Filen legges på utgivelsen
«flight-stats» i dette repoet. Når Workers Builds bygger `main`, hentes og kontrolleres filen
(`scripts/use-flight-stats.mjs`). Andre bygg bruker `src/data/flight-stats.json`, som også er reserven.

## Konsekvenser
- Tallene er høyst rundt en uke gamle, uten håndarbeid.
- Bare summer og nøkkeltallene fra siste tur blir offentlige, som før. Turer fra før 2020 er ikke med.
  Siste tur og høydene kommer bare fra turer som er offentlige i Flylogg. Andre turer teller i antall og timer.
- Tokenet kan bare lese, men ser det samme som eieren i Flylogg, også klubbturer. Det ligger i et eget miljø, og jobben installerer ingen pakker.
- Høydegevinst er høyeste punkt over startstedet. Turer uten spor teller i antall og timer, men ikke i høyde.

## Alternativer som ble vurdert
- **Pull request med nye tall:** krever at arbeidsflyter får lage pull requests, og sjekkene starter ikke av seg selv.
- **Token i bygget:** da kan alle npm-pakkene i bygget lese det.
- **Token i Workeren:** Workeren har ingen hemmeligheter, og sidene er statiske filer.
- **Åpen adresse for summene i Flylogg:** ingen nøkkel, men en ny åpen vei inn til brukerdata der.
