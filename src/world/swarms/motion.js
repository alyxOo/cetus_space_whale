// How a swarm moves while nobody disturbs it: every portion on its own slow round, closer to the middle and farther out in turns. A school is on the move
// together.
import { cos, exp, sin } from '../../core/math.js';
import { EATEN } from './portions.js';

const ALONG = 0.85; // how fast a school swims its round, compared with the usual speed of the animals
const PACE = { alone: 0.8, together: 0.25 }; // the same for the rounds of the portions: in a school they matter less
const SWAY = { rate: 0.31, share: 0.14 }; // closer to the middle and farther out, radians a second and how much
const RISE = { rate: 0.37, share: 0.09, speed: 0.0333 }; // up and down, in radii of the swarm. speed: rate times share
const HOMEWARD = 0.45; // how fast a portion drifts back to its round, as a rate per second

/** a school turns round the middle of its swarm */
function turnSchool(swarm, { tour, speed }, dt) {
  if (tour) swarm.turn += (swarm.spin * speed * ALONG * dt) / (tour * swarm.radius);
}

/** nothing jumps: what has been pulled away from its round drifts back */
function driftHome({ pulled: { x, y, z } }, { first, end }, dt) {
  const left = exp(-dt * HOMEWARD);
  for (let i = first; i < end; i++) {
    x[i] *= left;
    y[i] *= left;
    z[i] *= left;
  }
}

/**
 * Moves on the places where the portions of a swarm belong
 * @param {import('./portions.js').Portions} portions
 * @param {import('../swarms.js').Swarm} swarm
 * @param {import('./habits.js').Habit} habit
 * @param {number} dt
 * @param {number} clock  seconds since the beginning
 */
function swimRounds(portions, swarm, { tour, speed }, dt, clock) {
  const { base, home, mood, pulled, orbit, phase } = portions;
  const { x, y, z, vx, vy, vz } = home;
  const { center, radius, spin, first, end, helped } = swarm;
  const middleX = center.x - base.x;
  const middleY = center.y - base.y;
  const middleZ = center.z - base.z;
  // the round of the school, and how fast it swims
  const wide = tour * radius;
  const along = tour ? speed * ALONG * spin : 0;
  const schoolX = wide * cos(swarm.turn);
  const schoolZ = wide * sin(swarm.turn);
  const schoolVx = sin(swarm.turn) * along;
  const schoolVz = cos(swarm.turn) * along;
  // the rounds of the portions in it
  const reach = radius * (1 - tour);
  const pace = (tour ? PACE.together : PACE.alone) * (1 + (helped?.spins ?? 0));
  const sway = clock * SWAY.rate;
  const rise = clock * RISE.rate;
  for (let i = first; i < end; i++) {
    if (mood[i] === EATEN) continue;
    const p = phase[i];
    const rho = reach * orbit.wide[i] * (1 + SWAY.share * sin(sway + p));
    const turn = (spin * speed * orbit.fast[i] * pace) / (rho + 0.12 * radius); // nobody spins on the spot in the middle
    const angle = (orbit.angle[i] += turn * dt);
    const c = cos(angle);
    const s = sin(angle);
    x[i] = middleX + rho * c + schoolX + pulled.x[i];
    y[i] = middleY + radius * (orbit.high[i] + RISE.share * sin(rise + p * 2)) + pulled.y[i];
    z[i] = middleZ + rho * s + schoolZ + pulled.z[i];
    vx[i] = -s * rho * turn - schoolVx;
    vy[i] = radius * RISE.speed * cos(rise + p * 2);
    vz[i] = c * rho * turn + schoolVz;
  }
}

/**
 * One step of a swarm that nobody disturbs. every: its portions only move in every so many frames, because nobody can see them. frame, clock: the number of this
 * one, and the seconds since the beginning
 * @param {import('./portions.js').Portions} portions
 * @param {import('../swarms.js').Swarm} swarm
 * @param {import('./habits.js').Habit} habit
 * @param {number} dt  0 while it is stunned
 * @param {{ every: number, frame: number, clock: number }} when
 */
export function moveOn(portions, swarm, habit, dt, { every, frame, clock }) {
  if (!dt) return;
  turnSchool(swarm, habit, dt);
  driftHome(portions, swarm, dt);
  if ((frame + swarm.id) % every === 0) swimRounds(portions, swarm, habit, dt * every, clock);
}
