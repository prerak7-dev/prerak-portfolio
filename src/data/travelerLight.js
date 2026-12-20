import { getSeason, isLightAppearance } from './themeAppearance.js';

// The daylight paintings need a more saturated rim against the pale paper.
const colors = {
  default: ['#f8d9a4', '#d9a553'],
  fall: ['#ffaf62', '#ec8033'],
  spring: ['#ffb0bf', '#e77b99'],
  winter: ['#b2deff', '#69b6e7'],
};

export const travelerAura = appearance => colors[getSeason(appearance)][isLightAppearance(appearance) ? 1 : 0];
