import * as THREE from 'three';
import { MERIDIAN_GLOBE_GLSL } from '../data/meridianGlobe.js';
import { satelliteGlobeAtlas, satelliteGlobeTurn } from '../data/satelliteGlobeArt.js';
import { APPEARANCE_IDS, isLightAppearance } from '../data/themeAppearance.js';
import { createTracerAnimation } from './tracerAnimation.js';

export const SATELLITE_TILE_SIZE = 192;
const COLUMNS = 4;
const VERTEX = `
  varying vec2 vPoint;
  void main() {
    vPoint = vec2(position.x, -position.y) / .94;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;
const FRAGMENT = `
  uniform sampler2D uPaint;
  uniform float uTurn, uDay;
  varying vec2 vPoint;
  ${MERIDIAN_GLOBE_GLSL}
  void main() {
    float r = length(vPoint);
    float edge = .72 * fwidth(r);
    float alpha = 1. - smoothstep(1. - edge, 1. + edge, r);
    vec3 sphere = meridianGlobeNormal(vPoint, r);
    vec3 paint = texture2D(uPaint, meridianGlobeUv(sphere, uTurn)).rgb;
    float key = dot(sphere, vec3(.64, .37, .67));
    float facing = smoothstep(-.44, .92, key);
    float light = mix(.63, .76, uDay) + mix(.44, .29, uDay) * facing;
    float rim = smoothstep(.12, .94, key) * pow(1. - sphere.z, 2.) * .13;
    vec3 color = paint * light + rim * mix(vec3(.32, .28, .23), paint, .68);
    gl_FragColor = vec4(color * alpha, alpha);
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
    uniforms: { uPaint: { value: null }, uTurn: { value: 0 }, uDay: { value: 0 } },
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
    for (const { element, group, index, skins } of bodies) {
      const transitioning = element.hasAttribute('data-live-contour-active');
      for (const skin of skins) {
        if (!(transitioning ? skin.layer.dataset.liveContourRole : skin.layer.dataset.current === 'true')) continue;
        const texture = textures.get(skin.appearance);
        if (!texture) continue;
        if (reducedMotion && skin.canvas.hasAttribute('data-globe-painted') && skin.lastTurn === 0) continue;
        const turnTime = reducedMotion ? 0 : elapsed;
        surfaces.push({ ...skin, skin, texture, turnTime, turn: satelliteGlobeTurn(group, index, turnTime) });
      }
    }

    // Batch the visible skins into one WebGL context. Each DOM surface retains
    // its own canvas so the contour renderer can mask both themes independently.
    for (let start = 0; start < surfaces.length; start += COLUMNS ** 2) {
      const batch = surfaces.slice(start, start + COLUMNS ** 2);
      batch.forEach(({ texture, turn, appearance }, i) => {
        const x = (i % COLUMNS) * SATELLITE_TILE_SIZE;
        const y = Math.floor(i / COLUMNS) * SATELLITE_TILE_SIZE;
        renderer.setViewport(x, y, SATELLITE_TILE_SIZE, SATELLITE_TILE_SIZE);
        renderer.setScissor(x, y, SATELLITE_TILE_SIZE, SATELLITE_TILE_SIZE);
        material.uniforms.uPaint.value = texture;
        material.uniforms.uTurn.value = turn;
        material.uniforms.uDay.value = Number(isLightAppearance(appearance));
        renderer.render(scene, camera);
      });
      batch.forEach(({ canvas, skin, turnTime }, i) => {
        const context = skin.context ??= canvas.getContext('2d', { alpha: true });
        if (!context) return;
        const x = (i % COLUMNS) * SATELLITE_TILE_SIZE;
        const y = atlas.height - (Math.floor(i / COLUMNS) + 1) * SATELLITE_TILE_SIZE;
        context.globalCompositeOperation = 'copy';
        context.drawImage(atlas, x, y, SATELLITE_TILE_SIZE, SATELLITE_TILE_SIZE, 0, 0, canvas.width, canvas.height);
        skin.lastTurn = turnTime;
        if (!canvas.hasAttribute('data-globe-painted')) canvas.setAttribute('data-globe-painted', '');
      });
    }
  };

  const loader = new THREE.TextureLoader();
  for (const appearance of APPEARANCE_IDS) {
    loader.load(`${import.meta.env.BASE_URL}${satelliteGlobeAtlas(appearance)}`, texture => {
      texture.wrapS = THREE.RepeatWrapping;
      textures.set(appearance, texture);
      animation?.invalidate();
    }, undefined, () => { /* Keep the matching painted fallback. */ });
  }
  atlas.addEventListener('webglcontextlost', () => {
    for (const body of bodies) for (const { canvas } of body.skins) canvas.removeAttribute('data-globe-painted');
  });
  atlas.addEventListener('webglcontextrestored', () => animation?.invalidate());

  return {
    add(element, group, index) {
      const skins = [...element.children].map(layer => ({
        layer, appearance: layer.dataset.liveContourAppearance, canvas: layer.querySelector('canvas'),
      }));
      const body = { element, group, index, skins };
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

export function trackSatelliteGlobe(element, group, index) {
  if (shared === undefined) {
    try { shared = createRenderer(); }
    catch { shared = null; }
  }
  return shared?.add(element, group, index);
}
