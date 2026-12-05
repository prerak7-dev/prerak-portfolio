// Pull unobstructed color up a weighted pyramid, then reconstruct toward
// full resolution. Covered pixels never contribute to the revealed paper.
export function continueWallpaperPaper(paint, exclusion, width, height) {
  const frameWidth = width, frameHeight = height;
  const sum = new Float32Array(width * height * 4);
  for (let p = 0; p < exclusion.length; p++) {
    const weight = (1 - exclusion[p] / 255) ** 4;
    for (let c = 0; c < 3; c++) sum[p * 4 + c] = paint[p * 3 + c] * weight;
    sum[p * 4 + 3] = weight;
  }
  const pyramid = [{ width, height, sum }];
  while (width > 1 || height > 1) {
    const previous = pyramid.at(-1);
    width = Math.ceil(width / 2);
    height = Math.ceil(height / 2);
    const level = { width, height, sum: new Float32Array(width * height * 4) };
    for (let y = 0; y < previous.height; y++) {
      for (let x = 0; x < previous.width; x++) {
        const from = 4 * (y * previous.width + x);
        const to = 4 * (Math.floor(y / 2) * width + Math.floor(x / 2));
        for (let c = 0; c < 4; c++) level.sum[to + c] += previous.sum[from + c] / 4;
      }
    }
    pyramid.push(level);
  }

  let below = null;
  for (let k = pyramid.length - 1; k >= 0; k--) {
    const level = pyramid[k];
    const coarser = pyramid[k + 1];
    const filled = new Float32Array(level.width * level.height * 3);
    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        const p = y * level.width + x;
        const weight = level.sum[p * 4 + 3];
        let a, b, c, d, u, v;
        if (below && weight < .998) {
          const sx = Math.max(0, Math.min(coarser.width - 1, (x - .5) / 2));
          const sy = Math.max(0, Math.min(coarser.height - 1, (y - .5) / 2));
          const x0 = Math.floor(sx), x1 = Math.min(coarser.width - 1, x0 + 1);
          const y0 = Math.floor(sy), y1 = Math.min(coarser.height - 1, y0 + 1);
          a = (y0 * coarser.width + x0) * 3;
          b = (y0 * coarser.width + x1) * 3;
          c = (y1 * coarser.width + x0) * 3;
          d = (y1 * coarser.width + x1) * 3;
          u = sx - x0;
          v = sy - y0;
        }
        const trust = !below ? 1 : Math.min(1, weight * 2);
        for (let channel = 0; channel < 3; channel++) {
          const measured = level.sum[p * 4 + channel] / Math.max(1e-8, weight);
          const fill = trust >= 1 ? measured
            : (below[a + channel] * (1 - u) + below[b + channel] * u) * (1 - v)
              + (below[c + channel] * (1 - u) + below[d + channel] * u) * v;
          filled[p * 3 + channel] = measured * trust + fill * (1 - trust);
        }
      }
    }
    below = filled;
  }
  const restored = Buffer.from(below.map(Math.round));
  return continueGrain(paint, exclusion, restored, frameWidth, frameHeight);
}

function continueGrain(paint, exclusion, restored, width, height) {
  const count = width * height;
  const nearest = new Int32Array(count);
  const distance = new Uint16Array(count);
  for (let i = 0; i < count; i++) {
    nearest[i] = exclusion[i] ? -1 : i;
    distance[i] = exclusion[i] ? 65535 : 0;
  }
  const visit = (p, q, cost) => {
    const next = distance[q] + cost;
    if (next >= distance[p]) return;
    distance[p] = next;
    nearest[p] = nearest[q];
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x;
    if (x > 0) visit(p, p - 1, 3);
    if (y > 0) {
      visit(p, p - width, 3);
      if (x > 0) visit(p, p - width - 1, 4);
      if (x + 1 < width) visit(p, p - width + 1, 4);
    }
  }
  for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) {
    const p = y * width + x;
    if (x + 1 < width) visit(p, p + 1, 3);
    if (y + 1 < height) {
      visit(p, p + width, 3);
      if (x > 0) visit(p, p + width - 1, 4);
      if (x + 1 < width) visit(p, p + width + 1, 4);
    }
  }
  // Reflect nearby visible brushwork into the reveal strip. Soften its
  // influence deeper under the layer, where only the low frequencies matter.
  for (let p = 0; p < count; p++) {
    const donor = nearest[p];
    if (donor < 0 || donor === p || distance[p] > 210) continue;
    const px = p % width, py = Math.floor(p / width);
    const sx = donor % width, sy = Math.floor(donor / width);
    const x = Math.max(0, Math.min(width - 1, Math.round(sx + (sx - px) * .76)));
    const y = Math.max(0, Math.min(height - 1, Math.round(sy + (sy - py) * .76)));
    const reflected = y * width + x;
    if (exclusion[reflected]) continue;
    const t = Math.min(1, distance[p] / 210);
    const weight = .80 * (1 - t * t * (3 - 2 * t));
    for (let c = 0; c < 3; c++) {
      const into = p * 3 + c, from = reflected * 3 + c;
      restored[into] = Math.round(restored[into] + (paint[from] - restored[into]) * weight);
    }
  }
  return restored;
}
