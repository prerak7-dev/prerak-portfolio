import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { getWallpaperLayers } from '../src/data/wallpaperLayers.js';
import { continuePaintBehindCliff } from './home-wallpaper-cliff.mjs';
import { foliageConfidence } from './home-wallpaper-foliage.mjs';
import { minimumPaperCoverage, registeredPaper, registerWallpaperPlates } from './wallpaper-register-plates.mjs';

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

test('all light Home paintings add foliage without moving any other part of the cliff or banks', async () => {
  const read = async path => sharp(await readFile(new URL(`../public/${path}`, import.meta.url)))
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const season of ['default', 'fall', 'spring', 'winter']) for (const suffix of ['', '/portrait']) {
    const key = `${season}/light${suffix}`;
    const { matte } = getWallpaperLayers(`/cinematic/painted-v1/${key}/home.webp`);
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

test('each dark Home crest reveals more of the clean sky without moving the orbit or nearer shores', async () => {
  for (const season of ['default', 'fall', 'spring', 'winter']) for (const suffix of ['', '/portrait']) {
    const key = `${season}/dark${suffix}`;
    const source = `cinematic/painted-v1/${key}/home.webp`;
    const assets = getWallpaperLayers(`/${source}`);
    const load = async path => sharp(await readFile(new URL(`../public/${path}`, import.meta.url))).toColourspace('srgb');
    const original = await load(source);
    const { width, height } = await original.metadata();
    const raw = async (path, alpha = false) => {
      const image = await load(path);
      return (alpha ? image.ensureAlpha() : image.removeAlpha()).resize(width, height, { fit: 'fill' }).raw().toBuffer();
    };
    const legacy = `cinematic/wallpaper-v2/${key}/home`;
    const [paint, rear, scene, shore, sky, tone, repairedScene, repairedShore, repairedSky, repairedRear] = await Promise.all([
      original.removeAlpha().raw().toBuffer(), raw(`${legacy}-rear-plate.webp`, true),
      raw(`${legacy}-scene-mattes.webp`, true), raw(`${legacy}-shore-mattes.webp`),
      raw(`${legacy}-clean-sky.webp`), raw(`${legacy}-rear-tone.webp`),
      raw(assets.sceneMatte, true), raw(assets.matte), raw(assets.sky), raw(assets.backing, true),
    ]);
    const { skyBacking } = registerWallpaperPlates({ paint, rear, scene, shore, sky, tone });
    let before = 0, after = 0, movedOtherLayer = false;
    for (let p = 0; p < width * height; p++) {
      const i = p * 3, j = p * 4;
      if (scene[j] !== repairedScene[j] || shore[i] !== repairedShore[i] || shore[i + 1] !== repairedShore[i + 1]) movedOtherLayer = true;
      if (scene[j + 2] < 22 || scene[j + 2] > 245) continue;
      // The sky reveals new paint where a twig or the gate used to cover it.
      // Compare the authored sky only where the mountain owns this edge.
      if (Math.abs(scene[j + 1] - repairedScene[j + 1]) > 3 || Math.abs(shore[i + 2] - repairedShore[i + 2]) > 4) continue;
      for (let c = 0; c < 3; c++) {
        before += Math.abs(skyBacking[i + c] - sky[i + c]);
        after += Math.abs(repairedSky[i + c] - sky[i + c]);
      }
    }
    assert(!movedOtherLayer, key);
    assert(after < before * .55, `Too much ridge pigment remains in the sky: ${key} (${after}/${before})`);
    const index = (x, y) => Math.round(y * height) * width + Math.round(x * width);
    const cliff = (x, y) => repairedShore[index(x, y) * 3 + 2];
    const rows = suffix ? [.56, .60, .66] : [.57, .63, .71];
    for (const y of rows) {
      assert.equal(cliff(.12, y), 255, `The solid wall must move with the ledge: ${key}`);
      const valleyX = suffix ? .216 : .165;
      assert.equal(cliff(valleyX, y), 0, `Distant scenery must not follow the cliff: ${key}`);
      const p = index(valleyX, y);
      if (scene[p * 4] || scene[p * 4 + 1] || shore[p * 3] || shore[p * 3 + 1]) continue;
      assert.deepEqual(repairedRear.subarray(p * 4, p * 4 + 3), paint.subarray(p * 3, p * 3 + 3),
        `The background past the cliff must retain its original paint: ${key}`);
    }
    assert.equal(cliff(.12, suffix ? .79 : .88), 0, `The cliff should fade out before the near bank: ${key}`);
  }
});
