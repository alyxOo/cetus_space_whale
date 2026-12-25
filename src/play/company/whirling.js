// Mantas swim in a chain that closes into a ring, and the water in it begins to turn. What you have left of a swarm, or what got away, comes together again in the
// middle.
import { round } from '../../core/math.js';
import { chance } from '../../core/random.js';

const POOR = 0.75; // a swarm with more than this left has lost nothing worth it
const ROOM = 0.95; // radii of the swarm: so wide is their ring
const BEGINS = 0.06; // what is still there where you have eaten everything, compared with a full swarm
const CLAPS = [2.2, 4]; // seconds from one clap of their wings to the next

/** @param {import('./tools.js').Tools} tools @param {import('../../data/helps.js').Help} help */
export function createWhirling(tools, { within, portions, lasts }) {
  const { findSwarm, flash, tints, swarms, life, taken } = tools;
  /** a swarm of which something is missing, or the place where you have eaten one up */
  function use() {
    const swarm = findSwarm(within, ({ left, full, helped }) => left < full * POOR && helped.whirledFor <= 0, true);
    if (swarm) return { swarm, place: swarm.center };
    return tools.lastMeal && { swarm: null, place: tools.lastMeal.clone() };
  }
  return {
    use,
    begin(helper, { swarm, place }) {
      swarm ??= swarms.helped.bring(place, BEGINS);
      Object.assign(helper, { swarm, born: swarm?.born, sayIn: 0, isThere: false });
      if (!swarm) return;
      taken.add(swarm);
      life.sendOut(helper.group, { shape: 'vortex', place: swarm.center, wide: swarm.radius * ROOM });
      life.say(helper.group, 'call');
    },
    step(dt, helper) {
      const { swarm, born, group } = helper;
      if (!swarm || swarm.born !== born || !swarm.left || !group.task) return false;
      if (!helper.isThere && group.centre.distanceTo(swarm.center) < swarm.radius * 1.5) {
        helper.isThere = helper.isUsed = true;
        swarms.helped.whirl(swarm, round(swarm.full * portions), lasts);
        flash(swarm.center, swarm.radius * 2, tints.manta, { inward: true, seconds: 2.6 });
      }
      if (helper.isThere && (helper.sayIn -= dt) <= 0) {
        helper.sayIn = chance.span(...CLAPS);
        life.say(group, 'answer', { power: 0.3, strength: 0.4 });
        flash(swarm.center, swarm.radius, tints.manta, { inward: true, seconds: 1.8, power: 0.45 });
      }
      return true;
    },
    end({ group, swarm }) {
      taken.delete(swarm);
      life.callBack(group);
    },
  };
}
