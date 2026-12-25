// Who steers: what is left of the plans of the autopilot when hands take over, and what is left of a tap when it goes on. The whole game without a page
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { game, hands, placeOf, putOver, run, saved } from './whole.mjs';

const { state, logbook } = game;
/** hands steer for so many seconds, and let go again */
function steer(seconds, stick = { x: 0, y: 0.5 }) {
  Object.assign(hands, { steer: stick, steering: true });
  hands.taps.push('steer');
  run(seconds);
  Object.assign(hands, { steer: { x: 0, y: 0 }, steering: false });
}
/** the autopilot rubs its back on the ground of a world */
async function rub(species = 'humpback') {
  await game.start({ voyage: 'cetus', species, auto: true, fresh: true });
  const world = placeOf('iotaCeti');
  game.parts.rules.wakeUp(world);
  putOver(world, 40);
  run(0.5);
  const { pilot, flight } = game.parts;
  assert.ok(pilot.play('rub'));
  run(20, () => flight.onBack && flight.touch.rub > 0.5);
  assert.ok(flight.onBack && pilot.isPlaying, 'it lies on its back');
  return game.parts;
}

test('whoever takes over while it rubs its back gets it upright, and it does not turn over by itself later on', async () => {
  const { flight, pilot } = await rub();
  steer(1);
  assert.deepEqual([flight.onBack, pilot.isPlaying, pilot.taps.length], [false, false, 0]);
  assert.ok(!(saved('lessons') ?? []).includes('roll'), 'nobody has learned to roll from that');
  run(5);
  assert.equal(state.alone, true);
  assert.equal(flight.onBack, false, 'it goes on upright');
  game.leave();
});

test('whoever switches the autopilot off while it rubs its back gets it upright too', async () => {
  const { flight, pilot } = await rub();
  game.setAuto(false);
  assert.deepEqual([flight.onBack, pilot.isPlaying], [false, false]);
  game.leave();
});

test('a tap on the ground below is reached before the autopilot goes on', async () => {
  logbook.animals.dolphin = 9;
  await game.start({ voyage: 'cetus', species: 'dolphin', auto: true, fresh: true });
  const world = placeOf('iotaCeti');
  game.parts.rules.wakeUp(world);
  putOver(world, 60);
  run(0.1);
  const { flight, pointing, view } = game.parts;
  const place = new Vector3()
    .copy(game.player.forward)
    .multiplyScalar(260)
    .add(game.player.position)
    .sub(world.position)
    .setLength(world.radius)
    .add(world.position);
  const { ray } = view;
  view.ray = (x, y, out) => out.subVectors(place, view.eye).normalize();
  Object.assign(hands, { lead: 'touch', takeFinger: () => ({ x: 0.5, y: 0.6 }) });
  hands.taps.push('steer');
  run(0.1);
  hands.takeFinger = () => null;
  assert.ok(pointing.goal?.close, 'the ground is meant');
  const seconds = run(40, () => !pointing.goal);
  assert.ok(seconds > 5 && state.helm, `it was led there for ${seconds.toFixed(1)} s`);
  assert.ok(place.distanceTo(game.player.position) < 60 && flight.touch.strength > 0.5, 'and lies on the ground there');
  run(5);
  assert.equal(state.alone, true, 'then it swims by itself again');
  Object.assign(hands, { lead: 'keys' });
  view.ray = ray;
  game.leave();
});
