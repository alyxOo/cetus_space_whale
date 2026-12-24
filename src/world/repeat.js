// One shape that is drawn many times in one go.
import { InstancedBufferGeometry } from 'three';

/** Whoever uses it adds instanced attributes, which tell the copies apart */
export function repeat(shape, count) {
  const repeated = new InstancedBufferGeometry();
  repeated.setIndex(shape.index);
  for (const [name, attribute] of Object.entries(shape.attributes)) repeated.setAttribute(name, attribute);
  repeated.instanceCount = count;
  return repeated;
}
