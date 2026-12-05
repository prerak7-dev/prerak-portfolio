import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import { registerWallpaperPlates } from './wallpaper-register-plates.mjs';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');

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
  const { backing, skyBacking } = registerWallpaperPlates({ paint, rear, scene, shore, sky, tone });
  await mkdir(output, { recursive: true });
  await sharp(backing, { raw: { width, height, channels: 4 } }).webp({ lossless: true, effort: 3 })
    .toFile(`${output}/${name}-rear-plate.webp`);
  if (skyBacking) {
    await sharp(skyBacking, { raw: { width, height, channels: 3 } }).webp({ lossless: true, effort: 3 })
      .toFile(`${output}/${name}-clean-sky.webp`);
  }
}

for (const season of ['default', 'fall', 'spring', 'winter']) {
  for (const mode of ['dark', 'light']) {
    for (const orientation of ['', '/portrait']) {
      for (const name of ['home', 'systems']) await register(`${season}/${mode}${orientation}`, name, mode === 'dark');
    }
  }
}
