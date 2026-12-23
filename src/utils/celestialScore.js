// Each MP3 contains eight equal, phase-aligned strips of one performance:
// deep bass, low strings, middle voices, upper melody, woodwind register,
// shimmer, attacks and hall. At unity the strips reconstruct the full mix.
const parts = {
  belief: 1, courage: 6, wonder: 4, gratitude: 3, knowledge: 2, kindness: 5, hope: 7, love: 0,
  celestial: 3, gate: 0, ridge: 1, vault: 4,
  sports: 6, art: 3, music: 2, literature: 1, star: 4, beacon: 1, courier: 6, reader: 2,
  'rail:Home': 0, 'rail:Cores': 1, 'rail:Portfolio Projects': 6, 'rail:Education': 3,
  'rail:Experience': 2, 'rail:Hobbies': 5, 'rail:Contact': 4,
};
const leadLevels = [1.25, 1.15, 1.65, 1.9, 2, 2.4, 2.1, 1.3];
const MEMORY_SECONDS = 10;
const BRIDGE_SECONDS = .85;
const CROSSOVER_HZ = 86;

export function createCelestialScore(context, bus, load) {
  const gain = context.createGain();
  const distance = context.createBiquadFilter();
  const weight = context.createBiquadFilter();
  const pan = context.createStereoPanner?.();
  const center = context.createGain(), stereo = context.createGain();
  const depth = context.createGain();
  for (const mono of [center, depth]) {
    mono.channelCountMode = 'explicit';
    mono.channelCount = 1;
  }
  gain.gain.value = 0;
  distance.type = 'lowpass';
  distance.Q.value = .55;
  weight.type = 'lowshelf';
  weight.frequency.value = 155;
  distance.connect(weight);
  // Matched fourth-order Linkwitz-Riley branches keep the low drums and
  // strings in phase at the split. Web Audio specifies pass-filter Q in dB.
  const crossover = [];
  const split = type => {
    let input = weight;
    for (let i = 0; i < 2; i++) {
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = CROSSOVER_HZ;
      filter.Q.value = 20 * Math.log10(Math.SQRT1_2);
      crossover.push(filter);
      input = input.connect(filter);
    }
    return input;
  };
  split('lowpass').connect(depth).connect(gain);
  const orchestra = split('highpass');
  orchestra.connect(center).connect(pan ?? gain);
  orchestra.connect(stereo).connect(pan ?? gain);
  pan?.connect(gain);
  gain.connect(bus);

  const visits = new Map();
  let layers, pending, target, leftAt, retire, retryAt = 0, disposed = false;
  const move = (param, value, duration) => {
    const now = context.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, duration);
  };
  const stop = (delay = 0) => {
    for (const { voice, level } of layers ?? []) {
      voice.onended = () => { voice.disconnect(); level.disconnect(); };
      voice.stop(context.currentTime + delay);
    }
    layers = null;
    visits.clear();
  };
  const mix = (fresh = false) => {
    const { id, strength, balance, warmth } = target;
    const now = context.currentTime;
    for (const [key, at] of visits) if (now - at > MEMORY_SECONDS) visits.delete(key);
    const lead = parts[id];
    if (lead !== undefined && strength >= .5) visits.set(lead, now);
    // Each different body brings the full orchestra closer. A long hover
    // reaches the same breadth, but takes longer than following a constellation.
    const charge = Math.min(1, Math.max(0, visits.size - 1) / 3);
    // A single encounter spotlights one section. Returning to the same
    // section cannot add another copy. At full charge all eight reach unity.
    layers.forEach(({ level }, i) => {
      const solo = i === lead;
      const bed = lead === undefined ? .72 : visits.has(i) ? .85 : .18;
      const value = solo ? leadLevels[i] : bed;
      // Even at full orchestration a new solo gets a short accent before
      // settling back into the original ensemble balance.
      const accent = solo ? (value - 1) * charge * .78 : 0;
      move(level.gain, value + (1 - value) * charge + accent, solo ? .17 : .58);
      if (accent) level.gain.setTargetAtTime(1, now + 1.4, 1.1);
    });
    const bloom = strength >= .6 ? 2.8 - charge * 2.32 : .8;
    const swell = charge * strength;
    if (fresh) {
      for (const [param, initial] of [[distance.frequency, 1300], [center.gain, .7],
        [stereo.gain, .3], [depth.gain, 1], [weight.gain, 0]]) {
        param.cancelScheduledValues(now);
        param.setValueAtTime(initial, now);
      }
    }
    // Let the centered foundation arrive before the wider hall opens.
    // Only the orchestra follows the pointer; the bass stays grounded.
    const deepDb = 3 * strength + 2 * swell;
    move(depth.gain, 10 ** (deepDb / 20), .52 - .29 * swell);
    const width = .34 + .66 * strength;
    move(stereo.gain, width, bloom);
    move(center.gain, 1 - width, bloom);
    move(distance.frequency, 650 + 19000 * strength ** 2, bloom);
    // Deepen the score without pushing the ambient recordings through the shelf.
    const bassBoostDb = 3 + 1.5 * swell;
    move(weight.gain, warmth + bassBoostDb, .65);
    move(gain.gain, strength * (.56 + .24 * charge), fresh ? .32 : .65);
    if (pan) move(pan.pan, balance * .32, .46);
  };
  const release = (immediate = false) => {
    if (!target && !immediate) return;
    target = null;
    leftAt = context.currentTime;
    clearTimeout(retire);
    if (gain.gain.cancelAndHoldAtTime) gain.gain.cancelAndHoldAtTime(leftAt);
    else gain.gain.cancelScheduledValues(leftAt);
    if (immediate) {
      // A brief release prevents cutting the waveform mid-cycle on mute.
      gain.gain.setTargetAtTime(0, leftAt, .012);
      stop(.08);
      return;
    }
    // Bridge the empty sky between targets, then allow the hall tail to recede.
    gain.gain.setTargetAtTime(0, leftAt + BRIDGE_SECONDS, 1.16);
    retire = setTimeout(stop, MEMORY_SECONDS * 1000);
  };
  return {
    focus(next) {
      if (disposed) return;
      // Count the time spent on a body up to departure, not just entry.
      if (layers && target?.strength >= .5 && parts[target.id] !== undefined && target.id !== next?.id) {
        visits.set(parts[target.id], context.currentTime);
      }
      if (!next) return release();
      if (target?.id === next.id && Math.abs(target.balance - next.balance) < .045
        && Math.abs(target.strength - next.strength) < .04 && (layers || pending)) return;
      clearTimeout(retire);
      if (!target && context.currentTime - leftAt > MEMORY_SECONDS) stop();
      target = next;
      if (layers) return mix();
      if (pending || context.currentTime < retryAt) return;
      pending = load().then(buffer => {
        pending = null;
        if (!buffer) { retryAt = context.currentTime + 4.5; return; }
        if (disposed || !target) return;
        const span = buffer.duration / leadLevels.length;
        const start = context.currentTime + .03;
        layers = leadLevels.map((_, i) => {
          const voice = context.createBufferSource(), level = context.createGain();
          level.gain.value = 0;
          voice.buffer = buffer;
          voice.loop = true;
          voice.loopStart = i * span;
          voice.loopEnd = (i + 1) * span;
          voice.connect(level).connect(distance);
          voice.start(start, voice.loopStart);
          return { voice, level };
        });
        mix(true);
      });
    },
    reset() { release(true); },
    depart() {
      disposed = true;
      clearTimeout(retire);
      move(gain.gain, 0, .24);
      stop(1.6);
    },
    dispose() {
      disposed = true;
      release(true);
      for (const node of [distance, weight, ...crossover, depth, center, stereo, gain, pan]) node?.disconnect();
    },
  };
}
