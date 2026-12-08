import { continueWallpaperPaper } from './wallpaper-paper-continuation.mjs';
import { minimumPaperCoverage, paperLinear } from './wallpaper-register-plates.mjs';

const unit = n => Math.max(0, Math.min(1, n));
const smooth = (a, b, value) => {
  const t = unit((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const luminance = (rgb, i) => .2126 * rgb[i] + .7152 * rgb[i + 1] + .0722 * rgb[i + 2];
function plane(rgb, stride, channel) {
  const result = Buffer.alloc(rgb.length / stride);
  for (let p = 0; p < result.length; p++) result[p] = rgb[p * stride + channel];
  return result;
}

// These are search limits, not silhouette paths: color and branch evidence
// determine coverage within each field, including isolated leaf tips.
const WIDE = [[0, 285], [143, 309], [224, 285], [328, 248], [394, 133], [445, 56]];
const TALL = [[353, 133], [437, 196], [540, 293], [634, 250], [726, 201], [812, 146], [903, 61]];

function canopyLimit(y, stops) {
  if (y < stops[0][0] || y > stops.at(-1)[0]) return 0;
  const index = Math.min(stops.length - 2, stops.findIndex(([row]) => row >= y) - 1);
  const [a, x] = stops[Math.max(0, index)], [b, xx] = stops[Math.max(0, index) + 1];
  return x + (xx - x) * unit((y - a) / (b - a));
}

const requireCoverage = (paint, i, back, j) => {
  let coverage = 0;
  for (let c = 0; c < 3; c++) {
    coverage = Math.max(coverage, minimumPaperCoverage(paperLinear[paint[i + c]], paperLinear[back[j + c]]));
  }
  return coverage;
};

export async function registerHomeCanopy({ sharp, paint, rear, scene, shore, sky, tone, width, height }) {
  const portrait = height > width;
  const sx = width / (portrait ? 887 : 1672), sy = height / (portrait ? 1774 : 941);
  const guides = portrait ? TALL : WIDE;
  const top = Math.max(0, Math.floor((guides[0][0] - 20) * sy));
  const bottom = Math.min(height, Math.ceil((guides.at(-1)[0] + 16) * sy));
  const w = Math.ceil((portrait ? 332 : 349) * sx), h = bottom - top;
  const seed = Buffer.alloc(w * h), sample = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (width * (y + top) + x) * 3, q = y * w + x;
    paint.copy(sample, q * 3, i, i + 3);
    if (x / sx < canopyLimit((y + top) / sy, guides)) seed[q] = shore[i + 2];
  }
  const raw = { width: w, height: h, channels: 1 };
  const expanded = await sharp(seed, { raw }).threshold(20).erode(Math.max(7, Math.round(28 * sx))).blur(3)
    .greyscale().raw().toBuffer();
  const mask = Buffer.from(seed), selection = Buffer.alloc(w * h);
  const nearby = Math.max(2, Math.round(sx * 4));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = y * w + x, j = q * 3, i = ((y + top) * width + x) * 3;
    const limit = canopyLimit((y + top) / sy, guides) * sx;
    if (!limit || x > limit || shore[i] || shore[i + 1]) continue;
    const domain = (1 - smooth(limit - 10 * sx, limit, x)) * smooth(32, 223, expanded[q]);
    if (!domain) continue;
    const r = sample[j], g = sample[j + 1], b = sample[j + 2];
    const warmth = .68 * (r - g) + .32 * (r - b);
    const leaf = smooth(5, 29, warmth) * smooth(24, 84, r);
    const side = (x, y) => luminance(sample, 3 * (Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))));
    const contrast = Math.max((side(x - nearby, y) + side(x + nearby, y)) / 2,
      (side(x, y - nearby) + side(x, y + nearby)) / 2,
      (side(x - nearby, y + nearby) + side(x + nearby, y - nearby)) / 2) - luminance(sample, j);
    const branch = smooth(10, 59, contrast) * (1 - smooth(46, 117, luminance(sample, j)));
    const pigment = Math.max(leaf, branch * .88);
    const owned = smooth(9, 96, seed[q]) * domain;
    selection[q] = Math.round(255 * Math.max(owned * .88, pigment * domain));
    mask[q] = Math.max(mask[q], Math.round(255 * pigment * domain));
  }
  const guard = await sharp(mask, { raw }).threshold(32).erode(Math.max(1, Math.round(2 * sx))).blur(.8)
    .greyscale().raw().toBuffer();
  const continued = continueWallpaperPaper(sample, guard, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = y * w + x, p = (y + top) * width + x, i = p * 3, j = p * 4;
    const confidence = smooth(11, 155, selection[q]);
    if (!confidence) continue;
    const old = shore[i + 2] / 255;
    const clear = (1 - scene[j] / 255) * (1 - scene[j + 1] / 255);
    for (let c = 0; c < 3; c++) {
      const donor = continued[q * 3 + c];
      rear[j + c] = Math.round(rear[j + c] + (donor - rear[j + c]) * confidence);
      // Clean open sky without repainting the authored sky behind the ridge.
      const skyRepair = confidence * (1 - smooth(3, 22, scene[j + 2]));
      sky[i + c] = Math.round(sky[i + c] + (donor - sky[i + c]) * skyRepair);
      if (tone) tone[i + c] = Math.round(tone[i + c] + (128 - tone[i + c]) * confidence);
    }
    const need = clear ? unit(1 - (1 - requireCoverage(paint, i, rear, j)) / clear) : old;
    const fitted = Math.max(mask[q] / 255, need);
    shore[i + 2] = Math.ceil(255 * Math.max(old, old + (fitted - old) * confidence));
  }
}

export async function registerHomeAtmosphere({ sharp, paint, rear, scene, shore, tone, terrainSupport, width, height }) {
  const raw = { width, height, channels: 1 };
  const gate = plane(scene, 4, 1), terrain = plane(scene, 4, 2);
  const portrait = height > width;
  const [nearGate, gateCore, terrainHalo] = await Promise.all([
    sharp(gate, { raw }).threshold(30).erode(portrait ? 12 : 17).blur(3).greyscale().raw().toBuffer(),
    sharp(gate, { raw }).threshold(242).dilate(portrait ? 5 : 7).blur(2).greyscale().raw().toBuffer(),
    sharp(terrain, { raw }).threshold(17).erode(9).blur(8).greyscale().raw().toBuffer(),
  ]);
  const count = width * height, field = Buffer.alloc(count * 3);
  const exclude = Buffer.alloc(count);
  const border = Buffer.alloc(count);
  const gateBottom = Math.floor(height * (portrait ? .748 : .765));
  for (let p = 0; p < count; p++) {
    const i = p * 3, j = p * 4;
    const y = Math.floor(p / width);
    const edge = y >= gateBottom ? 0 : nearGate[p] * (1 - gateCore[p] / 255);
    border[p] = Math.round(edge * (1 - smooth(gateBottom - 28, gateBottom, y)));
    exclude[p] = Math.max(border[p], scene[j], shore[i], shore[i + 1], shore[i + 2]);
    const covered = gateCore[p] / 255;
    for (let c = 0; c < 3; c++) field[i + c] = Math.round(paint[i + c] + (rear[j + c] - paint[i + c]) * covered);
  }
  const continued = continueWallpaperPaper(field, exclude, width, height);
  for (let p = 0; p < count; p++) {
    if (!border[p]) continue;
    const i = p * 3, j = p * 4;
    if (Math.max(scene[j], shore[i], shore[i + 1], shore[i + 2]) > 32) continue;
    const difference = Math.max(...[0, 1, 2].map(c => Math.abs(paint[i + c] - continued[i + c])));
    const evidence = smooth(8, 43, difference);
    const old = gate[p] / 255;
    const aboveFooting = 1 - smooth(height * (portrait ? .58 : .56), height * (portrait ? .65 : .63), Math.floor(p / width));
    const edgeOwnership = Math.max(aboveFooting, smooth(.005, .2, old));
    const trust = border[p] / 255 * Math.max(smooth(.015, .54, old) * .64, evidence * .61);
    for (let c = 0; c < 3; c++) {
      rear[j + c] = Math.round(rear[j + c] + (continued[i + c] - rear[j + c]) * trust);
      if (tone) tone[i + c] = Math.round(tone[i + c] + (128 - tone[i + c]) * trust);
    }
    const fitted = requireCoverage(paint, i, rear, j);
    scene[j + 1] = Math.ceil(255 * Math.max(old, Math.min(1, fitted * smooth(.02, .48, old) + evidence * trust * .45 * edgeOwnership)));
  }
  const support = terrainSupport ?? Buffer.alloc(count);
  for (let p = 0; p < count; p++) {
    const crest = smooth(7, 86, terrainHalo[p]) * smooth(5, 39, terrain[p]);
    support[p] = Math.max(support[p], Math.round(255 * crest));
  }
  // Fit crest coverage against the finished rear plate during registration.
  return support;
}
