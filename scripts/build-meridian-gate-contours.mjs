import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { MERIDIAN_GATE_CONTOURS } from '../src/data/meridianGateContours.js';

const require = createRequire(process.env.IMAGE_TOOLS_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const sharp = require('sharp');

// Separate leaf and throat stencils. Union in the renderer after sampling the
// projected face so the static jamb never has to be painted a second time.
for (const { asset, paths, bounds } of Object.values(MERIDIAN_GATE_CONTOURS)) {
  const [x, y, w, h] = bounds;
  const width = 384, height = 768;
  const channels = await Promise.all(paths.map(points => {
    const d = points.map(([px, py], i) => `${i ? 'L' : 'M'}${(px - x) / w * width},${(py - y) / h * height}`).join(' ') + ' Z';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path fill="white" d="${d}"/></svg>`;
    return sharp(Buffer.from(svg)).extractChannel('alpha').raw().toBuffer();
  }));
  const raster = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) for (let c = 0; c < 3; c++) raster[i * 3 + c] = channels[c][i];
  const output = `public/${asset}`;
  await mkdir(path.dirname(output), { recursive: true });
  await sharp(raster, { raw: { width, height, channels: 3 } }).webp({ lossless: true }).toFile(output);
  console.log(output);
}
