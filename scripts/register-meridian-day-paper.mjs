import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { SEASONS } from '../src/data/themeAppearance.js';
import { meridianEclipseAsset } from '../src/data/meridianHome.js';
import { paperLinear, paperSrgb } from './wallpaper-register-plates.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const rgb = name => sharp(name).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];

function paperStock({ data, info }, region, quantiles) {
  const [left, top, right, bottom] = region;
  const swatches = [];
  // Read the lightest broad stock, not isolated white flecks or cloud pigment.
  for (let y = Math.floor(top * info.height); y < bottom * info.height; y += 7) {
    for (let x = Math.floor(left * info.width); x < right * info.width; x += 7) {
      const i = (y * info.width + x) * 3;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      swatches.push([r, g, b, .2126 * r + .7152 * g + .0722 * b]);
    }
  }
  swatches.sort((a, b) => a[3] - b[3]);
  const unpainted = swatches.slice(...quantiles.map(q => Math.floor(q * swatches.length)));
  return [0, 1, 2].map(c => median(unpainted.map(swatch => swatch[c])));
}

for (const season of SEASONS) {
  const paint = await rgb(`public/cinematic/meridian-eclipse-v3/${season}-light.webp`);
  const originalStock = paperStock(paint, [0, 0, 1, 1], [.84, .96]);
  for (const portrait of [false, true]) {
    const key = `${season}/light${portrait ? '/portrait' : ''}`;
    const sky = await rgb(`public/cinematic/wallpaper-v3/${key}/home-meridian-clean-sky.webp`);
    const homeStock = paperStock(sky, [.24, .025, .92, .35], [.72, .87]);
    const tones = homeStock.map((white, c) => Array.from({ length: 256 }, (_, value) =>
      paperSrgb(paperLinear[white] * Math.min(1, paperLinear[value] / paperLinear[originalStock[c]]))));
    const result = paint.data.map((value, i) => tones[i % 3][value]);
    const output = `public/${meridianEclipseAsset(`${season}-light`, portrait)}`;
    await mkdir(path.dirname(output), { recursive: true });
    await writeFile(output, await sharp(result, { raw: { ...paint.info, channels: 3 } })
      .webp({ quality: 96, effort: 5 }).toBuffer());
    console.log(`${key}: paper RGB ${homeStock.join(', ')}`);
  }
}
