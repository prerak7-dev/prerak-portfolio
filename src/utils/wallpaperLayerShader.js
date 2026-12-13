import { GATE_WALLPAPER_DEPTH, HOME_TRAVELLER_DEPTH, WALLPAPER_ORBIT_DEPTH, WALLPAPER_REVEAL_END, WALLPAPER_REVEAL_START } from './wallpaperMotion.js';
import { MERIDIAN_DAY_ECLIPSE_TEXTURE, MERIDIAN_ECLIPSE_DEPTH, MERIDIAN_ECLIPSE_RISE, MERIDIAN_ECLIPSE_TEXTURE, MERIDIAN_NIGHT_HAZE_PENETRATION } from '../data/meridianHome.js';

export const WALLPAPER_LAYERS_GLSL = `
  vec3 decodeWallpaperPaper(vec3 paper, vec3 source, float deltaEncoding) {
    if (deltaEncoding < .5) return paper;
    vec3 delta = (paper * 255. - 128.) / 127.;
    return clamp(source + delta * abs(delta), 0., 1.);
  }

  vec3 overRegisteredPaint(vec3 under, sampler2D original, sampler2D paper, vec2 point, float alpha, float deltaEncoding) {
    if (alpha <= 0.) return under;
    vec3 paint = readPainting(original, point).rgb;
    if (alpha >= 1.) return paint;
    vec4 backing = readPainting(paper, point);
    vec3 revealed = decodeWallpaperPaper(backing.rgb, paint, deltaEncoding);
    // All overlapping masks at this source pixel describe the same observed
    // pigment. Divide by their combined coverage, not the winning plane's
    // mask, so a crossing does not add another copy of the original edge.
    float total = max(alpha, (backing.a * 255. - 128.) / 127.);
    vec3 pigment = revealed * alpha + (paint - revealed) * (alpha / total);
    return under * (1. - alpha) + pigment;
  }

  vec2 eclipsePoint(vec2 point, vec4 disk, float rise) {
    return (point - disk.xy - vec2(0., ${MERIDIAN_ECLIPSE_RISE} * (1. - rise))) / disk.zw;
  }

  float eclipseSkyWeight(float terrain, float daylight) {
    float clear = 1. - terrain;
    return clear + (1. - daylight) * ${MERIDIAN_NIGHT_HAZE_PENETRATION} * terrain * clear * clear;
  }

  vec3 eclipsePaint(vec3 sky, sampler2D face, vec2 local, vec4 light, vec2 pixel) {
    float r = length(local);
    if (r > 1.16) return sky;
    vec2 normal = local / max(.02, r);
    float sun = smoothstep(-.57, .97, normal.x - .72 * normal.y);
    float side = pow(sun, 4.);
    float aa = clamp(.7 * length(normal * pixel), .0005, .005);
    float silhouette = 1. - smoothstep(1. - aa, 1. + aa, r);
    float bowl = sqrt(max(0., 1. - r * r));
    float phase = mix(${MERIDIAN_ECLIPSE_TEXTURE.phase}, ${MERIDIAN_DAY_ECLIPSE_TEXTURE.phase}, light.a);
    float radius = mix(${MERIDIAN_ECLIPSE_TEXTURE.radius}, ${MERIDIAN_DAY_ECLIPSE_TEXTURE.radius}, light.a);
    vec3 pigment = readPainting(face, .5 + rotatePaint(local, uEclipseTurn + phase) * radius).rgb;
    if (light.a > .5) {
      // Day plates are already registered to the sky's paper. Do not shade
      // or tint their white space again; the stationary warm rim lights it.
      float right = smoothstep(.10, .88, normal.x - .27 * normal.y);
      float core = exp(-pow((r - .998) / .0056, 2.));
      float fringe = exp(-pow((r - .996) / .017, 2.));
      float halo = exp(-pow((r - 1.007) / .032, 2.));
      vec3 paper = mix(sky, pigment, silhouette);
      return mix(paper, vec3(1., .62, .23), right * (.53 * core + .24 * fringe))
        + vec3(.14, .064, .012) * (right * halo);
    }
    vec3 night = pigment * (.37 + .39 * sun) * (.71 + .29 * bowl) + .002;
    float scatter = exp(-pow(abs(r - .968) / .040, 2.)) * side;
    float rim = exp(-pow(abs(r - .998) / (.0025 + .0045 * side), 2.));
    float corona = exp(-pow(abs(r - 1.007) / .034, 2.)) * side;
    vec3 stone = night + light.rgb * scatter * .12;
    float glow = rim * (.036 + side * .77) + corona * .088;
    // Opaque pigment rotates beneath a round, stationary light and atmosphere.
    return mix(sky, stone, silhouette) + light.rgb * glow;
  }

  vec4 composeWallpaperLayers(
    sampler2D original, sampler2D paper, sampler2D shoreMatte, sampler2D sceneMatte, sampler2D sky, sampler2D eclipse,
    vec2 point, vec2 size, vec4 seal, float angle, float incoming,
    float enabled, float terrainMode, float deltaEncoding, vec4 moonRegion,
    vec4 eclipseLight, float eclipseRise, vec4 caseOrigin, vec4 caseDestination, float caseLight, float caseFocus, out float coverage
  ) {
    vec2 travel = uWallpaperOffset * enabled;
    float pose = smoothstep(${WALLPAPER_REVEAL_START}, ${WALLPAPER_REVEAL_END}, length(travel));
    vec2 actorPoint = point;
    vec3 color = vec3(0.);
    bool coast = terrainMode > 1.5;
    bool homeSky = terrainMode > .5 && !coast;
    bool registeredSky = moonRegion.z > 0. && !homeSky;
    float paintCoverage = 0.;
    float faceCoverage = 0.;
    float spinCoverage = 1.;
    float clothCoverage = 1.;
    float solarCoverage = 1.;

    // One composition at every moving pose. Only the sample coordinates
    // change: no flat/layered crossfade, rim lift, or old-position detail.
    if (pose > 0. || registeredSky || caseFocus > 0.) {
      vec2 shift = travel * pose / size;
      float orbitDepth = registeredSky ? -.12 : ${WALLPAPER_ORBIT_DEPTH};
      vec2 orbitPoint = point - shift * orbitDepth;
      vec2 valleyPoint = point - shift * .14;
      vec2 gatePoint = point - shift * ${GATE_WALLPAPER_DEPTH};
      vec2 cliffPoint = point - shift * ${HOME_TRAVELLER_DEPTH};
      vec2 leftPoint = point - shift * 1.03;
      vec2 rightPoint = point - shift * 1.18;
      vec3 caseInk = vec3(0.);
      float transfer = smoothstep(.012, .82, caseFocus);
      if (caseFocus > 0.) {
        vec2 local = (point - caseDestination.xy) / caseDestination.zw;
        orbitPoint = caseOrigin.xy + local * caseOrigin.zw;
        float phase = mod(uActorTime * .135, 6.2831853);
        vec4 face = readPainting(sky, .5 + rotatePaint(local, phase) * .476);
        // The paint turns, but the soft light on the reading area stays put.
        // Preserve the seasonal pigment instead of mapping it to a gray ramp.
        float wash = 1. - smoothstep(.84, 1.025, length(local));
        float light = dot(face.rgb, vec3(.2126, .7152, .0722));
        vec3 nightInk = face.rgb / (1. + 4.9 * wash * light);
        vec3 dayInk = mix(face.rgb, vec3(1., .99, .975), .25 * wash);
        caseInk = mix(nightInk, dayInk, caseLight);
        faceCoverage = face.a * transfer;
      }
      float orbit = readPainting(sceneMatte, orbitPoint).r;
      if (caseFocus > 0.) {
        // The original painting has no pixels past the right crop. Gently
        // retire that end as its complete, registered face comes into view.
        orbit *= 1. - smoothstep(.984, 1.009, orbitPoint.x) * smoothstep(0., .12, caseFocus);
      }
      bool landscape = pose > 0. || caseFocus > 0.;
      float gate = landscape ? readPainting(sceneMatte, gatePoint).g : 0.;
      vec3 shelf = landscape ? readPainting(shoreMatte, cliffPoint).rgb : vec3(0.);
      float cliff = shelf.b;
      if (homeSky) clothCoverage = cliff;
      solarCoverage = orbit * (1. - cliff);
      float sun = coast ? readPainting(sceneMatte, valleyPoint).b : 0.;
      if (coast) spinCoverage = 0.;
      float left = landscape ? readPainting(shoreMatte, leftPoint).r : 0.;
      float right = landscape ? readPainting(shoreMatte, rightPoint).g : 0.;
      float terrain = 0.;
      paintCoverage = pose > 0. || caseFocus > 0. ? 1. : orbit;
      color = readPainting(paper, point).rgb;
      if (deltaEncoding > .5) color = decodeWallpaperPaper(color, readPainting(original, point).rgb, deltaEncoding);
      if (homeSky) {
        terrain = readPainting(sceneMatte, valleyPoint).b;
        if (terrain >= 1.) color = readPainting(paper, valleyPoint).rgb;
        else {
          vec2 disc = eclipsePoint(point - shift * ${MERIDIAN_ECLIPSE_DEPTH}, moonRegion, eclipseRise);
          color = eclipsePaint(readPainting(sky, point).rgb, eclipse, disc, eclipseLight, 1. / (size * moonRegion.zw));
          if (terrain > 0.) {
            color = readPainting(paper, valleyPoint).rgb
              + (color - readPainting(sky, valleyPoint).rgb) * eclipseSkyWeight(terrain, eclipseLight.a);
          }
        }
      } else if (registeredSky) {
        float moon = readPainting(sceneMatte, valleyPoint).b;
        if (moon > 0.) {
          orbit = moon;
          orbitDepth = .14;
          // Rotate the pigment and its coverage at the same source point.
          // This keeps the painted rim attached through the full revolution.
          vec2 local = (valleyPoint - moonRegion.xy) / moonRegion.zw;
          float phase = mod(uActorTime * mix(uOutgoingActorMotion[1].y, uIncomingActorMotion[1].y, incoming), 6.2831853);
          orbitPoint = moonRegion.xy + rotatePaint(local, phase) * moonRegion.zw;
          orbit = readPainting(sceneMatte, orbitPoint).b;
        } else if (orbit > 0.) {
          // Pull the ribbon's pigment along its arc. The feathered outer
          // fibers stay on the same plane, rather than being redrawn over it.
          vec4 clip = mix(uOutgoingBackdropClip, uIncomingBackdropClip, incoming);
          vec2 normal = (orbitPoint - clip.xy) / max(clip.zw * clip.zw * size, vec2(.001));
          vec2 tangent = normalize(vec2(-normal.y, normal.x));
          float phase = uActorTime * mix(uOutgoingActorMotion[0].y, uIncomingActorMotion[0].y, incoming);
          orbitPoint += tangent * (3. * sin(phase) * uActorStrength * smoothstep(.32, .96, orbit)) / size;
        }
        paintCoverage = pose > 0. ? 1. : orbit;
      }
      // Reserve one shared coverage budget for the original and extended
      // surfaces. Their overlap must never briefly reveal the backing.
      if (caseFocus > 0.) orbit *= (1. - transfer) / max(.0001, 1. - faceCoverage);
      bool solarShore = mix(uOutgoingActorMotion[0].x, uIncomingActorMotion[0].x, incoming) > 5.5;
      if (solarShore && cliff < 1. && orbitPoint.y > .67 && orbitPoint.y < .81) {
        float hiddenShore = readPainting(shoreMatte, orbitPoint).b;
        float reveal = max(0., hiddenShore - cliff);
        if (reveal > 0.) {
          for (int i = 0; i < 3; i++) {
            vec4 disk = mix(uOutgoingActorRegions[i], uIncomingActorRegions[i], incoming);
            vec2 local = (orbitPoint - disk.xy) / disk.zw;
            float limb = 1. - smoothstep(.95, .997, length(local));
            if (local.y <= 0. || limb <= 0.) continue;
            // The original paint ends at the old shoreline. Continue only
            // the exposed crescent from the visible upper face of each sun.
            vec2 reflected = disk.xy + vec2(local.x, -local.y) * disk.zw;
            color = mix(color, readPainting(original, reflected).rgb, reveal * limb);
          }
        }
      }
      color = overRegisteredPaint(color, original, paper, orbitPoint, orbit, deltaEncoding);
      if (sun > 0.) {
        // The sun sits in front of the satellite and behind the ocean.
        // Turn only the pigment inside its fixed, registered silhouette.
        color = overRegisteredPaint(color, original, paper, valleyPoint, sun, deltaEncoding);
        vec4 disk = mix(uOutgoingActorRegions[1], uIncomingActorRegions[1], incoming);
        vec2 local = (valleyPoint - disk.xy) / disk.zw;
        float phase = uActorTime * mix(uOutgoingActorMotion[1].y, uIncomingActorMotion[1].y, incoming);
        vec2 turned = disk.xy + rotatePaint(local, phase) * disk.zw;
        float pigment = (1. - smoothstep(.76, .97, length(local))) * uActorStrength;
        pigment *= smoothstep(.35, .98, readPainting(sceneMatte, turned).b);
        color += (readPainting(original, turned).rgb - readPainting(original, valleyPoint).rgb) * pigment * sun;
      }
      color = overRegisteredPaint(color, original, paper, gatePoint, gate, deltaEncoding);
      if (coast && cliff > 0. && (shelf.r > 0. || readPainting(sceneMatte, cliffPoint).b > 0.)) {
        // Remove the shore and sun from samples taken at the water's depth.
        vec3 clearWater = decodeWallpaperPaper(readPainting(sky, cliffPoint).rgb, readPainting(original, cliffPoint).rgb, 1.);
        color = mix(color, clearWater, cliff);
      } else {
        color = overRegisteredPaint(color, original, paper, cliffPoint, cliff, deltaEncoding);
      }
      if (coast) color = overRegisteredPaint(color, original, sky, leftPoint, left, 1.);
      else color = overRegisteredPaint(color, original, paper, leftPoint, left, deltaEncoding);
      color = overRegisteredPaint(color, original, paper, rightPoint, right, deltaEncoding);
      if (caseFocus > 0.) {
        // The opened archival face is now in front of the distant shore.
        color = mix(color, caseInk, faceCoverage);
      }

      // Carry the live paint (cloak, water, satellite and seal) at the visible
      // depth. Fractional coverage blends coordinates, never animated colors
      // from competing planes or a hard switch at an alpha threshold.
      float gateDepth = ${GATE_WALLPAPER_DEPTH};
      float actorDepth = mix(0., .14, terrain);
      actorDepth = mix(actorDepth, orbitDepth, orbit);
      actorDepth = mix(actorDepth, .14, sun);
      actorDepth = mix(actorDepth, gateDepth, gate);
      actorDepth = mix(actorDepth, ${HOME_TRAVELLER_DEPTH}, cliff);
      actorDepth = mix(actorDepth, 1.03, left);
      actorDepth = mix(actorDepth, 1.18, right);
      actorPoint = point - shift * actorDepth;
    }
    float bypassOrbit = homeSky ? 1. : smoothstep(0., .18, caseFocus);
    vec4 animated = paintedScene(original, actorPoint, seal, angle, incoming, registeredSky, bypassOrbit, vec3(spinCoverage, clothCoverage, solarCoverage), coverage);
    if (homeSky && pose <= 0.) {
      vec2 live = eclipsePoint(point, moonRegion, eclipseRise);
      if (length(live) < 1.16) {
        float terrain = readPainting(sceneMatte, point).b;
        float foreground = clamp((readPainting(paper, point).a * 255. - 128.) / 127., 0., 1.);
        float skyCoverage = eclipseSkyWeight(terrain, eclipseLight.a) * (1. - foreground);
        vec3 skyPaint = readPainting(sky, point).rgb;
        animated.rgb += (eclipsePaint(skyPaint, eclipse, live, eclipseLight, 1. / (size * moonRegion.zw)) - skyPaint) * skyCoverage;
      }
      // Keep the same presented raster when the pointer settles or leaves.
      coverage = 1.;
    }
    if (paintCoverage <= 0.) return animated;
    if (!registeredSky) color += (animated.rgb - readPainting(original, actorPoint).rgb) * (1. - faceCoverage);
    coverage = paintCoverage;
    return vec4(clamp(color, 0., 1.), animated.a);
  }
`;
