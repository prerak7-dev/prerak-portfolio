import { caseStudyFaceAsset } from './caseStudyArt.js';
import { getSeason, isLightAppearance } from './themeAppearance.js';

export const MERIDIAN_GATE_SCALE = .75;
export const MERIDIAN_GATE_FRAMING = Object.freeze({
  wide: { source: [.5, .767], destination: [.632, .767] },
  portrait: { source: [.516, .752], destination: [.516, .752] },
});
export const MERIDIAN_NATIVE_SEAL = Object.freeze({
  wide: { x: 837 / 1672, y: 516 / 941, diameter: 31 / 1672 },
  portrait: { x: 458 / 887, y: 1103 / 1774, diameter: 29 / 887 },
});
export const MERIDIAN_ECLIPSE_RISE = .029;
export const MERIDIAN_ECLIPSE_DEPTH = .045;
export const MERIDIAN_ECLIPSE_TURN_SECONDS = 118;
// Keep the sampling circle inside the painted body, clear of its baked rim.
export const MERIDIAN_ECLIPSE_TEXTURE = Object.freeze({ radius: .451, phase: .70 });
export const MERIDIAN_DAY_ECLIPSE_TEXTURE = Object.freeze({ radius: .484, phase: .18 });
export const MERIDIAN_NIGHT_HAZE_PENETRATION = .72;

export function meridianEclipseAsset(appearance, portrait = false) {
  return isLightAppearance(appearance)
    ? `cinematic/meridian-eclipse-v4/${getSeason(appearance)}-light${portrait ? '-portrait' : ''}.webp`
    : caseStudyFaceAsset(appearance);
}

// The opaque night surface reads through thin mist, without erasing the
// silhouette of denser clouds or the mountain range that sits in front of it.
export function meridianEclipseSkyWeight(terrain, day) {
  const clear = 1 - terrain;
  return day ? clear : clear + MERIDIAN_NIGHT_HAZE_PENETRATION * terrain * clear * clear;
}
export const MERIDIAN_ECLIPSE_RIMS = Object.freeze({
  default: [1, .63, .31], fall: [1, .48, .18], spring: [1, .58, .49], winter: [.64, .8, 1],
});
export const MERIDIAN_ECLIPSE = Object.freeze({
  wide: [.628, .360, .217, .386],
  portrait: [.69, .346, .469, .2345],
});

// The architecture alone moves. The lake, falls, cliff and sky are sampled
// at their original positions and never share this transform.
export function meridianGatePoint(x, y, portrait = false) {
  const { source, destination } = MERIDIAN_GATE_FRAMING[portrait ? 'portrait' : 'wide'];
  return [destination[0] + (x - source[0]) * MERIDIAN_GATE_SCALE,
    destination[1] + (y - source[1]) * MERIDIAN_GATE_SCALE];
}

export function meridianGateRegion([x, y, rx, ry], portrait) {
  return [...meridianGatePoint(x, y, portrait), rx * MERIDIAN_GATE_SCALE, ry * MERIDIAN_GATE_SCALE];
}
