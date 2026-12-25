// Wild groups: what happens to one of them in every frame, one thing after the other. What each of these things looks like stands in groups/, and
// this is the way in for the rest of the game. Nothing here draws, so the whole social life runs in node too (test/life-groups.test.mjs).
import { clamp, min } from '../core/math.js';
import { feeling, MANNERS } from './social.js';
import { join, listen, sayGoodbye } from './groups/answering.js';
import { makeRoom } from './groups/avoiding.js';
import { moveCalves } from './groups/calves.js';
import { carry, changeFrame, fallAsleep, wakeUp } from './groups/frame.js';
import { chooseGoal } from './groups/goals.js';
import { guide } from './groups/guiding.js';
import { lookAround } from './groups/looking.js';
import { attend, begin, isBound, isWithYou, pickMood } from './groups/moods.js';
import { TOO_FAST } from './groups/scene.js';
import { swimMember } from './groups/swimming.js';
import { talk } from './groups/talking.js';
import { work } from './groups/tasks.js';
import { keepTouch, planTouch } from './groups/touching.js';
import { keepTime, trade } from './groups/whims.js';

/** @import { Group } from './groups/group.js' */
/** @import { Scene } from './groups/scene.js' */

export { arrival, hear, repliers } from './groups/answering.js';
export { onCalf } from './groups/calves.js';
export { isUnder, lift } from './groups/depths.js';
export { settle } from './groups/frame.js';
export { createGroup } from './groups/group.js';
export { meet, merge, split } from './groups/meeting.js';
export { attend, begin, isBound, isWithYou } from './groups/moods.js';
export { measure } from './groups/neighbours.js';
export { createScene, TOO_FAST } from './groups/scene.js';
export { comeBack, sendOut } from './groups/tasks.js';

const NEAR = [1650, 1900]; // units from your eye, or from you: closer than this they swim one by one, farther than that they keep their places
const AWAY = { seconds: 25, units: 600 }; // whoever has said goodbye leaves you alone for that long and swims off so far at least
/** friends that come to see you again. chance: how often, looks: for how many seconds, joins: after how many they swim along, within: units */
const RETURNS = { chance: 0.5, looks: 12, joins: 7, within: 900 };

/**
 * One step of a group. The scene has to know already where you are, see createScene()
 * @param {Group} group
 * @param {Scene} scene
 */
export function updateGroup(group, dt, scene) {
  group.clock += dt;
  group.since += dt;
  group.restless -= dt;
  group.far = group.centre.distanceTo(scene.eye);
  // whoever is with you does not leave because the camera does, as in the finale
  const far = isWithYou(group) ? min(group.far, group.centre.distanceTo(scene.player.position)) : group.far;
  const near = far < NEAR[group.near ? 1 : 0];
  if (near && !group.near) wakeUp(group);
  group.near = near;

  listen(group, scene);
  if (isBound(group)) stayWithYou(group, scene);
  else if (!group.task) liveOn(group, scene);
  if (wantsToJoin(group, scene)) join(group, scene);
  rideAlong(group, dt, scene);
  if (group.reframe) changeFrame(group, scene);
  if (!isBound(group)) {
    if (group.task) work(group, dt, scene);
    else guide(group, dt, scene);
    if (group.reframe) return; // it has just turned to you
  }
  if (near) swimOneByOne(group, dt, scene);
  else moveTogether(group, scene);
}

/** they stay with you until the time is up, or until you are too fast for them */
function stayWithYou(group, scene) {
  const { mood, near, until } = group;
  if (mood === 'follow' && until === Infinity) return; // your grown young, who find you by themselves after a jump, see life/kin.js
  if (!near || (mood === 'follow' && scene.time > until)) sayGoodbye(group, scene);
  else if (mood !== 'follow' && (group.since > group.lasts || scene.carrier.speed > 2 * TOO_FAST)) {
    begin(group, 'travel');
    chooseGoal(group, scene); // on from here, and not back to where you were when they came
  }
}
/** their own day: when one mood is over the next one begins */
function liveOn(group, scene) {
  if (group.mood === 'leave') {
    // it stays a while where it went, until you call again or it comes back by itself
    if (group.since > AWAY.seconds && group.far > AWAY.units) begin(group, pickMood(group));
    return;
  }
  if (group.since <= group.lasts) return;
  const mayVisit = group.friend && group.restless <= 0 && group.far < RETURNS.within && scene.carrier.speed < TOO_FAST;
  if (mayVisit && group.random() < RETURNS.chance) attend(group, 'curious', RETURNS.looks);
  else begin(group, pickMood(group));
  chooseGoal(group, scene);
}
/** old friends that came to look at you swim along again without being asked */
const wantsToJoin = ({ mood, friend, since, species }, { player }) =>
  mood === 'curious' && friend && since > RETURNS.joins && MANNERS[feeling(species, player.species)].joins > 0;

/** which planet to keep off, and how much the water around you takes them along */
function rideAlong(group, dt, { planet, world, carrier }) {
  const bound = isBound(group);
  // the one you are at while it follows you, its own when it has left, and for a nomad whichever it passes
  if (bound) group.body = planet;
  else if (group.far > 1400) group.body = group.route ? world.nearest(group.centre) : (group.home.body ?? null);
  if (group.task) return; // its own frame carries it, see tasks.js
  // whoever lets go of you while you race through the open does not get dragged along
  group.carried = clamp(group.carried + (bound ? 0.75 + carrier.speed / 300 : -0.3 - carrier.speed / 900) * dt);
}

/** out of sight everybody keeps its place */
function moveTogether(group, scene) {
  const at = scene.near.indexOf(group);
  if (at >= 0) {
    scene.near.splice(at, 1);
    fallAsleep(group);
  }
  carry(group);
}

function swimOneByOne(group, dt, scene) {
  const { members } = group;
  const bound = isBound(group);
  const frame = bound ? scene.frame : group.frame;
  if (!scene.near.includes(group)) scene.near.push(group);
  if (group.contact) keepTouch(group, dt, scene);
  else if (!group.task && (group.touchAt -= dt) < 0) planTouch(group, scene);
  keepTime(group, dt);
  trade(group);
  for (const member of members) swimMember(member, dt, scene, frame);
  makeRoom(group, dt, scene);
  for (const member of members) lookAround(member, dt, scene);
  moveCalves(group, dt);
  if (bound) {
    // where the group is, for sound and sight, and where it is heading, for when it goes its own way again
    group.centre.copy(members[0].body.position);
    group.heading.copy(members[0].body.heading);
    group.axes();
    group.speed = group.cruise;
  }
  talk(group, dt, scene);
}
