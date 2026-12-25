// Pieces that many plants have in common: lights that hang or stand somewhere, and long leaves in a rosette.
import { cos, max, min, sin, TAU } from '../../../core/math.js';
import { add3, PART, unit3 } from '../shape.js';

/** @typedef {import('../shape.js').Shape} Shape */
/** @typedef {import('../shape.js').Point} Point */

/** radians. Leaves that follow each other by this angle never stand above each other */
export const GOLDEN = 2.39996;
/** a number from 0 to 1 for a number. The same one always gives the same */
export const dice = (n) => {
  const x = sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * A drop that shines, longer than it is wide. From farther away it is only a round light. r: its radius, long: how many times as high as wide
 * @param {Shape} s @param {Point} at
 * @param {{ r: number, long?: number, flex: number, phase: number, lamp?: number }} look
 */
export function lampAt(s, [x, y, z], { r, long = 1.6, flex, phase, lamp = 1 }) {
  if (s.fine < 3) return s.spark([x, y, z], r * (0.5 + 0.5 * long) * 1.15, { flex, phase, lamp });
  const outline = (u, v) => {
    const a = u * Math.PI;
    const wide = r * sin(a) * (0.62 + 0.38 * u); // pointed above, round below
    return /** @type {Point} */ ([x + cos(v * TAU) * wide, y + cos(a) * r * long, z + sin(v * TAU) * wide]);
  };
  s.sheet(outline, [4, 7], (u) => ({ part: PART.lamp, flex, lamp, phase, shade: 0.6 + 0.4 * u }));
}

/** the outline of a long leaf along its length, 0 to 1: narrow at its root and pointed at its tip */
const outline = (u) => 0.1 + 0.9 * sin(Math.PI * min(1, 0.08 + 0.88 * max(0, u) ** 0.75)) ** 0.85;

/**
 * One long leaf that rises, arches over and hangs down at its end. If it is a feather it has leaflets on both sides, else it is one blade
 * @param {Shape} s
 * @param {object} leaf
 * @param {Point} leaf.root  where it begins
 * @param {number} leaf.turn  the way it grows, round the stem
 * @param {number} leaf.long
 * @param {number} leaf.rise  how steeply it begins, in radians above the ground
 * @param {number} leaf.droop  by how many radians it has turned down at its tip
 * @param {number} leaf.wide  half of its width in the middle
 * @param {number} leaf.phase
 * @param {number} [leaf.pairs]  of leaflets, 0 for a plain blade
 * @param {number} [leaf.fold]  how far both sides hang down, in radians
 * @param {number} [leaf.sweep]  how far the leaflets point to its tip, as a share of their length
 * @param {number} [leaf.stiff]  how far it goes along with the stem that it grows on. Its tip goes farther
 * @param {number} [leaf.shade]  how much of the sky it sees
 * @param {number} [leaf.part]  what it is made of, else it is a leaf
 * @param {boolean} [leaf.hard]  it does not bend at all
 */
export function frond(s, leaf) {
  const { root, turn, long, rise, droop, wide, phase, pairs = 0, fold = 0.45, sweep = 0.4 } = leaf;
  const { stiff = 0, shade = 1, part = PART.frond, hard = false } = leaf;
  const away = /** @type {Point} */ ([cos(turn), 0, sin(turn)]);
  const side = /** @type {Point} */ ([-sin(turn), 0, cos(turn)]);
  const cuts = 24;
  const line = [root]; // its middle, bent more and more
  const angles = Array.from({ length: cuts }, (_, i) => rise - droop * ((i + 0.5) / cuts) ** 1.3);
  for (const angle of angles) line.push(add3(add3(line.at(-1), away, (cos(angle) * long) / cuts), [0, 1, 0], (sin(angle) * long) / cuts));
  const at = (u) => {
    const x = max(0, min(1, u)) * cuts;
    const i = min(cuts - 1, x | 0);
    return add3(line[i], add3(line[i + 1], line[i], -1), x - i);
  };
  /** at a right angle to it, away from the ground */
  const upAt = (u) => {
    const angle = angles[min(cuts - 1, max(0, u * cuts) | 0)];
    return add3([0, cos(angle), 0], away, -sin(angle));
  };
  const look = (u, more = 0) => ({
    ...{ part, lamp: 1, phase },
    flex: hard ? 0 : stiff + (1 - stiff) * 0.55 * u * u + more,
    shade: shade * (0.45 + 0.55 * u),
  });
  /** a point beside its middle. far: how far, way: -1 or 1, ahead: toward the tip */
  const beside = (u, way, far, ahead = 0) => {
    const angle = angles[min(cuts - 1, max(0, u * cuts) | 0)];
    const place = add3(add3(at(u), side, way * far * cos(fold)), upAt(u), -far * sin(fold));
    return add3(add3(place, away, cos(angle) * ahead), [0, 1, 0], sin(angle) * ahead);
  };
  const normalAt = (u, way) => unit3(add3(upAt(u), side, way * 0.45));

  if (!pairs || !s.fine) return blade(s, { steps: s.pick(9, 6, 3, 2), at, upAt, beside, normalAt, look, wide });
  // a ladder of leaflets: each one stands on a piece of the middle line, so there are no gaps between them
  const count = Math.ceil(pairs * s.pick(1, 0.7, 0.36, 0));
  const step = 0.93 / count;
  let here = s.corner(at(0.07), upAt(0.07), 0.07, 0, look(0.07));
  s.thread(
    (u) => at(u * 0.96),
    (u) => 0.011 * long * (1 - 0.85 * u),
    s.pick(12, 7, 4, 2),
    (u) => ({ ...look(u), lamp: 0.12 }),
  );
  for (let i = 0; i < count; i++) {
    const [u, next] = [0.07 + i * step, 0.07 + (i + 1) * step];
    const last = here;
    here = s.corner(at(next), upAt(next), next, 0, look(next));
    const far = wide * outline(u + step / 2);
    for (const way of [-1, 1]) {
      const tip = s.corner(beside(next, way, far, far * sweep), normalAt(u, way), u + step / 2, way, look(u, 0.02));
      if (s.fine < 3) {
        s.triangles(last, here, tip);
        continue;
      }
      // close by they are rounder: wide in the middle and pointed at the end
      const low = s.corner(beside(u - step * 0.12, way, far * 0.52, far * sweep * 0.45), normalAt(u, way), u, way * 0.5, look(u));
      const high = s.corner(beside(next, way, far * 0.56, far * sweep * 0.5), normalAt(u, way), next, way * 0.5, look(u));
      s.triangles(last, low, tip, last, tip, high, last, high, here);
    }
  }
}

/** a leaf without leaflets, three corners across: its middle is a fold */
function blade(s, { steps, at, upAt, beside, normalAt, look, wide }) {
  const first = s.corner(at(0), upAt(0), 0, 0, look(0));
  for (let i = 1; i < steps; i++) {
    const u = i / steps;
    for (const way of [-1, 0, 1]) s.corner(way ? beside(u, way, wide * outline(u)) : at(u), normalAt(u, way), u, way, look(u));
    const k = first + 1 + (i - 1) * 3;
    if (i === 1) s.triangles(first, k, k + 1, first, k + 1, k + 2);
    else s.triangles(k - 3, k, k + 1, k - 3, k + 1, k - 2, k - 2, k + 1, k + 2, k - 2, k + 2, k - 1);
  }
  const tip = s.corner(at(1), upAt(1), 1, 0, look(1));
  s.triangles(tip - 3, tip, tip - 2, tip - 2, tip, tip - 1);
}
