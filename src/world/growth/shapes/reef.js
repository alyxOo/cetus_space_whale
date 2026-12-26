// What lives on the floor of seas: forests of kelp, corals, fans and anemones.
import { cos, max, min, sin, TAU } from '../../../core/math.js';
import { add3, PART, unit3, wayThrough } from '../shape.js';
import { dice, frond, GOLDEN, lampAt } from './parts.js';

/** @typedef {import('../shape.js').Shape} Shape */
/** @typedef {import('../shape.js').Point} Point */

/** Giant kelp: long stems that stand because every leaf has a bladder of gas at its root */
export function kelp(/** @type {Shape} */ s) {
  const stems = s.pick(3, 3, 2, 1);
  for (let i = 0; i < stems; i++) {
    const high = 1 - 0.2 * i;
    const [x, z] = [cos(i * GOLDEN) * 0.04, sin(i * GOLDEN) * 0.04];
    const stem = wayThrough([
      [x * 0.4, -0.03, z * 0.4],
      [x + 0.012, high * 0.25, z - 0.01],
      [x * 1.6 - 0.014, high * 0.5, z * 1.6 + 0.012],
      [x * 1.9 + 0.012, high * 0.75, z * 1.9],
      [x * 2.4, high, z * 2.4],
    ]);
    const flexAt = (y) => max(0, y) ** 1.25;
    s.tube(
      stem,
      (u) => 0.0042 * (1.2 - 0.7 * u),
      s.pick([20, 5], [12, 4], [6, 3], [3, 3]),
      (u, v, place) => ({ part: PART.bark, flex: flexAt(place[1]), shade: 0.8, phase: 0.6 }),
    );
    const leaves = s.pick(26, 19, 10, 5);
    for (let k = 0; k < leaves; k++) {
      const u = 0.07 + (0.92 * (k + dice(k + i))) / leaves;
      const root = stem(u);
      const phase = dice(k * 7 + i);
      const turn = k * GOLDEN + i;
      const young = max(0, u - 0.7); // the youngest leaves at the top still stand up
      if (s.fine > 1)
        lampAt(s, add3(root, [cos(turn) * 0.006, 0.004, sin(turn) * 0.006]), {
          r: 0.0052,
          long: 1.7,
          flex: flexAt(root[1]),
          phase,
          lamp: 0.7,
        });
      frond(s, {
        ...{ root, turn, phase, stiff: flexAt(root[1]) },
        long: (0.15 + 0.05 * dice(k)) * (1 - 1.1 * young) * s.pick(1, 1, 1.2, 1.5),
        rise: 0.55 + 2 * young + 0.4 * dice(k + 3),
        droop: 0.9 - 1.2 * young,
        wide: s.pick(0.0125, 0.0135, 0.019, 0.032),
        fold: 0.2,
        shade: 0.45 + 0.55 * u,
      });
    }
  }
}

/** Staghorn coral: branches that fork again and again, pale and bright at their tips */
export function staghorn(/** @type {Shape} */ s) {
  const deepest = s.pick(3, 2, 1, 0);
  /** one branch, and those that grow out of it. depth: how often it has forked already */
  function branch(from, way, { long, thick, depth, number }) {
    const turn = dice(number * 3.7) * TAU;
    const side = unit3([way[1], -way[0] + 0.01, 0.3]);
    const over = unit3([way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]]);
    const bend = add3(add3(way, side, 0.25 * cos(turn)), over, 0.25 * sin(turn));
    const middle = add3(from, way, long * 0.5);
    const to = add3(middle, unit3(add3(bend, [0, 1, 0], 0.3)), long * 0.55);
    const isTip = depth === deepest;
    const line = wayThrough([from, middle, to]);
    const phase = dice(number);
    // a tip is round, so it has more rings where it ends
    const along = (u) => (isTip ? 1 - (1 - u) ** 2 : u);
    const round = (x) => (isTip ? Math.sqrt(max(0, 1 - max(0, (x - 0.84) / 0.165) ** 2)) : 1);
    s.tube(
      (u) => line(along(u)),
      (u) => thick * (1 - 0.3 * along(u)) * round(along(u)),
      isTip ? s.pick([8, 8], [5, 6], [3, 4], [2, 4]) : s.pick([4, 8], [2, 6], [1, 4], [1, 3]),
      (u, v, place) => {
        const tip = isTip ? along(u) : 0;
        return { part: PART.coral, flex: 0.1 * place[1], phase, lamp: tip, shade: 0.35 + 0.65 * min(1, max(0, place[1]) * 1.6) };
      },
    );
    if (isTip) return;
    const forks = depth ? 2 : 3;
    for (let i = 0; i < forks; i++) {
      const own = number * 5 + i + 1;
      const a = turn + (i / forks) * TAU + dice(own);
      const spread = 0.62 + 0.3 * dice(own + 2);
      const next = unit3(add3(add3(add3(way, side, spread * cos(a)), over, spread * sin(a)), [0, 1, 0], 0.4));
      const size = { long: long * (0.72 + 0.2 * dice(own)), thick: thick * 0.66 };
      branch(line(0.55 + 0.45 * ((i + 1) / forks)), next, { ...size, depth: depth + 1, number: own });
    }
  }
  const count = s.pick(6, 6, 6, 5);
  const long = [0.95, 0.56, 0.4, 0.33][deepest];
  for (let i = 0; i < count; i++) {
    const lean = i ? 0.75 + 0.3 * dice(i) : 0.1;
    const a = i * GOLDEN;
    const size = { long: long * (1 - 0.1 * dice(i + 4)), thick: 0.052 };
    branch([cos(a) * 0.04, -0.05, sin(a) * 0.04], unit3([cos(a) * lean, 1, sin(a) * lean]), { ...size, depth: 0, number: i + 1 });
  }
}

/** Brain corals: domes with furrows that wind over them, a large one and its young */
export function brainCoral(/** @type {Shape} */ s) {
  const count = s.pick(4, 4, 3, 1);
  for (let i = 0; i < count; i++) {
    const wide = i ? 0.24 + 0.2 * dice(i + 3) : 0.62;
    const out = i ? 0.62 + 0.24 * dice(i) : 0;
    const [x, z] = [cos(i * GOLDEN + 1) * out, sin(i * GOLDEN + 1) * out];
    const dome = (u, v) => {
      const a = u * 1.9;
      const r = wide * sin(a) * (1 + 0.07 * cos(v * TAU * 3 + i) * u);
      return /** @type {Point} */ ([x + cos(v * TAU) * r, wide * (1.02 * cos(a) * (i ? 0.8 : 1) + 0.12), z + sin(v * TAU) * r]);
    };
    s.sheet(
      dome,
      s.pick([16, 36], [11, 24], [5, 12], [2, 6]),
      (u, v, place) => ({
        ...{ part: PART.brain, flex: 0, phase: dice(i), lamp: 1 },
        shade: 0.35 + 0.65 * min(1, max(0, place[1] / wide) * 1.4),
      }),
      true,
    );
  }
}

/** A sea fan: one flat net of twigs that stands across the current */
export function seaFan(/** @type {Shape} */ s) {
  const deepest = s.pick(7, 6, 5, 3);
  const flexAt = (y) => max(0, y) ** 1.4;
  /** a twig in the plane of the fan. It begins at x and y, angle: from straight up */
  function twig([x, y], angle, long, depth, number) {
    const bow = 0.12 * (dice(number) - 0.5);
    const to = /** @type {[number, number]} */ ([x + sin(angle) * long, y + cos(angle) * long]);
    // the whole fan is a little hollow
    const place = (u) => {
      const [px, py] = [x + (to[0] - x) * u + bow * sin(u * 3.1) * long, y + (to[1] - y) * u];
      return /** @type {Point} */ ([px, py, 0.22 * px * px + 0.03 * sin(px * 9 + py * 7)]);
    };
    const thick = max(0.0021, 0.0165 * 0.68 ** depth);
    s.thread(
      place,
      (u) => thick * (1 - 0.28 * u),
      depth < 2 ? s.pick(4, 3, 2, 1) : depth < 5 ? s.pick(2, 1, 1, 1) : 1,
      (u) => ({
        ...{ part: PART.thread, phase: dice(number + 5) },
        flex: flexAt(place(u)[1]),
        lamp: 0.08 + 0.7 * ((depth + u) / (deepest + 1)) ** 3,
      }),
    );
    if (depth === deepest) return;
    const fork = 0.27 + 0.15 * dice(number + 1);
    for (const way of [-1, 1]) {
      const next = angle + way * fork * (0.8 + 0.4 * dice(number * 2 + way));
      if (Math.abs(next) < 1.75) twig(to, next * 0.94, long * (0.8 + 0.12 * dice(number + way)), depth + 1, number * 2 + (way > 0 ? 1 : 0));
    }
  }
  twig([0, -0.04], 0, s.pick(0.215, 0.228, 0.25, 0.34), 0, 1);
}

/** An anemone: a crown of soft arms with bulbs at their ends, always feeling around */
export function anemone(/** @type {Shape} */ s) {
  const foot = (u, v) => {
    const r = 0.2 * (1 + 0.35 * (1 - u) ** 3 + 0.18 * u ** 4) * (1 + 0.04 * cos(v * TAU * 9));
    return /** @type {Point} */ ([cos(v * TAU) * r, -0.05 + 0.42 * u, sin(v * TAU) * r]);
  };
  s.sheet(
    foot,
    s.pick([6, 18], [4, 11], [2, 7], [1, 5]),
    (u) => ({ part: PART.flesh, flex: 0.12 * u, phase: 0.3, lamp: 0.15, shade: 0.35 + 0.5 * u }),
    true,
  );
  const arms = s.pick(64, 44, 22, 9);
  for (let i = 0; i < arms; i++) {
    const k = Math.sqrt((i + 0.5) / arms); // 0 in the middle, 1 at the rim
    const [x, z] = [cos(i * GOLDEN), sin(i * GOLDEN)];
    const long = 0.5 + 0.2 * dice(i) + 0.12 * k;
    const lean = 0.25 + 1.05 * k;
    const phase = dice(i + 8);
    const from = [x * 0.2 * k, 0.36, z * 0.2 * k];
    const way = wayThrough([
      /** @type {Point} */ (from),
      [x * (0.2 * k + long * 0.35 * sin(lean)), 0.36 + long * 0.42 * cos(lean * 0.6), z * (0.2 * k + long * 0.35 * sin(lean))],
      [x * (0.2 * k + long * 0.72 * sin(lean)), 0.36 + long * (0.85 * cos(lean) + 0.12), z * (0.2 * k + long * 0.72 * sin(lean))],
    ]);
    const look = (u) => ({ part: PART.flesh, flex: 0.14 + 0.8 * u * u, phase, lamp: 0.1 + 0.6 * u, shade: 0.4 + 0.6 * u });
    if (s.fine > 2) s.tube(way, (u) => 0.021 * (1 - 0.45 * u) + 0.017 * max(0, u - 0.82) * 5 * (1.02 - u) * 9, [7, 5], look);
    else
      s.thread(
        way,
        (u) => s.pick(0, 0.02, 0.028, 0.05) * (1 - 0.4 * u),
        s.pick(0, 4, 2, 1),
        (u) => ({ ...look(u), part: PART.thread }),
      );
    if (s.fine > 0) s.ball(way(0.985), s.pick(0.024, 0.027, 0.036, 0), { flex: 0.93, phase, lamp: 0.55 });
  }
}
