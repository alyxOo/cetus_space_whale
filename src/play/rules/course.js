// Where to go: the place you have picked in the logbook, or else the closest world of the story that is still to do.
import { isDone } from '../story.js';

const KEEPS = 0.8; // the world it points to already counts as this much closer, so that the sign does not jump to and fro

/** @typedef {ReturnType<typeof createCourse>} Course */

export function createCourse({ flight, progress }) {
  let picked = null; // from the logbook
  let next = null; // from the story

  const course = {
    /** the place to go to now, or null when there is nothing left to do */
    find() {
      if (picked) return picked;
      let best = null;
      let least = Infinity;
      for (const body of progress.story) {
        if (isDone(body)) continue;
        const far = body.position.distanceTo(flight.animal.position) * (body === next ? KEEPS : 1);
        if (far < least) [best, least] = [body, far];
      }
      return (next = best);
    },
    /** the world of the story that comes next, or what you have picked if nobody has asked for that yet */
    get target() {
      return next ?? course.find();
    },
    pick(place) {
      picked = place;
    },
    /** you have come to a place */
    reach(place) {
      if (place === picked) picked = null;
    },
  };
  return course;
}
