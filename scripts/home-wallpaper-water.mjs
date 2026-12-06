import { minimumPaperCoverage, paperLinear, paperSrgb, registeredPaper } from './wallpaper-register-plates.mjs';

const unit = value => Math.max(0, Math.min(1, value));
const smooth = (a, b, value) => {
  const t = unit((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Portal, inner uprights and outer piers, registered to the two paintings.
// Each column is a search area for reflected ink, not a solid alpha mask.
const WIDE = [[.500, .040, 1.00, 1.025], [.448, .024, .86, .976], [.552, .024, .86, .976],
  [.376, .038, .92, .957], [.626, .038, .92, .957]];
const TALL = [[.516, .049, 1.00, .956], [.426, .036, .86, .906], [.611, .036, .86, .906],
  [.316, .053, .91, .892], [.716, .053, .91, .892]];

export function reflectionEvidence(r, g, b, br, bg, bb) {
  const light = .2126 * (r - br) + .7152 * (g - bg) + .0722 * (b - bb);
  const warmth = (r - b) - (br - bb);
  return Math.max(smooth(8, 46, Math.abs(light)), smooth(7, 34, warmth));
}

function waterSample(paint, shore, width, y, x, radius) {
  const rgb = [[], [], []];
  for (let dx = -radius; dx <= radius; dx++) {
    const i = (y * width + x + dx) * 3;
    if (shore[i] > 12 || shore[i + 1] > 12 || shore[i + 2] > 12) continue;
    for (let c = 0; c < 3; c++) rgb[c].push(paint[i + c]);
  }
  if (rgb[0].length < 3) return null;
  return rgb.map(values => values.sort((a, b) => a - b)[values.length >> 1]);
}

export function registerHomeGateWater({ paint, rear, scene, shore, tone, width, height }) {
  const tall = height > width;
  const columns = tall ? TALL : WIDE;
  const near = tall ? .746 : .768;
  const flare = tall ? .047 : .049;
  const y0 = Math.floor(near * height);
  const count = (height - y0) * width;
  const strength = new Float32Array(count);
  const clean = Buffer.alloc(count * 3);
  const tap = Math.max(2, Math.round(height * .004));
  const radius = Math.max(2, Math.round(width * .004));

  for (const [center, span, opacity, end] of columns) {
    const x0 = Math.floor((center - span) * width), x1 = Math.ceil((center + span) * width);
    const xLeft = Math.round((center - span * 1.14) * width);
    const xRight = Math.round((center + span * 1.14) * width);
    const rows = [];
    for (let y = y0; y < height; y++) {
      const left = waterSample(paint, shore, width, y, xLeft, radius);
      const right = waterSample(paint, shore, width, y, xRight, radius);
      rows.push(left && right ? [left, right] : left || right ? [left ?? right, right ?? left] : null);
    }
    const estimate = (x, row) => {
      const pair = rows[row];
      if (!pair) return null;
      const t = (x - xLeft) / (xRight - xLeft);
      return pair[0].map((value, c) => value + (pair[1][c] - value) * t);
    };
    for (let y = y0; y < Math.min(height, end * height); y++) {
      const row = y - y0;
      const wake = 1 - smooth(end - (tall ? .048 : .063), end, y / height);
      for (let x = x0; x <= x1; x++) {
        const p = y * width + x, i = p * 3, q = row * width + x;
        if (Math.max(shore[i], shore[i + 1], shore[i + 2]) > 12) continue;
        const reference = estimate(x, row);
        if (!reference) continue;
        const evidence = reflectionEvidence(paint[i], paint[i + 1], paint[i + 2], ...reference);
        if (!evidence) continue;
        // Isolated horizontal streaks stay on the lake. Require evidence
        // above or below before attaching a bright/dark mark to an upright.
        let vertical = 0;
        for (const offset of [-2 * tap, -tap, tap, 2 * tap]) {
          const other = estimate(x, row + offset);
          if (!other) continue;
          const k = i + offset * width * 3;
          vertical += reflectionEvidence(paint[k], paint[k + 1], paint[k + 2], ...other) * .25;
        }
        const across = Math.abs(x / width - center) / span;
        const feather = 1 - smooth(.32, 1, across);
        const coherent = smooth(.08, .55, vertical);
        const core = opacity === 1 ? (1 - smooth(.14, .54, across)) * smooth(.25, .76, evidence) : 0;
        const pigment = Math.max(evidence * (.14 + .86 * coherent), core * (.65 + .35 * coherent));
        const amount = opacity * feather * wake * pigment;
        if (amount <= strength[q]) continue;
        strength[q] = amount;
        for (let c = 0; c < 3; c++) clean[q * 3 + c] = Math.round(reference[c]);
      }
    }
  }

  for (let y = y0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x, q = p - y0 * width, i = p * 3, j = p * 4;
    if ((!scene[j + 1] && strength[q] < .02) || Math.max(shore[i], shore[i + 1], shore[i + 2]) > 12) continue;
    const onset = near + flare * smooth(.05, .27, Math.abs(x / width - (tall ? .516 : .5)));
    const water = smooth(onset, onset + (tall ? .029 : .035), y / height);
    if (!water) continue;
    const old = scene[j + 1] / 255;
    const clear = (1 - scene[j] / 255) * (1 - shore[i] / 255) * (1 - shore[i + 1] / 255) * (1 - shore[i + 2] / 255);
    const tint = unit((rear[j + 3] - 128) / 127) * unit((scene[j + 3] * 2 - 255) / 255);
    let need = 0;
    for (let c = 0; c < 3; c++) {
      const observed = paperLinear[paint[i + c]];
      const lift = tone ? tint * (tone[i + c] - 128) / 510 : 0;
      const oldPaper = registeredPaper(observed, paperLinear[rear[j + c]] + lift, 1 - clear * (1 - old));
      const reflectPaper = observed + (paperLinear[clean[q * 3 + c]] - observed) * strength[q];
      const paper = paperSrgb(oldPaper + (reflectPaper - oldPaper) * water);
      rear[j + c] = paper;
      if (tone) tone[i + c] = 128;
      need = Math.max(need, minimumPaperCoverage(observed, paperLinear[paper]));
    }
    const coverage = clear > 0 ? unit(1 - (1 - need) / clear) : 0;
    // Leave a little headroom when the reflection passes over a different
    // ripple. The reconstruction must not hit the display gamut at its edge.
    const registered = coverage + (1 - coverage) * .065 * strength[q] * water;
    scene[j + 1] = Math.ceil(255 * Math.max(old * (1 - water), registered));
  }
}
