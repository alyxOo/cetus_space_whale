// Where the animals may swim near a world that one can dive into. Whoever is with you goes where you go, wild groups dive now and then and come up again
// with a leap, and everybody else stays above the surface. Nobody gets into the ground, into the floor of a sea or into the ice over it.
import { Vector3 } from 'three';
import { max, min, smoothstep } from '../../core/math.js';
import { share } from '../steering.js';

/** @import { Group } from './group.js' */
/** @import { Member } from './member.js' */
/** @import { Scene } from './scene.js' */

/**
 * A dive of a wild group. chance: how often it goes under when it looks for the next place to swim to, stays: and how often it goes on down there. deep: how
 * far down, as shares of the free water, leaps: how far ahead and how high it comes up with a leap, in lengths, again: how often it falls back in right after it
 */
const DIVES = { chance: 0.3, stays: 0.45, deep: [0.12, 0.6], leaps: { ahead: 5, high: [1.1, 2] }, again: 0.35 };
/** How often it comes up that way, for those that do not do so every time: a blue whale hardly ever breaches, and the other three stay in the water */
const LEAPS = { bluewhale: 0.15, narwhal: 0, whaleshark: 0, hammerhead: 0 };
const CROSSES = 0.4; // so many depths of a body it has to be beyond the surface, and it has gone through
const HOLE = { over: 0.45, beyond: 2.5 }; // radii of a hole from its middle, and it may go through. So many depths of a body behind the ice it has got through

const up = new Vector3();
const axis = new Vector3();
const spot = new Vector3();

/** is this place below the surface of a sea, in the clouds of a giant or below a shell of ice? */
export const isUnder = (world, place, planet) => !!planet && (world.sunk?.(place, planet) ?? -Infinity) > 0;
/** units between a place and what stops an animal below it: the ground or the water, and for whoever dives or is in there already the floor */
export const roomBelow = (world, place, planet, dives) =>
  world.clearance && (dives || isUnder(world, place, planet)) ? world.clearance(place, planet) : world.altitude(place, planet);

/** close to the ground nobody sinks any further, and whoever is too low already rises softly. Below a shell of ice it is held down as well */
export function keepOff({ body, velocity }, planet, world, dt, dives) {
  const { position, depth } = body;
  const high = roomBelow(world, position, planet, dives);
  const least = depth * 1.2 + 3;
  up.copy(position).sub(planet.position).normalize();
  if (high < least * 3) {
    const rises = velocity.dot(up);
    // so much of it is left after a sixtieth of a second
    if (rises < 0) velocity.addScaledVector(up, -rises * (1 - smoothstep(least * 1.2, least * 3, high) ** (60 * dt)));
    if (high < least * 1.5) position.addScaledVector(up, (least * 1.5 - high) * share(high < 0 ? 12 : 1.5, dt));
  }
  if (!planet.ice || !world.headroom) return;
  const free = world.headroom(position, planet) - depth * 1.3;
  if (free < 0) position.addScaledVector(up, free * share(12, dt));
}
/** The same for a body that somebody carries along, such as a calf: it is there at once */
export function lift(body, planet, world) {
  if (!world.exactRoom) return;
  const { position, depth } = body;
  up.copy(position).sub(planet.position).normalize();
  const high = world.exactRoom(position, planet) - depth;
  if (high < 0) position.addScaledVector(up, -high);
  const free = (world.headroom?.(position, planet) ?? Infinity) - depth;
  if (free < 0) position.addScaledVector(up, free);
}

/**
 * tells when an animal has gone through the surface, for the splash
 * @param {Member} member @param {any} planet @param {Scene} scene
 */
export function watchSurface(member, planet, { world, events }) {
  if (!world.sunk || !planet.deep) return;
  const { body, velocity } = member;
  const deep = world.sunk(body.position, planet);
  if (deep === -Infinity || deep * (member.isUnder ? 1 : -1) > -CROSSES * body.depth) return;
  member.isUnder = !member.isUnder;
  up.copy(body.position).sub(planet.position).normalize();
  events.splash?.(body, planet, { isIn: member.isUnder, speed: Math.abs(velocity.dot(up)) });
}

/* ---------------------------------------------------------------- wild groups dive and leap */
/** so far apart are the floor or the ice and the middle of a group, in units */
const keeps = ({ L, depth }) => 14 + 0.6 * L + depth;
/**
 * How high the next place lies to which a wild group swims, in units above the radius of its planet, or null, if it stays above the water. there: a place
 * straight above it. isBusy: it has something to do up there, such as eating or sleeping
 * @param {Group} group
 */
export function chooseDepth(group, planet, world, there, isBusy = false) {
  const { random, L, wide, depth, centre, dives, leaps, species } = group;
  const { deep, ice, wake, radius } = planet;
  group.dives = group.leaps = false; // whatever it did until now is over, also when it has come to a world without a sea
  if (!deep || !(wake >= 1) || !world.clearance) return null;
  const wasDown = dives || isUnder(world, centre, planet);
  const fallsBack = leaps && random() < DIVES.again;
  up.copy(there).sub(planet.position).normalize();
  spot.copy(planet.position).addScaledVector(up, radius + (ice ? planet.roof : 0));
  const water = min(world.clearance(spot, planet) - keeps(group), deep * 0.7); // so far down it may go
  if (ice) {
    // nobody dives in there, but whoever has come along with you stays below the ice until it finds a way out
    if (!wasDown) return null;
    group.dives = true;
    return planet.roof - keeps(group) - max(0, water - keeps(group)) * random();
  }
  if (isBusy) return null;
  group.dives = water > L + depth && (fallsBack || random() < (wasDown ? DIVES.stays : DIVES.chance));
  if (group.dives) return -max(0.6 * L + depth, water * random.span(...DIVES.deep));
  if (!wasDown || random() >= (LEAPS[species] ?? 1)) return null;
  group.leaps = true; // up again, with all its force
  return random.span(...DIVES.leaps.high) * L + 0.3 * wide;
}
/** how far ahead a leap ends, in units */
export const leapOf = ({ L }) => DIVES.leaps.ahead * L;

/* ---------------------------------------------------------------- through the ice */
/** 1 above a shell of ice, -1 below it, 0 in a hole that leads through it */
function sideOf(place, planet) {
  const height = place.distanceTo(planet.position) - planet.radius;
  return height < planet.roof ? -1 : height > planet.ground(place) ? 1 : 0;
}
/**
 * Its place is on the other side of the ice: the way there leads through the nearest hole, first to its middle and then straight on. Writes where it has to
 * swim to `out`, in space, and tells whether there is such a way
 * @param {Member} member @param {any} planet @param {Scene} scene @param {Vector3} out
 */
export function wayThroughIce({ body }, planet, { player }, out) {
  if (!planet?.ice || !(planet.wake >= 1)) return false;
  const mine = sideOf(body.position, planet);
  const yours = sideOf(player.position, planet);
  if (!yours || mine === yours) return false;
  up.copy(body.position).sub(planet.position).normalize();
  let nearest = Infinity;
  let wide = 0;
  for (const hole of planet.ice.holes) {
    if (hole.wide <= body.girth * 2) continue;
    planet.own.outward(spot.copy(hole.at)).normalize();
    const far = spot.distanceTo(up) * planet.radius;
    if (far >= nearest) continue;
    nearest = far;
    ({ wide } = hole);
    axis.copy(spot);
  }
  if (nearest === Infinity) return false;
  spot.copy(planet.position).addScaledVector(axis, planet.radius);
  const beyond = body.depth * HOLE.beyond + 3;
  const goesTo = !mine || nearest < wide * HOLE.over ? yours : mine;
  out.copy(planet.position).addScaledVector(axis, planet.radius + (goesTo > 0 ? planet.ground(spot) + beyond : planet.roof - beyond));
  return true;
}
