// What one can dive into on a world: an open sea, the clouds of a giant or a sea under a shell of ice. How deep it is, what it is like in there, and how its
// surface is seen from below.
import { createMedium } from './medium.js';
import { createUnderside } from './underside.js';

// under a shell of ice, as shares of the depth: how far below the radius the water stands, and the underside of the ice
const WATERLINE = 0.03;
const UNDERSIDE = 0.2;
const BOTTOMLESS = -2; // times their depth. So far below there would be a floor in the clouds of a giant, but they carry everybody up long before

/**
 * spec: the description of the world, radius: in units
 * @param {any} spec
 * @param {import('../surfaces.js').Recipe} recipe that of its ground
 * @param {number} radius
 */
export function createSea(spec, recipe, radius) {
  const { deep: share = recipe.deep ?? 0, shell = recipe.shell ?? false } = spec;
  const deep = share * radius;
  const medium = deep && !recipe.gas ? createMedium(spec, deep) : null;
  let underside = null;
  return {
    /** as a share of the radius */
    share,
    shell,
    uniforms: medium?.uniforms,
    /** what everybody may know, see record.js */
    facts: { deep, medium, level: shell ? -WATERLINE * deep : 0, roof: shell ? -UNDERSIDE * deep : 0 },
    /** how high the floor is, from a reading of the solid ground. In clouds there is none */
    floorFrom: (solid) => (recipe.gas ? () => BOTTOMLESS * deep : solid),
    /** the surface from below. look: { uniforms, defines, geometry, parent } of the ground */
    draw(look) {
      if (medium) underside = createUnderside(look);
    },
    /** geometry: what the ground is drawn with right now */
    follow(geometry) {
      if (underside) underside.mesh.geometry = geometry;
    },
    /** the eye is in there, or not */
    show(isIn) {
      if (underside) underside.mesh.visible = isIn;
    },
    dispose: () => underside?.dispose(),
  };
}
