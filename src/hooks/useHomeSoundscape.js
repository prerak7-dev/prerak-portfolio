import { useCallback, useEffect, useRef, useState } from 'react';
import { locateHomeSound, sealSoundProfile } from '../data/homeSoundscape.js';
import { getSceneAspectRatio, getSceneCoverProjection } from '../data/cinematicViewport.js';
import { getGateSealPose, subscribeGateSealTurn } from '../state/gateSealTurnStore.js';
import { getSpatialMotion, subscribeSpatialMotion } from '../state/spatialMotionStore.js';
import { getThemeContourTransition, subscribeThemeContourTransition } from '../state/themeContourTransitionStore.js';
import { readSceneImageProjection } from '../utils/cinematicGeometryRenderer.js';
import { createHomeAudioMix } from '../utils/homeAudioMix.js';
import { isScenicTap } from '../utils/scenicDiscoveries.js';
import { GATE_WALLPAPER_DEPTH } from '../utils/wallpaperMotion.js';
import { caseStudySurface, onCaseStudySurface } from '../data/caseStudyArt.js';
import { caseStudyLens } from '../state/caseStudyLens.js';
import { isLightAppearance } from '../data/themeAppearance.js';
import { educationMoon } from '../utils/chronicleLayout.js';
import { CHAPTER_SCENE_INDICES } from '../data/chapters.js';
import { PIGMENT_SCENE_SELECTORS } from '../data/livingPigmentArt.js';
import { paintedHarmony } from '../data/chapterSoundscape.js';

const CONTROLS = 'button,a,input,select,textarea,[role="dialog"],.archive-header,.chapter-rail,.spatial-hud,.spatial-lore-guide,.scenic-text';
const sceneSurface = target => target instanceof Element && (!target.closest(CONTROLS) || target.closest('.gate-seal-control'));
const touchCueMs = 2650;

// Cores owns its own selection choreography. Elsewhere an interactive
// landmark takes precedence over the painting behind it.
export function useChapterSound(ref, chapter, theme, portrait, play) {
  useEffect(() => {
    const scene = CHAPTER_SCENE_INDICES[chapter];
    if (scene == null || scene < 2) return;
    const root = ref.current;
    const image = root.querySelector(PIGMENT_SCENE_SELECTORS[scene]);
    let projection, release, active, press;
    const invalidate = () => { projection = null; };
    const cue = (name, x) => {
      if (active === name) return;
      clearTimeout(release);
      active = name;
      if (name) root.dataset.chapterCue = name;
      else delete root.dataset.chapterCue;
      play(name, name ? x / innerWidth - .5 : 0);
    };
    const quiet = () => cue(null);
    const sample = event => {
      if (document.hidden || getThemeContourTransition().active) return quiet();
      const button = event.target.closest('[data-harmony]');
      if (button) {
        if (active !== button.dataset.harmony) {
          const rect = button.getBoundingClientRect();
          cue(button.dataset.harmony, rect.left + rect.width / 2);
        }
        return;
      }
      if (!sceneSurface(event.target)
        || event.target.closest('.chronicle-reading, .case-engraving')) return quiet();
      const { clientX: x, clientY: y } = event;
      projection ??= readSceneImageProjection(image,
        getSceneCoverProjection(innerWidth, innerHeight, getSceneAspectRatio(portrait)), innerWidth);
      if (scene === 2) {
        const surface = caseStudyLens.getSurface() ?? caseStudySurface(innerWidth, innerHeight, projection,
          portrait, isLightAppearance(theme), caseStudyLens.sample(performance.now()));
        if (onCaseStudySurface(surface, x, y)) return cue('belief', Math.min(surface.x, innerWidth));
        return quiet();
      }
      if (scene === 3) {
        const moon = educationMoon(innerWidth, innerHeight, theme, portrait, projection);
        if (Math.hypot(x - moon.x, y - moon.y) < moon.radius) return cue('gratitude', moon.x);
      }
      const painted = paintedHarmony(scene, portrait,
        (x - projection.left) / projection.width, (y - projection.top) / projection.height);
      return cue(scene === 3 && painted === 'knowledge' ? 'vault' : painted, x);
    };
    const move = event => { if (event.pointerType !== 'touch') sample(event); };
    const down = event => {
      if (event.pointerType === 'touch' && event.isPrimary) {
        press = { id: event.pointerId, at: performance.now(), x: event.clientX, y: event.clientY };
      }
    };
    const tap = event => {
      if (event.pointerId !== press?.id) return;
      const start = press;
      press = null;
      if (!isScenicTap(start, { x: event.clientX, y: event.clientY }, performance.now() - start.at)) return quiet();
      sample(event);
      clearTimeout(release);
      release = setTimeout(quiet, touchCueMs);
    };
    const focus = event => { if (event.target.matches('[data-harmony]:focus-visible')) sample(event); };
    const leave = event => { if (event.pointerType !== 'touch') quiet(); };
    const cancel = () => { press = null; quiet(); };
    const stopWatching = subscribeThemeContourTransition(state => {
      if (state.active && (press || active)) cancel();
    });
    const listeners = { pointerdown: down, pointermove: move, pointerleave: leave, pointercancel: cancel,
      pointerup: tap, focusin: focus, focusout: quiet };
    for (const [type, fn] of Object.entries(listeners)) root.addEventListener(type, fn, { passive: true });
    window.addEventListener('resize', invalidate);
    window.addEventListener('blur', quiet);
    image?.addEventListener('load', invalidate);
    return () => {
      for (const [type, fn] of Object.entries(listeners)) root.removeEventListener(type, fn);
      window.removeEventListener('resize', invalidate);
      window.removeEventListener('blur', quiet);
      stopWatching();
      delete root.dataset.chapterCue;
      image?.removeEventListener('load', invalidate);
      clearTimeout(release);
      play(null, 0, true);
    };
  }, [ref, chapter, theme, portrait, play]);
}

export function useHomeSoundscape(ref, portrait, chapter) {
  const [state, setState] = useState('muted');
  const engineRef = useRef(null), intent = useRef(false);
  const enabled = state === 'enabled';
  const toggle = useCallback(() => {
    if (intent.current) {
      intent.current = false;
      engineRef.current?.disable();
      setState('muted');
      return;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) { setState('unavailable'); return; }
    intent.current = true;
    try {
      engineRef.current ??= createHomeAudioMix(Context, import.meta.env.BASE_URL);
      engineRef.current.enable(chapter).then(open => {
        if (open && intent.current) setState('enabled');
        else if (open) engineRef.current?.disable();
        else { intent.current = false; setState('unavailable'); }
      }).catch(() => { intent.current = false; setState('unavailable'); });
    } catch { intent.current = false; setState('unavailable'); }
  }, [chapter]);

  useEffect(() => {
    if (enabled && chapter) engineRef.current.chapter(chapter);
  }, [enabled, chapter]);

  const playRipple = useCallback(point => {
    if (intent.current) engineRef.current?.ripple(Math.max(-.6, Math.min(.6, (point.x - .5) * 1.4)));
  }, []);
  const playCore = useCallback((name, pan, immediate) => {
    if (intent.current) engineRef.current?.core(name, pan, immediate);
  }, []);

  useEffect(() => () => { intent.current = false; engineRef.current?.dispose(); engineRef.current = null; }, []);
  useEffect(() => {
    if (!enabled || !ref.current) return undefined;
    const root = ref.current, engine = engineRef.current;
    let pointer = null, touch = null, press = null, previous = null;
    let frame = 0, readAt = -Infinity, focused = document.hasFocus();
    const home = () => !document.hidden && focused && root.dataset.chapter === 'intro'
      && root.dataset.homeIntroStage === 'complete' && getSpatialMotion().scenePosition < .075
      && !getThemeContourTransition().active;
    const quiet = () => {
      pointer = null; touch = null; press = null; previous = null;
      engine.atmosphere(null);
      delete root.dataset.scenicCue;
      delete root.dataset.scenicLevel;
    };
    const render = now => {
      frame = 0;
      if (touch?.until <= now) touch = null;
      const atHome = home();
      const sample = pointer ?? touch;
      const pose = getGateSealPose(now);
      if (atHome && now - readAt >= 33) {
        let cue = null;
        if (sample) {
          const fallback = getSceneCoverProjection(innerWidth, innerHeight, getSceneAspectRatio(portrait));
          const projection = readSceneImageProjection(root.querySelector('.gateway-sequence-preloads img'), fallback, innerWidth);
          const gate = root.querySelector('.gate-seal-entry')?.style;
          // Recover the same pixel displacement used by the live wallpaper.
          const offset = axis => (parseFloat(gate?.getPropertyValue(`--gate-wallpaper-${axis}`)) || 0) / GATE_WALLPAPER_DEPTH;
          cue = locateHomeSound(sample, projection, portrait, { x: offset('x'), y: offset('y') }, previous);
        }
        engine.atmosphere(cue);
        previous = cue?.kind ?? null;
        if (cue) {
          root.dataset.scenicCue = cue.kind;
          root.dataset.scenicLevel = cue.level.toFixed(2);
        } else {
          delete root.dataset.scenicCue;
          delete root.dataset.scenicLevel;
        }
        readAt = now;
      } else if (!atHome && previous) quiet();
      const grinding = atHome && pose.dissolving && pose.moving;
      engine.seal(grinding ? sealSoundProfile(pose) : null);
      if (atHome && (sample || grinding || previous)) wake();
    };
    const wake = () => { if (!frame && !document.hidden) frame = requestAnimationFrame(render); };
    const move = event => {
      if (event.pointerType === 'touch') return;
      pointer = sceneSurface(event.target) ? { x: event.clientX, y: event.clientY } : null;
      if (!pointer) { touch = null; engine.atmosphere(null); }
      wake();
    };
    const down = event => {
      if (event.pointerType === 'touch' && event.isPrimary && home() && sceneSurface(event.target)) {
        press = { x: event.clientX, y: event.clientY, at: performance.now(), id: event.pointerId };
      }
    };
    const up = event => {
      if (!press || event.pointerId !== press.id) return;
      const now = performance.now();
      const point = { x: event.clientX, y: event.clientY };
      if (home() && isScenicTap(press, point, now - press.at)) { pointer = null; touch = { ...point, until: now + touchCueMs }; wake(); }
      press = null;
    };
    const cancel = () => { quiet(); wake(); };
    // A touch pointer leaves automatically after a tap, even though its cue
    // should ring out. Scroll cancellation still stops the touch preview.
    const leave = event => { if (event.pointerType !== 'touch') cancel(); };
    const blur = () => { focused = false; engine.visibility(false); cancel(); };
    const focus = () => { focused = true; engine.visibility(!document.hidden); wake(); };
    const visibility = () => {
      engine.visibility(focused && !document.hidden);
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; quiet(); engine.seal(null); }
      else wake();
    };
    // The rail is shared by every chapter. Pointer traversal and keyboard
    // focus both contribute to the score, without changing tab selection.
    const tabs = [...root.querySelectorAll('.chapter-rail [role="tab"]')];
    const enterTab = event => {
      if (event.pointerType === 'touch' || getThemeContourTransition().active) return;
      const tab = event.currentTarget;
      if (event.type === 'focus' && !tab.matches(':focus-visible')) return;
      const rect = tab.getBoundingClientRect();
      engine.rail(tab.getAttribute('aria-label'), (rect.left + rect.width / 2) / innerWidth - .5);
    };
    const leaveTab = () => engine.rail(null);
    const tabEvents = { pointerenter: enterTab, pointerleave: leaveTab, focus: enterTab, blur: leaveTab };
    for (const tab of tabs) {
      for (const [type, fn] of Object.entries(tabEvents)) tab.addEventListener(type, fn);
    }
    const unsubMotion = subscribeSpatialMotion(wake);
    const unsubTheme = subscribeThemeContourTransition(transition => {
      if (transition.active && !transition.linearProgress) leaveTab();
      wake();
    });
    const unsubSeal = subscribeGateSealTurn(wake);
    root.addEventListener('pointermove', move, { passive: true });
    root.addEventListener('pointerdown', down, { passive: true });
    root.addEventListener('pointerup', up, { passive: true });
    root.addEventListener('pointercancel', cancel);
    root.addEventListener('pointerleave', leave);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', visibility);
    visibility();
    return () => {
      unsubMotion(); unsubTheme(); unsubSeal();
      for (const tab of tabs) {
        for (const [type, fn] of Object.entries(tabEvents)) tab.removeEventListener(type, fn);
      }
      leaveTab();
      cancelAnimationFrame(frame); quiet(); engine.seal(null);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', cancel);
      root.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [enabled, portrait, ref]);

  return { state, toggle, playRipple, playCore };
}
