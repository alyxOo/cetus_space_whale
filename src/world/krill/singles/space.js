// The space of a hunter: left, up and ahead as he sees it, counted from his mouth. He is fast, and what swims before his nose or flies into his mouth has
// to come along whatever he does. So it lives in here, and not in the world.
import { v3 } from '../../../core/math.js';

/** @typedef {ReturnType<typeof createSpace>} Space */

export function createSpace() {
  const left = v3();
  const up = v3();
  const ahead = v3();
  const mouth = v3(); // seen from the base of all places
  const a = v3();
  const space = {
    /** he has moved. base: the point from which places in the world are counted */
    follow(hunter, base) {
      left.copy(hunter.right).negate();
      up.copy(hunter.up);
      ahead.copy(hunter.forward);
      mouth.subVectors(hunter.mouth, base);
    },
    /** a direction in the world, as he sees it */
    inward: (out, x, y, z) =>
      out.set(x * left.x + y * left.y + z * left.z, x * up.x + y * up.y + z * up.z, x * ahead.x + y * ahead.y + z * ahead.z),
    /** and back */
    outward: (out, x, y, z) =>
      out.set(x * left.x + y * up.x + z * ahead.x, x * left.y + y * up.y + z * ahead.y, x * left.z + y * up.z + z * ahead.z),
    /** the same for places. In the world they are counted from the base */
    placeInward: (out, x, y, z) => space.inward(out, x - mouth.x, y - mouth.y, z - mouth.z),
    placeOutward: (out, x, y, z) => space.outward(out, x, y, z).add(mouth),
    /** an animal comes in from the open water */
    takeIn: (crowd, i) => convert(crowd, i, space.placeInward, space.inward),
    /** and out again */
    letOut: (crowd, i) => convert(crowd, i, space.placeOutward, space.outward),
  };
  /** its place, its heading and its movement, seen the other way */
  function convert({ x, y, z, hx, hy, hz, mx, my, mz }, i, place, direction) {
    place(a, x[i], y[i], z[i]);
    x[i] = a.x;
    y[i] = a.y;
    z[i] = a.z;
    direction(a, hx[i], hy[i], hz[i]);
    hx[i] = a.x;
    hy[i] = a.y;
    hz[i] = a.z;
    direction(a, mx[i], my[i], mz[i]);
    mx[i] = a.x;
    my[i] = a.y;
    mz[i] = a.z;
  }
  return space;
}
