const clamp = value => Math.max(0, Math.min(1, value));
const smooth = (a, b, value) => {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Right-hand rock silhouette in the two source paintings. The wall blends
// into lake mist at the foot; the rocks in front of it are a different plane.
const WIDE = [[483, 230], [492, 252], [505, 255], [530, 253], [545, 252], [560, 249],
  [580, 234], [589, 230], [602, 245], [624, 243], [652, 243], [683, 244], [706, 241],
  [740, 242], [770, 238], [811, 227]];
const TALL = [[929, 154], [944, 166], [981, 164], [1010, 164], [1033, 158], [1070, 159],
  [1096, 156], [1131, 158], [1152, 156], [1174, 160], [1192, 157], [1212, 163], [1245, 159],
  [1272, 159], [1308, 161], [1331, 163], [1376, 154]];

export function fitHomeCliff(paint, legacy, width, height) {
  const portrait = height > width;
  const xScale = width / (portrait ? 887 : 1672);
  const yScale = height / (portrait ? 1774 : 941);
  const guide = (portrait ? TALL : WIDE).map(([y, x]) => [Math.round(y * yScale), x * xScale]);
  const start = guide[0][0], end = guide.at(-1)[0];
  const base = (portrait ? 1268 : 727) * yScale;
  const blendEnd = (portrait ? 961 : 511) * yScale;
  const radius = Math.max(3, Math.round(8 * xScale));
  const cols = radius * 2 + 1;
  const guideX = new Int32Array(height);
  const links = new Int8Array((end - start + 1) * cols);
  let last = new Float32Array(cols), next = new Float32Array(cols);
  const luminance = (x, y) => {
    const i = (y * width + x) * 3;
    return .2126 * paint[i] + .7152 * paint[i + 1] + .0722 * paint[i + 2];
  };
  const tap = Math.max(1, Math.round(xScale * 2));
  let segment = 0;
  for (let y = start; y <= end; y++) {
    while (segment + 2 < guide.length && guide[segment + 1][0] < y) segment++;
    const [ay, ax] = guide[segment], [by, bx] = guide[segment + 1];
    const center = guideX[y] = Math.round(ax + (bx - ax) * (y - ay) / Math.max(1, by - ay));
    for (let col = 0; col < cols; col++) {
      const x = center + col - radius;
      const contrast = luminance(x + tap, y) + luminance(x + tap * 2, y)
        - luminance(x - tap, y) - luminance(x - tap * 2, y);
      let best = -Infinity;
      for (let d = -3; d <= 3; d++) {
        if (col + d < 0 || col + d >= cols) continue;
        const score = last[col + d] - .7 * d * d;
        if (score > best) { best = score; links[(y - start) * cols + col] = d; }
      }
      const evidence = Math.min(16, Math.max(0, contrast) / 12) * (1 - .62 * smooth(base, end, y));
      next[col] = best + evidence - 5 * ((col - radius) / radius) ** 2;
    }
    [last, next] = [next, last];
  }

  const edge = new Int32Array(height);
  const face = Buffer.from(legacy);
  let col = last.reduce((best, v, i) => v > last[best] ? i : best, 0);
  face.fill(0, (end + 1) * width);
  for (let y = end; y >= start; y--) {
    const crest = edge[y] = guideX[y] + col - radius;
    col += links[(y - start) * cols + col];
    const blend = smooth(start, blendEnd, y);
    const mist = 1 - smooth(base, end, y);
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const rock = (1 - smooth(crest - 2.1 * xScale, crest + 4.4 * xScale, x)) * mist;
      face[p] = Math.round(face[p] * (1 - blend) + 255 * rock * blend);
    }
  }
  return { face, edge, start, end, blendEnd, xScale };
}

export function continuePaintBehindCliff(paint, restored, occupied, width, { face, edge, start, end, blendEnd, xScale }) {
  const reach = Math.round(58 * xScale);
  for (let y = start; y < end; y++) {
    const crest = edge[y];
    const row = y * width;
    const follow = smooth(start, blendEnd, y);
    for (let x = Math.max(0, crest - reach); x <= crest + Math.round(5 * xScale); x++) {
      const p = row + x;
      if (!face[p]) continue;
      const distance = Math.max(0, crest - x);
      const donor = row + crest + Math.round(7 * xScale + distance * .68);
      // Continue the neighboring bands of mist and mountain. Do not borrow
      // the waterfall's foreground rock, the gate, or a nearer bank.
      if (occupied[donor] > 10) continue;
      const t = follow * (1 - smooth(reach * .30, reach, distance));
      for (let c = 0; c < 3; c++) {
        const i = p * 3 + c;
        restored[i] = Math.round(restored[i] + (paint[donor * 3 + c] - restored[i]) * t);
      }
    }
  }
}

export function continuePaintBehindTraveler(paint, restored, occupied, cliff, width, height) {
  const portrait = height > width;
  const xScale = width / (portrait ? 887 : 1672);
  const yScale = height / (portrait ? 1774 : 941);
  const [left, right, clear] = (portrait ? [51, 137, 145] : [97, 173, 184]).map(x => Math.round(x * xScale));
  const [top, feet, blend] = (portrait ? [806, 920, 898] : [382, 469, 450]).map(y => Math.round(y * yScale));
  const repaired = Buffer.alloc(width * height);
  for (let y = top; y <= feet; y++) {
    const row = y * width;
    const grounded = 1 - smooth(blend, feet, y);
    for (let x = left; x <= right; x++) {
      const into = row + x;
      if (cliff[into] < 12) continue;
      let donorX = clear + Math.round((right - x) * .32);
      const limit = donorX + Math.round(12 * xScale);
      while (donorX < limit && Math.max(occupied[row + donorX], cliff[row + donorX]) > 12) donorX++;
      const donor = row + donorX;
      if (Math.max(occupied[donor], cliff[donor]) > 12) continue;
      // Follow the native cloud bands at the same height rather than
      // exposing the inpainted spur underneath the old cloak silhouette.
      repaired[into] = Math.round(255 * grounded);
      for (let c = 0; c < 3; c++) {
        const i = into * 3 + c;
        restored[i] = Math.round(restored[i] + (paint[donor * 3 + c] - restored[i]) * grounded);
      }
    }
  }
  return repaired;
}
