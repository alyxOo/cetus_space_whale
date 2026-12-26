// What the rest of the game knows about a world, and what the rules set on it. The same for planets, moons and stars.
import { v3 } from '../../core/math.js';

/**
 * @typedef {import('three').Vector3} Vector3
 *
 * @typedef {object} Body
 * @property {string} id
 * @property {string} name
 * @property {number} index its place in the list of worlds
 * @property {Vector3} position
 * @property {number} radius
 * @property {'planet' | 'giant' | 'moon' | 'star'} kind
 * @property {Vector3} air the colour of its air, linear light. What else glows for this world takes it as well
 * @property {string} gloss one line about it
 * @property {string[]} facts
 * @property {boolean} main belongs to the story
 * @property {boolean} sleeps has to be woken. The worlds of our solar system are awake from the start
 * @property {boolean} awake set by the rules, as the next three
 * @property {number} wake 0..1, how far the wave of colour has come
 * @property {number} hum 0..1, how strongly it answers while you sing to it
 * @property {Vector3} wakeFrom the direction from which it was woken, in space
 * @property {number} highest the highest peak in units above the radius
 * @property {import('../surfaces.js').Stuff} stuff what one touches on its ground
 * @property {number} deep how deep its sea is where it is deepest, or how far one gets into its clouds, in units. 0: neither
 * @property {number} level how high the surface of that is, in units above the radius. Only under a shell of ice it lies a little lower
 * @property {any} medium what one swims in there, for the picture: water as in render/water.js, or { clouds } as in render/fog.js
 * @property {ReturnType<typeof import('./lightning.js').createLightning> | null} lightning in the clouds of a stormy giant
 * @property {ReturnType<typeof import('./ice.js').createIce> | null} ice the shell over its hidden sea, if it has one
 * @property {number} roof how high the underside of that shell is, in units above the radius, so it is below 0
 * @property {(p: Vector3) => number} ceiling how high the underside of that ice is over a place, just as it is drawn, in units above the radius. Infinity without ice
 * @property {(p: Vector3) => boolean} isOpen whether one gets through its surface under p: into a sea or into clouds, once it is awake, and through a hole in the ice.
 *   A world that sleeps is frozen hard, its clouds as well
 * @property {{ inner: number, outer: number, axis: Vector3 } | null} ring in units
 * @property {number} [weather] where its clouds come from, see COVER in clouds.js
 * @property {Record<string, { value: any }>} [uniforms] what the shaders know about it, for whatever stands on it
 * @property {Vector3} [axis] toward its north pole
 * @property {any} spec its description in data/voyages.js
 * @property {(p: Vector3) => number} ground how high the ground is under the place p, in units above the radius. Beside a steep wall it is as high as the wall
 * @property {(p: Vector3) => number} exactGround the same just as it is drawn, for whoever touches it. Only close to the eye, elsewhere it is ground()
 * @property {(p: Vector3) => number} floor how high the solid ground is. The same as ground(), but in a sea and under a shell of ice it is the floor, below 0,
 *   and in the clouds of a giant, which have none, it lies far below their depth
 * @property {(p: Vector3) => number} exactFloor the same just as it is drawn, only close to the eye
 * @property {{ group: import('three').Group, inward: (v: Vector3) => Vector3, outward: (v: Vector3) => Vector3, carry: (p: Vector3, dt: number) => Vector3,
 *   height: (d: Vector3) => number, isReady: () => boolean, readMask: () => Promise<(d: Vector3) => number> }} [own] the world in its own space, which turns: what
 *   belongs to `group` turns with it, inward() and outward() change directions, carry() takes a place in space along for so many seconds, height() is that of the
 *   ground in a direction. Once it isReady(), readMask() resolves to the mask of its recipe. A star has no recipe and never is
 * @property {(isIn: boolean) => void} [dive] the eye is in its sea or in its clouds, or not. Then the surface is seen from below, and nothing painted is left of
 *   the clouds
 * @property {number} rises units a second at which its whole ground goes up at the moment, or down below 0. Only stars breathe
 * @property {ReturnType<typeof import('../star/loops.js').createLoops> | null} loops a star: its loops of fire. As the next three, a world has none of this
 * @property {(p: Vector3) => number} [heat] a star: 0 to 1, how much the ground glows under a place. It is least in the middle of a dark spot
 * @property {(from: Vector3, p: Vector3, song: { height: number, strength: number, count: number }) => object[]} [answer] a star: somebody sings over it, see star.js
 * @property {(loop: import('../star/loops.js').Loop) => void} [snap] a star: somebody has swum through a loop of fire, and tears it
 * @property {() => Promise<void>} paint gives it its ground. Until then it is smooth
 * @property {(altitude: number, allowed: boolean) => void} stream tells it how far away you are, in radii above the ground, and whether it may have a sharp surface
 * @property {(faces?: number[]) => Promise<void>} finish paints everything at once, for tests and pictures. faces: only some sides of the cube
 * @property {(dt: number, eye: Vector3, time: number) => void} update
 * @property {() => void} dispose
 */

/** the part that comes from the description */
export const createRecord = (spec, { air, awake }) => ({
  id: spec.id,
  name: spec.name,
  index: 0,
  position: v3().copy(spec.at),
  radius: spec.radius,
  kind: spec.kind ?? 'planet',
  air,
  gloss: spec.line ?? '',
  facts: spec.facts ?? [],
  main: !!spec.main,
  sleeps: spec.sleeps !== false,
  awake,
  wake: awake ? 1 : 0,
  hum: 0,
  wakeFrom: v3(0, 1, 0),
  highest: 0,
  stuff: spec.kind === 'star' ? 'fire' : 'dust',
  deep: 0,
  level: 0,
  medium: null,
  lightning: null,
  ice: null,
  roof: 0,
  ceiling: () => Infinity,
  isOpen: () => false,
  ring: null,
  rises: 0,
  loops: null,
  spec,
});
