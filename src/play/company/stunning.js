// Orcas strike your food with their tails: a blow goes through the swarm, and whatever swims in it hangs still for some seconds. Nothing flees from your mouth then,
// and it reaches farther.
import { clamp } from '../../core/math.js';

const WORTH = 0.25; // so much of a swarm has to be left
const EVERY = 2.6; // seconds from one blow to the next, as in SLAPS in life/groups/helping.js
const HOLDS = 3.6; // seconds for which they are stunned after each of them
const HEARD = 420; // units, from farther away it is only a dull knock

/** @param {import('./tools.js').Tools} tools @param {import('../../data/helps.js').Help} help */
export function createStunning(
  { findSwarm, isAtTable, flash, hearing, tints, swarms, life, effects, audio, taken },
  { within, reach, grab },
) {
  /** one of them hits the water */
  function strike({ swarm, group }) {
    const { center, radius } = swarm;
    const { distance, pan } = hearing(center);
    swarms.helped.stun(swarm, HOLDS);
    flash(center, radius, tints.orca, { power: 1.2, seconds: 0.8, width: 0.08 });
    flash(center, radius * 0.6, tints.orca, { power: 0.7, seconds: 1.1 });
    effects.bubbles(center, 16, { up: group.ceiling, size: 0.5, around: radius * 0.5 });
    audio.splash(0.55 * clamp(1 - distance / HEARD, 0.15, 1), false, pan);
  }
  return {
    use: () => findSwarm(within, ({ left, full, helped }) => left > full * WORTH && helped.stunnedFor <= 0),
    begin(helper, swarm) {
      Object.assign(helper, { swarm, born: swarm.born, strikeIn: 0, isThere: false });
      taken.add(swarm);
      life.sendOut(helper.group, { shape: 'strike', place: swarm.center, wide: swarm.radius * 0.7 });
      life.say(helper.group, 'call');
    },
    step(dt, helper, now) {
      const { swarm, born, group } = helper;
      if (swarm.born !== born || !swarm.left || !group.task) return false;
      if (!helper.isThere) {
        if (group.centre.distanceTo(swarm.center) > swarm.radius) return true;
        Object.assign(helper, { isThere: true, news: { food: swarm.food.kind } });
      }
      if ((helper.strikeIn -= dt) <= 0) {
        helper.strikeIn = EVERY;
        strike(helper);
      }
      if (isAtTable(swarm)) {
        Object.assign(now, { reach, grab });
        helper.isUsed = true;
      }
      return true;
    },
    end({ group, swarm }) {
      taken.delete(swarm);
      life.callBack(group);
    },
  };
}
