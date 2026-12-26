// Dolphins drive your food together: they leave you, swim round a swarm in a ring, and it shrinks into a ball, out of which every bite brings more.
import { UP } from '../../core/math.js';
import { chance } from '../../core/random.js';

const ROOM = 0.35; // radii of the ball between it and their ring
const WORTH = 0.35; // so much of a swarm has to be left
const WHISTLES = [1.6, 3.4]; // seconds from one whistle to the next while they are at it

/** @param {import('./tools.js').Tools} tools @param {import('../../data/helps.js').Help} help */
export function createHerding(
  { findSwarm, isTooLate, isAtTable, flash, tints, swarms, life, effects, taken },
  { within, tight, bite, grab, lasts },
) {
  return {
    use: () => findSwarm(within, (swarm) => swarm.left > swarm.full * WORTH && swarm.helped.drawnFor <= 0 && !isTooLate(swarm)),
    begin(helper, swarm) {
      const wide = swarm.radius * tight * (1 + ROOM);
      Object.assign(helper, { swarm, born: swarm.born, sayIn: 0, isThere: false });
      taken.add(swarm);
      life.sendOut(helper.group, { shape: 'roundup', place: swarm.center, wide });
      life.say(helper.group, 'call');
    },
    step(dt, helper, now) {
      const { swarm, born, group } = helper;
      if (swarm.born !== born || !swarm.left || !group.task) return false;
      if (!helper.isThere && group.centre.distanceTo(swarm.center) < swarm.radius * 1.5) {
        Object.assign(helper, { isThere: true, news: { food: swarm.food.kind } });
        swarms.helped.draw(swarm, tight, lasts);
        flash(swarm.center, swarm.radius, tints.dolphin, { inward: true, seconds: 1.8 });
      }
      if (!helper.isThere) return true;
      if (isAtTable(swarm)) {
        Object.assign(now, { bite, grab });
        helper.isUsed = true;
      }
      if ((helper.sayIn -= dt) > 0) return true;
      helper.sayIn = chance.span(...WHISTLES);
      const { body } = life.say(group, chance() < 0.5 ? 'call' : 'click', { power: 0.35, strength: 0.45 });
      if (!body.ghost) effects.bubbles(body.blowholes[0], 5, { up: group.ceiling ?? UP, size: 0.3, around: 0.4 });
      return true;
    },
    end({ group, swarm }) {
      taken.delete(swarm);
      life.callBack(group);
    },
  };
}
