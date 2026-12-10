import { mkdir, writeFile } from 'node:fs/promises';
import { HOME_SOUND_ROOT } from '../src/data/homeSoundscape.js';

export const SR = 24000;
export const TAU = 2 * Math.PI;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

// Warm up the filter on the same material so it follows the waveform at loop wrap.
export function filter(input, low, high) {
  const a = 1 - Math.exp(-TAU * low / SR), b = 1 - Math.exp(-TAU * high / SR);
  const output = new Float64Array(input.length);
  let lowValue = 0, highValue = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < input.length; i++) {
    lowValue += a * (input[i] - lowValue);
    highValue += b * (input[i] - highValue);
    output[i] = highValue - lowValue;
  }
  return output;
}

export async function save(name, samples, peak, rms) {
  let max = 0, energy = 0;
  for (const sample of samples) { max = Math.max(max, Math.abs(sample)); energy += sample * sample; }
  const scale = Math.min(peak / max, rms / Math.sqrt(energy / samples.length));
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((value, i) => wav.writeInt16LE(Math.round(clamp(value * scale, -1, 1) * 32767), 44 + i * 2));
  const path = new URL(`../public/${HOME_SOUND_ROOT}`, import.meta.url);
  await mkdir(path, { recursive: true });
  await writeFile(new URL(`${name}.wav`, path), wav);
  console.log(`${name}: ${(samples.length / SR).toFixed(2)}s, ${(wav.length / 1024).toFixed(0)} KiB`);
}
