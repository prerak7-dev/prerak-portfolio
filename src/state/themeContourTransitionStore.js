import {
  shapePassageProgress,
  THEME_CONTOUR_TRANSITION_DURATION_MS,
} from '../utils/cinematicTiming.js';
import { decodeUploadBitmap } from '../utils/preloadAssets.js';

// Apply the live theme while the dissolve is still in progress, not only at
// the very end. Commit earlier so homepage CSS surface backgrounds are swapped
// before the contour dissolve finishes and avoid a late snap on the intro chapter.
const THEME_APPLY_PROGRESS = 0.22;
const MAX_TRANSITION_FRAME_MS = 40;

const transitionState = {
  active: false,
  token: 0,
  fromTheme: 'default',
  toTheme: 'default',
  sceneIndex: 0,
  targetSceneIndex: 0,
  targetChapterIndex: null,
  kind: 'theme',
  gateEntry: false,
  gatewayFrameIndex: 0,
  progress: 0,
  initialProgress: 0,
  linearProgress: 0,
  startedAt: 0,
  duration: THEME_CONTOUR_TRANSITION_DURATION_MS,
  fromImage: null,
  toImage: null,
  geometryImage: null,
};

const listeners = new Set();
const paintingPreparers = new Set();
let animationFrame = 0;
let activeCompletion = null;

function publish() {
  listeners.forEach((listener) => listener(transitionState));
}

function finishTransition(token) {
  if (transitionState.token !== token) return;
  transitionState.active = false;
  transitionState.progress = 1;
  transitionState.linearProgress = 1;
  transitionState.fromImage = null;
  transitionState.toImage = null;
  transitionState.geometryImage = null;
  animationFrame = 0;
  publish();
  const completion = activeCompletion;
  activeCompletion = null;
  completion?.();
}

export function getThemeContourTransition() {
  return transitionState;
}

export function subscribeThemeContourTransition(listener) {
  listeners.add(listener);
  listener(transitionState);
  return () => listeners.delete(listener);
}

// Decoding is not GPU readiness. Upload the handoff's textures while its
// current painting is still resting, before advancing the visual clock.
export function registerContourPaintingPreparer(prepare) {
  paintingPreparers.add(prepare);
  return () => paintingPreparers.delete(prepare);
}

export async function prepareContourPaintings(images) {
  // Share each transient decode across consumers, including relief maps.
  // A resident texture never requests a bitmap.
  const pending = new Map();
  const bitmap = (image = images.toImage) => {
    const url = image?.currentSrc || image?.src;
    if (!pending.has(url)) pending.set(url, decodeUploadBitmap(url, image));
    return pending.get(url);
  };
  try {
    if (images.layerSource && !images.toImage) {
      // Independent wallpaper and particle requests can start together.
      await Promise.all([...paintingPreparers].map(prepare => prepare(images, bitmap)));
    } else {
      for (const prepare of paintingPreparers) await prepare(images, bitmap);
    }
  } finally {
    for (const request of pending.values()) (await request)?.close();
  }
}

export function startThemeContourTransition({
  fromTheme,
  toTheme,
  sceneIndex,
  targetSceneIndex = sceneIndex,
  targetChapterIndex = null,
  kind = 'theme',
  gateEntry = false,
  applyProgress = THEME_APPLY_PROGRESS,
  gatewayFrameIndex = 0,
  fromImage,
  toImage,
  geometryImage,
  applyTheme,
  onComplete,
  isReadyToReveal,
  duration = THEME_CONTOUR_TRANSITION_DURATION_MS,
  initialProgress = 0,
}) {
  if (animationFrame) window.cancelAnimationFrame(animationFrame);
  activeCompletion = null;

  const token = transitionState.token + 1;
  const startProgress = Math.min(1, Math.max(0, Number.isFinite(initialProgress) ? initialProgress : 0));
  // A seal carries in the already-painted part of the reveal, not elapsed
  // chapter time. Copy and navigation still get the normal passage clock.
  const passageDuration = Math.max(1, duration);
  Object.assign(transitionState, {
    active: true,
    token,
    fromTheme,
    toTheme,
    sceneIndex,
    targetSceneIndex,
    targetChapterIndex,
    kind,
    gateEntry,
    gatewayFrameIndex,
    progress: startProgress,
    initialProgress: startProgress,
    linearProgress: 0,
    startedAt: 0,
    duration: passageDuration,
    fromImage,
    toImage,
    geometryImage,
  });
  activeCompletion = onComplete;
  publish();

  let startTime = 0;
  let previousTime = 0;
  let elapsedTime = 0;
  let themeApplied = false;

  const settleThemeCommit = () => {
    if (themeApplied || transitionState.token !== token) return;
    themeApplied = true;

    Promise.resolve(applyTheme?.()).catch(() => {
      // The decoded canvas remains the visual fallback while the DOM settles.
    });
  };

  const animate = (timestamp) => {
    if (transitionState.token !== token) return;
    if (!startTime) startTime = timestamp;
    if (previousTime) elapsedTime += Math.min(MAX_TRANSITION_FRAME_MS, Math.max(0, timestamp - previousTime));
    previousTime = timestamp;
    transitionState.startedAt = startTime;
    const rawProgress = Math.min(1, elapsedTime / passageDuration);
    const previousProgress = transitionState.linearProgress;
    transitionState.linearProgress = rawProgress;
    if (!themeApplied && rawProgress >= applyProgress) {
      settleThemeCommit();
    }
    transitionState.progress = startProgress + (1 - startProgress) * shapePassageProgress(rawProgress);
    if (previousProgress < 1) publish();
    // Keep the final snapshot covering a delayed DOM painting. Never release
    // the contour canvas merely because its animation clock has expired.
    if (rawProgress >= 1 && (!isReadyToReveal || isReadyToReveal())) {
      finishTransition(token);
      return;
    }
    animationFrame = window.requestAnimationFrame(animate);
  };

  // Snapshot the outgoing rail above, then start the shared content exit
  // without waiting on the scroll observer or the next background frame.
  if (kind === 'chapter' && applyProgress === 0) settleThemeCommit();
  animationFrame = window.requestAnimationFrame(animate);
  return token;
}
