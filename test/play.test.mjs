// Steering and travel times, without a picture
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { createFlight } from '../src/play/flight.js';
import { fakeAnimal, fakeWorld } from './standins.mjs';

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
  for (const species of ['humpback', 'dolphin', 'bluewhale'])
    for (const pictures of [60, 20]) {
      const world = fakeWorld();
      const flight = flightIn(world, species);
      const body = world.bodies[0];
      flight.put(body.position.clone().add(new Vector3(6000, 300, 0)), body.position);
      let lowest = Infinity;
      for (let i = 0; i < 60 * pictures; i++) {
        flight.boost = 1; // as after some gates
        flight.step(1 / pictures, { x: 0, y: 0, fast: true });
        lowest = Math.min(lowest, world.altitude(flight.animal.position, body));
      }
      // it lies on the ground then, and its middle cannot come any lower than half of its height
      const { girth } = flight.animal;
      assert.ok(
        lowest > girth * 0.95 && lowest < 60,
        `${species} at ${pictures} pictures a second: ${lowest} units above the ground at its lowest`,
      );
    }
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

test('whoever is put somewhere else from inside a cloud is out of it, so the sound does not stay dull', () => {
  const heard = [];
  const world = { ...fakeWorld(), gasAt: () => 1 };
  const flight = createFlight({
    world,
    on: { ...on, dive: () => heard.push('dive'), surface: (isLeap) => heard.push(isLeap ? 'leap' : 'out') },
  });
  flight.take(fakeAnimal('humpback'));
  const [a, b] = world.bodies;
  flight.put(a.position.clone().add(new Vector3(9000, 0, 0)), b.position);
  for (let i = 0; i < 120; i++) flight.step(DT, { x: 0, y: 0 });
  assert.deepEqual(heard, ['dive']);
  flight.put(b.position.clone().add(new Vector3(9000, 0, 0)), a.position);
  assert.deepEqual(heard, ['dive', 'out']);
  assert.equal(flight.under, false);
});
