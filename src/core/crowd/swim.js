// How bodies turn and swim: a nose turns softly and never too fast, and everybody swims where its nose points.
import { exp, min, sqrt, TAU, v3 } from '../math.js';

const GRIP = 6; // how briskly a swimming body turns toward where it wants to go
const STEEPEST = 0.8; // nobody swims straight up or down
export const JET = 1.9; // whoever swims in jets shoots ahead so many times as fast as it wants to be, and only glides in between
/** how far inside a ring a body has to aim to stay on it, at this speed and distance from the middle */
export const leanIn = (speed, radius) => speed / (radius * GRIP);

/**
 * Turns the nose of body i toward a direction, whatever length that has. It starts and stops softly.
 * @param {import('../crowd.js').Crowd} crowd
 * @param {number} i
 * @param {{ x: number, y: number, z: number }} toward
 * @param {object} manner
 * @param {number} manner.grip how briskly it follows
 * @param {number} manner.most radians a second, it never turns faster
 * @param {number} manner.soft share of the new turn that it takes on in this step
 * @param {number} dt
 */
export function turnNose(crowd, i, toward, manner, dt) {
  const { hx, hy, hz, tx, ty, tz } = crowd;
  const { x, y, z } = toward;
  const { grip, most, soft } = manner;
  let nx = hx[i];
  let ny = hy[i];
  let nz = hz[i];
  const l = 1 / sqrt(x * x + y * y + z * z + 1e-12);
  const c = (x * nx + y * ny + z * nz) * l;
  let ex = x * l - nx * c;
  let ey = y * l - ny * c;
  let ez = z * l - nz * c;
  let off = sqrt(ex * ex + ey * ey + ez * ez);
  if (c < 0) {
    // the way lies behind: around as fast as it can
    if (off < 1e-3) {
      ex = i & 1 ? nz : -nz;
      ey = 0;
      ez = i & 1 ? -nx : nx;
      off = sqrt(ex * ex + ez * ez) + 1e-6;
    }
    const full = 1 / off;
    ex *= full;
    ey *= full;
    ez *= full;
    off = 1;
  }
  const much = off * grip > most ? most / off : grip;
  let ux = tx[i];
  let uy = ty[i];
  let uz = tz[i];
  ux += (ex * much - ux) * soft;
  uy += (ey * much - uy) * soft;
  uz += (ez * much - uz) * soft;
  const slip = ux * nx + uy * ny + uz * nz;
  tx[i] = ux -= nx * slip;
  ty[i] = uy -= ny * slip;
  tz[i] = uz -= nz * slip;
  nx += ux * dt;
  ny += uy * dt;
  nz += uz * dt;
  const m = 1 / sqrt(nx * nx + ny * ny + nz * nz + 1e-12);
  hx[i] = nx * m;
  hy[i] = ny * m;
  hz[i] = nz * m;
}

const toward = v3();
/**
 * Everybody turns toward where it wants to go, minds its neighbours, and swims where its nose points. So nobody swims sideways or backward.
 * @param {import('../crowd.js').Crowd} crowd
 * @param {import('../crowd.js').Habit} habit
 * @param {number} dt
 */
export function swimOn(crowd, habit, dt) {
  const { n, x, y, z, hx, hy, hz, mx, my, mz, wx, wy, wz, sx, sy, sz, fx, fy, fz } = crowd;
  const { want, speed, pace, push, beat, stroke, fear, seed } = crowd;
  const { dash, turn, pulses, drag = 1.8 } = habit;
  const manner = { grip: GRIP, most: turn, soft: 1 - exp(-dt / 0.1) };
  const usual = 1 / habit.speed;
  const quicker = 1 - exp(-dt * (pulses ? 9 : 5));
  const slower = 1 - exp(-dt * drag);
  const calm = exp(-dt * 1.1);
  const lazy = 1 - exp(-dt * 6);
  const beats = habit.beat * TAU * dt;
  for (let i = 0; i < n; i++) {
    let gx = wx[i] + sx[i];
    let gy = wy[i] + sy[i] * 0.8; // small fish rather turn aside than up or down
    let gz = wz[i] + sz[i];
    // a jet: for a third of the beat it shoots ahead, then it only glides
    let goal = want[i] * pace[i] * (pulses ? (beat[i] > 1.6 && beat[i] < 3.9 ? JET : 0.35) : push[i]);
    const f = fear[i];
    if (f > 0.02) {
      gx += fx[i];
      gy += fy[i] * 0.8;
      gz += fz[i];
      goal += (dash * (0.75 + 0.5 * seed[i]) - goal) * min(1, f * 1.4);
      fear[i] = f * calm;
    }
    manner.most = turn * (1 + 1.6 * f);
    turnNose(crowd, i, toward.set(gx, gy, gz), manner, dt);
    const steep = hy[i];
    if (steep > STEEPEST || steep < -STEEPEST) {
      const flat = 0.6 / sqrt(1 - steep * steep + 1e-9);
      hx[i] *= flat;
      hy[i] = steep > 0 ? STEEPEST : -STEEPEST;
      hz[i] *= flat;
    }
    // someone right ahead slows it down, someone right behind makes it faster
    const nose = (sx[i] * hx[i] + sy[i] * hy[i] + sz[i] * hz[i]) * 0.5;
    goal *= 1 + (nose < -0.5 ? -0.5 : nose > 0.4 ? 0.4 : nose);
    const more = goal - speed[i];
    const v = (speed[i] += more * (more > 0 ? quicker : slower));
    x[i] += (mx[i] = hx[i] * v) * dt;
    y[i] += (my[i] = hy[i] * v) * dt;
    z[i] += (mz[i] = hz[i] * v) * dt;
    // the tail works when it wants to go faster, and rests in a glide
    const effort = 0.5 + more * usual * 1.6;
    stroke[i] += ((effort < 0.12 ? 0.12 : effort > 1.5 ? 1.5 : effort) - stroke[i]) * lazy;
    const phase = beat[i] + beats * (pulses ? (0.75 + 0.5 * seed[i]) * (1 + f) : 0.3 + 0.35 * v * usual + 0.6 * stroke[i]);
    beat[i] = phase > TAU ? phase - TAU : phase;
  }
}
