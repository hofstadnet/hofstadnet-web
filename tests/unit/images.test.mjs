// Enhetstester for klargjøringen av bilder (scripts/prepare-images.mjs), og kontroll av bildene i repoet: ingen av dem
// skal ha metadata, fordi bilder fra mobil ofte inneholder posisjon. Kjøres med «npm run test:unit», uten nettverk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import sharp from 'sharp';
import { findMetadata, prepareImage } from '../../scripts/prepare-images.mjs';

// Et liggende bilde merket med «roter 90°» og en posisjon, slik en mobil lagrer et stående bilde
const phonePhoto = (width, height, format = 'jpeg') =>
  sharp({ create: { width, height, channels: 3, background: '#336699' } })
    .withExif({ IFD0: { Make: 'Mobil' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '68/1 47/1 0/1' } })
    .withMetadata({ orientation: 6 })
    .toFormat(format)
    .toBuffer();

test('fjerner posisjon og annen metadata, snur bildet og gjør det mindre', async () => {
  const original = await phonePhoto(4000, 3000);
  assert.ok((await findMetadata(original)).includes('exif'));

  const image = await prepareImage(original);
  assert.deepEqual(await findMetadata(image.data), []);
  assert.deepEqual([image.width, image.height, image.extension], [1800, 2400, 'jpg']);
});

test('gjør ikke små bilder større, og beholder PNG', async () => {
  const image = await prepareImage(await phonePhoto(300, 200, 'png'));
  assert.deepEqual(await findMetadata(image.data), []);
  assert.deepEqual([image.width, image.height, image.extension], [200, 300, 'png']);
});

test('bildene i repoet har ingen metadata', async () => {
  const found = [];
  for (const dir of ['src', 'public']) {
    for (const file of readdirSync(dir, { recursive: true })) {
      const path = join(dir, file);
      if (/^\.(heic|heif|tiff?|mov|mp4)$/i.test(extname(path))) found.push(`${path}: filtypen støttes ikke`);
      if (!/^\.(jpe?g|png|webp|avif|gif)$/i.test(extname(path))) continue;
      const metadata = await findMetadata(readFileSync(path));
      if (metadata.length > 0) found.push(`${path}: ${metadata.join(', ')}`);
    }
  }
  assert.deepEqual(found, [], 'Klargjør bildene med «npm run images»');
});
