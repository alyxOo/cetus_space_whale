// Where a school lives: near a world, a cloud or a landmark close to you, and in a sea while you swim in there. Out of sight it moves in, and then it wanders about.
import { clamp, max, v3 } from '../../core/math.js';
import { waterAt } from '../../world/sides.js';
import { gatheringPlace } from '../gathering.js';

const NEARBY = 2600; // units from the eye: around what lies closer than this a school may live
const AWAY = 1300; // along the ground of a planet it is lost from sight much earlier
const LOWEST = 26; // free water below a school
const HIGHEST = 220;
/** in a sea nobody sees farther than this, and a school keeps so many of its radii off the floor and the surface, for its fish swim out of its middle */
const SEA = { sight: 210, away: 520, margin: 0.9 };

const p = v3();
const q = v3();

/**
 * Whoever is far away from you, or lives nowhere, or on the other side of the surface of a sea, turns up somewhere closer. A school that finds no place lives
 * nowhere until it does. sides: see world/sides.js
 * @param {import('../shoals.js').Shoal} shoal
 */
export function moveCloser(shoal, eye, { world, landmarks, sides }) {
  const away = shoal.centre.distanceTo(eye);
  const farthest = shoal.isInSea ? SEA.away * 1.6 : shoal.place?.body ? AWAY : NEARBY;
  const isHere = away <= farthest && (shoal.place || away <= shoal.seen);
  if (isHere && !(shoal.place && sides.isHidden(shoal.centre))) return;
  shoal.isInSea = sides.isDown;
  shoal.place = moveIn(shoal, eye, world, gatheringPlace(world, landmarks, eye, NEARBY));
}
/** Puts a point into the water of a sea, as deep as it is or as deep as it may be. share: 0 at the floor to 1 at the surface. False if there is no room for a school */
function putInSea(point, { radius }, { body }, share) {
  q.copy(point).sub(body.position);
  const far = q.length();
  const heights = waterAt(body, point, SEA.margin * radius);
  if (!heights) return false;
  const [low, high] = heights;
  const height = share === undefined ? clamp(far - body.radius, low, high) : low + (high - low) * share;
  point.copy(body.position).addScaledVector(q, (body.radius + height) / far);
  return true;
}
/** lifts a point near a world until a school has free water below it, also over a mountain */
function clearGround(point, { radius }, world, body) {
  point.addScaledVector(q.copy(point).sub(body.position).normalize(), max(0, LOWEST + radius - world.altitude(point, body)));
}
/** puts a school close enough to a place to be met, but out of sight. Returns the place, or null if that did not work out */
function moveIn(shoal, eye, world, place) {
  if (!place) return null;
  const { random, isInSea } = shoal;
  if (isInSea && !place.body) return null;
  for (let i = 0; i < 12; i++) {
    random.ball(q);
    if (place.body) {
      // some way along the ground, at the height it likes
      p.copy(eye).sub(place.position).normalize();
      q.addScaledVector(p, -q.dot(p)).normalize();
      p.copy(eye)
        .addScaledVector(q, isInSea ? random.span(SEA.sight, SEA.away) : random.span(shoal.seen + 40, AWAY - 100))
        .sub(place.position)
        .normalize();
      p.multiplyScalar(place.radius + random.span(30, 170) + shoal.radius).add(place.position);
      // half of them close to the floor
      if (!isInSea) clearGround(p, shoal, world, place.body);
      else if (!putInSea(p, shoal, place, random() < 0.5 ? 0 : random())) continue;
    } else
      p.copy(q)
        .multiplyScalar(place.radius * 0.95)
        .add(place.position);
    const d = p.distanceTo(eye);
    if (!isInSea && (d < shoal.seen + 30 || d > (place.body ? AWAY : 2400))) continue;
    shoal.centre.copy(p);
    shoal.goal.copy(p);
    shoal.change = 0;
    return place;
  }
  return null;
}

/**
 * the next way of a school that lives somewhere
 * @param {import('../shoals.js').Shoal} shoal
 */
export function wander(shoal, world) {
  const { place, random } = shoal;
  const { shape, speed } = shoal.spec;
  const streams = shape === 'stream';
  shoal.change = random.span(12, 26);
  shoal.ballGoal = shoal.kind === 'sardine' ? (random() < 0.45 ? 1 : 0) : shape === 'cloud' && random() < 0.15 ? 0.7 : 0;
  // a stream swims on, more or less the way it came. The others stay where they are for a while
  random.ball(q);
  if (streams) q.addScaledVector(shoal.heading, 0.7);
  shoal.goal.copy(shoal.centre).addScaledVector(q.normalize(), streams ? speed * 34 : random.span(5, 40));
  if (shoal.isInSea) {
    // where there is no room it turns round
    if (!putInSea(shoal.goal, shoal, place)) shoal.goal.copy(shoal.centre).addScaledVector(shoal.heading, -speed * 20);
  } else if (place.body) {
    const lowest = LOWEST + shoal.radius;
    p.copy(shoal.goal).sub(place.position);
    const high = clamp(p.length() - place.radius, lowest, HIGHEST);
    p.normalize()
      .multiplyScalar(place.radius + high)
      .add(place.position);
    clearGround(p, shoal, world, place.body);
    shoal.goal.copy(p);
  } else if (shoal.goal.distanceTo(place.position) > place.radius) shoal.goal.lerp(place.position, 0.5);
}
