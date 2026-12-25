// Where two parts of the game meet: whatever one of them has begun must not come up again in the other one. The whole game without a page, as in journeys
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES_IDS } from '../src/data/species.js';
import { game, hands, placeOf, putOver, run } from './whole.mjs';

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
