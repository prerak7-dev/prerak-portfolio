import assert from 'node:assert/strict';
import test from 'node:test';
import { matchRearTone } from './wallpaper-rear-tone.mjs';

test('match the exposed rear to surrounding night paint without sampling the old shadow', () => {
  const width = 128, height = 80;
  const paint = Buffer.alloc(width * height * 3);
  const clean = Buffer.alloc(paint.length);
  const guard = Buffer.alloc(width * height);
  const at = (x, y) => y * width + x;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = at(x, y);
      const occluded = x > 47 && x < 80;
      guard[pixel] = occluded ? 255 : 0;
      const texture = (x + y) % 3;
      paint.set(occluded ? [4, 5, 7] : [57 + texture, 64 + texture, 76 + texture], pixel * 3);
      clean.set([40 + texture, 43 + texture, 52 + texture], pixel * 3);
    }
  }
  const matched = matchRearTone({ paint, clean, guard, width, height });
  assert.deepEqual([...matched.subarray(at(60, 40) * 3, at(60, 40) * 3 + 3)], [58, 65, 77]);
  assert.deepEqual(matched.subarray(0, 3), clean.subarray(0, 3), 'do not alter unoccluded artwork');
  assert.equal(matched[at(61, 40) * 3] - matched[at(60, 40) * 3], 1, 'keep the backing paper grain');
});
