// Low-frequency vapor follows the painted tangents in every renderer.
export const CONTOUR_NOISE_GLSL = `
  float hash21(vec2 point) {
    point = fract(point * vec2(123.34, 456.21));
    point += dot(point, point + 45.32);
    return fract(point.x * point.y);
  }

  float mistNoise(vec2 point) {
    vec2 cell = floor(point), f = fract(point);
    vec2 weight = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(cell), hash21(cell + vec2(1., 0.)), weight.x),
      mix(hash21(cell + vec2(0., 1.)), hash21(cell + vec2(1., 1.)), weight.x), weight.y);
  }
`;

export const CONTOUR_HANDOFF_GLSL = `
    vec2 flow = geometry.rg * 2.0 - 1.0;
    flow /= max(0.28, length(flow));
    vec2 crossFlow = vec2(-flow.y, flow.x);
    float relief = smoothstep(.12, .88, geometry.a * .64 + geometry.b * .36);
    float billow = mistNoise(local * 5.4 + uSource * 9.7);
    vec2 drift = local + flow * ((billow - .5) * .08 - sin(uProgress * 3.14159265) * .035);
    vec2 tangentSpace = vec2(dot(drift, flow), dot(drift, crossFlow));
    float ribbons = mistNoise(tangentSpace * vec2(6.8, 13.4) + uSource * 7.1);

    float side = uSource.x < .5 ? 1. : -1.;
    vec2 second = clamp(uSource + vec2(side * .27, .15), vec2(.08), vec2(.92));
    vec2 third = clamp(uSource + vec2(-side * .18, -.23), vec2(.08), vec2(.92));
    float reach = max(.20, uSourceReach);
    float primary = distance(drift, uSource) / reach;
    float banks = min(primary, min(distance(drift, second) / (reach * .88) + .14,
      distance(drift, third) / (reach * .80) + .26));
    float contourOrder = clamp(mix(banks, primary, uOriginFocus) * .69 + (1. - relief) * .13
      + (billow - .5) * .14 + (ribbons - .5) * .075, 0., 1.);

    float arrival = smoothstep(.0, .13, uProgress);
    float clearing = smoothstep(.86, 1., uProgress);
    float progress = smoothstep(.015, .985, uProgress);
    float front = progress + relief * .075 * arrival - contourOrder;
    float width = (.070 + billow * .029 + ribbons * .024) + min(fwidth(contourOrder), .018);
    float handoff = mix(smoothstep(-width, width, front) * arrival, 1., clearing);
    float mistEdge = (1. - smoothstep(width * .18, width * 1.82, abs(front)))
      * arrival * (1. - clearing) * (.68 + billow * .32);
`;
