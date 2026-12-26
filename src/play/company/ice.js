// Narwhals live where hardly any water is open. They swim ahead to the next hole in the ice, or to a place where it is thin, and where they are it breaks at half
// the force.
import { v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { texts } from '../../data/texts.js';

const CLOSE = 0.3; // radii above the ice, higher up they have nothing to do there
const THIN = { ahead: 150, wide: 1.6, shines: 1.6 }; // units ahead of a humpback, its radius in lengths of yours, and seconds from one shine to the next
const SHOWS = 4; // seconds for which the display goes on pointing there

/** @param {import('./tools.js').Tools} tools @param {import('../../data/helps.js').Help} help */
export function createIceHelp({ world, flight, life, farFor, flash, signs, show, tints }, { within, force }) {
  const out = v3();
  const isAtIce = () => {
    const { near, altitude, sea } = flight;
    return near?.ice && near.wake >= 1 && (!!sea || altitude < near.radius * CLOSE);
  };
  /** the way from the middle of the world to the closest hole that you fit through, or null */
  function nextHole() {
    const { near, animal } = flight;
    let best = null;
    let least = farFor(within);
    for (const hole of near.ice.holes) {
      if (hole.wide <= animal.girth * 2.4) continue;
      near.own
        .outward(out.copy(hole.at))
        .setLength(near.radius + hole.level)
        .add(near.position);
      const far = out.distanceTo(animal.position);
      if (far < least) [best, least] = [{ hole, place: out.clone(), wide: hole.wide }, far];
    }
    return best;
  }
  /** a place on your way where it is thin */
  function thinPlace() {
    const { near, animal, sea } = flight;
    out.copy(animal.position).addScaledVector(animal.forward, farFor(THIN.ahead)).sub(near.position);
    out.setLength(near.radius).add(near.position);
    const height = sea ? near.roof : near.ground(out);
    out
      .sub(near.position)
      .setLength(near.radius + height)
      .add(near.position);
    return { hole: null, place: out.clone(), wide: THIN.wide * animal.length };
  }
  return {
    isPossible: () => world.bodies.some(({ ice }) => ice),
    use: () => (isAtIce() ? (nextHole() ?? thinPlace()) : null),
    begin(helper, { hole, place, wide }) {
      Object.assign(helper, { place, hole, wide, shineIn: 0.8, sayIn: 2, sign: null, news: { isHole: !!hole, isBelow: !!flight.sea } });
      life.sendOut(helper.group, { shape: 'watch', place, wide });
      life.say(helper.group, 'click');
    },
    step(dt, helper, now) {
      const { group, hole, place, wide } = helper;
      if (!isAtIce() || !group.task) return false;
      now.force = force;
      if (hole) {
        // the world turns, and the hole with it
        const { near } = flight;
        near.own
          .outward(place.copy(hole.at))
          .setLength(near.radius + hole.level)
          .add(near.position);
        if (hole.wide <= 0) return false;
      }
      if (!signs.includes(helper.sign)) {
        show(() => texts.helped.ice(!!hole), place, wide, SHOWS);
        helper.sign = signs.at(-1);
      }
      if (flight.touch.stuff === 'ice' && flight.touch.strength > 0.1) helper.isUsed = true;
      if ((helper.shineIn -= dt) <= 0) {
        helper.shineIn = THIN.shines;
        flash(place, wide, tints.narwhal, { power: 1.3, seconds: 1.5 });
      }
      if ((helper.sayIn -= dt) > 0) return true;
      helper.sayIn = chance.span(3, 6);
      life.say(group, chance() < 0.5 ? 'click' : 'call', { power: 0.3, strength: 0.4 });
      return true;
    },
    /** also while they swim beside you it breaks more easily */
    always(now) {
      if (isAtIce()) now.force = force;
    },
    end({ group }) {
      life.callBack(group);
    },
  };
}
