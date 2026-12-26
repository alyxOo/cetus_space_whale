// The story: it is told before a new voyage and only once, the worlds remember when they wake, the ending waits for that, and what is said to be true fits the game.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { texts } from '../src/data/texts.js';
import { GROUNDS } from '../src/data/voyages/endless/grounds.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { drawNext, events, game, hands, locks, menus, placeOf, putOver, run, sound } from './whole.mjs';

const { raiseCurtain } = await import('../src/play/voyage.js'); // after whole.mjs, which puts stand-ins in the place of the graphics card
const { state } = game;
const { story } = texts;
/** what was told since the last time, of one kind: page, tell, say or arrive */
const heard = (kind) =>
  events
    .splice(0)
    .filter(([name]) => name === kind)
    .map(([, text]) => text);

test('a new voyage begins with its story, page after page, and then you swim', async () => {
  for (const voyage of ['cetus', 'solar', 'endless']) {
    heard('page');
    await game.start({ voyage, seed: 3, tells: true });
    assert.deepEqual([state.mode, menus.open], ['opening', 'opening'], voyage);
    const { position } = game.player;
    const start = position.clone();
    for (let page = 0; page < story.openings[voyage].length; page++) {
      run(2);
      game.tale.turn();
    }
    assert.deepEqual(heard('page'), story.openings[voyage], voyage);
    assert.equal(state.mode, 'play', voyage);
    assert.ok(position.distanceTo(start) < 60 && state.seconds === 0, 'the voyage itself has not begun before');
    game.leave();
  }
});

test('the whale of the first page gets ready before everything else that nobody needs on the title', async () => {
  await game.start({ voyage: 'cetus', fresh: true });
  const { meshes } = game.parts.constellation;
  const rest = await raiseCurtain(game.parts, new Set());
  assert.ok(rest.length > meshes.length + 3, `only ${rest.length} parts`);
  assert.deepEqual(new Set(rest.slice(0, meshes.length)), new Set(meshes));
  assert.equal(new Set(rest).size, rest.length, 'nothing stands there twice');
  game.leave();
});

test('it is told once, and again only for those who begin the voyage anew. One press skips it', async () => {
  await game.start({ voyage: 'cetus', tells: true });
  assert.equal(state.mode, 'play', 'that was told already');
  await game.start({ voyage: 'cetus', fresh: true, tells: true });
  assert.equal(state.mode, 'opening');
  run(1);
  game.tale.skip();
  assert.equal(state.mode, 'play');
  run(1);
  game.tale.skip();
  game.tale.turn();
  assert.equal(state.mode, 'play', 'and nothing is left of it');
  state.awake.add('diphda');
  game.leave();
  await game.start({ voyage: 'cetus', tells: true });
  assert.equal(state.mode, 'play', 'nobody who is in the middle of a voyage hears how it began');
  game.leave();
});

test('whoever lets it swim does not have to turn the pages', async () => {
  await game.start({ voyage: 'solar', fresh: true, tells: true, auto: true });
  heard('page');
  assert.equal(state.mode, 'opening');
  drawNext();
  await new Promise((go) => setTimeout(go));
  assert.equal(locks.size, 1, 'and the screen stays on, although nobody touches it');
  const seconds = run(90, () => state.mode === 'play');
  assert.deepEqual(heard('page'), story.openings.solar.slice(1));
  assert.ok(seconds > 30 && seconds < 70, `there is time to read, and it does not take for ever: ${seconds.toFixed(0)} s`);
  assert.ok(state.auto);
  game.leave();
});

test('she is in the sky while the story is told, and gone when you swim', async () => {
  await game.start({ voyage: 'cetus', fresh: true, tells: true });
  const { constellation } = game.parts;
  const { uTold, uFlesh } = constellation.uniforms;
  run(0.9);
  assert.ok(uTold.value.z === 1 && uFlesh.value === 0, 'her stars shine, but the camera is still inside of her');
  run(4);
  assert.ok(uFlesh.value === 1 && uTold.value.x === 0 && uTold.value.y === 1, 'alive');
  game.tale.turn();
  game.tale.turn();
  run(4);
  assert.ok(uTold.value.x === 1 && uTold.value.y === 0 && uFlesh.value === 1, 'stone, and she does not move any more');
  game.tale.turn();
  run(6);
  assert.equal(uTold.value.z, 0, 'no star shines');
  game.tale.turn();
  game.tale.turn();
  assert.equal(state.mode, 'play');
  run(5);
  assert.equal(uFlesh.value, 0);
  game.leave();
});

test('a world of the story remembers when it wakes, after its name and before the other news, and the end waits for it', async () => {
  await game.start({ voyage: 'cetus', fresh: true });
  heard('tell');
  const { rules, world } = game.parts;
  putOver(placeOf('diphda'), 900);
  rules.wakeUp(placeOf('diphda'));
  const order = [];
  run(20, () => {
    for (const [name, text] of events.splice(0)) if (['tell', 'say'].includes(name)) order.push(text);
    return false;
  });
  const { diphda } = story.parts;
  const settled = order.findIndex(
    (text) => text === texts.news.settle('Bottlenose dolphins', 'Diphda') || / coming home to Diphda$/.test(text),
  );
  assert.ok(order.includes(diphda.memory), order.join(' | '));
  assert.ok(settled > order.indexOf(diphda.memory), 'who comes to live there is told afterwards');
  const last = world.voyage.main.at(-1);
  for (const id of world.voyage.main) if (!placeOf(id).awake) rules.wakeUp(placeOf(id));
  heard('tell');
  let told = Infinity;
  const over = run(40, () => {
    if (told === Infinity && events.some(([name, text]) => name === 'tell' && text === story.parts[last].memory)) told = 0;
    else if (told < Infinity) told += 1 / 30;
    return state.mode === 'finale';
  });
  assert.ok(over < 30 && told > 8, `the memory of the last world stood there for ${told.toFixed(1)} s`);
  run(20);
  assert.equal(menus.open, 'finale');
  menus.hide();
  game.leave();
});

test('every world that tells the story has something to remember, in every sky', () => {
  assert.deepEqual(Object.keys(story.parts), VOYAGES.cetus.main);
  for (let seed = 1; seed < 60; seed++) {
    const { main, bodies } = createEndless(seed);
    for (const id of main) {
      const { surface } = bodies.find((body) => body.id === id);
      assert.ok(story.answers[surface], `${surface} in sky ${seed}`);
    }
  }
  for (const ground of Object.keys(story.answers)) assert.ok(GROUNDS[ground], `there is no ground called ${ground}`);
});

test('the numbers in the story are right', () => {
  const radius = VOYAGES.solar.bodies.find(({ id }) => id === 'earth').radius;
  const far = VOYAGES.solar.bodies.find(({ id }) => id === 'earth').at.length();
  const times = 149.6e6 / 6371 / (far / radius);
  const said = story.truths.solar.opening.join(' ').match(/about (\d+) times as far/)[1];
  assert.ok(Math.abs(times / said - 1) < 0.03, `it is ${times.toFixed(0)} times as far`);
  const years = (30 * 149.6e9) / 2.09 / (365.25 * 86400); // at the pace of a humpback, see research/animals.md
  const claimed = story.openings.solar
    .join(' ')
    .match(/about ([\d,]+) years/)[1]
    .replace(',', '');
  assert.ok(Math.abs(years / Number(claimed) - 1) < 0.05, `${years.toFixed(0)} years`);
});

test('nobody sings on when the story is over', () => assert.equal(sound.isSinging, false));

test('nobody has to wait for the words at the end, and they never cover another page', async () => {
  await game.start({ voyage: 'cetus', fresh: true });
  run(1);
  game.finale();
  menus.hide();
  run(1);
  assert.equal(menus.open, null, 'the whale comes first');
  hands.taps.push('pause');
  run(0.1);
  assert.deepEqual([state.mode, menus.open], ['finale', 'finale'], 'one press, and there they are');
  menus.show('voyages');
  run(10);
  assert.equal(menus.open, 'voyages');
  menus.show('finale');
  menus.handlers.resume();
  assert.deepEqual([state.mode, menus.open], ['play', null]);
  game.leave();
});
