// Klargjør bilder til et innlegg: npm run images -- <filnavnet på innlegget> <bilde> [<bilde> …]
//
// Bilder fra mobil har ofte posisjon, tidspunkt og kameradata i filen, og repoet er offentlig. Bildene lages derfor på
// nytt uten metadata, snudd riktig vei, i sRGB og høyst 2400 px på den lengste siden. De lagres nummerert i rekkefølgen
// de er gitt, som src/assets/images/<innlegg>/1.jpg og så videre. PNG (skjermbilder) forblir PNG. Originalene røres
// ikke, og filer som finnes, overskrives ikke.
//
// tests/unit/images.test.mjs bruker findMetadata() og stopper bygget hvis et bilde i repoet har metadata.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const MAX_SIZE = 2400;
const IMAGES_DIR = 'src/assets/images';

/** Navnene på metadataene i et bilde. Fargeprofil (ICC) regnes ikke med, fordi den bare beskriver fargene. */
export async function findMetadata(data) {
  const metadata = await sharp(data).metadata();
  return ['exif', 'xmp', 'iptc', 'comments'].filter((name) => metadata[name]?.length > 0);
}

/** Bildet uten metadata, klart til å sjekkes inn */
export async function prepareImage(data) {
  const { format } = await sharp(data).metadata();
  // sharp tar ikke med metadata og gjør om til sRGB når ikke noe annet er bedt om
  const image = sharp(data).autoOrient().resize({ width: MAX_SIZE, height: MAX_SIZE, fit: 'inside', withoutEnlargement: true });
  const extension = format === 'png' ? 'png' : 'jpg';
  const output = await (extension === 'png' ? image.png() : image.jpeg({ quality: 85, mozjpeg: true })).toBuffer({ resolveWithObject: true });
  const metadata = await findMetadata(output.data);
  if (metadata.length > 0) throw new Error(`Bildet har fortsatt metadata: ${metadata.join(', ')}`);
  return { data: output.data, extension, width: output.info.width, height: output.info.height };
}

async function main([post, ...files]) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(post ?? '') || files.length === 0) {
    throw new Error('Bruk: npm run images -- <innlegg-med-bindestrek> <bilde> [<bilde> …]');
  }
  const images = [];
  for (const file of files) {
    try {
      images.push(await prepareImage(await readFile(file)));
    } catch (error) {
      throw new Error(`${file}: ${error.message}\nHEIC fra iPhone må gjøres om til JPEG først.`);
    }
  }
  const dir = join(IMAGES_DIR, post);
  await mkdir(dir, { recursive: true });
  for (const [i, image] of images.entries()) {
    const target = join(dir, `${i + 1}.${image.extension}`);
    await writeFile(target, image.data, { flag: 'wx' });
    console.log(`${target} (${image.width} × ${image.height}, ${Math.round(image.data.length / 1024)} kB)`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
