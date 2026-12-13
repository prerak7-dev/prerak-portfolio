import test from 'node:test';
import assert from 'node:assert/strict';
import { GATE_CORE_COMMIT, GATE_LEAVES, gateLeafPerspective, gateLeafPose, gatePassageProgress, projectGateLeaf } from './hingedGateMotion.js';

test('the inner leaves wait for the seal, then swing with a small mechanical delay', () => {
  assert.deepEqual(gateLeafPose(0), { left: 0, right: 0, illumination: 0 });
  assert.deepEqual(gateLeafPose(50), gateLeafPose(0));
  const opening = gateLeafPose(73);
  assert(opening.left > 0 && opening.right === 0);
  let previous = opening;
  for (let seal = 74; seal <= 180; seal++) {
    const next = gateLeafPose(seal);
    assert(next.left >= previous.left && next.right >= previous.right && next.illumination >= previous.illumination);
    previous = next;
  }
  assert.deepEqual(gateLeafPose(180, 0), previous, 'The chapter handoff starts at the exact held pose');
  assert(gateLeafPose(180, .6).right > previous.right);
  assert(gateLeafPose(180, 1).left < Math.PI / 2, 'The slabs never turn through their frames');
});

test('the threshold opens before distant paint or Cores copy can enter', () => {
  assert.equal(gatePassageProgress(0), 0);
  assert.equal(gatePassageProgress(.18), 0);
  assert(gateLeafPose(180, .18).left > gateLeafPose(180, 0).left);
  assert(gatePassageProgress(GATE_CORE_COMMIT) > 0);
  assert.equal(gatePassageProgress(1), 1);
  for (let step = 1; step <= 100; step++) assert(gatePassageProgress(step / 100) >= gatePassageProgress((step - 1) / 100));
});

test('the perspective transform leaves hinges fixed on both paintings throughout the swing', () => {
  for (const leaves of Object.values(GATE_LEAVES)) {
    for (const leaf of leaves) {
      for (const down of [0, .25, .8, 1]) {
        const closedHinge = projectGateLeaf(leaf, 0, 0, down);
        for (const angle of [.08, .44, .88, 1.15]) {
          assert.deepEqual(projectGateLeaf(leaf, angle, 0, down), closedHinge);
          const [cosine, depth] = gateLeafPerspective(leaf, angle);
          const across = .73;
          const [x] = projectGateLeaf(leaf, angle, across, down);
          const projected = (x - leaf[0]) / (leaf[1] - leaf[0]);
          assert(projected < across && projected > 0, 'The free edge recedes toward the anchor');
          assert(Math.abs(projected / (cosine - projected * depth) - across) < 1e-9, 'Shader inverse recovers the original stone');
        }
      }
    }
  }
});
