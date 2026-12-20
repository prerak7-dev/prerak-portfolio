import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { SATELLITE_GLOBE_RUNTIME_ASSETS, satelliteGlobeTurn } from './satelliteGlobeArt.js';
import { satelliteGold, satelliteSun } from './satelliteLight.js';
import { solarShadow } from './coresGlobeArt.js';
import { SEASONS } from './themeAppearance.js';

test('each season carries its own gold through the day/night handoff', () => {
  for (const season of SEASONS) {
    const [r, g, b] = satelliteGold(season);
    assert(r === 1 && r > g && g > b && b > 0);
    assert.deepEqual(satelliteGold(season + '-light'), [r, g, b]);
  }
  assert.equal(new Set(SEASONS.map(s => satelliteGold(s).join())).size, SEASONS.length);
  assert.equal(new Set(SEASONS.map(s => solarShadow(s).join())).size, SEASONS.length);
});

test('satellites face the scene light in screen space on wide and portrait layouts', () => {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const bearing = (group, x, y) => {
      const vector = satelliteSun(group, w * x, h * y, w, h);
      assert(Math.abs(Math.hypot(...vector) - 1) < 1e-6);
      return vector.map(Math.sign);
    };
    assert.deepEqual(bearing('experience', .8, .2), [-1, 1]);
    assert.deepEqual(bearing('experience', .2, .8), [1, -1]);
    assert.deepEqual(bearing('cores', .75, .3), [-1, 1]);
    assert.deepEqual(bearing('projects', .25, .5), [1, w < h ? 1 : -1]);
    bearing('cores', .5, .7);
  }
});

test('every appearance has a seasonal spherical atlas in the production asset list', () => {
  assert.equal(new Set(SATELLITE_GLOBE_RUNTIME_ASSETS).size, 8);
  for (const asset of SATELLITE_GLOBE_RUNTIME_ASSETS) {
    assert(existsSync(new URL(`../../public/${asset}`, import.meta.url)), asset);
  }
});

test('each satellite makes a continuous closed longitude rotation', () => {
  for (const [group, periods] of [
    ['cores', [22, 25, 21, 27, 31]], ['projects', [38, 45, 34]], ['experience', [37, 43, 34, 39, 46]],
    ['navigation', [20, 23, 19, 21, 25, 22, 24]], ['github', [31]],
  ]) {
    const start = periods.map((_, index) => satelliteGlobeTurn(group, index, 0));
    assert.equal(new Set(start).size, periods.length);
    periods.forEach((period, index) => {
      const turn = time => satelliteGlobeTurn(group, index, time);
      assert.notEqual(turn(.5), turn(0));
      assert(Math.abs(Math.cos(turn(period - .0001)) - Math.cos(turn(period + .0001))) < .001);
      assert(Math.abs(Math.sin(turn(period - .0001)) - Math.sin(turn(period + .0001))) < .001);
    });
  }
});
