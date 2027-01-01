# 0016: Logosiden er åpen, men skjult, og logofilene har faste adresser

- **Status:** Vedtatt

## Bakgrunn
Logoen finnes i varianter for nettsider, profilbilder, deling og trykk. Filene lå i en egen pakke, og bare logoene i
toppmenyen, ikonene og delingsbildet hadde en adresse. Eieren trengte ett sted å peke på for alle logoene.

## Beslutning
- `/logo/` og `/en/logo/` viser alle variantene, med nedlasting og adressen til hver fil.
- Siden er åpen for den som har adressen. Den er ikke i menyen, bunnteksten eller nettstedskartet, og har `noindex`.
- Filene ligger i `public/assets/logo/`, med navnene fra logopakken. Adressene er faste: en fil kan få nytt innhold, men
  ikke nytt navn, og den fjernes ikke.

## Konsekvenser
- Alle som har adressen, kan laste ned logoen, og filene er synlige i det offentlige repoet. Logoen er ikke omfattet av
  MIT-lisensen (se [README](../../README.md#lisens)).
- Endres logoen, får filene nytt innhold, og alle som peker på dem, får den nye. En ny variant får et nytt navn.
- Testene finner sidene sine i nettstedskartet, så logosiden står i en egen liste i `tests/accessibility.spec.ts`.

## Alternativer som ble vurdert
- **Side bak innlogging:** filene må være åpne for at andre sider skal kunne vise dem, og repoet er offentlig. hofstad.net
  har heller ingen innlogging. Forkastet.
- **Lenke i menyen eller bunnteksten:** logoen er ikke det leserne kommer for. Forkastet.
- **Bare filene i repoet, uten side:** da ser man ikke hvilken fil som passer hvor, og adressene hos GitHub er ikke laget
  for å vise bilder på andre sider. Forkastet.
