// The landmarks between the worlds without a picture: how they carry a swimmer, how they turn, and that what belongs to them is there where they are.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceClock } from './bodies.mjs'; // brings a stand-in for the graphics card
import { v3 } from '../src/core/math.js';
import { VOYAGES } from '../src/data/voyages.js';
import { SOLAR_LANDMARKS } from '../src/data/phenomena/solar.js';
import { worldOf } from './standins.mjs';

const { createPhenomena } = await import('../src/world/phenomena.js');
const { shared } = await import('../src/render/stage.js');

/** the landmarks of a voyage. see(p): everything moves on for a moment, with your eye at p */
function visit(id) {
  const voyage = VOYAGES[id];
  const world = { ...worldOf(voyage), sun: voyage.sun };
  for (const body of world.bodies) body.axis = body.spec.axis ?? v3(0, 1, 0);
  shared.uSunP.value.copy(voyage.sun.position);
  const phenomena = createPhenomena(voyage, world);
  const see = (p, dt = 0) => {
    advanceClock(dt);
    phenomena.update(dt, p, null);
  };
  see(v3());
  return { phenomena, see, find: (name) => phenomena.list.find((item) => item.id === name) };
}

test('wherever a landmark is dense there are grains or stones around you', () => {
  const { see, find } = visit('solar');
  const isGrainy = (item) => item.grains.length > 0 && item.grains.every((part) => part.visible);
  // across the asteroid belt, from one edge to the other
  const { distance, wide, scale } = SOLAR_LANDMARKS.find(({ id }) => id === 'belt');
  for (let share = -0.95; share < 1; share += 0.05) {
    see(v3((distance + share * wide) * scale, 0, 0));
    assert.ok(isGrainy(find('belt')), `no stones ${share.toFixed(2)} of the way to the edge of the belt`);
  }
  // down the tail of the comet, as long as it carries you
  const comet = find('halley');
  see(comet.position.clone());
  const away = comet.position.clone().normalize();
  for (let far = 1000; far < 26000; far += 1000) {
    see(comet.position.clone().addScaledVector(away, far));
    assert.ok(isGrainy(comet), `no grains in the tail of the comet, ${far} units from its core`);
  }
});
