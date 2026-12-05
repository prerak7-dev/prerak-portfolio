import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { HOME_LAYER_GUIDES } from './home-wallpaper-guides.mjs';
import { CASE_STUDIES_LAYER_GUIDES } from './case-studies-wallpaper-guides.mjs';
import { fitPigmentMatte } from './wallpaper-pigment-matte.mjs';
import { matchRearTone } from './wallpaper-rear-tone.mjs';
import { registerGateBacking } from './wallpaper-gate-backing.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const backing = process.argv[2];
if (!backing) throw new Error('Pass a generated clean plate as the first argument.');
const portrait = process.argv.includes('--portrait');
const appearance = process.argv.includes('--dark') ? 'dark' : 'light';
const expanded = process.argv.includes('--expanded');
const systems = process.argv.includes('--case-studies');
const name = systems ? 'systems' : 'home';
const orientation = portrait ? '/portrait' : '';
const linear = Float64Array.from({ length: 256 }, (_, value) => {
  const s = value / 255;
  return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
});
const skyPath = process.argv.find(arg => arg.startsWith('--sky='))?.slice('--sky='.length);
const authoredSeason = process.argv.find(arg => arg.startsWith('--season='))?.slice('--season='.length);
const seasons = ['default', 'fall', 'spring', 'winter'];
if (authoredSeason && !seasons.includes(authoredSeason)) throw new Error('Unknown authored season.');
if (expanded && !systems && !skyPath) throw new Error('Expanded Home requires its registered --sky=<path> backing.');

// The source painting is the foreground color plate. These traced contours
// retain its original pixels and separate the two banks into matte channels.
const landscapePaths = `
<rect width="1672" height="941" fill="black"/>
<path fill="#008400" d="M1408 813 1459 766 1500 722 1509 663 1534 619 1582 574 1638 547 1672 534V715L1548 804 1481 846Z"/>
<path fill="#ff0000" d="M0 743 10 742 26 749 43 742 54 754 64 757 72 769 81 779 84 795 94 789 100 811 112 822 126 816 144 806 154 809 166 793 178 794 192 807 212 807 223 820 235 836 256 843 264 855 284 855 298 870 317 869 327 885 338 881 348 890 364 897 377 915 414 927 445 941H0Z"/>
<path fill="#00ff00" d="M1173 941 1205 921 1226 925 1238 911 1247 896 1264 884 1276 861 1292 846 1310 853 1320 872 1335 874 1350 857 1371 831 1387 833 1406 808 1416 802 1433 806 1445 813 1462 817 1476 804 1499 798 1520 781 1534 776 1557 755 1577 736 1592 729 1606 711 1627 712 1646 688 1672 662V941Z"/>`;
const portraitPaths = `
<rect width="887" height="1774" fill="black"/>
<path fill="#008400" d="M685 1664 725 1591 753 1551 782 1522 771 1490 744 1453 733 1417 744 1382 773 1342 797 1301 812 1255 830 1213 887 1187V1530L799 1605 736 1686Z"/>
<path fill="#ff0000" d="M0 1337 12 1334 22 1342 32 1351 42 1372 58 1382 63 1396 64 1429 61 1464 63 1494 76 1509 88 1527 104 1521 114 1526 128 1528 135 1542 140 1564 160 1561 176 1555 186 1542 209 1534 225 1536 242 1550 252 1578 278 1586 290 1603 276 1617 249 1622 214 1620 187 1625 170 1638 199 1645 217 1654 231 1640 255 1641 269 1650 282 1657 301 1681 324 1688 344 1701 364 1706 388 1726 395 1744 420 1774H0Z"/>
<path fill="#00ff00" d="M450 1774 476 1755 497 1749 516 1754 535 1738 552 1745 572 1729 596 1722 615 1719 627 1705 643 1701 662 1678 683 1680 694 1665 714 1658 722 1633 735 1611 730 1587 749 1564 774 1544 797 1534 817 1516 837 1490 846 1430 868 1410 887 1395V1774Z"/>`;
const ramp = (a, b, value) => {
  const x = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

const source = (season) => `public/cinematic/painted-v1/${season}/${appearance}${orientation}/${name}.webp`;
const reference = await sharp(source('default')).removeAlpha().toColourspace('srgb').raw().toBuffer();

function matchSeason(clean, target) {
  const sums = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < reference.length; i += 33) {
    const delta = [target[i] - reference[i], target[i + 1] - reference[i + 1], target[i + 2] - reference[i + 2]];
    if (delta.some(value => Math.abs(value) > 42)) continue;
    const bucket = sums[Math.floor((reference[i] + reference[i + 1] + reference[i + 2]) / 48)];
    bucket[3]++;
    for (let c = 0; c < 3; c++) bucket[c] += delta[c];
  }
  for (let i = 0; i < clean.length; i += 3) {
    const bucket = sums[Math.floor((clean[i] + clean[i + 1] + clean[i + 2]) / 48)];
    for (let c = 0; c < 3; c++) clean[i + c] = Math.round(Math.max(0, Math.min(255, clean[i + c] + bucket[c] / Math.max(1, bucket[3]))));
  }
}

for (const season of authoredSeason ? [authoredSeason] : process.argv.includes('--all-seasons') ? seasons : ['default']) {
  const out = `public/cinematic/wallpaper-v${expanded ? 2 : 1}/${season}/${appearance}${orientation}`;
  const original = source(season);
  const { width, height } = await sharp(original).metadata();
  await mkdir(out, { recursive: true });
  const { size, scene, darkScene, cliff, valley, reflection, traveler, nightTraveler, near: nearGuides } = (systems ? CASE_STUDIES_LAYER_GUIDES : HOME_LAYER_GUIDES)[portrait ? 'portrait' : 'landscape'];
  const guide = (shapes, blur) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size}" width="${width}" height="${height}">
  <rect width="100%" height="100%" fill="black"/>${shapes}</svg>`)).removeAlpha().blur(blur).raw().toBuffer();
  const [paint, clean, near, mid, cliffGuide, sky, valleyGuide, reflectionGuide] = await Promise.all([
    sharp(original).removeAlpha().toColourspace('srgb').raw().toBuffer(),
    sharp(backing).resize(width, height, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer(),
    guide(nearGuides ?? (portrait ? portraitPaths : landscapePaths), portrait ? 13 : 11),
    expanded ? guide(appearance === 'dark' && darkScene ? darkScene : scene, systems ? 4 : portrait ? 10 : 8) : null,
    expanded && cliff ? guide(cliff + (appearance === 'dark' ? nightTraveler : traveler), portrait ? 8 : 7) : null,
    skyPath ? sharp(skyPath).resize(width, height, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer() : null,
    skyPath ? guide(valley, portrait ? 18 : 13) : null,
    expanded && reflection ? guide(reflection, portrait ? 37 : 24) : null,
  ]);
  if (season !== 'default' && !authoredSeason) matchSeason(clean, paint);
  if (season !== 'default' && sky) matchSeason(sky, paint);
  const raster = value => sharp(value, { raw: { width, height, channels: 3 } });
  const occlusions = expanded ? Buffer.alloc(width * height) : null;
  const gateStone = expanded && !systems && appearance === 'dark' ? Buffer.alloc(width * height) : null;
  for (let i = 0; i < near.length; i += 3) {
    const difference = Math.max(Math.abs(paint[i] - clean[i]), Math.abs(paint[i + 1] - clean[i + 1]), Math.abs(paint[i + 2] - clean[i + 2]));
    const trimap = (value, force = 196) => Math.round(255 * Math.max(
      force < 250 ? ramp(force, 250, value) : 0,
      ramp(12, 85, value) * ramp(20, 80, difference),
    ));
    near[i] = trimap(near[i]);
    near[i + 1] = trimap(near[i + 1]);
    if (!expanded) continue;
    if (cliffGuide) {
      // The nearer bank owns its visible pixels; behind it the cliff fades
      // naturally into lake mist instead of ending on a diagonal border.
      const cliffOpacity = Math.max(ramp(175, 248, cliffGuide[i]),
        ramp(15, 126, cliffGuide[i]) * ramp(12, 67, difference));
      near[i + 2] = Math.round(255 * cliffOpacity * (1 - near[i] / 255));
    }
    const rim = mid[i];
    mid[i] = trimap(rim, systems ? 175 : 256);
    // A reflection belongs to the gate's plane but doesn't have a silhouette.
    // Feather its pigment into the water instead of moving a polygon of lake.
    const stone = Math.max(ramp(120, 240, mid[i + 1]), ramp(12, 120, mid[i + 1]) * ramp(24, 92, difference));
    if (gateStone) gateStone[i / 3] = Math.round(stone * 255);
    const wash = reflectionGuide ? ramp(18, 224, reflectionGuide[i]) : 0;
    // The night backing retains the native islands and horizontal ripples.
    // Don't pull that water along with the gate; only carry its own wash.
    const reflectedPigment = wash * (appearance === 'dark'
      ? ramp(11, 74, difference) : (.72 + .28 * ramp(6, 62, difference)));
    mid[i + 1] = Math.round(255 * Math.max(stone, reflectedPigment));
    // Include the painted glow in the old-position clean-out without
    // thickening the silhouette that moves with the satellite.
    if (valleyGuide) {
      const shape = valleyGuide[i];
      const terrainDifference = Math.max(Math.abs(clean[i] - sky[i]), Math.abs(clean[i + 1] - sky[i + 1]), Math.abs(clean[i + 2] - sky[i + 2]));
      mid[i + 2] = Math.round(255 * Math.max(ramp(165, 248, shape), ramp(12, 125, shape) * ramp(14, 70, terrainDifference)));
    } else {
      mid[i + 2] = Math.round(255 * ramp(5, 70, rim) * ramp(30, 78, difference)) * (1 - mid[i + 1] / 255);
    }
    const foreground = Math.max(near[i], near[i + 1], near[i + 2], mid[i], mid[i + 1], valleyGuide ? 0 : mid[i + 2]);
    occlusions[i / 3] = Math.round(255 * ramp(10, 47, foreground));
  }
  const gateBacking = gateStone ? await registerGateBacking({
    sharp, paint, clean, near, scene: mid, stone: gateStone, width, height,
  }) : null;
  if (expanded) {
    // Raster guides assign ownership and provide opaque samples. Refit each
    // boundary against its own clean backing at the source painting's size.
    const planes = [[near, 0], [near, 1], [mid, 0]];
    if (!systems) planes.push([near, 2], [mid, 1], [mid, 2, sky]);
    for (const [atlas, channel, terrainBacking] of planes) {
      const seed = Buffer.alloc(width * height);
      for (let pixel = 0; pixel < seed.length; pixel++) seed[pixel] = atlas[pixel * 3 + channel];
      const raw = { width, height, channels: 1 };
      const [support, core] = await Promise.all([
        sharp(seed, { raw }).blur(portrait ? 7 : 6).greyscale().raw().toBuffer(),
        // Shrink the white seed to keep the traced boundary out of the set
        // of known opaque pigment, even where the guide was drawn solid.
        sharp(seed, { raw }).threshold(248).dilate(5).greyscale().raw().toBuffer(),
      ]);
      const plate = atlas === mid && channel === 1 ? gateBacking?.registered : null;
      const matte = fitPigmentMatte({
        paint: terrainBacking ? clean : paint, backing: terrainBacking || plate || clean, seed, core, support, width, height,
      });
      for (let pixel = 0; pixel < seed.length; pixel++) {
        atlas[pixel * 3 + channel] = matte[pixel];
        if (!terrainBacking) occlusions[pixel] = Math.max(occlusions[pixel], Math.round(255 * ramp(10, 47, matte[pixel])));
      }
    }
  }
  await raster(near).webp({ lossless: true }).toFile(`${out}/${name}-shore-mattes.webp`);
  if (gateBacking) {
    const atlas = Buffer.alloc(width * height * 4);
    for (let p = 0; p < gateStone.length; p++) {
      mid.copy(atlas, p * 4, p * 3, p * 3 + 3);
      atlas[p * 4 + 3] = 255 - Math.round(gateBacking.contact[p] / 2);
    }
    await sharp(atlas, { raw: { width, height, channels: 4 } }).webp({ lossless: true })
      .toFile(`${out}/${name}-scene-mattes.webp`);
  } else if (expanded) await raster(mid).webp({ lossless: true }).toFile(`${out}/${name}-scene-mattes.webp`);
  if (expanded) {
    // Restore the whole occluded patch, not just the subject alpha. The
    // generous overlap covers the penumbra and baked reflections before
    // fading into untouched, original rear scenery.
    // The guard is broad and feathered, so compute its support on a smaller
    // image. Sharp's erosion expands white (black is its foreground).
    const guardWidth = Math.ceil(width / 4), guardHeight = Math.ceil(height / 4);
    const small = await sharp(occlusions, { raw: { width, height, channels: 1 } })
      .resize(guardWidth, guardHeight, { fit: 'fill' }).greyscale().raw().toBuffer();
    const expandedGuard = await sharp(small, { raw: { width: guardWidth, height: guardHeight, channels: 1 } })
      .erode(portrait ? 10 : 9).blur(portrait ? 4.5 : 3.75).greyscale().raw().toBuffer();
    const guard = await sharp(expandedGuard, { raw: { width: guardWidth, height: guardHeight, channels: 1 } })
      .resize(width, height, { fit: 'fill' }).greyscale().raw().toBuffer();
    const plate = gateBacking?.registered ?? clean;
    const registered = appearance === 'dark' ? matchRearTone({ paint, clean: plate, guard, width, height }) : plate;
    const rear = Buffer.alloc(width * height * 4);
    for (let pixel = 0; pixel < guard.length; pixel++) {
      const mix = ramp(9, 207, guard[pixel]);
      const from = pixel * 3;
      const to = pixel * 4;
      for (let c = 0; c < 3; c++) rear[to + c] = Math.round(paint[from + c] + (plate[from + c] - paint[from + c]) * mix);
      // Keep alpha above zero so the image decoder retains the rear color
      // everywhere. The shader decodes this channel as restoration strength.
      rear[to + 3] = Math.round(128 + 127 * mix);
    }
    await sharp(rear, { raw: { width, height, channels: 4 } }).webp({ quality: 93, alphaQuality: 100 })
      .toFile(`${out}/${name}-rear-plate.webp`);
    if (appearance === 'dark') {
      // Store the tone adjustment separately so it lights the exposed rear
      // surface but never participates in foreground ink extraction.
      const tone = Buffer.alloc(clean.length);
      for (let i = 0; i < tone.length; i++) {
        tone[i] = Math.round(Math.max(0, Math.min(255, 128 + 510 * (linear[registered[i]] - linear[plate[i]]))));
      }
      await raster(tone).resize(guardWidth, guardHeight, { fit: 'fill' }).webp({ lossless: true })
        .toFile(`${out}/${name}-rear-tone.webp`);
    }
  } else await raster(clean).webp({ quality: 92 }).toFile(`${out}/${name}-clean-water.webp`);
  if (sky) await raster(sky).webp({ quality: 90 }).toFile(`${out}/${name}-clean-sky.webp`);
}
