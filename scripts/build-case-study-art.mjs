import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import { CHRONOLOGY_MOONS } from '../src/data/chronologyMoonRegistration.js';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const output = 'public/cinematic/case-study-v1';
await mkdir(output, { recursive: true });

for (const season of ['default', 'fall', 'spring', 'winter']) {
  for (const mode of ['dark', 'light']) {
    const key = `${season}/${mode}/portrait`;
    const [cx, cy, rx] = CHRONOLOGY_MOONS[key];
    const source = await readFile(`public/cinematic/painted-v1/${key}/chronology.webp`);
    const { width, height } = await sharp(source).metadata();
    const radius = Math.round(rx * width);
    const size = 2 * (radius + 3);
    const left = Math.round(cx * width - size / 2);
    const top = Math.round(cy * height - size / 2);
    const rgba = await sharp(source).extract({ left, top, width: size, height: size }).ensureAlpha().raw().toBuffer();
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - size / 2, y - size / 2);
      rgba[(y * size + x) * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, radius + 1.6 - d)));
    }
    await sharp(rgba, { raw: { width: size, height: size, channels: 4 } })
      .webp({ quality: 94, alphaQuality: 100 }).toFile(`${output}/${season}-${mode}-moon.webp`);
  }
}
