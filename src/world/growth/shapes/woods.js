// Trees: two kinds that only grow on invented worlds, palms, and those that you know from home.
import { cos, exp, sin, TAU } from '../../../core/math.js';
import { add3, PART, unit3, wayThrough } from '../shape.js';
import { dice, frond, GOLDEN, lampAt } from './parts.js';

/** @typedef {import('../shape.js').Shape} Shape */
/** @typedef {import('../shape.js').Point} Point */

/** where the leaves of a lotus tree are: the way round the trunk, how far from it, how high, and how large */
const LEAVES = [
  { turn: 0.3, out: 0.03, high: 0.94, wide: 0.215 },
  { turn: 1.4, out: 0.2, high: 0.82, wide: 0.18 },
  { turn: 1.4 + GOLDEN, out: 0.25, high: 0.735, wide: 0.225 },
  { turn: 1.4 + 2 * GOLDEN, out: 0.23, high: 0.655, wide: 0.165 },
  { turn: 1.4 + 3 * GOLDEN, out: 0.3, high: 0.575, wide: 0.205 },
  { turn: 1.4 + 4 * GOLDEN, out: 0.24, high: 0.47, wide: 0.135 },
];
const THREADS = 7; // hang from the rim of each

/** Umbrellas as large as rooms on a slender trunk, each of them one single leaf with veins, and from their rims hang threads with lights */
export function lotusTree(/** @type {Shape} */ s) {
  const trunk = wayThrough([
    [0, -0.1, 0],
    [0.004, 0, 0],
    [0.03, 0.22, -0.02],
    [-0.012, 0.46, 0.018],
    [0.012, 0.68, 0.01],
    [0.02, 0.92, 0],
  ]);
  const girth = (u) => 0.027 * (1 - u * 0.76) * (1 + 1.7 * exp(-u * 11));
  s.tube(
    trunk,
    (u, v) => girth(u) * (1 + 0.34 * exp(-u * 8) * cos(v * TAU * 5)),
    s.pick([18, 15], [9, 8], [4, 4], [2, 3]),
    (u, v, place) => ({
      part: PART.bark,
      shade: 0.4 + 0.4 * (1 - place[1]),
      lamp: 1,
      phase: 0.5,
    }),
  );
  LEAVES.forEach((leaf, number) => lotusLeaf(s, trunk, leaf, number));
}

function lotusLeaf(s, trunk, { turn, out, high, wide }, number) {
  const phase = (number * 0.618) % 1;
  const away = [cos(turn), 0, sin(turn)];
  const root = trunk((high - 0.15) / 1.02 + 0.09); // where its stalk leaves the trunk
  const middle = [trunk(0.95)[0] * 0.6 + away[0] * out, high, away[2] * out];
  // the farther out, the more it leans away from the trunk
  const up = unit3([away[0] * out * 1.1, 1, away[2] * out * 1.1]);
  const side = unit3([up[1], -up[0], 0]);
  const over = [side[1] * up[2] - side[2] * up[1], side[2] * up[0] - side[0] * up[2], side[0] * up[1] - side[1] * up[0]];
  const flex = high ** 1.7;

  /** a point of the leaf. u: from its middle to its rim, v: around it */
  const at = (u, v) => {
    const a = v * TAU;
    const wave = cos(a * 3 + number * 1.7) * 0.5 + cos(a * 5 + number) * 0.45 + cos(a * 9 + number * 2.3) * 0.25;
    const r = wide * u * (1 + 0.09 * u * u * wave);
    // a dome with a hollow in its middle, where the stalk is, and a rim that hangs down in folds
    const y = wide * (0.34 * (1 - u * u) - 0.15 * exp(-((u / 0.17) ** 2)) - 0.12 * u ** 5 + 0.1 * u ** 3 * wave);
    return add3(add3(add3(middle, side, cos(a) * r), over, sin(a) * r), up, y);
  };
  const open = number ? 0.35 + 0.55 * high : 1; // the leaves below lie in the shade of those above
  const look = (u) => ({ part: PART.leaf, flex, shade: (0.45 + 0.55 * u) * open, lamp: 1, phase });
  if (!s.fine) return s.fan(at, 7, look, true);
  s.sheet(at, s.pick([7, 36], [5, 18], [2, 9], null), look, true);

  if (number) {
    const bend = add3(add3(root, away, out * 0.5), [0, 1, 0], 0.03);
    const stalk = wayThrough([root, bend, add3(middle, up, wide * 0.17)]);
    s.tube(
      stalk,
      (u) => 0.0095 * (1.2 - 0.6 * u),
      s.pick([8, 8], [4, 5], [2, 3], [1, 3]),
      (u, v, place) => ({
        part: PART.bark,
        flex: Math.max(0, place[1]) ** 1.7,
        shade: 0.4,
        phase,
      }),
    );
  }
  for (let i = 0; i < THREADS; i++) {
    const own = (phase + i * 0.137) % 1;
    const from = at(0.985, (i + 0.35 * sin(i * 2.7 + number)) / THREADS);
    const long = (0.045 + 0.1 * dice(i + number * 9) ** 2) * (wide / 0.2);
    if (s.fine < 2 && i % 3) continue;
    if (s.fine > 1)
      s.thread(
        (u) => add3(from, [0, -1, 0], long * u),
        () => 0.0008,
        2,
        (u) => ({ part: PART.thread, flex: flex + 0.06 * u, lamp: 0.2 + 0.5 * u, phase: own }),
      );
    lampAt(s, add3(from, [0, -1, 0], long), { r: 0.0042, long: 1.9, flex: flex + 0.06, phase: own });
  }
}

/** A tree fern: a trunk with the scars of old leaves, and a fountain of long fronds with lights at their tips */
export function plumeTree(/** @type {Shape} */ s) {
  const top = 0.7;
  const trunk = wayThrough([
    [0, -0.08, 0],
    [0.01, 0.02, 0],
    [0.055, 0.3, 0.02],
    [0.03, 0.54, 0.03],
    [0, top, 0.01],
  ]);
  const steps = s.pick([26, 10], [10, 7], [4, 4], [2, 3]);
  s.tube(
    trunk,
    (u) => (0.026 - 0.011 * u) * (1 + 0.8 * exp(-u * 12) + 0.14 * cos(u * 70) + 0.35 * exp(-(((u - 0.97) / 0.06) ** 2))),
    steps,
    (u) => ({
      part: PART.bark,
      shade: 0.75 - 0.35 * u,
      phase: 0.3,
    }),
  );
  const count = s.pick(17, 15, 12, 8);
  const root = trunk(1);
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1); // from the young ones, which stand upright, to the old ones, which hang
    frond(s, {
      root: add3(root, [0, -1, 0], 0.02 * k),
      turn: i * GOLDEN,
      long: 0.42 + 0.12 * sin(k * 3) + 0.05 * dice(i),
      rise: 1.28 - 1.05 * k,
      droop: 1.35 + 0.5 * k,
      wide: 0.075,
      pairs: s.pick(24, 24, 0, 0),
      phase: dice(i + 3),
      stiff: top ** 1.7,
      shade: 1 - 0.5 * k,
    });
  }
}

/** A palm bows over its shore, with a few shining nuts under its crown */
export function palm(/** @type {Shape} */ s) {
  const trunk = wayThrough([
    [0, -0.07, 0],
    [0.02, 0.02, 0],
    [0.13, 0.27, 0.01],
    [0.2, 0.55, 0.02],
    [0.21, 0.8, 0.02],
  ]);
  const thick = (u) => (0.021 - 0.009 * u) * (1 + 0.9 * exp(-u * 16) + 0.1 * cos(u * 95));
  s.tube(trunk, thick, s.pick([30, 9], [10, 6], [5, 4], [3, 3]), (u) => ({ part: PART.bark, shade: 0.9 - 0.4 * u, phase: 0.2 }));
  const root = trunk(1);
  const count = s.pick(15, 13, 10, 7);
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1);
    frond(s, {
      root: add3(root, [0, -1, 0], 0.012 * k),
      turn: i * GOLDEN,
      long: 0.36 + 0.09 * sin(k * 3) + 0.05 * dice(i + 5),
      rise: 1.2 - 1.35 * k,
      droop: 1.25 + 0.35 * dice(i),
      wide: 0.1,
      pairs: s.pick(26, 22, 12, 0),
      fold: 0.7,
      sweep: 0.75,
      phase: dice(i + 9),
      stiff: 0.8 ** 1.7,
      shade: 1 - 0.45 * k,
    });
  }
  for (let i = 0; i < s.pick(5, 4, 2, 1); i++) {
    const a = i * GOLDEN;
    lampAt(s, add3(root, [cos(a) * 0.028, -0.035 - 0.012 * (i % 2), sin(a) * 0.028]), { r: 0.016, long: 1.25, flex: 0.68, phase: dice(i) });
  }
}

/** where the crown of a leafy tree has its clouds of leaves, and how large they are */
const CLUMPS = [
  { at: [0.02, 0.84, 0.01], wide: 0.19 },
  { at: [0.2, 0.7, 0.06], wide: 0.17 },
  { at: [-0.16, 0.72, 0.13], wide: 0.175 },
  { at: [-0.1, 0.68, -0.19], wide: 0.16 },
  { at: [0.12, 0.66, -0.17], wide: 0.15 },
  { at: [0.05, 0.6, 0.21], wide: 0.14 },
];
/** A tree with a crown of many small leaves, as at home */
export function leafTree(/** @type {Shape} */ s) {
  const trunk = wayThrough([
    [0, -0.07, 0],
    [0, 0.02, 0],
    [0.015, 0.25, 0.01],
    [0, 0.5, 0],
    [0.02, 0.8, 0.01],
  ]);
  const thick = (u, v) => 0.03 * (1 - 0.8 * u) * (1 + 1.1 * exp(-u * 14) * (1 + 0.4 * cos(v * TAU * 4)));
  s.tube(trunk, thick, s.pick([14, 10], [7, 6], [3, 4], [2, 3]), { part: PART.bark, shade: 0.5, phase: 0.2 });
  CLUMPS.forEach(({ at: middle, wide }, number) => {
    const phase = dice(number);
    if (number && s.fine) {
      const root = trunk(0.42 + 0.05 * number);
      const bough = wayThrough([root, add3(add3(root, [middle[0], 0, middle[2]], 0.5), [0, 1, 0], 0.06), /** @type {Point} */ (middle)]);
      s.tube(bough, (u) => 0.013 * (1 - 0.6 * u), s.pick([5, 6], [3, 4], [2, 3], null), { part: PART.bark, shade: 0.35, phase });
    }
    clump(s, /** @type {Point} */ (middle), wide, { phase, number });
  });
}
/** a cloud of leaves: a lumpy ball, and close by single leaves that stand out from it */
function clump(s, middle, wide, { phase, number }) {
  const toward = (u, v) => /** @type {Point} */ ([sin(u * Math.PI) * cos(v * TAU), cos(u * Math.PI), sin(u * Math.PI) * sin(v * TAU)]);
  const bumps = ([x, y, z]) => 0.1 * sin(x * 7 + number * 2) * sin(z * 6 + number) + 0.09 * sin(y * 8 + x * 5 + number * 3);
  const at = (u, v, more = 1) => {
    const d = toward(u, v);
    const r = wide * more * (1 + bumps(d)) * (d[1] < 0 ? 0.86 : 1);
    return add3(middle, [d[0] * r, d[1] * r * 0.82, d[2] * r]);
  };
  const look = (u, more = 0) => ({
    part: PART.foliage,
    flex: middle[1] ** 1.7 + more,
    phase,
    lamp: 1,
    shade: 0.28 + 0.72 * (1 - u) ** 0.8,
  });
  const inner = s.fine > 1 ? 0.9 : 1;
  s.sheet(
    (u, v) => at(u, v, inner),
    s.pick([8, 14], [6, 10], [4, 7], [2, 5]),
    (u) => look(u),
  );
  const leaves = s.pick(150, 46, 0, 0);
  for (let i = 0; i < leaves; i++) {
    const u = Math.acos(1 - (1.86 * (i + 0.5)) / leaves) / Math.PI;
    const v = (i * 0.618034) % 1;
    const d = toward(u, v);
    const size = wide * (s.fine > 2 ? 0.17 : 0.27) * (0.7 + 0.6 * dice(i));
    const place = at(u, v, 0.9 + 0.1 * dice(i + 5));
    const across = unit3([-d[2] + 0.3 * (dice(i + 1) - 0.5), 0.9 * (dice(i + 2) - 0.5), d[0]]);
    const out = unit3(add3(d, [dice(i + 3) - 0.5, -0.35, dice(i + 4) - 0.5], 0.9));
    const normal = unit3(add3(d, [0, 1, 0], 0.5));
    const own = look(u, 0.01);
    const k = s.corner(place, normal, 0, 0, own);
    s.corner(add3(add3(place, out, size * 0.5), across, size * 0.36), normal, 0.5, 1, own);
    s.corner(add3(add3(place, out, size * 0.5), across, -size * 0.36), normal, 0.5, -1, own);
    s.corner(add3(place, out, size), normal, 1, 0, own);
    s.triangles(k, k + 1, k + 3, k, k + 3, k + 2);
  }
}

/** A fir with branches in tiers that hang down a little */
export function fir(/** @type {Shape} */ s) {
  const trunk = (u) => /** @type {Point} */ ([0, -0.06 + 1.04 * u, 0]);
  s.tube(trunk, (u) => 0.018 * (1 - 0.92 * u), s.pick([6, 7], [4, 5], [2, 3], [1, 3]), { part: PART.bark, shade: 0.4, phase: 0.2 });
  const tiers = s.pick(12, 11, 7, 4);
  for (let i = 0; i < tiers; i++) {
    const k = (i + 0.5) / tiers;
    const high = 0.14 + 0.82 * k;
    const reach = 0.21 * (1 - k) ** 0.8 + 0.02;
    if (s.fine < 2) {
      // from afar every tier is a skirt with a ragged rim
      const skirt = (u, v) => {
        const r = reach * u * (1 + 0.2 * u * cos(v * TAU * 5 + i * 2));
        return /** @type {Point} */ ([cos(v * TAU) * r, high + 0.42 * reach * (1 - u) + (0.9 / tiers) * (1 - u), sin(v * TAU) * r]);
      };
      s.sheet(
        skirt,
        s.pick(null, null, [1, 10], [1, 6]),
        (u) => ({ part: PART.foliage, flex: high ** 1.7, shade: 0.35 + 0.65 * u, phase: k }),
        true,
      );
      continue;
    }
    const branches = s.pick(9, 7, 0, 0);
    for (let j = 0; j < branches; j++)
      frond(s, {
        root: trunk((high + 0.06) / 1.04 + 0.02 * (j % 2)),
        turn: i * 1.1 + (j / branches) * TAU,
        long: reach * (1 + 0.25 * dice(i * 9 + j)),
        rise: 0.25 - 0.3 * (1 - k),
        droop: 0.75,
        wide: 0.034 * (1.1 - 0.4 * k),
        pairs: s.pick(4, 0, 0, 0),
        fold: 0.55,
        sweep: 0.7,
        phase: k,
        stiff: high ** 1.7,
        shade: 0.6 + 0.4 * k,
      });
  }
}
