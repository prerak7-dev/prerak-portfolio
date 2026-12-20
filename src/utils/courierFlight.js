export const COURIER_ARRIVAL_MS = 1780;
export const COURIER_EXIT_MS = 1260;

const TAU = Math.PI * 2;
const strips = 28;

// The illustration is a 2:1 atlas. Express distances relative to the full
// body length, and integrate the bend outward from the shoulder.
function wing(ctx, art, phase, far) {
  const span = far ? .69 : .78;
  const width = art.width;
  const height = Math.floor(width * .217);
  const chord = span * height / width;
  const step = span / strips;
  let x = .775, y = .332;
  const root = (far ? .69 : .28) + (far ? 1.03 : .83) * Math.cos(phase);
  const fold = .88 + .12 * Math.sin(phase);
  ctx.save();
  for (let i = 0; i < strips; i++) {
    const t = (i + .5) / strips;
    const delayed = phase - 1.42 * t * t;
    const angle = root + .75 * (Math.cos(delayed) - Math.cos(phase)) - .17 * t;
    const dx = Math.cos(angle) * fold, dy = Math.sin(angle);
    // All cross sections use the same normal so adjacent strips share
    // their whole edge, including when the wrist is changing direction.
    ctx.save();
    ctx.transform(dx, dy, -Math.sin(root), Math.cos(root), x, y);
    ctx.drawImage(art, (strips - 1 - i) * width / strips, 0, width / strips, height,
      -step, -.5 * chord, step + .003, chord);
    ctx.restore();
    x -= dx * step;
    y -= dy * step;
  }
  ctx.restore();
}

export function drawCourier(ctx, art, time) {
  const { width, height } = ctx.canvas;
  const phase = time * TAU / 1.64 + .22 * Math.sin(time * 1.6);
  const lift = .036 * Math.cos(phase - .56) + .025 * Math.sin(time * 1.22);
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(width / 1.4, height / 1.6);
  ctx.translate(.91 + .042 * Math.sin(time * .94), .83 + lift);
  ctx.rotate(.038 * Math.sin(phase) - .035 * Math.sin(time * 1.22));
  ctx.translate(-.71, -.332);
  wing(ctx, art, phase - .11, true);
  ctx.drawImage(art, 0, art.height * .45, art.width, art.height * .55, 0, .225, 1, .275);
  wing(ctx, art, phase, false);
  ctx.restore();
}
