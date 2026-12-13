const clamp = value => Math.max(-1, Math.min(1, value));
const angleDelta = (value, origin) => ((value - origin + 540) % 360) - 180;
const WALLPAPER_REST_MS = 1500;

export function tiltMotion(beta, gamma, originBeta, originGamma, angle = 0) {
  const x = angleDelta(gamma, originGamma);
  const y = angleDelta(beta, originBeta);
  const radians = angle * Math.PI / 180;
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return [clamp((x * c + y * s) / 22), clamp((y * c - x * s) / 22)];
}

export function dampWallpaperMotion(current, target, delta) {
  const next = current + (target - current) * -Math.expm1(-Math.min(.05, Math.max(0, delta)) / .15);
  return Math.abs(next - target) < .0002 ? target : next;
}

export function bindWallpaperMotion(window) {
  const touch = window.matchMedia('(pointer: coarse)');
  const target = [0, 0];
  const current = [0, 0];
  let origin;
  let lastTime;
  let lastInput = -Infinity;
  let tiltX = 0, tiltY = 0;
  const reset = () => {
    origin = undefined;
    tiltX = tiltY = 0;
    target[0] = target[1] = 0;
    lastInput = -Infinity;
  };
  const aim = (x, y) => {
    target[0] = x;
    target[1] = y;
    lastInput = window.performance.now();
  };
  const leave = event => { if (!touch.matches && event.pointerType === 'mouse') reset(); };
  const pointer = event => {
    if (touch.matches || event.pointerType !== 'mouse') return;
    aim(clamp(2 * event.clientX / Math.max(1, window.innerWidth) - 1),
      clamp(2 * event.clientY / Math.max(1, window.innerHeight) - 1));
  };
  const tilt = ({ beta, gamma }) => {
    if (!touch.matches || !Number.isFinite(beta) || !Number.isFinite(gamma) || window.document.hidden) return;
    const angle = window.screen.orientation?.angle ?? window.orientation ?? 0;
    if (origin?.angle !== angle) {
      reset();
      origin = { beta, gamma, angle };
    }
    const [x, y] = tiltMotion(beta, gamma, origin.beta, origin.gamma, angle);
    // Ignore sensor chatter when a device is held still.
    if (Math.hypot(x - tiltX, y - tiltY) < .026) return;
    tiltX = x; tiltY = y;
    aim(x, y);
  };
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const listen = (window.DeviceOrientationEvent && !motionPreference.matches);
  const syncTilt = () => {
    reset();
    window.removeEventListener('deviceorientation', tilt);
    if (!motionPreference.matches && touch.matches) window.addEventListener('deviceorientation', tilt, { passive: true });
  };
  if (listen) syncTilt();
  touch.addEventListener('change', syncTilt);
  motionPreference.addEventListener('change', syncTilt);
  window.addEventListener('pointermove', pointer, { passive: true });
  window.addEventListener('blur', reset);
  window.document.documentElement.addEventListener('pointerleave', leave);
  window.document.addEventListener('visibilitychange', reset);
  return {
    sample(now, { restoreAtRest = false, hold = false } = {}) {
      const delta = lastTime === undefined ? 0 : (now - lastTime) / 1000;
      lastTime = now;
      if (restoreAtRest && now - lastInput >= WALLPAPER_REST_MS) {
        if (hold) return current;
        target[0] = target[1] = 0;
      }
      for (let axis = 0; axis < 2; axis++) {
        current[axis] = dampWallpaperMotion(current[axis], target[axis], delta);
      }
      return current;
    },
    dispose() {
      motionPreference.removeEventListener('change', syncTilt);
      touch.removeEventListener('change', syncTilt);
      window.removeEventListener('deviceorientation', tilt);
      window.removeEventListener('pointermove', pointer);
      window.removeEventListener('blur', reset);
      window.document.documentElement.removeEventListener('pointerleave', leave);
      window.document.removeEventListener('visibilitychange', reset);
    },
  };
}
// CSS-pixel travel for the gate plane, shared by the shader and hit targets.
export const GATE_WALLPAPER_DEPTH = .46;
export const HOME_TRAVELLER_DEPTH = .74;
export const WALLPAPER_ORBIT_DEPTH = -.19;
export const WALLPAPER_REVEAL_START = .12;
export const WALLPAPER_REVEAL_END = 4.7;

export function wallpaperReveal(distance) {
  const t = Math.min(1, Math.max(0, (distance - WALLPAPER_REVEAL_START) / (WALLPAPER_REVEAL_END - WALLPAPER_REVEAL_START)));
  return t * t * (3 - 2 * t);
}
