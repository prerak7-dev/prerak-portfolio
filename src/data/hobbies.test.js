import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { hobbies } from './hobbies.js';

test('each hobby has three distinct prints with local artwork and accessible captions', () => {
  assert.deepEqual(hobbies.map(section => section.name), ['Sports', 'Art', 'Music', 'Literature']);
  const files = new Set();
  for (const { prints } of hobbies) {
    assert.equal(prints.length, 3);
    for (const print of prints) {
      assert(existsSync(new URL(print.src)), print.id);
      assert(print.caption.trim() && print.alt.trim());
      files.add(print.src);
    }
  }
  assert.equal(files.size, 12);
});
