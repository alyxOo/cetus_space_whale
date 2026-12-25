// The trees of invented worlds.
import { cos, exp, sin, TAU } from '../../../core/math.js';
import { add3, PART, unit3, wayThrough } from '../shape.js';

/** @typedef {import('../shape.js').Shape} Shape */

const GOLDEN = 2.39996; // radians. Leaves that follow each other by this angle never stand above each other

/** where the leaves of a lotus tree are: the way round the trunk, how far from it, how high, and how large */
const LEAVES = [
  { turn: 0.3, out: 0.02, high: 0.945, wide: 0.235 },
  { turn: 1.4, out: 0.2, high: 0.8, wide: 0.205 },
  { turn: 1.4 + GOLDEN, out: 0.23, high: 0.735, wide: 0.225 },
  { turn: 1.4 + 2 * GOLDEN, out: 0.25, high: 0.665, wide: 0.2 },
  { turn: 1.4 + 3 * GOLDEN, out: 0.29, high: 0.59, wide: 0.215 },
  { turn: 1.4 + 4 * GOLDEN, out: 0.27, high: 0.5, wide: 0.16 },
];

/** Umbrellas as large as rooms on a slender trunk, each of them one single leaf with veins, and from their rims hang threads with lights */
export function lotusTree(/** @type {Shape} */ s) {
  const trunk = wayThrough([
    [0, -0.1, 0],
    [0.004, 0, 0],
    [0.03, 0.22, -0.02],
    [-0.012, 0.46, 0.018],
    [0.012, 0.68, 0.01],
    [0.02, 0.93, 0],
  ]);
  const girth = (u) => 0.03 * (1 - u * 0.74) * (1 + 1.5 * exp(-u * 11));
  s.tube(
    trunk,
    (u, v) => girth(u) * (1 + 0.32 * exp(-u * 9) * cos(v * TAU * 5)),
    s.pick([11, 10], [4, 5], [2, 3]),
    (u, v, place) => ({
      part: PART.bark,
      shade: 0.45 + 0.35 * (1 - place[1]),
      phase: 0.5,
    }),
  );
  LEAVES.forEach((leaf, number) => lotusLeaf(s, trunk, leaf, number));
}

function lotusLeaf(s, trunk, { turn, out, high, wide }, number) {
  const phase = (number * 0.618) % 1;
  const away = [cos(turn), 0, sin(turn)];
  const root = trunk((high - 0.14) / 1.03 + 0.09); // where its stalk leaves the trunk
  const middle = [trunk(0.95)[0] * 0.6 + away[0] * out, high, away[2] * out];
  // the farther out, the more it leans away from the trunk
  const up = unit3([away[0] * out * 0.9, 1, away[2] * out * 0.9]);
  const side = unit3([up[1], -up[0], 0]);
  const over = [side[1] * up[2] - side[2] * up[1], side[2] * up[0] - side[0] * up[2], side[0] * up[1] - side[1] * up[0]];
  const flex = high ** 1.7;

  /** a point of the leaf. u: from its middle to its rim, v: around it */
  const at = (u, v) => {
    const a = v * TAU;
    const wave = cos(a * 5 + number) * 0.6 + cos(a * 8 + number * 2.3) * 0.4;
    const r = wide * u * (1 + 0.05 * u * u * wave);
    // a dome with a hollow in its middle, where the stalk is, and a rim that hangs down in folds
    const y = wide * (0.3 * (1 - u * u) - 0.13 * exp(-((u / 0.16) ** 2)) - 0.1 * u ** 5 + 0.07 * u ** 3 * wave);
    return add3(add3(add3(middle, side, cos(a) * r), over, sin(a) * r), up, y);
  };
  s.sheet(at, s.pick([6, 24], [2, 10], [1, 6]), (u) => ({ part: PART.leaf, flex, shade: 0.55 + 0.45 * u, lamp: 1, phase }), true);

  if (number && s.fine) {
    const bend = add3(add3(root, away, out * 0.45), [0, 1, 0], 0.035);
    const stalk = wayThrough([root, bend, add3(middle, up, wide * 0.16)]);
    const pieces = s.pick([4, 5], [2, 3], [1, 3]);
    s.tube(
      stalk,
      (u) => 0.0105 * (1.15 - 0.55 * u),
      pieces,
      (u, v, place) => ({ part: PART.bark, flex: place[1] ** 1.7, shade: 0.4, phase }),
    );
  }
  if (s.fine < 2) return;
  // threads hang from the rim, each with a light at its end
  const count = 8;
  for (let i = 0; i < count; i++) {
    const v = (i + 0.35 * sin(i * 2.7 + number)) / count;
    const from = at(0.985, v);
    const long = (0.055 + 0.075 * ((i * 0.618 + number * 0.27) % 1)) * (wide / 0.2);
    const tip = add3(from, [0, -1, 0], long);
    const own = (phase + i * 0.137) % 1;
    const hang = (u) => ({ part: PART.thread, flex: flex + 0.05 * u, lamp: 0.25 + 0.5 * u, phase: own });
    s.thread(
      (u) => add3(from, [0, -1, 0], long * u),
      () => 0.0011,
      3,
      hang,
    );
    drop(s, tip, 0.0062, { flex: flex + 0.05, phase: own });
  }
}

/** a small light, longer than it is wide */
function drop(s, [x, y, z], r, look) {
  const point = (a, b, c) =>
    s.corner([x + a * r, y + b * r * 1.7, z + c * r], unit3([a, b * 0.6, c]), 0, 0, { part: PART.lamp, lamp: 1, ...look });
  const [top, low, left, right, front, back] = [
    point(0, 1, 0),
    point(0, -1, 0),
    point(-1, 0, 0),
    point(1, 0, 0),
    point(0, 0, 1),
    point(0, 0, -1),
  ];
  for (const [a, b] of [
    [left, front],
    [front, right],
    [right, back],
    [back, left],
  ])
    s.triangles(top, a, b, low, b, a);
}
