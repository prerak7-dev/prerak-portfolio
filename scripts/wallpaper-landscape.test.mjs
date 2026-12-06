import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { getWallpaperLayers } from '../src/data/wallpaperLayers.js';
import { APPEARANCE_IDS, paintedAsset } from '../src/data/themeAppearance.js';
import { extendFieldSky, registerFieldHorizon } from './wallpaper-field-horizon.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const load = async path => sharp(await readFile(new URL(`../public/${path}`, import.meta.url)))
  .removeAlpha().raw().toBuffer({ resolveWithObject: true });

test('Field Notes tracks the painted crest and replaces its old position with sky', () => {
  const width = 60, height = 600;
  const paint = Buffer.alloc(width * height * 3);
  const seed = Buffer.alloc(width * height);
  const orbit = Buffer.alloc(seed.length);
  const crest = x => 360 - Math.floor(Math.abs(30 - x) / 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x;
    paint.fill(y >= crest(x) ? 38 : 168, p * 3, p * 3 + 3);
    if (y >= crest(x) + 6) seed[p] = 255;
  }
  const fitted = registerFieldHorizon(paint, seed, width, height);
  const restored = Buffer.from(paint);
  extendFieldSky(paint, restored, orbit, width, height, fitted);
  for (let x = 0; x < width; x++) {
    const p = crest(x) * width + x;
    assert(fitted.matte[p] >= 215, 'The original crest must travel with the foreground');
    assert(restored[p * 3] > 145, 'Revealing the old crest must expose sky, not a second ridge');
  }
});

test('Field Notes and Contact have a single opaque landscape below their horizons', async () => {
  for (const theme of APPEARANCE_IDS) for (const portrait of [false, true]) for (const chapter of ['field', 'surface']) {
    const source = paintedAsset(theme, chapter, { portrait });
    const { matte, sceneMatte } = getWallpaperLayers(`/${source}`);
    const [ground, sky] = await Promise.all([load(matte), load(sceneMatte)]);
    const { width, height } = ground.info;
    const solidGround = Math.floor(height * (chapter === 'field' ? .73 : .64)) * width * 3;
    for (let p = 0; p < ground.data.length; p += 3) {
      if (ground.data[p] || ground.data[p + 1] || sky.data[p + 1] || sky.data[p + 2]) {
        assert.fail(`Found a second landscape plane: ${source}`);
      }
      if (p >= solidGround && (ground.data[p + 2] !== 255 || sky.data[p] !== 0)) {
        assert.fail(`Landscape is not a continuous, exclusive foreground: ${source}`);
      }
    }
    assert.equal(ground.data[Math.floor(width / 2) * 3 + 2], 0, source);
    assert(sky.data.some((value, index) => index % 3 === 0 && value > 200), `Missing celestial plane: ${source}`);
  }
});
