import test from 'node:test';
import assert from 'node:assert/strict';
import { createCelestialScore } from './celestialScore.js';
import { chapterCue, atmosphereCue } from '../data/chapterSoundscape.js';

function harness(load = async () => ({duration: 160})) {
  const events = [], sources = [], gains = [], filters = [];
  const param = () => ({
    cancelAndHoldAtTime() {},
    cancelScheduledValues() {},
    setValueAtTime(value) { this.value = value; },
    setTargetAtTime(value, at, duration) { events.push({ param: this, value, at, duration }); },
  });
  const node = () => ({
    gain: param(), Q: param(), frequency: param(), pan: param(),
    connect(next) { return next; },
    disconnect() {},
  });
  const context = {
    currentTime: 0, createStereoPanner: node,
    createBiquadFilter() { const filter = node(); filters.push(filter); return filter; },
    createGain() { const gain = node(); gains.push(gain); return gain; },
    createBufferSource() {
      return {
        ...node(),
        start(at, offset) { Object.assign(this, { at, offset }); sources.push(this); },
        stop() { this.stopped = true; },
      };
    },
  };
  return { context, events, sources, gains, filters, score: createCelestialScore(context, node(), load) };
}

test('the centered bass blooms before the hall and recedes behind scenery', async () => {
  const { score, gains, filters, events } = harness();
  const branches = filters.filter(f => f.frequency.value === 86);
  assert.deepEqual(branches.map(f => f.type), ['lowpass', 'lowpass', 'highpass', 'highpass']);
  assert.ok(branches.every(f => Math.abs(f.Q.value + 3.01) < .001));
  score.focus(chapterCue('belief', -.4));
  await Promise.resolve();
  const bass = gains.find(g => g.channelCount === 1 && g.gain.value === 1);
  const last = () => events.findLast(e => e.param === bass.gain);
  const first = last();
  assert.ok(first.value > 1 && first.duration < events.find(e => e.value === 1 && e.duration > 1).duration);
  for (const name of ['love', 'wonder', 'courage']) score.focus(chapterCue(name, .4));
  assert.ok(last().value > first.value && last().value < 1.8);
  score.focus(chapterCue('ridge'));
  assert.ok(last().value < first.value);
  score.dispose();
});

test('new bodies accelerate one continuous crescendo, repeats do not stack', async () => {
  const { score, events, sources, context } = harness();
  score.focus(chapterCue('belief'));
  await Promise.resolve();
  const first = events.find(e => e.value === 1 && e.duration > 1);
  const count = events.length;
  score.focus(chapterCue('belief'));
  assert.equal(events.length, count);
  for (const name of ['love', 'wonder', 'courage']) {
    context.currentTime += .5;
    score.focus(null);
    assert.ok(events.at(-1).at > context.currentTime);
    context.currentTime += .2;
    score.focus(chapterCue(name));
  }
  assert.ok(events.findLast(e => e.param === first.param).duration < first.duration);
  assert.equal(sources.length, 8);
  sources.forEach((voice, i) => {
    assert.equal(voice.loop, true);
    assert.equal(voice.at, sources[0].at);
    assert.equal(voice.offset, 20 * i);
    assert.equal(voice.loopStart, voice.offset);
    assert.equal(voice.loopEnd, 20 * (i + 1));
  });
  assert.ok(!sources[0].stopped);
  score.reset();
  assert.equal(sources[0].stopped, true);
  score.dispose();
});

test('a long hover still leads into the next body through quiet scenery', async () => {
  const { score, context, events } = harness();
  score.focus(chapterCue('love'));
  await Promise.resolve();
  const width = events.find(event => event.value === 1);
  context.currentTime = 24;
  score.focus(chapterCue('ridge'));
  context.currentTime = 26;
  score.focus(chapterCue('wonder'));
  assert.ok(events.findLast(event => event.param === width.param).duration < width.duration);
  score.dispose();
});

test('failed downloads back off even when the scenery is sampled continuously', async () => {
  let attempts = 0;
  const { score, context, sources } = harness(async () => ++attempts === 1 ? null : {});
  for (const time of [0, .03, .06, 1, 2, 3, 4, 5]) {
    context.currentTime = time;
    score.focus(chapterCue('love'));
    await Promise.resolve();
  }
  assert.equal(attempts, 2);
  assert.equal(sources.length, 8);
  score.dispose();
});

test('late loading cannot resurrect a muted or abandoned performance', async () => {
  for (const cancel of [s => s.focus(null), s => s.reset(), s => s.dispose(), s => s.depart()]) {
    let resolve;
    const { score, sources } = harness(() => new Promise(done => { resolve = done; }));
    score.focus(chapterCue('love'));
    cancel(score);
    resolve({});
    await Promise.resolve();
    assert.equal(sources.length, 0);
    score.dispose();
  }
});

test('the latest encounter wins during decode and quiet scenery stays in the background', async () => {
  let resolve;
  const { score, events, sources } = harness(() => new Promise(done => { resolve = done; }));
  const water = atmosphereCue({ kind: 'waterfall', level: .7, pan: -.3 });
  const moon = atmosphereCue({ kind: 'celestial', level: .52, pan: .3 });
  assert.ok(water.strength < moon.strength / 3);
  score.focus(water);
  score.focus(moon);
  resolve({});
  await Promise.resolve();
  assert.equal(sources.length, 8);
  assert.ok(events.at(-1).value > 0);
  score.dispose();
});

test('each Core brings forward a different part of the same recording', async () => {
  const parts = new Set();
  for (const name of ['belief','courage','wonder','love','hope','knowledge','kindness','gratitude']) {
    const { score, events, gains } = harness();
    score.focus(chapterCue(name));
    await Promise.resolve();
    const highlighted = events.filter(e => e.duration === .17 && e.value > 1);
    assert.equal(highlighted.length, 1);
    parts.add(gains.findIndex(g => g.gain === highlighted[0].param));
    score.dispose();
  }
  assert.equal(parts.size, 8);
});
