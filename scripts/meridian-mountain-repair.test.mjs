import test from 'node:test';
import assert from 'node:assert/strict';
import { leftGateRepairWeight, restoreMountainBehindGate } from './meridian-mountain-repair.mjs';

test('former gate pixels are replaced by registered ridge pigment in both orientations', () => {
  for (const portrait of [false, true]) {
    const width = 200, height = portrait ? 400 : 180;
    const donor = Buffer.alloc(width * height * 4, 255);
    const seasonal = Buffer.from(donor);
    const reference = Buffer.from(donor);
    const trace = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const ink = 35 + (x % 8) * 4 + (y % 6) * 3;
      const column = portrait ? .334 : .364;
      const oldEdge = Math.abs(x / width - column) < .014 && y / height > .535 && y / height < .586;
      const a = leftGateRepairWeight((x + .5) / width, (y + .5) / height, portrait);
      if (oldEdge && a === 1) trace.push(i);
      for (let c = 0; c < 3; c++) {
        donor[i + c] = ink + c * 10;
        reference[i + c] = ink + c * 5 + 17;
        seasonal[i + c] = reference[i + c] + (oldEdge ? 80 : 0);
      }
    }
    restoreMountainBehindGate(seasonal, donor, width, height, portrait);
    assert(trace.length > 25);
    assert(trace.every(i => [0, 1, 2].every(c => Math.abs(seasonal[i + c] - reference[i + c]) <= 1)));
    assert.deepEqual(seasonal.subarray(0, width * 4 * 40), reference.subarray(0, width * 4 * 40));
  }
});
