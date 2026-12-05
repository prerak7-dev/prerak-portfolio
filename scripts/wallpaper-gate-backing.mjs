const smooth = (lo, hi, value) => {
  const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

// Extend the original surrounding color behind the gate, using the clean
// plate for the scenery itself. Never use pixels containing the gate, its
// reflection, or another moving foreground subject as color samples.
export async function registerGateBacking({ sharp, paint, clean, near, scene, stone, width, height }) {
  const count = width * height;
  const occupied = Buffer.alloc(count);
  for (let p = 0; p < count; p++) {
    const i = p * 3;
    occupied[p] = Math.max(stone[p], scene[i], scene[i + 1], near[i], near[i + 1], near[i + 2]);
  }
  // Keep the finest tips and rails out of background samples even where
  // their opacity falls below the threshold of the fitted matte.
  const guarded = await sharp(occupied, { raw: { width, height, channels: 1 } })
    .erode(10).greyscale().raw().toBuffer();
  const channels = Array.from({ length: 4 }, () => Buffer.alloc(count));
  for (let p = 0; p < count; p++) {
    const i = p * 3;
    const weight = 1 - smooth(2, 16, guarded[p]);
    for (let c = 0; c < 3; c++) channels[c][p] = Math.round(128 + (paint[i + c] - clean[i + c]) * weight / 2);
    channels[3][p] = Math.round(255 * weight);
  }

  // Treat all four channels as data; Sharp would premultiply RGBA on resize.
  const blurChannel = async (source, sigma) => {
    const raw = { width, height, channels: 1 };
    const w = Math.ceil(width / 3), h = Math.ceil(height / 3);
    const small = await sharp(source, { raw }).resize(w, h).greyscale().raw().toBuffer();
    const blurred = await sharp(small, { raw: { width: w, height: h, channels: 1 } })
      .blur(sigma).greyscale().raw().toBuffer();
    return sharp(blurred, { raw: { width: w, height: h, channels: 1 } })
      .resize(width, height).greyscale().raw().toBuffer();
  };
  const [red, green, blue, weights, extent] = await Promise.all([
    ...channels.map(channel => blurChannel(channel, 8)),
    blurChannel(stone, 6),
  ]);
  const correction = [red, green, blue];
  const registered = Buffer.from(clean);
  const contact = Buffer.alloc(count);
  for (let p = 0; p < count; p++) {
    const i = p * 3;
    const reach = smooth(3, 36, extent[p]);
    const confidence = smooth(13, 66, weights[p]);
    const local = smooth(66, 250, channels[3][p]);
    const amount = reach * Math.max(confidence, local);
    contact[p] = Math.round(255 * amount);
    if (!contact[p]) continue;
    const weight = Math.max(weights[p] / 255, .07);
    for (let c = 0; c < 3; c++) {
      const continuation = clean[i + c] + Math.max(-110, Math.min(110, (correction[c][p] - 128) * 2 / weight));
      const color = continuation + (paint[i + c] - continuation) * local;
      registered[i + c] = Math.round(Math.max(0, Math.min(255, clean[i + c] + (color - clean[i + c]) * amount)));
    }
  }
  return { registered, contact };
}
