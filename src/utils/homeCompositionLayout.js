const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const HOME_COMPACT_QUERY = '(max-width: 1100px), (max-height: 700px), (pointer: coarse)';
export const NAV_COMPACT_QUERY = '(orientation: portrait) and (max-width: 1100px), (orientation: portrait) and (pointer: coarse)';
export const NAV_LANDSCAPE_QUERY = '(orientation: landscape) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px), (orientation: landscape) and (pointer: coarse)';

// The cloak's animation center sits below the head in both source paintings.
export const HOME_TRAVELLER_HEAD = Object.freeze({ wide: [158 / 1672, 390 / 941], portrait: [120 / 887, 814 / 1774] });
const ECLIPTIC_INDEX = Object.freeze({
  wide: { lead: [.13, .16], word: .20, credit: [.38, .35] },
  portrait: { lead: [.09, .18], word: .22, credit: [.35, .31] },
});

// Landmarks shared by the eight authored Home paintings, in source-image space.
export function getHomeCompositionLayout(projection, width, height, headerBottom = 80, compact = width <= 1100 || height <= 700) {
  const x = value => projection.left + value * projection.width;
  const y = value => projection.top + value * projection.height;
  const landscape = compact && width / height > 1.45;
  const top = headerBottom + (compact ? 10 : 22);
  const gateTop = y(.258);
  const skyBottom = Math.max(top + 58, gateTop - 16);
  const skyHeight = landscape ? Math.max(72, Math.min(130, height - 244)) : skyBottom - top;
  const sky = { left: compact ? 20 : x(.252), top, width: landscape ? width * .3 : compact ? width - 40 : x(.574) - x(.252), height: skyHeight };
  const portrait = projection.width < projection.height;
  const index = ECLIPTIC_INDEX[portrait ? 'portrait' : 'wide'];
  const indexLeft = Math.max(compact ? 16 : 24, x(index.lead[0]));
  const indexTop = Math.max(headerBottom + (compact ? 10 : 20), y(index.lead[1]));
  const [travellerX, travellerY] = HOME_TRAVELLER_HEAD[portrait ? 'portrait' : 'wide'];
  const mottoWidth = 184;
  const thoughtLeft = clamp(x(travellerX) + (compact ? 13 : 18), 16, width - mottoWidth - 14);
  const waterLeft = Math.max(width * .27, x(.335));
  const waterRight = Math.min(width * .66, x(.665));
  const water = { left: waterLeft, top: y(.852), width: waterRight - waterLeft, height: Math.max(62, height - 32 - y(.852)) };
  return {
    compact, sky, water,
    index: {
      left: indexLeft, top: indexTop,
      'word-drop': (index.word - index.lead[1]) * projection.height,
      'credit-inset': Math.max(0, x(index.credit[0]) - indexLeft),
      'credit-drop': (index.credit[1] - index.word) * projection.height,
    },
    thought: {
      left: thoughtLeft,
      top: clamp(y(travellerY) + 1, top + 8, height - 38),
    },
    roleSize: Math.min(compact ? 24 : 28, Math.max(16, Math.floor(skyHeight / 3.36))),
    mottoWidth,
    gate: { left: x(.5), top: y(.8) + 12 },
    tight: skyHeight < 120,
  };
}
