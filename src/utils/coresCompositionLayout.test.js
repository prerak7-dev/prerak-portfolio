import test from 'node:test';
import assert from 'node:assert/strict';
import { getSceneCoverProjection } from '../data/cinematicViewport.js';
import { CORE_SUN_CROWNS, getCoresCompositionLayout } from './coresCompositionLayout.js';
import { coreSatellitePose } from './coreSatelliteMotion.js';

test('each core follows its painted sun crown in both compositions', () => {
  for (const portrait of [false, true]) {
    const [width, height] = portrait ? [768, 1024] : [1440, 900];
    const projection = getSceneCoverProjection(width, height, portrait ? .5 : 16 / 9);
    const layout = getCoresCompositionLayout(projection, width, height, { portrait, contentTop: 150 });
    layout.anchors.forEach((anchor, index) => {
      const point = CORE_SUN_CROWNS[portrait ? 'portrait' : 'landscape'][index];
      assert(Math.abs(anchor.left + anchor.width / 2 - projection.left - point.x * projection.width) < .001);
      assert(anchor.top + anchor.height / 2 < projection.top + point.y * projection.height);
    });
    const moved = getCoresCompositionLayout({ ...projection, left: projection.left + 8, top: projection.top + 3 }, width, height, { portrait, contentTop: 150 });
    moved.anchors.forEach((anchor, index) => {
      assert(Math.abs(anchor.left - layout.anchors[index].left - 8) < .001);
      assert(Math.abs(anchor.top - layout.anchors[index].top - 3) < .001);
    });
  }
});

test('the three sun faces include their engraving but stop at the painted horizon', () => {
  for (const [width, height] of [[390, 844], [1440, 900], [844, 390]]) {
    const portrait = width < height;
    const projection = getSceneCoverProjection(width, height, portrait ? .5 : 16 / 9);
    const { anchors, engravings, sunFaces } = getCoresCompositionLayout(projection, width, height, { portrait, contentTop: 140 });
    sunFaces.forEach((face, i) => {
      const { left, top } = anchors[i];
      const bottom = top + face['face-top'] + face['face-height'] - face['face-cut'];
      assert(face['face-cut'] > 0, 'The sun does not extend its hit area into the water');
      assert(Math.abs(left + face['face-left'] + face['face-width'] / 2 - engravings[i].left) < .001);
      assert(engravings[i].top >= top + face['face-top'] && engravings[i].top < bottom);
    });
  }
});

test('satellite centers float within a few pixels without disturbing their anchors', () => {
  for (let index = 0; index < 5; index++) {
    const start = coreSatellitePose(index, 0, {});
    const next = coreSatellitePose(index, .5, {});
    assert.notDeepEqual(next, start);
    assert(Math.abs(next.x) < 2 && Math.abs(next.y) <= 5);
    assert.deepEqual(coreSatellitePose(index, 20, { reducedMotion: true }), { x: 0, y: 0 });
  }
});

test('titles, reading sky and controls stay separate on phones, tablets and desktop', () => {
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [844, 390], [568, 320], [1440, 900]]) {
    const portrait = width < height;
    const projection = getSceneCoverProjection(width, height, portrait ? .5 : 16 / 9);
    const contentTop = portrait ? width < 700 ? height <= 680 ? 196 : 208 : 154 : height <= 500 ? 74 : 104;
    const layout = getCoresCompositionLayout(projection, width, height, { portrait, contentTop });
    const separate = (a, b) => a.left + a.width <= b.left || b.left + b.width <= a.left
      || a.top + a.height <= b.top || b.top + b.height <= a.top;
    for (const [index, anchor] of layout.anchors.entries()) {
      assert(anchor.height >= 44 && anchor.left >= 0 && anchor.left + anchor.width <= width);
      assert(anchor.top >= contentTop && anchor.top + anchor.height < layout.footer.top);
      assert(separate(layout.detail, anchor));
      for (const other of layout.anchors.slice(index + 1)) assert(anchor.left + anchor.width <= other.left);
    }
    assert(separate(layout.heading, layout.detail));
    assert(layout.detail.width >= 150 && layout.detail.top + layout.detail.height <= height);
  }
});

test('five atlas anchors fit the layout without competing hit targets', () => {
  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [1440, 900]]) {
    const portrait = width < height;
    const projection = getSceneCoverProjection(width, height, portrait ? .5 : 16 / 9);
    const { satellites } = getCoresCompositionLayout(projection, width, height,
      { portrait, contentTop: portrait ? 194 : 80 });
    assert.equal(satellites.length, 5);
    assert(satellites.slice(0, 4).every(moon => moon.size < satellites[4].size));
    satellites.forEach(({ left, top, hit }, index) => {
      assert(hit >= 44 && left >= hit / 2 && left <= width - hit / 2 && top <= height - hit / 2);
      satellites.slice(index + 1).forEach(other => {
        const reach = (hit + other.hit) / 2;
        assert(Math.abs(left - other.left) >= reach || Math.abs(top - other.top) >= reach);
      });
    });
  }
});

test('the introduction balances the title and Belief without crossing a nearer sun label', () => {
  const names = [{ width: 70, height: 36 }, { width: 85, height: 36 }, { width: 85, height: 36 }];
  const introMetrics = { titleBottom: 50, rowHeight: 50, subtitleHeight: 160, names };
  const { heading, anchors } = getCoresCompositionLayout(getSceneCoverProjection(1440, 900, 16 / 9), 1440, 900,
    { contentTop: 130, introMetrics });
  const beliefTop = anchors[0].top + (anchors[0].height - names[0].height) / 2;
  assert.equal(heading['intro-gap'], beliefTop - heading.top - heading.height);

  const compact = getCoresCompositionLayout(getSceneCoverProjection(390, 844, .5), 390, 844,
    { portrait: true, contentTop: 235, introMetrics: { ...introMetrics, subtitleHeight: 115 } });
  const courageTop = compact.anchors[1].top + (compact.anchors[1].height - names[1].height) / 2;
  assert(compact.heading['intro-gap'] >= 4);
  assert(compact.heading.top + compact.heading.height <= courageTop - 8);
});

test('Hope clears both the Love button and the Wonder title on a laptop', () => {
  const { anchors, satellites } = getCoresCompositionLayout(getSceneCoverProjection(1200, 750, 16 / 9),
    1200, 750, { contentTop: 130 });
  const [, , , hope, love] = satellites;
  const dx = Math.abs(hope.left - love.left), dy = Math.abs(hope.top - love.top);
  assert(Math.max(dx, dy) >= (hope.hit + love.hit) / 2);
  assert(Math.hypot(dx, dy) >= (hope.halo + love.halo) / 2);
  assert(hope.top + hope.halo / 2 < anchors[2].top);
});

test('desktop enlarges each moon separately and keeps its caption inside the viewport', () => {
  const projection = getSceneCoverProjection(1440, 900, 16 / 9);
  const regular = getCoresCompositionLayout(projection, 1440, 900, { contentTop: 105, desktop: false });
  const large = getCoresCompositionLayout(projection, 1440, 900, { contentTop: 105, desktop: true });
  large.satellites.forEach((moon, i) => {
    assert.equal(moon.size, regular.satellites[i].size * 1.5);
    assert(moon.halo > moon.size);
    assert(moon.left - moon.halo / 2 >= 0 && moon.left + moon.halo / 2 <= 1440);
    assert(moon.top - moon.halo / 2 >= 0 && moon.top + moon.halo / 2 <= 900);
  });
});
