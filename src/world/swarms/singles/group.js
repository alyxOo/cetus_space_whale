// Some of the single animals: a crowd, and the portion that each of them belongs to. There are three such groups, see singles.js, and the animals change
// over from one to the other.
import { createCrowd, moveOver } from '../../../core/crowd.js';

export const NOBODY = -1; // the portion of an animal that got away
export const GUEST = -2; // and of one that swims into the mouth of somebody else, see guests.js
// what an animal has to find out anew among others: how it turns, what its neighbours want of it, and its fright
const NEWS = ['tx', 'ty', 'tz', 'sx', 'sy', 'sz', 'fx', 'fy', 'fz', 'fear'];

/**
 * Room for `most` animals. own: more columns that only this group needs
 * @param {number} most
 * @param {Record<string, Float32Array>} [own]
 */
export function createGroup(most, own = {}) {
  const crowd = createCrowd(most);
  crowd.n = 0;
  const of = new Int32Array(most); // the portion that each belongs to
  const columns = Object.values(own);
  return {
    crowd,
    of,
    /** animal i is gone, and the last one takes its number */
    leave(i) {
      const last = --crowd.n;
      if (i === last) return;
      moveOver(crowd, last, crowd, i);
      of[i] = of[last];
      for (const column of columns) column[i] = column[last];
    },
    /** Animal i of another group comes over. Returns its new number, or -1 if there is no room. Then it is gone */
    join(from, i) {
      const j = crowd.n < most ? crowd.n++ : -1;
      if (j >= 0) {
        moveOver(from.crowd, i, crowd, j);
        of[j] = from.of[i];
        for (const name of NEWS) crowd[name][j] = 0;
      }
      from.leave(i);
      return j;
    },
  };
}
