import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { SEASONS } from '../src/data/themeAppearance.js';
import { meridianEclipseAsset } from '../src/data/meridianHome.js';
import { paperLinear, paperSrgb } from './wallpaper-register-plates.mjs';
import { preparePeriodicGlobeAtlas } from './meridian-night-atlas.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const source = process.argv[2];
const appearance = process.argv.find(arg => arg.startsWith('--appearance='))?.slice(13);
if (!source || (appearance && !['dark', 'light'].includes(appearance))) {
  throw new Error('Usage: node scripts/prepare-meridian-globes.mjs <directory of seasonal PNG atlases> [--appearance=dark|light]');
}
const rgb = input => input.toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function readMineralDetail() {
  const input = sharp(path.join(source, 'mineral-detail.png')).greyscale();
  const { data, info: { width, height } } = await input.clone().raw().toBuffer({ resolveWithObject: true });
  const low = await input.blur(2.4).raw().toBuffer();
  return { width, height, grain: Int16Array.from(data, (value, i) => value - low[i]) };
}

async function bakeNightDetail(paint, detail) {
  const { width: w, height: h } = paint.info;
  const width = w * 2, height = h * 2, apron = 4;
  // A wrapped sampling apron keeps the resize kernel from treating a longitude
  // join as two edges. It is removed again before encoding the runtime map.
  const paddedWidth = w + apron * 2;
  const pad = Buffer.alloc(paddedWidth * h * 3);
  for (let y = 0; y < h; y++) {
    const from = y * w * 3, to = y * paddedWidth * 3;
    paint.data.copy(pad, to, from + (w - apron) * 3, from + w * 3);
    paint.data.copy(pad, to + apron * 3, from, from + w * 3);
    paint.data.copy(pad, to + (apron + w) * 3, from, from + apron * 3);
  }
  const expanded = await sharp(pad, { raw: { width: paddedWidth, height: h, channels: 3 } })
    .resize(paddedWidth * 2, height, { kernel: 'lanczos3' }).raw().toBuffer();
  const data = Buffer.alloc(width * height * 3);
  const mirror = (q, size) => {
    const cycle = q - 2 * Math.floor(q / 2);
    return Math.min(size - 1, Math.floor((1 - Math.abs(1 - cycle)) * size));
  };
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const strength = .71 * Math.pow(Math.abs(Math.sin(Math.PI * v)), .8);
    for (let x = 0; x < width; x++) {
      const u = (x + .5) / width;
      const a = mirror(2 * u + .04 * v + .17, detail.width) + mirror(1.24 * v + .64, detail.height) * detail.width;
      const b = mirror(.32 - 1.18 * v, detail.width) + mirror(v * .27 + 2 * u, detail.height) * detail.width;
      const relief = (detail.grain[a] * .66 + detail.grain[b] * .34) * strength;
      const p = (y * width + x) * 3, src = (y * paddedWidth * 2 + x + apron * 2) * 3;
      for (let c = 0; c < 3; c++) data[p + c] = Math.round(Math.max(0, Math.min(255, expanded[src + c] + relief)));
    }
  }
  return { data, info: { width, height, channels: 3 } };
}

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
  return preparePeriodicGlobeAtlas(paint.data, paint.info);
}

const mineralDetail = appearance === 'light' ? null : await readMineralDetail();
for (const season of SEASONS) {
  if (appearance !== 'light') {
    const night = await bakeNightDetail(await readAtlas(season, 'dark'), mineralDetail);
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
