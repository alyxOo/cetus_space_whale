// Where the mouth of an animal is, and how far it is open. The food swims in between the lips and disappears deep in the throat.
import { cos, sin, v3 } from '../../core/math.js';

const upper = v3();
const lower = v3();
/**
 * Writes the middle of the opening between the lips to `gate`, and the place where food disappears to `throat`, both in the world.
 * Returns how high the opening is, in units
 */
export function mouthOf(animal, gate, throat) {
  const { mesh, uniforms, mouth, forward, length } = animal;
  if (!uniforms) {
    // an animal without a body, for tests
    gate.copy(mouth);
    throat.copy(mouth).addScaledVector(forward, -0.2 * length);
    return 0.1 * length;
  }
  const [angle, y, z] = uniforms.uJaw.value;
  mesh.worldToLocal(upper.copy(mouth));
  // the lower lip swings down about the hinge of the jaw
  const dy = upper.y - y;
  const dz = upper.z - z;
  lower.set(0, y + cos(angle) * dy - sin(angle) * dz, z + sin(angle) * dy + cos(angle) * dz);
  const high = upper.distanceTo(lower) * mesh.scale.x;
  gate.addVectors(upper, lower).multiplyScalar(0.5);
  throat.set(0, y, z - 0.15 * dz);
  mesh.localToWorld(gate);
  mesh.localToWorld(throat);
  return high;
}
