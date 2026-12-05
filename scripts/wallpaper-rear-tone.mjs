const CELL = 8;
const RADIUS = 9;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function matchRearTone({ paint, clean, guard, width, height }) {
  const columns = Math.ceil(width / CELL), rows = Math.ceil(height / CELL);
  const stride = columns + 1;
  const integral = new Float64Array(stride * (rows + 1) * 4);

  // Measure the registration from known, unobstructed scenery only. Do not
  // learn the tone of a cliff, shore or its baked shadow for the rear plate.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      if (guard[pixel] > 8) continue;
      const i = pixel * 3;
      const r = paint[i] - clean[i], g = paint[i + 1] - clean[i + 1], b = paint[i + 2] - clean[i + 2];
      const difference = Math.max(Math.abs(r), Math.abs(g), Math.abs(b));
      const weight = 1 - clamp((difference - 20) / 34, 0, 1);
      const cell = ((Math.floor(y / CELL) + 1) * stride + Math.floor(x / CELL) + 1) * 4;
      integral[cell] += weight;
      integral[cell + 1] += r * weight;
      integral[cell + 2] += g * weight;
      integral[cell + 3] += b * weight;
    }
  }
  for (let y = 1; y <= rows; y++) {
    for (let x = 1; x <= columns; x++) {
      const i = (y * stride + x) * 4;
      for (let c = 0; c < 4; c++) {
        integral[i + c] += integral[i - 4 + c] + integral[i - stride * 4 + c] - integral[i - (stride + 1) * 4 + c];
      }
    }
  }
  const field = new Float32Array(columns * rows * 3);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const left = Math.max(x - RADIUS, 0), right = Math.min(x + RADIUS + 1, columns);
      const top = Math.max(y - RADIUS, 0), bottom = Math.min(y + RADIUS + 1, rows);
      const a = (top * stride + left) * 4, b = (top * stride + right) * 4;
      const c = (bottom * stride + left) * 4, d = (bottom * stride + right) * 4;
      const count = integral[d] - integral[b] - integral[c] + integral[a];
      const confidence = clamp(count / ((right - left) * (bottom - top) * CELL * CELL * .24), 0, 1);
      for (let channel = 1; channel <= 3; channel++) {
        const sum = integral[d + channel] - integral[b + channel] - integral[c + channel] + integral[a + channel];
        field[(y * columns + x) * 3 + channel - 1] = clamp(sum / Math.max(1, count), -12, 26) * confidence;
      }
    }
  }

  const matched = Buffer.from(clean);
  for (let y = 0; y < height; y++) {
    const fy = clamp((y + .5) / CELL - .5, 0, rows - 1);
    const top = Math.floor(fy), bottom = Math.min(top + 1, rows - 1), v = fy - top;
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      if (guard[pixel] <= 8) continue;
      const fx = clamp((x + .5) / CELL - .5, 0, columns - 1);
      const left = Math.floor(fx), right = Math.min(left + 1, columns - 1), u = fx - left;
      const a = (top * columns + left) * 3, b = (top * columns + right) * 3;
      const c = (bottom * columns + left) * 3, d = (bottom * columns + right) * 3;
      for (let channel = 0; channel < 3; channel++) {
        const above = field[a + channel] * (1 - u) + field[b + channel] * u;
        const below = field[c + channel] * (1 - u) + field[d + channel] * u;
        const i = pixel * 3 + channel;
        matched[i] = Math.round(clamp(clean[i] + above * (1 - v) + below * v, 0, 255));
      }
    }
  }
  return matched;
}
