import { retryAssetLoad } from './assetLoadRetry.js';

const pendingImageLoads = new Map();
const pendingDecodes = new WeakMap();
const pendingAssetFetches = new Map();
const decodedImageCache = new Map();
const MAX_DECODED_IMAGE_CACHE = 36;
const MAX_DECODED_IMAGE_PIXELS = 24000000;
let decodedImagePixels = 0;
const imagePixels = image => (image?.naturalWidth || 0) * (image?.naturalHeight || 0);

function retainDecodedImage(url, image) {
  decodedImagePixels -= imagePixels(decodedImageCache.get(url));
  decodedImageCache.delete(url);
  decodedImageCache.set(url, image);
  decodedImagePixels += imagePixels(image);
  while (decodedImageCache.size > MAX_DECODED_IMAGE_CACHE
    || (decodedImagePixels > MAX_DECODED_IMAGE_PIXELS && decodedImageCache.size > 1)) {
    const oldestUrl = decodedImageCache.keys().next().value;
    decodedImagePixels -= imagePixels(decodedImageCache.get(oldestUrl));
    decodedImageCache.delete(oldestUrl);
  }
}

function requestAsset(url, priority = 'auto') {
  if (pendingAssetFetches.has(url)) return pendingAssetFetches.get(url);
  const pending = retryAssetLoad(() => fetch(url, { cache: 'default', priority })
    .then((response) => ({ image: null, loaded: response.ok }))
    .catch(() => ({ image: null, loaded: false })));
  pendingAssetFetches.set(url, pending);
  pending.finally(() => pendingAssetFetches.delete(url));
  return pending;
}

function requestImage(url, priority = 'auto') {
  const cached = decodedImageCache.get(url);
  if (cached) {
    retainDecodedImage(url, cached);
    return Promise.resolve({ image: cached, loaded: true });
  }
  if (pendingImageLoads.has(url)) return pendingImageLoads.get(url);
  const pending = retryAssetLoad(() => new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = priority;
    image.onload = () => {
      retainDecodedImage(url, image);
      resolve({ image, loaded: true });
    };
    image.onerror = () => resolve({ image, loaded: false });
    image.src = url;
  }));
  pendingImageLoads.set(url, pending);
  pending.finally(() => pendingImageLoads.delete(url));
  return pending;
}

async function loadImage(url, decode, priority = 'auto') {
  if (!decode) return requestAsset(url, priority);
  const result = await requestImage(url, priority);
  if (result.loaded && result.image.decode) {
    const { image } = result;
    // Share an in-flight decode, but revalidate later cache hits: browsers
    // may discard decoded pixels under memory pressure.
    if (!pendingDecodes.has(image)) {
      pendingDecodes.set(image, image.decode()
        .catch(() => {}) // The load event still confirms availability.
        .finally(() => pendingDecodes.delete(image)));
    }
    await pendingDecodes.get(image);
  }
  return result;
}

// ImageBitmap uploads ignore WebGL's flipY flag. Apply the same orientation
// and straight-alpha rules at decode time for both plates and masks.
const uploadOptions = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };

export async function decodeUploadBitmap(url, image) {
  if (!url || typeof createImageBitmap !== 'function') return null;
  try {
    // A scene already loaded by <img> must never incur a second download.
    const response = await fetch(url, image ? { cache: 'only-if-cached', mode: 'same-origin' } : undefined);
    if (response.ok) return await createImageBitmap(await response.blob(), uploadOptions);
  } catch { /* Some browsers cannot read an image from the HTTP cache. */ }
  if (image) {
    try { return await createImageBitmap(image, uploadOptions); } catch { /* Use the original image. */ }
  }
  return null;
}

// Borrow a bitmap just for the upload. Three still needs the original image
// for context restoration after the shared bitmap has been released.
export function uploadPainting(renderer, texture, bitmap) {
  if (!bitmap) return renderer.initTexture(texture);
  const image = texture.image;
  try {
    texture.image = bitmap;
    renderer.initTexture(texture);
  } finally {
    texture.image = image;
  }
}

export async function loadWallpaperSource(url) {
  const bitmap = await decodeUploadBitmap(url);
  if (bitmap) return bitmap;
  return preloadImageUrl(url);
}

export async function preloadImageUrl(url, priority = 'auto') {
  const result = await loadImage(url, true, priority);
  return result.loaded ? result.image : null;
}

export async function preloadAssetManifest(manifest, resolveUrl, onProgress, concurrency = 6) {
  const retainedImages = new Array(manifest.length);
  let cursor = 0;
  let completed = 0;

  const worker = async () => {
    while (cursor < manifest.length) {
      const index = cursor;
      cursor += 1;
      const item = manifest[index];
      const result = await loadImage(resolveUrl(item.filename), item.decode, item.priority);
      retainedImages[index] = item.decode ? result.image : null;
      completed += 1;
      onProgress?.(completed / manifest.length, item.filename);
    }
  };

  await Promise.all(Array.from(
    { length: Math.min(concurrency, manifest.length) },
    () => worker(),
  ));

  return retainedImages;
}

export async function preloadImageUrls(urls, concurrency = 4) {
  const retainedImages = new Array(urls.length);
  let cursor = 0;

  const worker = async () => {
    while (cursor < urls.length) {
      const index = cursor;
      cursor += 1;
      const result = await loadImage(urls[index], true, 'high');
      retainedImages[index] = result.image;
    }
  };

  await Promise.all(Array.from(
    { length: Math.min(concurrency, urls.length) },
    () => worker(),
  ));

  return retainedImages;
}
