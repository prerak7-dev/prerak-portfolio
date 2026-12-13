import test from 'node:test';
import assert from 'node:assert/strict';
import { getHomeCompositionLayout, HOME_TRAVELLER_HEAD } from './homeCompositionLayout.js';
import { getContourContentBounds } from './contourContentLayout.js';
import { getSceneCoverProjection } from '../data/cinematicViewport.js';

test('Home reading areas stay below the header and hold three role lines', () => {
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [844, 390], [1101, 701], [1366, 768], [1440, 900], [2560, 1440]]) {
    const cover = Math.max(width, height * 1672 / 941);
    const projection = { left: (width - cover) / 2, top: (height - cover * 941 / 1672) / 2, width: cover, height: cover * 941 / 1672 };
    const header = width <= 1100 || height <= 700 ? 62 : 80;
    const layout = getHomeCompositionLayout(projection, width, height, header);
    assert(layout.sky.top >= header + 10);
    assert(layout.sky.left >= 0 && layout.sky.left + layout.sky.width <= width);
    assert(layout.roleSize * 3.36 <= layout.sky.height + 1);
    assert(layout.sky.top + layout.sky.height < height - 180);
  }
});

test('short landscape chapters reserve the theme and lore control dock', () => {
  const bounds = getContourContentBounds('projects', { left: 0, top: 0, width: 844, height: 475 }, 844, 390);
  assert.equal(bounds.top, 82);
  assert.equal(bounds.top + bounds.height, 292);
  assert(bounds.left + bounds.width <= 844 * .58);
});

test('Home thoughts align to the right of the traveller in both paintings', () => {
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [844, 390], [1366, 768], [1440, 900], [2560, 1440]]) {
    const portrait = height > width;
    const projection = getSceneCoverProjection(width, height, portrait ? .5 : 16 / 9);
    const layout = getHomeCompositionLayout(projection, width, height);
    const [x, y] = HOME_TRAVELLER_HEAD[portrait ? 'portrait' : 'wide'];
    const traveller = { x: projection.left + projection.width * x, y: projection.top + projection.height * y };
    assert(layout.thought.left > traveller.x + 10);
    assert(Math.abs(layout.thought.top - traveller.y) <= 1.01);
    assert(layout.thought.left + layout.mottoWidth <= width - 14);
  }
});

test('the ecliptic title and credit keep the concept landmarks in image space', () => {
  for (const [width, height, portrait] of [[1600, 900, false], [390, 780, true]]) {
    const projection = getSceneCoverProjection(width, height, portrait ? .5 : 16 / 9);
    const { index } = getHomeCompositionLayout(projection, width, height, 55);
    const [left, lead, word, creditX, creditY] = portrait ? [.09, .18, .22, .35, .31] : [.13, .16, .20, .38, .35];
    assert(Math.abs(index.left / width - left) < 1e-8);
    assert(Math.abs(index.top / height - lead) < 1e-8);
    assert(Math.abs((index.top + index['word-drop']) / height - word) < 1e-8);
    assert(Math.abs((index.left + index['credit-inset']) / width - creditX) < 1e-8);
    assert(Math.abs((index.top + index['word-drop'] + index['credit-drop']) / height - creditY) < 1e-8);
  }
});
