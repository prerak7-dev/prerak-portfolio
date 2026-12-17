import { NAV_COMPACT_QUERY } from '../utils/homeCompositionLayout.js';
import { SHORT_LANDSCAPE, SHORT_PORTRAIT } from '../utils/chronicleLayout.js';

export const chronicleStyles = `
  .archive-app .archive-viewport .archive-scene:has(> .chronicle-chapter) {
    inset: 0;
    pointer-events: none;
  }
  .chronicle-chapter {
    position: absolute;
    inset: 0;
    --chronicle-top: max(128px, 15%);
    --chronicle-margin: max(28px, 4.2%);
    --chronicle-anchor-x: var(--chronicle-painted-moon-x, var(--chronicle-moon-x, 12vw));
    --chronicle-anchor-y: var(--chronicle-painted-moon-y, var(--chronicle-moon-y, 40vh));
    --chronicle-radius: var(--chronicle-painted-moon-radius, var(--chronicle-moon-radius, 34px));
    --chronicle-moon-y-safe: var(--chronicle-anchor-y);
    --chronicle-ink: var(--type-ink, var(--ink));
    --chronicle-paper: var(--type-halo, var(--paper));
    --chronicle-accent: var(--type-accent, var(--accent));
    color: var(--chronicle-ink);
    pointer-events: none;
  }
  .archive-app .archive-viewport .chronicle-title {
    position: absolute;
    left: var(--chronicle-margin);
    top: var(--chronicle-top);
    margin: 0;
    font: 400 48px/1.06 var(--chapter-title-font);
    text-transform: none;
    pointer-events: auto;
  }
  .chronicle-group {
    position: absolute;
    text-align: center;
    translate: calc(var(--chronicle-shift-x, 0px) * -.12) calc(var(--chronicle-shift-y, 0px) * -.12);
  }
  .chronicle-group[data-group="Professional"] { right: 12%; top: 11%; width: 38%; }
  .chronicle-group[data-group="Leadership"] { left: 4%; top: 55%; width: 43%; }
  .archive-app .archive-viewport .chronicle-group h3 {
    margin: 0 0 14px;
    font: 400 34px/1.08 var(--chapter-title-font) !important;
    text-transform: none;
  }
  .chronicle-stops {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    align-items: start;
    margin: 0; padding: 0; list-style: none;
    gap: 10px;
  }
  .chronicle-stop { position: relative; }
  [data-group="Leadership"] .chronicle-stop:nth-child(2) { margin-top: 5vh; }
  [data-group="Leadership"] .chronicle-stop:nth-child(3) { margin-top: 8vh; }
  [data-chronicle="experience"] .chronicle-reading {
    top: max(255px, 30%); left: 51%; width: 36%;
    height: min(300px, calc(59% - max(255px, 30%)));
  }
  [data-chronicle="experience"] .chronicle-reading[data-brief="true"] {
    height: auto; display: block;
    text-align: center;
  }
  .chronicle-reading[data-brief="true"] .chronicle-record-header { border: 0; }
  .archive-app .archive-viewport .chronicle-back,
  .archive-app .archive-viewport .chronicle-marker,
  .archive-app .archive-viewport .chronicle-degree-marker,
  .archive-app .archive-viewport .chronicle-pager button {
    border: 0;
    padding: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .chronicle-marker {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 6px;
    width: 100%;
    min-height: 84px;
    text-align: center;
  }
  .chronicle-globe {
    position: relative;
    display: block;
    width: 48px;
    aspect-ratio: 1;
    transition: scale 360ms cubic-bezier(.2,.7,.25,1);
  }
  .chronicle-marker:is(:hover, :focus-visible, [aria-pressed="true"]) .chronicle-globe { scale: 1.13; }
  .chronicle-marker[aria-pressed="true"] .chronicle-globe::after {
    content: '';
    position: absolute;
    inset: -3px;
    border: 1px solid color-mix(in srgb, var(--chronicle-accent) 74%, transparent);
    border-radius: 50%;
    pointer-events: none;
  }
  .chronicle-marker-copy,
  .chronicle-degree-marker {
    isolation: isolate;
  }
  .chronicle-marker-copy { display: grid; position: relative; gap: 3px; text-wrap: balance; }
  /* The caption's own mist, rather than the distant clouds, sets its contrast. */
  .chronicle-marker-copy :is(strong, small) {
    --type-ink-color: var(--chronicle-ink) !important;
    --ink-wash-images: none !important;
  }
  .chronicle-marker-copy::before,
  .chronicle-degree-marker::before {
    content: '';
    position: absolute;
    inset: -12px -21px;
    z-index: -1;
    background: radial-gradient(ellipse, var(--chronicle-paper) 24%, transparent 72%);
    opacity: .82;
    pointer-events: none;
  }
  .archive-app .archive-viewport :is(.chronicle-marker, .chronicle-degree-marker) strong {
    display: block;
    font: 650 19px/1 var(--font-navigation);
    overflow-wrap: anywhere;
    text-transform: none;
  }
  .archive-app .archive-viewport :is(.chronicle-marker, .chronicle-degree-marker) small {
    display: block;
    font: 550 14px/1.1 var(--font-navigation);
    text-transform: none;
  }
  .chronicle-degree-marker {
    position: absolute;
    left: var(--chronicle-anchor-x);
    top: var(--chronicle-moon-y-safe);
    translate: calc(var(--chronicle-radius) + 14px + var(--chronicle-shift-x, 0px) * .14)
      calc(-50% + var(--chronicle-shift-y, 0px) * .14);
    min-height: 44px;
    line-height: 1;
    text-align: left;
  }
  .chronicle-degree-marker small { margin-top: 5px; }
  .chronicle-degree-ring {
    position: absolute;
    top: 50%;
    right: calc(100% + 10px);
    width: calc(var(--chronicle-radius) * 2 + 8px);
    aspect-ratio: 1;
    translate: 0 -50%;
    border: 1px solid transparent;
    border-radius: 50%;
    pointer-events: auto;
  }
  .chronicle-degree-ring::before {
    content: '';
    position: absolute;
    inset: -4px;
    border: 1px solid color-mix(in srgb, var(--chronicle-accent) 45%, transparent);
    border-radius: inherit;
    clip-path: polygon(0 20%, 22% 20%, 22% 79%, 0 79%, 0 20%, 100% 20%, 100% 79%, 78% 79%, 78% 20%);
  }
  .chronicle-degree-marker:is([aria-expanded="true"], :hover, :focus-visible) .chronicle-degree-ring {
    border-color: color-mix(in srgb, var(--chronicle-accent) 55%, transparent);
  }
  .chronicle-degree-ring::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 100%;
    width: 9px;
    border-top: 1px solid var(--chronicle-accent);
  }
  .chronicle-reading {
    position: absolute;
    top: var(--chronicle-top);
    left: 46%;
    width: min(36%, 540px);
    height: min(300px, 35vh);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: 5px;
    isolation: isolate;
    pointer-events: auto;
  }
  .chronicle-reading[hidden], .chronicle-pager[hidden],
  [data-detail="true"] .chronicle-group[data-group="Leadership"] { display: none; }
  .archive-app .archive-viewport .chronicle-back {
    position: absolute; top: -9px; left: 0;
    width: 38px; height: 38px; display: grid; place-items: center;
  }
  .chronicle-back svg { width: 20px; }
  .chronicle-back + .chronicle-record-header { padding-left: 40px; text-align: left; }
  .chronicle-mist {
    position: absolute;
    z-index: -1;
    inset: -39px -46px -36px;
    pointer-events: none;
    background: radial-gradient(ellipse closest-side at 47% 46%, color-mix(in srgb, var(--chronicle-paper) 97%, transparent) 56%, transparent 100%),
      radial-gradient(ellipse 47% 47% at 53% 57%, color-mix(in srgb, var(--chronicle-paper) 88%, transparent) 67%, transparent 100%),
      radial-gradient(ellipse 43% 58% at 39% 48%, color-mix(in srgb, var(--chronicle-paper) 63%, transparent) 35%, transparent 88%);
  }
  .chronicle-record-header { padding-bottom: 8px; border-bottom: 1px solid color-mix(in srgb, var(--chronicle-accent) 38%, transparent); }
  .archive-app .archive-viewport .chronicle-record-header .chronicle-dateline {
    margin: 0 0 6px;
    font: 650 14px/1.1 var(--font-navigation);
    text-transform: uppercase;
  }
  .archive-app .archive-viewport .chronicle-record-header h3 {
    margin: 0;
    font: 400 29px/1.03 var(--chapter-title-font);
    text-transform: none;
    overflow-wrap: anywhere;
  }
  .archive-app .archive-viewport .chronicle-record-header .chronicle-institution {
    margin: 4px 0 0;
    font: italic 500 17px/1.18 Georgia, serif;
  }
  .archive-app .archive-viewport .chronicle-passages { padding: 4px 2px 0; min-height: 0; }
  .chronicle-passage { margin: 0 0 11px; }
  .chronicle-passage:last-child { margin-block-end: 0; }
  .archive-app .archive-viewport .chronicle-passage h4 {
    margin: 0 0 3px; font: 700 16px/1.2 var(--font-navigation);
  }
  .archive-app .archive-viewport .chronicle-passage p:not(.contour-eyebrow) {
    margin: 0; font: 500 17px/1.32 var(--font-navigation);
    overflow-wrap: anywhere;
  }
  .chronicle-pager {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 2px;
    font: 600 15px/1 var(--font-navigation);
  }
  .archive-app .archive-viewport .chronicle-pager button {
    display: grid; place-items: center; width: 44px; height: 36px;
  }
  .chronicle-pager svg { width: 17px; height: 17px; }
  .chronicle-pager button:disabled { opacity: .34; cursor: default; }
  .archive-app .archive-viewport :is(.chronicle-marker, .chronicle-degree-marker, .chronicle-pager button, .chronicle-back):focus-visible {
    outline: 1px solid var(--chronicle-accent);
    outline-offset: 3px;
  }
  @media (orientation: landscape) and (min-height: 711px) {
    /* Keep the selected leadership record below even a three-line caption. */
    [data-chronicle="experience"] {
      display: grid;
      grid-template-columns: 4% 43% 1fr;
      grid-template-rows: 54% max-content 1fr;
    }
    .chronicle-group[data-group="Leadership"] {
      grid-area: 2 / 2; position: relative;
      width: auto; inset: auto;
    }
    [data-chronicle="experience"] .chronicle-reading[data-brief="true"] {
      grid-area: 3 / 2; position: relative; align-self: start;
      width: auto; inset: auto; margin-top: 2vh;
    }
  }
  @media (orientation: landscape) and (max-height: 810px) {
    .chronicle-group[data-group="Professional"] { top: 88px; }
    .archive-app .archive-viewport .chronicle-group h3 { font-size: 28px !important; margin-bottom: 10px; }
    .chronicle-globe { width: 38px; }
    [data-group="Leadership"] .chronicle-stop:nth-child(2) { margin-top: 2vh; }
    [data-group="Leadership"] .chronicle-stop:nth-child(3) { margin-top: 4vh; }
    [data-chronicle="experience"] .chronicle-reading { top: 230px; height: calc(59% - 230px); }
  }
  @media ${SHORT_LANDSCAPE} {
    [data-chronicle="experience"] .chronicle-reading {
      top: max(147px, 40%); left: var(--chronicle-margin); width: min(39%, 395px);
      height: auto; bottom: 32px;
    }
    [data-chronicle="experience"] .chronicle-reading[data-brief="true"] { bottom: auto; }
    .chronicle-group[data-group="Leadership"] { top: 54%; width: 44%; }
    [data-group="Leadership"] .chronicle-stop:nth-child(n) { margin-top: 0; }
  }
  @media (orientation: landscape) and (max-height: 620px) {
    .chronicle-chapter { --chronicle-top: 96px; --chronicle-margin: max(18px, env(safe-area-inset-left)); }
    .archive-app .archive-viewport .chronicle-title { font-size: 30px; }
    .chronicle-reading {
      top: 147px; left: var(--chronicle-margin); width: min(39%, 325px);
      bottom: 36px; height: auto;
    }
    [data-chronicle="education"] .chronicle-reading {
      top: max(167px, calc(var(--chronicle-moon-y-safe) + var(--chronicle-radius) + 9px));
      bottom: 23px;
    }
    .chronicle-group[data-group="Professional"] { right: 12%; top: max(69px, 16%); width: 39%; }
    .chronicle-group[data-group="Leadership"] { top: 55%; left: 2%; width: 47%; }
    .archive-app .archive-viewport .chronicle-group h3 { font-size: 23px !important; margin-bottom: 6px; }
    .chronicle-stops { gap: 5px; }
    .chronicle-marker { gap: 4px; min-height: 66px; }
    .chronicle-globe { width: 27px; }
    .archive-app .archive-viewport .chronicle-marker strong { font-size: 15px; }
    .archive-app .archive-viewport .chronicle-marker small { font-size: 12px; }
    .archive-app .archive-viewport .chronicle-record-header h3 { font-size: 23px; }
    .archive-app .archive-viewport .chronicle-record-header .chronicle-institution { font-size: 14px; }
    .chronicle-record-header { padding-bottom: 4px; }
    .archive-app .archive-viewport .chronicle-passage p:not(.contour-eyebrow) { font-size: 15px; }
    .chronicle-pager { justify-content: center; }
    .archive-app .archive-viewport .chronicle-pager button { height: 30px; }
  }
  @media ${NAV_COMPACT_QUERY} {
    .chronicle-chapter {
      --chronicle-top: calc(var(--mobile-nav-top, 130px) + 79px);
      --chronicle-margin: max(18px, env(safe-area-inset-left));
      --chronicle-moon-y-safe: max(var(--chronicle-anchor-y), calc(var(--chronicle-top) + 69px));
    }
    .archive-app .archive-viewport .chronicle-title { font-size: 36px; }
    .chronicle-group[data-group="Professional"] {
      top: var(--chronicle-top); right: 4%; width: min(62%, 420px);
    }
    .chronicle-group[data-group="Leadership"] {
      top: auto; bottom: max(98px, 13%); width: min(88%, 530px); left: 4%;
    }
    [data-group="Leadership"] .chronicle-stop:nth-child(n) { margin-top: 0; }
    .archive-app .archive-viewport .chronicle-group h3 { font-size: 24px !important; margin-bottom: 9px; }
    .chronicle-stops { gap: 5px; }
    [data-chronicle="experience"] .chronicle-reading {
      top: calc(var(--chronicle-top) + 130px);
      bottom: calc(max(98px, 13%) + 158px); height: auto;
      left: var(--chronicle-margin); width: calc(100% - 2 * var(--chronicle-margin));
    }
    [data-chronicle="experience"] .chronicle-reading[data-brief="true"] {
      display: grid; grid-template-rows: 1fr; align-items: center;
    }
    .chronicle-globe { width: 32px; }
    .chronicle-marker { gap: 4px; min-height: 68px; }
    .archive-app .archive-viewport .chronicle-marker strong { font-size: 16px; }
    .archive-app .archive-viewport .chronicle-marker small { font-size: 12px; }
    .chronicle-reading {
      left: var(--chronicle-margin); width: calc(100% - 2 * var(--chronicle-margin));
      top: calc(var(--chronicle-top) + 148px);
      height: auto; bottom: max(92px, calc(env(safe-area-inset-bottom) + 80px));
    }
    [data-chronicle="education"] .chronicle-reading {
      top: max(calc(var(--chronicle-top) + 116px), calc(var(--chronicle-moon-y-safe) + var(--chronicle-radius) + 22px));
    }
    .chronicle-pager { justify-content: center; }
    .chronicle-mist { inset: -24px -36px -26px; }
    .archive-app .archive-viewport .chronicle-record-header h3 { font-size: 25px; }
    .archive-app .archive-viewport .chronicle-record-header .chronicle-institution { font-size: 15px; }
  }
  @media (orientation: portrait) and (max-width: 440px) {
    .archive-app .archive-viewport [data-chronicle="experience"] .chronicle-title { font-size: 29px; }
    .chronicle-group[data-group="Professional"] { width: 64%; right: 3%; }
    .archive-app .archive-viewport .chronicle-marker strong { font-size: 14px; }
  }
  @media ${SHORT_PORTRAIT} {
    .chronicle-group[data-group="Professional"] { width: 68%; }
    .chronicle-group[data-group="Leadership"] { bottom: max(110px, 15%); width: 91%; }
    [data-detail="true"] .chronicle-group { display: none; }
    [data-chronicle="experience"] .chronicle-reading {
      top: calc(var(--chronicle-top) + 50px); bottom: 84px;
    }
    [data-chronicle="experience"] .chronicle-reading[data-brief="true"] { display: block; bottom: auto; }
  }
  @media (orientation: portrait) and (max-height: 650px) {
    .chronicle-chapter { --chronicle-top: calc(var(--mobile-nav-top, 130px) + 70px); }
    .archive-app .archive-viewport .chronicle-title { font-size: 29px; }
    .chronicle-marker { min-height: 60px; }
    .chronicle-globe { width: 26px; }
    .chronicle-reading { top: calc(var(--chronicle-top) + 126px); bottom: 66px; }
    .archive-app .archive-viewport .chronicle-record-header h3 { font-size: 23px; }
    .archive-app .archive-viewport .chronicle-passage p:not(.contour-eyebrow) { font-size: 15px; }
    .archive-app .archive-viewport .chronicle-pager button { height: 31px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .chronicle-globe { transition: none; }
  }
`;
