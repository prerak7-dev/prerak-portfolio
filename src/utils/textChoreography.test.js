import test from 'node:test';
import assert from 'node:assert/strict';
import { homeTextChoreography, HOME_IDENTITY_ENTRY_MS, HOME_IDENTITY_LEAD_MS, TEXT_ENTRY_MS } from './textChoreography.js';

test('Home reveals the header identity once, ahead of the role and then the motto', () => {
  const roleStart = HOME_IDENTITY_LEAD_MS;
  assert.equal(homeTextChoreography(0, true).identity, 0);
  assert.equal(homeTextChoreography(roleStart - 1, true).role, 0);
  assert(homeTextChoreography(roleStart, true).identity > 0);
  assert.equal(homeTextChoreography(HOME_IDENTITY_ENTRY_MS, true).identity, 1);
  for (let elapsed = 30; elapsed < 4500; elapsed += 30) {
    const timing = homeTextChoreography(elapsed, true);
    assert(timing.identity >= homeTextChoreography(elapsed - 30, true).identity);
    assert(timing.stage !== 'identity-exit');
  }
  assert.equal(homeTextChoreography(roleStart + TEXT_ENTRY_MS, true).motto, 0);
  assert.equal(homeTextChoreography(roleStart + TEXT_ENTRY_MS + 200, true).role, 1);
  assert.equal(homeTextChoreography(10000, true).stage, 'complete');
});

test('Returning Home retains the docked identity and starts with the role', () => {
  assert.equal(homeTextChoreography(0).stage, 'role');
  assert.equal(homeTextChoreography(0).identity, 1);
  assert.equal(homeTextChoreography(TEXT_ENTRY_MS).motto, 0);
  assert.equal(homeTextChoreography(10000).motto, 1);
});

test('the eclipse rises through the title and settles during the motto', () => {
  const titleStart = HOME_IDENTITY_LEAD_MS;
  assert.equal(homeTextChoreography(0, true).eclipse, 0);
  assert(homeTextChoreography(titleStart, true).eclipse > 0);
  assert(homeTextChoreography(titleStart + TEXT_ENTRY_MS, true).eclipse < 1);
  assert.equal(homeTextChoreography(titleStart + TEXT_ENTRY_MS * 2, true).eclipse, 1);
});
