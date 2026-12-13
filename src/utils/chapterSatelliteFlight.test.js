import test from 'node:test';
import assert from 'node:assert/strict';
import { chapterSatelliteDuration, chapterSatelliteTiming, coresCaptionEntry, createChapterSatelliteJourney, satelliteFlightDelay } from './chapterSatelliteFlight.js';
import { CHAPTER_RAIL_FLIGHT_MS } from './cinematicTiming.js';

const docks = [{ x: 60, y: 125, width: 90, height: 90 }, { x: 240, y: 180, width: 110, height: 110 },
  { x: 420, y: 235, width: 98, height: 98 }];

test('chapter satellites use staggered curved paths from outside the viewport', () => {
  const entry = createChapterSatelliteJourney(docks, 800, 450, false);
  const start = entry(0);
  assert(start.every(item => item.x + item.width < 0));
  assert.notDeepEqual(entry(.18)[0], start[0]);
  assert.deepEqual(entry(.18).slice(-1), start.slice(-1));
  assert.deepEqual(entry(.80)[0], docks[0]);
  assert.notDeepEqual(entry(.80)[2], docks[2]);
  const midpoint = entry(.36)[0];
  const ratio = (midpoint.x - start[0].x) / (docks[0].x - start[0].x);
  assert(Math.abs(midpoint.y - (start[0].y + (docks[0].y - start[0].y) * ratio)) > 10);
  assert.deepEqual(entry(1), docks);

  const exit = createChapterSatelliteJourney(docks, 800, 450, true, [{ x: -36, y: 11 }]);
  assert.deepEqual(exit(0)[0], { ...docks[0], x: 24, y: 136 });
  assert.deepEqual(exit(.18)[2], docks[2]);
  assert(exit(1).every(item => item.x > 800));
});

test('the five Cores captions wait for the flight, then fade in one after another', () => {
  const flight = 3000;
  for (let i = 0; i < 5; i++) {
    assert.equal(coresCaptionEntry(flight + 100, i, flight), 0);
    if (i) assert(coresCaptionEntry(flight + 500, i, flight) < coresCaptionEntry(flight + 500, i - 1, flight));
    assert.equal(coresCaptionEntry(chapterSatelliteDuration(false, flight, 5), i, flight), 1);
  }
});

test('captions dissolve only while the entire group is docked', () => {
  for (let elapsed = 0; elapsed <= chapterSatelliteDuration(false); elapsed++) {
    const entry = chapterSatelliteTiming(elapsed, false);
    if (entry.travel < 1) assert.equal(entry.captions, 0);
    const exit = chapterSatelliteTiming(elapsed, true);
    if (exit.travel > 0) assert.equal(exit.captions, 1);
  }
  assert.deepEqual(chapterSatelliteTiming(chapterSatelliteDuration(false), false), { travel: 1, captions: 1 });
  assert.deepEqual(chapterSatelliteTiming(chapterSatelliteDuration(true), true), { travel: 1, captions: 1 });
});

test('both satellite flights use a full navigation rail duration, excluding the caption phase', () => {
  for (const flightMs of [CHAPTER_RAIL_FLIGHT_MS, 4200]) for (const exiting of [true, false]) {
    const delay = satelliteFlightDelay(exiting);
    assert.equal(chapterSatelliteTiming(delay, exiting, flightMs).travel, 0);
    assert.equal(chapterSatelliteTiming(delay + flightMs / 2, exiting, flightMs).travel, .5);
    assert.equal(chapterSatelliteTiming(delay + flightMs, exiting, flightMs).travel, 1);
  }
});
