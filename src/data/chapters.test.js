import test from 'node:test';
import assert from 'node:assert/strict';
import { spatialChapters, SCENE_BY_CHAPTER, CHAPTER_SCENE_INDICES, PAINTINGS } from './chapters.js';
import { hobbies } from './hobbies.js';
import { careerRecords, leadershipRecords, degreeRecord } from './chronicleRecords.js';
import { CORE_VOICE_IDS } from './coreSoundscape.js';
import { chapterCue, paintedHarmony } from './chapterSoundscape.js';
import { getPaintedSubjects } from './paintedSubjects.js';

test('chapter order and labels resolve to the same paintings, with a shared chronology', () => {
  assert.deepEqual(CHAPTER_SCENE_INDICES, [0, 1, 2, 3, 3, 4, 5]);
  assert.equal(Object.keys(SCENE_BY_CHAPTER).length, spatialChapters.length);
  spatialChapters.forEach(({ id, painting, index }, i) => {
    assert.equal(index, String(i).padStart(2, '0'));
    assert.equal(SCENE_BY_CHAPTER[id], CHAPTER_SCENE_INDICES[i]);
    assert.equal(PAINTINGS[SCENE_BY_CHAPTER[id]], painting);
  });
  assert.ok(Object.isFrozen(spatialChapters));
});

test('each record and landmark has a playable voice and bounded pan', () => {
  for (const record of [...careerRecords, ...leadershipRecords, degreeRecord]) {
    assert.ok(CORE_VOICE_IDS.includes(chapterCue(record.harmony).kind));
  }
  for (const key of [...hobbies.map(h => h.harmony), 'star', 'beacon', 'courier', 'reader']) {
    const cue = chapterCue(key, 1);
    assert.ok(CORE_VOICE_IDS.includes(cue.kind));
    assert.ok(cue.notes.length >= 2 && cue.notes.every(hz => hz > 0));
    assert.ok(cue.step > 0 && cue.pan <= .45);
  }
  assert.equal(chapterCue('ridge').kind, 'mountain');
  assert.equal(chapterCue('unknown'), null);
});

test('painted sound follows the artwork in both orientations and excludes reflections', () => {
  for (const portrait of [false, true]) {
    for (const scene of [3, 4, 5]) {
      const moon = getPaintedSubjects(scene, portrait).find(s => s.kind === 'spin');
      if (moon) assert.equal(paintedHarmony(scene, portrait, ...moon.region), 'gratitude');
      assert.equal(paintedHarmony(scene, portrait, -0.1, 0.5), null);
    }
    assert.equal(paintedHarmony(5, portrait, .5, .98), null);
  }
});
