// The animals out in the water. Each swims for itself, loosely around the place of its portion, and gives way to the hunter.
import { look, part, swimOn } from '../../../core/crowd.js';
import { clamp, max, min, sqrt, TAU, v3 } from '../../../core/math.js';
import { chance } from '../../../core/random.js';
import { createGroup, NOBODY } from './group.js';

/** @typedef {import('../habits.js').Habit} Habit */
/** @typedef {import('../hunt.js').Hunter} Hunter */

const APPEARS = 1.5; // how fast a new one grows to its full size, per second
const HOPS = 3; // times as far as they stray. Whoever is farther away from its portion swims back instead of hopping about
const GATHERS = 0.9; // how fast it makes up for the distance to its portion, as a rate per second
const OFF = 2; // how fast one swims off that got away, compared with its usual speed
// the body of a humpback, in units
const BODY = 1.55; // to each side. Nobody swims through it
const NECK = 0.6; // it begins so far behind the lips
const SHOVE = 0.3; // how much of the way out of there somebody is pushed in one step
const ESCAPE = { aside: 1.8, up: 1.4, ahead: 0.7 }; // they flee aside rather than up or down, and a little ahead of him
const STILL = ['tx', 'ty', 'tz', 'mx', 'my', 'mz', 'sx', 'sy', 'sz', 'fx', 'fy', 'fz', 'fear', 'speed', 'extra']; // what is 0 in the beginning

export function createWild(most, portions) {
  const group = createGroup(most);
  const { crowd, of } = group;
  const { x, y, z, hx, hy, hz, mx, my, mz, wx, wy, wz, fx, fy, fz, ax, ay, az } = crowd;
  const { want, speed, size, seed, pace, push, left, beat, stroke, extra, fear } = crowd;
  const { base, home, at, still } = portions;
  /** the portions whose animals make room for others @type {Set<number>} */
  const shrinking = new Set();
  const a = v3();
  let isLooking = false;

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

  /** nobody swims through the hunter, and what can flee tries to get away from his mouth */
  function mind(hunter, habit) {
    const { mouth, forward } = hunter;
    const mouthX = mouth.x - base.x;
    const mouthY = mouth.y - base.y;
    const mouthZ = mouth.z - base.z;
    const neck = -NECK * hunter.size;
    const wide = BODY * hunter.size + 0.5 * habit.size;
    const close = habit.minds * hunter.size;
    for (let i = 0; i < crowd.n; i++) {
      const rx = x[i] - mouthX;
      const ry = y[i] - mouthY;
      const rz = z[i] - mouthZ;
      const d2 = rx * rx + ry * ry + rz * rz;
      if (d2 > close * close) continue;
      // ahead of the lips, and aside from the way he swims
      const ahead = rx * forward.x + ry * forward.y + rz * forward.z;
      let qx = rx - forward.x * ahead;
      let qy = ry - forward.y * ahead;
      let qz = rz - forward.z * ahead;
      const aside = sqrt(qx * qx + qy * qy + qz * qz) + 1e-4;
      qx /= aside;
      qy /= aside;
      qz /= aside;
      if (ahead < neck && aside < wide) {
        // his body pushes the water aside, and what swims in it
        const shove = (wide - aside) * SHOVE;
        x[i] += qx * shove;
        y[i] += qy * shove;
        z[i] += qz * shove;
      }
      if (!habit.flees || (of[i] !== NOBODY && still[of[i]])) continue;
      const fright = clamp(1 - sqrt(d2) / (close * (0.7 + 0.3 * seed[i])));
      fx[i] = (qx * ESCAPE.aside + forward.x * ESCAPE.ahead) * fright;
      fy[i] = (qy * ESCAPE.up + forward.y * ESCAPE.ahead) * fright;
      fz[i] = (qz * ESCAPE.aside + forward.z * ESCAPE.ahead) * fright;
      fear[i] = max(fear[i], fright);
    }
  }

  return {
    ...group,
    shrinking,
    /**
     * Puts the animals of a portion into the water around its place. They begin small and grow. Returns false if there is no room
     * @param {number} k  the portion
     * @param {Habit} habit
     */
    dress(k, habit) {
      const { many, loose } = habit;
      if (crowd.n + many > most) return false;
      for (let m = 0; m < many; m++) {
        const i = crowd.n++;
        of[i] = k;
        for (const name of STILL) crowd[name][i] = 0;
        pickSpot(i);
        x[i] = at.x[k] + a.x * loose;
        y[i] = at.y[k] + a.y * loose;
        z[i] = at.z[k] + a.z * loose;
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
      swimOn(crowd, habit, dt);
      part(crowd, habit, dt);
    },
  };
}
