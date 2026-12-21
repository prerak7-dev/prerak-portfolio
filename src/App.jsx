import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CHAPTER_SCENE_INDICES } from './data/chapters.js';
import { usesPortraitArtwork } from './data/cinematicViewport.js';
import { usePortraitArtwork } from './hooks/usePortraitArtwork.js';
import { CinematicContourDissolve } from './components/CinematicContourDissolve.jsx';
import { SpatialExperience } from './components/SpatialExperience.jsx';
import {
  getCinematicAssets,
  getCriticalPreloadManifest,
  getCinematicGeometryAsset,
  getCinematicSceneAsset,
  getThemeWarmPreloadManifest,
  GATEWAY_COMPACT_MEDIA_QUERY,
  GATEWAY_FRAME_COUNT,
  GATEWAY_GEOMETRY_KEYFRAME_INDICES,
} from './data/cinematicAssets.js';
import { caseStudyMoonAsset } from './data/caseStudyArt.js';
import { loreAvatarSources, getLoreAvatarState } from './data/loreAvatarData.js';
import { profile } from './data/portfolioData.js';
import { spatialChapters, spatialThemes } from './data/spatialPortfolioData.js';
import { useSpatialNarrative } from './hooks/useSpatialNarrative.js';
import { createAssetPath } from './security/contentSecurity.js';
import { getGatewayTransition } from './state/gatewayTransitionStore.js';
import { prepareContourPaintings, startThemeContourTransition, getThemeContourTransition, subscribeThemeContourTransition } from './state/themeContourTransitionStore.js';
import { GATE_CORE_COMMIT } from './utils/hingedGateMotion.js';
import { getCinematicReadiness } from './state/cinematicReadinessStore.js';
import { getGateSealPose, returnGateSealToRest } from './state/gateSealTurnStore.js';
import { gateSealDissolveProgress } from './utils/gateSealMotion.js';
import { spatialStyles } from './styles/spatialStyles.js';
import { BOOT_CONTOUR_TRANSITION_DURATION_MS, CHAPTER_RAIL_FLIGHT_MS } from './utils/cinematicTiming.js';
import { prepareSatelliteAppearance } from './utils/satelliteGlobeRenderer.js';
import { warmChapterTextField } from './utils/textContourRenderer.js';
import { loadCinematicGeometryField } from './utils/cinematicGeometryField.js';
import { preloadAssetManifest, preloadImageUrls, preloadImageUrl } from './utils/preloadAssets.js';
import { isPaintingReady } from './utils/paintingReadiness.js';

const themeIds = new Set(spatialThemes.flatMap((theme) => [theme.id, `${theme.id}-light`]));
const CHAPTER_SCROLL_DISTANCE_VH = 400;
const backgroundPreloads = new Map();
const geometryPreloads = new Map();

function resolveAsset(filename) {
  return createAssetPath(import.meta.env.BASE_URL, filename);
}

function isLivePaintingReady(source, theme, chapterIndex) {
  const environment = document.querySelector('.cinematic-environment');
  const destination = new URL(source, document.baseURI).href;
  const image = [...(environment?.querySelectorAll('img[data-src]') || [])]
    .find(image => new URL(image.dataset.src, document.baseURI).href === destination);
  const readiness = getCinematicReadiness();
  return environment?.classList.contains(`theme-${theme}`)
    && isPaintingReady(image, source)
    && (chapterIndex === undefined || (readiness.settled && readiness.readyIndex === chapterIndex));
}

function isCompactViewport() {
  return window.matchMedia(GATEWAY_COMPACT_MEDIA_QUERY).matches;
}

function preloadTheme(theme, compact = isCompactViewport()) {
  const key = `${theme}:warm:${compact ? 'compact' : 'full'}:${usesPortraitArtwork() ? 'portrait' : 'landscape'}`;
  if (backgroundPreloads.has(key)) return backgroundPreloads.get(key);
  // Keep the deferred cache small. Gateway frames and contour fields are
  // streamed on demand, so a theme click never competes with a 24-frame
  // decode/upload burst on the main thread.
  const manifest = getThemeWarmPreloadManifest(theme, { compact }).filter(({ filename }) => (
    !filename.includes('/gateway/') && !filename.includes('/geometry/')
  ));
  const pending = preloadAssetManifest(manifest, resolveAsset, null, 2)
    .then(() => undefined);
  backgroundPreloads.set(key, pending);
  return pending;
}

function waitForIdleSlice(timeout = 180) {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(resolve, { timeout });
    } else {
      window.setTimeout(resolve, 0);
    }
  });
}

function preloadThemeGeometry(theme, onProgress = null) {
  const key = `${theme}:geometry:${usesPortraitArtwork() ? 'portrait' : 'landscape'}`;
  if (geometryPreloads.has(key)) return geometryPreloads.get(key);
  const assets = getCinematicAssets(theme);
  const filenames = [...new Set([
    ...GATEWAY_GEOMETRY_KEYFRAME_INDICES
      .map((index) => assets.geometry.gatewayFrames[index]),
    assets.geometry.cores,
    assets.geometry.systems,
    assets.geometry.chronology,
    assets.geometry.field,
    assets.geometry.surface,
  ].filter(Boolean))];
  const pending = (async () => {
    for (let index = 0; index < filenames.length; index += 1) {
      await waitForIdleSlice();
      try {
        await loadCinematicGeometryField(filenames[index]);
      } catch (error) {
        // A missing atmosphere field should not block access to the portfolio.
      }
      onProgress?.((index + 1) / filenames.length);
    }
  })();
  geometryPreloads.set(key, pending);
  return pending;
}

function preloadFonts() {
  return document.fonts?.ready || Promise.resolve();
}

function requestIdleWork(callback, timeout = 1600, delay = 0) {
  let workId = 0;
  let cancelled = false;
  const schedule = () => {
    if (cancelled) return;
    if (typeof window.requestIdleCallback === 'function') {
      workId = window.requestIdleCallback(callback, { timeout });
    } else {
      workId = window.setTimeout(callback, Math.min(timeout, 500));
    }
  };
  const delayId = delay ? window.setTimeout(schedule, delay) : 0;
  if (!delay) schedule();
  return () => {
    cancelled = true;
    if (delayId) window.clearTimeout(delayId);
    if (!workId) return;
    if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(workId);
    else window.clearTimeout(workId);
  };
}
function readPreference(key, allowedValues, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return allowedValues.has(value) ? value : fallback;
  } catch (error) {
    return fallback;
  }
}

function storePreference(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch (error) {
    // Local preferences are optional; the experience works without storage.
  }
}

export default function App() {
  const portrait = usePortraitArtwork();
  const { activeIndex, goToChapter } = useSpatialNarrative(spatialChapters.length);
  const [theme, setTheme] = useState(() => readPreference('aegis-theme', themeIds, 'default'));
  const [atmospherePower, setAtmospherePower] = useState(1);
  const [worldReady, setWorldReady] = useState(false);
  const [environmentReady, setEnvironmentReady] = useState(false);
  const [cinematicReady, setCinematicReady] = useState(false);
  const [minimumLoadTimeMet, setMinimumLoadTimeMet] = useState(false);
  const [experienceVisible, setExperienceVisible] = useState(false);
  const [bootContourMounted, setBootContourMounted] = useState(true);
  const [chapterNavigationActive, setChapterNavigationActive] = useState(false);
  const bootProgressRef = useRef(0);

  const bootTargetRef = useRef(0);
  const bootIntervalRef = useRef(0);
  const preloadedImagesRef = useRef([]);
  const bootContourImagesRef = useRef([]);
  const bootTransitionStartedRef = useRef(false);
  const initialThemeRef = useRef(theme);
  const themeRequestRef = useRef(0);
  const themeTransitionBusyRef = useRef(false);
  const nextSelection = useRef(null);
  const navigation = useRef(null);
  const releaseTransition = useCallback(() => {
    if (!nextSelection.current) {
      themeTransitionBusyRef.current = false;
      return;
    }
    // Keep just the last explicit choice. Dispatch against the committed
    // chapter and palette, never the closures that started the old dissolve.
    requestAnimationFrame(() => {
      const choice = nextSelection.current;
      nextSelection.current = null;
      themeTransitionBusyRef.current = false;
      if (choice?.appearance) navigation.current?.theme(choice.appearance);
      else if (choice) navigation.current?.chapter(choice.index);
    });
  }, []);
  const bootStartedAtRef = useRef(performance.now());

  useEffect(() => {
    storePreference('aegis-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!experienceVisible) return;
    let cancel;
    const schedule = () => {
      cancel = requestIdleWork(() => {
        preloadTheme(theme);
        preloadThemeGeometry(theme);
      });
    };
    if (!getThemeContourTransition().active) schedule();
    else {
      const unsubscribe = subscribeThemeContourTransition(state => {
        if (state.active) return;
        unsubscribe();
        schedule();
      });
      cancel = unsubscribe;
    }
    return () => cancel?.();
  }, [portrait, theme, experienceVisible]);

  // The outgoing relief and mist do not depend on which palette is chosen.
  // Prime just this chapter once its entry has finished, even for touch users.
  useEffect(() => {
    if (!experienceVisible || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const scene = CHAPTER_SCENE_INDICES[activeIndex];
    let cancelled = false;
    let cancelIdle;
    const idle = () => !cancelled && !document.hidden && !themeTransitionBusyRef.current
      && !getThemeContourTransition().active;
    const unsubscribe = subscribeThemeContourTransition(state => {
      cancelIdle?.();
      cancelIdle = null;
      if (state.active) return;
      cancelIdle = requestIdleWork(async () => {
        if (!idle()) return;
        const field = await loadCinematicGeometryField(getCinematicGeometryAsset(theme, scene, 0, { portrait })).catch(() => null);
        if (!field?.image || !idle()) return;
        warmChapterTextField(field.image, theme, scene, true);
        if (idle()) prepareContourPaintings({ geometryImage: field.image }).catch(() => {});
      }, 1100, 650);
    });
    return () => { cancelled = true; unsubscribe(); cancelIdle?.(); };
  }, [activeIndex, portrait, theme, experienceVisible]);

  useEffect(() => {
    let cancelled = false;
    const compactViewport = isCompactViewport();
    const manifest = getCriticalPreloadManifest(initialThemeRef.current, {
      compact: compactViewport,
    });
    const bootContourAssets = [
      getCinematicSceneAsset('default-light', 0, 0, { compact: compactViewport }),
      getCinematicSceneAsset(initialThemeRef.current, 0, 0, { compact: compactViewport }),
      getCinematicGeometryAsset('default-light', 0, 0),
    ].map(resolveAsset);
    const interfaceAssets = [
      ...loreAvatarSources,
      profile.photo,
    ].filter(Boolean);
    const minimumTimer = window.setTimeout(() => setMinimumLoadTimeMet(true), 900);
    const cancelIdleTasks = [];
    const loader = document.getElementById('boot-loader');
    const progressElement = document.getElementById('boot-progress');
    const progressTrack = document.getElementById('boot-progress-track');
    bootIntervalRef.current = window.setInterval(() => {
      const target = Math.min(97, bootTargetRef.current);
      if (bootProgressRef.current < target) {
        bootProgressRef.current = Math.min(
          target,
          bootProgressRef.current + Math.max(1, Math.ceil((target - bootProgressRef.current) * 0.16)),
        );
      }
      if (progressElement) progressElement.textContent = String(bootProgressRef.current).padStart(3, '0');
      if (progressElement && progressElement.previousElementSibling) {
        const progress = bootProgressRef.current;
        progressElement.previousElementSibling.textContent = progress < 28
          ? 'Gathering the mist'
          : progress < 66
            ? 'Finding the passage'
            : progress < 92
              ? 'Letting the worlds settle'
              : 'The archive is ready';
      }
      progressTrack?.setAttribute('aria-valuenow', String(bootProgressRef.current));
      loader?.style.setProperty('--boot-progress', (bootProgressRef.current / 100).toFixed(3));
    }, 80);

    Promise.all([
      preloadAssetManifest(
        manifest,
        resolveAsset,
        (ratio) => {
          bootTargetRef.current = Math.max(bootTargetRef.current, Math.round(ratio * 72));
        },
        6,
      ),
      preloadImageUrls(bootContourAssets, 3),
      preloadImageUrls(interfaceAssets, 4),
      preloadThemeGeometry(initialThemeRef.current, (ratio) => {
        bootTargetRef.current = Math.max(
          bootTargetRef.current,
          Math.round(72 + ratio * 20),
        );
      }),
      preloadFonts(),
    ]).then(([images, bootContourImages, interfaceImages]) => {
      if (cancelled) return;
      bootContourImagesRef.current = bootContourImages;
      preloadedImagesRef.current = [
        ...images,
        ...bootContourImages,
        ...interfaceImages,
      ].filter(Boolean);
      bootTargetRef.current = 94;
      setEnvironmentReady(true);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(minimumTimer);
      window.clearInterval(bootIntervalRef.current);
      cancelIdleTasks.forEach((cancel) => cancel());
    };
  }, []);

  useEffect(() => {
    if (!worldReady || !environmentReady || !cinematicReady || !minimumLoadTimeMet) return undefined;
    if (bootTransitionStartedRef.current) return undefined;
    bootTransitionStartedRef.current = true;
    window.clearInterval(bootIntervalRef.current);
    const loader = document.getElementById('boot-loader');
    const progressElement = document.getElementById('boot-progress');
    const progressTrack = document.getElementById('boot-progress-track');
    const root = document.documentElement;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const [fromImage, toImage, geometryImage] = bootContourImagesRef.current;
    let startTimer = 0;
    let coverFrame = 0;
    let coverFrameInner = 0;
    let removalTimer = 0;
    bootTargetRef.current = 100;
    bootProgressRef.current = 100;
    if (progressElement) progressElement.textContent = '100';
    progressTrack?.setAttribute('aria-valuenow', '100');
    loader?.style.setProperty('--boot-progress', '1');
    document.documentElement.dataset.bootMs = String(Math.round(performance.now() - bootStartedAtRef.current));

    const completeBoot = () => {
      root.classList.remove('boot-contour-transition-active');
      loader?.classList.add('is-complete');
      setExperienceVisible(true);
      setBootContourMounted(false);
      removalTimer = window.setTimeout(() => {
        loader?.remove();
        preloadedImagesRef.current = [];
        bootContourImagesRef.current = [];
      }, 720);
    };

    if (reduceMotion || !fromImage || !toImage || !geometryImage) {
      completeBoot();
      return () => window.clearTimeout(removalTimer);
    }

    loader?.classList.add('is-transitioning');
    startTimer = window.setTimeout(() => {
      root.classList.add('boot-contour-transition-active');
      startThemeContourTransition({
        fromTheme: 'boot',
        toTheme: initialThemeRef.current,
        sceneIndex: 0,
        gatewayFrameIndex: 0,
        fromImage,
        toImage,
        geometryImage,
        duration: BOOT_CONTOUR_TRANSITION_DURATION_MS,
        onComplete: completeBoot,
      });
      coverFrame = window.requestAnimationFrame(() => {
        coverFrameInner = window.requestAnimationFrame(() => {
          loader?.classList.add('is-canvas-covered');
        });
      });
    }, 420);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(removalTimer);
      window.cancelAnimationFrame(coverFrame);
      window.cancelAnimationFrame(coverFrameInner);
      root.classList.remove('boot-contour-transition-active');
    };
  }, [cinematicReady, environmentReady, minimumLoadTimeMet, worldReady]);

  const handleWorldReady = useCallback(() => {
    bootTargetRef.current = Math.max(bootTargetRef.current, 97);
    setWorldReady(true);
  }, []);
  const handleCinematicReady = useCallback(() => {
    bootTargetRef.current = Math.max(bootTargetRef.current, 96);
    setCinematicReady(true);
  }, []);
  // Allow one deliberate hover or keyboard focus to warm the destination.
  // Never compete with a running transition or a data-saving connection.
  const warming = useRef(false);
  const anticipate = useCallback(async ({ index = activeIndex, appearance = theme }) => {
    if (warming.current || themeTransitionBusyRef.current || getThemeContourTransition().active
      || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || navigator.connection?.saveData || navigator.connection?.effectiveType?.includes('2g')
      || (index === activeIndex && appearance === theme)) return;
    warming.current = true;
    try {
      const scene = CHAPTER_SCENE_INDICES[index];
      const source = resolveAsset(getCinematicSceneAsset(appearance, scene, 0, { compact: isCompactViewport() }));
      await Promise.all([
        prepareContourPaintings({ layerSource: source, toTheme: appearance }),
        appearance !== theme && prepareSatelliteAppearance(appearance),
        preloadImageUrl(source, 'low').then(toImage => {
          if (toImage && !themeTransitionBusyRef.current) return prepareContourPaintings({ toImage, toTheme: appearance, targetSceneIndex: scene });
        }),
        loadCinematicGeometryField(getCinematicGeometryAsset(appearance, scene, 0)),
      ]);
    } catch {
      // A real selection still goes through the full readiness checks.
    } finally {
      warming.current = false;
    }
  }, [activeIndex, theme]);

  const handleThemeChange = useCallback((nextTheme) => {
    if (!themeIds.has(nextTheme)) return;
    if (themeTransitionBusyRef.current) {
      nextSelection.current = { appearance: nextTheme };
      return;
    }
    if (nextTheme === theme) return;
    themeTransitionBusyRef.current = true;
    const requestId = themeRequestRef.current + 1;
    themeRequestRef.current = requestId;
    document.documentElement.classList.add('theme-assets-preparing');
    const compactViewport = isCompactViewport();
    const sceneIndex = CHAPTER_SCENE_INDICES[activeIndex] ?? 0;
    const gatewayFrameIndex = Math.round(
      getGatewayTransition().progress * (GATEWAY_FRAME_COUNT - 1),
    );
    const fromSceneFilename = getCinematicSceneAsset(
      theme,
      sceneIndex,
      gatewayFrameIndex,
      { compact: compactViewport },
    );
    const toSceneFilename = getCinematicSceneAsset(
      nextTheme,
      sceneIndex,
      gatewayFrameIndex,
      { compact: compactViewport },
    );
    const geometryFilename = getCinematicGeometryAsset(theme, sceneIndex, gatewayFrameIndex);
    const nextThemeAssets = getCinematicAssets(nextTheme);
    const nextThemeSeasonalVines = nextThemeAssets.seasonalVines
      ? resolveAsset(nextThemeAssets.seasonalVines)
      : null;

    prepareContourPaintings({ layerSource: resolveAsset(toSceneFilename), fromTheme: theme, toTheme: nextTheme }).catch(() => {});
    Promise.all([
      preloadImageUrl(resolveAsset(fromSceneFilename), 'high'),
      preloadImageUrl(resolveAsset(toSceneFilename), 'high'),
      preloadImageUrl(resolveAsset(geometryFilename), 'high').then(image => {
        // The mist depends on the current painting, not the destination.
        // Bake it while the new artwork is still arriving.
        if (image && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          warmChapterTextField(image, theme, sceneIndex, true);
        }
        return image;
      }),
      prepareSatelliteAppearance(nextTheme)?.catch(() => {}),
      nextThemeSeasonalVines ? preloadImageUrl(nextThemeSeasonalVines, 'high') : Promise.resolve(null),
      preloadImageUrls([
        getLoreAvatarState(nextTheme, spatialChapters[activeIndex]?.id).src,
        ...([1, 2].includes(sceneIndex) ? [resolveAsset(caseStudyMoonAsset(nextTheme))] : []),
      ], 2),
      // Decode the incoming tracer paths before their contour starts revealing.
      loadCinematicGeometryField(getCinematicGeometryAsset(nextTheme, sceneIndex, gatewayFrameIndex)).catch(() => null),
      returnGateSealToRest(),
    ]).then(async ([fromImage, toImage, geometryImage]) => {
      if (themeRequestRef.current !== requestId) return;
      document.documentElement.classList.remove('theme-assets-preparing');
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!fromImage || !toImage || !geometryImage) {
        releaseTransition();
        return;
      }
      if (reduceMotion) {
        if (sceneIndex === 5) await prepareContourPaintings({ toImage, toTheme: nextTheme, targetSceneIndex: sceneIndex });
        if (themeRequestRef.current !== requestId) return;
        setTheme(nextTheme);
        releaseTransition();
      } else {
        await prepareContourPaintings({ fromImage, toImage, geometryImage, fromTheme: theme, toTheme: nextTheme, sceneIndex, targetSceneIndex: sceneIndex });
        if (themeRequestRef.current !== requestId) return;
        startThemeContourTransition({
          fromTheme: theme,
          toTheme: nextTheme,
          applyProgress: 0,
          sceneIndex,
          gatewayFrameIndex,
          fromImage,
          toImage,
          geometryImage,
          isReadyToReveal: () => isLivePaintingReady(resolveAsset(getCinematicSceneAsset(
            nextTheme, sceneIndex, gatewayFrameIndex, { compact: isCompactViewport() },
          )), nextTheme),
          applyTheme: () => new Promise((resolve) => {
            setTheme(nextTheme);
            window.requestAnimationFrame(() => {
              window.requestAnimationFrame(resolve);
            });
          }),
          onComplete: () => {
            document.documentElement.classList.remove('theme-contour-transition-active');
            releaseTransition();
          },
        });
        document.documentElement.classList.add('theme-contour-transition-active');
      }
    }).catch(() => {
      if (themeRequestRef.current !== requestId) return;
      document.documentElement.classList.remove('theme-assets-preparing');
      releaseTransition();
    });
  }, [activeIndex, theme, releaseTransition]);
  const handleChapterSelect = useCallback(async (index, { gateEntry = false } = {}) => {
    if (!Number.isInteger(index) || index < 0 || index >= spatialChapters.length) return;
    if (themeTransitionBusyRef.current) {
      if (!gateEntry) nextSelection.current = { index };
      return;
    }
    if (index === activeIndex) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    themeTransitionBusyRef.current = true;
    const compact = isCompactViewport();
    const sceneIndex = CHAPTER_SCENE_INDICES[activeIndex];
    const targetSceneIndex = CHAPTER_SCENE_INDICES[index];
    const gatewayFrameIndex = Math.round(getGatewayTransition().progress * (GATEWAY_FRAME_COUNT - 1));
    const finish = () => {
      setChapterNavigationActive(false);
      releaseTransition();
    };
    const abandon = async () => {
      try { if (gateEntry) await returnGateSealToRest({ force: true }); } catch { /* The current painting remains the fallback. */ }
      finish();
    };
    try {
      const destination = resolveAsset(getCinematicSceneAsset(theme, targetSceneIndex, 0, { compact }));
      prepareContourPaintings({ layerSource: destination }).catch(() => {});
      const [fromImage, toImage, geometryImage] = await Promise.all([
        preloadImageUrl(resolveAsset(getCinematicSceneAsset(theme, sceneIndex, gatewayFrameIndex, { compact }))),
        preloadImageUrl(destination),
        preloadImageUrl(resolveAsset(getCinematicGeometryAsset(theme, sceneIndex, gatewayFrameIndex))).then(image => {
          if (image) warmChapterTextField(image, theme, sceneIndex);
          return image;
        }),
        // Only a jump to Cores needs the underlying gate ready as well.
        index === 1 ? preloadImageUrl(resolveAsset(getCinematicSceneAsset(theme, 0, GATEWAY_FRAME_COUNT - 1, { compact }))) : null,
        loadCinematicGeometryField(getCinematicGeometryAsset(theme, targetSceneIndex, 0)).then(field => {
          if (field) warmChapterTextField(field.image, theme, targetSceneIndex);
        }),
        preloadImageUrl(getLoreAvatarState(theme, spatialChapters[index]?.id).src),
        [1, 2].includes(targetSceneIndex) ? preloadImageUrl(resolveAsset(caseStudyMoonAsset(theme))) : Promise.resolve(),
        gateEntry ? Promise.resolve() : returnGateSealToRest(),
      ]);
      if (!fromImage || !toImage || (!geometryImage && !reducedMotion)) {
        await abandon();
        return;
      }
      if (reducedMotion) {
        if (targetSceneIndex === 5) await prepareContourPaintings({ toImage, toTheme: theme, targetSceneIndex });
        goToChapter(index, 'auto');
        finish();
        return;
      }
      await prepareContourPaintings({ fromImage, toImage, geometryImage, fromTheme: theme, toTheme: theme, sceneIndex, targetSceneIndex });
      setChapterNavigationActive(true);
      const seal = getGateSealPose();
      const previewCanvas = document.querySelector('.cinematic-environment > .cinematic-contour-dissolve');
      const renderedSealPreview = previewCanvas?.dataset.dissolveSource === 'seal';
      const throughGate = gateEntry && activeIndex === 0 && index === 1 && seal.dissolving && seal.theme === theme;
      const initialProgress = throughGate
        && renderedSealPreview ? gateSealDissolveProgress(seal.angle) : 0;
      startThemeContourTransition({
        kind: 'chapter',
        duration: CHAPTER_RAIL_FLIGHT_MS,
        gateEntry: throughGate,
        targetChapterIndex: index,
        fromTheme: theme,
        toTheme: theme,
        sceneIndex,
        targetSceneIndex,
        gatewayFrameIndex,
        fromImage,
        toImage,
        geometryImage,
        isReadyToReveal: () => isLivePaintingReady(resolveAsset(getCinematicSceneAsset(
          theme, targetSceneIndex, 0, { compact: isCompactViewport() },
        )), theme, index),
        applyProgress: throughGate ? GATE_CORE_COMMIT : 0,
        initialProgress,
        applyTheme: () => goToChapter(index, 'auto'),
        onComplete: finish,
      });
    } catch {
      await abandon();
    }
  }, [activeIndex, goToChapter, theme, releaseTransition]);

  useLayoutEffect(() => {
    navigation.current = { chapter: handleChapterSelect, theme: handleThemeChange };
    return () => { navigation.current = null; };
  }, [handleChapterSelect, handleThemeChange]);

  const trackHeight = 100 + (spatialChapters.length - 1) * CHAPTER_SCROLL_DISTANCE_VH;

  return (
    <div className={`archive-app theme-${theme}`}>
      <style>{spatialStyles}</style>
      {bootContourMounted && (
        <CinematicContourDissolve theme={theme} className="boot-contour-dissolve" />
      )}
      <SpatialExperience
        profile={profile}
        activeIndex={activeIndex}
        goToChapter={goToChapter}
        onChapterSelect={handleChapterSelect}
        anticipate={anticipate}
        chapterNavigationActive={chapterNavigationActive}
        theme={theme}
        setTheme={handleThemeChange}
        atmospherePower={atmospherePower}
        setAtmospherePower={setAtmospherePower}
        experienceVisible={experienceVisible}
        onEnvironmentReady={handleCinematicReady}
        onWorldReady={handleWorldReady}
      />
      <div className="archive-scroll-track" style={{ height: `${trackHeight}vh` }} aria-hidden="true">
        {spatialChapters.map((chapter, index) => (
          <span
            key={chapter.id}
            id={`chapter-${chapter.id}`}
            className="archive-scroll-marker"
            style={{ top: `${index * CHAPTER_SCROLL_DISTANCE_VH}vh` }}
          />
        ))}
      </div>
    </div>
  );
}
