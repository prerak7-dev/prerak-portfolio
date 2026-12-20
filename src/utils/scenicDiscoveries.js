import { getPaintedSubjects } from '../data/paintedSubjects.js';
import { APPEARANCE_IDS } from '../data/themeAppearance.js';

export const MAX_DISCOVERIES = 3;
export const DISCOVERY_DURATION = 6200;
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = value => { const t = clamp(value); return t * t * t * (t * (t * 6 - 15) + 10); };

export function discoveryContext(sceneIndex, theme, portrait) {
  return sceneIndex + Math.max(0, APPEARANCE_IDS.indexOf(theme)) * 8 + Number(portrait) * 64;
}

export function getScenicDiscoveries(sceneIndex, portrait = false) {
  return getPaintedSubjects(sceneIndex, portrait).flatMap(({ kind, region, horizon }, index) => kind === 'water' ? [{
    id: index, kind: 2, index, region, horizon, lake: sceneIndex === 5, label: 'Stir the water',
    anchor: [clamp(region[0], .08, .88), clamp(region[1], .14, .92)],
  }] : []);
}

// The moving paint feathers along the bank; the interactive lane starts at
// the actual waterline, below the gate and its seal target.
export function homeWaterHitBounds([x, y, rx, ry], portrait) {
  return [x - rx * .91, Math.max(portrait ? .758 : .776, y - ry * .94), x + rx * .91, y + ry * .91];
}

export function findScenicDiscovery(targets, x, y) {
  if (x < 0 || x > 1 || y < 0 || y > 1) return undefined;
  return targets.find(({ region: [cx, cy, rx, ry], horizon }) => y <= horizon
    && Math.abs((x - cx) / rx) < .94 && Math.abs((y - cy) / ry) < .94);
}

export function isScenicTap(start, end, elapsed) {
  return elapsed <= 650 && Math.hypot(end.x - start.x, end.y - start.y) < 10;
}

export function createDiscoveryField() {
  let pulses = [];
  const cooldowns = new Map();
  const prune = now => {
    pulses = pulses.filter(pulse => now - pulse.started < (pulse.lake ? 3700 : DISCOVERY_DURATION)
      && (pulse.released === null || now - pulse.released < 500));
  };
  return {
    trigger(target, point, context, now) {
      const key = `${context}:${target.id}`;
      if (now - (cooldowns.get(key) ?? -Infinity) < (target.lake ? 330 : 1800)) return false;
      prune(now);
      // Do not evict a visible ripple when the water is tapped repeatedly.
      if (pulses.length >= MAX_DISCOVERIES) return false;
      cooldowns.set(key, now);
      if (cooldowns.size > 32) cooldowns.delete(cooldowns.keys().next().value);
      pulses.push({ index: target.index, lake: target.lake, x: point.x, y: point.y, context, started: now, released: null });
      return true;
    },
    sample(now) {
      prune(now);
      return pulses.map(pulse => {
        const age = Math.max(0, now - pulse.started);
        const envelope = pulse.lake
          ? smooth(age / 145) * (1 - smooth((age - 450) / 3250))
          : smooth(age / 900) * (1 - smooth((age - 2600) / (DISCOVERY_DURATION - 2600)));
        const strength = envelope * (pulse.released === null ? 1 : 1 - smooth((now - pulse.released) / 500));
        return { ...pulse, age: age / 1000, strength };
      });
    },
    release(now) { pulses.forEach(pulse => { pulse.released ??= now; }); },
    clear() { pulses = []; cooldowns.clear(); },
  };
}
