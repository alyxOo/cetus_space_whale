// How schools of small fish live: what each kind is like, where a school is going, and what every single fish wants at each moment. The fish decide
// for themselves, the school only offers a direction. How bodies turn, swim and keep off each other stands in core/crowd.js.
// Pure maths without drawing, so it can be tested.
import { createCrowd, leanIn, look, part, swimOn, turnNose } from '../core/crowd.js';
import { abs, atan2, ceil, clamp, cos, exp, floor, lerp, max, min, PI, pow, round, sin, sqrt, TAU, v3 } from '../core/math.js';

/**
 * size      length in units. Each one is between 0.75 and 1.25 times as long
 * wide, high   half the width and half the height with all fins and with the sweep of the tail, in body lengths. Two bodies never come closer
 * count     how many, compared with a school of sardines
 * room      usual distance between neighbours in body lengths. It decides how large a school is
 * shape     stream: a band that bends, now and then a turning ball. tower: a slowly turning ring as high as it is wide. cloud: everybody holds
 *           a spot in the current. upright: the same, but nose down
 * speed     units a second. dash: when something large comes. turn: how fast it can turn, in radians a second
 * beat      tail beats a second. pulses: it swims in jets, backward, each at its own rhythm
 * stray     how far it leaves the way of the others, as a share of its speed
 * together  how much it turns the way its neighbours do
 * sight     how far it sees, in body lengths. beside, before: the distance it likes to the side and ahead
 * push, glide      seconds of a push and of the glide after it, shortest and longest. For those that hover: of a dart, and between two moves
 */
export const HABITS = {
  sardine: {
    ...{ size: 0.39, wide: 0.16, high: 0.15, count: 1, room: 1.75, shape: 'stream' },
    ...{ speed: 6, dash: 17, turn: 4.5, beat: 3, stray: 0.2, together: 0.7, sight: 2.2, beside: 1.05, before: 1.9 },
    ...{ push: [0.2, 0.5], glide: [0.25, 1] },
  },
  lantern: {
    ...{ size: 0.26, wide: 0.16, high: 0.16, count: 0.6, room: 4, shape: 'cloud' },
    ...{ speed: 1.3, dash: 9, turn: 5, beat: 2, stray: 0.35, together: 0.1, sight: 2.4, beside: 1.6, before: 2.2 },
    ...{ push: [0.3, 0.6], glide: [1.5, 7] },
  },
  anthias: {
    ...{ size: 0.27, wide: 0.16, high: 0.225, count: 0.6, room: 2.6, shape: 'cloud' },
    ...{ speed: 1.7, dash: 10, turn: 6, beat: 2.4, stray: 0.35, together: 0.15, sight: 2.2, beside: 1.25, before: 1.8 },
    ...{ push: [0.25, 0.6], glide: [0.8, 5] },
  },
  barracuda: {
    ...{ size: 1.1, wide: 0.12, high: 0.11, count: 0.08, room: 2.6, shape: 'tower' },
    ...{ speed: 2.6, dash: 14, turn: 1.6, beat: 0.9, stray: 0.12, together: 0.5, sight: 2.6, beside: 1.4, before: 2.4 },
    ...{ push: [0.5, 1], glide: [1.5, 5] },
  },
  shrimpfish: {
    ...{ size: 0.29, wide: 0.1, high: 0.1, count: 0.2, room: 1.9, shape: 'upright' },
    ...{ speed: 0.8, dash: 7, turn: 2.2, beat: 0.8, stray: 0.5, together: 0, sight: 2, beside: 0.9, before: 1.5 },
    ...{ push: [0.5, 1.2], glide: [1, 5] },
  },
  squid: {
    ...{ size: 0.25, wide: 0.2, high: 0.1, count: 0.45, room: 3, shape: 'stream' },
    ...{ speed: 2.2, dash: 11, turn: 3, beat: 0.9, pulses: true, stray: 0.3, together: 0.35, sight: 2.8, beside: 1.6, before: 2.4 },
    ...{ push: [0.6, 1.2], glide: [0.6, 1.2] },
  },
};

export const STEP = 1 / 30; // seconds from one place of a fish to the next
const NODES = 13; // the way of a stream is known at this many places, from its tail end to its front
const LAST = NODES - 1;
const MIDDLE = LAST / 2;
const TALL = 1.3; // half the height of a tower, compared with its radius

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
 * One school. What the rest of the game uses: kind, spec (its habits), centre, goal, heading, place, radius, change, shown, ball, ballGoal, prey, speed,
 * clock. crowd: the fish. base: the point from which their places are counted. late: seconds since their last step
 */
export function createSchool(kind, { count, random, habit = HABITS[kind] }) {
  const size = measure(habit, count);
  const nodes = () => new Float32Array(NODES);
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
    place: null,
    change: 0,
    shown: 0,
    ball: 0, // 0 a stream, 1 a turning ball. A cloud closes ranks
    ballGoal: 0,
    prey: false, // hunted
    speed: habit.speed,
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
    // the way of a stream: where it runs, seen from the middle, where it points, and how thick it is
    ...{ px: nodes(), py: nodes(), pz: nodes(), dx: nodes(), dy: nodes(), dz: nodes(), thick: nodes() },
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

/* ---------------------------------------------------------------- the school as a whole */
const way = v3();
const side = v3();
/** turns a direction toward another the way fish do: round to the side, up and down only a little at a time. angle: the most it may turn */
function veer(out, goal, angle) {
  const yaw = atan2(out.x, out.z);
  const off = atan2(goal.x, goal.z) - yaw;
  const to = yaw + clamp(off - TAU * round(off / TAU), -angle, angle);
  const up = clamp(goal.y, out.y - angle * 0.5, out.y + angle * 0.5);
  const flat = sqrt(1 - up * up);
  return out.set(sin(to) * flat, up, cos(to) * flat);
}

/** carries the middle of a school along. Its front turns first, and the turn runs back through the stream */
export function lead(school, dt) {
  const { spec, centre, goal, aim, heading, clock, long, ring, node, px, py, pz, dx, dy, dz, thick } = school;
  const streams = spec.shape === 'stream';
  school.clock += dt;
  const left = way.subVectors(goal, centre).length();
  // a hunted school first hurries to its place as a stream
  const wanted = streams && school.prey && left > long * 1.5 ? 0 : school.ballGoal;
  if (school.ball < 0.02 && wanted > 0.5) school.spin = school.random() < 0.5 ? -1 : 1;
  school.ball += clamp(wanted - school.ball, -dt * 0.35, dt * 0.35);
  if (left > 0.01) way.divideScalar(left);
  else way.copy(aim);
  if (streams) {
    // no stream swims straight for long
    const swing = sin(clock * 0.47) * 0.42 + sin(clock * 0.21 + 2) * 0.4;
    const { x, z } = way;
    way.set(x + z * swing, way.y + sin(clock * 0.33 + 1) * 0.16, z - x * swing);
  }
  // never steeper than a ramp
  way.y = clamp(way.y, -0.4, 0.4);
  const level = sqrt((1 - way.y * way.y) / (way.x * way.x + way.z * way.z + 1e-9));
  way.x *= level;
  way.z *= level;
  veer(aim, way, dt * (streams ? 0.85 : 0.35));
  let pace = spec.speed * (school.prey ? 1.9 : 1);
  if (streams) pace *= lerp(1, 0.2 * clamp(left / ring), school.ball);
  else pace *= 0.3 * clamp(left / (ring * 2)) * (1 - 0.6 * school.ball);
  school.pace = pace;

  // Each part of the stream turns the way the part before it did, a little later. The turn runs back faster than they swim, and in a sharp turn
  // much faster, or the front would come back right through the others
  const sharp = 1 + 5 * clamp(0.75 - aim.dot(heading));
  const follow = 1 - exp((-dt * LAST) / max(0.12, ((2 * long) / (spec.speed * 1.5 * sharp)) * (1 - school.ball)));
  dx[LAST] = aim.x;
  dy[LAST] = aim.y;
  dz[LAST] = aim.z;
  for (let j = LAST; j-- > 0;) {
    way.set(dx[j], dy[j], dz[j]);
    way.lerp(side.set(dx[j + 1], dy[j + 1], dz[j + 1]), follow).normalize();
    [dx[j], dy[j], dz[j]] = [way.x, way.y, way.z];
  }
  heading.set(dx[MIDDLE], dy[MIDDLE], dz[MIDDLE]);
  centre.addScaledVector(heading, pace * dt);
  if (!streams) return;
  // Every part swims where it points, like a rope that keeps its length. Slowly they line up behind each other again
  const line = 1 - exp(-dt * 0.14);
  const apart = (2 * long) / LAST;
  for (const on of [1, -1])
    for (let j = MIDDLE + on; j >= 0 && j <= LAST; j += on) {
      const k = j - on;
      way.set(px[j] - px[k], py[j] - py[k], pz[j] - pz[k]);
      way.addScaledVector(side.set(dx[j] - heading.x, dy[j] - heading.y, dz[j] - heading.z), pace * dt);
      way.lerp(side.set(dx[j] + dx[k], dy[j] + dy[k], dz[j] + dz[k]).multiplyScalar(0.5 * apart * on), line).setLength(apart);
      [px[j], py[j], pz[j]] = [px[k] + way.x, py[k] + way.y, pz[k] + way.z];
    }
  // after a sharp turn the tail end swims in front
  school.facing = ((px[LAST] - px[0]) * heading.x + (py[LAST] - py[0]) * heading.y + (pz[LAST] - pz[0]) * heading.z) / (2 * long);
  if (school.facing < -0.3) {
    for (const column of [px, py, pz, dx, dy, dz]) column.reverse();
    for (let i = 0; i < node.length; i++) node[i] = LAST - node[i];
    school.facing *= -1;
  }
  // thin at both ends, and never the same twice in between
  for (let j = 0; j < NODES; j++)
    thick[j] =
      max(0.3, sqrt(1 - pow(abs(j / MIDDLE - 1), 2.4))) * (1 + 0.16 * sin(j * 1.1 - clock * 0.5) + 0.12 * sin(j * 0.63 + clock * 0.23));
}
/** a straight stream along the heading */
function straighten(school) {
  const { heading, long, aim, px, py, pz, dx, dy, dz, thick } = school;
  aim.copy(heading);
  school.facing = 1;
  for (let j = 0; j < NODES; j++) {
    const s = (j / MIDDLE - 1) * long;
    [px[j], py[j], pz[j]] = [heading.x * s, heading.y * s, heading.z * s];
    [dx[j], dy[j], dz[j]] = [heading.x, heading.y, heading.z];
    thick[j] = 1;
  }
}

/* ---------------------------------------------------------------- what a single fish wants */
const span = (random, [a, b]) => a + (b - a) * random();
/** who swims along decides anew: it pushes off or glides, strays to another side, now and then it darts or idles */
function decide(school, i) {
  const { crowd, spec, random, node, round } = school;
  const { ax, ay, push, left, pace } = crowd;
  const r = random();
  if (push[i] > 1 || r < 0.12) {
    push[i] = r < 0.02 ? 0.6 : 0.9;
    left[i] = span(random, spec.glide);
  } else {
    push[i] = r > 0.985 ? 1.5 : 1.14;
    left[i] = span(random, spec.push);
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
    const back = off > 0.72 ? min(1.5, (off - 0.72) * 1.3) / off : 0;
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
  const hole = tower ? 0.6 : 0.22;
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
    if (off > 0.9) {
      const back = min(1.4, (off - 0.9) * 3.5);
      if (!tower || wide > 0.9) out -= (wide / off) * back;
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

/** those that swim along: every fish on its own way */
function travel(school, dt) {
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

/** is a spot inside the cloud? Its outline has bulges that wander, so it never looks like an egg */
function inCloud({ ring, deep, clock }, x, y, z) {
  const a = atan2(z, x);
  const bulge = 1 + 0.2 * sin(a * 2 + clock * 0.05) + 0.16 * sin(a * 3 - clock * 0.03 + 1) + 0.12 * sin(a * 5 + y + 2);
  return (x * x + z * z) / (ring * bulge) ** 2 + (y / (deep * (0.8 + 0.3 * sin(a + 1 + clock * 0.02)))) ** 2 < 1;
}
/** who hovers picks another spot in the cloud, or darts for a morsel */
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
  left[i] = span(random, dart ? spec.push : spec.glide);
}

/** those that hover: everybody holds its own spot against the current and looks into it */
function hover(school, dt) {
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
  const soft = 1 - exp(-dt / 0.12);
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
    const most = spec.turn * (1 + 1.5 * f);
    let v;
    if (upright) {
      // nose down, leaning a little into every move. The back leads, and all face the same way, but never quite
      const own = clock * 0.45 + seed[i] * 40;
      turnNose(crowd, i, vx * 0.12 + 0.07 * sin(own), -1, vz * 0.12 + 0.07 * cos(own * 0.9), 3, most, soft, dt);
      const face = atan2(-heading.x - vx * 0.5, heading.z + vz * 0.5) + 0.5 * sin(own * 0.7) - roll[i];
      roll[i] += clamp((face - TAU * round(face / TAU)) * 1.6, -most, most) * dt;
      v = sqrt(vx * vx + vz * vz);
    } else {
      // it looks where the water comes from, and where it swims
      const wide = vx + heading.x * current;
      const up = (vy + heading.y * current) * 0.7;
      const deep = vz + heading.z * current;
      turnNose(crowd, i, wide, up, deep, 4 * (1 + f), most, soft, dt);
      hy[i] = clamp(hy[i], -0.75, 0.75);
      v = sqrt(wide * wide + up * up + deep * deep);
    }
    speed[i] = v;
    stroke[i] += (clamp(0.25 + (0.45 * v) / usual, 0.15, 1.5) - stroke[i]) * lazy;
    const phase = beat[i] + beats * (0.35 + 0.8 * stroke[i]);
    beat[i] = phase > TAU ? phase - TAU : phase;
  }
}

/* ---------------------------------------------------------------- something large comes */
/**
 * Large bodies part a school like a fountain: before the nose the fish run on and out to the sides, beside it they turn toward its tail, and behind it
 * the school closes again. bodies: { position, forward, length, girth, depth, speed }
 */
function scare(school, dt, bodies) {
  const { crowd, spec, centre, base, long, ring } = school;
  const { n, x, y, z, mx, my, mz, fx, fy, fz, fear, seed, size } = crowd;
  if (school.scared) for (const column of [fx, fy, fz]) column.fill(0);
  school.scared = false;
  const extent = max(spec.shape === 'stream' ? long : 0, ring * 1.5);
  for (const { position, forward: A, length, girth, depth, speed: pace = 0 } of bodies) {
    const half = length * 0.5;
    const fat = max(girth, depth, length * 0.1);
    const early = min(45, 3 + pace * 0.45); // so far before its nose they notice it
    const wide = fat * 2 + 1.5 + spec.size * 4;
    // where it will be when they have made this step
    way
      .copy(position)
      .addScaledVector(A, pace * dt)
      .sub(base);
    const { x: bx, y: by, z: bz } = way;
    way.negate().add(centre).sub(base);
    way.addScaledVector(A, -clamp(way.dot(A), -half, half + early));
    if (way.length() > extent + wide) continue;
    school.scared = true;
    const alarm = 0.35 + 0.65 * clamp(pace / 25);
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
}

/* ---------------------------------------------------------------- time passes */
const NOBODY = [];
/** one step of a whole school */
function live(school, dt, bodies) {
  const { crowd, spec, base, centre } = school;
  const hovers = spec.shape === 'cloud' || spec.shape === 'upright';
  lead(school, dt);
  // looking around takes the most time, so while they are calm they do it in every other step
  school.looked = school.scared || !school.looked;
  if (school.looked) look(crowd, spec, dt * (school.scared ? 1 : 2));
  if (hovers) hover(school, dt);
  else travel(school, dt);
  scare(school, dt, bodies);
  part(crowd, spec, dt);
  // far from its base a school counts from a new one, or the numbers would get rough
  if (centre.distanceToSquared(base) < 4e4) return;
  way.subVectors(base, centre);
  for (let i = 0; i < crowd.n; i++) {
    crowd.x[i] += way.x;
    crowd.y[i] += way.y;
    crowd.z[i] += way.z;
  }
  base.copy(centre);
}
/** when somebody has put the school somewhere else, the fish come along */
function follow({ centre, base, last }) {
  if (centre.distanceToSquared(last) > 4) base.add(centre).sub(last);
  last.copy(centre);
}
/** Lets time pass. step: seconds between two places of a fish, small when it is close. Returns true if the fish have new places */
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

/** Gives every fish a first place on a loose grid, in the shape its school has. So nobody touches anybody, and nobody has to flee from anybody */
export function settle(school) {
  const { crowd, spec, random, heading, centre, ring, deep, long, wide, high, spin } = school;
  const { shape, size, room } = spec;
  const { n } = crowd;
  const hovers = shape === 'cloud' || shape === 'upright';
  const turns = shape === 'tower' || (shape === 'stream' && school.ball > 0.5);
  school.base.copy(centre);
  school.last.copy(centre);
  school.looked = false;
  straighten(school);
  const inside = (a, b, c) => {
    if (hovers) return inCloud(school, a, b, c);
    const flat = (a * a + c * c) / ring ** 2;
    if (shape === 'tower') return flat < 1 && flat > 0.4 && abs(b) < deep;
    if (turns) return flat + (b / deep) ** 2 < 1 && flat > 0.06;
    return (a / wide) ** 2 + (b / high) ** 2 < 1 - pow(abs(c) / long, 2.4);
  };
  const half = hovers ? [ring * 1.5, deep * 1.1, ring * 1.5] : turns ? [ring, deep, ring] : [wide, high, long];
  let spots = [];
  // closer and closer until there is room for everybody
  for (let apart = room * size * 1.15; spots.length < n; apart *= 0.95) {
    spots = [];
    const [a, b, c] = half.map((h) => ceil(h / apart));
    for (let i = -a; i <= a; i++)
      for (let j = -b; j <= b; j++)
        for (let k = -c; k <= c; k++) {
          const spot = [i + (j & 1) * 0.5, j, k + (j & 1) * 0.5].map((q) => (q + random.span(-0.16, 0.16)) * apart);
          if (inside(...spot)) spots.push(spot);
        }
  }
  for (let i = 0; i < n; i++) {
    const other = i + floor(random() * (spots.length - i));
    const [a, b, c] = spots[other];
    spots[other] = spots[i];
    if (hovers || turns) way.set(a, b, c);
    else way.set(heading.z * a + heading.x * c, b + heading.y * c, heading.z * c - heading.x * a); // across, up, along
    [crowd.x[i], crowd.y[i], crowd.z[i]] = [way.x, way.y, way.z];
    if (turns) way.set(-c * spin, 0, a * spin).normalize();
    else if (shape === 'upright') way.set(0, -1, 0);
    else way.copy(heading);
    [crowd.hx[i], crowd.hy[i], crowd.hz[i]] = [way.x, way.y, way.z];
    const v = (crowd.speed[i] = hovers ? 0 : spec.speed * crowd.pace[i]);
    [crowd.mx[i], crowd.my[i], crowd.mz[i]] = [way.x * v, way.y * v, way.z * v];
    // who hovers holds this spot, who swims along strays to some side
    [crowd.ax[i], crowd.ay[i], crowd.az[i]] = hovers ? [a, b, c] : [random.span(-1, 1), random.span(-1, 1), 0];
    crowd.extra[i] = shape === 'upright' ? atan2(-heading.x, heading.z) : 0;
    crowd.left[i] = random() * 1.5;
    school.round[i] = turns ? 1 : 0;
    school.node[i] = (c / long + 1) * MIDDLE;
  }
  for (const name of ['tx', 'ty', 'tz', 'wx', 'wy', 'wz', 'sx', 'sy', 'sz', 'fx', 'fy', 'fz', 'fear']) crowd[name].fill(0);
  look(crowd, spec, STEP);
  part(crowd, spec, STEP, 20);
}
