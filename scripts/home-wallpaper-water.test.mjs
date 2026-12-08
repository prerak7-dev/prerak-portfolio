import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { getWallpaperLayers } from '../src/data/wallpaperLayers.js';
import { registerHomeGateWater } from './home-wallpaper-water.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');

test('a reflected upright moves without taking the horizontal ripple with it', () => {
  const width = 240, height = 135, size = width * height;
  const paint = Buffer.alloc(size * 3), rear = Buffer.alloc(size * 4, 255);
  const scene = Buffer.alloc(size * 4), shore = Buffer.alloc(size * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x, i = p * 3, j = p * 4;
    const water = y % 6 === 0 ? 142 : 72;
    paint.fill(water, i, i + 3);
    rear.fill(water, j, j + 3);
    scene[j + 1] = 175;
    scene[j + 3] = 255;
    if (y > .82 * height && Math.abs(x - 120) <= 2) paint.set([240, 184, 88], i);
  }
  registerHomeGateWater({ paint, rear, scene, shore, width, height });
  const p = (x, y) => (y * width + x) * 4;
  assert.equal(scene[p(85, 99) + 1], 175, 'The dry part of the gate is unchanged');
  assert.equal(scene[p(75, 120) + 1], 0, 'The water ripple belongs to the lake');
  assert(scene[p(120, 120) + 1] > 45, 'The reflected light belongs to the gate');
  assert(Math.abs(rear[p(120, 120)] - 142) < 8, 'The ripple continues beneath the reflected light');
});

test('every Home painting has a narrower water mask and keeps the solid gate registered', async () => {
  const read = async path => sharp(await readFile(new URL(`../public/${path}`, import.meta.url)))
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const season of ['default', 'fall', 'spring', 'winter']) for (const mode of ['dark', 'light']) {
    for (const orientation of ['', '/portrait']) {
      const key = `${season}/${mode}${orientation}`;
      const source = `/cinematic/painted-v1/${key}/home.webp`;
      const { sceneMatte } = getWallpaperLayers(source);
      const [before, after] = await Promise.all([read(`cinematic/wallpaper-v2/${key}/home-scene-mattes.webp`), read(sceneMatte)]);
      const { width, height } = before.info;
      let oldLake = 0, newLake = 0, oldCenter = 0, newCenter = 0, dryChanges = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (y < height * .74 && before.data[i + 1] !== after.data[i + 1]) dryChanges++;
        if (y < height * .85) continue;
        oldLake += before.data[i + 1];
        newLake += after.data[i + 1];
        if (Math.abs(x / width - (orientation ? .516 : .5)) < .013 && y < height * .92) {
          oldCenter += before.data[i + 1];
          newCenter += after.data[i + 1];
        }
      }
      assert(dryChanges < width * height * .055, `Only the edge band of the dry gate should change: ${key}`);
      const seal = (Math.floor(height * (orientation ? .621 : .548)) * width
        + Math.floor(width * (orientation ? .516 : .5))) * 4;
      assert(after.data[seal + 1] >= 250, `The seal is still opaque on the gate plane: ${key}`);
      assert(newLake < oldLake * .83, `Too much lake still follows the gate: ${key}`);
      assert(newCenter > oldCenter * .55, `The central reflection must still follow the gate: ${key}`);
    }
  }
});
