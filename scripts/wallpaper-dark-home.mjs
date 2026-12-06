import { matchRearTone } from './wallpaper-rear-tone.mjs';
import { minimumPaperCoverage, paperLinear, paperSrgb } from './wallpaper-register-plates.mjs';
import { continuePaintBehindCliff, continuePaintBehindTraveler, fitHomeCliff } from './home-wallpaper-cliff.mjs';
import { attachHomeCliffFoliage } from './home-wallpaper-foliage.mjs';

const unit = value => Math.max(0, Math.min(1, value));

export async function refineDarkHome({ sharp, paint, rear, scene, shore, tone, width, height }) {
  const count = width * height;
  const raw = { width, height, channels: 1 };
  const mountain = Buffer.alloc(count), legacyCliff = Buffer.alloc(count), occupied = Buffer.alloc(count);
  const rearColor = Buffer.alloc(paint.length);
  for (let p = 0; p < count; p++) {
    const rgb = p * 3, rgba = p * 4;
    mountain[p] = scene[rgba + 2];
    legacyCliff[p] = shore[rgb + 2];
    occupied[p] = Math.max(shore[rgb], shore[rgb + 1], scene[rgba], scene[rgba + 1]);
    const strength = unit((rear[rgba + 3] - 128) / 127) * unit((scene[rgba + 3] * 2 - 255) / 255);
    for (let c = 0; c < 3; c++) {
      rearColor[rgb + c] = paperSrgb(unit(paperLinear[rear[rgba + c]] + strength * (tone[rgb + c] - 128) / 510));
    }
  }
  const shoulder = (seed, radius) => sharp(seed, { raw }).threshold(22).erode(radius).blur(4)
    .greyscale().raw().toBuffer();
  const fitted = fitHomeCliff(paint, legacyCliff, width, height);
  const cliff = fitted.face;
  const [terrainSupport, cliffSupport] = await Promise.all([
    shoulder(mountain, height > width ? 20 : 16), shoulder(cliff, 5),
  ]);
  const guard = occupied.map((value, p) => Math.max(value, cliff[p], legacyCliff[p]));
  const matched = matchRearTone({ paint, clean: rearColor, guard, width, height });
  continuePaintBehindCliff(paint, matched, occupied, width, fitted);
  const traveler = continuePaintBehindTraveler(paint, matched, occupied, cliff, width, height);
  for (let p = 0; p < count; p++) {
    const rgb = p * 3, rgba = p * 4;
    shore[rgb + 2] = cliff[p];
    if (!cliffSupport[p] || !cliff[p]) continue;
    const t = unit((cliffSupport[p] - 3) / 166);
    const otherClear = (1 - shore[rgb] / 255) * (1 - shore[rgb + 1] / 255)
      * (1 - scene[rgba] / 255) * (1 - scene[rgba + 1] / 255);
    const strength = unit((rear[rgba + 3] - 128) / 127) * unit((scene[rgba + 3] * 2 - 255) / 255);
    let need = 0;
    for (let c = 0; c < 3; c++) {
      const target = paperLinear[matched[rgb + c]];
      rear[rgba + c] = paperSrgb(paperLinear[rear[rgba + c]] * (1 - t) + target * t);
      tone[rgb + c] = Math.round(128 + (tone[rgb + c] - 128) * (1 - t));
      const revealed = unit(paperLinear[rear[rgba + c]] + strength * (tone[rgb + c] - 128) / 510);
      need = Math.max(need, minimumPaperCoverage(paperLinear[paint[rgb + c]], revealed));
    }
    if (otherClear > 0) {
      const prior = cliff[p] / 255;
      const required = Math.max(prior, 1 - (1 - need) / otherClear);
      // Only reinforce pigment belonging to the cliff. Extending this
      // correction beyond its silhouette pulls another slice of valley up.
      const edgeWeight = Math.max(traveler[p] / 255, unit((prior - .13) / .67));
      shore[rgb + 2] = Math.ceil(255 * (prior + (required - prior) * t * edgeWeight));
    }
  }
  await attachHomeCliffFoliage({ sharp, paint, rear, scene, shore, tone, width, height });
  return terrainSupport;
}
