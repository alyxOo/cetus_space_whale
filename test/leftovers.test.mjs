// What is left over when something ends in the middle: a voyage that loads while the graphics card gives up, and news that nobody has read yet.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { events, game, losePicture, menus, placeOf, putOver, run } from './whole.mjs';

const { state, logbook } = game;
const wait = (ms) => new Promise((go) => setTimeout(go, ms));
const said = () => events.filter(([what]) => what === 'say').map(([, text]) => text);

test('what happens on the title is no news at the next start', async () => {
  await game.start({ voyage: 'cetus', fresh: true });
  const diphda = placeOf('diphda');
  putOver(diphda, 300);
  game.parts.rules.wakeUp(diphda);
  run(1);
  game.pause(true);
  events.length = 0;
  game.leave();
  // who comes to live there would be told now, and later shooting stars fall behind the title
  run(20);
  game.parts.phenomena.shower();
  run(2);
  assert.deepEqual(said(), []);
  await game.start({});
  run(30, () => said().length > 0);
  assert.ok(said().length > 0, 'while you swim you hear of the shooting stars');
  game.leave();
});

test('nobody is met on the title, but as soon as you swim', async () => {
  await game.start({ voyage: 'cetus', fresh: true });
  game.pause(true);
  game.leave();
  const { life, world } = game.parts;
  const group = life.groups.find(({ species }) => species !== 'humpback' && !(species in logbook.animals));
  // they pass by right behind the title
  world.start.position.copy(group.members[0].body.position).add({ x: 30, y: 0, z: 0 });
  events.length = 0;
  run(3);
  assert.ok(!(group.species in logbook.animals), group.species);
  await game.start({});
  run(2);
  assert.ok(group.species in logbook.animals);
  assert.ok(
    said().some((text) => text.startsWith('You have met')),
    said().join(', '),
  );
  game.leave();
});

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
