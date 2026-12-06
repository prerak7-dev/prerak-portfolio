const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function registerPaintedCrest(paint, seed, width, height) {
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

export function extendHorizonSky(paint, restored, orbit, width, height, { horizon, matte, scale, feather, sun }) {
  for (let x = 0; x < width; x++) {
    const edge = horizon[x] - (sun ? feather + 1 : 4 * scale);
    const depth = Math.round(height * .045);
    for (let y = edge + 1; y < Math.min(height, edge + depth); y++) {
      const p = y * width + x;
      const reflectedY = Math.max(0, edge - (sun ? 0 : 3 * scale) - Math.round((y - edge) * .64));
      const donor = reflectedY * width + x;
      // Where the orbital body occludes the horizon, keep the restored
      // sky rather than reflecting the body or its rim into the reveal.
      if (orbit[donor] > 10 || matte[donor] !== 0 || sun?.matte[donor]) continue;
      const t = 1 - (y - edge) / depth;
      const weight = t * t * (3 - 2 * t);
      for (let c = 0; c < 3; c++) {
        const i = p * 3 + c;
        restored[i] = Math.round(restored[i] + (paint[donor * 3 + c] - restored[i]) * weight);
      }
    }
  }
}

export function extendSkyBehindSpires(paint, restored, spires, width, height, { horizon, scale }) {
  const margin = 3 * scale;
  for (let y = Math.floor(.75 * height); y < Math.ceil(.92 * height); y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (!spires[row + x]) continue;
      const start = x;
      while (x + 1 < width && spires[row + x + 1]) x++;
      const left = Math.max(0, start - margin);
      const right = Math.min(width - 1, x + margin);
      // These thin silhouettes interrupt horizontal cloud bands. Continue
      // the bands from either side, not from a row above the spire tip.
      const skyLeft = y < horizon[left] - 4 * scale ? paint : restored;
      const skyRight = y < horizon[right] - 4 * scale ? paint : restored;
      for (let px = start; px <= x; px++) {
        const t = (px - left) / Math.max(1, right - left);
        for (let c = 0; c < 3; c++) {
          restored[(row + px) * 3 + c] = Math.round(skyLeft[(row + left) * 3 + c] * (1 - t) + skyRight[(row + right) * 3 + c] * t);
        }
      }
    }
  }
}

export function registerContactWaterline(paint, width, height, portrait) {
  const estimate = height * (portrait ? 263 / 450 : 111 / 281);
  const unit = height / (portrait ? 450 : 281);
  const step = Math.max(1, Math.round(unit * .75));
  let best = -Infinity, water = Math.round(estimate);
  for (let y = Math.round(estimate - 2 * unit); y <= estimate + 2 * unit; y++) {
    let score = 0;
    for (let x = 0; x < width; x += 4) {
      if (x > .59 * width && x < .78 * width) continue;
      const above = (width * (y - step) + x) * 3;
      const below = (width * (y + step) + x) * 3;
      score += Math.max(0, paint[above] - paint[below]) + Math.max(0, paint[above + 1] - paint[below + 1]);
    }
    if (score > best) { best = score; water = y; }
  }
  // The bright wash sits above the darkest sea edge. Put that whole stroke
  // on the water plane, leaving only its diffuse light in the rear sky.
  const sx = Math.round(width * (portrait ? .680 : .698));
  const sy = Math.round(height * (portrait ? .576 : .375));
  const feather = Math.max(2, Math.round(1.2 * unit));
  const line = Math.max(Math.round(water - 1.75 * unit), sy + feather + 1);
  const scale = Math.max(1, Math.round(unit * .75));
  const matte = Buffer.alloc(width * height);
  for (let y = line - feather; y < height; y++) {
    const t = clamp((y - line + feather) / feather, 0, 1);
    matte.fill(Math.round(255 * t * t * (3 - 2 * t)), y * width, (y + 1) * width);
  }
  // Register the sun separately, stopping its visible limb just above
  // the horizon stroke so it cannot carry a strip of water with it.
  const radius = width * (portrait ? .0205 : .0114);
  const fringe = 1.1 * unit;
  const extent = Math.ceil(radius + fringe);
  const solarMatte = Buffer.alloc(matte.length);
  for (let y = sy - extent; y <= sy + extent; y++) for (let x = sx - extent; x <= sx + extent; x++) {
    const t = clamp((radius + fringe - Math.hypot(x - sx, y - sy)) / fringe, 0, 1);
    const aboveWater = clamp((water - 1.05 * unit - y) / (.65 * unit), 0, 1);
    const p = y * width + x;
    solarMatte[p] = Math.round(255 * t * t * (3 - 2 * t) * aboveWater);
  }
  return { matte, horizon: new Int32Array(width).fill(line), scale, feather, sun: { sx, sy, extent, matte: solarMatte } };
}

export function extendContactWaterBehindSun(paint, restored, width, { matte, sun }) {
  const { sx, sy, extent } = sun;
  for (let y = sy - extent; y <= sy + extent; y++) {
    const left = y * width + sx - extent - 1;
    const right = y * width + sx + extent + 1;
    for (let p = left + 1; p < right; p++) {
      if (!matte[p] || !sun.matte[p]) continue;
      const t = (p - left) / (right - left);
      for (let c = 0; c < 3; c++) {
        restored[p * 3 + c] = Math.round(paint[left * 3 + c] * (1 - t) + paint[right * 3 + c] * t);
      }
    }
  }
}

export function extendContactSunSky(paint, restored, orbit, width, { horizon, feather, scale, sun: { sx, sy, extent } }) {
  // The sky between the orbital rim and the water is too narrow to fill
  // the sun from above. Continue the sky horizontally from beside the disk.
  const edge = horizon[0] - feather - 1;
  const span = extent + 2 * scale;
  for (let y = sy - span; y <= sy + span; y++) {
    const row = y * width;
    const donorY = Math.min(y, edge) - Math.max(0, Math.round((y - edge) * .24));
    const donor = x => {
      let sampleY = donorY;
      while (sampleY < edge && orbit[sampleY * width + x] > 12) sampleY++;
      return sampleY * width + x;
    };
    for (let x = sx - span; x <= sx + span; x++) {
      const t = (x - sx + span) / (2 * span);
      const left = donor(sx - span - Math.round(t * extent * .55));
      const right = donor(sx + span + Math.round((1 - t) * extent * .55));
      const leftSky = orbit[left] > 12 ? restored : paint;
      const rightSky = orbit[right] > 12 ? restored : paint;
      const coverage = clamp((span - Math.hypot(x - sx, y - sy)) / (span - extent), 0, 1);
      for (let c = 0; c < 3; c++) {
        const into = (row + x) * 3 + c;
        const color = leftSky[left * 3 + c] * (1 - t) + rightSky[right * 3 + c] * t;
        restored[into] = Math.round(restored[into] + (color - restored[into]) * coverage);
      }
    }
  }
}
