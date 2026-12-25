// Lets the autopilot swim through a sky without a picture: worlds, food, rocks, landmarks and wild animals that answer. Tells how well it did.
// node test/swim.mjs [species] [minutes] prints what happens
import { Vector3 } from 'three';
import { SONG } from '../src/config.js';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { createPilot } from '../src/play/autopilot.js';
import { createFlight } from '../src/play/flight.js';
import { songFor } from '../src/play/story.js';
import { isFriend, logbook, noteExchange, state } from '../src/play/state.js';
import { createWays } from '../src/play/ways.js';
import { fakeAnimal, fakeSwarms, fakeLandmarks, fakeLife, fakeRocks, fakeWorld } from './standins.mjs';

const DT = 1 / 30;

export function swim(species, { most = 40, until = () => false, log = () => {} } = {}) {
  const world = fakeWorld();
  Object.assign(logbook, { worlds: {}, animals: {}, phenomena: {} });
  Object.assign(state, { species, song: 0, awake: new Set(), visited: new Set() });
  const told = {
    minutes: 0,
    awake: [],
    story: 0,
    sights: [],
    friends: [],
    bumps: 0,
    calls: 0,
    circling: 0,
    lowest: Infinity,
    goals: [],
    hungry: 0,
  };
  const on = new Proxy({}, { get: (_, name) => () => name === 'bump' && told.bumps++ });
  const animal = fakeAnimal(species);
  const swarms = fakeSwarms(world, animal.position);
  const phenomena = fakeLandmarks(world);
  const rocks = fakeRocks(world, animal);
  const flight = createFlight({ world, phenomena, rocks, swarms, on });
  flight.take(animal);
  const [start] = world.bodies;
  flight.put(start.position.clone().add(new Vector3(3000, 800, 2000)), start.position);
  const life = fakeLife(world, animal, (kind) => noteExchange(kind) === 'friend' && told.friends.push(kind));
  const pilot = createPilot({
    world,
    swarms,
    gates: { road: () => [] },
    phenomena,
    life,
    flight,
    ways: createWays({ world, flight, rocks, swarms }),
  });
  pilot.start();
  const story = world.bodies.filter((body) => body.main);
  const steps = most * 60 * 30;
  let goal = null;
  let calm = 0; // seconds since it played with a world
  for (let i = 0; i < steps && !until(told); i++) {
    const seconds = i * DT;
    told.minutes = seconds / 60;
    const stick = pilot.step(DT);
    for (const tap of pilot.taps.splice(0))
      if (tap === 'call') {
        told.calls++;
        life.hear();
      } else animal.turnOver(tap === 'spin' ? 2 : 1, tap === 'rollLeft' ? -1 : 1);
    flight.step(DT, stick);
    animal.speed = flight.speed;
    life.step(DT);
    rocks.step();
    swarms.step(animal.forward, (n) => (state.song = Math.min(100, state.song + n * SONG.perBite)));
    if (pilot.goal && pilot.goal !== goal) {
      goal = pilot.goal;
      told.goals.push(goal.thing.id ?? goal.thing.species);
      log(
        `${seconds.toFixed(0).padStart(5)} s  ${goal.kind} ${goal.thing.id ?? goal.thing.species}, song ${state.song.toFixed(0)}, height ${flight.altitude.toFixed(0)}`,
      );
    }
    const { near, altitude } = flight;
    if (altitude < near.radius && !near.awake) state.visited.add(near.id);
    // it is meant to touch the ground while it plays with it, and needs a moment to come up again
    calm = pilot.isPlaying ? 0 : calm + DT;
    if (calm > 8) told.lowest = Math.min(told.lowest, altitude);
    if (stick.sing && !near.awake && altitude < near.radius * SONG.earshot + 80) {
      if (state.song <= 0) told.hungry += DT;
      const spent = Math.min(SONG.spend * DT, state.song, songFor(near) + 0.01);
      state.song -= spent;
      near.wake = Math.min(1, near.wake + (spent / Math.max(1e-6, songFor(near))) * (1 - near.wake));
      if (near.wake >= 0.999) {
        near.wake = 1;
        near.awake = true;
        state.awake.add(near.id);
        told.awake.push(near.id);
        told.story = story.filter((body) => body.awake).length;
        log(`${seconds.toFixed(0).padStart(5)} s  ${near.id} is awake`);
        pilot.admire(near);
      }
    }
    for (const place of phenomena.list)
      if (!logbook.phenomena[place.id] && place.position.distanceTo(animal.position) < place.radius) {
        logbook.phenomena[place.id] = true;
        told.sights.push(place.id);
      }
    if (Math.hypot(flight.yaw, flight.lift) > 0.7 * SPECIES[species].swim.turn) told.circling += DT;
    if (!Number.isFinite(animal.position.x)) throw new Error(species + ' got lost');
  }
  told.known = SPECIES_IDS.filter(isFriend).length;
  return told;
}

if (process.argv[1] === import.meta.filename) {
  const [species = 'humpback', minutes = 15] = process.argv.slice(2);
  const told = swim(species, { most: Number(minutes), log: console.log });
  console.log({ ...told, goals: told.goals.length });
}
