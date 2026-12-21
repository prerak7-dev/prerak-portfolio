// Each tile stores conservative alpha bounds for a patch of the baked
// texture. Keep one byte per extreme, not a second copy of the bitmap.
const TILE = 8;
export function indexMist({ width, height, data }) {
  const columns = Math.ceil(width / TILE);
  const rows = Math.ceil(height / TILE);
  const lo = new Uint8Array(columns * rows).fill(255);
  const hi = new Uint8Array(columns * rows);
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / TILE) * columns;
    for (let x = 0; x < width; x++) {
      const i = row + Math.floor(x / TILE);
      const alpha = data[(y * width + x) * 4 + 3];
      lo[i] = Math.min(lo[i], alpha);
      hi[i] = Math.max(hi[i], alpha);
    }
  }
  return (left, top, right, bottom) => {
    // One extra texel for interpolation. Outside the image is transparent.
    const x0 = Math.floor((left * width - 1) / TILE);
    const y0 = Math.floor((top * height - 1) / TILE);
    const x1 = Math.min(columns, Math.ceil((right * width + 1) / TILE));
    const y1 = Math.min(rows, Math.ceil((bottom * height + 1) / TILE));
    let min = left <= 1 / width || top <= 1 / height || right >= 1 - 1 / width || bottom >= 1 - 1 / height ? 0 : 255;
    let max = 0;
    for (let y = Math.max(0, y0); y < y1; y++) {
      for (let x = Math.max(0, x0); x < x1; x++) {
        const i = y * columns + x;
        min = Math.min(min, lo[i]);
        max = Math.max(max, hi[i]);
      }
    }
    return { min: min / 255, max: max / 255 };
  };
}

// feFuncA: incoming = clamp(offset - alpha * 7), outgoing = 1 - incoming.
// Leave a guard band for browser filter quantization.
export function mistCoverage({ min, max }, offset, outgoing) {
  if (offset <= 7 * min - .04 || offset === 0) return outgoing ? 'solid' : 'clear';
  if (offset >= 7 * max + 1.04 || offset === 8) return outgoing ? 'clear' : 'solid';
  return 'mixed';
}
