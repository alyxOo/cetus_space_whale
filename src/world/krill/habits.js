// How everything that gets eaten lives, seen one by one: how large it is, how it swims, and how it goes into a mouth. The place to change that, and to add
// another kind of food. Who eats what stands in data/species.js.
import { clamp, exp, min, round } from '../../core/math.js';
import { byTier } from '../../render/stage.js';

/**
 * Everything is for a hunter as large as a humpback. Exponents say how a number changes with the size of the hunter.
 * @typedef {object} Life
 * @property {string} shape  its body, one of PREY in world/prey.js
 * @property {string} move  how it swims, one of MOVES in singles/picture.js
 * @property {string} skin  one of SKINS there
 * @property {number} size  length in units
 * @property {number} grows  exponent of the size
 * @property {number} many  animals in a portion
 * @property {number} fewer  exponent of how many
 * @property {number} loose  how far they stray from the middle of their portion, in units
 * @property {number} tour  a school swims round and round together, on a circle of this share of its swarm. 0: everybody stays where it is
 * @property {number} wide  half the width of a body, in body lengths. Two bodies never come closer
 * @property {number} high  half its height
 *
 * @property {number} speed  units a second
 * @property {number} dash  the same, when it flees
 * @property {number} turn  how fast it can turn, in radians a second
 * @property {number} beat  strokes a second
 * @property {number} drag  how quickly the water slows it down
 * @property {boolean} pulses  it swims in jets, with its back first
 * @property {boolean} hops  it hops from spot to spot around its portion and drifts in between. The others go where their portion goes
 * @property {[number, number]} thrust  how fast it is while it pushes off and while it glides, compared with its usual speed
 * @property {[number, number]} push  seconds of a push, shortest and longest
 * @property {[number, number]} glide  seconds of the glide after it
 *
 * @property {number} sight  how far it sees, in body lengths
 * @property {number} together  how much it turns the way its neighbours do
 * @property {number} beside  the distance it likes to the side, in body lengths
 * @property {number} before  the same to the one ahead
 * @property {number} minds  how close a hunter has to be until it gives way, in units
 * @property {boolean} flees  it tries to get away from the mouth. The others only make room for the body
 *
 * @property {number} room  free way to a neighbour in the ball of a singer, in body lengths
 * @property {number} circling  how fast it swims round in there, compared with its usual speed
 *
 * @property {number} least  seconds until the closest ones reach the lips
 * @property {number} most  the same for the farthest ones
 * @property {number} inside  seconds from the lips down the throat
 * @property {[number, number]} law  the share of the way that it goes evenly, and how sharply the rest speeds up: water into a drain, or a jerk
 * @property {number} swirl  how far the stream turns on its way, in radians
 * @property {number} wiggle  how much it fights
 * @property {number} facing  1: it goes in head first, -1: tail first, because it wanted to get away
 */
/** what is the same for all fish that flee as a school @type {Partial<Life>} */
const SCHOOL = {
  ...{ move: 'fish', pulses: false, hops: false, thrust: [1.25, 0.85], push: [0.2, 0.5], glide: [0.4, 1.6] },
  ...{ sight: 2.4, together: 0.5, beside: 1.2, before: 1.9, minds: 13, flees: true },
  ...{ room: 1.6, circling: 1 },
  ...{ least: 0.16, most: 0.32, inside: 0.1, law: [0.75, 2], swirl: 0.2, wiggle: 0.16, facing: -1 },
};
/** and for everything small that hops about in a cloud @type {Partial<Life>} */
const CLOUD = {
  ...{ grows: 0.35, fewer: 0.75, tour: 0, pulses: false, hops: true, flees: false },
  ...{ sight: 2, together: 0, beside: 1, before: 1.4, minds: 12.5 },
  ...{ room: 1.5, circling: 2.6 },
  ...{ least: 0.34, most: 1.15, inside: 0.24, law: [0.3, 2.6], swirl: 1.3, wiggle: 0, facing: 1 },
};
/** @type {Record<string, Partial<Life>>} */
const LIVES = {
  krill: {
    ...CLOUD,
    ...{ shape: 'krill', move: 'krill', skin: 'krill' },
    ...{ size: 0.29, many: 16, loose: 3.2, wide: 0.17, high: 0.3 },
    ...{ speed: 0.8, dash: 3, turn: 7, beat: 1.6, drag: 3, thrust: [3, 0.12], push: [0.1, 0.2], glide: [0.5, 1.8] },
  },
  // copepods, the most common animals of the sea. They hang still, and then they jump
  plankton: {
    ...CLOUD,
    ...{ shape: 'copepod', move: 'copepod', skin: 'copepod' },
    ...{ size: 0.2, many: 17, loose: 3.4, wide: 0.24, high: 0.2 },
    ...{ speed: 0.6, dash: 3, turn: 8, beat: 0.9, drag: 4, thrust: [5, 0.05], push: [0.06, 0.12], glide: [0.5, 1.9] },
  },
  herring: {
    ...SCHOOL,
    ...{ shape: 'herring', skin: 'silver' },
    ...{ size: 0.35, grows: 0.1, many: 7, fewer: 1.15, loose: 2.4, tour: 0.2, wide: 0.16, high: 0.18 },
    ...{ speed: 3, dash: 12, turn: 6, beat: 2.6, drag: 1.8 },
  },
  sardines: {
    ...SCHOOL,
    ...{ shape: 'herring', skin: 'spotted' },
    ...{ size: 0.29, grows: 0.1, many: 9, fewer: 1.15, loose: 2.3, tour: 0.22, wide: 0.16, high: 0.18 },
    ...{ speed: 3.2, dash: 12, turn: 6.5, beat: 3, drag: 1.9 },
  },
  cod: {
    ...SCHOOL,
    ...{ shape: 'cod', skin: 'cod' },
    ...{ size: 0.42, grows: 0.12, many: 5, fewer: 1.1, loose: 2.8, tour: 0.16, wide: 0.18, high: 0.17 },
    ...{ speed: 2.4, dash: 10, turn: 5, beat: 1.9, drag: 1.7, together: 0.35 },
  },
  // large and strong, and only a few together
  salmon: {
    ...SCHOOL,
    ...{ shape: 'salmon', skin: 'salmon' },
    ...{ size: 0.85, grows: 0.25, many: 2, fewer: 1, loose: 3.4, tour: 0.28, wide: 0.19, high: 0.17 },
    ...{ speed: 4.4, dash: 15, turn: 4.5, beat: 1.7, drag: 1.4, together: 0.4 },
  },
  halibut: {
    ...SCHOOL,
    ...{ shape: 'flatfish', move: 'flatfish', skin: 'halibut' },
    ...{ size: 0.8, grows: 0.3, many: 2, fewer: 1, loose: 3.2, tour: 0.12, wide: 0.34, high: 0.1 },
    ...{ speed: 1.8, dash: 9, turn: 3.5, beat: 1.1, drag: 1.5, together: 0.15, beside: 1.5 },
  },
  squid: {
    ...{ shape: 'squid', move: 'squid', skin: 'squid' },
    ...{ size: 0.36, grows: 0.15, many: 4, fewer: 1, loose: 2.6, tour: 0.15, wide: 0.23, high: 0.12 },
    ...{ speed: 2, dash: 9, turn: 4, beat: 0.8, drag: 1.6, pulses: true },
    ...{ hops: false, thrust: [1.25, 0.85], push: [0.4, 0.9], glide: [0.4, 1.2] },
    ...{ sight: 2.6, together: 0.2, beside: 1.5, before: 2.2, minds: 13, flees: true },
    ...{ room: 1.7, circling: 1 },
    ...{ least: 0.2, most: 0.4, inside: 0.14, law: [0.04, 4], swirl: 0.5, wiggle: 0, facing: 1 },
  },
};
/** every kind there is */
export const FOODS = Object.keys(LIVES);

/** @typedef {ReturnType<typeof habitOf>} Habit */

/** How one kind of food lives where a hunter of this size eats it. size: 1 is a humpback */
export function habitOf(kind, size) {
  const life = /** @type {Life} */ (LIVES[kind]);
  const many = clamp(round(life.many * size ** life.fewer * byTier(0.6, 0.9, 1.1)), 1, 18);
  const long = life.size * size ** life.grows;
  return {
    ...life,
    kind,
    size: long,
    many,
    loose: life.loose * size ** 0.6 * (many > 1 ? 1 : 0.25),
    speed: life.speed * size ** 0.5,
    dash: life.dash * size ** 0.7,
    /** units from which the animals can still be seen */
    range: long * 420,
  };
}
/** Seconds until a portion reaches the lips. far: 0 the closest, 1 the farthest that can be drawn in. steady: how much longer the stream lasts */
export const timeFor = ({ least, most }, far, steady) => least + (most * steady - least) * far;

// A singer has called it, so many seconds ago. The same for animals and for those that are only a light
/** which share of its way to the ball it makes in this step */
export const hurryTo = (seconds, dt) => 1 - exp(-dt * min(3.2, 0.7 + seconds * 1.4));
/** How much it swims along with him, 0..1. At first it stays behind, soon it keeps up whatever he does */
export const keepUp = (seconds) => min(1, seconds * 0.8);
