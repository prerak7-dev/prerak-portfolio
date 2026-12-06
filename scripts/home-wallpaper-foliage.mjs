import { continueWallpaperPaper } from './wallpaper-paper-continuation.mjs';
import { minimumPaperCoverage, paperLinear, paperSrgb, registeredPaper } from './wallpaper-register-plates.mjs';

// Close guides for the two little plants on the ledge. The wider leaf
// guides only admit distinctive pigment; they are not foreground shapes.
const WIDE = [
  { box: [27, 378, 112, 467], stems: ['M78 446 Q78 420 76 392', 'M78 435 Q84 421 98 410', 'M72 446 Q65 430 58 416'],
    leaves: [[77, 395, 7, 8], [88, 420, 14, 12], [64, 423, 11, 15], [102, 438, 9, 8]] },
  { box: [188, 426, 288, 503], stems: ['M222 488 Q220 470 219 459 L216 453', 'M222 484 Q225 463 231 455',
    'M235 494 Q244 478 251 471 Q260 463 268 456 L275 451', 'M250 473 Q239 477 229 478'],
    leaves: [[215, 454, 8, 9], [229, 455, 8, 10], [208, 471, 11, 12], [241, 475, 15, 12],
      [255, 467, 13, 10], [268, 459, 13, 10], [262, 481, 9, 7]] },
];
const TALL = [
  { box: [7, 805, 76, 924], stems: ['M32 895 Q31 869 31 849 L33 821', 'M30 875 Q39 859 48 853', 'M34 893 Q41 880 52 874'],
    leaves: [[33, 833, 7, 9], [29, 858, 9, 12], [42, 863, 9, 10], [45, 882, 12, 11], [56, 894, 9, 8]] },
  { box: [125, 887, 179, 955], stems: ['M144 931 Q138 915 140 904', 'M144 930 Q151 920 166 901', 'M145 931 Q145 913 149 896'],
    leaves: [[138, 911, 9, 10], [145, 899, 7, 10], [159, 906, 11, 8], [147, 924, 10, 9]] },
];

const unit = value => Math.max(0, Math.min(1, value));
const smooth = (a, b, value) => {
  const t = unit((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function foliageConfidence(r, g, b, br, bg, bb, stem, leaf, daylight = false) {
  const shadow = .2126 * (br - r) + .7152 * (bg - g) + .0722 * (bb - b);
  const warmth = r - Math.min(g, b);
  const warmthChange = warmth - (br - Math.min(bg, bb));
  const warmInk = smooth(9, 32, warmthChange) * smooth(12, 35, warmth);
  const paleInk = daylight ? smooth(5, 18, warmthChange) * smooth(6, 19, warmth)
    * smooth(145, 205, .2126 * br + .7152 * bg + .0722 * bb) : 0;
  const branchInk = smooth(13, 55, shadow);
  const budInk = smooth(27, 69, shadow);
  return Math.max(stem * branchInk, Math.max(stem, leaf) * warmInk,
    Math.max(stem, leaf * .7) * paleInk, leaf * budInk * .88);
}

export async function attachHomeCliffFoliage({ sharp, paint, rear, scene, shore, tone, width, height, daylight = false }) {
  const portrait = height > width;
  const sx = width / (portrait ? 887 : 1672);
  const sy = height / (portrait ? 1774 : 941);
  for (const { box, stems, leaves } of portrait ? TALL : WIDE) {
    const [ax, ay, bx, by] = box;
    const left = Math.round(ax * sx), top = Math.round(ay * sy);
    const w = Math.round(bx * sx) - left, h = Math.round(by * sy) - top;
    const guides = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"
      viewBox="${ax} ${ay} ${bx - ax} ${by - ay}" preserveAspectRatio="none">
      <rect x="${ax}" y="${ay}" width="${bx - ax}" height="${by - ay}" fill="black"/>
      ${leaves.map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#00ff00"/>`).join('')}
      ${stems.map(d => `<path d="${d}" stroke="#ff0000" stroke-width="5" stroke-linecap="round" fill="none"/>`).join('')}
    </svg>`)).removeAlpha().raw().toBuffer();
    const sample = Buffer.alloc(w * h * 3), mask = Buffer.alloc(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (y + top) * width + x + left, q = y * w + x, c = p * 3;
      paint.copy(sample, q * 3, c, c + 3);
      mask[q] = Math.max(guides[q * 3], guides[q * 3 + 1], shore[c + 2], shore[c], shore[c + 1], scene[p * 4], scene[p * 4 + 1]);
    }
    const paper = continueWallpaperPaper(sample, mask, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (y + top) * width + x + left, q = (y * w + x) * 3, i = p * 3, j = p * 4;
      const old = shore[i + 2] / 255;
      if (old > .94 || shore[i] || shore[i + 1] || scene[j] || scene[j + 1]) continue;
      const confidence = foliageConfidence(sample[q], sample[q + 1], sample[q + 2], paper[q], paper[q + 1], paper[q + 2],
        guides[q] / 255, guides[q + 1] / 255, daylight);
      if (confidence < .055) continue;
      let coverage = old;
      const lift = unit((rear[j + 3] - 128) / 127) * unit((scene[j + 3] * 2 - 255) / 255);
      for (let c = 0; c < 3; c++) {
        const observed = paperLinear[paint[i + c]];
        const correction = tone ? lift * (tone[i + c] - 128) / 510 : 0;
        const existing = registeredPaper(observed, paperLinear[rear[j + c]] + correction, old);
        const revealed = paperSrgb(existing + (paperLinear[paper[q + c]] - existing) * confidence);
        coverage = Math.max(coverage, minimumPaperCoverage(observed, paperLinear[revealed]));
        rear[j + c] = revealed;
        if (tone) tone[i + c] = 128;
      }
      shore[i + 2] = Math.ceil(coverage * 255);
    }
  }
}
