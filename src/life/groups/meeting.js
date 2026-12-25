// What happens when two wild groups meet: kin join, hunters are chased off, whoever is hunted flees. And how a group that has grown too large goes
// two ways.
import { floor, max } from '../../core/math.js';
import { feeling } from '../social.js';
import { centreOn } from './frame.js';
import { createGroup } from './group.js';
import { begin, isBound } from './moods.js';
import { measure } from './neighbours.js';

/** @import { Group } from './group.js' */
/** @import { Scene } from './scene.js' */

const NOTICES = 260; // units: closer than this two species react to each other
const CLOSE = 120; // and this close whoever is chased turns away
const FLEES = 10; // seconds that these moods last
const ON_GUARD = 16;
const WARY = 12;
const CHASES = 6; // seconds that they go on at least once they have begun

/**
 * How two wild groups treat each other when they meet. Called about once a second. Returns 'merge' if they want to become one, see merge()
 * @param {Group} a
 * @param {Group} b
 * @param {Scene} scene
 */
export function meet(a, b, scene) {
  if (isBound(a) && isBound(b)) return '';
  const far = a.centre.distanceTo(b.centre);
  if (a.species === b.species) return far < 70 + a.L * 2 && canMerge(a, b) ? 'merge' : '';
  if (far > NOTICES) return '';
  treat(a, b, far, scene);
  treat(b, a, far, scene);
  return '';
}
const canMerge = (a, b) => a.mood === 'travel' && b.mood === 'travel' && a.members.length + b.members.length <= a.social.largest * 1.5;

/** what the first group does when it meets the other one */
function treat(group, other, far, scene) {
  const tells = feeling(group.species, other.species);
  if (tells === 'flee' && group.mood !== 'flee') {
    group.from.copy(other.centre);
    begin(group, 'flee', FLEES);
    group.goal.copy(group.centre).multiplyScalar(2).sub(other.centre);
  } else if (isBound(group) || isBound(other)) return;
  else if (tells === 'guard' && group.mood !== 'guard') begin(group, 'guard', ON_GUARD);
  else if (tells === 'drive' && group.mood !== 'leave' && other.mood !== 'wary') chase(group, other, far, scene);
}
/** straight at them, until they turn away */
function chase(group, other, far, scene) {
  if (group.mood !== 'travel') begin(group, 'travel', CHASES); // whoever rests or eats hardly moves from its place
  group.goal.copy(other.centre);
  group.lasts = max(group.lasts, group.since + CHASES);
  if (far >= CLOSE) return;
  other.from.copy(group.centre);
  begin(other, 'wary', WARY);
  if (!scene.mayTalk(group)) return;
  scene.spoke(group);
  scene.events.chat(group.members[0], group, 'call');
}

/**
 * two groups of one species become one
 * @param {Group} a
 * @param {Group} b  has no members any more afterwards
 */
export function merge(a, b) {
  for (const member of b.members) {
    member.group = a;
    member.index = member.slot = a.members.length;
    a.members.push(member);
  }
  b.members = [];
  a.reframe = true;
  a.near ||= b.near;
  a.friend ||= b.friend;
  measure(a);
  return a;
}

/**
 * A group that has grown too large, or has been together long enough, goes two ways. Returns those who leave
 * @param {Group} group
 * @param {number} [count]  how many that are: the last ones who have come. Half of them if nobody says it
 */
export function split(group, count = floor(group.members.length / 2)) {
  const { members, species, home, seed, contact } = group;
  // two that touch let go of each other, or one would trail after the other into its new group
  if (contact) contact.b.close = contact.b.halves = 0;
  group.contact = null;
  const leaving = members.splice(members.length - count);
  // the new group is made with one animal, and those that leave take its place
  const other = createGroup({ species, count: 1, home, seed: (seed * 7 + leaving.length) | 0 });
  other.members = leaving;
  leaving.forEach((member, i) => {
    member.group = other;
    member.index = member.slot = i;
  });
  // the places that are left are filled in the old order
  [...members].sort((a, b) => a.slot - b.slot).forEach((member, i) => (member.slot = i));
  measure(group);
  measure(other);
  other.near = group.near;
  other.friend = group.friend;
  other.heading.copy(group.heading);
  other.axes();
  centreOn(other);
  begin(other, 'travel');
  other.reframe = true;
  // to the other side
  other.goal.copy(other.centre).addScaledVector(group.right, 220).addScaledVector(group.forward, 160);
  return other;
}
