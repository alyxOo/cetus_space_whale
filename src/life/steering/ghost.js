// An animal without a mesh. It has the same pose as a drawn one (life/animal.js), so groups far away, tests and drawn animals all swim with the same
// code.
import { Quaternion, Vector3 } from 'three';
import { clamp, damp, PI } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { SPECIES } from '../../data/species.js';
import { NOSE } from './skin.js';

/** half the width and half the height of each body as a share of its length, as life/anatomy.js draws them. A drawn animal says it itself */
const BUILD = {
  humpback: [0.115, 0.102],
  bluewhale: [0.073, 0.067],
  spermwhale: [0.089, 0.103],
  orca: [0.104, 0.109],
  dolphin: [0.087, 0.098],
  narwhal: [0.088, 0.096],
  whaleshark: [0.1, 0.077],
  hammerhead: [0.05, 0.057],
  manta: [0.893, 0.086],
};

/** @typedef {typeof SPECIES.humpback} Spec  what data/species.js says about a species */
/**
 * What swims: a ghost or a drawn animal. Whoever moves it sets the pose, ARCHITECTURE.md tells what it is made of
 * @typedef {object} Body
 * @property {string} species
 * @property {Spec} spec
 * @property {number} seed
 * @property {string} age       adult or calf
 * @property {boolean} [ghost]  it is not drawn
 * @property {boolean} bull     a grown male, for those that look different or grow larger
 * @property {number} length    in units, like girth and depth
 * @property {number} girth     half its width
 * @property {number} depth     half its height
 * @property {Vector3} position
 * @property {Quaternion} heading
 * @property {Vector3} forward  these three follow the heading, see axes()
 * @property {Vector3} up
 * @property {Vector3} right
 * @property {Vector3} mouth
 * @property {number} speed
 * @property {number} lean      into a turn
 * @property {number} turned    how far it has rolled about its own axis, and where that will end
 * @property {number} turnedGoal
 * @property {number} turnedSpeed
 * @property {number} gape      how far the mouth should be open, 0..1
 * @property {number} pouch     how full the throat is, 0..1
 * @property {number} voice     how strongly it sounds, 0..1
 * @property {Vector3 | null} look  what its eyes follow
 * @property {() => void} axes
 * @property {(dt: number, motion?: object) => void} swim
 * @property {() => void} place
 * @property {(halves?: number, way?: number) => void} turnOver
 * @property {() => void} dispose
 */

/** bulls and cows differ only in some species. If nobody says what somebody is, the seed decides */
export const isBull = (species, seed) => createRandom(seed * 31 + 5)() < (SPECIES[species].males?.share ?? 0);
/** how long a grown one is as a rule, in units */
export const usualLength = (species, bull) => SPECIES[species].length * ((bull && SPECIES[species].males?.longer) || 1);

/**
 * scale: how long it is, as a share of what is usual for one like it
 * @param {string} species
 * @param {{ seed?: number, age?: string, scale?: number, bull?: boolean }} [options]
 * @returns {Body}
 */
export function createGhost(species, { seed = 1, age = 'adult', scale = 1, bull = isBull(species, seed) } = {}) {
  const spec = SPECIES[species];
  const isCalf = age === 'calf';
  const length = scale * (isCalf ? spec.length * (spec.young ?? 0.4) : usualLength(species, bull));
  const [girth, depth] = BUILD[species];
  const ghost = {
    ghost: true,
    species,
    spec,
    seed,
    age,
    bull: bull && !isCalf,
    length,
    girth: girth * length,
    depth: depth * length,
    position: new Vector3(),
    heading: new Quaternion(),
    forward: new Vector3(0, 0, 1),
    up: new Vector3(0, 1, 0),
    right: new Vector3(-1, 0, 0),
    mouth: new Vector3(),
    speed: 0,
    lean: 0,
    turned: 0,
    turnedGoal: 0,
    turnedSpeed: 0,
    gape: 0,
    pouch: 0,
    voice: 0,
    look: null,
    axes() {
      ghost.forward.set(0, 0, 1).applyQuaternion(ghost.heading);
      ghost.up.set(0, 1, 0).applyQuaternion(ghost.heading);
      ghost.right.set(-1, 0, 0).applyQuaternion(ghost.heading);
    },
    swim(dt) {
      const left = ghost.turnedGoal - ghost.turned;
      ghost.turnedSpeed = damp(ghost.turnedSpeed, clamp(left * 2.3, -2.2, 2.2), 4.2, dt);
      ghost.turned += ghost.turnedSpeed * dt;
    },
    place() {
      ghost.mouth.copy(ghost.position).addScaledVector(ghost.forward, NOSE * length);
    },
    turnOver(halves = 1, way = 1) {
      ghost.turnedGoal += halves * way * PI;
    },
    dispose() {},
  };
  return ghost;
}

const POSE = ['speed', 'lean', 'turned', 'turnedGoal', 'turnedSpeed', 'gape', 'pouch'];
/** hands the pose of one body over to another, so that a drawn animal takes over from a ghost without a jump */
export function copyPose(from, to) {
  to.position.copy(from.position);
  to.heading.copy(from.heading);
  for (const key of POSE) to[key] = from[key];
  to.axes();
  return to;
}
