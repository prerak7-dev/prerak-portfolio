export const COURIER_ARRIVAL_MS = 1780;
export const COURIER_EXIT_MS = 1260;

const TAU = 2 * Math.PI;
const rest = { x: 0, y: 0, tilt: 0, scale: 1 };
const poses = new WeakMap();

// A single path clock keeps the bank and climb registered to the crossing.
// Carry the entire pose into a departure, even halfway through an approach.
export function courierPose(t, departure) {
  if (departure) {
    const u = t * t;
    return {
      x: departure.x + (96 - departure.x) * u * (1.4 - .4 * t),
      y: departure.y * (1 - u) + u * (16 - 29 * t),
      tilt: departure.tilt * (1 - u) - 14 * u + 4 * Math.sin(Math.PI * t) ** 2,
      scale: departure.scale + (.72 - departure.scale) * u,
    };
  }
  const remaining = (1 - t) ** 2;
  return {
    x: -66 * remaining,
    y: remaining * (8 - 57 * t + 58 * t * t),
    tilt: remaining * (-12 + 34 * t),
    scale: 1 - .32 * remaining,
  };
}

export function courierJourney(node, exiting) {
  const departure = exiting ? poses.get(node) ?? rest : null;
  return t => {
    const pose = courierPose(t, departure);
    poses.set(node, pose);
    node.style.transform = `translate3d(${pose.x}vw,${pose.y}dvh,0) rotate(${pose.tilt}deg) scale(${pose.scale})`;
  };
}

export function flightBeat(time) {
  // Three gathering strokes, then an extended glide with the wrists still working.
  const cycle = time * TAU / 9.6;
  const glide = (.5 + .5 * Math.cos(cycle)) ** 4;
  const phase = 4 * cycle - .45 * Math.sin(cycle) + .075 * Math.sin(4 * cycle);
  const power = 1 - .84 * glide;
  return {
    phase, power,
    rise: .022 * Math.cos(phase - .8) * power - .035 * Math.sin(cycle),
    drift: .046 * Math.sin(cycle - .7),
    pitch: -.033 * Math.cos(cycle) + .025 * power * Math.sin(phase - .4),
  };
}

// Atlas in original pixels: row 1 runs tip-to-shoulder, row 2 tail-to-beak.
// Integrate the tangent outwards. A common chord direction keeps neighboring
// sections joined, while a delayed wrist lets the primaries trail the downbeat.
function wing(ctx, art, beat, far) {
  const phase = beat.phase - (far ? .08 : 0);
  const root = (far ? .84 : .30) + .57 * beat.power * Math.cos(phase);
  const span = far ? .56 : .675;
  const count = 32, step = span / count;
  const chord = span * 280 / 624;
  const fold = .92 + .08 * beat.power * Math.sin(phase);
  const nx = -Math.sin(root), ny = Math.cos(root);
  let x = far ? .773 : .75, y = far ? -.033 : -.01;
  ctx.save();
  if (far) ctx.globalAlpha *= .84;
  for (let i = 0; i < count; i++) {
    const t = (i + .5) / count;
    const delay = t * (.22 + 1.16 * t);
    const bend = .53 * beat.power * (Math.cos(phase - delay) - Math.cos(phase));
    const angle = root + bend + .13 * Math.sin(Math.PI * t) - .29 * t * t;
    const dx = Math.cos(angle) * fold, dy = Math.sin(angle);
    ctx.save();
    ctx.transform(dx, dy, nx, ny, x, y);
    ctx.drawImage(art, 624 - (i + 1) * 19.5, 0, 19.5, 280,
      -step, -.33 * chord, step + .002, chord);
    ctx.restore();
    x -= dx * step;
    y -= dy * step;
  }
  ctx.restore();
}

function body(ctx, art, beat, time) {
  // Keep the talons, seal and head rigid. Only the trailing plumage catches
  // the wake; both displacement and slope vanish at its join with the back.
  const offset = t => t * t * (.046 * Math.sin(beat.phase - t * 2.3) * beat.power
    + .034 * Math.sin(time * 2.1 - t * 2.8));
  const unit = 1 / 624;
  const top = -107 * unit;
  ctx.drawImage(art, 306, 280, 318, 280, 306 * unit, top, 318 * unit, 280 * unit);
  let y = 0;
  for (let i = 1; i <= 18; i++) {
    const next = offset(i / 18);
    const x = 306 - i * 17;
    ctx.save();
    ctx.transform(unit, (y - next) / 17, 0, unit, x * unit, top + next);
    ctx.drawImage(art, x, 280, 17.5, 280, 0, 0, 17.5, 280);
    ctx.restore();
    y = next;
  }
}

export function drawCourier(ctx, art, time) {
  const { width, height } = ctx.canvas;
  const beat = flightBeat(time);
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 1.52, width / 1.52);
  ctx.translate(.95 + beat.drift, .89 + beat.rise);
  ctx.rotate(beat.pitch);
  ctx.translate(-.71, 0);
  wing(ctx, art, beat, true);
  body(ctx, art, beat, time);
  wing(ctx, art, beat, false);
  ctx.restore();
}
