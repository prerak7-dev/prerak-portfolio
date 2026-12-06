import test from 'node:test';
import assert from 'node:assert/strict';
import { getSceneCoverProjection } from '../data/cinematicViewport.js';
import { CORE_SUN_CROWNS, getCoresCompositionLayout } from './coresCompositionLayout.js';
import { coreMoonPose, coreMoonSize, coreMoonTurn, createCoreOrbit, sampleCoreOrbit } from './coreOrbit.js';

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

test('satellite turns are independent of orbital travel and honor reduced motion', () => {
  for (let index = 0; index < 5; index++) {
    const start = coreMoonTurn(index, 0, false);
    const next = coreMoonTurn(index, .5, false);
    assert(Math.abs(next - start) > 5 && Math.abs(next - start) < 13);
    assert.equal(coreMoonTurn(index, 20, true), start);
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

test('one closed rail spans the three suns, with clearance at the viewport edges', () => {
  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [1440, 900]]) {
    const portrait = width < height;
    const projection = getSceneCoverProjection(width, height, portrait ? .5 : 16 / 9);
    const layout = getCoresCompositionLayout(projection, width, height, { portrait, contentTop: 80 });
    const rail = createCoreOrbit(layout.suns, width, height, layout);
    const start = sampleCoreOrbit(rail, 0);
    const end = sampleCoreOrbit(rail, 1);
    assert.deepEqual(start, end);
    const radius = coreMoonSize(true, layout) / 2;
    assert(start.x > layout.suns[2].x && start.x + radius < width);
    const left = sampleCoreOrbit(rail, rail.fractionAtRim);
    assert(left.x < layout.suns[0].x && left.x > radius);
    const live = Array.from({ length: 5 }, (_, index) => coreMoonPose(rail, index, 8, false, layout));
    assert(live.some(pose => pose.depth < 0) && live.some(pose => pose.depth > 0));
    assert(live.filter(pose => pose.depth < 0).every(pose => pose.reveal === 0));
    assert(live.every(pose => Math.abs(pose.x - rail.point(pose.angle).x) < .001));
    const still = index => coreMoonPose(rail, index, 0, true, layout);
    for (let i = 0; i < 5; i++) {
      assert(still(i).depth > 0);
      assert.deepEqual(still(i), coreMoonPose(rail, i, 100, true, layout),
        'Reduced-motion moons hold their position and facing');
    }
  }
});
