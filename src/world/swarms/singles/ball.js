// The ball before the nose of a singer. Everybody goes to its own circle and swims round and round on it. Whoever has far to go rushes there first, and only
// slowly falls in with the hunter. All of it lives in his space, see space.js.
import { look, part, swimOn } from '../../../core/crowd.js';
import { clamp, damp, max, min, PI, pow, sin, sqrt, TAU, v3 } from '../../../core/math.js';
import { chance } from '../../../core/random.js';
import { hurryTo, keepUp } from '../habits.js';
import { createGroup } from './group.js';

/** @typedef {import('../habits.js').Habit} Habit */
/** @typedef {import('../hunt.js').Hunter} Hunter */

const APPEARS = 1.5; // how fast a new one grows to its full size, per second
const NOSE = 1.2; // units between the nose of a humpback and the ball
const ROOMY = 1.1; // how much larger the ball is than it has to be for so many
const FLAT = 0.85; // how high it is, compared with how wide
const FILLED = 0.8; // the share of a round ball that they fill, because it is flat
const SWAY = { rate: 0.7, share: 0.08 }; // every circle grows and shrinks a little: radians a second, and how much
const FAR = { radii: 0.6, lengths: 4 }; // radii of the ball and body lengths. Farther than both together from its circle, it rushes there
const STEER = 1.6; // how sharply it turns toward its circle, for every radius of the ball that it is away from it

/** @param {import('./space.js').Space} space */
export function createBall(most, space) {
  const group = createGroup(most);
  const { crowd } = group;
  const { x, y, z, hx, hy, hz, mx, my, mz, wx, wy, wz, fx, fy, fz, ax, ay, az } = crowd;
  const { want, speed, push, left, extra } = crowd;
  const isRushing = new Uint8Array(most); // still far from its circle
  const middle = v3();
  const water = v3();
  const a = v3();
  let radius = 1;

  /** How large the ball is for so many, and where. A large one has its middle farther ahead, or the nose would be in it */
  function takeShape(habit, hunter, dt) {
    const wanted = ROOMY * habit.size * habit.room * pow((crowd.n * 3) / (4 * PI * FILLED), 1 / 3) + 0.4 * habit.size;
    radius = damp(radius, wanted, 2, dt);
    middle.copy(hunter.point).setLength(max(hunter.point.length(), radius + NOSE * hunter.size));
  }

  /** Where everybody wants to go. ax: how wide its circle is, ay: how high, az: where its swaying begins, left: seconds since it was called */
  function circle(habit, dt) {
    const usual = habit.speed * habit.circling;
    const slope = STEER / radius;
    for (let i = 0; i < crowd.n; i++) {
      extra[i] = min(1, extra[i] + dt * APPEARS);
      left[i] += dt;
      const rx = x[i] - middle.x;
      const ry = y[i] - middle.y;
      const rz = z[i] - middle.z;
      const rho = sqrt(rx * rx + rz * rz) + 1e-3;
      const ux = rx / rho;
      const uz = rz / rho;
      const out = ax[i] * radius * (1 + SWAY.share * sin(left[i] * SWAY.rate + az[i])) - rho;
      const up = ay[i] * radius * FLAT - ry;
      const far = sqrt(out * out + up * up);
      push[i] = 1;
      isRushing[i] = far > radius * FAR.radii + FAR.lengths * habit.size ? 1 : 0;
      if (isRushing[i]) {
        // it does not swim by itself now, rush() needs to know how far it still has to go
        wx[i] = hx[i];
        wy[i] = hy[i];
        wz[i] = hz[i];
        want[i] = speed[i] = 0;
        fx[i] = ux * out;
        fy[i] = up;
        fz[i] = uz * out;
        continue;
      }
      const aside = clamp(out * slope, -1.2, 1.2) - usual / (rho * 6);
      wx[i] = -uz + ux * aside;
      wy[i] = clamp(up * slope, -0.8, 0.8);
      wz[i] = ux + uz * aside;
      want[i] = usual * (1 + far * slope);
    }
  }

  /** those that still have a long way to their circle */
  function rush(hunter, dt) {
    space.inward(water, hunter.velocity.x, hunter.velocity.y, hunter.velocity.z);
    const turn = min(1, dt * 7);
    for (let i = 0; i < crowd.n; i++) {
      if (!isRushing[i]) continue;
      const k = hurryTo(left[i], dt) / dt;
      const behind = 1 - keepUp(left[i]);
      const vx = (mx[i] = fx[i] * k - water.x * behind);
      const vy = (my[i] = fy[i] * k - water.y * behind);
      const vz = (mz[i] = fz[i] * k - water.z * behind);
      x[i] += vx * dt;
      y[i] += vy * dt;
      z[i] += vz * dt;
      fx[i] = fy[i] = fz[i] = 0;
      const v = turn / sqrt(vx * vx + vy * vy + vz * vz + 1e-9);
      a.set(hx[i] * (1 - turn) + vx * v, hy[i] * (1 - turn) + vy * v, hz[i] * (1 - turn) + vz * v).normalize();
      hx[i] = a.x;
      hy[i] = a.y;
      hz[i] = a.z;
    }
  }

  return {
    ...group,
    /** animal i has just been called. Its own circle may be anywhere in the ball */
    findCircle(i) {
      chance.ball(a);
      ax[i] = sqrt(a.x * a.x + a.z * a.z) * 0.94 + 0.05;
      ay[i] = a.y * 0.94;
      az[i] = chance() * TAU;
      left[i] = 0;
    },
    /**
     * @param {Habit} habit
     * @param {Hunter} hunter
     * @param {number} dt
     */
    step(habit, hunter, dt) {
      if (!crowd.n) return;
      look(crowd, habit, dt);
      takeShape(habit, hunter, dt);
      circle(habit, dt);
      swimOn(crowd, habit, dt);
      rush(hunter, dt);
      part(crowd, habit, dt);
    },
  };
}
