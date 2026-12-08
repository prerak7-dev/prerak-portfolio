import test from 'node:test';
import assert from 'node:assert/strict';
import { GATE_SEAL_ART_EXTENT, gateSealCircleCoverage } from './gateSealArtwork.js';

test('the generated cross and foliage stay inside the rotating stone rim', () => {
  for (let step = 0; step < 240; step++) {
    const angle = step / 240 * Math.PI * 2;
    const x = Math.cos(angle), y = Math.sin(angle);
    assert.equal(gateSealCircleCoverage(x * .93, y * .93), 1);
    assert.equal(gateSealCircleCoverage(x * GATE_SEAL_ART_EXTENT, y * GATE_SEAL_ART_EXTENT), 0);
  }
  assert.equal(gateSealCircleCoverage(0, 0), 1);
  assert.equal(gateSealCircleCoverage(0, 1.1), 0, 'No old pointed gate seam can rotate with the seal');
});

test('the native rim feathers gradually with slight variation around the edge', () => {
  const samples = Array.from({ length: 120 }, (_, step) => {
    const angle = step / 120 * Math.PI * 2;
    return gateSealCircleCoverage(Math.cos(angle) * .986, Math.sin(angle) * .986);
  });
  assert(Math.max(...samples) - Math.min(...samples) > .12);
  assert(samples.every(alpha => alpha > .25 && alpha < .75));
});
