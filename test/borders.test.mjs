// Where two parts of the game meet: whatever one of them has begun must not come up again in the other one. The whole game without a page, as in journeys
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';
import { drawNext, events, game, hands, inOtherTab, menus, pictures, placeOf, putOver, run, saved, sound } from './whole.mjs';

const { state, logbook } = game;
for (const species of SPECIES_IDS) logbook.animals[species] = 9; // nobody comes by with whom the autopilot would rather talk

test('whoever takes the helm while the autopilot lies on its back is upright, and it does not roll over once more when it goes on', async () => {
  await game.start({ voyage: 'cetus', species: 'humpback', auto: true });
  const { flight, pilot, rules } = game.parts;
  rules.wakeUp(placeOf('iotaCeti'));
  putOver(placeOf('iotaCeti'), 30);
  run(1);
  assert.ok(pilot.play('rub'));
  run(20, () => flight.onBack);
  assert.ok(flight.onBack, 'it rubs its back on the ground');
  Object.assign(hands, { steer: { x: 0.5, y: 0.2 }, steering: true });
  hands.taps.push('steer');
  run(0.5);
  Object.assign(hands, { steer: { x: 0, y: 0 }, steering: false });
  assert.ok(state.helm && !flight.onBack, 'you steer, and not upside down');
  run(6, () => !state.helm);
  let seconds = 0;
  run(5, () => void (seconds += flight.onBack ? 1 / 30 : 0));
  assert.equal(seconds, 0, 'nothing is left over for later');
  game.leave();
});

test('what happens while the title is on the screen is no news at the start, but a mark from the logbook is', async () => {
  /** what is still to be told, since the display has forgotten everything the last time */
  const untold = () =>
    events
      .slice(events.findLastIndex(([what]) => what === 'forget') + 1)
      .filter(([what]) => what === 'say')
      .map(([, text]) => text);
  await game.start({ voyage: 'cetus' });
  game.leave();
  game.parts.phenomena.shower();
  run(2);
  assert.deepEqual(untold(), [texts.news.meteors], 'shooting stars, and nobody is there to look up');
  await game.start({});
  assert.deepEqual(untold(), []);
  game.leave();
  menus.handlers.setCourse('mira');
  await game.start({});
  assert.deepEqual(untold(), [texts.news.marked({ kind: 'world', name: placeOf('mira').name })]);
  game.leave();
  await game.start({ auto: true });
  assert.deepEqual(untold(), [texts.news.onTheWay({ kind: 'world', name: placeOf('mira').name })]);
  game.leave();
});

test('the camera of the finale goes round the world where you are, and never through it', async () => {
  await game.start({ voyage: 'cetus' });
  const world = placeOf('diphda');
  for (const out of [new Vector3(0.01, -1, 0.02), new Vector3(0.5, -0.8, 0.3), new Vector3(-0.9, -0.2, 0.3), new Vector3(0.3, 0.9, 0.1)]) {
    putOver(world, 60, out);
    run(1);
    game.finale();
    const { camera } = game;
    const before = camera.position.clone();
    let lowest = Infinity;
    let farthest = 0;
    run(8, () => {
      lowest = Math.min(lowest, camera.position.distanceTo(world.position) - world.radius);
      if (camera.position.distanceTo(world.position) < world.radius * 2) farthest = Math.max(farthest, before.distanceTo(camera.position));
      before.copy(camera.position);
    });
    assert.ok(lowest > 5, `from ${out.toArray()}: ${lowest.toFixed(0)} units above the ground`);
    assert.ok(farthest < world.radius * 0.2, `and nowhere does it jump, ${farthest.toFixed(0)} units in a picture at most`);
    assert.ok(camera.position.y > 1e5, 'far above all worlds in the end');
    game.goOn();
  }
  game.leave();
});

test('beside the settings a pause shows whatever gets ready after other graphics were chosen, and then no more pictures are drawn', async () => {
  await game.start({ voyage: 'cetus' });
  game.pause(true);
  const { world } = game.parts;
  game.change('detail', state.detail === 'high' ? 'mid' : 'high');
  while (menus.open !== 'settings') await new Promise((go) => setTimeout(go, 5));
  assert.notEqual(game.parts.world, world, 'it was built anew');
  await game.complete;
  const { drawn } = pictures;
  drawNext();
  assert.equal(pictures.drawn, drawn + 1, 'the worlds that were not ready for the first picture');
  drawNext();
  assert.equal(pictures.drawn, drawn + 1, 'nothing moves any more');
  game.pause(false);
  game.leave();
});

test('nobody is met while the title is on the screen. Who is still there when you begin is met then, and you hear of it', async () => {
  await game.start({ voyage: 'cetus' });
  game.leave();
  const group = game.parts.life.groups.find(({ species }) => species !== 'humpback');
  const { species } = group;
  delete logbook.animals[species];
  /** it swims right beside you all the time */
  function come() {
    group.centre.copy(game.player.position);
    group.members.forEach(({ body }, i) => body.position.copy(group.centre).add(new Vector3(40 + 30 * i, 0, 0)));
  }
  const isMet = () => events.some(([what, text]) => what === 'say' && text === texts.news.met(SPECIES[species].name));
  events.length = 0;
  come();
  run(3, come);
  assert.ok(group.near, 'it is there');
  assert.ok(!(species in logbook.animals) && !isMet(), 'and nobody has seen it');
  await game.start({});
  come();
  run(1, come);
  assert.ok(species in logbook.animals && isMet());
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

test('what is set in another tab holds here at once, and the voyage goes on as if nothing had happened', async () => {
  const { prefs } = await import('../src/core/store.js');
  await game.start({ voyage: 'cetus', fresh: true });
  run(3);
  state.song = 40;
  game.pause(true);
  events.length = 0;
  const { drawn } = pictures;
  const before = saved('prefs') ?? {};
  const volumes = { all: 1, music: 0.4, animals: 1, sounds: 1 };
  inOtherTab('prefs', { ...before, sound: false, volumes, brightness: 1.2 });
  assert.ok(sound.isMuted && !prefs.sound);
  assert.deepEqual(prefs.volumes, volumes);
  assert.ok(events.some(([what, part]) => what === 'follow' && part === 'music'));
  assert.equal(pictures.drawn, drawn + 1, 'the picture is as bright as it was set there');
  assert.ok(state.mode === 'paused' && state.song === 40);
  game.change('invert', true);
  assert.deepEqual(
    saved('prefs'),
    { ...before, sound: false, volumes, brightness: 1.2, invert: true },
    'and nothing of it is written over',
  );
  inOtherTab('prefs', before);
  assert.ok(!sound.isMuted);
  game.pause(false);
  game.leave();
});
