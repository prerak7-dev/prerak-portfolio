import { CASE_STUDIES_LAYER_GUIDES } from './case-studies-wallpaper-guides.mjs';
import { extendHorizonSky, extendSkyBehindSpires, registerPaintedCrest } from './wallpaper-horizon.mjs';
import { continueWallpaperPaper } from './wallpaper-paper-continuation.mjs';
import { fitPigmentMatte } from './wallpaper-pigment-matte.mjs';
import { minimumPaperCoverage, paperLinear } from './wallpaper-register-plates.mjs';

export async function registerCaseStudiesForeground({ sharp, paint, rear, scene, shore, tone, width, height, spring, light, highShore }) {
  const portrait = height > width;
  const { ground, groundView, landmark, springBranches } = CASE_STUDIES_LAYER_GUIDES[portrait ? 'portrait' : 'landscape'];
  const pixels = width * height;
  const gray = buffer => sharp(buffer, { raw: { width, height, channels: 1 } });
  const guide = (shape, blur) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"
    viewBox="0 0 ${groundView}" preserveAspectRatio="none">
    <rect width="100%" height="100%" fill="black"/>${shape}</svg>`)).removeAlpha().greyscale().blur(blur).raw().toBuffer();
  const rise = portrait && highShore ? 8 : 0;
  const [seed, towerSeed, branches] = await Promise.all([
    guide(`<path transform="translate(0 ${-rise})" fill="white" d="${ground}"/>`, 1.6),
    guide(`<path transform="translate(0 ${-rise})" fill="white" stroke="white" stroke-width=".75" stroke-linejoin="round" d="${landmark}"/>`, .8),
    spring ? guide(`<path transform="translate(0 ${-rise})" d="${springBranches}" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"/>`, 2) : null,
  ]);
  const towerSupport = await gray(towerSeed).erode(4).greyscale().raw().toBuffer();
  const tower = fitTowerEdge(paint, towerSeed, towerSupport, width, height, portrait);
  const horizon = registerPaintedCrest(paint, seed, width, height);
  includeDistantCrests(horizon, width, height, light);
  const skyEdge = horizon.horizon.map((y, x) => y - Math.round(height * .015 * Math.max(0, Math.min(1, (.81 - x / width) / .27))));
  const flat = Buffer.alloc(paint.length);
  const exclusion = Buffer.alloc(pixels);
  for (let p = 0; p < pixels; p++) {
    const i = p * 3, j = p * 4;
    rear.copy(flat, i, j, j + 3);
    const y = Math.floor(p / width);
    exclusion[p] = Math.max(y >= skyEdge[p % width] ? 255 : 0, tower[p], branches?.[p] ?? 0);
  }
  const guarded = await gray(exclusion).threshold(20).erode(9).greyscale().raw().toBuffer();
  const revealed = continueWallpaperPaper(flat, guarded, width, height);
  // The rear painting was authored without the satellite. Continue its
  // weather under the new shore, not the original satellite's glowing rim.
  extendHorizonSky(flat, revealed, Buffer.alloc(pixels), width, height,
    { ...horizon, horizon: skyEdge, matte: exclusion });
  extendSkyBehindSpires(flat, revealed, tower, width, height, horizon);

  let springInk;
  if (branches) {
    const support = await gray(branches).blur(2.5).greyscale().raw().toBuffer();
    springInk = fitPigmentMatte({ paint, backing: revealed, seed: branches, support, width, height,
      core: Buffer.alloc(pixels), });
  }
  const deep = Math.round(height * .075);
  for (let p = 0; p < pixels; p++) {
    const i = p * 3, j = p * 4;
    const y = Math.floor(p / width), x = p % width;
    const upperCrest = ridgePigment(paint, revealed, i, y, skyEdge[x], horizon.horizon[x]);
    const coverage = Math.max(horizon.matte[p], tower[p], springInk?.[p] ?? 0, upperCrest);
    shore[i] = 0;
    shore[i + 1] = 0;
    shore[i + 2] = coverage;
    scene[j] = Math.min(scene[j], 255 - coverage);
    scene[j + 1] = 0;
    scene[j + 2] = 0;
    if (!coverage || y > horizon.horizon[x] + deep) continue;
    revealed.copy(rear, j, i, i + 3);
    if (tone) tone.fill(128, i, i + 3);
  }
}

function ridgePigment(paint, sky, i, y, upper, lower) {
  if (y < upper || y >= lower) return 0;
  // Follow the dark ink of the distant hills, not the lighter cloud bands
  // within this search strip. Only move pixels that differ from clean sky.
  const shade = .2126 * (sky[i] - paint[i]) + .7152 * (sky[i + 1] - paint[i + 1]) + .0722 * (sky[i + 2] - paint[i + 2]);
  if (shade < 9) return 0;
  let coverage = 0;
  for (let c = 0; c < 3; c++) coverage = Math.max(coverage, minimumPaperCoverage(paperLinear[paint[i + c]], paperLinear[sky[i + c]]));
  const feather = Math.min(1, (y - upper) / 4) * Math.min(1, (shade - 9) / 14);
  return Math.ceil(255 * coverage * feather);
}

function includeDistantCrests({ horizon, matte }, width, height, light) {
  const fringe = Math.max(3, Math.round(height * .005));
  for (let x = 0; x < width; x++) {
    const coast = Math.max(0, Math.min(1, (.86 - x / width) / .27));
    const farHills = coast * coast * (3 - 2 * coast);
    const original = horizon[x];
    // Very faint distant crests sit above the strongest contrast picked by
    // the ridge tracker. Keep them with the land, tapering at the satellite.
    horizon[x] -= Math.round(height * (.002 + farHills * (light ? .015 : .010)));
    for (let y = horizon[x] - fringe; y <= original; y++) {
      const t = Math.max(0, Math.min(1, (y - horizon[x] + fringe) / fringe));
      matte[y * width + x] = Math.max(matte[y * width + x], Math.round(255 * t * t * (3 - 2 * t)));
    }
  }
}

function fitTowerEdge(paint, seed, support, width, height, portrait) {
  const matte = Buffer.from(seed);
  const center = Math.round(width * (portrait ? .707 : .770));
  const span = Math.round(width * (portrait ? .018 : .009));
  for (let y = Math.floor(height * .79); y < Math.ceil(height * .91); y++) {
    const row = y * width;
    const left = row + center - span, right = row + center + span;
    for (let p = left + 1; p < right; p++) {
      if (support[p] <= seed[p]) continue;
      const t = (p - left) / (right - left);
      let contrast = 0;
      for (let c = 0; c < 3; c++) {
        const paper = paint[left * 3 + c] * (1 - t) + paint[right * 3 + c] * t;
        contrast = Math.max(contrast, Math.abs(paint[p * 3 + c] - paper));
      }
      // Keep fine tower pixels lit on either side; don't move the whole
      // painted background patch around the thin silhouette.
      const pigment = Math.max(0, Math.min(1, (contrast - 10) / 44));
      matte[p] = Math.round(seed[p] + (support[p] - seed[p]) * pigment * pigment * (3 - 2 * pigment));
    }
  }
  return matte;
}
