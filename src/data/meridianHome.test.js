import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { caseStudyFaceAsset } from './caseStudyArt.js';
import { meridianEclipseSkyWeight } from './meridianHome.js';
import { SEASONS } from './themeAppearance.js';
import { getWallpaperLayers, WALLPAPER_RUNTIME_ASSETS } from './wallpaperLayers.js';

test('Home globe atlases are separate from project satellites and register to the light sky in both layouts', async () => {
  const assets = new Set();
  for (const season of SEASONS) {
    const scene = (appearance, path) => getWallpaperLayers(`/cinematic/painted-v1/${season}/${appearance}/${path}.webp`);
    const day = scene('light', 'home-meridian').eclipse;
    const portrait = scene('light', 'portrait/home-meridian').eclipse;
    const night = scene('dark', 'home-meridian').eclipse;
    assert.equal(scene('dark', 'portrait/home-meridian').eclipse, night);
    assert.equal(scene('dark', 'systems').face, caseStudyFaceAsset(season));
    assert.notEqual(night, caseStudyFaceAsset(season));
    assert.equal(scene('light', 'systems').face, caseStudyFaceAsset(`${season}-light`));
    assert.notEqual(scene('light', 'systems').face, day);
    for (const asset of [day, portrait, night]) {
      assets.add(asset);
      assert(WALLPAPER_RUNTIME_ASSETS.includes(asset));
      await access(new URL(`../../public/${asset}`, import.meta.url));
    }
  }
  assert.equal(assets.size, SEASONS.length * 3);
});

test('night globe replaces thin haze completely and remains behind solid foreground', () => {
  assert.equal(meridianEclipseSkyWeight(0, false), 1);
  assert.equal(meridianEclipseSkyWeight(1, false), 0);
  let previous = 1;
  for (let i = 1; i < 100; i++) {
    const terrain = i / 100;
    const night = meridianEclipseSkyWeight(terrain, false);
    assert.equal(meridianEclipseSkyWeight(terrain, true), 1 - terrain);
    assert(night <= previous);
    if (terrain <= .47) assert.equal(night, 1);
    previous = night;
  }
  assert.equal(meridianEclipseSkyWeight(.965, false), 0, 'Solid peaks should not turn transparent');
});
