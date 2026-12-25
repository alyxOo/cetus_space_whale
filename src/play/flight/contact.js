// What is solid: an animal slides along the ground of worlds and butts rocks aside.
import { Quaternion } from 'three';
import { FLIGHT } from '../../config.js';
import { clamp, damp, max, min, smoothstep, v3 } from '../../core/math.js';
import { facing } from './facing.js';

const STAR = 0.07; // a star is touched so many radii above its surface already
const BENDS = { near: 2.4, down: 7 }; // how quickly the ground turns the nose up, per second: close to it, and once it is touched
/**
 * A body is long, so it asks for the ground in many places. ahead: 1 is the tip of its nose, -1 its tail, aside: 1 is the tip of its right side fin.
 * keep: the share of the lowest height that it keeps there, since the nose may point down. low: how deep this part can hang, in lengths.
 * Whatever passes below comes from the front, so there they stand more densely
 */
const PLACES = [
  { ahead: 0, aside: 0, keep: 1, low: 0.15 },
  { ahead: 1, aside: 0, keep: 0.6, low: 0.05 },
  { ahead: 0.85, aside: 0, keep: 0.6, low: 0.1 },
  { ahead: 0.7, aside: 0.35, keep: 0.6, low: 0.1 },
  { ahead: 0.7, aside: -0.35, keep: 0.6, low: 0.1 },
  { ahead: 0.4, aside: 0, keep: 0.8, low: 0.15 },
  { ahead: 0.1, aside: 1, keep: 0.6, low: 0.32 },
  { ahead: 0.1, aside: -1, keep: 0.6, low: 0.32 },
  { ahead: 0.1, aside: 0.6, keep: 0.6, low: 0.25 },
  { ahead: 0.1, aside: -0.6, keep: 0.6, low: 0.25 },
  { ahead: -0.5, aside: 0, keep: 0.8, low: 0.15 },
  { ahead: -1, aside: 0, keep: 0.6, low: 0.25 },
];
/** From its nose and its fins it also looks ahead: a wall lifts it before it is there and not all at once */
const LOOKS = [
  { ahead: 1, aside: 0, keep: 1 },
  { ahead: 0.1, aside: 1, keep: 0.6 },
  { ahead: 0.1, aside: -1, keep: 0.6 },
];
const BOW = 0.5; // how far nose and tail hang down in a body that turns down, in lengths for each radian a second, a length from its middle
const AHEAD = 8; // so many places on each of these lines
const GRAIN = 0.0015; // radii from one to the next, about as far as the pixels of the sharp ground stand apart, so that no small island slips through
const STEEP = { from: 0.5, full: 1 }; // units up for each unit ahead. Gentle slopes do not lift it, what is as steep as the second does so in time
const LIFTS = 14; // how quickly the lift follows, per second
const SOON = 0.03; // seconds. Nothing has to be reached any sooner

const out = v3(); // away from the middle of a world, or toward a rock
const along = v3();
const side = v3();
const place = v3();
const turned = new Quaternion();

/** how low above a world it can get */
const lowestOver = (world, { animal, brisk }) =>
  world.kind === 'star'
    ? world.radius * STAR
    : max(world.radius * FLIGHT.minAltitude * clamp(brisk, 0.5, 1), animal.girth * 1.6 + 2.5 * animal.spec.view);
/** how far a body reaches, in units: to the tip of its nose or its tusk, to its tail, and to the side with its fins or wings */
const reachOf = ({ species, bull, length, girth }) => ({
  front: length * (species === 'narwhal' && bull ? 0.95 : 0.45),
  back: length * 0.6,
  side: max(length * 0.32, girth),
});

/** how much room is left under the body before it is as low as it can get. Below 0 it has to rise. reach: see reachOf() */
function roomBelow({ animal, near, lift }, world, lowest, reach) {
  const bow = (BOW * min(0, lift)) / animal.length;
  let room = Infinity;
  for (const { ahead, aside, keep, low } of PLACES) {
    const far = ahead * (ahead > 0 ? reach.front : reach.back);
    place
      .copy(animal.position)
      .addScaledVector(animal.forward, far)
      .addScaledVector(animal.up, bow * far * far)
      .addScaledVector(animal.right, aside * reach.side);
    room = min(room, world.exactAltitude(place, near) - max(lowest * keep, animal.length * low));
  }
  return room;
}
/** how fast the ground has to lift it to get it over what lies ahead, in units a second, on top of what it climbs or sinks by itself */
function liftAhead({ animal, near, speed }, world, lowest, reach) {
  const climb = animal.forward.dot(out);
  along.copy(animal.forward).addScaledVector(out, -climb);
  const fast = max(1, along.length() * speed); // over the ground
  along.normalize();
  side.crossVectors(along, out);
  let rise = 0;
  for (const { ahead, aside, keep } of LOOKS)
    for (let i = 0; i < AHEAD; i++) {
      const far = near.radius * GRAIN * (i + 0.5);
      place
        .copy(animal.position)
        .addScaledVector(along, ahead * reach.front + far)
        .addScaledVector(side, aside * reach.side);
      const lacks = lowest * keep - world.exactAltitude(place, near);
      if (lacks > 0) rise = max(rise, (lacks * smoothstep(STEEP.from, STEEP.full, lacks / far)) / max(SOON, far / fast));
    }
  return rise > 0 ? max(0, rise - climb * speed) : 0;
}

/** Nobody gets into a world. The nose bends up already a little above the ground, so that it glides along instead of hitting it */
export function slideAlongGround(flight, world, dt) {
  const { animal, near, brisk } = flight;
  if (!near) return;
  const lowest = lowestOver(near, flight);
  const soft = lowest * 0.7 + 10 * brisk;
  const height = animal.position.distanceTo(near.position) - near.radius;
  const isHigh = height > near.highest + lowest + soft; // no mountain reaches up here
  const reach = reachOf(animal);
  const room = isHigh ? Infinity : roomBelow(flight, world, lowest, reach);
  const isDown = room < 0;
  out.subVectors(animal.position, near.position).normalize();
  if (isDown) animal.position.addScaledVector(out, -room);
  flight.rising = damp(flight.rising, isHigh ? 0 : liftAhead(flight, world, lowest, reach), LIFTS, dt);
  animal.position.addScaledVector(out, flight.rising * dt);
  const climb = animal.forward.dot(out);
  if (room > soft || climb >= 0.05) return;
  along
    .copy(animal.forward)
    .addScaledVector(out, 0.1 - climb)
    .normalize();
  animal.heading.slerp(facing(turned, along, animal.up), min(1, dt * (isDown ? BENDS.down : BENDS.near)));
  animal.axes();
  if (isDown) flight.speed *= 1 - dt * 0.7;
}

/** a rock flies off in the direction of the push, and costs a little speed, a large one more */
export function buttRocks(flight, rocks, on) {
  const { animal } = flight;
  const rock = rocks?.touch(animal.position, animal.girth * 1.1);
  if (!rock) return;
  out.subVectors(rock.position, animal.position).normalize();
  rocks.push(rock, out, (min(flight.speed, 220) * 1.5) / (1 + rock.radius * 0.12) + 8);
  rock.position.copy(animal.position).addScaledVector(out, rock.radius * 1.1 + animal.girth * 1.15);
  flight.speed *= 1 - min(0.3, rock.radius * 0.026);
  on.bump(rock, out);
}
