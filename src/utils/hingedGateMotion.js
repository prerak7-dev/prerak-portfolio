import { GATE_SEAL_ANGLE } from './gateSealMotion.js';
import { MERIDIAN_GATE_SCALE, meridianGatePoint } from '../data/meridianHome.js';

const placeLeaf = (portrait, [hinge, edge, crownA, crownB, sillA, sillB]) => {
  const [a, topA] = meridianGatePoint(hinge, crownA, portrait);
  const [b, topB] = meridianGatePoint(edge, crownB, portrait);
  return Object.freeze([a, b, topA, topB, meridianGatePoint(hinge, sillA, portrait)[1], meridianGatePoint(edge, sillB, portrait)[1]]);
};

// Hinge X, free edge X, and upper/lower corners in the authored Home plates.
export const GATE_LEAVES = Object.freeze({
  wide: Object.freeze([
    [.472, .493, .297, .285, .723, .748],
    [.530, .508, .297, .285, .723, .748],
  ].map(leaf => placeLeaf(false, leaf))),
  portrait: Object.freeze([
    [.465, .504, .508, .487, .715, .738],
    [.570, .533, .508, .487, .715, .738],
  ].map(leaf => placeLeaf(true, leaf))),
});

const ease = (value, first, last) => {
  const t = Math.min(1, Math.max(0, (value - first) / (last - first)));
  return t * t * t * (t * (6 * t - 15) + 10);
};

export function gateLeafPose(angle, handoff = 0) {
  const turn = angle / GATE_SEAL_ANGLE;
  const left = .88 * ease(turn, .34, 1) + .32 * ease(handoff, 0, .39);
  const right = .81 * ease(turn, .43, 1) + .32 * ease(handoff, 0, .45);
  return { left, right, illumination: ease((left + right) * .5, .06, .98) };
}

export const GATE_CORE_COMMIT = .38;
export function gatePassageProgress(chapterTime) {
  const t = Math.min(1, Math.max(0, (chapterTime - .19) / .81));
  return t * t * (2.5 - 1.5 * t);
}

// Normalized depth of an inward swing seen through a fixed camera. The hinge
// never translates; a point at its far edge both recedes and foreshortens.
export function gateLeafPerspective(leaf, angle) {
  return [Math.cos(angle), Math.abs(leaf[1] - leaf[0]) * 4.35 * Math.sin(angle) / MERIDIAN_GATE_SCALE];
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
