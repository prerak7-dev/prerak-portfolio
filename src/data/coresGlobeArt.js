import { getSeason, isLightAppearance } from './themeAppearance.js';

export function coresGlobeAtlas(appearance) {
  return `cinematic/cores-globe-v1/${getSeason(appearance)}-${isLightAppearance(appearance) ? 'light' : 'dark'}.webp`;
}
