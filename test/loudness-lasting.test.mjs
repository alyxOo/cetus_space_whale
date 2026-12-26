// What goes on and on, like sliding over sand, a volcano or the deep of a sea, stays well below the music. See test/loudness.test.mjs for all other sounds.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tooDeep, tooLoud } from './hear.mjs';

test('what lasts stays well below the band, also at its loudest', () => {
  assert.deepEqual(tooLoud(['lasts']), []);
});

test('what hums, howls and roars can be heard on the small loudspeaker of a phone as well', () => {
  assert.deepEqual(tooDeep(['lasts']), []);
});
