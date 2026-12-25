// The schools of small fish around you: three of each kind. They live near worlds, in seas, near clouds and landmarks and always turn up where you are.
// How they swim stands in school.js, where they live in shoals/places.js, what they look like in shoals/looks.js and shoals/picture.js.
import * as THREE from 'three';
import { clamp, max, smoothstep } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { byTier } from '../render/stage.js';
import { createSides } from '../world/sides.js';
import { advance, createSchool, drift, HABITS, STEP } from './school.js';
import { LOOKS } from './shoals/looks.js';
import { createPicture, createShapes } from './shoals/picture.js';
import { keepInSea, moveCloser, turnAlong, wander } from './shoals/places.js';

export { gatheringPlace } from './gathering.js'; // jellyfish.js looks for it here
export const SHOAL_KINDS = Object.keys(LOOKS);

const PER_KIND = 3; // schools of one kind at the same time
const HUNTING = 420; // units: from so far away hunters can call a school together
const NOBODY = [];

/** @typedef {ReturnType<typeof createShoals>['list'][number]} Shoal */
/** places: the landmarks that small life gathers around */
export function createShoals(world, parent, { places = [] } = {}) {
  const random = createRandom(4711);
  const most = byTier(800, 2000, 3600); // fish in a school of sardines
  const group = new THREE.Group();
  parent.add(group);
  const shoals = [];
  const sides = createSides(world);
  const around = { world, landmarks: places, sides };
  for (const [kind, look] of Object.entries(LOOKS)) {
    const habit = HABITS[kind];
    const shapes = createShapes(look);
    for (let n = 0; n < PER_KIND; n++) {
      const school = createSchool(kind, { count: max(12, (most * habit.count) | 0), random });
      school.centre.set(0, -1e6, 0);
      // seen: from so far away one can see it
      shoals.push(
        Object.assign(school, {
          ...{ n, isInSea: false, seen: clamp(habit.size * 1250, 360, 900) },
          picture: createPicture(school, look, shapes, group),
        }),
      );
    }
  }

  /** the fish of one school live on, and are drawn if they can be seen */
  function live(shoal, dt, eye, bodies) {
    const { picture } = shoal;
    const far = shoal.centre.distanceTo(eye);
    const seen = shoal.shown > 0 && far < shoal.seen;
    picture.show(seen);
    if (!seen) return drift(shoal, dt);
    const edge = far - shoal.radius * 1.6;
    // from afar nobody sees whether a fish finds its way thirty or ten times a second
    const step = edge < 60 ? STEP : edge < 170 ? STEP * 1.5 : STEP * 3;
    if (advance(shoal, dt, { step, bodies: edge < 260 ? bodies : NOBODY })) picture.send(eye);
    picture.glide(shoal.shown * (1 - smoothstep(shoal.seen * 0.8, shoal.seen, far)));
  }
  /** a stream that has reached its goal needs a new one at once */
  const hasArrived = ({ ballGoal, spec, goal, centre }) => ballGoal < 0.5 && spec.shape === 'stream' && goal.distanceTo(centre) < 12;

  let turn = 0;
  return {
    list: shoals,
    /** calls a school of prey to a place, for hunters that circle it, for some seconds. Returns it, or null if none is close */
    gather(position, seconds) {
      let best = null;
      let least = HUNTING;
      for (const s of shoals) {
        if (s.kind !== 'sardine' || !s.place) continue;
        const d = s.centre.distanceTo(position);
        if (d < least) [best, least] = [s, d];
      }
      if (!best) return null;
      best.goal.copy(position);
      best.change = seconds;
      best.ballGoal = 1;
      best.prey = true;
      return best;
    },
    /** bodies: animals the fish give way to, the largest and closest first */
    update(dt, eye, bodies) {
      // one look around per frame is enough: schools that are out of sight move on to where you are
      sides.watch(dt, eye);
      moveCloser(shoals[turn++ % shoals.length], eye, around);
      for (const shoal of shoals) {
        shoal.shown = clamp(shoal.shown + (shoal.place ? 1 : -1) * dt);
        turnAlong(shoal, dt);
        keepInSea(shoal, dt);
        if (shoal.place && ((shoal.change -= dt) < 0 || hasArrived(shoal))) {
          shoal.prey = false;
          wander(shoal, world);
        }
        live(shoal, dt, eye, bodies);
      }
    },
    dispose() {
      parent.remove(group);
      for (const { picture } of shoals) picture.dispose();
    },
  };
}
