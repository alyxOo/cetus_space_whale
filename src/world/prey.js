// What gets eaten: the shapes of the bodies, from a copepod to a halibut.
// How they live stands in swarms/habits.js, how they move and what their skin looks like in swarms/singles/picture.js.
// Every shape is one unit long from the tail to the head, feelers and long arms come on top. It has its middle at the origin, looks along +z and carries
// aE, the part of the body. Each comes in two finenesses: for the ones close by, and for all the others.
import { cos, min, PI, pow, sin, sqrt, TAU } from '../core/math.js';
import { createBuilder } from './prey/builder.js';

// aE, as the shader reads it. The body itself runs from 0 at the head to 0.5 at the tail, and every blade counts on by 0.09 toward its tip
const FIN = 0.5;
const LEG = 0.6;
const FEELER = 0.72;
const RED_EYE = 0.92;
const EYE = 0.95;

/** a curled body of overlapping rings with a carapace, a tail fan, combs of legs, feelers and black eyes */
function krill(fine) {
  const b = createBuilder();
  const spine = (u) => {
    const g = -0.5 + u * 2.2;
    return [cos(g) * 0.42 - 0.44, 0.4 - sin(g) * 0.6 - u * 0.16];
  };
  const radius = (u) => {
    const ring = u < 0.34 || !fine ? 0 : pow((u * 13) % 1, 2);
    const shape = pow(sin(PI * min(1, 0.1 + u * 0.86)), 0.55) * (1 - 0.42 * u) * sqrt(min(1, u * 13));
    return (0.15 * shape + 0.003) * (1 + 0.085 * ring);
  };
  b.tube(spine, (u) => radius(u) * 0.74, radius, fine ? 28 : 7, fine ? 10 : 5);
  const legs = fine ? 9 : 4;
  const steps = fine ? 5 : 2;
  const [endY, endZ] = spine(1);
  for (const s of [-1, 1]) {
    const comb = { width: fine ? 0.013 : 0.03, part: LEG, bend: -0.02, steps: fine ? 3 : 1 };
    for (let i = 0; i < legs; i++) {
      const [y, z] = spine(0.12 + (i * 0.6) / (legs - 1));
      b.blade([s * 0.05, y - 0.08, z], [s * 0.09, y - 0.3 + 0.015 * i, z + 0.07], comb);
    }
    b.blade([s * 0.04, -0.02, 0.42], [s * 0.34, 0.24, 1.38], { width: 0.009, part: FEELER, bend: 0.12, steps });
    if (fine) b.blade([s * 0.03, -0.04, 0.42], [s * 0.15, -0.26, 1.12], { width: 0.009, part: FEELER, bend: -0.05, steps });
    for (const wide of fine ? [0.06, 0.2] : [0.15])
      b.blade([s * 0.02, endY, endZ], [s * wide, endY - 0.12, endZ - 0.26], { width: 0.045, part: FIN, steps });
    if (fine) b.ball([s * 0.095, 0.025, 0.365], { radius: 0.042, part: EYE, steps: 6 });
  }
  return b.finish({ tail: -0.6, head: 0.62, low: -0.56, high: 0.12 });
}

/** a copepod: a drop with a thin tail, one red eye, and two feelers as long as the whole animal that it rows and jumps with */
function copepod(fine) {
  const b = createBuilder();
  const drop = (u) => pow(sin(PI * min(1, 0.07 + pow(u, 0.8) * 0.9)), 0.7);
  b.tube(
    (u) => [0.02 * sin(u * PI), 0.5 - u * 0.72],
    (u) => 0.15 * drop(u) + 0.006,
    (u) => 0.17 * drop(u) + 0.006,
    fine ? 20 : 6,
    fine ? 12 : 5,
  );
  const steps = fine ? 8 : 2;
  b.blade([0, 0, -0.2], [0, -0.01, -0.44], { width: 0.03, part: FIN, tip: 0.8, steps });
  for (const s of [-1, 1]) {
    b.blade([s * 0.05, 0.03, 0.42], [s * 0.82, 0.06, 0.26], { width: 0.016, part: FEELER, bend: 0.05, across: 'z', steps });
    b.blade([s * 0.01, -0.01, -0.42], [s * 0.09, -0.02, -0.56], { width: 0.022, part: FIN, steps });
    if (!fine) continue;
    for (let i = 0; i < 4; i++)
      b.blade([s * 0.05, -0.13, 0.26 - i * 0.1], [s * 0.09, -0.27, 0.2 - i * 0.1], { width: 0.013, part: LEG, steps: 3 });
  }
  b.ball([0, 0.125, 0.42], { radius: 0.036, part: RED_EYE, steps: fine ? 6 : 3 });
  return b.finish({ tail: -0.5, head: 0.5, low: -0.17, high: 0.17 });
}

/**
 * Any fish that beats its tail from side to side. broad, deep: half its width and height. fork: how far the tail opens, and tailTip how wide its ends are
 * fins: those along the back and the belly, as [where, how high, how long], below zero for the belly
 */
function fish(fine, { broad, deep, fork, tailTip, fins }) {
  const b = createBuilder();
  const profile = (u) => pow(sin(PI * min(1, 0.04 + pow(u, 0.72) * 0.93)), 0.8);
  b.tube(
    (u) => [0, 0.55 - u * 1.05],
    (u) => broad * profile(u) + 0.004,
    (u) => deep * profile(u) + 0.008,
    fine ? 24 : 7,
    fine ? 12 : 5,
  );
  const steps = fine ? 6 : 1;
  for (const s of [-1, 1]) {
    b.blade([0, s * 0.01, -0.47], [0, s * fork, -0.74], { width: 0.045, part: FIN, across: 'z', tip: tailTip, steps });
    b.blade([s * broad * 0.9, -0.03, 0.22], [s * (broad + 0.12), -0.12, 0.04], { width: 0.035, part: FIN, across: 'z', steps });
    if (fine) b.ball([s * broad * 0.62, 0.035, 0.42], { radius: 0.028, part: EYE, steps: 6 });
  }
  for (const [at, high, long] of fins) {
    const edge = deep * 0.86 * profile(0.52 - at / 1.05);
    b.blade([0, Math.sign(high) * edge, at], [0, Math.sign(high) * edge + high, at - long * 0.8], {
      width: long / 2,
      part: FIN,
      across: 'z',
      steps,
    });
  }
  return b.finish({ tail: -0.76, head: 0.55, low: -deep, high: deep });
}
/** herring and sardines: slim, with one fin on the back and a deeply forked tail */
const herring = (fine) =>
  fish(fine, {
    broad: 0.072,
    deep: 0.145,
    fork: 0.19,
    tailTip: 0.25,
    fins: [
      [0.06, 0.09, 0.14],
      [-0.2, -0.05, 0.12],
    ],
  });
/** a strong tail, and the small fat fin before it that only salmon and their relatives have */
const salmon = (fine) =>
  fish(fine, {
    broad: 0.098,
    deep: 0.14,
    fork: 0.15,
    tailTip: 0.7,
    fins: [
      [0.07, 0.08, 0.16],
      [-0.3, 0.035, 0.05],
      [-0.24, -0.06, 0.12],
    ],
  });
/** Arctic cod: three fins on the back, two on the belly like all cod, and unlike the others a tail that is forked like a V */
const cod = (fine) =>
  fish(fine, {
    broad: 0.095,
    deep: 0.13,
    fork: 0.16,
    tailTip: 0.4,
    fins: [
      [0.16, 0.08, 0.13],
      [-0.03, 0.065, 0.15],
      [-0.24, 0.05, 0.13],
      [-0.03, -0.055, 0.15],
      [-0.24, -0.045, 0.13],
    ],
  });

/** A Greenland halibut: flat, and it swims lying down. One eye looks up, the other sits on the edge of the head and has not come all the way round */
function flatfish(fine) {
  const b = createBuilder();
  const profile = (u) => pow(sin(PI * min(1, 0.05 + pow(u, 0.85) * 0.91)), 0.75);
  b.tube(
    (u) => [0, 0.5 - u * 0.98],
    (u) => 0.27 * profile(u) + 0.008,
    (u) => 0.045 * profile(u) + 0.004,
    fine ? 28 : 8,
    fine ? 14 : 6,
  );
  const steps = fine ? 5 : 1;
  for (const s of [-1, 1]) {
    b.blade([s * 0.02, 0, -0.45], [s * 0.09, 0, -0.66], { width: 0.05, part: FIN, tip: 0.8, steps });
    if (fine) b.ball([0.07 + s * 0.09, 0.024 - s * 0.01, 0.36 - s * 0.03], { radius: 0.026, part: EYE, steps: 6 });
  }
  b.blade([0.12, 0.03, 0.16], [0.2, 0.09, 0.02], { width: 0.03, part: FIN, across: 'z', steps });
  return b.finish({ tail: -0.66, head: 0.5, low: -0.05, high: 0.05 });
}

/** a small squid: mantle with two fins, large eyes, a bundle of arms */
function squid(fine) {
  const b = createBuilder();
  b.tube(
    (u) => [0, 0.3 - u * 0.95],
    (u) => 0.012 + 0.13 * pow(sin(PI * min(1, 0.2 + u * 0.8)), 0.7) * (1 - u * 0.25),
    (u) => 0.012 + 0.12 * pow(sin(PI * min(1, 0.2 + u * 0.8)), 0.7) * (1 - u * 0.25),
    fine ? 24 : 7,
    fine ? 12 : 5,
  );
  const steps = fine ? 6 : 2;
  for (const s of [-1, 1]) {
    b.blade([s * 0.05, 0.02, -0.4], [s * 0.3, 0.02, -0.5], { width: 0.11, part: FIN, steps });
    b.ball([s * 0.1, 0, 0.24], { radius: 0.05, part: EYE, steps: fine ? 7 : 3 });
    // the two long arms that it catches with
    b.blade([s * 0.03, -0.02, 0.3], [s * 0.1, -0.03, 1.25], { width: 0.012, part: FEELER, bend: 0.04, steps });
  }
  const arms = fine ? 8 : 4;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * TAU;
    const arm = { width: fine ? 0.016 : 0.026, part: FEELER, bend: 0.02, steps };
    b.blade([cos(a) * 0.06, sin(a) * 0.06, 0.3], [cos(a) * 0.12, sin(a) * 0.1, 0.72], arm);
  }
  return b.finish({ tail: -0.65, head: 0.72, low: -0.12, high: 0.12 });
}

/** the shapes: PREY.krill(true) is the fine one */
export const PREY = { krill, copepod, herring, salmon, cod, flatfish, squid };
