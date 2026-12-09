import Lenis from 'lenis';
import { shapePassageProgress } from './cinematicTiming.js';

const NESTED_SCROLL_SELECTOR = [
  '[data-lenis-prevent]',
  '[data-lenis-prevent-wheel]',
  '[role="dialog"]',
].join(',');

export const CINEMATIC_SCROLL_OPTIONS = Object.freeze({
  autoRaf: false,
  autoResize: true,
  smoothWheel: true,
  syncTouch: false,
  overscroll: false,
  stopInertiaOnNavigate: true,
  lerp: 0.28,
  wheelMultiplier: 1,
  touchMultiplier: 1,
});

export function cinematicScrollEase(value) {
  return shapePassageProgress(value);
}

export function createCinematicScroller() {
  return new Lenis({
    ...CINEMATIC_SCROLL_OPTIONS,
    prevent: (node) => Boolean(node?.closest?.(NESTED_SCROLL_SELECTOR)),
  });
}
