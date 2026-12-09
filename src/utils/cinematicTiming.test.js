import test from 'node:test';
import assert from 'node:assert/strict';
import { shapePassageProgress, shapeScrollPassageProgress } from './cinematicTiming.js';

test('timed passages start gently and gain speed without dead zones', () => {
  const values = Array.from({ length: 21 }, (_, index) => shapePassageProgress(index / 20));
  assert.equal(values[0], 0);
  assert.equal(values[20], 1);
  const steps = values.slice(1).map((value, index) => value - values[index]);
  assert(steps.every((step, index) => step > 0 && (!index || step > steps[index - 1])));
});

test('native scrolling builds speed from either end without jumping on reversal', () => {
  const values = Array.from({ length: 21 }, (_, index) => shapeScrollPassageProgress(index / 20));
  assert.equal(values[0], 0);
  assert.equal(values[20], 1);
  const steps = values.slice(1).map((value, index) => value - values[index]);
  assert(steps.every((step, index) => step > 0 && Math.abs(step - steps.at(-1 - index)) < 1e-12));
  assert(steps[0] < steps[4] && steps[4] < steps[9]);
});
