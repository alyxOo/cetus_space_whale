// Small life gathers around a whale shark. Now and then it swims ahead, hangs upright in the water, and right on your way a small swarm of your food comes together.
import { clamp, v3 } from '../../core/math.js';
import { texts } from '../../data/texts.js';

/** so far ahead on your way: as far as you get in that time, but so many units for a humpback at least. It takes some seconds to get there */
const AHEAD = { seconds: 7, least: 260 };
const LATE = 2.7; // seconds. Whoever is there sooner than that is too fast for a whale shark, and gone before anything has gathered
const FREE = 34; // units that have to be free below and above it for a humpback, or it looks for another place
const RING = 1.3; // radii of the swarm from its middle to the whale shark
const SHOWS = 6; // seconds for which the display points there

/** @param {import('./tools.js').Tools} tools @param {import('../../data/helps.js').Help} help */
export function createGathering({ world, flight, farFor, flash, show, tints, swarms, life, taken }, { within, portions }) {
  const spot = v3();
  const way = v3();
  /** a place on your way where there is water or air enough around, or null. Food never lives far out in the empty dark */
  function use() {
    const { animal, near, sea, speed, altitude, up } = flight;
    if (!swarms.list.some(({ left }) => left)) return null;
    const far = clamp(speed * AHEAD.seconds, farFor(AHEAD.least), within);
    if (far < speed * LATE) return null;
    spot.copy(animal.position).addScaledVector(animal.forward, far);
    if (!near || altitude > near.radius * 1.5) return spot;
    const room = farFor(FREE);
    if (world.clearance(spot, near) < room) {
      // the nose points to the ground, and nobody gets through there: along it then
      way.copy(animal.forward).projectOnPlane(up);
      if (way.lengthSq() < 0.05) way.copy(animal.up).projectOnPlane(up);
      spot.copy(animal.position).addScaledVector(way.normalize(), far);
      const low = world.clearance(spot, near);
      if (low < room) spot.addScaledVector(up, room - low);
    }
    if (sea && (world.sunk(spot, near) < room * 0.6 || world.headroom(spot, near) < room * 0.6)) return null;
    return spot;
  }
  return {
    use,
    begin(helper) {
      const place = spot.clone();
      Object.assign(helper, { place, swarm: null });
      const wide = 7 * flight.animal.spec.view ** 0.6 * RING;
      life.sendOut(helper.group, { shape: 'gather', place, wide });
      life.say(helper.group, 'call', { strength: 0.5 });
    },
    step(dt, helper) {
      const { group, place, swarm } = helper;
      if (!group.task) return false;
      if (swarm) return swarm.born === helper.born && swarm.left > 0;
      if (group.centre.distanceTo(place) > 12) return true;
      const fresh = swarms.helped.bring(place, portions);
      if (!fresh) return false;
      Object.assign(helper, { swarm: fresh, born: fresh.born, isUsed: true, news: { food: fresh.food.kind } });
      taken.add(fresh);
      show(() => texts.helped.more(texts.food[fresh.food.kind]), place, fresh.radius, SHOWS, fresh);
      flash(place, fresh.radius, tints.whaleshark, { inward: true, seconds: 2.4 });
      return true;
    },
    end({ group, swarm }) {
      taken.delete(swarm);
      life.callBack(group);
    },
  };
}
