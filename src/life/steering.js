// How a swimming body turns, glides and keeps off the skin of others. Pure maths without drawing, so it can be tested.
import { Quaternion, Vector3 } from 'three';
import { atan2, clamp, cos, damp, exp, hypot, max, min, PI, pow, sin, sqrt } from '../core/math.js';
import { SPECIES } from '../data/species.js';

/** half the width and half the height of each body as a share of its length, until the drawn animal says it itself */
const BUILD = {
  humpback: [0.114, 0.108],
  bluewhale: [0.074, 0.078],
  spermwhale: [0.1, 0.115],
  orca: [0.115, 0.125],
  dolphin: [0.09, 0.1],
  narwhal: [0.115, 0.115],
  whaleshark: [0.105, 0.085],
  hammerhead: [0.085, 0.085],
  manta: [0.55, 0.085],
};
// how long the young are compared with their mothers
const YOUNG = { humpback: 0.33, bluewhale: 0.3, spermwhale: 0.38, orca: 0.38, dolphin: 0.42, narwhal: 0.38 };
// where a body begins and ends, as a share of its length ahead of the origin
export const NOSE = 0.43;
export const TAIL = -0.57;
const WIDEST = 0.03;

/**
 * A body without a mesh. It has the same pose as a drawn animal (life/animal.js), so far away groups, tests and drawn animals
 * all swim with the same code.
 */
export function createGhost(species, { seed = 1, age = 'adult', scale = 1 } = {}) {
  const spec = SPECIES[species];
  const length = spec.length * scale * (age === 'calf' ? (YOUNG[species] ?? 0.35) : 1);
  const [girth, depth] = BUILD[species];
  const ghost = {
    ghost: true,
    species,
    spec,
    seed,
    age,
    length,
    girth: girth * length,
    depth: depth * length,
    position: new Vector3(),
    heading: new Quaternion(),
    forward: new Vector3(0, 0, 1),
    up: new Vector3(0, 1, 0),
    right: new Vector3(-1, 0, 0),
    mouth: new Vector3(),
    speed: 0,
    lean: 0,
    turned: 0,
    turnedGoal: 0,
    turnedSpeed: 0,
    gape: 0,
    pouch: 0,
    voice: 0,
    look: null,
    axes() {
      ghost.forward.set(0, 0, 1).applyQuaternion(ghost.heading);
      ghost.up.set(0, 1, 0).applyQuaternion(ghost.heading);
      ghost.right.set(-1, 0, 0).applyQuaternion(ghost.heading);
    },
    swim(dt) {
      const left = ghost.turnedGoal - ghost.turned;
      ghost.turnedSpeed = damp(ghost.turnedSpeed, clamp(left * 2.3, -2.2, 2.2), 4.2, dt);
      ghost.turned += ghost.turnedSpeed * dt;
    },
    place() {
      ghost.mouth.copy(ghost.position).addScaledVector(ghost.forward, NOSE * length);
    },
    turnOver(halves = 1, way = 1) {
      ghost.turnedGoal += halves * way * PI;
    },
    dispose() {},
  };
  return ghost;
}

/** hands the pose of one body over to another, so that a drawn animal takes over from a ghost without a jump */
export function copyPose(from, to) {
  to.position.copy(from.position);
  to.heading.copy(from.heading);
  for (const key of ['speed', 'lean', 'turned', 'turnedGoal', 'turnedSpeed', 'gape', 'pouch']) to[key] = from[key];
  to.axes();
  return to;
}

/** the rates a body turns with, kept from frame to frame. yaw: nose to the left, lift: nose up, twist: about its own axis, all in rad/s */
export const createMotion = () => ({ yaw: 0, lift: 0, twist: 0 });

const back = new Quaternion();
const turn = new Quaternion();
const local = new Vector3();

/**
 * Turns the nose toward a direction the way an animal does: never faster than `most` rad/s, with a soft start and stop.
 * ceiling: where its back should point. grip: how briskly it follows, per second
 */
export function steer(body, motion, direction, ceiling, dt, most, grip = 1.2, level = 0.9) {
  back.copy(body.heading).invert();
  local.copy(direction).applyQuaternion(back);
  const off = hypot(local.x, local.y);
  const angle = atan2(off, local.z);
  let yaw = 0;
  let lift = 0;
  if (off > 1e-4) {
    let x = local.x / off;
    let y = local.y / off;
    // straight behind both ways round are equally short: carry on with the turn that has begun
    if (angle > 2.6 && x * motion.yaw < 0 && Math.abs(motion.yaw) > 0.05) x = -x;
    const rate = min(angle * grip, most);
    yaw = x * rate;
    lift = y * rate;
  } else if (local.z < 0) yaw = motion.yaw < 0 ? -most : most;
  local.copy(ceiling).applyQuaternion(back);
  const flat = hypot(local.x, local.y);
  const roll = flat > 1e-3 ? clamp(atan2(-local.x, local.y) * level, -most, most) * min(1, flat * 1.4) : 0;
  const quick = grip * 4;
  motion.yaw = damp(motion.yaw, yaw, quick, dt);
  motion.lift = damp(motion.lift, lift, quick, dt);
  motion.twist = damp(motion.twist, roll, quick, dt);
  spinBody(body, motion.yaw * dt, motion.lift * dt, motion.twist * dt);
}

/** turns a body about its own axes by small angles */
export function spinBody(body, yaw, lift, twist) {
  turn.set(-lift / 2, yaw / 2, twist / 2, 1).normalize();
  body.heading.multiply(turn).normalize();
  body.axes();
}

/** Moves a body along its nose with only a little slip to the side, so that nothing ever swims sideways or backward. Returns the speed */
export function glide(body, velocity, dt, slip) {
  const f = body.forward;
  const along = velocity.dot(f);
  const x = velocity.x - f.x * along;
  const y = velocity.y - f.y * along;
  const z = velocity.z - f.z * along;
  const side = hypot(x, y, z);
  const k = side > slip ? slip / side : 1;
  const go = max(along, -slip);
  body.position.x += (f.x * go + x * k) * dt;
  body.position.y += (f.y * go + y * k) * dt;
  body.position.z += (f.z * go + z * k) * dt;
  body.speed = damp(body.speed, max(0, along), 3, dt);
  return body.speed;
}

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
const AXES = ['x', 'y', 'z'];

/** how thick a body is at z (share of its length ahead of the origin), compared with its widest place */
export function taper(z) {
  const d = z - WIDEST;
  return d > 0 ? sqrt(max(0.04, 1 - (d / 0.42) ** 2)) : max(0.12, 1 - 2.1 * pow(-d, 1.25));
}

const width = { x: 0, y: 0, z: 0 };
/** half axes of the body where it is widest, as it lies now. Rolling over swaps width and height */
function measure(body, out) {
  const roll = body.lean + body.turned;
  const c = cos(roll);
  const s = sin(roll);
  out.x = hypot(body.girth * c, body.depth * s);
  out.y = hypot(body.depth * c, body.girth * s);
  out.z = min(out.x, out.y);
  return out;
}
const extent = (body, half, x, y, z) => {
  const { right: r, up: u, forward: f } = body;
  return hypot(half.x * (x * r.x + y * r.y + z * r.z), half.y * (x * u.x + y * u.y + z * u.z), half.z * (x * f.x + y * f.y + z * f.z));
};
/** how far the skin of a body reaches from its axis in direction (x, y, z), at the widest place */
export const reach = (body, x, y, z) => extent(body, measure(body, width), x, y, z);

const STATIONS = [-0.42, -0.31, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.38];
const halfA = { x: 0, y: 0, z: 0 };
const halfB = { x: 0, y: 0, z: 0 };
const between = { gap: 0, x: 0, y: 0, z: 0 };
/**
 * The free space between the skins of two bodies, negative when they overlap, with the direction from a to b.
 * It walks along the shorter body and looks for the closest place on the longer one, so it changes smoothly while they move.
 * The result is reused: read it before the next call.
 */
export function closeness(a, b) {
  const swap = b.length > a.length;
  const long = swap ? b : a;
  const short = swap ? a : b;
  measure(long, halfA);
  measure(short, halfB);
  const fl = long.forward;
  const fs = short.forward;
  const low = (TAIL + 0.03) * long.length;
  const high = (NOSE - 0.02) * long.length;
  const x = short.position.x - long.position.x;
  const y = short.position.y - long.position.y;
  const z = short.position.z - long.position.z;
  let least = Infinity;
  for (const k of STATIONS) {
    const s = k * short.length;
    const px = x + fs.x * s;
    const py = y + fs.y * s;
    const pz = z + fs.z * s;
    const t = clamp(px * fl.x + py * fl.y + pz * fl.z, low, high);
    let nx = px - fl.x * t;
    let ny = py - fl.y * t;
    let nz = pz - fl.z * t;
    const d = hypot(nx, ny, nz);
    if (d > 1e-5) {
      nx /= d;
      ny /= d;
      nz /= d;
    } else {
      nx = long.up.x;
      ny = long.up.y;
      nz = long.up.z;
    }
    const gap = d - extent(long, halfA, nx, ny, nz) * taper(t / long.length) - extent(short, halfB, nx, ny, nz) * taper(k);
    if (gap < least) {
      least = gap;
      between.x = nx;
      between.y = ny;
      between.z = nz;
    }
  }
  between.gap = least;
  if (swap) {
    between.x = -between.x;
    between.y = -between.y;
    between.z = -between.z;
  }
  return between;
}

/** 0..1, how far a value has eased toward 1 after dt seconds at this rate */
export const share = (rate, dt) => 1 - exp(-rate * dt);
