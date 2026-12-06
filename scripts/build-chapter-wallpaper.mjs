import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { CHAPTER_WALLPAPER_GUIDES, UNIFIED_LANDSCAPE_CHAPTERS } from './chapter-wallpaper-guides.mjs';
import { continueWallpaperPaper } from './wallpaper-paper-continuation.mjs';
import { fitPigmentMatte } from './wallpaper-pigment-matte.mjs';
import { registerWallpaperPlates } from './wallpaper-register-plates.mjs';
import { extendFieldSky, registerFieldHorizon } from './wallpaper-field-horizon.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const argument = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.split('=')[1];
const moonFile = new URL('../src/data/chronologyMoonRegistration.js', import.meta.url);
const moonRegistry = { ...(await import(moonFile.href).catch(error => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return {};
})).CHRONOLOGY_MOONS };
let wroteMoon = false;

function fitMoonRim(paint, width, height, portrait) {
  const x = Math.round(width * (portrait ? .247 : .103));
  const y = Math.round(height * (portrait ? .409 : .436));
  const radius = Math.round(width * (portrait ? .057 : .027));
  const directions = Array.from({ length: 48 }, (_, index) => {
    const theta = index * Math.PI / 24;
    return [Math.cos(theta), Math.sin(theta)];
  });
  let best = { score: -Infinity, cx: x, cy: y, r: radius };
  for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) for (let dr = -4; dr <= 4; dr++) {
    const cx = x + dx, cy = y + dy, r = radius + dr;
    let score = -(dx * dx + dy * dy + dr * dr) * .4;
    for (const [u, v] of directions) {
      const a = 3 * (Math.round(cy + v * (r - 1.6)) * width + Math.round(cx + u * (r - 1.6)));
      const b = 3 * (Math.round(cy + v * (r + 1.6)) * width + Math.round(cx + u * (r + 1.6)));
      score += Math.min(90, Math.abs(paint[a] - paint[b]) + .8 * Math.abs(paint[a + 1] - paint[b + 1]));
    }
    if (score > best.score) best = { score, cx, cy, r };
  }
  const mask = Buffer.alloc(width * height);
  const { cx, cy, r } = best;
  for (let py = cy - r - 2; py <= cy + r + 2; py++) for (let px = cx - r - 2; px <= cx + r + 2; px++) {
    mask[py * width + px] = Math.round(255 * Math.max(0, Math.min(1, (r + 2 - Math.hypot(px - cx, py - cy)) / 2)));
  }
  return { mask, region: [cx / width, cy / height, r / width, r / height].map(value => Number(value.toFixed(7))) };
}

async function renderChapter(key, name, portrait) {
  const output = `public/cinematic/wallpaper-v3/${key}`;
  const original = await readFile(`public/cinematic/painted-v1/${key}/${name}.webp`);
  const { data: paint, info: { width, height } } = await sharp(original).removeAlpha().toColourspace('srgb')
    .raw().toBuffer({ resolveWithObject: true });
  const pixels = width * height;
  const raw = { width, height, channels: 1 };
  const gray = buffer => sharp(buffer, { raw });
  const paths = CHAPTER_WALLPAPER_GUIDES[name][portrait ? 'tall' : 'wide'];
  const viewBox = portrait ? '225 450' : '500 281';
  const seeds = await Promise.all(paths.map(path => sharp(Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${viewBox}" preserveAspectRatio="none">
      <rect width="100%" height="100%" fill="black"/><path fill="white" d="${path}"/>
    </svg>`,
  )).removeAlpha().greyscale().blur(2).raw().toBuffer()));
  const unified = UNIFIED_LANDSCAPE_CHAPTERS.has(name);
  const fieldHorizon = name === 'field' ? registerFieldHorizon(paint, seeds[2], width, height) : null;
  if (fieldHorizon) seeds[2] = fieldHorizon.matte;
  if (unified) {
    // Do not retain a copy of the landscape in the celestial matte where
    // its silhouette touches the horizon.
    for (let p = 0; p < pixels; p++) seeds[0][p] = Math.min(seeds[0][p], 255 - seeds[2][p]);
  }
  const lunar = name === 'chronology' ? fitMoonRim(paint, width, height, portrait) : null;
  const moon = lunar?.mask;
  if (lunar) { moonRegistry[key] = lunar.region; wroteMoon = true; }
  const excluded = Buffer.alloc(pixels);
  for (let p = 0; p < pixels; p++) excluded[p] = Math.max(moon?.[p] ?? 0, ...seeds.map(seed => seed[p]));
  // Extend past the drawn edge so a few original brush flecks cannot leak
  // into the rear plate. Only the strip exposed by parallax is ever visible.
  const guarded = await gray(excluded).threshold(18).erode(9).greyscale().raw().toBuffer();
  const restored = continueWallpaperPaper(paint, guarded, width, height);
  if (fieldHorizon) extendFieldSky(paint, restored, seeds[0], width, height, fieldHorizon);
  const layers = [];
  for (const [index, seed] of seeds.entries()) {
    if (!paths[index] || (fieldHorizon && index === 2)) { layers.push(seed); continue; }
    const [core, support] = await Promise.all([
      gray(seed).threshold(246).dilate(3).greyscale().raw().toBuffer(),
      gray(seed).blur(3).greyscale().raw().toBuffer(),
    ]);
    const fitted = fitPigmentMatte({ paint, backing: restored, seed, core, support, width, height });
    if (lunar && index === 0) {
      // The ribbon includes translucent ink around its golden threads. A
      // soft registered transition keeps the entire arc from reading as a cutout.
      const envelope = await gray(seed).blur(portrait ? 10 : 8).greyscale().raw().toBuffer();
      for (let p = 0; p < pixels; p++) {
        const edge = Math.max(0, Math.min(1, (envelope[p] - 20) / 178));
        fitted[p] = Math.round(fitted[p] * edge * edge * (3 - 2 * edge));
      }
    }
    layers.push(fitted);
  }
  const scene = Buffer.alloc(pixels * 4);
  const shore = Buffer.alloc(pixels * 3);
  const rear = Buffer.alloc(pixels * 4);
  for (let p = 0; p < pixels; p++) {
    const i = p * 3, j = p * 4;
    scene[j] = unified ? Math.min(layers[0][p], 255 - layers[2][p]) : layers[0][p];
    scene[j + 1] = layers[1][p]; scene[j + 2] = moon?.[p] ?? 0; scene[j + 3] = 255;
    shore[i] = layers[3][p]; shore[i + 1] = layers[4][p]; shore[i + 2] = layers[2][p];
    rear[j] = restored[i]; rear[j + 1] = restored[i + 1]; rear[j + 2] = restored[i + 2]; rear[j + 3] = 255;
  }
  const { backing } = registerWallpaperPlates({ paint, rear, scene, shore, delta: true });
  const sceneRgb = Buffer.alloc(pixels * 3);
  for (let p = 0; p < pixels; p++) {
    const i = p * 3, j = p * 4;
    sceneRgb[i] = scene[j]; sceneRgb[i + 1] = scene[j + 1]; sceneRgb[i + 2] = scene[j + 2];
  }
  await mkdir(output, { recursive: true });
  const write = async (buffer, channels, suffix) => {
    const encoded = await sharp(buffer, { raw: { width, height, channels } })
      .webp({ lossless: true, effort: 4 }).toBuffer();
    await writeFile(`${output}/${name}-${suffix}.webp`, encoded);
  };
  await Promise.all([write(backing, 4, 'paper-delta'), write(sceneRgb, 3, 'scene-mattes'), write(shore, 3, 'shore-mattes')]);
  console.log(`${key}/${name}`);
}

for (const season of ['default', 'fall', 'spring', 'winter'].filter(value => !argument('season') || argument('season') === value)) {
  for (const mode of ['light', 'dark'].filter(value => !argument('mode') || argument('mode') === value)) {
    for (const portrait of [false, true]) {
      for (const name of Object.keys(CHAPTER_WALLPAPER_GUIDES).filter(value => !argument('scene') || argument('scene') === value)) {
        await renderChapter(`${season}/${mode}${portrait ? '/portrait' : ''}`, name, portrait);
      }
    }
  }
}

if (wroteMoon) await writeFile(moonFile,
  `// Generated by scripts/build-chapter-wallpaper.mjs. Coordinates follow the registered source art.\nexport const CHRONOLOGY_MOONS = ${JSON.stringify(moonRegistry, null, 2)};\n`);
