import assert from 'node:assert/strict';
import test from 'node:test';
import { loadWallpaperSource, preloadImageUrl, uploadPainting } from './preloadAssets.js';
import { prepareContourPaintings, registerContourPaintingPreparer } from '../state/themeContourTransitionStore.js';

function stub(t, name, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { value, configurable: true });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, name, previous);
    else delete globalThis[name];
  });
}

test('overlapping requests share one decode but a later visit can refresh discarded pixels', async t => {
  let decodes = 0;
  stub(t, 'Image', class {
    set src(url) { queueMicrotask(() => this.onload()); }
    async decode() { decodes++; }
  });
  const url = '/test/cores.webp';
  const [a, b] = await Promise.all([preloadImageUrl(url, 'low'), preloadImageUrl(url, 'high')]);
  assert.equal(a, b);
  assert.equal(decodes, 1);
  assert.equal(await preloadImageUrl(url), a);
  assert.equal(decodes, 2);
});

test('wallpaper bitmaps match WebGL orientation and retain straight alpha', async t => {
  const pixels = {};
  stub(t, 'fetch', async () => ({ ok: true, blob: async () => pixels }));
  stub(t, 'createImageBitmap', async (bytes, options) => ({ bytes, options }));
  assert.deepEqual(await loadWallpaperSource('/test/matte.webp'), {
    bytes: pixels,
    options: { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' },
  });
});

test('contour passes share a lazy cache-only bitmap and release it even on failure', async t => {
  const toImage = { src: '/test/night.webp' };
  const requests = [];
  let releases = 0;
  const bitmap = { close: () => releases++ };
  stub(t, 'fetch', async (url, options) => {
    requests.push([url, options]);
    return { ok: false };
  });
  stub(t, 'createImageBitmap', async image => {
    assert.equal(image, toImage);
    return bitmap;
  });
  await prepareContourPaintings({ toImage });
  assert.equal(requests.length, 0);
  t.after(registerContourPaintingPreparer(async (_, getBitmap) => assert.equal(await getBitmap(), bitmap)));
  t.after(registerContourPaintingPreparer(async (_, getBitmap) => {
    assert.equal(await getBitmap(), bitmap);
    assert.equal(releases, 0);
    const texture = { image: toImage };
    const renderer = { initTexture(t) {
      assert.equal(t.image, bitmap);
      throw new Error('context lost');
    } };
    try {
      uploadPainting(renderer, texture, bitmap);
    } finally {
      assert.equal(texture.image, toImage);
    }
  }));
  await assert.rejects(prepareContourPaintings({ toImage }), /context lost/);
  assert.deepEqual(requests, [[toImage.src, { cache: 'only-if-cached', mode: 'same-origin' }]]);
  assert.equal(releases, 1);
});

test('a failed bitmap decode falls back to the original image path', async t => {
  stub(t, 'fetch', async () => ({ ok: true, blob: async () => ({}) }));
  stub(t, 'createImageBitmap', async () => { throw new Error('unsupported options'); });
  stub(t, 'Image', class {
    set src(url) { this.currentSrc = url; queueMicrotask(() => this.onload()); }
  });
  const url = '/test/satellite.webp';
  assert.equal((await loadWallpaperSource(url)).currentSrc, url);
});
