import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { registerGateBacking } from './wallpaper-gate-backing.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');

test('gate backing continues the nearby paper without copying the stone or affecting distant scenery', async () => {
  const width = 240, height = 90;
  const clean = Buffer.alloc(width * height * 3, 24);
  const paint = Buffer.alloc(clean.length, 84);
  const near = Buffer.alloc(clean.length);
  const scene = Buffer.alloc(clean.length);
  const stone = Buffer.alloc(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 82; x < 158; x++) {
      const p = y * width + x;
      paint.fill(230, p * 3, p * 3 + 3);
      stone[p] = scene[p * 3 + 1] = 255;
    }
  }
  const { registered, contact } = await registerGateBacking({ sharp, paint, clean, near, scene, stone, width, height });
  const pixel = x => 45 * width + x;
  assert.equal(registered[pixel(16) * 3], 24);
  assert.equal(contact[pixel(16)], 0);
  assert.ok(Math.abs(registered[pixel(83) * 3] - 84) < 8);
  assert.ok(Math.abs(registered[pixel(78) * 3] - 84) < 8);
  assert.ok(contact[pixel(83)] > 240);
  assert.ok(registered[pixel(120) * 3] < 70);
});
