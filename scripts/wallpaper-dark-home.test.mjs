import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { getWallpaperLayers, sourceHomeLayers } from '../src/data/wallpaperLayers.js';
import { continuePaintBehindCliff } from './home-wallpaper-cliff.mjs';
import { foliageConfidence } from './home-wallpaper-foliage.mjs';
import { retainGroundedNightTerrain } from './meridian-night-atlas.mjs';
import { minimumPaperCoverage, registeredPaper } from './wallpaper-register-plates.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');

test('cliff foliage selects anchored twig and leaf pigment, not surrounding scenery', () => {
  assert(foliageConfidence(29, 26, 22, 129, 132, 135, 1, 0) > .95);
  assert(foliageConfidence(194, 104, 34, 123, 127, 132, 0, 1) > .95);
  assert(foliageConfidence(183, 100, 143, 121, 124, 137, 0, 1) > .95);
  assert.equal(foliageConfidence(194, 104, 34, 123, 127, 132, 0, 0), 0);
  assert.equal(foliageConfidence(115, 118, 121, 127, 131, 134, 0, 1), 0);
  assert(foliageConfidence(224, 218, 204, 221, 224, 232, .75, 1, true) > .6);
  assert.equal(foliageConfidence(224, 218, 204, 224, 218, 204, .75, 1, true), 0);
});

test('all light Home source paintings add foliage without moving the rest of the cliff or banks', async () => {
  const read = async path => sharp(await readFile(new URL(`../public/${path}`, import.meta.url)))
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const season of ['default', 'fall', 'spring', 'winter']) for (const suffix of ['', '/portrait']) {
    const key = `${season}/light${suffix}`;
    const { matte } = sourceHomeLayers(key);
    const [before, after] = await Promise.all([read(`cinematic/wallpaper-v2/${key}/home-shore-mattes.webp`), read(matte)]);
    const { width, height } = before.info;
    const sx = width / (suffix ? 887 : 1672), sy = height / (suffix ? 1774 : 941);
    const boxes = suffix ? [[7, 805, 76, 924], [125, 887, 179, 955]] : [[27, 378, 112, 467], [188, 426, 288, 503]];
    const bounds = boxes.map(([x0, y0, x1, y1]) => [Math.round(x0 * sx), Math.round(y0 * sy), Math.round(x1 * sx), Math.round(y1 * sy)]);
    const inCanopy = (x, y) => suffix
      ? x < 293 * sx && y >= 353 * sy && y <= 903 * sy
      : x < 309 * sx && y <= 445 * sy;
    let attached = 0, canopy = 0;
    for (let i = 0; i < before.data.length; i += 3) {
      if (before.data[i] !== after.data[i] || before.data[i + 1] !== after.data[i + 1]) assert.fail(`Bank mask changed: ${key}`);
      if (before.data[i + 2] === after.data[i + 2]) continue;
      const x = (i / 3) % width, y = Math.floor(i / (3 * width));
      const atLedge = bounds.some(([x0, y0, x1, y1]) => x >= x0 && x < x1 && y >= y0 && y < y1);
      if ((!atLedge && !inCanopy(x, y)) || after.data[i + 2] < before.data[i + 2]) {
        assert.fail(`An unrelated cliff pixel changed: ${key} (${x}, ${y})`);
      }
      if (after.data[i + 2] > before.data[i + 2] + 30) {
        if (atLedge) attached++;
        else canopy++;
      }
    }
    assert(attached > 25, `Missing fine foliage: ${key}`);
    assert(canopy > 25, `Missing tree canopy: ${key}`);
  }
});

test('a fitted edge can reveal its authored color without changing the neutral pose', () => {
  for (const [paint, sky] of [[.14, .026], [.02, .16], [0, .13], [1, .3]]) {
    const coverage = minimumPaperCoverage(paint, sky);
    assert(Math.abs(registeredPaper(paint, sky, coverage) - sky) < 1e-8);
    const ink = (paint - sky * (1 - coverage)) / coverage;
    assert(ink >= -1e-8 && ink <= 1 + 1e-8);
  }
});

test('the cliff reveal continues the paint beside it without borrowing another foreground', () => {
  const width = 96;
  const paint = Buffer.alloc(width * 4 * 3, 147);
  const restored = Buffer.alloc(paint.length, 65);
  const face = Buffer.alloc(width * 4, 255);
  const occupied = Buffer.alloc(face.length);
  const left = 2 * width + 31;
  occupied[3 * width + 41] = 255;
  continuePaintBehindCliff(paint, restored, occupied, width, {
    face, edge: [33, 33, 33, 33], start: 0, end: 4, blendEnd: 1, xScale: 1,
  });
  assert.equal(restored[left * 3], 147);
  assert.equal(restored[(left + width) * 3], 65);
});

test('each dark Meridian Home plate keeps the globe behind grounded ridges', async () => {
  const read = async path => sharp(await readFile(new URL(`../public/${path}`, import.meta.url)))
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const season of ['default', 'fall', 'spring', 'winter']) for (const suffix of ['', '/portrait']) {
    const key = `${season}/dark${suffix}`;
    const { sceneMatte } = getWallpaperLayers(`/cinematic/painted-v1/${key}/home-meridian.webp`);
    const [scene, night] = await Promise.all([
      read(`cinematic/wallpaper-v3/${key}/home-meridian-scene-mattes.webp`), read(sceneMatte),
    ]);
    const { width, height } = scene.info;
    assert.equal(night.info.width, width, key);
    assert.equal(night.info.height, height, key);
    const expected = retainGroundedNightTerrain(scene.data, width, height, suffix ? 14 : 10);
    assert(night.data.equals(expected), `Night terrain must change only the grounded ridge channel: ${key}`);
  }
});
