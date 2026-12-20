import assert from 'node:assert/strict';
import test from 'node:test';
import { createDiscoveryField, discoveryContext, DISCOVERY_DURATION, findScenicDiscovery, getScenicDiscoveries, isScenicTap } from './scenicDiscoveries.js';
import { getPaintedSubjects } from '../data/paintedSubjects.js';

test('only water responds to a deliberate press in any chapter or orientation', () => {
  for (const portrait of [false, true]) {
    for (let scene = 0; scene < 6; scene++) {
      const targets = getScenicDiscoveries(scene, portrait);
      const water = getPaintedSubjects(scene, portrait).filter(subject => subject.kind === 'water');
      assert.equal(targets.length, water.length);
      for (const target of targets) {
        assert.equal(target.label, 'Stir the water');
        assert.equal(findScenicDiscovery(targets, ...target.region.slice(0, 2)), target);
      }
    }
  }
  assert.equal(findScenicDiscovery(getScenicDiscoveries(0, true), .105, .488), undefined);
});

test('drags and long presses do not trigger ripples', () => {
  assert(isScenicTap({ x: 20, y: 30 }, { x: 22, y: 33 }, 200));
  assert(!isScenicTap({ x: 20, y: 30 }, { x: 20, y: 80 }, 200));
  assert(!isScenicTap({ x: 20, y: 30 }, { x: 22, y: 33 }, 900));
});

test('the Contact lake responds immediately and overlapping wakes settle independently', () => {
  const field = createDiscoveryField();
  const [target] = getScenicDiscoveries(5);
  const point = { x: .37, y: .58 }, context = discoveryContext(5, 'default', false);
  assert(field.trigger(target, point, context, 0));
  assert(field.sample(100)[0].strength > .5);
  assert(field.trigger(target, { ...point, x: .44 }, context, 400));
  const [first, second] = field.sample(1500);
  assert(first.strength < second.strength);
  assert.equal(field.sample(3700).length, 1);
  assert.deepEqual(field.sample(4100), []);
});

test('water ripples retain their lifetime, cooldown, and graceful interruption', () => {
  const field = createDiscoveryField(), [target] = getScenicDiscoveries(0);
  const point = { x: .5, y: .865 }, context = discoveryContext(0, 'default-light', false);
  assert(field.trigger(target, point, context, 0));
  assert(!field.trigger(target, point, context, 1000));
  assert.equal(field.sample(0)[0].strength, 0);
  assert.equal(field.sample(900)[0].strength, 1);
  assert.deepEqual(field.sample(DISCOVERY_DURATION), []);
  assert(field.trigger(target, point, context, 7000));
  field.release(8000);
  assert.equal(field.sample(8000)[0].strength, 1);
  assert(field.sample(8250)[0].strength < 1);
  assert.deepEqual(field.sample(8500), []);
});
