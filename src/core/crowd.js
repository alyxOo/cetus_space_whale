// Crowds of small swimming bodies, thousands of them, each one for itself: who is close to whom, how a nose turns, and that no two bodies ever touch.
// Everything stands in plain columns of numbers, so a step costs little and leaves no garbage. Pure maths without drawing, so it can be tested.
//
// A crowd moves in small even steps of its own, about thirty a second. In between the shader lets every body glide from its last place to the next
// one, see PLACE. So it swims the same on a slow and on a fast machine, and a fast machine does not work more.
import { exp, max, min, sqrt, TAU } from './math.js';

const COLUMNS = [
  ...['x', 'y', 'z'], // place, seen from a point nearby that others know exactly
  ...['hx', 'hy', 'hz'], // where the nose points
  ...['tx', 'ty', 'tz'], // how the nose turns, per second
  ...['mx', 'my', 'mz'], // how it moved in the last step, per second
  ...['wx', 'wy', 'wz'], // where it wants to go
  ...['sx', 'sy', 'sz'], // what its neighbours make it want
  ...['fx', 'fy', 'fz'], // away from something large
  ...['ax', 'ay', 'az'], // its own will: the spot it holds, or how it strays
  'want', // the speed it would like, in units a second
  'speed', // the speed it has
  'size', // its length in units
  'seed', // 0..1, decides about size, colour and character
  'pace', // how fast it likes to swim, compared with the others
  'push', // above 1 it pushes off, below it glides
  'left', // seconds until it decides anew
  'beat', // phase of its tail beat
  'stroke', // how strongly it beats
  'extra', // free for whoever needs one more number: how a body is turned about its axis, or how far it is grown
  'fear', // 0..1
];
/** Room for `most` bodies, the first n of them are there. pairs: who could touch whom before the next look */
export function createCrowd(most) {
  const crowd = { n: most, most, pairs: new Uint16Array(most * 24), touching: 0 };
  for (const name of COLUMNS) crowd[name] = new Float32Array(most);
  return crowd;
}
/** one body takes the place of another in the columns */
export function moveOver(from, a, to, b) {
  for (const name of COLUMNS) to[name][b] = from[name][a];
}

/* ---------------------------------------------------------------- who is close
   A grid whose cells are as wide as a body can see. It repeats itself, so it needs no limits: bodies far apart may share a cell, their distance
   tells them apart. */
const CELLS = 32 * 32 * 8;
const cellOf = (x, y, z) => ((x + 4096) & 31) | (((z + 4096) & 31) << 5) | (((y + 4096) & 7) << 10);
const amount = new Uint16Array(CELLS);
const start = new Uint16Array(CELLS);
const next = new Uint16Array(CELLS);
const used = new Uint16Array(CELLS);
const firsts = new Uint16Array(14);
const lasts = new Uint16Array(14);
// half of the 26 cells around one, the other half looks back
const AROUND = [];
for (let z = 0; z <= 1; z++)
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (z || y > 0 || (!y && x > 0)) AROUND.push([x, y, z]);
const WIDE = 11;
let packed = new Float32Array(0); // place, heading, size, fear and movement of every body, in the order of the cells
let sums = new Float32Array(0);
let cell = new Uint16Array(0);
let who = new Uint16Array(0);

/**
 * Everybody looks at the few closest ones: keeps the distance it likes, turns the way they do, and catches their fright. Also lists the pairs that
 * could touch before the next look.
 * habit: { size, sight, beside, before, together }, see life/school.js. time: seconds until the next look
 */
export function look(crowd, habit, time) {
  const { n, x, y, z, hx, hy, hz, mx, my, mz, size, fear, sx, sy, sz, pairs } = crowd;
  if (who.length < n) {
    packed = new Float32Array(n * WIDE);
    sums = new Float32Array(n * WIDE);
    cell = new Uint16Array(n);
    who = new Uint16Array(n);
  }
  const sight = habit.sight * habit.size;
  const fine = 1 / sight;
  let cells = 0;
  for (let i = 0; i < n; i++) {
    const c = cellOf(x[i] * fine, y[i] * fine, z[i] * fine);
    cell[i] = c;
    if (amount[c]++ === 0) used[cells++] = c;
  }
  for (let u = 0, sum = 0; u < cells; u++) {
    const c = used[u];
    start[c] = next[c] = sum;
    sum += amount[c];
  }
  for (let i = 0; i < n; i++) {
    const k = next[cell[i]]++;
    const o = k * WIDE;
    who[k] = i;
    packed[o] = x[i];
    packed[o + 1] = y[i];
    packed[o + 2] = z[i];
    packed[o + 3] = hx[i];
    packed[o + 4] = hy[i];
    packed[o + 5] = hz[i];
    packed[o + 6] = size[i];
    packed[o + 7] = fear[i];
    packed[o + 8] = mx[i];
    packed[o + 9] = my[i];
    packed[o + 10] = mz[i];
  }
  sums.fill(0, 0, n * WIDE);
  const far = sight * sight;
  const { beside, before, together } = habit;
  const longer = before - beside;
  const slack = 0.25 * habit.size;
  const later = 1.4 * time;
  const most = pairs.length;
  let count = 0;
  for (let u = 0; u < cells; u++) {
    const c = used[u];
    const from = start[c];
    const to = from + amount[c];
    const cx = c & 31;
    const cz = (c >> 5) & 31;
    const cy = c >> 10;
    let ranges = 1;
    for (let k = 0; k < 13; k++) {
      const step = AROUND[k];
      const other = ((cx + step[0]) & 31) | (((cz + step[2]) & 31) << 5) | (((cy + step[1]) & 7) << 10);
      if (amount[other] === 0) continue;
      firsts[ranges] = start[other];
      lasts[ranges++] = start[other] + amount[other];
    }
    for (let a = from; a < to; a++) {
      const i = a * WIDE;
      const px = packed[i];
      const py = packed[i + 1];
      const pz = packed[i + 2];
      const nx = packed[i + 3];
      const ny = packed[i + 4];
      const nz = packed[i + 5];
      const long = packed[i + 6];
      const fright = packed[i + 7];
      const ux = packed[i + 8];
      const uy = packed[i + 9];
      const uz = packed[i + 10];
      let ax = 0;
      let ay = 0;
      let az = 0;
      let ox = 0;
      let oy = 0;
      let oz = 0;
      let seen = 0;
      let worst = 0;
      firsts[0] = a + 1;
      lasts[0] = to;
      for (let r = 0; r < ranges; r++) {
        const last = lasts[r];
        for (let b = firsts[r]; b < last; b++) {
          const j = b * WIDE;
          const dx = packed[j] - px;
          const dy = packed[j + 1] - py;
          const dz = packed[j + 2] - pz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= far) continue;
          const d = sqrt(d2) + 1e-5;
          const inverse = 1 / d;
          const along = (dx * nx + dy * ny + dz * nz) * inverse;
          // bodies are long, so everybody wants more water ahead and behind than beside
          const both = long + packed[j + 6];
          const q = d / ((beside + longer * along * along) * 0.5 * both);
          // too close: away from each other. Farther than they like: a little closer again
          const w = (q < 1 ? q - 1 : (q - 1) * 0.008) * inverse;
          const wx = dx * w;
          const wy = dy * w;
          const wz = dz * w;
          ax += wx;
          ay += wy;
          az += wz;
          sums[j] -= wx;
          sums[j + 1] -= wy;
          sums[j + 2] -= wz;
          ox += packed[j + 3];
          oy += packed[j + 4];
          oz += packed[j + 5];
          sums[j + 3] += nx;
          sums[j + 4] += ny;
          sums[j + 5] += nz;
          seen++;
          sums[j + 6]++;
          const other = packed[j + 7];
          if (other > worst) worst = other;
          if (fright > sums[j + 7]) sums[j + 7] = fright;
          // do they come closer?
          const away = (dx * (packed[j + 8] - ux) + dy * (packed[j + 9] - uy) + dz * (packed[j + 10] - uz)) * inverse;
          if (d + (away < 0 ? away * later : 0) < 0.55 * both + slack && count < most) {
            pairs[count++] = who[a];
            pairs[count++] = who[b];
          }
        }
      }
      sums[i] += ax;
      sums[i + 1] += ay;
      sums[i + 2] += az;
      sums[i + 3] += ox;
      sums[i + 4] += oy;
      sums[i + 5] += oz;
      sums[i + 6] += seen;
      if (worst > sums[i + 7]) sums[i + 7] = worst;
    }
  }
  crowd.touching = count;
  for (let k = 0; k < n; k++) {
    const o = k * WIDE;
    const i = who[k];
    const seen = sums[o + 6];
    const own = seen > 0 ? together : 0;
    const same = seen > 0 ? together / seen : 0;
    sx[i] = sums[o] * 1.6 + sums[o + 3] * same - hx[i] * own;
    sy[i] = sums[o + 1] * 1.6 + sums[o + 4] * same - hy[i] * own;
    sz[i] = sums[o + 2] * 1.6 + sums[o + 5] * same - hz[i] * own;
    // fright runs from one to the next and fades on its way
    const caught = sums[o + 7] * 0.72;
    if (caught > fear[i]) fear[i] = caught;
  }
  for (let u = 0; u < cells; u++) amount[used[u]] = 0;
}

/* ---------------------------------------------------------------- bodies do not touch */
const STEM = 0.4; // a body is a rod that reaches this far to both sides of its middle, in body lengths,
const CAP = 0.15; // with round ends, and around it as thick as `wide` and `high` of its habit say
const SKIN = 0.05; // around every body a thin skin of water, in which others are only nudged

/** how far a body that looks along h reaches from its rod in direction d, in body lengths */
function thick(habit, hx, hy, hz, dx, dy, dz) {
  const { wide, high } = habit;
  const along = hx * dx + hy * dy + hz * dz;
  const flat = 1 - hy * hy;
  const up = flat > 0.05 ? (dy - hy * along) / sqrt(flat) : 0;
  return sqrt(wide * wide + (high * high - wide * wide) * up * up + (CAP * CAP - wide * wide) * along * along);
}
/** the direction between the two bodies that between() has looked at last */
export const gap = new Float64Array(3);
/**
 * How much free water is between the bodies a and b of a crowd, in units, if b lies at (rx, ry, rz) as seen from a. Negative if they overlap, only
 * roughly right if they are far apart
 */
export function between(crowd, habit, a, b, rx, ry, rz) {
  const { hx, hy, hz, size } = crowd;
  const ax = hx[a];
  const ay = hy[a];
  const az = hz[a];
  const bx = hx[b];
  const by = hy[b];
  const bz = hz[b];
  // the closest points of the two rods, s along a and t along b
  const same = ax * bx + ay * by + az * bz;
  const ra = rx * ax + ry * ay + rz * az;
  const rb = rx * bx + ry * by + rz * bz;
  const la = STEM * size[a];
  const lb = STEM * size[b];
  const cross = 1 - same * same;
  let s = cross > 0.004 ? (ra - same * rb) / cross : ra * 0.5;
  s = s > la ? la : s < -la ? -la : s;
  let t = same * s - rb;
  t = t > lb ? lb : t < -lb ? -lb : t;
  s = ra + same * t;
  s = s > la ? la : s < -la ? -la : s;
  let dx = rx + bx * t - ax * s;
  let dy = ry + by * t - ay * s;
  let dz = rz + bz * t - az * s;
  const d2 = dx * dx + dy * dy + dz * dz;
  // most are far enough apart, whatever side they turn to each other
  const both = size[a] + size[b];
  const most = both * ((habit.high > habit.wide ? habit.high : habit.wide) + SKIN * 2.5);
  if (d2 > most * most) return both;
  const d = sqrt(d2);
  if (d > 1e-5) {
    const inverse = 1 / d;
    dx *= inverse;
    dy *= inverse;
    dz *= inverse;
  } else {
    // right through each other: one goes up, one goes down
    dx = dz = 0;
    dy = 1;
  }
  gap[0] = dx;
  gap[1] = dy;
  gap[2] = dz;
  return d - size[a] * thick(habit, ax, ay, az, dx, dy, dz) - size[b] * thick(habit, bx, by, bz, dx, dy, dz);
}

/**
 * Moves those apart that have come too close. In the skin they are only nudged, so nobody ever jumps. Whoever is fast could pass right through another
 * between two steps, so for them it also looks at the moment in the middle. Returns the worst overlap it has found
 */
export function part(crowd, habit, dt, rounds = 4) {
  const { x, y, z, mx, my, mz, size, pairs, touching } = crowd;
  const soft = 1 - exp(-dt * 9);
  const most = dt * habit.size * 20;
  const back = 1 / dt;
  const half = dt * 0.5;
  const fast = (0.1 * habit.size) ** 2;
  let worst = 0;
  let last = touching;
  for (let round = 0; round < rounds; round++) {
    worst = 0;
    let kept = 0;
    for (let p = 0; p < last; p += 2) {
      const a = pairs[p];
      const b = pairs[p + 1];
      const rx = x[b] - x[a];
      const ry = y[b] - y[a];
      const rz = z[b] - z[a];
      let free = between(crowd, habit, a, b, rx, ry, rz);
      let dx = gap[0];
      let dy = gap[1];
      let dz = gap[2];
      let push = 0.5; // each gives way by half
      const ux = (mx[b] - mx[a]) * half;
      const uy = (my[b] - my[a]) * half;
      const uz = (mz[b] - mz[a]) * half;
      if (ux * ux + uy * uy + uz * uz > fast) {
        const before = between(crowd, habit, a, b, rx - ux, ry - uy, rz - uz);
        if (before < free) {
          free = before;
          dx = gap[0];
          dy = gap[1];
          dz = gap[2];
          push = 1; // what moves the end of a step moves its middle only half as far
        }
      }
      const skin = SKIN * (size[a] + size[b]);
      // the next rounds only look at those that are close
      if (round === 0 && free < skin * 2.5) {
        pairs[p] = pairs[kept];
        pairs[p + 1] = pairs[kept + 1];
        pairs[kept] = a;
        pairs[kept + 1] = b;
        kept += 2;
      }
      if (free >= skin) continue;
      if (free < worst) worst = free;
      const m = push * min(max((skin - free) * soft, skin * 0.4 - free), most);
      dx *= m;
      dy *= m;
      dz *= m;
      x[a] -= dx;
      y[a] -= dy;
      z[a] -= dz;
      x[b] += dx;
      y[b] += dy;
      z[b] += dz;
      mx[a] -= dx * back;
      my[a] -= dy * back;
      mz[a] -= dz * back;
      mx[b] += dx * back;
      my[b] += dy * back;
      mz[b] += dz * back;
    }
    if (round === 0) last = kept;
    if (worst > -0.01 * habit.size) break;
  }
  return worst;
}

/* ---------------------------------------------------------------- turning */
/**
 * Turns the nose of body i toward (x, y, z), whatever length that has. It starts and stops softly and never turns faster than `most` radians a second.
 * grip: how briskly it follows, soft: share of the new turn that it takes on in this step
 */
export function turnNose(crowd, i, x, y, z, grip, most, soft, dt) {
  const { hx, hy, hz, tx, ty, tz } = crowd;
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

const GRIP = 6; // how briskly a swimming body turns toward where it wants to go
/** how far inside a ring a body has to aim to stay on it, at this speed and distance from the middle */
export const leanIn = (speed, radius) => speed / (radius * GRIP);

/**
 * Everybody turns toward where it wants to go, minds its neighbours, and swims where its nose points. So nobody swims sideways or backward.
 * habit: { speed, dash, turn, beat, pulses, drag }
 */
export function swimOn(crowd, habit, dt) {
  const { n, x, y, z, hx, hy, hz, mx, my, mz, wx, wy, wz, sx, sy, sz, fx, fy, fz } = crowd;
  const { want, speed, pace, push, beat, stroke, fear, seed } = crowd;
  const { dash, turn, pulses, drag = 1.8 } = habit;
  const usual = 1 / habit.speed;
  const soft = 1 - exp(-dt / 0.1);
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
    let goal = want[i] * pace[i] * (pulses ? (beat[i] > 1.6 && beat[i] < 3.9 ? 1.9 : 0.35) : push[i]);
    const f = fear[i];
    if (f > 0.02) {
      gx += fx[i];
      gy += fy[i] * 0.8;
      gz += fz[i];
      goal += (dash * (0.75 + 0.5 * seed[i]) - goal) * min(1, f * 1.4);
      fear[i] = f * calm;
    }
    turnNose(crowd, i, gx, gy, gz, GRIP, turn * (1 + 1.6 * f), soft, dt);
    const steep = hy[i];
    if (steep > 0.8 || steep < -0.8) {
      const flat = 0.6 / sqrt(1 - steep * steep + 1e-9);
      hx[i] *= flat;
      hy[i] = steep > 0 ? 0.8 : -0.8;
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

/* ---------------------------------------------------------------- what the shader gets */
/** numbers for one body: place, seed and fear, movement, stroke, heading, beat, turning, extra */
export const STRIDE = 16;
/**
 * Writes every body into one of two lists: the ones closer to the eye than `reach` into `close`, as long as there is room, the others into `far`.
 * Returns how many are in `close`. eye: seen from the same point as the places
 */
export function show(crowd, eye, reach, close, far) {
  const { n, x, y, z, mx, my, mz, hx, hy, hz, tx, ty, tz, seed, fear, stroke, beat, extra } = crowd;
  const room = close.length / STRIDE;
  const r2 = reach * reach;
  let near = 0;
  let rest = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - eye.x;
    const dy = y[i] - eye.y;
    const dz = z[i] - eye.z;
    const here = near < room && dx * dx + dy * dy + dz * dz < r2;
    const list = here ? close : far;
    const o = (here ? near++ : rest++) * STRIDE;
    list[o] = x[i];
    list[o + 1] = y[i];
    list[o + 2] = z[i];
    // the seed fills the fraction, the fear the whole steps
    list[o + 3] = seed[i] * 0.99 + ((fear[i] * 15.9) | 0);
    list[o + 4] = mx[i];
    list[o + 5] = my[i];
    list[o + 6] = mz[i];
    list[o + 7] = stroke[i];
    list[o + 8] = hx[i];
    list[o + 9] = hy[i];
    list[o + 10] = hz[i];
    list[o + 11] = beat[i];
    list[o + 12] = tx[i];
    list[o + 13] = ty[i];
    list[o + 14] = tz[i];
    list[o + 15] = extra[i];
  }
  return near;
}
/**
 * The other end of show(), for the vertex shader. uFrom: the point the places are counted from, seen from the camera. uAxes: the axes they are counted
 * along. uLate: seconds since the last step, never above 0. uUp: where the back points before it leans. uLean: how much it leans into a turn.
 * place(roll) gives the axes of the body (left, up, ahead), how fast it turns to the left, and returns its middle as seen from the camera.
 * All of this stays near zero, or far out in space the numbers would be too rough for so small a body.
 */
export const PLACE = `attribute vec4 aP,aM,aH,aT;uniform mat3 uAxes;uniform vec3 uFrom,uUp;uniform float uLate,uLean;
vec3 place(float roll,out vec3 X,out vec3 Y,out vec3 F,out float turn){F=normalize(aH.xyz+aT.xyz*uLate);X=normalize(cross(uUp,F));turn=dot(aT.xyz,X);Y=cross(F,X);
  float a=roll-clamp(turn*uLean,-.9,.9),c=cos(a),s=sin(a);vec3 L=X*c+Y*s;Y=uAxes*(Y*c-X*s);X=uAxes*L;F=uAxes*F;return uFrom+uAxes*(aP.xyz+aM.xyz*uLate);}
`;
