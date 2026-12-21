import test from 'node:test';
import assert from 'node:assert/strict';
import { courierPose, flightBeat, drawCourier } from './courierFlight.js';

test('the courier banks continuously when departure interrupts arrival', () => {
  const rest = courierPose(1);
  assert.equal(Math.abs(rest.x) + Math.abs(rest.y) + Math.abs(rest.tilt), 0);
  assert.equal(rest.scale, 1);
  for (const t of [0, .2, .55, .91, 1]) {
    const leaving = courierPose(t);
    const first = courierPose(0, leaving);
    for (const key in first) assert.equal(Math.abs(first[key] - leaving[key]), 0);
    assert.ok(courierPose(1, leaving).x > 90);
  }
});

test('continuous wingbeats ease into a glide without freezing the body', () => {
  const glide = flightBeat(0), stroke = flightBeat(3.8);
  assert.ok(glide.power > 0 && glide.power < stroke.power / 4);
  assert.notEqual(glide.rise, flightBeat(.12).rise);
  let previous = glide;
  for (let frame = 1; frame < 900; frame++) {
    const current = flightBeat(frame / 60);
    assert.ok(current.phase > previous.phase && current.phase - previous.phase < .1);
    assert.ok(Math.abs(current.rise - previous.rise) < .004);
    previous = current;
  }
});

test('the courier samples each part inside its own row of the atlas', () => {
  let depth = 0, wings = 0, body = 0;
  const context = {
    canvas: { width: 392, height: 448 },
    save() { depth++; }, restore() { depth--; },
    clearRect() {}, translate() {}, scale() {}, rotate() {}, transform() {},
    drawImage(_, x, y, w, h) {
      assert.ok(x >= 0 && x + w <= 1774);
      if (y === 0) { assert.ok(h <= 382); wings++; }
      else { assert.ok(y >= 382 && y + h <= 887); body++; }
    },
  };
  drawCourier(context, {}, 1.3);
  assert.equal(depth, 0);
  assert.ok(wings > 1 && body > 1);
});
