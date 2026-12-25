// Whole journeys: what a player goes through between the title and the finale, with the real rules, animals and landmarks but without a page
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { texts } from '../src/data/texts.js';
import { breakWorlds, drawNext, events, game, hands, hideTab, locks, menus, placeOf, putOver, run, saved, sound } from './whole.mjs';

const { state, logbook } = game;

test('every landmark can be found, also those that lie right above a world', async () => {
  for (const voyage of ['cetus', 'solar', 'endless']) {
    await game.start({ voyage, seed: 7 });
    const { flight, phenomena } = game.parts;
    assert.ok(phenomena.list.length > 4, voyage);
    for (const place of phenomena.list) {
      if (place.kind === 'meteors') continue; // they come to you
      const { position, radius } = place;
      // from outside, where the sign leads you
      flight.put(position.clone().addScaledVector(position.clone().normalize(), radius * 0.9), position);
      run(1);
      assert.ok(logbook.phenomena[place.id], `${place.name} in ${voyage}`);
    }
    game.leave();
  }
  assert.equal(state.mode, 'title');
});

test('lessons are learned by your own hands, not by the autopilot', async () => {
  const known = () => saved('lessons') ?? [];
  await game.start({ voyage: 'cetus', fresh: true });
  run(4);
  assert.deepEqual(known(), [], 'at first it turns to its goal by itself');
  game.setAuto(true);
  let isSung = false;
  run(60, () => void (isSung ||= sound.isSinging));
  assert.ok(isSung && state.krill > 0, 'it has eaten and sung by itself');
  assert.deepEqual(known(), ['autopilot']);
  game.setAuto(false);
  hands.sing = true;
  hands.steer = { x: 1, y: 0 };
  run(1);
  hands.sing = false;
  hands.steer = { x: 0, y: 0 };
  hands.taps.push('call', 'rollLeft');
  hands.look = { x: 0.2, y: 0, zoom: 1, held: true };
  run(1);
  // somebody may be close enough to answer your call, and food may be right before the mouth
  const yours = known().filter((id) => !['talk', 'feed'].includes(id));
  assert.deepEqual(yours.sort(), ['autopilot', 'call', 'look', 'roll', 'sing', 'steer']);
  game.leave();
});

test('there is sound again when you come back from another tab', async () => {
  const loading = game.start({ voyage: 'endless', seed: 7 });
  hideTab(true);
  await loading;
  assert.equal(sound.isOn, false);
  hideTab(false);
  assert.deepEqual([state.mode, sound.isOn], ['play', true], 'it was loaded in the background');
  hideTab(true);
  hideTab(false);
  assert.deepEqual([state.mode, sound.isOn], ['paused', false], 'a pause stays a pause');
  // the page with the volumes can be heard
  sound.isOn = true;
  menus.showSettings('sound');
  hideTab(true);
  hideTab(false);
  assert.ok(sound.isOn);
  game.leave();
});

test('a cloud ends where you leave the voyage', async () => {
  const dive = () => {
    const { flight, world } = game.parts;
    const [{ position }] = world.clouds;
    flight.put(position.clone(), position.clone().add({ x: 100, y: 0, z: 0 }));
    run(2);
    assert.ok(sound.isMuffled && flight.under, 'everything sounds dull in there');
    game.pause(true);
  };
  await game.start({ voyage: 'cetus' });
  dive();
  game.leave();
  assert.equal(sound.isMuffled, false, 'not on the title');
  events.length = 0;
  await game.start({});
  run(2);
  assert.ok(!events.some(([what]) => what === 'splash'), 'and it does not leap out of nothing at the next start');
  dive();
  await game.start({ voyage: 'solar' });
  assert.equal(sound.isMuffled, false, 'nor in another voyage');
  game.leave();
});

test('nobody hangs before the sun with an open mouth', async () => {
  for (const species of ['humpback', 'whaleshark']) {
    logbook.animals[species] = 9;
    await game.start({ voyage: 'cetus', species, auto: true });
    putOver(placeOf('diphda'), 200);
    const isFilter = species === 'whaleshark';
    run(60, () => game.player.gape > 0.9 && (!isFilter || sound.rush > 0));
    assert.ok(game.player.gape > 0.9, `${species} eats`);
    game.pause(true);
    if (isFilter) {
      // the water stops running when somebody else takes over
      game.swimAs('humpback');
      assert.equal(sound.rush, 0);
      game.swimAs(species);
      sound.rush = 1;
    }
    game.leave();
    run(1);
    assert.deepEqual([game.player.gape, sound.rush], [0, 0], `${species} on the title`);
  }
});

test('a finale that was missed comes the next time', async () => {
  await game.start({ voyage: 'cetus', fresh: true });
  const { main } = game.parts.world.voyage;
  for (const id of main) game.parts.rules.wakeUp(placeOf(id));
  run(4);
  game.pause(true);
  game.leave();
  // the page is closed here, and this voyage has to be read again
  await game.start({ voyage: 'solar' });
  game.leave();
  await game.start({ voyage: 'cetus' });
  assert.equal(state.finished, false);
  run(20, () => state.mode === 'finale');
  assert.equal(state.mode, 'finale');
  run(9);
  assert.equal(menus.open, 'finale');
  menus.handlers.resume();
  run(20);
  assert.deepEqual([state.mode, state.finished], ['play', true], 'and only once');
  assert.ok(game.shared.uLife.value > 0.9, 'the sky is full of light now');
  game.leave();
  await game.start({ voyage: 'endless', seed: 8 });
  assert.equal(game.shared.uLife.value, 0, 'and dark again where everybody sleeps');
  game.leave();
});

test('it turns upright when you switch the autopilot off, and only then', async () => {
  logbook.animals.narwhal = 9;
  await game.start({ voyage: 'cetus', species: 'narwhal', auto: true });
  const { flight } = game.parts;
  const swimOnItsBack = () => run(200, () => flight.onBack);
  swimOnItsBack();
  assert.ok(flight.onBack, 'narwhals do that all the time');
  game.setAuto(false);
  assert.equal(flight.onBack, false);
  run(2);
  game.setAuto(true);
  run(1);
  assert.equal(flight.onBack, false, 'nothing is left over for later');
  game.leave();
});

test('a new start does not take over how you lay and where you had put the camera', async () => {
  await game.start({ voyage: 'cetus', auto: true });
  run(1);
  hands.look = { x: 0.8, y: 0.2, zoom: 1.5, held: true };
  hands.taps.push('rollRight');
  run(2);
  assert.ok(game.parts.view.isYours && game.parts.flight.onBack);
  game.pause(true);
  game.leave();
  run(1);
  assert.ok(Math.cos(game.player.turned) > 0.99, 'upright before the sun');
  await game.start({ auto: true });
  run(1);
  assert.equal(game.parts.view.isYours, false, 'the film can begin');
  game.leave();
});

test('the screen stays on while the animal swims by itself, and only then', async () => {
  const settle = () => {
    drawNext();
    return new Promise((go) => setTimeout(go, 1));
  };
  await game.start({ voyage: 'cetus', auto: true });
  await settle();
  assert.equal(locks.size, 1);
  // somebody looks something up in another tab
  hideTab(true);
  hideTab(false);
  assert.equal(state.mode, 'paused');
  await settle();
  menus.handlers.resume();
  await settle();
  assert.deepEqual([state.alone, locks.size], [true, 1], 'and comes back');
  game.pause(true);
  await settle();
  assert.equal(locks.size, 0, 'a pause may last');
  game.leave();
  await settle();
  assert.equal(locks.size, 0, 'the title too');
});

test('it turns to its first goal at the beginning, and never when you have just taken the helm', async () => {
  /** degrees by which it turns within seconds while nobody touches anything */
  const turnedAfter = (seconds) => {
    const before = game.player.forward.clone();
    run(seconds);
    return (before.angleTo(game.player.forward) * 180) / Math.PI;
  };
  await game.start({ voyage: 'cetus', fresh: true });
  assert.ok(turnedAfter(3) > 40, 'toward the first world');
  game.leave();
  await game.start({ auto: true });
  run(1);
  const { flight, rules } = game.parts;
  const { position } = game.player;
  const away = position.clone().multiplyScalar(2).sub(rules.target.position);
  flight.put(position.clone(), away);
  game.setAuto(false);
  assert.ok(turnedAfter(3) < 10, 'you steer');
  game.leave();
});

test('a mark is gone as soon as you have been there, whatever it was', async () => {
  await game.start({ voyage: 'cetus', fresh: true });
  const { rules, flight, swarms } = game.parts;
  assert.equal(texts.news.onTheWay({ kind: 'food', name: texts.food.cod }), 'On the way to the Arctic cod');
  const diphda = placeOf('diphda');
  const goTo = (place) => {
    flight.put(place.clone(), place.clone().multiplyScalar(2));
    run(0.1);
  };
  // a place on the ground of the world that you are at
  putOver(diphda, 400);
  run(3);
  hands.click = { x: 0.5, y: 0.8 };
  run(0.1);
  const { thing, close, spot, position } = rules.marked;
  assert.ok(thing === diphda && close, 'the ground ahead');
  goTo(position.clone().addScaledVector(spot, 120));
  assert.equal(rules.marked, null, 'a place on the ground');
  // the same world as a whole, seen from outside
  putOver(diphda, diphda.radius * 2);
  menus.handlers.setCourse('diphda');
  run(0.1);
  assert.equal(rules.marked.thing, diphda);
  putOver(diphda, 300);
  run(0.1);
  assert.equal(rules.marked, null, 'a world that you come back to');
  // a landmark, when you are already in it
  const galaxy = placeOf('m77');
  goTo(galaxy.position.clone().add({ x: galaxy.radius * 0.9, y: 0, z: 0 }));
  menus.handlers.setCourse('m77');
  run(0.1);
  assert.equal(rules.marked.thing, galaxy);
  goTo(galaxy.position.clone().add({ x: galaxy.radius * 0.3, y: 0, z: 0 }));
  assert.equal(rules.marked, null, 'the middle of a landmark');
  // food that you leave behind
  putOver(diphda, 200);
  run(4);
  const swarm = swarms.nearest(game.player.position, 1000);
  rules.mark({ kind: 'food', thing: swarm, name: 'Krill', position: swarm.center, radius: swarm.radius, born: swarm.born });
  assert.ok(rules.marked);
  putOver(diphda, 200, swarm.center.clone().sub(diphda.position).negate());
  run(4);
  assert.equal(rules.marked, null, 'the sign does not jump to the next swarm');
  game.leave();
});

test('a whale holds its breath while it sings, and while it lies on its back', async () => {
  await game.start({ voyage: 'cetus', species: 'humpback' });
  putOver(placeOf('diphda'), 5000);
  /** its own blows, the wild ones around are none of our business */
  const blows = () => events.filter(([what, animal]) => what === 'blow' && animal === game.player).length;
  events.length = 0;
  run(90, () => blows() > 0);
  assert.equal(blows(), 1, 'the first of three');
  hands.sing = true;
  run(8);
  assert.equal(blows(), 1);
  hands.sing = false;
  run(60, () => blows() > 3);
  assert.ok(blows() > 3, 'and then it breathes again');
  run(8);
  game.player.turnOver(1, 1);
  run(3);
  events.length = 0;
  run(70);
  assert.ok(game.parts.flight.onBack, 'still on its back');
  assert.equal(blows(), 0, 'nobody blows through its own belly');
  game.player.turnOver(1, 1);
  run(20, () => blows() > 0);
  assert.equal(blows(), 1);
  game.leave();
});

test('whoever comes back to a world hears something about it, in every voyage', async () => {
  for (const [voyage, id] of Object.entries({ cetus: 'diphda', solar: 'mars' })) {
    await game.start({ voyage, fresh: true });
    const place = placeOf(id);
    if (place.sleeps) game.parts.rules.wakeUp(place);
    putOver(place, 300);
    run(12);
    putOver(place, place.radius * 5);
    run(160);
    events.length = 0;
    putOver(place, 300);
    run(12);
    const said = events.filter(([what]) => what === 'say').map(([, text]) => text);
    assert.ok(events.some(([what, name]) => what === 'arrive' && name === place.name));
    assert.ok(
      place.facts.some((fact) => said.includes(fact)),
      `${place.name}: ${said.join(', ')}`,
    );
    game.leave();
  }
});

test('you can hurry at any time, even while the animal naps on autopilot', async () => {
  logbook.animals.spermwhale = 9;
  await game.start({ voyage: 'cetus', species: 'spermwhale', auto: true });
  const { flight, pilot } = game.parts;
  run(1200, () => pilot.scene === 'rest' && flight.speed < 15);
  assert.ok(flight.speed < 15, 'it stands upright and sleeps');
  hands.fast = true;
  run(2);
  hands.fast = false;
  assert.ok(flight.speed > 60, `${flight.speed} units a second`);
  game.leave();
});

test('the autopilot comes down on Mira where its tail does not carry it off again, asleep or awake', async () => {
  // nobody passes by with whom it would rather talk
  for (const species of Object.keys(texts.species)) logbook.animals[species] = 9;
  for (const isAwake of [false, true]) {
    await game.start({ voyage: 'cetus', species: 'humpback', auto: true, fresh: true });
    const { pilot, rules, world } = game.parts;
    const mira = placeOf('mira');
    if (isAwake) rules.wakeUp(mira);
    // from the side of the next world, and that is where the tail streams
    putOver(mira, 18000, placeOf('kaffaljidhma').position.clone().sub(mira.position));
    state.song = 40;
    pilot.goTo(mira);
    const height = () => world.altitude(game.player.position, mira) / mira.radius;
    /** runs until then, for so many seconds at most. Its little tricks and naps on the way do not count */
    const until = (seconds, isDone) => run(400, () => isDone() || (pilot.scene !== 'rest' && (seconds -= 1 / 30) < 0));
    until(40, () => height() < 0.25);
    assert.ok(height() < 0.25, `${isAwake ? 'awake' : 'asleep'}, ${height()} radii above it`);
    if (!isAwake) until(80, () => mira.awake);
    assert.ok(mira.awake, 'and wakes it');
    game.leave();
  }
});

test('the autopilot sings until a large world is awake, which takes the whole song', async () => {
  await game.start({ voyage: 'cetus', species: 'humpback', auto: true, fresh: true });
  const { pilot, swarms } = game.parts;
  const diphda = placeOf('diphda');
  putOver(diphda, 300);
  pilot.goTo(diphda);
  state.song = 100;
  // nothing to eat, so that it has to get by with what it has
  const seconds = run(30, () => {
    for (const swarm of swarms.list) swarm.left = 0;
    return diphda.awake;
  });
  assert.ok(diphda.awake, `${Math.round(diphda.wake * 100)} percent after ${Math.round(seconds)} s`);
  game.leave();
});

test('the autopilot swims through a wormhole once, and then it goes on', async () => {
  for (const species of ['orca', 'narwhal']) {
    await game.start({ voyage: 'cetus', species, auto: true, fresh: true });
    const { pilot, flight } = game.parts;
    const hole = placeOf('wormhole');
    const before = hole.position.clone();
    flight.put(before.clone().addScaledVector(before.clone().normalize(), hole.radius * 1.5), before);
    before.copy(game.player.position);
    pilot.goTo(hole);
    let jumps = 0;
    run(60, () => {
      if (before.distanceTo(game.player.position) > 100000) jumps++;
      before.copy(game.player.position);
    });
    assert.equal(jumps, 1, species);
    assert.notEqual(pilot.goal.thing, hole);
    game.leave();
  }
});

test('the autopilot goes on to your mark after you have steered for a moment, unless you have turned away', async () => {
  await game.start({ voyage: 'cetus', auto: true });
  const { rules, flight, pointing } = game.parts;
  // a place in the open sky, far enough to be still on the way there after all this
  const start = placeOf('diphda').position.clone().multiplyScalar(1.4);
  const spot = { kind: 'spot', thing: {}, name: '', position: start.clone().multiplyScalar(1.6), radius: 45 };
  const steer = (seconds, x) => {
    Object.assign(hands, { steer: { x, y: 0 }, steering: true });
    hands.taps.push('steer');
    run(seconds);
    Object.assign(hands, { steer: { x: 0, y: 0 }, steering: false });
    run(4.5);
  };
  const setOut = () => {
    flight.put(start, spot.position);
    rules.mark(/** @type {any} */ ({ ...spot }));
    game.setAuto(false);
    game.setAuto(true);
    run(1);
    assert.equal(pointing.goal?.thing, spot.thing);
  };
  setOut();
  steer(0.3, 0.4);
  assert.equal(rules.marked?.thing, spot.thing, 'the mark is still there');
  assert.equal(pointing.goal?.thing, spot.thing, 'and the autopilot swims there');
  setOut();
  flight.put(start, start.clone().multiplyScalar(2).sub(spot.position));
  steer(0.3, 0.4);
  run(1);
  assert.notEqual(pointing.goal?.thing, spot.thing, 'you have turned round');
  game.leave();
});

test('whoever only chooses another animal on the title has not begun a voyage', async () => {
  const { createProgress } = await import('../src/play/menus/progress.js');
  const { store } = await import('../src/core/store.js');
  const progress = createProgress();
  logbook.animals.orca = 9;
  await game.start({ voyage: 'solar', fresh: true });
  game.leave();
  store.remove('voyage-solar'); // as at the first visit, when the page has only just come up
  menus.handlers.swimAs('orca');
  assert.ok(saved('voyage-solar') && saved('last').species === 'orca', 'your choice is kept');
  assert.equal(progress.saved('solar', 1), null);
  assert.equal(progress.lineOf('solar', 1), '', 'and there is nothing to start over');
  await game.start({});
  putOver(placeOf('mars'), 300);
  run(1);
  game.leave();
  assert.ok(progress.saved('solar', 1));
  assert.equal(progress.lineOf('solar', 1), texts.voyages.solar.count(1));
});

/** the game builds something, and the test waits until that is on the screen */
async function shown(name) {
  for (let i = 0; menus.open !== name; i++) {
    assert.ok(i < 4000, `${menus.open} is on the screen and never ${name}`);
    await new Promise((go) => setTimeout(go, 5));
  }
}

test('a world that has heard a part of a song is still half awake at the next visit, and other graphics change nothing but the picture', async () => {
  await game.start({ voyage: 'cetus', fresh: true });
  const mira = placeOf('mira');
  const sing = (seconds) => {
    state.song = 100;
    hands.sing = true;
    run(seconds);
    hands.sing = false;
    run(1);
  };
  putOver(mira, 900);
  sing(4);
  const { wake } = mira;
  assert.ok(wake > 0.1 && wake < 0.9, wake);
  menus.handlers.setCourse('menkar');
  game.pause(true);
  const place = game.player.position.clone();
  game.change('detail', state.detail === 'low' ? 'mid' : 'low');
  await shown('settings');
  assert.equal(menus.tab, 'graphics');
  assert.notEqual(placeOf('mira'), mira, 'it was built anew');
  assert.ok(Math.abs(placeOf('mira').wake - wake) < 1e-3, placeOf('mira').wake);
  assert.ok(placeOf('mira').wakeFrom.angleTo(mira.wakeFrom) < 1e-3, 'its colours come from the same side');
  assert.equal(game.parts.rules.marked?.thing, placeOf('menkar'), 'the sign still shows the way');
  assert.ok(game.player.position.distanceTo(place) < 100 && state.mode === 'paused');
  game.pause(false);
  game.leave();
  await game.start({ voyage: 'solar' });
  game.leave();
  await game.start({ voyage: 'cetus' });
  assert.ok(Math.abs(placeOf('mira').wake - wake) < 1e-3, placeOf('mira').wake);
  putOver(placeOf('mira'), 900);
  sing(40);
  assert.ok(placeOf('mira').awake && !state.half.size, 'and the rest of the song is enough');
  game.leave();
});

test('who leaves while it rolls about on a ground does not go on shining on the title', async () => {
  await game.start({ voyage: 'cetus' });
  Object.assign(placeOf('iotaCeti'), { wake: 1, awake: true });
  putOver(placeOf('iotaCeti'), 40);
  hands.steer = { x: 0, y: -1 };
  run(6);
  for (let i = 0; i < 20; i++, run(0.25)) game.player.turnOver(1, 1);
  hands.steer = { x: 0, y: 0 };
  const { uGlow } = game.player.uniforms;
  assert.ok(uGlow.value > 1.5, `it shines ${uGlow.value} times as much`);
  game.leave();
  run(1);
  assert.equal(uGlow.value, 1);
});

test('a voyage that was begun anew on another device begins anew here', async () => {
  const { store } = await import('../src/core/store.js');
  const { slotOf, takeIn } = await import('../src/play/state.js');
  await game.start({ voyage: 'cetus' });
  game.parts.rules.wakeUp(placeOf('menkar'));
  game.leave();
  assert.ok(placeOf('menkar').awake);
  const { again } = state;
  store.set(slotOf('cetus', 1), { awake: ['diphda'], visited: [], krill: 0, seconds: 9, finished: false, again: again + 1 });
  takeIn(); // see savefile/load.js
  menus.handlers.restored();
  await shown('title');
  assert.ok(!placeOf('menkar').awake && placeOf('diphda').awake);
  await game.start({ voyage: 'cetus', fresh: true });
  assert.equal(state.again, again + 2);
  game.leave();
});

// the last one, because nothing goes on after that
test('a voyage that cannot be built ends with words about it, and not on the loading screen', async () => {
  const { error } = console;
  console.error = () => {}; // it is told there too
  breakWorlds();
  game.start({ voyage: 'solar' });
  await shown('lost');
  console.error = error;
});
