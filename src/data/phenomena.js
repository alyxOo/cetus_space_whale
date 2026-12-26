// The landmarks between the worlds, plain data. Each voyage has a file in phenomena/, what builds and draws them stands in world/phenomena/.
import { CETUS_LANDMARKS } from './phenomena/cetus.js';
import { GREAT_SUN } from './phenomena/kinds.js';
import { SOLAR_LANDMARKS } from './phenomena/solar.js';

export { COMPANIONS, VISITORS } from './phenomena/endless.js';
export const PHENOMENA = { cetus: CETUS_LANDMARKS, solar: SOLAR_LANDMARKS };

/** The sliced sun behind an outrun sky is a place as well. In the solar system the Sun is a world like all others @returns {any[]} */
export function greatSunOf({ seed, sun }) {
  if (sun?.style !== 'sliced') return [];
  const { position, radius } = sun;
  return [{ ...GREAT_SUN, id: seed ? `${GREAT_SUN.id}-${seed}` : GREAT_SUN.id, position, radius, scale: 1 }];
}

/** @typedef {import('three').Vector3} Vector3 */

/**
 * Sizes are those of the map until grownLandmark() in map.js makes them large.
 *
 * @typedef {object} Landmark
 * @property {string} [id] a visitor of an endless sky gets its own from the number of the sky
 * @property {string} kind the maker in world/phenomena/ that builds it
 * @property {string} name
 * @property {number} radius how close you must come to have been there
 * @property {string} todo what there is to do, one line for the screen
 * @property {string[]} facts short and true. Invented places say so
 * @property {number} [scale] how many times as large as on the map it is, and as fast. If nothing is said, LANDMARK in scale.js. What belongs to a planet
 *   grows like the planets, what lies along an orbit or between two worlds like the ways between them
 *
 * where it is. If nothing is said, it travels
 * @property {Vector3} [position]
 * @property {Vector3} [exit] the other end of a wormhole
 * @property {number[][]} [path] the loop of a comet, in units of the world
 * @property {number} [start] where on that loop it begins, 0 to 1
 * @property {number[]} [turn] how a galaxy lies, in radians round x, y and z
 * @property {string} [near] id of the planet that it belongs to
 * @property {string} [moon] id of the moon that feeds it
 * @property {string} [gas] the kind of a nebula, see nebulae.js, which has more to say about it
 * @property {number} [pole] of that planet, 1: north, -1: south
 * @property {string} [from] ids of the two worlds between which it lies
 * @property {string} [to]
 *
 * around the Sun, all three on the map
 * @property {number} [distance] from the Sun to its middle
 * @property {number} [wide] from there to its edges
 * @property {number} [reach] how far from the Sun it is felt
 */
