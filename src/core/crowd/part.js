// Bodies do not touch: how much water is between two of them, and how those that have come too close are moved apart.
import { exp, max, min, sqrt } from '../math.js';

const STEM = 0.4; // a body is a rod that reaches this far to both sides of its middle, in body lengths,
const CAP = 0.15; // with round ends, and around it as thick as `wide` and `high` of its habit say
const SKIN = 0.05; // around every body a thin skin of water, in which others are only nudged

/** the way from a to b, of length 1, for the pair that between() has looked at last */
const way = new Float64Array(3);
/** how far body i reaches from its rod along that way, in body lengths */
function thick({ hx, hy, hz }, { wide, high }, i) {
  const dx = way[0];
  const dy = way[1];
  const dz = way[2];
  const along = hx[i] * dx + hy[i] * dy + hz[i] * dz;
  const flat = 1 - hy[i] * hy[i];
  const up = flat > 0.05 ? (dy - hy[i] * along) / sqrt(flat) : 0;
  return sqrt(wide * wide + (high * high - wide * wide) * up * up + (CAP * CAP - wide * wide) * along * along);
}
/**
 * How much free water is between the bodies a and b, in units. Negative if they overlap, only roughly right if they are far apart.
 * ago: looks back by so many seconds of the movement in their last step
 */
export function between(crowd, habit, a, b, ago = 0) {
  const { x, y, z, mx, my, mz, hx, hy, hz, size } = crowd;
  const rx = x[b] - x[a] - (mx[b] - mx[a]) * ago;
  const ry = y[b] - y[a] - (my[b] - my[a]) * ago;
  const rz = z[b] - z[a] - (mz[b] - mz[a]) * ago;
  const ax = hx[a];
  const ay = hy[a];
  const az = hz[a];
  const bx = hx[b];
  const by = hy[b];
  const bz = hz[b];
  // the closest points of the two rods, s along a and t along b
  const same = ax * bx + ay * by + az * bz;
  const ra = rx * ax + ry * ay + rz * az;
  const rb = rx * bx + ry * by + rz * bz;
  const la = STEM * size[a];
  const lb = STEM * size[b];
  const cross = 1 - same * same;
  let s = cross > 0.004 ? (ra - same * rb) / cross : ra * 0.5;
  s = s > la ? la : s < -la ? -la : s;
  let t = same * s - rb;
  t = t > lb ? lb : t < -lb ? -lb : t;
  s = ra + same * t;
  s = s > la ? la : s < -la ? -la : s;
  const dx = rx + bx * t - ax * s;
  const dy = ry + by * t - ay * s;
  const dz = rz + bz * t - az * s;
  const d2 = dx * dx + dy * dy + dz * dz;
  // most are far enough apart, whatever side they turn to each other
  const both = size[a] + size[b];
  const most = both * ((habit.high > habit.wide ? habit.high : habit.wide) + SKIN * 2.5);
  if (d2 > most * most) return both;
  const d = sqrt(d2);
  if (d > 1e-5) {
    const inverse = 1 / d;
    way[0] = dx * inverse;
    way[1] = dy * inverse;
    way[2] = dz * inverse;
  } else {
    // right through each other: one goes up, one goes down
    way[0] = way[2] = 0;
    way[1] = 1;
  }
  return d - size[a] * thick(crowd, habit, a) - size[b] * thick(crowd, habit, b);
}

/**
 * Moves those apart that have come too close. In the skin they are only nudged, so nobody ever jumps. Whoever is fast could pass right through another
 * between two steps, so for them it also looks at the moment in the middle. Returns the worst overlap it has found
 * @param {import('../crowd.js').Crowd} crowd
 * @param {import('../crowd.js').Habit} habit
 * @param {number} dt
 */
export function part(crowd, habit, dt, rounds = 4) {
  const { x, y, z, mx, my, mz, size, pairs, touching } = crowd;
  const soft = 1 - exp(-dt * 9);
  const most = dt * habit.size * 20;
  const back = 1 / dt;
  const half = dt * 0.5;
  const fast = (0.1 * habit.size) ** 2;
  let worst = 0;
  let last = touching;
  for (let round = 0; round < rounds; round++) {
    worst = 0;
    let kept = 0;
    for (let p = 0; p < last; p += 2) {
      const a = pairs[p];
      const b = pairs[p + 1];
      let free = between(crowd, habit, a, b);
      let dx = way[0];
      let dy = way[1];
      let dz = way[2];
      let push = 0.5; // each gives way by half
      const ux = (mx[b] - mx[a]) * half;
      const uy = (my[b] - my[a]) * half;
      const uz = (mz[b] - mz[a]) * half;
      if (ux * ux + uy * uy + uz * uz > fast) {
        const before = between(crowd, habit, a, b, half);
        if (before < free) {
          free = before;
          dx = way[0];
          dy = way[1];
          dz = way[2];
          push = 1; // what moves the end of a step moves its middle only half as far
        }
      }
      const skin = SKIN * (size[a] + size[b]);
      // the next rounds only look at those that are close
      if (round === 0 && free < skin * 2.5) {
        pairs[p] = pairs[kept];
        pairs[p + 1] = pairs[kept + 1];
        pairs[kept] = a;
        pairs[kept + 1] = b;
        kept += 2;
      }
      if (free >= skin) continue;
      if (free < worst) worst = free;
      const m = push * min(max((skin - free) * soft, skin * 0.4 - free), most);
      dx *= m;
      dy *= m;
      dz *= m;
      x[a] -= dx;
      y[a] -= dy;
      z[a] -= dz;
      x[b] += dx;
      y[b] += dy;
      z[b] += dz;
      mx[a] -= dx * back;
      my[a] -= dy * back;
      mz[a] -= dz * back;
      mx[b] += dx * back;
      my[b] += dy * back;
      mz[b] += dz * back;
    }
    if (round === 0) last = kept;
    if (worst > -0.01 * habit.size) break;
  }
  return worst;
}
