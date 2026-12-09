// Original, deterministic foley and music stems. Run from the repository root.
import { mkdir, writeFile } from 'node:fs/promises';
import { HOME_SOUND_ROOT } from '../src/data/homeSoundscape.js';

const SR = 24000, TAU = 2 * Math.PI;
const path = new URL(`../public/${HOME_SOUND_ROOT}`, import.meta.url);
await mkdir(path, { recursive: true });
let seed = 0x7ca93721;
const random = () => {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const wave = (phase, cycles, start = 0) => Math.sin(TAU * (phase * cycles + start));
const window = phase => Math.sin(Math.PI * clamp(phase)) ** 2;
const white = size => Float64Array.from({ length: size }, () => random() * 2 - 1);

// A circular two-pass filter keeps the natural textures seamless at loop wrap.
function filter(input, low, high) {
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

function grain(out, start, duration, amplitude, band, contour = 1) {
  const len = Math.floor(duration * SR);
  const dust = filter(white(len), band[0], band[1]);
  for (let n = 0; n < len; n++) {
    const ix = (start + n) % out.length;
    const p = n / len;
    out[ix] += dust[n] * amplitude * window(p) ** contour;
  }
}

function periodicBed(seconds, bands, render) {
  const length = seconds * SR;
  const noise = white(length);
  const parts = bands.map(([lo, hi]) => filter(noise, lo, hi));
  return Float64Array.from({ length }, (_, n) => render(n / length, parts.map(part => part[n])));
}

function fallingWater() {
  const out = periodicBed(8, [[32, 240], [240, 1850], [1600, 7100]], (p, [bass, wash, foam]) =>
    bass * (.78 + .12 * wave(p, 3)) + wash * (.77 + .08 * wave(p, 5, .22)) + foam * (.20 + .035 * wave(p, 11)));
  for (let i = 0; i < 100; i++) grain(out, Math.floor(random() * out.length), .03 + random() * .15,
    .05 + random() * .09, [1000, 4900], .84);
  return out;
}

function mountainWind() {
  return periodicBed(11, [[22, 154], [140, 990], [740, 2500]], (p, [valley, wind, air]) => {
    const gust = .50 + .21 * wave(p, 2, .19) + .14 * wave(p, 3, .36);
    return (.20 + gust) * (valley * .88 + wind * (.20 + gust * .40) + air * gust * .105);
  });
}

function canopy() {
  const out = periodicBed(8, [[180, 880], [760, 5300]], (p, [branches, air]) =>
    (.32 + .20 * wave(p, 3, .16) + .08 * wave(p, 7)) * (branches * .45 + air * .31));
  for (let i = 0; i < 66; i++) {
    const start = Math.floor(random() * out.length);
    const high = 2750 + random() * 4100;
    grain(out, start, .07 + random() * .27, .14 + random() * .235, [high * .24, high], .91);
  }
  return out;
}

function cloak() {
  const out = periodicBed(7, [[45, 370], [270, 1850]], (p, [lift, fabric]) =>
    (.58 + .23 * wave(p, 3) + .15 * wave(p, 5, .1)) * (lift * .57 + fabric * .13));
  for (let i = 0; i < 19; i++) {
    const start = Math.floor(random() * out.length);
    grain(out, start, .13 + random() * .34, .27 + random() * .29, [90, 1300], .73);
    grain(out, start + Math.floor(.045 * SR), .13 + random() * .14, .102, [320, 2220], .82);
  }
  return out;
}

function thunder() {
  return periodicBed(12, [[16, 68], [49, 180], [155, 570]], (p, [sub, roll, air]) => {
    const distant = .11 + .56 * window((p + .10) * 1.31) ** 3 + .42 * window((p - .56) * 2.2) ** 2;
    return (sub * 1.37 + roll * .91 + air * .125) * distant * (.90 + .10 * wave(p, 7));
  });
}

const hz = note => 440 * 2 ** ((note - 69) / 12);
function harmony({ seconds, notes, dark }) {
  return periodicBed(seconds, [[175, 980], [920, 3300]], (p, [bow, air]) => {
    let sum = bow * (dark ? .075 : .025) + air * .026;
    notes.forEach(([note, level], index) => {
      const frequency = hz(note);
      const swell = .60 + .19 * wave(p, 1 + index % 2, index * .23) + .088 * wave(p, 3, index * .15);
      const vibrato = (.032 + .009 * wave(p, 2, index * .23)) * wave(p, Math.round(seconds * 4.2) + index * 2, index * .29);
      for (const [harmonic, strength] of (dark ? [[1, 1], [2, .31], [3, .14], [5, .047], [7, .02]]
        : [[1, 1], [2, .18], [3.002, .13], [4.17, .045], [6.32, .019]])) {
        const cycles = Math.round(seconds * harmonic * frequency);
        const phase = .11 * index + vibrato * harmonic;
        const bowing = wave(p, cycles, phase) * .70 + wave(p, cycles + Math.max(1, Math.round(harmonic * .7)), phase + .12) * .30;
        sum += bowing * level * swell * strength;
      }
    });
    return sum;
  });
}

function singingStars() {
  const seconds = 12;
  const voices = [
    // Open fifths underneath staggered, wordless upper voices.
    [62, .25, .13], [69, .31, .01], [66, .16, .29], [76, .24, .42], [71, .16, .67], [78, .12, .83],
  ].flatMap(([note, level, crest], index) => [0, 1].map(double => {
    const frequency = hz(note);
    return {
      index, level: level * (double ? .46 : 1), crest: crest + double * .064,
      harmonics: Array.from({ length: 9 }, (_, i) => {
        const order = i + 1;
        return { order, frequency: order * frequency, cycles: order * (Math.round(seconds * frequency) + (double ? 6 + index % 3 : 0)) };
      }),
    };
  }));
  // Moving vowel formants and independent vibrato give the tones a sung attack.
  const dry = periodicBed(seconds, [[540, 2080], [2200, 4800]], (p, [breath, air]) => {
    let chord = 0, lift = 0;
    voices.forEach(({ index, level, crest, harmonics }, voice) => {
      const swell = (.5 + .5 * wave(p, 1, .25 - crest)) ** (index < 2 ? .86 : 2.1);
      const mouth = .5 + .5 * wave(p, 2, crest + .19);
      const f1 = 352 + mouth * 337, f2 = 890 + mouth * 460;
      const vibrato = (.065 + .035 * mouth) * wave(p, 49 + voice, crest);
      const gain = level * ((index < 2 ? .23 : .055) + .83 * swell);
      lift += gain;
      for (const { order, frequency, cycles } of harmonics) {
        const vowel = .66 * Math.exp(-.5 * ((frequency - f1) / 175) ** 2)
          + .31 * Math.exp(-.5 * ((frequency - f2) / 256) ** 2);
        const timbre = (vowel + (order === 1 ? .75 : .08)) / order ** 1.20;
        chord += gain * timbre * wave(p, cycles, crest + order * (.09 + vibrato));
      }
    });
    const halo = .015 * wave(p, Math.round(seconds * hz(88)), .13) * (.5 + .5 * wave(p, 1, .73)) ** 3;
    return chord + lift * (breath * .075 + air * .024) + halo;
  });
  // Print the diffuse tail into the asset so looping costs only one audio voice.
  const reflected = filter(dry, 195, 3300);
  const echoes = [[.043, .16], [.089, .13], [.146, .10], [.212, .087], [.318, .073],
    [.452, .063], [.619, .049], [.851, .041], [1.105, .031], [1.437, .022]]
    .map(([delay, gain]) => [Math.round(delay * SR), gain]);
  return dry.map((value, i) => echoes.reduce((sum, [delay, gain]) =>
    sum + gain * reflected[(i + dry.length - delay) % dry.length], value * .85));
}

function stone() {
  const out = periodicBed(5, [[24, 148], [120, 775], [700, 3100]], (p, [mass, drag, grit]) =>
    (.80 + .09 * wave(p, 7) + .05 * wave(p, 13, .42)) * (mass * 1.24 + drag * .88 + grit * .27));
  for (let i = 0; i < 51; i++) grain(out, Math.floor(random() * out.length), .025 + random() * .18,
    .19 + random() * .38, [150 + 170 * random(), 1050 + 2740 * random()], .65);
  return out;
}

async function save(name, samples, peak, rms) {
  let max = 0, energy = 0;
  for (const sample of samples) { max = Math.max(max, Math.abs(sample)); energy += sample * sample; }
  const scale = Math.min(peak / max, rms / Math.sqrt(energy / samples.length));
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((value, i) => wav.writeInt16LE(Math.round(clamp(value * scale, -1, 1) * 32767), 44 + i * 2));
  await writeFile(new URL(`${name}.wav`, path), wav);
  console.log(`${name}: ${(samples.length / SR).toFixed(2)}s, ${(wav.length / 1024).toFixed(0)} KiB`);
}

await save('waterfall', fallingWater(), .82, .19);
await save('mountain', mountainWind(), .73, .175);
await save('leaves', canopy(), .78, .185);
await save('cloak', cloak(), .77, .17);
await save('thunder', thunder(), .76, .16);
await save('celestial', singingStars(), .66, .135);
await save('gate', harmony({ seconds: 12, dark: true, notes: [[38, .38], [45, .26], [50, .14], [53, .085], [64, .05]] }), .76, .16);
await save('stone', stone(), .80, .19);
// The recorded ripple bank is prepared separately by prepare-home-ripples.mjs.
