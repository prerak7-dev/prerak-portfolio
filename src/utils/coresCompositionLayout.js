import { getPaintedSubjects } from '../data/paintedSubjects.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// The three sun crowns in the authored landscape and native portrait paintings.
export const CORE_SUN_CROWNS = Object.freeze({
  landscape: [{ x: .20, y: .638 }, { x: .50, y: .556 }, { x: .80, y: .586 }],
  portrait: [{ x: .195, y: .657 }, { x: .502, y: .610 }, { x: .802, y: .657 }],
});

// Normalized centers from the five prominent moons in the Celestial Atlas.
const ATLAS_MOONS = [[.40, .067, 31], [.52, .177, 36], [.31, .471, 31], [.72, .319, 43], [.66, .105, 76]];
const PORTRAIT_MOONS = [[.13, .20], [.39, .17], [.24, .80], [.85, .72], [.65, .26]];
const COMPACT_MOONS = [[.12, .14], [.30, .75], [.47, .29], [.88, .70], [.68, .23]];
const SHORE_MOONS = [[.12, .14], [.29, .82], [.47, 0], [.60, 1], [.76, .23]];
const WEST_RIDGE_MOONS = [[.08, .05], [.36, .73], [.12, .93], [.92, .54], [.65, .12]];

export function getCoresCompositionLayout(projection, width, height, { portrait, contentTop, headingHeight, introMetrics, atlasProjection = projection, desktop = !portrait && height > 550 }) {
  const short = height <= (portrait ? 680 : 610);
  const margin = portrait || short ? 20 : 48;
  const labelWidth = portrait ? Math.min(144, width / 3 - 12) : short ? 136 : 196;
  const labelHeight = short ? 44 : 60;
  const crownGap = short ? 4 : portrait ? 18 : 30;
  const crowns = CORE_SUN_CROWNS[portrait ? 'portrait' : 'landscape'];
  const anchors = crowns.map(point => ({
    left: clamp(projection.left + point.x * projection.width - labelWidth / 2, 10, width - labelWidth - 10),
    top: projection.top + point.y * projection.height - labelHeight / 2 - crownGap,
    width: labelWidth, height: labelHeight,
  }));
  const heading = {
    left: margin, top: contentTop,
    width: portrait ? width - margin * 2 : short ? width * .51 - margin : Math.min(650, width * .445),
    height: headingHeight || (short ? (portrait ? 105 : 96) : portrait ? 195 : 220),
  };
  if (introMetrics?.subtitleHeight) {
    const { rowHeight, titleBottom, subtitleHeight, names,
      lines = [{ left: 0, right: heading.width, bottom: subtitleHeight }] } = introMetrics;
    const nameTop = (anchor, i) => anchor.top + (anchor.height - names[i].height) / 2;
    const centered = (nameTop(anchors[0], 0) - heading.top + titleBottom - subtitleHeight) / 2;
    let introTop = centered;
    anchors.forEach((anchor, i) => {
      const center = anchor.left + anchor.width / 2 - heading.left;
      for (const line of lines) {
        if (line.right <= center - names[i].width / 2 || line.left >= center + names[i].width / 2) continue;
        introTop = Math.min(introTop, nameTop(anchor, i) - heading.top - line.bottom - 8);
      }
    });
    const gap = Math.max(4, introTop - rowHeight);
    heading['intro-gap'] = gap;
    heading.height = rowHeight + gap + subtitleHeight;
  }
  const detailWidth = short ? Math.min(400, width - margin * 2 - 46)
    : portrait ? Math.min(390, heading.width) : Math.min(310, width * .21);
  const footer = { left: short && !portrait ? 16 : margin, top: height - (portrait || short ? 72 : 100) };
  const detail = {
    left: short ? margin : portrait ? (width - detailWidth) / 2
      : desktop ? Math.max(margin, anchors[0].left + anchors[0].width - 18) : width - margin - detailWidth,
    top: short ? height - 42 : portrait ? Math.min(footer.top - 77, projection.top + projection.height * .816)
      : desktop ? heading.top + heading.height + 14 : Math.max(contentTop + 100, anchors[2].top - 78),
    width: detailWidth,
    height: short ? 36 : 68,
  };
  const solarSubjects = getPaintedSubjects(1, portrait).slice(0, anchors.length);
  const suns = solarSubjects.map(({ region: [x, y, rx, ry], horizon }) => ({
    x: projection.left + x * projection.width, y: projection.top + y * projection.height,
    radius: rx * projection.width, ry: ry * projection.height, bottom: projection.top + horizon * projection.height,
  }));
  const sunFaces = suns.map(({ x, y, radius, ry, bottom }, index) => ({
    'face-left': x - radius - anchors[index].left,
    'face-top': y - ry - anchors[index].top,
    'face-width': radius * 2,
    'face-height': ry * 2,
    'face-cut': clamp(y + ry - bottom, 0, ry * 2),
  }));
  const engravings = suns.map(({ x, y, radius }) => ({
    left: x, top: y - radius * .12,
    size: clamp(radius * .37, short || portrait ? 14 : 20, portrait ? 25 : 34),
  }));

  const skyTop = heading.top + heading.height + 14;
  const skyBottom = atlasProjection.top + Math.min(...crowns.map(crown => crown.y)) * atlasProjection.height
    - labelHeight / 2 - crownGap - 7;
  const shoreTop = atlasProjection.top + Math.max(...solarSubjects.map(({ region }) => region[1])) * atlasProjection.height + 11;
  const compactPortrait = portrait && skyBottom - skyTop < 104;
  const belowSuns = compactPortrait && skyBottom - skyTop < 64;
  const satellites = ATLAS_MOONS.map(([px, py, desktopSize], index) => {
    const love = index === 4;
    const size = portrait ? (short ? (love ? 43 : 24 + index * 2) : (love ? 57 : 28 + index * 2))
      : short ? (love ? 43 : 24 + index * 2) : desktopSize * (desktop ? 1.5 : 1);
    const hit = Math.max(44, size + (desktop ? 33 : 14));
    const halo = size + (desktop ? 40 : 30);
    let x = atlasProjection.left + px * atlasProjection.width;
    let y = Math.max(contentTop + hit / 2 + (love ? 7 : 1), atlasProjection.top + py * atlasProjection.height);
    if (portrait) {
      const [u, v] = (belowSuns ? SHORE_MOONS : compactPortrait ? COMPACT_MOONS : PORTRAIT_MOONS)[index];
      const top = belowSuns ? shoreTop : skyTop;
      const bottom = belowSuns ? detail.top - 6 : skyBottom;
      x = u * width;
      y = top + hit / 2 + v * Math.max(4, bottom - top - hit);
    } else if (short) {
      const [u, v] = [[.54, .10], [.745, .27], [.643, .72], [.965, .47], [.849, .14]][index];
      x = u * width;
      y = contentTop + hit / 2 + 12 + v * (height <= 360 ? 26 : 50);
    } else if (desktop) {
      const [u, v] = WEST_RIDGE_MOONS[index];
      const wingLeft = heading.left + heading.width + 22;
      const wingRight = width - margin + 4;
      x = wingLeft + halo / 2 + u * Math.max(10, wingRight - wingLeft - halo);
      y = contentTop + halo / 2 + v * Math.max(10, skyBottom - contentTop - halo);
    } else if (index < 2) {
      x = Math.max(x, heading.left + heading.width + halo / 2 + (desktop ? 37 : 16));
      if (index === 1) y = Math.max(y, contentTop + 75);
    } else if (index === 2) {
      y = Math.max(y, heading.top + heading.height + halo / 2 + (desktop ? 31 : 14));
    }
    return { left: clamp(x, hit / 2 + 8, width - hit / 2 - 8), top: y, size, hit, halo,
      'label-size': 140 * (desktop ? 16 : 12) / halo, 'greek-size': 140 * (desktop ? 16 : 13) / halo };
  });
  if (desktop) {
    const stagger = (upper, lower) => {
      const clearance = (upper.halo + lower.halo) / 2 + 9;
      const dx = Math.abs(upper.left - lower.left);
      if (dx >= clearance) return;
      // Curved captions need radial clearance, but the buttons are rectangular.
      const hit = (upper.hit + lower.hit) / 2;
      const dy = Math.sqrt(clearance * clearance - dx * dx);
      lower.top = Math.max(lower.top, upper.top + Math.max(dy, dx < hit ? hit : 0));
    };
    stagger(satellites[0], satellites[1]);
    stagger(satellites[4], satellites[3]);
  }
  return { anchors, sunFaces, engravings, satellites, heading, detail, footer, short, portrait };
}
