import { useLayoutEffect, useState } from 'react';
import { getSceneCoverProjection, getSceneAspectRatio } from '../data/cinematicViewport.js';
import { readSceneImageProjection } from '../utils/cinematicGeometryRenderer.js';
import { getHomeCompositionLayout, HOME_COMPACT_QUERY } from '../utils/homeCompositionLayout.js';
import { setCachedStyleProperty } from '../utils/motionPerformance.js';

export function useHomeCompositionLayout(ref) {
  const [compact, setCompact] = useState(() => window.matchMedia(HOME_COMPACT_QUERY).matches);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    let frame = 0;
    let disposed = false;
    const measure = () => {
      frame = 0;
      const width = window.innerWidth;
      const height = window.innerHeight;
      const image = document.querySelector('.gateway-sequence-preloads img');
      const header = document.querySelector('.archive-header');
      const aspect = getSceneAspectRatio();
      const fallback = getSceneCoverProjection(width, height, aspect);
      const registered = image?.naturalWidth && (image.naturalWidth < image.naturalHeight) === (aspect < 1);
      const projection = registered ? readSceneImageProjection(image, fallback, width) : fallback;
      const layout = getHomeCompositionLayout(projection, width, height, header?.getBoundingClientRect().bottom ?? 80, window.matchMedia(HOME_COMPACT_QUERY).matches);
      for (const area of ['sky', 'water', 'gate', 'thought', 'index']) {
        for (const [key, value] of Object.entries(layout[area])) {
          setCachedStyleProperty(node, `--home-${area}-${key}`, `${value.toFixed(2)}px`);
          if (area === 'sky') setCachedStyleProperty(node.closest('.archive-viewport'), `--home-${area}-${key}`, `${value.toFixed(2)}px`);
        }
      }
      setCachedStyleProperty(node, '--home-motto-width', `${layout.mottoWidth}px`);
      setCachedStyleProperty(node, '--home-role-size', `${layout.roleSize}px`);
      node.dataset.tight = String(layout.tight);
      setCompact(current => current === layout.compact ? current : layout.compact);
    };
    const schedule = () => { if (!disposed && !frame) frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    observer.observe(document.documentElement);
    const header = document.querySelector('.archive-header');
    if (header) observer.observe(header);
    document.fonts.ready.then(schedule);
    window.addEventListener('resize', schedule, { passive: true });
    const imageLoaded = event => { if (event.target.matches?.('.gateway-sequence-preloads img:first-child')) schedule(); };
    window.addEventListener('load', imageLoaded, true);
    measure();
    return () => { disposed = true; observer.disconnect(); window.removeEventListener('resize', schedule); window.removeEventListener('load', imageLoaded, true); cancelAnimationFrame(frame); };
  }, [ref]);
  return compact;
}
