// There is not room for everybody to be seen as animals. When it gets crowded, portions that are far away or behind you give up their place to those right
// before you, and only as many as are needed. Nobody vanishes: they shrink until only their light is left, the same way as they once grew out of it.
import { v3 } from '../../core/math.js';
import { FREE } from './portions.js';

const CLOSER = { times: 1.15, more: 8 }; // so much closer somebody has to be, or two of them would take turns for ever
const UNSEEN = 2; // what lies behind you counts as so many times as far away

/** @typedef {ReturnType<typeof import('./singles.js').createSingles>} Singles */

/** @param {import('./portions.js').Portions} portions */
export function createRoom(portions) {
  const { count, base, at, mood, dressed } = portions;
  /** the portions that would like to be seen as animals. Every kind has room of its own @type {Map<Singles, number[]>} */
  const wishes = new Map();
  const far = new Float32Array(count);
  const view = v3();
  const a = v3();

  /** the numbers of portions, the closest one first, for whoever looks from the eye along `view` */
  function sortByDistance(list, eye) {
    for (const i of list) {
      far[i] = portions.distanceTo(i, eye);
      a.set(at.x[i], at.y[i], at.z[i]).add(base).sub(eye);
      if (a.dot(view) < 0) far[i] *= UNSEEN;
    }
    return list.sort((i, j) => far[i] - far[j]);
  }
  /** those who find no room now, the closest one first, get the places of those who are much farther away */
  function askOthers(singles, needy, eye) {
    const freed = singles.shrinking.size; // so many are on their way out already
    if (needy.length <= freed) return;
    const givers = [];
    for (let i = 0; i < count; i++) if (dressed[i] === singles.mark && mood[i] === FREE && !singles.shrinking.has(i)) givers.push(i);
    sortByDistance(givers, eye);
    for (const i of needy.slice(freed)) {
      const giver = givers.pop();
      if (giver === undefined || far[giver] < far[i] * CLOSER.times + CLOSER.more) return;
      singles.shrinking.add(giver);
    }
  }

  return {
    /** portion i is close enough to be seen as animals */
    wish(singles, i) {
      if (!wishes.has(singles)) wishes.set(singles, []);
      wishes.get(singles).push(i);
    },
    /** Once a frame. The eye always looks at the hunter, wherever it stands. hunter: null if nobody is there */
    share(eye, hunter) {
      if (hunter) view.subVectors(hunter.mouth, eye);
      for (const [singles, list] of wishes) {
        if (!list.length) continue;
        sortByDistance(list, eye);
        // the first one that finds no room. A hunter may have got hold of some of them already
        const first = list.findIndex((i) => !dressed[i] && !singles.dress(i));
        if (first >= 0) askOthers(singles, list.slice(first), eye);
        list.length = 0;
      }
    },
  };
}
