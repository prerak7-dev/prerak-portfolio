import test from 'node:test';
import assert from 'node:assert/strict';
import { indexMist, mistCoverage } from './mistCoverage.js';

test('the mist shortcut only skips filters on uniform, fully resolved regions', () => {
  const width = 35, height = 20;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) data[i * 4 + 3] = i % width < 16 ? 40 : 220;
  const bounds = indexMist({ data, width, height });
  const low = bounds(.1, .2, .3, .6);
  const high = bounds(.6, .2, .9, .6);
  assert.equal(mistCoverage(low, 4, false), 'solid');
  assert.equal(mistCoverage(high, 4, false), 'clear');
  assert.equal(mistCoverage(low, 4, true), 'clear');
  assert.equal(mistCoverage(high, 4, true), 'solid');
  assert.equal(mistCoverage(bounds(.4, .2, .6, .5), 4, false), 'mixed');
  assert.equal(mistCoverage(bounds(16 / width, .2, .7, .5), 4, true), 'mixed');
  assert.equal(mistCoverage(bounds(.7, .3, 1, .7), 4, false), 'mixed');
  assert.equal(mistCoverage(high, 7 * high.min, true), 'mixed');
});
