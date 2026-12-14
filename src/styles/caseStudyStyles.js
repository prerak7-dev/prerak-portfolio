export const caseStudyStyles = `
  @property --case-moon-turn {
    syntax: '<angle>';
    inherits: true;
    initial-value: 0deg;
  }
  .archive-viewport .case-study-orbit {
    --case-top: max(106px, 14vh);
    --case-bottom: max(110px, 15vh);
    --engraved-ink: #fff2dc;
    --engraved-muted: #e7d7bf;
    --engraved-line: #e8c69369;
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .case-study-orbit[data-light="true"] {
    --engraved-ink: #252622;
    --engraved-muted: #433a2c;
    --engraved-line: #55452c5e;
  }
  .case-project-dock {
    position: absolute;
    top: var(--case-top);
    left: max(28px, 4.3vw);
    width: min(23vw, 270px);
    pointer-events: auto;
  }
  .archive-viewport .case-project-dock h2 {
    margin: 0 0 20px;
    font: 400 38px/1.06 var(--chapter-title-font);
    letter-spacing: 0;
    text-transform: none;
  }
  .case-project-orbits {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    justify-items: start;
  }
  .archive-viewport .case-project-satellite {
    --mini-start: -20deg;
    --mini-period: 38s;
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 7px;
    width: min(100%, 185px);
    min-height: 88px;
    padding: 4px 5px 6px;
    color: var(--ink);
    background: transparent;
    border: 0;
    text-align: center;
    cursor: pointer;
    touch-action: manipulation;
    translate: var(--project-travel-x, 0px) var(--project-travel-y, 0px);
  }
  .case-project-satellite:nth-child(2) { --mini-start: 108deg; --mini-period: 45s; }
  .case-project-satellite:nth-child(3) { --mini-start: 205deg; --mini-period: 34s; }
  .case-miniature {
    position: relative;
    display: grid; place-items: center;
    width: 61px; aspect-ratio: 1;
    border-radius: 50%;
    scale: var(--project-idle-scale, 1);
    transform-origin: center bottom;
    animation: caseSatelliteDrift 7.6s ease-in-out var(--mini-drift-delay, 0s) infinite,
      caseSatelliteTurn var(--mini-period) linear infinite;
  }
  .case-project-satellite:nth-child(2) .case-miniature { --mini-drift-delay: -2.4s; }
  .case-project-satellite:nth-child(3) .case-miniature { --mini-drift-delay: -4.9s; }
  .case-miniature img {
    display: block; width: 100%; height: 100%; object-fit: contain;
    transform: rotate(calc(var(--mini-start) + var(--case-moon-turn, 0deg)));
  }
  .case-miniature-skin { position: absolute; inset: 0; visibility: hidden; }
  .case-miniature:not([data-live-contour-active]) .case-miniature-skin[data-current="true"],
  .case-miniature-skin[data-live-contour-role] { visibility: visible; }
  .case-miniature-skin[data-live-contour-role="incoming"] { z-index: 1; }
  .case-miniature-skin[data-light="true"] img { filter: contrast(1.10) saturate(1.14); }
  .archive-viewport .case-project-name {
    font: 600 17px/1.13 var(--font-display);
    text-wrap: balance;
    overflow-wrap: anywhere;
    text-transform: uppercase;
  }
  .case-project-satellite:is(:hover, [aria-pressed="true"]) .case-project-name {
    text-decoration: underline;
    text-underline-offset: 5px;
    text-decoration-thickness: 1px;
  }
  .case-project-satellite:focus-visible, .case-engraving :is(a, button, [tabindex="0"]):focus-visible {
    outline: 1px solid currentColor;
    outline-offset: 4px;
  }
  .case-fallback-moon {
    position: absolute;
    z-index: -1;
    top: 53%;
    left: 76%;
    translate: -50% -50%;
    width: max(113.45vw, 136.55vh);
    aspect-ratio: 1;
    background-size: contain;
    background-repeat: no-repeat;
    filter: brightness(.83);
    visibility: hidden;
  }
  .case-study-orbit[data-light="true"] .case-fallback-moon { filter: brightness(1.15); }
  .archive-viewport:not(:has(.cinematic-contour-dissolve[data-case-flight="true"])) .case-study-orbit[data-open="true"] .case-fallback-moon {
    visibility: visible;
  }
  .case-engraving {
    position: absolute;
    left: 39%;
    right: 11%;
    top: var(--case-top);
    bottom: var(--case-bottom);
    max-width: 660px;
    color: var(--engraved-ink);
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr) auto;
    gap: 12px;
    pointer-events: auto;
  }
  .case-engraving[aria-hidden="true"] { visibility: hidden; pointer-events: none; }
  .archive-app .archive-viewport .case-engraving .material-text,
  .archive-app .archive-viewport .case-engraving .material-text :is(span, strong, em, small, a, p) {
    --type-ink-color: var(--engraved-ink);
    --type-pigment-cover: 90%;
    --type-ink-load: 100%;
  }
  .archive-app .archive-viewport .case-engraving :is(h3, h4).material-text {
    -webkit-text-fill-color: currentColor !important;
    background: none;
    text-shadow: 0 1px 0 #130f0ac0, 0 -1px 0 #fff0d647 !important;
  }
  .archive-app .archive-viewport .case-study-orbit[data-light="true"] .case-engraving :is(h3, h4).material-text {
    text-shadow: 0 1px 0 #fff8e6, 0 -1px 0 #2c1c1117 !important;
  }
  .case-engraving-heading { display: flex; justify-content: space-between; align-items: start; gap: 10px; min-width: 0; }
  .case-engraving-heading > div { min-width: 0; }
  .case-engraving .case-folio { margin: 0 0 7px; font: 700 13px/1.1 var(--font-navigation); color: var(--engraved-muted); }
  .case-engraving h3 { margin: 0; font: 32px/1.05 var(--font-display); text-transform: uppercase; overflow-wrap: anywhere; }
  .case-engraving h3:focus { outline: none; }
  .case-index-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    border-block: 1px solid var(--engraved-line);
  }
  .case-index-controls button, .case-icon-button, .case-repository {
    color: inherit;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
    border: 0;
    background: none;
    padding: 4px 0;
    font: 600 16px/1.15 var(--font-navigation);
    text-decoration: none;
    cursor: pointer;
  }
  .case-index-controls button[aria-pressed="true"], .case-repository:hover {
    text-decoration: underline;
    text-underline-offset: 5px;
  }
  .case-engraving :is(button, a) svg { width: 16px; height: 16px; flex: none; }
  .case-engraving .case-icon-button { width: 44px; flex: none; }
  .case-engraving .case-icon-button:disabled { opacity: .32; cursor: default; }
  .case-close { margin-top: -8px; }
  .archive-viewport .case-engraving .case-passages { min-width: 0; min-height: 0; padding: 2px 4px 0 0; }
  .case-inscription { margin: 0 0 17px; }
  .case-inscription:last-of-type { margin-block-end: 0; }
  .case-inscription h4 { font: 600 18px/1.22 var(--font-display); margin: 0 0 5px; }
  .archive-app .archive-viewport .case-inscription p {
    margin: 0; font: 500 17px/1.45 var(--font-navigation); overflow-wrap: anywhere;
  }
  .case-engraving-footer {
    display: flex; align-items: center; justify-content: space-between; gap: 6px;
    min-height: 44px; border-top: 1px solid var(--engraved-line);
  }
  .case-project-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 0 12px; }
  .case-project-actions > a { white-space: nowrap; }
  .case-engraving .case-demo { font-weight: 800; }
  .case-passage-pager {
    display: flex; align-items: center; gap: 2px;
    font: 600 15px/1.1 var(--font-navigation); white-space: nowrap;
  }
  .case-passage-pager .case-icon-button > svg {
    display: block;
    stroke: var(--engraved-ink);
    stroke-width: 2;
  }
  .archive-viewport[data-chapter="projects"]:has(.cinematic-contour-dissolve[data-case-flight="true"], .case-study-orbit[data-open="true"])
    :is(.living-pigment-field, .scene-prop-tracer-field, .cinematic-atmosphere-field) { opacity: 0; }
  @keyframes caseSatelliteTurn { from { --case-moon-turn: 0deg; } to { --case-moon-turn: 360deg; } }
  @keyframes caseSatelliteDrift { 0%, 100% { translate: 0 0; } 50% { translate: 0 -5px; } }

  @media (orientation: portrait) {
    .archive-viewport .case-study-orbit {
      --case-top: max(calc(max(124px, 15vh) + min(8vw, 65px) + 54px), calc(env(safe-area-inset-top) + 166px));
      --case-bottom: max(115px, calc(env(safe-area-inset-bottom) + 102px));
    }
    .case-project-dock { left: 18px; width: calc(100% - 36px); }
    .archive-viewport .case-project-dock h2 { font-size: 27px; margin-bottom: 8px; }
    .case-project-orbits { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; justify-items: stretch; }
    .archive-viewport .case-project-satellite { width: 100%; min-height: 84px; gap: 5px; padding: 4px 1px; }
    .case-miniature { width: 43px; }
    .archive-viewport .case-project-name { font-size: 13px; }
    .case-engraving {
      left: 22px; right: 22px; top: calc(var(--case-top) + 138px);
      max-width: none; gap: 7px;
    }
    .case-engraving h3 { font-size: 24px; }
    .case-engraving .case-folio { font-size: 12px; margin-bottom: 5px; }
    .case-index-controls { justify-content: space-between; gap: 4px; }
    .case-index-controls button { font-size: 13px; gap: 3px; min-height: 36px; }
    .case-engraving :is(button, a) svg { width: 14px; height: 14px; }
    .case-inscription h4 { font-size: 16px; }
    .archive-app .archive-viewport .case-inscription p { font-size: 16px; line-height: 1.34; }
    .case-fallback-moon { top: calc(max(124px, 15vh) + max(75vw, 53vh)); left: 53%; width: max(157.57vw, 111.35vh); }

    .archive-app .archive-viewport[data-chapter="projects"] .chapter-rail[data-layout="compact"],
    .archive-app .archive-viewport[data-chapter="projects"] .chapter-rail[data-layout="compact"] .chapter-rail-list {
      height: 96px !important;
      align-items: flex-start;
      pointer-events: none;
    }
    .archive-app .archive-viewport .chapter-rail[data-layout="compact"][data-case-rim="true"] {
      transform: translate3d(0, var(--case-rail-shift, 0px), 0) !important;
    }
    .archive-viewport .chapter-rail[data-layout="compact"] .chapter-rail-list button {
      translate: 0 var(--chapter-compact-flight-y, 0px);
    }
    .archive-viewport .chapter-rail[data-layout="compact"][data-case-rim="true"] .chapter-rail-list button {
      translate: 0 calc(var(--case-rail-curve, 0px) + var(--chapter-compact-flight-y, 0px));
    }
  }
  @media (orientation: portrait) and (max-height: 690px) {
    .archive-viewport .case-study-orbit { --case-bottom: max(82px, calc(env(safe-area-inset-bottom) + 70px)); }
    .archive-viewport .case-project-dock h2 { font-size: 23px; margin-bottom: 4px; }
    .archive-viewport .case-project-satellite { min-height: 71px; }
    .case-miniature { width: 35px; }
    .case-engraving { top: calc(var(--case-top) + 113px); }
  }
  @media (orientation: landscape) and (max-height: 620px) {
    .archive-viewport .case-study-orbit { --case-top: 75px; --case-bottom: 51px; }
    .case-project-dock { left: 20px; width: 18vw; }
    .archive-viewport .case-project-dock h2 { font-size: 24px; margin-bottom: 8px; }
    .case-project-orbits { gap: 1px; }
    .archive-viewport .case-project-satellite { width: 100%; min-height: 56px; gap: 2px; padding: 2px; }
    .case-miniature { width: 31px; }
    .archive-viewport .case-project-name { font-size: 12px; }
    .case-engraving { left: 40%; right: 12%; gap: 3px; }
    .case-engraving h3 { font-size: 22px; }
    .case-engraving .case-folio { font-size: 10px; margin-bottom: 2px; }
    .case-index-controls { flex-wrap: nowrap; justify-content: space-between; gap: 3px; }
    .case-index-controls button, .case-icon-button, .case-repository { min-height: 32px; font-size: 13px; }
    .case-engraving .case-icon-button { width: 35px; }
    .case-engraving-footer { min-height: 32px; }
    .case-inscription h4 { font-size: 15px; }
    .archive-app .archive-viewport .case-inscription p { font-size: 15px; line-height: 1.32; }
  }
  @media (orientation: landscape) and (max-width: 780px) and (max-height: 620px) {
    .case-engraving .case-index-controls svg { display: none; }
    .case-engraving-footer { padding-inline-end: 3px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .case-miniature, .case-miniature img { animation: none !important; }
  }
`;
