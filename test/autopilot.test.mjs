// The autopilot thinks ahead: it wakes the story, eats in time, makes friends, keeps clear of rocks and goes on where you left it
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { SPECIES_IDS } from '../src/data/species.js';
import { createPilot } from '../src/play/autopilot.js';
import { createFlight } from '../src/play/flight.js';
import { isFriend, logbook, noteExchange, state } from '../src/play/state.js';
import { createWays } from '../src/play/ways.js';
import { fakeAnimal, fakeSwarms, fakeWorld } from './standins.mjs';
import { swim } from './swim.mjs';

const DT = 1 / 30;
const on = new Proxy({}, { get: () => () => {} });

test('every species wakes the six stars of the story', () => {
  for (const species of SPECIES_IDS) {
    const told = swim(species, { most: 40, until: (now) => now.story === 6 });
    const turning = told.circling / told.minutes / 60;
    console.log(
      `  ${species}: ${told.minutes.toFixed(1)} min, ${told.awake.length} worlds, ${told.sights.length} landmarks, ${told.friends.length} friends, turning ${(turning * 100).toFixed(0)} %`,
    );
    assert.equal(told.story, 6, `${species} woke only ${told.awake.join(' ')}`);
    assert.ok(told.bumps < 4, `${species} ran into ${told.bumps} rocks`);
    assert.ok(told.lowest > 5, `${species} came down to ${told.lowest}`);
    assert.ok(turning < 0.48, `${species} swims in circles`);
    assert.ok(told.hungry < 15, `${species} sings without a song for ${told.hungry} s`);
  }
});

/** open space or close to the first world, nothing else around */
function setUp({ species = 'humpback', at, lookAt, groups = [], current = (p, out) => out } = {}) {
  Object.assign(state, { species, song: 0, awake: new Set(), visited: new Set() });
  Object.assign(logbook, { worlds: {}, animals: {}, phenomena: {} });
  const world = fakeWorld();
  const flight = createFlight({ world, on });
  flight.take(fakeAnimal(species));
  const [first] = world.bodies;
  flight.put(at?.(first) ?? first.position.clone().add(new Vector3(first.radius * 4, 0, 0)), lookAt?.(first) ?? first.position);
  const swarms = fakeSwarms(world, flight.animal.position);
  const life = { groups };
  const pilot = createPilot({
    world,
    swarms,
    gates: { road: () => [] },
    phenomena: { list: [], current },
    life,
    flight,
    ways: createWays({ world, flight, swarms }),
  });
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      const stick = pilot.step(DT);
      each(pilot.taps.splice(0));
      flight.step(DT, stick);
    }
  };
  return { world, flight, pilot, life, swarms, run };
}

test('the first journey goes to the world in front of it', () => {
  const { pilot, world, run } = setUp();
  pilot.start();
  run(0.1);
  assert.equal(pilot.goal.thing, world.bodies[0]);
});

test('it gets to know an animal that passes by, and then goes on', () => {
  const orca = Object.assign(fakeAnimal('orca'), { speed: 14 });
  const { pilot, flight, run } = setUp({
    at: (world) => world.position.clone().add(new Vector3(world.radius + 500, 0, 0)),
    lookAt: (world) => world.position.clone().add(new Vector3(world.radius + 500, 0, 900)),
    groups: [{ species: 'orca', near: true, members: [{ body: orca }] }],
  });
  orca.position.copy(flight.animal.position).add(new Vector3(200, 60, 700));
  pilot.start();
  let calls = 0;
  let answerIn = 0;
  let befriended = 0;
  let seconds = 0;
  run(120, (taps) => {
    seconds += DT;
    orca.position.addScaledVector(orca.forward, orca.speed * DT);
    if (taps.includes('call')) {
      calls++;
      if (orca.position.distanceTo(flight.animal.position) < 400) answerIn = 1.5;
    }
    if (answerIn > 0 && (answerIn -= DT) <= 0 && noteExchange('orca') === 'friend') befriended = seconds;
  });
  assert.ok(isFriend('orca'), `after ${calls} calls`);
  assert.ok(befriended < 75, `it took ${befriended} s`);
  assert.ok(calls <= 8, `${calls} calls are too many`);
  assert.notEqual(pilot.goal.kind, 'animal', 'it goes on');
});

test('after you let go it does not turn back to a place behind you', () => {
  const { pilot, flight, world, run } = setUp();
  pilot.start();
  run(1);
  const [first] = world.bodies;
  assert.equal(pilot.goal.thing, first);
  pilot.rest();
  // you turn round and swim off
  flight.put(
    first.position.clone().add(new Vector3(first.radius * 9, 0, 0)),
    first.position.clone().add(new Vector3(first.radius * 30, 0, 0)),
  );
  pilot.resume(null);
  assert.notEqual(pilot.goal.thing, first);
  const ahead = pilot.goal.thing.position.clone().sub(flight.animal.position).normalize().dot(flight.animal.forward);
  assert.ok(ahead > -0.2, `the next goal lies ${Math.round((Math.acos(ahead) * 180) / Math.PI)} degrees off`);
});

test('a dolphin does not chat with orcas, it swims away from them', () => {
  const orca = Object.assign(fakeAnimal('orca'), { speed: 14 });
  const { pilot, flight, run } = setUp({
    species: 'dolphin',
    at: (world) => world.position.clone().add(new Vector3(world.radius + 500, 0, 0)),
    lookAt: (world) => world.position.clone().add(new Vector3(world.radius + 500, 0, 900)),
    groups: [{ species: 'orca', near: true, members: [{ body: orca }] }],
  });
  orca.position.copy(flight.animal.position).add(new Vector3(60, 0, 300));
  const before = orca.position.distanceTo(flight.animal.position);
  pilot.start();
  let closest = Infinity;
  run(12, () => {
    assert.notEqual(pilot.goal.kind, 'animal');
    closest = Math.min(closest, orca.position.distanceTo(flight.animal.position));
  });
  const after = orca.position.distanceTo(flight.animal.position);
  assert.ok(after > before * 1.8, `from ${before.toFixed(0)} to ${after.toFixed(0)} units, ${closest.toFixed(0)} at the closest`);
});

test('nobody interrupts a game with a world, and one that it has to leave is over', () => {
  const orca = Object.assign(fakeAnimal('orca'), { speed: 14 });
  const { pilot, flight, run } = setUp({
    at: (first) => first.position.clone().add(new Vector3(first.radius + 300, 0, 0)),
    groups: [{ species: 'orca', near: true, members: [{ body: orca }] }],
  });
  pilot.start();
  assert.ok(pilot.play('rub'));
  let seconds = 0;
  run(40, () => {
    orca.position.copy(flight.animal.position).add(new Vector3(200, 60, 300));
    if (!pilot.isPlaying) return;
    seconds += DT;
    assert.equal(pilot.goal.kind, 'world', `it left with the stranger after ${seconds.toFixed(0)} s`);
  });
  assert.ok(seconds > 5, `it played for ${seconds.toFixed(1)} s`);
  // something carries it off in the middle of the next one
  pilot.play('rub');
  run(0.5);
  assert.ok(pilot.isPlaying);
  flight.put(flight.near.position.clone().add(new Vector3(flight.near.radius * 4, 0, 0)), flight.near.position);
  run(0.5);
  assert.equal(pilot.isPlaying, false);
});

test('whoever sends it somewhere gets there, strangers on the way have to wait', () => {
  const orca = Object.assign(fakeAnimal('orca'), { speed: 14 });
  const { pilot, flight, world, run } = setUp({
    at: (first) => first.position.clone().add(new Vector3(first.radius + 500, 0, 0)),
    groups: [{ species: 'orca', near: true, members: [{ body: orca }] }],
  });
  pilot.start();
  const [, , far] = world.bodies;
  pilot.goTo(far);
  run(90, () => {
    if (pilot.goal.thing === far) orca.position.copy(flight.animal.position).add(new Vector3(200, 60, 300));
  });
  assert.equal(world.nearest(flight.animal.position), far, `it went for ${pilot.goal.thing.id ?? pilot.goal.thing.species} instead`);
});

test('whoever sends it to a sleeping world wants it awake, strangers have to wait until then', () => {
  const orca = Object.assign(fakeAnimal('orca'), { speed: 14 });
  const { pilot, flight, world, run } = setUp({
    at: (first) => first.position.clone().add(new Vector3(first.radius + 300, 0, 0)),
    lookAt: (first) => first.position.clone().add(new Vector3(first.radius + 300, 0, 900)),
    groups: [{ species: 'orca', near: true, members: [{ body: orca }] }],
  });
  const [here] = world.bodies;
  assert.ok(here.sleeps && !here.awake);
  pilot.start();
  pilot.goTo(here);
  const beside = () => orca.position.copy(flight.animal.position).add(new Vector3(150, 40, 200));
  run(40, beside);
  assert.equal(pilot.goal.thing, here, 'still busy with it');
  here.awake = true;
  run(8, beside);
  assert.equal(pilot.goal.thing, orca, 'now it has time');
});

test('it does not give up a place because it eats on the way', () => {
  const { pilot, flight, world, swarms, run } = setUp();
  pilot.start();
  const [first] = world.bodies;
  pilot.goTo(first);
  // food that leads it away from there
  flight.put(flight.animal.position.clone(), flight.animal.position.clone().multiplyScalar(2).sub(first.position));
  const [swarm] = swarms.list;
  swarm.left = 64;
  let [eating, all] = [0, 0];
  run(40, () => {
    swarm.center.copy(flight.animal.position).addScaledVector(flight.animal.forward, 250);
    eating += pilot.scene === 'eat' ? 1 : 0;
    all++;
  });
  assert.equal(pilot.goal.thing, first);
  assert.ok(eating > all * 0.5, `it ate ${eating} of ${all} steps`);
  swarm.left = 0;
  run(20);
  assert.equal(pilot.goal.thing, first, 'and then it goes on');
  assert.notEqual(pilot.scene, 'eat');
});

/** close to the ground of the first world, which still sleeps, with one swarm always before its nose */
function setTable(current) {
  const table = setUp({ at: (first) => first.position.clone().add(new Vector3(0, first.radius + 900, 0)), current });
  const { pilot, flight, world, swarms, run } = table;
  const [swarm] = swarms.list;
  pilot.start();
  pilot.goTo(world.bodies[0]);
  const serve = (left, seconds) => {
    swarm.left = left;
    let eating = 0;
    run(seconds, () => {
      swarm.center.copy(flight.animal.position).addScaledVector(flight.animal.forward, 250);
      if (pilot.scene === 'eat') eating += DT;
    });
    return eating;
  };
  return { ...table, serve, first: world.bodies[0] };
}

test('at a sleeping world it waits for the next bite, but not for ever', () => {
  const { pilot, first, serve } = setTable();
  assert.ok(serve(64, 70) > 30, 'it eats, and plays now and then');
  serve(0, 10);
  assert.equal(pilot.goal.thing, first, 'the next one may turn up any moment');
  serve(0, 80);
  assert.notEqual(pilot.goal.thing, first, 'nothing for more than a minute');
});

test('it leaves food alone that swims in a strong current', () => {
  let strength = 400;
  const { serve } = setTable((p, out) => out.set(strength, 0, 0));
  assert.equal(serve(64, 10), 0, 'it would only swim on the spot before it');
  strength = 20;
  const { serve: again } = setTable((p, out) => out.set(strength, 0, 0));
  assert.ok(again(64, 10) > 5);
});

test('a long way is no reason to give up, only when it gets no closer', () => {
  const { pilot, flight, world, run } = setUp({ at: (first) => first.position.clone().add(new Vector3(first.radius + 170000, 0, 0)) });
  const [first] = world.bodies;
  world.room = () => 1300; // something around it holds it up all the way
  pilot.start();
  pilot.goTo(first);
  run(300);
  const left = world.altitude(flight.animal.position, first);
  assert.ok(left > 5000, `it is there already, ${left} units above it`);
  assert.equal(pilot.goal.thing, first);
  // now something keeps it where it is
  const { x, y, z } = flight.animal.position;
  let isElsewhere = false;
  run(60, () => {
    flight.animal.position.set(x, y, z);
    isElsewhere ||= pilot.goal.thing !== first;
  });
  assert.ok(isElsewhere, 'it looks for something else');
});
