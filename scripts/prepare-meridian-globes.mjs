import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { SEASONS } from '../src/data/themeAppearance.js';
import { meridianEclipseAsset } from '../src/data/meridianHome.js';
import { paperLinear, paperSrgb } from './wallpaper-register-plates.mjs';
import { prepareNightAtlas } from './meridian-night-atlas.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const source = process.argv[2];
const appearance = process.argv.find(arg => arg.startsWith('--appearance='))?.slice(13);
if (!source || (appearance && !['dark', 'light'].includes(appearance))) {
  throw new Error('Usage: node scripts/prepare-meridian-globes.mjs <directory of seasonal PNG atlases> [--appearance=dark|light]');
}
const rgb = input => input.toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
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

function closeGlobe({ data, info }) {
  const { width, height } = info;
  const edge = Math.round(width * .045), polar = Math.round(height * .042);
  // Meet across the longitude seam and contract each polar cap to one color.
  // Leave the entire central painting untouched.
  for (let y = 0; y < height; y++) {
    const row = y * width * 3;
    const pole = Math.min(y, height - 1 - y);
    const poleWeight = pole < polar ? .5 + .5 * Math.cos(Math.PI * pole / polar) : 0;
    for (let c = 0; c < 3; c++) {
      const seam = (data[row + c] + data[row + (width - 1) * 3 + c]) / 2;
      for (let x = 0; x < edge; x++) {
        const weight = .5 + .5 * Math.cos(Math.PI * x / edge);
        const west = row + x * 3 + c, east = row + (width - 1 - x) * 3 + c;
        data[west] = Math.round(data[west] * (1 - weight) + seam * weight);
        data[east] = Math.round(data[east] * (1 - weight) + seam * weight);
      }
      if (!poleWeight) continue;
      let average = 0;
      for (let x = 0; x < width; x++) average += data[row + x * 3 + c] / width;
      for (let x = 0; x < width; x++) {
        const i = row + x * 3 + c;
        data[i] = Math.round(data[i] * (1 - poleWeight) + average * poleWeight);
      }
    }
  }
  return { data, info };
}

async function writeAtlas(appearance, portrait, data, info) {
  const output = `public/${meridianEclipseAsset(appearance, portrait)}`;
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, await sharp(data, { raw: { ...info, channels: 3 } })
    .webp({ quality: 96, effort: 5 }).toBuffer());
}

async function readAtlas(season, mode) {
  const input = sharp(path.join(source, `${season}-${mode}.png`));
  const { width, height } = await input.metadata();
  if (width !== height * 2) throw new Error(`${season}-${mode}: expected a native 2:1 painting`);
  const paint = await rgb(input);
  return mode === 'dark' ? prepareNightAtlas(paint.data, paint.info) : closeGlobe(paint);
}

for (const season of SEASONS) {
  if (appearance !== 'light') {
    const night = await readAtlas(season, 'dark');
    await writeAtlas(season, false, night.data, night.info);
    console.log(`${season}/dark: ${night.info.width}x${night.info.height} periodic atlas`);
  }
  if (appearance === 'dark') continue;
  const paint = await readAtlas(season, 'light');
  const originalStock = paperStock(paint, [0, 0, 1, 1], [.84, .96]);
  for (const portrait of [false, true]) {
    const key = `${season}/light${portrait ? '/portrait' : ''}`;
    const sky = await rgb(sharp(`public/cinematic/wallpaper-v3/${key}/home-meridian-clean-sky.webp`));
    const homeStock = paperStock(sky, [.24, .025, .92, .35], [.72, .87]);
    const tones = homeStock.map((white, c) => Array.from({ length: 256 }, (_, value) =>
      paperSrgb(paperLinear[white] * Math.min(1, paperLinear[value] / paperLinear[originalStock[c]]))));
    const result = paint.data.map((value, i) => tones[i % 3][value]);
    await writeAtlas(`${season}-light`, portrait, result, paint.info);
    console.log(`${key}: paper RGB ${homeStock.join(', ')}`);
  }
}
