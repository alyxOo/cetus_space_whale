// node --test test/  : steering, travel times and the autopilot, without a picture
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { createFlight } from '../src/play/flight.js';
import { createPilot } from '../src/play/autopilot.js';
import { state } from '../src/play/state.js';
import { SPECIES_IDS } from '../src/data/species.js';
import { SONG } from '../src/config.js';
import { fakeAnimal, fakeKrill, fakeWorld } from './standins.mjs';

const on = new Proxy({}, { get: () => () => {} });
const DT = 1 / 60;
const flightIn = (world, species = 'humpback', extra = {}) => {
  const flight = createFlight({ world, on, ...extra });
  flight.take(fakeAnimal(species));
  return flight;
};

test('a journey between neighbours takes between 10 and 45 seconds', () => {
  const world = fakeWorld();
  for (const [from, to] of [
    ['diphda', 'tauCeti'],
    ['batenKaitos', 'mira'],
    ['kaffaljidhma', 'menkar'],
  ]) {
    const [a, b] = [from, to].map((id) => world.bodies.find((x) => x.id === id));
    const flight = flightIn(world);
    const way = new Vector3().subVectors(b.position, a.position).normalize();
    flight.put(a.position.clone().addScaledVector(way, a.radius + 150), b.position);
    let seconds = 0;
    while (world.altitude(flight.animal.position, b) > b.radius * 0.5 && seconds < 200) {
      flight.step(DT, { ...flight.toward(new Vector3().subVectors(b.position, flight.animal.position).normalize()), fast: true });
      seconds += DT;
    }
    console.log(`  ${from} to ${to}: ${Math.round(a.position.distanceTo(b.position))} units in ${seconds.toFixed(1)} s`);
    assert.ok(seconds > 10 && seconds < 45, `${from} ${to} ${seconds}`);
  }
});

test('it never ends up inside a world, even at full speed straight down', () => {
  const world = fakeWorld();
  const flight = flightIn(world);
  const body = world.bodies[0];
  flight.put(body.position.clone().add(new Vector3(6000, 300, 0)), body.position);
  let lowest = Infinity;
  for (let i = 0; i < 60 * 60; i++) {
    flight.step(DT, { x: 0, y: 0, fast: true });
    lowest = Math.min(lowest, world.altitude(flight.animal.position, body));
  }
  assert.ok(lowest > 5, 'lowest ' + lowest);
});

test('straight on near the ground follows the curve of the world', () => {
  const world = fakeWorld();
  const flight = flightIn(world);
  const body = world.bodies[0];
  const p = body.position.clone().add(new Vector3(0, body.radius + 120, 0));
  flight.put(p, p.clone().add(new Vector3(100, 0, 0)));
  for (let i = 0; i < 60 * 30; i++) flight.step(DT, { x: 0, y: 0, fast: true });
  const height = world.altitude(flight.animal.position, body);
  console.log('  after 30 s: ' + height.toFixed(0) + ' units high');
  assert.ok(height > 60 && height < 260, 'height ' + height);
});

test('the autopilot of every species wakes the six stars', () => {
  for (const species of SPECIES_IDS) {
    const world = fakeWorld();
    const flight = flightIn(world, species);
    const start = world.bodies[0];
    flight.put(start.position.clone().add(new Vector3(3000, 800, 2000)), start.position);
    Object.assign(state, { species, song: 0, awake: new Set(), visited: new Set() });
    const krill = fakeKrill(world, flight.animal.position);
    // now and then another animal passes by
    const other = fakeAnimal('orca');
    const life = { nearest: () => (Math.floor(clock / 40) % 2 ? other : null) };
    let clock = 0;
    const pilot = createPilot({ world, krill, gates: { road: () => [] }, phenomena: { list: [] }, life, flight });
    pilot.start();
    let seconds = 0;
    const story = world.bodies.filter((b) => b.main);
    const awake = () => story.filter((b) => b.awake).length;
    const times = [];
    while (awake() < 6 && seconds < 2400) {
      const stick = pilot.step(DT);
      for (const tap of pilot.taps.splice(0))
        if (tap !== 'call') flight.animal.turnOver(tap === 'spin' ? 2 : 1, tap === 'rollLeft' ? -1 : 1);
      flight.step(DT, stick);
      krill.step(flight.animal.forward, (n) => (state.song = Math.min(100, state.song + n * SONG.perKrill)));
      if (stick.sing) {
        const near = world.bodies.find((b) => !b.awake && world.altitude(flight.animal.position, b) < b.radius);
        if (near && state.song > 0) {
          const spent = Math.min(SONG.spend * DT, state.song);
          state.song -= spent;
          near.wake += spent / 100;
          if (near.wake >= 1) {
            near.awake = true;
            times.push(Math.round(seconds));
            pilot.admire(near);
          }
        }
      }
      seconds += DT;
      clock = seconds;
      if (seconds % 40 < DT) other.position.copy(flight.animal.position).x += 60;
      const { x } = flight.animal.position;
      assert.ok(Number.isFinite(x), species + ' got lost');
    }
    console.log(`  ${species}: six awake after ${(seconds / 60).toFixed(1)} min, worlds at ${times.join(' ')}`);
    assert.equal(awake(), 6, species);
  }
});
