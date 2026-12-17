import { CHRONOLOGY_MOONS } from '../data/chronologyMoonRegistration.js';
import { getSceneAspectRatio, getSceneCoverProjection } from '../data/cinematicViewport.js';
import { getSeason, isLightAppearance } from '../data/themeAppearance.js';

export const SHORT_LANDSCAPE = '(orientation: landscape) and (max-height: 710px)';
export const SHORT_PORTRAIT = '(orientation: portrait) and (max-height: 810px)';
export const COMPACT_READING_QUERY = `${SHORT_LANDSCAPE}, ${SHORT_PORTRAIT}`;

export function educationMoon(width, height, appearance, portrait,
  projection = getSceneCoverProjection(width, height, getSceneAspectRatio(portrait))) {
  const project = ([u, v]) => [projection.left + u * projection.width, projection.top + v * projection.height];
  const key = `${getSeason(appearance)}/${isLightAppearance(appearance) ? 'light' : 'dark'}${portrait ? '/portrait' : ''}`;
  const moon = CHRONOLOGY_MOONS[key];
  const [x, y] = project(moon);
  const radius = moon[2] * projection.width;
  return { x, y, radius };
}
