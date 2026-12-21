import { useLayoutEffect, useRef } from 'react';
import { SplineCurve, Vector2 } from 'three';
import { CHAPTER_RAIL_STAGES } from '../data/chapterRailCelestialData.js';
import { caseStudyRim, caseStudySurface } from '../data/caseStudyArt.js';
import { isLightAppearance } from '../data/themeAppearance.js';
import { caseStudyLens } from '../state/caseStudyLens.js';
import { cinematicSmootherStep, getCinematicSceneReveals } from '../data/cinematicSceneTimeline.js';
import { subscribeSpatialMotion } from '../state/spatialMotionStore.js';
import { subscribeThemeContourTransition } from '../state/themeContourTransitionStore.js';
import { readSceneImageProjection } from '../utils/cinematicGeometryRenderer.js';
import { setCachedStyleProperty, toggleCachedClass } from '../utils/motionPerformance.js';
import { NAV_COMPACT_QUERY, NAV_LANDSCAPE_QUERY } from '../utils/homeCompositionLayout.js';
import { createRailJourney, interpolateRailLayout, railFlightTiming, railJourneyKeyframes, separateRailItems } from '../utils/chapterRailLayout.js';
import { CHAPTER_RAIL_SCROLL_STEP, fitScrollableRail, getChapterRailCapacity, getRailEdgeReveal } from '../utils/chapterRailScroll.js';
import { createChapterRailEdgeMasks } from '../utils/chapterRailEdgeMasks.js';

const DEG_TO_RAD = Math.PI / 180;
const pathCurves = new WeakMap();

function clamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function lerp(start, end, progress) {
  return start + (end - start) * progress;
}

function createFallbackProjection() {
  const viewportWidth = Math.max(1, window.innerWidth);
  const viewportHeight = Math.max(1, window.innerHeight);
  const width = Math.max(viewportWidth, viewportHeight * 16 / 9);
  const height = width * 9 / 16;
  return {
    left: (viewportWidth - width) / 2,
    top: (viewportHeight - height) / 2,
    width,
    height,
    viewportWidth,
  };
}

function pointYAtAngle(orbit, projection, angle) {
  return projection.top
    + (orbit.center.y + Math.sin(angle * DEG_TO_RAD) * orbit.radius.y) * projection.height;
}

function angleAtProjectedY(orbit, projection, projectedY, referenceAngle) {
  const centerY = projection.top + orbit.center.y * projection.height;
  const radiusY = Math.max(1, orbit.radius.y * projection.height);
  const normalizedY = clamp((projectedY - centerY) / radiusY, -1, 1);
  const primary = Math.asin(normalizedY) / DEG_TO_RAD;
  const secondary = 180 - primary;
  const candidates = [];
  [-360, 0, 360].forEach((turn) => {
    candidates.push(primary + turn, secondary + turn);
  });
  return candidates.reduce((closest, candidate) => (
    Math.abs(candidate - referenceAngle) < Math.abs(closest - referenceAngle)
      ? candidate
      : closest
  ));
}

function resolveVisibleOrbit(orbit, projection) {
  const viewportHeight = Math.max(1, window.innerHeight);
  const safeTop = clamp(viewportHeight * 0.11, 78, 116);
  const safeBottom = viewportHeight - clamp(viewportHeight * 0.12, 90, 140);
  let startAngle = orbit.startAngle;
  let endAngle = orbit.endAngle;

  const projectedStartY = pointYAtAngle(orbit, projection, startAngle);
  if (projectedStartY < safeTop) {
    const adjustedStart = angleAtProjectedY(orbit, projection, safeTop, startAngle);
    const shift = clamp(adjustedStart - startAngle, -22, 22);
    startAngle += shift;
    endAngle += shift;
  }

  if (pointYAtAngle(orbit, projection, endAngle) > safeBottom) {
    endAngle = angleAtProjectedY(orbit, projection, safeBottom, endAngle);
  }

  return { ...orbit, startAngle, endAngle };
}

function projectOrbitPoint(orbit, index, itemCount, projection) {
  const progress = itemCount > 1 ? index / (itemCount - 1) : 0.5;
  const angle = lerp(orbit.startAngle, orbit.endAngle, progress) * DEG_TO_RAD;
  const normalizedX = orbit.center.x + Math.cos(angle) * orbit.radius.x;
  const normalizedY = orbit.center.y + Math.sin(angle) * orbit.radius.y;
  return {
    x: projection.left + normalizedX * projection.width,
    y: projection.top + normalizedY * projection.height,
  };
}

function projectNormalizedPoint(point, projection) {
  return {
    x: projection.left + point.x * projection.width,
    y: projection.top + point.y * projection.height,
  };
}

function projectPathPoint(points, index, itemCount, projection) {
  const progress = itemCount > 1 ? index / (itemCount - 1) : 0.5;
  if (!pathCurves.has(points)) {
    const path = points.map(point => new Vector2(point.x, point.y));
    pathCurves.set(points, new SplineCurve([
      path[0].clone().multiplyScalar(2).sub(path[1]), ...path,
      path.at(-1).clone().multiplyScalar(2).sub(path.at(-2)),
    ]));
  }
  return projectNormalizedPoint(pathCurves.get(points).getPoint((1 + progress * (points.length - 1)) / (points.length + 1)), projection);
}

function resolveStage(stage, projection) {
  return stage.orbit
    ? { ...stage, orbit: resolveVisibleOrbit(stage.orbit, projection) }
    : stage;
}

function projectStagePoint(stage, index, itemCount, projection) {
  return stage.orbit
    ? projectOrbitPoint(stage.orbit, index, itemCount, projection)
    : projectPathPoint(stage.points, index, itemCount, projection);
}

function getStageTransition(scenePosition) {
  const position = clamp(Number.isFinite(scenePosition) ? scenePosition : 0, 0, 6);
  const reveals = getCinematicSceneReveals(position);

  if (position < 1) return { fromIndex: 0, toIndex: 1, mix: reveals.coresMix };
  if (position < 2) return { fromIndex: 1, toIndex: 2, mix: reveals.systemsMix };
  if (position < 3) return { fromIndex: 2, toIndex: 3, mix: reveals.chronologyMix };
  if (position < 4) return { fromIndex: 3, toIndex: 3, mix: 0 };
  if (position < 5) return { fromIndex: 4, toIndex: 5, mix: reveals.fieldMix };
  if (position < 6) return { fromIndex: 5, toIndex: 6, mix: reveals.surfaceMix };
  return { fromIndex: 6, toIndex: 6, mix: 0 };
}

export function useChapterRailChoreography({ itemCount, itemRefs, railRef, listRef, theme }) {
  const themeRef = useRef(theme);
  themeRef.current = theme;
  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail || itemCount < 1) return undefined;

    const collapse = rail.querySelector('.chapter-collapse');
    const setData = (element, key, value) => {
      if (element.dataset[key] !== value) element.dataset[key] = value;
    };
    let scenePosition = 0;
    let frame = 0;
    let disposed = false;
    let navigation = null;
    let renderedItems = [];
    let flights = [];
    const edgeMasks = createChapterRailEdgeMasks(itemRefs.current);
    const compactQuery = window.matchMedia(NAV_COMPACT_QUERY);
    const landscapeQuery = window.matchMedia(NAV_LANDSCAPE_QUERY);
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let labelSizes = [];
    const projectionNodes = new Map();
    const flightTiming = (progress, index) => railFlightTiming(index, itemCount, progress);
    const cancelFlights = () => {
      flights.forEach(flight => flight.cancel());
      flights = [];
    };

    const readStageImage = (selector) => {
      const cached = projectionNodes.get(selector);
      if (cached?.isConnected) return cached;
      const node = document.querySelector(selector);
      if (node) projectionNodes.set(selector, node);
      return node;
    };

    const readStageProjection = (stage, fallback) => readSceneImageProjection(
      readStageImage(stage.selector), fallback, window.innerWidth,
    );

    const currentSurface = progress => {
      const stage = CHAPTER_RAIL_STAGES[2];
      const image = readStageImage(stage.selector);
      return caseStudyLens.getSurface() ?? caseStudySurface(innerWidth, innerHeight,
        readStageProjection(stage, createFallbackProjection()), image?.naturalHeight > image?.naturalWidth,
        isLightAppearance(themeRef.current), progress);
    };
    const alignPortrait = surface => {
      if (!surface || !listRef.current) {
        delete rail.dataset.caseRim;
        return;
      }
      const list = listRef.current;
      const attachment = cinematicSmootherStep(clamp((surface.progress - .33) / .57));
      const rest = rail.offsetTop + 12;
      const left = list.getBoundingClientRect().left;
      const middle = left + list.clientWidth / 2;
      const clipX = x => clamp(x, surface.x - .93 * surface.rx, surface.x + .93 * surface.rx);
      const middleRim = caseStudyRim(surface, clipX(middle), true);
      const vertical = (middleRim - rest) * attachment;
      const scrollLeft = list.scrollLeft;
      const offsets = itemRefs.current.map(item => {
        const x = left + item.offsetLeft + item.offsetWidth / 2 - scrollLeft;
        return clamp(caseStudyRim(surface, clipX(x), true) - middleRim, -14, 36) * attachment;
      });
      setData(rail, 'caseRim', 'true');
      setCachedStyleProperty(rail, '--case-rail-shift', `${vertical.toFixed(2)}px`);
      itemRefs.current.forEach((item, index) => {
        setCachedStyleProperty(item, '--case-rail-curve', `${offsets[index].toFixed(2)}px`);
      });
    };

    const render = () => {
      frame = 0;
      const isContour = !compactQuery.matches;
      toggleCachedClass(rail, 'is-orbit-ready', isContour);
      setData(rail, 'layout', isContour ? 'contour' : 'compact');
      const landscape = landscapeQuery.matches;
      const visibleCount = getChapterRailCapacity(innerHeight, itemCount, landscape, innerWidth);
      const scrollable = isContour && visibleCount < itemCount;
      const scrollOffset = scrollable ? (listRef.current?.scrollLeft || 0) / CHAPTER_RAIL_SCROLL_STEP : 0;
      setData(rail, 'scrollable', String(scrollable || !isContour));
      setData(rail, 'scrollOffset', scrollOffset.toFixed(4));
      setData(rail, 'visibleCount', String(isContour ? visibleCount : Math.min(3, itemCount)));
      const focus = caseStudyLens.sample(performance.now());
      const surface = focus > 0 && Math.abs(scenePosition - 2) < .5 ? currentSurface(focus) : null;
      if (!isContour) {
        cancelFlights();
        edgeMasks.reset();
        const passage = navigation?.progress ?? getStageTransition(scenePosition).mix;
        const moving = !reducedQuery.matches && passage > 0 && passage < 1;
        setData(rail, 'motionProgress', passage.toFixed(4));
        setData(rail, 'motionSource', navigation ? 'chapter' : 'scroll');
        itemRefs.current.forEach((item, index) => {
          item.style.visibility = ''; item.inert = false; item.removeAttribute('aria-hidden');
          const lift = moving ? -8 * Math.sin(Math.PI * flightTiming(passage, index)) : 0;
          setCachedStyleProperty(item, '--chapter-compact-flight-y', `${lift.toFixed(2)}px`);
        });
        if (navigation) { navigation.journey = null; navigation.items = []; }
        alignPortrait(surface);
        setData(rail, 'moving', String(moving || Boolean(surface && focus < 1)));
        if (surface && !reducedQuery.matches && !document.hidden) scheduleRender();
        return;
      }
      delete rail.dataset.caseRim;
      if (!labelSizes.length) labelSizes = itemRefs.current.map(item => {
        const label = item?.querySelector('strong');
        return { width: label?.offsetWidth || 120, height: label?.offsetHeight || 24 };
      });

      const fallback = createFallbackProjection();
      const transition = navigation
        ? { fromIndex: navigation.target, toIndex: navigation.target, mix: navigation.progress }
        : getStageTransition(scenePosition);
      setData(rail, 'motionProgress', transition.mix.toFixed(4));
      setData(rail, 'motionSource', navigation ? 'chapter' : 'scroll');
      const bounds = { left: 16, right: innerWidth - 16, top: 82, bottom: innerHeight - (landscape ? 96 : 78) };
      const markerSize = landscapeQuery.matches ? 19.2 : 24;
      const markerCenter = 6 + markerSize / 2;
      const followCaseRim = (items, stageIndex) => {
        if (stageIndex !== 2 || !surface) return items;
        const attachment = cinematicSmootherStep(clamp(surface.progress / .72));
        const upper = bounds.top + 22;
        const lower = bounds.bottom - 22;
        return items.map((item, index) => {
          const slot = (index - scrollOffset) / Math.max(1, visibleCount - 1);
          const y = lerp(item.y + 22, lerp(upper, lower, slot), attachment);
          const x = caseStudyRim(surface, y) - markerCenter;
          return { ...item, x: lerp(item.x, x, attachment), y: y - 22 };
        });
      };
      const layout = stageIndex => {
        const source = CHAPTER_RAIL_STAGES[stageIndex];
        const projection = readStageProjection(source, fallback);
        const stage = resolveStage(source, projection);
        const sizes = scrollable ? Array.from({ length: visibleCount }, () => ({ width: Math.max(...labelSizes.map(size => size.width)) })) : labelSizes;
        const fitsRow = sizes.reduce((sum, size) => sum + size.width + markerSize + 26, -6) <= bounds.right - bounds.left;
        const contactShore = stageIndex === 6 && scrollable;
        const axis = contactShore || ((stageIndex === 1 || stageIndex === 6) && fitsRow) ? 'x' : 'y';
        if (scrollable) {
          const samples = Array.from({ length: 33 }, (_, index) => {
            const point = projectStagePoint(stage, index, 33, projection);
            return { x: point.x - markerCenter, y: point.y - 22 };
          });
          let railBounds = bounds;
          if (contactShore) {
            // Keep the curved rail above the prints while the portrait plate is being replaced.
            railBounds = { ...bounds, left: 110, bottom: innerHeight * .45, right: innerWidth - 60 };
          } else if (stageIndex === 1 && axis === 'x' && innerHeight <= 500) {
            railBounds = { ...bounds, top: innerHeight - 86, bottom: innerHeight - 28, right: innerWidth - 100 };
          }
          return followCaseRim(fitScrollableRail(samples, labelSizes.map(size => ({ width: size.width + markerSize + 20, height: 44 })), visibleCount, scrollOffset, railBounds, axis), stageIndex);
        }
        const routes = new Map();
        for (let i = 0; i < visibleCount; i++) for (let j = i + 1; j < visibleCount; j++) routes.set(`${i}:${j}`, { axis, sign: -1 });
        const anchors = sizes.map((size, index) => {
          const point = projectStagePoint(stage, index, visibleCount, projection);
          return { x: point.x - markerCenter, y: point.y - 22, width: size.width + markerSize + 20, height: 44 };
        });
        if (axis === 'x') {
          const top = Math.min(...anchors.map(point => point.y));
          const bottom = Math.max(...anchors.map(point => point.y + point.height));
          const shift = Math.max(0, bounds.top - top) + Math.min(0, bounds.bottom - bottom);
          anchors.forEach(point => { point.y += shift; });
        }
        const visible = separateRailItems(anchors, bounds, 6, routes);
        return followCaseRim(visible, stageIndex);
      };
      const atStart = transition.mix === 0 && !navigation;
      const from = navigation?.items.length === itemCount ? navigation.items : layout(transition.fromIndex);
      const to = atStart || (!navigation && transition.fromIndex === transition.toIndex)
        ? from : layout(transition.toIndex);
      let buttons;
      let baseButtons;
      let flightDrift;
      if (navigation) {
        if (!navigation.journey) {
          cancelFlights();
          navigation.items = from;
          navigation.destination = to;
          navigation.journey = createRailJourney(from, to, bounds, flightTiming);
        }
        const progress = reducedQuery.matches ? 1 : clamp((transition.mix - navigation.segmentStart) / (1 - navigation.segmentStart || 1));
        const drift = to.map((item, index) => {
          const follow = cinematicSmootherStep(flightTiming(progress, index));
          return {
            x: (item.x - navigation.destination[index].x) * follow,
            y: (item.y - navigation.destination[index].y) * follow,
          };
        });
        buttons = navigation.journey(progress).map((item, index) => ({
          ...item,
          x: item.x + drift[index].x,
          y: item.y + drift[index].y,
        }));
        if (!flights.length && navigation.startedAt && !reducedQuery.matches && progress < 1) {
          // Animate the long flight on the compositor; JS only tracks the small
          // drift of the painting underneath it. A busy dissolve cannot stall it.
          const poses = railJourneyKeyframes(navigation.journey);
          flights = itemRefs.current.map((item, index) => {
            const flight = item.animate(poses[index], { duration: navigation.duration * (1 - navigation.segmentStart), fill: 'both', easing: 'linear' });
            flight.id = 'chapter-rail-flight';
            flight.startTime = navigation.startedAt + navigation.duration * navigation.segmentStart;
            return flight;
          });
        }
        if (flights.length) { baseButtons = from; flightDrift = drift; }
      } else {
        cancelFlights();
        buttons = from === to ? from
          : interpolateRailLayout(from, to, reducedQuery.matches ? Math.round(transition.mix) : transition.mix, bounds, flightTiming);
      }
      const moving = (transition.mix > 0 && transition.mix < 1) || Boolean(surface && focus < 1);
      if (rail.dataset.moving !== String(moving)) rail.dataset.moving = String(moving);
      renderedItems = buttons;
      const reveals = buttons.map((_, index) => scrollable ? getRailEdgeReveal(index - scrollOffset, visibleCount) : 1);
      if (scrollable) {
        const maskStage = navigation ? navigation.target : transition.mix < .5 ? transition.fromIndex : transition.toIndex;
        edgeMasks.update(themeRef.current, maskStage,
          readStageProjection(CHAPTER_RAIL_STAGES[maskStage], fallback), buttons, reveals);
      } else edgeMasks.reset();
      (baseButtons || buttons).forEach(({ x, y, width }, index) => {
        const item = itemRefs.current[index];
        const hidden = reveals[index] <= 0;
        setData(item, 'edgeReveal', reveals[index].toFixed(4));
        if (item.inert !== hidden) {
          item.style.visibility = hidden ? 'hidden' : '';
          item.inert = hidden;
          if (hidden) item.setAttribute('aria-hidden', 'true'); else item.removeAttribute('aria-hidden');
        }
        setCachedStyleProperty(item, '--chapter-tab-x', `${x.toFixed(2)}px`);
        setCachedStyleProperty(item, '--chapter-tab-y', `${y.toFixed(2)}px`);
        setCachedStyleProperty(item, '--chapter-drift-x', `${(flightDrift?.[index].x || 0).toFixed(2)}px`);
        setCachedStyleProperty(item, '--chapter-drift-y', `${(flightDrift?.[index].y || 0).toFixed(2)}px`);
        setCachedStyleProperty(item, '--chapter-tab-width', `${width}px`);
        setCachedStyleProperty(item, '--chapter-label-opacity', '1');
      });

      const finalPoint = renderedItems[itemCount - 1];
      if (finalPoint && collapse) {
        setCachedStyleProperty(collapse, '--chapter-collapse-x', `${(finalPoint.x + markerCenter).toFixed(2)}px`);
        setCachedStyleProperty(collapse, '--chapter-collapse-y', `${(finalPoint.y + 76).toFixed(2)}px`);
      }
      // The painted plate keeps drifting after scroll settles. Read its live
      // projection so the satellites remain attached to that moving contour.
      if (!reducedQuery.matches && !document.hidden) scheduleRender();
    };

    const scheduleRender = () => {
      if (!frame && !disposed) frame = window.requestAnimationFrame(render);
    };

    const handleResize = () => {
      if (disposed) return;
      if (navigation) {
        navigation.items = itemRefs.current.map(item => {
          const { x, y, width, height } = item.getBoundingClientRect();
          return { x, y, width, height };
        });
        navigation.segmentStart = navigation.progress;
        navigation.journey = null;
      }
      labelSizes = [];
      renderedItems = [];
      projectionNodes.clear();
      scheduleRender();
    };

    const unsubscribe = subscribeSpatialMotion((motion) => {
      scenePosition = motion.scenePosition;
      scheduleRender();
    });
    const unsubscribeCase = caseStudyLens.subscribe(scheduleRender);
    const unsubscribeNavigation = subscribeThemeContourTransition((transition) => {
      if (transition.active && transition.kind === 'chapter'
        && Number.isInteger(transition.targetChapterIndex)) {
        if (navigation?.token !== transition.token) {
          // Snapshot the visible pose before the scroll position jumps under the dissolve.
          navigation = {
            token: transition.token,
            target: transition.targetChapterIndex,
            items: renderedItems.slice(),
            progress: 0,
            segmentStart: 0,
          };
        }
        navigation.progress = transition.linearProgress;
        navigation.startedAt = transition.startedAt;
        navigation.duration = transition.duration;
      } else {
        navigation = null;
      }
      scheduleRender();
    });

    window.addEventListener('resize', handleResize, { passive: true });
    listRef.current?.addEventListener('scroll', scheduleRender, { passive: true });
    window.visualViewport?.addEventListener('resize', handleResize, { passive: true });
    compactQuery.addEventListener?.('change', handleResize);
    reducedQuery.addEventListener?.('change', handleResize);
    document.addEventListener('visibilitychange', scheduleRender);
    document.fonts.ready.then(handleResize);

    return () => {
      disposed = true;
      unsubscribe();
      unsubscribeCase();
      unsubscribeNavigation();
      edgeMasks.dispose();
      cancelFlights();
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', handleResize);
      listRef.current?.removeEventListener('scroll', scheduleRender);
      window.visualViewport?.removeEventListener('resize', handleResize);
      compactQuery.removeEventListener?.('change', handleResize);
      reducedQuery.removeEventListener?.('change', handleResize);
      document.removeEventListener('visibilitychange', scheduleRender);
      rail.classList.remove('is-orbit-ready');
    };
  }, [itemCount, itemRefs, railRef, listRef]);
}
