const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, value) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function oldGateLeft(y, portrait) {
  const shoulder = portrait ? .342 : .37;
  return shoulder - (portrait ? .185 : .152) * smooth(portrait ? .545 : .547, portrait ? .773 : .758, y);
}

export function leftGateRepairWeight(x, y, portrait) {
  const column = Math.abs(x - oldGateLeft(y, portrait));
  return (1 - smooth(portrait ? .047 : .043, portrait ? .094 : .089, column))
    * smooth(portrait ? .474 : .262, portrait ? .526 : .303, y)
    * (1 - smooth(portrait ? .728 : .712, portrait ? .784 : .782, y));
}

const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));

// The registered donor has separately painted terrain. Learn its tonal curve
// from the unmodified nearby ridges and splice in donor pigment behind the
// original column and stairs, not the original plate's scattered gate light.
export function restoreMountainBehindGate(night, donor, width, height, portrait) {
  const source = Buffer.from(night);
  const stride = 16, radius = Math.ceil(height * .048);
  const curve = (row, center) => {
    const totals = Array.from({ length: 3 }, () => [0, 0, 0, 0]);
    let weightSum = 0;
    for (let y = Math.max(0, row - radius); y < Math.min(height, row + radius); y += 5) {
      const v = (y + .5) / height;
      const vertical = 1 - Math.abs(y - row) / radius;
      for (let x = Math.floor(width * .105); x < width * .91; x += Math.max(2, Math.floor(width / 170))) {
        const u = (x + .5) / width;
        if (Math.abs(u - oldGateLeft(v, portrait)) < (portrait ? .099 : .096) || (u > .49 && u < .62)) continue;
        const distance = Math.abs(u - center);
        const weight = Math.exp(-75 * distance * distance) * vertical;
        const p = (y * width + x) * 4;
        for (let c = 0; c < 3; c++) {
          const a = donor[p + c], b = source[p + c];
          const sum = totals[c];
          sum[0] += a * weight;
          sum[1] += b * weight;
          sum[2] += a * a * weight;
          sum[3] += b * b * weight;
        }
        weightSum += weight;
      }
    }
    return totals.map(([sumA, sumB, squareA, squareB]) => {
      const a = sumA / weightSum, b = sumB / weightSum;
      const varianceA = Math.max(64, squareA / weightSum - a * a);
      const varianceB = Math.max(64, squareB / weightSum - b * b);
      const gain = clamp(Math.sqrt(varianceB / varianceA), .58, 1.7);
      return [gain, b - a * gain];
    });
  };
  const first = Math.floor((portrait ? .474 : .262) * height / stride) * stride;
  const last = Math.ceil((portrait ? .784 : .782) * height / stride) * stride;
  const curves = [];
  for (let y = first; y <= last; y += stride) curves.push(curve(y, oldGateLeft(y / height, portrait)));
  for (let y = first; y < Math.min(last, height); y++) {
    const row = (y - first) / stride;
    const top = curves[Math.floor(row)], bottom = curves[Math.ceil(row)];
    for (let x = 0; x < width; x++) {
      const weight = leftGateRepairWeight((x + .5) / width, (y + .5) / height, portrait);
      if (!weight) continue;
      const p = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const a = donor[p + c] * top[c][0] + top[c][1];
        const b = donor[p + c] * bottom[c][0] + bottom[c][1];
        night[p + c] = Math.round(mix(source[p + c], clamp(mix(a, b, row % 1), 0, 255), weight));
      }
    }
  }
}
