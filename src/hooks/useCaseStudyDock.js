import { useLayoutEffect } from 'react';
import { caseStudyLens } from '../state/caseStudyLens.js';
import { createRailJourney } from '../utils/chapterRailLayout.js';

export function caseDockPositions(open, width, height, headingBottom) {
  const portrait = width < height;
  const short = !portrait && height <= 620;
  const centers = portrait ? [.20, .43, .65] : short ? [.13, .32, .53] : [.13, .32, .52];
  const start = Math.max(headingBottom + (short ? 8 : 18), height * (portrait ? .32 : .23));
  const step = Math.min(height * (portrait ? .123 : .145), Math.max(48, (height - start - (short ? 150 : 126)) / 2));
  return open.map((item, index) => ({
    ...item,
    x: Math.max(14, Math.min(width - item.width - 14, centers[index] * width - item.width / 2)),
    y: start + step * index + (index === 1 ? Math.min(11, step * .1) : 0),
  }));
}

// Reuse the chapter rail's orbital paths, driven by the lens's already eased
// progress. There is no second timer to fall out of step on a quick reversal.
export function useCaseStudyDock(ref, buttons, active) {
  useLayoutEffect(() => {
    if (!active || !ref.current) return undefined;
    const dock = ref.current;
    const items = buttons.current.filter(Boolean);
    if (!items.length) return undefined;
    let frame = 0;
    let path;
    let open;
    const paint = now => {
      frame = 0;
      if (!path) return;
      const progress = caseStudyLens.sample(now);
      path(progress).forEach((item, index) => {
        const button = items[index];
        button.style.setProperty('--project-travel-x', `${(item.x - open[index].x).toFixed(2)}px`);
        button.style.setProperty('--project-travel-y', `${(item.y - open[index].y).toFixed(2)}px`);
        button.style.setProperty('--project-idle-scale', (1 + (1 - progress) * .13).toFixed(3));
      });
      if (caseStudyLens.isMoving(now)) frame = requestAnimationFrame(paint);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const measure = () => {
      // Transforms do not participate in offset geometry, so resizing during
      // travel does not record the translated buttons as the new dock.
      const rect = dock.getBoundingClientRect();
      open = items.map(button => {
        const parent = button.offsetParent;
        const origin = parent === dock ? rect : parent?.getBoundingClientRect() ?? rect;
        return { x: origin.left + button.offsetLeft, y: origin.top + button.offsetTop, width: button.offsetWidth, height: button.offsetHeight };
      });
      if (open.some(item => !item.width)) return;
      const headingBottom = dock.querySelector('h2').getBoundingClientRect().bottom;
      const closed = caseDockPositions(open, innerWidth, innerHeight, headingBottom);
      path = createRailJourney(closed, open, { left: 12, top: headingBottom, right: innerWidth - 12, bottom: innerHeight - 60 }, value => value);
      if (frame) cancelAnimationFrame(frame);
      paint(performance.now());
    };
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    items.forEach(item => observer.observe(item));
    const unsubscribe = caseStudyLens.subscribe(schedule);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      unsubscribe();
      observer.disconnect();
      window.removeEventListener('resize', measure);
      cancelAnimationFrame(frame);
      items.forEach(button => {
        for (const key of ['--project-travel-x', '--project-travel-y', '--project-idle-scale']) button.style.removeProperty(key);
      });
    };
  }, [active, ref, buttons]);
}
