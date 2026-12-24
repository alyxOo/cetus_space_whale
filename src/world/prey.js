// What gets eaten: krill for baleen whales and filter feeders, small fish for hunters, squid for the deep divers. Their bodies and their habits.
// Every shape is one unit long from the tail to the head, feelers and long arms come on top. It has its middle at the origin, looks along +z and carries
// aE: 0..0.5 body from head to tail, 0.5..0.9 fins and legs, above 0.9 eyes. Each comes in two finenesses: for the ones close by, and for all the others.
import * as THREE from 'three';
import { cos, hypot, lerp, min, PI, pow, sin, sqrt, TAU } from '../core/math.js';
import { attribute } from '../render/material.js';

function builder() {
  const positions = [];
  const parts = [];
  const index = [];
  const vertex = (x, y, z, part) => {
    positions.push(x, y, z);
    parts.push(part);
    return parts.length - 1;
  };
  return {
    vertex,
    index,
    /** a tube along a spine: at(u) -> [y, z], width(u), height(u) -> radii */
    tube(at, width, height, rings, sides) {
      const first = parts.length;
      for (let i = 0; i <= rings; i++) {
        const u = i / rings;
        const [y, z] = at(u);
        const [ny, nz] = at(min(1, u + 0.02));
        const [py, pz] = at(u - (u + 0.02 > 1 ? 0.02 : 0));
        const ty = ny - py;
        const tz = nz - pz;
        const l = hypot(ty, tz) || 1;
        for (let j = 0; j <= sides; j++) {
          const angle = (j / sides) * TAU;
          const s = sin(angle) * height(u);
          vertex(cos(angle) * width(u), y - (tz / l) * s, z + (ty / l) * s, u * 0.5);
          if (i < rings && j < sides) {
            const k = first + i * (sides + 1) + j;
            index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1);
          }
        }
      }
      return { first, rings, sides };
    },
    /** a thin blade from a to b, for legs, feelers and fins */
    blade(a, b, width, part, bend = 0, steps = 6) {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const w = width * (1 - u * 0.85);
        const x = lerp(a[0], b[0], u);
        const y = lerp(a[1], b[1], u) + bend * sin(u * PI);
        const z = lerp(a[2], b[2], u);
        const k = vertex(x - w, y, z, part + u * 0.09);
        vertex(x + w, y, z, part + u * 0.09);
        if (i < steps) index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    },
    ball(x, y, z, r, part, m = 8) {
      const first = parts.length;
      for (let i = 0; i <= m; i++)
        for (let j = 0; j <= m; j++) {
          const g = (i / m) * PI;
          const h = (j / m) * TAU;
          vertex(x + sin(g) * cos(h) * r, y + cos(g) * r, z + sin(g) * sin(h) * r, part);
          if (i < m && j < m) {
            const k = first + i * (m + 1) + j;
            index.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1);
          }
        }
    },
    /** tail, head: where the body ends, low, high: its lowest and highest point. It is moved to the middle and made one unit long */
    finish(tubes, [tail, head, low, high]) {
      const long = 1 / (head - tail);
      for (let i = 0; i < positions.length; i += 3) {
        positions[i] *= long;
        positions[i + 1] = (positions[i + 1] - (low + high) / 2) * long;
        positions[i + 2] = (positions[i + 2] - (tail + head) / 2) * long;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', attribute(positions, 3));
      g.setAttribute('aE', attribute(parts, 1));
      g.setIndex(index);
      g.computeVertexNormals();
      // close the seam where each tube meets itself
      const n = g.attributes.normal;
      for (const { first, rings, sides } of tubes)
        for (let i = 0; i <= rings; i++) {
          const a = first + i * (sides + 1);
          const b = a + sides;
          const x = n.getX(a) + n.getX(b);
          const y = n.getY(a) + n.getY(b);
          const z = n.getZ(a) + n.getZ(b);
          const l = hypot(x, y, z) || 1;
          for (const k of [a, b]) n.setXYZ(k, x / l, y / l, z / l);
        }
      return g;
    },
  };
}

/** a curled body of overlapping rings with a carapace, a tail fan, combs of legs, feelers and black eyes */
function krill(fine) {
  const b = builder();
  const at = (u) => {
    const g = -0.5 + u * 2.2;
    return [cos(g) * 0.42 - 0.44, 0.4 - sin(g) * 0.6 - u * 0.16];
  };
  const radius = (u) => {
    const ring = u < 0.34 || !fine ? 0 : pow((u * 13) % 1, 2);
    const shape = pow(sin(PI * min(1, 0.1 + u * 0.86)), 0.55) * (1 - 0.42 * u) * sqrt(min(1, u * 13));
    return (0.15 * shape + 0.003) * (1 + 0.085 * ring);
  };
  const body = b.tube(at, (u) => radius(u) * 0.74, radius, fine ? 28 : 7, fine ? 10 : 5);
  const legs = fine ? 9 : 4;
  const steps = fine ? 5 : 2;
  for (const s of [-1, 1]) {
    for (let i = 0; i < legs; i++) {
      const [y, z] = at(0.12 + (i * 0.6) / (legs - 1));
      b.blade([s * 0.05, y - 0.08, z], [s * 0.09, y - 0.3 + 0.015 * i, z + 0.07], fine ? 0.013 : 0.03, 0.6, -0.02, fine ? 3 : 1);
    }
    b.blade([s * 0.04, -0.02, 0.42], [s * 0.34, 0.24, 1.38], 0.009, 0.72, 0.12, steps);
    if (fine) b.blade([s * 0.03, -0.04, 0.42], [s * 0.15, -0.26, 1.12], 0.009, 0.72, -0.05, steps);
    const [y, z] = at(1);
    for (const f of fine ? [0.06, 0.2] : [0.15]) b.blade([s * 0.02, y, z], [s * f, y - 0.12, z - 0.26], 0.045, 0.5, 0, steps);
    if (fine) b.ball(s * 0.095, 0.025, 0.365, 0.042, 0.95, 6);
  }
  return b.finish([body], [-0.6, 0.62, -0.56, 0.12]);
}

/** a slim silver fish with a forked tail */
function fish(fine) {
  const b = builder();
  const profile = (u) => pow(sin(PI * min(1, 0.04 + pow(u, 0.72) * 0.93)), 0.8);
  const body = b.tube(
    (u) => [0, 0.55 - u * 1.05],
    (u) => 0.075 * profile(u) + 0.004,
    (u) => 0.15 * profile(u) + 0.008,
    fine ? 24 : 7,
    fine ? 12 : 5,
  );
  const steps = fine ? 6 : 1;
  for (const s of [-1, 1]) {
    b.blade([0, 0, -0.47], [0, s * 0.2, -0.78], 0.035, 0.5, 0, steps);
    b.blade([s * 0.07, -0.03, 0.22], [s * 0.2, -0.12, 0.04], 0.03, 0.5, 0, steps);
    if (fine) b.ball(s * 0.045, 0.035, 0.42, 0.028, 0.95, 6);
  }
  b.blade([0, 0.13, 0.12], [0, 0.24, -0.16], 0.02, 0.5, 0, steps);
  b.blade([0, -0.12, -0.12], [0, -0.21, -0.28], 0.02, 0.5, 0, steps);
  return b.finish([body], [-0.78, 0.55, -0.15, 0.15]);
}

/** a small squid: mantle with two fins, large eyes, a bundle of arms */
function squid(fine) {
  const b = builder();
  const body = b.tube(
    (u) => [0, 0.3 - u * 0.95],
    (u) => 0.012 + 0.13 * pow(sin(PI * min(1, 0.2 + u * 0.8)), 0.7) * (1 - u * 0.25),
    (u) => 0.012 + 0.12 * pow(sin(PI * min(1, 0.2 + u * 0.8)), 0.7) * (1 - u * 0.25),
    fine ? 24 : 7,
    fine ? 12 : 5,
  );
  const steps = fine ? 6 : 2;
  for (const s of [-1, 1]) {
    b.blade([s * 0.05, 0.02, -0.4], [s * 0.3, 0.02, -0.5], 0.11, 0.5, 0, steps);
    b.ball(s * 0.1, 0, 0.24, 0.05, 0.95, fine ? 7 : 3);
    b.blade([s * 0.03, -0.02, 0.3], [s * 0.1, -0.03, 1.25], 0.012, 0.72, 0.04, steps);
  }
  const arms = fine ? 8 : 4;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * TAU;
    b.blade([cos(a) * 0.06, sin(a) * 0.06, 0.3], [cos(a) * 0.12, sin(a) * 0.1, 0.72], fine ? 0.016 : 0.026, 0.72, 0.02, steps);
  }
  return b.finish([body], [-0.65, 0.72, -0.12, 0.12]);
}

export const PREY = { krill, fish, squid };
/** what each way of feeding goes after */
export const PREY_OF = { lunge: 'krill', filter: 'krill', snap: 'fish', suction: 'squid' };
