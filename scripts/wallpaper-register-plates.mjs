export const paperLinear = Float64Array.from({ length: 256 }, (_, value) => {
  const s = value / 255;
  return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
});
export const paperSrgb = value => Math.round(255 * (value <= .0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - .055));

export function minimumPaperCoverage(paint, revealed) {
  if (paint === revealed) return 0;
  return paint > revealed ? (paint - revealed) / (1 - revealed) : (revealed - paint) / revealed;
}

// Register the revealed paper to the painting before it ever moves. For a
// given coverage A, P = B(1 - A) + FA. Constrain B so F fits the paint gamut
// without runtime clipping, lifting, or exposure adjustments at a silhouette.
export function registeredPaper(paint, revealed, coverage) {
  const clear = 1 - coverage;
  if (clear === 0) return Math.max(0, Math.min(1, revealed));
  return Math.max(0, (paint - coverage) / clear, Math.min(1, revealed, paint / clear));
}

export function registerWallpaperPlates({ paint, rear, scene, shore, sky, tone, terrainSupport, delta = false }) {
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
    const restored = Math.max(0, (rear[rgba + 3] - 128) / 127);
    for (let c = 0; c < 3; c++) {
      const lift = tone ? (tone[rgb + c] - 128) / 510 * tint * restored : 0;
      const color = registeredPaper(paperLinear[paint[rgb + c]], paperLinear[rear[rgba + c]] + lift, coverage);
      const difference = color - paperLinear[paint[rgb + c]];
      // A signed square-root encoding retains fine steps in dark ink, and
      // compresses unmodified paper to a single neutral value.
      backing[rgba + c] = delta ? Math.round(128 + Math.sign(difference) * Math.sqrt(Math.abs(difference)) * 127) : paperSrgb(color);
    }
    if (skyBacking) {
      let terrain = scene[rgba + 2] / 255;
      if (terrainSupport?.[p] && terrain < 1) {
        let required = terrain;
        for (let c = 0; c < 3; c++) {
          required = Math.max(required, minimumPaperCoverage(paperLinear[backing[rgba + c]], paperLinear[sky[rgb + c]]));
        }
        // Give the mountain enough pigment coverage to actually reveal the
        // authored sky, instead of leaving some of its crest in the rear.
        scene[rgba + 2] = Math.ceil(255 * terrain + terrainSupport[p] * (required - terrain));
        terrain = scene[rgba + 2] / 255;
      }
      for (let c = 0; c < 3; c++) {
        skyBacking[rgb + c] = paperSrgb(registeredPaper(paperLinear[backing[rgba + c]], paperLinear[sky[rgb + c]], terrain));
      }
    }
  }
  return { backing, skyBacking };
}
