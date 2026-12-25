// The shapes in which a group swims while it is among itself: lanes, chains, wheels, balls. Which one belongs to which mood stands in social.js,
// those in which they feed in feeding.js, and those in which they do something for you in helping.js.
import { cos, floor, max, sin, sqrt, TAU } from '../../core/math.js';
import { NOSE } from '../steering.js';
import { FEEDING } from './feeding.js';
import { HELPING, makeWay } from './helping.js';
import { putInLane, putInPairs, putLoosely, rankOf, ring, spacing } from './neighbours.js';

/** @import { Vector3 } from 'three' */
/** @import { Group } from './group.js' */
/** @import { Member } from './member.js' */

/**
 * @typedef {object} Shape
 * @property {number} pace           speed of the whole group, compared with cruising
 * @property {number} free           how much everybody swims for itself: 1 as much as its kind likes, 0 not at all
 * @property {boolean} [low]         they feed at the ground
 * @property {boolean} [still]       they stay where they are, however far they still have to go
 * @property {boolean} [turns]       the places themselves swim round
 * @property {boolean} [led]         the first place belongs to a mother with her calf or to the largest
 * @property {boolean} [level]       the frame stays level, whatever they do in it
 * @property {boolean} [needsTwo]    one alone swims loosely instead
 * @property {boolean} [flanks]      neighbours lie flank to flank, so two of them may touch
 * @property {boolean} [follows]     they swim along the way of the first one
 * @property {boolean} [begins]      it tells a story from its beginning, so its clock starts again
 * @property {boolean} [shelters]    the young are safe in the middle
 * @property {string} [voice]        what they say in it instead of a call
 * @property {(group: Group, member: Member, place: Vector3) => void} put  writes the place of a member in the frame of its group: x to the left,
 *   y up, z ahead. It may also ask for a pose: face and back say where nose and back point when it hardly moves, hold: how strictly, 0..1,
 *   halves: how far it lies turned about its own axis, 1 is on its back, bite: how far the mouth opens
 */

const GOLDEN = 2.39996; // rad. Turned by this much, one after the other, points cover a ball evenly

/** @type {Record<string, Shape>} */
export const SHAPES = {
  /* ---------------------------------------------------------------- on their way */
  loose: { pace: 1, free: 1, flanks: true, put: putLoosely },
  pair: { pace: 1, free: 1, put: putInPairs },
  abreast: {
    pace: 1,
    free: 0.8,
    flanks: true,
    put(group, { slot }, place) {
      const { L, clock } = group;
      const rank = rankOf(slot);
      putInLane(group, slot, place);
      place.z -= 0.1 * L * rank;
      // at rest they rise and dive as one, each a moment after its neighbour
      if (group.mood === 'rest') place.y += 0.3 * L * sin(clock * 0.42 - rank * 0.3 - (slot % 2) * 0.15);
    },
  },
  band: {
    pace: 1,
    free: 0.8,
    put(group, { slot, rhythm }, place) {
      const { L } = group;
      const row = floor(slot / 3);
      const k = slot % 3;
      const w = spacing(group);
      place.x = (k === 1 ? w : k === 2 ? -w : 0) + (row % 2 ? 0.5 * w : 0);
      place.z = -row * 1.05 * L - k * 0.12 * L;
      // everybody rises and dives in its own rhythm, two neighbours often in the same one
      place.y = ((row + k) % 2 ? 0.5 : -0.5) * 0.4 * L + 0.4 * L * sin(rhythm);
    },
  },
  tight: {
    pace: 1,
    free: 0.8,
    led: true,
    needsTwo: true,
    flanks: true,
    put(group, { slot, v }, place) {
      const { L } = group;
      const others = group.members.length - 1;
      if (slot === 0) {
        place.set(0, 0, 0.2 * L);
        return;
      }
      const a = ((slot - 1) / others) * TAU;
      const r = max(spacing(group), ring(max(3, others), spacing(group)));
      place.set(cos(a) * r, sin(a) * r * 0.75, (v - 0.5) * 0.7 * L);
    },
  },
  train: {
    pace: 1,
    free: 0.4,
    follows: true,
    put(group, { slot }, place) {
      const { L, clock } = group;
      const side = sin(clock * 0.35 - slot * 0.5) * 0.3 * L;
      place.set(side, slot * 0.14 * L + sin(clock * 0.5 - slot * 0.6) * 0.15 * L, -slot * (L + group.gap));
      group.track.bend(place, group.frame);
    },
  },
  school: {
    pace: 1,
    free: 1,
    led: true,
    put(group, { slot }, place) {
      // the biggest in the middle, the others on shells around it, which slowly turn
      const r = spacing(group) * Math.cbrt(slot) * 0.95;
      const c = slot ? 1 - (2 * (slot - 0.5)) / (group.members.length - 1) : 0;
      const s = sqrt(max(0, 1 - c * c));
      const a = slot * GOLDEN + group.clock * 0.02;
      place.set(r * s * cos(a), r * c * 0.7, r * s * sin(a) * 1.3);
    },
  },

  /* ---------------------------------------------------------------- at rest and close to each other */
  logs: {
    pace: 0.1,
    free: 0.4,
    still: true,
    flanks: true,
    put(group, { slot, u, v }, place) {
      const { L } = group;
      putInLane(group, slot, place);
      place.y += sin(group.clock * 0.25 + u * 6) * 0.05 * L;
      place.z += (v - 0.5) * 0.4 * L;
    },
  },
  upright: {
    pace: 0.03,
    free: 0.25,
    still: true,
    level: true,
    put(group, member, place) {
      const { L, clock } = group;
      const { u, v, w } = member;
      const n = group.members.length;
      const a = (member.slot / n) * TAU;
      const r = ring(n, spacing(group));
      place.set(cos(a) * r, (v - 0.5) * 0.5 * L + sin(clock * 0.18 + u * 6) * 0.06 * L, sin(a) * r);
      member.face.set(0.09 * sin(clock * 0.09 + w * 9), 1, 0.09 * cos(clock * 0.11 + u * 9));
      const turn = member.start + 0.5 * sin(clock * 0.05 + v * 9);
      member.back.set(cos(turn), 0, sin(turn));
      member.hold = 1;
    },
  },
  close: {
    pace: 0.16,
    free: 0.45,
    needsTwo: true,
    flanks: true,
    put(group, { slot, v }, place) {
      const { L, clock } = group;
      putInLane(group, slot, place);
      place.y += sin(clock * 0.2 + slot * 2) * 0.2 * group.depth;
      place.z += (v - 0.5) * 0.2 * L + sin(clock * 0.13 + slot * 1.7) * 0.08 * L;
    },
  },
  singer: {
    pace: 0.02,
    free: 0,
    still: true,
    level: true,
    put(group, member, place) {
      // a lone male hangs still, head down, and sings
      place.set(0, sin(group.clock * 0.12) * 0.08 * group.L, 0);
      member.face.set(0, -0.72, 0.69);
      member.back.set(0, 0.69, 0.72);
      member.hold = 1;
    },
  },

  ...FEEDING,
  ...HELPING,

  /* ---------------------------------------------------------------- at play, and in danger */
  stack: {
    pace: 0.7,
    free: 0.12,
    put(group, { slot }, place) {
      // piggyback: up to four on top of each other, so far apart that no wing beats into the next one
      const { L, clock } = group;
      const layer = slot % 4;
      const pile = floor(slot / 4);
      const x = pile * (2 * group.girth + 0.5 * L) + sin(clock * 0.3 + pile) * 0.1 * L;
      place.set(x, layer * (2 * group.depth + 0.4 * L), -layer * 0.16 * L + sin(clock * 0.21) * 0.1 * L);
    },
  },
  somersault: {
    pace: 0.15,
    free: 0.2,
    turns: true,
    put(group, member, place) {
      const r = 1.05 * group.L;
      const a = group.clock * 1.15 * (0.9 + 0.2 * member.v) + member.u * TAU;
      putInLane(group, member.slot, place);
      place.y -= cos(a) * r;
      place.z = sin(a) * r;
      member.back.set(0, cos(a), -sin(a));
      member.loops = true;
      member.bite = 0.8;
    },
  },
  rosette: {
    pace: 0.02,
    free: 0.12,
    level: true,
    needsTwo: true,
    shelters: true,
    put(group, member, place) {
      // heads together, tails outward, the young in the middle
      const { L, fins } = group;
      const n = group.members.length;
      const a = (member.slot / n) * TAU;
      const r = max(L * (NOSE + 0.3), 0.2 * L + ring(n, 2 * (fins + 0.03 * L)));
      place.set(cos(a) * r, 0, sin(a) * r);
      member.face.set(-cos(a), 0, -sin(a));
      member.back.set(0, 1, 0);
      member.hold = 1;
    },
  },
};

/** @param {Group} group */
export const shapeOf = (group) => SHAPES[group.shape];

/**
 * nobody asks it for a pose, its mouth is closed
 * @param {Member} member
 */
export function relax(member) {
  member.hold = 0;
  member.loops = member.outward = false;
  member.bite = 0;
  member.sign = '';
}

/**
 * where a member belongs in the shape of its group, seen from the frame of the group, and the pose it takes there
 * @param {Group} group
 * @param {Member} member
 * @param {Vector3} place  is written
 */
export function placeInShape(group, member, place) {
  relax(member);
  shapeOf(group).put(group, member, place);
  if (group.task) makeWay(group.task, place);
}
