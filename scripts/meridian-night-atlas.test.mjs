import assert from 'node:assert/strict';
import test from 'node:test';
import { preparePeriodicGlobeAtlas, retainGroundedNightTerrain } from './meridian-night-atlas.mjs';

test('dark atlases trim the stretched borders, preserve native detail, and wrap without a jump', () => {
  const width = 400, height = 200;
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const inside = y >= 5 && y < height - 5 && x > 1 && x < width - 2;
    raw.fill(inside ? 30 + Math.round(x / 4) + y % 8 : 255, (y * width + x) * 3, (y * width + x) * 3 + 3);
  }
  const { data, info } = preparePeriodicGlobeAtlas(raw, { width, height });
  assert.equal(info.width, 2 * info.height);
  assert(!data.includes(255), 'no smeared outer pixels survive the crop');
  const seamDx = y => Math.abs(data[(y + 1) * info.width * 3 - 3] - data[y * info.width * 3]);
  assert(Math.max(...Array.from({ length: info.height }, (_, y) => seamDx(y))) <= 5, 'the longitudinal seam must not create a stripe');
  const center = Math.floor(info.height / 2) * info.width * 3 + Math.floor(info.width / 2) * 3;
  const sourceY = Math.floor((height - info.height) / 2) + Math.floor(info.height / 2);
  assert.equal(data[center], raw[(sourceY * width + 200) * 3], 'center pigment is copied at native resolution');
});

test('night terrain keeps grounded ridges without cutting sky-colored islands out of the globe', () => {
  const width = 16, height = 20, scene = Buffer.alloc(width * height * 4);
  const pixel = (x, y) => (y * width + x) * 4;
  for (let y = 8; y < height; y++) for (let x = 4; x < 12; x++) scene[pixel(x, y) + 2] = 220;
  scene.set([11, 27, 254, 198], pixel(7, 2));
  scene[pixel(7, 7) + 2] = 104;
  const cleaned = retainGroundedNightTerrain(scene, width, height);
  assert.deepEqual([...cleaned.subarray(pixel(7, 2), pixel(7, 2) + 4)], [11, 27, 0, 198]);
  assert(cleaned[pixel(7, 7) + 2] > 0);
  assert.equal(cleaned[pixel(7, 8) + 2], 220);
});
