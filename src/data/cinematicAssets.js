import { usesPortraitArtwork } from './cinematicViewport.js';
import { PAINTINGS, SCENE_BY_CHAPTER } from './chapters.js';
import { LIVING_PIGMENT_ATLAS } from './livingPigmentArt.js';
import { APPEARANCE_IDS, getSeason, hasPaintedScene, paintedAsset } from './themeAppearance.js';
import { getWallpaperLayers } from './wallpaperLayers.js';

export const GATEWAY_FRAME_COUNT = 24;
// Use compact plates only when they can cover the viewport without upscaling.
// High-density mobile screens need the same full-resolution art as desktop.
export const GATEWAY_COMPACT_MEDIA_QUERY = '(max-width: 760px) and (max-height: 600px) and (max-resolution: 1dppx)';
export const GATEWAY_GEOMETRY_KEYFRAME_INDICES = Object.freeze([
  0,
]);

export const CINEMATIC_ASSET_GEOMETRY = Object.freeze({
  scene: Object.freeze({ width: 2560, height: 1440 }),
  particleAtlas: Object.freeze({ width: 1254, height: 1254 }),
  topologyRope: Object.freeze({ width: 1536, height: 256 }),
});

const GLOBAL_PRELOAD_ASSETS = [
  'cinematic/ui/text-distress-mask.png',
];
const SCENE_KEYS = [
  'seasonalVines',
  'cores',
  'systems',
  'chronology',
  'field',
  'surface',
  'particles',
  'topologyRope',
];
const PREVIEW_GATEWAY_FRAME_COUNT = 1;

function uniqueManifest(items) {
  const manifest = new Map();
  items.filter((item) => item?.filename).forEach((item) => {
    const existing = manifest.get(item.filename);
    manifest.set(item.filename, {
      ...existing,
      ...item,
      decode: Boolean(existing?.decode || item.decode),
      priority: existing?.priority === 'high' || item.priority === 'high' ? 'high' : 'auto',
    });
  });
  return [...manifest.values()];
}

function manifestItem(filename, decode = false, priority = 'auto') {
  return filename ? { filename, decode, priority } : null;
}

function gatewayFrames(theme, options) {
  return Array.from(
    { length: GATEWAY_FRAME_COUNT },
    () => paintedAsset(theme, 'home-meridian', options),
  );
}

function compactGatewayFrames(theme, options) {
  return Array.from(
    { length: GATEWAY_FRAME_COUNT },
    () => paintedAsset(theme, 'home-meridian', options),
  );
}

function gatewayGeometryFrames(theme, options) {
  return Array.from(
    { length: GATEWAY_FRAME_COUNT },
    () => paintedAsset(theme, 'geometry/home-meridian', options),
  );
}

function geometryAssets(theme, options) {
  const field = scene => hasPaintedScene(theme, scene)
    ? paintedAsset(theme, `geometry/${scene}`, options)
    : `cinematic/${getSeason(theme)}/geometry/${scene}-flow.webp`;
  return Object.freeze({
    gatewayFrames: Object.freeze(gatewayGeometryFrames(theme, options)),
    cores: field('cores'), systems: field('systems'), chronology: field('chronology'),
    field: field('field'), surface: field('surface'),
  });
}

function themeAssets(theme, options) {
  const season = getSeason(theme);
  const scene = name => hasPaintedScene(theme, name)
    ? paintedAsset(theme, name, options) : `cinematic/${season}/${name}.webp`;

  return Object.freeze({
    gatewayFrames: gatewayFrames(theme, options),
    gatewayCompactFrames: Object.freeze(compactGatewayFrames(theme, options)),
    seasonalVines: null,
    cores: scene('cores'), coresCompact: scene('cores'),
    systems: scene('systems'), chronology: scene('chronology'),
    field: scene('field'), surface: scene('surface'),
    particles: `cinematic/${season}/particles-watercolor.webp`,
    topologyRope: `cinematic/${season}/topology-rope-segment-watercolor-v2.webp`,
    geometry: geometryAssets(theme, options),
  });
}

export const CINEMATIC_THEMES = Object.freeze(Object.fromEntries(
  APPEARANCE_IDS.map(theme => [theme, themeAssets(theme)]),
));

export const CINEMATIC_PORTRAIT_THEMES = Object.freeze(Object.fromEntries(
  APPEARANCE_IDS.map(theme => [theme, themeAssets(theme, { portrait: true })]),
));

export function getCinematicAssets(theme, { portrait = usesPortraitArtwork() } = {}) {
  const themes = portrait ? CINEMATIC_PORTRAIT_THEMES : CINEMATIC_THEMES;
  return themes[theme] || themes.default;
}

export function getThemePreloadAssets(theme, { portrait = usesPortraitArtwork() } = {}) {
  const assets = getCinematicAssets(theme, { portrait });
  return [...new Set([
    assets.gatewayFrames[0],
    ...SCENE_KEYS.map((key) => assets[key]).filter(Boolean),
    assets.geometry.gatewayFrames[0],
    assets.geometry.cores,
    assets.geometry.systems,
    assets.geometry.chronology,
    assets.geometry.field,
    assets.geometry.surface,
  ])];
}

function getResponsiveGatewayFrames(assets, compact) {
  return [compact ? assets.gatewayCompactFrames[0] : assets.gatewayFrames[0]];
}

function getResponsiveSceneAsset(assets, key, compact) {
  if (compact && key === 'cores') return assets.coresCompact;
  return assets[key];
}

export function getCriticalPreloadManifest(theme, { compact = false, portrait = usesPortraitArtwork() } = {}) {
  const assets = getCinematicAssets(theme, { portrait });
  const responsiveGatewayFrames = getResponsiveGatewayFrames(assets, compact);
  const homeDepth = getWallpaperLayers(`/${responsiveGatewayFrames[0]}`);
  return uniqueManifest([
    manifestItem(LIVING_PIGMENT_ATLAS, true, 'auto'),
    ...GLOBAL_PRELOAD_ASSETS.map((filename) => manifestItem(filename, false, 'high')),
    ...responsiveGatewayFrames.map((filename, index) => (
      manifestItem(filename, false, index < 4 ? 'high' : 'auto')
    )),
    // Warm compressed bytes only. The wallpaper renderer decodes its own
    // flipped bitmaps; keeping DOM copies here doubles mobile memory use.
    ...Object.values(homeDepth ?? {}).map(filename => manifestItem(filename)),
    manifestItem(assets.seasonalVines, false, 'high'),
    manifestItem(getResponsiveSceneAsset(assets, 'cores', compact), false, 'high'),
    manifestItem(assets.systems, false, 'high'),
    manifestItem(assets.chronology, false, 'high'),
    manifestItem(assets.field, false, 'high'),
    manifestItem(assets.surface, false, 'high'),
    manifestItem(assets.particles, false, 'high'),
    manifestItem(assets.topologyRope),
    ...GATEWAY_GEOMETRY_KEYFRAME_INDICES
      .map((index) => manifestItem(assets.geometry.gatewayFrames[index])),
    manifestItem(assets.geometry.cores),
    manifestItem(assets.geometry.systems),
    manifestItem(assets.geometry.chronology),
    manifestItem(assets.geometry.field),
    manifestItem(assets.geometry.surface),
  ]);
}

export function getThemeWarmPreloadManifest(theme, { compact = false, portrait = usesPortraitArtwork() } = {}) {
  const assets = getCinematicAssets(theme, { portrait });
  const responsiveGatewayFrames = getResponsiveGatewayFrames(assets, compact);
  const gatewayGeometry = GATEWAY_GEOMETRY_KEYFRAME_INDICES
    .map((index) => assets.geometry.gatewayFrames[index]);
  return uniqueManifest([
    ...responsiveGatewayFrames.map((filename) => manifestItem(filename)),
    ...SCENE_KEYS.map((key) => manifestItem(getResponsiveSceneAsset(assets, key, compact))),
    ...gatewayGeometry.map((filename) => manifestItem(filename)),
    manifestItem(assets.geometry.cores),
    manifestItem(assets.geometry.systems),
    manifestItem(assets.geometry.chronology),
    manifestItem(assets.geometry.field),
    manifestItem(assets.geometry.surface),
  ]);
}

export function getThemePreviewPreloadManifest(theme, { portrait = usesPortraitArtwork() } = {}) {
  const assets = getCinematicAssets(theme, { portrait });
  return uniqueManifest([
    ...assets.gatewayFrames
      .slice(0, PREVIEW_GATEWAY_FRAME_COUNT)
      .map((filename, index) => manifestItem(filename, false, index < 2 ? 'high' : 'auto')),
    manifestItem(assets.seasonalVines),
    ...['cores', 'systems', 'chronology', 'field', 'surface']
      .map((key) => manifestItem(assets[key], false)),
    manifestItem(assets.particles),
  ]);
}

export function getThemeTransitionPreloadManifest(theme, chapterId = 'intro', { compact = false, portrait = usesPortraitArtwork() } = {}) {
  const assets = getCinematicAssets(theme, { portrait });
  const sceneKey = PAINTINGS[SCENE_BY_CHAPTER[chapterId]];
  if (sceneKey && sceneKey !== 'gateway') {
    return uniqueManifest([
      manifestItem(getResponsiveSceneAsset(assets, sceneKey, compact), true, 'high'),
      manifestItem(assets.seasonalVines, true, 'high'),
      manifestItem(assets.surface, true, 'high'),
      manifestItem(assets.particles),
    ]);
  }
  const responsiveGatewayFrames = getResponsiveGatewayFrames(assets, compact);
  return uniqueManifest([
    ...responsiveGatewayFrames.map((filename, index) => (
      manifestItem(filename, false, index < 4 ? 'high' : 'auto')
    )),
    manifestItem(assets.seasonalVines, true, 'high'),
    manifestItem(assets.surface, true, 'high'),
    manifestItem(assets.particles),
  ]);
}

export function getCompletePreloadManifest(initialTheme) {
  return uniqueManifest([
    ...getCriticalPreloadManifest(initialTheme),
    ...getThemeWarmPreloadManifest(initialTheme),
    ...Object.keys(CINEMATIC_THEMES)
      .filter((theme) => theme !== initialTheme)
      .flatMap((theme) => getThemePreviewPreloadManifest(theme)),
  ]);
}

export function getGatewayFrameAsset(theme, index, { compact = false, portrait = usesPortraitArtwork() } = {}) {
  const assets = getCinematicAssets(theme, { portrait });
  return getResponsiveGatewayFrames(assets, compact)[0];
}

export function getCinematicSceneAsset(theme, sceneIndex, gatewayFrameIndex = 0, options = {}) {
  const assets = getCinematicAssets(theme, options);
  const safeSceneIndex = Math.min(5, Math.max(0, Math.round(sceneIndex || 0)));
  if (safeSceneIndex === 0) return getGatewayFrameAsset(theme, gatewayFrameIndex, options);
  const sceneKey = PAINTINGS[safeSceneIndex];
  return getResponsiveSceneAsset(assets, sceneKey, Boolean(options.compact));
}

export function getCinematicGeometryAsset(theme, sceneIndex, gatewayFrameIndex = 0, options = {}) {
  const geometry = getCinematicAssets(theme, options).geometry;
  const safeSceneIndex = Math.min(5, Math.max(0, Math.round(sceneIndex || 0)));
  if (safeSceneIndex === 0) {
    const safeFrameIndex = Math.min(
      GATEWAY_FRAME_COUNT - 1,
      Math.max(0, Math.round(gatewayFrameIndex || 0)),
    );
    const nearestKeyframe = GATEWAY_GEOMETRY_KEYFRAME_INDICES.reduce((nearest, index) => (
      Math.abs(index - safeFrameIndex) < Math.abs(nearest - safeFrameIndex) ? index : nearest
    ), GATEWAY_GEOMETRY_KEYFRAME_INDICES[0]);
    return geometry.gatewayFrames[nearestKeyframe];
  }
  return geometry[PAINTINGS[safeSceneIndex]];
}
