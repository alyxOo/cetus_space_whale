// Mantas swim in a chain that closes into a ring, and the water in it begins to turn. What you have left of a swarm, or what got away, comes together again in the
// middle.
import { round } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { texts } from '../../data/texts.js';

const POOR = 0.75; // a swarm with more than this left has lost nothing worth it
const ROOM = 0.95; // radii of the swarm: so wide is their ring
const BEGINS = 0.06; // what is still there where you have eaten everything, compared with a full swarm
const CLAPS = [2.2, 4]; // seconds from one clap of their wings to the next
const SHOWS = 7; // seconds for which the display points there, for it mostly lies behind you

/** @param {import('./tools.js').Tools} tools @param {import('../../data/helps.js').Help} help */
export function createWhirling(tools, { within, portions, lasts }) {
  const { findSwarm, isLeaving, flash, show, tints, swarms, life, taken } = tools;
  /** a swarm of which something is missing, or the place where you have eaten one up */
  function use() {
    const { lastMeal } = tools;
    const swarm = findSwarm(within, ({ left, full, helped }) => left < full * POOR && helped.whirledFor <= 0, true);
    if (swarm) return { swarm, place: swarm.center };
    return lastMeal && !isLeaving(lastMeal) ? { swarm: null, place: lastMeal.clone() } : null;
  }
  const isGone = ({ swarm, born }) => swarm.born !== born || !swarm.left;
  /** this swarm it is from now on. Null if there is none @returns {boolean} */
  function goOnWith(helper, swarm) {
    taken.delete(helper.swarm);
    Object.assign(helper, { swarm, born: swarm?.born });
    if (!swarm) return false;
    taken.add(swarm);
    if (helper.group.task) helper.group.task.place = swarm.center;
    return true;
  }
  return {
    use,
    begin(helper, { swarm, place }) {
      Object.assign(helper, { swarm: null, place: place.clone(), sayIn: 0, isThere: false });
      if (!goOnWith(helper, swarm ?? swarms.helped.bring(place, BEGINS))) return;
      life.sendOut(helper.group, { shape: 'vortex', place: helper.swarm.center, wide: helper.swarm.radius * ROOM });
      life.say(helper.group, 'call');
    },
    step(dt, helper) {
      const { group } = helper;
      if (!helper.swarm || !group.task) return false;
      if (isGone(helper) && (helper.isThere || !goOnWith(helper, swarms.helped.bring(helper.place, BEGINS)))) return false;
      const { swarm } = helper;
      helper.place.copy(swarm.center);
      if (!helper.isThere && group.centre.distanceTo(swarm.center) < swarm.radius * 1.5) {
        Object.assign(helper, { isThere: true, isUsed: true, news: { food: swarm.food.kind } });
        swarms.helped.whirl(swarm, round(swarm.full * portions), lasts);
        show(() => texts.helped.more(texts.food[swarm.food.kind]), swarm.center, swarm.radius, SHOWS, swarm);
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
