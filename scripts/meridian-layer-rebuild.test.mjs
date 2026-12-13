import test from 'node:test';
import assert from 'node:assert/strict';
import { gateAreaWeights, removeGateAfterimage } from './meridian-layer-rebuild.mjs';
import { MERIDIAN_GATE_SCALE } from '../src/data/meridianHome.js';

test('the gate is downsampled with identical pixel footprints in both directions', () => {
  for (const size of [887, 941, 1672, 1774]) {
    const taps = gateAreaWeights(size, .5, .632);
    const centroid = i => taps[i].reduce((sum, [p, weight]) => sum + (p + .5) * weight, 0);
    for (const i of [Math.floor(size * .31), Math.floor(size * .51), Math.floor(size * .78)]) {
      assert(Math.abs(taps[i].reduce((sum, [, w]) => sum + w, 0) - 1) < 1e-8);
      assert(Math.abs((centroid(i + 90) - centroid(i)) - 90 / MERIDIAN_GATE_SCALE) < 1e-6);
    }
    assert(taps[0].length === 0, 'The transfer must not smear pixels past the source crop');
  }
});

test('an old gate highlight can be removed without changing the seasonal plate color', () => {
  const width = 200, height = 200;
  const donor = Buffer.alloc(width * height * 4, 40);
  const seasonal = Buffer.alloc(width * height * 4, 55);
  const index = (x, y) => (y * width + x) * 4;
  for (let y = 67; y < 103; y++) for (let x = 71; x <= 73; x++) {
    seasonal.fill(145, index(x, y), index(x, y) + 3);
  }
  for (let x = 76; x < 128; x++) seasonal.fill(142, index(x, 62), index(x, 62) + 3);
  for (let y = 98; y < 144; y++) for (let x = 43; x < 72; x++) {
    const t = Math.max(0, Math.min(1, (y / height - .457) / (.719 - .457)));
    const left = .363 - .129 * t * t * (3 - 2 * t);
    if (Math.abs(x / width - left) < .01) seasonal.fill(114, index(x, y), index(x, y) + 3);
  }
  removeGateAfterimage(seasonal, donor, width, height, false);
  assert.equal(seasonal[index(72, 90)], 55);
  assert.equal(seasonal[index(72, 90) + 3], 55);
  assert.equal(seasonal[index(18, 90)], 55);
  assert.equal(seasonal[index(98, 62)], 55, 'The repair includes the old arch across the sky');
  assert.equal(seasonal[index(48, 133)], 55, 'The diagonal footing is removed farther out in the valley');
});
