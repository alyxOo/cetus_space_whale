// How the frame of a group that swims by itself gets to its goal: how fast, how far from the ground, and how a turn runs through all of them.
import { Quaternion, Vector3 } from 'three';
import { acos, clamp, damp, lerp, max, min, sin, smoothstep, sqrt } from '../../core/math.js';
import { feeling, MANNERS } from '../social.js';
import { share, steer } from '../steering.js';
import { isUnder, roomBelow } from './depths.js';
import { settle } from './frame.js';
import { chooseGoal } from './goals.js';
import { attend, begin } from './moods.js';
import { TOO_FAST } from './scene.js';
import { shapeOf } from './shapes.js';

/** @import { Group } from './group.js' */
/** @import { Scene } from './scene.js' */

const PACES = { wary: 1.8, leave: 1.4, rest: 0.4, longWay: 1.3 }; // compared with cruising
const LEAPS = 0.8; // the share of its hurried speed at which a group comes up out of the sea
const LONG_WAY = 700; // units: whoever has to go farther does not dawdle
const HURRY = 700; // units a second on top of that, where nobody sees them
const RESTLESS = [60, 120]; // seconds until they want to see you again after they have been close
const LOOKS = [13, 22]; // seconds that they look at you when they have come over

const aim = new Vector3(); // where they would like to swim
const outward = new Vector3();
const toGo = new Quaternion();

/**
 * moves the frame of a group that swims by itself. If they have come close enough to you they turn to you instead
 * @param {Group} group
 * @param {Scene} scene
 */
export function guide(group, dt, scene) {
  const { mood, cruise, motion } = group;
  if (isLostBelowIce(group, scene)) comeUpElsewhere(group, scene);
  aim.copy(group.goal).sub(group.centre);
  if (hasArrived(group)) {
    if (group.restless <= 0 && group.far < 500) group.restless = group.random.span(...RESTLESS);
    chooseGoal(group, scene);
    aim.copy(group.goal).sub(group.centre);
  }
  const left = aim.length();
  aim.divideScalar(max(left, 1e-3));
  let pace = usualPace(group, left);
  if (group.eager) {
    if (isWithYou(group, scene)) return turnToYou(group, scene);
    pace = comeOver(group, dt, scene, pace);
  }
  pace = outOfSight(group, left, pace);
  if (mood === 'flee' || mood === 'wary') swimAway(group, scene);
  keepOffGround(group, dt, scene.world, left);
  if (shapeOf(group).level) swimLevel(group);
  const most = (0.34 * group.spec.swim.turn * max(1, pace / cruise)) / sqrt(max(1, group.members.length / 4));
  motion.most = clamp(most, 0.08, mood === 'flee' ? 1.2 : 0.5);
  steer(group, motion, aim, group.ceiling, dt);
  group.speed = damp(group.speed, pace, mood === 'flee' || group.eager ? 1.8 : group.far > 2500 ? 3 : 0.5, dt);
  group.velocity.copy(group.forward).multiplyScalar(group.speed);
  group.centre.addScaledVector(group.velocity, dt);
  if (group.near) turnOrder(group, dt);
}
function hasArrived({ L, forward }) {
  const left = aim.length();
  return left < max(30, L * 2.5) || (left < 140 && aim.dot(forward) < 0);
}

/* ---------------------------------------------------------------- how fast */
/** left: how far it is to their goal. All paces are in units a second */
function usualPace(group, left) {
  const { mood, cruise, dash } = group;
  const { pace, still } = shapeOf(group);
  if (mood === 'flee') return dash;
  if (mood === 'wary') return cruise * PACES.wary;
  if (mood === 'leave') return lerp(cruise * PACES.leave, dash * 0.8, smoothstep(0, 5, group.since));
  if (group.leaps) return dash * LEAPS;
  if (still) return cruise * pace;
  const calm = cruise * pace * (mood === 'rest' ? PACES.rest : 1);
  return left > LONG_WAY ? max(calm, cruise * PACES.longWay) : calm;
}
/** Out of sight they travel between the worlds much faster, the faster the longer the way is, and slow down before they arrive */
function outOfSight({ far, cruise }, left, pace) {
  if (far <= 1500 || left <= 400) return pace;
  const least = max(pace, cruise);
  const faster = least * (1 + 30 * smoothstep(1500, 9000, far)) + smoothstep(1500, 6000, far) * min(max(HURRY, left * 0.012), left * 0.25);
  return min(faster, least + left * 0.35);
}

/* ---------------------------------------------------------------- they want to see you: quick until they are close */
/** they have been with you a moment ago, or they have not found you */
const hasLostInterest = (group) => group.restless > 0 || (group.far > 2600 && group.since > 20);
const isWithYou = (group, { carrier }) => !hasLostInterest(group) && group.far < 600 && carrier.speed < TOO_FAST;
/** from here on they keep up with you, some at your side, some at a distance */
function turnToYou(group, { player }) {
  const { random } = group;
  const tells = feeling(group.species, player.species);
  group.eager = false;
  group.restless = random.span(...RESTLESS);
  if (tells === 'flee' || tells === 'guard') {
    group.from.copy(player.position);
    return begin(group, 'wary', 12);
  }
  attend(group, tells === 'drive' || tells === 'hunt' ? tells : 'curious', random.span(...LOOKS));
}
function comeOver(group, dt, scene, pace) {
  if (hasLostInterest(group)) group.eager = false;
  else {
    const catchUp = scene.carrier.speed * 1.25 + (group.far - 300) * 0.25;
    pace = max(pace, clamp(catchUp, group.cruise * 1.5, 2 * TOO_FAST));
  }
  // once a second they look again where you are
  if ((group.aimIn -= dt) < 0) {
    group.aimIn = 1;
    chooseGoal(group, scene);
  }
  return pace;
}

/* ---------------------------------------------------------------- which way */
/** from where the danger was that frightened them, or from you if they fear you and you are closer */
function swimAway({ centre, from, species }, { player }) {
  const isYou = !MANNERS[feeling(species, player.species)].closer && centre.distanceTo(player.position) < centre.distanceTo(from);
  aim
    .copy(centre)
    .sub(isYou ? player.position : from)
    .normalize();
}

/** keeps them off the ground, and their bellies toward it */
function keepOffGround(group, dt, world, left) {
  const { body: planet, centre, ceiling } = group;
  ceiling.set(0, 1, 0);
  if (!planet) return;
  outward.copy(centre).sub(planet.position);
  const far = outward.length();
  outward.divideScalar(far);
  ceiling.lerp(outward, 1 - smoothstep(planet.radius * 1.4, planet.radius * 2.2, far)).normalize();
  if (far >= planet.radius * 2) return;
  const isIn = isUnder(world, centre, planet);
  const height = roomBelow(world, centre, planet, group.dives || group.leaps);
  const least = shapeOf(group).low ? 10 + group.depth : isIn || group.dives ? 14 + 0.6 * group.L : 24 + group.L;
  // whoever has nothing to do down there any more comes up
  if (isIn && !group.dives && !planet.ice) aim.addScaledVector(outward, 0.7).normalize();
  const lift = 1 - smoothstep(least * 0.7, least * 2, height);
  if (lift > 0) {
    const rises = aim.dot(outward);
    if (rises < 0.4 * lift) aim.addScaledVector(outward, 0.4 * lift - rises + lift * 0.5).normalize();
  }
  // around a planet, not through it
  const rises = aim.dot(outward);
  if (left > planet.radius * 0.5 && rises < -0.2 && height < planet.radius * 0.6) aim.addScaledVector(outward, -rises).normalize();
  if (height < least * 0.6) centre.addScaledVector(outward, (least * 0.6 - height) * share(1.5, dt));
}
/** you have left them behind below a shell of ice, and nobody sees them there */
const isLostBelowIce = ({ body, centre }, { world, eye }) =>
  !!body?.ice && isUnder(world, centre, body) && !isUnder(world, eye, body) && !!body.ground;
/** they have found a hole somewhere, far away from you */
function comeUpElsewhere(group, { eye }) {
  const { body: planet, centre, random, social } = group;
  outward.subVectors(eye, planet.position).normalize();
  random.ball(aim).normalize();
  aim.addScaledVector(outward, -aim.dot(outward)).normalize();
  outward.addScaledVector(aim, random.span(1.2, 2.2)).normalize();
  centre.copy(planet.position).addScaledVector(outward, planet.radius);
  centre.addScaledVector(outward, planet.ground(centre) + social.height[0]);
  group.dives = false;
  settle(group);
}
function swimLevel({ ceiling, forward }) {
  aim.addScaledVector(ceiling, -aim.dot(ceiling));
  if (aim.lengthSq() < 0.01) aim.copy(forward);
  aim.normalize();
}

/**
 * A turn runs through the group: every animal turns where it is, some sooner, some later, and only then the places follow.
 * Whoever swims far out never has to swing round faster than it can swim.
 */
function turnOrder(group, dt) {
  const { order, heading, rates } = group;
  toGo.copy(order).invert().multiply(heading);
  if (toGo.w < 0) toGo.set(-toGo.x, -toGo.y, -toGo.z, -toGo.w);
  const angle = 2 * acos(min(1, toGo.w));
  const most = (0.4 * max(group.speed, group.cruise * 0.35)) / max(group.wide, group.L);
  const rate = min(angle * 0.9, most);
  if (angle > 1e-4) {
    order.rotateTowards(heading, rate * dt);
    rates.set(toGo.x, toGo.y, toGo.z).multiplyScalar(rate / max(1e-5, sin(angle / 2)));
  } else rates.set(0, 0, 0);
  if (shapeOf(group).follows) group.track.move(group.centre, group.forward);
}
