import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { SEASONS } from '../src/data/themeAppearance.js';
import { MERIDIAN_DAY_ECLIPSE_TEXTURE, MERIDIAN_ECLIPSE, MERIDIAN_ECLIPSE_RIMS, MERIDIAN_ECLIPSE_RISE, MERIDIAN_ECLIPSE_TEXTURE, meridianEclipseAsset, meridianEclipseSkyWeight } from '../src/data/meridianHome.js';
import { paperLinear, paperSrgb, registerWallpaperPlates } from './wallpaper-register-plates.mjs';
import { rebuildMeridianLayers, removeGateAfterimage } from './meridian-layer-rebuild.mjs';
import { restoreMountainBehindGate } from './meridian-mountain-repair.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const args = process.argv.slice(2);
const selected = args.find(arg => arg.startsWith('--season='))?.slice(9);
const appearance = args.find(arg => arg.startsWith('--appearance='))?.slice(13);
const eclipseOnly = args.includes('--eclipse-only');
const unit = value => Math.max(0, Math.min(1, value));
const mix = (a, b, weight) => a + (b - a) * weight;
const DAY_GOLD = [1, .62, .23], DAY_HALO = [.14, .064, .012];
function smooth(a, b, value) {
  const t = unit((value - a) / (b - a));
  return t * t * (3 - 2 * t);
}

async function build(season, mode, portrait) {
  const key = `${season}/${mode}${portrait ? '/portrait' : ''}`;
  const art = `public/cinematic/painted-v1/${key}`;
  const layers = `public/cinematic/wallpaper-v3/${key}`;
  const clean = `public/cinematic/wallpaper-v2/${key}`;
  const { width, height } = await sharp(`${art}/home.webp`).metadata();
  const read = async (path, channels) => {
    const image = sharp(path).toColourspace('srgb').resize(width, height, { fit: 'cover' });
    if (channels === 4) image.ensureAlpha();
    else image.removeAlpha();
    return image.raw().toBuffer();
  };
  const write = async (file, buffer, channels, lossless = true) => writeFile(file,
    await sharp(buffer, { raw: { width, height, channels } }).webp({ lossless, quality: 97, effort: 4 }).toBuffer());
  if (eclipseOnly) {
    const [paint, sky, backing, scene] = await Promise.all([
      read(`${layers}/home-meridian-without-eclipse.webp`, 3), read(`${layers}/home-meridian-clean-sky.webp`, 3),
      read(`${layers}/home-meridian-rear-plate.webp`, 4), read(`${layers}/home-meridian-scene-mattes.webp`, 4),
    ]);
    const flat = await paintStaticEclipse(paint, sky, backing, scene, width, height, season, mode, portrait);
    await write(`${art}/home-meridian.webp`, flat, 3, false);
    console.log(`${key} (eclipse only)`);
    return;
  }
  const [paint, rear, restored, sourceSky, scene, shore, geometry] = await Promise.all([
    read(`${art}/home.webp`, 3), read(`${layers}/home-rear-plate.webp`, 4), read(`${clean}/home-rear-plate.webp`, 4),
    read(`${clean}/home-clean-sky.webp`, 3), read(`${layers}/home-scene-mattes.webp`, 4),
    read(`${layers}/home-shore-mattes.webp`, 3), read(`${art}/geometry/home.webp`, 3),
  ]);
  if (mode === 'dark' && (portrait || season === 'fall' || season === 'spring')) {
    const neutral = portrait ? null : await read('public/cinematic/wallpaper-v2/default/dark/home-rear-plate.webp', 4);
    removeGateAfterimage(restored, neutral, width, height, portrait);
  }
  if (mode === 'dark') {
    const donorMode = season === 'winter' ? 'light' : 'dark';
    const cleanRidge = await read(`public/cinematic/wallpaper-v2/winter/${donorMode}${portrait ? '/portrait' : ''}/home-rear-plate.webp`, 4);
    restoreMountainBehindGate(restored, cleanRidge, width, height, portrait);
  }
  const { sky } = await rebuildMeridianLayers({ sharp, paint, rear, restored, sourceSky, scene, shore, geometry,
    width, height, portrait, day: mode === 'light' });
  const { backing, skyBacking } = registerWallpaperPlates({ paint, rear, scene, shore, sky });
  const flat = await paintStaticEclipse(paint, skyBacking, backing, scene, width, height, season, mode, portrait);
  await mkdir(`${art}/geometry`, { recursive: true });
  await Promise.all([
    write(`${art}/home-meridian.webp`, flat, 3, false),
    write(`${layers}/home-meridian-without-eclipse.webp`, paint, 3),
    write(`${art}/geometry/home-meridian.webp`, geometry, 3),
    write(`${layers}/home-meridian-rear-plate.webp`, backing, 4),
    write(`${layers}/home-meridian-clean-sky.webp`, skyBacking, 3, false),
    write(`${layers}/home-meridian-scene-mattes.webp`, scene, 4),
    write(`${layers}/home-meridian-shore-mattes.webp`, shore, 3),
  ]);
  console.log(key);
}

// Match the shader's initial pose for loading, reduced motion and WebGL
// fallback. The renderable foreground and rear plates contain no disk.
async function paintStaticEclipse(paint, sky, backing, scene, width, height, season, mode, portrait) {
  const day = mode === 'light';
  const facePath = meridianEclipseAsset(day ? `${season}-light` : season, portrait);
  const { data: texture, info } = await sharp(`public/${facePath}`).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const output = Buffer.from(paint);
  const rim = MERIDIAN_ECLIPSE_RIMS[season];
  const [cx, cy, rx, ry] = MERIDIAN_ECLIPSE[portrait ? 'portrait' : 'wide'];
  const { radius, phase } = day ? MERIDIAN_DAY_ECLIPSE_TEXTURE : MERIDIAN_ECLIPSE_TEXTURE;
  const cos = Math.cos(phase) * radius, sin = Math.sin(phase) * radius;
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const v = (j + .5) / height, p = j * width + i, a = p * 4, s = p * 3;
    const x = ((i + .5) / width - cx) / rx, y = (v - cy - MERIDIAN_ECLIPSE_RISE) / ry;
    const r = Math.hypot(x, y);
    if (r > 1.16) continue;
    const clear = meridianEclipseSkyWeight(scene[a + 2] / 255, day) * (1 - (backing[a + 3] - 128) / 127);
    if (clear <= 0) continue;
    const radial = Math.max(.02, r);
    const sun = smooth(-.57, .97, (x - .72 * y) / radial);
    const side = sun ** 4;
    const aa = Math.max(.0005, Math.min(.005, .7 * Math.hypot(x / (rx * width), y / (ry * height)) / radial));
    const body = 1 - smooth(1 - aa, 1 + aa, r);
    const right = day ? smooth(.10, .88, (x - .27 * y) / radial) : 0;
    const gold = day ? right * (.53 * Math.exp(-(((r - .998) / .0056) ** 2))
      + .24 * Math.exp(-(((r - .996) / .017) ** 2))) : 0;
    const halo = day ? right * Math.exp(-(((r - 1.007) / .032) ** 2)) : 0;
    const scatter = Math.exp(-(((r - .968) / .040) ** 2)) * side;
    const line = Math.exp(-(((r - .998) / (.0025 + .0045 * side)) ** 2));
    const corona = Math.exp(-(((r - 1.007) / .034) ** 2)) * side;
    const z = Math.sqrt(Math.max(0, 1 - r * r));
    const tex = (Math.min(info.height - 1, Math.floor(unit(.5 - x * sin + y * cos) * info.height)) * info.width
      + Math.min(info.width - 1, Math.floor(unit(.5 + x * cos + y * sin) * info.width))) * 3;
    for (let c = 0; c < 3; c++) {
      const pigment = paperLinear[texture[tex + c]], ground = paperLinear[sky[s + c]];
      const night = pigment * (.37 + .39 * sun) * (.71 + .29 * z) + .002 + rim[c] * scatter * .12;
      const lit = day ? mix(mix(ground, pigment, body), DAY_GOLD[c], gold) + DAY_HALO[c] * halo
        : mix(ground, night, body) + rim[c] * (line * (.036 + side * .77) + corona * .088);
      output[s + c] = paperSrgb(unit(paperLinear[paint[s + c]] + (lit - ground) * clear));
    }
  }
  return output;
}

for (const season of SEASONS.filter(season => !selected || season === selected)) for (const mode of ['dark', 'light'].filter(mode => !appearance || mode === appearance)) {
  for (const portrait of [false, true]) await build(season, mode, portrait);
}
