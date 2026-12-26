// Where to go: what you have marked with the mouse or in the logbook, or else the closest world of the story that is still to do.
import { v3 } from '../../core/math.js';
import { isCloseBy, signOf } from '../pointing/depths.js';
import { isHollow } from '../pointing/finder.js';
import { logbook, state } from '../state.js';
import { isDone } from '../story.js';

const KEEPS = 0.8; // the world it points to already counts as this much closer, so that the sign does not jump to and fro
const THERE = 40; // units from the edge of a mark: close enough
const LEAST = 12; // portions. A swarm with less than this is eaten up
// Worlds and landmarks count when you arrive, see arrivals.js. Whoever was there already and comes back has to be this close, in radii from the middle
const BACK = { world: 1.8, sight: 0.4 };
const GROUND = { share: 0.03, more: 100 }; // a place on the ground: so many radii of its world and units away from it
const INSIDE = { cloud: 0.15, sun: 0.06 }; // and one in a cloud of gas or in the great sun: so many radii of that

/** Not the whole of it is meant but one place on it or in it, and until you are there the sign stays. Nobody gets down to a star
 * @param {import('../pointing.js').Goal} goal */
const isPlace = ({ kind, thing, pin }) => !!pin && (kind === 'world' ? thing.kind !== 'star' : kind === 'sight' && isHollow(thing));

/** @typedef {ReturnType<typeof createCourse>} Course */

export function createCourse({ flight, progress, pointing, phenomena }) {
  const sign = v3();
  const greatSun = phenomena.list.find(({ kind }) => kind === 'greatSun');
  /** after the finale something still rings in there, see sunlight.js */
  const isLeft = () => state.finished && greatSun && !(greatSun.id in logbook.phenomena);
  /** @type {import('../pointing.js').Goal | null} */
  let marked = null;
  let next = null; // from the story

  /** @param {import('../pointing.js').Goal} goal */
  function isOver(goal) {
    const { kind, thing, position, radius, close, born } = goal;
    const far = position.distanceTo(flight.animal.position);
    if (close) return far < thing.radius * GROUND.share + GROUND.more;
    const there = radius * (thing.gas ? INSIDE.cloud : INSIDE.sun);
    if (isPlace(goal)) return kind === 'sight' && signOf(goal, sign).distanceTo(flight.animal.position) < there;
    if (kind in BACK) return far < radius * BACK[kind];
    // a swarm that was eaten up or left behind turns up again somewhere else
    if (kind === 'food' && (thing.left < LEAST || thing.born !== born)) return true;
    return thing.gone || far < radius + THERE;
  }
  const course = {
    /** what you have marked and not reached yet, or null */
    get marked() {
      if (marked) pointing.follow(marked);
      if (marked && isOver(marked)) marked = null;
      return marked;
    },
    /** the place to go to now, or null when there is nothing left to do */
    find() {
      if (course.marked) return marked;
      let best = null;
      let least = Infinity;
      for (const body of progress.story) {
        if (isDone(body)) continue;
        const far = body.position.distanceTo(flight.animal.position) * (body === next ? KEEPS : 1);
        if (far < least) [best, least] = [body, far];
      }
      if (!best && isLeft()) best = greatSun;
      return (next = best);
    },
    /** the world of the story that comes next, or what you have marked if nobody has asked for that yet */
    get target() {
      return next ?? course.find();
    },
    /** goal: see pointing.js, or null to take the mark away */
    mark(goal) {
      marked = goal;
    },
    /** you have come to a place */
    reach(place) {
      if (place === marked?.thing && !isPlace(marked)) marked = null;
    },
    /** You are somewhere else all of a sudden. What was marked because it was close by lies far behind, and another world may be the closest one */
    jump() {
      if (marked && isCloseBy(marked)) marked = null;
      next = null;
    },
  };
  return course;
}
