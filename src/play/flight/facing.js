// The rotation that looks along a direction, for everything that puts an animal somewhere or turns its nose.
import { Matrix4 } from 'three';
import { v3 } from '../../core/math.js';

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
