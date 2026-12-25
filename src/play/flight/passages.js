// What an animal swims through: gates that push it on, clouds that it dives into and leaps out of, and wormholes that lead somewhere else.
import { FLIGHT } from '../../config.js';
import { damp, max, min, UP } from '../../core/math.js';
import { facing } from './facing.js';

const MOST = 3; // no boost adds up to more than this
const CHAIN = { seconds: 9, more: 0.12, most: 5 }; // a gate this soon after the last one belongs to the same chain, and each of them pushes harder
const THICK = 0.22; // so much gas is the inside of a cloud
const THIN = 0.08; // and so little the outside
const LEAP = { after: 0.9, boost: 0.9 }; // seconds in the cloud that end with a leap, and its push
const WARP = 0.8; // the push out of a wormhole

/** on: see createFlight() */
export function createPassages({ world, gates, phenomena, on }) {
  let chain = 0; // gates in a row
  let chainLeft = 0; // seconds until the next one begins a new chain
  let under = false; // inside a cloud
  let clock = 0; // seconds since it dived in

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
      passWormhole(flight, before);
    },
    /** it was put somewhere else: the cloud that it was in is not around it any more, and the next gate begins a new chain */
    forget(flight) {
      chainLeft = 0;
      flight.cloud = 0;
      if (!under) return;
      under = false;
      on.surface(false);
    },
  };
}
