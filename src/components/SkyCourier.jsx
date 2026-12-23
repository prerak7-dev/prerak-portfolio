import { useLayoutEffect, useRef } from 'react';
import { getSeason } from '../data/themeAppearance.js';
import { getThemeContourTransition } from '../state/themeContourTransitionStore.js';
import courierArt from '../assets/contact/seasonal-courier.webp';
import { drawCourier } from '../utils/courierFlight.js';

const illustration = new Image();
illustration.src = courierArt;

// The shoulders and the talons sit at slightly different heights in each painting.
const poses = {
  default: [0, 46, 321],
  fall: [629, 45, 322],
  spring: [0, 636, 927],
  winter: [630, 636, 926],
};
function plumage(season) {
  const [x, wing, body] = poses[season];
  const sheet = document.createElement('canvas');
  sheet.width = 624;
  sheet.height = 560;
  const paint = sheet.getContext('2d');
  // Keep feather proportions unchanged. Take up the different row heights
  // in the transparent space above the wing, not by stretching its chord.
  const height = Math.min(280, body - wing);
  paint.drawImage(illustration, x, body - height, 624, height, 0, 280 - height, 624, height);
  paint.drawImage(illustration, x, body, 624, 280, 0, 280, 624, 280);
  return sheet;
}

// Reuse the painted frame. Successive bands of lake catch the inverted
// wings at slightly different offsets, with less light further down.
function reflect(lake, frame, time) {
  const { width, height } = lake.canvas;
  lake.clearRect(0, 0, width, height);
  for (let y = 0; y < height; y += 3) {
    const drift = 6 * Math.sin(y * .75 + time * 1.8) + 3 * Math.cos(y + time);
    lake.globalAlpha = (1 - y / height) * .9;
    lake.drawImage(frame, 0, 317 - y * 6, frame.width, 18, drift, y, width, 2);
  }
}

export function SkyCourier({ theme }) {
  const season = getSeason(theme);
  const ref = useRef(null);
  const reflection = useRef(null);
  const active = useRef(season);
  const redraw = useRef(null);
  useLayoutEffect(() => {
    active.current = season;
    redraw.current?.();
  }, [season]);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const lake = reflection.current.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const sheets = new Map();
    const sheet = name => {
      if (!sheets.has(name)) sheets.set(name, plumage(name));
      return sheets.get(name);
    };
    let blend, frame, previous;
    const feathers = () => {
      const change = getThemeContourTransition();
      if (!change.active || change.kind !== 'theme' || reduced.matches) return sheet(active.current);
      const from = getSeason(change.fromTheme), to = getSeason(change.toTheme);
      if (from === to || change.progress <= 0) return sheet(from);
      if (change.progress >= 1) return sheet(to);
      // Interpolate premultiplied color at the same atlas coordinates. Draw
      // the wings, body and reflection just once on the shared flight clock.
      if (!blend) {
        const buffer = document.createElement('canvas');
        buffer.width = 624;
        buffer.height = 560;
        blend = buffer.getContext('2d');
      }
      blend.globalCompositeOperation = 'copy';
      blend.globalAlpha = 1 - change.progress;
      blend.drawImage(sheet(from), 0, 0);
      blend.globalCompositeOperation = 'lighter';
      blend.globalAlpha = change.progress;
      blend.drawImage(sheet(to), 0, 0);
      return blend.canvas;
    };
    let elapsed = 0;
    const draw = now => {
      if (previous !== undefined) elapsed += Math.min(now - previous, 64) / 1000;
      previous = now;
      drawCourier(ctx, feathers(), reduced.matches ? 0 : elapsed);
      if (lake) reflect(lake, canvas, reduced.matches ? 0 : elapsed);
      if (!reduced.matches) frame = requestAnimationFrame(draw);
    };
    const refresh = () => {
      cancelAnimationFrame(frame);
      previous = undefined;
      if (illustration.naturalWidth && !document.hidden) {
        draw(performance.now());
      }
    };
    illustration.addEventListener('load', refresh);
    document.addEventListener('visibilitychange', refresh);
    reduced.addEventListener('change', refresh);
    refresh();
    redraw.current = () => { if (reduced.matches) refresh(); };
    return () => {
      cancelAnimationFrame(frame);
      redraw.current = null;
      illustration.removeEventListener('load', refresh);
      reduced.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return <span className="courier-flight">
    <canvas className="courier-glide" ref={ref} width="392" height="448" />
    <canvas className="courier-reflection" ref={reflection} width="196" height="51" />
  </span>;
}
