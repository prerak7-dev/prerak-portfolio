import * as THREE from 'three';
import { MERIDIAN_GLOBE_GLSL } from '../data/meridianGlobe.js';
import { coresGlobeAtlas, solarShadow, SOLAR_SURFACE_GLSL } from '../data/coresGlobeArt.js';
import { isSolarGlobe, satelliteGlobeAtlas, satelliteGlobeTurn } from '../data/satelliteGlobeArt.js';
import { SATELLITE_LIGHT_GLSL, satelliteGold, satelliteSun } from '../data/satelliteLight.js';
import { isLightAppearance } from '../data/themeAppearance.js';
import { createTracerAnimation } from './tracerAnimation.js';
import { loadWallpaperSource } from './preloadAssets.js';

export const SATELLITE_TILE_SIZE = 192;
const COLUMNS = 4;
const VERTEX = `
  varying vec2 vPoint;
  void main() {
    // The canvas includes 14% bleed on either side of the original disk.
    vPoint = vec2(position.x, -position.y) * (1.28 / .94);
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;
const FRAGMENT = `
  uniform sampler2D uPaint;
  uniform float uTurn, uDay;
  uniform vec4 uSun;
  uniform vec3 uGold, uShadow;
  uniform float uSolar;
  varying vec2 vPoint;
  ${MERIDIAN_GLOBE_GLSL}
  ${SATELLITE_LIGHT_GLSL}
  ${SOLAR_SURFACE_GLSL}

  vec4 solarDisk(vec3 n, float r, float alpha) {
    vec3 surface = paintedSolarSurface(uPaint, vPoint, uTurn, 0.);
    // Concentrate seasonal pigment in the cooler pits and the far limb.
    float heat = smoothstep(.37, .98, dot(surface, vec3(.24, .62, .14)));
    float relief = smoothstep(-.46, .95, dot(n, vec3(-.49, .52, .70)));
    float shade = .52 * (1. - relief) + .36 * (1. - n.z);
    float small = step(1.5, uSolar);
    float density = clamp(shade + (.44 + .14 * small) * (1. - heat) + .1 * uDay, 0., 1.);
    vec3 face = mix(surface * 1.035, uShadow, density * .84);
    float edge = gildedFalloff((r - .963) / (.044 + .024 * small));
    vec3 gilding = mix(uGold, uShadow, uDay * .52);
    face = mix(face, gilding, edge * (.27 + .46 * relief));

    // A quiet fixed corona, independent of the turning pigment.
    float haze = gildedFalloff(max(0., r - .99) / .16) * (1. - smoothstep(1.2, 1.35, r));
    float glow = haze * (.17 + .41 * relief) * (1. - .25 * uDay);
    return mix(vec4(gilding * glow, glow), vec4(face, 1.), alpha);
  }
  void main() {
    float r = length(vPoint);
    float edge = .72 * fwidth(r);
    float alpha = 1. - smoothstep(1. - edge, 1. + edge, r);
    vec3 sphere = meridianGlobeNormal(vPoint, r);
    if (uSolar > .5) {
      gl_FragColor = solarDisk(sphere, r, alpha);
      return;
    }
    vec3 paint = texture2D(uPaint, meridianGlobeUv(sphere, uTurn)).rgb;
    float key = dot(sphere, vec3(uSun.x * .74, -uSun.y * .74, .67));
    float facing = smoothstep(-.44, .92, key);
    float light = mix(.63, .76, uDay) + mix(.44, .29, uDay) * facing;
    vec4 rim = reflectedSun(vPoint, uSun.xy, .049, uGold, uDay, uSun.z, uSun.w);
    gl_FragColor = mix(vec4(paint * light * alpha, alpha), vec4(rim.rgb, 1.), rim.a);
  }
`;

let shared;
function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
  const atlas = renderer.domElement;
  renderer.setSize(COLUMNS * SATELLITE_TILE_SIZE, COLUMNS * SATELLITE_TILE_SIZE, false);
  renderer.setClearColor(0, 0);
  renderer.setScissorTest(true);
  const material = new THREE.ShaderMaterial({
    uniforms: { uPaint: { value: null }, uTurn: { value: 0 }, uDay: { value: 0 },
      uSolar: { value: 0 }, uShadow: { value: new THREE.Vector3() },
      uSun: { value: new THREE.Vector4() }, uGold: { value: new THREE.Vector3() } },
    vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false,
  });
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);

  const bodies = new Set();
  const textures = new Map();
  const observe = new MutationObserver(() => animation?.invalidate());
  const coarse = matchMedia('(pointer: coarse)');
  let animation;
  let elapsed = 0;
  let lastDraw = -Infinity;

  const draw = ({ delta, timestamp, reducedMotion }) => {
    elapsed += delta;
    if (coarse.matches && !reducedMotion && timestamp - lastDraw < 28) return;
    if (renderer.getContext().isContextLost()) return;
    lastDraw = timestamp;
    const surfaces = [];
    for (const body of bodies) {
      const { element, group, index, skins } = body;
      // Sample the moving dock sparingly, then ease the bearing between reads.
      if (!body.solar && (timestamp >= body.nextRead || reducedMotion)) {
        const rect = element.getBoundingClientRect();
        const [x, y] = satelliteSun(group, rect.left + rect.width / 2, rect.top + rect.height / 2, innerWidth, innerHeight);
        body.target = Math.atan2(y, x);
        body.nextRead = timestamp + 220;
      }
      if (body.angle === undefined || reducedMotion) body.angle = body.target;
      const error = body.target - body.angle;
      body.angle += Math.atan2(Math.sin(error), Math.cos(error)) * (1 - Math.exp(-7 * (elapsed - body.lastTime)));
      body.lastTime = elapsed;
      const transitioning = element.hasAttribute('data-live-contour-active');
      for (const skin of skins) {
        if (!(transitioning ? skin.layer.dataset.liveContourRole : skin.layer.dataset.current === 'true')) continue;
        if (transitioning && skin.layer.hasAttribute('data-contour-clear')) continue;
        const texture = getTexture(skin.path);
        if (!texture) continue;
        if (reducedMotion && skin.canvas.hasAttribute('data-globe-painted') && skin.lastTurn === 0) continue;
        const turnTime = reducedMotion ? 0 : elapsed;
        surfaces.push({ ...skin, skin, texture, turnTime, body, turn: satelliteGlobeTurn(group, index, turnTime) });
      }
    }

    paintSurfaces(surfaces);
  };

  function paintSurfaces(surfaces) {
    // Batch the visible skins into one WebGL context. Each DOM surface retains
    // its own canvas so the contour renderer can mask both themes independently.
    for (let start = 0; start < surfaces.length; start += COLUMNS ** 2) {
      const batch = surfaces.slice(start, start + COLUMNS ** 2);
      batch.forEach(({ texture, turn, appearance, turnTime, body }, i) => {
        const x = (i % COLUMNS) * SATELLITE_TILE_SIZE;
        const y = Math.floor(i / COLUMNS) * SATELLITE_TILE_SIZE;
        renderer.setViewport(x, y, body.size, body.size);
        renderer.setScissor(x, y, body.size, body.size);
        material.uniforms.uSolar.value = body.solar;
        if (body.solar) material.uniforms.uShadow.value.fromArray(solarShadow(appearance));
        material.uniforms.uPaint.value = texture;
        material.uniforms.uTurn.value = turn;
        material.uniforms.uDay.value = Number(isLightAppearance(appearance));
        material.uniforms.uGold.value.fromArray(satelliteGold(appearance));
        material.uniforms.uSun.value.set(Math.cos(body.angle), Math.sin(body.angle), turnTime, body.index * 2.39 + .7);
        renderer.render(scene, camera);
      });
      batch.forEach(({ canvas, skin, turnTime }, i) => {
        const context = skin.context ??= canvas.getContext('2d', { alpha: true });
        if (!context) return;
        const x = (i % COLUMNS) * SATELLITE_TILE_SIZE;
        const y = atlas.height - Math.floor(i / COLUMNS) * SATELLITE_TILE_SIZE - canvas.height;
        context.globalCompositeOperation = 'copy';
        context.drawImage(atlas, x, y, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
        skin.lastTurn = turnTime;
        if (!canvas.hasAttribute('data-globe-painted')) canvas.setAttribute('data-globe-painted', '');
      });
    }
  }

  // Share one pending atlas across all bodies with the same artwork.
  const pending = new Map();
  function loadTexture(path) {
    if (textures.has(path)) return textures.get(path);
    if (pending.has(path)) return pending.get(path);
    const request = loadWallpaperSource(`${import.meta.env.BASE_URL}${path}`).then(source => {
      if (!source) return null;
      const texture = new THREE.Texture(source);
      texture.wrapS = THREE.RepeatWrapping;
      texture.needsUpdate = true;
      textures.set(path, texture);
      animation?.invalidate();
      return texture;
    }).catch(() => null).finally(() => {
      pending.delete(path);
      if (!textures.has(path)) textures.set(path, null);
    });
    pending.set(path, request);
    return request;
  }
  function getTexture(path) {
    if (!textures.has(path)) loadTexture(path);
    return textures.get(path);
  }
  atlas.addEventListener('webglcontextlost', () => {
    for (const body of bodies) for (const { canvas } of body.skins) canvas.removeAttribute('data-globe-painted');
  });
  atlas.addEventListener('webglcontextrestored', () => animation?.invalidate());

  return {
    async prepare(appearance) {
      const paths = new Set();
      for (const body of bodies) {
        const skin = body.skins.find(item => item.appearance === appearance);
        if (skin) paths.add(skin.path);
      }
      await Promise.all([...paths].map(loadTexture));
      if (renderer.getContext().isContextLost()) return;
      // Populate only the hidden incoming faces. Use the live orbital clock
      // without ticking it or disturbing the current compositor surfaces.
      const surfaces = [];
      for (const body of bodies) {
        const skin = body.skins.find(item => item.appearance === appearance);
        const texture = skin && textures.get(skin.path);
        if (!texture || skin.layer.dataset.current === 'true' || skin.layer.dataset.liveContourRole
          || body.angle === undefined || skin.canvas.hasAttribute('data-globe-painted')) continue;
        surfaces.push({ ...skin, skin, texture, turnTime: elapsed, body,
          turn: satelliteGlobeTurn(body.group, body.index, elapsed) });
      }
      paintSurfaces(surfaces);
    },
    add(element, group, index) {
      const solar = isSolarGlobe(group);
      const atlasPath = solar ? coresGlobeAtlas : satelliteGlobeAtlas;
      const skins = [...element.children].map(layer => ({
        path: atlasPath(layer.dataset.liveContourAppearance),
        layer, appearance: layer.dataset.liveContourAppearance, canvas: layer.querySelector('canvas'),
      }));
      const body = { element, group, index, skins, nextRead: 0, lastTime: elapsed,
        size: skins[0].canvas.width, solar: solar ? (group === 'navigation' ? 2 : 1) : 0, target: 0 };
      bodies.add(body);
      observe.observe(element, {
        attributes: true, subtree: true,
        attributeFilter: ['data-current', 'data-live-contour-active', 'data-live-contour-role'],
      });
      animation ??= createTracerAnimation(draw);
      animation.invalidate();
      return () => {
        bodies.delete(body);
        observe.disconnect();
        for (const other of bodies) observe.observe(other.element, {
          attributes: true, subtree: true,
          attributeFilter: ['data-current', 'data-live-contour-active', 'data-live-contour-role'],
        });
        if (bodies.size) return;
        animation.dispose();
        animation = undefined;
        lastDraw = -Infinity;
      };
    },
  };
}

export function prepareSatelliteAppearance(appearance) {
  return shared?.prepare(appearance);
}

export function trackSatelliteGlobe(element, group, index) {
  if (shared === undefined) {
    try { shared = createRenderer(); }
    catch { shared = null; }
  }
  return shared?.add(element, group, index);
}
