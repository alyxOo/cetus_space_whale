// The way into the mouth. Every animal flies on its own path: slowly at first, on a bend that ends between the lips, faster and faster, and then down into
// the throat. Nobody disappears before it is deep in there. All of it lives in the space of the hunter, see space.js.
import { clamp, cos, exp, max, min, sin, sqrt, TAU, v3 } from '../../../core/math.js';
import { chance } from '../../../core/random.js';
import { createGroup } from './group.js';

/** @typedef {import('../habits.js').Habit} Habit */
/** @typedef {import('../hunt.js').Hunter} Hunter */

/** what makes the paths differ from each other: from, to */
const EACH = {
  bend: [0.3, 0.62], // how far before the mouth its way bends, as a share of its length
  aside: [-0.5, 0.5], // and how far beside the middle
  across: [-0.7, 0.7], // its place between the lips, 1 is at the edge
  up: [-0.75, 0.75],
  swirl: [0.5, 1.5], // how far it turns, compared with the others of its kind
  span: [0.85, 1.22], // how long it takes, compared with its portion
};
const LIFT = 1.4; // how much a mouth at the front of the head takes in straight from ahead
const RUN_OUT = 0.09; // seconds until the speed is spent that it came with
const FIGHT = 34; // radians a second, the rhythm of its wiggling
const TURN = { first: 5, more: 14 }; // how quickly its nose follows the way, as a rate per second: at first, and so much more at the lips
const BEAT = 2.2; // how much faster than usual its tail beats
const NARROW = 0.6; // so much closer together everybody comes on the way down the throat
const SMALLER = 0.7; // so much of its size it loses there, in the second half, where nobody can see it any more

export function createStream(most) {
  const column = () => new Float32Array(most);
  const path = {
    ...{ x: column(), y: column(), z: column() }, // where it began
    ...{ vx: column(), vy: column(), vz: column() }, // how fast it was there
    ...{ bend: column(), aside: column() }, // how far before the mouth and how far beside its middle the way bends
    ...{ across: column(), up: column() }, // its place between the lips
    swirl: column(), // how far it turns about the middle of the stream
    age: column(), // seconds on the way
    span: column(), // seconds to the lips
  };
  const group = createGroup(most, path);
  const { crowd } = group;
  const { x, y, z, hx, hy, hz, mx, my, mz, beat, stroke, extra } = crowd;

  // how the mouth stands: outward, to one side and up between the lips
  const outward = v3();
  const sideways = v3();
  const upward = v3();
  const seat = v3(); // the place of one animal between the lips, seen from their middle
  const next = v3(); // where it is in the next picture
  const FORWARD = v3(0, 0, 1);

  /** the way they come in, seen from inside. Straight from ahead, unless the mouth lies under the head */
  function faceMouth({ gate, throat, ahead }) {
    outward
      .subVectors(gate, throat)
      .normalize()
      .addScaledVector(FORWARD, LIFT * ahead)
      .normalize();
    sideways.set(0, 1, 0).cross(outward).normalize();
    upward.crossVectors(outward, sideways);
  }

  /** turns the way of the whole stream a little, like water that runs out */
  function swirl(out, angle) {
    const { x: px, y: py, z: pz } = out;
    const c = cos(angle);
    const s = sin(angle);
    const along = (px * outward.x + py * outward.y + pz * outward.z) * (1 - c);
    out.x = px * c + (outward.y * pz - outward.z * py) * s + outward.x * along;
    out.y = py * c + (outward.z * px - outward.x * pz) * s + outward.y * along;
    out.z = pz * c + (outward.x * py - outward.y * px) * s + outward.z * along;
  }

  /** the way to the lips. age: seconds since it was caught, whole: how long the way takes */
  function flyIn(i, age, whole, gate, { law, wiggle }) {
    const [even, sharp] = law;
    const t = age / whole;
    const done = even * t + (1 - even) * t ** sharp;
    const left = 1 - done;
    const dx = path.x[i] - gate.x;
    const dy = path.y[i] - gate.y;
    const dz = path.z[i] - gate.z;
    const long = sqrt(dx * dx + dy * dy + dz * dz);
    // The way bends round a point before the mouth, a little beside the middle. Who comes from beside the head has to get round the lips first
    const behind = max(0, -(dx * outward.x + dy * outward.y + dz * outward.z));
    const round = (0.8 * behind) / (long + 1e-6);
    const out = long * path.bend[i] + behind * (1.6 + round);
    const by = long * path.aside[i] * 0.35;
    const a = left * left;
    const b = 2 * left * done;
    const c = done * done;
    next.set(
      dx * a + (outward.x * out + sideways.x * by + dx * round) * b + seat.x * c,
      dy * a + (outward.y * out + sideways.y * by + dy * round) * b + seat.y * c,
      dz * a + (outward.z * out + sideways.z * by + dz * round) * b + seat.z * c,
    );
    swirl(next, path.swirl[i] * done * left * 3 + wiggle * sin(age * FIGHT + path.aside[i] * 9) * left);
    // at first it still has the speed that it came with
    const old = age * exp(-age / RUN_OUT) * left;
    next.set(gate.x + next.x + path.vx[i] * old, gate.y + next.y + path.vy[i] * old, gate.z + next.z + path.vz[i] * old);
  }

  /** from the lips down the throat. deep: 0..1 */
  function sink(i, deep, { gate, throat }) {
    next.set(
      gate.x + (throat.x - gate.x) * deep + seat.x,
      gate.y + (throat.y - gate.y) * deep + seat.y,
      gate.z + (throat.z - gate.z) * deep + seat.z,
    );
    extra[i] = min(extra[i], 1 - SMALLER * clamp(deep * 2 - 1));
  }

  /** puts animal i where it is next, and turns its nose into the way that it goes. quick: how fast it turns, as a rate per second */
  function moveTo(i, facing, quick, dt) {
    const gx = (next.x - x[i]) * facing;
    const gy = (next.y - y[i]) * facing;
    const gz = (next.z - z[i]) * facing;
    x[i] = next.x;
    y[i] = next.y;
    z[i] = next.z;
    const v = 1 / sqrt(gx * gx + gy * gy + gz * gz + 1e-9);
    const share = 1 - exp(-dt * quick);
    const nx = hx[i] + (gx * v - hx[i]) * share;
    const ny = hy[i] + (gy * v - hy[i]) * share;
    const nz = hz[i] + (gz * v - hz[i]) * share;
    const long = 1 / sqrt(nx * nx + ny * ny + nz * nz + 1e-9);
    hx[i] = nx * long;
    hy[i] = ny * long;
    hz[i] = nz * long;
  }

  return {
    ...group,
    /**
     * Animal i has just been caught by the flow
     * @param {number} i
     * @param {number} seconds  until its portion reaches the lips
     * @param {Habit} habit
     */
    begin(i, seconds, { least, swirl: turns, pulses }) {
      path.x[i] = x[i];
      path.y[i] = y[i];
      path.z[i] = z[i];
      path.vx[i] = mx[i];
      path.vy[i] = my[i];
      path.vz[i] = mz[i];
      path.bend[i] = chance.span(...EACH.bend);
      path.aside[i] = chance.span(...EACH.aside);
      path.across[i] = chance.span(...EACH.across);
      path.up[i] = chance.span(...EACH.up);
      path.swirl[i] = turns * chance.span(...EACH.swirl);
      path.age[i] = 0;
      path.span[i] = max(least * 0.8, seconds * chance.span(...EACH.span));
      if (pulses) {
        // a squid swims with its back first, but goes in with its arms first
        hx[i] *= -1;
        hy[i] *= -1;
        hz[i] *= -1;
      }
      stroke[i] = 1.3;
      extra[i] = max(0.5, extra[i]);
    },
    /** is it past the lips, or nearly? */
    isInside: (i) => path.age[i] > path.span[i] - 0.1,
    /**
     * Everybody on the way. This is worked out anew for every picture, so there are no steps in it
     * @param {Habit} habit
     * @param {Hunter} hunter
     * @param {number} dt
     */
    flow(habit, hunter, dt) {
      faceMouth(hunter);
      const wide = hunter.wide * 0.5;
      const beats = habit.beat * TAU * BEAT * dt;
      for (let i = crowd.n; i--;) {
        const age = (path.age[i] += dt);
        const whole = path.span[i];
        const deep = clamp((age - whole) / habit.inside);
        if (deep >= 1) {
          group.leave(i);
          continue;
        }
        const narrow = wide * (1 - NARROW * deep);
        seat.set(
          sideways.x * path.across[i] * narrow + upward.x * path.up[i] * narrow,
          sideways.y * path.across[i] * narrow + upward.y * path.up[i] * narrow,
          sideways.z * path.across[i] * narrow + upward.z * path.up[i] * narrow,
        );
        if (age < whole) flyIn(i, age, whole, hunter.gate, habit);
        else sink(i, deep, hunter);
        moveTo(i, habit.facing, TURN.first + (TURN.more * age) / whole, dt);
        beat[i] = (beat[i] + beats) % TAU;
      }
    },
  };
}
