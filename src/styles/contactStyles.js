import shoreArt from '../assets/contact/wayfarer.webp';
import shoreGlow from '../assets/contact/light.webp';
import { PORTRAIT_ARTWORK_QUERY } from '../data/cinematicViewport.js';

export const contactStyles = `
  .archive-app .archive-viewport .archive-scene:has(> .contact-outpost),
  .contact-outpost, .contact-atlas {
    position: absolute; inset: 0; pointer-events: none;
  }
  .contact-atlas {
    --plate-left: 0px; --plate-top: 0px; --plate-width: 100vw; --plate-height: 100dvh;
    --beacon-x: calc(var(--plate-left) + var(--plate-width) * .1253);
    --beacon-y: calc(var(--plate-top) + var(--plate-height) * .70616);
    --flight-height: calc(var(--plate-top) + var(--plate-height) * .462);
    --reader-x: calc(var(--plate-left) + var(--plate-width) * .825);
    --reader-y: calc(var(--plate-top) + var(--plate-height) * .767);
  }
  @media ${PORTRAIT_ARTWORK_QUERY} {
    .contact-atlas {
      --beacon-x: calc(var(--plate-left) + var(--plate-width) * .1911);
      --beacon-y: calc(var(--plate-top) + var(--plate-height) * .74042);
      --flight-height: calc(var(--plate-top) + var(--plate-height) * .60);
      --reader-x: calc(var(--plate-left) + var(--plate-width) * .829);
      --reader-y: calc(var(--plate-top) + var(--plate-height) * .829);
    }
  }
  .artifact-link {
    position: absolute; display: block; pointer-events: auto; touch-action: manipulation;
    translate: calc(var(--contact-depth-x, 0px) * var(--depth)) calc(var(--contact-depth-y, 0px) * var(--depth));
    color: var(--type-ink); min-width: 44px; min-height: 44px;
  }
  .artifact-body, .shore-subject { position: absolute; inset: 0; display: block; }
  .shore-light {
    position: absolute; left: 50%; top: 50%; width: 145%; aspect-ratio: 1; translate: -50% -50%;
    pointer-events: none;
    mask-image: radial-gradient(closest-side, black 29%, #0008 49%, #0002 73%, transparent 96%);
    background: url("${shoreGlow}") center / 126% no-repeat;
    animation: shoreGlint var(--period, 5s) ease-in-out infinite;
    transition: scale .65s ease;
  }
  .shore-light::before {
    content: ''; position: absolute; inset: var(--heart, 35%); border-radius: 50%;
    background: url("${shoreGlow}") center / 220% no-repeat;
    box-shadow: inset -1px 0 2px #fffef1, inset 3px -2px 6px #ad581d66, 0 0 6px #fff4b9, 0 0 14px #f99528;
  }
  .archive-viewport[class*="-light"] .shore-light { filter: saturate(1.48) contrast(1.1); }
  .shore-reader .shore-light::before { display: none; }
  .shore-star {
    --depth: -.09; left: 63%; top: 15%; width: clamp(54px, 9dvh, 106px);
    aspect-ratio: 1; transform: translate(-50%, -50%);
  }
  .shore-beacon {
    --depth: 1.03; left: var(--beacon-x); top: var(--beacon-y);
    width: clamp(44px, 6dvh, 82px); aspect-ratio: 1; transform: translate(-50%,-50%);
  }
  .shore-beacon .shore-light {
    width: 110%; --heart: 43%; animation: beaconPulse 6.8s ease-in-out -2s infinite;
    transform-origin: center;
    background: radial-gradient(closest-side, #fff9dd 5%, #ffd79891 24%, transparent 78%);
  }
  .shore-beacon .shore-light::before {
    box-shadow: 0 0 3px #fff4cb, 0 0 10px var(--traveler-aura);
  }
  .shore-star .contact-sun {
    filter: saturate(.74) contrast(1.14) brightness(.91);
  }
  @keyframes beaconPulse {
    0%,100% { opacity: .76; transform: scale(.9); }
    50% { opacity: 1; transform: scale(1.08); }
  }
  .shore-reader {
    --depth: 1.03; --step: clamp(70px, 12.5dvh, 166px); height: var(--step); aspect-ratio: 46 / 73;
    left: min(calc(100% - 21px),var(--reader-x)); top: min(98%,var(--reader-y)); transform: translate(-76%,-100%);
  }
  .shore-reader .artifact-body { inset: -50%; overflow: clip; pointer-events: none; }
  .shore-reader .shore-subject {
    inset: auto auto 21% 12%; width: 84%; aspect-ratio: 1;
    transform-origin: 50% 94%; scale: 1 .8;
    background: url("${shoreArt}") 50% 100% / 300% 200% no-repeat;
  }
  .shore-reader .shore-light { top: 25%; left: 42%; width: 30%; opacity: .27; animation: none; }
  .shore-courier {
    --depth: .32; left: 41%; top: clamp(43%, var(--flight-height), 49%);
    width: clamp(96px, min(18dvh, 15vw), 202px); aspect-ratio: 2.35;
    transform: translate(-50%,-50%);
  }
  .courier-flight {
    position: absolute; inset: 0; pointer-events: none;
    transform-origin: 66% 50%;
  }
  .courier-glide {
    position: absolute; width: 140%; height: auto; aspect-ratio: 7 / 8; top: 50%; left: -20%;
    translate: 0 -52%; pointer-events: none;
    filter: drop-shadow(0 0 4px color-mix(in srgb, var(--traveler-aura) 55%, transparent));
    transition: filter 1.2s ease;
  }
  .archive-viewport[class*="-light"] .courier-glide {
    filter: contrast(1.18) saturate(1.18) brightness(.83) drop-shadow(0 2px 2px #30233730);
  }
  .courier-reflection {
    position: absolute; left: -20%; top: 110%; width: 140%; height: 42%;
    filter: blur(.6px) drop-shadow(0 1px 2px var(--traveler-aura));
    opacity: .48; pointer-events: none;
    transition: opacity .7s ease;
  }
  .archive-viewport[data-chapter-copy-phase="exiting"] .courier-reflection { opacity: 0; }
  .archive-viewport[class*="-light"] .courier-reflection {
    filter: blur(.6px) brightness(.7);
  }
  @media (prefers-reduced-motion: no-preference) {
    .archive-viewport[data-chapter-copy-phase="entering"]:not([data-chapter-copy-ready]) .courier-flight {
      transform: translateX(-66vw);
    }
  }
  @keyframes shoreGlint {
    0%,100% { opacity: .78; transform: scale(.86) rotate(-6deg); }
    42%,72% { opacity: 1; transform: scale(1.06) rotate(5deg); }
    58% { opacity: .89; transform: scale(.96); }
  }
  .artifact-caption {
    position: absolute; top: 100%; left: 50%; transform: translateX(-50%);
    display: grid; justify-items: center; width: max-content; padding: 9px 8px 5px;
    color: var(--type-ink); white-space: nowrap;
    text-shadow: 0 1px 3px var(--type-halo), 0 0 7px var(--type-halo);
  }
  .artifact-mist {
    position: absolute; inset: -15% -22%; z-index: -1; pointer-events: none;
    background: var(--type-halo); mask-image: radial-gradient(ellipse, black 18%, transparent 70%);
  }
  .artifact-caption .artifact-title {
    display: flex; align-items: center; gap: 7px; font: 400 27px/1.1 'American Text', Georgia, serif !important;
  }
  .artifact-title svg { width: 15px; height: 15px; stroke-width: 1.5; }
  .artifact-link:focus-visible { outline: none; }
  .artifact-link:focus-visible .artifact-title { text-decoration: underline; text-underline-offset: 4px; }
  .artifact-link:is(:hover,:focus-visible) .shore-light { scale: 1.24; }
  .shore-reader .artifact-caption, .shore-beacon .artifact-caption, .shore-star .artifact-caption {
    top: 44%; transform: translateY(-50%); left: 98%;
  }
  .shore-reader .artifact-caption { left: auto; right: 91%; top: 32%; }
  .shore-beacon .artifact-caption { top: 86%; left: max(98%, calc(40px - var(--beacon-x))); }
  .shore-courier .artifact-caption { top: 140%; left: 61%; }
  .shore-courier .artifact-title { font-size: 22px !important; }
  @media (max-width: 1150px), (max-height: 730px) {
    .artifact-caption .artifact-title { font-size: 22px !important; }
    .artifact-caption { padding: 5px; }
  }
  @media (orientation: landscape) and (max-height: 600px) {
    .archive-app .archive-viewport .contact-outpost .scene-chapter-title { top: 35%; }
    .shore-star { top: 18%; left: 67%; }
    .shore-star .artifact-caption { left: auto; right: 98%; }
    .shore-courier { top: 56%; width: clamp(68px, 21dvh, 96px); }
    .artifact-caption .artifact-title { font-size: 18px !important; gap: 4px; }
    .artifact-title svg { width: 13px; height: 13px; }
  }
  @media (orientation: portrait) {
    .shore-star { top: 40%; left: 62%; }
    .shore-courier { width: clamp(86px, 25dvw, 148px); left: 30%; top: clamp(58%, var(--flight-height), 62%); }
    .shore-courier .artifact-caption { top: 136%; left: 72%; }
    .shore-courier .artifact-title { font-size: 17px !important; }
    .shore-reader { --step: clamp(72px, 12dvh, 136px); }
    .shore-reader .artifact-caption { top: -14%; right: 30%; transform: translate(25%, -50%); }
    .shore-beacon .artifact-caption { top: 48%; transform: translateY(-50%); }
    .artifact-caption .artifact-title { font-size: 19px !important; gap: 4px; }
  }
  @media (orientation: portrait) and (max-height: 695px) {
    .archive-app .archive-viewport .contact-outpost .scene-chapter-title { top: calc(var(--mobile-nav-top, 130px) + 70px); }
    .shore-star { left: 62%; top: 46%; }
    .shore-courier { left: 23%; width: 82px; }
    .shore-courier .artifact-caption { top: 58%; left: 94%; transform: translateY(-50%); }
    .shore-courier .artifact-title { font-size: 15px !important; }
    .archive-app .archive-viewport[data-chapter="contact"] .spatial-lore-guide.is-collapsed {
      --lore-dock-bottom: max(8px, env(safe-area-inset-bottom));
    }
    .shore-beacon .artifact-caption { top: 73%; }
  }
  @media (prefers-reduced-motion: reduce) {
    .shore-subject, .shore-light { animation: none !important; }
  }
`;
