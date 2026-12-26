// Others eat beside you, see play/company/eating.js: single animals out of the water around their mouths swim in there. Their portions stay as they are, and for each
// one that is eaten another one grows up in its portion a moment later. So nothing of your food is missing.
import { ceil, hypot, max, min, sqrt } from '../../../core/math.js';
import { chance } from '../../../core/random.js';
import { timeFor } from '../habits.js';
import { GUEST } from './group.js';

/**
 * Who eats beside you. size: 1 is a humpback, speed: of its mouth, in units a second
 * @typedef {{ mouth: import('three').Vector3, forward: import('three').Vector3, size: number, speed: number }} Guest
 */

const JERK = 1.8; // slowly at first, and then faster and faster, as into your own mouth
const SMALLER = 0.7; // so much of its size it loses at the lips, where nobody sees it any more
const GONE = [1, 3]; // seconds until another one grows up in its place
const MOST = 12; // guests at the same time
const LEAVES = 6; // seconds after its last bite. By then all that it has caught is long gone, and has grown up again
const RUSHES = [0.08, 1.3]; // seconds at least until something is in. And whoever swims fast is there after so many times the time for the way
const SHUTS = 0.1; // seconds that a mouth takes to shut, and somebody still slips in
const AHEAD = 0.2; // the cosine between its nose and what still swims in
const SHARE = 0.4; // of all that are in reach nobody takes more than that at once
const GULP = 5; // handfuls that somebody gets when you draw in everything around at once
const FEW = 3; // animals in a portion. Of so few nobody takes any on their way into your mouth, or you would see that one is missing

/** The columns of wild.js that say who swims into which mouth. most: animals */
export const ways = (most) => ({
  left: new Float32Array(most), // seconds until it is between the lips. Then it is gone, and they count up to 0 again
  span: new Float32Array(most), // how long all of it takes. 0: it is gone
  from: new Float32Array(most), // the portion that it belongs to
  into: new Float32Array(most), // the number of the guest
});

/**
 * @param {ReturnType<typeof import('./group.js').createGroup>} group  the animals out in the water
 * @param {ReturnType<typeof ways>} way
 * @param {import('../portions.js').Portions} portions
 * @param {(i: number, k: number) => void} renew  animal i begins anew, small and in portion k
 */
export function createGuests({ crowd, of }, way, { base, home }, renew) {
  const { x, y, z, hx, hy, hz, mx, my, mz, extra, want } = crowd;
  /** The guests by their numbers. idle: seconds since each of them has eaten last, stays: for how many its mouth is open, room: for so many animals it still has room,
   * took: so many of those that were on their way to you @type {{ guest: Guest | null, idle: number, reach: number, stays: number, room: number, took: number }[]} */
  const slots = Array.from({ length: MOST }, () => ({ guest: null, idle: 0, reach: 0, stays: 0, room: 0, took: 0 }));
  const close = [];
  /** It is deep in the throat. Nobody sees it any more, and it waits where its portion is */
  function vanish(i) {
    const k = way.from[i];
    [x[i], y[i], z[i]] = [home.x[k], home.y[k], home.z[k]];
    mx[i] = my[i] = mz[i] = extra[i] = way.span[i] = 0;
    way.left[i] = chance.span(...GONE);
  }

  /** the number of a guest, or -1 if there are too many */
  function seat(guest) {
    const known = slots.findIndex((slot) => slot.guest === guest);
    if (known >= 0) return known;
    const i = slots.findIndex((slot) => !slot.guest);
    if (i >= 0) Object.assign(slots[i], { guest, took: 0 });
    return i;
  }
  /** how far animal i is from a mouth that it could swim into, or Infinity */
  function farFrom(i, { guest: { mouth, forward }, reach }) {
    const dx = x[i] + base.x - mouth.x;
    const dy = y[i] + base.y - mouth.y;
    const dz = z[i] + base.z - mouth.z;
    const far = sqrt(dx * dx + dy * dy + dz * dz);
    return far < reach && dx * forward.x + dy * forward.y + dz * forward.z > AHEAD * far ? far : Infinity;
  }
  const isCloser = (i, far, { x: px, y: py, z: pz }) => far < hypot(x[i] + base.x - px, y[i] + base.y - py, z[i] + base.z - pz);
  /** From now on animal i is on its way into a mouth. Returns false if that shuts before */
  function drawIn(i, number, far, habit) {
    const { guest, reach, stays } = slots[number];
    const seconds = max(RUSHES[0], min(timeFor(habit, far / reach, 1), (RUSHES[1] * far) / max(1, guest.speed)));
    if (seconds > stays + SHUTS) return false;
    way.from[i] = of[i];
    way.into[i] = number;
    way.left[i] = way.span[i] = seconds;
    of[i] = GUEST;
    return true;
  }

  return {
    slots,
    /**
     * The mouth of a guest is open, or about to: so many animals that are close before it swim in, as they would into yours. Returns how many, with those that it has
     * got since the last time
     * @param {Guest} guest
     * @param {{ reach: number, most: number, stays: number, yours: import('three').Vector3 }} bite  stays: seconds until it shuts, yours: your mouth. What is
     *   closer to it is left for you
     * @param {import('../habits.js').Habit} habit
     */
    feed(guest, { reach, most, stays, yours }, habit) {
      const number = seat(guest);
      if (number < 0) return 0;
      const slot = Object.assign(slots[number], { idle: 0, reach, stays, room: most * GULP });
      close.length = 0;
      for (let i = 0; i < crowd.n; i++) {
        if (of[i] < 0) continue;
        const far = farFrom(i, slot);
        if (far < reach && isCloser(i, far, yours)) close.push({ i, far });
      }
      close.sort((a, b) => a.far - b.far);
      let count = slot.took;
      slot.took = 0;
      for (const { i, far } of close.slice(0, min(most, ceil(close.length * SHARE)))) if (drawIn(i, number, far, habit)) count++;
      return count;
    },
    /** Your open mouth draws animal i in. Does it swim into the one of a guest that is closer? You have its portion all the same */
    takes(i, { mouth }, habit) {
      if (habit.many <= FEW) return false;
      for (const [number, slot] of slots.entries()) {
        if (!slot.guest || slot.room <= 0 || slot.stays <= 0) continue;
        const far = farFrom(i, slot);
        if (far === Infinity || !isCloser(i, far, mouth) || !drawIn(i, number, far, habit)) continue;
        slot.room--;
        slot.took++;
        return true;
      }
      return false;
    },
    /** one step for all that are on their way */
    carry(dt) {
      let isBusy = false;
      for (const slot of slots) {
        slot.stays -= dt;
        if (slot.guest && (slot.idle += dt) > LEAVES) slot.guest = null;
        isBusy ||= !!slot.guest;
      }
      if (!isBusy) return;
      for (let i = 0; i < crowd.n; i++) {
        if (of[i] !== GUEST) continue;
        want[i] = 0;
        const whole = way.span[i];
        const before = way.left[i];
        const now = (way.left[i] = before - dt);
        if (!whole) {
          if (now <= 0) renew(i, way.from[i]);
          continue;
        }
        if (now <= 0) {
          vanish(i);
          continue;
        }
        const { mouth } = slots[way.into[i]].guest;
        const done = (left) => 1 - (1 - max(0, left) / whole) ** JERK;
        const share = done(now) / max(1e-4, done(before));
        const [px, py, pz] = [mouth.x - base.x, mouth.y - base.y, mouth.z - base.z];
        const nx = px + (x[i] - px) * share;
        const ny = py + (y[i] - py) * share;
        const nz = pz + (z[i] - pz) * share;
        mx[i] = (nx - x[i]) / dt;
        my[i] = (ny - y[i]) / dt;
        mz[i] = (nz - z[i]) / dt;
        [x[i], y[i], z[i]] = [nx, ny, nz];
        const v = 1 / (sqrt(mx[i] ** 2 + my[i] ** 2 + mz[i] ** 2) + 1e-5);
        hx[i] = mx[i] * v;
        hy[i] = my[i] * v;
        hz[i] = mz[i] * v;
        extra[i] = min(extra[i], 1 - SMALLER * max(0, 1 - (now / whole) * 4));
      }
    },
  };
}
