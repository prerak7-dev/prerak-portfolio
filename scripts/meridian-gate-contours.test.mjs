import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { MERIDIAN_GATE_CONTOURS } from '../src/data/meridianGateContours.js';
import { WALLPAPER_RUNTIME_ASSETS } from '../src/data/wallpaperLayers.js';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');

for (const [orientation, { asset, leaves, bounds }] of Object.entries(MERIDIAN_GATE_CONTOURS)) {
  test(`${orientation} gate uses different cuts for its carved crown, ribs and sill`, async () => {
    assert(WALLPAPER_RUNTIME_ASSETS.includes(asset));
    const { data, info } = await sharp(`public/${asset}`).raw().toBuffer({ resolveWithObject: true });
    const [x, y, w, h] = bounds;
    const pixel = (px, py, channel) => data[(Math.floor((py - y) / h * info.height) * info.width + Math.floor((px - x) / w * info.width)) * 3 + channel];
    const middle = (leaves[0][1] + leaves[1][1]) * .5;
    for (const [channel, [hinge, free, nearCrown, farCrown, nearSill, farSill]] of leaves.entries()) {
      const rib = hinge + .12 * (free - hinge);
      const stone = hinge + .65 * (free - hinge);
      const mid = (nearCrown + nearSill) * .5;
      assert(pixel(stone, mid, channel) > 240);
      assert(pixel(rib, farCrown + (nearCrown - farCrown) * .25, channel) < 8, 'the opening leaves the stair-stepped crown intact');
      assert(pixel(rib, farSill - (farSill - nearSill) * .18, channel) < 8, 'the leaf follows the tapered sill');
      assert(pixel(middle, mid, 2) > 240, 'the natural seam connects both doors to the throat');
    }
  });
}
