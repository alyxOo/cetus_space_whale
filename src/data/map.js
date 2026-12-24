// From the map to the space you swim through. The tables in this folder count in the units of a small map, see scale.js. These functions put everything
// into its place, make it as large as it should be, and fill in what an entry leaves out.
import { linear, v3 } from '../core/math.js';
import { GROWTH, LANDMARK, SPREAD } from './scale.js';

/** @typedef {import('three').Vector3} Vector3 */

/** a place on the map */
export const spot = (x, y, z) => v3(x, y, z).multiplyScalar(SPREAD);
/** a place beside a world, for its moons and for whoever comes to see it */
export const beside = (world, x, y, z) => v3(x, y, z).multiplyScalar(GROWTH).add(world);
/** a place on the way from a to b. share: 0 is a, 1 is b. aside: how far it lies off the straight line, on the map */
export const between = (a, b, share, [x, y, z]) =>
  v3()
    .lerpVectors(a, b, share)
    .add(spot(x, y, z));

const COLOURS = 6; // so many can a recipe in world/surfaces.js ask for
/** colours that are left out are black */
const sixColours = (look) => ({ ...look, ink: Array.from({ length: COLOURS }, (_, i) => look.ink[i] ?? '#000000') });
/**
 * a world in its real size
 * @param {import('./voyages.js').World} world
 * @returns {import('./voyages.js').World}
 */
export function grownWorld(world) {
  const grown = { ...world, radius: world.radius * GROWTH };
  if (world.kind === 'star') return grown;
  if (world.fallback) grown.fallback = sixColours(world.fallback);
  return { air: null, ...sixColours(grown) };
}

/**
 * a cloud of gas in its real size
 * @param {Vector3} position
 * @param {number} radius
 * @param {number[]} stretch how much longer it is along x, y and z
 * @param {string[]} colours in the light and in the shade
 * @param {number} [kind] 0: full of gas, 1: a hollow shell
 * @returns {import('./voyages.js').Cloud}
 */
export const cloud = (position, radius, stretch, [light, shade], kind = 0) => ({
  position,
  radius: radius * GROWTH,
  stretch: v3(1 / stretch[0], 1 / stretch[1], 1 / stretch[2]),
  light: linear(light),
  shade: linear(shade),
  kind,
});

/**
 * a landmark in its real size
 * @param {import('./phenomena.js').Landmark} landmark
 * @returns {import('./phenomena.js').Landmark}
 */
export const grownLandmark = ({ scale = LANDMARK, ...landmark }) => ({ ...landmark, scale, radius: landmark.radius * scale });
