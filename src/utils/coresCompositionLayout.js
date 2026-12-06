import { getPaintedSubjects } from '../data/paintedSubjects.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// The three sun crowns in the authored landscape and native portrait paintings.
export const CORE_SUN_CROWNS = Object.freeze({
  landscape: [{ x: .20, y: .638 }, { x: .50, y: .556 }, { x: .80, y: .586 }],
  portrait: [{ x: .195, y: .657 }, { x: .502, y: .610 }, { x: .802, y: .657 }],
});

export function getCoresCompositionLayout(projection, width, height, { portrait, contentTop, headingHeight }) {
  const short = height <= (portrait ? 680 : 550);
  const margin = portrait || short ? 20 : 48;
  const labelWidth = portrait ? Math.min(144, width / 3 - 12) : short ? 136 : 196;
  const labelHeight = short ? 44 : 60;
  const crownGap = short ? 4 : portrait ? 18 : 30;
  const anchors = CORE_SUN_CROWNS[portrait ? 'portrait' : 'landscape'].map(point => ({
    left: clamp(projection.left + point.x * projection.width - labelWidth / 2, 10, width - labelWidth - 10),
    top: projection.top + point.y * projection.height - labelHeight / 2 - crownGap,
    width: labelWidth, height: labelHeight,
  }));
  const heading = {
    left: margin, top: contentTop,
    width: portrait ? width - margin * 2 : short ? width * .51 - margin : Math.min(485, width * .42),
    height: headingHeight || (short ? (portrait ? 123 : 108) : portrait ? 170 : 160),
  };
  const detailWidth = short ? Math.min(400, width - margin * 2 - 46)
    : portrait ? Math.min(400, heading.width) : Math.min(400, width * .31);
  const detail = {
    left: short ? margin : portrait ? (width - detailWidth) / 2 : heading.left + heading.width + 32,
    top: short ? height - 42 : portrait ? heading.top + heading.height + 12 : contentTop + 30,
    width: detailWidth,
    height: portrait || short ? 36 : 76,
  };
  const footer = { left: short && !portrait ? 16 : margin, top: height - (portrait || short ? 72 : 100) };
  const suns = getPaintedSubjects(1, portrait).slice(0, anchors.length).map(({ region: [x, y, radius] }) => ({
    x: projection.left + x * projection.width, y: projection.top + y * projection.height, radius: radius * projection.width,
  }));
  const engravings = suns.map(({ x, y, radius }) => ({
    left: x, top: y - radius * .12,
    size: clamp(radius * .25, short || portrait ? 10 : 13, portrait ? 18 : 26),
  }));
  return { anchors, engravings, suns, heading, detail, footer, short, portrait };
}
