// The rotation that looks along a direction, for everything that puts an animal somewhere or turns its nose.
import { Matrix4, Quaternion } from 'three';
import { min, v3 } from '../../core/math.js';

const basis = new Matrix4();
const x = v3();
const y = v3();

/** writes to out: +z along the direction, +y as close to up as it gets */
export function facing(out, direction, up) {
  x.crossVectors(up, direction);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  return out.setFromRotationMatrix(basis.makeBasis(x, y.crossVectors(direction, x), direction));
}

const along = v3();
const turned = new Quaternion();
/**
 * Turns the nose of an animal so that it climbs so much, units up for each unit ahead. out: away from the middle of the world, up: where its back turns to,
 * share: how much of the way
 */
export function bendNose(animal, out, { climb, up, share }) {
  along.copy(animal.forward).addScaledVector(out, -animal.forward.dot(out));
  if (along.lengthSq() < 1e-4) return; // straight down there is no way ahead
  along.normalize().addScaledVector(out, climb).normalize();
  animal.heading.slerp(facing(turned, along, up), min(1, share));
  animal.axes();
}
