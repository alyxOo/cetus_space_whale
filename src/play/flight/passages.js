// What an animal swims through: gates that push it on, clouds that it dives into and leaps out of, and wormholes that lead somewhere else.
import { FLIGHT } from '../../config.js';
import { damp, max, min, UP } from '../../core/math.js';
import { facing } from './facing.js';

const MOST = 3; // no boost adds up to more than this
const CHAIN = { seconds: 9, more: 0.12, most: 5 }; // a gate this soon after the last one belongs to the same chain, and each of them pushes harder
const THICK = 0.22; // so much gas is the inside of a cloud
const THIN = 0.08; // and so little the outside
const LEAP = { after: 0.9, boost: 0.9, tell: 0.01 }; // seconds in the cloud that end with a leap, its push, seconds until on.breach() hears of it
const WARP = 0.8; // the push out of a wormhole

/** on: see createFlight() */
export function createPassages({ world, gates, phenomena, on }) {
  let chain = 0; // gates in a row
  let chainLeft = 0; // seconds until the next one begins a new chain
  let under = false; // inside a cloud
  let clock = 0; // seconds since it dived in
  let leaping = null; // seconds since it has left the cloud, until on.breach() was told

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
    if (!under && flight.cloud > THICK) {
      under = true;
      clock = 0;
      leaping = null;
      on.dive();
    } else if (under) {
      clock += dt;
      if (flight.cloud < THIN) {
        under = false;
        if (clock > LEAP.after) {
          leaping = 0;
          flight.boost = min(MOST, flight.boost + LEAP.boost);
        }
      }
    }
    if (leaping !== null && (leaping += dt) > LEAP.tell) {
      leaping = null;
      on.breach();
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
  };
}
