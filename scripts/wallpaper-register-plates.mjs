const linear = Float64Array.from({ length: 256 }, (_, value) => {
  const s = value / 255;
  return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
});
const srgb = value => Math.round(255 * (value <= .0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - .055));

// Register the revealed paper to the painting before it ever moves. For a
// given coverage A, P = B(1 - A) + FA. Constrain B so F fits the paint gamut
// without runtime clipping, lifting, or exposure adjustments at a silhouette.
export function registeredPaper(paint, revealed, coverage) {
  const clear = 1 - coverage;
  if (clear === 0) return Math.max(0, Math.min(1, revealed));
  return Math.max(0, (paint - coverage) / clear, Math.min(1, revealed, paint / clear));
}

export function registerWallpaperPlates({ paint, rear, scene, shore, sky, tone, delta = false }) {
  const backing = Buffer.alloc(rear.length);
  const skyBacking = sky ? Buffer.alloc(sky.length) : null;
  for (let p = 0; p < paint.length / 3; p++) {
    const rgb = p * 3, rgba = p * 4;
    const tint = 1 - Math.min(1, (255 - scene[rgba + 3]) * 2 / 255);
    const clear = (1 - scene[rgba] / 255) * (1 - scene[rgba + 1] / 255)
      * (1 - (delta ? scene[rgba + 2] / 255 : 0))
      * (1 - shore[rgb] / 255) * (1 - shore[rgb + 1] / 255) * (1 - shore[rgb + 2] / 255);
    // Store combined coverage in the opaque half of the alpha channel. This
    // keeps even unoccluded colors from being lost to image premultiplication.
    backing[rgba + 3] = Math.round(128 + (1 - clear) * 127);
    const coverage = (backing[rgba + 3] - 128) / 127;
    const terrain = scene[rgba + 2] / 255;
    const restored = Math.max(0, (rear[rgba + 3] - 128) / 127);
    for (let c = 0; c < 3; c++) {
      const lift = tone ? (tone[rgb + c] - 128) / 510 * tint * restored : 0;
      const color = registeredPaper(linear[paint[rgb + c]], linear[rear[rgba + c]] + lift, coverage);
      const difference = color - linear[paint[rgb + c]];
      // A signed square-root encoding retains fine steps in dark ink, and
      // compresses unmodified paper to a single neutral value.
      backing[rgba + c] = delta ? Math.round(128 + Math.sign(difference) * Math.sqrt(Math.abs(difference)) * 127) : srgb(color);
      if (skyBacking) {
        skyBacking[rgb + c] = srgb(registeredPaper(linear[backing[rgba + c]], linear[sky[rgb + c]], terrain));
      }
    }
  }
  return { backing, skyBacking };
}
