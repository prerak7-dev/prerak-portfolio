const LINEAR = Float64Array.from({ length: 256 }, (_, byte) => {
  const s = byte / 255;
  return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
});
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
const RINGS = [5, 12, 24, 38];
const unit = value => Math.min(1, Math.max(0, value));
const smooth = (a, b, value) => {
  const t = unit((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function fitPigmentMatte({ paint, backing, seed, core = seed, support, width, height }) {
  const matte = new Uint8Array(seed.length);
  const taps = RINGS.flatMap(radius => DIRECTIONS.map(([x, y]) => [x * radius, y * radius, radius]));
  for (let pixel = 0; pixel < seed.length; pixel++) {
    const prior = seed[pixel] / 255;
    if (core[pixel] >= 248) { matte[pixel] = 255; continue; }
    if (support[pixel] < 4 && prior <= .015) continue;

    const i = pixel * 3;
    const x = pixel % width, y = Math.floor(pixel / width);
    const br = LINEAR[backing[i]], bg = LINEAR[backing[i + 1]], bb = LINEAR[backing[i + 2]];
    const dr = LINEAR[paint[i]] - br, dg = LINEAR[paint[i + 1]] - bg, db = LINEAR[paint[i + 2]] - bb;
    const distance = dr * dr + dg * dg + db * db;
    if (distance < .000075) continue;
    // At a mixed pixel, original color = backing + alpha * (ink - backing).
    // Sample actual opaque ink near the edge, not an average color per layer.
    let best = Infinity, estimate = 0, residual = 1;
    for (const [dx, dy, radius] of taps) {
      const sx = x + dx, sy = y + dy;
      if (sx < 0 || sx >= width || sy < 0 || sy >= height) continue;
      const sample = sy * width + sx;
      if (core[sample] < 248) continue;
      const j = sample * 3;
      const fr = LINEAR[paint[j]] - br, fg = LINEAR[paint[j + 1]] - bg, fb = LINEAR[paint[j + 2]] - bb;
      const contrast = fr * fr + fg * fg + fb * fb;
      if (contrast < .001) continue;
      const t = (dr * fr + dg * fg + db * fb) / contrast;
      if (t <= 0 || t > 1.25) continue;
      const a = unit(t);
      const er = dr - a * fr, eg = dg - a * fg, eb = db - a * fb;
      const error = (er * er + eg * eg + eb * eb) / Math.max(.002, distance);
      const cost = error + radius * .0012 + Math.abs(a - prior) * .055;
      if (cost >= best) continue;
      best = cost; estimate = a; residual = error;
    }
    const availability = Math.max(smooth(3, 42, support[pixel]), smooth(0, .25, prior));
    const reliability = (1 - smooth(.045, .34, residual)) * smooth(.00009, .0024, distance);
    // An isolated ink fleck may have no opaque neighbor to borrow from.
    // Keep its observed pigment rather than smoothing it into the trimap.
    const bound = Math.max(
      dr < 0 ? -dr / Math.max(.001, br) : dr / Math.max(.001, 1 - br),
      dg < 0 ? -dg / Math.max(.001, bg) : dg / Math.max(.001, 1 - bg),
      db < 0 ? -db / Math.max(.001, bb) : db / Math.max(.001, 1 - bb),
    );
    const fallback = Math.min(prior, .18 + bound);
    matte[pixel] = Math.round(255 * unit((fallback + (Math.max(estimate, bound) - fallback) * reliability) * availability));
  }
  return matte;
}
