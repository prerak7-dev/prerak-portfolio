import { getSeason } from './themeAppearance.js';

// sRGB gold leaf: amber in the autumn plates, pale champagne in winter.
const gold = {
  default: [1, .735, .34],
  fall: [1, .655, .245],
  spring: [1, .745, .46],
  winter: [1, .82, .53],
};

export const satelliteGold = appearance => gold[getSeason(appearance)] ?? gold.default;

// Source positions in the composed viewport, in the same y-down system as
// the paintings. The band separates the two banks of career moons.
export function satelliteSun(group, x, y, width, height) {
  const portrait = width < height;
  let sx = .5, sy = .7;
  if (group === 'projects') {
    sx = portrait ? .77 : .87;
    sy = portrait ? .65 : .31;
  } else if (group === 'experience') {
    sx = .46;
    sy = portrait ? .53 : .46;
  }
  const dx = sx * width - x, dy = sy * height - y;
  const length = Math.hypot(dx, dy);
  return length > 1 ? [dx / length, dy / length] : [.8, -.6];
}

// A narrow gilded edge, wider light scattered in the paper, and two
// asynchronous specular catches. No noise frame or extra texture samples.
export const SATELLITE_LIGHT_GLSL = `
  float gildedFalloff(float x) { return exp2(-x * x); }

  vec4 reflectedSun(vec2 p, vec2 source, float width, vec3 gold, float day, float clock, float seed) {
    float r = length(p);
    float d = (r - 1.) / width;
    if (abs(d) > 8.) return vec4(0.);
    vec2 n = p / max(r, .001);
    float lit = dot(n, source);
    if (lit < -.24) return vec4(0.);
    float arc = smoothstep(-.24, .98, lit);
    float along = dot(n, vec2(-source.y, source.x));
    float fleck = .91 + .055 * sin(along * 83. + seed) + .035 * sin(along * 193.);
    float edge = gildedFalloff(d + .38) * fleck;
    float bloom = gildedFalloff(d * .29);
    float peak = gildedFalloff(along * 4.3);
    float soft = arc * (.48 + .52 * lit * lit);
    float sparkle = 0.;
    if (day < .5 && lit > .64) {
      float t = clock * (1.1 + .12 * sin(seed)) + seed;
      float a = along - .09 * sin(.53 * t);
      float b = along + .39 - .045 * cos(.71 * t);
      float flash = pow(.5 + .5 * sin(2.41 * t + sin(t)), 5.);
      float echo = pow(.5 + .5 * cos(1.89 * t + seed), 7.);
      float spread = .026 + width * 1.6;
      sparkle = (.24 + .76 * flash) * gildedFalloff(a / spread)
        + echo * .77 * gildedFalloff(b / spread);
      sparkle *= gildedFalloff(d * .42) + .28 * gildedFalloff(d * .18);
    }
    float strength = soft * (edge * (.76 + .23 * peak) + bloom * (.19 + .19 * peak));
    strength += .8 * sparkle;
    strength *= mix(1., .62, day) * (1. - smoothstep(6., 8., abs(d)));
    vec3 fire = mix(gold, vec3(1., .975, .84), clamp(.42 * peak * edge + sparkle, 0., 1.));
    return vec4(fire, min(1., strength));
  }
`;
