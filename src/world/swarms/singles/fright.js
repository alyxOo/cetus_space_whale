// How single animals in the water give way to whoever eats among them: nobody swims through a large body, and what can flee tries to get away from the mouth.
import { clamp, max, sqrt } from '../../../core/math.js';
import { GUEST, NOBODY } from './group.js';

/** @typedef {import('../habits.js').Habit} Habit */
/** Whoever eats here, you or somebody beside you, see hunt.js and guests.js @typedef {Pick<import('../hunt.js').Hunter, 'mouth' | 'forward' | 'size'>} Eater */

// the body of a humpback, in units
const BODY = 1.55; // to each side. Nobody swims through it
const NECK = 0.6; // it begins so far behind the lips
const SHOVE = 0.3; // how much of the way out of there somebody is pushed in one step
const ESCAPE = { aside: 1.8, up: 1.4, ahead: 0.7 }; // they flee aside rather than up or down, and a little ahead of him

/**
 * @param {ReturnType<typeof import('./group.js').createGroup>} group  the animals out in the water
 * @param {import('../portions.js').Portions} portions
 * @returns {(eater: Eater, habit: Habit) => void}
 */
export function createFright({ crowd, of }, { base, still }) {
  const { x, y, z, fx, fy, fz, seed, fear } = crowd;
  /** nobody swims through the hunter, and what can flee tries to get away from his mouth. The same for others who eat beside him */
  return function mind({ mouth, forward, size }, habit) {
    const mouthX = mouth.x - base.x;
    const mouthY = mouth.y - base.y;
    const mouthZ = mouth.z - base.z;
    const neck = -NECK * size;
    const wide = BODY * size + 0.5 * habit.size;
    const close = habit.minds * size;
    for (let i = 0; i < crowd.n; i++) {
      const rx = x[i] - mouthX;
      const ry = y[i] - mouthY;
      const rz = z[i] - mouthZ;
      const d2 = rx * rx + ry * ry + rz * rz;
      if (d2 > close * close || of[i] === GUEST) continue;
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
  };
}
