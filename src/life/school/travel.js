// What every single fish wants in a school that swims along: in a stream, a turning ball or a tower. Each one is on its own way.
import { leanIn, swimOn } from '../../core/crowd.js';
import { clamp, cos, max, min, sin, sqrt } from '../../core/math.js';
import { LAST, MIDDLE } from './stream.js';

const EDGE = 0.72; // from here on, as a share of the way to the edge of a stream, a fish swims back toward the middle
const RIM = 0.9; // the same for a ball and a tower
const HOLE = { ball: 0.22, tower: 0.6 }; // nobody swims in the middle of them, this share of their radius stays free

/** one step for everybody */
export function travel(school, dt) {
  const { crowd, spec, round, ball, heading } = school;
  const { n, hx, hz, left, seed } = crowd;
  let circling = 0;
  for (let i = 0; i < n; i++) {
    if ((left[i] -= dt) < 0) decide(school, i);
    if (spec.shape === 'stream') {
      // a ball forms and unrolls again fish by fish
      const when = 0.2 + 0.6 * seed[i];
      if (round[i] === 0) round[i] = ball > when ? 1 : 0;
      else if (ball < when - 0.1 && hx[i] * heading.x + hz[i] * heading.z > 0.35) round[i] = 0;
    }
    circling += round[i];
  }
  if (circling < n) followStream(school);
  if (circling > 0) circle(school);
  swimOn(crowd, spec, dt);
}

/** it decides anew: it pushes off or glides, strays to another side, now and then it darts or idles */
function decide(school, i) {
  const { crowd, spec, random, node, round } = school;
  const { ax, ay, push, left, pace } = crowd;
  const r = random();
  if (push[i] > 1 || r < 0.12) {
    push[i] = r < 0.02 ? 0.6 : 0.9;
    left[i] = random.span(...spec.glide);
  } else {
    push[i] = r > 0.985 ? 1.5 : 1.14;
    left[i] = random.span(...spec.push);
  }
  if (random() > 0.22) return;
  ax[i] = random() * 2 - 1;
  ay[i] = random() * 2 - 1;
  // who has come to the front falls back again, who trails behind hurries on
  const s = round[i] ? 0 : (node[i] / MIDDLE - 1) * school.facing;
  pace[i] = 1 + (random() * 2 - 1) * 0.17 - (s > 0.8 ? 0.14 : s < -0.8 ? -0.16 : 0);
}

/** in the stream: along its way, each a little to one side, and back toward the middle from the edge */
function followStream(school) {
  const { crowd, spec, node, round, px, py, pz, dx, dy, dz, thick, pace, wide, high, centre, base, facing } = school;
  const { n, x, y, z, wx, wy, wz, want, ax, ay } = crowd;
  const { stray } = spec;
  const cx = centre.x - base.x;
  const cy = centre.y - base.y;
  const cz = centre.z - base.z;
  for (let i = 0; i < n; i++) {
    if (round[i] === 1) continue;
    const at = node[i];
    const j = at < 0 ? 0 : at > LAST - 1 ? LAST - 1 : at | 0;
    const ex = px[j + 1] - px[j];
    const ey = py[j + 1] - py[j];
    const ez = pz[j + 1] - pz[j];
    let qx = x[i] - cx - px[j];
    let qy = y[i] - cy - py[j];
    let qz = z[i] - cz - pz[j];
    const t = (qx * ex + qy * ey + qz * ez) / (ex * ex + ey * ey + ez * ez + 1e-6);
    const to = j + t;
    node[i] = to > at + 1.5 ? at + 1.5 : to < at - 1.5 ? at - 1.5 : to;
    const u = t < 0 ? 0 : t > 1 ? 1 : t;
    const gx = dx[j] + (dx[j + 1] - dx[j]) * u;
    const gy = dy[j] + (dy[j + 1] - dy[j]) * u;
    const gz = dz[j] + (dz[j + 1] - dz[j]) * u;
    // how far off the middle line it swims, 1 is the edge
    const k = qx * gx + qy * gy + qz * gz;
    const fat = 1 / (thick[j] + (thick[j + 1] - thick[j]) * u);
    qx = ((qx - gx * k) * fat) / wide;
    qy = ((qy - gy * k) * fat) / high;
    qz = ((qz - gz * k) * fat) / wide;
    const off = sqrt(qx * qx + qy * qy + qz * qz) + 1e-4;
    const back = off > EDGE ? min(1.5, (off - EDGE) * 1.3) / off : 0;
    const s = ax[i] * stray;
    wx[i] = gx + gz * s - qx * back;
    wy[i] = gy + ay[i] * stray * 0.55 - qy * back;
    wz[i] = gz - gx * s - qz * back;
    // whoever has shot ahead waits, whoever was left behind comes after
    want[i] = pace * clamp(1 - (to > LAST ? to - LAST : to < 0 ? to : 0) * 0.22 * facing, 0.55, 1.5);
  }
}

/** in a ball or tower: round and round, each at its own distance from the middle, some on their way in, some on their way out */
function circle(school) {
  const { crowd, spec, round, ring, deep, spin, heading, pace, centre, base, clock } = school;
  const { n, x, y, z, wx, wy, wz, want, ax, ay } = crowd;
  const { stray, speed } = spec;
  const tower = spec.shape === 'tower';
  const hole = tower ? HOLE.tower : HOLE.ball;
  const heave = cos(clock * 0.6);
  const sway = sin(clock * 0.6);
  const cx = centre.x - base.x;
  const cy = centre.y - base.y;
  const cz = centre.z - base.z;
  for (let i = 0; i < n; i++) {
    if (round[i] === 0) continue;
    const rx = x[i] - cx;
    const rz = z[i] - cz;
    const rho = sqrt(rx * rx + rz * rz) + 1e-3;
    const ux = rx / rho;
    const uz = rz / rho;
    const wave = (ux * ux - uz * uz) * heave + 2 * ux * uz * sway;
    const wide = (rho / ring) * (1 + 0.09 * wave);
    const level = (y[i] - cy) / deep;
    const off = tower ? max(wide, level < 0 ? -level : level) : sqrt(wide * wide + level * level);
    // the ring heaves gently
    let up = ay[i] * stray * 0.6 + wave * 0.07;
    let out = ax[i] * stray;
    if (off > RIM) {
      const back = min(1.4, (off - RIM) * 3.5);
      if (!tower || wide > RIM) out -= (wide / off) * back;
      if (!tower || off > wide) up -= (level / off) * back;
    }
    if (wide < hole) out += min(1, (1 - wide / hole) * 1.4 + 0.1);
    out -= leanIn(speed, rho);
    const fast = speed * (0.8 + 0.2 * min(1.3, wide));
    const drift = pace / fast;
    wx[i] = -uz * spin + ux * out + heading.x * drift;
    wy[i] = up + heading.y * drift;
    wz[i] = ux * spin + uz * out + heading.z * drift;
    want[i] = fast;
  }
}
