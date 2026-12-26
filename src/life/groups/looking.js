// What an animal looks at: whoever just made a sound comes first, then you, your young, its own young, its neighbours.
import { isBound } from './moods.js';
import { otherThan } from './member.js';

/** @import { Vector3 } from 'three' */
/** @import { Member } from './member.js' */
/** @import { Scene } from './scene.js' */

const LOOKS = [1.6, 5]; // seconds at one thing
const LOUD = 40; // it turns its eyes to a sound from this many of its lengths away
/** how often it looks at you, 0..1: while they swim with you, and when you only come by */
const AT_YOU = { bound: 0.62, near: 0.5 };
const AT_YOUR_CALF = 0.16;
const NOWHERE = 0.05;

/**
 * @param {Member} member
 * @param {Scene} scene
 */
export function lookAround(member, dt, scene) {
  member.lookFor -= dt;
  if (member.lookFor > 0) return;
  member.lookFor = member.group.random.span(...LOOKS);
  member.body.look = isLoud(member, scene) ? scene.loud.animal.position : pickSight(member, scene);
}

const isLoud = ({ body }, { loud, time }) =>
  loud.until > time && loud.animal && loud.animal !== body && body.position.distanceTo(loud.animal.position) < LOUD * body.length;

/** @returns {Vector3 | null} */
function pickSight(member, { player, calf }) {
  const { group, body } = member;
  const far = body.position.distanceTo(player.position);
  const you = isBound(group) ? AT_YOU.bound : far < 14 * body.length + player.length * 2 ? AT_YOU.near : 0;
  const k = group.random();
  if (k < you) return player.position;
  if (calf && k < you + AT_YOUR_CALF && far < 200) return calf.position;
  if (k >= 1 - NOWHERE) return null;
  if (member.calf) return member.calf.animal.position;
  return group.members.length > 1 ? otherThan(member).body.position : null;
}
