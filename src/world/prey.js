// What gets eaten, krill for baleen whales and filter feeders, small fish for hunters, squid for the deep divers: the shapes of their bodies.
// How they live stands in krill/habits.js, how they look and move in krill/picture.js.
// Every shape is one unit long from the tail to the head, feelers and long arms come on top. It has its middle at the origin, looks along +z and carries
// aE, the part of the body. Each comes in two finenesses: for the ones close by, and for all the others.
import { cos, min, PI, pow, sin, sqrt, TAU } from '../core/math.js';
import { createBuilder } from './prey/builder.js';

// aE, as the shader reads it. The body itself runs from 0 at the head to 0.5 at the tail, and every blade counts on by 0.09 toward its tip
const FIN = 0.5;
const LEG = 0.6;
const FEELER = 0.72;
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

/** a slim silver fish with a forked tail */
function fish(fine) {
  const b = createBuilder();
  const profile = (u) => pow(sin(PI * min(1, 0.04 + pow(u, 0.72) * 0.93)), 0.8);
  b.tube(
    (u) => [0, 0.55 - u * 1.05],
    (u) => 0.075 * profile(u) + 0.004,
    (u) => 0.15 * profile(u) + 0.008,
    fine ? 24 : 7,
    fine ? 12 : 5,
  );
  const steps = fine ? 6 : 1;
  for (const s of [-1, 1]) {
    b.blade([0, 0, -0.47], [0, s * 0.2, -0.78], { width: 0.035, part: FIN, steps }); // half of the tail
    b.blade([s * 0.07, -0.03, 0.22], [s * 0.2, -0.12, 0.04], { width: 0.03, part: FIN, steps });
    if (fine) b.ball([s * 0.045, 0.035, 0.42], { radius: 0.028, part: EYE, steps: 6 });
  }
  b.blade([0, 0.13, 0.12], [0, 0.24, -0.16], { width: 0.02, part: FIN, steps });
  b.blade([0, -0.12, -0.12], [0, -0.21, -0.28], { width: 0.02, part: FIN, steps });
  return b.finish({ tail: -0.78, head: 0.55, low: -0.15, high: 0.15 });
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
export const PREY = { krill, fish, squid };
/** what each way of feeding goes after */
export const PREY_OF = { lunge: 'krill', filter: 'krill', snap: 'fish', suction: 'squid' };
