# Vurdering av oppgaver

Metoden er felles og står i
[hofstadnet/guidelines: task-review.md](https://github.com/hofstadnet/guidelines/blob/main/task-review.md): oppgaven
avklares, perspektivene utfordrer hverandre, og det ender i én anbefaling med prioritet og innsats. Her står det som er
spesielt for hofstad.net.

## Målene, i denne rekkefølgen

1. **Ingen kjente sårbarheter**, og ingen personopplysninger på avveie.
2. **God brukeropplevelse** for den som leser siden: rask, tilgjengelig og forståelig, på mobil og på begge språk.
3. **Lett å skrive nytt innhold.** Siden lever av innleggene, og det er én forfatter.
4. **Lav drift og lav kostnad.** Gratisplanene, få tjenester og lite som må følges med på.

Et forslag som er bra for brukerne, men svekker sikkerheten, endres til det ikke gjør det. Et sikkerhetstiltak som gjør
siden dårligere å bruke eller tyngre å drifte, må stoppe et misbruk som faktisk er mulig på en statisk side.

## Følsomme endringer

Disse får en uavhengig gjennomgang før merge: `.github/`, `infra/`, `public/_headers`, `public/_redirects`,
`wrangler.jsonc`, `worker/`, og alt som gjelder nye tredjeparter eller hva siden samler inn.

## Sjekklister per perspektiv

| Perspektiv | Sjekkliste | Spør i tillegg |
|---|---|---|
| Formål og data | [new-post.md](new-post.md) | Hjelper det en leser, eller bare den som bygger siden? |
| Bruker og UX | [ux-checklist.md](ux-checklist.md) | Er det sett på 320 px, i begge visninger, på begge språk og uten JavaScript? |
| Sikkerhet | [security-checklist.md](security-checklist.md) | Holder CSP og Trusted Types uten nye unntak? |
| Personvern og tredjeparter | [security-checklist.md](security-checklist.md#personvern) | Kontakter besøkende noen nye uten å ha bedt om det? |
| Arkitektur og drift | [architecture-review.md](architecture-review.md) | Er siden fortsatt statiske filer og én Worker? |
| Leveranse | [testing.md](testing.md) | Rekker `git revert` for å rulle tilbake, eller må `infra/` også med? |
| Motstemmen | | Hvor mange besøkende merker det? Kan et vanlig innlegg eller litt CSS løse det? |

## Avgjørelser som allerede er tatt

Disse står i [beslutningsnotatene](../decisions/README.md) og diskuteres ikke på nytt uten noe nytt:

- Ingen skjemaer, informasjonskapsler, database, innlogging eller adminpanel.
- Repoet er offentlig, og utkast er synlige som filer.
- Språket følger adressen. Ingen videresending ut fra nettleseren.
- Logger uten IP og nettleserinfo.
- Flylogg er en egen tjeneste med egne sider, i et eget repo.
