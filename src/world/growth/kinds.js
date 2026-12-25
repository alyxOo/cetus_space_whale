// What can grow, and what of it on which ground. A new plant is one more entry here and a shape in shapes/.
import { lotusTree } from './shapes/woods.js';

/**
 * @typedef {object} Kind
 * @property {(shape: import('./shape.js').Shape) => void} build  its shape, 1 high
 * @property {[number, number]} tall  how high the smallest and the largest are, in units. A humpback is 12.6 long
 * @property {number} wide  how far it reaches to the side, as a share of its height
 * @property {number} each  square units of ground for every one of them, where they stand closest
 * @property {number} reach  units. So close to the eye they grow
 * @property {number} steep  units up for each unit along. Where it is steeper they do not grow
 * @property {number} upright  0: it stands at a right angle to the ground, 1: straight up, as trees do
 * @property {{ far: number, slow: number }} sway  in the wind or in the water: how far, as a share of its height, and seconds from one side to the other and back
 * @property {{ far: number, slow: number }} nod  the same for its leaves
 * @property {boolean} [wet]  it lives on the floor of a sea
 *
 * @typedef {object} Crop  one kind on one ground
 * @property {Kind} kind
 * @property {[number, number]} high  from which height to which, as the recipes count: -1 the deepest sea, 0 the shore or the plain, 1 the highest peak
 * @property {[number, number]} [mask]  and only where the mask of the ground, its alpha channel, lies between these two
 * @property {number} [many]  how many of the places are taken, 0 to 1
 * @property {{ wide: number, open: number } | null} [grove]  they stand in groves. wide: units, open: from -0.2 for a few to 0.2 for hardly any clearings
 * @property {[number, number, number, number, number]} tones  which of the six colours of the world it has: stem, leaves, from the second to the third of them, and
 *   light. Two of three shine in the first one, the others in the last one
 */

/** @type {Record<string, Kind>} */
const KINDS = {
  lotus: {
    build: lotusTree,
    tall: [15, 31],
    wide: 0.42,
    each: 170,
    reach: 480,
    steep: 0.8,
    upright: 0.85,
    sway: { far: 0.03, slow: 5.5 },
    nod: { far: 0.006, slow: 3.7 },
  },
};

/** by the recipes in world/surfaces/ @type {Record<string, Crop[]>} */
const GROUNDS = {
  forest: [{ kind: KINDS.lotus, high: [0.012, 0.5], grove: { wide: 210, open: 0.2 }, tones: [4, 2, 3, 5, 3] }],
};

/** the crops of a world. On the real ones of our solar system nothing grows @param {import('../bodies/record.js').Body} body @returns {Crop[]} */
export const whatGrows = ({ group, spec }) => (group && GROUNDS[spec.surface]) || [];
/** every kind that these worlds need, each of them once @param {import('../bodies/record.js').Body[]} bodies */
export const kindsOf = (bodies) => [...new Set(bodies.flatMap(whatGrows).map(({ kind }) => kind))];
