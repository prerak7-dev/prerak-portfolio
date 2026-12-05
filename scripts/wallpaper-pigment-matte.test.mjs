import test from 'node:test';
import assert from 'node:assert/strict';
import { fitPigmentMatte } from './wallpaper-pigment-matte.mjs';

const decode = byte => {
  const s = byte / 255;
  return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
};
const encode = s => Math.round(255 * (s <= .0031308 ? s * 12.92 : 1.055 * s ** (1 / 2.4) - .055));

function fixture(ink, paper) {
  const width = 27, height = 14;
  const backing = new Uint8Array(width * height * 3);
  const paint = new Uint8Array(backing.length);
  const seed = new Uint8Array(width * height);
  const core = new Uint8Array(seed.length);
  const support = new Uint8Array(seed.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      // The guide is intentionally offset from a serrated painted edge.
      const truth = x < 10 ? 1 : x === 10 || (x === 11 && y % 2 === 0) ? .42 : 0;
      seed[pixel] = x < 12 ? 255 : x < 13 ? 160 : 0;
      core[pixel] = x < 8 ? 255 : 0;
      support[pixel] = x < 15 ? 90 : 0;
      for (let c = 0; c < 3; c++) {
        backing[pixel * 3 + c] = paper[c];
        paint[pixel * 3 + c] = encode(decode(paper[c]) * (1 - truth) + decode(ink[c]) * truth);
      }
    }
  }
  return fitPigmentMatte({ paint, backing, seed, core, support, width, height });
}

for (const [label, ink, paper] of [
  ['pale ink on dark paper', [218, 187, 134], [38, 34, 32]],
  ['dark ink on light paper', [47, 39, 36], [221, 220, 213]],
]) {
  test(`matte follows the pigment rather than a straight guide: ${label}`, () => {
    const matte = fixture(ink, paper);
    assert.equal(matte[5], 255, 'opaque ink remains opaque');
    assert(Math.abs(matte[10] / 255 - .42) < .04, 'recover mixed coverage in linear light');
    assert(Math.abs(matte[11] / 255 - .42) < .04, 'keep the uneven painted extension');
    assert.equal(matte[27 + 11], 0, 'do not fill an adjacent gap with the same guide opacity');
    assert.equal(matte[12], 0, 'remove paper pixels inside the soft part of the guide');
    assert.equal(matte[20], 0, 'leave unowned pixels alone');
  });
}
