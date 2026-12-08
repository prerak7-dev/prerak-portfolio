import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { gateSealLandmark } from '../src/utils/gateSealMotion.js';
import { continueWallpaperPaper } from './wallpaper-paper-continuation.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const source = new URL('./cinematic-source/generated/gate-botanical-atlas-v1.png', import.meta.url);
const seasons = ['default', 'fall', 'spring', 'winter'];
const base = process.argv.find(arg => arg.startsWith('--base='))?.slice(7) || '5db8bb1';
const seasonOnly = process.argv.find(arg => arg.startsWith('--season='))?.slice(9);
const atlas = await sharp(await readFile(source)).ensureAlpha().png().toBuffer();
const { width: atlasWidth, height: atlasHeight } = await sharp(atlas).metadata();
const smooth = (lo, hi, value) => {
  const t = Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

for (const [index, season] of seasons.entries()) {
  if (seasonOnly && season !== seasonOnly) continue;
  const tileWidth = Math.floor(atlasWidth / 2), tileHeight = Math.floor(atlasHeight / 2);
  const tile = await sharp(atlas).extract({ left: index % 2 * tileWidth, top: (index >> 1) * tileHeight,
    width: tileWidth, height: tileHeight }).png().toBuffer();
  // Trim before resizing so all four stones use the original mechanism's diameter.
  const ornament = await sharp(tile).trim({ threshold: 15 }).png().toBuffer();
  for (const light of [false, true]) for (const portrait of [false, true]) {
    const file = `public/cinematic/painted-v1/${season}/${light ? 'light' : 'dark'}${portrait ? '/portrait' : ''}/home.webp`;
    const original = execFileSync('git', ['show', `${base}:${file}`], { maxBuffer: 16 * 1024 * 1024 });
    const { data: paint, info: { width, height } } = await sharp(original).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const landmark = gateSealLandmark(portrait);
    const size = Math.round(landmark.diameter * width);
    const x0 = Math.round(landmark.x * width - .5), y0 = Math.round(landmark.y * height - .5);
    const radius = size * 1.36, side = 2 * Math.ceil(radius + 12) + 1, center = (side - 1) / 2;
    const local = Buffer.alloc(side * side * 3), exclusion = Buffer.alloc(side * side);
    const indexAt = (x, y) => ((y0 + y - center) * width + x0 + x - center) * 3;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const p = y * side + x, i = indexAt(x, y), dx = x - center, dy = y - center;
      paint.copy(local, p * 3, i, i + 3);
      const disk = 1 - smooth(size * 1.02, size * 1.19, Math.hypot(dx, dy));
      const arms = (1 - smooth(size * .14, size * .28, Math.min(Math.abs(dx), Math.abs(dy))))
        * (1 - smooth(size * 1.16, radius, Math.max(Math.abs(dx), Math.abs(dy))));
      exclusion[p] = Math.round(255 * Math.max(disk, arms));
    }
    const stone = continueWallpaperPaper(local, exclusion, side, side);
    const above = Math.floor(center - radius), below = Math.ceil(center + radius);
    for (let y = above; y <= below; y++) for (let x = 0; x < side; x++) {
      const p = y * side + x, i = indexAt(x, y);
      const amount = exclusion[p] / 255;
      if (!amount) continue;
      const groove = 1 - smooth(size * .12, size * .34, Math.abs(x - center));
      const t = smooth(above, below, y);
      for (let c = 0; c < 3; c++) {
        const line = local[(above * side + x) * 3 + c] * (1 - t) + local[(below * side + x) * 3 + c] * t;
        const donor = stone[p * 3 + c] * (1 - groove) + line * groove;
        paint[i + c] = Math.round(paint[i + c] + (donor - paint[i + c]) * amount);
      }
    }
    const stamp = await sharp(ornament).resize(size, size, { fit: 'contain', background: '#0000' }).ensureAlpha().raw().toBuffer();
    const inset = center - Math.floor(size / 2);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const src = (y * size + x) * 4, dst = indexAt(inset + x, inset + y);
      const amount = stamp[src + 3] / 255;
      for (let c = 0; c < 3; c++) {
        const pigment = light ? stamp[src + c] * .96 + 8 : stamp[src + c];
        paint[dst + c] = Math.round(paint[dst + c] + (pigment - paint[dst + c]) * amount);
      }
    }
    const encoded = await sharp(paint, { raw: { width, height, channels: 3 } }).webp({ lossless: true, effort: 3 }).toBuffer();
    await writeFile(file, encoded);
    console.log(file);
  }
}
