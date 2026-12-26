// The shapes in which a group works for you while it swims with you: round and round your food, tails first against it, in a whirl, round a hole in the ice, or
// upright over the place where small life gathers. And the one in which they swim through a swarm to eat themselves. Which of them belongs to whom stands in
// play/company/, how they get there and back in tasks.js.
import { Vector3 } from 'three';
import { abs, clamp, cos, floor, max, min, PI, sin, TAU } from '../../core/math.js';

/** @import { Group } from './group.js' */
/** @import { Shape } from './shapes.js' */

const CLOSEST = 1.45; // body lengths from one to the next on a ring
const QUICK = { turn: 0.8, dash: 0.55 }; // nobody swims round faster than with so much of its turn, or at so much of its hurried speed
const PASS = { row: 4, lane: 0.55, next: 1.35, wave: 0.12 }; // so many side by side through a swarm, and in lengths: free water from flank to flank, from one row to
// the next, and how far they rise and dive
const SLAPS = { every: 2.6, takes: 0.9 }; // seconds from the stroke of one tail to that of the next

/** how wide the ring is, so that everybody has room on it */
const wideOf = ({ task, members, L }) => max(task?.wide ?? 0, (members.length * CLOSEST * L) / TAU, 1.2 * L);
/** how fast one of them swims round there, in units a second */
const paceOf = ({ spec, dash }, r) => min(dash * QUICK.dash, spec.swim.turn * QUICK.turn * r);
/** where on the ring a member is. way: 1 to the left as seen from above, -1 to the right */
const angleOf = (group, slot, r, way) => (slot / group.members.length) * TAU + (way * group.clock * paceOf(group, r)) / r;
/** whose turn it is, and how far it is with it, 0..1. every: seconds */
function turnOf({ clock, members }, slot, { every, takes }) {
  const isMine = floor(clock / every) % members.length === slot;
  return isMine ? min(1, (clock % every) / takes) : 1;
}

const aside = new Vector3();
/**
 * When you come in they make way: whoever would be on your line moves away from it, to whichever side it is on. place: is changed
 * @param {import('./tasks.js').Task} task
 * @param {Vector3} place  seen from the frame of the group
 */
export function makeWay({ open, comes, clear }, place) {
  if (open < 0.01) return;
  aside.copy(place).addScaledVector(comes, -place.dot(comes));
  const far = aside.length();
  if (far > clear) return;
  if (far < 0.05 * clear) aside.set(-comes.y * comes.x, 1 - comes.y ** 2, -comes.y * comes.z).normalize();
  else aside.divideScalar(far);
  place.addScaledVector(aside, (clear - far) * open);
}

/** @type {Record<string, Shape>} */
export const HELPING = {
  // dolphins swim round a swarm at two heights, and one after the other darts along below it and drives it up. The last ones who stray come back that way
  roundup: {
    pace: 1,
    free: 0.35,
    turns: true,
    voice: 'click',
    put(group, member, place) {
      const { slot } = member;
      const r = wideOf(group);
      const a = angleOf(group, slot, r, 1);
      const p = turnOf(group, slot, { every: 1.7, takes: 1.7 });
      const dives = sin(p * PI);
      const side = slot % 2 ? 1 : -1;
      place.set(cos(a) * r * (1 - 0.35 * dives), side * 0.22 * r - 0.55 * dives * r, sin(a) * r * (1 - 0.35 * dives));
      member.sign = dives > 0.3 ? 'bubbles' : '';
    },
  },
  // orcas hang round a swarm with the tail toward it. One after the other strikes, and the others hold it together
  strike: {
    pace: 1,
    free: 0.2,
    turns: true,
    put(group, member, place) {
      const { slot } = member;
      const p = turnOf(group, slot, SLAPS);
      const near = sin(p * PI); // it backs up to them for the stroke
      const r = wideOf(group) + (0.75 - 0.45 * near) * group.L;
      const a = angleOf(group, slot, r, 0.4);
      const side = slot % 2 ? 1 : -1;
      place.set(cos(a) * r, side * 0.16 * r, sin(a) * r);
      member.face.set(cos(a), 0.25 * near, sin(a));
      member.back.set(0, 1, 0);
      member.hold = 0.9;
    },
  },
  // mantas in a chain that has closed into a ring, always anticlockwise seen from above, and each ring a little higher than the one before
  vortex: {
    pace: 1,
    free: 0.2,
    turns: true,
    put(group, member, place) {
      const { slot } = member;
      const r = wideOf(group);
      const a = angleOf(group, slot, r, -1);
      const climb = (slot / group.members.length - 0.5) * 0.6 + sin(group.clock * 0.5 + slot) * 0.08;
      place.set(cos(a) * r, climb * r, sin(a) * r);
      member.bite = 0.85;
    },
  },
  // narwhals round a hole in the ice, or where it is thin: heads together over it, as they do at a crack in winter
  watch: {
    pace: 1,
    free: 0.25,
    turns: true,
    put(group, member, place) {
      const { slot, u } = member;
      const r = wideOf(group) + 0.6 * group.L;
      const a = angleOf(group, slot, r, 0.25);
      place.set(cos(a) * r, (0.5 + 0.2 * sin(group.clock * 0.7 + u * 9)) * group.L, sin(a) * r);
      member.face.set(-cos(a), -0.45, -sin(a));
      member.back.set(-cos(a) * 0.45, 1, -sin(a) * 0.45);
      member.hold = 0.75;
    },
  },
  // to eat they swim right through a swarm, as many side by side as find room in it, and nobody at the same height as its neighbour. Those who strain the water
  // follow each other in a chain
  pass: {
    pace: 1,
    free: 0.2,
    turns: true,
    put(group, member, place) {
      const { slot, w } = member;
      const { L, members, spec } = group;
      const across = 2 * group.girth + PASS.lane * L;
      const inRow = spec.feeding === 'filter' ? 1 : clamp(floor((2 * (group.task?.wide ?? 0)) / across), 1, min(PASS.row, members.length));
      const row = floor(slot / inRow);
      const col = (slot % inRow) - (min(inRow, members.length - row * inRow) - 1) / 2;
      const high = (slot % 2 ? 0.5 : -0.5) * (inRow > 1 ? 0.35 : 0.1) + PASS.wave * sin(group.clock * 0.9 + w * 9);
      place.set(col * across, high * L, -(row * PASS.next + abs(col) * 0.2) * L);
    },
  },
  // a whale shark stands upright in the water over the place where small life gathers, and sucks it in. Beside it, so that your way in is free
  gather: {
    pace: 1,
    free: 0.15,
    turns: true,
    put(group, member, place) {
      const { slot } = member;
      const { L, clock } = group;
      const r = wideOf(group) + 0.35 * L;
      const a = member.start + slot * PI + clock * 0.12;
      place.set(cos(a) * r, 0.3 * L + sin(clock * 0.8) * 0.05 * L, sin(a) * r);
      member.face.set(-cos(a) * 0.35, 1, -sin(a) * 0.35);
      member.back.set(cos(a), 0.35, sin(a));
      member.hold = 1;
      member.bite = 0.5 + 0.5 * sin(clock * 1.4);
    },
  },
};
