import { coreHarmonyCue } from './coreSoundscape.js';
import { getCelestialTracerFocus } from './celestialTracerFocus.js';
import { getPaintedSubjects } from './paintedSubjects.js';

// A single D pentatonic palette. The two shores answer each other, while
// the four print collections vary the rhythm and direction of the phrase.
const phrases = {
  sports:    { choir: 'courage', notes: [220, 293.66, 440], step: .135 },
  art:       { choir: 'wonder', notes: [587.33, 493.88, 329.63], step: .29 },
  music:     { choir: 'love', notes: [293.66, 440, 659.26, 880], step: .21 },
  literature: { choir: 'knowledge', notes: [329.63, 493.88, 440], step: .34 },
  star:      { choir: 'wonder', notes: [587.33, 880, 1174.66], step: .19 },
  beacon:    { choir: 'hope', notes: [220, 440], step: .43 },
  courier:   { choir: 'kindness', notes: [493.88, 659.26, 493.88], step: .16 },
  reader:    { choir: 'belief', notes: [440, 293.66], step: .38 },
};

export function chapterCue(name, pan = 0) {
  const stereo = Math.min(.45, Math.max(-.45, pan));
  if (name === 'ridge') return { kind: 'mountain', level: .21, cutoff: 2950, rate: .94, pan: stereo };
  if (!Object.hasOwn(phrases, name)) return coreHarmonyCue(name, stereo);
  const { choir, notes, step } = phrases[name];
  const voice = coreHarmonyCue(choir, stereo);
  return { ...voice, level: voice.level * .74, notes, step };
}

// Use the same native painting coordinates as the tracer and motion layers.
// Never project an orbital voice onto its reflection below the horizon.
export function paintedHarmony(scene, portrait, x, y) {
  if (scene < 3 || scene > 5 || x < 0 || y < 0 || x > 1 || y > 1) return null;
  const moon = getPaintedSubjects(scene, portrait).find(subject => subject.kind === 'spin');
  if (moon) {
    const [cx, cy, rx, ry] = moon.region;
    if (Math.hypot((x - cx) / rx, (y - cy) / ry) <= 1) return 'gratitude';
  }
  const { centerX, centerY, radiusX, radiusY, maxY } = getCelestialTracerFocus(scene, portrait);
  const radius = Math.hypot((x - centerX) / radiusX, (y - centerY) / radiusY);
  if (scene === 3 && Math.abs(radius - 1) * radiusY < .055) return 'ridge';
  if (radius > 1 || y > maxY) return null;
  return scene === 3 ? 'knowledge' : scene === 4 ? 'wonder' : 'hope';
}
