import { memo, useEffect, useRef } from 'react';
import { getSceneCoverProjection } from '../data/cinematicViewport.js';
import * as THREE from 'three';
import {
  GATEWAY_FRAME_COUNT,
  getCinematicGeometryAsset,
} from '../data/cinematicAssets.js';
import { getCinematicAtmosphereTransition } from '../data/cinematicSceneTimeline.js';
import { getTracerSceneBlend, getTracerSceneField } from '../data/tracerSceneFields.js';
import {
  getGatewayTransition,
  subscribeGatewayTransition,
} from '../state/gatewayTransitionStore.js';
import { getSpatialMotion, subscribeSpatialMotion } from '../state/spatialMotionStore.js';
import {
  getThemeContourTransition,
  registerContourPaintingPreparer,
  subscribeThemeContourTransition,
} from '../state/themeContourTransitionStore.js';
import { loadCinematicGeometryField } from '../utils/cinematicGeometryField.js';
import { readSceneImageProjection } from '../utils/cinematicGeometryRenderer.js';
import { gatewayDissolveProgress } from '../utils/cinematicTiming.js';
import { CONTOUR_NOISE_GLSL, CONTOUR_HANDOFF_GLSL } from '../utils/contourDissolveShader.js';
import { gateSealFaceBounds } from '../utils/gateSealMotion.js';
import { GATE_SEAL_SHAPE_GLSL, GATE_SEAL_ART_EXTENT } from '../utils/gateSealArtwork.js';
import { getGateSealPose, subscribeGateSealTurn } from '../state/gateSealTurnStore.js';
import { retryAssetLoad } from '../utils/assetLoadRetry.js';
import { isPaintingReady } from '../utils/paintingReadiness.js';
import { getPaintedBackdropClip, getPaintedSubjects, MAX_PAINTED_SUBJECTS } from '../data/paintedSubjects.js';
import { PAINTED_SUBJECT_GLSL } from '../utils/paintedSubjectShader.js';
import { discoveryContext, MAX_DISCOVERIES } from '../utils/scenicDiscoveries.js';
import { scenicDiscoveryField } from '../state/scenicDiscoveryStore.js';
import { bindWallpaperMotion, GATE_WALLPAPER_DEPTH, HOME_TRAVELLER_DEPTH, WALLPAPER_ORBIT_DEPTH, WALLPAPER_REVEAL_END, WALLPAPER_REVEAL_START, wallpaperReveal } from '../utils/wallpaperMotion.js';
import { setCachedStyleProperty } from '../utils/motionPerformance.js';
import { getWallpaperLayers, getWallpaperMoon } from '../data/wallpaperLayers.js';
import { caseStudyGeometry, caseStudySurface } from '../data/caseStudyArt.js';
import { isLightAppearance } from '../data/themeAppearance.js';
import { satelliteGold } from '../data/satelliteLight.js';
import { travelerAura } from '../data/travelerLight.js';
import { caseStudyLens } from '../state/caseStudyLens.js';
import { WALLPAPER_LAYERS_GLSL } from '../utils/wallpaperLayerShader.js';
import { loadWallpaperSource, uploadPainting } from '../utils/preloadAssets.js';
import { createTracerAnimation } from '../utils/tracerAnimation.js';
import { createPaintedMotionClock, paintedMotionSample } from '../utils/paintedMotionClock.js';
import { GATE_LEAVES, gateLeafPerspective, gateLeafPose, gatePassageProgress } from '../utils/hingedGateMotion.js';
import { HINGED_GATE_GLSL } from '../utils/hingedGateShader.js';
import { MERIDIAN_GATE_CONTOURS } from '../data/meridianGateContours.js';
import { MERIDIAN_ECLIPSE, MERIDIAN_ECLIPSE_DEPTH, MERIDIAN_ECLIPSE_RISE, MERIDIAN_ECLIPSE_TURN_SECONDS } from '../data/meridianHome.js';

const MAX_PIXEL_RATIO = 2;
const MAX_RENDER_PIXELS = 2560 * 1440;
const MAX_SCENE_TEXTURES = 6;
const MAX_GEOMETRY_TEXTURES = 12;
const DISSOLVE_ENTRY_RAMP = 0.1;
const DISSOLVE_EXIT_RAMP = 0.08;
// The gate already owns the opening and closing choreography. Restrict the
// mist pass to its central handoff so it reads as vapor moving through
// the threshold rather than a second transition competing with the doors.
const SCENE_PROJECTION_SELECTORS = Object.freeze([
  '.gateway-sequence-preloads img[data-frame-index="0"]',
  '.cores-plate .environment-living-layer img',
  '.systems-plate .environment-living-layer img',
  '.chronology-plate .environment-living-layer img',
  '.field-plate .environment-living-layer img',
  '.surface-plate .environment-living-layer img',
]);
const THEME_GRADES = Object.freeze({
  // saturation, hue rotation (radians), brightness, contrast
  boot: Object.freeze([0, 0, 1, 1]),
  default: Object.freeze([1, 0, 1, 1]),
  fall: Object.freeze([0.64, THREE.MathUtils.degToRad(5), 1, 0.97]),
  spring: Object.freeze([0.58, THREE.MathUtils.degToRad(-6), 1.015, 0.97]),
  winter: Object.freeze([1, 0, 1, 1]),
});
const THEME_PIGMENTS = Object.freeze({
  boot: Object.freeze([0.43, 0.4, 0.35]),
  default: Object.freeze([0.72, 0.68, 0.6]),
  fall: Object.freeze([0.66, 0.38, 0.25]),
  spring: Object.freeze([0.4, 0.58, 0.49]),
  winter: Object.freeze([0.5, 0.67, 0.75]),
});
const mistTint = theme => THEME_PIGMENTS[theme.replace(/-light$/, '')] || THEME_PIGMENTS.default;

function smootherStep(value) {
  const progress = Math.min(1, Math.max(0, value));
  return progress * progress * progress * (progress * (progress * 6 - 15) + 10);
}

function clampUnit(value) {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}

function dissolveEnvelope(progress) {
  const entering = smootherStep(progress / DISSOLVE_ENTRY_RAMP);
  const leaving = smootherStep((1 - progress) / DISSOLVE_EXIT_RAMP);
  return Math.min(entering, leaving);
}

const VERTEX_SHADER = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform sampler2D uScene;
  uniform sampler2D uIncomingScene;
  uniform sampler2D uGeometry;
  uniform vec2 uViewport;
  uniform vec4 uProjection;
  uniform vec4 uIncomingProjection;
  uniform vec2 uSource;
  uniform float uSourceReach;
  uniform float uOriginFocus;
  uniform float uProgress;
  uniform float uEnvelope;
  uniform vec4 uOutgoingGrade;
  uniform vec4 uIncomingGrade;
  uniform vec3 uPigment;
  uniform float uApplyGrade;
  uniform float uAtmosphericPassage;
  uniform vec4 uOutgoingSeal;
  uniform vec4 uIncomingSeal;
  uniform vec2 uSealAngles;
  uniform vec4 uGateLeft, uGateRight, uGateBase, uGateHinges;
  uniform sampler2D uGateContour;
  uniform vec4 uGateContourBounds;
  uniform float uGateIllumination;
  uniform vec2 uWallpaperOffset;
  uniform sampler2D uOutgoingBacking, uOutgoingMatte, uIncomingBacking, uIncomingMatte;
  uniform sampler2D uOutgoingSceneMatte, uIncomingSceneMatte;
  uniform sampler2D uOutgoingSky, uIncomingSky;
  uniform sampler2D uOutgoingEclipse, uIncomingEclipse;
  uniform float uOutgoingEclipseDaylight, uIncomingEclipseDaylight;
  uniform vec4 uOutgoingSunlight, uIncomingSunlight;
  uniform vec3 uOutgoingAura, uIncomingAura;
  uniform float uOutgoingEclipseRise, uIncomingEclipseRise, uEclipseTurn;
  uniform float uOutgoingLayers, uIncomingLayers;
  uniform float uOutgoingTerrain, uIncomingTerrain;
  uniform float uOutgoingPaperDelta, uIncomingPaperDelta;
  uniform vec4 uOutgoingWallpaperMoon, uIncomingWallpaperMoon;
  uniform vec4 uOutgoingCaseOrigin, uIncomingCaseOrigin;
  uniform vec4 uOutgoingCaseDestination, uIncomingCaseDestination;
  uniform float uOutgoingCaseLight, uIncomingCaseLight;
  uniform float uOutgoingCaseFocus, uIncomingCaseFocus;
  varying vec2 vUv;

  ${CONTOUR_NOISE_GLSL}
  ${GATE_SEAL_SHAPE_GLSL}
  ${PAINTED_SUBJECT_GLSL}

  vec3 linearToCssSpace(vec3 color) {
    vec3 safeColor = max(color, vec3(0.0));
    vec3 lower = safeColor * 12.92;
    vec3 upper = 1.055 * pow(safeColor, vec3(1.0 / 2.4)) - 0.055;
    return mix(lower, upper, step(vec3(0.0031308), safeColor));
  }

  vec3 cssSpaceToLinear(vec3 color) {
    vec3 safeColor = max(color, vec3(0.0));
    vec3 lower = safeColor / 12.92;
    vec3 upper = pow((safeColor + 0.055) / 1.055, vec3(2.4));
    return mix(lower, upper, step(vec3(0.04045), safeColor));
  }

  vec3 cssHueRotate(vec3 color, float angle) {
    float cosine = cos(angle);
    float sine = sin(angle);
    return vec3(
      dot(color, vec3(
        0.213 + cosine * 0.787 - sine * 0.213,
        0.715 - cosine * 0.715 - sine * 0.715,
        0.072 - cosine * 0.072 + sine * 0.928
      )),
      dot(color, vec3(
        0.213 - cosine * 0.213 + sine * 0.143,
        0.715 + cosine * 0.285 + sine * 0.140,
        0.072 - cosine * 0.072 - sine * 0.283
      )),
      dot(color, vec3(
        0.213 - cosine * 0.213 - sine * 0.787,
        0.715 - cosine * 0.715 + sine * 0.715,
        0.072 + cosine * 0.928 + sine * 0.072
      ))
    );
  }

  vec3 applyCssGrade(vec3 linearColor, vec4 grade) {
    vec3 color = linearToCssSpace(linearColor);
    float luminance = dot(color, vec3(0.213, 0.715, 0.072));
    color = mix(vec3(luminance), color, grade.x);
    color = cssHueRotate(color, grade.y);
    color *= grade.z;
    color = (color - 0.5) * grade.w + 0.5;
    return cssSpaceToLinear(clamp(color, 0.0, 1.0));
  }

  vec2 turnedSeal(vec2 local, vec4 bounds, float angle) {
    vec2 offset = (local - bounds.xy) / bounds.zw;
    float cosine = cos(angle), sine = sin(angle);
    return bounds.xy + vec2(cosine * offset.x + sine * offset.y,
      -sine * offset.x + cosine * offset.y) * bounds.zw;
  }

  vec4 paintedScene(sampler2D painting, sampler2D solarAtlas, vec2 local, vec4 bounds, float angle, float incoming, bool registeredSky, float settledOrbit, vec3 subjectCoverage, out float actorCoverage) {
    vec4 original = animatePainting(painting, solarAtlas, local, incoming, registeredSky, settledOrbit, subjectCoverage, actorCoverage);
    if (bounds.z <= 0.0) return original;
    vec2 offset = (local - bounds.xy) / bounds.zw;
    if (max(abs(offset.x), abs(offset.y)) > ${GATE_SEAL_ART_EXTENT}) return original;
    vec2 turned = turnedSeal(local, bounds, angle);
    vec2 turnedOffset = (turned - bounds.xy) / bounds.zw;
    float coverage = sealCircleCoverage(turnedOffset);
    if (coverage <= 0.) return original;
    vec4 carving = texture2D(painting, vec2(turned.x, 1. - turned.y));
    float reliefLight = 1. - abs(sin(angle)) * .04 * clamp(.5 + (offset.x + offset.y) / ${4 * GATE_SEAL_ART_EXTENT}, 0., 1.);
    carving.rgb = cssSpaceToLinear(linearToCssSpace(carving.rgb) * reliefLight);
    return mix(original, carving, coverage);
  }

  ${WALLPAPER_LAYERS_GLSL}
  ${HINGED_GATE_GLSL}

  void main() {
    vec2 viewportPixel = vec2(vUv.x * uViewport.x, (1.0 - vUv.y) * uViewport.y);
    vec2 local = (viewportPixel - uProjection.xy) / uProjection.zw;
    vec2 incomingLocal = (viewportPixel - uIncomingProjection.xy) / uIncomingProjection.zw;
    float sceneCoverage = step(0.0, local.x)
      * step(local.x, 1.0)
      * step(0.0, local.y)
      * step(local.y, 1.0);
    float incomingCoverage = step(0.0, incomingLocal.x)
      * step(incomingLocal.x, 1.0)
      * step(0.0, incomingLocal.y)
      * step(incomingLocal.y, 1.0);
    if (max(sceneCoverage, incomingCoverage) < 0.001) discard;

    vec2 sampleUv = vec2(clamp(local.x, 0.0, 1.0), 1.0 - clamp(local.y, 0.0, 1.0));
    vec2 incomingSampleUv = vec2(
      clamp(incomingLocal.x, 0.0, 1.0),
      1.0 - clamp(incomingLocal.y, 0.0, 1.0)
    );
    // Resolve the mist before sampling either plate. The gate aperture
    // still needs both paintings even when the global handoff is zero.
    vec2 passage = vec2(0.);
    if (uActorIdle < .5) {
      vec4 geometry = texture2D(uGeometry, sampleUv);
      if (uAtmosphericPassage > .5) {
        float relief = smoothstep(.12, .88, geometry.a * .64 + geometry.b * .36);
        passage = atmosphericPassage(local, uSource, uProgress, relief);
      } else {
        ${CONTOUR_HANDOFF_GLSL}
        passage = vec2(handoff, mistEdge);
      }
    }
    float handoff = passage.x;
    float mistEdge = passage.y;
    bool opening = uGateIllumination > .00001;
    float outgoingActorCoverage = 0., incomingActorCoverage = 0.;
    vec2 outgoingPoint = vec2(sampleUv.x, 1.0 - sampleUv.y);
    vec4 sceneColor = vec4(0.);
    if (handoff < 1. || opening) sceneColor = composeWallpaperLayers(uScene, uOutgoingBacking, uOutgoingMatte, uOutgoingSceneMatte, uOutgoingSky, uOutgoingEclipse,
      outgoingPoint, uProjection.zw, uOutgoingSeal, uSealAngles.x, 0., uOutgoingLayers, uOutgoingTerrain, uOutgoingPaperDelta, uOutgoingWallpaperMoon,
      uOutgoingEclipseDaylight, uOutgoingEclipseRise, uOutgoingCaseOrigin, uOutgoingCaseDestination, uOutgoingCaseLight, uOutgoingCaseFocus, outgoingActorCoverage);
    if (uActorIdle > .5) {
      float coverage = uActorIdle > 1.5 ? 1. : smoothstep(0., .02, outgoingActorCoverage);
      if (coverage < .00001) discard;
      gl_FragColor = vec4(sceneColor.rgb, sceneColor.a * sceneCoverage * coverage);
      #include <colorspace_fragment>
      return;
    }
    vec2 incomingPoint = vec2(incomingSampleUv.x, 1.0 - incomingSampleUv.y);
    vec4 incomingColor = vec4(0.);
    if (handoff > 0. || opening) incomingColor = composeWallpaperLayers(uIncomingScene, uIncomingBacking, uIncomingMatte, uIncomingSceneMatte, uIncomingSky, uIncomingEclipse,
      incomingPoint, uIncomingProjection.zw, uIncomingSeal, uSealAngles.y, 1., uIncomingLayers, uIncomingTerrain, uIncomingPaperDelta, uIncomingWallpaperMoon,
      uIncomingEclipseDaylight, uIncomingEclipseRise, uIncomingCaseOrigin, uIncomingCaseDestination, uIncomingCaseLight, uIncomingCaseFocus, incomingActorCoverage);
    vec4 aperture = vec4(sceneColor.rgb, 0.);
    float stonework = 0.;
    if (opening) {
      vec2 travel = uWallpaperOffset * uOutgoingLayers;
      vec2 gateShift = travel * smoothstep(${WALLPAPER_REVEAL_START}, ${WALLPAPER_REVEAL_END}, length(travel)) * ${GATE_WALLPAPER_DEPTH} / uProjection.zw;
      vec2 gatePoint = outgoingPoint - gateShift;
      aperture = movingThreshold(sceneColor.rgb, incomingColor.rgb, gatePoint);
      sceneColor.rgb = aperture.rgb;
      stonework = max(aperture.a, readPainting(uOutgoingSceneMatte, gatePoint).g);
    }
    vec3 gradedScene = sceneColor.rgb;
    vec3 gradedIncoming = incomingColor.rgb;
    if (uApplyGrade > 0.5) {
      if (handoff < 1. || opening) gradedScene = applyCssGrade(sceneColor.rgb, uOutgoingGrade);
      if (handoff > 0.) gradedIncoming = applyCssGrade(incomingColor.rgb, uIncomingGrade);
    }

    // The leaves and the masonry travel through the same bank of mist.
    // Hold the painted structure together while the view first opens.
    float thresholdHold = stonework * (1. - smoothstep(.18, .48, uProgress));
    handoff *= 1. - thresholdHold * .83;
    mistEdge *= 1. - thresholdHold * .75;

    float sceneWeight = (1.0 - handoff) * sceneColor.a * sceneCoverage;
    float incomingWeight = handoff * incomingColor.a * incomingCoverage;
    float totalWeight = sceneWeight + incomingWeight;
    if (totalWeight < 0.001) discard;

    vec3 composed = (
      gradedScene * sceneWeight + gradedIncoming * incomingWeight
    ) / totalWeight;
    float composedLuminance = dot(composed, vec3(0.2126, 0.7152, 0.0722));
    float pigmentLuminance = max(0.08, dot(uPigment, vec3(0.2126, 0.7152, 0.0722)));
    vec3 luminousPigment = uPigment * (composedLuminance / pigmentLuminance);
    vec3 atmosphere = mix(vec3(composedLuminance + .11), luminousPigment + .065, .45);
    if (uAtmosphericPassage > .5) atmosphere = mix(vec3(mix(composedLuminance, .86, .46)), uPigment, .13);
    composed = mix(composed, atmosphere, mistEdge * mix(.27, .31, uAtmosphericPassage));
    // Touch scrolling can rest a fraction of a pixel from a chapter boundary.
    // Fade the contour cover there, never the subjects' continuous animation.
    float actorCoverage = (outgoingActorCoverage * sceneWeight
      + incomingActorCoverage * incomingWeight) / totalWeight;
    float liveCoverage = smoothstep(0., .02, actorCoverage);
    gl_FragColor = vec4(composed, clamp(totalWeight, 0.0, 1.0) * max(uEnvelope, liveCoverage));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;



function createTexture(image, colorTexture = false, wrapLongitude = false, mipmaps = wrapLongitude) {
  const texture = new THREE.Texture(image);
  if (image.close) texture.addEventListener('dispose', () => image.close());
  texture.colorSpace = colorTexture ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = mipmaps;
  if (wrapLongitude) texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export const CinematicContourDissolve = memo(function CinematicContourDissolve({
  theme = 'default',
  className = '',
}) {
  const canvasRef = useRef(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        powerPreference: 'high-performance',
        premultipliedAlpha: true,
      });
    } catch (error) {
      return undefined;
    }

    const resources = new Map();
    const resourceRetryAt = new Map();
    const sceneTextures = new Map();
    const wallpaperTextures = new Map();
    const wallpaperRequests = new Map();
    const geometryTextures = new Map();
    const projectionNodes = new Array(SCENE_PROJECTION_SELECTORS.length).fill(null);
    const motion = { ...getSpatialMotion() };
    const gatewayTransition = { ...getGatewayTransition() };
    const themeTransition = { ...getThemeContourTransition() };
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = reducedQuery.matches;
    const initialGrade = THEME_GRADES[themeRef.current] || THEME_GRADES.default;
    const initialPigment = mistTint(themeRef.current);
    let disposed = false;
    let frame = 0;
    let width = 1;
    let height = 1;
    let renderedPixelRatio = 0;
    let gatewayTransitionPending = motion.scenePosition < 1;
    let fallbackProjection = { left: 0, top: 0, width: 1, height: 1, viewportWidth: 1 };
    let themeTransitionProjection = null;
    let themeTransitionProjectionToken = -1;
    let themeSealPose = getGateSealPose();
    let sealPreview = null;
    let preparedSealTexture = null;
    let preparedSealVersion = -1;
    let actorTime = 0;
    let actorVisibleAt = null;
    let actorAnimation;
    const actorClock = createPaintedMotionClock();
    const actorProfileKeys = ['', ''];
    const actorArrays = () => Array.from({ length: MAX_PAINTED_SUBJECTS }, () => new THREE.Vector4(0, 0, 1, 1));

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.autoClear = true;

    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uScene: { value: null },
        uIncomingScene: { value: null },
        uGeometry: { value: null },
        uViewport: { value: new THREE.Vector2(1, 1) },
        uProjection: { value: new THREE.Vector4(0, 0, 1, 1) },
        uIncomingProjection: { value: new THREE.Vector4(0, 0, 1, 1) },
        uSource: { value: new THREE.Vector2(0.5, 0.5) },
        uSourceReach: { value: 0.72 },
        uOriginFocus: { value: 0 },
        uProgress: { value: 0 },
        uEnvelope: { value: 0 },
        uOutgoingGrade: { value: new THREE.Vector4(...initialGrade) },
        uIncomingGrade: { value: new THREE.Vector4(...initialGrade) },
        uPigment: { value: new THREE.Vector3(...initialPigment) },
        uApplyGrade: { value: 0 },
        uAtmosphericPassage: { value: 0 },
        uOutgoingSeal: { value: new THREE.Vector4() },
        uIncomingSeal: { value: new THREE.Vector4() },
        uSealAngles: { value: new THREE.Vector2() },
        uGateLeft: { value: new THREE.Vector4() },
        uGateRight: { value: new THREE.Vector4() },
        uGateBase: { value: new THREE.Vector4() },
        uGateHinges: { value: new THREE.Vector4(1, 0, 1, 0) },
        uGateContour: { value: null }, uGateContourBounds: { value: new THREE.Vector4() },
        uGateIllumination: { value: 0 },
        uActorIdle: { value: 0 },
        uActorTime: { value: 0 },
        uActorStrength: { value: 0 },
        uWallpaperOffset: { value: new THREE.Vector2() },
        uOutgoingBacking: { value: null }, uOutgoingMatte: { value: null },
        uIncomingBacking: { value: null }, uIncomingMatte: { value: null },
        uOutgoingSceneMatte: { value: null }, uIncomingSceneMatte: { value: null },
        uOutgoingSky: { value: null }, uIncomingSky: { value: null },
        uOutgoingEclipse: { value: null }, uIncomingEclipse: { value: null },
        uOutgoingEclipseDaylight: { value: 0 }, uIncomingEclipseDaylight: { value: 0 },
        uOutgoingSunlight: { value: new THREE.Vector4() }, uIncomingSunlight: { value: new THREE.Vector4() },
        uOutgoingAura: { value: new THREE.Color() }, uIncomingAura: { value: new THREE.Color() },
        uOutgoingEclipseRise: { value: 0 }, uIncomingEclipseRise: { value: 0 }, uEclipseTurn: { value: 0 },
        uOutgoingTerrain: { value: 0 }, uIncomingTerrain: { value: 0 },
        uOutgoingPaperDelta: { value: 0 }, uIncomingPaperDelta: { value: 0 },
        uOutgoingWallpaperMoon: { value: new THREE.Vector4() }, uIncomingWallpaperMoon: { value: new THREE.Vector4() },
        uOutgoingCaseOrigin: { value: new THREE.Vector4() }, uIncomingCaseOrigin: { value: new THREE.Vector4() },
        uOutgoingCaseDestination: { value: new THREE.Vector4() }, uIncomingCaseDestination: { value: new THREE.Vector4() },
        uOutgoingCaseLight: { value: 0 }, uIncomingCaseLight: { value: 0 },
        uOutgoingCaseFocus: { value: 0 }, uIncomingCaseFocus: { value: 0 },
        uOutgoingLayers: { value: 0 }, uIncomingLayers: { value: 0 },
        uDiscoveryCount: { value: 0 },
        uDiscoveries: { value: Array.from({ length: MAX_DISCOVERIES }, () => new THREE.Vector4()) },
        uDiscoveryOrigins: { value: Array.from({ length: MAX_DISCOVERIES }, () => new THREE.Vector4()) },
        uOutgoingDiscoveryContext: { value: -1 },
        uIncomingDiscoveryContext: { value: -1 },
        uOutgoingActorRegions: { value: actorArrays() },
        uIncomingActorRegions: { value: actorArrays() },
        uOutgoingActorMotion: { value: actorArrays() },
        uIncomingActorMotion: { value: actorArrays() },
        uOutgoingActorEdges: { value: Array.from({ length: MAX_PAINTED_SUBJECTS }, () => new THREE.Vector2(1.1, .01)) },
        uIncomingActorEdges: { value: Array.from({ length: MAX_PAINTED_SUBJECTS }, () => new THREE.Vector2(1.1, .01)) },
        uOutgoingBackdropClip: { value: new THREE.Vector4() },
        uIncomingBackdropClip: { value: new THREE.Vector4() },
        uOutgoingActorCount: { value: 0 },
        uIncomingActorCount: { value: 0 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const geometry = new THREE.PlaneGeometry(2, 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);

    const requestResource = (filename) => {
      const existing = resources.get(filename);
      if (existing !== undefined && (existing !== false || performance.now() < resourceRetryAt.get(filename))) {
        resources.delete(filename); resources.set(filename, existing);
        return existing;
      }
      resources.set(filename, null);
      retryAssetLoad(() => loadCinematicGeometryField(filename).catch(() => null), { loaded: value => Boolean(value?.image) })
        .then((resource) => {
          if (disposed) return;
          resources.set(filename, resource || false);
          if (resource) { resourceRetryAt.delete(filename); scheduleDraw(); }
          else resourceRetryAt.set(filename, performance.now() + 5000);
          while (resources.size > MAX_GEOMETRY_TEXTURES) {
            const oldest = resources.keys().next().value;
            resources.delete(oldest); resourceRetryAt.delete(oldest);
          }
        })
        .catch(() => {
          if (!disposed) { resources.set(filename, false); resourceRetryAt.set(filename, performance.now() + 5000); }
        });
      return null;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      // Particle quality changes must never resize the background mid-dissolve.
      const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        MAX_PIXEL_RATIO,
        Math.sqrt(MAX_RENDER_PIXELS / (width * height)),
      );
      if (
        Math.abs(canvas.width - width * pixelRatio) < 1
        && Math.abs(canvas.height - height * pixelRatio) < 1
        && Math.abs(renderedPixelRatio - pixelRatio) < 0.01
      ) return;
      renderedPixelRatio = pixelRatio;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      material.uniforms.uViewport.value.set(width, height);
      fallbackProjection = getSceneCoverProjection(width, height);
      themeTransitionProjection = null;
    };

    const getProjectionNode = (sceneIndex) => {
      if (sceneIndex === 0) {
        const canvas = document.querySelector('.gateway-sequence-canvas');
        const frameIndex = Number.parseInt(canvas?.dataset.frameIndex || '0', 10);
        return document.querySelector(
          `.gateway-sequence-preloads img[data-frame-index="${frameIndex}"]`,
        );
      }
      const cached = projectionNodes[sceneIndex];
      if (cached?.isConnected) return cached;
      const node = document.querySelector(SCENE_PROJECTION_SELECTORS[sceneIndex]);
      projectionNodes[sceneIndex] = node;
      return node;
    };

    const getSceneTexture = (image) => {
      const source = image.currentSrc || image.src;
      // The preload snapshot and the native plate are different Image objects
      // for the same decoded artwork. Keep one GPU upload across that handoff.
      const cached = sceneTextures.get(source);
      if (!cached) {
        const texture = createTexture(image, true);
        sceneTextures.set(source, { texture });
        return texture;
      }
      sceneTextures.delete(source); sceneTextures.set(source, cached);
      return cached.texture;
    };
    const getGeometryTexture = image => {
      // The tracer field and the preload can use different Image objects.
      const key = image.currentSrc || image.src || image;
      const texture = geometryTextures.get(key) ?? createTexture(image);
      geometryTextures.delete(key);
      geometryTextures.set(key, texture);
      return texture;
    };
    const trimTextures = () => {
      const activeTextures = new Set([
        material.uniforms.uScene.value,
        material.uniforms.uIncomingScene.value,
        material.uniforms.uGeometry.value,
      ]);
      for (const key of sceneTextures.keys()) {
        if (sceneTextures.size <= MAX_SCENE_TEXTURES) break;
        if (activeTextures.has(sceneTextures.get(key).texture)) continue;
        sceneTextures.get(key).texture.dispose(); sceneTextures.delete(key);
      }
      for (const key of geometryTextures.keys()) {
        if (geometryTextures.size <= MAX_GEOMETRY_TEXTURES) break;
        if (activeTextures.has(geometryTextures.get(key))) continue;
        geometryTextures.get(key).dispose(); geometryTextures.delete(key);
      }
      for (const [key, textures] of wallpaperTextures) {
        if (wallpaperTextures.size <= 2) break;
        if (!textures || textures.backing === material.uniforms.uOutgoingBacking.value
          || textures.backing === material.uniforms.uIncomingBacking.value) continue;
        for (const texture of [textures.backing, textures.matte, textures.sceneMatte]) texture.dispose();
        textures.sky?.dispose();
        textures.eclipse?.dispose();
        textures.clean?.dispose();
        textures.gateContour?.dispose();
        wallpaperTextures.delete(key);
      }
      canvas.dataset.sceneTextures = String(sceneTextures.size);
      canvas.dataset.geometryTextures = String(geometryTextures.size);
    };

    // Plates and relief maps arrive independently. Share a frame budget
    // across both queues so their first uploads cannot pile up in one frame.
    let uploadTick = -1, uploadMs = 0;
    const uploadTextures = async (textures, bitmaps) => {
      for (const texture of textures) {
        if (disposed) return;
        const tick = document.timeline.currentTime;
        if (tick !== uploadTick) { uploadTick = tick; uploadMs = 0; }
        while (uploadMs >= 2) {
          await new Promise(resolve => requestAnimationFrame(resolve));
          if (disposed) return;
          if (uploadTick === null || uploadTick !== document.timeline.currentTime) {
            uploadTick = document.timeline.currentTime;
            uploadMs = 0;
          }
        }
        const start = performance.now();
        uploadPainting(renderer, texture, bitmaps?.get(texture));
        uploadMs += performance.now() - start;
      }
    };
    const unregisterPreparer = className.includes('boot-contour-dissolve') ? () => {}
      : registerContourPaintingPreparer(async ({ fromImage, toImage, geometryImage, layerSource, fromTheme, toTheme }, getBitmap) => {
        if (layerSource) {
          const entry = getWallpaperLayers(layerSource);
          if (entry && (!reducedMotion || entry.lake)) await prepareWallpaperLayers(entry);
          return;
        }
        const uploads = [];
        const required = [];
        const bitmaps = new Map();
        const stage = async (image, getTexture, cache) => {
          const key = image.currentSrc || image.src;
          const bitmap = cache.has(key) ? null : await getBitmap(image);
          if (disposed) return;
          const texture = getTexture(image);
          uploads.push(texture);
          if (bitmap) bitmaps.set(texture, bitmap);
        };
        const staging = [];
        if (geometryImage?.naturalWidth) staging.push(stage(geometryImage, getGeometryTexture, geometryTextures));
        for (const image of new Set([toImage, fromImage])) {
          if (disposed || !image?.complete || !image.naturalWidth) continue;
          staging.push(stage(image, getSceneTexture, sceneTextures));
          const entry = getWallpaperLayers(image.currentSrc || image.src);
          if (!entry || (reducedMotion && !entry.lake)) continue;
          const pending = prepareWallpaperLayers(entry);
          // Chapter navigation can stream distant relief. For a palette swap
          // both faces share the same silhouette from the very first frame.
          if (entry.delta && !entry.lake && !wallpaperTextures.has(entry)
            && (!fromTheme || fromTheme === toTheme)) continue;
          required.push(Promise.resolve(pending).then(layers => {
            if (layers && image === toImage && image !== fromImage) layers.readyAt = -Infinity;
          }));
        }
        await Promise.all(staging);
        await Promise.all([uploadTextures(uploads, bitmaps), ...required]);
      });

    const prepareGatePainting = () => {
      if (className.includes('boot-contour-dissolve') || document.hidden) return;
      const image = getProjectionNode(0);
      if (!image?.complete || !image.naturalWidth) return;
      const texture = getSceneTexture(image);
      if (texture === preparedSealTexture && texture.version === preparedSealVersion) return;
      // Upload and compile while the gate is resting, not on its first hover.
      renderer.initTexture(texture);
      material.uniforms.uScene.value = texture;
      material.uniforms.uIncomingScene.value = texture;
      material.uniforms.uGeometry.value = texture;
      renderer.compile(scene, camera);
      preparedSealTexture = texture;
      preparedSealVersion = texture.version;
      const incoming = getProjectionNode(1);
      if (incoming?.complete && incoming.naturalWidth) renderer.initTexture(getSceneTexture(incoming));
      requestResource(getCinematicGeometryAsset(themeRef.current, 0, 0));
      trimTextures();
      canvas.dataset.sealPrepared = image.currentSrc || image.src;
    };

    const wallpaperRoot = canvas.closest('.archive-viewport');
    const isBootCanvas = className.includes('boot-contour-dissolve');
    let eclipseStartedAt;
    let eclipseFirstRiseAt;
    const bindArtworkDepth = (selector, property, scale) => {
      let artwork;
      return (strength, projection) => {
        if (isBootCanvas || (!strength && !artwork && !projection)) return;
        if (!artwork?.isConnected) artwork = wallpaperRoot?.querySelector(selector);
        if (!artwork) return;
        const offset = material.uniforms.uWallpaperOffset.value;
        const depth = scale * strength * wallpaperReveal(offset.length() * strength);
        setCachedStyleProperty(artwork, `${property}-x`, `${(offset.x * depth).toFixed(2)}px`);
        setCachedStyleProperty(artwork, `${property}-y`, `${(offset.y * depth).toFixed(2)}px`);
        if (projection) {
          // Use the same cover crop as this frame, including orientation swaps.
          for (const key of ['left', 'top', 'width', 'height']) {
            setCachedStyleProperty(artwork, `--plate-${key}`, projection[key].toFixed(2) + 'px');
          }
        }
      };
    };
    const syncCoreWallpaper = bindArtworkDepth('.core-atlas', '--atlas-depth', .92);
    const syncContactWallpaper = bindArtworkDepth('.contact-atlas', '--contact-depth', 1);
    const syncJourney = bindArtworkDepth('.journey-plane', '--journey', HOME_TRAVELLER_DEPTH);
    let chronicleRegistered = false;
    const syncChronicleWallpaper = (side, projection) => {
      if (isBootCanvas || !wallpaperRoot || (!side && !chronicleRegistered)) return;
      chronicleRegistered = Boolean(side);
      const offset = material.uniforms.uWallpaperOffset.value;
      const strength = side ? material.uniforms[`u${side}Layers`].value : 0;
      const pose = strength * wallpaperReveal(offset.length() * strength);
      setCachedStyleProperty(wallpaperRoot, '--chronicle-shift-x', `${(offset.x * pose).toFixed(2)}px`);
      setCachedStyleProperty(wallpaperRoot, '--chronicle-shift-y', `${(offset.y * pose).toFixed(2)}px`);
      const moon = side && material.uniforms[`u${side}WallpaperMoon`].value;
      const anchor = moon?.z && projection ? [
        projection.left + moon.x * projection.width, projection.top + moon.y * projection.height,
        moon.z * projection.width,
      ] : [];
      ['x', 'y', 'radius'].forEach((key, i) => setCachedStyleProperty(wallpaperRoot,
        `--chronicle-painted-moon-${key}`, anchor.length ? `${anchor[i].toFixed(2)}px` : ''));
    };
    let gateEntry;
    let travellerThoughts;
    let eclipseCopy;
    const syncHomeWallpaper = (strength, eclipseHeight = 0, eclipseRise = 1) => {
      if (isBootCanvas) return;
      if (!gateEntry?.isConnected) gateEntry = wallpaperRoot?.querySelector('.gate-seal-entry');
      if (!travellerThoughts?.isConnected) travellerThoughts = wallpaperRoot?.querySelector('[data-home-scene-anchor="traveller"]');
      if (!eclipseCopy?.isConnected) eclipseCopy = wallpaperRoot?.querySelector('[data-home-scene-anchor="eclipse"]');
      const offset = material.uniforms.uWallpaperOffset.value;
      const motion = strength * wallpaperReveal(offset.length() * strength);
      if (gateEntry) {
        setCachedStyleProperty(gateEntry, '--gate-wallpaper-x', `${(offset.x * motion * GATE_WALLPAPER_DEPTH).toFixed(3)}px`);
        setCachedStyleProperty(gateEntry, '--gate-wallpaper-y', `${(offset.y * motion * GATE_WALLPAPER_DEPTH).toFixed(3)}px`);
      }
      if (travellerThoughts) {
        setCachedStyleProperty(travellerThoughts, '--traveller-depth-x', `${(offset.x * motion * HOME_TRAVELLER_DEPTH).toFixed(3)}px`);
        setCachedStyleProperty(travellerThoughts, '--traveller-depth-y', `${(offset.y * motion * HOME_TRAVELLER_DEPTH).toFixed(3)}px`);
      }
      if (eclipseCopy) {
        const orbitX = offset.x * motion * MERIDIAN_ECLIPSE_DEPTH;
        const orbitY = offset.y * motion * MERIDIAN_ECLIPSE_DEPTH;
        const rise = eclipseHeight * MERIDIAN_ECLIPSE_RISE * (1 - eclipseRise);
        // Match the satellite's projected position rather than its rotating pigment.
        setCachedStyleProperty(eclipseCopy, '--eclipse-depth-x', `${orbitX.toFixed(3)}px`);
        setCachedStyleProperty(eclipseCopy, '--eclipse-depth-y', `${(orbitY + rise).toFixed(3)}px`);
      }
    };

    const stage = canvas.parentElement;
    const presentPainting = full => {
      if (!isBootCanvas) stage.toggleAttribute('data-full-painting', full && !renderer.getContext().isContextLost());
    };
    const restorePlate = () => presentPainting(false);
    canvas.addEventListener('webglcontextlost', restorePlate);
    const clear = (reason = 'idle') => {
      restorePlate();
      if (gateEntry || eclipseCopy) syncHomeWallpaper(0);
      syncCoreWallpaper(0);
      syncJourney(0);
      syncContactWallpaper(0);
      syncChronicleWallpaper();
      canvas.style.visibility = 'hidden';
      canvas.dataset.sealState = reason;
      delete canvas.dataset.sealRendering;
      delete canvas.dataset.dissolveSource;
      delete canvas.dataset.dissolveMaterial;
      delete canvas.dataset.dissolveProgress;
      delete canvas.dataset.gateAperture;
      delete canvas.dataset.eclipseRise;
      delete canvas.dataset.eclipseTurn;
      canvas.dataset.actorState = reason;
      delete canvas.dataset.caseFlight;
      if (!className.includes('boot-contour-dissolve')) caseStudyLens.setSurface(null);
      renderer.clear();
    };

    const prepareWallpaperLayers = entry => {
      if (!entry) return null;
      if (wallpaperTextures.has(entry)) {
        const cached = wallpaperTextures.get(entry);
        wallpaperTextures.delete(entry);
        wallpaperTextures.set(entry, cached);
        return cached;
      }
      if (!wallpaperRequests.has(entry)) {
        // Contact has no rotating globe atlas, so the lake reuses that sampler.
        const paths = [entry.delta ?? entry.backing, entry.matte, entry.sceneMatte, entry.sky ?? entry.face ?? entry.water, entry.clean, entry.eclipse ?? entry.solarAtlas ?? entry.lake, entry.gateContour];
        const pending = Promise.all(paths.map(path => path ? loadWallpaperSource(`${import.meta.env.BASE_URL}${path}`) : null))
          .then(async sources => {
            const [backing, matte, sceneMatte, sky, clean, eclipse, gateContour] = sources;
            if (disposed || !backing || !matte || !sceneMatte
              || ((entry.sky || entry.water) && !sky)
              || (entry.eclipse && (!clean || !eclipse))
              || ((entry.solarAtlas || entry.lake) && !eclipse)) {
              sources.forEach(source => source?.close?.());
              if (!disposed) wallpaperTextures.set(entry, null);
              return null;
            }
            const textures = {
              backing: createTexture(backing, !entry.delta),
              matte: createTexture(matte, false, false, Boolean(entry.eclipse)),
              paperDelta: Boolean(entry.delta),
              sceneMatte: createTexture(sceneMatte), readyAt: performance.now(),
              sky: sky ? createTexture(sky, !entry.water) : null,
              clean: clean ? createTexture(clean, true) : null,
              eclipse: eclipse ? createTexture(eclipse, true, true) : null,
              gateContour: gateContour ? createTexture(gateContour, false, false, true) : null,
              terrain: entry.water ? 2 : Number(Boolean(entry.sky)),
              face: Boolean(entry.face && sky),
            };
            if (textures.eclipse && (entry.solarAtlas || entry.eclipse?.endsWith('-dark-detail.webp'))) {
              textures.eclipse.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
            }
            if (!isBootCanvas) {
              const uploads = [textures.eclipse, textures.clean, textures.sky, textures.backing,
                textures.matte, textures.sceneMatte, textures.gateContour].filter(Boolean);
              try {
                await uploadTextures(uploads);
              } catch (error) {
                uploads.forEach(texture => texture.dispose());
                throw error;
              }
              if (disposed) { uploads.forEach(texture => texture.dispose()); return null; }
              textures.readyAt = performance.now();
            }
            wallpaperTextures.set(entry, textures);
            if (entry.lake && reducedMotion) scheduleDraw();
            return textures;
          }).catch(() => {
            if (!disposed) wallpaperTextures.set(entry, null);
            return null;
          }).finally(() => wallpaperRequests.delete(entry));
        wallpaperRequests.set(entry, pending);
      }
      return wallpaperRequests.get(entry);
    };

    const setWallpaperLayers = (side, image, enabled, appearance) => {
      const entry = enabled && getWallpaperLayers(image.currentSrc || image.src);
      if (entry && !wallpaperTextures.has(entry)) prepareWallpaperLayers(entry);
      const textures = wallpaperTextures.get(entry);
      material.uniforms[`u${side}Backing`].value = textures?.backing ?? null;
      material.uniforms[`u${side}Matte`].value = textures?.matte ?? null;
      material.uniforms[`u${side}SceneMatte`].value = textures?.sceneMatte ?? null;
      material.uniforms[`u${side}Sky`].value = textures?.sky ?? null;
      material.uniforms[`u${side}Eclipse`].value = textures?.eclipse ?? null;
      material.uniforms[`u${side}EclipseDaylight`].value = Number(isLightAppearance(appearance));
      if (side === 'Outgoing') material.uniforms.uGateContour.value = textures?.gateContour ?? null;
      if (textures?.eclipse && entry.eclipse) {
        const returning = side === 'Incoming' && themeTransition.active && themeTransition.kind === 'chapter'
          && themeTransition.sceneIndex !== 0;
        eclipseStartedAt ??= actorTime;
        const now = performance.now();
        eclipseFirstRiseAt ??= returning ? now - 500 : now;
        const rise = returning ? 1 : Math.min(smootherStep(Number(wallpaperRoot?.dataset.meridianRise ?? 0)),
          smootherStep((now - eclipseFirstRiseAt) / 500));
        material.uniforms[`u${side}EclipseRise`].value = rise;
        if (side === 'Outgoing') {
          canvas.dataset.eclipseRise = rise.toFixed(4);
          canvas.dataset.eclipseTurn = material.uniforms.uEclipseTurn.value.toFixed(4);
        }
      } else if (side === 'Outgoing') {
        delete canvas.dataset.eclipseRise;
        delete canvas.dataset.eclipseTurn;
      }
      material.uniforms[`u${side}Terrain`].value = textures?.terrain ?? 0;
      material.uniforms[`u${side}PaperDelta`].value = textures?.paperDelta ? 1 : 0;
      const moon = textures?.terrain === 1
        ? MERIDIAN_ECLIPSE[image.naturalHeight > image.naturalWidth ? 'portrait' : 'wide']
        : textures && getWallpaperMoon(image.currentSrc || image.src);
      if (moon) material.uniforms[`u${side}WallpaperMoon`].value.fromArray(moon);
      else material.uniforms[`u${side}WallpaperMoon`].value.set(0, 0, 0, 0);
      const now = performance.now();
      const layerStrength = textures ? smootherStep((now - textures.readyAt) / 600) : 0;
      const focus = textures?.face ? caseStudyLens.sample(now) : 0;
      material.uniforms[`u${side}CaseFocus`].value = focus;
      if (side === 'Outgoing') {
        if (focus > 0.) canvas.dataset.caseFlight = 'true';
        else {
          delete canvas.dataset.caseFlight;
          if (!className.includes('boot-contour-dissolve')) caseStudyLens.setSurface(null);
        }
      }
      if (textures?.face) {
        const light = isLightAppearance(appearance);
        const portrait = image.naturalWidth < image.naturalHeight;
        const { origin } = caseStudyGeometry(width, height, portrait, light);
        material.uniforms[`u${side}CaseOrigin`].value.fromArray(origin);
        material.uniforms[`u${side}CaseLight`].value = Number(light);
        if (focus > 0.) {
          const { x: left, y: top, z: spanX, w: spanY } = material.uniforms[side === 'Outgoing' ? 'uProjection' : 'uIncomingProjection'].value;
          const offset = material.uniforms.uWallpaperOffset.value;
          const drift = WALLPAPER_ORBIT_DEPTH * layerStrength * wallpaperReveal(offset.length() * layerStrength);
          const surface = caseStudySurface(width, height, { left, top, width: spanX, height: spanY },
            portrait, light, focus, offset.x * drift, offset.y * drift);
          if (side === 'Outgoing') caseStudyLens.setSurface(surface);
          material.uniforms[`u${side}CaseDestination`].value.set((surface.x - left) / spanX, (surface.y - top) / spanY, surface.rx / spanX, surface.ry / spanY);
        }
      }
      material.uniforms[`u${side}Layers`].value = layerStrength;
      return textures?.clean ?? null;
    };

    const setActorProfiles = (sceneIndex, image, incoming = false, enabled = true, appearance = themeRef.current) => {
      const side = incoming ? 'Incoming' : 'Outgoing';
      // The loader has its own WebGL context. Use the registered first pose
      // there and warm the live atlas in the chapter renderer only.
      const clean = setWallpaperLayers(side, image, enabled && !isBootCanvas, appearance);
      const [r, g, b] = satelliteGold(appearance);
      material.uniforms[`u${side}Sunlight`].value.set(r * r, g * g, b * b, enabled ? sceneIndex : -1);
      if (sceneIndex === 0) material.uniforms[`u${side}Aura`].value.set(travelerAura(appearance));
      const portrait = image.naturalHeight > image.naturalWidth;
      material.uniforms[`u${side}DiscoveryContext`].value = enabled ? discoveryContext(sceneIndex, appearance, portrait) : -1;
      const key = `${sceneIndex}:${portrait}:${enabled}`;
      if (actorProfileKeys[Number(incoming)] === key) return clean;
      actorProfileKeys[Number(incoming)] = key;
      const subjects = enabled ? getPaintedSubjects(sceneIndex, portrait) : [];
      material.uniforms[`u${side}BackdropClip`].value.set(...getPaintedBackdropClip(sceneIndex, portrait));
      material.uniforms[`u${side}ActorCount`].value = subjects.length;
      subjects.forEach((subject, i) => {
        material.uniforms[`u${side}ActorRegions`].value[i].set(...subject.region);
        material.uniforms[`u${side}ActorMotion`].value[i].set(subject.mode, Math.PI * 2 / subject.period, subject.amount, subject.scroll);
        material.uniforms[`u${side}ActorEdges`].value[i].set(subject.horizon, portrait ? .005 : .009);
      });
      return clean;
    };

    const drawRestingSubjects = sceneIndex => {
      const image = getProjectionNode(sceneIndex);
      if (!image?.complete || !image.naturalWidth || (material.uniforms.uActorStrength.value <= 0 && sceneIndex !== 5)) {
        clear('idle');
        return;
      }
      const projection = readSceneImageProjection(image, fallbackProjection, width);
      const texture = getSceneTexture(image);
      // The moving subjects already sample the full registered painting.
      // Keep the native base when it can show finer detail than the canvas.
      const full = !isBootCanvas && image.src.includes('/painted-v1/')
        && renderedPixelRatio >= Math.min(window.devicePixelRatio || 1, image.naturalWidth / projection.width)
        && projection.left <= 0 && projection.top <= 0
        && projection.width + projection.left >= width && projection.height + projection.top >= height;
      material.uniforms.uActorIdle.value = full ? 2 : 1;
      material.uniforms.uScene.value = texture;
      material.uniforms.uIncomingScene.value = texture;
      material.uniforms.uGeometry.value = texture;
      material.uniforms.uProjection.value.set(projection.left, projection.top, projection.width, projection.height);
      material.uniforms.uIncomingProjection.value.copy(material.uniforms.uProjection.value);
      material.uniforms.uOutgoingSeal.value.set(0, 0, 0, 0);
      material.uniforms.uIncomingSeal.value.set(0, 0, 0, 0);
      const clean = setActorProfiles(sceneIndex, image);
      material.uniforms.uScene.value = clean ?? texture;
      setWallpaperLayers('Incoming', image, false);
      if (sceneIndex === 0) syncHomeWallpaper(material.uniforms.uOutgoingLayers.value,
        clean ? projection.height : 0, material.uniforms.uOutgoingEclipseRise.value);
      else syncHomeWallpaper(0);
      syncCoreWallpaper(sceneIndex === 1 ? material.uniforms.uOutgoingLayers.value : 0);
      if (sceneIndex > 0 && sceneIndex < 5) syncJourney(material.uniforms.uOutgoingLayers.value, projection);
      if (sceneIndex === 5) syncContactWallpaper(material.uniforms.uOutgoingLayers.value, projection);
      else syncContactWallpaper(0);
      if (sceneIndex === 3) syncChronicleWallpaper('Outgoing', projection);
      else syncChronicleWallpaper();
      canvas.style.visibility = 'visible';
      renderer.render(scene, camera);
      presentPainting(full);
      trimTextures();
      canvas.dataset.sealState = 'idle';
      canvas.dataset.actorDrawCalls = String(renderer.info.render.calls);
      canvas.dataset.actorState = 'looping';
      canvas.dataset.actorScenes = String(sceneIndex);
      canvas.dataset.actorSubjects = getPaintedSubjects(sceneIndex, image.naturalHeight > image.naturalWidth).map(subject => subject.name).join(',');
      delete canvas.dataset.sealRendering;
      delete canvas.dataset.dissolveSource;
      delete canvas.dataset.dissolveMaterial;
      delete canvas.dataset.dissolveProgress;
      delete canvas.dataset.gateAperture;
    };

    const applyThemeGrades = (outgoingTheme, incomingTheme, progress = 0) => {
      const outgoingGrade = THEME_GRADES[outgoingTheme] || THEME_GRADES.default;
      const incomingGrade = THEME_GRADES[incomingTheme] || THEME_GRADES.default;
      const outgoingPigment = mistTint(outgoingTheme);
      const incomingPigment = mistTint(incomingTheme);
      material.uniforms.uOutgoingGrade.value.set(...outgoingGrade);
      material.uniforms.uIncomingGrade.value.set(...incomingGrade);
      material.uniforms.uPigment.value.set(
        THREE.MathUtils.lerp(outgoingPigment[0], incomingPigment[0], progress),
        THREE.MathUtils.lerp(outgoingPigment[1], incomingPigment[1], progress),
        THREE.MathUtils.lerp(outgoingPigment[2], incomingPigment[2], progress),
      );
    };

    const resolveTransition = () => {
      if (motion.scenePosition < 1) gatewayTransitionPending = true;
      if (
        gatewayTransitionPending
        && motion.scenePosition >= 1
        && gatewayTransition.handoff >= 0.99999
      ) {
        gatewayTransitionPending = false;
      }

      if (gatewayTransitionPending) {
        const gatewayProgress = clampUnit(gatewayTransition.progress);
        return {
          transition: {
            fromIndex: 0,
            toIndex: 1,
            mix: gatewayDissolveProgress(gatewayTransition.handoff),
          },
          blend: getTracerSceneBlend(themeRef.current, 0),
          gatewayFrameIndex: Math.round(gatewayProgress * (GATEWAY_FRAME_COUNT - 1)),
        };
      }

      const transition = getCinematicAtmosphereTransition(motion.scenePosition);
      return {
        transition,
        blend: getTracerSceneBlend(themeRef.current, motion.scenePosition),
        gatewayFrameIndex: 0,
      };
    };

    const draw = (now = performance.now()) => {
      frame = 0;
      if (disposed || document.hidden) return;
      if (reducedMotion) {
        const { blend } = resolveTransition();
        if (!isBootCanvas && blend.fromIndex === 5 && !themeTransition.active) {
          material.uniforms.uActorStrength.value = 0;
          material.uniforms.uDiscoveryCount.value = 0;
          material.uniforms.uWallpaperOffset.value.set(0, 0);
          drawRestingSubjects(5);
          return;
        }
        clear('reduced-motion');
        return;
      }
      const actorsReady = !className.includes('boot-contour-dissolve')
        && canvas.closest('.archive-viewport')?.classList.contains('experience-visible');
      if (actorsReady) actorVisibleAt ??= actorTime;
      else actorVisibleAt = null;
      material.uniforms.uActorTime.value = actorTime;
      const eclipseTurn = ((actorTime - (eclipseStartedAt ?? actorTime)) % MERIDIAN_ECLIPSE_TURN_SECONDS) * Math.PI * 2 / MERIDIAN_ECLIPSE_TURN_SECONDS;
      material.uniforms.uEclipseTurn.value = eclipseTurn;
      const discoveries = className.includes('boot-contour-dissolve') ? [] : scenicDiscoveryField.sample(now);
      material.uniforms.uDiscoveryCount.value = discoveries.length;
      discoveries.forEach((discovery, index) => {
        material.uniforms.uDiscoveries.value[index].set(0, discovery.index, discovery.age, discovery.strength);
        material.uniforms.uDiscoveryOrigins.value[index].set(discovery.x, discovery.y, discovery.context, 0);
      });
      canvas.dataset.discoveryCount = String(discoveries.length);
      canvas.dataset.discoveryStrength = discoveries.reduce((strength, discovery) => Math.max(strength, discovery.strength), 0).toFixed(4);
      material.uniforms.uActorStrength.value = actorsReady ? smootherStep((actorTime - actorVisibleAt) / 1.5) : 0;
      material.uniforms.uActorIdle.value = 0;
      canvas.dataset.actorTime = actorTime.toFixed(4);

      const themeTransitionActive = Boolean(
        themeTransition.active
        && themeTransition.fromImage
        && themeTransition.toImage
        && themeTransition.geometryImage,
      );
      // The top-level loader canvas owns this reveal. A second copy underneath
      // would reveal another dissolve instead of the final painting.
      if (themeTransitionActive && themeTransition.fromTheme === 'boot'
        && !className.includes('boot-contour-dissolve')) {
        const home = getProjectionNode(0);
        if (home?.naturalWidth) prepareWallpaperLayers(getWallpaperLayers(home.currentSrc || home.src));
        clear();
        return;
      }
      let progress;
      let outgoingImage;
      let incomingImage;
      let geometryImage;
      let sourceField;
      let outgoingTheme;
      let incomingTheme;
      let envelope;
      let outgoingSceneIndex = 0;
      let incomingSceneIndex = 0;
      const sealPose = getGateSealPose(now);
      if (!themeTransitionActive && sealPose.dissolving && sealPose.moving
        && sealPose.theme === themeRef.current && motion.scenePosition < .00001
        && !document.hidden) scheduleDraw();
      const sealPreviewActive = !themeTransitionActive && sealPose.dissolving
        && sealPose.theme === themeRef.current && motion.scenePosition < .00001
        && sealPose.angle > .00001 && !className.includes('boot-contour-dissolve');
      const continuingSeal = themeTransitionActive && themeTransition.gateEntry
        && themeTransition.sceneIndex === 0 && themeTransition.targetSceneIndex === 1;

      // Education and Experience share one sky and foreground. Keep their
      // live clock and parallax, even as the chapter UI changes hands.
      if (themeTransitionActive && themeTransition.kind === 'chapter'
        && themeTransition.sceneIndex === 3 && themeTransition.targetSceneIndex === 3) {
        drawRestingSubjects(3);
        return;
      }

      if (themeTransitionActive) {
        progress = continuingSeal ? gatePassageProgress(themeTransition.linearProgress) : themeTransition.progress;
        outgoingImage = themeTransition.fromImage;
        incomingImage = themeTransition.toImage;
        geometryImage = themeTransition.geometryImage;
        sourceField = getTracerSceneField(
          themeTransition.fromTheme,
          themeTransition.sceneIndex,
        );
        outgoingTheme = themeTransition.fromTheme;
        incomingTheme = themeTransition.toTheme;
        envelope = 1;
        outgoingSceneIndex = themeTransition.sceneIndex;
        incomingSceneIndex = themeTransition.targetSceneIndex ?? themeTransition.sceneIndex;
      } else if (sealPreviewActive) {
        const geometryResource = requestResource(getCinematicGeometryAsset(themeRef.current, 0, 0));
        if (!geometryResource?.image) { clear('geometry-loading'); return; }
        // Aperture only. Nothing outside the physical opening can see Cores
        // while the visitor is still holding or reversing the seal.
        progress = 0;
        outgoingImage = getProjectionNode(0);
        incomingImage = getProjectionNode(1);
        geometryImage = geometryResource.image;
        sourceField = getTracerSceneField(themeRef.current, 0);
        outgoingTheme = incomingTheme = themeRef.current;
        envelope = 1;
        incomingSceneIndex = 1;
      } else {
        const { transition, blend, gatewayFrameIndex } = resolveTransition();
        progress = transition.mix;
        if (
          blend.fromIndex === blend.toIndex
          || progress <= 0.00001
          || progress >= 0.99999
        ) {
          if (blend.fromIndex === 0 && !themeTransition.active) prepareGatePainting();
          sealPreview = null;
          drawRestingSubjects(progress >= .99999 ? blend.toIndex : blend.fromIndex);
          return;
        }
        outgoingImage = getProjectionNode(blend.fromIndex);
        incomingImage = getProjectionNode(blend.toIndex);
        const filename = getCinematicGeometryAsset(
          themeRef.current,
          blend.fromIndex,
          gatewayFrameIndex,
        );
        const geometryResource = requestResource(filename);
        if (!geometryResource?.image) {
          clear('geometry-loading');
          return;
        }
        geometryImage = geometryResource.image;
        sourceField = blend.from;
        outgoingTheme = themeRef.current;
        incomingTheme = themeRef.current;
        envelope = dissolveEnvelope(progress);
        outgoingSceneIndex = blend.fromIndex;
        incomingSceneIndex = blend.toIndex;
      }

      if (
        !outgoingImage?.complete
        || !outgoingImage.naturalWidth
        || !incomingImage?.complete
        || !incomingImage.naturalWidth
        || (!themeTransitionActive && outgoingImage.dataset?.src && !isPaintingReady(outgoingImage))
        || (!themeTransitionActive && incomingImage.dataset?.src && !isPaintingReady(incomingImage))
      ) {
        clear('painting-loading');
        return;
      }

      const outgoingTexture = getSceneTexture(outgoingImage);
      const incomingTexture = getSceneTexture(incomingImage);
      const geometryTexture = getGeometryTexture(geometryImage);

      let projection;
      let incomingProjection;
      const carriesSealPreview = continuingSeal && sealPreview?.theme === outgoingTheme;
      if (themeTransitionActive) {
        if (themeTransitionProjectionToken !== themeTransition.token) {
          themeTransitionProjection = null;
          themeTransitionProjectionToken = themeTransition.token;
        }
        const liveSceneImage = outgoingTheme === 'boot'
          ? document.getElementById('boot-gateway-frame')
          : getProjectionNode(themeTransition.sceneIndex);
        if (!themeTransitionProjection) {
          themeTransitionProjection = carriesSealPreview ? sealPreview.outgoingProjection : readSceneImageProjection(
            liveSceneImage,
            themeTransitionProjection || fallbackProjection,
            width,
          );
        }
        projection = themeTransitionProjection;
        incomingProjection = readSceneImageProjection(
          getProjectionNode(themeTransition.targetSceneIndex), fallbackProjection, width,
        );
        if (carriesSealPreview) {
          const follow = smootherStep(themeTransition.linearProgress);
          incomingProjection = { ...incomingProjection };
          for (const key of ['left', 'top', 'width', 'height']) {
            incomingProjection[key] = THREE.MathUtils.lerp(sealPreview.incomingProjection[key], incomingProjection[key], follow);
          }
        }
      } else {
        projection = readSceneImageProjection(outgoingImage, fallbackProjection, width);
        incomingProjection = readSceneImageProjection(
          incomingImage,
          fallbackProjection,
          width,
        );
        if (sealPreviewActive) {
          const portrait = outgoingImage.naturalHeight > outgoingImage.naturalWidth;
          const hinge = gateSealFaceBounds(portrait);
          const center = projection.left + hinge.x * projection.width;
          const shift = center - (incomingProjection.left + .5 * incomingProjection.width);
          // See Cores through the gate, then ease the camera back to its
          // chapter framing. Overscan keeps the moving painting edge hidden.
          const overscan = Math.abs(shift) / incomingProjection.width;
          const extraHeight = incomingProjection.height * overscan;
          incomingProjection = {
            ...incomingProjection,
            left: incomingProjection.left + shift - Math.abs(shift),
            top: incomingProjection.top - extraHeight,
            width: incomingProjection.width + Math.abs(shift) * 2,
            height: incomingProjection.height + extraHeight * 2,
          };
          sealPreview = { theme: outgoingTheme, outgoingProjection: projection, incomingProjection };
        } else sealPreview = null;
      }
      const source = sourceField?.source || [0.5, 0.5];
      applyThemeGrades(outgoingTheme, incomingTheme, progress);
      const outgoingIsHome = themeTransitionActive
        ? themeTransition.sceneIndex === 0
        : sealPreviewActive || sourceField?.motif === 'gateway';
      const incomingIsHome = themeTransitionActive
        ? (themeTransition.targetSceneIndex ?? themeTransition.sceneIndex) === 0
        : incomingImage === getProjectionNode(0);
      const setSealBounds = (uniform, image, enabled) => {
        if (!enabled) { uniform.value.set(0, 0, 0, 0); return; }
        const bounds = gateSealFaceBounds(image.naturalHeight > image.naturalWidth);
        uniform.value.set(bounds.x, bounds.y, bounds.radiusX, bounds.radiusY);
      };
      const outgoingPose = themeTransitionActive ? themeSealPose : sealPose;
      const outgoingAngle = outgoingIsHome && outgoingPose.theme === outgoingTheme ? outgoingPose.angle : 0;
      const incomingAngle = incomingIsHome && sealPose.theme === incomingTheme ? sealPose.angle : 0;
      setSealBounds(material.uniforms.uOutgoingSeal, outgoingImage, outgoingIsHome);
      setSealBounds(material.uniforms.uIncomingSeal, incomingImage, incomingIsHome);
      material.uniforms.uSealAngles.value.set(THREE.MathUtils.degToRad(outgoingAngle), THREE.MathUtils.degToRad(incomingAngle));
      const opening = sealPreviewActive || continuingSeal
        ? gateLeafPose(outgoingAngle, continuingSeal ? themeTransition.linearProgress : 0) : null;
      material.uniforms.uGateIllumination.value = opening?.illumination ?? 0;
      if (opening?.illumination > 0) {
        const orientation = outgoingImage.naturalHeight > outgoingImage.naturalWidth ? 'portrait' : 'wide';
        const [left, right] = GATE_LEAVES[orientation];
        material.uniforms.uGateContourBounds.value.fromArray(MERIDIAN_GATE_CONTOURS[orientation].bounds);
        material.uniforms.uGateLeft.value.set(left[0], left[1], left[2], left[3]);
        material.uniforms.uGateRight.value.set(right[0], right[1], right[2], right[3]);
        material.uniforms.uGateBase.value.set(left[4], left[5], right[4], right[5]);
        material.uniforms.uGateHinges.value.set(...gateLeafPerspective(left, opening.left), ...gateLeafPerspective(right, opening.right));
        canvas.dataset.gateAperture = opening.illumination.toFixed(4);
      } else delete canvas.dataset.gateAperture;
      const cleanOutgoing = setActorProfiles(outgoingSceneIndex, outgoingImage, false, outgoingTheme !== 'boot', outgoingTheme);
      const cleanIncoming = setActorProfiles(incomingSceneIndex, incomingImage, true, true, incomingTheme);
      if (outgoingIsHome && incomingIsHome
        && material.uniforms.uOutgoingMatte.value && material.uniforms.uIncomingMatte.value) {
        // A theme dissolve must not cross two different positions of the seal.
        material.uniforms.uIncomingLayers.value = material.uniforms.uOutgoingLayers.value;
      }
      if (outgoingIsHome) syncHomeWallpaper(material.uniforms.uOutgoingLayers.value,
        cleanOutgoing ? projection.height : 0, material.uniforms.uOutgoingEclipseRise.value);
      else if (incomingIsHome) syncHomeWallpaper(material.uniforms.uIncomingLayers.value,
        cleanIncoming ? incomingProjection.height : 0, material.uniforms.uIncomingEclipseRise.value);
      else syncHomeWallpaper(0);
      syncCoreWallpaper(outgoingSceneIndex === 1 ? material.uniforms.uOutgoingLayers.value
        : incomingSceneIndex === 1 ? material.uniforms.uIncomingLayers.value : 0);
      // The traveler's footing changes with the copy handoff, not when the
      // destination is selected. Keep the outgoing crop until he disappears.
      const departing = wallpaperRoot?.dataset.chapterCopyPhase === 'exiting';
      const journeyScene = departing ? outgoingSceneIndex : incomingSceneIndex;
      if (journeyScene > 0 && journeyScene < 5) {
        syncJourney(departing ? material.uniforms.uOutgoingLayers.value : material.uniforms.uIncomingLayers.value,
          departing ? projection : incomingProjection);
      }
      if (outgoingSceneIndex === 5) syncContactWallpaper(material.uniforms.uOutgoingLayers.value, projection);
      else if (incomingSceneIndex === 5) syncContactWallpaper(material.uniforms.uIncomingLayers.value, incomingProjection);
      else syncContactWallpaper(0);
      if (outgoingSceneIndex === 3) syncChronicleWallpaper('Outgoing', projection);
      else if (incomingSceneIndex === 3) syncChronicleWallpaper('Incoming', incomingProjection);
      else syncChronicleWallpaper();
      // Authored watercolor plates already contain their final lighting. Match
      // the live DOM's unfiltered art instead of reapplying the legacy grade.
      if ((outgoingIsHome || outgoingImage.src.includes('/painted-v1/')) && outgoingTheme !== 'boot') {
        material.uniforms.uOutgoingGrade.value.set(1, 0, 1, 1);
      }
      if (incomingIsHome || incomingImage.src.includes('/painted-v1/')) {
        material.uniforms.uIncomingGrade.value.set(1, 0, 1, 1);
      }
      // Explicit handoffs compose both decoded snapshots for the entire passage.
      // The store releases this cover only after the native painting is ready.
      const atmospheric = themeTransitionActive && (outgoingTheme === 'boot' || themeTransition.kind === 'theme');
      material.uniforms.uAtmosphericPassage.value = Number(atmospheric);
      material.uniforms.uScene.value = cleanOutgoing ?? outgoingTexture;
      material.uniforms.uIncomingScene.value = cleanIncoming ?? incomingTexture;
      material.uniforms.uGeometry.value = geometryTexture;
      material.uniforms.uProjection.value.set(
        projection.left,
        projection.top,
        projection.width,
        projection.height,
      );
      material.uniforms.uIncomingProjection.value.set(
        incomingProjection.left,
        incomingProjection.top,
        incomingProjection.width,
        incomingProjection.height,
      );
      material.uniforms.uSource.value.set(source[0], source[1]);
      material.uniforms.uOriginFocus.value = sourceField?.motif === 'gateway' ? 1 : 0;
      material.uniforms.uSourceReach.value = Math.max(0.25, sourceField?.sourceReach || 0.72);
      material.uniforms.uProgress.value = progress;
      material.uniforms.uEnvelope.value = envelope;
      // The CSS-filtered live plates and this canvas must use the same grade.
      // Without it, a chapter dissolve briefly exposes an ungraded source image
      // before the settled background takes over.
      material.uniforms.uApplyGrade.value = 1;
      canvas.style.visibility = 'visible';
      canvas.dataset.sealState = 'rendering';

      renderer.render(scene, camera);
      presentPainting(envelope === 1 && !isBootCanvas);
      trimTextures();
      canvas.dataset.sealRendering = 'background-dissolve';
      canvas.dataset.dissolveSource = sealPreviewActive ? 'seal' : themeTransitionActive ? themeTransition.kind : 'scroll';
      canvas.dataset.dissolveMaterial = atmospheric ? 'mist-bank' : 'mist-contour';
      canvas.dataset.dissolveProgress = progress.toFixed(5);
      canvas.dataset.actorState = 'passage';
      canvas.dataset.actorDrawCalls = String(renderer.info.render.calls);
      canvas.dataset.actorScenes = `${outgoingSceneIndex},${incomingSceneIndex}`;
    };

    const scheduleDraw = () => {
      if (disposed) return;
      if (actorAnimation) actorAnimation.invalidate();
      else if (!frame) frame = window.requestAnimationFrame(draw);
    };

    const unsubscribe = subscribeSpatialMotion((next) => {
      Object.assign(motion, next);
      const resolved = resolveTransition();
      requestResource(getCinematicGeometryAsset(
        themeRef.current,
        resolved.transition.fromIndex,
        resolved.gatewayFrameIndex,
      ));
      scheduleDraw();
    });
    const unsubscribeGateway = subscribeGatewayTransition((next) => {
      Object.assign(gatewayTransition, next);
      if (!gatewayTransitionPending && motion.scenePosition >= 1) return;
      requestResource(getCinematicGeometryAsset(
        themeRef.current,
        0,
        Math.round(clampUnit(next.progress) * (GATEWAY_FRAME_COUNT - 1)),
      ));
      scheduleDraw();
    });
    const unsubscribeThemeTransition = subscribeThemeContourTransition((next) => {
      if (next.active && next.token !== themeTransition.token) themeSealPose = getGateSealPose();
      Object.assign(themeTransition, next);
      if (!next.active) {
        themeTransitionProjection = null;
        themeTransitionProjectionToken = -1;
      }
      scheduleDraw();
    });
    const unsubscribeSeal = subscribeGateSealTurn(scheduleDraw);
    const wallpaper = className.includes('boot-contour-dissolve') ? null : bindWallpaperMotion(window);
    const sceneRoot = canvas.parentElement;
    const paintingLoaded = event => {
      if (event.target.matches?.(SCENE_PROJECTION_SELECTORS.join(','))) scheduleDraw();
    };
    sceneRoot.addEventListener('load', paintingLoaded, true);
    const preference = () => { reducedMotion = reducedQuery.matches; scheduleDraw(); };
    reducedQuery.addEventListener('change', preference);
    const visibility = () => scheduleDraw();
    document.addEventListener('visibilitychange', visibility);
    const observer = new ResizeObserver(() => {
      resize();
      scheduleDraw();
    });
    observer.observe(canvas);
    resize();
    clear();
    scheduleDraw();
    if (!className.includes('boot-contour-dissolve')) {
      // One clock owns both time and painting, including after theme/scroll
      // events. A second queued RAF would render an older pose a frame later.
      actorAnimation = createTracerAnimation(({ delta, timestamp }) => {
        const seal = getGateSealPose(timestamp);
        const [x, y] = wallpaper.sample(timestamp, {
          restoreAtRest: true,
          hold: seal.moving || seal.dissolving || themeTransition.active,
        });
        const strength = Math.min(1, Math.min(width, height) / 650);
        material.uniforms.uWallpaperOffset.value.set(x * 35 * strength, y * 24 * strength);
        const pose = actorClock.advance(delta, paintedMotionSample(motion, themeTransition, seal));
        actorTime = pose.time;
        canvas.dataset.actorSpeed = pose.speed.toFixed(4);
        if (frame) window.cancelAnimationFrame(frame);
        draw(timestamp);
      });
    }

    return () => {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', restorePlate);
      restorePlate();
      actorAnimation?.dispose();
      wallpaper?.dispose();
      if (gateEntry || eclipseCopy) syncHomeWallpaper(0);
      syncCoreWallpaper(0);
      syncJourney(0);
      syncContactWallpaper(0);
      syncChronicleWallpaper();
      unregisterPreparer();
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      unsubscribe();
      unsubscribeGateway();
      unsubscribeThemeTransition();
      unsubscribeSeal();
      sceneRoot.removeEventListener('load', paintingLoaded, true);
      reducedQuery.removeEventListener('change', preference);
      document.removeEventListener('visibilitychange', visibility);

      sceneTextures.forEach(({ texture }) => texture.dispose());
      geometryTextures.forEach((texture) => texture.dispose());
      wallpaperTextures.forEach(textures => {
        textures?.backing.dispose();
        textures?.matte.dispose();
        textures?.sceneMatte.dispose();
        textures?.sky?.dispose();
        textures?.eclipse?.dispose();
        textures?.clean?.dispose();
        textures?.gateContour?.dispose();
      });
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      // StrictMode can immediately reuse this DOM canvas for a new renderer.
      window.requestAnimationFrame(() => { if (!canvas.isConnected) renderer.forceContextLoss(); });
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`cinematic-contour-dissolve ${className}`.trim()}
      aria-hidden="true"
    />
  );
});
