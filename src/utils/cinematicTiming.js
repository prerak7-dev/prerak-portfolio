export const GATEWAY_DISSOLVE_START = 0.06;
export const GATEWAY_DISSOLVE_END = 0.94;

export function gatewayDissolveProgress(handoff) {
  return clampUnit((handoff - GATEWAY_DISSOLVE_START)
    / (GATEWAY_DISSOLVE_END - GATEWAY_DISSOLVE_START));
}

export function gatewayBackingProgress(handoff) {
  // Finish the live plate before the dissolve's final eight-percent release.
  const progress = clampUnit((gatewayDissolveProgress(handoff) - 0.72) / 0.2);
  return progress * progress * progress * (progress * (progress * 6 - 15) + 10);
}

export function gatewayPlateOpacity(handoff) {
  return (1 - clampUnit(handoff)) * (1 - gatewayBackingProgress(handoff));
}

export const THEME_CONTOUR_TRANSITION_DURATION_MS = 3000;
export const BOOT_CONTOUR_TRANSITION_DURATION_MS = 2600;
export const CHAPTER_RAIL_FLIGHT_MS = 3000;

// Keep native scrolling responsive to tiny movements in either direction.
export const SCROLL_PASSAGE_ACCELERATION = .35;

export const CHAPTER_NAVIGATION_BASE_DURATION_MS = 2600;
export const CHAPTER_NAVIGATION_DURATION_PER_CHAPTER_MS = 2500;
export const CHAPTER_NAVIGATION_MAX_DURATION_MS = 9000;

function clampUnit(value) {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}

export function shapePassageProgress(value, strength = .80) {
  const progress = clampUnit(value);
  const weight = clampUnit(strength);
  return progress * (1 - weight + weight * progress);
}

export function shapeScrollPassageProgress(value) {
  const phase = clampUnit(value);
  // Mirror the acceleration so either end can be the entrance, without
  // changing the rendered pose when a reader reverses the scroll direction.
  const half = Math.min(phase, 1 - phase) * 2;
  const travel = shapePassageProgress(half, SCROLL_PASSAGE_ACCELERATION) / 2;
  return phase <= .5 ? travel : 1 - travel;
}
