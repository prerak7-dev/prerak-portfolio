import { getPaintedSubjects } from './paintedSubjects.js';
import { GATE_WALLPAPER_DEPTH } from '../utils/wallpaperMotion.js';
import { MERIDIAN_ECLIPSE_DEPTH, meridianGateRegion } from './meridianHome.js';

export const HOME_SOUND_ROOT = 'audio/home-v1/';
export const RIPPLE_TAKE_SECONDS = 1.65;
export const RIPPLE_TAKES = 3;
export const HOME_SOUND_NAMES = ['waterfall', 'mountain', 'leaves', 'cloak', 'celestial', 'thunder', 'gate', 'stone', 'ripple'];

const smooth = (lo, hi, value) => {
  const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};
const cue = (kind, region, depth, level, cutoff, focus = 1) => ({ kind, region, depth, level, cutoff, focus });

function soundZones(portrait) {
  const subjects = getPaintedSubjects(0, portrait);
  const region = kind => subjects.find(subject => subject.kind === kind).region;
  const falls = subjects.filter(subject => subject.kind === 'waterfall').map(({ region: [x, y, rx, ry] }, i) =>
    cue('waterfall', [x, y, rx * 1.42, ry], !portrait && i === 0 ? .74 : .14,
      .89 * (portrait ? [.65, .43] : [.88, .58, .36])[i], (portrait ? [4100, 2450] : [6100, 3650, 2100])[i], 2.15));
  if (portrait) falls.unshift(cue('waterfall', [.095, .661, .035, .098], .74, .89 * .87, 5600, 2.15));
  return [
    ...falls,
    cue('cloak', region('cloth'), .74, .35, 3850, 2.5),
    cue('leaves', region('canopy'), .74, .65, 7200, 1.35),
    cue('leaves', portrait ? [.963, .780, .115, .138] : [.976, .737, .087, .202], 1.18, .51, 6300, 1.27),
    cue('celestial', region('orbit'), MERIDIAN_ECLIPSE_DEPTH, .57, 7300, 1.38),
    ...(portrait ? [
      [.253, .478, .145, .047], [.774, .495, .178, .064], [.912, .562, .119, .055],
    ] : [[.221, .454, .166, .086], [.239, .579, .104, .081], [.788, .508, .206, .094]])
      .map(ellipse => cue('mountain', ellipse, .14, .315, 3650, 1.20)),
    ...(portrait ? [[.295, .369, .203, .062], [.751, .381, .168, .083], [.223, .108, .152, .081]]
      : [[.299, .218, .174, .143], [.357, .306, .118, .066], [.883, .142, .123, .132], [.877, .297, .10, .08]])
      .map(ellipse => cue('thunder', ellipse, 0, .43, 2200, .94)),
    ...(portrait ? [[.513, .592, .232, .126], [.516, .701, .353, .044]]
      : [[.500, .480, .159, .188], [.501, .680, .284, .075]])
      .map(ellipse => cue('gate', meridianGateRegion(ellipse, portrait), GATE_WALLPAPER_DEPTH, .59, 5600, 1.37)),
  ];
}

const ZONES = [soundZones(false), soundZones(true)];

export function locateHomeSound(point, projection, portrait, parallax = { x: 0, y: 0 }, previous = null) {
  const { left, top, width, height } = projection;
  if (!width || !height) return null;
  let best = null;
  for (const zone of ZONES[Number(portrait)]) {
    const [cx, cy, rx, ry] = zone.region;
    const x = (point.x - left - parallax.x * zone.depth) / width;
    const y = (point.y - top - parallax.y * zone.depth) / height;
    if (x < 0 || x > 1 || y < 0 || y > 1) continue;
    const proximity = 1 - smooth(.18, 1, Math.hypot((x - cx) / rx, (y - cy) / ry));
    if (!proximity) continue;
    const score = proximity * zone.focus + (previous === zone.kind ? .065 : 0);
    if (score <= (best?.score ?? 0)) continue;
    best = { kind: zone.kind, score, level: zone.level * proximity,
      cutoff: zone.cutoff * (.66 + proximity * .34), pan: Math.max(-.65, Math.min(.65, (x - .5) * 1.45)) };
    // D1 under the D4/A4 choir; follow the same proximity envelope.
    if (zone.kind === 'celestial') best.bassHz = 36.71;
  }
  return best;
}

export function sealSoundProfile(pose) {
  const speed = Math.min(1, Math.abs(pose?.velocity || 0) / .135);
  const grip = smooth(.016, .83, speed);
  return { level: grip * .73, rate: .48 + speed * .81, cutoff: 750 + 2850 * grip };
}
