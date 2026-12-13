import { MERIDIAN_GATE_SCALE } from '../data/meridianHome.js';

export const HINGED_GATE_GLSL = `
  vec3 gateContours(vec2 p) {
    vec2 uv = (p - uGateContourBounds.xy) / max(vec2(.0001), uGateContourBounds.zw);
    if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return vec3(0.);
    return readPainting(uGateContour, uv).rgb;
  }

  // Undo the perspective swing before looking up the authored silhouette.
  // A stone edge and the paint on either side use the same inverse projection.
  vec2 gateLeafUV(vec2 p, vec4 edges, vec2 base, vec2 lens) {
    float along = (p.x - edges.x) / (edges.y - edges.x);
    float t = along / max(.025, lens.x - along * lens.y);
    float yCenter = (edges.z + base.x) * .5;
    float y = yCenter + (p.y - yCenter) * (1. + t * lens.y);
    return vec2(mix(edges.x, edges.y, t), y);
  }

  float gateLeafCoverage(vec2 source, float right) {
    return dot(gateContours(source).rg, vec2(1. - right, right));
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
    float diffuse = 1. - turn * (.37 - .12 * across);
    return face * diffuse + uPigment * grain * turn * across * .085;
  }

  vec3 gateCarvedLeaf(vec3 under, vec2 p, vec4 edges, vec2 base, vec2 lens, float right, float pocket) {
    vec2 face = gateLeafUV(p, edges, base, lens);
    float cover = gateLeafCoverage(face, right);
    float swing = sqrt(max(0., 1. - lens.x * lens.x));
    // Sample the extruded thickness along the same outline. This leaves the
    // chip marks and stepped sill attached to the exposed side of each leaf.
    float size = abs(edges.y - edges.x) * .14 * swing;
    float falloff = 1. / (1. + lens.y);
    vec2 width = vec2(sign(edges.y - edges.x) * size, (p.y - (edges.z + base.x) * .5) * .045 * swing) * falloff;
    vec2 back = gateLeafUV(p - width, edges, base, lens);
    vec2 midway = gateLeafUV(p - width * .49, edges, base, lens);
    float edge = max(gateLeafCoverage(back, right), gateLeafCoverage(midway, right));
    float stoneX = mix(edges.x, edges.y, clamp((back.x - edges.x) / (edges.y - edges.x), .035, .90));
    vec3 grain = thresholdStone(vec2(stoneX, back.y), edges, lens);
    float grainLevel = dot(grain, vec3(.2126, .7152, .0722));
    vec3 bevel = grain * mix(.64, .40, swing) + uPigment * grainLevel * swing * .12;
    vec3 pixel = mix(under, bevel, edge * pocket * smoothstep(.025, .20, swing));
    return mix(pixel, thresholdStone(face, edges, lens), cover * pocket);
  }

  vec4 movingThreshold(vec3 under, vec3 beyond, vec2 p) {
    float opened = uGateIllumination;
    float scale = ${MERIDIAN_GATE_SCALE};
    if (opened <= .00001 || p.x < uGateContourBounds.x - .012 || p.x > uGateContourBounds.x + uGateContourBounds.z + .012) return vec4(under, 0.);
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

    vec3 contour = gateContours(p);
    float restFace = max(contour.r, contour.g);
    float window = max(restFace, contour.b);
    if (window <= .0001) return vec4(under, 0.);
    float entrance = max(restFace * smoothstep(0., .09, opened), contour.b * smoothstep(.015, .37, opened));
    // The opening and the dissolve look onto the same world-space pixels.
    // Occlusion recedes as more of the sky becomes visible between the leaves.
    float depth = mix(.28, .96, smoothstep(.02, .95, opened)) * (.79 + .21 * smoothstep(.03, .42, height));
    float hingeDistance = min(p.x - uGateLeft.x, uGateRight.x - p.x);
    float jamb = smoothstep(0., .017 * scale, hingeDistance);
    float recess = (1. - .33 * smoothstep(.86, 1., height)) * mix(.49, 1., jamb);
    float sillLight = pow(height, 5.) * (1. - smoothstep(0., .037 * scale, abs(p.x - middle)));
    vec3 passage = beyond * depth * recess + uPigment * sillLight * (.026 + .058 * opened);
    vec3 pixel = mix(under, passage, entrance);

    pixel = gateCarvedLeaf(pixel, p, uGateLeft, uGateBase.xy, uGateHinges.xy, 0., window);
    pixel = gateCarvedLeaf(pixel, p, uGateRight, uGateBase.zw, uGateHinges.zw, 1., window);

    // The rotating medallion seats back into its recess as the gap widens.
    vec2 lock = (p - uOutgoingSeal.xy) / max(vec2(.0001), uOutgoingSeal.zw);
    float plate = sealCircleCoverage(lock) * (1. - smoothstep(.09, .35, opened));
    return vec4(mix(pixel, under, plate), entrance);
  }
`;
