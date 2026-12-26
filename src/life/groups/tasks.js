// Something that a group does for you while it swims with you: it leaves your side, works round a place in the world, for example a swarm, and comes back. For so
// long its places are measured in a frame of its own again, which hurries to that place. What they do there stands in helping.js, and why in play/company/.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { max, min, smoothstep } from '../../core/math.js';
import { share } from '../steering.js';
import { isUnder } from './depths.js';
import { begin } from './moods.js';
import { relax } from './shapes.js';

/** @import { Group } from './group.js' */
/** @import { Carrier, Scene } from './scene.js' */

/**
 * @typedef {object} Task
 * @property {string} shape   one of HELPING in helping.js
 * @property {Vector3} place  in the world. It may move, as the middle of a swarm does
 * @property {number} wide    radius of the ring that they swim there, in units
 * @property {number} open    0..1, how far they make way because you are coming in. Written here, as all that follows
 * @property {Vector3} comes  the way you come in, seen from their frame
 * @property {number} clear   and how far from it nobody is then, in units
 * @property {boolean} isAway they have left your side. Before that everybody keeps its place, or one of them would swim through you
 * @property {number} waits   seconds since they were called back while you were still in the middle of them, or null
 * @property {Carrier} carrier  how the frame moves, and the water in it: it takes them there as fast as you would, for on their own they are slower than you
 */

const HURRY = { most: 210, rate: 1.7 }; // units a second at which the frame gets there at most, and how much of the way in a second
const TURNS = 2.4; // how quickly it turns to the place and slows down, per second
const LEAVES = 2.2; // so many times the way out of your water in a second they are faster than you at first
const LEVELS = 1.6; // how quickly their ring lies level, per second
const MAKES_WAY = [0.9, 2.1]; // seconds until you are there: from the second on they begin to make way, at the first the way is free
const LOST = 700; // units: whoever is so far away from you comes back to you
const LEFT = { units: 120, speed: 110, carried: 300 }; // or if you are only so far beyond their ring, but dash off so fast. At `carried` you take them along at once
const LETS_OUT = 5; // seconds for which they wait at most until you have left the middle of them. Or they would swim through you on their way back

const way = new Vector3();
const up = new Vector3();
const ahead = new Vector3();
const side = new Vector3();
const level = new Quaternion();
const basis = new Matrix4();

/** whoever does something for you does nothing else meanwhile */
function drop(group) {
  if (group.contact) group.contact.b.close = 0;
  group.contact = null;
  for (const member of group.members) {
    relax(member);
    member.halves = member.gesture = 0;
    member.whim.lasts = member.whim.turns = 0;
  }
}

/**
 * They swim there and get to work, until somebody calls them back
 * @param {Group} group  it swims with you
 * @param {{ shape: string, place: Vector3, wide: number }} task
 * @param {Scene} scene
 */
export function sendOut(group, task, scene) {
  const { velocity, forward, speed } = scene.carrier;
  drop(group);
  // at first its frame is as fast as you, so nobody is jerked out of your water
  const carrier = {
    shift: new Vector3(),
    velocity: velocity.clone().multiplyScalar(group.carried),
    forward: forward.clone(),
    speed: speed * group.carried,
  };
  group.task = { ...task, open: 0, comes: new Vector3(0, 0, 1), clear: 0, isAway: false, waits: null, carrier };
  group.carried = 1;
  group.shape = task.shape;
  group.reframe = true;
  group.since = 0; // for some seconds they change places, so that nobody has to swim right across, see whims.js
}
/**
 * They come back to your side, as soon as you are out of the middle of them. atOnce: right now. carried: 0..1, how much you take them along already
 * @param {Group} group @param {boolean} [atOnce] @param {number} [carried]
 */
export function comeBack(group, atOnce = false, carried = 0) {
  if (!group.task) return;
  if (!atOnce) {
    // the swarm that they were at may turn up somewhere else now, and they stay where they are
    if (group.task.waits === null) Object.assign(group.task, { waits: 0, place: group.centre.clone() });
    return;
  }
  const { carrier } = group.task;
  drop(group);
  begin(group, 'follow', Infinity); // which forgets the task, and from now on their places are in your frame again
  // they go on as fast as they were, until the water around you takes them along again
  group.carried = carried;
  for (const { velocity } of group.members) velocity.addScaledVector(carrier.velocity, 1 - carried);
}

/** how close you are to swimming in, and where they have to make way */
function makeRoomFor({ task, order, L }, dt, { player, carrier, you }) {
  way.subVectors(task.place, player.position);
  const far = way.length() - task.wide;
  const fast = carrier.velocity.dot(way) / max(1e-3, way.length());
  const open = far < task.wide * 0.5 ? 1 : fast > 1 ? 1 - smoothstep(...MAKES_WAY, far / fast) : 0;
  task.open += (open - task.open) * share(4, dt);
  task.clear = you.room + 0.5 * you.fins + 0.7 * L;
  task.comes.copy(player.forward).applyQuaternion(level.copy(order).invert());
}

/** Some of them swim on your left and some on your right. So all of them get ahead of you first, and nobody has to swim through you. Changes `way` */
function leaveFirst({ task, centre, wide }, { player, carrier }) {
  if (task.isAway) return;
  const { forward, position, length } = player;
  const before = side.subVectors(centre, position).dot(forward);
  task.isAway = before > 0.5 * length + 0.7 * wide || side.length() > length + 2 * wide;
  if (!task.isAway) way.copy(forward).multiplyScalar(carrier.speed + LEAVES * (length + wide));
}

/**
 * Moves the frame of a group that works for you
 * @param {Group} group
 * @param {Scene} scene
 */
export function work(group, dt, scene) {
  const { task, centre, velocity, heading, order } = group;
  const { player, planet, world } = scene;
  const away = way.subVectors(player.position, centre).length();
  const { speed } = scene.carrier;
  const isLeft = away > task.wide + LEFT.units && speed > LEFT.speed && scene.carrier.velocity.dot(way) > 0.5 * speed * away;
  const isOut = task.waits !== null && ((task.waits += dt) > LETS_OUT || !task.isAway || away > task.wide + player.length + group.L);
  if (!group.near || away > LOST || isLeft || isOut) return comeBack(group, true, min(1, speed / LEFT.carried));
  const { carrier } = task;
  way.subVectors(task.place, centre);
  const left = way.length();
  way.multiplyScalar(min(HURRY.most, left * HURRY.rate) / max(left, 1e-3));
  leaveFirst(group, scene);
  carrier.velocity.lerp(way, share(TURNS, dt));
  carrier.speed = carrier.velocity.length();
  carrier.shift.copy(carrier.velocity).multiplyScalar(dt);
  if (carrier.speed > 1) carrier.forward.copy(carrier.velocity).divideScalar(carrier.speed);
  centre.add(carrier.shift);
  velocity.copy(carrier.velocity); // for whoever leaves from here
  group.speed = carrier.speed;
  group.dives = isUnder(world, task.place, planet);
  makeRoomFor(group, dt, scene);

  // it looks where it swims, and once it is there the ring lies level
  up.set(0, 1, 0);
  if (planet) {
    ahead.subVectors(centre, planet.position);
    const high = ahead.length() / planet.radius;
    up.lerp(ahead.normalize(), 1 - smoothstep(1.4, 2.2, high)).normalize(); // as for all wild groups, see guiding.js
  }
  group.ceiling.copy(up);
  ahead.copy(group.speed > group.L ? velocity : group.forward);
  ahead.addScaledVector(up, -ahead.dot(up));
  if (ahead.lengthSq() < 1e-4) ahead.crossVectors(up, player.right);
  ahead.normalize();
  side.crossVectors(up, ahead);
  level.setFromRotationMatrix(basis.makeBasis(side, up, ahead));
  heading.slerp(level, share(TURNS, dt));
  group.axes();
  if (task.isAway) order.slerp(level, share(LEVELS, dt));
  group.rates.set(0, 0, 0);
}
