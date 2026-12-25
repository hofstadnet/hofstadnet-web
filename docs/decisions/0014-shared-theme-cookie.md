# 0014: Valget av lys eller mørk visning som informasjonskapsel på hele domenet

- **Status:** Vedtatt
- **Erstatter:** punktet om informasjonskapsler i [0005](0005-no-forms-or-cookies.md)

## Bakgrunn
hofstad.net, Flylogg, Været og Status skal se like ut og ha mørk visning som standard. Hver side lagret valget av lys
eller mørk visning i sin egen nettleserlagring, så et valg på én side gjaldt ikke de andre. `localStorage` deles ikke
mellom underdomener.

## Beslutning
- Valget lagres også i informasjonskapselen `hn_visning` (`light`, `dark` eller `auto`) med `Domain=hofstad.net`,
  `SameSite=Lax`, `Secure` og ett års levetid.
- Den settes bare når man trykker på bryteren, og går foran det som er lagret lokalt, fordi den er det siste valget.
- Den leses bare i nettleseren (`public/theme.js`). Workeren ser bort fra den.
- Uten valg er visningen mørk på alle sidene. `auto` («som systemet») finnes bare som valg i Flylogg.
- Samme regel i `public/theme.js` og `src/scripts/theme.js` her, theme.js i flights (under public/js) og
  public/theme.js i wx og status.

## Konsekvenser
- hofstad.net setter én informasjonskapsel. Den er en innstilling brukeren selv ber om, og har ingenting om personen,
  så den trenger ikke samtykke. Personvernsiden beskriver den.
- Ellers gjelder 0005: ingen skjemaer, og ingen andre informasjonskapsler.

## Alternativer som ble vurdert
**Bare lokal lagring per side:** ingen informasjonskapsel, men valget følger ikke med mellom sidene.
**Valget i adressen (`?visning=`):** forsvinner ved første lenke uten parameteren, og gir flere adresser for samme side.
