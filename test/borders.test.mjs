// Where two parts of the game meet: whatever one of them has begun must not come up again in the other one. The whole game without a page, as in journeys
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { SPECIES_IDS } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';
import { drawNext, events, game, hands, menus, pictures, placeOf, putOver, run, sound } from './whole.mjs';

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

test('the finale is heard in the open, also if you are in a cloud, and whoever swims on in there hears it dull again', async () => {
  await game.start({ voyage: 'cetus' });
  const { flight, world } = game.parts;
  const [{ position }] = world.clouds;
  flight.put(position.clone(), position.clone().add(new Vector3(100, 0, 0)));
  run(2);
  assert.ok(sound.isMuffled && flight.under);
  game.finale();
  run(0.2);
  assert.ok(flight.under && !sound.isMuffled, 'the camera is far away from the cloud');
  game.goOn();
  assert.ok(sound.isMuffled);
  game.leave();
});
