import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { registerWallpaperPlates } from './wallpaper-register-plates.mjs';
import { refineDarkHome } from './wallpaper-dark-home.mjs';
import { attachHomeCliffFoliage } from './home-wallpaper-foliage.mjs';
import { registerHomeGateWater } from './home-wallpaper-water.mjs';
import { registerCaseStudiesForeground } from './case-studies-wallpaper-foreground.mjs';
import { registerHomeAtmosphere, registerHomeCanopy } from './home-wallpaper-depth.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const homeMode = process.argv.includes('--dark-home') ? 'dark' : process.argv.includes('--light-home') ? 'light' : null;
const homeOnly = Boolean(homeMode) || process.argv.includes('--home');
const systemsOnly = process.argv.includes('--systems');
const seasonOnly = process.argv.find(arg => arg.startsWith('--season='))?.slice(9);

async function register(key, name, dark) {
  const input = `public/cinematic/wallpaper-v2/${key}`;
  const output = `public/cinematic/wallpaper-v3/${key}`;
  const load = async path => sharp(await readFile(path)).toColourspace('srgb');
  const original = await load(`public/cinematic/painted-v1/${key}/${name}.webp`);
  const { width, height } = await original.metadata();
  const read = async (suffix, alpha) => {
    const image = await load(`${input}/${name}-${suffix}.webp`);
    return (alpha ? image.ensureAlpha() : image.removeAlpha())
      .resize(width, height, { fit: 'fill' }).raw().toBuffer();
  };
  const [paint, rear, scene, shore, sky, tone] = await Promise.all([
    original.removeAlpha().raw().toBuffer(), read('rear-plate', true),
    read('scene-mattes', true), read('shore-mattes', false),
    name === 'home' ? read('clean-sky', false) : null, dark ? read('rear-tone', false) : null,
  ]);
  const darkHome = name === 'home' && dark;
  const systems = name === 'systems';
  let terrainSupport = darkHome ? await refineDarkHome({ sharp, paint, rear, scene, shore, tone, width, height }) : null;
  if (name === 'home' && !dark) await attachHomeCliffFoliage({ sharp, paint, rear, scene, shore, tone, width, height, daylight: true });
  if (name === 'home') {
    registerHomeGateWater({ paint, rear, scene, shore, tone, width, height });
    terrainSupport = await registerHomeAtmosphere({ sharp, paint, rear, scene, shore, tone, terrainSupport, width, height });
    await registerHomeCanopy({ sharp, paint, rear, scene, shore, sky, tone, width, height });
  }
  if (systems) await registerCaseStudiesForeground({ sharp, paint, rear, scene, shore, tone, width, height,
    spring: key.startsWith('spring/'), light: !dark, highShore: !dark && !key.startsWith('winter/'), });
  const { backing, skyBacking } = registerWallpaperPlates({ paint, rear, scene, shore, sky, tone, terrainSupport });
  await mkdir(output, { recursive: true });
  const write = async (suffix, buffer, channels) => {
    const encoded = await sharp(buffer, { raw: { width, height, channels } }).webp({ lossless: true, effort: 3 }).toBuffer();
    await writeFile(`${output}/${name}-${suffix}.webp`, encoded);
  };
  await Promise.all([
    write('rear-plate', backing, 4),
    skyBacking && write('clean-sky', skyBacking, 3),
    write('scene-mattes', scene, 4),
    write('shore-mattes', shore, 3),
  ]);
  if (homeOnly || systemsOnly) console.log(key);
}

for (const season of ['default', 'fall', 'spring', 'winter']) {
  if (seasonOnly && seasonOnly !== season) continue;
  for (const mode of ['dark', 'light']) {
    if (homeMode && mode !== homeMode) continue;
    for (const orientation of ['', '/portrait']) {
      for (const name of homeOnly ? ['home'] : systemsOnly ? ['systems'] : ['home', 'systems']) await register(`${season}/${mode}${orientation}`, name, mode === 'dark');
    }
  }
}
