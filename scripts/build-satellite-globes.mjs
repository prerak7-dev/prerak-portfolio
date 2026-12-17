import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { APPEARANCE_IDS } from '../src/data/themeAppearance.js';
import { caseStudyMoonAsset } from '../src/data/caseStudyArt.js';
import { meridianEclipseAsset } from '../src/data/meridianHome.js';
import { satelliteGlobeAtlas } from '../src/data/satelliteGlobeArt.js';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const luma = ([r, g, b]) => Math.round(.2126 * r + .7152 * g + .0722 * b);
const quantiles = [.015, .1, .26, .43, .60, .76, .91, .988];
const clamp = x => Math.max(0, Math.min(255, Math.round(x)));

// Keep the full, periodic painted surface of the Home atlas, but register its
// tonal range to the smaller moon's original seasonal pigment.
for (const appearance of APPEARANCE_IDS) {
  const moon = await sharp(`public/${caseStudyMoonAsset(appearance)}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const swatches = [];
  const { width, height } = moon.info;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (Math.hypot((x + .5) / width - .5, (y + .5) / height - .5) > .425) continue;
    const i = (y * width + x) * 4;
    if (moon.data[i + 3] < 248) continue;
    const rgb = [...moon.data.subarray(i, i + 3)];
    swatches.push({ rgb, value: luma(rgb) });
  }
  swatches.sort((a, b) => a.value - b.value);
  const palette = quantiles.map(q => {
    const middle = Math.floor(q * swatches.length);
    const band = swatches.slice(Math.max(0, middle - 36), middle + 36);
    return [0, 1, 2].map(c => band.reduce((sum, { rgb }) => sum + rgb[c], 0) / band.length);
  });

  const atlas = await sharp(`public/${meridianEclipseAsset(appearance)}`).resize(512, 256, { fit: 'fill' })
    .toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const histogram = new Uint32Array(256);
  for (let i = 0; i < atlas.data.length; i += 3) histogram[luma(atlas.data.subarray(i, i + 3))]++;
  const cumulative = histogram.reduce((all, value, i) => (all.push(value + (all[i - 1] || 0)), all), []);
  const stops = quantiles.map(q => cumulative.findIndex(n => n >= q * atlas.info.width * atlas.info.height));
  const ramp = Array.from({ length: 256 }, (_, shade) => {
    const end = stops.findIndex((stop, i) => i > 0 && shade <= stop);
    if (end < 0) return palette.at(-1);
    const t = Math.max(0, Math.min(1, (shade - stops[end - 1]) / Math.max(1, stops[end] - stops[end - 1])));
    return palette[end - 1].map((value, c) => value + (palette[end][c] - value) * t);
  });
  for (let i = 0; i < atlas.data.length; i += 3) {
    const shade = luma(atlas.data.subarray(i, i + 3));
    for (let c = 0; c < 3; c++) atlas.data[i + c] = clamp(ramp[shade][c] + .24 * (atlas.data[i + c] - shade));
  }
  const output = `public/${satelliteGlobeAtlas(appearance)}`;
  await mkdir(dirname(output), { recursive: true });
  await sharp(atlas.data, { raw: atlas.info }).webp({ quality: 91, effort: 5 }).toFile(output);
}
