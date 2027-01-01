// Logofilene og fargene på logosiden (src/components/pages/LogoPage.astro). Adressene til filene er faste, fordi andre
// sider peker på dem: en fil kan få nytt innhold, men ikke nytt navn (beslutning 0016). Filnavnene er de samme som i
// logopakken og er derfor norske. Tekstene står i src/i18n/nb.ts og src/i18n/en.ts («logo»).
import { t, type Dictionary, type Lang } from '../i18n';

type Text = Dictionary['logo'];

export interface LogoFile { label: string; path: string; }

export interface LogoVersion {
  name: keyof Text['versions'];
  // Flaten logoen vises på: bakgrunnen på siden («page»), eller en fast farge som er lik i lys og mørk visning
  surface: 'page' | 'navy' | 'white' | 'black';
  // Bildet på siden, med målene fra filen
  image: string;
  width: number;
  height: number;
  files: LogoFile[];
  // Valgene i prøvefeltet som viser denne varianten, som «<variant>-<farger>» (src/scripts/logo.js)
  tryAs?: string;
}

export interface LogoSection {
  id: keyof Text['sections'];
  columns: 2 | 3 | 4;
  // Formen på bildefeltet i flisene (src/components/LogoTile.astro)
  shape: 'wide' | 'medium' | 'square' | 'round' | 'icon' | 'banner';
  versions: LogoVersion[];
}

const file = (name: string) => `/assets/logo/${name}`;
const svg = (name: string, label = 'SVG'): LogoFile => ({ label, path: file(`${name}.svg`) });
const png = (name: string, label = 'PNG'): LogoFile => ({ label, path: file(`${name}.png`) });

// Logoene med navnet i finnes til mørk og lys bakgrunn, og i sort og hvitt
function withName(id: TryVariant['id'], name: string, width: number, height: number, pngWidth: number): LogoVersion[] {
  const version = (versionName: 'dark' | 'light' | 'black' | 'white', suffix: string, surface: LogoVersion['surface']): LogoVersion => ({
    name: versionName, surface, image: file(`${name}-${suffix}.svg`), width, height,
    files: [svg(`${name}-${suffix}`), png(`${name}-${suffix}-${pngWidth}`)],
    tryAs: `${id}-${versionName}`,
  });
  return [version('dark', 'mork', 'navy'), version('light', 'lys', 'white'), version('black', 'sort', 'white'), version('white', 'hvit', 'black')];
}

const square = (name: LogoVersion['name'], surface: LogoVersion['surface'], image: string, files: LogoFile[], tryAs?: string): LogoVersion =>
  ({ name, surface, image: file(`${image}.svg`), width: 512, height: 512, files, tryAs });

// SVG med diameteren i millimeter, og PNG på 2000 px
const printed = (name: LogoVersion['name'], surface: LogoVersion['surface'], image: string) =>
  square(name, surface, `${image}-120mm`, [svg(`${image}-80mm`, '80 mm'), svg(`${image}-120mm`, '120 mm'), svg(`${image}-250mm`, '250 mm'), png(`${image}-2000`)]);

export const logoSections = (lang: Lang): LogoSection[] => [
  { id: 'horizontal', columns: 2, shape: 'wide', versions: withName('horizontal', 'logo-horisontal', 1460, 400, 1200) },
  { id: 'emblem', columns: 3, shape: 'medium', versions: [
    square('round', 'page', 'emblem-rund', [svg('emblem-rund'), png('emblem-rund-1024')], 'emblem-dark emblem-light'),
    square('rounded', 'page', 'emblem-avrundet', [svg('emblem-avrundet'), png('emblem-avrundet-1024')]),
    square('square', 'page', 'emblem-kvadrat', [svg('emblem-kvadrat'), png('emblem-kvadrat-1024')]),
    square('transparent', 'navy', 'emblem-transparent-farge', [svg('emblem-transparent-farge'), png('emblem-transparent-farge-1024')]),
    square('black', 'white', 'emblem-sort', [svg('emblem-sort'), png('emblem-sort-1024')], 'emblem-black'),
    square('white', 'black', 'emblem-hvit', [svg('emblem-hvit'), png('emblem-hvit-1024')], 'emblem-white'),
  ] },
  { id: 'stacked', columns: 4, shape: 'square', versions: withName('stacked', 'logo-stablet', 900, 1040, 800) },
  { id: 'wordmark', columns: 4, shape: 'wide', versions: withName('wordmark', 'ordmerke', 1040, 190, 800) },
  { id: 'avatar', columns: 3, shape: 'round', versions: [
    square('color', 'page', 'github-avatar-farge', [svg('github-avatar-farge'), png('github-avatar-farge-1024')], 'avatar-dark avatar-light'),
    square('black', 'page', 'github-avatar-sort', [svg('github-avatar-sort'), png('github-avatar-sort-1024')], 'avatar-black'),
    square('white', 'page', 'github-avatar-hvit', [svg('github-avatar-hvit'), png('github-avatar-hvit-1024')], 'avatar-white'),
  ] },
  { id: 'micro', columns: 3, shape: 'icon', versions: [
    square('color', 'page', 'ikon-mikro', [svg('ikon-mikro')], 'micro-dark micro-light'),
    square('black', 'page', 'ikon-mikro-sort', [svg('ikon-mikro-sort')], 'micro-black'),
    square('white', 'page', 'ikon-mikro-hvit', [svg('ikon-mikro-hvit')], 'micro-white'),
  ] },
  { id: 'sharing', columns: 3, shape: 'banner', versions: [
    // Delingsbildet til nettsiden ligger på rot og har taglinjen på sidens språk
    { name: 'shareImage', surface: 'page', image: t(lang).site.shareImage, width: 1200, height: 630, files: [{ label: 'PNG', path: t(lang).site.shareImage }] },
    { name: 'githubPreview', surface: 'page', image: file('github-social-preview-1280x640.png'), width: 1280, height: 640, files: [png('github-social-preview-1280x640')] },
    { name: 'banner', surface: 'page', image: file('banner-1500x500.png'), width: 1500, height: 500, files: [png('banner-1500x500')] },
  ] },
  { id: 'print', columns: 4, shape: 'square', versions: [
    printed('printLight', 'white', 'merke-lys-3-farger'),
    printed('printDark', 'navy', 'merke-mork-3-farger'),
    printed('black', 'white', 'merke-sort'),
    printed('white', 'black', 'merke-hvit'),
  ] },
  { id: 'detailed', columns: 4, shape: 'square', versions: [
    square('round', 'page', 'a1-emblem-rund', [svg('a1-emblem-rund')]),
    square('transparent', 'navy', 'a1-emblem-farge', [svg('a1-emblem-farge')]),
    square('black', 'white', 'a1-emblem-sort', [svg('a1-emblem-sort')]),
    square('white', 'black', 'a1-emblem-hvit', [svg('a1-emblem-hvit')]),
  ] },
];

// Andre nettsteder får bare sette inn filer fra /assets/ (Cross-Origin-Resource-Policy i public/_headers). Filene på
// rot, som ikonene og delingsbildet, kan lastes ned, men adressen er ikke noe å peke på.
export const canLinkTo = (path: string) => path.startsWith('/assets/');

/** Ikonene nettsiden bruker selv. De ligger på rot. */
export const webIcons = ['favicon.svg', 'favicon.ico', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

/** Emblemet og mikroikonet vises ved siden av hverandre i disse breddene (px) */
export const compareSizes = [48, 32, 24, 16];

// Valgene i prøvefeltet. «width» er bredden varianten starter med, i piksler.
export interface TryVariant { id: 'horizontal' | 'emblem' | 'stacked' | 'wordmark' | 'avatar' | 'micro'; width: number; }
export const tryVariants: TryVariant[] = [
  { id: 'horizontal', width: 460 },
  { id: 'emblem', width: 256 },
  { id: 'stacked', width: 240 },
  { id: 'wordmark', width: 420 },
  { id: 'avatar', width: 200 },
  { id: 'micro', width: 48 },
];
export const tryColors: { id: keyof Text['try']['colorNames']; surface: LogoVersion['surface'] }[] = [
  { id: 'dark', surface: 'navy' },
  { id: 'light', surface: 'white' },
  { id: 'black', surface: 'white' },
  { id: 'white', surface: 'black' },
];

/** Fargene i logoen, som skjermfarger (HEX) */
export const logoColors: { id: keyof Text['colors']['names']; hex: string }[] = [
  { id: 'lime', hex: '#C8F238' },
  { id: 'orange', hex: '#F28B3D' },
  { id: 'blue', hex: '#204F6D' },
  { id: 'marine', hex: '#12354A' },
  { id: 'navy', hex: '#14243F' },
  { id: 'ice', hex: '#73AABD' },
  { id: 'mountain', hex: '#3B8490' },
  { id: 'green', hex: '#4C7618' },
  { id: 'white', hex: '#FFFFFF' },
];
