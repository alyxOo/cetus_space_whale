// Every kind of landmark, by the `kind` that its entry in data/phenomena.js has. What several of them are made of stands in parts/.
export { auroraField, auroraOval } from './aurora.js';
export { belt } from './belt.js';
export { comet } from './comet.js';
export { earendel } from './earendel.js';
export { galaxy } from './galaxy.js';
export { greatSun } from './great-sun.js';
export { heliopause } from './heliopause.js';
export { hexagon } from './hexagon.js';
export { ioTorus } from './io-torus.js';
export { irregular } from './irregular.js';
export { lens } from './lens.js';
export { meteors } from './meteors.js';
export { miraTail } from './mira-tail.js';
export { nebula } from './nebula.js';
export { protodisc } from './protodisc.js';
export { pulsar } from './pulsar.js';
export { solarWind } from './solar-wind.js';
export { supernova } from './supernova.js';
export { voyager } from './voyager.js';
export { wormhole } from './wormhole.js';

/**
 * Every maker gets an entry and { random, world }, and returns a landmark.
 *
 * @typedef {import('three').Vector3} Vector3
 *
 * @typedef {object} Entry what data/phenomena.js says about a landmark, already in its real size. Some kinds bring more
 * @property {string} id
 * @property {string} kind
 * @property {string} name
 * @property {number} radius how close you must come to have been there, in units of the world
 * @property {number} scale how many units of the world one of its own is
 * @property {string} todo
 * @property {string[]} facts
 * @property {Vector3} [position] for all that stand still
 * @property {string} [gas] of a nebula, its kind in data/nebulae.js
 * @property {number[]} [stretch] and how long it is along x, y and z
 * @property {number[]} [turn] angles, for those that may lie in any direction
 * @property {Vector3} [exit] where a wormhole ends
 * @property {number[][]} [path] places on the way of a comet
 * @property {number} [start] where on it the comet begins, 0..1
 *
 * @typedef {object} Swimmer you
 * @property {Vector3} position
 * @property {Vector3} forward
 * @property {number} voice 0..1
 *
 * @typedef {object} Landmark Its group is made by createGroup() in parts/space.js, and everything is counted in the space of that group: all places that a maker is
 *   given or gives back, its speeds, its free space and its sight. ../phenomena.js translates. Only directions of swimming are those of the world
 * @property {import('three').Group} group
 * @property {Vector3} [position] where it is in the world, for things that travel. The only thing not in the space of the group
 * @property {number} [sight] from farther away nobody sees it any more. Large things do without
 * @property {number} [grainsWithin] so far from its position there may still be grains or stones around you, for a landmark that is wider than three radii
 * @property {(dt: number, eye: Vector3, player: Swimmer | null, tell: (event: string, details?: object) => void) => void} update
 * @property {(p: Vector3, out: Vector3) => Vector3} [current] writes how fast a swimmer at p is carried along into out, which is 0 0 0 before
 * @property {(p: Vector3) => number} [room] free space at p, so that one slows down near it
 * @property {(p: Vector3, forward: Vector3) => { position: Vector3, direction: Vector3 } | null} [portal] where you come out if you swim in at p
 * @property {number} [hides] the radius of the picture around a black hole, which hides the clouds of gas behind it
 * @property {() => void} [begin] starts its show right away
 * @property {() => void} dispose
 */
