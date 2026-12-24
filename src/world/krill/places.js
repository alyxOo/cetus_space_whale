// Where a swarm turns up: over the ground of the world you are close to, somewhat ahead of you, or in the cloud that you are in. Never far out in the
// empty dark.
import { cos, max, min, sin, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';

const CLOSE = 1.5; // so many radii above its ground a world still has food for you
const AWAY = [260, 1000]; // units along the ground, counted from the point below you
const AHEAD = 0.75; // how much rather before you than behind you
const LOW = 34; // units above the ground, at least
const HEAT = 0.12; // so many radii above a star, at least
const HIGHER = { most: 250, share: 0.22, least: 30 }; // up to so many units above that, or less over a small world: this share of its radius
const APART = 200; // units from the eye in a cloud, at least

const up = v3();
const way = v3();
const spot = v3();

/** over the ground. height: how far the eye is above it */
function overGround(out, body, eye, forward, height) {
  const distance = height + body.radius;
  up.subVectors(eye, body.position).divideScalar(distance);
  chance.ball(way).addScaledVector(forward, AHEAD);
  way.addScaledVector(up, -way.dot(up)).normalize();
  const angle = chance.span(...AWAY) / distance;
  up.multiplyScalar(cos(angle)).addScaledVector(way, sin(angle));
  out.copy(body.position).addScaledVector(up, body.radius);
  const lowest = body.kind === 'star' ? body.radius * HEAT : (body.ground?.(out) ?? 0) + LOW;
  out.addScaledVector(up, lowest + chance.span(0, max(HIGHER.least, min(HIGHER.most, body.radius * HIGHER.share))));
}

function inCloud(out, cloud, eye) {
  do {
    chance
      .ball(spot)
      .multiplyScalar(cloud.radius * 0.8)
      .add(cloud.position);
  } while (spot.distanceToSquared(eye) < APART ** 2);
  // rather closer to the eye than anywhere in there
  out.copy(spot).lerp(eye, chance.span(0, 0.6));
  if (out.distanceToSquared(eye) < APART ** 2) out.copy(spot);
}

/** Finds a place for a swarm and writes it to `out`. Returns false when there is only empty space around */
export function findPlace(out, world, eye, forward) {
  const body = world.nearest(eye);
  const height = body ? world.altitude(eye, body) : Infinity;
  if (body && height < body.radius * CLOSE) overGround(out, body, eye, forward, height);
  else {
    const cloud = world.clouds.find((c) => c.position.distanceTo(eye) < c.radius * 1.4);
    if (!cloud) return false;
    inCloud(out, cloud, eye);
  }
  return true;
}
