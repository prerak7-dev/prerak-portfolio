export const coresCompositionStyles = `
  .archive-app .archive-viewport .contour-cores {
    position: absolute; inset: 0; width: 100%; height: 100%;
    display: block; margin: 0; padding: 0; overflow: visible; pointer-events: none;
  }
  .archive-app .archive-viewport .contour-cores :is(.cores-chapter-heading, .core-detail, .core-sun, footer) {
    position: absolute; left: var(--core-left); top: var(--core-top);
    width: var(--core-width); height: var(--core-height); margin: 0;
  }
  .archive-app .archive-viewport .contour-cores .cores-chapter-heading { height: auto; }
  .archive-app .archive-viewport .cores-chapter-heading h2 { font-size: 36px; line-height: 1.15; }
  .archive-app .archive-viewport .cores-chapter-heading .cores-chapter-subtitle {
    font-size: 16px; line-height: 1.42; margin: 8px 0 0;
    text-wrap: pretty;
  }
  .archive-app .archive-viewport .contour-cores :is(.cores-chapter-subtitle, .cores-chapter-subtitle em, .core-sun-engraving, .core-moon-caption strong, .core-moon-caption small) {
    font-family: var(--font-display) !important;
  }
  .archive-app .archive-viewport .core-suns { position: absolute; inset: 0; pointer-events: none; z-index: 2; }
  .archive-app .archive-viewport .contour-cores .core-sun {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 4px; padding: 0 2px; min-height: 44px; pointer-events: auto;
    background: none; border: 0; text-decoration: none; white-space: nowrap;
  }
  .archive-app .archive-viewport .core-sun-name {
    font-family: var(--font-display) !important; font-size: 30px; font-weight: 600;
    line-height: 1.15; text-transform: uppercase; letter-spacing: 0;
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
    mask: url('${import.meta.env.BASE_URL}cinematic/painted-v1/ui/loader-brush.webp') center / 100% 100% no-repeat;
  }
  .archive-app .archive-viewport .core-sun:is(:hover, :focus-visible, [aria-expanded="true"])::after { visibility: visible; }
  .archive-app .archive-viewport .core-sun:focus-visible { outline: 1px solid var(--type-accent); outline-offset: 4px; }
  .archive-app .archive-viewport .core-detail { display: flex; flex-direction: column; pointer-events: auto; }
  .archive-app .archive-viewport .core-detail:empty { pointer-events: none; }
  .archive-app .archive-viewport .core-detail .core-detail-copy { font: 22px/1.35 var(--font-navigation); margin: 0; }

  .core-orbit, .core-orbit .core-satellites {
    position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;
  }
  .core-orbit:not([data-orbit-ready]) { visibility: hidden; }
  .core-orbit .core-satellites { list-style: none; padding: 0; margin: 0; }
  .core-orbit[data-paint-mask] .core-satellite[data-rear="true"] {
    --orbit-limb: rgb(0 0 0 / var(--orbit-reveal, 0));
    mask-image: var(--orbit-matte), linear-gradient(var(--orbit-limb), var(--orbit-limb));
    mask-position: var(--orbit-mask-x) var(--orbit-mask-y), 0 0;
    mask-size: var(--orbit-mask-width) var(--orbit-mask-height), 100% 100%;
    mask-repeat: no-repeat;
    mask-composite: add;
    mask-mode: alpha;
  }
  .core-orbit:not([data-paint-mask]) .core-satellite[data-rear="true"] { visibility: hidden; }
  .core-satellite {
    position: absolute; left: 0; top: 0;
    width: var(--orbit-width); height: var(--orbit-height);
    translate: var(--orbit-x) var(--orbit-y);
  }
  .core-satellite[data-rear="false"] { z-index: 1; }
  .archive-app .archive-viewport .core-moon-button {
    position: absolute; inset: 0; width: 100%; height: 100%;
    display: block; padding: 0; border: 0; background: none;
    color: inherit; pointer-events: auto; cursor: pointer; touch-action: manipulation;
  }
  .core-satellite[data-occluded="true"] .core-moon-button { pointer-events: none; }
  .core-orbiting-moon {
    position: absolute; left: var(--orbit-disc-x); bottom: 0;
    width: var(--orbit-size); aspect-ratio: 1;
    translate: -50% 0; scale: var(--orbit-scale);
  }
  .core-satellite[data-caption-below="true"] .core-orbiting-moon { top: 0; bottom: auto; }
  .core-orbiting-moon img { width: 100%; height: 100%; display: block; rotate: var(--orbit-turn); }
  .core-orbiting-moon:not([data-live-contour-active]) [data-current="true"] { visibility: visible; }
  .core-moon-caption {
    position: absolute; inset: 0 0 auto; height: var(--orbit-caption-height);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    text-align: center; line-height: 1; padding-bottom: 3px;
  }
  .archive-app .archive-viewport .core-moon-caption :is(strong, small) {
    color: var(--type-ink);
    text-shadow: 0 1px 2px var(--type-halo), 0 0 4px var(--type-halo);
    text-wrap: balance;
  }
  .core-satellite[data-caption-below="true"] .core-moon-caption { inset: auto 0 0; padding: 3px 0 0; }
  .core-moon-caption strong { font-size: 15px; font-weight: 600; line-height: 1.16; }
  .core-moon-caption small { font-size: 12px; line-height: 1.18; }
  .archive-app .archive-viewport .core-moon-button:is(:hover, :focus-visible, [aria-pressed="true"]) strong {
    text-decoration: underline; text-decoration-color: var(--type-accent); text-underline-offset: 2px;
  }
  .archive-app .archive-viewport .core-moon-button:focus-visible { outline: 1px solid var(--type-accent); outline-offset: 1px; }

  .archive-app .archive-viewport .contour-cores footer { width: auto; height: 44px; padding: 0; pointer-events: auto; }
  .archive-app .archive-viewport .contour-cores footer button { padding: 0; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .cores-chapter-heading h2 { font-size: 28px; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .cores-chapter-subtitle { font-size: 14px; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-sun-name { font-size: 22px; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-detail { text-align: center; gap: 8px; }
  .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-detail-copy { font-size: 17px; line-height: 1.25; }
  .contour-cores:is([data-portrait="true"], [data-short="true"]) .core-moon-caption strong { font-size: 13px; }
  .contour-cores:is([data-portrait="true"], [data-short="true"]) .core-moon-caption small { font-size: 10.5px; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-heading h2 { font-size: 22px; line-height: 1.1; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-subtitle { font-size: 11.5px; line-height: 1.32; margin-top: 4px; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .core-detail-copy { font-size: 14px; line-height: 1.25; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .core-detail { text-align: left; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] .core-sun-name { font-size: 22px; }
  .archive-app .archive-viewport .contour-cores[data-short="true"] footer { display: none; }
  @media (max-width: 360px) {
    .archive-app .archive-viewport .contour-cores[data-portrait="true"] .core-sun-name { font-size: 18px; }
    .contour-cores[data-portrait="true"] .core-moon-caption strong { font-size: 12px; }
    .contour-cores[data-portrait="true"] .core-moon-caption small { font-size: 10px; }
  }
  @media (max-width: 700px) and (orientation: landscape) {
    .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-heading h2 { font-size: 20px; }
    .archive-app .archive-viewport .contour-cores[data-short="true"] .cores-chapter-subtitle { font-size: 10.5px; line-height: 1.25; }
    .contour-cores[data-short="true"] .core-moon-caption strong { font-size: 11.5px; }
    .contour-cores[data-short="true"] .core-moon-caption small { font-size: 9.5px; }
  }
  @media (min-width: 1200px) and (min-height: 600px) {
    .archive-app .archive-viewport[data-chapter="cores"] .spatial-lore-guide .lore-parchment {
      bottom: var(--core-lore-bottom, 45vh); width: min(340px, 20vw);
      max-height: var(--core-lore-height, 200px);
    }
  }
`;
