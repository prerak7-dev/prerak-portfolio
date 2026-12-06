const TAU = 2 * Math.PI;
const STEPS = 448;
const SPIN_PERIODS = [19, 22, 18, 24, 26];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smooth = t => t * t * (3 - 2 * t);

export function coreMoonSize(love, { short, portrait }) {
  return 1.5 * (love ? (short ? 25 : portrait ? 34 : 44) : short ? 18 : portrait ? 25 : 31);
}

export function coreMoonTurn(index, seconds, reducedMotion) {
  const phase = index * 72;
  if (reducedMotion) return phase;
  const turn = seconds * 360 / SPIN_PERIODS[index];
  // A slight modulation keeps the pigment from reading as a rigid dial.
  return phase + (index % 2 ? 1 : -1) * (turn + 4 * Math.sin(turn * Math.PI / 180));
}

// One tilted, slightly bowed rail. Parameterize by distance so the five moons
// do not bunch up at the tight ends of the projected ellipse.
export function createCoreOrbit(suns, width, height, { short, portrait }) {
  const [left, center, right] = suns;
  const inset = coreMoonSize(true, { short, portrait }) / 2 + 8;
  const x = clamp((left.x + right.x) / 2, width * .47, width * .53);
  const y = (left.y + right.y + center.y * 2) / 4
    + center.radius * (portrait ? .18 : short ? -.09 : -.29);
  const rx = clamp((right.x - left.x) / 2 + width * .065, width * .32, Math.min(x, width - x) - inset);
  const ry = Math.min(center.radius * (portrait ? .84 : .60), height * (portrait ? .078 : .091));
  const tilt = Math.min(ry * .31, short ? 7 : 16);
  const point = angle => {
    const along = Math.cos(angle);
    const depth = Math.sin(angle);
    const bow = portrait ? .15 + .07 * depth : .26 + .18 * depth;
    return {
      angle, depth, x: x + rx * along,
      y: y + ry * (depth - bow * depth ** 2)
        + tilt * along + ry * .13 * depth * along ** 2,
    };
  };
  const distance = [0];
  let previous = point(0);
  for (let i = 1; i <= STEPS; i++) {
    const next = point(i / STEPS * TAU);
    distance.push(distance[i - 1] + Math.hypot(next.x - previous.x, next.y - previous.y));
    previous = next;
  }
  const length = distance.at(-1);
  const fractionAtRim = distance[STEPS / 2] / length;
  return { point, distance, length, fractionAtRim };
}

export function sampleCoreOrbit(rail, fraction) {
  const distance = ((fraction % 1 + 1) % 1) * rail.length;
  let lo = 0, hi = STEPS;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (rail.distance[mid] <= distance) lo = mid;
    else hi = mid;
  }
  const blend = (distance - rail.distance[lo]) / (rail.distance[hi] - rail.distance[lo]);
  return rail.point((lo + blend) / STEPS * TAU);
}

export function coreMoonPose(rail, index, time, reducedMotion, { short, portrait }) {
  const fraction = reducedMotion ? rail.fractionAtRim * (.10 + index * .20)
    : .055 + index / 5 + (time + 1.6 * Math.sin(time * .075)) / 46;
  const point = sampleCoreOrbit(rail, fraction);
  const float = time * .81 + index * 1.47;
  const bob = reducedMotion ? 0 : (.81 * Math.sin(float) + .19 * Math.sin(float * 2 + point.angle))
    * (short ? 2 : portrait ? 3 : 5);
  return {
    ...point, y: point.y + bob,
    scale: .78 + .22 * smooth((point.depth + 1) * .5),
    reveal: reducedMotion ? 1 : smooth(clamp(point.depth / .18, 0, 1)),
  };
}
