import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { SATELLITE_GLOBE_RUNTIME_ASSETS, satelliteGlobeTurn } from './satelliteGlobeArt.js';

test('every appearance has a seasonal spherical atlas in the production asset list', () => {
  assert.equal(new Set(SATELLITE_GLOBE_RUNTIME_ASSETS).size, 8);
  for (const asset of SATELLITE_GLOBE_RUNTIME_ASSETS) {
    assert(existsSync(new URL(`../../public/${asset}`, import.meta.url)), asset);
  }
});

test('each satellite makes a continuous closed longitude rotation', () => {
  for (const [group, periods] of [['cores', [22, 25, 21, 27, 31]], ['projects', [38, 45, 34]], ['experience', [37, 43, 34, 39, 46]]]) {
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
