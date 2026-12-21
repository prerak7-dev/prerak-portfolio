import { useLayoutEffect, useRef } from 'react';
import courierArt from '../assets/contact/courier.webp';
import { drawCourier } from '../utils/courierFlight.js';

const illustration = new Image();
illustration.src = courierArt;

export function SkyCourier() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame, previous;
    let elapsed = 0;
    const draw = now => {
      if (previous !== undefined) elapsed += Math.min(now - previous, 64) / 1000;
      previous = now;
      drawCourier(ctx, illustration, reduced.matches ? 0 : elapsed);
      if (!reduced.matches) frame = requestAnimationFrame(draw);
    };
    const refresh = () => {
      cancelAnimationFrame(frame);
      previous = undefined;
      if (illustration.naturalWidth && !document.hidden) draw(performance.now());
    };
    illustration.addEventListener('load', refresh);
    document.addEventListener('visibilitychange', refresh);
    reduced.addEventListener('change', refresh);
    refresh();
    return () => {
      cancelAnimationFrame(frame);
      illustration.removeEventListener('load', refresh);
      reduced.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return <span className="courier-flight">
    <canvas className="courier-glide" ref={ref} width="392" height="448" />
  </span>;
}
