// Wild groups: what they are up to, the shape they swim in, and how each animal finds its place in it.
// A group is plain data. Its frame (centre and order) swims through the world, or, while it keeps you company, rides along with you.
// Every member has a place in that frame and swims there by itself: it turns its nose, looks ahead so that nobody gets in its way,
// drifts, has ideas of its own, trades places with the others and never slides sideways.
// Nothing here draws, so the whole social life runs in node too (test/life-groups.test.mjs, test/life-distance.test.mjs).
import { Quaternion, Vector3 } from 'three';
import { abs, acos, clamp, cos, damp, ease, floor, hypot, lerp, max, min, PI, sin, smoothstep, sqrt, TAU } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { SPECIES } from '../data/species.js';
import { createCalf } from './calf.js';
import { feeling, GESTURE, HEARING, MANNERS, SOCIAL } from './social.js';
import {
  clearance,
  closeness,
  createGhost,
  createMotion,
  createOutline,
  lookAhead,
  NOSE,
  PART,
  share,
  steer,
  TAIL,
  taper,
  trace,
} from './steering.js';

/** the moods in which a group swims in your frame instead of its own */
const BOUND = new Set(['curious', 'follow', 'drive', 'hunt']);
/** near a planet you do 100 to 400 units a second. In the open you are far too quick for anybody who is not with you already */
export const TOO_FAST = 700;
export const isBound = (group) => BOUND.has(group.mood);

// speed of the whole group in each shape, compared with cruising
const PACE = {
  loose: 1,
  pair: 1,
  abreast: 1,
  band: 1,
  tight: 1,
  train: 1,
  school: 1,
  logs: 0.1,
  upright: 0.03,
  close: 0.16,
  net: 0.1,
  lunges: 1.1,
  dive: 0.95,
  carousel: 0.12,
  cyclone: 0.1,
  sweep: 0.85,
  ranks: 1.1,
  stack: 0.7,
  sieve: 0.55,
  backs: 0.4,
  somersault: 0.15,
  singer: 0.02,
  rosette: 0.02,
};
const LOW_SHAPES = new Set(['dive', 'backs', 'sweep']); // these feed at the ground
const REST = new Set(['logs', 'upright', 'singer']);
const MOVING = new Set(['carousel', 'net', 'cyclone', 'somersault']); // here the places themselves swim
const HASTY = new Set(['flee', 'wary', 'guard']);
const LED = new Set(['tight', 'school']); // the first place belongs to a mother with her calf or to the largest
// how freely everybody swims in each shape: 1 as much as its kind likes, 0 not at all
const FREE = {
  abreast: 0.8,
  band: 0.8,
  tight: 0.8,
  train: 0.4,
  logs: 0.4,
  upright: 0.25,
  close: 0.45,
  net: 0.08,
  lunges: 0.7,
  carousel: 0.4,
  stack: 0.12,
  cyclone: 0.25,
  sieve: 0.6,
  somersault: 0.2,
  singer: 0,
  rosette: 0.12,
};

/* ---------------------------------------------------------------- shapes
   Each gives the place of animal i of n at time t, in the frame of the group: x to the left, y up, z ahead.
   m.face, m.back: which way nose and back should point when it hardly moves, m.hold: how strictly. m.bite: how far the mouth opens */
const rankOf = (i) => (i + 1) >> 1;
const sideOf = (i) => (i % 2 ? 1 : -1);
/** side by side in lanes, first in the middle. Where fins would meet, every other lane lies higher, and every other pair of lanes farther ahead */
function lane(g, i, o) {
  const k = sideOf(i) * rankOf(i);
  return o.set(k * g.lane, (k & 1 ? 0.5 : -0.5) * g.lift, g.lift && (k & 2 ? 0.2 : -0.2) * g.L);
}
/** how fast they swim round on a circle: no faster than they can turn */
const roundPace = (g, r, share) => min(g.cruise * share, 0.5 * g.spec.swim.turn * r);
const SHAPES = {
  loose(m, i, n, t, g, o) {
    const rank = rankOf(i);
    lane(g, i, o);
    o.x *= 0.95 + 0.25 * m.u;
    o.y += (m.w - 0.5) * 0.7 * g.L;
    o.z += (m.v - 0.5) * 0.7 * g.L - rank * 0.35 * g.L;
  },
  pair(m, i, n, t, g, o) {
    lane(g, i, o);
    o.z -= 0.45 * g.L * i;
  },
  abreast(m, i, n, t, g, o) {
    lane(g, i, o);
    o.z -= 0.1 * g.L * rankOf(i);
    // at rest they rise and dive as one, each a moment after its neighbour
    if (g.mood === 'rest') o.y += 0.3 * g.L * sin(t * 0.42 - rankOf(i) * 0.3 - (i % 2) * 0.15);
  },
  band(m, i, n, t, g, o) {
    const row = floor(i / 3);
    const k = i % 3;
    const w = 2 * g.girth + g.gap;
    o.x = (k === 1 ? w : k === 2 ? -w : 0) + (row % 2 ? 0.5 * w : 0);
    o.z = -row * 1.05 * g.L - k * 0.12 * g.L;
    // everybody rises and dives in its own rhythm, two neighbours often in the same one
    o.y = ((row + k) % 2 ? 0.5 : -0.5) * 0.4 * g.L + 0.4 * g.L * sin(m.rhythm);
  },
  tight(m, i, n, t, g, o) {
    const w = 2 * g.girth + g.gap;
    if (i === 0) return o.set(0, 0, 0.2 * g.L);
    const a = ((i - 1) / (n - 1)) * TAU;
    const r = max(w, (w * 0.5) / sin(PI / max(3, n - 1)));
    o.set(cos(a) * r, sin(a) * r * 0.75, (m.v - 0.5) * 0.7 * g.L);
  },
  train(m, i, n, t, g, o) {
    // along the way of the first one
    const y = i * 0.14 * g.L + sin(t * 0.5 - i * 0.6) * 0.15 * g.L;
    behind(g.track, i * (g.L + g.gap), sin(t * 0.35 - i * 0.5) * 0.3 * g.L, y, g.centre, g.order, g.up, o);
  },
  school(m, i, n, t, g, o) {
    // the biggest in the middle, the others on shells around it, which slowly turn
    const r = (2 * g.girth + g.gap) * Math.cbrt(i) * 0.95;
    const c = i ? 1 - (2 * (i - 0.5)) / (n - 1 || 1) : 0;
    const s = sqrt(max(0, 1 - c * c));
    const a = i * 2.39996 + t * 0.02;
    o.set(r * s * cos(a), r * c * 0.7, r * s * sin(a) * 1.3);
  },
  logs(m, i, n, t, g, o) {
    lane(g, i, o);
    o.y += sin(t * 0.25 + m.u * 6) * 0.05 * g.L;
    o.z += (m.v - 0.5) * 0.4 * g.L;
  },
  upright(m, i, n, t, g, o) {
    const a = (i / n) * TAU;
    const r = n > 1 ? (2 * g.girth + g.gap) / (2 * sin(PI / n)) : 0;
    o.set(cos(a) * r, (m.v - 0.5) * 0.5 * g.L + sin(t * 0.18 + m.u * 6) * 0.06 * g.L, sin(a) * r);
    m.face.set(0.09 * sin(t * 0.09 + m.w * 9), 1, 0.09 * cos(t * 0.11 + m.u * 9));
    const turn = m.start + 0.5 * sin(t * 0.05 + m.v * 9);
    m.back.set(cos(turn), 0, sin(turn));
    m.hold = 1;
  },
  close(m, i, n, t, g, o) {
    lane(g, i, o);
    o.y += sin(t * 0.2 + i * 2) * 0.2 * g.depth;
    o.z += (m.v - 0.5) * 0.2 * g.L + sin(t * 0.13 + i * 1.7) * 0.08 * g.L;
  },
  net(m, i, n, t, g, o) {
    // bubble net: down, a rising spiral of bubbles around the prey, then all at once up through the middle with open mouths
    const p = (t / 27) % 1;
    // so close that the fins of one just pass the flank of the next, which rises a little before or after it
    const packed = n > 1 ? (g.fins + g.girth) / (2 * sin(PI / n)) / g.L + 0.03 : 0.1;
    const r = stage(p, [0, 1.3], [0.18, 2.3], [0.62, 1.4], [0.74, packed], [0.8, packed + 0.1], [1, 1.3]);
    const y = stage(p, [0, 0.2], [0.18, -2.4], [0.62, -1.6], [0.76, 1.7], [0.84, 1.5], [1, 0.2]);
    const a = (i / n) * TAU + TAU * 2 * smoothstep(0.06, 0.68, p);
    const late = n > 1 ? (i === n - 1 && n % 2 ? 2 : i % 2) * 0.36 * bell(p, 0.75, 0.12) : 0;
    o.set(cos(a) * r * g.L, (y - late) * g.L, sin(a) * r * g.L);
    m.back.set(cos(a), 0, sin(a));
    m.hold = 0;
    m.outward = p > 0.6 && p < 0.86;
    m.bite = p > 0.66 && p < 0.79 ? 1 : 0;
    m.sign = p > 0.2 && p < 0.62 && i === 0 ? 'bubbles' : '';
  },
  lunges(m, i, n, t, g, o) {
    SHAPES.pair(m, i, n, t, g, o);
    const p = ((t + m.u * 18) / 18) % 1;
    o.z += g.L * 1.3 * bell(p, 0.1, 0.09);
    m.bite = p > 0.05 && p < 0.13 ? 1 : 0;
    // it rolls on its side to take the swarm, and back again
    roll(m, p > 0.04 && p < 0.24 ? 0.5 * (m.w > 0.5 ? 1 : -1) : 0);
  },
  dive(m, i, n, t, g, o) {
    lane(g, i, o);
    o.z += (m.v - 0.5) * 1.2 * g.L;
    const p = ((t + m.u * 13) / 13) % 1;
    m.bite = p < 0.05 ? 0.5 : 0;
    m.sign = p > 0.95 ? 'buzz' : '';
  },
  carousel(m, i, n, t, g, o) {
    const r = max(2 * g.L, (n * (1.15 * g.L + g.gap * 0.4)) / TAU);
    const a = (i / n) * TAU + (t * roundPace(g, r, 0.75)) / r;
    // one after the other darts through the middle and snaps
    const p = (t / 4.5) % 1;
    const mine = floor(t / 4.5) % n === i && p < 0.6 ? sin((p / 0.6) * PI) : 0;
    const k = r * (1 - 0.86 * mine);
    o.set(cos(a) * k, sin(a * 2 + m.u) * 0.15 * g.L + mine * 0.3 * g.L, sin(a) * k);
    m.bite = mine > 0.8 ? 0.8 : 0;
  },
  ranks(m, i, n, t, g, o) {
    // hunters far apart on one front, all with the same heading
    o.set(sideOf(i) * rankOf(i) * (2 * g.girth + 2.6 * g.L), sin(t * 0.13 + m.v * 9) * 0.3 * g.L, (m.v - 0.5) * 1.4 * g.L);
  },
  stack(m, i, n, t, g, o) {
    // piggyback: up to four on top of each other, so far apart that no wing beats into the next one
    const layer = i % 4;
    const pile = floor(i / 4);
    o.set(
      pile * (2 * g.girth + 0.5 * g.L) + sin(t * 0.3 + pile) * 0.1 * g.L,
      layer * (2 * g.depth + 0.4 * g.L),
      -layer * 0.16 * g.L + sin(t * 0.21) * 0.1 * g.L,
    );
  },
  cyclone(m, i, n, t, g, o) {
    // a chain that has closed into a ring, always anticlockwise seen from above
    const r = max(2 * g.L, (n * 1.75 * g.L) / TAU);
    const a = (i / n) * TAU - (t * roundPace(g, r, 0.7)) / r;
    o.set(cos(a) * r, -(i % 3) * 0.3 * g.L + sin(t * 0.3) * 0.2 * g.L, sin(a) * r);
    m.bite = 0.85;
  },
  sweep(m, i, n, t, g, o) {
    lane(g, i, o);
    o.x += sin(t * 0.8 + m.u * 6) * 0.3 * g.L;
    o.y += sin(t * 0.21 + m.v * 9) * 0.1 * g.L;
    o.z = (m.v - 0.5) * 2 * g.L;
    const p = ((t + m.w * 16) / 16) % 1;
    roll(m, p < 0.2 ? 0.33 * (m.u > 0.5 ? 1 : -1) : 0);
    m.bite = p > 0.1 && p < 0.14 ? 0.7 : 0;
  },
  sieve(m, i, n, t, g, o) {
    SHAPES.loose(m, i, n, t, g, o);
    const p = (t / 70) % 1;
    m.bite = p < 0.62 ? 0.8 + 0.2 * sin(t * 0.6) : p > 0.66 && p < 0.92 ? 0.5 + 0.5 * sin(t * 1.4) : 0;
    if (p > 0.66 && p < 0.94) {
      // stands upright in a dense cloud and pumps the water in
      m.face.set(0, 1, 0.25);
      m.back.set(0, 0.25, -1);
      m.hold = 1;
    }
  },
  backs(m, i, n, t, g, o) {
    // narwhals work along the ground belly up, so that the tusk does not scrape
    lane(g, i, o);
    o.z = (m.v - 0.5) * 1.1 * g.L;
    roll(m, m.u < 0.85 ? (m.w > 0.5 ? 1 : -1) : 0);
    m.bite = sin(t * 0.9 + m.u * 20) > 0.93 ? 0.6 : 0;
  },
  somersault(m, i, n, t, g, o) {
    const r = 1.05 * g.L;
    const a = t * 1.15 * (0.9 + 0.2 * m.v) + m.u * TAU;
    lane(g, i, o);
    o.y -= cos(a) * r;
    o.z = sin(a) * r;
    m.back.set(0, cos(a), -sin(a));
    m.loops = true;
    m.bite = 0.8;
  },
  singer(m, i, n, t, g, o) {
    // a lone male hangs still, head down, and sings
    o.set(0, sin(t * 0.12) * 0.08 * g.L, 0);
    m.face.set(0, -0.72, 0.69);
    m.back.set(0, 0.69, 0.72);
    m.hold = 1;
  },
  rosette(m, i, n, t, g, o) {
    // heads together, tails outward, the young in the middle
    const a = (i / n) * TAU;
    const r = max(g.L * (NOSE + 0.3), n > 1 ? 0.2 * g.L + (g.fins + 0.03 * g.L) / sin(PI / n) : 0);
    o.set(cos(a) * r, 0, sin(a) * r);
    m.face.set(-cos(a), 0, -sin(a));
    m.back.set(0, 1, 0);
    m.hold = 1;
  },
};

/* Places in your company. p: { length, girth, depth, fins, room, track, frame }: room is how far your side reaches, calf included */
const COMPANY = {
  humpback(m, i, n, t, g, p, o, near) {
    flanks(m, i, t, g, p, o, near ? 0.35 : 0.8, -0.2, 0);
  },
  bluewhale(m, i, n, t, g, p, o) {
    flanks(m, i, t, g, p, o, 0.9, 0, 0);
  },
  spermwhale(m, i, n, t, g, p, o, near) {
    flanks(m, i, t, g, p, o, near ? 0.12 : 0.55, -0.15, 0);
  },
  narwhal(m, i, n, t, g, p, o, near) {
    flanks(m, i, t, g, p, o, near ? 0.3 : 0.7, -0.1, 0.1);
  },
  whaleshark(m, i, n, t, g, p, o) {
    flanks(m, i, t, g, p, o, 0.8, -0.15, -0.35);
  },
  orca(m, i, n, t, g, p, o, near) {
    // one line, you in the middle
    const rank = floor(i / 2) + 1;
    const x = besideYou(g, p, near ? 0.12 : 0.6) + (rank - 1) * (2 * g.girth + 0.4 * g.L);
    o.set(sideOf(i + 1) * x, (rank % 2 ? 1 : -1) * lifted, -0.06 * p.length - 0.1 * g.L * rank);
  },
  dolphin(m, i, n, t, g, p, o) {
    // the wave in front of your head carries them. They weave, swap and cross in front of your nose
    const row = floor(i / 4);
    const k = i % 4;
    const x = (k < 2 ? 1 : 2.4) * (k % 2 ? 1 : -1) * (0.3 * g.L + p.girth * 0.45);
    o.set(x * (0.92 + 0.2 * sin(m.rhythm * 0.13 + m.v * 9)), (k < 2 ? 0.2 : -0.2) * g.L, 0);
    o.z = p.length * NOSE + g.L * (0.95 - 0.5 * (k >> 1) + row * 1.25);
    o.y += 0.3 * g.L * sin(m.rhythm);
  },
  hammerhead(m, i, n, t, g, p, o) {
    // a school around you
    const a = i * 2.39996 + t * 0.03;
    const c = 1 - (2 * (i + 0.5)) / n;
    const s = sqrt(1 - c * c);
    const r = 1 + 0.35 * m.u;
    o.set(
      cos(a) * s * r * (p.room + g.girth + 1.5 * g.L),
      sin(a) * s * r * (p.depth + g.depth + 1.1 * g.L),
      c * (p.length * 0.5 + 1.4 * g.L),
    );
  },
  manta(m, i, n, t, g, p, o) {
    // a train above your back, along the way you came
    const y = p.top + g.depth + (0.75 + 0.12 * i) * g.L + sin(t * 0.45 - i * 0.6) * 0.15 * g.L;
    behind(p.track, i * 1.75 * g.L - 0.2 * p.length, sin(t * 0.3 - i * 0.5) * 0.6 * g.L, y, p.frame.centre, p.frame.heading, p.frame.up, o);
  },
};
let lifted = 0;
/** how far beside you a neighbour swims with this much free water, and in `lifted` how much higher, so that your fins and its own have room */
function besideYou(g, p, gap) {
  const x = p.room + g.girth + gap * g.L;
  const reach = p.fins + g.fins;
  lifted = x < reach ? 0.6 * (p.depth + g.depth) * sqrt(1 - (x / reach) ** 2) : 0;
  return x;
}
function flanks(m, i, t, g, p, o, gap, back, up) {
  const rank = floor(i / 2) + 1;
  const x = besideYou(g, p, gap) + (rank - 1) * (2 * g.girth + gap * g.L);
  const lift = (rank % 2 ? 1 : -1) * lifted;
  o.set(sideOf(i + 1) * x, (up + (m.w - 0.5) * 0.4) * g.L + lift, back * p.length - rank * 0.2 * g.L + (m.v - 0.5) * 0.3 * g.L);
}
/** they swim round you and look at you with one eye. far: free water in units */
function orbit(m, i, n, t, g, p, o, far) {
  // so wide that everybody finds a place, at two heights
  const room = max(far, (n * 0.75 * g.L) / PI - (p.room + p.length * 0.5) * 0.5);
  const wide = p.room + g.fins + room;
  const long = p.length * 0.5 + g.L * 0.5 + room;
  // round and round, but not so fast that they fall behind in the bends
  const a = g.start + (i / n) * TAU + t * min(0.45, (g.cruise * 1.2) / (wide + long));
  o.set(cos(a) * wide, ((i % 2 ? 0.5 : -0.3) + (m.w - 0.5) * 0.3) * g.L, sin(a) * long);
}

/* ---------------------------------------------------------------- the way a leader has come
   Whoever follows in a line swims along it, so that the line bends like a rope and does not swing round like a rod */
const MARKS = 96;
function createTrack(step) {
  const marks = new Float64Array(MARKS * 3);
  const last = new Vector3();
  let head = 0; // the newest mark
  let over = 0; // how far the leader is beyond it
  const track = {
    step,
    /** as if it had always swum straight ahead */
    reset(position, forward) {
      for (let i = 0; i < MARKS; i++) {
        const k = ((MARKS - i) % MARKS) * 3;
        marks[k] = position.x - forward.x * step * i;
        marks[k + 1] = position.y - forward.y * step * i;
        marks[k + 2] = position.z - forward.z * step * i;
      }
      head = over = 0;
      last.copy(position);
    },
    move(position, forward) {
      const far = position.distanceTo(last);
      if (far > MARKS * step * 0.5) return track.reset(position, forward);
      const old = over;
      over += far;
      for (let d = step - old; over >= step; d += step) {
        head = (head + 1) % MARKS;
        const k = head * 3;
        const t = d / far;
        marks[k] = lerp(last.x, position.x, t);
        marks[k + 1] = lerp(last.y, position.y, t);
        marks[k + 2] = lerp(last.z, position.z, t);
        over -= step;
      }
      last.copy(position);
    },
    /** the place `s` units back on the way */
    at(s, out) {
      if (s <= over) return mark(head, out).lerp(last, over > 1e-6 ? 1 - s / over : 0);
      const k = min((s - over) / step, MARKS - 2);
      const i = floor(k);
      mark((head - i - 1 + MARKS) % MARKS, older);
      return mark((head - i + MARKS) % MARKS, out).lerp(older, k - i);
    },
  };
  const mark = (i, out) => out.set(marks[i * 3], marks[i * 3 + 1], marks[i * 3 + 2]);
  return track;
}
const older = new Vector3();
const way = new Vector3();
const across = new Vector3();
const back = new Quaternion();
/** the place s units back on a way, x to the left of it and y above it, as seen from a frame. Ahead of the leader the way is straight */
function behind(track, s, x, y, centre, heading, up, o) {
  track.at(max(s, 0), o);
  track.at(max(s, 0) + 2 * track.step, way);
  way.subVectors(o, way);
  if (way.lengthSq() < 1e-6) way.set(0, 0, 1).applyQuaternion(heading);
  way.normalize();
  across.crossVectors(up, way).normalize();
  if (s < 0) o.addScaledVector(way, -s);
  o.addScaledVector(across, x).addScaledVector(way.cross(across), y);
  o.sub(centre).applyQuaternion(back.copy(heading).invert());
}

/** straight lines between [time, value] pairs, softened */
function stage(p, ...marks) {
  for (let i = 1; i < marks.length; i++)
    if (p <= marks[i][0]) return lerp(marks[i - 1][1], marks[i][1], ease((p - marks[i - 1][0]) / (marks[i][0] - marks[i - 1][0])));
  return marks.at(-1)[1];
}
const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
/** asks a member to lie turned by so many halves about its axis: 0 upright, 1 on its back */
const roll = (m, halves) => (m.halves = halves);

/* ---------------------------------------------------------------- the group itself */
let nextId = 1;
/**
 * home: { position, radius, body? }: a place in the world, with a planet if there is one
 * makeBody(species, options): creates the bodies, ghosts by default
 */
export function createGroup({ species, count, young = 0, home, seed, makeBody = createGhost }) {
  const random = createRandom(seed);
  const spec = SPECIES[species];
  const social = SOCIAL[species];
  const group = {
    id: species + '-' + nextId++,
    species,
    spec,
    social,
    seed,
    random,
    home,
    members: [],
    L: spec.length,
    girth: 0,
    depth: 0,
    fins: 0, // how far the side fins reach
    gap: 0,
    lane: 0, // from one neighbour to the next when they swim side by side, and how much higher every other one swims, see fit()
    lift: 0,
    cruise: social.cruise * spec.length,
    dash: social.dash * spec.length,
    // the frame: where the group is, where it is heading, and how its places are turned, which follows later
    centre: new Vector3(),
    heading: new Quaternion(),
    order: new Quaternion(),
    rates: new Vector3(), // of the order, about its own axes
    middle: new Vector3(), // of all its animals
    wide: spec.length, // how far from there the last one swims
    track: createTrack(spec.length * 0.5),
    forward: new Vector3(0, 0, 1),
    up: new Vector3(0, 1, 0),
    right: new Vector3(-1, 0, 0),
    motion: createMotion(),
    velocity: new Vector3(),
    speed: 0,
    goal: new Vector3(),
    ceiling: new Vector3(0, 1, 0),
    body: home.body ?? null, // the planet they swim around
    // what they are up to
    mood: 'travel',
    shape: 'loose',
    clock: random() * 100, // runs the shapes
    start: random() * TAU,
    since: 0,
    lasts: 0,
    // you and them
    carried: 0, // how much they are swept along with you, 0..1
    exchanges: 0,
    friend: false,
    until: 0, // when they say goodbye
    restless: random.span(25, 60), // seconds until they come by again
    heard: null,
    replyAt: Infinity,
    replier: null,
    deaf: 0,
    alarm: 0,
    from: new Vector3(), // where the last sound or the danger came from
    contact: null,
    touchAt: random.span(4, 12),
    chatAt: random.span(8, 90), // seconds until somebody says something
    calls: 0, // how many calls are left of the conversation that is going on, and who has it
    callers: [null, null],
    // nomads: the worlds on their way, the one they are at or going to, and which way round, see homes.js
    route: null,
    leg: 0,
    way: 1,
    stay: 0,
    underway: false,
    pair: 0, // which two compare their places next, see trade()
    stamp: -1, // the frame in which its animals moved last
    rests: new Float32Array(0), // for each two of them: when they have to look at each other again
    watchAt: 0, // the same for you, and for each other group
    passAt: new WeakMap(),
    near: false,
    far: Infinity, // distance to the eye
    axes() {
      group.forward.set(0, 0, 1).applyQuaternion(group.heading);
      group.up.set(0, 1, 0).applyQuaternion(group.heading);
      group.right.set(-1, 0, 0).applyQuaternion(group.heading);
    },
  };
  for (let i = 0; i < count; i++) {
    const m = createMember(group, makeBody(species, { seed: seed * 31 + i * 7 + 1, scale: (i ? 0.93 : 1.03) + random() * 0.05 }), i);
    if (i < young && social.calf) giveCalf(m, makeBody, seed * 57 + i);
    group.members.push(m);
  }
  measure(group);
  const start = random.ball().normalize();
  const height = home.body ? home.body.radius + random.span(...social.height) : home.radius * 0.6;
  group.centre.copy(home.position).addScaledVector(start, height);
  // look along the ground, not into it
  group.ceiling.copy(home.body ? start : group.ceiling);
  const along = new Vector3().crossVectors(start, random.ball().normalize()).normalize();
  Object.assign(group.motion, { most: 3, grip: 2, level: 0.9 });
  for (let i = 0; i < 40; i++) steer(group, group.motion, along, group.ceiling, 0.1);
  group.motion.grip = group.motion.level = 0.6;
  group.order.copy(group.heading);
  group.goal.copy(group.centre).addScaledVector(group.forward, 200);
  begin(group, pickMood(group));
  settle(group);
  return group;
}

function createMember(group, body, index) {
  const { random } = group;
  const { own, breath } = group.social;
  return {
    group,
    body,
    index,
    slot: index, // which place of the shape is its own
    u: random(),
    v: random(),
    w: random(),
    start: random() * TAU,
    tempo: random.span(0.82, 1.2), // of everything it does
    care: random.span(0.75, 1.2), // how closely it keeps to its place
    motion: createMotion(),
    velocity: new Vector3(), // through the water around you when it follows, through space otherwise
    course: new Vector3(0, 0, 1), // where it believes the group is heading
    outline: null,
    dodge: new Vector3(), // out of the way of others, early and softly
    dodgeGoal: new Vector3(),
    push: new Vector3(), // the same when it is almost too late
    pushGoal: new Vector3(),
    home: new Vector3(), // its place in the shape
    place: new Vector3(), // where it wants to be right now, in the frame
    pace: new Vector3(), // how fast that place moves in the frame
    face: new Vector3(0, 0, 1),
    back: new Vector3(0, 1, 0),
    hold: 0,
    loops: false,
    outward: false,
    bite: 0,
    sign: '',
    halves: 0,
    turnedBy: 0,
    calf: null,
    young: null, // the outline of its calf
    former: null, // who minded the calf before, and until when that one lets it pass closely
    formerUntil: 0,
    lookFor: 0,
    sounding: 0,
    gesture: 0,
    close: 0, // 1 while it touches somebody and has to swim precisely
    // its own rhythm and ideas
    rhythm: random() * TAU,
    stroke: random() * TAU,
    effort: 0,
    whim: { t: 0, lasts: 0, ahead: 0, side: 0, up: 0, early: 1, halves: false, mate: null },
    whimAt: random.span(...own.every) * random(),
    keep: 0, // seconds until it may trade its place again
    breathAt: breath ? random.span(0, breath[1]) : Infinity,
  };
}
const calfNotes = { onBreath: null, onWhisper: null };
/** what happens when a wild calf breathes or whispers. Set by life.js */
export const onCalf = (notes) => Object.assign(calfNotes, notes);
function giveCalf(m, makeBody, seed) {
  const body = makeBody(m.group.species, { seed, age: 'calf' });
  m.calf = createCalf(m.body, body, { seed, onBreath: (a) => calfNotes.onBreath?.(a), onWhisper: (a) => calfNotes.onWhisper?.(a) });
}

function measure(group) {
  const first = group.members[0].body;
  group.L = first.length;
  group.girth = first.girth;
  group.depth = first.depth;
  // the side of a mother with a calf is taken
  for (const m of group.members) if (m.calf) group.girth = max(group.girth, m.body.girth + m.calf.animal.girth + 0.02 * m.body.length);
  fit(group);
}
/** how far fins reach, and how two neighbours lie so that they keep their free water while fins and tails pass above and below each other */
function fit(group) {
  // bulls have the longer fins
  const { rest } = createOutline((group.members.find((m) => m.body.bull) ?? group.members[0]).body);
  const { girth, gap, L } = group;
  const spare = 0.015 * L;
  group.fins = 0;
  for (let i = 0; i < rest.length; i += PART) group.fins = max(group.fins, rest[i + 3]);
  let best = Infinity;
  const usual = 2 * girth + gap;
  const least = min((group.fins + girth + spare) / 2, usual);
  for (let k = 0; k <= 20; k++) {
    const x = lerp(max(usual, min(1.5 * usual, group.fins + girth)), least, k / 20);
    let high = 0;
    for (let i = 0; i < rest.length; i += PART)
      for (let j = i ? i : PART; j < rest.length; j += PART) {
        const reach = rest[i + 3] + rest[j + 3] + spare;
        if (x > reach || abs(rest[i + 2] - rest[j + 2]) > rest[i + 5] + rest[j + 5]) continue;
        high = max(high, abs(rest[i + 1] - rest[j + 1]) + (rest[i + 4] + rest[j + 4]) * (1 - (x / reach) ** 4) ** 0.25 + spare);
      }
    let free = abs(hypot(x, high) - usual);
    // the next but one swims at the same height, a little ahead: no fin may meet a tail there
    if (high)
      for (let i = 0; i < rest.length; i += PART)
        for (let j = 0; j < rest.length; j += PART)
          if (2 * x < rest[i + 3] + rest[j + 3] && abs(rest[i + 2] - rest[j + 2] - 0.4 * L) < 0.9 * (rest[i + 5] + rest[j + 5]))
            free += 0.2 * L;
    if (free < best) [best, group.lane, group.lift] = [free, x, high];
  }
}

/** puts everybody where they belong at once, while nobody is watching */
export function settle(group) {
  group.order.copy(group.heading);
  group.rates.set(0, 0, 0);
  group.track.reset(group.centre, group.forward);
  group.members.forEach((m, i) => {
    m.slot = i;
    readShape(group, m, i, group.members.length, null);
    m.home.copy(raw);
    m.place.copy(raw);
    m.pace.set(0, 0, 0);
    m.velocity.copy(group.velocity);
    m.course.copy(group.forward);
    m.dodge.set(0, 0, 0);
    m.push.set(0, 0, 0);
    m.body.heading.copy(group.heading);
    m.motion.yaw = m.motion.lift = m.motion.twist = 0;
    m.outline = null;
    m.young = null;
  });
  carry(group);
  for (const m of group.members) m.calf?.reset();
}
/** the cheap way to move a group that is far away: everybody keeps the place */
export function carry(group) {
  group.order.copy(group.heading);
  for (const m of group.members) {
    m.body.position.copy(m.place).applyQuaternion(group.order).add(group.centre);
    m.body.heading.slerp(group.heading, 0.2);
    m.body.speed = group.speed;
    m.body.axes();
    m.calf?.carry();
  }
}

/* ---------------------------------------------------------------- moods */
const spellOf = (group, mood) => {
  const [a, b] = group.social.spell[mood] ?? [10, 16];
  return group.random.span(a, b);
};
function pickMood(group) {
  const { day } = group.social;
  if (group.underway) return 'travel';
  const { cold } = group.home;
  // now and then a lone humpback sings where it is warm
  if (group.species === 'humpback' && group.members.length === 1 && !cold && group.random() < 0.2 && group.mood !== 'sing') return 'sing';
  // and in the warm waters a nomad that feeds in the cold eats hardly anything
  const shareOf = (mood) => (mood === group.mood ? 0 : day[mood] * (mood === 'feed' && cold === false ? 0.3 : 1));
  let total = 0;
  for (const mood in day) total += shareOf(mood);
  let k = group.random() * total;
  for (const mood in day) {
    if (mood === group.mood) continue;
    k -= shareOf(mood);
    if (k <= 0) return mood;
  }
  return 'travel';
}

/** starts a mood. seconds: how long, or as long as this species usually does */
export function begin(group, mood, seconds) {
  const was = group.shape;
  const bound = isBound(group);
  group.mood = mood;
  group.since = 0;
  group.lasts = seconds ?? spellOf(group, mood);
  const shape =
    { flee: 'tight', wary: 'loose', leave: null, guard: 'rosette' }[mood] ?? group.social.shape[mood] ?? group.social.shape.travel;
  group.shape = Array.isArray(shape) ? group.random.pick(shape) : shape;
  if (mood === 'flee' && group.species === 'dolphin') group.shape = 'band';
  if (group.members.length === 1 && ['close', 'tight', 'rosette'].includes(group.shape)) group.shape = 'loose';
  group.gap = (group.social.gap[mood] ?? group.social.gap.travel) * group.L;
  fit(group);
  if (group.contact) group.contact.b.close = 0;
  group.contact = null;
  if (was !== group.shape) group.clock = group.shape === 'net' ? 0 : group.clock;
  if (group.shape === 'train') group.track.reset(group.centre, group.forward);
  for (const m of group.members) {
    m.hold = 0;
    m.loops = m.outward = false;
    m.bite = 0;
    m.sign = '';
    m.halves = 0;
  }
  if (bound !== isBound(group)) group.reframe = true;
  if (mood === 'sing') group.chatAt = min(group.chatAt, group.random.span(3, 8));
}

/** they turn to you: from now on their places are measured in your frame */
export function attend(group, mood, seconds) {
  begin(group, mood, seconds);
  if (mood === 'follow') group.friend = true;
}

/**
 * A sound on its way. at: when it arrives. The nearest news wins.
 * answers: whether it is this group that answers, without it they decide themselves. late: seconds later than usual
 */
export function hear(group, { from, species, kind, strength = 1, at, answers, late = 0 }) {
  if (group.heard && group.heard.at < at) {
    if (answers) group.heard.answers = true;
    return;
  }
  group.heard = { species, kind, strength, at, answers, late };
  group.from.copy(from);
}
/**
 * One call, one answer. Returns the group that gives it and the one that may join in later: those you are talking with already, then whoever is
 * closest. Friends that swim along with you let the others go first
 */
export function repliers(groups, from, species) {
  let first = null;
  let second = null;
  let least = Infinity;
  let next = Infinity;
  for (const group of groups) {
    const tells = feeling(group.species, species);
    if (!MANNERS[tells].answers || tells === 'guard') continue;
    let far = closest(group, from).body.position.distanceTo(from);
    if (group.mood === 'follow') far = 3 * far + 300;
    else if (group.exchanges) far *= 0.5;
    if (!MANNERS[tells].closer) far *= 1.5;
    if (far < least) {
      [second, next] = [first, least];
      [first, least] = [group, far];
    } else if (far < next) [second, next] = [group, far];
  }
  return [first, second];
}

function react(group, scene) {
  const { species, kind, answers, late } = group.heard;
  const { random, social } = group;
  group.heard = null;
  const tells = feeling(group.species, species);
  const manners = MANNERS[tells];
  group.alarm = 3; // everybody looks up
  for (const m of group.members) m.lookFor = 0;
  if (tells === 'flee') return begin(group, 'flee', random.span(9, 14));
  if (tells === 'guard') return begin(group, 'guard', random.span(18, 28));
  if (tells === 'wary' && group.far < 400) begin(group, 'wary', random.span(9, 14));
  // a long song is one message, not thirty
  if (kind === 'song') {
    if (group.mood === 'follow') group.until += 1.5;
    else if (!isBound(group)) group.lasts = max(group.lasts, group.since + 14);
    if (scene.time < group.deaf) return;
    group.deaf = scene.time + 6;
  }
  if (answers ?? random() < manners.answers) {
    // who answers: whoever is closest, now and then somebody else
    group.replier = random() < 0.75 ? closest(group, group.from) : random.pick(group.members);
    group.replyAt = scene.time + random.span(...social.answer) + late;
  }
  const reachable = group.far < 900 && scene.player && scene.carrier.speed < TOO_FAST;
  if (group.mood === 'follow') group.until = max(group.until, scene.time + 25);
  else if (tells === 'drive' && reachable) attend(group, 'drive', random.span(16, 24));
  else if (tells === 'hunt' && reachable) attend(group, 'hunt', random.span(14, 22));
  else if (manners.closer && reachable) attend(group, 'curious', random.span(12, 20) + (kind === 'song' ? 8 : 0));
}

function closest(group, p) {
  let best = group.members[0];
  let least = Infinity;
  for (const m of group.members) {
    const d = m.body.position.distanceToSquared(p);
    if (d < least) [best, least] = [m, d];
  }
  return best;
}

function reply(group, scene) {
  const m = group.replier ?? group.members[0];
  group.replyAt = Infinity;
  group.exchanges++;
  const gesture = GESTURE[group.species];
  if (gesture) {
    m.gesture = 1;
    if (gesture === 'roll') m.body.turnedGoal += TAU * (m.u > 0.5 ? 1 : -1);
    if (gesture === 'tilt') m.halves = 0.4 * (m.u > 0.5 ? 1 : -1);
  } else m.sounding = 1.3;
  scene.spoke(group);
  scene.events.answer(m, group);
  const manners = MANNERS[feeling(group.species, scene.player.species)];
  if (manners.joins && isBound(group) && group.mood !== 'follow' && (group.exchanges >= manners.joins || group.friend)) join(group, scene);
}

export function join(group, scene) {
  const manners = MANNERS[feeling(group.species, scene.player.species)];
  attend(group, 'follow', Infinity);
  group.until = scene.time + group.random.span(...group.social.together) * (manners.stays || 0.6);
  group.exchanges = 0;
  scene.events.join(group);
}
function sayGoodbye(group, scene) {
  const together = group.mood === 'follow';
  begin(group, 'leave', 30);
  group.restless = group.random.span(80, 150);
  chooseGoal(group, scene);
  if (!together) return;
  const m = group.members[0];
  m.sounding = 1.3;
  scene.spoke(group);
  scene.events.leave(m, group);
}

/* ---------------------------------------------------------------- where to */
const outward = new Vector3();
const side = new Vector3();
const athwart = new Vector3();
const spot = new Vector3();
/** the next place to swim to, near home or, when they want to see you, near you */
function chooseGoal(group, scene) {
  const { random, home, social } = group;
  const { player } = scene;
  const low = LOW_SHAPES.has(group.shape);
  if (group.restless <= 0 && player && !low && group.mood !== 'leave' && group.mood !== 'flee') {
    const { body } = home;
    const atHome = body && player.position.distanceTo(body.position) < body.radius * 2.6 + 400;
    // whoever is on its way to you finds you anywhere
    const planet = atHome ? body : group.eager ? scene.planet : null;
    if (planet) {
      // they come round to your side of the planet
      outward.copy(player.position).addScaledVector(player.forward, 160).addScaledVector(scene.carrier.velocity, 1.2).sub(planet.position);
      const own = clamp(outward.length() - planet.radius, 30, planet.radius);
      outward.normalize();
      side.copy(random.ball(side)).cross(outward).normalize();
      outward.addScaledVector(side, 110 / planet.radius).normalize();
      group.goal.copy(planet.position).addScaledVector(outward, planet.radius + own);
      return;
    }
    if (group.eager || (!body && player.position.distanceTo(home.position) < home.radius + 2500)) {
      random.ball(side).multiplyScalar(140);
      group.goal.copy(player.position).addScaledVector(player.forward, 160).addScaledVector(scene.carrier.velocity, 1.2).add(side);
      return;
    }
  }
  if (home.body) {
    const { body } = home;
    // no lower than you can swim there yourself, see FLIGHT.minAltitude
    const height = (low ? random.span(14, 26) + group.depth : random.span(...social.height)) + 0.003 * body.radius;
    outward.copy(group.centre).sub(body.position).normalize();
    side.copy(group.forward).addScaledVector(outward, -group.forward.dot(outward));
    if (side.lengthSq() < 1e-4) side.set(outward.y, -outward.x, 0.01);
    side.normalize();
    athwart.crossVectors(outward, side);
    // residents look around for what they like: the highest ground, or where land and sea meet
    const likes = group.own?.body === body ? social.likes : undefined;
    let most = -Infinity;
    for (let i = likes ? 7 : 1; i--;) {
      const bend = likes ? random.span(-2.2, 2.2) : random.span(-0.9, 0.9);
      const angle = min(0.8, random.span(160, 420) / (body.radius + height));
      spot
        .copy(outward)
        .multiplyScalar(cos(angle))
        .addScaledVector(side, sin(angle) * cos(bend))
        .addScaledVector(athwart, sin(angle) * sin(bend))
        .normalize();
      old.copy(body.position).addScaledVector(spot, body.radius + height);
      const ground = height - scene.world.altitude(old, body);
      const score = likes === 'peak' ? ground : ground > 0.5 ? -ground : -0.004 * body.radius;
      if (score <= most) continue;
      most = score;
      group.goal.copy(old).addScaledVector(spot, ground);
    }
  } else {
    random.ball(side).multiplyScalar(home.radius);
    side.y *= 0.5;
    group.goal.copy(home.position).add(side);
  }
}

const aim = new Vector3();
/** moves the frame of a group that swims by itself */
function guide(group, dt, scene) {
  const { world, player } = scene;
  aim.copy(group.goal).sub(group.centre);
  let left = aim.length();
  if (left < max(30, group.L * 2.5) || (left < 140 && aim.dot(group.forward) < 0)) {
    if (group.restless <= 0 && group.far < 500) group.restless = group.random.span(60, 120);
    chooseGoal(group, scene);
    aim.copy(group.goal).sub(group.centre);
    left = aim.length();
  }
  aim.divideScalar(max(left, 1e-3));
  const away = group.far;
  const { mood } = group;
  let pace = group.cruise * (PACE[group.shape] ?? 1);
  if (mood === 'rest' && !REST.has(group.shape)) pace *= 0.4;
  if (mood === 'flee') pace = group.dash;
  else if (mood === 'wary') pace = group.cruise * 1.8;
  else if (mood === 'leave') pace = lerp(group.cruise * 1.4, group.dash * 0.8, smoothstep(0, 5, group.since));
  else if (left > 700 && !REST.has(group.shape)) pace = max(pace, group.cruise * 1.3);
  // they want to see you: quick until they are close
  if (group.eager) {
    const yours = scene.carrier.speed;
    const tells = feeling(group.species, player.species);
    if (group.restless > 0 || (away > 2600 && group.since > 20)) group.eager = false;
    else if (away < 600 && yours < TOO_FAST) {
      // close enough: from here on they keep up with you, some at your side, some at a distance
      group.eager = false;
      group.restless = group.random.span(60, 120);
      if (tells === 'flee' || tells === 'guard') return begin(group, 'wary', 12);
      return attend(group, tells === 'drive' || tells === 'hunt' ? tells : 'curious', group.random.span(13, 22));
    } else pace = max(pace, clamp(yours * 1.25 + (away - 300) * 0.25, group.cruise * 1.5, 2 * TOO_FAST));
    if ((group.retarget = (group.retarget ?? 0) - dt) < 0) {
      group.retarget = 1;
      chooseGoal(group, scene);
    }
  }
  // out of sight they travel between the worlds much faster, and slow down before they arrive
  if (away > 1500 && left > 400) {
    const faster = max(pace, group.cruise) * (1 + 30 * smoothstep(1500, 9000, away)) + smoothstep(1500, 6000, away) * min(700, left * 0.25);
    pace = min(faster, max(pace, group.cruise) + left * 0.35);
  }
  if (mood === 'flee' || mood === 'wary') {
    const you = player && MANNERS[feeling(group.species, player.species)].closer === false;
    aim.copy(group.centre).sub(you ? player.position : group.from);
    aim.normalize();
  }

  // keep off the ground, and have the belly toward it
  const planet = group.body;
  if (planet) {
    outward.copy(group.centre).sub(planet.position);
    const far = outward.length();
    outward.divideScalar(far);
    const close = 1 - smoothstep(planet.radius * 1.4, planet.radius * 2.2, far);
    group.ceiling.set(0, 1, 0).lerp(outward, close).normalize();
    if (far < planet.radius * 2) {
      const above = world.altitude(group.centre, planet);
      const floorAt = LOW_SHAPES.has(group.shape) ? 10 + group.depth : 24 + group.L;
      const lift = 1 - smoothstep(floorAt * 0.7, floorAt * 2, above);
      if (lift > 0) {
        const down = aim.dot(outward);
        if (down < 0.4 * lift) aim.addScaledVector(outward, 0.4 * lift - down + lift * 0.5).normalize();
      }
      // around a planet, not through it
      const through = aim.dot(outward);
      if (left > planet.radius * 0.5 && through < -0.2 && above < planet.radius * 0.6) aim.addScaledVector(outward, -through).normalize();
      if (above < floorAt * 0.6) group.centre.addScaledVector(outward, (floorAt * 0.6 - above) * share(1.5, dt));
    }
  } else group.ceiling.set(0, 1, 0);
  if (group.shape === 'upright' || group.shape === 'rosette' || group.shape === 'singer') {
    // the frame stays level, whatever they do in it
    aim.addScaledVector(group.ceiling, -aim.dot(group.ceiling));
    if (aim.lengthSq() < 0.01) aim.copy(group.forward);
    aim.normalize();
  }
  group.motion.most = clamp(
    (0.34 * group.spec.swim.turn * max(1, pace / group.cruise)) / sqrt(max(1, group.members.length / 4)),
    0.08,
    mood === 'flee' ? 1.2 : 0.5,
  );
  steer(group, group.motion, aim, group.ceiling, dt);
  group.speed = damp(group.speed, pace, mood === 'flee' || group.eager ? 1.8 : away > 2500 ? 3 : 0.5, dt);
  group.velocity.copy(group.forward).multiplyScalar(group.speed);
  group.centre.addScaledVector(group.velocity, dt);
  if (group.near) turnOrder(group, dt);
}

const toGo = new Quaternion();
/**
 * A turn runs through the group: every animal turns where it is, some sooner, some later, and only then the places follow.
 * Whoever swims far out never has to swing round faster than it can swim.
 */
function turnOrder(group, dt) {
  toGo.copy(group.order).invert().multiply(group.heading);
  if (toGo.w < 0) toGo.set(-toGo.x, -toGo.y, -toGo.z, -toGo.w);
  const angle = 2 * acos(min(1, toGo.w));
  const most = (0.4 * max(group.speed, group.cruise * 0.35)) / max(group.wide, group.L);
  const rate = min(angle * 0.9, most);
  if (angle > 1e-4) {
    group.order.rotateTowards(group.heading, rate * dt);
    group.rates.set(toGo.x, toGo.y, toGo.z).multiplyScalar(rate / max(1e-5, sin(angle / 2)));
  } else group.rates.set(0, 0, 0);
  if (group.shape === 'train') group.track.move(group.centre, group.forward);
}

/* ---------------------------------------------------------------- each animal */
const raw = new Vector3();
const old = new Vector3();
const want = new Vector3();
const target = new Vector3();
const total = new Vector3();
const nose = new Vector3();
const above = new Vector3();
const inverse = new Quaternion();

function readShape(group, m, i, n, scene) {
  const t = group.clock;
  m.hold = 0;
  m.loops = m.outward = false;
  m.bite = 0;
  m.sign = '';
  if (isBound(group) && scene?.player) {
    const p = scene.company;
    const kin = scene.player.species === group.species;
    const manners = MANNERS[feeling(group.species, scene.player.species)];
    const far = group.social.near * manners.distance * group.L;
    if (group.mood === 'follow') COMPANY[group.species](m, i, n, t, group, p, raw, kin);
    else if (group.mood === 'curious') orbit(m, i, n, t, group, p, raw, far);
    else if (group.mood === 'drive') {
      // between you and everybody else, flukes and fins toward you
      const a = (i - (n - 1) / 2) * 0.5 + 0.2 * sin(t * 0.3 + m.u * 6);
      raw.set(sin(a) * (p.room + far), 0.1 * group.L * sin(t * 0.4 + m.v * 6), cos(a) * (p.length * 0.6 + group.L * 0.6 + far));
      m.face.set(-sin(a), 0, -cos(a));
      m.back.set(0, 1, 0);
      m.hold = 0.85;
    } else {
      // hunters come from behind and below, side by side and without a sound
      raw.set(
        sideOf(i) * rankOf(i) * (2 * group.fins + 0.3 * group.L),
        -0.5 * group.L - p.depth,
        -(p.length * 0.5 + group.L * 0.6 + far * (0.7 + 0.3 * sin(t * 0.2))),
      );
    }
    return;
  }
  SHAPES[group.shape](m, i, n, t, group, raw);
}

/* ---------------------------------------------------------------- what everybody does for itself
   ahead, side, up: how far such an idea takes it from its place, in body lengths, lasts: seconds, halves: how far it rolls over.
   early: below 1 it leaves quickly and comes back slowly, above 1 the other way round */
const WHIMS = {
  sprint: { ahead: [1.2, 2.2], side: [0, 0.4], up: [-0.2, 0.2], lasts: [5, 8], early: 0.6 },
  lag: { ahead: [-2.2, -1.2], side: [0, 0.3], up: [-0.2, 0.2], lasts: [9, 15], early: 1.5 },
  aside: { ahead: [-0.4, 0.4], side: [0.8, 1.5], up: [-0.2, 0.3], lasts: [8, 13], early: 1 },
  leap: { ahead: [0.6, 1.2], side: [0, 0.2], up: [0.9, 1.4], lasts: [2.6, 3.4], early: 0.8 },
  soar: { ahead: [0, 0.6], side: [0.2, 0.7], up: [0.8, 1.6], lasts: [7, 11], early: 1, halves: 0.2 },
  tilt: { ahead: [-0.3, 0.3], side: [0, 0.3], up: [0, 0], lasts: [7, 14], early: 1, halves: 0.32 },
  roll: { ahead: [0, 0.3], side: [0, 0], up: [0, 0.2], lasts: [4, 5], early: 1, over: true },
  swap: {},
};
const freedom = (group) => (isBound(group) ? (group.mood === 'follow' ? 0.6 : 0.3) : (FREE[group.shape] ?? 1));
/** a slow way there and back that never repeats itself */
const wave = (t, a, b) => 0.65 * sin(t + a * 40) + 0.35 * sin(t * 2.3 + b * 40);

/** Nobody keeps its place to the inch: it drifts ahead and back, to the side, up and down, and now and then it has an idea of its own */
function stray(m, dt, scene) {
  const { group, whim } = m;
  const { own } = group.social;
  const free = freedom(group) * group.L;
  const t = (group.clock * TAU * m.tempo) / own.slow;
  const ahead = own.stray[0];
  const side = own.stray[1];
  const up = own.stray[2];
  // where they swim close there is less room to the side
  const narrow = min(1, (0.12 * group.L + 0.35 * group.gap) / (side * group.L));
  raw.x += wave(t * 0.83, m.v, m.w) * side * narrow * free;
  raw.y += wave(t * 0.71, m.w, m.u) * up * narrow * free;
  raw.z += wave(t, m.u, m.v) * ahead * free;

  m.keep = max(0, m.keep - dt);
  if (whim.lasts > 0) {
    whim.t += dt;
    const e = sin(PI * clamp(whim.t / whim.lasts) ** whim.early) ** 2 * group.L;
    raw.x += whim.side * e;
    raw.y += whim.up * e;
    raw.z += whim.ahead * e;
    if (whim.mate && whim.t > 0.36 * whim.lasts) {
      // one is ahead of the other by now: across
      const { mate } = whim;
      whim.mate = null;
      if (mate.group === group) [m.slot, mate.slot] = [mate.slot, m.slot];
    }
    if (whim.t >= whim.lasts) {
      whim.lasts = 0;
      if (whim.halves) m.halves = 0;
    }
  } else if (free > 0.35 * group.L && !group.contact && group.near && (isBound(group) || !MOVING.has(group.shape))) {
    const busy = group.mood === 'rest' ? 0.45 : group.mood === 'play' ? 2 : 1;
    if ((m.whimAt -= dt * busy) < 0) {
      m.whimAt = group.random.span(...own.every);
      haveIdea(m, scene);
    }
  }
}
function haveIdea(m, scene) {
  const { group } = m;
  const { random, social, members } = group;
  const kind = random.pick(social.own.whims);
  // a mother stays calm, for her young swims close beside her
  if (m.calf && kind !== 'lag') return;
  if (kind === 'swap') return swapWith(m);
  const { ahead, side, up, lasts, early, halves, over } = WHIMS[kind];
  if (halves || over) {
    // whoever rolls over needs room for its fins
    for (const o of members) if (o !== m && o.outline && m.outline && clearance(m.outline, o.outline, 0, 1.4 * group.fins).lack > 0) return;
    if (over) m.body.turnedGoal += TAU * (random() < 0.5 ? 1 : -1);
    else m.halves = halves * (random() < 0.5 ? 1 : -1);
  }
  const hold = group.mood === 'rest' ? 0.4 : 1;
  const long = random.span(...lasts);
  for (let i = 0; i < 4; i++) {
    // first outward, then to the other side. Not where somebody else is
    const out = m.home.x > 0 === i < 2 ? 1 : -1;
    setOut(m, long, hold * random.span(...ahead), hold * out * random.span(...side), hold * random.span(...up), early);
    if (isFree(m, scene)) {
      m.whim.halves = !!halves;
      return;
    }
  }
  m.whim.lasts = 0;
  if (halves) m.halves = 0;
}
/** true if nobody has its place where the idea of this one leads */
function isFree(m, scene) {
  const { group, whim } = m;
  const { L } = group;
  want.set(whim.side * L, whim.up * L, whim.ahead * L);
  const long = want.length();
  if (isBound(group)) {
    // nor through you
    const p = scene.company;
    for (let t = 0.3; t < 1.05; t += 0.35) {
      old.copy(m.home).addScaledVector(want, t);
      if (abs(old.x) < p.fins + group.fins && abs(old.y) < p.top + 0.5 * L && abs(old.z) < 0.6 * (p.length + L)) return false;
    }
  }
  for (const o of group.members) {
    if (o === m) continue;
    // where the way comes closest to the other one. Along their bodies two have to be farther apart
    old.copy(o.home).sub(m.home);
    const t = clamp(old.dot(want) / max(long * long, 1e-6));
    old.addScaledVector(want, -t);
    if (t > 0 && hypot(old.x, old.y) < 2 * group.girth + 0.3 * L && abs(old.z) < 1.2 * L) return false;
  }
  return true;
}
const setOut = (m, lasts, ahead, side, up, early = 1) =>
  Object.assign(m.whim, { t: 0, lasts, ahead, side, up, early, halves: false, mate: null });
/** two neighbours change places: one goes ahead and above, the other behind and below */
function swapWith(m) {
  const { group } = m;
  // where they lie flank to flank nobody gets past
  if (group.gap < 0.3 * group.L && !isBound(group)) return;
  let best = null;
  let least = 2.5 * (2 * group.girth + group.gap);
  for (const o of group.members) {
    if (o === m || o.keep || o.whim.lasts || (LED.has(group.shape) && (!o.slot || !m.slot))) continue;
    const d = o.home.distanceTo(m.home);
    if (d < least) [best, least] = [o, d];
  }
  if (!best) return;
  m.keep = best.keep = 14;
  const lasts = group.random.span(8, 11);
  setOut(m, lasts, 0.8, 0, 0.3);
  setOut(best, lasts, -0.6, 0, -0.3);
  m.whim.mate = best;
}
/** Whoever is closer to the place of somebody else takes it. So nobody has to swim right through the group after a turn or when a new shape begins */
function trade(group) {
  const { members } = group;
  const n = members.length;
  // where the places swim by themselves they are only given out once
  if (n < 2 || (MOVING.has(group.shape) && !isBound(group) && group.since > 5)) return;
  for (let k = min(5, n - 1); k--;) {
    group.pair = (group.pair + 1) % (n * n);
    const a = members[floor(group.pair / n)];
    const b = members[group.pair % n];
    if (a.index >= b.index || a.keep > 0 || b.keep > 0 || (LED.has(group.shape) && (!a.slot || !b.slot))) continue;
    const now = a.place.distanceToSquared(a.home) + b.place.distanceToSquared(b.home);
    const then = a.place.distanceToSquared(b.home) + b.place.distanceToSquared(a.home);
    if (then < now * 0.8 - (0.4 * group.L) ** 2) {
      [a.slot, b.slot] = [b.slot, a.slot];
      old.copy(a.home);
      a.home.copy(b.home);
      b.home.copy(old);
    }
  }
}
/** Its own rhythm. Two neighbours fall into step for a while, then each goes on at its own pace */
function keepTime(group, dt) {
  const { members } = group;
  const { pairs } = group.social.own;
  for (const m of members) {
    m.rhythm += dt * 1.5 * m.tempo;
    m.stroke += dt * 0.5 * m.tempo;
  }
  if (!pairs) return;
  for (let i = 1; i < members.length; i += 2) {
    const a = members[i - 1];
    const b = members[i];
    if (!together(a)) continue;
    const pull = sin(a.rhythm - b.rhythm) * 1.2 * dt;
    a.rhythm -= pull;
    b.rhythm += pull;
  }
}
/** true while this one and its partner do things at the same moment */
const together = (m) => 0.5 + 0.5 * sin(m.group.clock * 0.11 + floor(m.index / 2) * 2.7) < m.group.social.own.pairs;

/** a frame that turns: how fast a place in it moves, in its own axes */
function swing(place, rates, out) {
  out.x += rates.y * place.z - rates.z * place.y;
  out.y += rates.z * place.x - rates.x * place.z;
  out.z += rates.x * place.y - rates.y * place.x;
}

/** the way to a place on your other side leads round you, not through you */
function passAround(place, you, body) {
  const z = clamp(place.z, (TAIL + 0.03) * you.length, (NOSE - 0.02) * you.length);
  let x = place.x;
  let y = place.y;
  let ahead = place.z - z;
  const d = hypot(x, y, ahead);
  if (d < 1e-3) return place.set(0, you.depth + body.depth, place.z);
  x /= d;
  y /= d;
  ahead /= d;
  const need =
    hypot(x * you.girth, y * you.depth) * taper(z / you.length) +
    hypot(x * body.girth, y * body.depth, ahead * 0.55 * body.length) +
    0.05 * body.length;
  if (d < need) place.set(x * need, y * need, z + ahead * need);
}

function swimMember(m, n, dt, scene, frame) {
  const { group, body } = m;
  const L = body.length;
  const bound = isBound(group);
  readShape(group, m, m.slot, n, scene);
  m.home.copy(raw);
  stray(m, dt, scene);
  if (group.contact) touch(group, m, scene);

  // its place glides through the frame, never faster than the animal can swim, and in quiet moods without any hurry
  const moving = !bound && MOVING.has(group.shape);
  const calm = !bound && !moving && !HASTY.has(group.mood);
  const quick = calm
    ? 0.35 * group.speed + (m.whim.lasts ? 0.5 : 0.22) * group.L
    : bound
      ? group.dash
      : moving
        ? max(group.cruise * 1.6, group.L * 1.4)
        : 0.3 * group.speed + group.L;
  const rate = m.loops || moving ? 2.5 : 0.8 + 3 * m.close;
  old.copy(m.place);
  want.copy(raw).sub(m.place);
  const wide = want.length();
  // far away nobody sees how fast they catch up
  const step = min(wide * rate, quick + 0.4 * m.close * L + (bound ? max(0, wide - 70) * 0.7 : 0));
  if (wide > 1e-4) m.place.addScaledVector(want, (step * dt) / wide);
  // whoever gives way takes its place along
  const evades = m.dodge.length();
  if (evades > 0) m.place.addScaledVector(want.copy(m.dodge).applyQuaternion(inverse.copy(frame.heading).invert()), 0.8 * dt);
  if (bound) passAround(m.place, scene.company, body);
  m.pace.copy(m.place).sub(old).divideScalar(dt);

  // the water moves with you when it follows you
  const carried = group.carried;
  if (carried > 0) body.position.addScaledVector(scene.carrier.shift, carried);
  const flow = carried * min(scene.carrier.speed, 34);

  target.copy(m.place).applyQuaternion(frame.heading).add(frame.centre);
  want.copy(m.pace);
  swing(m.place, frame.rates, want);
  want.applyQuaternion(frame.heading);
  if (bound) want.clampLength(0, group.dash * 1.2);
  else {
    // it notices a turn a moment after the others, and later still the farther behind it swims
    const { late } = group.social.own;
    const behindOthers = clamp(0.5 - m.place.z / (2 * group.wide));
    m.course.lerp(group.forward, share(1 / (late * (0.25 + 0.7 * m.v + behindOthers) * (group.mood === 'flee' ? 0.4 : 1)), dt)).normalize();
    want.addScaledVector(m.course, group.speed);
  }
  // whoever touches somebody goes along with every move of the other
  if (m.close > 0 && group.contact?.a) want.lerp(group.contact.a.velocity, m.close);
  // whoever is behind its place swims faster, whoever is ahead waits
  total.copy(target).sub(body.position);
  const off = total.length();
  const hurry = min(off * (1.1 * m.care + 2 * m.close), lerp(group.cruise * 0.9, group.dash * 1.1, smoothstep(0.6 * L, 7 * L, off)));
  if (off > 1e-4) want.addScaledVector(total, hurry / off);
  want.add(m.dodge);
  m.velocity.lerp(want, share(2.4 + 5 * min(1, evades / (0.4 * L)) + 3 * m.close, dt));

  // which way the nose points: along its way through the water, or as the shape asks when it hardly moves
  total.copy(m.velocity);
  if (flow > 0) total.addScaledVector(scene.carrier.forward, flow);
  const through = total.length();
  // first it swims to its place, then it takes up the pose
  const hold = m.hold * (1 - smoothstep(0.35 * L, 1.1 * L, off));
  const goes = smoothstep(0.12 * L, 0.55 * L, through) * (1 - hold);
  if (hold > 0) nose.copy(m.face).applyQuaternion(frame.heading).normalize();
  else {
    // nobody lies exactly parallel to its neighbour
    const t = group.clock * 0.21 * m.tempo;
    nose.set(0.2 * wave(t, m.w, m.v), 0.08 * wave(t * 1.3, m.v, m.u), 1).applyQuaternion(bound ? frame.heading : group.heading);
    nose.normalize();
  }
  if (goes > 0) {
    nose.multiplyScalar(1 - goes).addScaledVector(total, goes / max(through, 1e-3));
    // and nobody swims along a ruler: the nose wanders a little to either side
    const t = (group.clock * m.tempo * 9) / group.social.own.slow;
    const wander = goes * (1 - m.close) * (group.mood === 'flee' ? 0.4 : 1);
    nose.addScaledVector(body.right, 0.085 * wander * wave(t, m.v, m.w)).addScaledVector(body.up, 0.045 * wander * wave(t * 0.8, m.w, m.u));
  }
  if (nose.lengthSq() < 1e-3) nose.copy(body.forward);
  nose.normalize();
  if (hold > 0 || m.loops || m.outward) above.copy(m.back).applyQuaternion(frame.heading).normalize();
  else above.copy(bound ? frame.up : group.ceiling);
  m.motion.grip = m.loops ? 3 : group.mood === 'flee' ? 2 : 1.3;
  m.motion.most = group.spec.swim.turn * (m.loops ? 1.6 : 1.1);
  steer(body, m.motion, nose, above, dt);

  // it swims along its nose, with a little slip to the side
  const f = body.forward;
  const along = total.dot(f);
  let sx = total.x - f.x * along;
  let sy = total.y - f.y * along;
  let sz = total.z - f.z * along;
  const slip = (0.16 + 0.1 * smoothstep(0, 1, through / group.cruise)) * L + flow * 0.12 + 0.7 * evades + 0.3 * m.close * L;
  const s = hypot(sx, sy, sz);
  const k = s > slip ? slip / s : 1;
  const go = max(along, -0.12 * L);
  sx = f.x * go + sx * k;
  sy = f.y * go + sy * k;
  sz = f.z * go + sz * k;
  if (flow > 0) {
    const c = scene.carrier.forward;
    sx -= c.x * flow;
    sy -= c.y * flow;
    sz -= c.z * flow;
  }
  body.position.x += (sx + m.push.x) * dt;
  body.position.y += (sy + m.push.y) * dt;
  body.position.z += (sz + m.push.z) * dt;
  // whoever gets faster beats its tail, whoever falls back glides
  m.effort = damp(m.effort, clamp((max(0, go) - body.speed) / (0.25 * L), -0.5, 1), 2, dt);
  body.speed = damp(body.speed, max(0, go), 3, dt);

  if (group.body && group.far < 3000) keepAbove(m, group.body, scene.world, dt);
  pose(m, dt, through);
}

/** fins, mouth, throat and the roll about its own axis */
function pose(m, dt, through) {
  const { group, body } = m;
  if (abs(m.halves - m.turnedBy) > 0.01) {
    body.turnedGoal += (m.halves - m.turnedBy) * PI;
    m.turnedBy = m.halves;
  }
  const { motion } = m;
  body.lean = damp(body.lean, clamp(-motion.yaw * 0.55, -0.85, 0.85), 2.6, dt);
  body.gape = damp(body.gape, m.bite, 6, dt);
  body.pouch = m.bite > 0.9 ? damp(body.pouch, 1, 1.6, dt) : max(0, body.pouch - dt * 0.17);
  m.sounding = max(0, m.sounding - dt);
  body.voice = min(1, m.sounding * 2);
  if (m.gesture > 0) {
    m.gesture -= dt * 0.3;
    if (m.gesture <= 0) m.halves = 0;
  }
  // everybody beats its tail at a pace of its own, a while a little quicker, a while a little slower
  const quicker = 0.1 * (0.5 + 0.5 * sin(m.stroke)) * (0.4 + m.u);
  const fast = clamp(smoothstep(group.cruise * 1.2, group.dash, through) + quicker);
  body.swim(dt, { yaw: motion.yaw, lift: motion.lift, fast, effort: clamp(m.effort + 0.12 * sin(m.stroke * 0.7 + m.v * 6), -0.6, 1) });
  body.place();
}

const radial = new Vector3();
/** close to the ground nobody sinks any further, and whoever is too low already rises softly */
function keepAbove(m, planet, world, dt) {
  const { body } = m;
  const high = world.altitude(body.position, planet);
  const least = body.depth * 1.2 + 3;
  if (high > least * 3) return;
  radial.copy(body.position).sub(planet.position).normalize();
  const sinks = m.velocity.dot(radial);
  if (sinks < 0) m.velocity.addScaledVector(radial, -sinks * (1 - smoothstep(least * 1.2, least * 3, high)));
  if (high < least * 1.5) body.position.addScaledVector(radial, (least * 1.5 - high) * share(high < 0 ? 12 : 1.5, dt));
}

/* ---------------------------------------------------------------- room for everybody
   Bodies, fins, flukes and wings have their free water. Two that would come too close within the next seconds swerve early and softly,
   each its share. Whoever is too close already is moved apart, a little more firmly but never with a jump */
const LOOK = 2.4; // seconds they look ahead, and strangers farther than those who know each other
const LOOK_FAR = 3.6;
/** the outline of a body, up to date and with its speed. A new body has none yet */
function outlined(holder, key, body, dt) {
  let o = holder[key];
  if (o?.body !== body) {
    o = holder[key] = createOutline(body);
    return trace(o);
  }
  const { x, y, z } = body.position;
  const most = 60 * o.L * dt + 200 * dt;
  // a jump is no swimming
  const jump = abs(x - o.x) + abs(y - o.y) + abs(z - o.z) > most + 6000 * dt;
  const v = jump ? 0 : 1 / dt;
  return trace(o, (x - o.x) * v, (y - o.y) * v, (z - o.z) * v);
}
const CALM = 0.22; // seconds until two that are not in each other's way look at each other again
/**
 * a and b: outlines. soft, firm: the free water they want, see clearance(). give: how much of the way falls to a, the rest to b.
 * forA, forB: whoever has to give way, or null. Returns the seconds until they have to look again
 */
function swerve(a, b, soft, firm, give, forA, forB, look = LOOK) {
  const c = lookAhead(a, b, soft, firm, look);
  if (c.when === Infinity) return CALM;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const vx = b.vx - a.vx;
  const vy = b.vy - a.vy;
  const vz = b.vz - a.vz;
  // either they stop coming closer, or they pass each other. Whatever is less trouble
  const closing = max(0, -(vx * c.x + vy * c.y + vz * c.z));
  let speed = 1.3 * closing * (1 - c.when / look) ** 1.5;
  if (closing > 0.1 * min(a.L, b.L)) {
    const along = (dx * vx + dy * vy + dz * vz) / (vx * vx + vy * vy + vz * vz);
    let ex = dx - along * vx;
    let ey = dy - along * vy;
    let ez = dz - along * vz;
    const miss = sqrt(ex * ex + ey * ey + ez * ez);
    if (miss < 0.03 * min(a.L, b.L)) {
      // straight at each other: one above, one below
      ex = b.ux;
      ey = b.uy;
      ez = b.uz;
    } else {
      ex /= miss;
      ey /= miss;
      ez /= miss;
    }
    const detour = (1.4 * max(0, span(a, ex, ey, ez) + span(b, ex, ey, ez) + firm - miss)) / max(0.35, c.when);
    if (detour < closing) {
      c.x = ex;
      c.y = ey;
      c.z = ez;
      speed = detour;
    }
  }
  yieldTo(c, speed + c.lack / 0.6, give, forA, forB, 'dodgeGoal');
  if (c.late > 0) yieldTo(c, c.late * 6, give, forA, forB, 'pushGoal');
  return 0;
}
/** how far an outline reaches in one direction */
function span(o, x, y, z) {
  const r = abs(x * o.rx + y * o.ry + z * o.rz);
  const u = abs(x * o.ux + y * o.uy + z * o.uz);
  const f = abs(x * o.fx + y * o.fy + z * o.fz);
  const { size } = o;
  let most = 0;
  for (let i = 0; i < size.length; i += PART)
    most = max(
      most,
      abs(size[i + 1]) * u + abs(size[i + 2]) * f + sqrt((size[i + 3] * r) ** 2 + (size[i + 4] * u) ** 2 + (size[i + 5] * f) ** 2),
    );
  return most;
}
function yieldTo(c, speed, give, forA, forB, key) {
  if (forA) {
    const v = -speed * (forB ? give : 1);
    const g = forA[key];
    g.x += c.x * v;
    g.y += c.y * v;
    g.z += c.z * v;
  }
  if (forB) {
    const v = speed * (forA ? 1 - give : 1);
    const g = forB[key];
    g.x += c.x * v;
    g.y += c.y * v;
    g.z += c.z * v;
  }
}
const isPair = (c, a, b) => (c.a === a && c.b === b) || (c.a === b && c.b === a);
const middle = new Vector3();
function makeRoom(group, dt, scene) {
  const { members, L, contact } = group;
  const { you, young } = scene.outlines;
  const soft = max(0.06 * L, min(group.gap * 0.45, 0.6 * L));
  const firm = 0.015 * L;
  middle.set(0, 0, 0);
  for (const m of members) {
    outlined(m, 'outline', m.body, dt);
    if (m.calf) outlined(m, 'young', m.calf.animal, dt);
    middle.addScaledVector(m.body.position, 1 / members.length);
  }
  let wide = 0;
  for (const m of members) wide = max(wide, m.body.position.distanceTo(middle));
  group.middle.copy(middle);
  group.wide = max(L, wide);
  const n = members.length;
  if (group.rests.length < n * n) group.rests = new Float32Array(n * n);
  const { rests } = group;
  const { time } = scene;
  // you are quick, so nobody takes the eyes off you for long
  const close = you && group.far < 900;
  const watch = close && time >= group.watchAt;
  let calm = CALM * 0.4;
  for (let i = 0; i < n; i++) {
    const a = members[i];
    for (let j = i + 1; j < n; j++) {
      const at = i * n + j;
      if (time < rests[at]) continue;
      const b = members[j];
      // whoever touches looks after its fins itself, see touch()
      rests[at] =
        time +
        (contact && isPair(contact, a, b)
          ? swerve(a.outline, b.outline, 0.01 * L, -L, 0.5, a, b)
          : swerve(a.outline, b.outline, soft, firm, 0.5, a, b));
    }
    if (watch) {
      const touching = contact && contact.b === a && !contact.a;
      calm = min(calm, swerve(you, a.outline, touching ? 0.01 * L : max(0.15 * L, 0.08 * you.L), touching ? -L : firm, 0, null, a));
      if (young) calm = min(calm, swerve(young, a.outline, 0.08 * L, firm, 0, null, a));
    }
    // everybody makes room for the young, and they for each other
    if (!a.young || !a.calf) continue;
    for (const b of members) {
      if (b === a) continue;
      // whoever plays has to look out as well
      const known = b === a.former && group.clock < a.formerUntil;
      swerve(a.young, b.outline, (known ? 0.01 : 0.12) * L, firm, a.calf.mode === 'beside' ? 0.25 : 0.55, a.calf, b);
      if (b.index > a.index && b.calf && b.young) swerve(a.young, b.young, 0.1 * a.young.L, 0.05 * a.young.L, 0.5, a.calf, b.calf);
    }
    if (close) swerve(you, a.young, 0.1 * L, firm, 0, null, a.calf);
    if (close && young) swerve(young, a.young, 0.1 * a.young.L, 0.05 * a.young.L, 0, null, a.calf);
  }
  if (watch) group.watchAt = time + calm;
  for (const other of scene.near) if (other !== group && other.stamp === scene.stamp) meetGroup(group, other, firm, time);
  group.stamp = scene.stamp;
  // small steps toward it, so that nobody ever jerks
  for (const m of members) {
    m.dodge.lerp(m.dodgeGoal.clampLength(0, 0.6 * group.dash), share(5, dt));
    m.push.lerp(m.pushGoal.clampLength(0, 1.2 * L), share(9, dt));
    m.dodgeGoal.set(0, 0, 0);
    m.pushGoal.set(0, 0, 0);
  }
}
/** two groups that pass through each other: the smaller an animal, the more it gives way */
function meetGroup(group, other, firm, time) {
  // they have looked a moment ago and nobody was in the way
  if (time < group.passAt.get(other)) return;
  const d = group.middle.distanceTo(other.middle);
  if (d > group.wide + other.wide + 2 * (group.L + other.L) + LOOK_FAR * (group.speed + other.speed + 0.3 * (group.dash + other.dash)))
    return;
  let calm = CALM;
  const small = min(group.L, other.L);
  const give = other.L / (group.L + other.L);
  for (const a of group.members)
    for (const b of other.members) {
      if (!a.outline || !b.outline) continue;
      calm = min(calm, swerve(a.outline, b.outline, 0.3 * small, min(firm, 0.05 * small), give, a, b, LOOK_FAR));
      if (a.calf && a.young) calm = min(calm, swerve(a.young, b.outline, 0.2 * small, 0.05 * small, 0.2, a.calf, b, LOOK_FAR));
      if (b.calf && b.young) calm = min(calm, swerve(a.outline, b.young, 0.2 * small, 0.05 * small, 0.8, a, b.calf, LOOK_FAR));
      if (a.calf && b.calf && a.young && b.young) swerve(a.young, b.young, 0.1 * small, 0.03 * small, 0.5, a.calf, b.calf);
    }
  group.passAt.set(other, time + calm);
}

/** calves of sperm whales swim with one female, then with another */
function changeMinder(group) {
  const { members, random } = group;
  const from = members.find((m) => m.calf);
  const free = members.filter((m) => !m.calf);
  if (!from || !free.length || from.calf.mode !== 'beside') return;
  const to = random.pick(free);
  if (to.body.position.distanceTo(from.body.position) > 3 * group.L) return;
  to.calf = from.calf;
  from.calf = null;
  to.calf.adopt(to.body);
  to.former = from; // still skin to skin with it
  to.formerUntil = group.clock + 8;
}

/** now and then two of them close the gap: a fin on a flank, or a belly along a back */
function planTouch(group, scene) {
  const { random, social, members, mood } = group;
  group.touchAt = random.span(7, 15);
  if (social.calf?.minded && random() < 0.3) return changeMinder(group);
  // humpbacks roll over and show their bellies to dolphins
  if (group.species === 'humpback' && isBound(group) && scene.player?.species === 'dolphin') {
    const m = random.pick(members);
    m.halves = m.halves ? 0 : random() < 0.5 ? 1 : -1;
    return;
  }
  const withYou = mood === 'follow' && scene.player && scene.player.species === group.species;
  if (
    !(mood === 'social' || mood === 'rest' || mood === 'play' || withYou) ||
    !(withYou || ['close', 'abreast', 'logs', 'tight', 'loose'].includes(group.shape))
  )
    return;
  // nobody touches in a turn, that needs calm water
  if (random() > social.touch || abs(group.motion.yaw) > 0.06) return;
  let one = null;
  let two = null;
  let least = 1.2 * group.L;
  // side by side, not one behind the other
  const near = (a, b) => {
    if (abs(target.copy(b.position).sub(a.position).dot(a.forward)) > 0.6 * group.L) return false;
    const c = closeness(a, b);
    if (c.gap >= least || abs(c.y) > 0.8) return false;
    least = c.gap;
    return true;
  };
  const free = (m) => !m.calf && !m.whim.lasts;
  if (withYou) {
    for (const m of members) if (free(m) && near(scene.player, m.body)) two = m;
  } else
    for (let i = 0; i < members.length; i++)
      for (let j = i + 1; j < members.length; j++) {
        if (!free(members[i]) || !free(members[j]) || !near(members[i].body, members[j].body)) continue;
        one = members[i];
        two = members[j];
      }
  if (two) group.contact = createContact(group, one, two, scene.player);
}
/**
 * b comes to the side of a, or to your side when a is null. Two ways to touch without a fin that sinks into the other: flank to flank, one half
 * a fin farther ahead, so that each lays the tip of a fin under the belly of the other. Or b lies on the upper flank of a, a little farther ahead
 * and rolled over, and rubs its belly along it.
 */
function createContact(group, a, b, player) {
  const { random, L } = group;
  // whoever swims higher comes down to the other
  if (a && target.copy(b.body.position).sub(a.body.position).dot(group.up) < -0.05 * L) [a, b] = [b, a];
  const body = a ? a.body : player;
  const { rest } = createOutline(body);
  const [up, chord, reach] = [abs(rest[PART + 1]), rest[PART + 5], rest[PART + 3]];
  target.copy(b.body.position).sub(body.position);
  const side = target.dot(body.right) < 0 ? 1 : -1; // 1: on the left of a
  const ahead = target.dot(body.forward);
  const above = target.dot(body.up) > 0.12 * L;
  const rubs = above || (group.social.touch > 0.6 && random() < 0.5);
  const thick = (body.girth + body.depth + b.body.girth + b.body.depth) / 2 + (a ? 0.035 : 0.06) * L;
  const far = abs(target.dot(body.right));
  // where b lies then, from the middle of a: to that side, up and ahead
  const out = rubs ? 0.7 * thick : reach + body.girth * sqrt(max(0, 1 - (up / body.depth) ** 2)) + (a ? 0.03 : 0.06) * L;
  return {
    a,
    b,
    rubs,
    side,
    out,
    up: rubs ? 0.72 * thick : 0,
    ahead: rubs ? chord * 2 + 0.05 * L : (ahead < 0 ? -1 : 1) * (chord * 2 + 0.04 * L),
    far,
    // how far it has come, 0..1. In a slow group it takes its time, or it would have to turn its nose at the other
    near: 0,
    takes: max(4.2, (1.6 * abs(far - out)) / (0.07 * L + 0.2 * (isBound(group) ? group.cruise : group.speed))),
    stays: random.span(5, 9),
    leaves: false,
    slide: 0,
  };
}
/** one step of a touch. It ends when its time is up, or in a turn */
function keepTouch(group, dt, scene) {
  const c = group.contact;
  if (c.a ? abs(group.motion.yaw) > 0.13 : scene.frame.rates.length() > 0.22) c.leaves = true;
  if (c.near >= 1 && (c.stays -= dt) < 0) c.leaves = true;
  c.near = clamp(c.near + ((c.leaves ? -1 : 1) * dt) / c.takes);
  c.slide += dt;
  if (c.near > 0 || !c.leaves) return;
  c.b.halves = c.b.close = 0;
  group.contact = null;
}
/** moves the place of b, so that it first finds its height beside a, then comes close, stays a while and leaves the same way */
function touch(group, m, scene) {
  const c = group.contact;
  if (m !== c.b && m !== c.a) return;
  m.keep = 3;
  if (m !== c.b) return;
  const body = c.a ? c.a.body : scene.player;
  const { L } = group;
  const beside = ease(c.near * 1.6);
  const close = ease((c.near - 0.4) / 0.6);
  m.close = beside;
  // while it rubs, it slides along the other one
  const slide = c.rubs ? 0.1 * L * sin(c.slide * 0.7) * close : 0;
  target.copy(body.position);
  target.addScaledVector(body.right, -c.side * lerp(c.far, c.out, close));
  target.addScaledVector(body.up, c.up);
  target.addScaledVector(body.forward, c.ahead + slide);
  target.sub(scene.current.centre).applyQuaternion(inverse.copy(scene.current.heading).invert());
  raw.lerp(target, beside);
  m.halves = c.rubs && close > 0.25 ? -0.27 * c.side : 0;
}

/* ---------------------------------------------------------------- eyes */
/** whoever just made a sound comes first, then you, your young, its own young or mother, its neighbours */
function lookAround(m, dt, scene) {
  m.lookFor -= dt;
  if (m.lookFor > 0) return;
  const { group, body } = m;
  const { random, members } = group;
  const { player, calf, loud } = scene;
  m.lookFor = random.span(1.6, 5);
  if (loud.until > scene.time && loud.animal !== body && loud.animal && body.position.distanceTo(loud.animal.position) < 40 * body.length) {
    body.look = loud.animal.position;
    return;
  }
  const d = player ? body.position.distanceTo(player.position) : Infinity;
  const you = isBound(group) ? 0.62 : d < 14 * body.length + player?.length * 2 ? 0.5 : 0;
  const k = random();
  if (k < you) body.look = player.position;
  else if (calf && k < you + 0.16 && d < 200) body.look = calf.position;
  else if (m.calf && k < 0.95) body.look = m.calf.animal.position;
  else if (members.length > 1 && k < 0.95) {
    const other = members[(m.index + 1 + floor(random() * (members.length - 1))) % members.length];
    body.look = other === m ? null : other.body.position;
  } else body.look = null;
}

/* ---------------------------------------------------------------- one step */
/**
 * scene: { time, eye, world, player, calf, company, carrier, frame, loud, events }, prepared once per frame by life.js (see prepareScene)
 */
export function updateGroup(group, dt, scene) {
  group.clock += dt;
  group.since += dt;
  group.alarm = max(0, group.alarm - dt);
  group.restless -= dt;
  const { player } = scene;
  group.far = group.centre.distanceTo(scene.eye);
  const near = group.near ? group.far < 1900 : group.far < 1650;
  if (near && !group.near) wakeUp(group);
  group.near = near;
  if (group.heard && scene.time >= group.heard.at) react(group, scene);
  if (scene.time >= group.replyAt) reply(group, scene);

  if (isBound(group)) {
    // time is up, or you were too fast for them
    if (!player || !near || (group.mood === 'follow' && scene.time > group.until)) sayGoodbye(group, scene);
    else if (group.mood !== 'follow' && (group.since > group.lasts || scene.carrier.speed > 2 * TOO_FAST)) begin(group, 'travel');
  } else if (group.mood === 'leave') {
    // it stays a while where it went, until you call again or it comes back by itself
    if (group.since > 25 && group.far > 600) begin(group, pickMood(group));
  } else if (group.since > group.lasts) {
    if (group.friend && group.restless <= 0 && group.far < 900 && scene.carrier.speed < TOO_FAST && group.random() < 0.5)
      attend(group, 'curious', 12);
    else begin(group, pickMood(group));
    chooseGoal(group, scene);
  }
  // old friends that came to look at you swim along again without being asked
  if (group.mood === 'curious' && group.friend && group.since > 7 && MANNERS[feeling(group.species, player.species)].joins)
    join(group, scene);

  const bound = isBound(group);
  // the planet to keep off: the one you are at while it follows you, its own when it has left, and for a nomad whichever it passes
  if (bound) group.body = scene.planet ?? null;
  else if (group.far > 1400) group.body = group.route ? scene.world.nearest(group.centre) : (group.home.body ?? null);
  // whoever lets go of you while you race through the open does not get dragged along
  const yours = scene.carrier.speed;
  group.carried = clamp(group.carried + (bound ? 0.75 + yours / 300 : -0.3 - yours / 900) * dt);
  if (group.reframe) reframe(group, scene);
  if (!bound) {
    guide(group, dt, scene);
    if (group.reframe) return; // it has just turned to you
  }
  const at = scene.near.indexOf(group);
  if (!near) {
    if (at >= 0) {
      // from here on everybody keeps the place where it is
      scene.near.splice(at, 1);
      inverse.copy(group.heading).invert();
      for (const m of group.members) m.place.copy(m.body.position).sub(group.centre).applyQuaternion(inverse);
    }
    return carry(group);
  }
  if (at < 0) scene.near.push(group);
  if (group.contact) keepTouch(group, dt, scene);
  else if ((group.touchAt -= dt) < 0) planTouch(group, scene);

  const n = group.members.length;
  const frame = bound ? scene.frame : ownFrame(group);
  scene.current = frame;
  keepTime(group, dt);
  trade(group);
  for (let i = 0; i < n; i++) swimMember(group.members[i], n, dt, scene, frame);
  makeRoom(group, dt, scene);
  let young = 0;
  for (const m of group.members) {
    lookAround(m, dt, scene);
    if (!m.calf) continue;
    care.danger = group.mood === 'flee' || group.mood === 'guard';
    care.resting = group.mood === 'rest';
    care.cruise = group.dash * 0.9;
    // where they swim close there is no room for long games
    care.range = clamp(0.1 + (0.35 * group.gap) / group.L, 0.12, 0.4);
    // in the middle of the wheel there is room for each of them
    care.haven =
      group.shape === 'rosette' ? haven.set(0.2 * group.L * (young % 2 ? -1 : 1) * min(1, young), (young >> 1) * 0.15 * group.L, 0) : null;
    care.haven?.applyQuaternion(group.order).add(group.centre);
    young++;
    m.calf.update(dt, care);
  }
  if (isBound(group)) {
    // where the group is, for sound and sight
    group.centre.copy(group.members[0].body.position);
    group.speed = group.cruise;
  }
  talk(group, dt, scene);
}

const care = { danger: false, haven: null, resting: false, cruise: 0, range: 0.4 };
const haven = new Vector3();
/** from here on somebody may see them: everybody swims by itself again */
function wakeUp(group) {
  group.track.reset(group.centre, group.forward);
  for (const m of group.members) {
    m.velocity.copy(group.velocity);
    m.course.copy(group.forward);
    m.motion.yaw = m.motion.lift = m.motion.twist = 0;
    m.outline = m.young = null;
  }
}

/** a new frame, yours or its own: everybody starts from where it is */
function reframe(group, scene) {
  group.reframe = false;
  const bound = isBound(group);
  if (!bound) centreOn(group);
  const f = bound ? scene.frame : ownFrame(group);
  inverse.copy(f.heading).invert();
  for (const m of group.members) {
    m.place.copy(m.body.position).sub(f.centre).applyQuaternion(inverse);
    m.pace.set(0, 0, 0);
    m.course.copy(group.forward);
  }
}

const frameOfGroup = { centre: null, heading: null, up: null, rates: null };
function ownFrame(group) {
  frameOfGroup.centre = group.centre;
  frameOfGroup.heading = group.order;
  frameOfGroup.up = group.up;
  frameOfGroup.rates = group.rates;
  return frameOfGroup;
}
/** back in its own frame, the group begins where its animals are */
function centreOn(group) {
  group.centre.set(0, 0, 0);
  for (const m of group.members) group.centre.add(m.body.position);
  group.centre.divideScalar(group.members.length);
  group.heading.copy(group.members[0].body.heading);
  group.motion.yaw = group.motion.lift = group.motion.twist = 0;
  group.axes();
  group.order.copy(group.heading);
  group.rates.set(0, 0, 0);
  group.track.reset(group.centre, group.forward);
  group.velocity.copy(group.forward).multiplyScalar(group.cruise);
  group.speed = group.cruise;
}

const SILENT = new Set(['rest', 'hunt', 'flee', 'wary', 'guard']); // whoever sleeps, hunts or hides says nothing
const CHATTY = new Set(['social', 'play']);
/**
 * Small talk comes in bouts: two of them call back and forth, then it is quiet for minutes. A singer sings a phrase or two and pauses.
 * Nobody begins while others are heard
 */
function say(group, scene) {
  const { random, members, callers } = group;
  const { talk: habit } = group.social;
  const sings = group.mood === 'sing';
  if (!group.calls) {
    if (!scene.mayTalk(group)) return (group.chatAt = random.span(5, 20));
    group.calls = Math.round(sings ? random.span(1, 2) : random.span(...habit.calls));
    callers[0] = random.pick(members);
    callers[1] = members[(callers[0].index + 1 + floor(random() * max(1, members.length - 1))) % members.length];
  }
  const m = callers[group.calls % 2];
  group.calls--;
  m.sounding = 1.2;
  scene.spoke(group);
  scene.events.chat(m, group, sings ? 'song' : group.shape === 'dive' ? 'click' : 'call');
  if (group.calls) group.chatAt = sings ? random.span(9.5, 12) : random.span(...habit.pause);
  else group.chatAt = sings ? random.span(45, 90) : random.span(...habit.every);
}
/** small talk and breathing, only where you could notice it */
function talk(group, dt, scene) {
  if (group.far > 900) return;
  const { members } = group;
  const { events } = scene;
  if (group.social.talk) {
    if (SILENT.has(group.mood)) group.calls = 0;
    else if ((group.chatAt -= CHATTY.has(group.mood) && !group.calls ? 2 * dt : dt) < 0) say(group, scene);
  }
  if (group.spec.blowholes) breathe(group, dt, scene);
  for (const m of members)
    if (m.sign) {
      events.sign(m, group, m.sign);
      m.sign = '';
    }
}

/** Everybody comes up for air when it needs to. Neighbours in step breathe together, and a resting orca pod breathes one right after the other */
function breathe(group, dt, scene) {
  const { random, members, social } = group;
  // in a large group each one takes a little longer, or the blows would never end
  const crowd = sqrt(max(1, members.length / 3));
  for (let i = 0; i < members.length; i++) {
    const m = members[i];
    if ((m.breathAt -= dt) > 0) continue;
    m.breathAt = random.span(...social.breath) * crowd;
    scene.events.breathe(m.body);
    const mate = members[i ^ 1];
    if (mate && social.own.pairs && together(m) && mate.breathAt > 0.4) mate.breathAt = random.span(0.05, 0.35);
    if (group.species === 'orca' && group.mood === 'rest')
      for (const o of members) if (o !== m && o.breathAt > 5) o.breathAt = random.span(0.2, 1.8);
  }
}

/* ---------------------------------------------------------------- coming and going */
/** two groups of one species become one */
export function merge(a, b) {
  for (const m of b.members) {
    m.group = a;
    m.index = m.slot = a.members.length;
    a.members.push(m);
  }
  b.members = [];
  a.reframe = true;
  a.near = a.near || b.near;
  a.friend = a.friend || b.friend;
  measure(a);
  return a;
}
/** a group that has grown too large, or has been together long enough, goes two ways */
export function split(group, keep = Math.ceil(group.members.length / 2)) {
  const leaving = group.members.splice(keep);
  if (!leaving.length) return null;
  const other = createGroup({
    species: group.species,
    count: 0 + 1,
    home: group.home,
    seed: (group.seed * 7 + leaving.length) | 0,
    makeBody: createGhost,
  });
  other.members = leaving;
  leaving.forEach((m, i) => {
    m.group = other;
    m.index = m.slot = i;
  });
  // the places that are left are filled in the old order
  const inOrder = [...group.members].sort((a, b) => a.slot - b.slot);
  inOrder.forEach((m, i) => (m.slot = i));
  measure(group);
  measure(other);
  other.near = group.near;
  other.friend = group.friend;
  other.heading.copy(group.heading);
  other.axes();
  centreOn(other);
  begin(other, 'travel');
  other.reframe = true;
  // apart: a goal to the other side
  other.goal.copy(other.centre).addScaledVector(group.right, 220).addScaledVector(group.forward, 160);
  return other;
}

/** how two wild groups treat each other when they meet. Called about once a second */
export function meet(a, b, scene) {
  if (isBound(a) && isBound(b)) return '';
  const d = a.centre.distanceTo(b.centre);
  if (a.species === b.species)
    return d < 70 + a.L * 2 &&
      a.mood === 'travel' &&
      b.mood === 'travel' &&
      !isBound(a) &&
      !isBound(b) &&
      a.members.length + b.members.length <= a.social.largest * 1.5
      ? 'merge'
      : '';
  if (d > 260) return '';
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    const tells = feeling(x.species, y.species);
    if (tells === 'flee' && x.mood !== 'flee') {
      x.from.copy(y.centre);
      begin(x, 'flee', 10);
      x.goal.copy(x.centre).multiplyScalar(2).sub(y.centre);
    } else if (isBound(x) || isBound(y)) continue;
    else if (tells === 'guard' && x.mood !== 'guard') begin(x, 'guard', 16);
    else if (tells === 'drive' && x.mood !== 'leave' && y.mood !== 'wary') {
      // straight at them, until they turn away
      x.goal.copy(y.centre);
      x.lasts = max(x.lasts, x.since + 6);
      if (d < 120) {
        y.from.copy(x.centre);
        begin(y, 'wary', 12);
        if (!scene.mayTalk(x)) continue;
        scene.spoke(x);
        scene.events.chat(x.members[0], x, 'call');
      }
    }
  }
  return '';
}

/* ---------------------------------------------------------------- the scene all groups share */
/**
 * What every group needs to know about you, worked out once per frame.
 * Returns { ..., follow(dt, player, calf) }: call it first, with your animal after it has moved
 */
export function createScene(world, events) {
  const last = new Vector3();
  const before = new Quaternion();
  const delta = new Quaternion();
  let known = null;
  const QUIET = 15; // seconds from one conversation in the wild to the next
  let speaker = null;
  let spokenAt = -Infinity;
  const scene = {
    time: 0,
    world,
    events,
    /** true if this one may begin to talk: whoever is having a conversation goes on, everybody else waits until it is quiet */
    mayTalk: (who) => who === speaker || scene.time - spokenAt > QUIET,
    spoke(who) {
      speaker = who;
      spokenAt = scene.time;
    },
    eye: new Vector3(),
    player: null,
    calf: null,
    company: { length: 12, girth: 1.4, depth: 1.4, fins: 5, top: 1.4, room: 1.4, track: createTrack(1.5), frame: null },
    carrier: { shift: new Vector3(), velocity: new Vector3(), forward: new Vector3(0, 0, 1), speed: 0 },
    frame: {
      centre: new Vector3(),
      heading: new Quaternion(),
      forward: new Vector3(0, 0, 1),
      up: new Vector3(0, 1, 0),
      rates: new Vector3(),
    },
    loud: { animal: null, until: 0 },
    planet: null, // the one you are close to
    stamp: 0, // counts the frames
    near: [], // the groups that swim by themselves at the moment
    outlines: { you: null, young: null }, // of you and your calf
    follow(dt, player, calf) {
      scene.time += dt;
      scene.stamp++;
      const { carrier, frame, company, near, outlines } = scene;
      for (let i = near.length; i--;) if (!near[i].members.length || near[i].stamp < scene.stamp - 90) near.splice(i, 1);
      scene.player = player;
      scene.calf = calf;
      if (known !== player) {
        known = player;
        last.copy(player.position);
        frame.heading.copy(player.heading);
      }
      carrier.shift.copy(player.position).sub(last);
      // a jump is no swimming
      if (carrier.shift.length() > 6000 * dt + 50) carrier.shift.set(0, 0, 0);
      last.copy(player.position);
      carrier.velocity.copy(carrier.shift).divideScalar(max(dt, 1e-4));
      carrier.speed = carrier.velocity.length();
      carrier.forward.copy(player.forward);
      before.copy(frame.heading);
      frame.heading.slerp(player.heading, share(1.7, dt));
      delta.copy(before).invert().multiply(frame.heading);
      const s = (delta.w < 0 ? -2 : 2) / max(dt, 1e-4);
      frame.rates.set(delta.x * s, delta.y * s, delta.z * s);
      frame.centre.copy(player.position);
      frame.forward.set(0, 0, 1).applyQuaternion(frame.heading);
      frame.up.set(0, 1, 0).applyQuaternion(frame.heading);
      company.track.move(player.position, player.forward);
      outlined(outlines, 'you', player, dt);
      if (calf) outlined(outlines, 'young', calf, dt);
      else outlines.young = null;
      company.length = player.length;
      company.girth = player.girth;
      company.depth = player.depth;
      company.fins = company.top = 0;
      const { rest } = outlines.you;
      for (let i = 0; i < rest.length; i += PART) {
        company.fins = max(company.fins, rest[i + 3]);
        company.top = max(company.top, rest[i + 1] + rest[i + 4]);
      }
      company.room = player.girth + (calf ? 2 * calf.girth + 0.07 * player.length : 0);
    },
  };
  scene.company.frame = scene.frame;
  return scene;
}

/** when a sound made at `from` arrives there, or never */
export const arrival = (group, from, strength, time, speedOfSound) => {
  const d = group.centre.distanceTo(from);
  return d > HEARING[group.species] * strength ? Infinity : time + d / speedOfSound;
};
