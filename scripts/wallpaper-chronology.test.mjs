import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { getWallpaperLayers, getWallpaperMoon } from '../src/data/wallpaperLayers.js';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const read = async path => sharp(await readFile(new URL(`../public/${path}`, import.meta.url)))
  .removeAlpha().raw().toBuffer({ resolveWithObject: true });

test('every chronology painting has one registered lunar disk and one full landscape foreground', async () => {
  for (const season of ['default', 'fall', 'spring', 'winter']) {
    for (const mode of ['dark', 'light']) {
      for (const suffix of ['', '/portrait']) {
        const source = `/cinematic/painted-v1/${season}/${mode}${suffix}/chronology.webp`;
        const assets = getWallpaperLayers(source);
        assert.equal(assets.solarAtlas, `cinematic/satellite-globe-v1/${season}-${mode}.webp`);
        const [cx, cy, rx, ry] = getWallpaperMoon(source);
        const [scene, shore] = await Promise.all([read(assets.sceneMatte), read(assets.matte)]);
        const { width, height } = scene.info;
        const i = (x, y) => 3 * (Math.round(y * height) * width + Math.round(x * width));
        assert.equal(scene.data[i(cx, cy) + 2], 255, source);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          assert.equal(scene.data[i(cx + dx * rx * 1.14, cy + dy * ry * 1.14) + 2], 0, source);
        }
        for (const [x, y] of suffix ? [[.232, .825], [.523, .831], [.791, .835]]
          : [[.2545, .800], [.540, .836], [.785, .847]]) {
          assert(shore.data[i(x, y) + 2] > 200, `A spire must move with its reflection: ${source}`);
        }
        const openWater = i(0, suffix ? .88 : .90);
        for (let p = 0; p < scene.data.length; p += 3) {
          assert(scene.data[p + 1] === 0 && shore.data[p] === 0 && shore.data[p + 1] === 0,
            `Everything below the horizon must share one depth: ${source}`);
          if (p >= openWater && (shore.data[p + 2] !== 255 || scene.data[p] !== 0 || scene.data[p + 2] !== 0)) {
            assert.fail(`The foreground must include all water and terrain: ${source}`);
          }
        }
      }
    }
  }
});
