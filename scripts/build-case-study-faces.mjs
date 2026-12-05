import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { caseStudyFaceAsset } from '../src/data/caseStudyArt.js';
import { APPEARANCE_IDS } from '../src/data/themeAppearance.js';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');
const [theme, source] = process.argv.slice(2);
if (!APPEARANCE_IDS.includes(theme) || !source) throw new Error('Pass a valid appearance and its generated transparent PNG.');

const input = await readFile(source);
const { data, info: { width, height } } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const columns = new Uint16Array(width);
const rows = new Uint16Array(height);
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  if (data[(y * width + x) * 4 + 3] < 144) continue;
  columns[x]++;
  rows[y]++;
}
const left = columns.findIndex(count => count > height * .024);
const right = columns.findLastIndex(count => count > height * .024);
const top = rows.findIndex(count => count > width * .024);
const bottom = rows.findLastIndex(count => count > width * .024);
if (left < 1 || top < 1 || right > width - 2 || bottom > height - 2) {
  throw new Error('The artwork must be surrounded by transparent padding.');
}
// Register the painted body to the shared scene/rail radius. Retain a few
// extra source pixels for irregular paint fibers and the antialiased limb.
const output = caseStudyFaceAsset(theme);
const edge = Math.min(5, left, top, width - right - 1, height - bottom - 1);
const inner = 1066;
const cropW = right - left + 1;
const cropH = bottom - top + 1;
const inset = 27 - Math.round(edge * inner / Math.min(cropW, cropH));
const disk = await sharp(input).extract({
  left: left - edge, top: top - edge, width: cropW + edge * 2, height: cropH + edge * 2,
}).resize(1120 - inset * 2, 1120 - inset * 2, { fit: 'fill' }).png().toBuffer();
await mkdir(`public/${output.slice(0, output.lastIndexOf('/'))}`, { recursive: true });
await sharp({ create: { width: 1120, height: 1120, channels: 4, background: '#00000000' } })
  .composite([{ input: disk, left: inset, top: inset }])
  .webp({ quality: 91, alphaQuality: 100, effort: 5 }).toFile(`public/${output}`);
console.log(output);
