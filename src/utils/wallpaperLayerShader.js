import { GATE_WALLPAPER_DEPTH, HOME_TRAVELLER_DEPTH, WALLPAPER_ORBIT_DEPTH, WALLPAPER_REVEAL_END, WALLPAPER_REVEAL_START } from './wallpaperMotion.js';
import { MERIDIAN_ECLIPSE_DEPTH, MERIDIAN_ECLIPSE_RISE, MERIDIAN_NIGHT_TERRAIN_EDGE } from '../data/meridianHome.js';
import { MERIDIAN_NIGHT_LIMB_END } from '../data/meridianGlobe.js';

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
    return daylight > .5 ? 1. - terrain : 1. - smoothstep(${MERIDIAN_NIGHT_TERRAIN_EDGE.join(', ')}, terrain);
  }

  vec3 eclipsePaint(vec3 behind, sampler2D face, vec2 local, float daylight, vec2 pixel) {
    float r = length(local);
    if (r > (daylight > .5 ? 1.16 : ${MERIDIAN_NIGHT_LIMB_END})) return behind;
    vec2 normal = local / max(.02, r);
    float aa = clamp(.7 * length(normal * pixel), .0005, .005);
    float silhouette = 1. - smoothstep(1. - aa, 1. + aa, r);
    vec3 sphere = meridianGlobeNormal(local, r);
    vec3 pigment = texture2D(face, meridianGlobeUv(sphere, uEclipseTurn)).rgb;
    if (daylight < .5) return mix(behind, pigment, silhouette) + meridianNightLimb(behind, pigment, r, silhouette, normal);
    vec3 stone = pigment * meridianDayGlobeTone(pigment, sphere);
    float right = smoothstep(.10, .88, normal.x - .27 * normal.y);
    float core = exp(-pow((r - .998) / .0056, 2.));
    float fringe = exp(-pow((r - .996) / .017, 2.));
    float halo = exp(-pow((r - 1.007) / .032, 2.));
    vec3 paper = mix(behind, stone, silhouette);
    return mix(paper, vec3(1., .62, .23), right * (.53 * core + .24 * fringe))
      + vec3(.14, .064, .012) * (right * halo);
  }

  vec4 composeWallpaperLayers(
    sampler2D original, sampler2D paper, sampler2D shoreMatte, sampler2D sceneMatte, sampler2D sky, sampler2D eclipse,
    vec2 point, vec2 size, vec4 seal, float angle, float incoming,
    float enabled, float terrainMode, float deltaEncoding, vec4 moonRegion,
    float daylight, float eclipseRise, vec4 caseOrigin, vec4 caseDestination, float caseLight, float caseFocus, out float coverage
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
    float solarCoverage = enabled;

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
        // The painted silhouette stays registered to the rail. The globe
        // turns underneath it, independently of the fixed reading light.
        float radius = length(local);
        vec4 face = readPainting(sky, .5 + local * .476);
        vec3 normal = meridianGlobeNormal(local, radius);
        vec3 stone = texture2D(eclipse, meridianGlobeUv(normal, uActorTime * .055)).rgb;
        float sunward = smoothstep(-.55, .95, dot(normal, vec3(-.65, .57, .5)));
        float shade = mix(.38, .62, caseLight) + sunward * mix(.88, .5, caseLight);
        vec3 pigment = mix(stone * shade, face.rgb, smoothstep(.89, .995, radius));
        float wash = 1. - smoothstep(.82, 1., radius);
        float light = dot(pigment, vec3(.2126, .7152, .0722));
        vec3 nightInk = pigment / (1. + 4.9 * wash * light);
        vec3 dayInk = mix(pigment, vec3(1., .99, .975), .25 * wash);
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
      solarCoverage = orbit * (1. - cliff) * enabled;
      float sun = coast ? readPainting(sceneMatte, valleyPoint).b : 0.;
      if (coast) spinCoverage = 0.;
      float left = landscape ? readPainting(shoreMatte, leftPoint).r : 0.;
      float right = landscape ? readPainting(shoreMatte, rightPoint).g : 0.;
      float terrain = 0.;
      vec4 lunarSurface = vec4(0.);
      paintCoverage = pose > 0. || caseFocus > 0. ? 1. : orbit;
      color = readPainting(paper, point).rgb;
      if (deltaEncoding > .5) color = decodeWallpaperPaper(color, readPainting(original, point).rgb, deltaEncoding);
      if (homeSky) {
        terrain = readPainting(sceneMatte, valleyPoint).b;
        if (terrain >= 1.) color = readPainting(paper, valleyPoint).rgb;
        else {
          vec2 disc = eclipsePoint(point - shift * ${MERIDIAN_ECLIPSE_DEPTH}, moonRegion, eclipseRise);
          vec2 pixel = 1. / (size * moonRegion.zw);
          vec3 skyPaint = readPainting(sky, point).rgb;
          vec3 rearPaint = readPainting(paper, valleyPoint).rgb;
          if (daylight < .5) {
            // Replace the registered backdrop, not just the sky pigment; this
            // keeps atmospheric marks from showing through the night surface.
            vec3 backdrop = terrain > 0. ? rearPaint + (skyPaint - readPainting(sky, valleyPoint).rgb) * (1. - terrain) : rearPaint;
            color = mix(backdrop, eclipsePaint(backdrop, eclipse, disc, daylight, pixel), eclipseSkyWeight(terrain, daylight));
          } else {
            color = eclipsePaint(skyPaint, eclipse, disc, daylight, pixel);
            if (terrain > 0.) color = rearPaint + (color - readPainting(sky, valleyPoint).rgb) * (1. - terrain);
          }
        }
      } else if (registeredSky) {
        float moon = readPainting(sceneMatte, valleyPoint).b;
        if (moon > 0.) {
          orbit = moon;
          orbitDepth = .14;
          // Keep the original painted limb and its parallax. Only the surface
          // turns, beneath a fixed light shared by both chronology chapters.
          orbitPoint = valleyPoint;
          vec2 local = (valleyPoint - moonRegion.xy) / moonRegion.zw;
          float radius = length(local);
          vec3 sphere = meridianGlobeNormal(local, radius);
          float phase = uActorTime * mix(uOutgoingActorMotion[1].y, uIncomingActorMotion[1].y, incoming);
          vec3 stone = texture2D(eclipse, meridianGlobeUv(sphere, phase)).rgb;
          float light = smoothstep(-.44, .92, dot(sphere, vec3(.64, .37, .67)));
          float shade = mix(.40, .60, daylight) + light * mix(.74, .48, daylight);
          lunarSurface = vec4(stone * shade, moon * (1. - smoothstep(.91, 1., radius)));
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
      if (solarShore && enabled > 0. && cliff < 1. && orbitPoint.y > .67 && orbitPoint.y < .81) {
        float hiddenShore = readPainting(shoreMatte, orbitPoint).b;
        float reveal = max(0., hiddenShore - cliff);
        if (reveal > 0.) {
          for (int i = 0; i < 3; i++) {
            vec4 disk = mix(uOutgoingActorRegions[i], uIncomingActorRegions[i], incoming);
            vec2 local = (orbitPoint - disk.xy) / disk.zw;
            float limb = 1. - smoothstep(.95, .997, length(local));
            if (local.y <= 0. || limb <= 0.) continue;
            // The same curved material continues below the moving shore.
            float turn = uActorTime * mix(uOutgoingActorMotion[i].y, uIncomingActorMotion[i].y, incoming);
            color = mix(color, paintedSolarSurface(eclipse, local, turn, float(i)), reveal * limb * enabled);
          }
        }
      }
      color = overRegisteredPaint(color, original, paper, orbitPoint, orbit, deltaEncoding);
      color = mix(color, lunarSurface.rgb, lunarSurface.a);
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
    vec4 animated = paintedScene(original, eclipse, actorPoint, seal, angle, incoming, registeredSky, bypassOrbit, vec3(spinCoverage, clothCoverage, solarCoverage), coverage);
    if (homeSky && pose <= 0.) {
      vec2 live = eclipsePoint(point, moonRegion, eclipseRise);
      if (length(live) < 1.16) {
        float terrain = readPainting(sceneMatte, point).b;
        float foreground = clamp((readPainting(paper, point).a * 255. - 128.) / 127., 0., 1.);
        float skyCoverage = eclipseSkyWeight(terrain, daylight) * (1. - foreground);
        vec3 behind = daylight > .5 ? readPainting(sky, point).rgb : readPainting(paper, point).rgb;
        animated.rgb += (eclipsePaint(behind, eclipse, live, daylight, 1. / (size * moonRegion.zw)) - behind) * skyCoverage;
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
