import { HOME_SOUND_ROOT, RIPPLE_TAKES, RIPPLE_TAKE_SECONDS } from '../data/homeSoundscape.js';
import { createCelestialScore } from './celestialScore.js';
import { chapterCue, atmosphereCue } from '../data/chapterSoundscape.js';

const busFade = .084;
const acousticFade = .24;
const quiet = .002;
const revisions = { ripple: 3, waterfall: 4, mountain: 4, thunder: 4, stone: 4 };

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
  let focus = null, enabled = false, visible = true, disposed = false, rippleTake = 0, activeRipples = 0;
  let landmark = null, atmosphere = null, rail = null;

  const update = (param, target, timeConstant) => {
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(target, context.currentTime, timeConstant);
  };
  const load = (kind, signal) => {
    if (assets.has(kind)) return assets.get(kind);
    const file = kind.endsWith('.mp3') ? kind : `${HOME_SOUND_ROOT}${kind}.wav?v=${revisions[kind] ?? 2}`;
    const pending = fetch(`${base}${file}`, { signal }).then(response => {
      if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
      return response.arrayBuffer();
    }).then(bytes => disposed || signal?.aborted ? null : context.decodeAudioData(bytes)).catch(() => {
      if (assets.get(kind) === pending) assets.delete(kind);
      return null;
    });
    assets.set(kind, pending);
    return pending;
  };
  let movement, controller, score;
  const chapter = id => {
    const file = `audio/constellations/${id}.mp3`;
    if (file === movement) return;
    score?.depart();
    controller?.abort();
    assets.delete(movement);
    rail = landmark = atmosphere = null;
    movement = file;
    controller = new AbortController();
    const { signal } = controller;
    score = createCelestialScore(context, bus, () => load(file, signal));
    if (enabled) load(file, signal);
  };
  const conduct = () => score.focus(rail ?? landmark ?? atmosphere);
  const resetScore = () => {
    rail = landmark = atmosphere = null;
    score?.reset();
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
    [track.source, track.gain, track.filter, track.panner].forEach(node => node?.disconnect());
    track.source = null;
  };
  const apply = track => {
    if (!track.source) return;
    const { pan = 0, cutoff = 5200, rate = 1 } = track.desired;
    const level = track.desired.level;
    const stone = track.kind === 'stone';
    const time = stone ? .041 : acousticFade;
    const applied = track.applied;
    if (Math.abs(level - applied.level) > (stone ? .002 : .005)) {
      update(track.gain.gain, applied.level = level, time);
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
      Object.assign(track, { source, gain, filter, panner,
        applied: { level: 0, pan: track.desired.pan ?? 0, cutoff: track.desired.cutoff, rate: 1 } });
      apply(track);
      source.start();
    });
  };

  return {
    chapter,
    async enable(id = 'intro') {
      await context.resume();
      if (disposed || context.state !== 'running') return false;
      enabled = true;
      mixBus();
      // Warm the first interactions only after the visitor opts into sound.
      chapter(id);
      load('ripple'); load('stone'); load(movement, controller.signal);
      return true;
    },
    disable() {
      enabled = false;
      resetScore();
      mixBus();
      tracks.forEach(track => voice(track.kind, null));
      focus = null;
    },
    visibility(value) {
      if (visible === value) return;
      visible = value;
      mixBus();
      if (!value) {
        resetScore();
        tracks.forEach(track => voice(track.kind, null));
        focus = null;
      }
    },
    atmosphere(cue) {
      const kind = cue?.kind ?? null;
      const natural = kind === 'celestial' || kind === 'gate' ? null : kind;
      if (focus && focus !== natural) voice(focus, null);
      focus = natural;
      if (natural) voice(natural, cue);
      atmosphere = isAudible() && cue ? atmosphereCue(cue) : null;
      conduct();
    },
    core(name, pan) {
      const next = isAudible() && name ? chapterCue(name, pan) : null;
      if (landmark?.id === 'ridge' || next?.id === 'ridge') {
        voice('mountain', next?.id === 'ridge'
          ? { level: .21, cutoff: 2950, rate: .94, pan: next.balance } : null);
      }
      landmark = next;
      conduct();
    },
    rail(id, pan) {
      rail = isAudible() && id ? { id: 'rail:' + id, strength: .73, balance: pan, warmth: 1 } : null;
      conduct();
    },
    seal(profile) {
      voice('stone', profile);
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
      controller?.abort();
      score?.dispose();
      tracks.forEach(stop);
      transients.forEach(source => source.stop());
      assets.clear(); tracks.clear();
      context.close().catch(() => {});
    },
  };
}
