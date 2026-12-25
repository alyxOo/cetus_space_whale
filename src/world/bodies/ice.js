// The shell of ice over a hidden sea, and the holes in it. Whoever rams it hard enough breaks through, and after a while the hole freezes over.
import { max, v3 } from '../../core/math.js';

const MOST = 6; // holes at once in one world

/** Shader code for bodies/ground.js. head: uniforms and functions. code: runs before the recipe */
export const ICE = { head: '', code: '' };

/**
 * radius: that of the world. inward(v): turns a direction in space into the space of the world, see spin.js
 * @param {{ radius: number, inward: (v: import('three').Vector3) => import('three').Vector3 }} body
 */
export function createIce({ radius, inward }) {
  const holes = Array.from({ length: MOST }, () => ({ at: v3(), wide: 0 })); // direction from the middle, and radius in units. 0: closed
  const d = v3();
  return {
    uniforms: {},
    holes,
    /** how far p is inside a hole, in units to its edge. Below 0 there is ice. out: the way from the middle of the world to p */
    openAt(out) {
      let most = -Infinity;
      inward(d.copy(out)).normalize();
      for (const { at, wide } of holes) if (wide > 0) most = max(most, wide - at.distanceTo(d) * radius);
      return most;
    },
    /** somebody breaks through. out: the way from the middle of the world to the place, wide: radius of the hole in units */
    open(out, wide) {
      const hole = holes.reduce((small, other) => (other.wide < small.wide ? other : small));
      inward(hole.at.copy(out)).normalize();
      hole.wide = wide;
    },
    /** @param {number} dt */
    update(dt) {},
  };
}
