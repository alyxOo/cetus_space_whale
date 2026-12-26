// Where a swarm turns up: over the ground of the world you are close to, somewhat ahead of you, in the sea that you swim in, or in the cloud that you are in.
// Never far out in the empty dark.
import { cos, max, min, sin, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { waterAt } from '../sides.js';

const CLOSE = 1.5; // so many radii above its ground a world still has food for you
const AWAY = [260, 1000]; // units along the ground, counted from the point below you
const AHEAD = 0.75; // how much rather before you than behind you
const LOW = 34; // units above the ground, at least
/** The same in a sea, where nobody sees far. margin: units between a swarm and the floor or the surface, tries: so many places, for some lie on land */
const SEA = { away: [70, 380], margin: 21, tries: 6 };
const HEAT = 0.12; // so many radii above a star, at least
const HIGHER = { most: 250, share: 0.22, least: 30 }; // up to so many units above that, or less over a small world: this share of its radius
const APART = 200; // units from the eye in a cloud, at least
const LOOKS = 5; // so many places in a cloud are looked at

const up = v3();
const way = v3();
const spot = v3();

/** writes to out a place on the usual height of the ground, rather ahead of the eye than behind it, and to up the way away from there. away: units along the ground */
function alongGround(out, body, eye, forward, away) {
  const distance = up.subVectors(eye, body.position).length();
  up.divideScalar(distance);
  chance.ball(way).addScaledVector(forward, AHEAD);
  way.addScaledVector(up, -way.dot(up)).normalize();
  const angle = chance.span(away[0], away[1]) / distance;
  up.multiplyScalar(cos(angle)).addScaledVector(way, sin(angle));
  return out.copy(body.position).addScaledVector(up, body.radius);
}
/** somewhere between the floor and the surface of a sea. False if there is only land around */
function inSea(out, body, eye, forward) {
  for (let i = 0; i < SEA.tries; i++) {
    const heights = waterAt(body, alongGround(out, body, eye, forward, SEA.away), SEA.margin);
    if (!heights) continue;
    out.addScaledVector(up, chance.span(...heights));
    return true;
  }
  return false;
}
/** over the ground */
function overGround(out, body, eye, forward) {
  alongGround(out, body, eye, forward, AWAY);
  const lowest = body.kind === 'star' ? body.radius * HEAT : (body.ground?.(out) ?? 0) + LOW;
  out.addScaledVector(up, lowest + chance.span(0, max(HIGHER.least, min(HIGHER.most, body.radius * HIGHER.share))));
}

/** where its gas is thickest, out of a few places, and rather closer to the eye than anywhere in there */
function inCloud(out, world, cloud, eye) {
  let most = -1;
  for (let i = 0; i < LOOKS || most < 0; i++) {
    chance
      .ball(spot)
      .multiplyScalar(cloud.radius * 0.8)
      .add(cloud.position)
      .lerp(eye, chance.span(0, 0.6));
    if (spot.distanceToSquared(eye) < APART ** 2) continue;
    const thick = world.gasAt?.(spot) ?? 0;
    if (thick <= most) continue;
    most = thick;
    out.copy(spot);
  }
}

/**
 * Finds a place for a swarm and writes it to `out`. isDown: the eye is in a sea. Returns the world or the cloud to which it belongs, or null when there is only
 * empty space around
 */
export function findPlace(out, world, eye, forward, isDown = false) {
  const body = world.nearest(eye);
  if (isDown) return inSea(out, body, eye, forward) ? body : null;
  const height = body ? world.altitude(eye, body) : Infinity;
  if (body && height < body.radius * CLOSE) {
    overGround(out, body, eye, forward);
    return body;
  }
  const cloud = world.clouds.find((c) => c.position.distanceTo(eye) < c.radius * 1.4) ?? null;
  if (cloud) inCloud(out, world, cloud, eye);
  return cloud;
}
