// The frame in which the places of a group are measured. It has one of its own, and while it swims with you it uses yours. Here everybody finds its
// place again when that changes, when nobody has to look at them any longer, and when somebody does again.
import { Quaternion } from 'three';
import { stopTurning } from '../steering.js';
import { isBound } from './moods.js';
import { placeInShape } from './shapes.js';

/** @import { Vector3 } from 'three' */
/** @import { Group } from './group.js' */
/** @import { Member } from './member.js' */
/** @import { Scene } from './scene.js' */

/**
 * @typedef {object} Frame
 * @property {Vector3} centre
 * @property {Quaternion} heading  how the places are turned
 * @property {Vector3} rates       how fast that turns, about its own axes, in rad/s
 * @property {Vector3} up
 * @property {Quaternion} course   where the animals in it look. When a group turns the places follow a little later
 * @property {Vector3} ceiling     where their backs point
 */

const undo = new Quaternion();

/**
 * it swims along with the group as if it had never done anything else
 * @param {Member} member
 */
function swimAlong(member) {
  const { group } = member;
  member.velocity.copy(group.velocity);
  member.course.copy(group.forward);
  stopTurning(member.motion);
  member.outline = member.young = null;
}

/**
 * puts everybody where they belong at once, while nobody is watching
 * @param {Group} group
 */
export function settle(group) {
  group.order.copy(group.heading);
  group.rates.set(0, 0, 0);
  group.track.reset(group.centre, group.forward);
  group.members.forEach((member, i) => {
    member.slot = i;
    placeInShape(group, member, member.home);
    member.place.copy(member.home);
    member.pace.set(0, 0, 0);
    member.dodge.set(0, 0, 0);
    member.push.set(0, 0, 0);
    member.body.heading.copy(group.heading);
    swimAlong(member);
  });
  carry(group);
  for (const { calf } of group.members) calf?.reset();
}

/**
 * the cheap way to move a group that is far away: everybody keeps its place
 * @param {Group} group
 */
export function carry(group) {
  group.order.copy(group.heading);
  for (const { body, place, calf } of group.members) {
    body.position.copy(place).applyQuaternion(group.order).add(group.centre);
    body.heading.slerp(group.heading, 0.2);
    body.speed = group.speed;
    body.axes();
    calf?.carry();
  }
}

/** from here on somebody may see them: everybody swims by itself again */
export function wakeUp(group) {
  group.track.reset(group.centre, group.forward);
  group.members.forEach(swimAlong);
}
/** nobody sees them any more: everybody keeps the place where it is */
export function fallAsleep(group) {
  undo.copy(group.heading).invert();
  for (const { place, body } of group.members) place.copy(body.position).sub(group.centre).applyQuaternion(undo);
}

/**
 * your frame or its own: everybody starts from where it is
 * @param {Group} group
 * @param {Scene} scene
 */
export function changeFrame(group, scene) {
  group.reframe = false;
  const bound = isBound(group);
  if (!bound) centreOn(group);
  const { heading, centre } = bound ? scene.frame : group.frame;
  undo.copy(heading).invert();
  for (const { place, pace, course, body } of group.members) {
    place.copy(body.position).sub(centre).applyQuaternion(undo);
    pace.set(0, 0, 0);
    course.copy(group.forward);
  }
}

/** back in its own frame, the group begins where its animals are */
export function centreOn(group) {
  const { centre, members } = group;
  centre.set(0, 0, 0);
  for (const { body } of members) centre.add(body.position);
  centre.divideScalar(members.length);
  group.heading.copy(members[0].body.heading);
  stopTurning(group.motion);
  group.axes();
  group.order.copy(group.heading);
  group.rates.set(0, 0, 0);
  group.track.reset(centre, group.forward);
  group.velocity.copy(group.forward).multiplyScalar(group.cruise);
  group.speed = group.cruise;
}
