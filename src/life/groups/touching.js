// Now and then two of them close the gap: a fin on a flank, or a belly along a back. It takes calm water and lasts some seconds.
import { Quaternion, Vector3 } from 'three';
import { abs, clamp, ease, lerp, max, sin, sqrt } from '../../core/math.js';
import { closeness, createOutline, PART } from '../steering.js';
import { changeMinder } from './calves.js';
import { isBound, moodOf } from './moods.js';
import { shapeOf } from './shapes.js';

/** @import { Body } from '../steering/ghost.js' */
/** @import { Frame } from './frame.js' */
/** @import { Group } from './group.js' */
/** @import { Member } from './member.js' */
/** @import { Scene } from './scene.js' */

/**
 * Two that touch without a fin that sinks into the other. b comes to the side of a, or to yours when a is null: flank to flank, one half a fin
 * farther ahead, so that each lays the tip of a fin under the belly of the other. Or it rubs: b lies on the upper flank of a, a little farther ahead
 * and rolled over, and slides along it with its belly.
 * @typedef {object} Contact
 * @property {Member | null} a
 * @property {Member} b
 * @property {boolean} rubs
 * @property {number} side    1: b is on the left of a, -1: on the right
 * @property {number} out     where b lies then, from the middle of a: to that side, up and ahead, in units
 * @property {number} up
 * @property {number} ahead
 * @property {number} far     how far to that side it was in the beginning
 * @property {number} near    how far it has come, 0..1
 * @property {number} takes   seconds for the way
 * @property {number} stays   seconds together
 * @property {boolean} leaves
 * @property {number} slide   seconds, runs the rubbing
 */

const EVERY = [7, 15]; // seconds from one attempt to the next
const STAYS = [5, 9]; // seconds
const NEW_MINDER = 0.3; // how often a calf changes to somebody else instead, if its kind does so
const CALM = 0.06; // rad/s: nobody touches in a turn that is sharper
const TOO_SHARP = 0.13; // and in one like this they let go again
const TOO_SHARP_FOR_YOU = 0.22;

const target = new Vector3();
const undo = new Quaternion();

/* ---------------------------------------------------------------- who touches whom */
/**
 * the time has come: do two of them want to?
 * @param {Group} group
 * @param {Scene} scene
 */
export function planTouch(group, scene) {
  const { random, social } = group;
  const { player } = scene;
  group.touchAt = random.span(...EVERY);
  if (social.calf?.minded && random() < NEW_MINDER) return changeMinder(group);
  if (isBound(group) && player.species === social.showsBellyTo) return showBelly(group);
  const withYou = group.mood === 'follow' && player.species === group.species;
  if (!withYou && !(moodOf(group).gentle && shapeOf(group).flanks)) return;
  // the frame of a group stands still while it swims in yours
  const isTurning = withYou ? scene.frame.rates.length() > TOO_SHARP_FOR_YOU : abs(group.motion.yaw) > CALM;
  if (random() > social.touch || isTurning) return;
  const [a, b] = withYou ? [null, closestToYou(group, player)] : closestTwo(group);
  if (b) group.contact = createContact(group, a, b, player);
}
function showBelly({ random, members }) {
  const member = random.pick(members);
  member.halves = member.halves ? 0 : random() < 0.5 ? 1 : -1;
}

/** mothers are busy, and so is whoever has an idea of its own */
const isFree = ({ calf, whim }) => !calf && !whim.lasts;
/** free water between two that swim side by side. Infinity if one is ahead of the other or above it */
function gapBeside(a, b, L) {
  if (abs(target.copy(b.position).sub(a.position).dot(a.forward)) > 0.6 * L) return Infinity;
  const { gap, x, y, z } = closeness(a, b);
  return abs(target.set(x, y, z).dot(a.up)) > 0.8 ? Infinity : gap;
}
function closestToYou({ members, L }, player) {
  let best = null;
  let least = 1.2 * L;
  for (const member of members) {
    const gap = isFree(member) ? gapBeside(player, member.body, L) : Infinity;
    if (gap < least) [best, least] = [member, gap];
  }
  return best;
}
function closestTwo({ members, L }) {
  let best = [null, null];
  let least = 1.2 * L;
  const free = members.filter(isFree);
  free.forEach((a, i) => {
    for (const b of free.slice(i + 1)) {
      const gap = gapBeside(a.body, b.body, L);
      if (gap < least) [best, least] = [[a, b], gap];
    }
  });
  return best;
}

/** @returns {Contact} */
function createContact(group, one, two, player) {
  const { random, L } = group;
  // whoever swims higher comes down to the other
  const above = one && target.copy(two.body.position).sub(one.body.position).dot(group.up) < -0.05 * L;
  const [a, b] = above ? [two, one] : [one, two];
  /** @type {Body} */
  const body = a ? a.body : player;
  target.copy(b.body.position).sub(body.position);
  const right = target.dot(body.right);
  const far = abs(right);
  const rubs = target.dot(body.up) > 0.12 * L || (group.social.touch > 0.6 && random() < 0.5);
  const rest = rubs
    ? onHerBack(body, b.body, a ? 0.035 * L : 0.06 * L, L)
    : atHerFlank(body, target.dot(body.forward), a ? 0.03 * L : 0.06 * L, L);
  return {
    a,
    b,
    rubs,
    side: right < 0 ? 1 : -1,
    ...rest,
    far,
    near: 0,
    // in a slow group it takes its time, or it would have to turn its nose at the other
    takes: max(4.2, (1.6 * abs(far - rest.out)) / (0.07 * L + 0.2 * (isBound(group) ? group.cruise : group.speed))),
    stays: random.span(...STAYS),
    leaves: false,
    slide: 0,
  };
}
/* where b lies then. spare: free water that stays between the skins. The second part of an outline is the side fin */
function onHerBack(a, b, spare, L) {
  const { rest } = createOutline(a);
  const thick = (a.girth + a.depth + b.girth + b.depth) / 2 + spare;
  return { out: 0.7 * thick, up: 0.72 * thick, ahead: rest[PART + 5] * 2 + 0.05 * L };
}
function atHerFlank(a, ahead, spare, L) {
  const { rest } = createOutline(a);
  const [reach, chord] = [rest[PART + 3], rest[PART + 5]];
  const wide = a.girth * sqrt(max(0, 1 - (rest[PART + 1] / a.depth) ** 2)); // half the width of a where its fins grow
  return { out: reach + wide + spare, up: 0, ahead: (ahead < 0 ? -1 : 1) * (chord * 2 + 0.04 * L) };
}

/* ---------------------------------------------------------------- while they touch */
/**
 * one step of a touch. It ends when its time is up, or in a turn
 * @param {Group} group
 * @param {Scene} scene
 */
export function keepTouch(group, dt, scene) {
  const { contact } = group;
  if (contact.a ? abs(group.motion.yaw) > TOO_SHARP : scene.frame.rates.length() > TOO_SHARP_FOR_YOU) contact.leaves = true;
  if (contact.near >= 1 && (contact.stays -= dt) < 0) contact.leaves = true;
  contact.near = clamp(contact.near + ((contact.leaves ? -1 : 1) * dt) / contact.takes);
  contact.slide += dt;
  if (contact.near > 0 || !contact.leaves) return;
  contact.b.halves = contact.b.close = 0;
  group.contact = null;
}

/**
 * moves the place of b, so that it first finds its height beside a, then comes close, stays a while and leaves the same way
 * @param {Member} member
 * @param {Vector3} place  where it would be otherwise, is changed
 * @param {Scene} scene
 * @param {Frame} frame
 */
export function closeGap(member, place, scene, frame) {
  const { contact, L } = member.group;
  const { a, b, side, rubs } = contact;
  if (member !== b && member !== a) return;
  member.keep = 3;
  if (member !== b) return;
  const { position, right, up, forward } = a ? a.body : scene.player;
  const beside = ease(contact.near * 1.6);
  const close = ease((contact.near - 0.4) / 0.6);
  member.close = beside;
  const slide = rubs ? 0.1 * L * sin(contact.slide * 0.7) * close : 0;
  target.copy(position);
  target.addScaledVector(right, -side * lerp(contact.far, contact.out, close));
  target.addScaledVector(up, contact.up);
  target.addScaledVector(forward, contact.ahead + slide);
  target.sub(frame.centre).applyQuaternion(undo.copy(frame.heading).invert());
  place.lerp(target, beside);
  member.halves = rubs && close > 0.25 ? -0.27 * side : 0;
}
