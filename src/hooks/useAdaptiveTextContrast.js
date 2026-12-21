import { useLayoutEffect } from 'react';
import { TEXT_MATERIALS } from '../data/textMaterials.js';
import { readSceneImageProjection } from '../utils/cinematicGeometryRenderer.js';
import { chooseReadableInk, inkRgb, sampleInkField, stabilizeInkWash, washOpacity } from '../utils/adaptiveInk.js';
import { mergeBrushLines } from '../utils/textBrushGeometry.js';
import { isPaintingReady } from '../utils/paintingReadiness.js';
import { celestialMist } from '../styles/celestialMist.js';
import { registerContourPaintingPreparer, subscribeThemeContourTransition } from '../state/themeContourTransitionStore.js';

const IMAGES = {
  intro: '.gateway-sequence-preloads img', cores: '.cores-plate img', projects: '.systems-plate img',
  professional: '.chronology-plate img', education: '.chronology-plate img', personal: '.field-plate img', contact: '.surface-plate img',
};
const EXCLUDED = '.text-brush-layer, .text-contour-ghosts, .cinematic-environment, .spatial-world, [data-case-engraving], svg';
const rgb = color => `rgb(${color.join(' ')})`;
const registeredWashes = new Set();
const washProperty = index => {
  const name = `--adaptive-wash-${index}`;
  if (!registeredWashes.has(name)) {
    try { CSS.registerProperty({ name, syntax: '<number>', inherits: false, initialValue: '0' }); }
    catch { /* HMR may leave the property registered from the previous module. */ }
    registeredWashes.add(name);
  }
  return name;
};

export function useAdaptiveTextContrast(ref) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const fields = new Map();
    const pendingFields = new Set();
    const applied = new Map();
    const forced = matchMedia('(forced-colors: active)');
    const blendWashes = typeof CSS.registerProperty === 'function';
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return undefined;
    let frame = 0;
    let disposed = false;
    let refreshCount = 0;
    let settleTimer = 0;
    let scrollingUntil = 0;
    let pendingTheme;
    const imageKey = image => image.currentSrc || image.src;
    const rememberField = (key, width, height) => {
      const field = { width, height, pixels: context.getImageData(0, 0, width, height).data };
      if (fields.size >= 6) fields.delete(fields.keys().next().value);
      fields.set(key, field);
      return field;
    };
    const fieldFor = (image, prepared) => {
      const key = imageKey(image);
      if (fields.has(key)) return fields.get(key);
      if (pendingFields.has(key)) return null;
      // One small readback per decoded painting, never the animated WebGL canvas.
      const scale = Math.min(1, 320 / Math.max(image.naturalWidth, image.naturalHeight));
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      if (prepared) {
        // GPU plates arrive bottom-up. Restore page coordinates before
        // measuring ink contrast, outside the transition's first frame.
        canvas.width = width; canvas.height = height;
        context.setTransform(1, 0, 0, -1, 0, height);
        context.drawImage(prepared, 0, 0, width, height);
        return rememberField(key, width, height);
      }
      pendingFields.add(key);
      // Let the browser resize the bitmap asynchronously before touching the 2D canvas.
      createImageBitmap(image, { resizeWidth: width, resizeHeight: height, resizeQuality: 'low' }).then(bitmap => {
        if (disposed) { bitmap.close(); return; }
        canvas.width = width; canvas.height = height;
        context.drawImage(bitmap, 0, 0); bitmap.close();
        rememberField(key, width, height);
        schedule();
      }).catch(() => { /* Authored ink remains usable if image readback is unavailable. */ })
        .finally(() => pendingFields.delete(key));
      return null;
    };
    const clear = node => {
      node.removeAttribute('data-adaptive-ink');
      node.removeAttribute('data-ink-blend');
      node.removeAttribute('data-ink-theme');
      node.removeAttribute('data-ink-painting');
      for (let index = 0; index < (applied.get(node)?.opacities.length || 0); index++) node.style.removeProperty(`--adaptive-wash-${index}`);
      for (const property of ['--type-ink-color', '--adaptive-ink-paper', '--ink-wash-images', '--ink-wash-sizes', '--ink-wash-positions', '--ink-wash-clips', '--ink-wash-repeats', '--ink-wash-blends', '--ink-wash-transition']) node.style.removeProperty(property);
      applied.delete(node);
    };
    const refresh = () => {
      frame = 0;
      if (disposed || forced.matches) return;
      const liveImage = root.querySelector(IMAGES[root.dataset.chapter] || IMAGES.intro);
      const theme = [...root.classList].find(name => name.startsWith('theme-'))?.slice(6) || 'default';
      if (pendingTheme && pendingTheme.toTheme !== theme) return;
      const painting = pendingTheme?.toImage;
      const image = painting || (isPaintingReady(liveImage) ? liveImage : null);
      // React commits the palette before the decoded plate changes. Never lock
      // incoming ink to the outgoing light/dark painting during that interval.
      if (!image) return;
      // Keep outgoing pigment frozen with its painting; prepare the next face on entry.
      if (root.dataset.chapterCopyPhase === 'exiting' || root.dataset.textContentPhase === 'exiting') return;
      const season = theme.replace('-light', '');
      const palette = TEXT_MATERIALS[theme] || TEXT_MATERIALS.default;
      const opposite = TEXT_MATERIALS[theme.endsWith('-light') ? season : `${season}-light`];
      let field;
      try { field = fieldFor(image); } catch { return; }
      if (!field) return;
      const projection = readSceneImageProjection(liveImage, null, innerWidth);
      if (!projection) return;
      const source = imageKey(image);
      const sceneKey = `${source}:${theme}:${Object.values(projection).map(Math.round).join(':')}`;
      const sampleLines = line => {
        const samples = [];
        const columns = Math.max(2, Math.ceil(line.width / 12));
        for (let row = 0; row < 3; row++) {
          for (let column = 0; column < columns; column++) {
            samples.push(sampleInkField(field, projection, line.left + (column + .5) / columns * line.width, line.top + (row + .5) / 3 * line.height));
          }
        }
        return samples;
      };
      const candidates = [...root.querySelectorAll('.material-text, .theme-icon-row button, .lore-toggle, .chapter-scroll-arrow')];
      const range = document.createRange();
      const measurements = candidates.flatMap(node => {
        if (node.closest(`${EXCLUDED}, [aria-hidden="true"], [data-reading-hidden], [hidden]`)) return [];
        if (!node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return [];
        const rect = node.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1 || rect.bottom < 0 || rect.top > innerHeight) return [];
        const style = getComputedStyle(node);
        if (style.visibility === 'hidden' || style.display === 'none') return [];
        const kind = node.matches('[aria-pressed="true"], .contour-eyebrow') ? 'accent' : node.dataset.textMaterial === 'display-ink' ? 'face' : 'ink';
        const identity = `${theme}:${source}:${kind}:${node.textContent}`;
        // Home copy keeps its pigment while it moves with the same subject.
        const box = node.closest('[data-home-scene-anchor]') ? [rect.width, rect.height] : [rect.left, rect.top, rect.width, rect.height];
        const key = `${sceneKey}:${identity}:${box.map(Math.round).join(':')}`;
        const previous = applied.get(node);
        if (previous?.key === key) return [];
        // A compositor-driven flight must not trigger new contrast decisions at
        // arbitrary intermediate poses. The moving flag schedules the final pose.
        if ((previous?.identity === identity && performance.now() < scrollingUntil)
          || (previous?.theme === theme && node.closest('.chapter-rail[data-moving="true"], .chapter-rail[data-entry-phase="entering"]'))) return [];
        const icon = !node.matches('.material-text');
        range.selectNodeContents(node);
        const lines = icon ? [{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }]
          : mergeBrushLines([...range.getClientRects()].filter(line => line.bottom > 0 && line.top < innerHeight));
        return lines.length ? [{ node, rect, kind, key, identity, previous, icon, lines, samples: lines.map(sampleLines) }] : [];
      });
      const paintStart = performance.now();
      let painted = 0;
      for (const { node, rect, kind, key, identity, previous, icon, lines, samples } of measurements) {
        if (!pendingTheme && painted && performance.now() - paintStart > 6) { schedule(); break; }
        const continuing = previous?.identity === identity;
        const choice = continuing ? previous.choice : chooseReadableInk(samples.flat(), inkRgb(palette[kind]), inkRgb(opposite[kind]),
          inkRgb(TEXT_MATERIALS[`${season}-light`].halo), inkRgb(TEXT_MATERIALS[season].halo));
        // New content/theme ink is prepared under its existing contour mask.
        // Only subsequent backing adjustments blend; no extra text animation.
        if (continuing && blendWashes) node.dataset.inkBlend = '';
        else node.removeAttribute('data-ink-blend');
        node.style.setProperty('--type-ink-color', rgb(choice.ink));
        node.style.setProperty('--adaptive-ink-paper', rgb(choice.paper));
        node.dataset.adaptiveInk = icon ? 'control' : 'text';
        node.dataset.inkTheme = theme;
        node.dataset.inkPainting = source;
        const images = [], sizes = [], positions = [], opacities = [], transitions = [];
        const sx = rect.width / (node.offsetWidth || rect.width);
        const sy = rect.height / (node.offsetHeight || rect.height);
        lines.forEach((line, index) => {
          const opacity = stabilizeInkWash(washOpacity(samples[index], choice.ink, choice.paper),
            continuing && previous.opacities.length === lines.length ? previous.opacities[index] : undefined);
          opacities.push(opacity);
          const left = Math.max(rect.left, line.left), top = Math.max(rect.top, line.top);
          const right = Math.min(rect.right, line.left + line.width), bottom = Math.min(rect.bottom, line.top + line.height);
          let density = `${opacity * 100}%`;
          if (blendWashes) {
            const property = washProperty(index);
            node.style.setProperty(property, String(opacity));
            transitions.push(`${property} 700ms cubic-bezier(.22, .61, .36, 1)`);
            density = `calc(var(${property}) * 100%)`;
          }
          for (const veil of celestialMist(rgb(choice.paper), density)) {
            images.push(veil);
            sizes.push(`${(right - left) / sx}px ${(bottom - top) / sy}px`);
            positions.push(`${(left - rect.left) / sx}px ${(top - rect.top) / sy}px`);
          }
        });
        for (let index = lines.length; index < (previous?.opacities.length || 0); index++) node.style.removeProperty(`--adaptive-wash-${index}`);
        node.style.setProperty('--ink-wash-transition', transitions.join(',') || 'none');
        node.style.setProperty('--ink-wash-images', images.join(',') || 'none');
        node.style.setProperty('--ink-wash-sizes', sizes.join(',') || '100% 100%');
        node.style.setProperty('--ink-wash-positions', positions.join(',') || '0 0');
        for (const [property, value] of [['clips', 'border-box'], ['repeats', 'no-repeat'], ['blends', 'normal']]) {
          node.style.setProperty(`--ink-wash-${property}`, images.map(() => value).join(',') || value);
        }
        applied.set(node, { key, identity, theme, choice, opacities });
        painted++;
      }
      for (const node of applied.keys()) if (!node.isConnected) applied.delete(node);
      // Regression checks verify this counter remains unchanged while idle.
      root.dataset.inkRefresh = String(++refreshCount);
      if (pendingTheme) root.dataset.mistThemeReady = theme;
      if (painted) root.dispatchEvent(new Event('adaptive-ink-refresh'));
    };
    // Layout hooks place chapter copy in the first frame. Sample its final boxes
    // after that paint, avoiding stale mobile positions and forced layout work.
    const schedule = () => {
      if (!disposed && !frame) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(refresh); });
    };
    const unregisterPreparer = registerContourPaintingPreparer(async ({ toImage }, getBitmap) => {
      if (!toImage || forced.matches || fields.has(imageKey(toImage))) return;
      const bitmap = await getBitmap();
      if (bitmap && !disposed) {
        try { fieldFor(toImage, bitmap); } catch { /* Retry against the live image on entry. */ }
      }
    });
    const unsubscribe = subscribeThemeContourTransition(state => {
      if (state.active && state.kind === 'theme' && state.fromTheme !== 'boot' && state.toImage?.naturalWidth) {
        if (pendingTheme?.token === state.token) return;
        pendingTheme = { token: state.token, toTheme: state.toTheme, toImage: state.toImage };
        delete root.dataset.mistThemeReady;
        if (!forced.matches) {
          try { fieldFor(state.toImage); } catch { /* The authored colors remain available. */ }
        }
      } else if (pendingTheme) {
        pendingTheme = null;
        delete root.dataset.mistThemeReady;
        schedule();
      }
    });
    const observer = new MutationObserver(records => {
      if (records.some(record => !record.target.closest?.(EXCLUDED)
        && (record.type !== 'attributes' || record.oldValue !== record.target.getAttribute(record.attributeName)))) schedule();
    });
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true,
      attributeFilter: ['class', 'data-text-material', 'data-reading-hidden', 'aria-hidden', 'aria-selected', 'aria-pressed', 'data-chapter', 'data-chapter-copy-phase', 'data-chapter-copy-ready', 'data-text-content-phase', 'data-home-intro-stage', 'data-home-awaiting', 'data-moving', 'data-entry-phase'] });
    const settle = () => {
      scrollingUntil = performance.now() + 140;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(schedule, 150);
    };
    const preference = () => { if (forced.matches) [...applied.keys()].forEach(clear); else schedule(); };
    root.addEventListener('load', schedule, true);
    root.addEventListener('scroll', settle, true);
    root.addEventListener('contour-reading-refresh', schedule);
    window.addEventListener('resize', schedule);
    forced.addEventListener('change', preference);
    document.fonts.ready.then(schedule);
    schedule();
    return () => {
      disposed = true; unregisterPreparer(); unsubscribe(); cancelAnimationFrame(frame); clearTimeout(settleTimer); observer.disconnect();
      root.removeEventListener('load', schedule, true);
      root.removeEventListener('scroll', settle, true);
      root.removeEventListener('contour-reading-refresh', schedule);
      window.removeEventListener('resize', schedule); forced.removeEventListener('change', preference);
      [...applied.keys()].forEach(clear); delete root.dataset.inkRefresh;
      delete root.dataset.mistThemeReady;
    };
  }, [ref]);
}
