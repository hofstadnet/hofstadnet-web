# 0015: Personvernsiden gjelder bare bloggen

- **Dato:** 1.1.2027
- **Status:** Vedtatt (eieren valgte egen personvernside for appen og at bloggen skal være adskilt, 1.1.2027). Erstatter
  [0013](0013-shared-privacy-page.md).

## Bakgrunn
Personvernet for bloggen og for appen (Flylogg, Været, Status og Kunnskap) sto på én side her. Bloggen behandler nesten
ingenting om folk, mens appen har konto, spor, deling, KI og varsler. Teksten for appen lå i et annet repo enn appen, og
en pilot måtte lete i en side om en blogg. Eieren vil ha bloggen adskilt fra appen.

## Beslutning
- `/personvern/` og `/en/privacy/` handler bare om bloggen, og nevner ikke appen.
- Appen har sin egen personvernside, med teksten i appens repo (beslutning 0005 i hofstadnet/app).
- Gamle lenker til app-avsnittene (`#felles`, `#flylogg`, `#vaeret`, `#luftrom`, `#status`, `#kunnskap`) sendes videre til
  samme anker på appens side av et lite skript (`src/scripts/privacy-moved.js`). Uten JavaScript lander de på denne siden.
- «Mer» i toppmenyen, med lenker til Flylogg, Været og Status, er fjernet.

## Konsekvenser
- Endringer i det appen lagrer, gir ingen endring her lenger.
- Valget av lys eller mørk visning (`hn_visning`, [0014](0014-shared-theme-cookie.md)) og hintet `hn_innlogget` deles
  fortsatt på domenet. Siden beskriver dem uten å nevne appen.
- Statuslenken i bunnteksten står, fordi statussiden også overvåker bloggen.

## Alternativer som ble vurdert
- **Beholde én felles side:** se bakgrunnen. Forkastet.
- **Kort avsnitt med lenke til appens side:** eieren ville ikke ha noe om appen her. Forkastet.
