// Dsw4's public-domain field recordings from the shore of Lake Ontario.
// Source: https://commons.wikimedia.org/wiki/File:Waves.ogg
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { HOME_SOUND_ROOT, RIPPLE_TAKE_SECONDS, RIPPLE_TAKES } from '../src/data/homeSoundscape.js';

const input = process.argv.slice(2).find(arg => !arg.startsWith('--'));
assert(input, 'Provide the path to the original Wikimedia Ogg recording.');
const bytes = await readFile(input);
assert.equal(createHash('sha1').update(bytes).digest('hex'), '45b52a155db0b8bb22ce0ca8a5617acfa5d7a30f');
const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/prera/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const rate = 24000;
try {
  const page = await browser.newPage();
  const takes = [[20.9, 1.65], [56.35, 1.65], [179.45, 1.65]];
  const inspect = process.argv.includes('--inspect');
  const decoded = await page.evaluate(async ({ base64, rate, takes, inspect }) => {
    const context = new OfflineAudioContext(1, 1, rate);
    const source = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const sound = await context.decodeAudioData(source.buffer);
    const channel = sound.getChannelData(0);
    if (inspect) {
      const levels = [];
      // Screen for softly rising open-water laps without isolated hard impacts.
      const stride = Math.round(rate * .1);
      let lo = 0, hi = 0;
      for (let start = 0; start + stride <= channel.length; start += stride) {
        let energy = 0, peak = 0;
        for (let i = start; i < start + stride; i++) {
          lo += .024 * (channel[i] - lo); hi += .68 * (channel[i] - hi);
          const value = hi - lo;
          energy += value ** 2; peak = Math.max(peak, Math.abs(value));
        }
        const rms = Math.sqrt(energy / stride);
        levels.push([Math.round(20 * Math.log10(rms)), Math.round(20 * Math.log10(peak / rms))]);
      }
      return levels;
    }
    const ranges = takes.map(([start, length]) => {
      const offset = Math.round(start * rate);
      return channel.subarray(offset, offset + Math.round(length * rate));
    });
    const samples = new Float32Array(ranges.reduce((total, range) => total + range.length, 0));
    let offset = 0;
    for (const range of ranges) {
      samples.set(range, offset);
      offset += range.length;
    }
    const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return btoa(binary);
  }, { base64: bytes.toString('base64'), rate, takes, inspect });
  if (inspect) {
    for (let i = 0; i < decoded.length; i += 10) console.log(`${i / 10}s: ${decoded.slice(i, i + 10).map(pair => pair.join('/')).join(' ')}`);
  } else {
    const file = Buffer.from(decoded, 'base64');
    const samples = new Float32Array(file.buffer, file.byteOffset, file.byteLength / 4);
    assert.equal(takes.length, RIPPLE_TAKES);
    const frames = Math.round(rate * RIPPLE_TAKE_SECONDS);
    const wav = Buffer.alloc(44 + takes.length * frames * 2);
    wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
    wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
    wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
    const feather = value => {
      const t = Math.min(1, Math.max(0, value));
      return t * t * (3 - 2 * t);
    };
    const hp = 1 - Math.exp(-2 * Math.PI * 85 / rate), lp = 1 - Math.exp(-2 * Math.PI * 5400 / rate);
    let offset = 0;
    for (const [index, [, length]] of takes.entries()) {
      const sound = new Float64Array(Math.round(length * rate));
      assert(sound.length <= frames && offset + sound.length <= samples.length);
      let lo = samples[offset], hi = samples[offset], peak = 0, energy = 0;
      sound.forEach((_, i) => {
        const source = samples[offset + i];
        lo += hp * (source - lo); hi += lp * (source - hi);
        sound[i] = (hi - lo) * feather(i / (rate * .14)) * feather((sound.length - 1 - i) / (rate * .48));
        peak = Math.max(peak, Math.abs(sound[i]));
        energy += sound[i] ** 2;
      });
      offset += sound.length;
      assert(peak > .002, 'The take must contain an audible lake ripple.');
      const gain = Math.min(.46 / peak, .091 / Math.sqrt(energy / frames));
      sound.forEach((value, i) => wav.writeInt16LE(Math.round(value * gain * 32767), 44 + (index * frames + i) * 2));
    }
    await writeFile(new URL(`../public/${HOME_SOUND_ROOT}ripple.wav`, import.meta.url), wav);
    console.log(`Exported ${takes.length} recorded takes at ${RIPPLE_TAKE_SECONDS}s each.`);
  }
} finally { await browser.close(); }
