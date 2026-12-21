import { HOME_COMPACT_QUERY, NAV_COMPACT_QUERY, NAV_LANDSCAPE_QUERY } from '../utils/homeCompositionLayout.js';
import { PORTRAIT_ARTWORK_QUERY } from '../data/cinematicViewport.js';
import americanTextUrl from '../fonts/AmericanText.ttf?url';
import eutemiaUrl from '../fonts/Eutemia.ttf?url';
import { gateSealStyles } from './gateSealStyles.js';

export const homeCompositionStyles = `
  /* Keep the moving rail's coordinates local to each button. */
  @property --chapter-compact-flight-y { syntax: "<length>"; inherits: false; initial-value: 0px; }
  @property --case-rail-curve { syntax: "<length>"; inherits: false; initial-value: 0px; }
  @property --case-rail-shift { syntax: "<length>"; inherits: false; initial-value: 0px; }
  @property --chapter-tab-x { syntax: "<length>"; inherits: false; initial-value: 0px; }
  @property --chapter-tab-y { syntax: "<length>"; inherits: false; initial-value: 0px; }
  @property --chapter-drift-x { syntax: "<length>"; inherits: false; initial-value: 0px; }
  @property --chapter-drift-y { syntax: "<length>"; inherits: false; initial-value: 0px; }
  @font-face {
    font-family: 'American Text'; src: url('${americanTextUrl}') format('truetype');
    font-style: normal; font-weight: 400; font-display: swap;
  }
  @font-face {
    font-family: 'Eutemia'; src: url('${eutemiaUrl}') format('truetype');
    font-style: normal; font-weight: 400; font-display: swap;
  }
  @font-face {
    font-family: 'Syne'; src: url('${import.meta.env.BASE_URL}fonts/Syne.ttf') format('truetype');
    font-style: normal; font-weight: 400 800; font-display: swap;
  }
  @font-face {
    font-family: 'Manrope'; src: url('${import.meta.env.BASE_URL}fonts/Manrope.ttf') format('truetype');
    font-style: normal; font-weight: 200 800; font-display: swap;
  }
  .gateway-static-plate .gateway-living-layer {
    animation: none; will-change: auto; translate: none;
  }
  .gateway-living-layer > .gate-seal-painted-face {
    position: absolute; height: auto; aspect-ratio: 1; object-fit: contain;
    translate: -50% -50%; transform: none; transform-origin: center;
    pointer-events: none; filter: none; opacity: 1; z-index: 2;
  }
  .ink-fireworks-field {
    position: absolute; inset: 0; z-index: 6; width: 100%; height: 100%;
    pointer-events: none; contain: strict; visibility: hidden;
  }
  .archive-viewport .archive-header { height: 84px; z-index: 40; pointer-events: none; }
  .archive-header :is(button, a) { pointer-events: auto; }
  .archive-viewport .archive-identity { max-width: calc(50% - 154px); padding: 0; }
  .archive-viewport .archive-identity .profile-avatar { flex: none; width: 84px; height: 84px; }
  .archive-viewport .archive-identity > span { min-width: 0; }
  .archive-viewport .archive-identity strong { font-size: 39.74px; line-height: 1; white-space: normal; }
  .archive-app .archive-viewport.experience-visible > .chapter-rail { animation: none; transition: none; }
  .archive-app .archive-viewport .chapter-rail[data-entry-phase="waiting"] {
    opacity: 0 !important; visibility: hidden !important; pointer-events: none;
  }
  .archive-app .chapter-rail[data-entry-phase="entering"][data-layout="compact"] .chapter-rail-list {
    overflow: visible !important; clip-path: inset(-18px -8px);
  }
  .archive-viewport .chapter-rail .chapter-rail-list { scroll-snap-type: none !important; scroll-behavior: auto !important; }
  .archive-app .archive-viewport .chapter-rail .chapter-rail-list button strong { scale: 1 !important; }
  .archive-app .archive-viewport .chapter-rail .chapter-celestial-marker,
  .archive-app .archive-viewport .chapter-rail .chapter-celestial-marker * {
    filter: none !important; box-shadow: none !important; text-shadow: none !important;
    background: none !important; border: 0 !important;
  }
  .archive-app .archive-viewport .chapter-rail .chapter-celestial-marker::before,
  .archive-app .archive-viewport .chapter-rail .chapter-celestial-marker::after {
    content: none !important; display: none !important;
  }
  .rail-sun, .contact-sun {
    display: block; position: absolute; inset: 6%; pointer-events: none;
    transition: scale .45s cubic-bezier(.2,.7,.32,1);
  }
  .chapter-rail-list button:is(.active,:hover,:focus-visible) .rail-sun,
  .shore-star:is(:hover,:focus-visible) .contact-sun { scale: 1.1; }
  .archive-app .archive-viewport :is(.chapter-rail .rail-sun, .contact-sun) .satellite-globe-skin > img {
    inset: 3%; width: 94%; height: 94%; border-radius: 50%; object-fit: cover;
    animation: none !important; transform: none !important;
  }
  @media (prefers-reduced-motion: reduce) {
    .rail-sun, .contact-sun { transition: none; }
  }
  .archive-app .archive-viewport .chapter-rail button:focus-visible strong { outline: 1px solid currentColor; outline-offset: 4px; }
  .archive-app .archive-viewport .spatial-lore-guide,
  .archive-app .archive-viewport .spatial-lore-guide.is-collapsed {
    --lore-dock-right: max(24px, env(safe-area-inset-right));
    --lore-dock-bottom: max(3dvh, env(safe-area-inset-bottom));
    --lore-avatar-size: 78px;
    z-index: 85;
    --scene-display-font: var(--chapter-title-font);
    --scene-display-weight: 400;
    --scene-display-case: none;
    position: fixed; inset: 0 !important; width: 100%; height: 100%; min-height: 0;
    padding: 0; scale: 1; transform: none !important; translate: none; animation: none; pointer-events: none;
  }
  .archive-app .archive-viewport .spatial-lore-guide .lore-medallion {
    position: absolute; inset: auto var(--lore-dock-right) var(--lore-dock-bottom) auto;
    width: var(--lore-avatar-size); height: var(--lore-avatar-size); padding: 0;
    appearance: none; background: none; border: 0; box-shadow: none;
    transform: none; transition: none; pointer-events: auto; cursor: pointer;
  }
  .archive-app .archive-viewport .spatial-lore-guide .lore-toggle {
    position: absolute;
    inset: auto calc(var(--lore-dock-right) + (var(--lore-avatar-size) - 48px) / 2) calc(var(--lore-dock-bottom) + (var(--lore-avatar-size) - 48px) / 2) auto;
    width: 48px; height: 48px; padding: 0; transform: none; pointer-events: auto;
  }
  .archive-app .archive-viewport .lore-toggle[hidden] { display: none !important; }
  .archive-app .archive-viewport .spatial-lore-guide :is(.lore-medallion, .lore-toggle):focus-visible {
    outline: 1px solid var(--type-accent); outline-offset: 4px;
  }
  .archive-app .archive-viewport .lore-avatar-figure { animation: none; transition: none; }
  .archive-app .archive-viewport .spatial-lore-guide:is(.is-collapsed, .is-awaiting) .lore-medallion {
    visibility: hidden !important; pointer-events: none;
  }
  .archive-app .archive-viewport .lore-avatar-image { animation: none !important; transition: none !important; }
  .archive-app .archive-viewport .lore-toggle svg { width: 22px; height: 22px; stroke-width: 1.5; }
  .archive-app .archive-viewport .spatial-lore-guide .lore-parchment {
    --pane-right: calc(var(--lore-dock-right) + var(--lore-avatar-size) + 8px);
    position: absolute; inset: auto var(--pane-right) var(--lore-dock-bottom) auto;
    width: min(356px, calc(100% - var(--pane-right) - max(12px, env(safe-area-inset-left)))); height: auto;
    min-height: 0; max-height: calc(100dvh - var(--lore-dock-bottom) - 64px);
    display: block; padding: 0; margin: 0; overflow: hidden;
    transform: none; text-align: left; transform-origin: initial; pointer-events: auto;
  }
  .archive-app .archive-viewport .spatial-lore-guide:is(.is-collapsed,.is-awaiting) .lore-parchment { display: none; pointer-events: none; }
  .lore-leaf {
    --chronicle-paper: var(--type-halo);
    position: relative; isolation: isolate; flex: none;
    margin-top: auto; padding: 13px 16px 15px; color: var(--type-ink);
  }
  .lore-bearing {
    display: flex; align-items: center; justify-content: space-between; gap: 6px;
    margin-bottom: 7px; font: 400 19px/1.1 var(--chapter-title-font) !important;
  }
  .lore-bearing svg { width: 62px; height: 20px; flex: none; color: var(--type-accent); }
  .archive-app .archive-viewport .lore-leaf p {
    --type-ink-color: var(--type-ink) !important; --ink-wash-images: none !important;
  }
  @media (max-height: 700px), (max-width: 1280px) {
    .lore-leaf { padding: 9px 12px 10px; }
    .lore-bearing { margin-bottom: 4px; font-size: 17px !important; }
    .lore-bearing svg { width: 46px; }
  }
  .archive-app .archive-viewport .spatial-lore-guide .lore-parchment p {
    width: 100%; margin: 0; padding: 0; text-align: left; text-indent: 0;
    font-size: 16px; line-height: 1.25;
    overflow-wrap: anywhere; white-space: normal;
  }
  .archive-viewport .chapter-rail.is-orbit-rail .chapter-rail-list strong {
    width: max-content; max-width: 156px; padding: 10px 0; white-space: nowrap;
    pointer-events: auto; cursor: pointer;
  }
  .archive-viewport .chapter-rail.is-orbit-rail .chapter-celestial-marker { pointer-events: auto; cursor: pointer; }
  .archive-viewport .chapter-rail.is-orbit-rail .chapter-rail-list button { pointer-events: auto; }
  .archive-viewport .chapter-rail.is-orbit-rail.is-collapsed .chapter-rail-list :is(strong, .chapter-celestial-marker) { pointer-events: none; }
  @media (orientation: landscape), (min-width: 1101px) and (pointer: fine) {
  .archive-app .archive-viewport .chapter-rail[data-layout="contour"] {
    position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important;
    padding: 0; transform: none !important; pointer-events: none;
  }
  .archive-app .archive-viewport .chapter-rail[data-layout="contour"] .chapter-rail-list {
    position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important;
    display: block !important; overflow: visible !important; transform: none !important; pointer-events: none;
  }
  .archive-app .archive-viewport .chapter-rail.is-orbit-ready .chapter-rail-list button {
    position: absolute !important; inset: 0 auto auto 0 !important;
    width: var(--chapter-tab-width, 160px) !important;
    height: 44px !important; min-height: 44px !important;
    display: flex !important; align-items: center; justify-content: flex-start;
    gap: 8px; padding: 0 6px !important;
    transform: translate3d(var(--chapter-tab-x, 0px), var(--chapter-tab-y, 0px), 0);
    translate: var(--chapter-drift-x, 0px) var(--chapter-drift-y, 0px);
    transition: none !important;
  }
  @media ${NAV_LANDSCAPE_QUERY} {
    .archive-app .archive-viewport .chapter-rail.is-orbit-ready[data-layout="contour"] .chapter-celestial-marker {
      width: 19.2px !important; height: 19.2px !important; flex-basis: 19.2px;
    }
    .archive-app .archive-viewport .chapter-rail[data-scrollable="true"] .chapter-rail-list {
      overflow-x: auto !important; overflow-y: hidden !important; scrollbar-width: none;
      overscroll-behavior: contain; opacity: 1;
    }
    .archive-app .archive-viewport .chapter-rail[data-scrollable="true"] .chapter-rail-list::after {
      content: ''; display: block; width: calc(100% + var(--chapter-scroll-range, 0px)); height: 1px; pointer-events: none;
    }
    .archive-app .archive-viewport .chapter-rail[data-scrollable="true"] .chapter-rail-list button {
      position: fixed !important; touch-action: none;
      clip-path: none !important;
    }
    .archive-app .archive-viewport .chapter-rail[data-scrollable="true"] .chapter-rail-list button:not([aria-hidden="true"]) { opacity: 1; pointer-events: auto; }
    .archive-app .archive-viewport .chapter-rail[data-layout="contour"] .chapter-collapse { display: none; }
    .archive-app .archive-viewport .chapter-rail[data-scrollable="true"] .chapter-scroll-arrow {
      display: grid; place-items: center; position: absolute; top: var(--mobile-nav-top, 70px);
      width: 44px; height: 44px; padding: 0; pointer-events: auto; z-index: 5;
    }
    .archive-app .archive-viewport .chapter-rail[data-scrollable="true"] .chapter-scroll-arrow.previous { left: auto; right: 56px; }
    .archive-app .archive-viewport .chapter-rail[data-scrollable="true"] .chapter-scroll-arrow.next { left: auto; right: 12px; }
  }
  .archive-app .archive-viewport .chapter-rail.is-orbit-ready .chapter-celestial-marker {
    position: relative !important; inset: auto !important;
    width: 24px !important; height: 24px !important; flex: 0 0 24px;
    scale: 1 !important; transform: none !important; animation: none !important; transition: none !important;
  }
  .archive-app .archive-viewport .chapter-rail.is-orbit-ready .chapter-rail-list strong {
    position: relative !important; inset: auto !important; flex: none;
    width: max-content; max-width: none; padding: 0;
    font-size: 12px; line-height: 1.2; text-align: left; white-space: nowrap;
    transform: none !important; animation: none !important;
  }
  }
  .archive-app .archive-viewport .chapter-rail.is-orbit-rail .chapter-rail-list button > * { pointer-events: none; }
  .archive-app .archive-viewport .chapter-rail.is-orbit-ready.is-collapsed .chapter-rail-list button { pointer-events: none; }

  .archive-viewport .home-composition .intro-copy-stage {
    --home-motto-scale: 1.35;
    --home-credit-scale: 2.025;
    inset: 0; width: 100%; height: 100%; display: block; pointer-events: none;
  }
  .archive-viewport .home-composition .intro-copy-stage > * {
    position: absolute; margin: 0; padding: 0; max-width: none;
  }
  .archive-viewport .home-composition .intro-manifesto {
    --scene-display-font: 'Eutemia', 'Manrope', sans-serif; --scene-display-weight: 400; --scene-display-case: none;
    left: var(--home-thought-left, 12%); top: var(--home-thought-top, 41%); bottom: auto;
    display: block; width: max-content; white-space: nowrap;
    translate: var(--traveller-depth-x, 0px) calc(-50% + var(--traveller-depth-y, 0px));
  }
  .archive-viewport .home-composition .intro-manifesto-line { font-size: calc(16px * var(--home-motto-scale)); line-height: 1.25; transform: none; }
  /* Eutemia's capitals can rise almost half an em above the line.
     Extend the pigment surface without moving the anchored baseline. */
  .archive-viewport .home-composition .intro-manifesto-line > .scenic-text {
    padding: .5em .3em .2em; margin: -.5em -.3em -.2em;
    overflow: visible;
  }
  .archive-viewport [data-home-awaiting] { visibility: hidden !important; }
  .archive-viewport .home-composition .ecliptic-typography {
    --ecliptic-lead: 20px; --ecliptic-word: 72px; --ecliptic-credit: 14px;
    --ecliptic-word-drop: var(--home-index-word-drop, 24px);
    --ecliptic-credit-drop: var(--home-index-credit-drop, 81px);
    --ecliptic-ink: #fff4df; --ecliptic-secondary: #f2dfb8;
    left: var(--home-index-left, 13%); top: var(--home-index-top, 16%);
    width: max-content; display: grid; gap: 0; z-index: 2;
    text-align: left; color: var(--ecliptic-ink);
    translate: var(--eclipse-depth-x, 0px) var(--eclipse-depth-y, 0px);
  }
  .archive-viewport[class*="-light"] .home-composition .ecliptic-typography {
    --ecliptic-ink: #271e21; --ecliptic-secondary: #4f383c;
  }
  .archive-viewport .home-composition .ecliptic-typography::before { display: none; }
  .archive-viewport .ecliptic-typography :is(.ecliptic-title, .ecliptic-credit) {
    margin: 0; color: inherit; text-shadow: none; letter-spacing: 0;
  }
  .archive-viewport .ecliptic-title { display: grid; gap: max(3px, calc(var(--ecliptic-word-drop) - var(--ecliptic-lead))); width: max-content; }
  .archive-viewport .ecliptic-title span { display: block; white-space: nowrap; }
  .archive-viewport .ecliptic-title .ecliptic-lead { font: 400 var(--ecliptic-lead)/1 var(--chapter-title-font) !important; text-transform: none; }
  .archive-viewport .ecliptic-title .ecliptic-word { font: 400 var(--ecliptic-word)/.98 var(--chapter-title-font) !important; text-transform: none; }
  .archive-viewport .ecliptic-typography .ecliptic-credit {
    margin-left: min(var(--home-index-credit-inset, 25vw), max(0px, calc(100vw - var(--home-index-left, 13vw) - 8.5em - 16px)));
    padding-block: .5em .2em; overflow: visible;
    margin-top: calc(max(5px, var(--ecliptic-credit-drop) - .98 * var(--ecliptic-word)) - .5em);
    margin-bottom: -.2em;
    color: var(--ecliptic-secondary); white-space: nowrap;
    font: 400 calc(var(--ecliptic-credit) * var(--home-credit-scale))/1.25 'Eutemia', 'Manrope', sans-serif !important; text-transform: none;
  }
  @media (min-width: 1200px) and (min-height: 650px) {
    .archive-viewport .home-composition .ecliptic-typography { --ecliptic-lead: 26px; --ecliptic-word: 100px; --ecliptic-credit: 19px; }
  }
  @media (min-width: 1680px) and (min-height: 900px) {
    .archive-viewport .home-composition .ecliptic-typography { --ecliptic-lead: 32px; --ecliptic-word: 124px; --ecliptic-credit: 22px; }
  }
  @media (orientation: landscape) and (max-height: 500px) {
    .archive-viewport .home-composition .ecliptic-typography { --ecliptic-lead: 15px; --ecliptic-word: 39px; --ecliptic-credit: 12px; }
  }
  @media (orientation: landscape) and (max-width: 650px) {
    .archive-viewport .home-composition .ecliptic-typography { --ecliptic-lead: 12px; --ecliptic-word: 34px; --ecliptic-credit: 11px; }
  }
  @media ${PORTRAIT_ARTWORK_QUERY} {
    .archive-viewport .home-composition .ecliptic-typography {
      --ecliptic-lead: 19px; --ecliptic-word: 44px; --ecliptic-credit: 15px;
      top: max(var(--home-index-top, 18%), calc(var(--mobile-nav-top, 110px) + 62px));
    }
  }
  @media (min-width: 650px) and (max-width: 1100px) and (orientation: portrait) {
    .archive-viewport .home-composition .ecliptic-typography { --ecliptic-lead: 25px; --ecliptic-word: 64px; --ecliptic-credit: 19px; }
  }
  @media (orientation: portrait) and (max-height: 700px) {
    .archive-viewport .home-composition .ecliptic-typography {
      --ecliptic-lead: 13px; --ecliptic-word: 31px; --ecliptic-credit: 11px;
      --ecliptic-word-drop: 15px; --ecliptic-credit-drop: 33px;
    }
  }
  @media (orientation: landscape) and (max-height: 500px), (orientation: portrait) and (max-height: 640px) {
    .archive-viewport .ecliptic-title { display: flex; align-items: baseline; gap: 8px; }
  }
  @media (orientation: landscape) and (max-height: 500px) {
    .archive-viewport .ecliptic-typography .ecliptic-credit {
      margin-left: max(var(--home-index-credit-inset, 25vw), calc(var(--home-thought-left, 9vw) + var(--home-motto-width, 184px) + 8px - var(--home-index-left, 13vw)));
    }
  }
  @media (orientation: portrait) and (max-height: 640px) {
    .archive-viewport .home-composition .ecliptic-typography { --ecliptic-word: 29px; }
    .archive-viewport .ecliptic-typography .ecliptic-credit {
      position: absolute;
      top: max(100%, calc(var(--home-thought-top) - max(var(--home-index-top, 18%), var(--mobile-nav-top, 110px) + 62px) + 30px));
      margin-top: -.5em;
    }
  }
  @media (forced-colors: active) {
    .archive-viewport .home-composition .ecliptic-typography { --ecliptic-ink: CanvasText; --ecliptic-secondary: CanvasText; }
  }
  .archive-viewport .home-composition .intro-actions {
    left: var(--home-water-left); top: var(--home-water-top); width: 170px;
  }
  .archive-viewport .home-composition .intro-actions a { pointer-events: auto; padding: 8px 0; min-height: 44px; font-size: 17px; }
  .archive-viewport .home-composition .intro-gate-entry { left: var(--home-gate-left); top: var(--home-gate-top); }
  .home-beat-controls { display: none; }

  @media ${HOME_COMPACT_QUERY} {
    .archive-viewport { --mobile-header-top: max(10px, env(safe-area-inset-top)); --mobile-nav-top: calc(var(--mobile-header-top) + 84px); --mobile-dock-bottom: calc(18px + env(safe-area-inset-bottom)); }
    .archive-viewport .archive-header { position: fixed; top: var(--mobile-header-top); left: max(12px, env(safe-area-inset-left)); right: max(12px, env(safe-area-inset-right)); height: 76px; gap: 12px; }
    .archive-viewport .archive-identity { flex: 0 1 auto; gap: 8px; padding: 0; }
    .archive-viewport .archive-identity .profile-avatar { width: 72px; height: 72px; }
    .archive-viewport .archive-identity strong { font-size: 36px; }
    .archive-viewport .archive-header-actions { flex: none; padding: 0; gap: 8px; }
    .archive-viewport .archive-header-actions a { min-height: 44px; padding: 0 4px; font-size: 15px; }
  }
  @media (orientation: portrait) and (max-width: 700px) {
    .archive-viewport { --mobile-header-top: calc(max(8px, env(safe-area-inset-top)) + 56px); }
    .archive-viewport .archive-identity { max-width: none; }
  }
  @media (orientation: landscape) and (max-width: 700px) {
    .archive-viewport { --mobile-nav-top: calc(var(--mobile-header-top) + 60px); }
    .archive-viewport .archive-header { height: 54px; }
    .archive-viewport .archive-identity { max-width: calc(50vw - 148px); }
    .archive-viewport .archive-identity .profile-avatar { width: 48px; height: 48px; }
    .archive-viewport .archive-identity strong { font-size: 21px; }
    .archive-viewport .archive-header-actions { gap: 4px; }
    .archive-viewport .archive-header-actions a { font-size: 13px; padding-inline: 0; }
  }
  @media ${NAV_COMPACT_QUERY} {
    .archive-viewport .chapter-rail.is-orbit-rail,
    .archive-viewport .chapter-rail.is-orbit-rail.is-collapsed {
      position: fixed !important; inset: var(--mobile-nav-top) 8px auto !important;
      width: calc(100% - 16px) !important; height: 60px !important;
      display: block !important;
      opacity: 1; z-index: 30; pointer-events: auto; padding: 0 34px; transform: none !important;
    }
    .archive-viewport .chapter-rail.is-orbit-rail .chapter-collapse { display: none; }
    .archive-viewport .chapter-rail.is-orbit-rail .chapter-rail-list,
    .archive-viewport .chapter-rail.is-orbit-rail.is-collapsed .chapter-rail-list {
      position: static !important; inset: auto !important; display: flex !important; align-items: center;
      width: 100% !important; height: 60px !important; overflow-x: auto !important; overflow-y: hidden !important;
      scrollbar-width: none; gap: 0; opacity: 1; transform: none !important; pointer-events: auto;
      overscroll-behavior-x: contain; touch-action: pan-x; scroll-padding-inline: 0;
    }
    .archive-viewport .chapter-rail.is-orbit-rail .chapter-rail-list button,
    .archive-viewport .chapter-rail.is-orbit-rail .chapter-rail-list button.active,
    .archive-viewport .chapter-rail.is-orbit-rail .chapter-rail-list button:hover {
      position: relative !important; inset: auto !important; width: calc(100% / 3) !important;
      height: 60px !important; min-height: 60px !important; flex: 0 0 calc(100% / 3); display: flex !important;
      min-width: 0; flex-direction: column;
      align-items: center; justify-content: center; gap: 2px; padding: 0 2px !important;
      opacity: 1; pointer-events: auto; transform: none !important; background: transparent !important;
      transition: none !important;
    }
    .archive-viewport .chapter-rail.is-orbit-rail .chapter-celestial-marker {
      position: relative !important; inset: auto !important; flex: none; width: 19.2px !important;
      height: 19.2px !important; scale: 1 !important; transform: none !important; animation: none !important;
    }
    .archive-viewport .chapter-rail.is-orbit-rail .chapter-rail-list strong.scenic-text {
      position: relative !important; inset: auto !important; width: 100%; max-width: 100%; padding: 0;
      height: 34px; display: grid; place-content: start center; text-align: center;
      white-space: normal; overflow-wrap: normal; word-break: normal;
      font-size: var(--chapter-portrait-font, 16px); line-height: 17px; transform: none !important; transform-origin: left center;
      animation: none !important; opacity: 1; pointer-events: auto;
    }
    .archive-viewport .chapter-rail.is-orbit-rail .chapter-scroll-arrow {
      display: grid; place-items: center; position: absolute; top: 8px;
      width: 32px; height: 44px; z-index: 3; padding: 0; pointer-events: auto;
    }
    .archive-viewport .chapter-rail.is-orbit-rail .chapter-scroll-arrow.previous { left: 0; }
    .archive-viewport .chapter-rail.is-orbit-rail .chapter-scroll-arrow.next { right: 0; }
  }
  @media ${HOME_COMPACT_QUERY} {
    .archive-viewport .home-composition .intro-manifesto-line { transform: none; font-size: calc(14px * var(--home-motto-scale)); }
    .archive-viewport .home-composition .intro-copy-stage .intro-role { font-size: 24px; line-height: 1.08; }
    .archive-viewport .home-composition .intro-copy-stage .intro-status { font-size: 16px; line-height: 1.3; }
    .archive-viewport .home-composition .intro-actions a { font-size: 18px; }
    .archive-viewport .home-composition .intro-gate-entry {
      top: auto; bottom: calc(136px + env(safe-area-inset-bottom)); left: auto; right: 14px;
      width: 158px; transform: none !important;
    }
    .archive-viewport .home-composition .intro-gate-cta { width: 158px; min-width: 0; min-height: 44px; padding: 4px 6px; font-size: 16px; }
    .archive-viewport .spatial-hud.theme-switcher {
      position: fixed; inset: max(8px, env(safe-area-inset-top)) 0 auto;
      padding: 4px 8px; transform: none !important; translate: none; animation: none; transition: none;
    }
    .archive-viewport .archive-progress { display: none; }
    .archive-viewport .theme-switcher .theme-icon-row { gap: 0; }
    .archive-viewport .theme-switcher .theme-icon-row button { width: 44px; height: 44px; min-width: 44px; }
    .archive-viewport .theme-switcher .appearance-toggle { margin-left: 6px; }
    .archive-viewport .theme-icon-row button:first-child .theme-icon-tooltip { left: 0; transform: none; }
    .home-beat-controls {
      position: absolute; display: flex; align-items: center; justify-content: flex-end;
      pointer-events: auto;
      top: auto; bottom: calc(136px + env(safe-area-inset-bottom)); left: 12px; right: auto; gap: 0; z-index: 3;
      transform: none;
    }
    .home-beat-controls button { display: grid; place-items: center; width: 44px; height: 44px; background: none; border: 0; padding: 6px; color: var(--ink); cursor: pointer; }
    .home-beat-controls button:disabled { opacity: .25; cursor: default; }
    .home-beat-controls button:focus-visible { outline: 2px solid var(--accent); }
    .home-beat-controls svg { width: 20px; height: 20px; }
    .home-beat-controls span { font: 13px/1 var(--font-navigation); min-width: 34px; text-align: center; }
    .archive-app .archive-viewport .spatial-lore-guide,
    .archive-app .archive-viewport .spatial-lore-guide.is-collapsed {
      --lore-dock-right: max(16px, env(safe-area-inset-right));
      --lore-dock-bottom: max(clamp(56px, 9dvh, 64px), env(safe-area-inset-bottom));
      --lore-avatar-size: 64px;
    }
    .archive-viewport .contour-content { overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; gap: 10px; }
    .archive-viewport .contour-content .contour-focus { flex: 1 0 auto; min-height: min-content; padding-block: 12px; }
    .archive-viewport .contour-content footer { padding-block: 4px; }
    .archive-viewport .contour-content h2 { font-size: 30px; }
    .archive-viewport .contour-content h3 { font-size: 25px; }
    .archive-viewport .contour-content p { font-size: 19px; }
    .archive-viewport .case-focus-modes button { width: 44px; }
    .archive-viewport .case-focus-modes button span { display: none; }
  }
  @media (orientation: portrait) and (max-height: 640px) {
    .archive-viewport .home-composition .intro-manifesto-line { font-size: calc(12px * var(--home-motto-scale)); }
  }
  @media ${NAV_LANDSCAPE_QUERY} {
    .archive-viewport .home-composition .intro-manifesto-line { font-size: calc(12px * var(--home-motto-scale)); }
    .archive-viewport .home-composition .intro-gate-entry { left: 20px; right: auto; bottom: calc(var(--mobile-dock-bottom) + 78px); }
  }
  @media (max-height: 700px) {
    .archive-viewport .contour-content { gap: 4px; }
    .archive-viewport .contour-content h2 { font-size: 24px; }
    .archive-viewport .contour-content h3 { font-size: 21px; margin-bottom: 6px; }
    .archive-viewport .contour-content p { font-size: 17px; line-height: 1.3; }
    .archive-viewport .contour-content .contour-focus { padding-block: 6px; }
    .archive-viewport .home-composition .intro-copy-stage .intro-status { font-size: 14px; line-height: 1.3; }
  }
  @media (max-width: 360px) {
    .archive-viewport .theme-switcher .theme-icon-row button { width: 36px; min-width: 36px; padding: 6px; }
    .archive-viewport .archive-header { gap: 6px; }
    .archive-viewport .archive-identity strong { font-size: 30px; }
    .archive-viewport .archive-header-actions { gap: 4px; }
    .archive-viewport .archive-header-actions a { font-size: 13px; padding-inline: 2px; }
  }
  @media (max-height: 500px) and (orientation: landscape) {
    .archive-viewport .contour-content { display: grid; grid-template-columns: minmax(150px, .85fr) minmax(0, 1.15fr); grid-template-rows: minmax(0, 1fr) 44px; gap: 8px 12px; }
    .archive-viewport .contour-content .contour-focus { justify-content: flex-start; padding: 0; }
    .archive-viewport .contour-content .contour-eyebrow { margin-bottom: 4px; font-size: 13px; }
    .archive-viewport .contour-content p { font-size: 16px; line-height: 1.25; }
    .archive-viewport .contour-cores > header { grid-column: 1; grid-row: 1; }
    .archive-viewport .contour-cores > article { grid-column: 2; grid-row: 1; }
    .archive-viewport .contour-cores .contour-reading-list { grid-column: 2; grid-row: 1; }
    .archive-viewport .contour-cores > footer { grid-column: 1 / -1; grid-row: 2; }
    .archive-viewport .contour-projects { grid-template-rows: 30px 1fr 44px; }
    .archive-viewport .contour-projects > header { grid-column: 1; grid-row: 1; }
    .archive-viewport .contour-projects > nav { grid-column: 1; grid-row: 2; align-self: start; }
    .archive-viewport .contour-projects .case-focus-modes { grid-column: 1; grid-row: 3; }
    .archive-viewport .contour-projects > article { grid-column: 2; grid-row: 1 / 3; }
    .archive-viewport .contour-projects .contour-reading-list { grid-column: 2; grid-row: 1 / 3; }
    .archive-viewport .contour-projects > footer { grid-column: 2; grid-row: 3; }
    .archive-viewport .contour-projects .contour-project-tabs { gap: 0; }
    .archive-viewport .contour-projects .contour-project-tabs button { padding-inline: 6px; }
    .archive-viewport .contour-projects .contour-project-tabs { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; align-content: start; }
    .archive-viewport .contour-projects .contour-project-tabs button { flex: none; }
    .archive-viewport .case-focus-modes { flex-wrap: nowrap; gap: 0; }
    .archive-viewport .case-focus-modes button { width: 36px; min-width: 0; padding: 8px; }
  }
  @media (max-width: 650px) and (max-height: 500px) and (orientation: landscape) {
    .archive-viewport .contour-projects .contour-record h3 { font-size: 18px; line-height: 1.15; }
    .archive-viewport .contour-projects .contour-reading-list { grid-row: 1 / -1; }
    .archive-viewport .contour-projects .case-focus-modes { width: 120px; }
    .archive-viewport .contour-projects .case-focus-modes button { width: 30px; padding: 5px; }
    .archive-viewport .contour-projects > footer { grid-column: 1; grid-row: 3; justify-self: end; width: 30px; }
    .archive-viewport .contour-projects > footer a { width: 30px; padding: 5px; }
    .archive-viewport .contour-projects > footer a span { display: none; }
  }
  ${gateSealStyles}
`;
