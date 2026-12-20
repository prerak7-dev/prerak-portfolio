import { GATE_WALLPAPER_DEPTH, HOME_TRAVELLER_DEPTH, WALLPAPER_ORBIT_DEPTH, WALLPAPER_REVEAL_END, WALLPAPER_REVEAL_START } from './wallpaperMotion.js';
import { MERIDIAN_ECLIPSE_DEPTH, MERIDIAN_ECLIPSE_RISE, MERIDIAN_NIGHT_TERRAIN_EDGE } from '../data/meridianHome.js';
import { MERIDIAN_NIGHT_LIMB_END } from '../data/meridianGlobe.js';
import { SATELLITE_LIGHT_GLSL } from '../data/satelliteLight.js';
import { MAX_DISCOVERIES } from './scenicDiscoveries.js';

export const WALLPAPER_LAYERS_GLSL = `
  ${SATELLITE_LIGHT_GLSL}
  // The blue shore matte includes the Home traveler. Sample its softer
  // mip levels only around the cloak, at the same depth as the cliff.
  float travelerRim(sampler2D matte, vec2 point, bool tall) {
    vec2 center = tall ? vec2(.119, .485) : vec2(.084, .453);
    vec2 extent = tall ? vec2(.076, .043) : vec2(.036, .064);
    vec2 local = (point - center) / extent;
    float reach = (1. - smoothstep(.6, 1., dot(local, local)))
      * (1. - smoothstep(.52, .78, local.y));
    if (reach <= 0.) return 0.;
    vec2 uv = vec2(point.x, 1. - point.y);
    float lod = log2(float(textureSize(matte, 0).x) * extent.x);
    float figure = textureLod(matte, uv, 0.).b;
    float edge = textureLod(matte, uv, lod - 3.8).b;
    float haze = textureLod(matte, uv, lod - 1.65).b;
    return reach * (1. - figure) * (.64 * edge + .46 * haze);
  }

  // Project a short dispersive wave packet onto the lake. A tap farther
  // offshore makes a smaller, flatter wake. Return slopes, not painted rings.
  vec2 lakeWake(vec2 p, float incoming, float horizon, float aspect) {
    vec2 slope = vec2(0.);
    float context = mix(uOutgoingDiscoveryContext, uIncomingDiscoveryContext, incoming);
    for (int j = 0; j < ${MAX_DISCOVERIES}; j++) {
      if (j >= uDiscoveryCount) break;
      vec4 tap = uDiscoveries[j], origin = uDiscoveryOrigins[j];
      if (abs(origin.z - context) > .1) continue;
      float t = tap.z;
      float near = smoothstep(0., .43, origin.y - horizon);
      vec2 delta = p - origin.xy;
      delta.x *= aspect;
      delta.y /= (.14 + .21 * near);
      delta /= max(.38, .57 + .57 * near + (p.y - origin.y) * 1.9);
      float r = length(delta);
      float front = .153 * t / (1. + .18 * t);
      float trail = (front - r) / (.027 + .025 * t);
      if (trail < -.6 || trail > 2.) continue;
      float envelope = smoothstep(-.55, .06, trail) * exp(-1.24 * trail * trail);
      float crest = cos(trail * (8. + 3. * t + 2. * trail));
      slope += delta / max(.012, r) * (crest * envelope * tap.w / (1. + .72 * t));
    }
    return slope;
  }

  vec3 contactLake(sampler2D painting, sampler2D lake, sampler2D shore, vec2 p,
                   vec2 shift, float incoming, float aspect, float day, vec3 gold) {
    bool tall = aspect < 1.;
    float horizon = tall ? .583 : .391;
    float depth = clamp((p.y - horizon) / (tall ? .34 : .56), 0., 1.);
    vec2 wake = lakeWake(p, incoming, horizon, aspect);
    float time = uActorTime;
    // Use the paper as two intersecting fields of small wave facets. The
    // short strokes compress into the horizon and lengthen toward the shore.
    vec2 uv = vec2(.5 + (p.x - .5) * (tall ? .52 : .95), .025 + depth * .925);
    float swell = sin(uv.y * 46. + uv.x * 11. - time * .83)
                + .55 * sin(uv.y * 85. - uv.x * 17. - time * 1.13);
    uv.y += (.001 + depth * .003) * swell;
    uv += wake * vec2(.009, .016);
    float grain = linearToCssSpace(readPainting(lake, uv).rgb).g - .42;
    vec2 chop = vec2(.88 - .74 * uv.x + .021 * sin(time * .22), .09 + .81 * uv.y - .005 * swell);
    float crosswind = linearToCssSpace(readPainting(lake, chop).rgb).g - .42;
    float facet = grain + .62 * crosswind + .013 * swell;
    float slope = facet + .18 * wake.y + .052 * wake.x;
    // Diffuse the painted sky across broken horizontal facets. Keep the
    // palette of the clouds without mirroring the hard edge of the planet.
    float spread = .24 + depth;
    vec2 reflected = vec2(p.x + shift.x * .6 + .053 * slope, horizon - .026 - depth * .37);
    reflected.y += (.58 * slope + .019 * swell) * spread;
    reflected.y = min(reflected.y, horizon - .025);
    vec3 sky = linearToCssSpace(readPainting(painting, reflected).rgb);
    vec3 high = linearToCssSpace(readPainting(painting, vec2(reflected.x + crosswind * .19,
      horizon - .11 - .19 * depth - .24 * grain)).rgb);
    vec3 cloud = mix(sky, high, .44);
    vec3 ink = mix(vec3(.145,.151,.172), vec3(.805,.79,.77), day);
    vec3 water = mix(ink, cloud, .43) + (.081 - .077 * depth) * (1. - day * .63);
    water += facet * mix(.72, .48, day);
    // Reflect the small sun as a broken path of gold, wider toward the viewer.
    vec2 sun = mix(uOutgoingActorRegions[1].xy, uIncomingActorRegions[1].xy, incoming);
    float offset = (p.x - sun.x + shift.x * .6) * aspect + (.055 + .27 * depth) * slope;
    float width = (.022 + depth * .112) * (tall ? .57 : 1.);
    float dx = offset / width;
    float sparkle = smoothstep(.02, .155, slope);
    float streak = exp(-dx * dx) * (.12 + .84 * sparkle) * exp(-depth * 2.8);
    float haze = exp(-abs(dx) * .33 - depth * 5.) * .18;
    vec3 light = mix(gold, vec3(1.), .33);
    water += light * (streak + haze) * mix(1., .54, day);
    water += light * (.085 * sparkle + .046 * wake.y) - .026 * abs(wake.x);
    // The near bank interrupts the sky. Sample its displaced silhouette at
    // three depths for a narrow broken penumbra along the actual coastline.
    if (depth > .41) {
      vec2 bank = p + shift * (${HOME_TRAVELLER_DEPTH} - 1.03);
      bank.x += .025 * slope;
      vec2 stepDown = vec2(.003 * swell, (tall ? .008 : .015) * (1. + clamp(slope * 3., -.7, 1.)));
      float shade = .47 * readPainting(shore, bank + stepDown).r
                  + .34 * readPainting(shore, bank + stepDown * 2.6).r
                  + .19 * readPainting(shore, bank + stepDown * 5.3).r;
      water = mix(water, high * .63, shade * smoothstep(.41, .54, depth) * .46);
    }
    return cssSpaceToLinear(clamp(water, 0., 1.));
  }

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

  // Translate the painted banks together, with no vertical motion or
  // per-pixel gusts. The fixed horizon bands clear every seasonal ridge.
  vec2 cloudPoint(vec2 point, bool tall, float strength) {
    float sky = tall ? 1. - smoothstep(.35, .415, point.y)
                     : 1. - smoothstep(.255, .327, point.y);
    float margin = smoothstep(0., .065, min(point.x, 1. - point.x));
    float travel = sin(uActorTime * (6.28318530718 / 50.));
    return point - vec2(travel * (tall ? .023 : .012) * strength * sky * margin, 0.);
  }

  vec3 eclipsePaint(vec3 behind, sampler2D face, vec2 local, float daylight, vec2 pixel) {
    float r = length(local);
    if (r > (daylight > .5 ? 1.16 : ${MERIDIAN_NIGHT_LIMB_END})) return behind;
    vec2 normal = local / max(.02, r);
    float aa = clamp(.7 * length(normal * pixel), .0005, .005);
    float silhouette = 1. - smoothstep(1. - aa, 1. + aa, r);
    vec3 sphere = meridianGlobeNormal(local, r);
    vec3 pigment = texture2D(face, meridianGlobeUv(sphere, uEclipseTurn)).rgb;
    return daylight < .5
      ? mix(behind, pigment, silhouette) + meridianNightLimb(behind, pigment, r, silhouette, normal)
      : mix(behind, pigment * meridianDayGlobeTone(pigment, sphere), silhouette);
  }

  // Field Notes and Contact show only a cropped limb. Follow the painted
  // arc with scattered light rather than drawing a second circular outline.
  vec4 paintedArcLight(vec2 point, bool field, bool tall, vec3 gold, float day) {
    float t = field ? point.y : point.x;
    vec4 curve = field
      ? (tall ? vec4(-.5387, 3.5813, -4.1087, .0404) : vec4(.2030, .0610, -.2225, -.3512))
      : (tall ? vec4(.4222, .4051, -.2697, -.0270) : vec4(.0658, .7893, -.3942, -.2164));
    float limb = curve.x + t * (curve.y + t * (curve.z + t * curve.w));
    float spread = field ? (tall ? .023 : .013) : (tall ? .011 : .018);
    float d = ((field ? point.x : point.y) - limb) / spread;
    if (abs(d) > 4.) return vec4(0.);
    float along = t - (field ? (tall ? .45 : .28) : .64);
    float flare = gildedFalloff(along * 6.);
    float flicker = .5 + .5 * sin(uActorTime * 1.8 + t * 43.);
    float light = gildedFalloff(d) * (.06 + .20 * flare + .13 * flicker * flare * (1. - day));
    if (field) light *= tall ? smoothstep(.19, .26, t) * (1. - smoothstep(.62, .655, t)) : 1. - smoothstep(.54, .585, t);
    return vec4(gold, light * mix(1., .58, day));
  }

  vec4 composeWallpaperLayers(
    sampler2D original, sampler2D paper, sampler2D shoreMatte, sampler2D sceneMatte, sampler2D sky, sampler2D eclipse,
    vec2 point, vec2 size, vec4 seal, float angle, float incoming,
    float enabled, float terrainMode, float deltaEncoding, vec4 moonRegion,
    float daylight, float eclipseRise, vec4 caseOrigin, vec4 caseDestination, float caseLight, float caseFocus, out float coverage
  ) {
    vec2 travel = uWallpaperOffset * enabled;
    float pose = smoothstep(${WALLPAPER_REVEAL_START}, ${WALLPAPER_REVEAL_END}, length(travel));
    vec2 shift = travel * pose / size;
    vec4 sunlight = mix(uOutgoingSunlight, uIncomingSunlight, incoming);
    bool tall = size.y > size.x;
    float unobscured = 1.;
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
      unobscured = (1. - cliff) * (1. - left) * (1. - right) * (1. - gate) * (1. - sun);
      float terrain = 0.;
      vec4 lunarSurface = vec4(0.);
      paintCoverage = pose > 0. || caseFocus > 0. ? 1. : orbit;
      color = readPainting(paper, point).rgb;
      if (deltaEncoding > .5) color = decodeWallpaperPaper(color, readPainting(original, point).rgb, deltaEncoding);
      if (homeSky) {
        terrain = readPainting(sceneMatte, valleyPoint).b;
        unobscured *= eclipseSkyWeight(terrain, daylight);
        if (terrain >= 1.) color = readPainting(paper, valleyPoint).rgb;
        else {
          vec2 disc = eclipsePoint(point - shift * ${MERIDIAN_ECLIPSE_DEPTH}, moonRegion, eclipseRise);
          vec2 pixel = 1. / (size * moonRegion.zw);
          // Sample the same native plate for both the drift and parallax.
          // Subtracting a stationary sky from a moving one leaves grain
          // around individual brush marks, especially on the night plate.
          if (daylight < .5) {
            vec2 cloud = cloudPoint(valleyPoint, tall, enabled * uActorStrength);
            vec3 backdrop = readPainting(paper, cloud).rgb;
            color = mix(backdrop, eclipsePaint(backdrop, eclipse, disc, daylight, pixel), eclipseSkyWeight(terrain, daylight));
          } else {
            vec2 cloud = cloudPoint(point, tall, enabled * uActorStrength);
            color = eclipsePaint(readPainting(sky, cloud).rgb, eclipse, disc, daylight, pixel);
            if (terrain > 0.) color = readPainting(paper, valleyPoint).rgb
              + (color - readPainting(sky, valleyPoint).rgb) * (1. - terrain);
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
      vec2 cloud = cloudPoint(point, tall, enabled * uActorStrength);
      if (length(live) < 1.16 || cloud.x != point.x) {
        float terrain = readPainting(sceneMatte, point).b;
        float foreground = clamp((readPainting(paper, point).a * 255. - 128.) / 127., 0., 1.);
        float skyCoverage = eclipseSkyWeight(terrain, daylight) * (1. - foreground);
        vec3 behind = daylight > .5 ? readPainting(sky, point).rgb : readPainting(paper, point).rgb;
        vec3 moving = daylight > .5 ? readPainting(sky, cloud).rgb : readPainting(paper, cloud).rgb;
        animated.rgb += (eclipsePaint(moving, eclipse, live, daylight, 1. / (size * moonRegion.zw)) - behind) * skyCoverage;
        unobscured = skyCoverage;
      }
      // Keep the same presented raster when the pointer settles or leaves.
      coverage = 1.;
    }
    if (paintCoverage <= 0.) color = animated.rgb;
    else {
      if (!registeredSky) color += (animated.rgb - readPainting(original, actorPoint).rgb) * (1. - faceCoverage);
      coverage = paintCoverage;
    }
    if (coast) {
      vec2 waterPoint = point - shift * ${HOME_TRAVELLER_DEPTH};
      float surface = readPainting(shoreMatte, waterPoint).b;
      float bank = readPainting(shoreMatte, point - shift * 1.03).r;
      float disk = readPainting(sceneMatte, point - shift * .14).b;
      float depth = waterPoint.y - (tall ? .581 : .387);
      float lake = surface * (1. - bank) * (1. - disk) * smoothstep(0., .022, depth);
      if (lake > .001) {
        color = mix(color, contactLake(original, eclipse, shoreMatte, waterPoint, shift, incoming, size.x / size.y, daylight, sunlight.rgb), lake);
        coverage = 1.;
      }
    }
    if (homeSky && enabled > 0.) {
      float aura = travelerRim(shoreMatte, point - shift * ${HOME_TRAVELLER_DEPTH}, tall)
        * enabled * mix(1., .74, daylight);
      color = mix(color, mix(uOutgoingAura, uIncomingAura, incoming), aura);
      coverage = max(coverage, aura);
    }
    // Illuminate the registered surface, not the rotating pigment. Include
    // the outer bloom in the idle pass even where the original matte ends.
    if (enabled > 0. && sunlight.w >= 0.) {
      vec2 orbit = point - shift * ${WALLPAPER_ORBIT_DEPTH};
      vec2 local = vec2(0.);
      vec2 key = vec2(1., 0.);
      float width = .0057;
      float seed = .4;
      if (homeSky) {
        local = eclipsePoint(point - shift * ${MERIDIAN_ECLIPSE_DEPTH}, moonRegion, eclipseRise);
        key = tall ? vec2(.36, -.94) : vec2(.84, -.54);
      } else if (sunlight.w == 1.) {
        int i = orbit.x < .35 ? 0 : (orbit.x < .65 ? 1 : 2);
        vec4 disk = mix(uOutgoingActorRegions[i], uIncomingActorRegions[i], incoming);
        local = (orbit - disk.xy) / disk.zw;
        key = vec2((1. - float(i)) * .42, -1.);
        width = max(.026, 1.3 / (size.x * disk.z));
        seed = 1.7 * float(i) + .1;
        unobscured *= .75 * (1. - smoothstep(tall ? .67 : .713, tall ? .699 : .742, orbit.y));
      } else if (sunlight.w == 2. && caseOrigin.z > 0.) {
        local = caseFocus > 0. ? (point - caseDestination.xy) / caseDestination.zw : (orbit - caseOrigin.xy) / caseOrigin.zw;
        float focus = smoothstep(.012, .82, caseFocus);
        key = tall ? mix(vec2(-1., -.2), vec2(-.54, -.84), focus) : vec2(-1., mix(.15, -.35, focus));
        width = mix(.012, .004, focus);
        seed = 5.7;
        unobscured = mix(unobscured * (1. - smoothstep(.76, .88, orbit.y)), 1., focus);
      } else if (registeredSky) {
        local = (point - shift * .14 - moonRegion.xy) / moonRegion.zw;
        key = tall ? vec2(.7, .71) : vec2(.9, -.46);
        width = max(.034, 1.2 / (size.x * moonRegion.z));
        seed = 3.2;
      }
      vec4 rim = sunlight.w > 3.5
        ? paintedArcLight(orbit, sunlight.w < 4.5, tall, sunlight.rgb, daylight)
        : reflectedSun(local, normalize(key), width, sunlight.rgb, daylight, uActorTime, seed);
      rim.a *= enabled * uActorStrength * unobscured;
      color = mix(color, rim.rgb, rim.a);
      coverage = max(coverage, rim.a);
    }
    return vec4(clamp(color, 0., 1.), animated.a);
  }
`;
