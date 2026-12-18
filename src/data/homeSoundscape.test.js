import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGateSealTurn } from '../utils/gateSealMotion.js';
import { meridianGatePoint } from './meridianHome.js';
import { HOME_SOUND_NAMES, HOME_SOUND_ROOT, locateHomeSound, RIPPLE_TAKES, RIPPLE_TAKE_SECONDS, sealSoundProfile } from './homeSoundscape.js';

const painting = { left: 0, top: 0, width: 1000, height: 1000 };
const at = (x, y, portrait = false, parallax) => locateHomeSound({ x, y }, painting, portrait, parallax);

test('Home listens to distinct painted subjects in the wide and portrait scenery', () => {
  for (const [x, y, kind] of [[80, 461, 'cloak'], [60, 190, 'leaves'], [236, 458, 'mountain'],
    [293, 218, 'thunder'], [78, 686, 'waterfall']]) {
    assert.equal(at(x, y)?.kind, kind);
  }
  assert.equal(at(...meridianGatePoint(.5, .527).map(value => value * 1000))?.kind, 'gate');
  assert.equal(at(628, 212)?.kind, 'celestial');
  for (const [x, y, kind] of [[105, 488, 'cloak'], [68, 267, 'leaves'], [267, 480, 'mountain'],
    [300, 369, 'thunder'], [690, 287, 'celestial'], [510, 593, 'gate'], [237, 610, 'waterfall']]) {
    assert.equal(at(x, y, true)?.kind, kind);
  }
  assert.equal(at(500, 936), null, 'The lake has no unsolicited sound; it responds to a ripple');
});

test('only the Home eclipse carries the orbital bass, in both compositions', () => {
  assert.equal(at(628, 212).bassHz, 36.71);
  assert.equal(at(690, 287, true).bassHz, 36.71);
  assert.equal(at(293, 218).bassHz, undefined);
  assert.equal(at(80, 461).bassHz, undefined);
});

test('the distant cloak and mountains sit below the waterfalls without turning down the whole scene', () => {
  assert.equal(at(80, 461).level, .35);
  assert.equal(at(221, 454).level, .315);
  assert.equal(at(79, 680).level, .88 * .89);
  assert.equal(at(95, 661, true).level, .87 * .89);
  assert.equal(at(628, 360).level, .57);
  assert.equal(at(299, 218).level, .43);
});

test('waterfalls get quieter and less bright with scene distance; active zones follow their painted layer', () => {
  const near = at(79, 680);
  const mid = at(757, 601);
  const far = at(812, 625);
  assert(near.level > mid.level && mid.level > far.level);
  assert(near.cutoff > mid.cutoff && mid.cutoff > far.cutoff);
  const shifted = at(79 + 35 * .74, 680 + 24 * .74, false, { x: 35, y: 24 });
  assert.deepEqual(shifted, near);
  assert(at(85, 775).level < near.level, 'Sound rolls off toward the edge of a waterfall');
});

test('stone drag responds to the exact seal drive, including a reversal and stops', () => {
  const turn = createGateSealTurn();
  assert.equal(sealSoundProfile(turn.sample(0)).level, 0);
  assert.equal(sealSoundProfile(turn.sample(3000)).level, 0);
  const early = sealSoundProfile(turn.sample(500));
  const moving = turn.sample(1500);
  const fast = sealSoundProfile(moving);
  assert(fast.level > early.level && fast.rate > early.rate && fast.cutoff > early.cutoff);
  assert.deepEqual(sealSoundProfile({ ...moving, velocity: -moving.velocity }), fast);
});

test('all authored PCM stems are non-silent and leave dynamic headroom', () => {
  for (const name of HOME_SOUND_NAMES) {
    const wav = readFileSync(new URL(`../../public/${HOME_SOUND_ROOT}${name}.wav`, import.meta.url));
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.readUInt32LE(24), 24000);
    assert.equal(wav.readUInt32LE(40), wav.length - 44);
    let peak = 0, sum = 0;
    for (let i = 44; i < wav.length; i += 2) {
      const sample = wav.readInt16LE(i) / 32768;
      peak = Math.max(peak, Math.abs(sample)); sum += sample * sample;
    }
    assert(peak > .11 && peak < .90, `${name} peak: ${peak}`);
    assert(Math.sqrt(sum / ((wav.length - 44) / 2)) > .035, `${name}: near-silent sound`);
  }
});

test('the ripple bank ships distinct, cleanly edged takes that fit the playback slots', () => {
  const wav = readFileSync(new URL(`../../public/${HOME_SOUND_ROOT}ripple.wav`, import.meta.url));
  const bytes = Math.round(wav.readUInt32LE(24) * RIPPLE_TAKE_SECONDS) * 2;
  assert.equal(wav.length, 44 + bytes * RIPPLE_TAKES);
  const clips = Array.from({ length: RIPPLE_TAKES }, (_, i) => wav.subarray(44 + bytes * i, 44 + bytes * (i + 1)));
  clips.forEach((clip, index) => {
    assert.equal(clip.readInt16LE(0), 0);
    assert.equal(clip.readInt16LE(clip.length - 2), 0);
    const power = (start, end) => {
      let sum = 0;
      for (let i = start; i < end; i += 2) sum += clip.readInt16LE(i) ** 2;
      return sum / (end - start);
    };
    const body = power(4800, bytes - 4800);
    assert(power(0, 4800) < body * .5, 'The lap rises without a click-like splash');
    assert(power(bytes - 4800, bytes) < body * .15, 'The lap retreats into silence');
    clips.slice(index + 1).forEach(other => assert(!clip.equals(other)));
  });
});

test('the celestial choir wraps without a discontinuity louder than its normal waveform', () => {
  const wav = readFileSync(new URL(`../../public/${HOME_SOUND_ROOT}celestial.wav`, import.meta.url));
  const seam = Math.abs(wav.readInt16LE(44) - wav.readInt16LE(wav.length - 2));
  let peakStep = 0;
  for (let i = 46; i < wav.length; i += 2) peakStep = Math.max(peakStep, Math.abs(wav.readInt16LE(i) - wav.readInt16LE(i - 2)));
  assert(seam < peakStep * .8);
});

test('waterfall, ridge gusts, cloud rolls and seal contacts occupy distinct acoustic ranges', () => {
  const profile = name => {
    const wav = readFileSync(new URL(`../../public/${HOME_SOUND_ROOT}${name}.wav`, import.meta.url));
    const framesPerBlock = wav.readUInt32LE(24) / 2;
    const envelope = [];
    let low = 0, high = 0, lowPower = 0, airPower = 0, energy = 0;
    for (let i = 44; i < wav.length; i += 2) {
      const sample = wav.readInt16LE(i) / 32768;
      low += .027 * (sample - low);
      high += .34 * (sample - high);
      lowPower += low ** 2;
      airPower += (sample - high) ** 2;
      energy += sample ** 2;
      if (((i - 44) / 2 + 1) % framesPerBlock === 0) { envelope.push(energy); energy = 0; }
    }
    return { weight: lowPower / airPower, envelope };
  };
  const water = profile('waterfall'), ridge = profile('mountain'), cloud = profile('thunder'), seal = profile('stone');
  assert(water.weight * 2 < ridge.weight && ridge.weight * 2 < seal.weight && seal.weight * 4 < cloud.weight);
  assert(Math.min(...water.envelope) > Math.max(...water.envelope) * .5, 'Falling water holds a steady bed');
  assert(Math.min(...ridge.envelope) < Math.max(...ridge.envelope) * .2, 'Ridge wind breathes in gusts');
  assert(cloud.envelope.at(-1) < Math.max(...cloud.envelope) * .02, 'Thunder rolls away rather than droning');
});
