import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { APPEARANCE_IDS, paintedAsset } from '../src/data/themeAppearance.js';
import { coresGlobeAtlas } from '../src/data/coresGlobeArt.js';
import { getPaintedSubjects } from '../src/data/paintedSubjects.js';
import { preparePeriodicGlobeAtlas } from './meridian-night-atlas.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const source = process.argv[2];
if (!source) throw new Error('Usage: node scripts/build-cores-globes.mjs <solar-atlas.png>');
const rgb = file => sharp(file).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
const luma = (r, g, b) => r * .2126 + g * .7152 + b * .0722;
const quantiles = [.015, .12, .32, .52, .72, .91, .989];

async function sunPalette(appearance) {
  const swatches = [];
  for (const portrait of [false, true]) {
    const { data, info } = await rgb(`public/${paintedAsset(appearance, 'cores', { portrait })}`);
    const { width, height } = info;
    for (const { region: [x, y, rx, ry] } of getPaintedSubjects(1, portrait).slice(0, 3)) {
      for (let j = Math.floor((y - ry * .78) * height); j < (y + ry * .08) * height; j += 3) {
        for (let i = Math.floor((x - rx * .78) * width); i < (x + rx * .78) * width; i += 3) {
          if (Math.hypot((i / width - x) / rx, (j / height - y) / ry) > .78) continue;
          const p = (j * width + i) * 3, [r, g, b] = data.subarray(p, p + 3);
          swatches.push([r, g, b, luma(r, g, b)]);
        }
      }
    }
  }
  swatches.sort((a, b) => a[3] - b[3]);
  return quantiles.map(q => {
    const center = Math.floor(swatches.length * q);
    const bucket = swatches.slice(Math.max(0, center - 12), center + 13);
    return [0, 1, 2].map(c => bucket.reduce((sum, rgb) => sum + rgb[c], 0) / bucket.length);
  });
}

const input = await rgb(source);
const atlas = preparePeriodicGlobeAtlas(input.data, input.info);
const gray = Uint8Array.from({ length: atlas.info.width * atlas.info.height }, (_, i) => {
  const p = i * 3;
  return Math.round(luma(atlas.data[p], atlas.data[p + 1], atlas.data[p + 2]));
});
const ranked = gray.slice().sort();
const stops = quantiles.map(q => ranked[Math.floor(q * ranked.length)]);

for (const appearance of APPEARANCE_IDS) {
  const palette = await sunPalette(appearance);
  const colors = Array.from({ length: 256 }, (_, value) => {
    const upper = stops.findIndex((stop, i) => i > 0 && value <= stop);
    if (upper < 0) return palette.at(-1);
    const t = Math.max(0, Math.min(1, (value - stops[upper - 1]) / Math.max(1, stops[upper] - stops[upper - 1])));
    return palette[upper].map((color, c) => Math.round(palette[upper - 1][c] + (color - palette[upper - 1][c]) * t));
  });
  const paint = Buffer.alloc(gray.length * 3);
  for (let i = 0; i < gray.length; i++) paint.set(colors[gray[i]], i * 3);
  const output = `public/${coresGlobeAtlas(appearance)}`;
  await mkdir(path.dirname(output), { recursive: true });
  await sharp(paint, { raw: atlas.info }).webp({ quality: 95, effort: 5 }).toFile(output);
  console.log(`${appearance}: ${atlas.info.width}x${atlas.info.height}, registered to both Cores paintings`);
}
