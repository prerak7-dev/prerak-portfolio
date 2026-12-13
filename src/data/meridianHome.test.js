import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { caseStudyFaceAsset } from './caseStudyArt.js';
import { meridianEclipseSkyWeight } from './meridianHome.js';
import { SEASONS } from './themeAppearance.js';
import { getWallpaperLayers, WALLPAPER_RUNTIME_ASSETS } from './wallpaperLayers.js';

test('each light Home uses paper matched to its layout without changing project satellites', async () => {
  const assets = new Set();
  for (const season of SEASONS) {
    const scene = (appearance, path) => getWallpaperLayers(`/cinematic/painted-v1/${season}/${appearance}/${path}.webp`);
    const day = scene('light', 'home-meridian').eclipse;
    const portrait = scene('light', 'portrait/home-meridian').eclipse;
    assert.equal(scene('dark', 'home-meridian').eclipse, caseStudyFaceAsset(season));
    assert.equal(scene('light', 'systems').face, caseStudyFaceAsset(`${season}-light`));
    assert.notEqual(scene('light', 'systems').face, day);
    for (const asset of [day, portrait]) {
      assets.add(asset);
      assert(WALLPAPER_RUNTIME_ASSETS.includes(asset));
      await access(new URL(`../../public/${asset}`, import.meta.url));
    }
  }
  assert.equal(assets.size, SEASONS.length * 2);
});

test('extra night satellite presence preserves fully clear sky and hard foreground occlusion', () => {
  assert.equal(meridianEclipseSkyWeight(0, false), 1);
  assert.equal(meridianEclipseSkyWeight(1, false), 0);
  let previous = 1;
  for (let i = 1; i < 100; i++) {
    const terrain = i / 100;
    const night = meridianEclipseSkyWeight(terrain, false);
    assert.equal(meridianEclipseSkyWeight(terrain, true), 1 - terrain);
    assert(night > 1 - terrain && night < previous);
    previous = night;
  }
  assert(meridianEclipseSkyWeight(.96, false) < .045, 'Solid peaks should not turn transparent');
});
