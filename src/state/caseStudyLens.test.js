import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { CASE_STUDY_RUNTIME_ASSETS, caseStudyGeometry, caseStudyRim, caseStudySurface, onCaseStudySurface } from '../data/caseStudyArt.js';
import { createCaseStudyLens } from './caseStudyLens.js';
import { caseDockPositions } from '../hooks/useCaseStudyDock.js';
import { createRailJourney, railItemsOverlap } from '../utils/chapterRailLayout.js';

test('a returning satellite starts from its current position and settles back to the painting', () => {
  const lens = createCaseStudyLens();
  lens.aim(true, 0);
  const halfway = lens.sample(730);
  assert.equal(halfway, .5);
  const incomingSpeed = (halfway - lens.sample(729.9)) / .1;
  lens.aim(false, 730);
  assert.equal(lens.sample(730), halfway);
  assert(Math.abs((lens.sample(730.1) - halfway) / .1 - incomingSpeed) < .00001);
  assert(lens.sample(1150) < halfway);
  lens.aim(true, 1150);
  assert(lens.sample(1430) > lens.sample(1150));
  assert.equal(lens.sample(3000), 1);
});

test('reduced motion opens and closes without flight', () => {
  const lens = createCaseStudyLens();
  lens.aim(true, 0, true);
  assert.equal(lens.sample(0), 1);
  lens.aim(false, 25, true);
  assert.equal(lens.sample(25), 0);
});

test('the engraved disk covers the reading area and all seasonal miniatures are packaged', () => {
  const [x, y, r] = caseStudyGeometry(1440, 900, false, false).destination;
  assert(x - r < .25 * 1440 && x + r > 1440);
  assert(Math.hypot(x - .32 * 1440, y - .15 * 900) < r);
  const [mobileX, mobileY, mobileRadius] = caseStudyGeometry(390, 844, true, true).destination;
  assert(Math.hypot(mobileX - 22, mobileY - 308) < mobileRadius);
  assert.equal(CASE_STUDY_RUNTIME_ASSETS.length, 16);
  CASE_STUDY_RUNTIME_ASSETS.forEach(path => assert(existsSync(new URL(`../../public/${path}`, import.meta.url)), path));
});

test('both rail curves and outside clicks use the same moving satellite surface', () => {
  const projection = { left: -92, top: 0, width: 1600, height: 900 };
  for (const progress of [0, .33, .67, 1]) {
    const surface = caseStudySurface(1440, 900, projection, false, false, progress, -3, 2);
    const upper = caseStudyRim(surface, surface.x, true);
    const left = caseStudyRim(surface, surface.y);
    assert.equal(upper, surface.y - surface.ry);
    assert.equal(left, surface.x - surface.rx);
    assert(onCaseStudySurface(surface, left + 1, surface.y));
    assert(!onCaseStudySurface(surface, left - 1, surface.y));
    assert(!onCaseStudySurface(surface, surface.x, upper - 1));
  }
});

test('the project moons fan into a diagonal orbit and return along the chapter flight path', () => {
  for (const [width, height, buttonWidth] of [[1440, 900, 185], [844, 390, 148], [393, 851, 115]]) {
    const open = Array.from({ length: 3 }, (_, index) => ({
      x: width < height ? 18 + index * (buttonWidth + 6) : 25,
      y: width < height ? 240 : 115 + index * 80, width: buttonWidth, height: 73,
    }));
    const closed = caseDockPositions(open, width, height, width < height ? 232 : 103);
    assert(closed[0].x < closed[1].x && closed[1].x < closed[2].x);
    assert(closed[0].y < closed[1].y && closed[1].y < closed[2].y);
    assert(!railItemsOverlap(closed[0], closed[1], 0));
    assert(!railItemsOverlap(closed[1], closed[2], 0));
    const journey = createRailJourney(closed, open, { left: 12, right: width - 12, top: 103, bottom: height - 48 }, value => value);
    assert.deepEqual(journey(0), closed);
    assert.deepEqual(journey(1), open);
    assert.notEqual(journey(.5)[2].y, (closed[2].y + open[2].y) / 2);
  }
});
