import { getSeason, isLightAppearance } from './themeAppearance.js';

// The Cores painting and the smaller suns share projection and relief.
export const SOLAR_SURFACE_GLSL = `
  vec3 paintedSolarSurface(sampler2D atlas, vec2 local, float phase, float body) {
    vec3 sphere = meridianGlobeNormal(local, length(local));
    vec3 pigment = texture2D(atlas, meridianGlobeUv(sphere, phase + body * 2.11)).rgb;
    // The hot face turns under a camera-fixed highlight; the shoreline and
    // the painted corona remain in the original scene, not on the sphere.
    float relief = smoothstep(-.43, .92, dot(sphere, vec3(-.32, .41, .85)));
    return pigment * (.86 + .15 * relief);
  }
`;

const penumbra = {
  default: [.45, .31, .19],
  fall: [.61, .17, .046],
  spring: [.63, .2, .34],
  winter: [.16, .34, .57],
};

export const solarShadow = appearance => penumbra[getSeason(appearance)];

export function coresGlobeAtlas(appearance) {
  return `cinematic/cores-globe-v1/${getSeason(appearance)}-${isLightAppearance(appearance) ? 'light' : 'dark'}.webp`;
}
