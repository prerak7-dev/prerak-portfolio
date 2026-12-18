import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { coreHarmonyCue, CORE_SOUND_ROOT, CORE_VOICE_IDS } from './coreSoundscape.js';

test('each Core has its own quiet, continuous choir loop', () => {
  const banks = new Set();
  assert.equal(CORE_VOICE_IDS.length, 8);
  for (const name of CORE_VOICE_IDS) {
    const wav = readFileSync(new URL(`../../public/${CORE_SOUND_ROOT}${name}.wav`, import.meta.url));
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.readUInt32LE(24), 24000);
    assert.equal(wav.readUInt32LE(40), 480000);
    let energy = 0, peakStep = 0, previous = wav.readInt16LE(44);
    for (let i = 44; i < wav.length; i += 2) {
      const sample = wav.readInt16LE(i);
      energy += (sample / 32768) ** 2;
      peakStep = Math.max(peakStep, Math.abs(sample - previous));
      previous = sample;
    }
    const rms = Math.sqrt(energy / 240000);
    assert(rms > .055 && rms <= .121, `${name}: ${rms}`);
    assert(Math.abs(previous - wav.readInt16LE(44)) < peakStep, `${name} has a click at the loop point`);
    banks.add(createHash('sha256').update(wav).digest('hex'));
    assert.equal(coreHarmonyCue(name, 1).pan, .45);
    assert(coreHarmonyCue(name).level > 0);
  }
  assert.equal(banks.size, 8);
  assert.equal(coreHarmonyCue(null), null);
});

test('the bass stays in the low register and shares a pitch class with each choir', () => {
  const pitches = { belief: 147, courage: 110, wonder: 294, gratitude: 294,
    knowledge: 330, kindness: 494, hope: 440, love: 147 };
  for (const name of CORE_VOICE_IDS) {
    const { bassHz } = coreHarmonyCue(name);
    assert(bassHz >= 30 && bassHz <= 55);
    const octaves = Math.log2(pitches[name] / bassHz);
    assert(Math.abs(octaves - Math.round(octaves)) < .005, name);
  }
});
