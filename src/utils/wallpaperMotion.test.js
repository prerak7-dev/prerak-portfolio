import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { bindWallpaperMotion, dampWallpaperMotion, tiltMotion, wallpaperReveal } from './wallpaperMotion.js';
import { getWallpaperLayers } from '../data/wallpaperLayers.js';

test('only registered compositions opt into layered parallax', () => {
  const base = 'https://example.com/portfolio/cinematic/painted-v1';
  for (const season of ['default', 'fall', 'spring', 'winter']) {
    for (const mode of ['light', 'dark']) {
      for (const scene of ['home-meridian', 'cores', 'systems', 'chronology', 'field', 'surface']) {
        const landscape = getWallpaperLayers(`${base}/${season}/${mode}/${scene}.webp?v=1`);
        const portrait = getWallpaperLayers(`${base}/${season}/${mode}/portrait/${scene}.webp`);
        assert.notDeepEqual(landscape, portrait);
        for (const asset of [...Object.values(landscape), ...Object.values(portrait)]) {
          assert(existsSync(new URL(`../../public/${asset}`, import.meta.url)), asset);
        }
      }
    }
  }
  assert.equal(getWallpaperLayers(`${base}/default/dark/avatar.webp`), null);
});

test('tilt calibrates to the first pose, wraps angles and follows screen rotation', () => {
  assert(tiltMotion(50, 22, 50, 22, 90).every(value => value === 0));
  assert(Math.abs(tiltMotion(-179, 0, 179, 0)[1] - 2 / 22) < 1e-8);
  const [x, y] = tiltMotion(22, 0, 0, 0, 90);
  assert.equal(x, 1);
  assert(Math.abs(y) < 1e-8);
  assert.equal(tiltMotion(0, 80, 0, 0)[0], 1);
});

test('response is frame-rate independent and clamps long frame gaps', () => {
  const integrate = frames => Array.from({ length: frames }).reduce(
    position => dampWallpaperMotion(position, 1, 1 / frames), 0,
  );
  assert(Math.abs(integrate(30) - integrate(120)) < 1e-8);
  assert.equal(dampWallpaperMotion(0, 1, 20), dampWallpaperMotion(0, 1, .05));
});

test('barely perceptible travel keeps the source composition dominant', () => {
  assert.equal(wallpaperReveal(0), 0);
  assert(wallpaperReveal(.85) > 0 && wallpaperReveal(.85) < .2);
  assert.equal(wallpaperReveal(5), 1);
});

test('Home returns to the exact source pose after input stops', () => {
  let now = 0;
  const window = Object.assign(new EventTarget(), {
    matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
    document: Object.assign(new EventTarget(), { documentElement: new EventTarget() }),
    performance: { now: () => now }, innerWidth: 1000, innerHeight: 1000,
  });
  const motion = bindWallpaperMotion(window);
  const move = (x, y) => window.dispatchEvent(Object.assign(new Event('pointermove'), {
    pointerType: 'mouse', clientX: x, clientY: y,
  }));
  move(950, 650);
  const sampleUntil = (time, hold = false) => {
    let frame;
    for (; now <= time; now += 16) frame = motion.sample(now, { restoreAtRest: true, hold });
    return frame;
  };
  assert(sampleUntil(900)[0] > .8);
  assert(sampleUntil(2100, true)[0] > .8, 'do not move the seal away from a held interaction');
  assert.deepEqual(sampleUntil(4000), [0, 0]);
  move(100, 300);
  assert(sampleUntil(4400)[0] < -.7, 'wake again without a discontinuity');
  motion.dispose();
});
