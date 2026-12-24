// How a swimming body turns, glides and keeps off the skin of others. Pure maths without drawing, so it can be tested.
import { Quaternion, Vector3 } from 'three';
import { abs, atan2, clamp, cos, damp, exp, hypot, lerp, max, min, PI, pow, sin, sqrt } from '../core/math.js';
import { SPECIES } from '../data/species.js';

/** half the width and half the height of each body as a share of its length, as life/anatomy.js draws them. A drawn animal says it itself */
export const BUILD = {
  humpback: [0.115, 0.102],
  bluewhale: [0.073, 0.067],
  spermwhale: [0.089, 0.103],
  orca: [0.104, 0.109],
  dolphin: [0.087, 0.098],
  narwhal: [0.088, 0.096],
  whaleshark: [0.1, 0.077],
  hammerhead: [0.05, 0.057],
  manta: [0.893, 0.086],
};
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
  const length = spec.length * scale * (age === 'calf' ? (spec.young ?? 0.4) : 1);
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

/** the axes of a body as it lies now, rolled over or leaning into a turn */
function lie(body, out) {
  const roll = body.lean + body.turned;
  const c = cos(roll);
  const s = sin(roll);
  const { right: r, up: u, forward: f } = body;
  out.rx = r.x * c - u.x * s;
  out.ry = r.y * c - u.y * s;
  out.rz = r.z * c - u.z * s;
  out.ux = r.x * s + u.x * c;
  out.uy = r.y * s + u.y * c;
  out.uz = r.z * s + u.z * c;
  out.fx = f.x;
  out.fy = f.y;
  out.fz = f.z;
  return out;
}
const createAxes = () => ({ rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: 1 });

const seen = createAxes();
/** how far the skin of a body reaches from its axis in direction (x, y, z), at the widest place */
export function reach(body, x, y, z) {
  const { rx, ry, rz, ux, uy, uz, fx, fy, fz } = lie(body, seen);
  const { girth: w, depth: d } = body;
  return hypot(w * (x * rx + y * ry + z * rz), d * (x * ux + y * uy + z * uz), min(w, d) * (x * fx + y * fy + z * fz));
}

const STATIONS = [-0.42, -0.31, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.38];
const lying = createAxes();
const other = createAxes();
const between = { gap: 0, x: 0, y: 0, z: 0 };
/**
 * The free space between the skins of two bodies without their fins, negative when they overlap, with the direction from a to b.
 * It walks along the shorter body and looks for the closest place on the longer one, so it changes smoothly while they move.
 * The result is reused: read it before the next call.
 */
export function closeness(a, b) {
  const swap = b.length > a.length;
  const long = swap ? b : a;
  const short = swap ? a : b;
  const l = lie(long, lying);
  const s = lie(short, other);
  // the thick round of the short body, seen along the axes of the long one
  const { girth: w, depth: d } = short;
  const thin = min(w, d);
  const wide = hypot(w * (s.rx * l.rx + s.ry * l.ry + s.rz * l.rz), d * (s.ux * l.rx + s.uy * l.ry + s.uz * l.rz), thin * (s.fx * l.rx + s.fy * l.ry + s.fz * l.rz)); // prettier-ignore
  const high = hypot(w * (s.rx * l.ux + s.ry * l.uy + s.rz * l.uz), d * (s.ux * l.ux + s.uy * l.uy + s.uz * l.uz), thin * (s.fx * l.ux + s.fy * l.uy + s.fz * l.uz)); // prettier-ignore
  const deep = hypot(w * (s.rx * l.fx + s.ry * l.fy + s.rz * l.fz), d * (s.ux * l.fx + s.uy * l.fy + s.uz * l.fz), thin * (s.fx * l.fx + s.fy * l.fy + s.fz * l.fz)); // prettier-ignore
  const x = short.position.x - long.position.x;
  const y = short.position.y - long.position.y;
  const z = short.position.z - long.position.z;
  let least = Infinity;
  for (const k of STATIONS) {
    const at = k * short.length;
    const px = x + s.fx * at;
    const py = y + s.fy * at;
    const pz = z + s.fz * at;
    const along = px * l.fx + py * l.fy + pz * l.fz;
    const t = clamp(along, (TAIL + 0.03) * long.length, (NOSE - 0.02) * long.length);
    const hers = taper(t / long.length);
    const its = taper(k);
    const e = roomOf(
      px * l.rx + py * l.ry + pz * l.rz,
      px * l.ux + py * l.uy + pz * l.uz,
      along - t,
      long.girth * hers + wide * its,
      long.depth * hers + high * its,
      min(long.girth, long.depth) * hers + deep * its,
    );
    if (e.gap < least) {
      least = e.gap;
      between.x = l.rx * e.x + l.ux * e.y + l.fx * e.z;
      between.y = l.ry * e.x + l.uy * e.y + l.fy * e.z;
      between.z = l.rz * e.x + l.uz * e.y + l.fz * e.z;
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

const room = { gap: 0, x: 0, y: 0, z: 0 };
/** how far the point x, y, z lies outside a flat ball with these half axes, negative inside, and the shortest way out. boxy: a box with round corners */
function roomOf(x, y, z, w, h, l, boxy = false) {
  const a = x / w;
  const b = y / h;
  const c = z / l;
  let k = a * a + b * b + c * c;
  if (k < 1e-10) {
    room.gap = -min(w, h, l);
    room.x = room.z = 0;
    room.y = 1;
    return room;
  }
  if (boxy) {
    const aa = a * a;
    const bb = b * b;
    const cc = c * c;
    k = sqrt(sqrt(aa * aa + bb * bb + cc * cc));
    const cube = 1 / (k * k * k);
    room.x = (aa * a * cube) / w;
    room.y = (bb * b * cube) / h;
    room.z = (cc * c * cube) / l;
  } else {
    k = sqrt(k);
    room.x = a / (w * k);
    room.y = b / (h * k);
    room.z = c / (l * k);
  }
  const steep = 1 / sqrt(room.x * room.x + room.y * room.y + room.z * room.z);
  room.gap = max((k - 1) * steep, -min(w, h, l));
  room.x *= steep;
  room.y *= steep;
  room.z *= steep;
  return room;
}

/* ---------------------------------------------------------------- the outline: a body with everything that stands out from it
   Side fins, tail, back fin, tusk or hammer, each as a flat box with round corners that holds it in 97 of 100 moments of its movement.
   Shares of the length: how far up and how far ahead its middle lies, half its width, its height, its length. The first one is the body */
const OUTLINE = {
  humpback: () => [
    [-0.02, -0.07, 0.115, 0.1, 0.5],
    [-0.18, 0.02, 0.38, 0.136, 0.142],
    [0.006, -0.535, 0.223, 0.101, 0.12],
    [0.07, -0.252, 0.021, 0.067, 0.082],
  ],
  bluewhale: () => [
    [-0.014, -0.07, 0.073, 0.064, 0.5],
    [-0.072, 0.105, 0.166, 0.047, 0.067],
    [-0.01, -0.551, 0.15, 0.082, 0.086],
  ],
  spermwhale: () => [
    [0, -0.067, 0.089, 0.104, 0.5],
    [-0.078, 0.054, 0.148, 0.043, 0.05],
    [-0.006, -0.526, 0.184, 0.1, 0.109],
    [0.025, 0.3, 0.075, 0.085, 0.14], // the blunt head
  ],
  orca: (bull) => [
    [-0.004, -0.067, 0.104, 0.108, 0.5],
    [-0.1, 0.123, bull ? 0.203 : 0.174, 0.066, 0.096],
    [-0.003, -0.542, 0.185, 0.112, 0.105],
    [bull ? 0.183 : 0.14, -0.052, 0.02, bull ? 0.187 : 0.114, 0.144],
  ],
  dolphin: () => [
    [0, -0.067, 0.087, 0.096, 0.5],
    [-0.092, 0.16, 0.171, 0.062, 0.083],
    [-0.005, -0.548, 0.177, 0.123, 0.107],
    [0.132, -0.08, 0.019, 0.116, 0.133],
  ],
  narwhal: (bull) => [
    [0, -0.077, 0.088, 0.09, 0.5],
    [-0.057, 0.194, 0.142, 0.034, 0.05],
    [0.003, -0.566, 0.162, 0.112, 0.09],
    ...(bull ? [[-0.02, 0.657, 0.05, 0.05, 0.27]] : []),
  ],
  whaleshark: () => [
    [0, 0.02, 0.1, 0.077, 0.42],
    [-0.077, 0.161, 0.262, 0.049, 0.103],
    [0.06, -0.47, 0.16, 0.195, 0.171],
    [0.101, -0.062, 0.065, 0.083, 0.116],
    [0, 0.33, 0.1, 0.05, 0.1], // the broad mouth
  ],
  hammerhead: () => [
    [0, 0.028, 0.05, 0.057, 0.4],
    [0, 0.365, 0.16, 0.03, 0.055],
    [-0.055, 0.151, 0.174, 0.038, 0.076],
    [0.051, -0.459, 0.189, 0.167, 0.186],
    [0.112, 0.142, 0.037, 0.115, 0.109],
  ],
  manta: () => [
    [0.02, 0, 0.98, 0.23, 0.38],
    [0, -0.705, 0.15, 0.11, 0.42],
    [0, 0.43, 0.25, 0.08, 0.13], // the fins beside its mouth
  ],
};
/** numbers per part: how far to the right, up and ahead its middle lies, half its width, height and length */
export const PART = 6;

/** The outline of one body. trace() brings it up to date after the body has moved. fine: left and right side fin by themselves, for whoever swims close below */
export function createOutline(body, fine = false) {
  const { length: L } = body;
  const parts = [];
  for (const [up, ahead, w, h, l] of OUTLINE[body.species](!!body.bull)) {
    const fins = parts.length > 0 && w > 0.1 && up < -0.05 && ahead > -0.3;
    // from a little inside the flank to a little beyond the tip
    const thick = (0.7 * body.girth) / L;
    if (fine && fins) for (const side of [1, -1]) parts.push([(side * (w + thick)) / 2, up, ahead, (w - thick) * 0.55, h, l]);
    else parts.push([0, up, ahead, w, h, l]);
  }
  const rest = Float64Array.from(parts.flat(), (x) => x * L);
  // the body itself is as thick as it says, but wings also cover their beat
  if (body.species !== 'manta') [rest[3], rest[4]] = [body.girth, max(body.depth, rest[4])];
  let r = 0;
  for (let i = 0; i < rest.length; i += PART)
    r = max(r, hypot(rest[i], rest[i + 1], rest[i + 2]) + max(rest[i + 3], rest[i + 4], rest[i + 5]));
  return { body, L, n: parts.length, rest, size: rest.slice(), r, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ...createAxes() };
}
/** vx, vy, vz: how fast it moves, in units a second */
export function trace(o, vx = 0, vy = 0, vz = 0) {
  const { body, rest, size } = o;
  o.x = body.position.x;
  o.y = body.position.y;
  o.z = body.position.z;
  o.vx = vx;
  o.vy = vy;
  o.vz = vz;
  lie(body, o);
  // fins sweep all the way round a body that rolls over
  const rolls = min(1, abs(body.turnedSpeed) * 1.2);
  for (let i = PART; i < rest.length; i += PART) {
    const round = max(rest[i + 3], rest[i + 4]);
    size[i + 3] = lerp(rest[i + 3], round, rolls);
    size[i + 4] = lerp(rest[i + 4], round, rolls);
  }
  return o;
}

/* b as a sees it: its place, its speed, and its axes (right, up, ahead) along right, up and ahead of a */
let [px, py, pz, qx, qy, qz] = [0, 0, 0, 0, 0, 0];
let [rr, ur, fr, ru, uu, fu, rf, uf, ff] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
/** works these out. False if the two are farther apart than `reach` units on top of their own size */
function face(a, b, reach) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const far = a.r + b.r + reach;
  if (dx * dx + dy * dy + dz * dz > far * far) return false;
  px = dx * a.rx + dy * a.ry + dz * a.rz;
  py = dx * a.ux + dy * a.uy + dz * a.uz;
  pz = dx * a.fx + dy * a.fy + dz * a.fz;
  rr = b.rx * a.rx + b.ry * a.ry + b.rz * a.rz;
  ur = b.ux * a.rx + b.uy * a.ry + b.uz * a.rz;
  fr = b.fx * a.rx + b.fy * a.ry + b.fz * a.rz;
  ru = b.rx * a.ux + b.ry * a.uy + b.rz * a.uz;
  uu = b.ux * a.ux + b.uy * a.uy + b.uz * a.uz;
  fu = b.fx * a.ux + b.fy * a.uy + b.fz * a.uz;
  rf = b.rx * a.fx + b.ry * a.fy + b.rz * a.fz;
  uf = b.ux * a.fx + b.uy * a.fy + b.uz * a.fz;
  ff = b.fx * a.fx + b.fy * a.fy + b.fz * a.fz;
  return true;
}
/* one part of b as a sees it: where its middle is and how far it reaches along the axes of a */
let [cx, cy, cz, ex, ey, ez] = [0, 0, 0, 0, 0, 0];
function part(size, j) {
  const side = size[j];
  const up = size[j + 1];
  const on = size[j + 2];
  const w = size[j + 3] * size[j + 3];
  const h = size[j + 4] * size[j + 4];
  const l = size[j + 5] * size[j + 5];
  cx = px + rr * side + ur * up + fr * on;
  cy = py + ru * side + uu * up + fu * on;
  cz = pz + rf * side + uf * up + ff * on;
  ex = sqrt(rr * rr * w + ur * ur * h + fr * fr * l);
  ey = sqrt(ru * ru * w + uu * uu * h + fu * fu * l);
  ez = sqrt(rf * rf * w + uf * uf * h + ff * ff * l);
}
const SLIM = 0.86; // a body is thin at both ends, so the fins of others fit in there

const found = { gap: 0, lack: 0, x: 0, y: 0, z: 0 };
let [ox, oy, oz] = [0, 0, 0];
/** a way along the axes of a becomes a way in the world, of length 1 */
function turnBack(a, out) {
  const way = 1 / (sqrt(ox * ox + oy * oy + oz * oz) || 1);
  out.x = (a.rx * ox + a.ux * oy + a.fx * oz) * way;
  out.y = (a.ry * ox + a.uy * oy + a.fy * oz) * way;
  out.z = (a.rz * ox + a.uz * oy + a.fz * oz) * way;
}
/**
 * How much room there is between two outlines right now. soft: free water that the two bodies want, firm: the same for fins and tails.
 * Returns { gap: the smallest free space, Infinity if it is larger than wanted, lack: how much is missing, x, y, z: the way from a to b }, reused
 */
export function clearance(a, b, soft, firm) {
  found.gap = Infinity;
  found.lack = ox = oy = oz = 0;
  if (!face(a, b, max(soft, firm))) return found;
  const [s, t] = [a.size, b.size];
  for (let j = 0; j < t.length; j += PART) {
    part(t, j);
    for (let i = 0; i < s.length; i += PART) {
      const fins = i + j > 0;
      const need = fins ? firm : soft;
      const e = roomOf(
        cx - s[i],
        cy - s[i + 1],
        cz - s[i + 2],
        s[i + 3] + ex,
        s[i + 4] + ey,
        s[i + 5] * (fins && !i ? SLIM : 1) + ez * (fins && !j ? SLIM : 1),
        fins,
      );
      const lack = need - e.gap;
      if (lack <= 0) continue;
      if (e.gap < found.gap) found.gap = e.gap;
      if (lack > found.lack) found.lack = lack;
      // whatever is closest decides where to go
      ox += e.x * lack * lack;
      oy += e.y * lack * lack;
      oz += e.z * lack * lack;
    }
  }
  if (found.lack > 0) turnBack(a, found);
  return found;
}

/** how far a point in the world is outside an outline, and the way out: { gap, x, y, z }, reused. Beyond `need` it is only known to be farther */
export function roomAt(o, x, y, z, need) {
  found.gap = Infinity;
  const dx = x - o.x;
  const dy = y - o.y;
  const dz = z - o.z;
  if (dx * dx + dy * dy + dz * dz > (o.r + need) ** 2) return found;
  const right = dx * o.rx + dy * o.ry + dz * o.rz;
  const up = dx * o.ux + dy * o.uy + dz * o.uz;
  const ahead = dx * o.fx + dy * o.fy + dz * o.fz;
  const { size: s } = o;
  for (let i = 0; i < s.length; i += PART) {
    const e = roomOf(right - s[i], up - s[i + 1], ahead - s[i + 2], s[i + 3], s[i + 4], s[i + 5], i > 0);
    if (e.gap >= found.gap) continue;
    found.gap = e.gap;
    found.x = o.rx * e.x + o.ux * e.y + o.fx * e.z;
    found.y = o.ry * e.x + o.uy * e.y + o.fy * e.z;
    found.z = o.rz * e.x + o.uz * e.y + o.fz * e.z;
  }
  return found;
}

const course = { when: 0, lack: 0, late: 0, x: 0, y: 0, z: 0 };
const ROUND = 1.12; // the outlines of fins are boxes, and this much larger a ball holds nearly all of them
/**
 * Looks ahead: when will the first part of b come too close to a, if both swim on like this?
 * Returns { when: seconds, Infinity if not within `look`, lack: how much free water is missing already, late: the same for the last hand's breadth,
 * x, y, z: the way from a to b where they meet }. The result is reused.
 */
export function lookAhead(a, b, soft, firm, look) {
  course.when = Infinity;
  course.lack = course.late = ox = oy = oz = 0;
  const vx = b.vx - a.vx;
  const vy = b.vy - a.vy;
  const vz = b.vz - a.vz;
  if (!face(a, b, max(soft, firm) + look * sqrt(vx * vx + vy * vy + vz * vz))) return course;
  qx = vx * a.rx + vy * a.ry + vz * a.rz;
  qy = vx * a.ux + vy * a.uy + vz * a.uz;
  qz = vx * a.fx + vy * a.fy + vz * a.fz;
  const [s, t] = [a.size, b.size];
  const small = min(a.L, b.L);
  let [mx, my, mz] = [0, 0, 0];
  for (let j = 0; j < t.length; j += PART) {
    part(t, j);
    for (let i = 0; i < s.length; i += PART) {
      const fins = i + j > 0;
      const need = fins ? firm : soft;
      const x = cx - s[i];
      const y = cy - s[i + 1];
      const z = cz - s[i + 2];
      const w = s[i + 3] + ex;
      const h = s[i + 4] + ey;
      const l = s[i + 5] * (fins && !i ? SLIM : 1) + ez * (fins && !j ? SLIM : 1);
      const round = fins ? ROUND : 1;
      const W = 1 / (round * w + need);
      const H = 1 / (round * h + need);
      const D = 1 / (round * l + need);
      const outside = x * x * W * W + y * y * H * H + z * z * D * D - 1;
      if (outside <= 0) {
        // too close already
        const e = roomOf(x, y, z, w, h, l, fins);
        const lack = max(need - e.gap, 1e-4 * small);
        course.when = 0;
        if (lack > course.lack) course.lack = lack;
        const late = min(need, (fins ? 0.006 : 0.03) * small) - e.gap;
        if (late > course.late) course.late = late;
        ox += e.x * lack * lack;
        oy += e.y * lack * lack;
        oz += e.z * lack * lack;
        continue;
      }
      if (course.when === 0) continue;
      const along = x * qx * W * W + y * qy * H * H + z * qz * D * D;
      if (along >= 0) continue; // it swims away
      const quick = qx * qx * W * W + qy * qy * H * H + qz * qz * D * D;
      const hit = along * along - quick * outside;
      if (hit < 0) continue; // it passes by
      const when = (-along - sqrt(hit)) / quick;
      if (when >= course.when || when > look) continue;
      course.when = when;
      mx = (x + qx * when) * W * W;
      my = (y + qy * when) * H * H;
      mz = (z + qz * when) * D * D;
    }
  }
  if (course.when === 0) turnBack(a, course);
  else if (course.when < Infinity) {
    ox = mx;
    oy = my;
    oz = mz;
    turnBack(a, course);
  }
  return course;
}

/** 0..1, how far a value has eased toward 1 after dt seconds at this rate */
export const share = (rate, dt) => 1 - exp(-rate * dt);
