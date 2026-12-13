import { useLayoutEffect, useRef, useState } from 'react';
import { getSceneCoverProjection, usesPortraitArtwork } from '../data/cinematicViewport.js';
import { getCinematicGeometryAsset } from '../data/cinematicAssets.js';
import { caseStudyMoonAsset } from '../data/caseStudyArt.js';
import { getTracerSceneField } from '../data/tracerSceneFields.js';
import { loadCinematicGeometryField } from '../utils/cinematicGeometryField.js';
import { preloadImageUrl } from '../utils/preloadAssets.js';
import { createTextContourRenderer } from '../utils/textContourRenderer.js';
import { findTextTargets } from '../utils/textTargets.js';
import { claimTextMask, releaseTextMask } from '../utils/textMaskOwnership.js';
import { beginTracerContourTransition, maskTracerContourTransition, finishTracerContourTransition } from '../utils/tracerContourTransition.js';
import { homeTextChoreography, TEXT_ENTRY_MS } from '../utils/textChoreography.js';
import { CHAPTER_RAIL_FLIGHT_MS, shapePassageProgress } from '../utils/cinematicTiming.js';
import { chapterSatelliteDuration, chapterSatelliteTiming, createChapterSatelliteJourney } from '../utils/chapterSatelliteFlight.js';
import { railJourneyKeyframes } from '../utils/chapterRailLayout.js';
import { getThemeContourTransition } from '../state/themeContourTransitionStore.js';

const COPY_SCOPE = '.archive-scene-stack, .lore-parchment';
const SCENE_INDICES = [0, 1, 2, 3, 3, 4, 5];

// Chapter identity changes only between exit and entry, while the DOM is gated.
// This also covers native scrolling, which does not publish a scene transition.
export function useChapterTextTransition(ref, activeIndex, enabled, theme) {
  const [copy, setCopy] = useState({ index: activeIndex, phase: 'loading', initial: true });
  const latest = useRef({ activeIndex, theme });
  latest.current = { activeIndex, theme };
  const rendererRef = useRef(null);
  const identityHandoffRef = useRef(false);
  const heldCaptionMasks = useRef(null);
  const passageFlightMs = useRef(CHAPTER_RAIL_FLIGHT_MS);
  const tracerOwner = useRef(Symbol('chapter-tracers'));

  useLayoutEffect(() => {
    if (enabled && copy.phase !== 'exiting' && activeIndex !== copy.index) {
      setCopy(current => ({ ...current, phase: 'exiting', initial: false }));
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
    let identityOrigin;
    let identityMaskKey;
    const exiting = copy.phase === 'exiting';
    if (exiting) {
      const passage = getThemeContourTransition();
      passageFlightMs.current = passage.active && passage.kind === 'chapter' ? passage.duration : CHAPTER_RAIL_FLIGHT_MS;
    }
    const flightMs = passageFlightMs.current;
    const homeEntry = copy.index === 0 && !exiting;
    const satellites = [...root.querySelectorAll('.archive-scene[aria-hidden="false"] [data-chapter-satellite]')];
    const captions = satellites.map(node => node.querySelector('[data-chapter-flight-label]'));
    const offsets = () => satellites.map(node => {
      const transform = getComputedStyle(node).transform;
      const matrix = new DOMMatrixReadOnly(transform === 'none' ? undefined : transform);
      return { x: matrix.m41, y: matrix.m42 };
    });
    const interrupted = exiting && satellites[0]?.hasAttribute('data-satellite-entry');
    const startOffsets = interrupted ? offsets() : [];
    const startCaption = interrupted ? Number(captions[0]?.dataset.satelliteEntryAmount || 0) : 1;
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
    });
    if (homeEntry) root.dataset.meridianRise = '0';
    const identity = root.querySelector('.archive-identity');
    const role = root.querySelector('.intro-role-orbit');
    const stagedNodes = {
      role: [...root.querySelectorAll('.intro-role-orbit, .intro-actions')],
      motto: [...root.querySelectorAll('.intro-manifesto, .intro-gate-entry, .lore-parchment')],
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
      heldCaptionMasks.current?.();
      heldCaptionMasks.current = null;
      if (exiting) {
        // Gate before React commits the replacement, not one animation frame later.
        delete root.dataset.chapterCopyReady;
        if (identityHandoffRef.current && identity) {
          identity.style.visibility = 'hidden';
          identity.style.removeProperty('transform');
        }
        setCopy({ index: latest.current.activeIndex, phase: 'entering', initial: false });
      } else {
        resetSatellites();
        identityHandoffRef.current = false;
        identity?.style.removeProperty('visibility');
        identity?.style.removeProperty('transform');
        revealStagedNodes();
        if (homeEntry) {
          root.dataset.homeIntroStage = 'complete';
          root.dataset.meridianRise = '1';
        }
        finishTracerContourTransition(root, tracerOwner.current);
        root.dataset.chapterCopyReady = 'true';
        setCopy(current => ({ ...current, phase: 'idle', initial: false }));
      }
    };
    const measureIdentity = () => {
      if (!homeEntry || !copy.initial || !identity || !role) return;
      identity.style.removeProperty('transform');
      const dock = identity.getBoundingClientRect();
      const origin = role.getBoundingClientRect();
      identityOrigin = { x: Math.min(origin.left, innerWidth - dock.width - 12) - dock.left, y: origin.top - dock.top };
      identityHandoffRef.current = true;
      identityMaskKey = null;
    };
    const maskIdentity = timing => {
      if (!identityOrigin) return;
      const key = `${timing.identityAtHeader}:${timing.identityDirection}`;
      if (key === identityMaskKey && saved.has(identity)) return;
      // Change position only behind the fully dissolved incoming face.
      identity.style.transform = timing.identityAtHeader ? '' : `translate3d(${identityOrigin.x}px, ${identityOrigin.y}px, 0)`;
      const rect = identity.getBoundingClientRect();
      identity.dataset.chapterTextMask = 'true';
      rendererRef.current.releaseMask(saved.get(identity));
      const mask = rendererRef.current.mask(rect, timing.identityDirection, 1, 1, 'identity');
      saved.set(identity, mask);
      claimTextMask(identity, maskOwner, mask);
      identityMaskKey = key;
    };
    const draw = () => {
      const renderer = rendererRef.current;
      renderer.draw(progress);
      for (const [node, mask] of saved) {
        if (!node.hasAttribute('data-home-scene-anchor') || !node.offsetWidth || !node.offsetHeight) continue;
        renderer.followMask(mask, node.getBoundingClientRect(), node.offsetWidth, node.offsetHeight);
      }
      if (flights.length) {
        const timing = chapterSatelliteTiming(elapsed, exiting, flightMs);
        const captionProgress = interrupted ? startCaption * (1 - timing.captions) : timing.captions;
        const captionVisible = exiting ? timing.captions < 1 && startCaption > 0 : captionProgress > 0;
        renderer.draw(captionProgress, 'satellite-caption');
        for (const node of captions) {
          if (!node) continue;
          node.toggleAttribute('data-satellite-caption-hidden', !captionVisible);
          if (!exiting) node.dataset.satelliteEntryAmount = captionProgress.toFixed(3);
          if (!captionVisible) continue;
          const rect = node.getBoundingClientRect();
          const width = node.offsetWidth || node.clientWidth || rect.width;
          const height = node.offsetHeight || node.clientHeight || rect.height;
          if (!width || !height) continue;
          if (!saved.has(node)) {
            const mask = renderer.mask(rect, captionDirection, rect.width / width, rect.height / height, 'satellite-caption', true);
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
      if (!homeEntry) return;
      const timing = homeTextChoreography(elapsed, copy.initial);
      for (const channel of ['identity', 'role', 'motto']) renderer.draw(timing[channel], channel);
      root.dataset.homeIntroStage = timing.stage;
      root.dataset.meridianRise = timing.eclipse.toFixed(3);
      for (const [channel, nodes] of Object.entries(stagedNodes)) {
        nodes.forEach(node => node.toggleAttribute('data-home-awaiting', timing[channel] === 0));
      }
      maskIdentity(timing);
    };
    const maskTargets = () => {
      const renderer = rendererRef.current;
      const targets = findTextTargets(root).filter(node => !(identityHandoffRef.current && node.closest('.archive-identity')));
      targets.push(...root.querySelectorAll('.contour-cores [data-contour-visual]'));
      if (role) targets.push(role);
      if (!identityOrigin && identityHandoffRef.current && identity) targets.push(identity);
      for (const node of targets) {
        if ((!copy.initial && node !== identity && !node.closest(COPY_SCOPE)) || saved.has(node)) continue;
        if (node.hasAttribute('data-chapter-flight-label')) continue;
        if (node.closest('.archive-scene[aria-hidden="true"]')) continue;
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        node.dataset.chapterTextMask = 'true';
        const sx = rect.width / (node.offsetWidth || rect.width);
        const sy = rect.height / (node.offsetHeight || rect.height);
        const channel = !homeEntry || node === identity ? 'default'
          : node.closest('.intro-role-orbit, .intro-actions') ? 'role'
            : node.closest('.intro-manifesto, .intro-gate-entry, .lore-parchment') ? 'motto' : 'default';
        const mask = renderer.mask(rect, exiting ? 'outgoing' : 'incoming', sx, sy, channel, node.hasAttribute('data-home-scene-anchor'));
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
          } else animation.startTime = exiting ? departureAt : startedAt;
          return animation;
        });
      }
      measureIdentity();
      draw();
      maskTargets();
      heldCaptionMasks.current?.();
      heldCaptionMasks.current = null;
      if (identityHandoffRef.current) identity?.style.removeProperty('visibility');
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
        if (copy.initial) await document.fonts.ready;
        if (disposed) return;
        resource = loaded;
        rendererRef.current ??= createTextContourRenderer();
        configure();
        root.dataset.chapterCopyReady = 'true';
        const duration = satellites.length ? chapterSatelliteDuration(exiting, flightMs)
          : exiting ? 650 : homeEntry ? homeTextChoreography(0, copy.initial).duration : TEXT_ENTRY_MS;
        const tick = now => {
          elapsed = now - startedAt;
          progress = shapePassageProgress(elapsed / (exiting ? 650 : TEXT_ENTRY_MS));
          draw();
          root.dataset.chapterCopyProgress = progress.toFixed(3);
          const running = exiting && flights.length ? departureAt === undefined || now - departureAt < flightMs : elapsed < duration;
          if (running) frame = requestAnimationFrame(tick);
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
        if (flights.length) offsets().forEach(({ x, y }, index) => {
          satellites[index].style.setProperty('--satellite-flight-x', `${x}px`);
          satellites[index].style.setProperty('--satellite-flight-y', `${y}px`);
        });
        const held = captions.filter(node => saved.has(node)).map(node => [node, saved.get(node)]);
        held.forEach(([node]) => saved.delete(node));
        if (held.length) heldCaptionMasks.current = () => {
          held.forEach(([node, mask]) => {
            releaseTextMask(node, maskOwner);
            rendererRef.current?.releaseMask(mask);
          });
        };
      }
      cancelFlights();
      restoreMasks();
      if (exiting || reduced.matches || latest.current.activeIndex === copy.index) resetSatellites();
      if (identityOrigin && (!identityHandoffRef.current || reduced.matches)) {
        identity.style.removeProperty('transform');
      }
      if (copy.phase === 'exiting' || reduced.matches) {
        revealStagedNodes();
      }
      delete root.dataset.chapterCopyProgress;
    };
  }, [ref, enabled, copy.index, copy.phase, copy.initial]);

  useLayoutEffect(() => {
    const root = ref.current;
    return () => {
      const identity = root?.querySelector('.archive-identity');
      identity?.style.removeProperty('transform');
      heldCaptionMasks.current?.();
      heldCaptionMasks.current = null;
      identity?.style.removeProperty('visibility');
      finishTracerContourTransition(root, tracerOwner.current);
      rendererRef.current?.dispose(); rendererRef.current = null;
    };
  }, [ref]);
  return copy;
}
