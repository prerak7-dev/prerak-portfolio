import { APPEARANCE_IDS, isLightAppearance } from './themeAppearance.js';

const ROOT = 'cinematic/case-study-v1';
export const caseStudyMoonAsset = theme => `${ROOT}/${isLightAppearance(theme) ? theme : `${theme}-dark`}-moon.webp`;
export const caseStudyFaceAsset = theme => `cinematic/case-study-v2/${isLightAppearance(theme) ? theme : `${theme}-dark`}-face.webp`;
export const CASE_STUDY_RUNTIME_ASSETS = APPEARANCE_IDS.flatMap(theme => [caseStudyFaceAsset(theme), caseStudyMoonAsset(theme)]);

export function caseStudyGeometry(width, height, portraitArt, light) {
  const mobileRadius = Math.max(width * .75, height * .53);
  return {
    origin: portraitArt ? [1.176, light ? .566 : .585, .552, .276] : [1.033, .309, .372, .661],
    destination: width < height
      ? [width * .53, Math.max(124, height * .15) + mobileRadius, mobileRadius]
      : [width * .76, height * .53, Math.max(width * .54, height * .65)],
  };
}

export function caseStudySurface(width, height, projection, portraitArt, light, progress, dx = 0, dy = 0) {
  const { origin: [x, y, rx, ry], destination: [tx, ty, r] } = caseStudyGeometry(width, height, portraitArt, light);
  const mix = (a, b) => a + (b - a) * progress;
  return {
    x: mix(projection.left + x * projection.width, tx) + dx,
    y: mix(projection.top + y * projection.height, ty) - .32 * progress * (1 - progress) * r + dy,
    rx: mix(rx * projection.width, r),
    ry: mix(ry * projection.height, r),
    progress,
  };
}

export function onCaseStudySurface(surface, x, y) {
  return ((x - surface.x) / surface.rx) ** 2 + ((y - surface.y) / surface.ry) ** 2 <= 1;
}

export function caseStudyRim(surface, coordinate, top = false) {
  const unit = top ? (coordinate - surface.x) / surface.rx : (coordinate - surface.y) / surface.ry;
  const reach = Math.sqrt(Math.max(0, 1 - unit * unit));
  return top ? surface.y - surface.ry * reach : surface.x - surface.rx * reach;
}
