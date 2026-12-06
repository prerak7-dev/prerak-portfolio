import { useLayoutEffect, useRef } from 'react';
import { usePortraitArtwork } from './usePortraitArtwork.js';
import { getSceneAspectRatio, getSceneCoverProjection } from '../data/cinematicViewport.js';
import { readSceneImageProjection } from '../utils/cinematicGeometryRenderer.js';
import { getCoresCompositionLayout } from '../utils/coresCompositionLayout.js';
import { createTracerAnimation } from '../utils/tracerAnimation.js';
import { setCachedStyleProperty } from '../utils/motionPerformance.js';
import { NAV_COMPACT_QUERY } from '../utils/homeCompositionLayout.js';
import { bindCoreOrbit } from '../utils/coreOrbitStage.js';

export function useCoresCompositionLayout(ref, isActive) {
  const portrait = usePortraitArtwork();
  const motionClock = useRef({ orbit: 0, spin: 0 });
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !isActive) return undefined;
    const labels = [...node.querySelectorAll('.core-sun')];
    const engravings = [...node.querySelectorAll('.core-sun-engraving')];
    const heading = node.querySelector('.cores-chapter-heading');
    const detail = node.querySelector('.core-detail');
    const footer = node.querySelector('footer');
    const viewport = node.closest('.archive-viewport');
    const image = document.querySelector('.cores-plate .environment-living-layer img');
    const header = document.querySelector('.archive-header');
    const rail = document.querySelector('.chapter-rail');
    const lore = document.querySelector('.spatial-lore-guide');
    let animation;
    const orbit = bindCoreOrbit(node.querySelector('.core-orbit'), viewport, () => animation?.invalidate(), motionClock.current);
    let contentTop;
    let headingHeight;
    let loreBottom;
    let loreScale;
    const readChrome = () => {
      const compact = matchMedia(NAV_COMPACT_QUERY).matches;
      const bottom = (compact ? rail : header)?.getBoundingClientRect().bottom || 80;
      contentTop = bottom + (innerHeight <= 680 ? 12 : 24);
      headingHeight = heading.offsetHeight;
      const loreBounds = lore?.getBoundingClientRect();
      loreBottom = loreBounds?.bottom || innerHeight;
      loreScale = loreBounds?.height / lore?.offsetHeight || 1;
    };
    const place = (element, area) => Object.entries(area).forEach(([key, value]) =>
      setCachedStyleProperty(element, `--core-${key}`, `${value.toFixed(2)}px`));
    const measure = frame => {
      const fallback = getSceneCoverProjection(innerWidth, innerHeight, getSceneAspectRatio(portrait));
      // The old bitmap can remain decoded while the new orientation loads.
      const registered = image?.naturalWidth && (image.naturalWidth < image.naturalHeight) === portrait;
      const projection = registered ? readSceneImageProjection(image, fallback, innerWidth) : fallback;
      const layout = getCoresCompositionLayout(projection, innerWidth, innerHeight, { portrait, contentTop, headingHeight });
      node.dataset.short = String(layout.short);
      node.dataset.portrait = String(portrait);
      layout.anchors.forEach((anchor, index) => place(labels[index], anchor));
      layout.engravings.forEach((engraving, index) => place(engravings[index], engraving));
      orbit.draw({ frame, layout, projection, width: innerWidth, height: innerHeight,
        source: registered ? image.currentSrc || image.src : null });
      place(heading, layout.heading);
      place(detail, layout.detail);
      place(footer, layout.footer);
      // Fixed-position lore lives inside a scaled guide, unlike the scene labels.
      setCachedStyleProperty(viewport, '--core-lore-bottom', `${((loreBottom - layout.anchors[2].top + 24) / loreScale).toFixed(2)}px`);
      setCachedStyleProperty(viewport, '--core-lore-height', `${(Math.max(60, layout.anchors[2].top - contentTop - 40) / loreScale).toFixed(2)}px`);
    };
    readChrome();
    measure();
    animation = createTracerAnimation(measure);
    const resize = () => { readChrome(); animation.invalidate(); };
    const observer = new ResizeObserver(resize);
    observer.observe(heading);
    if (header) observer.observe(header);
    if (rail) observer.observe(rail);
    if (lore) observer.observe(lore);
    window.addEventListener('resize', resize, { passive: true });
    image?.addEventListener('load', resize);
    return () => {
      animation.dispose(); orbit.dispose(); observer.disconnect();
      window.removeEventListener('resize', resize);
      image?.removeEventListener('load', resize);
      setCachedStyleProperty(viewport, '--core-lore-bottom', '');
      setCachedStyleProperty(viewport, '--core-lore-height', '');
    };
  }, [ref, isActive, portrait]);
}
