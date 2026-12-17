import assert from 'node:assert/strict';
import test from 'node:test';
import { APPEARANCE_IDS } from '../data/themeAppearance.js';
import { educationMoon } from './chronicleLayout.js';

test('the education marker has a registered moon in every seasonal composition', () => {
  for (const appearance of APPEARANCE_IDS) for (const portrait of [false, true]) {
    const [width, height] = portrait ? [390, 844] : [1440, 900];
    const moon = educationMoon(width, height, appearance, portrait);
    assert(moon.radius > 0 && moon.x > moon.radius && moon.x < width - moon.radius);
    assert(moon.y > moon.radius && moon.y < height - moon.radius);
  }
});
