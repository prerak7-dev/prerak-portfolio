const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function registerFieldHorizon(paint, seed, width, height) {
  const radius = Math.max(5, Math.round(height * .012));
  const stride = radius * 2 + 1;
  const guide = new Int32Array(width);
  const backtrack = new Int8Array(width * stride);
  let last = new Float32Array(stride);
  let next = new Float32Array(stride);
  const scale = Math.max(1, Math.round(height / 720));
  for (let x = 0; x < width; x++) {
    let y = Math.floor(height * .35);
    while (y < height - 1 && seed[y * width + x] < 128) y++;
    guide[x] = y;
    for (let col = 0; col < stride; col++) {
      const offset = col - radius;
      const at = clamp(y + offset, 6 * scale, height - 6 * scale - 1);
      let contrast = 0, crest = 0;
      for (let c = 0; c < 3; c++) {
        const i = (at * width + x) * 3 + c;
        const step = width * 3 * scale;
        contrast += Math.abs(paint[i - 2 * step] + paint[i - 4 * step]
          - paint[i + 2 * step] - paint[i + 4 * step]);
        crest += Math.abs(paint[i - step] - paint[i]);
      }
      // Track a continuous painted crest, with the traced silhouette as a
      // prior when clouds or diffuse light leave little local contrast.
      let best = -Infinity;
      for (let d = -3; d <= 3; d++) {
        if (col + d < 0 || col + d >= stride) continue;
        const score = last[col + d] - .65 * d * d;
        if (score <= best) continue;
        best = score;
        backtrack[x * stride + col] = d;
      }
      next[col] = best + Math.min(12, contrast / 18) + Math.min(14, crest / 7) - 4 * (offset / radius) ** 2;
    }
    [last, next] = [next, last];
  }

  const horizon = new Int32Array(width);
  let col = last.reduce((best, value, index) => value > last[best] ? index : best, 0);
  for (let x = width - 1; x >= 0; x--) {
    horizon[x] = guide[x] + col - radius;
    col += backtrack[x * stride + col];
  }
  // Keep the crest and its antialiased ink on the opaque side of the split.
  // Only the atmospheric fringe is shared between the two planes.
  const matte = Buffer.alloc(seed.length);
  const fringe = 2 * scale;
  for (let x = 0; x < width; x++) {
    for (let y = Math.max(0, horizon[x] - 2 * fringe); y < height; y++) {
      const t = clamp((y - horizon[x] + 2 * fringe) / (2 * fringe), 0, 1);
      matte[y * width + x] = Math.round(255 * t * t * (3 - 2 * t));
    }
  }
  return { horizon, matte, scale };
}

export function extendFieldSky(paint, restored, orbit, width, height, { horizon, matte, scale }) {
  for (let x = 0; x < width; x++) {
    const edge = horizon[x] - 4 * scale;
    const depth = Math.round(height * .045);
    for (let y = edge + 1; y < Math.min(height, edge + depth); y++) {
      const p = y * width + x;
      const reflectedY = Math.max(0, edge - 3 * scale - Math.round((y - edge) * .64));
      const donor = reflectedY * width + x;
      // Where the orbital body occludes the horizon, keep the restored
      // sky rather than reflecting the body or its rim into the reveal.
      if (orbit[donor] > 10 || matte[donor] !== 0) continue;
      const t = 1 - (y - edge) / depth;
      const weight = t * t * (3 - 2 * t);
      for (let c = 0; c < 3; c++) {
        const i = p * 3 + c;
        restored[i] = Math.round(restored[i] + (paint[donor * 3 + c] - restored[i]) * weight);
      }
    }
  }
}
