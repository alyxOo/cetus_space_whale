// What others do to a swarm for you, see play/company/: dolphins drive it together, orcas stun it, a whirl of mantas brings back what was scattered, and small
// life gathers around a whale shark. All of it wears off by itself, so nobody has to clean up when they swim off.
import { ceil, damp, max, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { EATEN } from './portions.js';

const DRAWS = 1.3; // how quickly a swarm gets tighter or looser, as a rate per second
const SPINS = { most: 2.6, rate: 1.4 }; // how much faster it goes round in a whirl, and how quickly it gets there
const SCATTERED = [2.2, 4.6]; // radii of the swarm from which the portions come back that were lost
const SMALL = 0.6; // so wide is a swarm that has gathered around somebody, compared with a usual one

/** nobody has done anything to it. tight: how wide it is, compared with its usual size. The others are seconds that something still lasts, and spin: how much
 * faster it goes round right now */
export const untouched = () => ({ tight: 1, tightTo: 1, drawnFor: 0, stunnedFor: 0, whirledFor: 0, spins: 0 });

/**
 * goOut(swarm): nothing is left of it, become(swarm): it turns up again, see swarms.js
 * @param {import('./portions.js').Portions} portions
 */
export function createHelped(portions, { swarms, perSwarm, goOut, become }) {
  const { mood, still, pulled } = portions;
  const way = v3();
  const hang = ({ first, end }, isStill) => still.fill(isStill ? 1 : 0, first, end);

  return {
    /** Once a frame for every swarm that is there. Returns how many of dt seconds pass for it: none while it is stunned */
    wearOff(swarm, dt) {
      const { helped } = swarm;
      if (helped.stunnedFor > 0 && (helped.stunnedFor -= dt) <= 0) hang(swarm, false);
      helped.spins = damp(helped.spins, helped.whirledFor > 0 ? SPINS.most : 0, SPINS.rate, dt);
      helped.whirledFor = max(0, helped.whirledFor - dt);
      helped.drawnFor = max(0, helped.drawnFor - dt);
      const tight = damp(helped.tight, helped.drawnFor > 0 ? helped.tightTo : 1, DRAWS, dt);
      swarm.radius *= tight / helped.tight;
      helped.tight = tight;
      return helped.stunnedFor > 0 ? 0 : dt;
    },
    /** for so many seconds it is only so wide, 1 is as usual */
    draw(swarm, share, seconds) {
      Object.assign(swarm.helped, { tightTo: share, drawnFor: seconds });
    },
    /** for so many seconds nothing in it flees or swims on. They hang where they are */
    stun(swarm, seconds) {
      swarm.helped.stunnedFor = max(swarm.helped.stunnedFor, seconds);
      hang(swarm, true);
    },
    /** For so many seconds it goes round in a whirl, and of what was eaten or lost so many portions come back from all around. Returns how many */
    whirl(swarm, count, seconds) {
      swarm.helped.whirledFor = seconds;
      let back = 0;
      for (let i = swarm.first; i < swarm.end && back < count; i++) {
        if (mood[i] !== EATEN) continue;
        portions.renew(i);
        chance.ball(way).setLength(swarm.radius * chance.span(...SCATTERED));
        pulled.x[i] = way.x;
        pulled.y[i] = way.y * 0.4;
        pulled.z[i] = way.z;
        back++;
      }
      swarm.left += back;
      return back;
    },
    /**
     * A small swarm gathers at a place, with such a share of the portions of a full one and closer together. It is one that was eaten up, or the one that is farthest
     * from there. Returns it, or null if all of them are on their way into a mouth
     * @param {import('three').Vector3} spot @param {number} share
     */
    bring(spot, share) {
      const far = (swarm) => (swarm.left ? swarm.center.distanceTo(spot) : Infinity);
      const [swarm] = swarms.filter(({ busy }) => !busy).sort((a, b) => far(b) - far(a));
      if (!swarm) return null;
      goOut(swarm);
      become(swarm);
      swarm.center.copy(spot);
      swarm.radius *= SMALL;
      swarm.left = ceil(perSwarm * share);
      for (let i = swarm.first; i < swarm.end; i++) {
        if (i < swarm.first + swarm.left) portions.renew(i);
        else mood[i] = EATEN;
      }
      return swarm;
    },
  };
}
