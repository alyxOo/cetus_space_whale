// Where a group swims next: on along the ground of its planet, now and then below the surface of its sea, somewhere around its home, or, when it wants to see
// you, over to you.
import { Vector3 } from 'three';
import { clamp, cos, min, sin } from '../../core/math.js';
import { chooseDepth, isUnder, leapOf } from './depths.js';
import { begin } from './moods.js';
import { shapeOf } from './shapes.js';

/** @import { Group } from './group.js' */
/** @import { Scene } from './scene.js' */

/* what residents look for at home, see likes in social.js: a height above the usual ground in units, higher is better */
const TASTES = {
  /** the highest ground around */
  peak: (ground) => ground,
  /** where land and sea meet: the lowest place that is still land */
  shore: (ground, planet) => (ground > 0.5 ? -ground : -0.004 * planet.radius),
};
/** how far they turn to either side at most, in rad, and between how many places they choose */
const ANYWHERE = { bend: 0.9, looks: 1 };
const CHOOSY = { bend: 2.2, looks: 7 };
const LEG = [160, 420]; // units from one goal to the next
const LOW = [14, 26]; // units above the ground for those who feed there. How high they like it otherwise stands in social.js

const outward = new Vector3();
const side = new Vector3();
const athwart = new Vector3();
const spot = new Vector3();
const there = new Vector3();

/**
 * @param {Group} group
 * @param {Scene} scene
 */
export function chooseGoal(group, scene) {
  // whoever has noticed you leaves its meal at the ground, or it would hurry along down there and never get to you
  if (group.eager && shapeOf(group).low) begin(group, 'travel');
  const { home, mood, random } = group;
  const visits = group.restless <= 0 && !shapeOf(group).low && mood !== 'leave' && mood !== 'flee';
  if (visits && goToYou(group, scene)) return;
  if (home.body) return goOnRound(group, home.body, scene.world);
  random.ball(side).multiplyScalar(home.radius);
  side.y *= 0.5;
  group.goal.copy(home.position).add(side);
}

/** to where you will be in a moment. False if you are too far away from their home */
function goToYou(group, { player, carrier, planet: yours, world }) {
  const { goal, random, eager } = group;
  const { body, position, radius } = group.home;
  const atHome = body && player.position.distanceTo(body.position) < body.radius * 2.6 + 400;
  // whoever is on its way to you finds you anywhere
  const planet = atHome ? body : eager ? yours : null;
  if (!planet && !eager && (body || player.position.distanceTo(position) >= radius + 2500)) return false;
  goal.copy(player.position).addScaledVector(player.forward, 160).addScaledVector(carrier.velocity, 1.2);
  random.ball(side);
  if (!planet) {
    goal.add(side.multiplyScalar(140));
    return true;
  }
  // they come round to your side of the planet
  outward.copy(goal).sub(planet.position);
  // you may be down in a sea, and whoever wants to see you comes down there
  const isDeep = isUnder(world, player.position, planet);
  if (isDeep) group.dives = true;
  const height = clamp(outward.length() - planet.radius, isDeep ? -planet.deep : 30, planet.radius);
  outward.normalize();
  side.cross(outward).normalize();
  outward.addScaledVector(side, 110 / planet.radius).normalize();
  goal.copy(planet.position).addScaledVector(outward, planet.radius + height);
  return true;
}

/** on along the ground. Residents look around for what they like */
function goOnRound(group, planet, world) {
  const { random, social, centre, forward, goal } = group;
  const taste = group.own?.body === planet ? TASTES[social.likes] : undefined;
  const { bend, looks } = taste ? CHOOSY : ANYWHERE;
  // no lower than you can swim there yourself, see FLIGHT.minAltitude
  const height = (shapeOf(group).low ? random.span(...LOW) + group.depth : random.span(...social.height)) + 0.003 * planet.radius;
  outward.copy(centre).sub(planet.position).normalize();
  side.copy(forward).addScaledVector(outward, -forward.dot(outward));
  if (side.lengthSq() < 1e-4) side.set(outward.y, -outward.x, 0.01);
  side.normalize();
  athwart.crossVectors(outward, side);
  let most = -Infinity;
  for (let i = 0; i < looks; i++) {
    const turn = random.span(-bend, bend);
    const angle = min(0.8, random.span(...LEG) / (planet.radius + height));
    spot
      .copy(outward)
      .multiplyScalar(cos(angle))
      .addScaledVector(side, sin(angle) * cos(turn))
      .addScaledVector(athwart, sin(angle) * sin(turn))
      .normalize();
    there.copy(planet.position).addScaledVector(spot, planet.radius + height);
    const ground = height - world.altitude(there, planet);
    const score = taste ? taste(ground, planet) : 0;
    if (score <= most) continue;
    most = score;
    goal.copy(there).addScaledVector(spot, ground);
  }
  if (shapeOf(group).low || shapeOf(group).level) return;
  const depth = chooseDepth(group, planet, world, goal);
  if (depth === null) return;
  if (group.leaps) goal.copy(outward).addScaledVector(side, leapOf(group) / planet.radius);
  else goal.sub(planet.position);
  goal.setLength(planet.radius + depth).add(planet.position);
}
