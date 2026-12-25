// What grows on which ground, in which colours. A new plant is one more entry in kinds.js and a line here.
import { KINDS } from './kinds.js';

/**
 * One kind on one ground
 * @typedef {object} Crop
 * @property {import('./kinds.js').Kind} kind
 * @property {[number, number]} high  from which height to which, as the recipes count: -1 the deepest sea, 0 the shore or the plain, 1 the highest peak
 * @property {[number, number]} [mask]  and only where the mask of the ground, its alpha channel, lies between these two
 * @property {[number, number]} [north]  and only so far from the equator, 0 to 1 at the poles
 * @property {'woods' | 'meadows'} [seen]  and only where the photograph of a real world shows woods, or at least no desert
 * @property {number} [many]  how many of the places are taken, 0 to 1
 * @property {{ wide: number, open: number } | null} [grove]  they stand in groves. wide: units, open: from -0.2 for a few to 0.2 for hardly any clearings
 * @property {(number | string)[]} tones  five colours, each of them the number of one of the six of the world, or one of its own: stem, leaves, from the second to the
 *   third of them, and light. Two of three shine in the fourth one, the others in the last one
 * @property {number} [glows]  how much it shines by itself at night, 1 if nothing is said
 */

/**
 * On the floor of warm seas. Which colours of the world corals have, a warm, a pale and a bright one, and the others have, a cool one and that of kelp and grass
 * @param {Record<'warm' | 'pale' | 'bright' | 'cool' | 'weed', number>} ink @returns {Crop[]}
 */
const reef = ({ warm, pale, bright, cool, weed }) => [
  { kind: KINDS.staghorn, high: [-0.42, -0.02], grove: { wide: 34, open: 0.14 }, tones: [warm, warm, pale, bright, pale] },
  { kind: KINDS.brainCoral, high: [-0.5, -0.02], grove: { wide: 40, open: 0.08 }, tones: [pale, cool, warm, pale, bright] },
  { kind: KINDS.seaFan, high: [-0.7, -0.03], grove: { wide: 46, open: 0.06 }, tones: [warm, warm, bright, bright, pale] },
  { kind: KINDS.anemone, high: [-0.7, -0.02], grove: { wide: 28, open: 0.02 }, tones: [bright, pale, warm, pale, bright] },
  { kind: KINDS.kelp, high: [-0.95, -0.06], grove: { wide: 90, open: 0.04 }, tones: [weed, weed, cool, pale, bright], glows: 0.6 },
  { kind: KINDS.seaGrass, high: [-0.3, -0.008], grove: { wide: 50, open: 0.1 }, tones: [weed, weed, cool, pale, cool], glows: 0.4 },
];

/** by the recipes in world/surfaces/ @type {Record<string, Crop[]>} */
const GROUNDS = {
  forest: [
    { kind: KINDS.lotus, high: [0.012, 0.5], grove: { wide: 210, open: 0.16 }, tones: [4, 2, 3, 5, 3] },
    { kind: KINDS.plume, high: [0.02, 0.58], grove: { wide: 330, open: 0.05 }, tones: [4, 0, 2, 5, 3] },
    { kind: KINDS.fern, high: [0.008, 0.6], many: 0.8, tones: [4, 2, 0, 5, 3] },
    { kind: KINDS.bells, high: [0.008, 0.5], grove: { wide: 40, open: 0.02 }, tones: [2, 2, 3, 5, 3] },
    { kind: KINDS.kelp, high: [-0.95, -0.08], grove: { wide: 90, open: 0.1 }, tones: [2, 2, 0, 5, 3] },
    { kind: KINDS.anemone, high: [-0.95, -0.03], grove: { wide: 40, open: 0.1 }, tones: [2, 3, 5, 5, 3] },
  ],
  ocean: [
    { kind: KINDS.palm, high: [0.006, 0.12], north: [0, 0.6], grove: { wide: 170, open: 0.06 }, tones: [4, 0, 2, 5, 3] },
    { kind: KINDS.leafTree, high: [0.03, 0.27], north: [0, 0.78], grove: { wide: 240, open: 0.1 }, tones: [4, 2, 3, 5, 3], glows: 0.7 },
    { kind: KINDS.grass, high: [0.004, 0.24], north: [0, 0.8], grove: { wide: 60, open: 0.12 }, tones: [2, 2, 3, 5, 3], glows: 0.5 },
    ...reef({ warm: 2, pale: 5, bright: 0, cool: 3, weed: 3 }).slice(0, 5),
  ],
  reef: [
    { kind: KINDS.palm, high: [0.05, 0.75], grove: { wide: 120, open: 0.16 }, tones: ['#6a4632', 3, 0, 5, 4] },
    { kind: KINDS.grass, high: [0.09, 0.85], grove: { wide: 50, open: 0.14 }, tones: [3, 3, 0, 5, 4], glows: 0.6 },
    ...reef({ warm: 4, pale: 5, bright: 2, cool: 0, weed: 3 }),
  ],
  haze: [
    { kind: KINDS.reeds, high: [0.006, 0.4], grove: { wide: 110, open: -0.02 }, tones: [2, 4, 5, 5, 4] },
    { kind: KINDS.grass, high: [0.004, 0.5], grove: { wide: 46, open: 0.02 }, tones: [2, 3, 4, 5, 4], glows: 0.5 },
    { kind: KINDS.anemone, high: [-0.9, -0.02], grove: { wide: 40, open: 0 }, tones: [2, 3, 4, 5, 5] },
  ],
  eyeball: [
    { kind: KINDS.iceNeedles, high: [0.02, 0.8], grove: { wide: 130, open: -0.02 }, tones: [2, 3, 4, 5, 0] },
    { kind: KINDS.frostFlower, high: [0.004, 0.7], grove: { wide: 55, open: 0.06 }, tones: [3, 3, 4, 5, 5], glows: 0.8 },
    ...reef({ warm: 4, pale: 3, bright: 5, cool: 0, weed: 2 }).slice(1, 5),
  ],
  city: [{ kind: KINDS.lantern, high: [0, 0.75], mask: [0.03, 0.5], grove: { wide: 190, open: 0.1 }, tones: [1, 2, 3, 2, 4] }],
  lava: [{ kind: KINDS.emberFlower, high: [0, 0.6], mask: [0.02, 0.42], grove: { wide: 70, open: 0.1 }, tones: [0, 3, 4, 5, 4] }],
  craters: [
    { kind: KINDS.fungus, high: [-0.9, 0.08], grove: { wide: 90, open: -0.03 }, tones: [0, 1, 2, '#6a4cff', '#1fd8c0'] },
    { kind: KINDS.bells, high: [-0.9, 0.1], grove: { wide: 60, open: -0.06 }, tones: [1, 1, 2, '#1fd8c0', '#6a4cff'] },
  ],
  dunes: [
    { kind: KINDS.reeds, high: [0, 0.35], mask: [-1, 0.6], grove: { wide: 120, open: -0.03 }, tones: [4, 5, 4, 5, 1] },
    { kind: KINDS.grass, high: [0, 0.4], mask: [-1, 0.7], grove: { wide: 44, open: -0.02 }, tones: [0, 1, 4, 5, 1], glows: 0.5 },
  ],
  crystal: [{ kind: KINDS.crystals, high: [0, 0.8], grove: { wide: 150, open: 0.1 }, tones: [0, 1, 2, 3, 4] }],
  salt: [
    { kind: KINDS.saltPillar, high: [0.03, 0.6], grove: { wide: 170, open: 0.06 }, tones: [5, 4, 4, 0, 1] },
    { kind: KINDS.crystals, high: [0.014, 0.3], many: 0.4, grove: { wide: 80, open: -0.04 }, tones: [4, 4, 3, 0, 1] },
  ],
  // and in the hidden sea below the ice, where it is always dark, everything shines
  ice: [
    { kind: KINDS.iceNeedles, high: [-0.7, 0.8], grove: { wide: 130, open: 0.02 }, tones: [0, 1, 5, 4, 3] },
    { kind: KINDS.frostFlower, high: [-0.8, 0.8], grove: { wide: 55, open: 0.06 }, tones: [1, 1, 5, 4, 3], glows: 0.8 },
    { kind: KINDS.anemone, high: [-1, 1], grove: { wide: 40, open: 0.08 }, tones: [2, 3, 4, 3, 4], glows: 1.6 },
    { kind: KINDS.seaFan, high: [-1, 1], grove: { wide: 60, open: 0.04 }, tones: [2, 2, 3, 4, 3], glows: 1.5 },
  ],
  // Home, as it is: woods where the photograph shows them, nothing in the deserts, and nothing that shines by itself on land
  mapEarth: [
    {
      ...{ kind: KINDS.leafTree, high: [0.004, 0.6], north: [0, 0.84], seen: 'woods', glows: 0 },
      ...{ grove: { wide: 240, open: 0.16 }, tones: ['#5a4634', '#26401a', '#4a6a28', '#c8f08a', '#f0e0a0'] },
    },
    {
      ...{ kind: KINDS.fir, high: [0.004, 0.75], north: [0.66, 0.94], seen: 'woods', glows: 0 },
      ...{ grove: { wide: 200, open: 0.12 }, tones: ['#4a3628', '#16301e', '#2a4a30', '#c8f0c0', '#f0e0a0'] },
    },
    {
      ...{ kind: KINDS.palm, high: [0.002, 0.16], north: [0, 0.44], seen: 'meadows', glows: 0 },
      ...{ many: 0.8, grove: { wide: 140, open: 0.02 }, tones: ['#6a5644', '#2f5a24', '#5a7a30', '#e8f0a0', '#f0d890'] },
    },
    {
      ...{ kind: KINDS.grass, high: [0.002, 0.7], north: [0, 0.92], seen: 'meadows', glows: 0 },
      ...{ grove: { wide: 60, open: 0.16 }, tones: ['#4a5a2a', '#3f5a26', '#8a8040', '#e0f0a0', '#f0e0a0'] },
    },
    {
      ...{ kind: KINDS.staghorn, high: [-0.35, -0.01], north: [0, 0.48], glows: 0.25 },
      ...{ grove: { wide: 34, open: 0.12 }, tones: ['#b07a4a', '#c89058', '#7a6ab0', '#80e0ff', '#ffb0d0'] },
    },
    {
      ...{ kind: KINDS.seaFan, high: [-0.5, -0.02], north: [0, 0.5], glows: 0.2 },
      ...{ grove: { wide: 46, open: 0.04 }, tones: ['#7a2a50', '#8a3060', '#c06030', '#80e0ff', '#ffb0d0'] },
    },
    {
      ...{ kind: KINDS.kelp, high: [-0.6, -0.03], north: [0.42, 0.9], glows: 0 },
      ...{ grove: { wide: 110, open: 0.06 }, tones: ['#5a4a18', '#5c5a1c', '#8a7428', '#e8f0a0', '#a0f0d0'] },
    },
    {
      ...{ kind: KINDS.seaGrass, high: [-0.2, -0.006], north: [0, 0.8], glows: 0 },
      ...{ grove: { wide: 50, open: 0.08 }, tones: ['#2a5a30', '#2f6a34', '#5a8a40', '#a0f0d0', '#e8f0a0'] },
    },
  ],
};

/**
 * The crops of a world. The worlds of our solar system are real, which is why nobody has to wake them, and on none of them anything grows but at home
 * @param {import('../bodies/record.js').Body} body @returns {Crop[]}
 */
export const whatGrows = ({ group, sleeps, spec }) => (group && (sleeps || spec.surface === 'mapEarth') && GROUNDS[spec.surface]) || [];
/** every kind that these worlds need, each of them once @param {import('../bodies/record.js').Body[]} bodies */
export const kindsOf = (bodies) => [...new Set(bodies.flatMap(whatGrows).map(({ kind }) => kind))];
