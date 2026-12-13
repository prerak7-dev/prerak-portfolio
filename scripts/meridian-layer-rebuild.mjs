import { MERIDIAN_GATE_FRAMING, MERIDIAN_GATE_SCALE } from '../src/data/meridianHome.js';
import { minimumPaperCoverage, paperLinear, paperSrgb } from './wallpaper-register-plates.mjs';
import { leftGateRepairWeight } from './meridian-mountain-repair.mjs';

const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a, b, amount) => a + (b - a) * amount;
const smooth = (a, b, value) => {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Integrate the same source-pixel footprint on both axes. Interpolating
// straight RGB at an edge would bring the old sky with the moving stone.
export function gateAreaWeights(size, source, destination) {
  return Array.from({ length: size }, (_, output) => {
    const start = (output - destination * size) / MERIDIAN_GATE_SCALE + source * size;
    const end = start + 1 / MERIDIAN_GATE_SCALE;
    const taps = [];
    for (let sample = Math.floor(start); sample < Math.ceil(end); sample++) {
      if (sample < 0 || sample >= size) continue;
      const weight = (Math.min(end, sample + 1) - Math.max(start, sample)) * MERIDIAN_GATE_SCALE;
      if (weight > 1e-7) taps.push([sample, weight]);
    }
    return taps;
  });
}

function gateFootprint(x, y, portrait) {
  const span = portrait ? .31 + .107 * smooth(.62, .735, y) : .196 + .151 * smooth(.53, .757, y);
  const arch = (1 - smooth(span, span + .048, Math.abs(x - (portrait ? .516 : .5))))
    * smooth(portrait ? .405 : .215, portrait ? .52 : .283, y)
    * (1 - smooth(portrait ? .76 : .771, portrait ? .819 : .839, y));
  // The original left buttress left a diagonal cast in the valley beyond
  // the arch. Restore that painted ridge with its own feathered footprint.
  const left = portrait ? .313 - .099 * smooth(.55, .744, y) : .363 - .129 * smooth(.457, .719, y);
  const buttress = (1 - smooth(.034, portrait ? .058 : .075, Math.abs(x - left)))
    * smooth(portrait ? .475 : .266, portrait ? .53 : .299, y)
    * (1 - smooth(portrait ? .733 : .715, portrait ? .788 : .768, y));
  return Math.max(arch, buttress);
}

// The wide donor shares the same painted terrain. Register its local tones
// to the surrounding seasonal artwork before replacing the old arch and halo.
export function removeGateAfterimage(plate, neutral, width, height, portrait) {
  if (neutral && !portrait) {
    for (let y = Math.floor(height * .215); y < height * .839; y++) {
      const v = (y + .5) / height;
      const drift = [0, 1, 2].map(c => {
        const samples = [];
        for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 100))) {
          const u = (x + .5) / width;
          if (u < .06 || u > .94 || gateFootprint(u, v, false) > .02 || Math.abs(u - .5) < .25) continue;
          const p = (y * width + x) * 4 + c;
          samples.push(plate[p] - neutral[p]);
        }
        samples.sort((a, b) => a - b);
        return Math.max(-55, Math.min(55, samples[Math.floor(samples.length / 2)] ?? 0));
      });
      for (let x = 0; x < width; x++) {
        const weight = gateFootprint((x + .5) / width, v, false);
        if (!weight) continue;
        const p = (y * width + x) * 4;
        for (let c = 0; c < 3; c++) {
          plate[p + c] = Math.round(255 * clamp(mix(plate[p + c], neutral[p + c] + drift[c], weight) / 255));
        }
      }
    }
    return;
  }
  if (!portrait) return;
  const source = Buffer.from(plate);
  for (let y = Math.floor(height * .28); y < height * .74; y++) {
    const v = (y + .5) / height;
    const repairs = [[.278, .605, .676, .018], [.780, .589, .674, .019], [.858, .649, .724, .016]];
    for (const [center, start, end, radius] of repairs) {
      const envelope = smooth(start, start + .032, v) * (1 - smooth(end - .035, end, v));
      if (!envelope) continue;
      for (let x = Math.ceil((center - radius) * width); x < (center + radius) * width; x++) {
        const weight = envelope * (1 - smooth(radius * .59, radius, Math.abs((x + .5) / width - center)));
        if (!weight) continue;
        const p = (y * width + x) * 4;
        const offset = Math.round(width * radius * 1.55);
        const left = p - offset * 4, right = p + offset * 4;
        for (let c = 0; c < 3; c++) {
          const native = source[p + c];
          const nearby = (source[left + c] + source[right + c]) * .5;
          const fit = smooth(11, 38, Math.abs(native - nearby));
          plate[p + c] = Math.round(mix(native, nearby, weight * fit));
        }
      }
    }
  }
}

export async function rebuildMeridianLayers({ sharp, paint, rear, restored, sourceSky, scene, shore, geometry, width, height, portrait, day }) {
  const count = width * height;
  const oldGeometry = Buffer.from(geometry);
  const oldGate = Buffer.alloc(count), arc = Buffer.alloc(count), sky = Buffer.from(sourceSky);
  for (let p = 0; p < count; p++) {
    oldGate[p] = scene[p * 4 + 1];
    arc[p] = scene[p * 4];
  }
  const shoulder = (data, widthPx) => sharp(data, { raw: { width, height, channels: 1 } })
    .erode(widthPx).blur(portrait ? 4 : 5).greyscale().raw().toBuffer();
  const [gateShoulder, arcShoulder] = await Promise.all([shoulder(oldGate, 25), shoulder(arc, 19)]);
  const pigment = new Float32Array(count * 4);
  for (let p = 0; p < count; p++) {
    const i = p * 3, a = p * 4;
    const x = (p % width + .5) / width;
    const y = (Math.floor(p / width) + .5) / height;
    const g = oldGate[p] / 255, o = arc[p] / 255;
    const foreground = 1 - (1 - shore[i] / 255) * (1 - shore[i + 1] / 255) * (1 - shore[i + 2] / 255);
    const total = 1 - (1 - foreground) * (1 - g) * (1 - o);
    const originalTerrain = scene[a + 2] / 255;
    const skyOwnership = 1 - smooth(.015, .33, originalTerrain);
    const center = portrait ? .516 : .5;
    const fromCenter = Math.abs(x - center);
    const terraceWidth = portrait ? .26 + .16 * smooth(.61, .74, y) : .158 + .173 * smooth(.56, .768, y);
    // The fill search includes old spires that fall outside the soft matte.
    // This wider support is never used as an opacity mask for the new gate.
    const plinth = (1 - smooth(terraceWidth, terraceWidth + .04, fromCenter))
      * smooth(portrait ? .455 : .22, portrait ? .49 : .275, y)
      * (1 - smooth(portrait ? .77 : .786, portrait ? .81 : .832, y));
    const lake = (1 - smooth(.15, .26, fromCenter)) * smooth(.765, .824, y);
    const nightRepair = day ? 0 : Math.max(gateFootprint(x, y, portrait), leftGateRepairWeight(x, y, portrait));
    const guard = Math.max(plinth, nightRepair, lake, 1 - originalTerrain,
      smooth(2, 38, Math.max(gateShoulder[p], oldGate[p])),
      smooth(2, 48, Math.max(arcShoulder[p], arc[p])));
    const contrast = Math.max(Math.abs(paint[i] - rear[a]), Math.abs(paint[i + 1] - rear[a + 1]), Math.abs(paint[i + 2] - rear[a + 2]));
    const detail = smooth(2, 20, contrast);
    // Keep the masonry core, individual finials and reflected pigment, not
    // a translucent rectangular patch of the old sky surrounding them.
    const water = smooth(portrait ? .75 : .76, portrait ? .80 : .81, y);
    const matte = g * mix(mix(.48 + .52 * detail, 1, smooth(.25, .82, g)), 1, water)
      * (1 - smooth(.938, 1, y));
    pigment[a + 3] = matte;
    const valleyFloor = smooth(portrait ? .51 : .372, portrait ? .594 : .485, y);
    let terrain = originalTerrain, cleanCoverage = valleyFloor;
    for (let c = 0; c < 3; c++) {
      const observed = paperLinear[paint[i + c]], old = paperLinear[rear[a + c]];
      const fitted = total > .00001 ? clamp(old + (observed - old) / total) : observed;
      pigment[a + c] = fitted * matte;
      const paper = paperLinear[sourceSky[i + c]];
      const quietSky = paper * (day ? 1 : .91);
      if (!day) sky[i + c] = paperSrgb(quietSky);
      const visible = mix(mix(old, paperLinear[restored[a + c]], guard), quietSky, skyOwnership * (1 - nightRepair));
      const ground = clamp(visible);
      rear[a + c] = paperSrgb(ground);
      paint[i + c] = paperSrgb(clamp(mix(ground, fitted, foreground)));
      if (guard > 0.) {
        const required = minimumPaperCoverage(ground, quietSky);
        terrain = Math.max(terrain, mix(terrain, required, guard));
        cleanCoverage = Math.max(cleanCoverage, required);
      }
      if (guard > .001) geometry[i + c] = Math.round(mix(oldGeometry[i + c], c < 2 ? 128 : 80, guard * g));
    }
    scene[a] = 0;
    scene[a + 1] = 0;
    // The eclipse must not be clipped by a silhouette from the original gate.
    scene[a + 2] = Math.round(255 * mix(terrain, cleanCoverage, nightRepair));
  }

  const { source, destination } = MERIDIAN_GATE_FRAMING[portrait ? 'portrait' : 'wide'];
  const xs = gateAreaWeights(width, source[0], destination[0]);
  const ys = gateAreaWeights(height, source[1], destination[1]);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!xs[x].length || !ys[y].length) continue;
    const i = (y * width + x) * 3, a = (y * width + x) * 4;
    let red = 0, green = 0, blue = 0, alpha = 0, gr = 0, gg = 0, gb = 0;
    for (const [sy, wy] of ys[y]) for (const [sx, wx] of xs[x]) {
      const p = sy * width + sx, input = p * 4;
      const coverage = pigment[input + 3];
      if (!coverage) continue;
      const weight = wx * wy, opacity = weight * coverage;
      alpha += opacity;
      red += pigment[input] * weight;
      green += pigment[input + 1] * weight;
      blue += pigment[input + 2] * weight;
      gr += oldGeometry[p * 3] * opacity;
      gg += oldGeometry[p * 3 + 1] * opacity;
      gb += oldGeometry[p * 3 + 2] * opacity;
    }
    if (alpha < .002) continue;
    const clear = (1 - shore[i] / 255) * (1 - shore[i + 1] / 255) * (1 - shore[i + 2] / 255);
    scene[a + 1] = Math.round(255 * clamp(alpha));
    for (const [c, color, flow] of [[0, red, gr], [1, green, gg], [2, blue, gb]]) {
      const bottom = paperLinear[rear[a + c]];
      paint[i + c] = paperSrgb(clamp(paperLinear[paint[i + c]] + clear * (color - bottom * alpha)));
      geometry[i + c] = Math.round(mix(geometry[i + c], flow / alpha, alpha * clear));
    }
  }
  return { sky };
}
