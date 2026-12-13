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

const CONTROLS = 'button,a,input,select,textarea,[role="dialog"],.archive-header,.chapter-rail,.spatial-hud,.spatial-lore-guide,.scenic-text';
const sceneSurface = target => target instanceof Element && (!target.closest(CONTROLS) || target.closest('.gate-seal-control'));
const touchCueMs = 2650;

export function useHomeSoundscape(ref, portrait) {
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
      engineRef.current.enable().then(open => {
        if (open && intent.current) setState('enabled');
        else if (open) engineRef.current?.disable();
        else { intent.current = false; setState('unavailable'); }
      }).catch(() => { intent.current = false; setState('unavailable'); });
    } catch { intent.current = false; setState('unavailable'); }
  }, []);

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
    const unsubMotion = subscribeSpatialMotion(wake);
    const unsubTheme = subscribeThemeContourTransition(wake);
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
