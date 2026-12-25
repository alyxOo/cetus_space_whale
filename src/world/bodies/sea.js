// What one can dive into on a world: an open sea, the clouds of a giant or a sea under a shell of ice. How deep it is, what it is like in there, and what is
// drawn of its surface for an eye in there.
import { min } from '../../core/math.js';
import { createLightning } from './lightning.js';
import { createCloudMedium, createMedium } from './medium.js';
import { createUnderside } from './underside.js';

// under a shell of ice, as shares of the depth: how far below the radius the water stands, and the underside of the ice
const WATERLINE = 0.03;
const UNDERSIDE = 0.2;
const BOTTOMLESS = -2; // times their depth. So far below there would be a floor in the clouds of a giant, but they carry everybody up long before
const STORMS = 3; // which knob of the recipe says how much lightning there is
const GROWS = 4; // seconds until there is fog over the clouds of a giant, once it is awake

/**
 * spec: the description of the world, radius: in units
 * @param {any} spec
 * @param {import('../surfaces.js').Recipe} recipe that of its ground
 * @param {number} radius
 */
export function createSea(spec, recipe, radius) {
  const { deep: share = recipe.deep ?? 0, shell = recipe.shell ?? false } = spec;
  const deep = share * radius;
  const medium = !deep ? null : recipe.gas ? createCloudMedium(spec) : createMedium(spec, deep);
  const clouds = medium && 'clouds' in medium ? medium.clouds : null;
  const lightning = clouds && spec.surface === 'storms' ? createLightning(clouds.flash, (spec.mix ?? recipe.mix)[STORMS]) : null;
  let ground = null; // the mesh
  let underside = null;
  let isIn = false;
  return {
    /** as a share of the radius */
    share,
    shell,
    uniforms: medium && 'uniforms' in medium ? medium.uniforms : {},
    /** what everybody may know, see record.js */
    facts: { deep, medium, lightning, level: shell ? -WATERLINE * deep : 0, roof: shell ? -UNDERSIDE * deep : 0 },
    /** how high the floor is, from a reading of the solid ground. In clouds there is none */
    floorFrom: (solid) => (recipe.gas ? () => BOTTOMLESS * deep : solid),
    /** mesh: that of the ground. look: { uniforms, defines, geometry, parent } of it */
    draw(mesh, look) {
      ground = mesh;
      if (medium && !clouds) underside = createUnderside(look);
    },
    /** eye: where the camera is, wake: how far the wave of colour has come */
    update(dt, { eye, wake }) {
      if (underside) underside.mesh.geometry = ground.geometry;
      if (clouds) clouds.grown = wake < 1 ? 0 : min(1, clouds.grown + dt / GROWS);
      if (isIn) lightning?.update(dt, eye);
    },
    /** The eye is in there, or not. Then a sea is seen from below, and of the clouds of a giant nothing painted is left */
    show(inside) {
      isIn = inside;
      if (underside) underside.mesh.visible = inside;
      if (clouds) ground.visible = !inside;
    },
    dispose: () => underside?.dispose(),
  };
}
