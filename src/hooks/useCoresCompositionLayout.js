import { useLayoutEffect, useRef } from 'react';
import { usePortraitArtwork } from './usePortraitArtwork.js';
import { getSceneAspectRatio, getSceneCoverProjection } from '../data/cinematicViewport.js';
import { readSceneImageProjection } from '../utils/cinematicGeometryRenderer.js';
import { getCoresCompositionLayout } from '../utils/coresCompositionLayout.js';
import { createTracerAnimation } from '../utils/tracerAnimation.js';
import { setCachedStyleProperty } from '../utils/motionPerformance.js';
import { NAV_COMPACT_QUERY } from '../utils/homeCompositionLayout.js';
import { coreSatellitePose } from '../utils/coreSatelliteMotion.js';

export function useCoresCompositionLayout(ref, isActive) {
  const portrait = usePortraitArtwork();
  const motionClock = useRef(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !isActive) return undefined;
    const labels = [...node.querySelectorAll('.core-sun')];
    const engravings = [...node.querySelectorAll('.core-sun-engraving')];
    const atlas = node.querySelector('.core-atlas');
    const satellites = [...atlas.querySelectorAll('.core-satellite')];
    const heading = node.querySelector('.cores-chapter-heading');
    const headingLine = heading.querySelector('.cores-heading-line');
    const title = headingLine.querySelector('h2');
    const subtitles = [...heading.querySelectorAll('.cores-chapter-subtitle')];
    const sunNames = labels.map(label => label.querySelector('.core-sun-name'));
    const detail = node.querySelector('.core-detail');
    const footer = node.querySelector('footer');
    const viewport = node.closest('.archive-viewport');
    const image = document.querySelector('.cores-plate .environment-living-layer img');
    const header = document.querySelector('.archive-header');
    const rail = document.querySelector('.chapter-rail');
    const lore = document.querySelector('.spatial-lore-guide');
    const desktop = matchMedia('(min-width: 1024px) and (min-height: 551px) and (pointer: fine)');
    let layout;
    let needsLayout = true;
    let wasMoving = false;
    let contentTop;
    let headingHeight;
    let introMetrics;
    let loreBottom;
    let loreScale;
    const readChrome = () => {
      const compact = matchMedia(NAV_COMPACT_QUERY).matches;
      const bottom = (compact ? rail : header)?.getBoundingClientRect().bottom || 80;
      contentTop = bottom + (innerHeight <= 680 ? 12 : 24);
      headingHeight = heading.offsetHeight;
      const subtitle = subtitles.find(element => element.offsetHeight);
      const range = document.createRange();
      if (subtitle) range.selectNodeContents(subtitle);
      const subtitleTop = subtitle?.getBoundingClientRect().top ?? 0;
      const headingLeft = heading.getBoundingClientRect().left;
      introMetrics = {
        titleBottom: title.offsetTop + title.offsetHeight,
        rowHeight: headingLine.offsetHeight,
        subtitleHeight: subtitle?.offsetHeight ?? 0,
        lines: Array.from(range.getClientRects(), rect => ({
          left: rect.left - headingLeft, right: rect.right - headingLeft, bottom: rect.bottom - subtitleTop,
        })),
        names: sunNames.map(name => ({ width: name.offsetWidth, height: name.offsetHeight })),
      };
      const loreBounds = lore?.getBoundingClientRect();
      loreBottom = loreBounds?.bottom || innerHeight;
      loreScale = loreBounds?.height / lore?.offsetHeight || 1;
    };
    const place = (element, area) => Object.entries(area).forEach(([key, value]) =>
      setCachedStyleProperty(element, `--core-${key}`, `${value.toFixed(2)}px`));
    const position = () => {
      const fallback = getSceneCoverProjection(innerWidth, innerHeight, getSceneAspectRatio(portrait));
      // The old bitmap can remain decoded while the new orientation loads.
      const registered = image?.naturalWidth && (image.naturalWidth < image.naturalHeight) === portrait;
      const projection = registered ? readSceneImageProjection(image, fallback, innerWidth) : fallback;
      layout = getCoresCompositionLayout(projection, innerWidth, innerHeight, {
        portrait, contentTop, headingHeight, introMetrics, atlasProjection: fallback,
        desktop: desktop.matches && !portrait,
      });
      if (node.dataset.short !== String(layout.short)) node.dataset.short = String(layout.short);
      if (node.dataset.portrait !== String(portrait)) node.dataset.portrait = String(portrait);
      layout.anchors.forEach((anchor, index) => place(labels[index], { ...anchor, ...layout.sunFaces[index] }));
      layout.engravings.forEach((engraving, index) => place(engravings[index], engraving));
      layout.satellites.forEach((anchor, index) => place(satellites[index], anchor));
      place(heading, layout.heading);
      place(detail, layout.detail);
      place(footer, layout.footer);
      // Fixed-position lore lives inside a scaled guide, unlike the scene labels.
      setCachedStyleProperty(viewport, '--core-lore-bottom', `${((loreBottom - layout.anchors[2].top + 24) / loreScale).toFixed(2)}px`);
      setCachedStyleProperty(viewport, '--core-lore-height', `${(Math.max(60, layout.anchors[2].top - contentTop - 40) / loreScale).toFixed(2)}px`);
    };
    const measure = frame => {
      const moving = !viewport.classList.contains('chapter-settled');
      if (needsLayout || moving || wasMoving) {
        if (needsLayout || (wasMoving && !moving)) readChrome();
        position();
        needsLayout = false;
      }
      wasMoving = moving;
      motionClock.current += frame?.delta ?? 0;
      const motion = { short: layout.short, portrait,
        reducedMotion: frame?.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches };
      satellites.forEach((moon, index) => {
        const { x, y, turn } = coreSatellitePose(index, motionClock.current, motion);
        setCachedStyleProperty(moon, '--moon-bob-x', `${x.toFixed(2)}px`);
        setCachedStyleProperty(moon, '--moon-bob-y', `${y.toFixed(2)}px`);
        setCachedStyleProperty(moon, '--moon-turn', `${turn.toFixed(2)}deg`);
      });
      if (!atlas.hasAttribute('data-atlas-ready')) atlas.setAttribute('data-atlas-ready', '');
    };
    measure();
    const animation = createTracerAnimation(measure);
    const resize = () => { needsLayout = true; animation.invalidate(); };
    const observer = new ResizeObserver(resize);
    observer.observe(heading);
    if (header) observer.observe(header);
    if (rail) observer.observe(rail);
    if (lore) observer.observe(lore);
    window.addEventListener('resize', resize, { passive: true });
    image?.addEventListener('load', resize);
    return () => {
      animation.dispose(); observer.disconnect();
      window.removeEventListener('resize', resize);
      image?.removeEventListener('load', resize);
      setCachedStyleProperty(viewport, '--core-lore-bottom', '');
      setCachedStyleProperty(viewport, '--core-lore-height', '');
    };
  }, [ref, isActive, portrait]);
}
