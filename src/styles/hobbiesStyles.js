import { NAV_COMPACT_QUERY } from '../utils/homeCompositionLayout.js';
import hobbyContour from '../assets/hobby-contour.png';

export const hobbiesStyles = `
  .archive-app .archive-viewport .archive-scene:has(> .hobbies-chapter) {
    inset: 0; pointer-events: none;
  }
  .hobbies-chapter {
    --chronicle-ink: var(--type-ink);
    --chronicle-paper: var(--type-halo);
    --chronicle-accent: var(--type-accent);
    position: absolute; inset: max(124px, 15%) 10% max(84px, 14%) 31%;
    display: grid; grid-template-rows: auto minmax(0, 1fr);
    color: var(--chronicle-ink);
  }
  .hobby-heading, .hobby-sections {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
  }
  .hobby-heading { width: min(100%, 850px); margin: 0 auto; }
  .archive-app .archive-viewport .hobby-heading h2 {
    margin: 0; font: 400 48px/1.08 var(--chapter-title-font) !important;
    text-transform: none; letter-spacing: 0;
  }
  .hobby-sections { width: min(76%, 570px); }
  :is(.archive-app .archive-viewport, .text-contour-ghosts) .hobby-sections button {
    display: inline-flex; position: relative; align-items: center; justify-content: center;
    gap: 7px; padding: 0 3px; min-height: 44px; border: none;
    background: none; color: inherit; font: 400 24px/1 var(--chapter-title-font) !important;
    text-transform: none; letter-spacing: 0; cursor: pointer; pointer-events: auto;
    transition: color 300ms ease;
  }
  .hobby-sections svg { width: 18px; height: 18px; stroke-width: 1.55; }
  .hobby-sections button::after {
    content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 2px;
    background: linear-gradient(90deg, transparent, var(--chronicle-accent) 22% 78%, transparent);
    transform: scaleX(0); transition: transform 420ms ease;
  }
  .hobby-sections button[aria-pressed="true"]::after { transform: scaleX(1); }
  .hobby-sections button[aria-pressed="true"] svg, .hobby-sections button:hover svg { color: var(--chronicle-accent); }
  .hobby-gallery {
    display: grid; grid-template-rows: minmax(0, 1fr) 52px;
    margin-top: 14px; min-height: 0; container-type: size;
  }
  .hobby-fan {
    position: relative; container-type: size; width: min(100%, 188cqh, 900px);
    justify-self: center; pointer-events: auto; touch-action: pinch-zoom; overscroll-behavior: contain;
  }
  /* The rotated Hobbies shoreline sits in the bleed, outside the resting
     prints. Keep it separate from the fan's chapter and theme masks. */
  .hobby-aperture {
    --bleed: 12cqw;
    position: absolute; inset: -6cqh calc(-1 * var(--bleed));
    overflow: clip; pointer-events: none;
    mask: url('${hobbyContour}') center / 100% 100% no-repeat;
  }
  /* Keep geometry local to the fan: theme snapshots live outside the viewport. */
  .hobby-stack {
    position: absolute; inset: 6cqh var(--bleed);
    transform: translateX(0);
    transition: transform 780ms cubic-bezier(.42,.02,.18,1), visibility 0s;
  }
  .hobby-stack[aria-hidden="true"] { visibility: hidden; transition-delay: 0s, 780ms; }
  .hobby-stack[data-bank="-1"] { transform: translateX(-114%); }
  .hobby-stack[data-bank="1"] { transform: translateX(114%); }
  .hobby-fan .hobby-stack .hobby-print {
    --paper: color-mix(in srgb, var(--chronicle-paper) 91%, var(--chronicle-accent));
    --tilt: -2deg; --slide: 0%; --zoom: 1;
    position: absolute; left: 50%; top: 48%; width: min(49cqw, 93cqh, 420px);
    aspect-ratio: 1.06; box-sizing: border-box; display: grid;
    grid-template-rows: minmax(0, 1fr) max(44px, 19%); padding: clamp(6px, 1.4cqw, 13px) clamp(6px, 1.4cqw, 13px) 0;
    border: 1px solid color-mix(in srgb, var(--chronicle-accent) 72%, var(--paper));
    border-radius: 1px; color: var(--chronicle-ink);
    background: url('${import.meta.env.BASE_URL}cinematic/ui/watercolor-paper-fiber-overlay-v1.webp') center/370px var(--paper);
    background-blend-mode: soft-light; box-shadow: 0 10px 22px #0004, 0 2px 4px #0003;
    transform: translate(-50%, -50%) translateX(var(--slide)) rotate(var(--tilt)) scale(var(--zoom));
    transition: transform 740ms cubic-bezier(.23,.68,.19,1), filter 540ms ease, z-index 600ms ease;
    cursor: zoom-in; pointer-events: auto; z-index: 3; touch-action: pinch-zoom;
  }
  .hobby-fan .hobby-stack .hobby-print[data-side="-1"] { --slide: -52%; --tilt: -13deg; }
  .hobby-fan .hobby-stack .hobby-print[data-side="1"] { --slide: 52%; --tilt: 12deg; }
  .hobby-fan .hobby-stack .hobby-print:not([data-side="0"]) {
    z-index: 1; --zoom: .8; cursor: pointer; filter: saturate(.7) brightness(.82);
  }
  .hobby-image { display: block; min-height: 0; position: relative; overflow: hidden; }
  .hobby-image img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .hobby-image svg {
    position: absolute; bottom: 0; right: 0; padding: 5px; box-sizing: border-box;
    width: 25px; height: 25px; color: #fff; background: #0009;
    opacity: 0; transition: opacity .35s ease;
  }
  .hobby-print[data-side="0"] .hobby-image svg { opacity: 1; }
  .hobby-fan .hobby-stack .hobby-print .hobby-caption {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    text-align: left; font: italic var(--caption-size, 17px)/1.18 Georgia, serif !important;
    transition: opacity 280ms ease 200ms;
  }
  .hobby-fan .hobby-stack .hobby-print:not([data-side="0"]) .hobby-caption { opacity: 0; transition-delay: 0s; }
  .hobby-caption svg { width: 21px; height: 21px; flex: none; stroke-width: 1.4; color: var(--chronicle-accent); }
  .archive-app .archive-viewport .hobby-controls {
    justify-self: center; margin: 0; grid-template: 1fr / 46px auto 46px;
    gap: 10px; pointer-events: auto;
  }
  .hobby-controls .chronicle-dots { grid-column: auto; }
  .archive-app .archive-viewport .hobbies-chapter button:focus-visible {
    outline: 2px solid var(--chronicle-accent); outline-offset: 3px;
  }
  .hobby-viewer figure { margin: 0; touch-action: pinch-zoom; }
  .hobby-viewer figure img { width: min(90vw, 80dvh * 1.34, 720px); max-height: 80dvh; }
  .hobby-viewer figcaption { padding-top: 12px; color: white; text-align: center; font: italic 17px/1.25 Georgia, serif; }
  @media (hover: hover) and (pointer: fine) {
    .hobby-fan .hobby-stack .hobby-print[data-side="0"]:hover { --tilt: 0deg; --zoom: 1.025; }
    .hobby-fan .hobby-stack .hobby-print:not([data-side="0"]):hover { --zoom: .85; filter: none; }
  }
  @container (max-width: 550px) {
    .hobby-caption { --caption-size: 14px; }
    .hobby-caption svg { width: 16px; height: 16px; }
  }
  @container (max-height: 215px) or (max-width: 285px) {
    .hobby-fan .hobby-stack .hobby-print .hobby-caption { --caption-size: 12px; }
    .hobby-caption svg { display: none; }
  }
  @media (orientation: landscape) and (min-width: 1101px) and (min-height: 601px) and (pointer: fine) {
    .archive-app .archive-viewport[data-chapter="personal"] .spatial-lore-guide:not(.is-collapsed) {
      --lore-dock-bottom: 4dvh;
      --lore-avatar-size: 72px;
    }
    .archive-app .archive-viewport[data-chapter="personal"] .spatial-lore-guide .lore-parchment {
      right: calc(var(--lore-dock-right) + var(--lore-avatar-size));
      bottom: var(--lore-dock-bottom); width: min(315px, 20vw);
    }
  }
  @media (max-width: 1150px) {
    .hobby-sections { gap: 4px; }
    :is(.archive-app .archive-viewport, .text-contour-ghosts) .hobby-sections button { font-size: 19px !important; gap: 4px; }
    .archive-app .archive-viewport .hobby-heading h2 { font-size: 36px !important; }
  }
  @media (orientation: landscape) and (max-width: 880px) {
    .archive-app .archive-viewport .hobby-heading h2 { font-size: 29px !important; }
    .hobby-sections svg { display: none; }
    :is(.archive-app .archive-viewport, .text-contour-ghosts) .hobby-sections button { font-size: 17px !important; padding: 0; }
  }
  @media (orientation: landscape) and (max-height: 600px) {
    .hobbies-chapter { inset: 76px 12% 40px 36%; }
    .hobby-heading { max-width: 590px; }
    .hobby-gallery { grid-template-rows: 1fr; margin: 0; }
    .hobby-fan { width: min(100%, 180cqh); }
    .hobby-fan .hobby-stack .hobby-print[data-side="-1"] { --slide: -38%; }
    .hobby-fan .hobby-stack .hobby-print[data-side="1"] { --slide: 38%; }
    .archive-app .archive-viewport .hobby-controls {
      position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%);
      width: min(calc(100% + 26px), 195cqh); display: flex; justify-content: space-between;
      pointer-events: none;
    }
    .hobby-controls .chronicle-dots { display: none; }
    .archive-app .archive-viewport .hobby-controls .chronicle-arrow { width: 42px; }
    .hobby-caption { --caption-size: 13px; }
    .hobby-caption svg { display: none; }
  }
  @media (orientation: landscape) and (max-width: 700px) {
    .hobbies-chapter { right: 17%; }
    .hobby-heading { gap: 6px; }
    .archive-app .archive-viewport .hobby-heading h2 { font-size: 25px !important; }
    :is(.archive-app .archive-viewport, .text-contour-ghosts) .hobby-sections button { font-size: 15px !important; }
  }
  @media ${NAV_COMPACT_QUERY} {
    .hobbies-chapter { inset: calc(var(--mobile-nav-top, 130px) + 78px) 4% max(102px, 14%) 4%; }
    .hobby-heading { flex-direction: column; gap: 3px; }
    .hobby-sections { width: min(100%, 500px); }
    :is(.archive-app .archive-viewport, .text-contour-ghosts) .hobby-sections button { font-size: 19px !important; }
    .hobby-gallery { margin-top: 6px; }
    .hobby-aperture { --bleed: 4cqw; }
    .hobby-fan .hobby-stack .hobby-print { width: min(63cqw, 90cqh, 410px); }
    .hobby-fan .hobby-stack .hobby-print[data-side="-1"] { --slide: -23%; }
    .hobby-fan .hobby-stack .hobby-print[data-side="1"] { --slide: 23%; }
  }
  @media (orientation: portrait) and (max-width: 460px) {
    .hobby-sections svg { width: 14px; height: 14px; }
    :is(.archive-app .archive-viewport, .text-contour-ghosts) .hobby-sections button { font-size: 17px !important; gap: 3px; padding: 0; }
  }
  @media (orientation: portrait) and (max-width: 360px) {
    .hobby-sections svg { display: none; }
  }
  @media (orientation: portrait) and (max-height: 710px) {
    .hobbies-chapter { top: calc(var(--mobile-nav-top, 130px) + 64px); bottom: 76px; }
    .hobby-heading { gap: 0; }
    .archive-app .archive-viewport .hobby-heading h2 { font-size: 28px !important; }
    .hobby-gallery { margin-top: 0; grid-template-rows: 1fr 42px; }
    .hobby-caption { --caption-size: 13px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .hobby-stack { transition: none; }
    .hobby-fan .hobby-stack .hobby-print, .hobby-fan .hobby-stack .hobby-print .hobby-caption,
    .hobby-image svg, .hobby-sections button::after { transition: none; }
  }
`;
