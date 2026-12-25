// On which side of the surface of a sea the eye is, above it or in there. What is on the other side cannot be seen, so food and fish from there may turn up here,
// and there is something to find for whoever dives in. The same for the clouds of a giant and for a sea under ice.
import { min } from '../core/math.js';

const STAYS = 2.4; // seconds until it counts. Whoever leaps out of the water for a moment finds everything as it was
const HAZY = 26; // units. So deep in the clouds of a giant nothing above them is seen any more
const FEW = 34; // units of free water, less than that is no place to live

/** world: see world.js */
export function createSides(world) {
  let since = Infinity;
  let isDown = false;
  /** @param {import('three').Vector3} p @param {any} body */
  const isIn = (p, body) => !!body && !!world.sunk && world.sunk(p, body) > (body.stuff === 'gas' ? HAZY : 0);

  return {
    /** the eye is in there right now */
    get isDown() {
      return isDown;
    },
    /** once in every frame @param {number} dt @param {import('three').Vector3} eye */
    watch(dt, eye) {
      const was = isDown;
      isDown = isIn(eye, world.nearest?.(eye));
      since = was === isDown ? since + dt : 0;
    },
    /** is this place on the other side, and has the eye been on this one for a while? */
    isHidden: (p) => since > STAYS && !!world.sunk && isIn(p, world.nearest(p)) !== isDown,
  };
}

/**
 * How high something may live below or above a place of a world, in its sea, in its clouds or below its ice, in units above the radius of the world. margin: units
 * that stay free over the floor and below the surface. Null on land and where nobody gets in. least: units of free water, with less there is none
 * @param {any} body @param {import('three').Vector3} p @param {number} margin @param {number} [least]
 * @returns {[number, number] | null} the lowest and the highest
 */
export function waterAt(body, p, margin, least = FEW) {
  if (!body?.deep || !(body.wake >= 1)) return null;
  const low = body.stuff === 'gas' ? -0.6 * body.deep : body.floor(p);
  const high = body.ice ? min(body.ceiling(p), body.roof) : body.level;
  const free = high - low;
  if (free < least) return null;
  const keeps = min(margin, free * 0.4);
  return [low + keeps, high - keeps];
}
