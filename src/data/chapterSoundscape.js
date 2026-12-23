import { CORE_VOICE_IDS } from './coreSoundscape.js';
import { getCelestialTracerFocus } from './celestialTracerFocus.js';
import { getPaintedSubjects } from './paintedSubjects.js';

// Balance and color the same recording; never replay a motif per target.
const colors = {
  vault: 1,
  belief: 2, courage: 3, wonder: -1, gratitude: .5, knowledge: 1, kindness: -.5, hope: -1, love: 2,
  sports: 2, art: -.5, music: 1, literature: .5, star: -1, beacon: 1, courier: 0, reader: 2, ridge: 1,
};

export function chapterCue(name, pan = 0) {
  if (!Object.hasOwn(colors, name)) return null;
  const celestial = CORE_VOICE_IDS.includes(name) || name === 'star' || name === 'vault';
  const strength = celestial ? 1 : name === 'ridge' ? .18 : .5;
  return { id: name, strength, balance: Math.min(.45, Math.max(-.45, pan)), warmth: colors[name] };
}

export function atmosphereCue({ kind, level, pan = 0 }) {
  const eclipse = kind === 'celestial';
  const close = Math.min(1, level / .52);
  const strength = eclipse ? .64 + .36 * close : kind === 'gate' ? .38 + .19 * close : .06 + .15 * close;
  return { id: kind, strength, balance: pan, warmth: kind === 'gate' ? 3 : 1 };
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
