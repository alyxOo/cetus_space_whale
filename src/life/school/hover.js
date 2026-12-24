// What every single fish wants in a cloud: it holds its own spot against the current and looks into it, now and then it darts for a morsel. Whoever
// hovers upright does the same with the nose down.
import { turnNose } from '../../core/crowd.js';
import { atan2, clamp, cos, exp, min, round, sin, sqrt, TAU, v3 } from '../../core/math.js';

/** true for the kinds that stay in one place instead of swimming along */
export const hovers = ({ shape }) => shape === 'cloud' || shape === 'upright';

/** is a spot inside the cloud? Its outline has bulges that wander, so it never looks like an egg */
export function inCloud({ ring, deep, clock }, x, y, z) {
  const a = atan2(z, x);
  const bulge = 1 + 0.2 * sin(a * 2 + clock * 0.05) + 0.16 * sin(a * 3 - clock * 0.03 + 1) + 0.12 * sin(a * 5 + y + 2);
  return (x * x + z * z) / (ring * bulge) ** 2 + (y / (deep * (0.8 + 0.3 * sin(a + 1 + clock * 0.02)))) ** 2 < 1;
}
/** it picks another spot in the cloud, or darts */
function pick(school, i) {
  const { crowd, spec, random } = school;
  const { ax, ay, az, push, left } = crowd;
  const dart = random() < 0.16;
  const far = spec.size * spec.room * (dart ? 0.9 : 0.3 + random() * 2.3);
  for (let tries = 0; tries < 4; tries++) {
    const x = ax[i] + (random() * 2 - 1) * far;
    const y = ay[i] + (random() * 2 - 1) * far * 0.7;
    const z = az[i] + (random() * 2 - 1) * far;
    if (!inCloud(school, x, y, z)) {
      // a spot that the cloud has left behind: a little closer to the middle
      ax[i] *= 0.97;
      ay[i] *= 0.97;
      az[i] *= 0.97;
      continue;
    }
    ax[i] = x;
    ay[i] = y;
    az[i] = z;
    break;
  }
  push[i] = dart ? 3.2 : 0.6 + random();
  left[i] = random.span(...(dart ? spec.push : spec.glide));
}

const toward = v3();
/** one step for everybody */
export function hover(school, dt) {
  const { crowd, spec, heading, pace: along, ball, clock, base, centre, spin } = school;
  const { n, x, y, z, hy, wx, wy, wz, mx, my, mz, sx, sy, sz, fx, fy, fz, ax, ay, az } = crowd;
  const { speed, pace, push, left, beat, stroke, extra: roll, fear, seed } = crowd;
  const upright = spec.shape === 'upright';
  const cx = centre.x - base.x;
  const cy = centre.y - base.y;
  const cz = centre.z - base.z;
  const usual = spec.speed;
  const current = usual * 0.8;
  const tight = 1 - 0.4 * ball;
  const turning = ball * 0.25 * spin * dt; // closing ranks, the whole cloud begins to turn
  const nimble = 1 - exp(-dt * 3.5);
  const manner = { grip: 3, most: spec.turn, soft: 1 - exp(-dt / 0.12) };
  const calm = exp(-dt * 1.1);
  const lazy = 1 - exp(-dt * 6);
  const beats = spec.beat * TAU * dt;
  for (let i = 0; i < n; i++) {
    if ((left[i] -= dt) < 0) pick(school, i);
    if (turning !== 0) {
      const a = ax[i];
      ax[i] -= az[i] * turning;
      az[i] += a * turning;
    }
    const gx = cx + ax[i] * tight - x[i];
    const gy = cy + ay[i] * tight - y[i];
    const gz = cz + az[i] * tight - z[i];
    const g = sqrt(gx * gx + gy * gy + gz * gz) + 1e-5;
    // far from its spot it hurries
    const k = min(1.3, (usual * pace[i] * push[i] * (g > 2 ? min(3, g * 0.5) : 1)) / g);
    // the swell lifts one end of the cloud before the other
    const swell = along + sin(clock * 0.8 - (ax[i] * heading.x + az[i] * heading.z) * 0.22 + seed[i] * 0.5) * usual * 0.45;
    let vx = gx * k + heading.x * swell + sx[i] * usual;
    let vy = gy * k + heading.y * along + sy[i] * usual;
    let vz = gz * k + heading.z * swell + sz[i] * usual;
    let quick = nimble;
    const f = fear[i];
    if (f > 0.02) {
      const s = spec.dash * (0.7 + 0.5 * seed[i]) * 0.6;
      vx += fx[i] * s;
      vy += fy[i] * s;
      vz += fz[i] * s;
      quick = min(1, nimble * (1 + 2 * f));
      fear[i] = f * calm;
    }
    // here the wishes keep the speed it has, because it may drift any way it likes
    vx = wx[i] += (vx - wx[i]) * quick;
    vy = wy[i] += (vy - wy[i]) * quick;
    vz = wz[i] += (vz - wz[i]) * quick;
    x[i] += (mx[i] = vx) * dt;
    y[i] += (my[i] = vy) * dt;
    z[i] += (mz[i] = vz) * dt;
    manner.most = spec.turn * (1 + 1.5 * f);
    let v;
    if (upright) {
      // nose down, leaning a little into every move. The back leads, and all face the same way, but never quite
      const own = clock * 0.45 + seed[i] * 40;
      turnNose(crowd, i, toward.set(vx * 0.12 + 0.07 * sin(own), -1, vz * 0.12 + 0.07 * cos(own * 0.9)), manner, dt);
      const face = atan2(-heading.x - vx * 0.5, heading.z + vz * 0.5) + 0.5 * sin(own * 0.7) - roll[i];
      roll[i] += clamp((face - TAU * round(face / TAU)) * 1.6, -manner.most, manner.most) * dt;
      v = sqrt(vx * vx + vz * vz);
    } else {
      // it looks where the water comes from, and where it swims
      const wide = vx + heading.x * current;
      const up = (vy + heading.y * current) * 0.7;
      const deep = vz + heading.z * current;
      manner.grip = 4 * (1 + f);
      turnNose(crowd, i, toward.set(wide, up, deep), manner, dt);
      hy[i] = clamp(hy[i], -0.75, 0.75);
      v = sqrt(wide * wide + up * up + deep * deep);
    }
    speed[i] = v;
    stroke[i] += (clamp(0.25 + (0.45 * v) / usual, 0.15, 1.5) - stroke[i]) * lazy;
    const phase = beat[i] + beats * (0.35 + 0.8 * stroke[i]);
    beat[i] = phase > TAU ? phase - TAU : phase;
  }
}
