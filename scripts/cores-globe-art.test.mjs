import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';
import { APPEARANCE_IDS } from '../src/data/themeAppearance.js';
import { coresGlobeAtlas } from '../src/data/coresGlobeArt.js';
import { WALLPAPER_RUNTIME_ASSETS, getWallpaperLayers } from '../src/data/wallpaperLayers.js';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');

test('Cores has an opaque periodic solar atlas for each appearance and both orientations', async () => {
  const hashes = new Set();
  for (const appearance of APPEARANCE_IDS) {
    const atlas = coresGlobeAtlas(appearance);
    const [season, mode = 'dark'] = appearance.split('-');
    assert(WALLPAPER_RUNTIME_ASSETS.includes(atlas));
    for (const shape of ['', '/portrait']) {
      assert.equal(getWallpaperLayers(`/cinematic/painted-v1/${season}/${mode}${shape}/cores.webp`).solarAtlas, atlas);
    }
    const raw = await readFile(`public/${atlas}`);
    const { width, height, hasAlpha } = await sharp(raw).metadata();
    assert.equal(width, height * 2);
    assert.equal(hasAlpha, false);
    hashes.add(createHash('sha256').update(raw).digest('hex'));
  }
  assert.equal(hashes.size, 8);
});
