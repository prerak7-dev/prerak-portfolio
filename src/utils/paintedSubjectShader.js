import { MAX_PAINTED_SUBJECTS } from '../data/paintedSubjects.js';
import { MERIDIAN_GLOBE_GLSL } from '../data/meridianGlobe.js';
import { MAX_DISCOVERIES } from './scenicDiscoveries.js';

export const PAINTED_BACKDROP_CLIP_GLSL = `
  float paintedBackdropCoverage(vec2 point, vec4 boundary) {
    if (boundary.z <= 0.) return 1.;
    return 1. - smoothstep(.992, 1., length((point - boundary.xy) / boundary.zw));
  }
`;

export const PAINTED_SUBJECT_GLSL = `
  ${PAINTED_BACKDROP_CLIP_GLSL}
  ${MERIDIAN_GLOBE_GLSL}
  uniform vec4 uOutgoingActorRegions[${MAX_PAINTED_SUBJECTS}];
  uniform vec4 uIncomingActorRegions[${MAX_PAINTED_SUBJECTS}];
  uniform vec4 uOutgoingActorMotion[${MAX_PAINTED_SUBJECTS}];
  uniform vec4 uIncomingActorMotion[${MAX_PAINTED_SUBJECTS}];
  uniform vec2 uOutgoingActorEdges[${MAX_PAINTED_SUBJECTS}];
  uniform vec2 uIncomingActorEdges[${MAX_PAINTED_SUBJECTS}];
  uniform int uOutgoingActorCount, uIncomingActorCount;
  uniform float uActorTime, uActorStrength, uActorIdle;
  uniform int uDiscoveryCount;
  uniform vec4 uDiscoveries[${MAX_DISCOVERIES}], uDiscoveryOrigins[${MAX_DISCOVERIES}];
  uniform float uOutgoingDiscoveryContext, uIncomingDiscoveryContext;
  uniform vec4 uOutgoingBackdropClip, uIncomingBackdropClip;

  vec4 readPainting(sampler2D painting, vec2 point) {
    return texture2D(painting, vec2(clamp(point.x, 0., 1.), 1. - clamp(point.y, 0., 1.)));
  }

  vec2 rotatePaint(vec2 point, float angle) {
    float c = cos(angle), s = sin(angle);
    return vec2(point.x * c + point.y * s, -point.x * s + point.y * c);
  }

  float insidePainting(vec2 point) {
    return smoothstep(0., .012, min(min(point.x, 1. - point.x), min(point.y, 1. - point.y)));
  }

  vec3 paintedSolarSurface(sampler2D atlas, vec2 local, float phase, float body) {
    vec3 sphere = meridianGlobeNormal(local, length(local));
    vec3 pigment = texture2D(atlas, meridianGlobeUv(sphere, phase + body * 2.11)).rgb;
    // The hot face turns under a camera-fixed highlight; the shoreline and
    // the painted corona remain in the original scene, not on the sphere.
    float relief = smoothstep(-.43, .92, dot(sphere, vec3(-.32, .41, .85)));
    return pigment * (.86 + .15 * relief);
  }

  vec4 animatePainting(sampler2D painting, sampler2D solarAtlas, vec2 point, float incoming, bool registeredSky, float settledOrbit, vec3 subjectCoverage, out float coverage) {
    vec4 original = readPainting(painting, point);
    vec4 result = original;
    coverage = 0.;
    if (registeredSky) return original;
    for (int i = 0; i < ${MAX_PAINTED_SUBJECTS}; i++) {
      if (incoming < .5 && i >= uOutgoingActorCount || incoming > .5 && i >= uIncomingActorCount) break;
      vec4 region = mix(uOutgoingActorRegions[i], uIncomingActorRegions[i], incoming);
      vec4 motion = mix(uOutgoingActorMotion[i], uIncomingActorMotion[i], incoming);
      vec2 edge = mix(uOutgoingActorEdges[i], uIncomingActorEdges[i], incoming);
      vec2 local = (point - region.xy) / region.zw;
      if (max(abs(local.x), abs(local.y)) > 1.) continue;
      bool roundSubject = motion.x < 1.5 || motion.x > 5.5;
      float distance = roundSubject ? length(local) : max(abs(local.x), abs(local.y));
      float weight = 1. - smoothstep(motion.x > 5.5 ? .82 : .78, motion.x > 5.5 ? .97 : 1., distance);
      weight *= 1. - smoothstep(edge.x - edge.y, edge.x + edge.y, point.y);
      if (motion.x < .5) weight *= (1. - settledOrbit)
        * paintedBackdropCoverage(point, mix(uOutgoingBackdropClip, uIncomingBackdropClip, incoming));
      else if (motion.x < 1.5) weight *= subjectCoverage.x;
      if (motion.x > 5.5) weight *= subjectCoverage.z;
      if (motion.x > 1.5 && motion.x < 2.5) {
        // The trailing hem slopes up toward the left. A rectangular feather
        // also catches the flowers below it, especially in portrait artwork.
        float hem = mix(-.06, .72, smoothstep(-.65, .02, local.x));
        weight *= subjectCoverage.y * (1. - smoothstep(.1, .6, local.x)) * smoothstep(-.95, -.35, local.y)
          * (1. - smoothstep(hem - .12, hem, local.y));
      } else if (motion.x > 3.5 && motion.x < 4.5) weight *= 1. - smoothstep(.5, .98, local.y);
      weight *= insidePainting(point) * uActorStrength;
      if (weight < .00001) continue;
      float waterInk = 0.;
      vec2 waterShift = vec2(0.);
      for (int j = 0; j < ${MAX_DISCOVERIES}; j++) {
        if (j >= uDiscoveryCount) break;
        vec4 discovery = uDiscoveries[j], origin = uDiscoveryOrigins[j];
        if (abs(origin.z - mix(uOutgoingDiscoveryContext, uIncomingDiscoveryContext, incoming)) > .1) continue;
        if (abs(discovery.y - float(i)) > .1) continue;
        if (motion.x > 2.5 && motion.x < 3.5) {
          vec2 offset = (point - origin.xy) / (region.zw * vec2(.5, .65));
          float radius = length(offset);
          float rough = sin(offset.x * 17. + offset.y * 8.) * .035 + sin(offset.x * 31. - offset.y * 19.) * .016;
          float front = discovery.z * .42;
          float band = exp(-pow((radius + rough - front) * 2.3, 2.));
          float ripple = sin((radius + rough) * 24. - discovery.z * 9.) * band * discovery.w;
          waterShift += normalize(offset + vec2(.0001)) * region.zw * vec2(.006, .022) * ripple;
          waterInk += ripple * .055;
        }
      }
      float phase = uActorTime * motion.y;
      vec4 paint;
      if (motion.x < .5) {
        // One continuous paper-plane orbit, not two cross-fading copies of
        // the rim. Quadrature drift carries the motion through each turn.
        float angle = sin(phase) * motion.z * .18;
        vec2 turned = rotatePaint(local, angle);
        turned += vec2(cos(phase), sin(phase)) * motion.z * .18;
        vec2 displacement = (turned - local) * region.zw;
        // Pin the crop and shoreline in UV space: blending two sampled
        // colors here would bring back a second edge around the body.
        float border = min(min(point.x, 1. - point.x), min(point.y, 1. - point.y));
        float cropPin = border / (border + length(displacement) + .001);
        vec2 source = point + displacement * weight * cropPin;
        paint = readPainting(painting, source);
        result = paint;
        coverage = max(coverage, weight);
        continue;
      } else if (motion.x > 4.5 && motion.x < 5.5) {
        // Each sample keeps travelling in one direction. Its reset happens at
        // zero weight while the other sample carries the original brushwork.
        float a = fract(phase / 6.28318530718 + float(i) * .173);
        float b = fract(a + .5);
        float blend = .5 - .5 * cos(a * 6.28318530718);
        float flutter = .025 * sin(phase + local.y * 5.);
        vec2 sourceA = region.xy + vec2(local.x + flutter, clamp(local.y - (a - .5) * motion.z, -.93, .93)) * region.zw;
        vec2 sourceB = region.xy + vec2(local.x + flutter, clamp(local.y - (b - .5) * motion.z, -.93, .93)) * region.zw;
        weight *= (1. - smoothstep(.45, .92, abs(local.x))) * smoothstep(-.98, -.6, local.y)
          * (1. - smoothstep(.58, .98, local.y));
        weight *= smoothstep(.035, .32, dot(original.rgb, vec3(.213, .715, .072)));
        float validA = blend * insidePainting(sourceA), validB = (1. - blend) * insidePainting(sourceB);
        float valid = validA + validB;
        paint = (readPainting(painting, sourceA) * validA + readPainting(painting, sourceB) * validB) / max(valid, .00001);
        weight *= valid;
      } else if (motion.x > 5.5) {
        float warmth = (original.r + original.g - 2. * original.b) / max(.1, original.r + original.g + original.b);
        weight *= smoothstep(.030, .105, warmth);
        paint = vec4(paintedSolarSurface(solarAtlas, local, phase, float(i)), original.a);
      } else if (motion.x < 1.5) {
        paint = readPainting(painting, region.xy + rotatePaint(local, phase) * region.zw);
      } else {
        vec2 shift;
        if (motion.x < 2.5) {
          shift = motion.z * region.zw * vec2(sin(phase + local.y * 2.2 + local.x * 2.6)
            + .33 * sin(phase * 2. - local.y * 3.7 + local.x), .3 * cos(phase + local.y * 2.7));
        } else if (motion.x < 3.5) {
          shift = motion.z * region.zw * vec2(sin(phase + local.y * 7. + local.x * 1.3),
            .35 * sin(phase * 1.6 + local.x * 5.));
        } else {
          shift = motion.z * region.zw * (1. - local.y) * .5
            * vec2(sin(phase + local.y * 3.), .2 * cos(phase + local.x * 2.));
        }
        paint = readPainting(painting, point + (shift + waterShift) * weight);
      }
      paint.rgb = clamp(paint.rgb + paint.rgb * waterInk, 0., 1.);
      result = mix(result, paint, weight);
      coverage = max(coverage, weight);
    }
    return result;
  }
`;
