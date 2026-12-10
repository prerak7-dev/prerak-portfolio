// Original, deterministic foley and music stems. Run from the repository root.
import { SR, TAU, clamp, filter, save } from './home-sound-render.mjs';

let seed;
const random = () => {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};
const wave = (phase, cycles, start = 0) => Math.sin(TAU * (phase * cycles + start));
const window = phase => Math.sin(Math.PI * clamp(phase)) ** 2;
const white = size => Float64Array.from({ length: size }, () => random() * 2 - 1);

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

function mountainWind() {
  const seconds = 11;
  // D and A drift past one another like a wind harp, consonant with the moon choir.
  const reeds = [[50, .050, .09], [57, .043, .21], [64, .015, .31], [69, .017, .45]]
    .map(([note, level, phase]) => [Math.round(seconds * hz(note)), level, phase]);
  return periodicBed(seconds, [[62, 235], [245, 670], [930, 2400]], (p, [body, pass, air]) => {
    const gust = (.50 + .28 * wave(p, 2, .17) + .16 * wave(p, 3, .41) + .06 * wave(p, 9)) ** 1.6;
    const rush = (.18 + gust) * (body * .22 + pass * (.63 + .27 * gust) + air * (.14 + .45 * gust));
    const tones = reeds.reduce((sum, [cycles, level, phase], index) => {
      const swell = (.5 + .5 * wave(p, 1 + index % 2, phase)) ** 2.2;
      const drift = .35 * wave(p, 2, phase) + .065 * wave(p, 13, phase);
      return sum + level * swell * (wave(p, cycles, drift) + .19 * wave(p, cycles * 2, drift * 2 + phase));
    }, 0);
    return rush + tones * (.33 + gust);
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
  const out = periodicBed(5, [[107, 330], [440, 1980]], (p, [drag, grit]) =>
    (.55 + .23 * wave(p, 5, .3) + .17 * wave(p, 13)) * (drag * .32 + grit * .13));
  // Stick-slip contacts break into short, dry scrapes and damped, inharmonic stone modes.
  for (const [start, weight] of [[.04, .88], [.44, .56], [1.07, .73], [1.59, .62], [2.03, 1],
    [2.38, .47], [2.97, .72], [3.31, .53], [3.99, .82], [4.51, .63], [4.78, .51]]) {
    const frame = Math.round(start * SR);
    const scrape = .16 + .26 * random();
    grain(out, frame, scrape, .92 * weight, [380, 2350 + 820 * weight], .59);
    grain(out, frame + Math.round(scrape * .61 * SR), .042 + .048 * random(), .54 * weight, [670, 3200], .85);
    const modes = [[91, .31, 24], [164, .24, 30], [313, .38, 35], [586, .17, 63], [863, .085, 94]];
    for (let n = 0; n < .22 * SR; n++) {
      const t = n / SR;
      const contact = modes.reduce((sum, [frequency, level, loss]) =>
        sum + level * Math.exp(-t * loss) * wave(t, frequency * (.92 + .11 * weight)), 0);
      out[(frame + n) % out.length] += weight * contact * Math.min(1, t / .007) * window(clamp((.22 - t) / .05, 0, .5)) * 2;
    }
  }
  return out;
}

// Independent seeds preserve the unchanged cues byte for byte when another is edited.
for (const [name, initial, render, peak, rms] of [
  ['mountain', 0x851351ed, mountainWind, .66, .135],
  ['leaves', 0x15b5e88f, canopy, .78, .185],
  ['cloak', 0x2ea96add, cloak, .77, .17],
  ['celestial', 0xf1fe1443, singingStars, .66, .135],
  ['gate', 0x432dc1a5, () => harmony({ seconds: 12, dark: true, notes: [[38, .38], [45, .26], [50, .14], [53, .085], [64, .05]] }), .76, .16],
  ['stone', 0x4d75726d, stone, .68, .145],
]) {
  seed = initial;
  await save(name, render(), peak, rms);
}
// Field recordings are prepared separately by prepare-home-atmospheres.mjs and prepare-home-ripples.mjs.
