// Wild groups: what they are up to, the shape they swim in, and how each animal finds its place in it.
// A group is plain data. Its frame (centre and heading) swims through the world, or, while it keeps you company, rides along with you.
// Every member has a place in that frame and swims there by itself: it turns its nose, keeps its distance and never slides sideways.
// Nothing here draws, so the whole social life runs in node too (test/life-groups.test.mjs).
import { Quaternion, Vector3 } from 'three';
import { abs, clamp, cos, damp, ease, floor, hypot, lerp, max, min, PI, sin, smoothstep, sqrt, TAU } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { SPECIES } from '../data/species.js';
import { createCalf } from './calf.js';
import { feeling, GESTURE, HEARING, MANNERS, SOCIAL } from './social.js';
import { closeness, createGhost, createMotion, NOSE, share, spinBody, steer, TAIL, taper } from './steering.js';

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

/* ---------------------------------------------------------------- shapes
   Each gives the place of animal i of n at time t, in the frame of the group: x to the left, y up, z ahead.
   m.face, m.back: which way nose and back should point when it hardly moves, m.hold: how strictly. m.bite: how far the mouth opens */
const rankOf = (i) => (i + 1) >> 1;
const sideOf = (i) => (i % 2 ? 1 : -1);
const SHAPES = {
  loose(m, i, n, t, g, o) {
    const rank = rankOf(i);
    o.set(
      sideOf(i) * rank * (2 * g.girth + g.gap) * (0.9 + 0.2 * m.u),
      (m.w - 0.5) * 0.7 * g.L,
      (m.v - 0.5) * 0.7 * g.L - rank * 0.35 * g.L,
    );
    o.x += sin(t * 0.11 + m.u * 9) * 0.14 * g.L;
    o.y += sin(t * 0.083 + m.v * 9) * 0.2 * g.L;
    o.z += sin(t * 0.067 + m.w * 9) * 0.25 * g.L;
  },
  pair(m, i, n, t, g, o) {
    o.set(
      sideOf(i) * rankOf(i) * (2 * g.girth + g.gap),
      sin(t * 0.07 + m.v * 9) * 0.15 * g.L,
      -0.45 * g.L * i + sin(t * 0.05 + m.w * 9) * 0.2 * g.L,
    );
  },
  abreast(m, i, n, t, g, o) {
    const rank = rankOf(i);
    o.set(
      sideOf(i) * rank * (2 * g.girth + g.gap),
      sin(t * 0.17 + m.v * 9) * 0.04 * g.L,
      -0.1 * g.L * rank + sin(t * 0.2 + m.w * 9) * 0.05 * g.L,
    );
  },
  band(m, i, n, t, g, o) {
    const row = floor(i / 3);
    const k = i % 3;
    const w = 2 * g.girth + g.gap;
    o.x = [0, 1, -1][k] * w + (row % 2 ? 0.5 * w : 0) + sin(t * 0.55 + row * 1.3 + k * 2.1) * 0.12 * g.L;
    o.z = -row * 0.85 * g.L - k * 0.12 * g.L + sin(t * 0.31 + m.v * 9) * 0.12 * g.L;
    // they rise and dive together, a wave that runs through the band
    o.y = ((row + k) % 2 ? 0.5 : -0.5) * 0.4 * g.L + 0.4 * g.L * sin(t * 1.5 + (o.z / g.L) * 0.9);
  },
  tight(m, i, n, t, g, o) {
    const w = 2 * g.girth + g.gap;
    if (i === 0) return o.set(0, 0, 0.2 * g.L);
    const a = ((i - 1) / (n - 1)) * TAU;
    const r = max(w, (w * 0.5) / sin(PI / max(3, n - 1)));
    o.set(cos(a) * r, sin(a) * r * 0.75, (m.v - 0.5) * 0.7 * g.L + sin(t * 0.13 + m.u * 9) * 0.1 * g.L);
  },
  train(m, i, n, t, g, o) {
    o.set(sin(t * 0.35 - i * 0.5) * 0.3 * g.L, i * 0.14 * g.L + sin(t * 0.5 - i * 0.6) * 0.15 * g.L, -i * (g.L + g.gap));
  },
  school(m, i, n, t, g, o) {
    // the biggest in the middle, the others on shells around it
    const r = (2 * g.girth + g.gap) * Math.cbrt(i) * 0.95;
    const c = i ? 1 - (2 * (i - 0.5)) / (n - 1 || 1) : 0;
    const s = sqrt(max(0, 1 - c * c));
    const a = i * 2.39996;
    o.set(r * s * cos(a), r * c * 0.7, r * s * sin(a) * 1.3);
    o.x += sin(t * 0.5 - (o.z / g.L) * 0.6) * 0.14 * g.L;
  },
  logs(m, i, n, t, g, o) {
    o.set(sideOf(i) * rankOf(i) * (2 * g.girth + g.gap), sin(t * 0.25 + m.u * 6) * 0.05 * g.L, (m.v - 0.5) * 0.4 * g.L);
  },
  upright(m, i, n, t, g, o) {
    const a = (i / n) * TAU;
    const r = n > 1 ? (2 * g.girth + g.gap) / (2 * sin(PI / n)) : 0;
    o.set(cos(a) * r, (m.v - 0.5) * 0.5 * g.L + sin(t * 0.18 + m.u * 6) * 0.06 * g.L, sin(a) * r);
    m.face.set(0.05 * sin(t * 0.09 + m.w * 9), 1, 0.05 * cos(t * 0.11 + m.u * 9));
    m.back.set(cos(a + m.w), 0, sin(a + m.w));
    m.hold = 1;
  },
  close(m, i, n, t, g, o) {
    o.set(
      sideOf(i) * rankOf(i) * (2 * g.girth + g.gap),
      sin(t * 0.2 + i * 2) * 0.2 * g.depth,
      (m.v - 0.5) * 0.35 * g.L + sin(t * 0.13 + i * 1.7) * 0.12 * g.L,
    );
  },
  net(m, i, n, t, g, o) {
    // bubble net: down, a rising spiral of bubbles around the prey, then all at once up through the middle with open mouths
    const p = (t / 27) % 1;
    const packed = n > 1 ? (2 * g.girth) / (2 * sin(PI / n)) / g.L + 0.05 : 0.1;
    const r = stage(p, [0, 1.3], [0.18, 2.3], [0.62, 1.4], [0.74, packed], [0.8, packed + 0.1], [1, 1.3]);
    const y = stage(p, [0, 0.2], [0.18, -2.4], [0.62, -1.6], [0.76, 1.7], [0.84, 1.5], [1, 0.2]);
    const a = (i / n) * TAU + TAU * 2 * smoothstep(0.06, 0.68, p);
    o.set(cos(a) * r * g.L, y * g.L, sin(a) * r * g.L);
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
    o.set(sideOf(i) * rankOf(i) * (2 * g.girth + g.gap), sin(t * 0.13 + m.v * 9) * 0.12 * g.L, (m.v - 0.5) * 1.2 * g.L);
    const p = ((t + m.u * 13) / 13) % 1;
    m.bite = p < 0.05 ? 0.5 : 0;
    m.sign = p > 0.95 ? 'buzz' : '';
  },
  carousel(m, i, n, t, g, o) {
    const r = max(1.7 * g.L, (n * (0.95 * g.L + g.gap * 0.4)) / TAU);
    const a = (i / n) * TAU + (t * g.cruise * 0.75) / r;
    // one after the other darts through the middle and snaps
    const p = (t / 4.5) % 1;
    const mine = floor(t / 4.5) % n === i && p < 0.5 ? sin((p / 0.5) * PI) : 0;
    const k = r * (1 - 0.86 * mine);
    o.set(cos(a) * k, sin(a * 2 + m.u) * 0.15 * g.L + mine * 0.3 * g.L, sin(a) * k);
    m.bite = mine > 0.8 ? 0.8 : 0;
  },
  ranks(m, i, n, t, g, o) {
    // hunters far apart on one front, all with the same heading
    o.set(sideOf(i) * rankOf(i) * (2 * g.girth + 2.6 * g.L), sin(t * 0.13 + m.v * 9) * 0.3 * g.L, (m.v - 0.5) * 1.4 * g.L);
  },
  stack(m, i, n, t, g, o) {
    // piggyback: up to four on top of each other, beating their wings in time
    const layer = i % 4;
    const pile = floor(i / 4);
    o.set(
      pile * (2 * g.girth + 0.5 * g.L) + sin(t * 0.3 + pile) * 0.1 * g.L,
      layer * (2 * g.depth + 0.16 * g.L),
      -layer * 0.16 * g.L + sin(t * 0.21) * 0.1 * g.L,
    );
  },
  cyclone(m, i, n, t, g, o) {
    // a chain that has closed into a ring, always anticlockwise seen from above
    const r = max(1.6 * g.L, (n * 1.3 * g.L) / TAU);
    const a = (i * 1.3 * g.L - t * g.cruise * 0.7) / r;
    o.set(cos(a) * r, -(i % 3) * 0.3 * g.L + sin(t * 0.3) * 0.2 * g.L, sin(a) * r);
    m.bite = 0.85;
  },
  sweep(m, i, n, t, g, o) {
    o.set(
      sideOf(i) * rankOf(i) * (2 * g.girth + g.gap) + sin(t * 0.8 + m.u * 6) * 0.3 * g.L,
      sin(t * 0.21 + m.v * 9) * 0.1 * g.L,
      (m.v - 0.5) * 2 * g.L,
    );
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
    o.set(sideOf(i) * rankOf(i) * (2 * g.girth + g.gap), sin(t * 0.17 + m.v * 9) * 0.06 * g.L, (m.v - 0.5) * 1.1 * g.L);
    roll(m, m.u < 0.85 ? (m.w > 0.5 ? 1 : -1) : 0);
    m.bite = sin(t * 0.9 + m.u * 20) > 0.93 ? 0.6 : 0;
  },
  somersault(m, i, n, t, g, o) {
    const r = 1.05 * g.L;
    const a = t * 1.15 + m.u * TAU;
    o.set(sideOf(i) * rankOf(i) * (2 * g.girth + g.gap), -cos(a) * r, sin(a) * r);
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
    const r = max(g.L * (NOSE + 0.3), n > 1 ? (2 * g.girth + 0.1 * g.L) / (2 * sin(PI / n)) : 0);
    o.set(cos(a) * r, 0, sin(a) * r);
    m.face.set(-cos(a), 0, -sin(a));
    m.back.set(0, 1, 0);
    m.hold = 1;
  },
};

/* Places in your company. p: { length, girth, depth, room }: room is how far your side reaches, calf included */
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
    const gap = (near ? 0.12 : 0.6) * g.L;
    const x = p.room + g.girth + gap + (rank - 1) * (2 * g.girth + 0.4 * g.L);
    o.set(
      sideOf(i + 1) * x,
      sin(t * 0.2 + m.v * 9) * 0.05 * g.L,
      -0.06 * p.length - 0.1 * g.L * rank + sin(t * 0.17 + m.w * 9) * 0.08 * g.L,
    );
  },
  dolphin(m, i, n, t, g, p, o) {
    // the wave in front of your head carries them. They weave, swap and cross in front of your nose
    const row = floor(i / 4);
    const k = i % 4;
    const swap = sin(t * 0.19 + floor(i / 2) * 1.7);
    const x = (k < 2 ? 1 : 2.4) * (k % 2 ? 1 : -1) * (0.3 * g.L + p.girth * 0.45);
    o.set(x * lerp(0.72, 1.15, 0.5 + 0.5 * swap), (0.2 + 0.25 * sin(t * 0.7 + m.u * 6)) * g.L * (k < 2 ? 1 : -1), 0);
    o.z = p.length * NOSE + g.L * (0.95 - 0.5 * (k >> 1) + row * 1.15) + sin(t * 0.33 + m.v * 9) * 0.25 * g.L;
    o.y += 0.22 * g.L * sin(t * 1.6 + o.z / g.L);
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
    o.x += sin(t * 0.5 + m.w * 6) * 0.12 * g.L;
  },
  manta(m, i, n, t, g, p, o) {
    // a train above your back
    o.set(
      sin(t * 0.3 - i * 0.5) * 0.6 * g.L,
      p.depth + g.depth + (0.75 + 0.12 * i) * g.L + sin(t * 0.45 - i * 0.6) * 0.15 * g.L,
      0.2 * p.length - i * 1.45 * g.L,
    );
  },
};
function flanks(m, i, t, g, p, o, gap, back, up) {
  const rank = floor(i / 2) + 1;
  const x = p.room + g.girth + gap * g.L * rank + (rank - 1) * 2 * g.girth;
  o.set(sideOf(i + 1) * x, (up + (m.w - 0.5) * 0.4) * g.L, back * p.length - rank * 0.2 * g.L + (m.v - 0.5) * 0.3 * g.L);
  o.x += sin(t * 0.11 + m.u * 9) * 0.06 * g.L;
  o.y += sin(t * 0.09 + m.v * 9) * 0.1 * g.L;
  o.z += sin(t * 0.07 + m.w * 9) * 0.15 * g.L;
}
/** they swim round you and look at you with one eye. far: free water in units */
function orbit(m, i, n, t, g, p, o, far, pace) {
  const wide = p.room + g.girth + far;
  const long = p.length * 0.5 + g.L * 0.5 + far;
  const a = m.start + (t * pace) / ((wide + long) * 0.5);
  o.set(cos(a) * wide, (m.w - 0.45) * 0.5 * g.L + sin(t * 0.2 + m.u * 6) * 0.15 * g.L, sin(a) * long);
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
    gap: 0,
    cruise: social.cruise * spec.length,
    dash: social.dash * spec.length,
    // the frame: where the group is and where it is heading
    centre: new Vector3(),
    heading: new Quaternion(),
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
    chatAt: random.span(6, 25),
    breathAt: random.span(8, 30),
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
  for (let i = 0; i < 40; i++) steer(group, group.motion, along, group.ceiling, 0.1, 3, 2);
  group.goal.copy(group.centre).addScaledVector(group.forward, 200);
  begin(group, pickMood(group));
  settle(group);
  return group;
}

function createMember(group, body, index) {
  const { random } = group;
  return {
    group,
    body,
    index,
    u: random(),
    v: random(),
    w: random(),
    start: random() * TAU,
    motion: createMotion(),
    velocity: new Vector3(), // through the water around you when it follows, through space otherwise
    shove: new Vector3(), // out of the way of others
    shoveGoal: new Vector3(),
    place: new Vector3(), // where it belongs, in the frame
    pace: new Vector3(), // how fast that place moves in the frame
    face: new Vector3(0, 0, 1),
    back: new Vector3(0, 1, 0),
    hold: 0,
    loops: false,
    bite: 0,
    sign: '',
    halves: 0,
    turnedBy: 0,
    calf: null,
    lookFor: 0,
    sounding: 0,
    gesture: 0,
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
}

/** puts everybody where they belong at once, while nobody is watching */
export function settle(group) {
  group.members.forEach((m, i) => {
    readShape(group, m, i, group.members.length, null);
    m.place.copy(raw);
    m.pace.set(0, 0, 0);
    m.velocity.copy(group.velocity);
    m.body.heading.copy(group.heading);
    m.motion.yaw = m.motion.lift = m.motion.twist = 0;
  });
  carry(group);
  for (const m of group.members) m.calf?.reset();
}
/** the cheap way to move a group that is far away: everybody keeps the place */
export function carry(group) {
  for (const m of group.members) {
    m.body.position.copy(m.place).applyQuaternion(group.heading).add(group.centre);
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
  // a lone humpback likes to sing
  if (group.species === 'humpback' && group.members.length === 1 && group.random() < 0.45 && group.mood !== 'sing') return 'sing';
  let total = 0;
  for (const mood in day) if (mood !== group.mood) total += day[mood];
  let k = group.random() * total;
  for (const mood in day) {
    if (mood === group.mood) continue;
    k -= day[mood];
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
  group.contact = null;
  if (was !== group.shape) group.clock = group.shape === 'net' ? 0 : group.clock;
  for (const m of group.members) {
    m.hold = 0;
    m.loops = false;
    m.bite = 0;
    m.sign = '';
    m.halves = 0;
  }
  if (bound !== isBound(group)) group.reframe = true;
}

/** they turn to you: from now on their places are measured in your frame */
export function attend(group, mood, seconds) {
  begin(group, mood, seconds);
  if (mood === 'follow') group.friend = true;
}

/** a sound on its way. at: when it arrives. The nearest news wins */
export function hear(group, { from, species, kind, strength = 1, at }) {
  if (group.heard && group.heard.at < at) return;
  group.heard = { species, kind, strength, at };
  group.from.copy(from);
}

function react(group, scene) {
  const { species, kind } = group.heard;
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
  if (random() < manners.answers) {
    // who answers: whoever is closest, now and then somebody else
    group.replier = random() < 0.75 ? closest(group, group.from) : random.pick(group.members);
    group.replyAt = scene.time + random.span(...social.answer);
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
  scene.events.leave(m, group);
}

/* ---------------------------------------------------------------- where to */
const outward = new Vector3();
const side = new Vector3();
const toPlayer = new Vector3();
/** the next place to swim to, near home or, when they want to see you, near you */
function chooseGoal(group, scene) {
  const { random, home, social } = group;
  const { player } = scene;
  const low = LOW_SHAPES.has(group.shape);
  const height = low ? random.span(14, 26) + group.depth : random.span(...social.height);
  const visiting = group.restless <= 0 && player && !low && group.mood !== 'leave' && group.mood !== 'flee';
  if (home.body) {
    const { body } = home;
    outward.copy(group.centre).sub(body.position);
    const far = outward.length();
    outward.divideScalar(far);
    if (visiting && player.position.distanceTo(body.position) < body.radius * 2.6 + 400) {
      // they come round to your side of the planet
      outward.copy(player.position).addScaledVector(player.forward, 160).addScaledVector(scene.carrier.velocity, 1.2).sub(body.position);
      const own = clamp(outward.length() - body.radius, 30, body.radius);
      outward.normalize();
      side.copy(random.ball(side)).cross(outward).normalize();
      outward.addScaledVector(side, 110 / body.radius).normalize();
      group.goal.copy(body.position).addScaledVector(outward, body.radius + own);
      return;
    }
    side.copy(group.forward).addScaledVector(outward, -group.forward.dot(outward));
    if (side.lengthSq() < 1e-4) side.set(outward.y, -outward.x, 0.01);
    side.normalize();
    toPlayer.crossVectors(outward, side);
    const bend = random.span(-0.9, 0.9);
    side.multiplyScalar(cos(bend)).addScaledVector(toPlayer, sin(bend));
    const angle = min(0.8, random.span(160, 420) / (body.radius + height));
    outward.multiplyScalar(cos(angle)).addScaledVector(side, sin(angle)).normalize();
    group.goal.copy(body.position).addScaledVector(outward, body.radius + height);
    const above = scene.world.altitude(group.goal, body);
    group.goal.addScaledVector(outward, height - above);
  } else if (visiting && player.position.distanceTo(home.position) < home.radius + 2500) {
    random.ball(side).multiplyScalar(140);
    group.goal.copy(player.position).addScaledVector(player.forward, 160).addScaledVector(scene.carrier.velocity, 1.2).add(side);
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
  else if (left > 700) pace = max(pace, group.cruise * 1.3);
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
  // out of sight they travel between the worlds much faster
  if (away > 1500 && left > 400)
    pace = max(pace, group.cruise) * (1 + 30 * smoothstep(1500, 9000, away)) + smoothstep(1500, 6000, away) * min(700, left * 0.25);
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
  const most = clamp(
    (0.34 * group.spec.swim.turn * max(1, pace / group.cruise)) / sqrt(max(1, group.members.length / 4)),
    0.08,
    mood === 'flee' ? 1.2 : 0.5,
  );
  steer(group, group.motion, aim, group.ceiling, dt, most, 0.6, 0.6);
  group.speed = damp(group.speed, pace, mood === 'flee' || group.eager ? 1.8 : 0.5, dt);
  group.velocity.copy(group.forward).multiplyScalar(group.speed);
  group.centre.addScaledVector(group.velocity, dt);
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
const spin = new Vector3();

function readShape(group, m, i, n, scene) {
  const t = group.clock;
  m.hold = 0;
  m.loops = false;
  m.bite = 0;
  m.sign = '';
  if (isBound(group) && scene?.player) {
    const p = scene.company;
    const kin = scene.player.species === group.species;
    const manners = MANNERS[feeling(group.species, scene.player.species)];
    const far = group.social.near * manners.distance * group.L;
    if (group.mood === 'follow') COMPANY[group.species](m, i, n, t, group, p, raw, kin);
    else if (group.mood === 'curious') orbit(m, i, n, t, group, p, raw, far, group.cruise * 0.6);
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
        sideOf(i) * rankOf(i) * (2 * group.girth + 0.3 * group.L),
        -0.5 * group.L - p.depth,
        -(p.length * 0.5 + group.L * 0.6 + far * (0.7 + 0.3 * sin(t * 0.2))),
      );
    }
    return;
  }
  SHAPES[group.shape](m, i, n, t, group, raw);
}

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

function swimMember(m, i, n, dt, scene, frame) {
  const { group, body } = m;
  const L = body.length;
  readShape(group, m, i, n, scene);
  if (group.contact) touch(group, m, scene);

  // its place glides through the frame, never faster than the animal can swim
  const quick = isBound(group) || group.mood === 'flee' ? group.dash : max(group.cruise * 1.6, group.L * 1.4);
  const rate = m.loops || group.shape === 'carousel' || group.shape === 'net' || group.shape === 'cyclone' ? 2.5 : 0.8;
  old.copy(m.place);
  want.copy(raw).sub(m.place);
  const wide = want.length();
  // far away nobody sees how fast they catch up
  const step = min(wide * rate, quick + (isBound(group) ? max(0, wide - 70) * 0.7 : 0));
  if (wide > 1e-4) m.place.addScaledVector(want, (step * dt) / wide);
  if (isBound(group)) passAround(m.place, scene.company, body);
  m.pace.copy(m.place).sub(old).divideScalar(dt);

  // the water moves with you when it follows you
  const carried = group.carried;
  if (carried > 0) body.position.addScaledVector(scene.carrier.shift, carried);
  const flow = carried * min(scene.carrier.speed, 34);

  target.copy(m.place).applyQuaternion(frame.heading).add(frame.centre);
  want.copy(m.pace);
  swing(m.place, frame.rates, want);
  want.applyQuaternion(frame.heading);
  if (!isBound(group)) want.add(group.velocity);
  // whoever is behind its place swims faster, whoever is ahead waits
  total.copy(target).sub(body.position);
  const off = total.length();
  const hurry = min(off * 1.1, lerp(group.cruise * 0.9, group.dash * 1.1, smoothstep(0.6 * L, 7 * L, off)));
  if (off > 1e-4) want.addScaledVector(total, hurry / off);
  m.velocity.lerp(want, share(2.4, dt));

  // which way the nose points: along its way through the water, or as the shape asks when it hardly moves
  total.copy(m.velocity);
  if (flow > 0) total.addScaledVector(scene.carrier.forward, flow);
  const through = total.length();
  const goes = smoothstep(0.12 * L, 0.55 * L, through) * (1 - m.hold);
  if (m.hold > 0) nose.copy(m.face).applyQuaternion(frame.heading).normalize();
  else nose.copy(frame.forward);
  if (goes > 0) nose.multiplyScalar(1 - goes).addScaledVector(total, goes / max(through, 1e-3));
  if (nose.lengthSq() < 1e-3) nose.copy(body.forward);
  nose.normalize();
  if (m.hold > 0 || m.loops) above.copy(m.back).applyQuaternion(frame.heading).normalize();
  else above.copy(isBound(group) ? frame.up : group.ceiling);
  const brisk = m.loops ? 3 : group.mood === 'flee' ? 2 : 1.3;
  steer(body, m.motion, nose, above, dt, group.spec.swim.turn * (m.loops ? 1.6 : 1.1), brisk);

  // it swims along its nose, with a little slip to the side
  const f = body.forward;
  const along = total.dot(f);
  let sx = total.x - f.x * along;
  let sy = total.y - f.y * along;
  let sz = total.z - f.z * along;
  const slip = (0.16 + 0.1 * smoothstep(0, 1, through / group.cruise)) * L + flow * 0.12;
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
  body.position.x += sx * dt;
  body.position.y += sy * dt;
  body.position.z += sz * dt;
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
  body.lean = damp(body.lean, clamp(-motion.yaw * 0.55 + (m.leaning ?? 0), -0.85, 0.85), 2.6, dt);
  m.leaning = 0;
  body.gape = damp(body.gape, m.bite, 6, dt);
  body.pouch = m.bite > 0.9 ? damp(body.pouch, 1, 1.6, dt) : max(0, body.pouch - dt * 0.17);
  m.sounding = max(0, m.sounding - dt);
  body.voice = min(1, m.sounding * 2);
  if (m.gesture > 0) {
    m.gesture -= dt * 0.3;
    if (m.gesture <= 0) m.halves = 0;
  }
  const effort = clamp((through - body.speed) / (0.6 * body.length), -0.6, 1);
  body.swim(dt, { yaw: motion.yaw, lift: motion.lift, fast: smoothstep(group.cruise * 1.2, group.dash, through), effort });
  body.place();
}

const radial = new Vector3();
function keepAbove(m, planet, world, dt) {
  const { body } = m;
  const high = world.altitude(body.position, planet);
  const least = body.girth * 1.2 + 3;
  if (high > least * 2.5) return;
  radial.copy(body.position).sub(planet.position).normalize();
  if (high < least) body.position.addScaledVector(radial, (least - high) * (high < 1 ? 1 : share(5, dt)));
}

/* ---------------------------------------------------------------- distance and touch */
/** Everybody keeps the free water its species is used to. Whoever is too close is moved apart, softly at first and firmly when skins meet */
function keepDistance(group, dt, scene) {
  const { members, L } = group;
  const { player, calf } = scene;
  const soft = max(0.06 * L, min(group.gap * 0.45, 0.6 * L));
  for (let i = 0; i < members.length; i++) {
    const a = members[i];
    for (let j = i + 1; j < members.length; j++) {
      const b = members[j];
      const s = group.contact && isPair(group.contact, a, b) ? 0 : soft;
      const d = crowding(a.body, b.body, s);
      if (d > 0) {
        shove(a, -d * 0.5);
        shove(b, d * 0.5);
      }
    }
    if (player && group.far < 900) {
      const touching = group.contact && group.contact.b === a && group.contact.player;
      shove(a, crowding(player, a.body, touching ? 0 : max(0.15 * L, 0.08 * player.length)) * 1.5);
      if (calf) shove(a, crowding(calf, a.body, 0.08 * L));
    }
    // everybody makes room for the young
    if (a.calf) for (const b of members) if (b !== a) shove(b, crowding(a.calf.animal, b.body, 0.12 * L));
  }
  for (const m of members) {
    m.shove.lerp(m.shoveGoal, share(11, dt));
    m.shoveGoal.set(0, 0, 0);
    m.body.position.addScaledVector(m.shove, dt);
  }
}
const isPair = (c, a, b) => (c.a === a && c.b === b) || (c.a === b && c.b === a);
let close = null;
/** how hard q has to give way to p, in units a second. The direction stands in `close` */
function crowding(p, q, soft) {
  const L = q.length;
  const r = 0.52 * (p.length + L) + soft;
  if (p.position.distanceToSquared(q.position) > r * r) return 0;
  close = closeness(p, q);
  const { gap } = close;
  if (gap >= soft) return 0;
  const firm = soft > 0 ? 0.03 * L : 0.015 * L;
  return (soft > 0 ? ((soft - gap) / soft) * 0.5 * L : 0) + (gap < firm ? (firm - gap) * 15 : 0);
}
/** asks a member to move out of the way at this speed */
function shove(m, speed) {
  if (speed === 0) return;
  m.shoveGoal.x += close.x * speed;
  m.shoveGoal.y += close.y * speed;
  m.shoveGoal.z += close.z * speed;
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
}

/** now and then two of them close the gap: a fin on a flank, or a slow roll against each other */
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
    !['close', 'abreast', 'logs', 'tight', 'loose'].includes(group.shape)
  )
    return;
  if (random() > social.touch) return;
  const contact = { t: 0, lasts: random.span(4, 8), player: false, a: null, b: null, gap: 0, side: 1, rolled: false };
  let least = 0.9 * group.L;
  if (withYou && random() < 0.6) {
    for (const m of members) {
      const c = closeness(scene.player, m.body);
      if (c.gap < least && abs(c.y) < 0.6) {
        least = c.gap;
        contact.b = m;
        contact.player = true;
      }
    }
  } else
    for (let i = 0; i < members.length; i++)
      for (let j = i + 1; j < members.length; j++) {
        const c = closeness(members[i].body, members[j].body);
        if (c.gap < least && !members[i].calf && !members[j].calf) {
          least = c.gap;
          contact.a = members[i];
          contact.b = members[j];
        }
      }
  if (!contact.b) return;
  contact.gap = max(0, least);
  group.contact = contact;
}
/** moves the place of the one who comes closer, so that the gap shrinks to nothing, stays and opens again */
function touch(group, m, scene) {
  const c = group.contact;
  if (m !== c.b && m !== c.a) return;
  const other = m === c.b ? (c.player ? scene.player : c.a.body) : c.b.body;
  const near = ease(c.t / 2.6) * (1 - ease((c.t - 2.6 - c.lasts) / 2.6));
  const between = closeness(other, m.body);
  // both lean toward each other
  const left = -(between.x * m.body.right.x + between.y * m.body.right.y + between.z * m.body.right.z);
  m.leaning = clamp(left, -1, 1) * 0.3 * near;
  if (m === c.a) return;
  const open = lerp(c.gap, 0.005 * group.L, near);
  const move = clamp(open - between.gap, -0.5 * group.L, 0.5 * group.L);
  // where it is now plus the missing piece, in the frame of the group
  nose.copy(m.body.position);
  nose.x += between.x * move;
  nose.y += between.y * move;
  nose.z += between.z * move;
  nose.sub(scene.current.centre).applyQuaternion(inverse.copy(scene.current.heading).invert());
  raw.lerp(nose, near);
  if (!c.rolled && near > 0.95 && (group.species === 'spermwhale' || group.random() < 0.004)) {
    c.rolled = true;
    const way = group.random() < 0.5 ? 1 : -1;
    m.body.turnedGoal += TAU * way;
    if (c.a) c.a.body.turnedGoal -= TAU * way;
  }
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
  if (near && !group.near)
    for (const m of group.members) {
      m.velocity.copy(group.velocity);
      m.motion.yaw = m.motion.lift = m.motion.twist = 0;
    }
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
  // the planet to keep off: the one you are at while it follows you, its own when it has left
  if (bound) group.body = scene.planet ?? null;
  else if (group.far > 1400) group.body = group.home.body ?? null;
  // whoever lets go of you while you race through the open does not get dragged along
  const yours = scene.carrier.speed;
  group.carried = clamp(group.carried + (bound ? 0.75 + yours / 300 : -0.3 - yours / 900) * dt);
  if (group.reframe) reframe(group, scene);
  if (!bound) {
    guide(group, dt, scene);
    if (group.reframe) return; // it has just turned to you
  }
  if (!near) return carry(group);
  if (group.contact) {
    group.contact.t += dt;
    if (group.contact.t > group.contact.lasts + 5.4) group.contact = null;
  } else if ((group.touchAt -= dt) < 0) planTouch(group, scene);

  const n = group.members.length;
  const frame = bound ? scene.frame : ownFrame(group);
  scene.current = frame;
  for (let i = 0; i < n; i++) swimMember(group.members[i], i, n, dt, scene, frame);
  keepDistance(group, dt, scene);
  const afraid = group.mood === 'flee' || group.mood === 'guard';
  const haven = group.shape === 'rosette' ? group.centre : null;
  for (const m of group.members) {
    lookAround(m, dt, scene);
    m.calf?.update(dt, { danger: afraid, haven, resting: group.mood === 'rest', cruise: group.dash * 0.9, range: 0.4 });
  }
  if (isBound(group)) {
    // where the group is, for sound and sight
    group.centre.copy(group.members[0].body.position);
    group.speed = group.cruise;
  }
  talk(group, dt, scene);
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
  }
}

const frameOfGroup = { centre: null, heading: null, forward: null, up: null, rates: spin };
function ownFrame(group) {
  frameOfGroup.centre = group.centre;
  frameOfGroup.heading = group.heading;
  frameOfGroup.forward = group.forward;
  frameOfGroup.up = group.up;
  spin.set(-group.motion.lift, group.motion.yaw, group.motion.twist);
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
  group.velocity.copy(group.forward).multiplyScalar(group.cruise);
  group.speed = group.cruise;
}

/** small talk and breathing, only where you could notice it */
function talk(group, dt, scene) {
  if (group.far > 900) return;
  const { random, members } = group;
  const { events } = scene;
  if ((group.chatAt -= dt) < 0) {
    group.chatAt = group.mood === 'sing' ? random.span(5, 8) : group.mood === 'hunt' ? 20 : random.span(14, 38);
    const m = random.pick(members);
    // whoever hunts or hides keeps silent
    if (group.spec.voice !== 'none' && !['hunt', 'rest', 'flee'].includes(group.mood)) {
      m.sounding = 1.2;
      events.chat(m, group, group.mood === 'sing' ? 'song' : group.shape === 'dive' ? 'click' : 'call');
    }
  }
  if (group.spec.blowholes && (group.breathAt -= dt) < 0) {
    group.breathAt = random.span(12, 34);
    // a resting orca pod breathes as one
    if (group.species === 'orca' && group.mood === 'rest') for (const m of members) events.breathe(m.body);
    else events.breathe(random.pick(members).body);
  }
  for (const m of members)
    if (m.sign) {
      events.sign(m, group, m.sign);
      m.sign = '';
    }
}

/* ---------------------------------------------------------------- coming and going */
/** two groups of one species become one */
export function merge(a, b) {
  for (const m of b.members) {
    m.group = a;
    m.index = a.members.length;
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
    m.index = i;
  });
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
  const scene = {
    time: 0,
    world,
    events,
    eye: new Vector3(),
    player: null,
    calf: null,
    company: { length: 12, girth: 1.4, depth: 1.4, room: 1.4 },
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
    follow(dt, player, calf) {
      scene.time += dt;
      const { carrier, frame, company } = scene;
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
      company.length = player.length;
      company.girth = player.girth;
      company.depth = player.depth;
      company.room = player.girth + (calf ? 2 * calf.girth + 0.07 * player.length : 0);
    },
  };
  return scene;
}

/** when a sound made at `from` arrives there, or never */
export const arrival = (group, from, strength, time, speedOfSound) => {
  const d = group.centre.distanceTo(from);
  return d > HEARING[group.species] * strength ? Infinity : time + d / speedOfSound;
};
export { spinBody };
