import traveler from '../assets/contact/traveler.webp';
import { PORTRAIT_ARTWORK_QUERY } from '../data/cinematicViewport.js';

export const journeyStyles = `
  .journey-plane {
    position: absolute; inset: 0; pointer-events: none;
    --plate-width: max(100vw, 177.778dvh);
    --plate-height: max(100dvh, 56.25vw);
    --plate-left: calc((100vw - var(--plate-width)) / 2);
    --plate-top: calc((100dvh - var(--plate-height)) / 2);
    --step: clamp(47px, 10.5dvh, 142px);
  }
  /* The four cells share a boot line at 93% of the cell. The x anchor
     follows the planted foot, rather than the center of the windblown coat. */
  .journey-traveler {
    position: absolute; display: block; width: var(--step); aspect-ratio: 1;
    left: clamp(9%, calc(var(--plate-left) + var(--plate-width) * var(--east)), 90%);
    top: min(97%, calc(var(--plate-top) + var(--plate-height) * var(--south)));
    transform: translate(-54%, -93%);
    translate: var(--journey-x,0px) var(--journey-y,0px);
  }
  /* Keep the entire penumbra inside the masked box. The underlying anchor
     remains one step wide so changing the bleed never shifts the feet. */
  .journey-dissolve {
    position: absolute; inset: -75%; overflow: clip;
  }
  .journey-figure, .lantern-light {
    position: absolute; inset: 30%;
  }
  .journey-dissolve::before {
    content: ''; position: absolute; left: 38.4%; bottom: 30.8%; width: 25.6%; height: 3.6%;
    background: radial-gradient(ellipse, #19120dc2, #16110850 40%, transparent 72%);
  }
  .journey-figure::after, .walking-boots::before, .walking-boots::after {
    content: ''; position: absolute; inset: 0;
    background: url("${traveler}") var(--pose) / 200% 200% no-repeat;
  }
  .journey-plane[data-stop="cores"] { --east: .344; --south: .96; --pose: 0% 0%; }
  .journey-plane[data-stop="projects"] {
    --east: .245; --south: .922; --pose: 0% 100%;
    --lantern: #ffbb60;
    --flame-x: 80.4%; --flame-y: 30.6%;
  }
  .archive-viewport:is(.theme-fall, .theme-fall-light) .journey-plane {
    --lantern: #ff983e;
  }
  .archive-viewport:is(.theme-spring, .theme-spring-light) .journey-plane {
    --lantern: #ffac76;
  }
  .archive-viewport:is(.theme-winter, .theme-winter-light) .journey-plane {
    --lantern: #ffd289;
  }
  .journey-figure, .shore-reader .shore-subject {
    filter: brightness(1.17)
      drop-shadow(0 0 1px color-mix(in srgb, var(--traveler-aura) 68%, transparent))
      drop-shadow(0 0 calc(var(--step) * .078) color-mix(in srgb, var(--traveler-aura) 54%, transparent));
    transition: filter 1.1s ease-in-out;
  }
  .archive-viewport[class*="-light"] :is(.journey-figure, .shore-reader .shore-subject) {
    filter: brightness(1)
      drop-shadow(0 0 1px color-mix(in srgb, var(--traveler-aura) 56%, transparent))
      drop-shadow(0 0 calc(var(--step) * .065) color-mix(in srgb, var(--traveler-aura) 44%, transparent));
  }
  .lantern-light {
    z-index: 1;
    color: var(--lantern); transition: color 1.1s ease-in-out;
  }
  /* Only the folds facing the lamp catch the reflected light. */
  .lantern-light::before {
    content: ''; position: absolute; inset: 0;
    mask: url("${traveler}") var(--pose) / 200% 200% no-repeat;
    background: radial-gradient(ellipse 47% 54% at var(--flame-x) var(--flame-y),
      currentColor, color-mix(in srgb, currentColor 42%, transparent) 42%, transparent);
    mix-blend-mode: screen;
  }
  /* Center the double-size light field on the wick; its lower ellipse
     grazes the ground just beyond the planted foot. */
  .lantern-light::after {
    content: ''; position: absolute; left: var(--flame-x); top: var(--flame-y);
    width: 200%; height: 200%; translate: -50% -50%;
    background:
      radial-gradient(circle closest-side, #fffde3 1%, #fff0ae 2%, transparent 5%),
      radial-gradient(circle closest-side, currentColor 1%, color-mix(in srgb, currentColor 52%, transparent) 7%,
        color-mix(in srgb, currentColor 16%, transparent) 20%, transparent 45%),
      radial-gradient(ellipse 33% 8% at 54% 81%, color-mix(in srgb, currentColor 34%, transparent), transparent),
      radial-gradient(ellipse 23% 31% at 53% 65%, color-mix(in srgb, currentColor 11%, transparent), transparent);
  }
  .lantern-light::before, .lantern-light::after { opacity: .85; }
  .archive-viewport[class*="-light"] .lantern-light {
    opacity: .57;
  }
  @media (prefers-reduced-motion: no-preference) {
    .lantern-light { transition: color 1.1s ease-in-out, opacity 1.1s ease-in-out; }
    .lantern-light::before, .lantern-light::after {
      animation: lanternFlicker 4.7s ease-in-out infinite;
    }
    .lantern-light::before { animation-delay: .04s; }
  }
  @keyframes lanternFlicker {
    0%, 100% { opacity: .86; }
    7%, 51%, 79% { opacity: .96; }
    12%, 43%, 68%, 91% { opacity: .8; }
    16%, 34%, 62%, 94% { opacity: .9; }
    24%, 57% { opacity: .71; }
    29%, 73% { opacity: 1; }
  }
  .journey-plane:is([data-stop="education"], [data-stop="professional"]) {
    --east: .198; --south: .948; --pose: 100% 0%; --pace: 1120ms;
  }
  .journey-plane[data-stop="personal"] { --east: .226; --south: .825; --pose: 100% 100%; }
  .journey-plane[data-stop="professional"] .journey-traveler {
    transform: translate(22%, -91%);
  }
  /* Keep both boots hinged under the hem of the walking pose. The planted
     foot sweeps back at the same rate that the traveler advances. */
  .journey-figure:has(.walking-boots)::after {
    clip-path: polygon(0 0,100% 0,100% 55%,63% 55%,59% 63%,46% 68%,32% 75%,22% 84%,0 84%);
  }
  .walking-boots::before, .walking-boots::after {
    clip-path: polygon(46% 58%,54% 63%,42% 81%,43% 95%,26% 95%,30% 84%,39% 69%);
    transform-origin: 51% 61%;
    transform: rotate(-18deg) scaleY(.94);
    filter: none;
  }
  .walking-boots::before { transform: rotate(-45deg) scaleY(.94); filter: brightness(.76); }
  .walking-boots {
    position: absolute; inset: 0;
    background: linear-gradient(100deg, #302315, #bc955b);
    background-size: 1.5% 52%; background-position: 69% 83%; background-repeat: no-repeat;
  }
  @media (prefers-reduced-motion: no-preference) {
    .journey-plane[data-crossing] .journey-traveler {
      transition: transform calc(2 * var(--pace)) cubic-bezier(.32,.2,.68,.8);
    }
    .journey-plane[data-crossing] .walking-boots::before,
    .journey-plane[data-crossing] .walking-boots::after {
      animation: shoreStep var(--pace) linear 2;
    }
    .journey-plane[data-crossing] .walking-boots::before { animation-delay: calc(-.5 * var(--pace)); animation-iteration-count: 2.5; }
    .journey-plane[data-crossing][data-stop="education"] .walking-boots::before,
    .journey-plane[data-crossing][data-stop="education"] .walking-boots::after { animation-direction: reverse; }
    .journey-plane[data-crossing] .journey-figure::after {
      animation: shoreStride calc(.5 * var(--pace)) ease-in-out 4;
    }
  }
  @keyframes shoreStep {
    0%,100% { transform: rotate(-18deg) scaleY(.94); }
    25% { transform: rotate(-30deg) scaleY(.81); }
    50% { transform: rotate(-45deg) scaleY(.94); }
    75% { transform: rotate(-31deg) scaleY(.91); }
  }
  @keyframes shoreStride {
    0%,100% { transform: none; }
    50% { transform: translateY(-2%) rotate(-1deg); }
  }
  @media (orientation: landscape) and (max-height: 550px) {
    .journey-plane[data-stop="cores"] .journey-traveler {
      left: max(36%, 202px);
    }
  }
  @media ${PORTRAIT_ARTWORK_QUERY} {
    .journey-plane {
      --plate-width: max(100vw, 50dvh); --plate-height: max(100dvh, 200vw);
      --step: clamp(46px, 9.4dvh, 110px);
    }
    .journey-plane[data-stop="cores"] { --east: .135; --south: .869; }
    .journey-plane[data-stop="projects"] { --east: .185; --south: .908; }
    .journey-plane:is([data-stop="professional"], [data-stop="education"]) { --east: .19; --south: .94; }
    .journey-plane[data-stop="professional"] .journey-traveler { transform: translate(31%, -91%); }
    .journey-plane[data-stop="personal"] { --east: .166; --south: .898; }
  }
`;
