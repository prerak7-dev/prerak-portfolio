import { useLayoutEffect } from 'react';
import { SCENE_BY_CHAPTER } from '../data/chapters.js';
import { getSceneCoverProjection } from '../data/cinematicViewport.js';
import { flushSync } from 'react-dom';
import { TEXT_DISPLAY_SELECTOR } from '../data/textMaterials.js';
import { contourOverhang, findTextTargets } from '../utils/textTargets.js';
import { claimTextMask, releaseTextMask } from '../utils/textMaskOwnership.js';
import { getTracerSceneField } from '../data/tracerSceneFields.js';
import { registerContourPaintingPreparer, subscribeThemeContourTransition } from '../state/themeContourTransitionStore.js';
import { readSceneImageProjection } from '../utils/cinematicGeometryRenderer.js';
import { createTextContourRenderer } from '../utils/textContourRenderer.js';
import { getCinematicGeometryAsset } from '../data/cinematicAssets.js';
import { loadCinematicGeometryField } from '../utils/cinematicGeometryField.js';
import { beginTracerContourTransition, maskTracerContourTransition, finishTracerContourTransition } from '../utils/tracerContourTransition.js';
import { TEXT_CONTENT_ENTRY_MS } from '../utils/textChoreography.js';
import { setCachedInlineStyle } from '../utils/motionPerformance.js';

const SCENE_IMAGES = ['.gateway-sequence-preloads img', '.cores-plate img', '.systems-plate img', '.chronology-plate img', '.field-plate img', '.surface-plate img'];
const APPEARANCE_PROPERTIES = ['display', 'box-sizing', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-transform', 'text-align', 'text-indent', 'white-space', 'word-spacing', 'word-break', 'overflow-wrap', 'color', '-webkit-text-fill-color', '-webkit-text-stroke', 'text-shadow', 'background-image', 'background-size', 'background-position', 'background-repeat', 'background-blend-mode', 'background-clip', '-webkit-background-clip', 'filter', 'padding', 'margin', 'vertical-align', 'text-decoration', 'gap', 'align-items', 'justify-content'];
APPEARANCE_PROPERTIES.push('opacity', 'text-wrap-mode', 'text-wrap-style', 'flex-direction', 'flex-wrap', 'align-self', 'flex-grow', 'flex-shrink', 'flex-basis');
APPEARANCE_PROPERTIES.push('background-color', 'border', 'border-radius', 'appearance', 'outline', 'box-shadow');
APPEARANCE_PROPERTIES.push('object-fit', 'object-position');
APPEARANCE_PROPERTIES.push('background-origin', 'font-synthesis');
APPEARANCE_PROPERTIES.push('fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'paint-order');

function layoutBox(node) {
  const style = getComputedStyle(node);
  const size = axis => {
    const value = parseFloat(style[axis]);
    if (!Number.isFinite(value)) return axis === 'width' ? node.offsetWidth : node.offsetHeight;
    const sides = axis === 'width' ? ['Left', 'Right'] : ['Top', 'Bottom'];
    return value + (style.boxSizing === 'border-box' ? 0 : sides.reduce((sum, side) => sum + parseFloat(style[`padding${side}`]) + parseFloat(style[`border${side}Width`]), 0));
  };
  return { width: size('width'), height: size('height') };
}

function visibleBounds(node, root, padding = 0) {
  if (!node.getClientRects().length) return null;
  const visual = node.matches('[data-contour-visual], [data-live-contour-art]');
  const rect = node.getBoundingClientRect();
  const bounds = { left: Math.max(0, rect.left - padding), top: Math.max(0, rect.top - padding), right: Math.min(innerWidth, rect.right + padding), bottom: Math.min(innerHeight, rect.bottom + padding) };
  for (let parent = node; parent && parent !== root; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (style.visibility === 'hidden' || Number(style.opacity) < .02 || (!visual && parent.getAttribute('aria-hidden') === 'true')) return null;
    if (parent !== node && /(auto|scroll|hidden|clip)/.test(`${style.overflowX} ${style.overflowY}`)) {
      const clip = parent.getBoundingClientRect();
      bounds.left = Math.max(bounds.left, clip.left); bounds.right = Math.min(bounds.right, clip.right);
      const bottom = parent.hasAttribute('data-reading-visible-height') ? Math.min(clip.bottom, clip.top + Number(parent.dataset.readingVisibleHeight)) : clip.bottom;
      bounds.top = Math.max(bounds.top, clip.top); bounds.bottom = Math.min(bounds.bottom, bottom);
    }
  }
  return bounds.right > bounds.left && bounds.bottom > bounds.top ? bounds : null;
}

const visible = (node, root) => Boolean(visibleBounds(node, root));
const withinScope = (node, scope) => !scope || (typeof scope === 'string' ? node.closest(scope) : scope.contains(node));

function freezeAppearance(source, clone) {
  const originals = [source, ...source.querySelectorAll('*')];
  const copies = [clone, ...clone.querySelectorAll('*')];
  const freezePose = source.hasAttribute('data-contour-freeze-pose');
  originals.forEach((original, index) => {
    const copy = copies[index];
    const style = getComputedStyle(original);
    // Parse the frozen declarations together, not one CSS mutation per property.
    const declarations = APPEARANCE_PROPERTIES.map(property => {
      const value = style.getPropertyValue(property);
      return value ? `${property}:${value}!important;` : '';
    });
    copy.style.cssText += ';' + declarations.join('');
    if (freezePose && original !== source) {
      copy.style.setProperty('transform', style.transform, 'important');
      copy.style.setProperty('visibility', style.visibility, 'important');
    }
    copy.removeAttribute('id');
    if (copy instanceof HTMLAnchorElement) copy.removeAttribute('href');
    copy.removeAttribute('aria-live');
    copy.style.setProperty('animation', 'none', 'important');
    copy.style.setProperty('transition', 'none', 'important');
  });
}

export function useTextMaterials(ref) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    let targets = [];
    let renderer;
    let layer;
    let glassLayer;
    let token = -1;
    let failedToken = -1;
    let scanFrame = 0;
    let disposed = false;
    let transition = null;
    let localFrame = 0;
    let localScope = null;
    let localRequest = 0;
    let localPhase = null;
    let localChange = null;
    let loading = false;
    let mistProgress = 0;
    let inPlaceMask;
    const pendingChanges = new Map();
    const ghosts = new Map();
    const outgoingGlass = new Map();
    const savedMasks = new Map();
    const liveArtwork = new Map();
    const maskOwner = Symbol('theme-content');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    const scan = () => {
      scanFrame = 0;
      targets = [...findTextTargets(root), ...root.querySelectorAll('[data-contour-visual]')];
      targets.forEach(node => {
        // Opt-in artwork shares the dissolve clock without becoming ink-styled text.
        if (node.hasAttribute('data-contour-visual')) return;
        if (!node.classList.contains('material-text')) node.classList.add('material-text');
        const material = node.matches(TEXT_DISPLAY_SELECTOR) ? 'display-ink' : 'ink';
        if (node.dataset.textMaterial !== material) node.dataset.textMaterial = material;
      });
      if (transition?.active && renderer && (layer || (localPhase && !localChange?.inPlace && !localChange?.crossfade))) applyLiveMask();
    };
    const scheduleScan = () => { if (!disposed && !scanFrame) scanFrame = requestAnimationFrame(scan); };
    scan();
    const observer = new MutationObserver(records => {
      if (localPhase && !localChange?.inPlace) scan();
      else if (records.some(record => record.type !== 'attributes' || record.target.matches('.archive-scene, .lore-parchment, .spatial-lore-guide, .contour-content'))) scheduleScan();
      runNextChange();
    });
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'aria-hidden', 'data-chapter-copy-phase'] });
    const appearanceObserver = new MutationObserver(scheduleScan);
    appearanceObserver.observe(root, { attributes: true, attributeFilter: ['class'] });

    const clearInPlaceMask = () => {
      if (!inPlaceMask) return;
      const { node, mask } = inPlaceMask;
      releaseTextMask(node, maskOwner);
      renderer?.releaseMask(mask);
      inPlaceMask = undefined;
    };
    const restore = () => {
      clearInPlaceMask();
      finishTracerContourTransition(root, maskOwner);
      layer?.remove(); layer = null;
      glassLayer?.remove(); glassLayer = null;
      outgoingGlass.clear();
      savedMasks.forEach((_, node) => releaseTextMask(node, maskOwner));
      savedMasks.clear();
      mistProgress = 0;
      for (const [node, { masks }] of liveArtwork) {
        for (const [layer, mask] of masks) {
          releaseTextMask(layer, maskOwner);
          renderer?.releaseMask(mask);
          delete layer.dataset.liveContourRole;
          layer.removeAttribute('data-contour-clear');
        }
        delete node.dataset.liveContourActive;
      }
      liveArtwork.clear();
      ghosts.clear();
      delete root.dataset.textDissolving;
      delete root.dataset.textContentPhase;
    };
    // Local changes keep the old DOM until the dissolve completes. Keep the
    // moving glass, copy and controls together instead of freezing them.
    const liveDeparture = node => localPhase === 'exiting' && node.closest('.chronicle-carousel');
    const surfaceKey = (node, rect) => [node.className, rect.left, rect.top, rect.width, rect.height].join(':');
    // Freeze stable text in small slices while the destination is decoding.
    // Geometry, animated poses and hover state are always sampled at handoff.
    let copyFrame = 0;
    let copies = new WeakMap();
    const resetCopies = () => {
      cancelAnimationFrame(copyFrame);
      copies = new WeakMap();
    };
    const copyText = node => {
      const copy = node.cloneNode(true);
      freezeAppearance(node, copy);
      return copy;
    };
    const fingerprint = node => {
      if (node.matches(':hover, :focus-within, [data-contour-freeze-pose], [data-contour-visual]')) return null;
      const style = getComputedStyle(node);
      return [node.outerHTML, style.color, style.webkitTextFillColor, style.fontSize, style.opacity].join('|');
    };
    const unregisterCopies = registerContourPaintingPreparer(({ layerSource, fromTheme, toTheme }) => {
      if (!layerSource || !fromTheme || fromTheme === toTheme || reduced.matches || localPhase) return;
      resetCopies();
      const candidates = targets;
      let i = 0;
      const prepare = () => {
        if (disposed || transition?.active || localPhase) return;
        const end = performance.now() + 3;
        while (i < candidates.length) {
          const node = candidates[i++];
          if (!node.isConnected || node.closest('.archive-scene[aria-hidden="true"]')) continue;
          const key = fingerprint(node);
          if (key && visible(node, root)) copies.set(node, { key, clone: copyText(node) });
          if (performance.now() >= end) break;
        }
        if (i < candidates.length) copyFrame = requestAnimationFrame(prepare);
      };
      copyFrame = requestAnimationFrame(prepare);
    });
    const snapshot = () => {
      const live = [];
      layer = document.createElement('div');
      layer.className = 'text-contour-ghosts';
      layer.setAttribute('aria-hidden', 'true');
      layer.inert = true;
      for (const node of targets) {
        if (node.closest('[data-chapter-text-mask]')) continue;
        if (!withinScope(node, localScope)) continue;
        if (liveDeparture(node)) continue;
        if (transition.kind === 'chapter' && node.closest('.chapter-rail')) continue;
        const bounds = visibleBounds(node, root, contourOverhang(node));
        if (!bounds) continue;
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        const { width, height } = layoutBox(node);
        if (transition.kind === 'theme' && rect.right > 0 && rect.bottom > 0 && rect.left < innerWidth && rect.top < innerHeight) {
          live.push({ node, rect, width, height });
        }
        const cached = transition.kind === 'theme' && copies.get(node);
        const clone = cached && cached.key === fingerprint(node) ? cached.clone : copyText(node);
        // A mask on the ghost layer would cut the glass off from the
        // backdrop it blurs. Mask the frozen surface itself during a theme swap.
        if (node.dataset.contourVisual === 'glass') {
          glassLayer ??= layer.cloneNode(false);
          Object.assign(clone.style, {
            position: 'absolute', inset: `${rect.top}px auto auto ${rect.left}px`,
            width: `${rect.width}px`, height: `${rect.height}px`, transform: 'none', zIndex: 'auto',
          });
          clone.style.maskImage = renderer.mask(rect, 'outgoing');
          glassLayer.append(clone);
          if (localChange?.crossfade) outgoingGlass.set(surfaceKey(node, rect), clone);
          continue;
        }
        const wrapper = document.createElement('div');
        wrapper.style.cssText = `position:absolute;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;`;
        // The clipped wrapper forms a stacking context. Keep frozen mist and
        // glass behind the outgoing letters, just as in the live chapter.
        if (node.dataset.contourVisual === 'backing') wrapper.style.zIndex = '-1';
        wrapper.style.clipPath = `inset(${bounds.top - rect.top}px ${rect.right - bounds.right}px ${rect.bottom - bounds.bottom}px ${bounds.left - rect.left}px)`;
        const overrides = { position: 'absolute', inset: '0 auto auto 0', margin: '0', 'box-sizing': 'border-box', width: `${width + .02}px`, height: `${height}px`, 'min-width': '0', 'min-height': '0', 'max-width': 'none', 'max-height': 'none', scale: 'none', translate: 'none', rotate: 'none', transform: `scale(${rect.width / width},${rect.height / height})`, 'transform-origin': '0 0', 'mask-image': 'none' };
        for (const [key, value] of Object.entries(overrides)) clone.style.setProperty(key, value, 'important');
        wrapper.append(clone); layer.append(wrapper);
        ghosts.set(node, { wrapper, clone, rect });
      }
      if (transition.kind === 'theme') {
        resetCopies();
        beginTracerContourTransition(root, maskOwner, 'crossfade');
      }
      if (glassLayer) document.body.append(glassLayer);
      document.body.append(layer);
      layer.style.maskImage = renderer.mask({ left: 0, top: 0, width: innerWidth, height: innerHeight }, 'outgoing');
      return live;
    };
    const configure = state => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const projection = readSceneImageProjection(root.querySelector(SCENE_IMAGES[state.sceneIndex]), getSceneCoverProjection(width, height), width);
      renderer.configure(state.geometryImage, projection, getTracerSceneField(state.fromTheme, state.sceneIndex), width, height, state.kind === 'theme');
    };
    const measureLiveArtwork = state => {
      const artwork = [];
      for (const node of root.querySelectorAll('[data-live-contour-art]')) {
        if (!node.getClientRects().length || !visible(node, root)) continue;
        const layers = [...node.children];
        const outgoing = layers.find(layer => layer.dataset.liveContourAppearance === state.fromTheme);
        const incoming = layers.find(layer => layer.dataset.liveContourAppearance === state.toTheme);
        if (![outgoing, incoming].every(layer => layer?.querySelector('img')?.naturalWidth)) continue;
        const rect = node.getBoundingClientRect();
        const { width, height } = layoutBox(outgoing);
        if (!width || !height || !rect.width || !rect.height) continue;
        artwork.push({ node, outgoing, incoming, rect, width, height });
      }
      return artwork;
    };
    const handoffLiveArtwork = artwork => {
      for (const { node, outgoing, incoming, rect, width, height } of artwork) {
        const masks = [];
        for (const [layer, role] of [[outgoing, 'outgoing'], [incoming, 'incoming']]) {
          const mask = renderer.mask(rect, role, rect.width / width, rect.height / height, 'live-art', true,
            layer.classList.contains('satellite-globe-skin') ? Math.ceil(width * .14) : 4);
          claimTextMask(layer, maskOwner, mask);
          masks.push([layer, mask]);
          layer.dataset.liveContourRole = role;
        }
        liveArtwork.set(node, { masks, width, height, follows: node.hasAttribute('data-live-contour-follow') });
        node.dataset.liveContourActive = 'true';
      }
    };
    function applyLiveMask(snapshotMeasurements) {
      // The theme swap uses the exact same boxes on both sides. Local
      // content swaps can change layout and must measure their new nodes.
      const measurements = snapshotMeasurements ?? targets.filter(node => !savedMasks.has(node) && !node.closest('[data-chapter-text-mask]') && visible(node, root)
        && withinScope(node, localScope)
        && !(transition.kind === 'chapter' && node.closest('.chapter-rail')))
        .map(node => ({ node, rect: node.getBoundingClientRect(), ...layoutBox(node) }));
      for (const { node, rect, width, height } of measurements) {
        if (!rect.width || !rect.height) continue;
        // Keep one uninterrupted backdrop blur where the pane hasn't moved.
        // Different locations or sizes still get complementary contour masks.
        if (localChange?.crossfade && node.dataset.contourVisual === 'glass') {
          const previous = outgoingGlass.get(surfaceKey(node, rect));
          if (previous) {
            previous.remove();
            savedMasks.set(node, null);
            continue;
          }
        }
        const follows = node.hasAttribute('data-contour-follow');
        const moves = follows || node.hasAttribute('data-home-scene-anchor');
        const sx = rect.width / (width || rect.width);
        const sy = rect.height / (height || rect.height);
        node.closest('.contour-focus')?.setAttribute('data-contour-revealed', 'true');
        const outgoing = liveDeparture(node);
        const mask = localPhase === 'exiting' && !outgoing ? 'linear-gradient(transparent, transparent)'
          : renderer.mask(rect, outgoing ? 'outgoing' : 'incoming', sx, sy, 'default', follows, Math.max(4, contourOverhang(node)));
        savedMasks.set(node, moves ? { mask, width, height, follows } : null);
        claimTextMask(node, maskOwner, mask);
      }
    }
    const paint = (state, firstFrame = false) => {
      const themeChange = state.kind === 'theme';
      if (themeChange) {
        // Do not uncover live text with old adaptive colors. Both faces share
        // the small initial hold, then ramp into the same theme clock.
        const ready = root.dataset.mistThemeReady === state.toTheme || state.progress > .58;
        const target = ready ? state.progress : Math.min(.13, state.progress);
        mistProgress = Math.min(target, mistProgress + .065);
        if (state.progress >= .97) mistProgress = state.progress;
      }
      const progress = themeChange ? mistProgress : state.progress;
      renderer.draw(progress, 'default', themeChange ? Math.pow(progress, 1.13) : progress);
      // Moving text and live artwork share the same layout snapshot.
      const moving = [];
      for (const [node, tracked] of savedMasks) {
        if (!firstFrame && tracked && node.isConnected) moving.push({ node, tracked, rect: node.getBoundingClientRect() });
      }
      const artwork = [];
      for (const [node, skin] of liveArtwork) {
        if (!firstFrame && skin.follows) artwork.push({ ...skin, rect: node.getBoundingClientRect() });
      }
      for (const { node, tracked, rect } of moving) {
        if (tracked.follows) renderer.followMask(tracked.mask, rect, tracked.width, tracked.height);
        const ghost = ghosts.get(node);
        if (ghost) setCachedInlineStyle(ghost.wrapper, 'translate', `${rect.left - ghost.rect.left}px ${rect.top - ghost.rect.top}px`);
      }
      for (const { masks, rect, width, height } of artwork) {
        for (const [, mask] of masks) renderer.followMask(mask, rect, width, height);
      }
      if (liveArtwork.size) {
        renderer.draw(state.progress, 'live-art');
        for (const { masks } of liveArtwork.values()) {
          for (const [skin, mask] of masks) skin.toggleAttribute('data-contour-clear', renderer.isClear(mask));
        }
      }
      root.dataset.textDissolving = state.kind;
    };
    const unsubscribe = subscribeThemeContourTransition(state => {
      if ((localPhase || loading) && !state.active) return;
      if (state.active && (localPhase || loading)) {
        if (localChange && !localChange.updated && !pendingChanges.has(localChange.key)) {
          // Resume the interrupted project before its queued detail/page requests.
          const pending = [...pendingChanges];
          pendingChanges.clear(); pendingChanges.set(localChange.key, localChange);
          pending.forEach(([key, change]) => pendingChanges.set(key, change));
        } else localChange?.complete?.();
        localChange = null; localPhase = null; loading = false;
        cancelAnimationFrame(localFrame); localScope = null; localRequest++;
        restore();
        delete root.dataset.textContentPhase;
      }
      transition = state;
      if (!state.active || reduced.matches || !state.geometryImage || state.fromTheme === 'boot') { restore(); queueMicrotask(runNextChange); return; }
      if (state.kind === 'chapter') {
        if (token !== state.token) {
          restore(); token = state.token;
          beginTracerContourTransition(root, maskOwner, 'hold');
        }
        return;
      }
      if (failedToken === state.token) return;
      try {
        if (token !== state.token) {
          restore(); token = state.token; scan();
          renderer ??= createTextContourRenderer();
          configure(state);
          const artwork = measureLiveArtwork(state);
          const measurements = snapshot();
          applyLiveMask(measurements);
          handoffLiveArtwork(artwork);
          maskTracerContourTransition(root, maskOwner, renderer);
          paint(state, true);
        } else paint(state);
      } catch {
        // WebGL/readback failure must never leave invisible or unusable text.
        failedToken = state.token;
        restore(); renderer?.dispose(); renderer = null;
      }
    });
    const runInPlace = (change, request, complete) => {
      const node = change.selector;
      let progress = node.hasChildNodes() ? 1 : 0;
      let last = performance.now();
      const bind = () => {
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const { width, height } = layoutBox(node);
        // The mist extends past the text box and should dissolve with the copy.
        const mask = renderer.mask(rect, 'incoming', rect.width / (width || rect.width), rect.height / (height || rect.height), 'default', false, 90);
        inPlaceMask = { node, mask };
        claimTextMask(node, maskOwner, mask);
      };
      const phase = value => {
        if (localPhase === value) return;
        localPhase = value;
        root.dataset.textContentPhase = value;
      };
      const commit = () => {
        renderer.draw(0);
        clearInPlaceMask();
        flushSync(change.update);
        change.updated = true;
        root.dispatchEvent(new Event('contour-reading-refresh'));
        if (!node.hasChildNodes()) return false;
        bind();
        phase('entering');
        return true;
      };
      if (progress) {
        renderer.draw(progress);
        bind();
        phase('exiting');
      } else if (!commit()) { complete(); return; }
      const tick = now => {
        if (disposed || request !== localRequest) return;
        const delta = Math.max(0, Math.min(64, now - last));
        last = now;
        // Retarget the same field in either direction; never finish revealing
        // a reading the visitor has already moved away from.
        const changing = change.shouldUpdate();
        phase(changing ? 'exiting' : 'entering');
        progress = Math.max(0, Math.min(1, progress + delta * (changing ? -1 / 420 : 1 / TEXT_CONTENT_ENTRY_MS)));
        if (changing && progress === 0) {
          if (!commit()) { complete(); return; }
        } else if (!changing && progress === 1) { complete(); return; }
        renderer.draw(progress);
        localFrame = requestAnimationFrame(tick);
      };
      localFrame = requestAnimationFrame(tick);
    };
    async function runNextChange() {
      if (disposed || loading || transition?.active || !pendingChanges.size || root.dataset.chapterCopyPhase !== 'idle') return;
      const change = pendingChanges.values().next().value;
      pendingChanges.delete(change.key);
      // Recheck at execution time: earlier requests may already have selected this content.
      if (!change.shouldUpdate()) { change.complete?.(); queueMicrotask(runNextChange); return; }
      localChange = change;
      if (reduced.matches) { change.update(); change.complete?.(); localChange = null; queueMicrotask(runNextChange); return; }
      loading = true;
      const request = ++localRequest;
      const theme = [...root.classList].find(name => name.startsWith('theme-'))?.slice(6) || 'default';
      const sceneIndex = SCENE_BY_CHAPTER[root.dataset.chapter] ?? 0;
      const complete = () => {
        restore(); localScope = null; localPhase = null; localChange = null; loading = false;
        transition = null;
        change.complete?.();
        queueMicrotask(runNextChange);
      };
      try {
        const resource = await loadCinematicGeometryField(getCinematicGeometryAsset(theme, sceneIndex, 0));
        if (disposed || request !== localRequest) return;
        if (!change.shouldUpdate()) { complete(); return; }
        if (reduced.matches) { change.update(); change.updated = true; complete(); return; }
        loading = false;
        transition = { active: true, kind: 'content', fromTheme: theme, sceneIndex, geometryImage: resource.image, progress: 0 };
        localScope = change.selector;
        if (change.inPlace) {
          restore(); renderer ??= createTextContourRenderer();
          configure(transition);
          runInPlace(change, request, complete);
          return;
        }
        localPhase = change.crossfade ? 'entering' : 'exiting';
        restore(); scan(); renderer ??= createTextContourRenderer();
        configure(transition); snapshot();
        if (change.crossfade) {
          // Both faces share one field: uncover the new letters as the
          // outgoing snapshot clears, without an empty frame between them.
          flushSync(change.update);
          change.updated = true;
          scan();
        }
        applyLiveMask(); paint(transition);
        root.dataset.textContentPhase = localPhase;
        let start = performance.now();
        const tick = now => {
          if (disposed || request !== localRequest) return;
          const duration = change.crossfade ? 760 : localPhase === 'exiting' ? 420 : TEXT_CONTENT_ENTRY_MS;
          transition.progress = Math.max(0, Math.min(1, (now - start) / duration));
          paint(transition);
          if (transition.progress >= 1 && localPhase === 'exiting') {
            // Commit only after the old face is gone; mask the new DOM before paint.
            layer?.remove(); layer = null; ghosts.clear();
            savedMasks.forEach((_, node) => releaseTextMask(node, maskOwner)); savedMasks.clear();
            flushSync(change.update); change.updated = true;
            root.dispatchEvent(new Event('contour-reading-refresh'));
            localPhase = 'entering'; transition.progress = 0;
            renderer.draw(0); scan(); applyLiveMask();
            root.dataset.textContentPhase = 'entering';
            start = now + 60;
          } else if (transition.progress >= 1) {
            delete root.dataset.textContentPhase; complete(); return;
          }
          localFrame = requestAnimationFrame(tick);
        };
        localFrame = requestAnimationFrame(tick);
      } catch {
        if (request !== localRequest) return;
        if (!change.updated) change.update();
        delete root.dataset.textContentPhase; complete();
      }
    }
    const changeContent = event => {
      if (reduced.matches) return;
      event.preventDefault();
      pendingChanges.get(event.detail.key)?.complete?.();
      pendingChanges.set(event.detail.key, event.detail);
      runNextChange();
    };
    window.addEventListener('text-contour-change', changeContent);
    const warmup = window.setTimeout(() => {
      try { if (!disposed && !reduced.matches) renderer ??= createTextContourRenderer(); } catch { /* The live DOM is the fallback. */ }
    }, 100);
    const resize = () => {
      resetCopies();
      if (transition?.active && (layer || localPhase)) {
        failedToken = transition.token;
        localRequest++; cancelAnimationFrame(localFrame); localScope = null;
        if (transition.kind === 'content') {
          if (localChange && !localChange.updated) localChange.update();
          localChange?.complete?.(); localChange = null; localPhase = null;
          transition.active = false;
          delete root.dataset.textContentPhase;
        }
        restore();
        queueMicrotask(runNextChange);
      }
    };
    const preference = () => { if (reduced.matches) { resize(); restore(); } };
    window.addEventListener('resize', resize);
    reduced.addEventListener('change', preference);
    return () => {
      unregisterCopies(); resetCopies();
      disposed = true; observer.disconnect(); appearanceObserver.disconnect(); unsubscribe(); cancelAnimationFrame(scanFrame);
      localRequest++; cancelAnimationFrame(localFrame); clearTimeout(warmup);
      localChange?.complete?.(); pendingChanges.forEach(change => change.complete?.()); pendingChanges.clear();
      window.removeEventListener('text-contour-change', changeContent);
      window.removeEventListener('resize', resize); reduced.removeEventListener('change', preference);
      restore(); renderer?.dispose();
      targets.forEach(node => { node.classList.remove('material-text'); delete node.dataset.textMaterial; });
    };
  }, [ref]);
}
