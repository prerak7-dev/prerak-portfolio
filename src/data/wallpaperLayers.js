import { CHRONOLOGY_MOONS } from './chronologyMoonRegistration.js';
import { caseStudyFaceAsset } from './caseStudyArt.js';

const SCENES = ['home', 'cores', 'systems', 'chronology', 'field', 'surface'];
const entry = (key, scene) => {
  const fullPlate = scene === 'home' || scene === 'systems';
  const masks = `cinematic/wallpaper-v${fullPlate ? 2 : 3}/${key}/${scene}`;
  const paper = `cinematic/wallpaper-v3/${key}/${scene}`;
  return Object.freeze({
    matte: `${masks}-shore-mattes.webp`,
    sceneMatte: `${masks}-scene-mattes.webp`,
    ...(fullPlate ? { backing: `${paper}-rear-plate.webp` } : { delta: `${paper}-paper-delta.webp` }),
    ...(scene === 'home' ? { sky: `${paper}-clean-sky.webp` } : {}),
    ...(scene === 'surface' ? { water: `${paper}-water-delta.webp` } : {}),
    ...(scene === 'systems' ? { face: caseStudyFaceAsset(key.replace('/portrait', '').replace('/light', '-light').replace('/dark', '')) } : {}),
  });
};
const LAYERS = new Map(['default', 'fall', 'spring', 'winter'].flatMap(season =>
  ['light', 'dark'].flatMap(mode => ['', '/portrait'].flatMap(orientation => {
    const key = `${season}/${mode}${orientation}`;
    return SCENES.map(scene => [`${key}/${scene}.webp`, entry(key, scene)]);
  }))));
export const WALLPAPER_RUNTIME_ASSETS = Object.freeze(
  [...new Set([...LAYERS.values()].flatMap(layer => Object.values(layer)))],
);

// Only opt in a painting once its registered mattes and clean backing exist.
const wallpaperKey = source => source?.split(/[?#]/, 1)[0].split('/cinematic/painted-v1/')[1];

export function getWallpaperLayers(source) {
  return LAYERS.get(wallpaperKey(source)) ?? null;
}

export function getWallpaperMoon(source) {
  const path = wallpaperKey(source);
  return path?.endsWith('/chronology.webp') ? CHRONOLOGY_MOONS[path.slice(0, -'/chronology.webp'.length)] : undefined;
}
