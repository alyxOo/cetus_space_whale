// What the autopilot is up to: the world, the landmark or the animal it has picked, whether it is there yet, and what it remembers about the visit.
import { chance } from '../../core/random.js';
import { isWorld } from '../story.js';

const STAY = { place: [16, 30], animal: [12, 22], woken: [12, 18] }; // seconds, at least and at most
const ADMIRE = 7; // seconds of a look from above at a world that has just woken up
// when it has arrived. A world: within so many radii of its middle and so close to the ground. A landmark: so many radii and units from its middle
const ARRIVED = { far: 1.9, high: 0.6, sight: 1.2, more: 60 };
const LOST = 0.95; // radii above the ground. From there a world no longer hears it well, something has carried it off

/**
 * @typedef {object} Goal
 * @property {'world' | 'sight' | 'animal'} kind
 * @property {any} thing  the world, the landmark or the animal itself
 * @property {number} stay  seconds it wants to be there
 * @property {number} age  seconds since it was picked, without those in which it was on its first way there and got closer
 * @property {boolean} [isWish]  a place: somebody has sent it there
 * @property {number} [closest]  a place: how close it has come on the way
 * @property {number} [stuck]  a place: seconds in which it came no closer
 * @property {boolean} [wasThere]  a place: it has arrived, though something may have carried it off since then
 * @property {import('three').Vector3} [spot]  a world: from its middle to where it comes down
 * @property {number} [look]  a world: seconds that it looks at it from above first
 * @property {number} [hungry]  a world: seconds without any food in reach
 * @property {{ left: number, at: number }} [plays]  a world: how many games are left, and when the next one may begin
 * @property {import('three').Vector3} [from]  a landmark: where that was when it arrived
 * @property {boolean} [passed]  a landmark: it has been in the middle
 * @property {number} [song]  a landmark: seconds that it still sings
 * @property {object} [group]  an animal: the group it belongs to, if anybody knows
 * @property {number} [calls]  an animal: how often it has called it
 * @property {boolean} [wasNew]  an animal: its kind did not trust it a moment ago
 */

/** @typedef {ReturnType<typeof createErrand>} Errand */

export function createErrand({ world, gates, flight, plans, meals }) {
  const errand = {
    /** @type {Goal | null} */
    goal: null,
    isThere: false, // or still on the way
    clock: 0, // seconds since it set out or arrived
    road: [], // the gates on the way, the next one first
    isWaking: false, // it is in the middle of the song for a sleeping world
    tick(dt) {
      errand.clock += dt;
      if (errand.goal) errand.goal.age += dt;
    },
    /** sets out for a world or a landmark. isWish: because somebody has sent it there */
    goTo(place, isWish = false) {
      const kind = isWorld(place) ? 'world' : 'sight';
      begin({ kind, thing: place, isWish, stay: chance.span(...STAY.place), age: 0, look: 0, closest: Infinity, stuck: 0 }, false);
      meals.swarm = null;
      errand.isWaking = false;
      plans.note(place);
      errand.road = flight.near && isWorld(place) ? [...gates.road(flight.near, place)] : [];
    },
    /** whatever comes next. onward: 0..1, how much it wants to go on in the direction it is swimming */
    goOn(onward = 0) {
      errand.goTo(plans.next(onward));
    },
    /** joins an animal, which is where it is already */
    join(body, group) {
      begin({ kind: 'animal', thing: body, group, stay: chance.span(...STAY.animal), age: 0, calls: 0 }, true);
    },
    /** a world woke up: up for a wide look at it */
    admire(body) {
      begin({ kind: 'world', thing: body, stay: chance.span(...STAY.woken), age: 0, look: ADMIRE }, true);
      errand.isWaking = false;
    },
    /** has it arrived, or has something carried it off again? */
    check() {
      const { kind, thing } = errand.goal;
      const p = flight.animal.position;
      if (kind === 'animal') return;
      if (!errand.isThere) {
        const far = p.distanceTo(thing.position);
        const isClose =
          kind === 'world'
            ? far < thing.radius * ARRIVED.far && world.altitude(p, thing) < thing.radius * ARRIVED.high
            : far < thing.radius * ARRIVED.sight + ARRIVED.more;
        if (!isClose) return;
        errand.isThere = true;
        errand.goal.wasThere = true;
        errand.clock = 0;
      } else if (kind === 'world' && world.altitude(p, thing) > thing.radius * LOST) {
        errand.isThere = false;
        errand.goal.closest = Infinity;
      }
    },
  };
  /** @param {Goal} goal @param {boolean} isThere */
  function begin(goal, isThere) {
    errand.goal = goal;
    errand.isThere = isThere;
    errand.clock = 0;
  }
  return errand;
}
