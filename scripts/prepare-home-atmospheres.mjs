// Usage: node scripts/prepare-home-atmospheres.mjs <Rovijokkfossen.opus> <Storm_thunderbolts.ogg> [--inspect]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { SR, clamp, filter, save } from './home-sound-render.mjs';

const [falls, storm] = process.argv.slice(2);
assert(falls && storm, 'Provide the original waterfall and thunder files listed in CREDITS.md.');
const inspect = process.argv.includes('--inspect');
const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'msedge', headless: true });

async function decode(page, filename, sha1, start, seconds) {
  const source = await readFile(filename);
  assert.equal(createHash('sha1').update(source).digest('hex'), sha1);
  const result = await page.evaluate(async ({ base64, rate, start, seconds, inspect }) => {
    const context = new OfflineAudioContext(1, 1, rate);
    const sound = await context.decodeAudioData(Uint8Array.from(atob(base64), c => c.charCodeAt(0)).buffer);
    const track = sound.getChannelData(0);
    if (inspect) {
      const levels = [];
      let body = 0, floor = 0;
      const stride = Math.round(rate / 2);
      for (let i = 0; i + stride <= track.length; i += stride) {
        let low = 0, high = 0;
        for (let j = i; j < i + stride; j++) {
          body += .054 * (track[j] - body); floor += .01 * (body - floor);
          low += (body - floor) ** 2;
          high += (track[j] - body) ** 2;
        }
        levels.push([low, high].map(power => Math.round(10 * Math.log10(power / stride))));
      }
      return levels;
    }
    const first = Math.round(rate * start), length = Math.round(rate * seconds);
    if (first + length > track.length) throw new Error('Excerpt exceeds recording length');
    const slice = new Uint8Array(track.buffer, track.byteOffset + first * 4, length * 4);
    let binary = '';
    for (let i = 0; i < slice.length; i += 16384) binary += String.fromCharCode(...slice.subarray(i, i + 16384));
    return btoa(binary);
  }, { base64: source.toString('base64'), rate: SR, start, seconds, inspect });
  if (inspect) {
    for (let i = 0; i < result.length; i += 12) console.log(`${i / 2}s: ${result.slice(i, i + 12).map(pair => pair.join('/')).join(' ')}`);
    return null;
  }
  const pcm = Buffer.from(result, 'base64');
  return new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
}

function crossfadeLoop(input, overlap) {
  const fade = Math.round(overlap * SR);
  const length = input.length - fade;
  return Float64Array.from({ length }, (_, i) => {
    if (i < length - fade) return input[i + fade];
    const frame = i - length + fade;
    const phase = frame / fade * Math.PI / 2;
    return input[i + fade] * Math.cos(phase) + input[frame] * Math.sin(phase);
  });
}

function thunderLoop(input) {
  const low = filter(filter(input, 30, 810), 27, 890);
  const taper = value => Math.sin(clamp(value) * Math.PI / 2) ** 2;
  return low.map((value, i) => value * taper(i / (.2 * SR)) * taper((low.length - 1 - i) / (2.2 * SR)));
}

try {
  const page = await browser.newPage();
  const water = await decode(page, falls, '2fbccaaa2a9c4f15c77db1fbd47a6f8476189f75', 2.2, 9.3);
  const cloud = await decode(page, storm, 'dfcb365e7155797bc4cc29b8d99de4100fdcb456', 106.75, 12);
  if (!inspect) {
    const cascade = crossfadeLoop(water, 1.3);
    const body = filter(cascade, 150, 1750);
    const droplets = filter(cascade, 1550, 8100);
    await save('waterfall', body.map((value, i) => value * .64 + droplets[i] * 1.22), .72, .17);
    await save('thunder', thunderLoop(cloud), .66, .117);
  }
} finally { await browser.close(); }
