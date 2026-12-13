import { GATE_SEAL_ANGLE } from './gateSealMotion.js';
import { MERIDIAN_GATE_SCALE } from '../data/meridianHome.js';
import { MERIDIAN_GATE_CONTOURS } from '../data/meridianGateContours.js';

export const GATE_LEAVES = Object.freeze({
  wide: MERIDIAN_GATE_CONTOURS.wide.leaves,
  portrait: MERIDIAN_GATE_CONTOURS.portrait.leaves,
});

const ease = (value, first, last) => {
  const t = Math.min(1, Math.max(0, (value - first) / (last - first)));
  return t * t * t * (t * (6 * t - 15) + 10);
};

export function gateLeafPose(angle, handoff = 0) {
  const turn = angle / GATE_SEAL_ANGLE;
  const left = .91 * ease(turn, .30, 1) + .38 * ease(handoff, 0, .43);
  const right = .85 * ease(turn, .38, 1) + .39 * ease(handoff, .025, .51);
  return { left, right, illumination: ease((left + right) * .5, .045, 1.04) };
}

export const GATE_CORE_COMMIT = .38;
export function gatePassageProgress(chapterTime) {
  const t = Math.min(1, Math.max(0, (chapterTime - .19) / .81));
  return t * t * (2.5 - 1.5 * t);
}

// Normalized depth of an inward swing seen through a fixed camera. The hinge
// never translates; a point at its far edge both recedes and foreshortens.
export function gateLeafPerspective(leaf, angle) {
  return [Math.cos(angle), Math.abs(leaf[1] - leaf[0]) * 3.3 * Math.sin(angle) / MERIDIAN_GATE_SCALE];
}

export function projectGateLeaf(leaf, angle, across, down) {
  const [hinge, edge, topA, topB, baseA, baseB] = leaf;
  const [cosine, depth] = gateLeafPerspective(leaf, angle);
  const perspective = 1 + across * depth;
  const top = topA + (topB - topA) * across;
  const bottom = baseA + (baseB - baseA) * across;
  const vanish = (topA + baseA) * .5;
  return [hinge + (edge - hinge) * across * cosine / perspective,
    vanish + (top + down * (bottom - top) - vanish) / perspective];
}
