import { getWallpaperLayers } from '../data/wallpaperLayers.js';
import { coreMoonPose, coreMoonSize, coreMoonTurn, createCoreOrbit } from './coreOrbit.js';
import { getCoreSunDisplacement, loadCoreSunMatte, sunMatteAlpha } from './coreOrbitMatte.js';
import { setCachedStyleProperty } from './motionPerformance.js';

const px = value => `${value.toFixed(2)}px`;
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const set = (node, key, value) => setCachedStyleProperty(node, `--orbit-${key}`, value);
const flag = (node, key, value) => {
  const next = String(value);
  if (node.dataset[key] !== next) node.dataset[key] = next;
};

export function bindCoreOrbit(stage, viewport, invalidate, clock) {
  const moons = [...stage.querySelectorAll('.core-satellite')].map(item => ({
    item, button: item.querySelector('button'), love: item.dataset.love === 'true',
  }));
  const events = new AbortController();
  let hovered, selected, focused, matte, mattePath, geometry, rail, painting, disposed = false, speed = 1;
  const listen = (element, type, handler) => element.addEventListener(type, handler, { signal: events.signal });
  const moonFor = node => moons.find(moon => moon.button.contains(node));
  const pause = () => {
    stage.dataset.paused = String(Boolean(hovered || selected || focused));
    for (const moon of moons) moon.button.setAttribute('aria-pressed', String(moon === selected));
    invalidate();
  };
  const visibleAt = (moon, event) => moon.reveal > .18 ||
    Boolean(matte && painting && sunMatteAlpha(matte, painting, event.clientX, event.clientY) > 45);
  for (const moon of moons) {
    const hover = event => {
      if (event.pointerType === 'touch') return;
      if (hovered !== moon && visibleAt(moon, event)) { hovered = moon; pause(); }
      else if (hovered === moon && !visibleAt(moon, event)) {
        hovered = null;
        if (selected === moon) selected = null;
        pause();
      }
    };
    listen(moon.button, 'pointerenter', hover);
    listen(moon.button, 'pointermove', hover);
    listen(moon.button, 'pointerleave', event => {
      if (event.pointerType === 'touch') return;
      if (hovered === moon) hovered = null;
      if (selected === moon) selected = null;
      pause();
    });
    listen(moon.button, 'click', event => {
      if (!event.detail || visibleAt(moon, event)) { selected = moon; pause(); }
    });
    listen(moon.button, 'focus', () => {
      if (moon.button.matches(':focus-visible')) { focused = moon; pause(); }
    });
    listen(moon.button, 'blur', () => {
      if (focused === moon) { focused = null; pause(); }
    });
  }
  listen(document, 'pointerdown', event => {
    if (!moonFor(event.target) && (selected || hovered || focused)) {
      selected = hovered = focused = null;
      pause();
    }
  });
  listen(document, 'keydown', event => {
    if (event.key !== 'Escape' || !(selected || hovered || focused)) return;
    selected = hovered = focused = null;
    pause();
  });
  pause();

  const requestMatte = source => {
    const path = getWallpaperLayers(source)?.sceneMatte;
    if (!path || path === mattePath) return;
    mattePath = path;
    loadCoreSunMatte(`${import.meta.env.BASE_URL}${path}`).then(result => {
      if (disposed || mattePath !== path || !result) return;
      matte = result;
      set(stage, 'matte', `url("${result.src}")`);
      stage.dataset.paintMask = 'ready';
      invalidate();
    }).catch(() => { /* Keep the previous registered matte if decoding fails. */ });
  };

  return {
    draw({ frame, projection, layout, source, width, height }) {
      requestMatte(source);
      const { left, top } = projection;
      if (!geometry || width !== geometry.width || height !== geometry.height) {
        // Keep a stable length table during parallax; project it with the
        // painting each frame instead of rebuilding at pixel thresholds.
        geometry = { width, height, projection };
        rail = createCoreOrbit(layout.suns, width, height, layout);
      }
      const drift = getCoreSunDisplacement(viewport);
      painting = { ...projection, left: left + (drift?.x ?? 0), top: top + (drift?.y ?? 0) };
      set(stage, 'mask-width', px(projection.width));
      set(stage, 'mask-height', px(projection.height));
      const { short, portrait } = layout;
      const delta = frame?.delta ?? 0;
      clock.spin += delta;
      if (hovered || selected || focused) speed = 0;
      else {
        speed += (1 - speed) * -Math.expm1(-delta / .29);
        clock.orbit += delta * speed;
      }
      const reducedMotion = frame?.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
      const base = geometry.projection;
      moons.forEach((moon, index) => {
        const { item, button, love } = moon;
        const pose = coreMoonPose(rail, index, clock.orbit, reducedMotion, layout);
        const size = coreMoonSize(love, layout);
        const boxWidth = portrait ? 92 : short ? 88 : 132;
        const captionHeight = short && !portrait ? 30 : 38;
        const captionGap = portrait && width <= 430 && index % 2 === 1 ? (width <= 360 ? 40 : 31) : 0;
        const captionBelow = portrait || !short || love;
        const x = clamp(left + (pose.x - base.left) * projection.width / base.width + (drift?.x ?? 0) * .45,
          size / 2 + 5, width - size / 2 - 5);
        const y = top + (pose.y - base.top) * projection.height / base.height + (drift?.y ?? 0) * .45;
        const itemLeft = clamp(x - boxWidth / 2, 4, width - boxWidth - 4);
        const itemTop = y - size / 2 - (captionBelow ? 0 : captionHeight);
        const localX = x - itemLeft;
        moon.reveal = pose.reveal;
        const masked = pose.reveal < 1;
        const covered = pose.reveal < .08 && matte && [-1, 0, 1].every(sign =>
          sunMatteAlpha(matte, painting, x + sign * size * .29, y) < 22);
        flag(item, 'rear', masked);
        flag(item, 'captionBelow', captionBelow);
        flag(item, 'occluded', Boolean(covered));
        const tabIndex = covered ? -1 : 0;
        if (button.tabIndex !== tabIndex) button.tabIndex = tabIndex;
        set(item, 'x', px(itemLeft));
        set(item, 'y', px(itemTop));
        set(item, 'width', px(boxWidth));
        set(item, 'height', px(size + captionHeight + captionGap));
        set(item, 'disc-x', px(localX));
        set(item, 'size', px(size));
        set(item, 'caption-height', px(captionHeight));
        set(item, 'scale', pose.scale.toFixed(3));
        set(item, 'turn', `${coreMoonTurn(index, clock.spin, reducedMotion).toFixed(2)}deg`);
        if (masked) {
          set(item, 'reveal', pose.reveal.toFixed(3));
          set(item, 'mask-x', px(painting.left - itemLeft));
          set(item, 'mask-y', px(painting.top - itemTop));
        }
      });
      flag(stage, 'orbitReady', true);
    },
    dispose() {
      disposed = true;
      events.abort();
      delete stage.dataset.paused;
      delete stage.dataset.paintMask;
    },
  };
}
