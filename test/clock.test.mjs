// The clock of the game, and what is planned on it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceClock, forgetPlans, later, now } from '../src/core/clock.js';

test('plans happen when their time has come, the earliest first', () => {
  const said = [];
  later(1, () => said.push('a'));
  later(1, () => {
    said.push('b');
    later(0, () => said.push('soon'));
  });
  later(0.5, () => said.push('first'));
  advanceClock(0.4);
  assert.deepEqual(said, []);
  advanceClock(0.8);
  assert.deepEqual(said, ['first', 'a', 'b']);
  advanceClock(0);
  assert.deepEqual(said, ['first', 'a', 'b', 'soon']);
  assert.ok(Math.abs(now() - 1.2) < 1e-9);
});

test('one plan can cancel all others, also those of the same moment', () => {
  const said = [];
  later(1, () => forgetPlans());
  later(1, () => said.push('never'));
  later(2, () => said.push('never'));
  advanceClock(1);
  advanceClock(9);
  assert.deepEqual(said, []);
});
