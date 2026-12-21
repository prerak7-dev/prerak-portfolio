import { HOME_SOUND_ROOT, RIPPLE_TAKES, RIPPLE_TAKE_SECONDS } from '../data/homeSoundscape.js';
import { CORE_SOUND_ROOT, coreHarmonyCue } from '../data/coreSoundscape.js';
import { chapterCue } from '../data/chapterSoundscape.js';

const busFade = .084;
const acousticFade = .24;
const quiet = .002;
const revisions = { ripple: 3, celestial: 3, waterfall: 4, mountain: 4, thunder: 4, stone: 4 };

// Keep the fundamental centered. A slightly detuned companion and a wide
// pair of third harmonics swell slowly without restarting a sample loop.
function orbitalBass(context, bus, hz) {
  const envelope = context.createGain();
  envelope.gain.value = 0;
  envelope.connect(bus);
  const partials = [
    [hz, .15, 0], [hz + .17, .047, 0], [hz * 2, .064, 0],
    [hz * 3 - .13, .036, -.64], [hz * 3 + .13, .036, .64],
  ].map(([frequency, level, pan]) => {
    const source = context.createOscillator();
    const gain = context.createGain();
    const panner = pan && context.createStereoPanner?.();
    source.frequency.value = frequency;
    gain.gain.value = level;
    source.connect(gain);
    if (panner) {
      panner.pan.value = pan;
      gain.connect(panner).connect(envelope);
    } else gain.connect(envelope);
    source.start();
    return source;
  });
  return {
    gain: envelope.gain,
    stop() {
      partials.forEach(source => source.stop());
      envelope.disconnect();
    },
  };
}

export function createHomeAudioMix(Context, base) {
  const context = new Context();
  const bus = context.createGain();
  const tone = context.createBiquadFilter();
  const limiter = context.createDynamicsCompressor();
  bus.gain.value = 0;
  tone.type = 'highshelf';
  tone.frequency.value = 2850;
  tone.gain.value = -1.8;
  limiter.threshold.value = -10;
  limiter.knee.value = 16;
  limiter.ratio.value = 3.5;
  limiter.attack.value = .018;
  limiter.release.value = .25;
  bus.connect(tone).connect(limiter).connect(context.destination);
  const assets = new Map(), tracks = new Map(), transients = new Set();
  let focus = null, enabled = false, visible = true, disposed = false, rippleTake = 0, activeRipples = 0, sealLevel = 0;
  let coreIntent = null, coreFocus = null, coreRelease;

  const update = (param, target, timeConstant) => {
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(target, context.currentTime, timeConstant);
  };
  const load = kind => {
    if (assets.has(kind)) return assets.get(kind);
    const file = coreHarmonyCue(kind) ? `${CORE_SOUND_ROOT}${kind}.wav` : `${HOME_SOUND_ROOT}${kind}.wav?v=${revisions[kind] ?? 2}`;
    const pending = fetch(`${base}${file}`).then(response => {
      if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
      return response.arrayBuffer();
    }).then(bytes => disposed ? null : context.decodeAudioData(bytes)).catch(() => {
      assets.delete(kind);
      return null;
    });
    assets.set(kind, pending);
    return pending;
  };
  const isAudible = () => enabled && visible && !disposed && context.state === 'running';
  const mixBus = () => update(bus.gain, enabled && visible ? .38 : 0, busFade);
  const panTo = (panner, pan, time = .19) => {
    if (panner) update(panner.pan, pan, time);
  };
  const stop = track => {
    clearTimeout(track.retire);
    if (!track.source) return;
    track.source.stop();
    track.bass?.stop();
    track.bass = null;
    [track.source, track.gain, track.filter, track.panner].forEach(node => node?.disconnect());
    track.source = null;
  };
  const apply = track => {
    if (!track.source) return;
    const { pan = 0, cutoff = 5200, rate = 1 } = track.desired;
    const level = track.desired.level * (track.kind === 'gate' ? 1 - .87 * Math.sqrt(sealLevel) : 1);
    const stone = track.kind === 'stone';
    const time = stone ? .041 : acousticFade;
    const applied = track.applied;
    if (Math.abs(level - applied.level) > (stone ? .002 : .005)) {
      update(track.gain.gain, applied.level = level, time);
      if (track.bass) update(track.bass.gain, level, .35);
    }
    if (Math.abs(pan - applied.pan) > .015) panTo(track.panner, applied.pan = pan);
    if (Math.abs(cutoff - applied.cutoff) > 24) update(track.filter.frequency, applied.cutoff = cutoff, stone ? .04 : .23);
    if (Math.abs(rate - applied.rate) > .008) update(track.source.playbackRate, applied.rate = rate, .042);
  };
  const play = kind => {
    if (!tracks.has(kind)) tracks.set(kind, { kind, retryAt: 0 });
    return tracks.get(kind);
  };
  const voice = (kind, desired) => {
    const track = play(kind);
    if (!desired || desired.level < quiet || !isAudible()) {
      track.desired = null;
      if (track.source && !track.retire) {
        update(track.gain.gain, 0, kind === 'stone' ? .086 : .31);
        if (track.bass) update(track.bass.gain, 0, .33);
        track.applied.level = 0;
        track.retire = setTimeout(() => { track.retire = 0; stop(track); }, kind === 'stone' ? 730 : 2000);
      }
      return;
    }
    track.desired = desired;
    clearTimeout(track.retire); track.retire = 0;
    if (track.source) { apply(track); return; }
    if (track.loading || performance.now() < track.retryAt) return;
    track.loading = true;
    load(kind).then(buffer => {
      track.loading = false;
      if (!buffer) { track.retryAt = performance.now() + 4500; return; }
      if (!track.desired || !isAudible()) return;
      const source = context.createBufferSource(), gain = context.createGain();
      const filter = context.createBiquadFilter(), panner = context.createStereoPanner?.();
      source.buffer = buffer; source.loop = true;
      gain.gain.value = 0;
      filter.type = 'lowpass'; filter.frequency.value = track.desired.cutoff;
      filter.Q.value = .26;
      if (panner) { gain.connect(panner).connect(bus); panner.pan.value = track.desired.pan ?? 0; }
      else gain.connect(bus);
      source.connect(filter).connect(gain);
      if (track.desired.bassHz) track.bass = orbitalBass(context, bus, track.desired.bassHz);
      Object.assign(track, { source, gain, filter, panner,
        applied: { level: 0, pan: track.desired.pan ?? 0, cutoff: track.desired.cutoff, rate: 1 } });
      apply(track);
      source.start();
    });
  };

  // A short, panned glass overtone answers the choir. Schedule against the
  // audio clock so a busy animation frame cannot change the rhythm.
  let phrase, lastPhrase = -Infinity;
  const releasePhrase = () => {
    if (!phrase) return;
    update(phrase.gain, 0, .065);
    phrase = null;
  };
  const playPhrase = ({ notes, step, pan }) => {
    const now = context.currentTime;
    if (now - lastPhrase < .2) return;
    lastPhrase = now;
    releasePhrase();
    const envelope = context.createGain(), stereo = context.createStereoPanner?.();
    phrase = envelope;
    if (stereo) { stereo.pan.value = pan; envelope.connect(stereo).connect(bus); }
    else envelope.connect(bus);
    let remaining = notes.length;
    notes.forEach((frequency, i) => {
      const note = context.createOscillator(), gain = context.createGain();
      const start = now + i * step;
      note.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.028 / (1 + .25 * i), start + .043);
      gain.gain.exponentialRampToValueAtTime(.00001, start + 1.22);
      note.connect(gain).connect(envelope);
      transients.add(note);
      note.onended = () => {
        transients.delete(note);
        note.disconnect(); gain.disconnect();
        if (--remaining === 0) {
          envelope.disconnect(); stereo?.disconnect();
          if (phrase === envelope) phrase = null;
        }
      };
      note.start(start); note.stop(start + 1.24);
    });
  };

  const switchCore = cue => {
    if (coreFocus && coreFocus !== cue?.kind) voice(coreFocus, null);
    coreFocus = cue?.kind ?? null;
    if (cue) voice(cue.kind, cue);
  };
  const clearCore = () => {
    releasePhrase();
    clearTimeout(coreRelease);
    coreIntent = null;
    switchCore(null);
  };

  return {
    async enable() {
      await context.resume();
      if (disposed || context.state !== 'running') return false;
      enabled = true;
      mixBus();
      // These two cues can be requested on the very next gesture.
      load('ripple'); load('stone');
      return true;
    },
    disable() {
      enabled = false;
      clearCore();
      mixBus();
      tracks.forEach(track => voice(track.kind, null));
      focus = null;
    },
    visibility(value) {
      if (visible === value) return;
      visible = value;
      mixBus();
      if (!value) {
        clearCore();
        tracks.forEach(track => voice(track.kind, null));
        focus = null;
      }
    },
    atmosphere(cue) {
      const kind = cue?.kind ?? null;
      if (focus && focus !== kind) voice(focus, null);
      focus = kind;
      if (kind) voice(kind, cue);
    },
    core(name, pan, immediate = false) {
      if (immediate || !isAudible()) { clearCore(); return; }
      if (name === (coreIntent?.name ?? null)) return;
      const intent = { name };
      coreIntent = intent;
      clearTimeout(coreRelease);
      const cue = chapterCue(name, pan);
      if (cue?.notes) playPhrase(cue);
      else releasePhrase();
      // Bridge short gaps between bodies and hold the previous voice while the next decodes.
      coreRelease = setTimeout(() => switchCore(null), cue ? 850 : 105);
      if (cue) load(cue.kind).then(buffer => {
        if (!buffer || coreIntent !== intent || !isAudible()) return;
        clearTimeout(coreRelease);
        switchCore(cue);
      });
    },
    seal(profile) {
      sealLevel = profile?.level ?? 0;
      voice('stone', profile);
      // Let the dry contact lead while the gate's sustained notes fall behind it.
      const gate = tracks.get('gate');
      if (gate?.desired) apply(gate);
    },
    ripple(pan) {
      if (!isAudible()) return;
      const started = performance.now();
      load('ripple').then(buffer => {
        if (!buffer || !isAudible() || activeRipples >= 3 || performance.now() - started > 250) return;
        const source = context.createBufferSource(), gain = context.createGain(), panner = context.createStereoPanner?.();
        source.buffer = buffer;
        source.connect(gain);
        gain.gain.value = .55;
        if (panner) { panner.pan.value = pan; gain.connect(panner).connect(bus); } else gain.connect(bus);
        activeRipples++;
        transients.add(source);
        source.onended = () => { activeRipples--; transients.delete(source); source.disconnect(); gain.disconnect(); panner?.disconnect(); };
        // Align an already-decoded asset with the accepted ripple, not the pointerdown.
        const offset = rippleTake * RIPPLE_TAKE_SECONDS;
        rippleTake = (rippleTake + 1) % RIPPLE_TAKES;
        source.start(context.currentTime, offset, RIPPLE_TAKE_SECONDS);
      });
    },
    dispose() {
      disposed = true;
      clearTimeout(coreRelease);
      tracks.forEach(stop);
      transients.forEach(source => source.stop());
      assets.clear(); tracks.clear();
      context.close().catch(() => {});
    },
  };
}
