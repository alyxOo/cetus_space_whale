// How schools of small fish live. The fish decide for themselves, the school only offers a direction. Every step of a school runs through its parts:
// where all of it is going (lead), who is close to whom (core/crowd.js), what each fish wants (travel or hover), and what frightens them (scare).
// Pure maths without drawing, so it can be tested.
import { createCrowd, look, part } from '../core/crowd.js';
import { PI, pow, TAU, v3 } from '../core/math.js';
import { HABITS, STEP } from './school/habits.js';
import { hover, hovers } from './school/hover.js';
import { lead } from './school/lead.js';
import { scare } from './school/scare.js';
import { settle } from './school/settle.js';
import { createStream } from './school/stream.js';
import { travel } from './school/travel.js';

export { HABITS, settle, STEP };
/** @typedef {ReturnType<typeof createSchool>} School */

const TALL = 1.3; // half the height of a tower, compared with its radius
const REBASE = 200; // units: farther from its base than this a school counts its places from a new one

/** how large a school of so many is. long, wide, high: half of a stream. ring: radius of a ball, a tower or a cloud. deep: half its height */
function measure({ room, size, shape }, count) {
  const water = count * pow(room * size, 3);
  const ball = (share) => pow((water * 3) / (4 * PI * share), 1 / 3);
  const wide = ball(3 * 0.62); // a stream is three times as long as wide, and flat
  const flat = shape === 'stream' ? 0.86 : shape === 'tower' ? TALL : 0.55;
  const ring = shape === 'tower' ? pow(water / (PI * 2 * TALL * 0.55), 1 / 3) : ball(shape === 'stream' ? 0.7 : flat);
  return { long: wide * 3, wide, high: wide * 0.62, ring, deep: ring * flat };
}

/**
 * One school. What the rest of the game uses: kind, spec (its habits), centre, goal, heading, place, radius, change, shown, ball, ballGoal, prey.
 * crowd: the fish. base: the point from which their places are counted. late: seconds since their last step
 * @param {string} kind
 * @param {object} options
 * @param {number} options.count
 * @param {ReturnType<typeof import('../core/random.js').createRandom>} options.random
 * @param {import('./school/habits.js').FishHabit} [options.habit]
 */
export function createSchool(kind, { count, random, habit = HABITS[kind] }) {
  const size = measure(habit, count);
  const crowd = createCrowd(count);
  const school = {
    kind,
    spec: habit,
    crowd,
    random,
    ...size,
    radius: habit.shape === 'stream' ? size.wide * 1.6 : size.ring,
    centre: v3(),
    goal: v3(),
    heading: v3(random.span(-1, 1), 0, random.span(-1, 1)).normalize(),
    place: null, // around what it lives, see life/gathering.js
    change: 0, // seconds until it goes somewhere else
    shown: 0, // 0..1, how far it has faded in
    ball: 0, // 0 a stream, 1 a turning ball. A cloud closes ranks
    ballGoal: 0,
    prey: false, // hunted
    clock: random() * 100,
    base: v3(),
    last: v3(), // where its middle was after the last step
    late: random() * STEP,
    step: STEP,
    looked: false,
    scared: false,
    spin: 1, // which way round a ball turns
    pace: habit.speed, // of the whole school at this moment
    aim: v3(), // where its front swims
    facing: 1, // 1: it is stretched out the way it swims, 0: it swims broadside
    ...createStream(),
    node: new Float32Array(count), // where in the stream each fish swims
    round: new Uint8Array(count), // 1: this one swims in the ball
  };
  for (let i = 0; i < count; i++) {
    crowd.seed[i] = random();
    crowd.size[i] = habit.size * (0.75 + 0.5 * crowd.seed[i]);
    crowd.beat[i] = random() * TAU;
    crowd.pace[i] = random.span(0.84, 1.16);
    crowd.push[i] = 1;
    crowd.stroke[i] = 0.6;
  }
  settle(school);
  return school;
}

/* ---------------------------------------------------------------- time passes */
const NOBODY = [];
/** one step of a whole school */
function live(school, dt, bodies) {
  const { crowd, spec } = school;
  lead(school, dt);
  // looking around takes the most time, so while they are calm they do it in every other step
  school.looked = school.scared || !school.looked;
  if (school.looked) look(crowd, spec, dt * (school.scared ? 1 : 2));
  if (hovers(spec)) hover(school, dt);
  else travel(school, dt);
  scare(school, dt, bodies);
  part(crowd, spec, dt);
  rebase(school);
}
const shift = v3();
/** far from its base a school counts from a new one, or the numbers would get rough */
function rebase({ crowd: { n, x, y, z }, base, centre }) {
  if (centre.distanceToSquared(base) < REBASE * REBASE) return;
  shift.subVectors(base, centre);
  for (let i = 0; i < n; i++) {
    x[i] += shift.x;
    y[i] += shift.y;
    z[i] += shift.z;
  }
  base.copy(centre);
}
/** when somebody has put the school somewhere else, the fish come along */
function follow({ centre, base, last }) {
  if (centre.distanceToSquared(last) > 4) base.add(centre).sub(last);
  last.copy(centre);
}
/**
 * Lets time pass. Returns true if the fish have new places
 * @param {School} school
 * @param {number} dt
 * @param {object} [options]
 * @param {number} [options.step] seconds between two places of a fish, small when it is close
 * @param {import('./school/scare.js').Large[]} [options.bodies] what they flee from
 */
export function advance(school, dt, { step = STEP, bodies = NOBODY } = {}) {
  let moved = false;
  follow(school);
  school.late += dt;
  while (school.late >= school.step) {
    school.late -= school.step;
    school.step = school.scared ? step / 2 : step; // in a panic everything goes fast
    live(school, school.step, bodies);
    moved = true;
  }
  school.last.copy(school.centre);
  return moved;
}
/** out of sight only the school as a whole moves on, and takes everybody along */
export function drift(school, dt) {
  const { centre, base, last } = school;
  follow(school);
  if (school.place) lead(school, dt);
  base.add(centre).sub(last);
  last.copy(centre);
}
/** where fish i is seen at this moment, in the world */
export function placeOf({ crowd: { x, y, z, mx, my, mz }, late, step, base }, i, out = v3()) {
  const t = late - step;
  return out.set(x[i] + mx[i] * t, y[i] + my[i] * t, z[i] + mz[i] * t).add(base);
}
