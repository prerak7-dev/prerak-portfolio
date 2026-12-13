import { celestialMist } from './celestialMist.js';

export const coresCompositionStyles = `
  .archive-app .archive-viewport .contour-cores {
    --core-ink: var(--type-ink);
    --core-paper: var(--type-halo);
    --core-mist: color-mix(in srgb, var(--core-paper) 92%, var(--type-ink));
    position: absolute; inset: 0; width: 100%; height: 100%;
    display: block; margin: 0; padding: 0; overflow: visible; pointer-events: none;
  }
  .archive-app .archive-viewport .contour-cores :is(.cores-chapter-heading, .core-detail, .core-sun, footer) {
    position: absolute; left: var(--core-left); top: var(--core-top);
    width: var(--core-width); height: var(--core-height); margin: 0;
  }
  .archive-app .archive-viewport .contour-cores :is(.cores-chapter-heading, .core-detail) { height: auto; }
  .archive-app .archive-viewport .contour-cores :is(.core-ink-wash, footer) { isolation: isolate; z-index: 4; }
  .core-ink-wash > .core-mist-veil {
    position: absolute; inset: -39px -76px -44px -62px; z-index: -1; pointer-events: none;
    background: ${celestialMist('var(--core-mist)').join(',')};
    background-size: 90% 83%; background-position: center; background-repeat: no-repeat;
    filter: blur(9px);
  }
  .archive-app .archive-viewport .contour-cores :is(.core-ink-wash h2, .core-ink-wash h3, .core-ink-wash p, .core-sun-name) {
    color: var(--core-ink) !important; text-shadow: none !important;
    -webkit-text-fill-color: currentColor !important;
  }
  .archive-app .archive-viewport .cores-chapter-heading h2 { font-size: 41px; line-height: 1.12; }
  .archive-app .archive-viewport .cores-chapter-heading .cores-chapter-subtitle {
    font-size: 15px; font-weight: 450; line-height: 1.56; margin: 8px 0 0;
    text-wrap: pretty;
  }
  .archive-app .archive-viewport .contour-cores :is(.cores-chapter-subtitle, .cores-chapter-subtitle em, .core-detail-copy) {
    font-family: system-ui, sans-serif !important;
  }
  .archive-app .archive-viewport .contour-cores .core-sun-engraving {
    font-family: var(--font-display) !important;
  }
  .archive-app .archive-viewport .core-suns { position: absolute; inset: 0; pointer-events: none; z-index: 2; }
  .archive-app .archive-viewport .contour-cores .core-sun {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 4px; padding: 0 2px; min-height: 44px; pointer-events: auto;
    background: none; border: 0; text-decoration: none; white-space: nowrap;
    overflow: visible; cursor: pointer; touch-action: manipulation;
  }
  .contour-cores .core-sun-face {
    position: absolute; left: var(--core-face-left); top: var(--core-face-top);
    width: var(--core-face-width, 0px); height: var(--core-face-height, 0px);
    clip-path: inset(0 0 var(--core-face-cut, 0px) 0); pointer-events: none;
  }
  .contour-cores .core-sun-face::before {
    content: ''; position: absolute; inset: 0; clip-path: ellipse(50% 50%); pointer-events: auto;
  }
  .archive-app .archive-viewport .core-sun-name {
    position: relative; isolation: isolate;
    font-family: var(--font-display) !important; font-size: 30px; font-weight: 600;
    line-height: 1.15; text-transform: uppercase; letter-spacing: 0;
  }
  .archive-app .archive-viewport .core-sun-name > [data-contour-visual]:not(.core-mist-veil) { font: inherit !important; }
  .core-sun-name > .core-mist-veil {
    position: absolute; inset: -8px -20px; z-index: -1; pointer-events: none;
    background: radial-gradient(ellipse, color-mix(in srgb, var(--core-mist) 85%, transparent) 14%, transparent 72%);
    filter: blur(5px);
  }
  .archive-app .archive-viewport .core-sun-engraving {
    position: absolute; left: var(--core-left); top: var(--core-top);
    translate: -50% -50%;
    color: #38261d;
    text-shadow: 0 -1px 0 #110d0b80, 0 1px 0 #fff4dfb8;
    font: 700 var(--core-size)/1 var(--font-display);
    text-transform: uppercase; white-space: nowrap;
  }
  .archive-app .archive-viewport .core-sun::after {
    content: ''; position: absolute; top: calc(100% - 3px); left: calc(50% - 18px);
    width: 36px; height: 3px; background: var(--type-accent); visibility: hidden;
  }
  .archive-app .archive-viewport .core-sun:is(:hover, :focus-visible, [aria-expanded="true"])::after { visibility: visible; }
  .archive-app .archive-viewport .core-sun:focus-visible { outline: 1px solid var(--type-accent); outline-offset: 4px; }
  .archive-app .archive-viewport .core-detail { display: flex; flex-direction: column; pointer-events: auto; }
  .archive-app .archive-viewport .core-detail:empty { pointer-events: none; }
  .archive-app .archive-viewport .core-detail .core-detail-copy { font-size: 16px; font-weight: 450; line-height: 1.5; margin: 0; }

  .core-atlas, .core-atlas .core-satellites {
    position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;
  }
  .core-atlas {
    z-index: 3; translate: var(--atlas-depth-x, 0px) var(--atlas-depth-y, 0px);
  }
  .contour-cores[data-portrait="true"] .core-atlas {
    translate: calc(var(--atlas-depth-x, 0px) * .65) calc(var(--atlas-depth-y, 0px) * .65);
  }
  .core-atlas:not([data-atlas-ready]) { visibility: hidden; }
  .core-atlas .core-satellites { list-style: none; padding: 0; margin: 0; }
  .core-satellite {
    position: absolute; left: var(--core-left); top: var(--core-top);
    width: var(--core-hit); height: var(--core-hit);
    translate: -50% -50%;
  }
  .archive-app .archive-viewport .core-moon-button {
    position: absolute; inset: 0; width: 100%; height: 100%;
    display: block; padding: 0; border: 0; background: none;
    color: inherit; pointer-events: auto; cursor: pointer; touch-action: manipulation;
  }
  .contour-cores .core-moon-paths { position: absolute; width: 0; height: 0; pointer-events: none; }
  .core-moon-assembly {
    position: absolute; left: 50%; top: 50%; pointer-events: none;
    width: var(--core-halo); aspect-ratio: 1;
    translate: calc(-50% + var(--moon-bob-x, 0px)) calc(-50% + var(--moon-bob-y, 0px));
    transition: scale 360ms cubic-bezier(.2,.7,.25,1);
  }
  .core-atlas-moon {
    position: absolute; left: 50%; top: 50%; translate: -50% -50%;
    width: var(--core-size); aspect-ratio: 1;
  }
  .contour-cores .core-moon-caption {
    position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible;
    fill: var(--core-ink); stroke: var(--core-paper); stroke-width: 1.4px;
    paint-order: stroke fill; stroke-linejoin: round;
    font: 700 var(--core-label-size)/1 var(--font-display); text-transform: uppercase;
  }
  .core-moon-caption-greek { font-size: var(--core-greek-size); }
  .core-atlas-moon img { width: 100%; height: 100%; display: block; rotate: var(--moon-turn); }
  .core-atlas-moon:not([data-live-contour-active]) [data-current="true"] { visibility: visible; }
  @media (hover: hover) and (pointer: fine) {
    .core-moon-button:hover .core-moon-assembly { scale: 1.10; }
  }
  .core-moon-button:focus-visible .core-moon-assembly { scale: 1.10; }
  .archive-app .archive-viewport .core-moon-button:focus-visible { outline: 1px solid var(--type-accent); outline-offset: 2px; border-radius: 50%; }
  @media (prefers-reduced-motion: reduce) {
    .contour-cores[data-portrait] .core-atlas { translate: none; }
    .core-moon-assembly { transition: none; }
  }

  .archive-app .archive-viewport .contour-cores footer { width: auto; height: 44px; padding: 0; pointer-events: auto; }
  .archive-app .archive-viewport .contour-cores footer button { padding: 0; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .cores-chapter-heading h2 { font-size: 31px; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .cores-chapter-subtitle { font-size: 14px; line-height: 1.48; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-sun-name { font-size: 22px; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-detail { text-align: center; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-detail-copy { font-size: 15px; line-height: 1.35; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-heading h2 { font-size: 25px; line-height: 1.1; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-subtitle { font-size: 12px; line-height: 1.36; margin-top: 5px; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .core-detail-copy { font-size: 13px; line-height: 1.25; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .core-detail { text-align: left; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .core-sun-name { font-size: 22px; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] footer { display: none; }
  @media (max-width: 360px) {
    .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-sun-name { font-size: 18px; }
  }
  @media (max-width: 700px) and (orientation: landscape) {
    .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-heading h2 { font-size: 20px; }
    .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-subtitle { font-size: 11px; line-height: 1.32; }
  }
  @media (min-width: 1200px) and (min-height: 600px) {
    .archive-app .archive-viewport[data-chapter="cores"] .spatial-lore-guide .lore-parchment {
      bottom: var(--core-lore-bottom, 45vh); width: min(340px, 20vw);
      max-height: var(--core-lore-height, 200px);
    }
  }
`;
