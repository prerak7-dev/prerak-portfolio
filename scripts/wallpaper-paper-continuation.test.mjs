import assert from 'node:assert/strict';
import test from 'node:test';
import { continueWallpaperPaper } from './wallpaper-paper-continuation.mjs';

test('occluded paint never contributes color to the newly exposed paper', () => {
  const width = 49, height = 27;
  const paper = [27, 52, 93];
  const paint = Buffer.alloc(width * height * 3);
  const exclusion = Buffer.alloc(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const hidden = x >= 13 && x <= 35 && y >= 4 && y <= 21;
      exclusion[p] = hidden ? 255 : 0;
      paint.set(hidden ? [240, 147, 21] : paper, p * 3);
    }
  }
  const restored = continueWallpaperPaper(paint, exclusion, width, height);
  for (let p = 0; p < width * height; p++) assert.deepEqual([...restored.subarray(p * 3, p * 3 + 3)], paper);
});
