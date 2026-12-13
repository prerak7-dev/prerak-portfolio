import { createRailJourney, railFlightTiming } from './chapterRailLayout.js';
import { CHAPTER_RAIL_FLIGHT_MS } from './cinematicTiming.js';

const captionsOut = 265;
const captionsIn = 465;
const unit = value => Math.max(0, Math.min(1, value));
const coresCaptionHold = 110;
const coresCaptionStagger = 64;
const coresCaptionFade = 970;

export const satelliteFlightDelay = exiting => exiting ? captionsOut : 0;

export function chapterSatelliteDuration(exiting, flightMs = CHAPTER_RAIL_FLIGHT_MS, coresCount = 0) {
  return flightMs + (exiting ? captionsOut : coresCount
    ? coresCaptionHold + coresCaptionStagger * (coresCount - 1) + coresCaptionFade : captionsIn);
}

export function coresCaptionEntry(elapsed, index, flightMs = CHAPTER_RAIL_FLIGHT_MS) {
  const t = unit((elapsed - flightMs - coresCaptionHold - index * coresCaptionStagger) / coresCaptionFade);
  return t * t * (3 - 2 * t);
}

export function chapterSatelliteTiming(elapsed, exiting, flightMs = CHAPTER_RAIL_FLIGHT_MS) {
  return exiting
    ? { travel: unit((elapsed - captionsOut) / flightMs), captions: unit(elapsed / captionsOut) }
    : { travel: unit(elapsed / flightMs), captions: unit((elapsed - flightMs) / captionsIn) };
}

export function createChapterSatelliteJourney(docks, width, height, exiting, interruption = []) {
  const margin = Math.max(24, height * .08);
  const offstage = docks.map((dock, index) => ({ ...dock,
    x: exiting ? width + 48 + index * 18 : -dock.width - 48 - index * 18,
    y: Math.max(margin, Math.min(height - dock.height - margin,
      dock.y + height * (exiting ? -.17 : .18))),
  }));
  const from = exiting ? docks.map((dock, index) => ({ ...dock,
    x: dock.x + (interruption[index]?.x ?? 0), y: dock.y + (interruption[index]?.y ?? 0),
  })) : offstage;
  const to = exiting ? offstage : docks;
  const extent = Math.max(...docks.map(dock => dock.width)) + 56 + docks.length * 18;
  return createRailJourney(from, to, { left: -extent, right: width + extent, top: 0, bottom: height },
    (value, index) => railFlightTiming(index, docks.length, value));
}
