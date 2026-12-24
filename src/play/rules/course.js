// Where to go: what you have marked with the mouse or in the logbook, or else the closest world of the story that is still to do.
import { isDone } from '../story.js';

const KEEPS = 0.8; // the world it points to already counts as this much closer, so that the sign does not jump to and fro
const THERE = 40; // units from the edge of a mark: close enough. Worlds and landmarks count when you arrive, see arrivals.js
const LEAST = 12; // portions. A swarm with less than this is eaten up

/** @typedef {ReturnType<typeof createCourse>} Course */

export function createCourse({ flight, progress }) {
  /** @type {import('../pointing.js').Goal | null} */
  let marked = null;
  let next = null; // from the story

  function isOver({ kind, thing, position, radius }) {
    if (kind === 'world' || kind === 'sight') return false;
    return thing.gone || thing.left < LEAST || position.distanceTo(flight.animal.position) < radius + THERE;
  }
  const course = {
    /** what you have marked and not reached yet, or null */
    get marked() {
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
      if (place === marked?.thing) marked = null;
    },
  };
  return course;
}
