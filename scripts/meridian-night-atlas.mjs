const blend = (a, b, weight) => Math.round(a + (b - a) * weight);
const cosine = t => .5 - .5 * Math.cos(Math.PI * t);

// Trim the generated projection borders. Overlap actual painted columns to
// form a periodic image rather than stretching a single edge into a band.
export function preparePeriodicGlobeAtlas(data, { width, height }) {
  if (width !== height * 2 || data.length !== width * height * 3) throw new Error('Expected a native 2:1 RGB painting');
  const border = Math.round(width * .012);
  const overlap = 2 * Math.round((width - 2 * border) * .05);
  const columns = width - 2 * border - overlap;
  const rows = columns / 2;
  const firstRow = Math.floor((height - rows) / 2);
  const atlas = Buffer.alloc(columns * rows * 3);
  const cap = Math.round(rows * .024);
  for (let y = 0; y < rows; y++) {
    const srcRow = ((firstRow + y) * width + border) * 3;
    const dstRow = y * columns * 3;
    const bend = .09 * Math.sin(2 * Math.PI * y / rows) + .04 * Math.sin(6 * Math.PI * y / rows);
    for (let x = 0; x < columns; x++) {
      // Center the unaltered paint while keeping both sides of the join at
      // native scale. The wrap itself is a pair of adjacent original columns.
      const sample = (x + overlap / 2) % columns;
      const near = srcRow + sample * 3;
      const far = near + columns * 3;
      const t = sample / (overlap - 1);
      const head = sample < overlap ? cosine(t + bend * Math.sin(Math.PI * t)) : 1;
      for (let c = 0; c < 3; c++) {
        atlas[dstRow + x * 3 + c] = head === 1 ? data[near + c] : blend(data[far + c], data[near + c], head);
      }
    }
    const pole = Math.min(y, rows - 1 - y);
    if (pole >= cap) continue;
    const weight = 1 - cosine(pole / cap);
    for (let c = 0; c < 3; c++) {
      let average = 0;
      for (let x = 0; x < columns; x++) average += atlas[dstRow + x * 3 + c] / columns;
      for (let x = 0; x < columns; x++) {
        const i = dstRow + x * 3 + c;
        atlas[i] = blend(atlas[i], average, weight);
      }
    }
  }
  return { data: atlas, info: { width: columns, height: rows, channels: 3 } };
}

// Retain the real range and its feathered edge. The original terrain plate is
// also fitted to the sky paint, so high-coverage islands can be distant clouds.
export function retainGroundedNightTerrain(scene, width, height, fringe = 3) {
  const pixels = width * height;
  const range = new Uint8Array(pixels), queue = new Int32Array(pixels);
  let read = 0, write = 0;
  const include = (p, threshold, level) => {
    if (range[p] || scene[p * 4 + 2] < threshold) return;
    range[p] = level;
    queue[write++] = p;
  };
  for (let p = Math.floor(height * .72) * width; p < pixels; p++) include(p, 140, 1);
  const neighbors = (p, threshold, level) => {
    const x = p % width;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const n = p + dy * width + dx;
      if ((dx || dy) && x + dx >= 0 && x + dx < width && n >= 0 && n < pixels) include(n, threshold, level);
    }
  };
  while (read < write) neighbors(queue[read++], 140, 1);
  const limit = fringe + 1;
  for (read = 0; read < write; read++) {
    const p = queue[read];
    if (range[p] < limit) neighbors(p, 1, range[p] + 1);
  }
  const result = Buffer.from(scene);
  for (let p = 0; p < pixels; p++) {
    if (!range[p]) result[p * 4 + 2] = 0;
    else if (range[p] > 1) result[p * 4 + 2] = blend(0, scene[p * 4 + 2], 1 - cosine((range[p] - 1) / limit));
  }
  return result;
}
