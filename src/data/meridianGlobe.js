const TAU = Math.PI * 2;
const tilt = .23;
const cosTilt = Math.cos(tilt), sinTilt = Math.sin(tilt);
const noon = [.758, .465, .457];
const luma = [.2126, .7152, .0722];
const phase = .54;
const unit = value => Math.max(0, Math.min(1, value));
const smooth = (lo, hi, value) => {
  const t = unit((value - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

// Match the loading/reduced-motion plate to the shader's initial axial pose.
export function meridianGlobeSurface(x, y, turn = 0) {
  const radius = Math.hypot(x, y), edge = Math.max(1, radius);
  const nx = x / edge, ny = -y / edge, z = Math.sqrt(Math.max(0, 1 - radius * radius));
  const latitude = Math.asin(Math.max(-1, Math.min(1, cosTilt * ny - sinTilt * nx)));
  const longitude = Math.atan2(cosTilt * nx + sinTilt * ny, z);
  const u = phase + (longitude + turn) / TAU;
  const light = smooth(-.44, .88, nx * noon[0] + ny * noon[1] + z * noon[2]);
  return { u: u - Math.floor(u), v: .5 - latitude / Math.PI, z, light };
}

export function meridianDayGlobeTone(pigment, { z, light }) {
  const density = 1 - smooth(.59, .95, pigment.reduce((sum, color, i) => sum + color * luma[i], 0));
  return 1 - (.031 + .072 * density) * (1 - light) * (1.30 - .30 * z);
}

export const MERIDIAN_GLOBE_GLSL = `
  vec3 meridianGlobeNormal(vec2 local, float r) {
    return vec3(local.x, -local.y, 0.) / max(1., r) + vec3(0., 0., sqrt(max(0., 1. - r * r)));
  }

  vec2 meridianGlobeUv(vec3 n, float turn) {
    float lon = atan(${cosTilt} * n.x + ${sinTilt} * n.y, max(.000001, n.z));
    float lat = asin(clamp(${cosTilt} * n.y - ${sinTilt} * n.x, -1., 1.));
    return vec2(${phase} + (lon + turn) / ${TAU}, .5 + lat / ${Math.PI});
  }

  float meridianDayGlobeTone(vec3 pigment, vec3 n) {
    float light = smoothstep(-.44, .88, dot(n, vec3(${noon.join(', ')})));
    float density = 1. - smoothstep(.59, .95, dot(pigment, vec3(${luma.join(', ')})));
    return 1. - (.031 + .072 * density) * (1. - light) * (1.30 - .30 * n.z);
  }
`;
