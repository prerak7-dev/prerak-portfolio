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
  .chronicle-group[data-group="Leadership"] h3 {
    translate: max(-36px, -6%) -9px;
  }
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
    top: max(252px, 28%); left: 49%; width: 40%;
    height: min(384px, calc(62% - max(252px, 28%)));
  }
  [data-chronicle="experience"] .chronicle-reading[data-brief="true"] {
    height: auto; display: block;
    text-align: center;
  }
  .chronicle-reading[data-brief="true"] .chronicle-record-header {
    position: relative; isolation: isolate;
    padding: 13px 18px;
  }
  .chronicle-reading[data-brief="true"] .chronicle-record-header :is(h3, p) {
    --type-ink-color: var(--chronicle-ink) !important;
    --ink-wash-images: none !important;
  }
  .chronicle-reading[data-brief="true"] .chronicle-back {
    top: 5px; left: 4px; z-index: 1;
  }
  .chronicle-reading[data-brief="true"] .chronicle-back + .chronicle-record-header { padding-left: 44px; }
  .archive-app .archive-viewport .chronicle-back,
  .archive-app .archive-viewport .chronicle-marker,
  .archive-app .archive-viewport .chronicle-degree-marker,
  .archive-app .archive-viewport .chronicle-carousel button {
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
  .chronicle-stop[data-record="americaneagle"] .chronicle-globe {
    transform: scale(1.25);
    transform-origin: 50% 75%;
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
  .chronicle-label-mist {
    position: absolute;
    inset: -12px -21px;
    z-index: -1;
    background: radial-gradient(ellipse, var(--chronicle-paper) 24%, transparent 72%);
    opacity: .82;
    pointer-events: none;
  }
  .archive-app .archive-viewport :is(.chronicle-marker, .chronicle-degree-marker) strong {
    display: block;
    font: 400 19px/1 var(--chapter-title-font);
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
    z-index: 1;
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
    width: min(41%, 660px);
    height: min(282px, 36vh);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 5px;
    isolation: isolate;
    pointer-events: auto;
  }
  .chronicle-reading[data-chronicle-awaiting] { visibility: hidden !important; }
  .chronicle-reading[hidden],
  [data-detail="true"] .chronicle-group[data-group="Leadership"] { display: none; }
  .archive-app .archive-viewport .chronicle-back {
    position: absolute; top: -9px; left: 0;
    width: 38px; height: 38px; display: grid; place-items: center;
  }
  .chronicle-back svg { width: 20px; }
  .chronicle-back + .chronicle-record-header { padding-left: 40px; text-align: left; }
  .chronicle-record-header { padding-bottom: 4px; }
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
  .chronicle-carousel {
    --gutter: 50px;
    display: grid;
    grid-template: minmax(0, 1fr) 30px / var(--gutter) minmax(0, 1fr) var(--gutter);
    margin-inline: calc(-1 * var(--gutter));
    min-height: 0;
    touch-action: pan-y pinch-zoom;
    overscroll-behavior: contain;
  }
  .chronicle-window {
    --turn-duration: 760ms;
    --turn-easing: cubic-bezier(.35,.04,.18,1);
    position: relative; container-type: size;
    perspective: 1250px;
  }
  /* Adjacent pages share a vertical hinge half a card-width behind the face. */
  .chronicle-passage {
    position: absolute; inset: 0; isolation: isolate;
    display: flex; align-items: center; gap: 18px;
    padding: 14px 22px; margin: 0;
    transform-origin: center center -50cqw;
    backface-visibility: hidden;
    /* Finish the crossfade before perspective culls the receding face. */
    transition: transform var(--turn-duration) var(--turn-easing),
      opacity calc(var(--turn-duration) * .57) cubic-bezier(.42,0,.46,1), visibility 0s;
  }
  .chronicle-passage[aria-hidden="true"] {
    opacity: 0; visibility: hidden; pointer-events: none;
    transition-delay: 0s, 0s, var(--turn-duration);
  }
  .chronicle-passage[data-position="-1"] { transform: rotateY(-90deg); }
  .chronicle-passage[data-position="1"] { transform: rotateY(90deg); }
  .chronicle-glass, .chronicle-lens {
    backdrop-filter: blur(15px) saturate(1.25);
    box-shadow: inset 1px 1px 1px rgb(255 255 255 / .32), inset -1px -1px 1px rgb(0 0 0 / .14);
  }
  .chronicle-glass {
    position: absolute; inset: 0; z-index: -1; pointer-events: none;
    background: linear-gradient(112deg, transparent 32%, rgb(255 255 255 / .22) 50%, transparent 64%) 0 0 / 330% 100%,
      linear-gradient(145deg, rgb(255 255 255 / .23), transparent 34% 70%, rgb(255 255 255 / .1)),
      color-mix(in srgb, var(--chronicle-paper) 46%, transparent);
    transition: background-position var(--turn-duration) var(--turn-easing);
  }
  .chronicle-passage[aria-hidden="true"] .chronicle-glass { background-position: 100% 0, 0 0, 0 0; }
  .chronicle-copy {
    flex: 1; min-width: 0; max-height: 100%; overflow-y: auto;
    overscroll-behavior: contain; scrollbar-width: thin;
    scrollbar-color: var(--chronicle-accent) transparent;
  }
  .chronicle-copy :is(h4,p) { --type-ink-color: var(--chronicle-ink) !important; --ink-wash-images: none !important; }
  .archive-app .archive-viewport .chronicle-carousel .chronicle-photo {
    position: relative; flex: 0 0 min(38%, 195px); height: 98%;
    overflow: hidden; border: 1px solid var(--chronicle-accent);
    box-shadow: 0 4px 11px rgb(0 0 0 / 28%);
    transform: rotate(2deg); transition: transform 360ms ease;
    cursor: zoom-in; color: white;
  }
  .chronicle-carousel .chronicle-photo:is(:hover,:focus-visible) { transform: scale(1.045); }
  .chronicle-photo img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 52% 58%; }
  .chronicle-photo svg {
    position: absolute; bottom: 0; right: 0; padding: 3px; box-sizing: border-box;
    width: 21px; height: 21px; background: rgb(0 0 0 / 70%); color: white;
  }
  .chronicle-viewer {
    position: fixed; inset: 0; width: fit-content; height: fit-content;
    margin: auto; border: 0; padding: 0; background: transparent; overflow: visible;
  }
  .chronicle-viewer::backdrop { background: rgb(0 0 0 / 85%); }
  .chronicle-viewer img { display: block; max-width: 92vw; max-height: 90dvh; }
  .chronicle-viewer button {
    position: absolute; top: 0; right: 0; display: grid; place-items: center;
    width: 44px; height: 44px; padding: 0; border: 0; cursor: pointer;
    color: white; background: rgb(0 0 0 / 70%);
  }
  .archive-app .archive-viewport .chronicle-passage h4 {
    margin: 0 0 7px; font: 400 19px/1.15 var(--chapter-title-font);
  }
  .archive-app .archive-viewport .chronicle-passage p:not(.contour-eyebrow) {
    margin: 0; font: 500 17px/1.32 var(--font-navigation);
    overflow-wrap: anywhere;
  }
  .archive-app .archive-viewport .chronicle-copy p + p:not(.contour-eyebrow) { margin-top: .55em; }
  .archive-app .archive-viewport .chronicle-carousel .chronicle-arrow {
    display: grid; place-items: center; align-self: center;
    height: 52px; width: 100%; position: relative;
    color: var(--chronicle-ink);
  }
  .chronicle-lens {
    display: grid; place-items: center; width: min(86%, 39px); aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(ellipse at 32% 8%, rgb(255 255 255 / .37), transparent 53%),
      linear-gradient(135deg, transparent 50%, color-mix(in srgb, var(--chronicle-accent) 21%, transparent)),
      color-mix(in srgb, var(--chronicle-paper) 48%, transparent);
    transition: transform 240ms ease, opacity 420ms ease;
  }
  .chronicle-arrow .chronicle-lens svg { width: 21px; height: 21px; }
  .chronicle-arrow[aria-disabled="true"] { cursor: default !important; }
  .chronicle-arrow[aria-disabled="true"] .chronicle-lens { opacity: .52; }
  .chronicle-arrow[aria-disabled="false"]:is(:hover, :focus-visible) .chronicle-lens { transform: scale(1.08); }
  .chronicle-dots { grid-column: 1 / -1; display: flex; justify-content: center; }
  .chronicle-dots button { display: grid; place-items: center; width: 24px; }
  .chronicle-dot {
    width: 8px; height: 8px; border-radius: 50%;
    background: color-mix(in srgb, var(--chronicle-ink) 36%, transparent);
    box-shadow: 0 0 3px var(--chronicle-paper);
    transition: transform 360ms ease;
  }
  .chronicle-dots button[aria-current] .chronicle-dot {
    background: var(--chronicle-accent); transform: scale(1.3);
  }
  .archive-app .archive-viewport :is(.chronicle-marker, .chronicle-degree-marker, .chronicle-carousel, .chronicle-carousel button, .chronicle-back):focus-visible {
    outline: 1px solid var(--chronicle-accent);
    outline-offset: 3px;
  }
  @media (orientation: landscape) and (min-height: 711px) {
    /* Keep the selected leadership record below even a three-line caption. */
    [data-chronicle="experience"] {
      display: grid;
      grid-template-columns: 4% 43% 1fr;
      grid-template-rows: 52% max-content minmax(0, 1fr);
    }
    .chronicle-group[data-group="Leadership"] {
      grid-area: 2 / 2; position: relative;
      width: auto; inset: auto;
    }
    [data-chronicle="experience"] .chronicle-reading[data-brief="true"] {
      grid-area: 3 / 2; position: relative; align-self: start;
      width: min(100%, calc(46vw - 72px)); inset: auto; margin-top: 10px;
      max-height: calc(100% - 20px); overflow-y: auto; overscroll-behavior: contain;
    }
    .archive-app .archive-viewport .chronicle-reading[data-brief="true"] h3 { font-size: 23px; }
    .archive-app .archive-viewport .chronicle-reading[data-brief="true"] .chronicle-institution { font-size: 15px; }
    .chronicle-reading[data-brief="true"] .chronicle-record-header { padding: 9px 14px; }
  }
  @media (orientation: landscape) and (min-height: 711px) and (max-height: 870px) {
    .archive-app .archive-viewport .chronicle-reading[data-brief="true"] h3 { font-size: 20px; }
    .chronicle-reading[data-brief="true"] .chronicle-record-header { padding: 7px 12px; }
    .archive-app .archive-viewport .chronicle-reading[data-brief="true"] .chronicle-institution { margin-top: 2px; }
    .archive-app .archive-viewport .chronicle-group[data-group="Leadership"] .chronicle-marker strong { font-size: 17px; }
    [data-group="Leadership"] .chronicle-stop:nth-child(3) { margin-top: 5vh; }
  }
  @media (orientation: landscape) and (max-height: 810px) {
    .chronicle-group[data-group="Professional"] { top: 88px; }
    .archive-app .archive-viewport .chronicle-group h3 { font-size: 28px !important; margin-bottom: 10px; }
    .chronicle-globe { width: 38px; }
    [data-group="Leadership"] .chronicle-stop:nth-child(2) { margin-top: 2vh; }
    [data-group="Leadership"] .chronicle-stop:nth-child(3) { margin-top: 4vh; }
    [data-chronicle="experience"] .chronicle-reading { top: 224px; height: calc(62% - 224px); }
  }
  @media ${SHORT_LANDSCAPE} {
    .chronicle-group[data-group="Leadership"] h3 { translate: -14px -5px; }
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
    [data-chronicle="experience"] .chronicle-reading { bottom: max(14px, env(safe-area-inset-bottom)); }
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
  }
  @media ${NAV_COMPACT_QUERY} {
    .chronicle-group[data-group="Leadership"] h3 { translate: -16px -6px; }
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
    [data-chronicle="experience"] .chronicle-reading {
      top: calc(var(--chronicle-top) + 40px); bottom: max(80px, env(safe-area-inset-bottom));
    }
    [data-chronicle="experience"] .chronicle-record-header { padding-bottom: 0; }
    .archive-app .archive-viewport [data-chronicle="experience"] .chronicle-record-header .chronicle-dateline { margin-bottom: 2px; }
    .archive-app .archive-viewport [data-chronicle="experience"] .chronicle-record-header .chronicle-institution { margin-top: 2px; }
    [data-chronicle="education"] .chronicle-reading {
      top: max(calc(var(--chronicle-top) + 105px), calc(var(--chronicle-moon-y-safe) + var(--chronicle-radius) + 10px));
      bottom: max(80px, env(safe-area-inset-bottom));
    }
    .archive-app .archive-viewport .chronicle-record-header h3 { font-size: 23px; }
    .archive-app .archive-viewport .chronicle-passage p:not(.contour-eyebrow) { font-size: 15px; }
  }
  @media (orientation: portrait) and (max-height: 680px), (orientation: landscape) and (max-height: 440px) {
    /* The moon already carries the graduation date. Keep room for the first passage. */
    [data-chronicle="education"] .chronicle-dateline { display: none; }
    .archive-app .archive-viewport [data-chronicle="education"] .chronicle-record-header h3 { font-size: 19px; }
    .chronicle-record-header { padding-bottom: 4px; }
    .archive-app .archive-viewport .chronicle-passage p:not(.contour-eyebrow) { font-size: 15px; line-height: 1.2; }
  }
  @media ${NAV_COMPACT_QUERY}, ${SHORT_LANDSCAPE} {
    .chronicle-carousel {
      --gutter: 36px;
      margin-inline: calc(-1 * var(--chronicle-margin) + 2px);
      grid-template-rows: minmax(0, 1fr) 26px;
    }
  }
  @container (max-height: 172px) or (max-width: 420px) {
    .chronicle-passage { padding: 8px 12px; gap: 10px; }
    .archive-app .archive-viewport .chronicle-passage h4 { font-size: 16px; margin-bottom: 4px; }
    .archive-app .archive-viewport .chronicle-passage p:not(.contour-eyebrow) { font-size: 15px; line-height: 1.2; }
  }
  @container (max-height: 130px) or (max-width: 320px) {
    .chronicle-passage { padding: 6px 9px; gap: 7px; }
    .archive-app .archive-viewport .chronicle-carousel .chronicle-photo { flex-basis: 32%; max-height: 134px; }
    .chronicle-photo img { object-position: 55% 60%; }
    .archive-app .archive-viewport .chronicle-passage p:not(.contour-eyebrow) { font-size: 14px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .chronicle-globe, .chronicle-passage, .chronicle-glass, .chronicle-lens, .chronicle-dot,
    .archive-app .archive-viewport .chronicle-carousel .chronicle-photo { transition: none; }
  }
`;
