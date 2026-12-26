// What an animal swims through: gates that push it on, clouds that it dives into and leaps out of, the surface of a sea, loops of fire on a star that throw it out
// into space, and wormholes that lead somewhere else.
import { FLIGHT } from '../../config.js';
import { clamp, damp, max, min, smoothstep, UP } from '../../core/math.js';
import { facing } from './facing.js';

const MOST = 3; // no boost adds up to more than this
const CHAIN = { seconds: 9, more: 0.12, most: 5 }; // a gate this soon after the last one belongs to the same chain, and each of them pushes harder
const THICK = 0.22; // so much gas is the inside of a cloud
const THIN = 0.08; // and so little the outside
const LEAP = { after: 0.9, boost: 0.9 }; // seconds in the cloud or in the sea that end with a leap, and its push
const WARP = 0.8; // the push out of a wormhole
// How deep the middle of a body has to be until it is in the water, and how high above it until it is out again, in girths. In between nothing changes, so
// whoever glides along the surface is not in and out all the time
const HALFWAY = 0.55;
const RISES = [14, 46]; // units a second, straight up, for a humpback: slower than the first it only comes up for air, from the second on it leaps with all its force
/** The clouds of a giant carry everybody up again. rise: units a second at their full depth, soft: how late it is felt, stop: how late the way down ends */
const BUOYANT = { rise: 26, soft: 2, stop: 6 };

/** on: see createFlight() */
export function createPassages({ world, gates, phenomena, on }) {
  let chain = 0; // gates in a row
  let chainLeft = 0; // seconds until the next one begins a new chain
  let under = false; // inside a cloud
  let clock = 0; // seconds since it dived in
  let wasPut = false; // it did not swim to where it is

  function passGate(flight, before, dt) {
    chainLeft -= dt;
    const gate = gates?.cross(before, flight.animal.position);
    if (!gate) return;
    chain = chainLeft > 0 ? chain + 1 : 1;
    chainLeft = CHAIN.seconds;
    flight.boost = min(MOST, flight.boost + FLIGHT.gateBoost * (1 + CHAIN.more * min(CHAIN.most, chain - 1)));
    on.gate(gate, chain);
  }

  function passCloud(flight, dt) {
    flight.cloud = damp(flight.cloud, world.gasAt(flight.animal.position), 7, dt);
    clock += dt;
    if (!under && flight.cloud > THICK) {
      under = true;
      clock = 0;
      on.dive();
    } else if (under && flight.cloud < THIN) {
      under = false;
      const isLeap = clock > LEAP.after;
      if (isLeap) flight.boost = min(MOST, flight.boost + LEAP.boost);
      on.surface(isLeap);
    }
  }

  /** into the sea of a world or into the clouds of a giant, and out again */
  function passSurface(flight, dt) {
    const { animal, near, velocity } = flight;
    const deep = near ? world.sunk(animal.position, near) : -Infinity;
    const halfway = animal.girth * HALFWAY;
    const rises = wasPut ? 0 : velocity.dot(flight.up); // units a second
    wasPut = false;
    flight.sunk = max(0, deep);
    if (!flight.sea) {
      if (deep <= halfway) return;
      flight.sea = near;
      clock = 0;
      on.plunge(near, max(0, -rises));
    } else if (deep < -halfway || flight.sea !== near) {
      const left = flight.sea;
      flight.sea = null;
      if (clock > LEAP.after) flight.boost = min(MOST, flight.boost + LEAP.boost * smoothstep(...RISES, rises / flight.brisk));
      on.breach(left, max(0, rises));
    } else if (near.stuff === 'gas') floatUp(flight, max(0, -rises), dt);
  }
  /** the deeper it is, the stronger the clouds carry it up. sinks: units a second */
  function floatUp({ animal, sunk, near, brisk, up }, sinks, dt) {
    const share = clamp(sunk / near.deep);
    animal.position.addScaledVector(up, (BUOYANT.rise * brisk * share ** BUOYANT.soft + sinks * share ** BUOYANT.stop) * dt);
  }

  /** right through a loop of fire, or against its gas: it snaps */
  function passLoop(flight, before) {
    const { near, animal } = flight;
    const loop = near?.loops?.cross(before, animal.position);
    if (!loop) return;
    near.snap(loop);
    flight.thrown.begin(flight, near);
    on.snap(near, loop);
  }

  function passWormhole(flight, before) {
    const { animal } = flight;
    const portal = phenomena?.portal(animal.position, animal.forward);
    if (!portal) return;
    animal.position.copy(portal.position);
    facing(animal.heading, portal.direction, UP);
    animal.axes();
    flight.boost = max(flight.boost, WARP);
    on.warp(before);
  }

  return {
    get under() {
      return under;
    },
    /** before: where the animal was one step ago */
    step(dt, flight, before) {
      passGate(flight, before, dt);
      passCloud(flight, dt);
      passSurface(flight, dt);
      passLoop(flight, before);
      passWormhole(flight, before);
    },
    /** it was put somewhere else: the cloud or the sea that it was in is not around it any more, and the next gate begins a new chain */
    forget(flight) {
      chainLeft = 0;
      flight.cloud = 0;
      wasPut = true;
      flight.thrown.forget();
      const { sea } = flight;
      flight.sea = null;
      if (sea) on.breach(sea, 0);
      if (!under) return;
      under = false;
      on.surface(false);
    },
  };
}
