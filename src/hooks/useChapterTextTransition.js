import { useLayoutEffect, useRef, useState } from 'react';
import { getSceneCoverProjection, usesPortraitArtwork } from '../data/cinematicViewport.js';
import { getCinematicGeometryAsset } from '../data/cinematicAssets.js';
import { caseStudyMoonAsset } from '../data/caseStudyArt.js';
import { getTracerSceneField } from '../data/tracerSceneFields.js';
import { loadCinematicGeometryField } from '../utils/cinematicGeometryField.js';
import { preloadImageUrl } from '../utils/preloadAssets.js';
import { createTextContourRenderer } from '../utils/textContourRenderer.js';
import { contourOverhang, findTextTargets } from '../utils/textTargets.js';
import { claimTextMask, releaseTextMask } from '../utils/textMaskOwnership.js';
import { beginTracerContourTransition, maskTracerContourTransition, finishTracerContourTransition } from '../utils/tracerContourTransition.js';
import { homeTextChoreography, TEXT_CONTENT_ENTRY_MS, TEXT_ENTRY_MS } from '../utils/textChoreography.js';
import { CHAPTER_RAIL_FLIGHT_MS, shapePassageProgress } from '../utils/cinematicTiming.js';
import { chapterSatelliteDuration, chapterSatelliteTiming, coresCaptionEntry, createChapterSatelliteJourney } from '../utils/chapterSatelliteFlight.js';
import { railJourneyKeyframes } from '../utils/chapterRailLayout.js';
import { getThemeContourTransition } from '../state/themeContourTransitionStore.js';
import { CHAPTER_LEAD_MS, LORE_DURATION_MS, typeChapter } from '../utils/chapterTypewriter.js';
import { COURIER_ARRIVAL_MS, COURIER_EXIT_MS, courierJourney } from '../utils/courierFlight.js';
import { CHAPTER_SCENE_INDICES as SCENE_INDICES } from '../data/chapters.js';

const COPY_SCOPE = '.archive-scene-stack, .lore-parchment, .lore-avatar-image';
const sameShore = (from, to) => from !== to && SCENE_INDICES[from] === SCENE_INDICES[to];
const homeChannel = node => node.closest('.intro-role-orbit, .intro-actions') ? 'role'
  : node.closest('.intro-manifesto, .intro-gate-entry') ? 'motto' : 'default';

// Chapter identity changes only between exit and entry, while the DOM is gated.
// This also covers native scrolling, which does not publish a scene transition.
export function useChapterTextTransition(ref, activeIndex, enabled, theme) {
  const [copy, setCopy] = useState({ index: activeIndex, phase: 'loading', initial: true });
  const latest = useRef({ activeIndex, theme });
  latest.current = { activeIndex, theme };
  const rendererRef = useRef(null);
  const heldChapterMasks = useRef(null);
  const typing = useRef([]);
  const interruptedHome = useRef(null);
  const figureAmount = useRef(1);
  const readingAmount = useRef(1);
  const passageFlightMs = useRef(CHAPTER_RAIL_FLIGHT_MS);
  const tracerOwner = useRef(Symbol('chapter-tracers'));

  useLayoutEffect(() => {
    if (!enabled) return;
    const crossing = sameShore(copy.index, activeIndex);
    if (copy.phase === 'exiting') {
      if (copy.crossing !== crossing) setCopy(current => ({ ...current, crossing }));
    } else if (activeIndex !== copy.index) {
      setCopy(current => ({ ...current, phase: 'exiting', initial: false, crossing }));
    }
  }, [activeIndex, enabled, copy]);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !enabled || copy.phase === 'idle') return undefined;
    let disposed = false;
    let frame = 0;
    let progress = 0;
    let resource;
    let elapsed = 0;
    let startedAt;
    let departureAt;
    const exiting = copy.phase === 'exiting';
    const figure = !copy.crossing && root.querySelector('.journey-dissolve');
    const figureStart = exiting ? figureAmount.current : 0;
    if (!figure) figureAmount.current = 1;
    const lead = exiting ? 0 : CHAPTER_LEAD_MS;
    const clearTyping = () => {
      typing.current.forEach(animation => animation.cancel());
      typing.current = [];
    };
    if (exiting) {
      const passage = getThemeContourTransition();
      passageFlightMs.current = passage.active && passage.kind === 'chapter' ? passage.duration : CHAPTER_RAIL_FLIGHT_MS;
    }
    const flightMs = passageFlightMs.current;
    const homeEntry = copy.index === 0 && !exiting;
    const homeDeparture = exiting && copy.index === 0 ? interruptedHome.current : null;
    const satellites = [...root.querySelectorAll('.archive-scene[aria-hidden="false"] [data-chapter-satellite]')];
    const captions = satellites.map(node => node.querySelector('[data-chapter-flight-label]'));
    const coreCaptionFlight = copy.index === 1 && !exiting;
    const reading = root.querySelector('.archive-scene[aria-hidden="false"] .chronicle-reading:not([hidden])');
    const courier = copy.index === 6 ? root.querySelector('.courier-flight') : null;
    const fly = courier && courierJourney(courier, exiting);
    const duration = courier ? (exiting ? COURIER_EXIT_MS : COURIER_ARRIVAL_MS)
      : satellites.length ? chapterSatelliteDuration(exiting, flightMs, coreCaptionFlight ? captions.length : 0)
      : exiting ? 650 : homeEntry ? homeTextChoreography(0, copy.initial).duration : TEXT_ENTRY_MS;
    const readingDeparture = exiting && reading && readingAmount.current < 1 ? readingAmount.current : null;
    let readingStartedAt;
    if (reading && !exiting) {
      readingAmount.current = 0;
      reading.setAttribute('data-chronicle-awaiting', '');
    }
    const offsets = () => satellites.map(node => {
      const transform = getComputedStyle(node).transform;
      const matrix = new DOMMatrixReadOnly(transform === 'none' ? undefined : transform);
      return { x: matrix.m41, y: matrix.m42 };
    });
    const interrupted = exiting && satellites[0]?.hasAttribute('data-satellite-entry');
    const startOffsets = interrupted ? offsets() : [];
    const startCaptions = captions.map(node => interrupted ? Number(node?.dataset.satelliteEntryAmount || 0) : 1);
    const captionDirection = exiting && !interrupted ? 'outgoing' : 'incoming';
    let flights = [];
    const cancelFlights = () => { flights.forEach(animation => animation.cancel()); flights = []; };
    const resetSatellites = () => satellites.forEach((node, index) => {
      node.removeAttribute('data-satellite-entry');
      node.removeAttribute('data-satellite-in-flight');
      node.style.removeProperty('--satellite-flight-x');
      node.style.removeProperty('--satellite-flight-y');
      captions[index]?.removeAttribute('data-satellite-caption-hidden');
      captions[index]?.removeAttribute('data-satellite-entry-amount');
      captions[index]?.removeAttribute('data-chapter-text-mask');
      if (copy.index === 1) captions[index]?.style.removeProperty('opacity');
    });
    if (homeEntry) root.dataset.meridianRise = copy.initial ? '0' : '1';
    const identity = homeEntry && copy.initial ? root.querySelector('.archive-identity') : null;
    const role = root.querySelector(homeEntry ? '.ecliptic-credit' : '.intro-role-orbit');
    const stagedNodes = {
      role: [...root.querySelectorAll('.ecliptic-credit, .intro-actions')],
      motto: [...root.querySelectorAll('.intro-manifesto, .intro-gate-entry')],
    };
    const revealStagedNodes = () => Object.values(stagedNodes).flat().forEach(node => node.removeAttribute('data-home-awaiting'));
    const saved = new Map();
    const maskOwner = Symbol('chapter');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const restoreMasks = () => {
      saved.forEach((mask, node) => {
        releaseTextMask(node, maskOwner);
        rendererRef.current?.releaseMask(mask);
        delete node.dataset.chapterTextMask;
      });
      saved.clear();
    };
    const finish = () => {
      if (disposed) return;
      clearTyping();
      reading?.removeAttribute('data-chronicle-awaiting');
      readingAmount.current = 1;
      heldChapterMasks.current?.();
      heldChapterMasks.current = null;
      if (exiting) {
        interruptedHome.current = null;
        // Gate before React commits the replacement, not one animation frame later.
        delete root.dataset.chapterCopyReady;
        setCopy({ index: latest.current.activeIndex, phase: 'entering', initial: false, crossing: copy.crossing });
      } else {
        figureAmount.current = 1;
        courier?.style.removeProperty('transform');
        resetSatellites();
        revealStagedNodes();
        if (homeEntry) {
          root.dataset.homeIntroStage = 'complete';
          root.dataset.meridianRise = '1';
        }
        finishTracerContourTransition(root, tracerOwner.current);
        root.dataset.chapterCopyReady = 'true';
        setCopy(current => ({ ...current, phase: 'idle', initial: false, crossing: false }));
      }
    };
    const draw = () => {
      const renderer = rendererRef.current;
      // Use the chapter clock, including when a departure interrupts an arrival.
      // Clear the far edge before the chapter unmounts, even on slow frames.
      if (courier) {
        const t = Math.max(0, Math.min(1, elapsed / (duration * (exiting ? .88 : 1))));
        fly(t);
      }
      renderer.draw(progress);
      if (figure) {
        // Direct jumps can outlast the copy handoff by several seconds.
        // Let the new footing emerge with the destination landscape.
        const passage = getThemeContourTransition();
        const landing = passage.active && passage.kind === 'chapter'
          && passage.targetSceneIndex === SCENE_INDICES[copy.index]
          ? shapePassageProgress((passage.progress - .28) / .58) : 1;
        figureAmount.current = exiting ? figureStart * (1 - progress) : Math.min(progress, landing);
        renderer.draw(figureAmount.current, 'journey');
      }
      if (!exiting) renderer.draw(Math.min(1, (elapsed + lead) / 520), 'guide');
      if (homeDeparture) {
        for (const channel of ['role', 'motto']) renderer.draw(homeDeparture[channel] * (1 - progress), `${channel}-departure`);
      }
      if (flights.length) {
        const timing = chapterSatelliteTiming(elapsed, exiting, flightMs);
        let sharedCaptionDrawn = false;
        const visibleCaptions = [];
        for (const [i, node] of captions.entries()) {
          if (!node) continue;
          const channel = coreCaptionFlight || interrupted ? `satellite-caption-${i}` : 'satellite-caption';
          const captionProgress = coreCaptionFlight ? coresCaptionEntry(elapsed, i, flightMs)
            : interrupted ? startCaptions[i] * (1 - timing.captions) : timing.captions;
          const captionVisible = exiting ? timing.captions < 1 && startCaptions[i] > 0 : captionProgress > 0;
          node.toggleAttribute('data-satellite-caption-hidden', !captionVisible);
          const amount = captionProgress.toFixed(3);
          if (!exiting && node.dataset.satelliteEntryAmount !== amount) node.dataset.satelliteEntryAmount = amount;
          if (copy.index === 1) node.style.opacity = coreCaptionFlight || interrupted ? amount : (1 - timing.captions).toFixed(3);
          if (captionVisible) visibleCaptions.push({ node, channel, captionProgress });
        }
        // Read all moving boxes before changing the SVG masks.
        for (const caption of visibleCaptions) {
          const { node } = caption;
          caption.rect = node.getBoundingClientRect();
          caption.width = node.offsetWidth || node.clientWidth || caption.rect.width;
          caption.height = node.offsetHeight || node.clientHeight || caption.rect.height;
        }
        for (const { node, channel, captionProgress, rect, width, height } of visibleCaptions) {
          if (channel !== 'satellite-caption' || !sharedCaptionDrawn) renderer.draw(captionProgress, channel);
          sharedCaptionDrawn = true;
          if (!width || !height) continue;
          if (!saved.has(node)) {
            const mask = renderer.mask(rect, captionDirection, rect.width / width, rect.height / height, channel, true, Math.max(4, contourOverhang(node)));
            saved.set(node, mask);
            node.dataset.chapterTextMask = 'true';
            claimTextMask(node, maskOwner, mask);
          } else renderer.followMask(saved.get(node), rect, width, height);
        }
        if (exiting && timing.captions === 1 && departureAt === undefined) {
          // Launch only after the masked captions are hidden, even when a
          // compositor frame runs ahead of the text animation callback.
          departureAt = document.timeline.currentTime ?? performance.now();
          flights.forEach(animation => {
            animation.play();
            animation.startTime = departureAt;
          });
        }
      }
      if (reading && !exiting) {
        // The degree moon is painted into the scene: its label uses the main
        // text clock. Experience has a longer, flight-bound caption clock.
        const passage = getThemeContourTransition();
        if (elapsed >= duration && !(passage.active && passage.kind === 'chapter')) readingStartedAt ??= elapsed;
        const phase = readingStartedAt === undefined ? 0 : (elapsed - readingStartedAt) / TEXT_CONTENT_ENTRY_MS;
        readingAmount.current = shapePassageProgress(phase);
        renderer.draw(readingAmount.current, 'chronicle-reading');
        reading.toggleAttribute('data-chronicle-awaiting', phase <= 0);
      } else if (readingDeparture !== null) {
        renderer.draw(readingDeparture * (1 - progress), 'chronicle-reading');
      }
      if (!homeEntry) return;
      const timing = homeTextChoreography(elapsed, copy.initial);
      for (const channel of ['identity', 'role', 'motto']) renderer.draw(timing[channel], channel);
      if (root.dataset.homeIntroStage !== timing.stage) root.dataset.homeIntroStage = timing.stage;
      if (copy.initial) {
        const rise = timing.eclipse.toFixed(3);
        if (root.dataset.meridianRise !== rise) root.dataset.meridianRise = rise;
      }
      for (const [channel, nodes] of Object.entries(stagedNodes)) {
        nodes.forEach(node => node.toggleAttribute('data-home-awaiting', timing[channel] === 0));
      }
    };
    const maskTargets = () => {
      const renderer = rendererRef.current;
      const targets = findTextTargets(root).filter(node => !identity?.contains(node));
      // These figures change with the journey, not the palette. Never
      // snapshot the wings in mid-stroke for a season or appearance swap.
      if (figure) targets.push(figure);
      // Theme changes already mask the two live solar surfaces separately.
      if (copy.index === 6) targets.push(...root.querySelectorAll('.contact-outpost :is([data-live-contour-art], [data-chapter-art])'));
      targets.push(...root.querySelectorAll(':is(.contour-cores, .chronicle-chapter, .case-engraving, .hobbies-chapter, .contact-outpost, .spatial-lore-guide:not(.is-collapsed)) [data-contour-visual]'));
      if (exiting) targets.push(...root.querySelectorAll('.archive-scene.active .archive-chapter-title:not(.ecliptic-title)'));
      if (role) targets.push(role);
      if (identity) targets.push(identity);
      const measurements = [];
      for (const node of new Set(targets)) {
        if ((!copy.initial && !node.closest(COPY_SCOPE)) || saved.has(node)) continue;
        if (node.closest('.chronicle-passage[aria-hidden="true"]')) continue;
        if (node.closest('[data-chapter-flight-label]')) continue;
        if (node.closest('.archive-scene[aria-hidden="true"]')) continue;
        if (!exiting && node.closest('.archive-chapter-title, .lore-leaf p, .lore-bearing')) continue;
        if (homeEntry && node.matches('.intro-role-orbit')) continue;
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        measurements.push({ node, rect, sx: rect.width / (node.offsetWidth || rect.width),
          sy: rect.height / (node.offsetHeight || rect.height) });
      }
      for (const { node, rect, sx, sy } of measurements) {
        node.dataset.chapterTextMask = 'true';
        const homeFace = homeEntry || homeDeparture ? homeChannel(node) : 'default';
        const retreating = homeDeparture && homeFace !== 'default';
        // Mask each face on the same clock. Masking their common ancestor
        // would isolate backdrop-filter from the scenery until the last frame.
        const stagedReading = reading?.contains(node) && (!exiting || readingDeparture !== null);
        const channel = node === figure ? 'journey' : !exiting && node.closest('.spatial-lore-guide') ? 'guide'
          : stagedReading ? 'chronicle-reading' : node === identity ? 'identity' : retreating ? `${homeFace}-departure` : homeFace;
        // Home anchors translate with the painting. Move the baked contour
        // with the text instead of chasing its fractional screen position.
        const mask = renderer.mask(rect, exiting && node !== figure && !retreating && !stagedReading ? 'outgoing' : 'incoming', sx, sy, channel, false,
          Math.max(4, contourOverhang(node)));
        saved.set(node, mask);
        claimTextMask(node, maskOwner, mask);
      }
    };
    const configure = () => {
      const width = innerWidth;
      const height = innerHeight;
      const projection = getSceneCoverProjection(width, height, resource.image.naturalWidth / resource.image.naturalHeight);
      rendererRef.current.configure(resource.image, projection,
        getTracerSceneField(latest.current.theme, SCENE_INDICES[copy.index]), width, height);
      startedAt ??= document.timeline.currentTime ?? performance.now();
      if (!exiting) {
        clearTyping();
        typing.current = typeChapter(root, startedAt);
        elapsed = (document.timeline.currentTime ?? performance.now()) - startedAt - lead;
      }
      if (satellites.length) {
        const currentOffsets = offsets();
        const docks = satellites.map((node, index) => {
          const rect = node.getBoundingClientRect();
          return { x: rect.left - currentOffsets[index].x, y: rect.top - currentOffsets[index].y,
            width: rect.width, height: rect.height };
        });
        const journey = createChapterSatelliteJourney(docks, width, height, exiting, startOffsets);
        const poses = railJourneyKeyframes(journey, docks);
        cancelFlights();
        flights = satellites.map((node, index) => {
          node.setAttribute('data-satellite-in-flight', '');
          if (!exiting) node.setAttribute('data-satellite-entry', '');
          const animation = node.animate(poses[index], { duration: flightMs, fill: 'both', easing: 'linear' });
          animation.id = 'chapter-satellite-flight';
          if (exiting && departureAt === undefined) {
            animation.pause();
            animation.currentTime = 0;
          } else animation.startTime = exiting ? departureAt : startedAt + lead;
          return animation;
        });
      }
      draw();
      maskTargets();
      heldChapterMasks.current?.(saved);
      heldChapterMasks.current = null;
      maskTracerContourTransition(root, tracerOwner.current, rendererRef.current);
    };
    let resizeRequest = 0;
    const resize = async () => {
      if (!resource || disposed) return;
      const request = ++resizeRequest;
      try {
        const loaded = await loadCinematicGeometryField(getCinematicGeometryAsset(latest.current.theme, SCENE_INDICES[copy.index], 0));
        if (disposed || request !== resizeRequest) return;
        resource = loaded;
      } catch { return; }
      restoreMasks();
      configure();
    };
    const preference = () => { if (reduced.matches) { cancelAnimationFrame(frame); finish(); } };
    const observer = new MutationObserver(() => { if (resource && !disposed) maskTargets(); });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    const start = async () => {
      if (reduced.matches) { finish(); return; }
      beginTracerContourTransition(root, tracerOwner.current, copy.phase === 'exiting' ? 'outgoing' : 'incoming');
      try {
        const sceneIndex = SCENE_INDICES[copy.index];
        const theme = latest.current.theme;
        const [loaded] = await Promise.all([
          loadCinematicGeometryField(getCinematicGeometryAsset(theme, sceneIndex, 0)),
          copy.phase === 'entering' && [1, 2].includes(sceneIndex)
            ? preloadImageUrl(`${import.meta.env.BASE_URL}${caseStudyMoonAsset(theme)}`) : null,
        ]);
        if (copy.initial) {
          await Promise.allSettled(['400 1em "American Text"', '400 1em Eutemia'].map(font => document.fonts.load(font)));
          await document.fonts.ready;
        }
        if (disposed) return;
        resource = loaded;
        rendererRef.current ??= createTextContourRenderer();
        configure();
        root.dataset.chapterCopyReady = 'true';
        const tick = now => {
          elapsed = now - startedAt - lead;
          progress = shapePassageProgress(elapsed / (exiting ? 650 : TEXT_ENTRY_MS));
          draw();
          root.dataset.chapterCopyProgress = progress.toFixed(3);
          const running = exiting && flights.length ? departureAt === undefined || now - departureAt < flightMs : elapsed < duration;
          const writing = !exiting && elapsed + lead < LORE_DURATION_MS && typing.current.length > 1;
          const landing = figure && !exiting && figureAmount.current < 1;
          if (running || writing || landing || (reading && !exiting && readingAmount.current < 1)) frame = requestAnimationFrame(tick);
          else finish();
        };
        frame = requestAnimationFrame(tick);
      } catch {
        // Content remains accessible when WebGL or an asset is unavailable.
        finish();
      }
    };
    start();
    window.addEventListener('resize', resize);
    reduced.addEventListener('change', preference);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', resize);
      reduced.removeEventListener('change', preference);
      if (!exiting && !reduced.matches && latest.current.activeIndex !== copy.index) {
        typing.current.forEach(animation => { if (animation.playState === 'running') animation.pause(); });
        if (flights.length) offsets().forEach(({ x, y }, index) => {
          satellites[index].style.setProperty('--satellite-flight-x', `${x}px`);
          satellites[index].style.setProperty('--satellite-flight-y', `${y}px`);
        });
        const held = homeEntry ? [...saved].filter(([node]) => homeChannel(node) !== 'default')
          : [...saved].filter(([node]) => node === figure || captions.includes(node) || reading?.contains(node));
        if (homeEntry && held.length) interruptedHome.current = homeTextChoreography(elapsed, copy.initial);
        held.forEach(([node]) => saved.delete(node));
        if (held.length) heldChapterMasks.current = nextMasks => {
          held.forEach(([node, mask]) => {
            releaseTextMask(node, maskOwner);
            rendererRef.current?.releaseMask(mask);
            if (!nextMasks?.has(node)) delete node.dataset.chapterTextMask;
          });
        };
      } else clearTyping();
      cancelFlights();
      restoreMasks();
      if (exiting || reduced.matches || latest.current.activeIndex === copy.index) resetSatellites();
      if (copy.phase === 'exiting' || reduced.matches) {
        reading?.removeAttribute('data-chronicle-awaiting');
        revealStagedNodes();
      }
      delete root.dataset.chapterCopyProgress;
    };
  }, [ref, enabled, copy.index, copy.phase, copy.initial, copy.crossing]);

  useLayoutEffect(() => {
    const root = ref.current;
    return () => {
      heldChapterMasks.current?.();
      heldChapterMasks.current = null;
      finishTracerContourTransition(root, tracerOwner.current);
      rendererRef.current?.dispose(); rendererRef.current = null;
    };
  }, [ref]);
  return copy;
}
