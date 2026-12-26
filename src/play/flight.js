// How an animal moves: it always swims forward, the stick turns it. Speed grows with the free space around it, near a world down is toward the ground,
// and currents carry it. What it touches stands in flight/contact.js, what it swims through in flight/passages.js.
import { Euler, Quaternion } from 'three';
import { FLIGHT } from '../config.js';
import { abs, atan2, clamp, damp, exp, max, min, PI, round, smoothstep, TAU, UP, v3 } from '../core/math.js';
import { ALONE } from '../data/helps.js';
import { createContact } from './flight/contact.js';
import { facing } from './flight/facing.js';
import { createLimits } from './flight/limits.js';
import { createPassages } from './flight/passages.js';
import { createThrow } from './flight/thrown.js';

const START = 30; // units a second at which a humpback begins
const FADE = 0.42; // how quickly a boost fades, per second
const RESTING = 0.07; // the share of its speed that is left while it rests
const FOLLOWS = { brake: 2.4, push: 1.9, ease: 1.1, turn: 3.4 }; // how quickly speed and nose do what the stick wants, per second
const GROUND = { near: 0.3, far: 1.15 }; // radii above a world: closer than the first up means away from it, beyond the second no longer
const WARN = 8; // seconds that it has to be back inside before it is told again that the sky ends

const FORWARD = v3(0, 0, 1);
const angles = new Euler(0, 0, 0, 'YXZ');
const turn = new Quaternion();
const bent = new Quaternion();
const a = v3();
const b = v3();

/**
 * What steers an animal. It comes from your hands, from the autopilot or from a finger that points somewhere
 * @typedef {object} Stick
 * @property {number} x  -1 left .. 1 right
 * @property {number} y  -1 down .. 1 up
 * @property {boolean} [fast]  as fast as it can
 * @property {boolean} [rest]  it almost stands still
 * @property {number} [pace]  units a second that it keeps, whatever room there is. 0 for none
 * @property {boolean} [sing]  the autopilot sings meanwhile
 */

/** @typedef {ReturnType<typeof createFlight>} Flight */

/**
 * on: { bump(rock, direction), gate(gate, how many in a row), dive(), surface(isLeap), plunge(body, speed), breach(body, speed), touch(touch), snap(star, loop),
 * warp(), edge() } hears what happens on the way. plunge and breach: into the sea or the clouds of a world, and out of them. touch: the ground, after it was free
 * for a while. snap: it has torn a loop of fire on a star.
 * Without phenomena, gates, rocks or swarms there is simply nothing of that kind in the sky
 */
export function createFlight({ world, phenomena = null, gates = null, rocks = null, swarms = null, on }) {
  const contact = createContact({ world, rocks, on });
  const passages = createPassages({ world, gates, phenomena, on });
  const limits = createLimits(world.voyage);
  const before = v3(); // where it was one step ago
  let warnIn = 0; // seconds until the end of the sky is worth a word again

  const flight = {
    animal: null,
    speed: START,
    want: 42, // the speed it is on its way to
    boost: 0, // 1 doubles the speed, fades by itself
    yaw: 0, // nose to the left, radians a second
    lift: 0, // nose up
    rising: 0, // units a second at which steep ground ahead lifts it
    fast: 0, // 0..1
    effort: 0, // -1 braking .. 1 pushing off
    room: 400, // free space around it, in units
    near: null, // the closest world
    altitude: Infinity, // above the ground of that world, or above its water
    sunk: 0, // units below the surface of its sea or of its clouds
    /** the world whose sea or whose clouds it is in, or null. It is in there as soon as half of it is @type {import('../world/bodies/record.js').Body | null} */
    sea: null,
    level: 0, // 0 in open space, 1 close to the ground, where up means away from it
    up: UP.clone(),
    velocity: v3(),
    cloud: 0, // how thick the gas around it is, 0..1
    /**
     * The ground that it touches right now. strength: 0 not at all, 1 with its whole weight. place: where, on the ground, up: away from it. stuff: what it is made
     * of just there. hit: how fast it came down when it touched it last, in units a second. rub: 0 it slides on its belly, 1 it rolls about
     * @type {{ strength: number, place: import('three').Vector3, up: import('three').Vector3, body: import('../world/bodies/record.js').Body | null,
     *   stuff: import('../world/surfaces.js').Stuff, hit: number, rub: number }}
     */
    touch: { strength: 0, place: v3(), up: v3(0, 1, 0), body: null, stuff: 'dust', hit: 0, rub: 0 },
    thrown: createThrow(), // the push of a star that has thrown it out into space
    /** how fast it is close to things, 1 is a humpback. Small animals swim slower and are still the quicker ones for their size */
    brisk: 1,
    /** where the sky ends, see flight/limits.js */
    limits,
    get onBack() {
      return round(flight.animal.turnedGoal / PI) % 2 !== 0;
    },
    /** inside a cloud, or in a sea */
    get under() {
      return passages.under || !!flight.sea;
    },

    /** it swims as this animal from now on, right where the last one was */
    take(animal) {
      if (flight.animal) {
        animal.position.copy(flight.animal.position);
        animal.heading.copy(flight.animal.heading);
      }
      Object.assign(flight, { animal, brisk: animal.spec.view ** 0.7 });
      animal.axes();
      contact.makeRoom(animal);
    },
    /** puts it somewhere else, upright and with its nose toward a place */
    put(position, lookAt) {
      const { animal } = flight;
      animal.position.copy(position);
      facing(animal.heading, a.subVectors(lookAt, position).normalize(), UP);
      animal.turned = animal.turnedGoal = round(animal.turnedGoal / TAU) * TAU;
      animal.axes();
      Object.assign(flight, { speed: START * flight.brisk, boost: 0, yaw: 0, lift: 0, rising: 0 });
      Object.assign(flight.touch, { strength: 0, rub: 0 });
      passages.forget(flight);
      flight.look();
    },
    /** where it is: the closest world, the height above it, the room around and which way is up */
    look() {
      const p = flight.animal.position;
      const near = (flight.near = world.nearest(p));
      flight.altitude = near ? world.exactAltitude(p, near) : Infinity;
      flight.sunk = near ? max(0, world.sunk(p, near)) : 0;
      flight.room = max(0, min(world.room(p), phenomena?.room(p) ?? Infinity, roomBeforeFood(p)));
      flight.level = near ? 1 - smoothstep(near.radius * GROUND.near, near.radius * GROUND.far, flight.altitude) : 0;
      flight.up.copy(UP);
      if (!near) return;
      a.subVectors(p, near.position).normalize();
      flight.up.lerp(a, flight.level);
      if (flight.up.lengthSq() < 0.02) flight.up.copy(a);
      flight.up.normalize();
    },
    /** @returns {Stick} the stick that turns it toward a direction in space */
    toward(direction) {
      b.copy(direction).applyQuaternion(turn.copy(flight.animal.heading).invert());
      const hard = b.z < 0 ? 9 : 2.8;
      const x = -b.x * hard;
      const y = b.y * hard;
      const l = Math.hypot(x, y);
      if (l < 1e-4 && b.z < 0) return { x: 1, y: 0 }; // right behind it: any way round will do
      return l > 1 ? { x: x / l, y: y / l } : { x, y };
    },
    /** help: what others do for it, see company.js. stream: how much faster a current takes it through open space
     * @param {number} dt @param {Stick} stick @param {{ stream: number }} [help] */
    step(dt, stick, help = ALONE) {
      before.copy(flight.animal.position);
      flight.look();
      const { x, y } = turnBack(dt) ?? stick;
      speedUp(dt, stick, help.stream);
      turnNose(dt, x, y, stick.fast);
      swimOn(dt);
      contact.step(dt, flight, stick);
      passages.step(dt, flight, before);
    },
  };

  /** food ahead slows it down, so that nobody shoots past it */
  function roomBeforeFood(p) {
    const swarm = swarms?.nearest(p, FLIGHT.smell);
    if (!swarm) return Infinity;
    const far = a.subVectors(swarm.center, p).length();
    return a.dot(flight.animal.forward) > far * 0.8 ? 120 * flight.brisk + far : Infinity;
  }
  /** beyond the end of the sky a current turns it round: the stick for that, or null inside */
  function turnBack(dt) {
    const p = flight.animal.position;
    if (limits.isIn(p)) {
      warnIn -= dt;
      return null;
    }
    if (warnIn <= 0) on.edge();
    warnIn = WARN;
    return flight.toward(limits.back(p, a).sub(p).normalize());
  }
  /** @param {number} dt @param {Stick} stick @param {number} stream */
  function speedUp(dt, stick, stream) {
    const { fast, rest, pace } = stick;
    const { brisk } = flight;
    const room = flight.room * (1 + stream);
    const { speed: talent } = flight.animal.spec.swim;
    const slow = (FLIGHT.slow * brisk + FLIGHT.openSlow * room) * talent;
    const full = (FLIGHT.fast * brisk + FLIGHT.openFast * room) * talent;
    flight.boost *= exp(-dt * FADE);
    flight.want = (fast ? full : slow) * (1 + flight.boost) * (rest ? RESTING : 1);
    if (pace) flight.want = min(pace, full); // side by side with somebody
    const rate = flight.want < flight.speed ? FOLLOWS.brake : fast || flight.boost > 0.3 ? FOLLOWS.push : FOLLOWS.ease;
    flight.speed = damp(flight.speed, flight.want, rate, dt);
    flight.fast = clamp((flight.speed / (1 + flight.boost * 0.3) - slow) / max(1, full - slow));
    flight.effort = clamp((flight.want - flight.speed) / max(50 * brisk, flight.want * 0.45), -1, 1);
  }
  function turnNose(dt, x, y, isFast) {
    const { animal } = flight;
    const rate = (isFast ? FLIGHT.turnFast : FLIGHT.turn) * animal.spec.swim.turn;
    flight.yaw = damp(flight.yaw, -x * rate, FOLLOWS.turn, dt);
    flight.lift = damp(flight.lift, y * rate * 0.95, FOLLOWS.turn, dt);
    animal.heading.multiply(turn.setFromEuler(angles.set(-flight.lift * dt, flight.yaw * dt, 0))).normalize();
    animal.axes();
    // roll slowly back to level, unless it is in the middle of a loop
    a.set(1, 0, 0).applyQuaternion(animal.heading);
    const tilt = atan2(-a.dot(flight.up), animal.up.dot(flight.up));
    const climb = animal.forward.dot(flight.up);
    const calm = (1 - climb * climb) * (1 - 0.92 * min(1, abs(y) * 1.1));
    animal.heading.multiply(turn.setFromAxisAngle(FORWARD, tilt * min(1, dt * 1.5 * calm))).normalize();
    animal.axes();
  }
  /** forward, and with the currents. Over the ground straight on means round the world, so the nose follows the curve */
  function swimOn(dt) {
    const { animal, near, level, velocity } = flight;
    a.set(0, 0, 0);
    phenomena?.current(animal.position, a);
    world.vents?.current(animal.position, a);
    flight.thrown.push(dt, flight, a);
    velocity.copy(animal.forward).multiplyScalar(flight.speed).add(a);
    animal.position.addScaledVector(velocity, dt);
    if (!near || level <= 0) return;
    a.subVectors(before, near.position).normalize();
    b.subVectors(animal.position, near.position).normalize();
    animal.heading.premultiply(bent.identity().slerp(turn.setFromUnitVectors(a, b), level)).normalize();
    animal.axes();
  }
  return flight;
}
