import { MERIDIAN_GATE_SCALE } from '../data/meridianHome.js';

export const HINGED_GATE_GLSL = `
  // The closed and rotated leaves use the same painted samples. Return the
  // inverse perspective projection and antialias only the inner slab outline.
  vec3 gateLeafUV(vec2 p, vec4 edges, vec2 base, vec2 lens) {
    float along = (p.x - edges.x) / (edges.y - edges.x);
    float t = along / max(.05, lens.x - along * lens.y);
    float yCenter = (edges.z + base.x) * .5;
    float y = yCenter + (p.y - yCenter) * (1. + t * lens.y);
    float top = mix(edges.z, edges.w, t);
    float bottom = mix(base.x, base.y, t);
    float a = fwidth(t) * .71 + .001;
    float b = fwidth(y) * .71 + .00035;
    float cover = smoothstep(-a, a, t) * (1. - smoothstep(1. - a, 1. + a, t));
    cover *= smoothstep(top - b, top + b, y) * (1. - smoothstep(bottom - b, bottom + b, y));
    return vec3(mix(edges.x, edges.y, t), y, cover);
  }

  float gateFreeEdge(vec2 p, vec4 edges, vec2 base, vec2 lens, float aa, float swing) {
    float perspective = 1. + lens.y;
    float edge = mix(edges.x, edges.y, lens.x / perspective);
    float center = (edges.z + base.x) * .5;
    float top = center + (edges.w - center) / perspective;
    float bottom = center + (base.y - center) / perspective;
    float edgeDepth = sign(edges.y - edges.x) * (p.x - edge);
    float thickness = .009 * ${MERIDIAN_GATE_SCALE} * swing * sqrt(max(0., 1. - lens.x * lens.x));
    return smoothstep(-aa, aa, edgeDepth) * (1. - smoothstep(thickness - aa, thickness + aa, edgeDepth))
      * smoothstep(top, top + .004, p.y) * (1. - smoothstep(bottom - .004, bottom, p.y));
  }

  vec3 thresholdStone(vec2 source, vec4 edges, vec2 lens) {
    vec2 seal = (source - uOutgoingSeal.xy) / max(vec2(.0001), uOutgoingSeal.zw);
    // The lock seats into the frame; its engraving is never duplicated on
    // the leaves. Replace only its painted footprint with adjacent stone.
    float lock = (1. - smoothstep(.78, 1.24, length(seal))) * smoothstep(.02, .17, uGateIllumination);
    vec2 donor = vec2(mix(edges.x, source.x, .78), source.y - uOutgoingSeal.w * 2.5);
    vec3 face = mix(readPainting(uScene, source).rgb, readPainting(uScene, donor).rgb, lock);
    float turn = 1. - lens.x;
    float grain = dot(face, vec3(.2126, .7152, .0722));
    float across = clamp((source.x - edges.x) / (edges.y - edges.x), 0., 1.);
    float diffuse = 1. - turn * (.49 - .16 * across);
    return face * diffuse + uPigment * grain * turn * across * .15;
  }

  vec4 movingThreshold(vec3 under, vec3 beyond, vec2 p) {
    float opened = uGateIllumination;
    float scale = ${MERIDIAN_GATE_SCALE};
    if (opened <= .00001 || p.x < uGateLeft.x - .037 * scale || p.x > uGateRight.x + .037 * scale) return vec4(under, 0.);
    float floor = (uGateBase.y + uGateBase.w) * .5;
    float crown = min(uGateLeft.w, uGateRight.w);
    if (p.y < crown - .006 * scale || p.y > floor + .19 * scale) return vec4(under, 0.);
    float middle = (uGateLeft.y + uGateRight.y) * .5;
    float height = clamp((p.y - crown) / (floor - crown), 0., 1.);

    if (p.y >= floor + .022 * scale) {
      // Wake only the real painted reflection, with a soft run of light from
      // the basin toward the threshold. Never add geometry over the shore.
      float water = (p.y - floor) / scale - .022;
      float crest = mix(.127, .012, opened);
      float wave = exp(-pow(abs(water - crest) / .04, 2.));
      float lane = 1. - smoothstep(.008, .035 + water * .06, abs(p.x - middle) / scale);
      float glint = lane * wave * opened * .16 * (1. - smoothstep(.135, .18, water));
      vec2 source = vec2(middle + (p.x - middle) * (.73 + .11 * sin(p.y * 187.)), p.y);
      vec3 reflected = readPainting(uScene, source).rgb;
      return vec4(mix(under, max(under, reflected), glint), 0.);
    }

    vec3 restA = gateLeafUV(p, uGateLeft, uGateBase.xy, vec2(1., 0.));
    vec3 restB = gateLeafUV(p, uGateRight, uGateBase.zw, vec2(1., 0.));
    vec3 left = gateLeafUV(p, uGateLeft, uGateBase.xy, uGateHinges.xy);
    vec3 right = gateLeafUV(p, uGateRight, uGateBase.zw, uGateHinges.zw);
    float aa = fwidth(p.x) * .85 + .0003;
    float slit = smoothstep(uGateLeft.y - aa, uGateLeft.y + aa, p.x)
      * (1. - smoothstep(uGateRight.y - aa, uGateRight.y + aa, p.x));
    slit *= smoothstep(crown, crown + .011, p.y) * (1. - smoothstep(floor - .01, floor, p.y));
    float window = max(slit, max(restA.z, restB.z));
    float entrance = window * smoothstep(.012, .18, opened);
    // The opening and the dissolve look onto the same world-space pixels.
    // Occlusion recedes as more of the sky becomes visible between the leaves.
    float depth = mix(.48, .96, opened) * (.82 + .18 * smoothstep(.03, .42, height));
    float hingeDistance = min(p.x - uGateLeft.x, uGateRight.x - p.x);
    float jamb = smoothstep(0., .012, hingeDistance);
    float recess = (1. - .27 * smoothstep(.86, 1., height)) * mix(.67, 1., jamb);
    vec3 passage = beyond * depth * recess;
    vec3 pixel = mix(under, passage, entrance);

    float rimA = gateFreeEdge(p, uGateLeft, uGateBase.xy, uGateHinges.xy, aa, opened);
    float rimB = gateFreeEdge(p, uGateRight, uGateBase.zw, uGateHinges.zw, aa, opened);
    vec3 stoneA = thresholdStone(left.xy, uGateLeft, uGateHinges.xy);
    vec3 stoneB = thresholdStone(right.xy, uGateRight, uGateHinges.zw);
    vec3 sideA = mix(thresholdStone(vec2(uGateLeft.y - .003, left.y), uGateLeft, uGateHinges.xy) * .53, uPigment, .22);
    vec3 sideB = mix(thresholdStone(vec2(uGateRight.y + .003, right.y), uGateRight, uGateHinges.zw) * .59, uPigment, .26);
    pixel = mix(pixel, sideA, rimA * entrance);
    pixel = mix(pixel, sideB, rimB * entrance);
    pixel = mix(pixel, stoneA, left.z * window);
    pixel = mix(pixel, stoneB, right.z * window);

    // The rotating medallion seats back into its recess as the gap widens.
    vec2 lock = (p - uOutgoingSeal.xy) / max(vec2(.0001), uOutgoingSeal.zw);
    float plate = sealCircleCoverage(lock) * (1. - smoothstep(.09, .35, opened));
    return vec4(mix(pixel, under, plate), entrance);
  }
`;
