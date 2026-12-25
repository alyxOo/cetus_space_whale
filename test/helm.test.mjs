// Who steers: what is left of the plans of the autopilot when hands take over, and what is left of a tap when it goes on. The whole game without a page
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { game, hands, placeOf, putOver, run, saved } from './whole.mjs';

const { state } = game;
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
