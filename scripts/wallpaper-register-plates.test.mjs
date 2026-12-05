import assert from 'node:assert/strict';
import test from 'node:test';
import { registeredPaper, registerWallpaperPlates } from './wallpaper-register-plates.mjs';

test('tone is physically bounded at either contrast polarity and preserves paint at the neutral offset', () => {
  for (const [paint, rear] of [[.12, .85], [.89, .11]]) {
    for (const a of [0, .01, .3, .8, 1]) {
      const b = registeredPaper(paint, rear, a);
      if (a === 0) { assert.equal(b, paint); continue; }
      const pigment = (paint - b * (1 - a)) / a;
      assert(pigment >= -1e-10 && pigment <= 1 + 1e-10);
      assert(Math.abs(b * (1 - a) + pigment * a - paint) < 1e-10);
    }
  }
});

test('registered textures store combined coverage and keep uncovered paint unchanged', () => {
  const paint = Buffer.from([30, 55, 80, 215, 193, 180]);
  const rear = Buffer.from([180, 175, 170, 255, 65, 40, 25, 255]);
  const shore = Buffer.from([0, 0, 0, 128, 0, 0]);
  const scene = Buffer.from([0, 0, 0, 255, 0, 128, 255, 255]);
  const { backing, skyBacking } = registerWallpaperPlates({ paint, rear, scene, shore, sky: paint });
  assert.deepEqual([...backing.subarray(0, 4)], [30, 55, 80, 128]);
  assert.deepEqual([...skyBacking.subarray(0, 3)], [30, 55, 80]);
  assert.equal(backing[7], 223);
});

test('the compact paper encoding is neutral where no layers cover the source', () => {
  const paint = Buffer.from([52, 116, 85, 50, 25, 140]);
  const rear = Buffer.from([255, 255, 255, 255, 80, 85, 70, 255]);
  const scene = Buffer.from([0, 0, 0, 255, 255, 0, 0, 255]);
  const shore = Buffer.alloc(paint.length);
  const { backing } = registerWallpaperPlates({ paint, rear, scene, shore, delta: true });
  assert.deepEqual([...backing.subarray(0, 4)], [128, 128, 128, 128]);
  assert(backing[4] > 128 && backing[5] > 128 && backing[6] < 128);
  assert.equal(backing[7], 255);
});
