// The shapes in which they feed: the bubble net of the humpbacks, the carousel of orcas and dolphins, the chain of the mantas and the others.
import { bump, cos, ease, floor, lerp, max, min, PI, sin, smoothstep, TAU } from '../../core/math.js';
import { putInLane, putInPairs, putLoosely, rankOf, ring, sideOf } from './neighbours.js';

/** @import { Shape } from './shapes.js' */

/** 0..1, how far it is in something that takes so many seconds and then begins again. early: some are ahead of the others */
const phase = (clock, seconds, early = 0) => ((clock + early * seconds) / seconds) % 1;
/** goes softly from one [time, value] to the next, first and last time included */
function through(p, marks) {
  let i = 1;
  while (p > marks[i][0]) i++;
  const [from, a] = marks[i - 1];
  const [to, b] = marks[i];
  return lerp(a, b, ease((p - from) / (to - from)));
}
/** how fast they swim round in a ring: no faster than they can turn */
const roundPace = ({ cruise, spec }, r, share) => min(cruise * share, 0.5 * spec.swim.turn * r);
/** everybody has a side to which it likes to roll */
const ownSide = (chance) => (chance > 0.5 ? 1 : -1);

/* the net of the humpbacks, how high and how wide it is in body lengths, from its beginning (0) to its end (1) */
const NET_HEIGHT = [
  [0, 0.2],
  [0.18, -2.4],
  [0.62, -1.6],
  [0.76, 1.7],
  [0.84, 1.5],
  [1, 0.2],
];
const netWidth = (packed) => [
  [0, 1.3],
  [0.18, 2.3],
  [0.62, 1.4],
  [0.74, packed],
  [0.8, packed + 0.1],
  [1, 1.3],
];

/** @type {Record<string, Shape>} */
export const FEEDING = {
  net: {
    pace: 0.1,
    free: 0.08,
    turns: true,
    begins: true,
    put(group, member, place) {
      // bubble net: down, a rising spiral of bubbles around the prey, then all at once up through the middle with open mouths
      const { L } = group;
      const { slot } = member;
      const n = group.members.length;
      const p = phase(group.clock, 27);
      // so close that the fins of one just pass the flank of the next, which rises a little before or after it
      const packed = n > 1 ? ring(n, group.fins + group.girth) / L + 0.03 : 0.1;
      const r = through(p, netWidth(packed));
      const y = through(p, NET_HEIGHT);
      const a = (slot / n) * TAU + TAU * 2 * smoothstep(0.06, 0.68, p);
      const late = n > 1 ? (slot === n - 1 && n % 2 ? 2 : slot % 2) * 0.36 * bump(p, 0.75, 0.12) : 0;
      place.set(cos(a) * r * L, (y - late) * L, sin(a) * r * L);
      member.back.set(cos(a), 0, sin(a));
      member.outward = p > 0.6 && p < 0.86;
      member.bite = p > 0.66 && p < 0.79 ? 1 : 0;
      member.sign = p > 0.2 && p < 0.62 && slot === 0 ? 'bubbles' : '';
    },
  },
  lunges: {
    pace: 1.1,
    free: 0.7,
    put(group, member, place) {
      putInPairs(group, member, place);
      const p = phase(group.clock, 18, member.u);
      place.z += group.L * 1.3 * bump(p, 0.1, 0.09);
      member.bite = p > 0.05 && p < 0.13 ? 1 : 0;
      // it rolls on its side to take the swarm, and back again
      member.halves = p > 0.04 && p < 0.24 ? 0.5 * ownSide(member.w) : 0;
    },
  },
  dive: {
    pace: 0.95,
    free: 1,
    low: true,
    voice: 'click',
    put(group, member, place) {
      putInLane(group, member.slot, place);
      place.z += (member.v - 0.5) * 1.2 * group.L;
      const p = phase(group.clock, 13, member.u);
      member.bite = p < 0.05 ? 0.5 : 0;
      member.sign = p > 0.95 ? 'buzz' : '';
    },
  },
  carousel: {
    pace: 0.12,
    free: 0.4,
    turns: true,
    put(group, member, place) {
      const { L, clock } = group;
      const n = group.members.length;
      const r = max(2 * L, (n * (1.15 * L + group.gap * 0.4)) / TAU);
      const a = (member.slot / n) * TAU + (clock * roundPace(group, r, 0.75)) / r;
      // one after the other darts through the middle and snaps
      const p = phase(clock, 4.5);
      const mine = floor(clock / 4.5) % n === member.slot && p < 0.6 ? sin((p / 0.6) * PI) : 0;
      const k = r * (1 - 0.86 * mine);
      place.set(cos(a) * k, sin(a * 2 + member.u) * 0.15 * L + mine * 0.3 * L, sin(a) * k);
      member.bite = mine > 0.8 ? 0.8 : 0;
    },
  },
  ranks: {
    pace: 1.1,
    free: 1,
    put(group, { slot, v }, place) {
      // hunters far apart on one front, all with the same heading
      const { L } = group;
      const x = sideOf(slot) * rankOf(slot) * (2 * group.girth + 2.6 * L);
      place.set(x, sin(group.clock * 0.13 + v * 9) * 0.3 * L, (v - 0.5) * 1.4 * L);
    },
  },
  cyclone: {
    pace: 0.1,
    free: 0.25,
    turns: true,
    put(group, member, place) {
      // a chain that has closed into a ring, always anticlockwise seen from above
      const { L, clock } = group;
      const n = group.members.length;
      const r = max(2 * L, (n * 1.75 * L) / TAU);
      const a = (member.slot / n) * TAU - (clock * roundPace(group, r, 0.7)) / r;
      place.set(cos(a) * r, -(member.slot % 3) * 0.3 * L + sin(clock * 0.3) * 0.2 * L, sin(a) * r);
      member.bite = 0.85;
    },
  },
  sweep: {
    pace: 0.85,
    free: 1,
    low: true,
    put(group, member, place) {
      const { L, clock } = group;
      const { u, v, w } = member;
      putInLane(group, member.slot, place);
      place.x += sin(clock * 0.8 + u * 6) * 0.3 * L;
      place.y += sin(clock * 0.21 + v * 9) * 0.1 * L;
      place.z = (v - 0.5) * 2 * L;
      const p = phase(clock, 16, w);
      member.halves = p < 0.2 ? 0.33 * ownSide(u) : 0;
      member.bite = p > 0.1 && p < 0.14 ? 0.7 : 0;
    },
  },
  sieve: {
    pace: 0.55,
    free: 0.6,
    put(group, member, place) {
      const { clock } = group;
      putLoosely(group, member, place);
      const p = phase(clock, 70);
      member.bite = p < 0.62 ? 0.8 + 0.2 * sin(clock * 0.6) : p > 0.66 && p < 0.92 ? 0.5 + 0.5 * sin(clock * 1.4) : 0;
      if (p > 0.66 && p < 0.94) {
        // stands upright in a dense cloud and pumps the water in
        member.face.set(0, 1, 0.25);
        member.back.set(0, 0.25, -1);
        member.hold = 1;
      }
    },
  },
  backs: {
    pace: 0.4,
    free: 1,
    low: true,
    put(group, member, place) {
      // narwhals work along the ground belly up, so that the tusk does not scrape
      const { u, v, w } = member;
      putInLane(group, member.slot, place);
      place.z = (v - 0.5) * 1.1 * group.L;
      member.halves = u < 0.85 ? ownSide(w) : 0;
      member.bite = sin(group.clock * 0.9 + u * 20) > 0.93 ? 0.6 : 0;
    },
  },
};
