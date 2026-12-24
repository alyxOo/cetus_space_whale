// What is solid: an animal slides along the ground of worlds and butts rocks aside.
import { Quaternion } from 'three';
import { FLIGHT } from '../../config.js';
import { clamp, max, min, v3 } from '../../core/math.js';
import { facing } from './facing.js';

const STAR = 0.07; // a star is touched so many radii above its surface already
const BENDS = { near: 2.4, down: 7 }; // how quickly the ground turns the nose up, per second: close to it, and once it is touched

const out = v3(); // away from the middle of a world, or toward a rock
const along = v3();
const turned = new Quaternion();

/** how low above a world it can get */
const lowestOver = (world, { animal, brisk }) =>
  world.kind === 'star'
    ? world.radius * STAR
    : max(world.radius * FLIGHT.minAltitude * clamp(brisk, 0.5, 1), animal.girth * 1.6 + 2.5 * animal.spec.view);

/** Nobody gets into a world. The nose bends up already a little above the ground, so that it glides along instead of hitting it */
export function slideAlongGround(flight, world, dt) {
  const { animal, near, brisk } = flight;
  if (!near) return;
  const lowest = lowestOver(near, flight);
  const soft = lowest * 0.7 + 10 * brisk;
  const altitude = world.altitude(animal.position, near);
  if (altitude > lowest + soft) return;
  const isDown = altitude < lowest;
  out.subVectors(animal.position, near.position).normalize();
  if (isDown) animal.position.addScaledVector(out, lowest - altitude);
  const climb = animal.forward.dot(out);
  if (climb >= 0.05) return;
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
