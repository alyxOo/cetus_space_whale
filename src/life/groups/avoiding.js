// How they keep clear of each other, of you and of other groups. Bodies, fins, flukes and wings have their free water. Two that would come too close
// within the next seconds swerve early and softly, each its share. Whoever is too close already is moved apart, a little more firmly but never with a
// jump.
import { Vector3 } from 'three';
import { abs, max, min, sqrt } from '../../core/math.js';
import { lookAhead, PART, retrace, share } from '../steering.js';

/** @import { Outline } from '../steering/outline.js' */
/** @import { Group } from './group.js' */
/** @import { Member } from './member.js' */
/** @import { Scene } from './scene.js' */

/**
 * Whoever can give way: a member or a calf. The goals of everybody who comes close to it add up, in units a second
 * @typedef {{ dodgeGoal: Vector3, pushGoal: Vector3 }} Swimmer
 */

const LOOK = 2.4; // seconds they look ahead, and strangers farther than those who know each other
const LOOK_FAR = 3.6;
const CALM = 0.22; // seconds until two that are not in each other's way look at each other again
/**
 * Free water that two bodies want between them, in body lengths. Neighbours want a share of the gap they like, but no less and no more than this.
 * You get as much as one of them, or a share of your own length if that is more
 */
const SOFT = { gap: 0.45, least: 0.06, most: 0.6, you: 0.15, yourLength: 0.08, yourCalf: 0.08, calf: 0.12, calves: 0.1, touching: 0.01 };
/** the same for fins and tails. Whoever touches looks after its fins itself, see touching.js */
const FIRM = { usual: 0.015, calves: 0.05, touching: -1 };
/** and when two groups meet, in lengths of the smaller animals */
const STRANGERS = { soft: 0.3, firm: 0.05, calf: 0.2, calves: { soft: 0.1, firm: 0.03 } };

/* ---------------------------------------------------------------- two of them */
/** what two of them have to do: the way from the first to the second one, and how fast they have to part, early and softly or almost too late */
const meeting = { soon: false, way: new Vector3(), dodge: 0, push: 0 };
const apart = new Vector3();
const pace = new Vector3();
const aside = new Vector3();
/**
 * Will they come too close? Then either they stop coming closer, or they pass each other, whatever is less trouble. The result is reused
 * @param {Outline} a
 * @param {Outline} b
 * @param {number} soft   free water that the two bodies want, in units
 * @param {number} firm   the same for fins and tails
 * @param {number} look   seconds
 */
function foresee(a, b, soft, firm, look = LOOK) {
  const course = lookAhead(a, b, soft, firm, look);
  meeting.soon = course.when < Infinity;
  if (!meeting.soon) return meeting;
  const { way } = meeting;
  way.copy(course);
  pace.set(b.vx - a.vx, b.vy - a.vy, b.vz - a.vz);
  const closing = max(0, -pace.dot(way));
  let speed = 1.3 * closing * (1 - course.when / look) ** 1.5;
  const small = min(a.L, b.L);
  if (closing > 0.1 * small) {
    const miss = passBy(a, b, 0.03 * small);
    const detour = (1.4 * max(0, span(a, aside) + span(b, aside) + firm - miss)) / max(0.35, course.when);
    if (detour < closing) {
      way.copy(aside);
      speed = detour;
    }
  }
  meeting.dodge = speed + course.lack / 0.6;
  meeting.push = course.late * 6;
  return meeting;
}
/** On which side b would pass a, and how far beside it. Straight at each other: one above, one below */
function passBy(a, b, least) {
  apart.set(b.x - a.x, b.y - a.y, b.z - a.z);
  aside.copy(apart).addScaledVector(pace, -(apart.dot(pace) / pace.lengthSq()));
  const miss = aside.length();
  if (miss < least) aside.set(b.ux, b.uy, b.uz);
  else aside.set(aside.x / miss, aside.y / miss, aside.z / miss);
  return miss;
}
/** how far an outline reaches in one direction */
function span({ rx, ry, rz, ux, uy, uz, fx, fy, fz, size }, { x, y, z }) {
  const r = abs(x * rx + y * ry + z * rz);
  const u = abs(x * ux + y * uy + z * uz);
  const f = abs(x * fx + y * fy + z * fz);
  let most = 0;
  for (let i = 0; i < size.length; i += PART) {
    const round = sqrt((size[i + 3] * r) ** 2 + (size[i + 4] * u) ** 2 + (size[i + 5] * f) ** 2);
    most = max(most, abs(size[i + 1]) * u + abs(size[i + 2]) * f + round);
  }
  return most;
}

/**
 * Both swim aside, each its share. Returns the seconds until they have to look at each other again
 * @param {typeof meeting} meeting
 * @param {Swimmer | null} a  null for you and your calf: you do not make room
 * @param {Swimmer} b
 * @param {number} give       how much of the way falls to a, 0..1, the rest to b
 */
function giveWay({ soon, way, dodge, push }, a, b, give) {
  if (!soon) return CALM;
  a?.dodgeGoal.addScaledVector(way, -dodge * give);
  b.dodgeGoal.addScaledVector(way, dodge * (1 - give));
  if (push > 0) {
    a?.pushGoal.addScaledVector(way, -push * give);
    b.pushGoal.addScaledVector(way, push * (1 - give));
  }
  return 0;
}

/* ---------------------------------------------------------------- a whole group */
/**
 * Everybody looks around and swims out of the way of others
 * @param {Group} group
 * @param {Scene} scene
 */
export function makeRoom(group, dt, scene) {
  const { members } = group;
  const { time, outlines, stamp } = scene;
  retraceAll(group, dt);
  // you are quick, so nobody takes the eyes off you for long
  const close = group.far < 900;
  const watch = close && time >= group.watchAt;
  let calm = CALM * 0.4;
  for (let i = 0; i < members.length; i++) {
    const member = members[i];
    clearOfNeighbours(group, i, time);
    if (watch) calm = min(calm, clearOfYou(member, outlines));
    if (member.calf) clearOfCalf(member, close ? outlines : null);
  }
  if (watch) group.watchAt = time + calm;
  for (const other of scene.near) if (other !== group && other.stamp === stamp) meetGroup(group, other, time);
  group.stamp = stamp;
  for (const member of members) easeAside(member, dt);
}

/** all outlines as they are now, and where the middle of the group is and how far it reaches */
function retraceAll(group, dt) {
  const { members, middle } = group;
  middle.set(0, 0, 0);
  for (const member of members) {
    member.outline = retrace(member.outline, member.body, dt);
    if (member.calf) member.young = retrace(member.young, member.calf.animal, dt);
    middle.addScaledVector(member.body.position, 1 / members.length);
  }
  group.wide = group.L;
  for (const { body } of members) group.wide = max(group.wide, body.position.distanceTo(middle));
}

/** member i and all that come after it */
function clearOfNeighbours(group, i, time) {
  const { members, contact, gap, L } = group;
  const n = members.length;
  if (group.rests.length < n * n) group.rests = new Float32Array(n * n);
  const { rests } = group;
  const soft = max(SOFT.least * L, min(gap * SOFT.gap, SOFT.most * L));
  const a = members[i];
  for (let j = i + 1; j < n; j++) {
    const pair = i * n + j;
    if (time < rests[pair]) continue;
    const b = members[j];
    const touch = contact && ((contact.a === a && contact.b === b) || (contact.a === b && contact.b === a));
    const firm = touch ? FIRM.touching : FIRM.usual;
    rests[pair] = time + giveWay(foresee(a.outline, b.outline, touch ? SOFT.touching * L : soft, firm * L), a, b, 0.5);
  }
}

function clearOfYou(member, { you, young }) {
  const { contact, L } = member.group;
  const touch = contact && contact.b === member && !contact.a;
  const soft = touch ? SOFT.touching * L : max(SOFT.you * L, SOFT.yourLength * you.L);
  const firm = touch ? FIRM.touching : FIRM.usual;
  const calm = giveWay(foresee(you, member.outline, soft, firm * L), null, member, 0);
  return young ? min(calm, giveWay(foresee(young, member.outline, SOFT.yourCalf * L, FIRM.usual * L), null, member, 0)) : calm;
}

/**
 * Everybody makes room for the young, and they for each other
 * @param {Member} mother
 * @param {Scene['outlines'] | null} outlines  yours, if you are close
 */
function clearOfCalf(mother, outlines) {
  const { group, calf, young } = mother;
  const { L } = group;
  const softYoung = SOFT.calves * young.L; // between two of them
  const firmYoung = FIRM.calves * young.L;
  // whoever plays has to look out as well
  const give = calf.mode === 'beside' ? 0.25 : 0.55;
  for (const other of group.members) {
    if (other === mother) continue;
    const known = other === mother.former && group.clock < mother.formerUntil;
    giveWay(foresee(young, other.outline, (known ? SOFT.touching : SOFT.calf) * L, FIRM.usual * L), calf, other, give);
    if (other.index > mother.index && other.calf) giveWay(foresee(young, other.young, softYoung, firmYoung), calf, other.calf, 0.5);
  }
  if (!outlines) return;
  giveWay(foresee(outlines.you, young, SOFT.calves * L, FIRM.usual * L), null, calf, 0);
  if (outlines.young) giveWay(foresee(outlines.young, young, softYoung, firmYoung), null, calf, 0);
}

/**
 * two groups that pass through each other: the smaller an animal, the more it gives way
 * @param {Group} group
 * @param {Group} other
 */
function meetGroup(group, other, time) {
  // they have looked a moment ago and nobody was in the way
  if (time < group.passAt.get(other)) return;
  const reach = group.wide + other.wide + 2 * (group.L + other.L);
  const quick = group.speed + other.speed + 0.3 * (group.dash + other.dash);
  if (group.middle.distanceTo(other.middle) > reach + LOOK_FAR * quick) return;
  let calm = CALM;
  const small = min(group.L, other.L);
  const give = other.L / (group.L + other.L);
  const firm = STRANGERS.firm * small;
  const { calves } = STRANGERS;
  for (const a of group.members)
    for (const b of other.members) {
      const bodies = foresee(a.outline, b.outline, STRANGERS.soft * small, min(FIRM.usual * group.L, firm), LOOK_FAR);
      calm = min(calm, giveWay(bodies, a, b, give));
      if (a.calf) calm = min(calm, giveWay(foresee(a.young, b.outline, STRANGERS.calf * small, firm, LOOK_FAR), a.calf, b, 0.2));
      if (b.calf) calm = min(calm, giveWay(foresee(a.outline, b.young, STRANGERS.calf * small, firm, LOOK_FAR), a, b.calf, 0.8));
      if (a.calf && b.calf) giveWay(foresee(a.young, b.young, calves.soft * small, calves.firm * small), a.calf, b.calf, 0.5);
    }
  group.passAt.set(other, time + calm);
}

/** small steps toward what all of them have asked for, so that nobody ever jerks */
function easeAside({ group, dodge, dodgeGoal, push, pushGoal }, dt) {
  dodge.lerp(dodgeGoal.clampLength(0, 0.6 * group.dash), share(5, dt));
  push.lerp(pushGoal.clampLength(0, 1.2 * group.L), share(9, dt));
  dodgeGoal.set(0, 0, 0);
  pushGoal.set(0, 0, 0);
}
