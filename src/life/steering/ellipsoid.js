// How far a point lies outside an ellipsoid, or outside a box with round corners. All distances between bodies rest on this:
// the free space between two round things is the one between a point and a single thing as large as both of them together.
import { max, min, sqrt } from '../../core/math.js';

/** @typedef {ReturnType<typeof createEllipsoid>} Ellipsoid */

/** x, y, z: the point, seen from the middle. w, h, l: half the width, the height and the length. boxy: a box with round corners */
export const createEllipsoid = () => ({ x: 0, y: 0, z: 0, w: 1, h: 1, l: 1, boxy: false });

const out = { gap: 0, x: 0, y: 0, z: 0 };
/**
 * Returns { gap: how far outside the point is, negative inside, x, y, z: the shortest way out, of length 1 }, reused
 * @param {Ellipsoid} ellipsoid
 */
export function wayOut({ x, y, z, w, h, l, boxy }) {
  const a = x / w;
  const b = y / h;
  const c = z / l;
  let k = a * a + b * b + c * c;
  if (k < 1e-10) {
    // right in the middle: up
    out.gap = -min(w, h, l);
    out.x = out.z = 0;
    out.y = 1;
    return out;
  }
  if (boxy) {
    const aa = a * a;
    const bb = b * b;
    const cc = c * c;
    k = sqrt(sqrt(aa * aa + bb * bb + cc * cc));
    const cube = 1 / (k * k * k);
    out.x = (aa * a * cube) / w;
    out.y = (bb * b * cube) / h;
    out.z = (cc * c * cube) / l;
  } else {
    k = sqrt(k);
    out.x = a / (w * k);
    out.y = b / (h * k);
    out.z = c / (l * k);
  }
  const steep = 1 / sqrt(out.x * out.x + out.y * out.y + out.z * out.z);
  out.gap = max((k - 1) * steep, -min(w, h, l));
  out.x *= steep;
  out.y *= steep;
  out.z *= steep;
  return out;
}
