import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { getWallpaperLayers } from '../src/data/wallpaperLayers.js';
import { APPEARANCE_IDS, paintedAsset } from '../src/data/themeAppearance.js';
import { extendContactSunSky, extendHorizonSky, registerContactWaterline, registerPaintedCrest } from './wallpaper-horizon.mjs';
import { continueWallpaperPaper } from './wallpaper-paper-continuation.mjs';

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
  const fitted = registerPaintedCrest(paint, seed, width, height);
  const restored = Buffer.from(paint);
  extendHorizonSky(paint, restored, orbit, width, height, fitted);
  for (let x = 0; x < width; x++) {
    const p = crest(x) * width + x;
    assert(fitted.matte[p] >= 215, 'The original crest must travel with the foreground');
    assert(restored[p * 3] > 145, 'Revealing the old crest must expose sky, not a second ridge');
  }
});

test('the Contact waterline moves with the sea and leaves clean sky behind', () => {
  const width = 112, height = 562;
  const paint = Buffer.alloc(width * height * 3, 56);
  paint.fill(220, 218 * width * 3, 221 * width * 3);
  paint.fill(92, 221 * width * 3);
  const waterline = registerContactWaterline(paint, width, height, false);
  const restored = continueWallpaperPaper(paint, waterline.matte, width, height);
  const orbit = Buffer.alloc(width * height);
  extendHorizonSky(paint, restored, orbit, width, height, waterline);
  for (let p = 218 * width; p < 221 * width; p++) {
    assert.equal(waterline.matte[p], 255);
    assert.equal(restored[p * 3], 56);
  }
  const { sx, sy } = waterline.sun;
  const sun = (sy * width + sx) * 3;
  restored.fill(20, sun, sun + 3);
  extendContactSunSky(paint, restored, orbit, width, waterline);
  assert.equal(waterline.sun.matte[sun / 3], 255, 'The sun has its own opaque center');
  assert.equal(waterline.matte[sun / 3], 0, 'The water cannot carry a copy of the sun');
  assert.equal(restored[sun], 56, 'The exposed sky must not retain a circular shadow');
});

test('Cores, Case Studies, and Field Notes have one landscape plane; Contact registers the shore separately', async () => {
  for (const theme of APPEARANCE_IDS) for (const portrait of [false, true]) for (const chapter of ['cores', 'systems', 'field', 'surface']) {
    const source = paintedAsset(theme, chapter, { portrait });
    const { matte, sceneMatte, water } = getWallpaperLayers(`/${source}`);
    const [ground, sky] = await Promise.all([load(matte), load(sceneMatte)]);
    const { width, height } = ground.info;
    const belowHorizon = { cores: .81, systems: .92, field: .73, surface: .64 }[chapter];
    const solidGround = Math.floor(height * belowHorizon) * width * 3;
    for (let p = 0; p < ground.data.length; p += 3) {
      if (ground.data[p + 1] || sky.data[p + 1] || (chapter !== 'surface' && (ground.data[p] || sky.data[p + 2]))) {
        assert.fail(`Found an unexpected landscape plane: ${source}`);
      }
      if (p >= solidGround && (ground.data[p + 2] !== 255 || sky.data[p] !== 0 || sky.data[p + 2] !== 0)) {
        assert.fail(`Landscape is not a continuous, exclusive foreground: ${source}`);
      }
    }
    assert.equal(ground.data[Math.floor(width / 2) * 3 + 2], 0, source);
    assert(sky.data.some((value, index) => index % 3 === 0 && value > 200), `Missing celestial plane: ${source}`);
    if (chapter === 'cores') {
      const suns = portrait ? [[.198, .685], [.501, .657], [.800, .685]]
        : [[.201, .696], [.503, .680], [.803, .679]];
      for (const [x, y] of suns) {
        const p = (Math.round(y * height) * width + Math.round(x * width)) * 3;
        assert(sky.data[p] > 230 && ground.data[p + 2] === 0, `A solar disk was baked into the landscape: ${source}`);
      }
    }
    if (chapter === 'systems') {
      const index = (x, y) => (Math.round(y * height) * width + Math.round(x * width)) * 3;
      const highShore = source.includes('/light/') && !source.includes('/winter/');
      const tower = portrait ? index(.707, highShore ? .825 : .844) : index(.770, .864);
      const satellite = portrait ? index(.87, .58) : index(.82, .37);
      assert(ground.data[tower + 2] > 220 && sky.data[tower] < 35, `Tower and trail must share the landscape: ${source}`);
      assert(sky.data[satellite] > 225 && ground.data[satellite + 2] === 0, `Satellite must remain independent: ${source}`);
    }
    if (water) {
      const sun = 3 * (Math.round(height * (portrait ? .576 : .375)) * width + Math.round(width * (portrait ? .680 : .698)));
      assert.equal(sky.data[sun + 2], 255, `Missing intermediate sun plane: ${source}`);
      assert.equal(sky.data[sun], 0, `Sun must be independent of the satellite: ${source}`);
      assert.equal(ground.data[sun + 2], 0, `Sun must be independent of the water: ${source}`);
      const row = y => ground.data.subarray(y * width * 3, (y + 1) * width * 3);
      assert(!row(Math.floor(height * (portrait ? .67 : .51))).some((value, index) => index % 3 === 0 && value), source);
      assert(row(height - 1).every((value, index) => index % 3 !== 0 || value === 255), source);
      const { info, data } = await load(water);
      assert.equal(info.width, width);
      assert.equal(info.height, height);
      assert(data.some((value, index) => index % 3 === 0 && value !== 128), `Missing painted water behind ${source}`);
    }
  }
});
