import { NAV_COMPACT_QUERY, NAV_LANDSCAPE_QUERY } from '../utils/homeCompositionLayout.js';

export const chapterTitleStyles = `
  .archive-viewport { --chapter-title-font: 'American Text', Georgia, serif; }
  /* Apply the face directly: the archive's engraved font also targets nested spans. */
  .archive-app .archive-viewport :is(
    .archive-chapter-title, .lore-heading,
    .archive-scene :is(h1, h2, h3, h4),
    .case-project-name, .case-index-controls button span,
    .chronicle-marker strong, .chronicle-degree-marker strong,
    .hobby-sections button, .artifact-title
  ) {
    font-family: var(--chapter-title-font) !important;
    font-weight: 400;
    font-synthesis: none;
    text-transform: none;
  }
  .archive-app .archive-viewport .archive-scene:has(> .scene-chapter-title) {
    inset: 0;
    pointer-events: none;
  }
  .archive-app .archive-viewport .scene-chapter-title {
    position: absolute;
    top: max(126px, 14%);
    left: max(48px, env(safe-area-inset-left));
    width: max-content;
    max-width: calc(100% - 96px);
    margin: 0;
    z-index: 4;
    pointer-events: auto;
    font: 400 48px/1.08 var(--chapter-title-font) !important;
    letter-spacing: 0;
    text-transform: none;
    text-wrap: balance;
  }
  @media (orientation: landscape) {
    .archive-app .archive-viewport .scene-personal > .scene-chapter-title {
      left: 34%; max-width: 62%;
    }
  }
  @media ${NAV_LANDSCAPE_QUERY} {
    .archive-app .archive-viewport .scene-chapter-title {
      top: max(112px, 14%); left: max(20px, env(safe-area-inset-left));
      max-width: calc(100% - 40px); font-size: 30px !important;
    }
  }
  @media (orientation: landscape) and (max-height: 500px) {
    .archive-app .archive-viewport .scene-chapter-title { top: max(156px, 35%); }
  }
  @media ${NAV_COMPACT_QUERY} {
    .archive-app .archive-viewport .scene-chapter-title {
      top: calc(var(--mobile-nav-top, 130px) + 84px);
      left: max(20px, env(safe-area-inset-left));
      max-width: calc(100% - 40px); font-size: 36px !important;
    }
  }
  @media (max-width: 370px) and (orientation: portrait) {
    .archive-app .archive-viewport .scene-chapter-title { font-size: 30px !important; }
  }
`;
