import { APPEARANCE_IDS, getSeason, isLightAppearance } from './themeAppearance.js';

export function satelliteGlobeAtlas(appearance) {
  return `cinematic/satellite-globe-v1/${getSeason(appearance)}-${isLightAppearance(appearance) ? 'light' : 'dark'}.webp`;
}

export const SATELLITE_GLOBE_RUNTIME_ASSETS = APPEARANCE_IDS.map(satelliteGlobeAtlas);

const turns = {
  cores: [[0, -22], [72, 25], [144, -21], [216, 27], [288, -31]],
  projects: [[-20, 38], [108, 45], [205, 34]],
  experience: [[30, 37], [153, -43], [264, 34], [92, -39], [330, 46]],
};

export function satelliteGlobeTurn(group, index, time) {
  const [phase, period] = turns[group][index];
  return (phase / 360 + (time % Math.abs(period)) / period) * Math.PI * 2;
}
