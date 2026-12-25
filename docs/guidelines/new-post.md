# Nytt innlegg

Feltene og komponentene er beskrevet i [README.md](../../README.md#skrive-et-innlegg).

## Fra stikkord til publisert innlegg

Forfatteren sender stikkord og bilder, for eksempel fra mobilen, og en kodeagent gjør resten. Forfatteren godkjenner én
gang. Repoet er offentlig, så ingenting pushes før det.

1. **Les stikkordene og se på bildene.** Skriv bare det som står i stikkordene eller er tydelig i bildene. Finn aldri på
   steder, datoer, navn, mål eller opplevelser. Mangler noe innlegget ikke kan være uten, still ett samlet spørsmål.
   Ellers utelates det.
2. **Klargjør bildene** med `npm run images -- mitt-innlegg <bilde> <bilde>`, i rekkefølgen de skal vises.
   Se på resultatet, også etter det som røper mer enn ment: ansikter, skilt, husnummer og skjermer.
3. **Skriv innlegget** på norsk og engelsk etter [kravene](#krav-til-innlegget). Skriv i jeg-form, kort og jordnært, som i
   de andre innleggene. Behold forfatterens egne formuleringer når de fungerer. Ingen reklamespråk og ingen oppsummering
   til slutt.
4. **Bygg og se på innlegget** med `npm run build` og `npm run preview`, på mobil og pc.
5. **Vis utkastet til forfatteren:** hele teksten, et skjermbilde fra mobilvisningen, og en kort liste over det som
   er antatt (område, dato, hvem som er på bildene). Be om ett ja.
6. **Publiser etter ja:** pull request med innlegget og bildene, merge når sjekkene er grønne, og kontroller at
   innlegget og bildene vises på hofstad.net. Svar med lenken. Et nytt innlegg endrer ikke skjermbildene i de visuelle
   testene.

Endringer etter publisering følger samme vei, og `updated` settes når innholdet er endret. Et ja gjelder utkastet som ble
vist. Endres innholdet etterpå, vises det på nytt.

## Krav til innlegget

1. Lag filen i innholdsmappen med et kort filnavn i små bokstaver og bindestrek. Filnavnet blir adressen og bør ikke
   endres etter publisering.
2. Velg område etter hva innlegget handler om. Innlegg om nettsider og digitale prosjekter hører til «Foran skjermen»,
   også når de handler om flyging.
3. Bruk `.mdx` bare når innlegget trenger video eller galleri.
4. Bilder:
   - ligger i `src/assets/images/` i en mappe med samme navn som innlegget, og hentes med relativ sti
   - har beskrivende alt-tekst
   - har ingen metadata, fordi bilder fra mobil ofte inneholder posisjon. `npm run images` fjerner dem, og
     enhetstestene stopper bilder som har dem. Testene kjører først etter push, så klargjøringen må gjøres før.
5. Ingen personopplysninger om andre uten samtykke, og ingen bilder der andre er lette å kjenne igjen uten samtykke.
6. Sett `draft: true` til innlegget er klart. Filen er likevel synlig i det offentlige repoet.
7. Lag gjerne en engelsk versjon med samme filnavn i `src/content/posts-en/`, med engelsk tittel, ingress, alt-tekst,
   stikkord og tekst (se [README.md](../../README.md#engelsk-versjon-av-et-innlegg)). Uten den finnes innlegget bare
   på norsk, og engelske lister viser det ikke.
8. Kjør bygget og se innlegget med forhåndsvisningen før pull requesten lages. Pull requesten får også en egen
   forhåndsvisning fra Cloudflare.
