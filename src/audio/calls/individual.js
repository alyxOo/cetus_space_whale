// What makes the voice of one animal different from the others of its kind.
import { floor } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { familyOf } from '../../data/species.js';

/** makes one seed out of several numbers */
export const mixSeed = (...parts) => parts.reduce((a, b) => (Math.imul(a ^ floor(b), 0x9e3779b1) ^ (a >>> 13)) | 0, 0x1f83d9ab);

/**
 * @typedef {object} Individual
 * @property {number} seed
 * @property {boolean} calf
 * @property {number} pod the family of an orca or a sperm whale
 * @property {number} size of the hollow spaces in the body, 1 is an average adult. Larger numbers mean a smaller animal
 * @property {number} pitch of the voice, 1 is an average adult
 * @property {number} haste calves speak faster
 * @property {number} gap seconds between the echoes in the head of a sperm whale
 * @property {(turn: number) => import('../synth.js').Random} random the same numbers for the same turn
 */

/**
 * @param {string} species
 * @param {number} seed
 * @param {{ calf: boolean, pod?: number }} family
 * @returns {Individual}
 */
export function individualOf(species, seed, { calf, pod }) {
  const r = createRandom(mixSeed(seed, species.length, 3));
  const size = r.span(0.9, 1.13) * (calf ? 1.9 : 1);
  return {
    seed,
    calf,
    pod: pod ?? familyOf(seed),
    size,
    pitch: size * r.span(0.96, 1.05),
    haste: calf ? 1.6 : r.span(0.94, 1.08),
    gap: calf ? 0.0022 : r.span(0.0034, 0.0064),
    random: (turn) => createRandom(mixSeed(seed, turn, 11)),
  };
}
