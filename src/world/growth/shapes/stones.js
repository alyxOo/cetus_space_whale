// What does not live and grows all the same: crystals, ice and salt, and the lanterns of a city.
import { cos, max, min, sin, TAU } from '../../../core/math.js';
import { add3, PART, unit3, wayThrough } from '../shape.js';
import { dice, frond, GOLDEN, lampAt } from './parts.js';

/** @typedef {import('../shape.js').Shape} Shape */
/** @typedef {import('../shape.js').Point} Point */

/** two directions across a third one */
function acrossOf(way) {
  const side = unit3([way[1], -way[0], 0.0001]);
  const over = /** @type {Point} */ ([
    side[1] * way[2] - side[2] * way[1],
    side[2] * way[0] - side[0] * way[2],
    side[0] * way[1] - side[1] * way[0],
  ]);
  return { side, over };
}
/**
 * A column with flat sides and a pointed end. Its edges are sharp, so every side has corners of its own. u runs from its foot to its point, v from one edge of a
 * side to the next, from 0 to 1
 * @param {Shape} s
 * @param {{ from: Point, way: Point, long: number, wide: number, sides: number, point: number, look: import('../shape.js').Look, turn?: number }} stone point: how much
 *   of its length is the pointed end. wide: its radius
 */
function column(s, { from, way, long, wide, sides, point, look, turn = 0 }) {
  const { side, over } = acrossOf(way);
  const tip = add3(from, way, long);
  // no crystal is regular: each side has its own distance from the middle
  const corner = (k, high, slim) => {
    const a = turn + (k / sides) * TAU;
    const r = wide * slim * (1 + 0.22 * (dice((k % sides) + look.phase * 50) - 0.5));
    return add3(add3(add3(from, way, high), side, cos(a) * r), over, sin(a) * r);
  };
  const shoulder = long * (1 - point);
  for (let k = 0; k < sides; k++) {
    const own = shoulder * (1 - 0.1 * dice(k + look.phase * 31));
    const next = shoulder * (1 - 0.1 * dice(((k + 1) % sides) + look.phase * 31));
    const [a, b] = [corner(k, 0, 0.82), corner(k + 1, 0, 0.82)];
    const [c, d] = [corner(k, own, 1), corner(k + 1, next, 1)];
    const cross = (p, q, r) => {
      const [e, f] = [add3(q, p, -1), add3(r, p, -1)];
      return unit3([e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]);
    };
    const flat = cross(a, b, c);
    const steep = cross(c, d, tip);
    const shade = (u) => ({ ...look, shade: 0.35 + 0.65 * min(1, u * 1.7) });
    if (point < 1) {
      const n = s.corner(a, flat, 0, 0, shade(0));
      s.corner(b, flat, 0, 1, shade(0));
      s.corner(c, flat, own / long, 0, shade(own / long));
      s.corner(d, flat, next / long, 1, shade(next / long));
      s.triangles(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
    const m = s.corner(c, steep, own / long, 0, shade(own / long));
    s.corner(d, steep, next / long, 1, shade(next / long));
    s.corner(tip, steep, 1, 0.5, shade(1));
    s.triangles(m, m + 1, m + 2);
  }
}

/** A cluster of six sided crystals, clear enough to look into */
export function crystals(/** @type {Shape} */ s) {
  const count = s.pick(13, 10, 7, 4);
  for (let i = 0; i < count; i++) {
    const k = i / count;
    const lean = i ? 0.22 + 0.75 * k + 0.2 * dice(i) : 0.06;
    const a = i * GOLDEN + 0.3;
    const long = i ? (0.8 - 0.55 * k) * (0.75 + 0.45 * dice(i + 5)) : 1.03;
    column(s, {
      from: [cos(a) * 0.12 * Math.sqrt(k), -0.06, sin(a) * 0.12 * Math.sqrt(k)],
      way: unit3([cos(a) * lean, 1, sin(a) * lean]),
      long,
      wide: 0.036 + 0.062 * long * (0.7 + 0.5 * dice(i + 1)),
      sides: s.pick(6, 6, 6, 4),
      point: 0.17 + 0.12 * dice(i + 2),
      turn: dice(i + 3),
      look: { part: PART.crystal, flex: 0, phase: dice(i + 7), lamp: 1 },
    });
  }
}

/** Needles of ice, thin and sharp */
export function iceNeedles(/** @type {Shape} */ s) {
  const count = s.pick(34, 23, 12, 5);
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count;
    const lean = 0.05 + 1.3 * k * (0.6 + 0.7 * dice(i));
    const a = i * GOLDEN;
    const long = (1 - 0.72 * k) * (0.62 + 0.5 * dice(i + 4));
    column(s, {
      from: [cos(a) * 0.09 * k, -0.05, sin(a) * 0.09 * k],
      way: unit3([cos(a) * lean, 1, sin(a) * lean]),
      long,
      wide: s.pick(0.019, 0.021, 0.029, 0.046) * (0.7 + 0.7 * long),
      sides: s.pick(6, 5, 3, 3),
      point: s.pick(0.72, 0.72, 1, 1),
      look: { part: PART.ice, flex: 0, phase: dice(i + 7), lamp: 1 },
    });
  }
}

/** A frost flower: feathers of ice that have grown out of the frozen ground in one night */
export function frostFlower(/** @type {Shape} */ s) {
  const count = s.pick(20, 15, 10, 6);
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1);
    frond(s, {
      root: [0, -0.02, 0],
      turn: i * GOLDEN,
      long: 0.95 - 0.35 * k * dice(i),
      rise: 1.45 - 1.15 * k,
      droop: 0.55 * (dice(i + 2) - 0.75),
      wide: 0.13,
      pairs: 22,
      fold: 0.12,
      sweep: 0.75,
      phase: dice(i + 5),
      shade: 1,
      part: PART.frost,
      hard: true,
    });
  }
}

/** Spires that wind and salt have built, as dripstone grows: a tall one and its young, which lean on it, with folds that run down their sides */
export function saltPillar(/** @type {Shape} */ s) {
  const spires = s.pick(6, 5, 4, 3);
  for (let i = 0; i < spires; i++) {
    const high = i ? 0.2 + 0.52 * dice(i + 2) : 1;
    const a = i * GOLDEN + 0.5;
    const out = i ? 0.07 + 0.085 * dice(i) : 0;
    const wide = 0.05 + 0.055 * high;
    const own = dice(i + 7) * 9;
    /** how far a fold stands out there, -1 to 1 */
    const foldAt = (u, v) => cos(v * TAU * 7 + own + 1.3 * sin(u * high * 6 + own));
    const spire = (u, v) => {
      const rings = sin(u * high * 44 + 1.6 * sin(v * TAU * 2 + own)); // where the wind has bitten into softer layers
      const slim = (1 - u) ** 0.8 * (1 + 0.85 * Math.exp(-u * high * 9)) + 0.07 * (1 - u) ** 0.3;
      const r = wide * slim * (1 + 0.17 * foldAt(u, v) + 0.1 * cos(v * TAU * 3 + u * 9 + own) + 0.055 * rings);
      const lean = out * (1 - 0.45 * u); // the young ones lean on the tall one
      return /** @type {Point} */ ([
        cos(a) * lean + 0.035 * sin(u * high * 4 + own) * u + cos(v * TAU) * r,
        -0.05 + (high + 0.05) * u,
        sin(a) * lean + 0.03 * sin(u * high * 5 + own * 2) * u + sin(v * TAU) * r,
      ]);
    };
    s.sheet(
      spire,
      s.pick([30, 35], [18, 21], [9, 10], [5, 5]),
      (u, v) => ({
        ...{ part: PART.salt, flex: 0, phase: dice(i) },
        lamp: s.fine > 1 ? max(0, -foldAt(u, v)) : 0.45,
        shade: 0.42 + 0.3 * u + 0.28 * foldAt(u, v),
      }),
      true,
    );
  }
}

/** Lanterns of paper on a mast that bows under them */
export function lantern(/** @type {Shape} */ s) {
  const arms = 3;
  const mast = wayThrough([
    [0, -0.05, 0],
    [0, 0.3, 0],
    [0.02, 0.62, 0],
    [0.1, 0.9, 0.02],
    [0.26, 0.99, 0.04],
    [0.36, 0.92, 0.05],
  ]);
  const flexAt = (y) => 0.6 * max(0, y) ** 2;
  const pole = (u, v, place) => ({ part: PART.bark, flex: flexAt(place[1]), shade: 0.7, phase: 0.1 });
  s.tube(mast, (u) => 0.0125 * (1.25 - 0.85 * u) * (1 + 0.8 * max(0, 1 - u * 14)), s.pick([18, 7], [10, 5], [6, 3], [3, 3]), pole);
  for (let i = 0; i < arms; i++) {
    const phase = dice(i + 1);
    const long = [0.12, 0.09, 0.075][i];
    let hook = mast(1);
    if (i) {
      // the smaller ones hang from arms of their own
      const root = mast(i === 1 ? 0.42 : 0.3);
      const a = i === 1 ? 2.5 : 4.4;
      const reach = i === 1 ? 0.24 : 0.19;
      const arm = wayThrough([
        root,
        add3(root, [cos(a) * reach * 0.5, 0.075, sin(a) * reach * 0.5]),
        add3(root, [cos(a) * reach, 0.03, sin(a) * reach]),
      ]);
      if (s.fine) s.tube(arm, () => 0.005, s.pick([8, 5], [5, 4], [3, 3], null), pole);
      hook = arm(1);
    }
    const flex = flexAt(hook[1]) + 0.12;
    const top = add3(hook, [0, -1, 0], 0.035);
    if (s.fine > 1)
      s.thread(
        (u) => add3(hook, [0, -1, 0], 0.036 * u),
        () => 0.0016,
        1,
        { part: PART.thread, flex, phase },
      );
    // a ball of paper on ribs, open above and below
    const paper = (u, v) => {
      const a = 0.32 + u * 2.5;
      const r = long * 0.62 * sin(a) * (1 + 0.035 * Math.abs(cos(v * Math.PI * 9)));
      return add3(top, [cos(v * TAU) * r, -long * (0.55 - 0.55 * cos(a)), sin(v * TAU) * r]);
    };
    if (!s.fine) s.ball(add3(top, [0, -1, 0], long * 0.55), long * 0.58, { flex, phase, lamp: 0.62 });
    else
      s.sheet(
        paper,
        s.pick([9, 27], [6, 16], [4, 11], null),
        (u) => ({ part: PART.paper, flex, phase, lamp: 1, shade: 0.6 + 0.4 * u }),
        true,
      );
    if (s.fine > 1) {
      const low = add3(top, [0, -1, 0], long * 1.1);
      s.thread(
        (u) => add3(low, [0, -1, 0], long * 0.7 * u),
        (u) => 0.0022 * (1 + 2 * u),
        2,
        (u) => ({ part: PART.thread, flex: flex + 0.05 * u, phase, lamp: 0.3 }),
      );
      lampAt(s, low, { r: 0.007, long: 1, flex, phase });
    }
  }
}
