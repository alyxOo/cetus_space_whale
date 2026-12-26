// How neighbours lie beside each other, in lanes, in pairs or in a ring: close enough to belong together, and so that fins and tails pass above and
// below each other.
import { abs, hypot, lerp, max, min, PI, sin } from '../../core/math.js';
import { createOutline, PART } from '../steering.js';

/** @import { Group } from './group.js' */

/** The first one swims in the middle, the others in turns on both sides of it: how many lanes away from the middle, and on which side (1 is left) */
export const rankOf = (slot) => (slot + 1) >> 1;
export const sideOf = (slot) => (slot % 2 ? 1 : -1);

/** from the middle of one to the middle of its neighbour, flank to flank with the free water they like */
export const spacing = ({ girth, gap }) => 2 * girth + gap;

/** Puts it side by side with the others. Where fins would meet, every other lane lies higher, and every other pair of lanes farther ahead */
export function putInLane({ lane, lift, L }, slot, place) {
  const k = sideOf(slot) * rankOf(slot);
  place.set(k * lane, (k & 1 ? 0.5 : -0.5) * lift, lift && (k & 2 ? 0.2 : -0.2) * L);
}
/** the same in no particular order. u, v, w: what is different about each of them */
export function putLoosely(group, { slot, u, v, w }, place) {
  const { L } = group;
  putInLane(group, slot, place);
  place.x *= 0.95 + 0.25 * u;
  place.y += (w - 0.5) * 0.7 * L;
  place.z += (v - 0.5) * 0.7 * L - rankOf(slot) * 0.35 * L;
}
/** each a little behind the one before */
export function putInPairs(group, { slot }, place) {
  putInLane(group, slot, place);
  place.z -= 0.45 * group.L * slot;
}
/** how wide a ring of n is in which neighbours swim this far apart */
export const ring = (n, apart) => (n > 1 ? apart / (2 * sin(PI / n)) : 0);

/**
 * takes the size of a group from its members, after somebody has come or gone
 * @param {Group} group
 */
export function measure(group) {
  const first = group.members[0].body;
  group.L = first.length;
  group.girth = first.girth;
  group.depth = first.depth;
  // the side of a mother with a calf is taken
  for (const { body, calf } of group.members) if (calf) group.girth = max(group.girth, body.girth + calf.animal.girth + 0.02 * body.length);
  fit(group);
}

const TRIES = 20;
/**
 * How far fins reach, and how two neighbours lie so that they keep their free water while fins and tails pass above and below each other.
 * It tries lanes from wide to narrow and takes the ones that come closest to the distance they like
 * @param {Group} group
 */
export function fit(group) {
  // bulls have the longer fins
  const { rest } = createOutline((group.members.find((m) => m.body.bull) ?? group.members[0]).body);
  const { girth, L } = group;
  const spare = 0.015 * L;
  group.fins = 0;
  for (let i = 0; i < rest.length; i += PART) group.fins = max(group.fins, rest[i + 3]);
  const wanted = spacing(group);
  const widest = max(wanted, min(1.5 * wanted, group.fins + girth));
  const narrowest = min((group.fins + girth + spare) / 2, wanted);
  let best = Infinity;
  for (let k = 0; k <= TRIES; k++) {
    const lane = lerp(widest, narrowest, k / TRIES);
    const lift = liftFor(rest, lane, spare);
    const off = abs(hypot(lane, lift) - wanted) + (lift && 0.2 * L * finsInTheWay(rest, lane, L));
    if (off < best) [best, group.lane, group.lift] = [off, lane, lift];
  }
}
/** how much higher a neighbour in the next lane has to swim, so that no part of it meets a part of the other. 0 if they pass side by side */
function liftFor(rest, lane, spare) {
  let lift = 0;
  for (let i = 0; i < rest.length; i += PART)
    for (let j = i || PART; j < rest.length; j += PART) {
      const reach = rest[i + 3] + rest[j + 3] + spare;
      if (lane > reach || abs(rest[i + 2] - rest[j + 2]) > rest[i + 5] + rest[j + 5]) continue;
      lift = max(lift, abs(rest[i + 1] - rest[j + 1]) + (rest[i + 4] + rest[j + 4]) * (1 - (lane / reach) ** 4) ** 0.25 + spare);
    }
  return lift;
}
/** The next but one swims at the same height again, a little ahead: how many fins would meet a tail there */
function finsInTheWay(rest, lane, L) {
  let count = 0;
  for (let i = 0; i < rest.length; i += PART)
    for (let j = 0; j < rest.length; j += PART)
      if (2 * lane < rest[i + 3] + rest[j + 3] && abs(rest[i + 2] - rest[j + 2] - 0.4 * L) < 0.9 * (rest[i + 5] + rest[j + 5])) count++;
  return count;
}
