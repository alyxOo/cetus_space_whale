// What is left over when something ends in the middle: a voyage that loads while the graphics card gives up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { game, losePicture, menus } from './whole.mjs';

const { state } = game;
const wait = (ms) => new Promise((go) => setTimeout(go, ms));

// it is the last one, because nothing goes on after that
test('the words about a lost picture stay, also when it is lost while a voyage loads', async () => {
  const loading = game.start({ voyage: 'solar' });
  let isOver = false;
  loading.then(() => (isOver = true));
  await wait(1);
  assert.equal(menus.open, 'loading');
  losePicture();
  assert.equal(menus.open, 'lost');
  await wait(3000);
  assert.equal(menus.open, 'lost');
  assert.ok(!isOver && state.mode !== 'play', 'nobody swims off without a picture');
});
