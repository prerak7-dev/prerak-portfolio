import { preloadImageUrl } from './preloadAssets.js';

const displacements = new WeakMap();
const cachedMattes = new WeakMap();

export function setCoreSunDisplacement(viewport, x, y) {
  if (!viewport) return;
  if (!x && !y) { displacements.delete(viewport); return; }
  const offset = displacements.get(viewport) || { x: 0, y: 0 };
  offset.x = x;
  offset.y = y;
  displacements.set(viewport, offset);
}

export const getCoreSunDisplacement = viewport => displacements.get(viewport);

export async function loadCoreSunMatte(url) {
  const image = await preloadImageUrl(url);
  if (!image?.naturalWidth) return null;
  if (cachedMattes.has(image)) return cachedMattes.get(image);
  const pending = new Promise(resolve => {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = canvas.width = Math.round(image.naturalWidth * scale);
    const height = canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) { resolve(null); return; }
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    const alpha = new Uint8Array(width * height);
    for (let i = 0; i < alpha.length; i++) {
      // The red channel is the Cores wallpaper's registered solar plane.
      alpha[i] = pixels.data[i * 4 + 3] = 255 - pixels.data[i * 4];
    }
    context.putImageData(pixels, 0, 0);
    // Keep ownership simple: no persistent object URLs after the chapter unloads.
    resolve({ src: canvas.toDataURL(), alpha, width, height });
  });
  cachedMattes.set(image, pending);
  return pending;
}

export function sunMatteAlpha(matte, projection, x, y) {
  const u = Math.floor((x - projection.left) / projection.width * matte.width);
  const v = Math.floor((y - projection.top) / projection.height * matte.height);
  return u < 0 || v < 0 || u >= matte.width || v >= matte.height ? 255 : matte.alpha[v * matte.width + u];
}
