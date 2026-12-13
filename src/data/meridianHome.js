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
export const MERIDIAN_ECLIPSE_TURN_SECONDS = 164;
export const MERIDIAN_NIGHT_TERRAIN_EDGE = [.47, .965];
export const MERIDIAN_GLOBE_FOLDER = 'cinematic/meridian-globe-v1';

export function meridianEclipseAsset(appearance, portrait = false) {
  const day = isLightAppearance(appearance);
  return `${MERIDIAN_GLOBE_FOLDER}/${getSeason(appearance)}-${day ? `light-periodic${portrait ? '-portrait' : ''}` : 'dark-detail'}.webp`;
}

// Night replaces the painted sky, including any thin haze baked into it.
// Only the strong terrain silhouette belongs in front of the globe.
export function meridianEclipseSkyWeight(terrain, day) {
  if (day) return 1 - terrain;
  const [start, end] = MERIDIAN_NIGHT_TERRAIN_EDGE;
  const t = Math.max(0, Math.min(1, (terrain - start) / (end - start)));
  return 1 - t * t * (3 - 2 * t);
}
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
