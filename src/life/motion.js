// How the animals move: rolls, curls, strokes of the tail and of the side fins. Everything hangs on soft springs, so tips always arrive a little late.
// This module drives the pose, motion/bend.js bends the body into it, motion/eyes.js moves the eyes.
import { now } from '../core/clock.js';
import { clamp, cos, damp, ease, lerp, max, min, pow, sin, sqrt } from '../core/math.js';
import { KIND } from './motion/bend.js';

export { bendPoint } from './motion/bend.js';

/**
 * The style of a species. All lengths are shares of the body length, rates are radians a second
 * @typedef {object} Gait
 * @property {[number, number]} beat  slowest and fastest stroke
 * @property {number} sweep  how far the tail goes
 * @property {number} hold  how much of a wave the body holds
 * @property {number} neck  how much the head joins in
 * @property {number} bend  how far it curls into a turn
 * @property {number} row  how much the side fins work
 * @property {number} glide  0 beats all the time, 1 rests long between strokes
 * @property {number} head  how far it turns its head to what it looks at
 */
/** @typedef {import('./motion/bend.js').Pose} Pose */
/** @typedef {typeof STILL} Wish */

const STEP = 1 / 60;
/**
 * The side fins of whales are soft, those of fish stiff. raised, swept: how they are held at rest. dive, back: how much speed presses them down and back,
 * brake: how much braking brings them forward, loose: how much their tips lag behind
 */
const SOFT = { raised: -0.12, swept: 0.12, dive: 1, back: 0.7, brake: 0.45, loose: 1 };
const STIFF = { raised: 0.02, swept: 0, dive: 1 - 0.7, back: 0.12, brake: 0.15, loose: 0.4 };
const LYING = { raised: 0.62, swept: 0.42, folded: -0.95 }; // and how they are held by whoever lies on a ground. folded: the one below, on its side
/** the springs on which they hang */
const SPRINGS = { raise: { tight: 62, damped: 12.4 }, sweep: { tight: 40, damped: 11 }, twist: { tight: 70, damped: 14 } };

/** What a body is asked to do, seen from the body itself: what is a turn for the eye is an arch for one that lies on its side */
const STILL = {
  side: 0, // nose toward its own left side, rad/s
  arch: 0, // up along its own back, rad/s
  steer: 0, // to the right, -1 to 1
  noseUp: 0, // -1 to 1
  toss: 0, // rolls over, -1 to 1
  onBack: 0, // 0 to 1
  onSide: 0, // -1 on its left side, 1 on its right
  fast: 0, // 0 to 1
  push: 0, // 0 to 1
  brake: 0, // 0 to 1
  lying: 0, // 0 to 1, with how much of its weight it lies on a ground
};

/**
 * Drives the pose. Returns move(animal, dt, { yaw, lift, fast, effort, touch })
 * @param {Pose} pose
 * @param {Gait} gait
 * @param {number} grown  how large it is compared with an adult
 * @param {number} seed
 */
export function createMotion(pose, gait, grown, seed) {
  const size = pose.uForm.value[1] / 12.6; // turns and curls are drawn for the humpback and scaled
  const wish = { ...STILL };
  const bendSpine = createSpine(pose, gait, size);
  const beatTail = createTail(pose, gait, { size, grown, seed });
  const rowFins = createSideFins(pose, gait, size, seed);
  const advance = (animal, dt, how) => {
    const left = rollOver(animal, dt);
    readWish(wish, animal, left, how);
    bendSpine(wish, animal.turnedSpeed, dt);
    beatTail(wish, dt);
    turnHead(pose, gait, wish, animal.gaze, dt);
    rowFins(wish, dt);
  };
  return (animal, dt, how) => {
    // small even steps, so a slow machine sees the same movement
    let time = min(dt, 0.25);
    while (time > 1e-5) {
      const part = min(time, STEP);
      advance(animal, part, how);
      time -= part;
    }
  };
}

/** turns it about its own axis. Returns how far it had to go */
function rollOver(animal, dt) {
  const left = animal.turnedGoal - animal.turned;
  animal.turnedSpeed = damp(animal.turnedSpeed, clamp(left * 2.3, -2.2, 2.2), 4.2, dt);
  animal.turned += animal.turnedSpeed * dt;
  return left;
}

/** @param {Wish} wish */
function readWish(wish, animal, left, { yaw, lift, fast, effort, touch }) {
  const lying = animal.lean + animal.turned;
  wish.fast = fast;
  wish.side = yaw * cos(lying) + lift * sin(lying);
  wish.arch = lift * cos(lying) - yaw * sin(lying);
  wish.steer = clamp(-yaw / 1.1, -1, 1);
  wish.noseUp = clamp(wish.arch / 1.1, -1, 1);
  wish.toss = clamp(left / 1.1, -1, 1);
  wish.onBack = 0.5 - 0.5 * cos(animal.turned);
  wish.onSide = sin(animal.turned);
  wish.push = clamp(effort);
  wish.brake = clamp(-effort * 1.4 - 0.12);
  wish.lying = touch?.strength ?? 0;
}

/**
 * @param {Pose} pose
 * @param {Gait} gait
 */
function createSpine(pose, gait, size) {
  const kind = pose.uKind.value;
  const bend = 5 * size * gait.bend;
  const climb = kind === KIND.fish ? 0.45 : 1; // the spine of a shark bends more to the side than up
  /** @param {Wish} wish */
  return ({ side, arch, steer, toss }, rolling, dt) => {
    const t = pose.uTurn.value;
    t[0] = damp(t[0], side * bend, 4, dt);
    t[1] = damp(t[1], arch * bend * climb, 4, dt);
    t[2] = damp(t[2], rolling * 0.42 + steer * 0.2, 6, dt);
    // a manta raises one wing, the back fin of the others is pushed aside
    t[3] = damp(
      t[3],
      kind === KIND.ray ? clamp(-steer * 0.8 - toss * 1.4, -1.6, 1.6) : clamp(rolling * 0.5 + side * 0.7, -1.4, 1.4),
      5,
      dt,
    );
  };
}

/**
 * Strokes in bouts, with rests between them when there is no hurry
 * @param {Pose} pose
 * @param {Gait} gait
 */
function createTail(pose, gait, { size, grown, seed }) {
  const [slow, quick] = gait.beat;
  const brisk = min(1.7, 1 / sqrt(grown)); // the young beat faster
  const sweep = gait.sweep * pose.uForm.value[1];
  let lazy = 0; // 0 beating, 1 gliding
  pose.uWave.value[0] = (seed % 89) * 0.9;
  /** @param {Wish} wish */
  return ({ fast, push, brake }, dt) => {
    const rest = ease(0.5 + 0.9 * sin(now() * (0.36 / max(0.5, size ** 0.35)) + seed)) * gait.glide * (1 - fast) * (1 - push);
    lazy = damp(lazy, rest, 1.4, dt);
    const w = pose.uWave.value;
    w[0] += dt * brisk * lerp(slow, quick, pow(clamp(fast * 0.8 + push * 0.35), 0.8)) * (1 - 0.72 * lazy) * (1 - 0.35 * brake);
    const far = sweep * lerp(0.92, 1.45, clamp(fast * 0.7 + push * 0.6));
    w[1] = damp(w[1], far * (1 - 0.8 * lazy) * (1 - 0.5 * brake) * (1 - 0.3 * pose.uVoice.value), 2, dt);
  };
}

/**
 * The head looks where it goes, and at what it is interested in
 * @param {Pose} pose
 * @param {Gait} gait
 * @param {Wish} wish
 */
function turnHead(pose, gait, { side, arch }, gaze, dt) {
  const h = pose.uHead.value;
  h[0] = damp(h[0], clamp(side * 0.12, -0.12, 0.12) + gaze.yaw * gait.head, 3, dt);
  h[1] = damp(h[1], clamp(arch * 0.05, -0.08, 0.08) + gaze.pitch * gait.head, 3, dt);
}

/** draws a joint toward a goal. joint: { at, speed } */
function spring(joint, goal, { tight, damped }, dt) {
  joint.speed += ((goal - joint.at) * tight - joint.speed * damped) * dt;
  joint.at += joint.speed * dt;
}

/**
 * Side fins row, push off, lean into turns, trim the nose, brake, and throw the body over
 * @param {Pose} pose
 * @param {Gait} gait
 */
function createSideFins(pose, gait, size, seed) {
  const hold = pose.uKind.value === KIND.whale ? SOFT : STIFF;
  const fins = [0, 1].map(() => ({ raise: { at: -0.2, speed: 0 }, sweep: { at: 0.2, speed: 0 }, twist: { at: 0, speed: 0 } }));
  let rowing = (seed % 97) * 0.7;
  /** @param {Wish} wish */
  return ({ fast, steer, noseUp, toss, onBack, onSide, push, brake, lying }, dt) => {
    const voice = pose.uVoice.value;
    const spread = lying * (1 - onBack); // on its belly a ground pushes them up and back
    // without hurry they row in bouts as well
    const calm = ease(0.5 + 0.8 * sin(now() * 0.43 + seed * 9));
    const swing = lerp((0.1 + 0.4 * calm * (1 - fast)) * (1 - brake), 0.85, push) * (1 - 0.4 * voice) * gait.row;
    rowing += dt * (1.65 + 2.7 * push - 0.5 * voice) * (0.75 + 0.25 / max(0.3, size));
    for (const i of [0, 1]) {
      const { raise, sweep, twist } = fins[i];
      const hand = i ? -1 : 1;
      const h = rowing + i * onBack * 2.4; // on its back it waves them in turn
      const up =
        hold.raised -
        0.26 * fast * hold.dive +
        0.12 * voice -
        0.2 * onBack +
        swing * sin(h) +
        hand * (0.52 * steer + 0.95 * toss) +
        0.28 * noseUp;
      const back = hold.swept + hold.back * fast * (1 - push) - 0.2 * voice - hold.brake * brake + 0.24 * swing * sin(h + 0.5);
      const turn = -swing * cos(h) - 0.62 * noseUp - 0.75 * brake - hand * 0.55 * toss;
      const raised = lerp(lerp(up, LYING.raised, spread), LYING.folded, lying * max(0, -hand * onSide));
      spring(raise, clamp(raised, -1.15, 1.1), SPRINGS.raise, dt);
      spring(sweep, lerp(back, LYING.swept, spread), SPRINGS.sweep, dt);
      spring(twist, turn * (1 - spread), SPRINGS.twist, dt);
      const f = pose.uFin.value;
      f[i * 4] = raise.at;
      f[i * 4 + 1] = sweep.at;
      f[i * 4 + 2] = twist.at;
      f[i * 4 + 3] = clamp(-raise.speed * 0.12, -0.5, 0.5) * hold.loose;
    }
  };
}
