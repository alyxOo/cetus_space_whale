// What can grow: how large each kind gets, how close together it stands, how it moves, and what its shape is. Where it does so stands in grounds.js.
import { emberFlower, fern, fungus, glassReeds, glowBells, grass } from './shapes/meadows.js';
import { anemone, brainCoral, kelp, seaFan, staghorn } from './shapes/reef.js';
import { crystals, frostFlower, iceNeedles, lantern, saltPillar } from './shapes/stones.js';
import { fir, leafTree, lotusTree, palm, plumeTree } from './shapes/woods.js';

/**
 * @typedef {object} Kind
 * @property {(shape: import('./shape.js').Shape) => void} build  its shape, about 1 high
 * @property {[number, number]} tall  how high the smallest and the largest are, in units. A humpback is 12.6 long, a dolphin 2.8
 * @property {number} wide  how far it reaches to the side, as a share of its height
 * @property {number} each  square units of ground for every one of them, where they stand closest
 * @property {number} reach  units. So close to the eye they grow
 * @property {number} steep  units up for each unit along. Where it is steeper they do not grow
 * @property {number} upright  0: it stands at a right angle to the ground, 1: straight up, as trees do
 * @property {{ far: number, slow: number }} sway  in the wind or in the water: how far, as a share of its height, and seconds from one side to the other and back
 * @property {{ far: number, slow: number }} nod  the same for its leaves
 * @property {{ wide: number, high: number, dark: number, bright: number }} [throws]  its shade: how wide it is and how high above the ground its crown hangs, as
 *   shares of its height, and how dark, 0 to 1. bright: how much of its own light falls on the ground. What is small does without
 * @property {boolean} [wet]  it lives on the floor of a sea
 * @property {number} [finely]  how far away it is still drawn with many corners, 1 if nothing is said. Less for what is tall and thin
 * @property {string} rings  what it sounds like when a song passes, see audio/sounds/chimes.js
 */

/** nothing about it moves */
const STILL = { sway: { far: 0, slow: 9 }, nod: { far: 0, slow: 9 } };

/** @satisfies {Record<string, Kind>} */
export const KINDS = {
  /* ---------- trees ---------- */
  lotus: {
    build: lotusTree,
    ...{ tall: [15, 31], wide: 0.42, each: 240, reach: 480, steep: 0.8, upright: 0.85, rings: 'glass' },
    sway: { far: 0.03, slow: 5.5 },
    nod: { far: 0.006, slow: 3.7 },
    throws: { wide: 0.4, high: 0.7, dark: 0.7, bright: 1 },
  },
  plume: {
    build: plumeTree,
    ...{ tall: [19, 38], wide: 0.4, each: 420, reach: 500, steep: 0.9, upright: 0.9, rings: 'wood' },
    sway: { far: 0.045, slow: 4.6 },
    nod: { far: 0.012, slow: 2.6 },
    throws: { wide: 0.36, high: 0.75, dark: 0.55, bright: 0.7 },
  },
  palm: {
    build: palm,
    ...{ tall: [13, 27], wide: 0.45, each: 330, reach: 480, steep: 1.45, upright: 0.92, rings: 'wood' },
    sway: { far: 0.045, slow: 4.8 },
    nod: { far: 0.014, slow: 2.3 },
    throws: { wide: 0.4, high: 0.8, dark: 0.55, bright: 0.6 },
  },
  leafTree: {
    build: leafTree,
    ...{ tall: [12, 27], wide: 0.4, each: 230, reach: 480, steep: 0.8, upright: 0.95, rings: 'wood' },
    sway: { far: 0.018, slow: 5.2 },
    nod: { far: 0.004, slow: 1.7 },
    throws: { wide: 0.38, high: 0.65, dark: 0.75, bright: 0.6 },
  },
  fir: {
    build: fir,
    ...{ tall: [14, 32], wide: 0.24, each: 170, reach: 480, steep: 0.9, upright: 1, rings: 'wood' },
    sway: { far: 0.02, slow: 4.4 },
    nod: { far: 0.003, slow: 2.1 },
    throws: { wide: 0.2, high: 0.45, dark: 0.7, bright: 0.5 },
  },
  /* ---------- low plants ---------- */
  fern: {
    build: fern,
    ...{ tall: [1.6, 4.2], wide: 1.2, each: 62, reach: 130, steep: 1.1, upright: 0.3, rings: 'wood' },
    sway: { far: 0.05, slow: 3.1 },
    nod: { far: 0.02, slow: 1.9 },
  },
  bells: {
    build: glowBells,
    ...{ tall: [1.4, 3.6], wide: 0.6, each: 95, reach: 130, steep: 1, upright: 0.7, rings: 'glass' },
    sway: { far: 0.08, slow: 2.8 },
    nod: { far: 0, slow: 2 },
    throws: { wide: 0.9, high: 0.6, dark: 0.15, bright: 1.6 },
  },
  grass: {
    build: grass,
    ...{ tall: [1.3, 3.8], wide: 0.6, each: 8, reach: 95, steep: 1.2, upright: 0.4, rings: 'wood' },
    sway: { far: 0.12, slow: 2.3 },
    nod: { far: 0.01, slow: 1.3 },
  },
  reeds: {
    build: glassReeds,
    ...{ tall: [6, 15], wide: 0.34, each: 130, reach: 280, steep: 0.9, upright: 0.85, rings: 'glass' },
    sway: { far: 0.06, slow: 3.4 },
    nod: { far: 0, slow: 2 },
    throws: { wide: 0.35, high: 0.7, dark: 0.12, bright: 1 },
  },
  emberFlower: {
    build: emberFlower,
    ...{ tall: [2.6, 7.5], wide: 0.6, each: 85, reach: 220, steep: 1.2, upright: 0.5, rings: 'bowl' },
    sway: { far: 0.03, slow: 3.9 },
    nod: { far: 0.012, slow: 3.1 },
    throws: { wide: 0.6, high: 0.7, dark: 0.25, bright: 2 },
  },
  fungus: {
    build: fungus,
    ...{ tall: [2.6, 11], wide: 0.55, each: 150, reach: 260, steep: 1.1, upright: 0.8, rings: 'bowl' },
    sway: { far: 0.008, slow: 5 },
    nod: { far: 0.002, slow: 4 },
    throws: { wide: 0.5, high: 0.6, dark: 0.5, bright: 1.8 },
  },
  /* ---------- on the floor of seas ---------- */
  kelp: {
    build: kelp,
    ...{ tall: [22, 46], wide: 0.2, each: 120, reach: 240, steep: 1.2, upright: 1, wet: true, finely: 0.36, rings: 'bowl' },
    sway: { far: 0.16, slow: 7.5 },
    nod: { far: 0.012, slow: 3.6 },
    throws: { wide: 0.2, high: 0.5, dark: 0.35, bright: 0.4 },
  },
  staghorn: {
    build: staghorn,
    ...{ tall: [1.8, 5], wide: 0.75, each: 40, reach: 130, steep: 1.6, upright: 0.4, wet: true, rings: 'glass' },
    ...STILL,
    throws: { wide: 0.7, high: 0.3, dark: 0.5, bright: 0.7 },
  },
  brainCoral: {
    build: brainCoral,
    ...{ tall: [1.6, 5.4], wide: 1, each: 85, reach: 140, steep: 1.4, upright: 0.1, wet: true, rings: 'bowl' },
    ...STILL,
    throws: { wide: 0.9, high: 0.2, dark: 0.55, bright: 0.5 },
  },
  seaFan: {
    build: seaFan,
    ...{ tall: [2.2, 5.6], wide: 0.6, each: 70, reach: 130, steep: 1.8, upright: 0.4, wet: true, rings: 'glass' },
    sway: { far: 0.09, slow: 5.5 },
    nod: { far: 0, slow: 3 },
  },
  anemone: {
    build: anemone,
    ...{ tall: [1, 2.7], wide: 0.75, each: 58, reach: 100, steep: 1.8, upright: 0.1, wet: true, rings: 'bowl' },
    sway: { far: 0.14, slow: 4.2 },
    nod: { far: 0, slow: 3 },
  },
  seaGrass: {
    build: grass,
    ...{ tall: [1.6, 4.4], wide: 0.6, each: 9, reach: 85, steep: 1, upright: 0.8, wet: true, rings: 'bowl' },
    sway: { far: 0.24, slow: 4.4 },
    nod: { far: 0.02, slow: 2 },
  },
  /* ---------- stone, ice, salt and lamps ---------- */
  crystals: {
    build: crystals,
    ...{ tall: [4, 20], wide: 0.42, each: 250, reach: 430, steep: 1.8, upright: 0.35, rings: 'crystal' },
    ...STILL,
    throws: { wide: 0.45, high: 0.45, dark: 0.45, bright: 1.4 },
  },
  iceNeedles: {
    build: iceNeedles,
    ...{ tall: [3, 14], wide: 0.4, each: 190, reach: 390, steep: 1.6, upright: 0.5, rings: 'crystal' },
    ...STILL,
    throws: { wide: 0.35, high: 0.4, dark: 0.25, bright: 1 },
  },
  frostFlower: {
    build: frostFlower,
    ...{ tall: [1.3, 3.9], wide: 0.8, each: 46, reach: 120, steep: 1.2, upright: 0.2, rings: 'crystal' },
    ...STILL,
  },
  saltPillar: {
    build: saltPillar,
    ...{ tall: [7, 27], wide: 0.22, each: 430, reach: 460, steep: 0.9, upright: 0.95, rings: 'bowl' },
    ...STILL,
    throws: { wide: 0.2, high: 0.5, dark: 0.7, bright: 0.7 },
  },
  lantern: {
    build: lantern,
    ...{ tall: [7, 18], wide: 0.42, each: 340, reach: 420, steep: 0.8, upright: 1, rings: 'metal' },
    sway: { far: 0.04, slow: 4.1 },
    nod: { far: 0.004, slow: 3 },
    throws: { wide: 0.6, high: 0.7, dark: 0.12, bright: 2.2 },
  },
};
