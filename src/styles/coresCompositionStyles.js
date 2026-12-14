import { celestialMist } from './celestialMist.js';

export const coresCompositionStyles = `
  .archive-app .archive-viewport .contour-cores {
    --core-ink: var(--type-ink);
    --core-paper: var(--type-halo);
    --core-mist: color-mix(in srgb, var(--core-paper) 92%, var(--type-ink));
    --core-heading-font: var(--chapter-title-font);
    --core-script-font: 'Eutemia', Georgia, serif;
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
  .archive-app .archive-viewport .cores-chapter-heading .cores-heading-line { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .archive-app .archive-viewport .cores-chapter-heading h2 {
    font: 400 48px/1.05 var(--core-heading-font) !important; text-transform: none; letter-spacing: 0; margin: 0;
  }
  .archive-app .archive-viewport .cores-chapter-heading .cores-chapter-subtitle {
    font: 400 30px/1.34 var(--core-script-font) !important;
    font-synthesis: none; text-transform: none; letter-spacing: 0; margin: var(--core-intro-gap, 10px) 0 0;
    text-wrap: pretty; overflow-wrap: normal;
  }
  .archive-app .archive-viewport .contour-cores .cores-chapter-subtitle em {
    font: inherit !important; color: inherit;
  }
  .archive-app .archive-viewport .contour-cores .core-detail :is(p, cite, blockquote) { font-family: system-ui, sans-serif !important; }
  .contour-cores :is(.cores-intro-pages, .cores-intro-compact) { display: none; }
  .archive-app .archive-viewport .contour-cores:is([data-short="true"], [data-portrait="true"]) .cores-intro-full { display: none; }
  .contour-cores:is([data-short="true"], [data-portrait="true"]) .cores-intro-compact { display: block; }
  .contour-cores:is([data-short="true"], [data-portrait="true"]) .cores-intro-pages { display: flex; flex: none; pointer-events: auto; }
  .contour-cores[data-portrait="true"] .cores-intro-compact .cores-chapter-subtitle { min-block-size: 3lh; }
  .contour-cores .cores-intro-pages button {
    width: 44px; height: 44px; padding: 0; color: var(--core-ink); background: transparent;
    border: 0; display: grid; place-items: center; cursor: pointer; touch-action: manipulation;
  }
  .contour-cores .cores-intro-pages button:disabled { opacity: .26; cursor: default; }
  .contour-cores .cores-intro-pages button:focus-visible { outline: 1px solid var(--core-ink); outline-offset: -4px; }
  .contour-cores .cores-intro-pages svg { width: 19px; height: 19px; }
  .archive-app .archive-viewport .contour-cores .core-sun-engraving {
    font-family: var(--core-script-font) !important;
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
    font-family: var(--core-heading-font) !important; font-size: 31px; font-weight: 400;
    line-height: 1.15; text-transform: none; letter-spacing: 0;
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
    font: 400 var(--core-size)/1 var(--core-script-font);
    text-transform: none; white-space: nowrap;
  }
  .archive-app .archive-viewport .core-sun::after {
    content: ''; position: absolute; top: calc(100% - 3px); left: calc(50% - 18px);
    width: 36px; height: 3px; background: var(--type-accent); visibility: hidden;
  }
  .archive-app .archive-viewport .core-sun:is(:hover, :focus-visible, [aria-expanded="true"])::after { visibility: visible; }
  .archive-app .archive-viewport .core-sun:focus-visible { outline: 1px solid var(--type-accent); outline-offset: 4px; }
  .archive-app .archive-viewport .core-detail { display: grid; gap: 5px; pointer-events: none; }
  .core-reading-layer { display: contents; }
  .core-detail > .core-mist-veil {
    --reading-mist: color-mix(in srgb, var(--core-paper) 96%, transparent);
    inset: -27px -39px -30px -36px;
    filter: none;
    background:
      radial-gradient(ellipse 49% 36% at 50% 37%, var(--reading-mist) 47%, transparent 100%),
      radial-gradient(ellipse 49% 36% at 50% 63%, var(--reading-mist) 46%, transparent 100%),
      radial-gradient(ellipse 39% 43% at 41% 52%, color-mix(in srgb, var(--core-paper) 58%, transparent) 33%, transparent 100%);
  }
  .core-detail-heading { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 10px; }
  .archive-app .archive-viewport .contour-cores .core-detail-heading h3 {
    font: 400 23px/1.1 var(--core-heading-font) !important; margin: 0; text-transform: none;
  }
  .archive-app .archive-viewport .contour-cores .core-detail-greek {
    font: 400 22px/1.15 var(--core-script-font) !important; color: var(--core-ink);
  }
  .archive-app .archive-viewport .contour-cores .core-detail :is(.core-detail-copy, .core-detail-quote, .core-detail-credit) {
    color: var(--core-ink); margin: 0; text-transform: none; font-size: 14px; line-height: 1.38;
    text-shadow: none; -webkit-text-fill-color: currentColor;
  }
  .archive-app .archive-viewport .contour-cores .core-detail-quote { font-style: italic; }
  .archive-app .archive-viewport .contour-cores .core-detail .core-detail-credit { font-size: 11px; }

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
    font: 400 var(--core-label-size)/1 var(--core-heading-font); text-transform: none;
    opacity: var(--core-caption-opacity, 1);
  }
  .contour-cores .core-moon-caption :is(text, textPath) { font-family: var(--core-heading-font) !important; }
  .contour-cores .core-moon-caption :is(.core-moon-caption-greek, .core-moon-caption-greek textPath) {
    font: 400 var(--core-greek-size)/1 var(--core-script-font) !important;
  }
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
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .cores-chapter-heading h2 { font-size: 36px !important; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .cores-chapter-heading .cores-chapter-subtitle { font-size: 28px !important; line-height: 1.26 !important; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-sun-name { font-size: 22px; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-detail { top: auto; bottom: 76px; text-align: center; }
  .contour-cores[data-portrait="true"] .core-detail-heading { justify-content: center; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-heading h2 { font-size: 27px !important; line-height: 1.1; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-heading .cores-chapter-subtitle { font-size: 24px !important; line-height: 1.2 !important; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .core-detail :is(.core-detail-copy, .core-detail-quote) { font-size: 13px; line-height: 1.3; }
  .archive-app .archive-viewport .contour-cores[data-short="true"][data-portrait="false"] .core-detail {
    top: auto; bottom: 100px; width: min(340px, 48vw); text-align: left;
  }
  .contour-cores[data-short="true"][data-portrait="false"] .core-reading-layer {
    position: absolute; inset: 0 auto 0 0; width: min(365px, 52vw); display: block; z-index: 4;
  }
  .contour-cores[data-short="true"][data-portrait="false"] .core-reading-layer[data-open="true"] .cores-chapter-heading {
    visibility: hidden;
  }
  .contour-cores:is([data-short="true"], [data-portrait="true"]) .core-detail > .core-mist-veil { inset-inline: -26px; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .core-sun-name { font-size: 22px; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] footer { display: none; }
  @media (max-width: 600px) and (orientation: portrait) {
    .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-detail {
      left: max(20px, env(safe-area-inset-left)); width: calc(100% - 96px); text-align: left;
    }
    .contour-cores[data-portrait="true"] .core-detail-heading { justify-content: flex-start; }
  }
  @media (max-width: 360px) {
    .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-sun-name { font-size: 18px; }
  }
  @media (max-width: 700px) and (orientation: landscape) {
    .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-heading h2 { font-size: 23px !important; }
    .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-heading .cores-chapter-subtitle { font-size: 22px !important; }
  }
  @media (min-width: 1200px) and (min-height: 600px) {
    .archive-app .archive-viewport[data-chapter="cores"] .spatial-lore-guide .lore-parchment {
      bottom: var(--core-lore-bottom, 45vh); width: min(340px, 20vw);
      max-height: var(--core-lore-height, 200px);
    }
  }
`;
