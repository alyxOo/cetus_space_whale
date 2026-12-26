// How a body turns: softly, never faster than it can, with its back up. Everything here gives the same at any frame rate.
import { abs, atan2, clamp, damp, exp, hypot, min } from '../../core/math.js';
import { Quaternion, Vector3 } from 'three';

/** 0..1, how far a value has eased toward 1 after dt seconds at this rate */
export const share = (rate, dt) => 1 - exp(-rate * dt);

/**
 * How a body turns at the moment, kept from frame to frame, all in rad/s
 * @typedef {object} Motion
 * @property {number} yaw    nose to the left
 * @property {number} lift   nose up
 * @property {number} twist  about its own axis
 * @property {number} most   it never turns faster than this
 * @property {number} grip   how briskly it follows, per second
 * @property {number} level  how briskly it brings its back up again, per second
 */

/** @returns {Motion} */
export const createMotion = ({ most = 1, grip = 1.2, level = 0.9 } = {}) => ({ yaw: 0, lift: 0, twist: 0, most, grip, level });

/** @param {Motion} motion */
export function stopTurning(motion) {
  motion.yaw = motion.lift = motion.twist = 0;
}

const undo = new Quaternion();
const local = new Vector3();
/**
 * Turns the nose toward a direction the way an animal does, within the limits of its motion and with a soft start and stop.
 * ceiling: where its back should point
 * @param {{ heading: Quaternion, axes: () => void }} body
 * @param {Motion} motion
 */
export function steer(body, motion, direction, ceiling, dt) {
  const { most, grip, level } = motion;
  undo.copy(body.heading).invert();
  local.copy(direction).applyQuaternion(undo);
  const off = hypot(local.x, local.y);
  const angle = atan2(off, local.z);
  let yaw = 0;
  let lift = 0;
  if (off > 1e-4) {
    let x = local.x / off;
    const y = local.y / off;
    // straight behind both ways round are equally short: carry on with the turn that has begun
    if (angle > 2.6 && x * motion.yaw < 0 && abs(motion.yaw) > 0.05) x = -x;
    const rate = min(angle * grip, most);
    yaw = x * rate;
    lift = y * rate;
  } else if (local.z < 0) yaw = motion.yaw < 0 ? -most : most;
  local.copy(ceiling).applyQuaternion(undo);
  const flat = hypot(local.x, local.y);
  const roll = flat > 1e-3 ? clamp(atan2(-local.x, local.y) * level, -most, most) * min(1, flat * 1.4) : 0;
  const quick = grip * 4;
  motion.yaw = damp(motion.yaw, yaw, quick, dt);
  motion.lift = damp(motion.lift, lift, quick, dt);
  motion.twist = damp(motion.twist, roll, quick, dt);
  spinBody(body, motion.yaw * dt, motion.lift * dt, motion.twist * dt);
}

const turn = new Quaternion();
/** turns a body about its own axes by small angles */
export function spinBody(body, yaw, lift, twist) {
  turn.set(-lift / 2, yaw / 2, twist / 2, 1).normalize();
  body.heading.multiply(turn).normalize();
  body.axes();
}

const AXES = ['x', 'y', 'z'];
/** one step of a spring that never overshoots, stable for any dt. Writes value and speed into the two vectors */
export function spring(value, speed, goal, stiffness, dt) {
  const f = 1 + 2 * dt * stiffness;
  const a = dt * stiffness * stiffness;
  const b = dt * a;
  const inv = 1 / (f + b);
  for (const k of AXES) {
    const x = value[k];
    const v = speed[k];
    value[k] = (f * x + dt * v + b * goal[k]) * inv;
    speed[k] = (v + a * (goal[k] - x)) * inv;
  }
}
