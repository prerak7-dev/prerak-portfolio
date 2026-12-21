import * as THREE from 'three';
import { indexMist, mistCoverage } from './mistCoverage.js';
import { getSceneCoverProjection } from '../data/cinematicViewport.js';
import { CONTOUR_HANDOFF_GLSL, CONTOUR_NOISE_GLSL } from './contourDissolveShader.js';
import { PIGMENT_SCENE_SELECTORS } from '../data/livingPigmentArt.js';
import { readSceneImageProjection } from './cinematicGeometryRenderer.js';
import { getTracerSceneField } from '../data/tracerSceneFields.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const bakedFields = new Map();
let fieldBaker;
let clients = 0;
const fieldKey = (image, projection, source, width, height, atmospheric = false) => JSON.stringify([
  image.currentSrc || image.src, source.seed, width, height, atmospheric,
  // Theme mist is anchored to the viewport. Keep its initial projection
  // through the plate's idle drift; terrain contours still track the plate.
  atmospheric ? source.source : [projection.left, projection.top, projection.width, projection.height],
]);
const smooth = value => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t); };

function svgElement(name, attributes, parent) {
  const node = document.createElementNS(SVG_NS, name);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
  parent?.append(node);
  return node;
}

// All text, hover and rail controllers share one GPU baker. Their live masks
// are SVG, so retaining a WebGL context per controller wastes mobile slots.
function createFieldBaker() {
  const canvas = document.createElement('canvas');
  canvas.dataset.contourBaker = 'shared';
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  renderer.setClearColor(0xffffff, 0);
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    extensions: { derivatives: true },
    uniforms: {
      uGeometry: { value: null }, uViewport: { value: new THREE.Vector2() },
      uProjection: { value: new THREE.Vector4() }, uSource: { value: new THREE.Vector2() },
      uSourceReach: { value: .72 }, uOriginFocus: { value: 0 }, uProgress: { value: 0 }, uAtmospheric: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D uGeometry;
      uniform vec2 uViewport;
      uniform vec4 uProjection;
      uniform vec2 uSource;
      uniform float uSourceReach, uOriginFocus, uProgress, uAtmospheric;
      varying vec2 vUv;
      ${CONTOUR_NOISE_GLSL}
      void main() {
        vec2 viewportPixel = vec2(vUv.x * uViewport.x, (1.0 - vUv.y) * uViewport.y);
        vec2 local = (viewportPixel - uProjection.xy) / uProjection.zw;
        vec4 geometry = texture2D(uGeometry, vec2(clamp(local.x, 0., 1.), 1. - clamp(local.y, 0., 1.)));
        ${CONTOUR_HANDOFF_GLSL}
        // Preserve local motion within text that covers only a small patch of the scene.
        vec2 vapor = viewportPixel / 135. + flow * (billow - .5) * .4;
        float localBank = mistNoise(vapor + uSource * 5.);
        float order = clamp(.46 + (localBank - .5) * .75
          + (ribbons - .5) * .18 + (contourOrder - .5) * .26, 0., 1.);
        if (uAtmospheric > .5) {
          float cloud = mistNoise(viewportPixel / 190. + uSource * 5.);
          float drift = mistNoise(viewportPixel / 365. - uSource * 3.);
          order = clamp(.47 + (cloud - .5) * .70 + (drift - .5) * .24
            + (distance(local, uSource) - .5) * .085, 0., 1.);
        }
        gl_FragColor = vec4(1., 1., 1., .08 + order * .84);
      }
    `,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geometry, material));
  const camera = new THREE.Camera();
  renderer.compile(scene, camera);
  let texture;
  return {
    bake(image, projection, sourceField, width, height, atmospheric) {
      if (renderer.getContext().isContextLost()) throw new Error('Contour baker is awaiting graphics recovery');
      // The atmospheric branch replaces the entire relief-based order
      // with mist noise. It needs the projection but no geometry upload.
      if (!atmospheric && texture?.image !== image) {
        texture?.dispose();
        texture = new THREE.Texture(image);
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.needsUpdate = true;
      }
      const scale = Math.min(1, 480 / Math.max(width, height));
      renderer.setSize(Math.ceil(width * scale), Math.ceil(height * scale), false);
      const u = material.uniforms;
      u.uGeometry.value = atmospheric ? null : texture;
      u.uViewport.value.set(width, height);
      u.uProjection.value.set(projection.left, projection.top, projection.width, projection.height);
      u.uSource.value.set(...sourceField.source);
      u.uSourceReach.value = sourceField.sourceReach;
      u.uOriginFocus.value = sourceField.motif === 'gateway' ? 1 : 0;
      u.uProgress.value = .5;
      u.uAtmospheric.value = Number(atmospheric);
      renderer.render(scene, camera);
      if (atmospheric) {
        // The PNG encoder already needs the pixels on the CPU. Read them
        // once and reuse that small copy for both indexing and encoding.
        const copy = document.createElement('canvas');
        copy.width = canvas.width;
        copy.height = canvas.height;
        const context = copy.getContext('2d', { willReadFrequently: true });
        if (context) {
          context.drawImage(canvas, 0, 0);
          const bounds = indexMist(context.getImageData(0, 0, copy.width, copy.height));
          return { url: copy.toDataURL(), bounds };
        }
      }
      return { url: canvas.toDataURL() };
    },
    dispose() {
      texture?.dispose(); material.dispose(); geometry.dispose(); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}

function bakeField(image, projection, sourceField, width, height, atmospheric = false) {
  const key = fieldKey(image, projection, sourceField, width, height, atmospheric);
  if (bakedFields.has(key)) return bakedFields.get(key);
  fieldBaker ??= createFieldBaker();
  const field = fieldBaker.bake(image, projection, sourceField, width, height, atmospheric);
  bakedFields.set(key, field);
  if (bakedFields.size > 16) bakedFields.delete(bakedFields.keys().next().value);
  return field;
}

// Frames update alpha-transfer values, never read pixels or encode PNGs.
export function createTextContourRenderer() {
  clients++;
  let disposed = false;
  const prefix = `text-contour-${crypto.randomUUID()}`;
  const svg = svgElement('svg', { width: 0, height: 0, 'aria-hidden': 'true' });
  svg.style.cssText = 'position:absolute;pointer-events:none;overflow:hidden';
  const defs = svgElement('defs', {}, svg);
  // Share the encoded field across masks. Each pattern positions its own
  // instance without parsing the entire PNG data URL for every label.
  const symbol = svgElement('symbol', { id: `${prefix}-mist`, viewBox: '0 0 1 1', preserveAspectRatio: 'none' }, defs);
  const mist = svgElement('image', { width: 1, height: 1, preserveAspectRatio: 'none' }, symbol);
  const channels = new Map();
  const drawn = new Map();
  const liveMasks = new Map();
  const channelFunctions = channel => {
    if (!channels.has(channel)) channels.set(channel, ['incoming', 'outgoing'].map((direction, index) => {
      const filter = svgElement('filter', { id: `${prefix}-${channel}-${direction}-filter`, filterUnits: 'objectBoundingBox', primitiveUnits: 'objectBoundingBox', x: 0, y: 0, width: 1, height: 1, 'color-interpolation-filters': 'sRGB' }, defs);
      const transfer = svgElement('feComponentTransfer', { x: 0, y: 0, width: 1, height: 1 }, filter);
      return svgElement('feFuncA', { type: 'linear', slope: index ? 7 : -7, intercept: index ? 1 : 0 }, transfer);
    }));
    return channels.get(channel);
  };
  document.body.append(svg);
  let field;
  let viewport;
  let maskIndex = 0;
  const patches = new Map();
  const updatePatch = (patch, values) => {
    const offset = patch.outgoing ? 1 - values.outgoing : values.incoming;
    const coverage = mistCoverage(patch.range, offset, patch.outgoing);
    if (patch.coverage === coverage) return;
    patch.coverage = coverage;
    if (coverage === 'mixed') {
      patch.tile.setAttribute('fill', patch.fill);
      patch.tile.setAttribute('filter', patch.filter);
    } else {
      patch.tile.removeAttribute('filter');
      patch.tile.setAttribute('fill', coverage === 'solid' ? 'white' : 'none');
    }
  };
  const measurePatch = (patch, rect, sx, sy) => {
    const dx = patch.padding * sx + 3, dy = patch.padding * sy + 3;
    patch.range = field.bounds((rect.left - dx) / viewport.width, (rect.top - dy) / viewport.height,
      (rect.left + rect.width + dx) / viewport.width, (rect.top + rect.height + dy) / viewport.height);
    const values = drawn.get(patch.channel);
    if (values) updatePatch(patch, values);
  };
  return {
    configure(image, projection, sourceField, width, height, atmospheric = false) {
      viewport = { width, height };
      defs.querySelectorAll('mask, pattern').forEach(node => node.remove());
      liveMasks.clear();
      patches.clear();
      drawn.clear();
      const next = bakeField(image, projection, sourceField, width, height, atmospheric);
      if (next !== field) mist.setAttribute('href', next.url);
      field = next;
    },
    draw(progress, channel = 'default', incomingProgress = progress) {
      const previous = drawn.get(channel);
      if (previous?.progress === progress && previous.incomingProgress === incomingProgress) return;
      const functions = channelFunctions(channel);
      // The baked field is always in [.08, .92]. Once fully covered or
      // clear, stop invalidating every mask until the front reaches it.
      const transfer = value => Math.min(8, Math.max(0, 7 * (-.08 + smooth((value - .015) / .97) * 1.16) + .5));
      const incoming = transfer(incomingProgress);
      const outgoing = 1 - transfer(progress);
      if (previous?.incoming !== incoming) functions[0].setAttribute('intercept', incoming);
      if (previous?.outgoing !== outgoing) functions[1].setAttribute('intercept', outgoing);
      const values = { progress, incomingProgress, incoming, outgoing };
      drawn.set(channel, values);
      for (const patch of patches.values()) {
        if (patch.channel === channel) updatePatch(patch, values);
      }
    },
    mask(rect, direction = 'incoming', scaleX = 1, scaleY = 1, channel = 'default', follow = channel === 'live-art', padding = 4) {
      channelFunctions(channel);
      const id = `${prefix}-mask-${++maskIndex}`;
      const bounds = { x: -padding, y: -padding, width: rect.width / scaleX + 2 * padding, height: rect.height / scaleY + 2 * padding };
      const mask = svgElement('mask', { id, maskUnits: 'userSpaceOnUse', ...bounds, 'mask-type': 'alpha' }, defs);
      const width = viewport.width / scaleX;
      const height = viewport.height / scaleY;
      // Rasterize the local tile, not a viewport-sized repeating texture
      // for every glyph group and every face of a moving satellite.
      const pattern = svgElement('pattern', { id: `${id}-field`, patternUnits: 'userSpaceOnUse', ...bounds }, defs);
      const image = svgElement('use', {
        href: `#${prefix}-mist`, width, height, x: padding - rect.left / scaleX, y: padding - rect.top / scaleY,
      }, pattern);
      const fill = `url(#${id}-field)`;
      const filter = `url(#${prefix}-${channel}-${direction}-filter)`;
      const tile = svgElement('rect', { ...bounds, fill, filter }, mask);
      const url = `url("#${id}")`;
      if (field.bounds) {
        const patch = { tile, fill, filter, channel, padding, outgoing: direction === 'outgoing' };
        patches.set(url, patch);
        measurePatch(patch, rect, scaleX, scaleY);
      }
      if (follow) liveMasks.set(url, { padding, image, scaleX, scaleY, left: rect.left, top: rect.top });
      return url;
    },
    isClear(url) {
      return patches.get(url)?.coverage === 'clear';
    },
    followMask(url, rect, width, height) {
      const live = liveMasks.get(url);
      if (!live || !rect.width || !rect.height) return;
      const scaleX = rect.width / width;
      const scaleY = rect.height / height;
      if (live.left === rect.left && live.top === rect.top && live.scaleX === scaleX && live.scaleY === scaleY) return;
      const patch = patches.get(url);
      if (patch) measurePatch(patch, rect, scaleX, scaleY);
      live.left = rect.left;
      live.top = rect.top;
      // Keep the field in viewport coordinates while the masked skin moves.
      live.image.setAttribute('x', live.padding - rect.left / scaleX);
      live.image.setAttribute('y', live.padding - rect.top / scaleY);
      if (live.scaleX !== scaleX || live.scaleY !== scaleY) {
        live.scaleX = scaleX;
        live.scaleY = scaleY;
        live.image.setAttribute('width', viewport.width / scaleX);
        live.image.setAttribute('height', viewport.height / scaleY);
      }
    },
    releaseMask(mask) {
      liveMasks.delete(mask);
      patches.delete(mask);
      const id = mask?.match(/#([^"')]+)/)?.[1];
      if (!id?.startsWith(`${prefix}-mask-`)) return;
      defs.querySelector(`#${id}`)?.remove();
      defs.querySelector(`#${id}-field`)?.remove();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      svg.remove();
      if (--clients === 0) { fieldBaker?.dispose(); fieldBaker = null; }
    },
  };
}

export function warmChapterTextField(image, theme, sceneIndex, atmospheric = false) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const fallback = getSceneCoverProjection(width, height, image.naturalWidth / image.naturalHeight);
  const projection = atmospheric
    ? readSceneImageProjection(document.querySelector(PIGMENT_SCENE_SELECTORS[sceneIndex]), fallback, width)
    : fallback;
  const source = getTracerSceneField(theme, sceneIndex);
  try {
    bakeField(image, projection, source, width, height, atmospheric);
  } catch {
    // Live SVG fields remain usable while a lost baker context recovers.
  }
}
