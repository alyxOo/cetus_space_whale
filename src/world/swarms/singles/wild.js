// The animals out in the water. Each swims for itself, loosely around the place of its portion, and gives way to the hunter.
import { look, part, swimOn } from '../../../core/crowd.js';
import { clamp, max, min, sqrt, TAU, v3 } from '../../../core/math.js';
import { chance } from '../../../core/random.js';
import { createFright } from './fright.js';
import { createGroup, GUEST, NOBODY } from './group.js';
import { createGuests, ways } from './guests.js';

/** @typedef {import('../habits.js').Habit} Habit */
/** @typedef {import('../hunt.js').Hunter} Hunter */

const APPEARS = 1.5; // how fast a new one grows to its full size, per second
const HOPS = 3; // times as far as they stray. Whoever is farther away from its portion swims back instead of hopping about
const GATHERS = 0.9; // how fast it makes up for the distance to its portion, as a rate per second
const OFF = 2; // how fast one swims off that got away, compared with its usual speed
const STILL = ['tx', 'ty', 'tz', 'mx', 'my', 'mz', 'sx', 'sy', 'sz', 'fx', 'fy', 'fz', 'fear', 'speed', 'extra']; // what is 0 in the beginning

export function createWild(most, portions) {
  const way = ways(most);
  const group = createGroup(most, way);
  const { crowd, of } = group;
  const { x, y, z, hx, hy, hz, mx, my, mz, wx, wy, wz, ax, ay, az } = crowd;
  const { want, speed, size, seed, pace, push, left, beat, stroke, extra } = crowd;
  const { home, at, still } = portions;
  /** the portions whose animals make room for others @type {Set<number>} */
  const shrinking = new Set();
  const a = v3();
  let isLooking = false;
  /** @type {Habit} */
  let habitNow; // of those that were dressed last
  const guests = createGuests(group, way, portions, renew);
  const mind = createFright(group, portions);

  /** it pushes off or glides, and before each push it may pick another spot near its portion. ax, ay, az: that spot */
  function decide(i, habit) {
    const pushes = push[i] <= 1;
    push[i] = habit.thrust[pushes ? 0 : 1];
    left[i] = chance.span(...(pushes ? habit.push : habit.glide));
    if (pushes) pickSpot(i);
  }
  function pickSpot(i) {
    chance.ball(a);
    ax[i] = a.x;
    ay[i] = a.y;
    az[i] = a.z;
  }

  /** where everybody wants to go */
  function roam(habit, dt) {
    const { hops, loose, speed: usual } = habit;
    const growth = dt * APPEARS;
    for (let i = 0; i < crowd.n; i++) {
      const k = of[i];
      if (k === GUEST) continue; // it swims into the mouth of somebody else
      extra[i] = clamp(extra[i] + (shrinking.has(k) ? -growth : growth));
      if ((left[i] -= dt) < 0) decide(i, habit);
      if (k === NOBODY) {
        // it got away. It belongs to nobody any more and swims off
        wx[i] = hx[i];
        wy[i] = hy[i];
        wz[i] = hz[i];
        want[i] = usual * OFF;
        continue;
      }
      if (still[k]) {
        want[i] = 0;
        continue;
      }
      const gx = home.x[k] + ax[i] * loose - x[i];
      const gy = home.y[k] + ay[i] * loose - y[i];
      const gz = home.z[k] + az[i] * loose - z[i];
      const far = sqrt(gx * gx + gy * gy + gz * gz) + 1e-4;
      if (hops && far < loose * HOPS) {
        wx[i] = gx / far;
        wy[i] = gy / far;
        wz[i] = gz / far;
        want[i] = usual;
        continue;
      }
      // it goes where its portion goes
      wx[i] = home.vx[k] + gx * GATHERS;
      wy[i] = home.vy[k] + gy * GATHERS;
      wz[i] = home.vz[k] + gz * GATHERS;
      const v = sqrt(wx[i] * wx[i] + wy[i] * wy[i] + wz[i] * wz[i]) + 1e-5;
      want[i] = max(v, usual * 0.4) / max(0.5, push[i]);
      wx[i] /= v;
      wy[i] /= v;
      wz[i] /= v;
    }
  }

  /** animal i is a new one of portion k, somewhere around its place. It begins small and grows */
  function renew(i, k) {
    of[i] = k;
    for (const name of STILL) crowd[name][i] = 0;
    pickSpot(i);
    x[i] = at.x[k] + a.x * habitNow.loose;
    y[i] = at.y[k] + a.y * habitNow.loose;
    z[i] = at.z[k] + a.z * habitNow.loose;
  }

  return {
    ...group,
    shrinking,
    /** others who eat beside the hunter, see guests.js. from: the portion of those that swim into their mouths */
    guests,
    from: way.from,
    /**
     * Puts the animals of a portion into the water around its place. They begin small and grow. Returns false if there is no room
     * @param {number} k  the portion
     * @param {Habit} habit
     */
    dress(k, habit) {
      const { many } = habit;
      if (crowd.n + many > most) return false;
      habitNow = habit;
      for (let m = 0; m < many; m++) {
        const i = crowd.n++;
        renew(i, k);
        seed[i] = chance();
        size[i] = habit.size * (0.8 + 0.4 * seed[i]);
        // they rather look aside than up or down
        chance.ball(a);
        a.setY(a.y * 0.3).normalize();
        hx[i] = a.x;
        hy[i] = a.y;
        hz[i] = a.z;
        pace[i] = chance.span(0.8, 1.2);
        push[i] = 0.5;
        left[i] = chance();
        beat[i] = chance() * TAU;
        stroke[i] = 0.5;
      }
      return true;
    },
    /** Animal i has just come back into the open water. isLost: its portion is gone, so it belongs to nobody */
    comeBack(i, isLost, { dash }) {
      if (isLost) of[i] = NOBODY;
      pickSpot(i);
      speed[i] = min(dash, sqrt(mx[i] ** 2 + my[i] ** 2 + mz[i] ** 2));
      push[i] = 0.5;
      left[i] = chance() * 0.5;
    },
    /** the base has moved, and all places move by this in return */
    shift(by) {
      for (let i = 0; i < crowd.n; i++) {
        x[i] += by.x;
        y[i] += by.y;
        z[i] += by.z;
      }
    },
    /**
     * @param {Habit} habit
     * @param {Hunter | null} hunter
     * @param {number} dt
     */
    step(habit, hunter, dt) {
      // everybody looks around only in every second step
      isLooking = !isLooking;
      if (isLooking) look(crowd, habit, dt * 2);
      roam(habit, dt);
      if (hunter) mind(hunter, habit);
      for (const { guest } of guests.slots) if (guest) mind(guest, habit);
      swimOn(crowd, habit, dt);
      part(crowd, habit, dt);
      guests.carry(dt);
    },
  };
}
