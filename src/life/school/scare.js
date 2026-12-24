// Something large comes: it parts a school like a fountain. Before its nose the fish run on and out to the sides, beside it they turn toward its tail,
// and behind it the school closes again.
import { clamp, cos, max, min, sin, sqrt, v3 } from '../../core/math.js';

const way = v3();
/**
 * Everybody close to one of the bodies takes fright, and is pushed out of its way.
 * @param {import('../school.js').School} school
 * @param {number} dt
 * @param {Large[]} bodies
 * @typedef {object} Large something large that swims: an animal of life/animal.js, or whatever looks like one
 * @property {import('three').Vector3} position
 * @property {import('three').Vector3} forward
 * @property {number} length
 * @property {number} girth half its width
 * @property {number} depth half its height
 * @property {number} [speed]
 */
export function scare(school, dt, bodies) {
  const { crowd, spec, long, ring } = school;
  if (school.scared) for (const column of [crowd.fx, crowd.fy, crowd.fz]) column.fill(0);
  school.scared = false;
  const extent = max(spec.shape === 'stream' ? long : 0, ring * 1.5);
  for (const body of bodies) flee(school, dt, body, extent);
}
/** extent: how far the school reaches from its middle */
function flee(school, dt, { position, forward: A, length, girth, depth, speed = 0 }, extent) {
  const { crowd, spec, centre, base } = school;
  const { n, x, y, z, mx, my, mz, fx, fy, fz, fear, seed, size } = crowd;
  const half = length * 0.5;
  const fat = max(girth, depth, length * 0.1);
  const early = min(45, 3 + speed * 0.45); // so far before its nose they notice it
  const wide = fat * 2 + 1.5 + spec.size * 4;
  // where it will be when they have made this step
  way
    .copy(position)
    .addScaledVector(A, speed * dt)
    .sub(base);
  const { x: bx, y: by, z: bz } = way;
  way.negate().add(centre).sub(base);
  way.addScaledVector(A, -clamp(way.dot(A), -half, half + early));
  if (way.length() > extent + wide) return;
  school.scared = true;
  const alarm = 0.35 + 0.65 * clamp(speed / 25);
  for (let i = 0; i < n; i++) {
    const rx = x[i] - bx;
    const ry = y[i] - by;
    const rz = z[i] - bz;
    const s = rx * A.x + ry * A.y + rz * A.z;
    if (s > half + early || s < -half - wide) continue;
    const at = max(s, -half);
    let qx = rx - A.x * at;
    let qy = ry - A.y * at;
    let qz = rz - A.z * at;
    let d = sqrt(qx * qx + qy * qy + qz * qz);
    const far = wide * (0.8 + 0.4 * seed[i]); // each has its own courage
    if (d > far) continue;
    if (d < 0.02) {
      // right in its way: each has its own side
      qx = 0.02 * sin(seed[i] * 60);
      qy = 0.02 * cos(seed[i] * 60);
      d = 0.02;
    }
    qx /= d;
    qy /= d;
    qz /= d;
    const ahead = s > half ? (s - half) / early : 0;
    const k = (1 - d / far) * (1 - ahead) * alarm;
    const on = s > half ? 0.45 : s < 0 ? -0.5 : -0.2;
    fx[i] += (qx * 2.6 + A.x * on) * k;
    fy[i] += (qy * 2.2 + A.y * on) * k;
    fz[i] += (qz * 2.6 + A.z * on) * k;
    fear[i] = max(fear[i], min(1, k * 1.5));
    // the water before a moving body makes way, and carries along whatever swims in it
    const skin = s > half ? fat * (0.45 - 0.9 * ahead) : fat * sqrt(max(0.15, 1 - 0.8 * (s / half) ** 2));
    const need = skin + size[i] * 0.7 - d;
    if (need <= 0) continue;
    const v = min(need * 18, 50);
    x[i] += qx * v * dt;
    y[i] += qy * v * dt;
    z[i] += qz * v * dt;
    mx[i] += qx * v;
    my[i] += qy * v;
    mz[i] += qz * v;
  }
}
