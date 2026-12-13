import assert from 'node:assert/strict';
import test from 'node:test';
import { meridianGlobeSurface, meridianDayGlobeTone } from './meridianGlobe.js';

test('meridian turns through longitude while keeping its latitude and light fixed', () => {
  for (const [x, y] of [[0, 0], [.97, .03], [-.65, .4], [.19, -.94]]) {
    const first = meridianGlobeSurface(x, y);
    const quarter = meridianGlobeSurface(x, y, Math.PI / 2);
    assert.equal(quarter.v, first.v);
    assert.equal(quarter.light, first.light);
    assert(Math.abs((quarter.u - first.u + 1) % 1 - .25) < 1e-10);
    assert(Math.abs(meridianGlobeSurface(x, y, 2 * Math.PI).u - first.u) < 1e-10);
  }
});

test('longitude foreshortens toward the limb; daylight preserves light stock', () => {
  const frontArc = meridianGlobeSurface(.10, 0).u - meridianGlobeSurface(0, 0).u;
  const limbArc = meridianGlobeSurface(.98, 0).u - meridianGlobeSurface(.88, 0).u;
  assert(limbArc > frontArc * 2);
  const sunward = meridianGlobeSurface(.72, -.35), nightward = meridianGlobeSurface(-.82, .30);
  assert(meridianDayGlobeTone([.4, .4, .4], sunward) > meridianDayGlobeTone([.4, .4, .4], nightward));
  assert(meridianDayGlobeTone([.95, .95, .95], nightward) > .96);
});
