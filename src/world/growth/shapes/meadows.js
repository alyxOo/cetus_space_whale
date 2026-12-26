// What grows low: ferns, bells and grass, reeds of glass, flowers of embers, and mushrooms that shine.
import { cos, exp, max, min, sin, TAU } from '../../../core/math.js';
import { add3, PART, wayThrough } from '../shape.js';
import { dice, frond, GOLDEN, lampAt } from './parts.js';

/** @typedef {import('../shape.js').Shape} Shape */
/** @typedef {import('../shape.js').Point} Point */

/** A fern in the shade of the trees */
export function fern(/** @type {Shape} */ s) {
  const count = s.pick(13, 11, 8, 5);
  for (let i = 0; i < count; i++) {
    const k = dice(i + 20);
    frond(s, {
      root: [0, -0.03, 0],
      turn: i * GOLDEN,
      long: 1.15 + 0.4 * k,
      rise: 1.38 - 0.55 * k,
      droop: 1.6 + 0.4 * dice(i),
      wide: 0.24,
      pairs: 26,
      sweep: 0.3,
      phase: k,
    });
  }
}

/** Bells of light that hang in a row from stalks that bow under them */
export function glowBells(/** @type {Shape} */ s) {
  const stalks = s.pick(4, 3, 3, 2);
  for (let i = 0; i < stalks; i++) {
    const turn = i * GOLDEN + 0.4;
    const high = 1 - 0.18 * i;
    const reach = 0.34 + 0.12 * dice(i + 2);
    const [x, z] = [cos(turn), sin(turn)];
    const stalk = wayThrough([
      [0, -0.04, 0],
      [x * 0.05, high * 0.52, z * 0.05],
      [x * reach * 0.48, high * 0.93, z * reach * 0.48],
      [x * reach * 1.05, high * 0.86, z * reach * 1.05],
      [x * reach * 1.5, high * 0.62, z * reach * 1.5],
    ]);
    const flexAt = (place) => 1.15 * max(0, place[1]) ** 1.4 + 0.1;
    s.tube(
      stalk,
      (u) => 0.011 * (1.2 - u),
      s.pick([12, 5], [8, 3], [5, 2], [3, 2]),
      (u, v, place) => ({ part: PART.bark, flex: flexAt(place), shade: 0.8 }),
    );
    const bells = s.pick(5, 5, 4, 2);
    for (let k = 0; k < bells; k++) {
      const u = 0.5 + (0.5 * (k + 0.6)) / bells;
      const from = stalk(u);
      const size = 0.066 * (1.25 - 0.62 * ((k + 0.5) / bells));
      const phase = dice(k * 3 + i * 11);
      if (!s.fine) {
        s.ball(add3(from, [0, -1, 0], size), size * 0.85, { flex: flexAt(from), phase, lamp: 0.8 });
        continue;
      }
      // narrow at its top, then round, and its rim turns outward
      const bell = (a, b) => {
        const w = size * (0.78 * sin(min(1, a * 1.5) * 1.5) ** 0.8 + 0.42 * max(0, a - 0.62) ** 1.3 * (1 + 0.35 * cos(b * TAU * 6)));
        return /** @type {Point} */ ([from[0] + cos(b * TAU) * w, from[1] - size * (0.25 + 1.65 * a), from[2] + sin(b * TAU) * w]);
      };
      s.sheet(
        bell,
        s.pick([6, 12], [4, 8], [2, 6], null),
        (a) => ({ part: PART.petal, flex: flexAt(from), phase, lamp: 0.25 + 0.75 * a, shade: 0.75 }),
        true,
      );
    }
    if (s.fine < 2) continue;
    for (const way of [0, 1])
      frond(s, {
        root: [0, -0.02, 0],
        turn: turn + 0.7 + way * 2.2,
        long: 0.62,
        rise: 1.25 - 0.3 * way,
        droop: 1.5,
        wide: 0.05,
        phase: dice(i + way),
      });
  }
}

/** A tuft of grass, and among it a few stalks with seeds that shine */
export function grass(/** @type {Shape} */ s) {
  const blades = s.pick(34, 20, 9, 4);
  for (let i = 0; i < blades; i++) {
    const k = dice(i * 3 + 2);
    const foot = 0.2 * dice(i + 31);
    frond(s, {
      root: [foot * cos(i * 4.1), -0.03, foot * sin(i * 4.1)],
      turn: i * GOLDEN,
      long: 0.42 + 0.62 * k,
      rise: 1.53 - 0.42 * dice(i),
      droop: 0.3 + 1.5 * dice(i + 9) ** 1.3,
      wide: s.pick(0.0125, 0.0165, 0.029, 0.052),
      fold: 0.35,
      phase: k,
    });
  }
  const stalks = s.pick(4, 3, 1, 0);
  for (let i = 0; i < stalks; i++) {
    const [x, z] = [cos(i * GOLDEN + 1), sin(i * GOLDEN + 1)];
    const high = 1.05 - 0.13 * i;
    const lean = 0.14 + 0.16 * dice(i + 3);
    const way = wayThrough([
      [x * 0.04, 0, z * 0.04],
      [x * lean * 0.3, high * 0.55, z * lean * 0.3],
      [x * lean, high * 0.95, z * lean],
      [x * lean * 1.7, high, z * lean * 1.7],
    ]);
    s.thread(
      way,
      () => 0.0036,
      s.pick(8, 5, 2, 0),
      (u) => ({ part: PART.thread, flex: u ** 1.6, phase: dice(i), lamp: 0.02 }),
    );
    const seeds = s.pick(11, 7, 2, 0);
    for (let k = 0; k < seeds; k++) {
      const u = 0.66 + (0.34 * (k + 0.5)) / seeds;
      const a = k * GOLDEN;
      const at = add3(way(u), [cos(a) * 0.009, 0, sin(a) * 0.009]);
      s.ball(at, s.pick(0.0075, 0.009, 0.015, 0) * (1.3 - 0.5 * u), { flex: u ** 1.6, phase: dice(i + k * 3), lamp: 0.55 });
    }
  }
}

/** Reeds of glass, hollow and clear, with a thread of light in each and a drop at its end */
export function glassReeds(/** @type {Shape} */ s) {
  const reeds = s.pick(13, 11, 8, 4);
  for (let i = 0; i < reeds; i++) {
    const high = i ? 0.38 + 0.56 * dice(i + 3) : 0.95;
    const lean = 0.08 + 0.25 * dice(i * 7);
    const [x, z] = [cos(i * GOLDEN), sin(i * GOLDEN)];
    const foot = 0.03 + 0.07 * dice(i + 1);
    // they rise steeply and bow under their drops
    const way = wayThrough([
      [x * foot, -0.05, z * foot],
      [x * (foot + lean * 0.1), high * 0.45, z * (foot + lean * 0.1)],
      [x * (foot + lean * 0.42), high * 0.84, z * (foot + lean * 0.42)],
      [x * (foot + lean * 0.95), high, z * (foot + lean * 0.95)],
      [x * (foot + lean * 1.45), high * 0.965, z * (foot + lean * 1.45)],
    ]);
    const phase = dice(i + 11);
    const flexAt = (place) => max(0, place[1]) ** 1.5;
    s.tube(
      way,
      (u) => s.pick(0.0095, 0.0105, 0.013, 0.02) * (1.15 - 0.75 * u),
      s.pick([22, 9], [12, 6], [6, 3], [4, 3]),
      (u, v, place) => ({ part: PART.glass, phase, shade: 0.6 + 0.4 * u, flex: flexAt(place) }),
    );
    // the drop: slender where it hangs, round below
    const end = way(1);
    const r = 0.017 + 0.01 * dice(i + 5);
    if (s.fine < 2) s.ball(end, r * 1.5, { flex: flexAt(end), phase, lamp: 0.8 });
    else
      s.sheet(
        (u, v) => {
          const wide = 1.15 * r * sin(u * Math.PI) * sin((u * Math.PI) / 2) ** 1.3;
          return add3(end, [cos(v * TAU) * wide, r * (1.5 * cos(u * Math.PI) - 0.1), sin(v * TAU) * wide]);
        },
        s.pick([12, 14], [8, 9], null, null),
        (u) => ({ part: PART.glass, phase, flex: flexAt(end), lamp: 0.35 + 0.65 * u, shade: 1 }),
        true,
      );
  }
}

/** A flower of cooled lava: black petals with glowing edges around a heart of fire */
export function emberFlower(/** @type {Shape} */ s) {
  const top = 0.52;
  const stalk = wayThrough([
    [0, -0.06, 0],
    [0.03, 0.18, 0.01],
    [0, top, 0],
  ]);
  s.tube(stalk, (u) => 0.03 * (1.15 - 0.5 * u), s.pick([8, 7], [5, 5], [2, 4], [1, 3]), {
    part: PART.bark,
    shade: 0.7,
    phase: 0.3,
    lamp: 1,
  });
  const rings = s.pick(3, 3, 2, 1);
  for (let ring = 0; ring < rings; ring++) {
    const count = s.pick(7, 6, 5, 5);
    for (let i = 0; i < count; i++) {
      const turn = ((i + 0.5 * (ring % 2)) / count) * TAU + ring * 0.2;
      const open = (s.fine ? 0.62 : 0.9) + 0.36 * ring; // the outer ones have opened farther
      const long = 0.42 + 0.06 * ring;
      const [x, z] = [cos(turn), sin(turn)];
      // a pointed petal, hollow like a spoon, that bends outward at its end
      const petal = (u, v) => {
        const side = (v * 2 - 1) * 0.17 * sin(Math.PI * (0.08 + 0.92 * u) ** 0.8);
        const out = 0.035 + long * (0.24 * sin(u * 2.2) * open + 0.62 * open * u * u) - 2.2 * side * side;
        const high = top + long * (0.95 * u - 0.42 * open * u * u);
        return /** @type {Point} */ ([x * out - z * side, high, z * out + x * side]);
      };
      s.sheet(petal, s.pick([8, 6], [5, 4], [3, 2], [2, 2]), (u) => ({
        part: PART.ember,
        flex: 0.35 + 0.3 * u,
        phase: dice(i + ring * 9),
        lamp: 1 - 0.28 * ring,
        shade: 0.55 + 0.45 * u,
      }));
    }
  }
  for (let i = 0; i < s.pick(9, 6, 2, 1); i++) {
    const a = i * GOLDEN;
    const r = 0.018 * Math.sqrt(i);
    lampAt(s, [cos(a) * r * 1.6, top + 0.15 - r, sin(a) * r * 1.6], {
      r: s.pick(0.016, 0.024, 0.05, 0.07),
      long: 2,
      flex: 0.42,
      phase: dice(i),
    });
  }
}

/** Mushrooms from one root: dark caps, and light between the gills under them */
export function fungus(/** @type {Shape} */ s) {
  const count = s.pick(7, 6, 4, 3);
  for (let i = 0; i < count; i++) {
    const high = i ? 0.3 + 0.45 * dice(i * 5) : 0.86;
    const wide = 0.12 + 0.16 * high * (0.8 + 0.4 * dice(i));
    const [x, z] = [cos(i * GOLDEN), sin(i * GOLDEN)];
    const out = i ? 0.1 + 0.3 * dice(i + 4) : 0.02;
    const top = /** @type {Point} */ ([x * out, high, z * out]);
    const phase = dice(i + 2);
    const way = wayThrough([[x * out * 0.35, -0.05, z * out * 0.35], [x * out * 0.6, high * 0.45, z * out * 0.6], top]);
    s.tube(
      way,
      (u) => 0.026 * (0.6 + high) * (1.25 - 0.6 * u + 0.5 * exp(-u * 9)),
      s.pick([8, 8], [5, 6], [2, 4], [1, 3]),
      (u, v, place) => ({
        ...{ part: PART.flesh, phase, lamp: 0.3 * u, shade: 0.35 + 0.4 * (1 - u) },
        flex: max(0, place[1]) ** 1.6,
      }),
    );
    const wave = (v) => 0.05 * cos(v * TAU * 3 + i) + 0.03 * cos(v * TAU * 7 + i * 2);
    const flex = high ** 1.6;
    // above: a bell with a small knob, below: gills that run to the stalk
    const cap = (u, v) => {
      const r = wide * sin(min(1, u) * 1.5) * (1 + wave(v) * u);
      return add3(top, [cos(v * TAU) * r, wide * (0.62 * cos(u * 1.62) + 0.14 * exp(-u * u * 30) - 0.05 * u ** 6), sin(v * TAU) * r]);
    };
    const below = (u, v) => {
      const r = wide * sin(1.5) * (0.16 + 0.83 * u) * (1 + wave(v) * u);
      return add3(top, [cos(v * TAU) * r, wide * (0.17 * (1 - u) ** 0.6 - 0.03 - 0.05 * u), sin(v * TAU) * r]);
    };
    s.sheet(cap, s.pick([8, 20], [5, 13], [3, 8], [2, 6]), (u) => ({ part: PART.cap, flex, phase, lamp: 1, shade: 1 - 0.35 * u }), true);
    s.sheet(below, s.pick([4, 20], [2, 13], [1, 8], [1, 6]), (u) => ({ part: PART.gills, flex, phase, lamp: 1, shade: 0.35 + 0.3 * u }));
  }
}
