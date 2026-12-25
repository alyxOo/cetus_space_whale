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

const LARGE = 0.01; // shares of the height of a plant. Whatever is smaller is always drawn as a round light

/**
 * A drop that shines, longer than it is wide. From farther away it is only a round light. r: its radius, long: how many times as high as wide
 * @param {Shape} s @param {Point} at
 * @param {{ r: number, long?: number, flex: number, phase: number, lamp?: number }} look
 */
export function lampAt(s, [x, y, z], { r, long = 1.6, flex, phase, lamp = 1 }) {
  if (s.fine < 3 || r < LARGE) return s.ball([x, y, z], r * (0.5 + 0.5 * long) * 1.15, { flex, phase, lamp });
  const outline = (u, v) => {
    const a = u * Math.PI;
    const wide = r * sin(a) * (0.62 + 0.38 * u); // pointed above, round below
    return /** @type {Point} */ ([x + cos(v * TAU) * wide, y + cos(a) * r * long, z + sin(v * TAU) * wide]);
  };
  s.sheet(outline, [6, 9], (u) => ({ part: PART.lamp, flex, lamp, phase, shade: 0.6 + 0.4 * u }));
}

/** the outline of a long leaf along its length, 0 to 1: narrow at its root and pointed at its tip */
const outline = (u) => 0.1 + 0.9 * sin(Math.PI * min(1, 0.08 + 0.88 * max(0, u) ** 0.75)) ** 0.85;

/**
 * One long leaf that rises, arches over and hangs down at its end. If it is a feather it has leaflets on both sides, which the shader cuts out of it, see
 * skins.js. Else it is one blade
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
 * @param {number} [leaf.pieces]  into how many pieces it is cut along its length, compared with a large leaf
 */
export function frond(s, leaf) {
  const { root, turn, long, rise, droop, wide, phase, pairs = 0, fold = 0.45, sweep = 0.4 } = leaf;
  const { stiff = 0, shade = 1, part = pairs ? PART.feather : PART.frond, hard = false, pieces = 1 } = leaf;
  const away = /** @type {Point} */ ([cos(turn), 0, sin(turn)]);
  const side = /** @type {Point} */ ([-sin(turn), 0, cos(turn)]);
  const isFeather = pairs > 0 && s.fine > 0;
  const steps = max(2, Math.round(pieces * (isFeather ? s.pick(11, 8, 5, 0) : s.pick(9, 6, 3, 2))));
  const across = isFeather && s.fine > 2 ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1];
  // whole pairs, and behind the point how far the leaflets are swept, as a share of the length of the leaf
  const lamp = isFeather ? pairs + min(0.9, (sweep * wide) / long) : pairs ? 0 : 1;

  /** its middle line, bent more and more, and the way it runs @type {{ place: Point, angle: number }[]} */
  const line = [{ place: root, angle: rise }];
  for (let i = 0; i < steps; i++) {
    const angle = rise - droop * ((i + 0.5) / steps) ** 1.3;
    const place = add3(add3(line[i].place, away, (cos(angle) * long) / steps), [0, 1, 0], (sin(angle) * long) / steps);
    line.push({ place, angle: rise - droop * ((i + 1) / steps) ** 1.3 });
  }
  const look = (u) => ({
    ...{ part, lamp, phase },
    flex: hard ? 0 : stiff + (1 - stiff) * 0.55 * u * u,
    shade: shade * (0.45 + 0.55 * u),
  });
  line.forEach(({ place, angle }, i) => {
    const u = i / steps;
    const up = add3([0, cos(angle), 0], away, -sin(angle)); // at a right angle to it, away from the ground
    const isEnd = i === 0 || i === steps;
    for (const way of isEnd ? [0] : across) {
      const far = wide * outline(u) * way;
      const down = fold * (0.55 + 0.45 * Math.abs(way)); // the farther from the middle, the more it hangs
      const at = add3(add3(place, side, far * cos(down)), up, -Math.abs(far) * sin(down));
      s.corner(at, unit3(add3(up, side, way * (0.25 + 0.5 * fold))), u, way, look(u));
    }
  });
  join(s, steps, across.length);
}
/** the triangles between the rows of a leaf that has just been drawn: one corner at each end, and so many in each row between them */
function join(s, steps, wide) {
  const tip = s.count() - 1;
  const first = tip - 1 - (steps - 1) * wide;
  const row = (i) => first + 1 + (i - 1) * wide;
  for (let k = 0; k < wide - 1; k++) {
    s.triangles(first, row(1) + k, row(1) + k + 1);
    for (let i = 1; i < steps - 1; i++) {
      const [a, b] = [row(i) + k, row(i + 1) + k];
      s.triangles(a, b, b + 1, a, b + 1, a + 1);
    }
    s.triangles(row(steps - 1) + k, tip, row(steps - 1) + k + 1);
  }
}
