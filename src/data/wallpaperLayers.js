import { CHRONOLOGY_MOONS } from './chronologyMoonRegistration.js';
import { caseStudyFaceAsset } from './caseStudyArt.js';
import { meridianEclipseAsset } from './meridianHome.js';
import { MERIDIAN_GATE_CONTOURS } from './meridianGateContours.js';
import { coresGlobeAtlas } from './coresGlobeArt.js';
import { satelliteGlobeAtlas } from './satelliteGlobeArt.js';

const SCENES = ['home-meridian', 'cores', 'systems', 'chronology', 'field', 'surface'];
const entry = (key, scene) => {
  const home = scene === 'home-meridian' || scene === 'home';
  const fullPlate = home || scene === 'systems';
  const appearance = key.replace('/portrait', '').replace('/light', '-light').replace('/dark', '');
  const paper = `cinematic/wallpaper-v3/${key}/${scene}`;
  const nightHome = scene === 'home-meridian' && key.split('/')[1] === 'dark';
  return Object.freeze({
    matte: `${paper}-shore-mattes.webp`,
    sceneMatte: `${paper}-${nightHome ? 'night' : 'scene'}-mattes.webp`,
    ...(fullPlate ? { backing: `${paper}-rear-plate.webp` } : { delta: `${paper}-paper-delta.webp` }),
    ...(home ? { sky: `${paper}-clean-sky.webp` } : {}),
    ...(scene === 'home-meridian' ? {
      clean: `${paper}-without-eclipse.webp`,
      eclipse: meridianEclipseAsset(appearance, key.endsWith('/portrait')),
      gateContour: MERIDIAN_GATE_CONTOURS[key.endsWith('/portrait') ? 'portrait' : 'wide'].asset,
    } : {}),
    ...(scene === 'surface' ? { water: `${paper}-water-delta.webp`, lake: 'cinematic/wallpaper-v3/contact-lake.webp' } : {}),
    ...(scene === 'cores' ? { solarAtlas: coresGlobeAtlas(appearance) } : {}),
    ...(scene === 'chronology' ? { solarAtlas: satelliteGlobeAtlas(appearance) } : {}),
    ...(scene === 'systems' ? {
      face: caseStudyFaceAsset(appearance),
      solarAtlas: meridianEclipseAsset(appearance, key.endsWith('/portrait')),
    } : {}),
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
  const key = wallpaperKey(source);
  return LAYERS.get(key) ?? null;
}

// The authoring tools also verify the untouched source plates.
export const sourceHomeLayers = key => entry(key, 'home');

export function getWallpaperMoon(source) {
  const path = wallpaperKey(source);
  return path?.endsWith('/chronology.webp') ? CHRONOLOGY_MOONS[path.slice(0, -'/chronology.webp'.length)] : undefined;
}
