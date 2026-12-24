// The axes of a body as it lies in the water right now, rolled over or leaning into a turn.
import { cos, sin } from '../../core/math.js';

/** @import { Body } from './ghost.js' */
/** @typedef {ReturnType<typeof createAxes>} Axes */

/** where right, up and ahead point in the world, each as three numbers */
export const createAxes = () => ({ rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: 1 });

/**
 * writes the axes of a body into `out`
 * @template {Axes} T
 * @param {Body} body
 * @param {T} out
 */
export function axesOf(body, out) {
  const roll = body.lean + body.turned;
  const c = cos(roll);
  const s = sin(roll);
  const { right: r, up: u, forward: f } = body;
  out.rx = r.x * c - u.x * s;
  out.ry = r.y * c - u.y * s;
  out.rz = r.z * c - u.z * s;
  out.ux = r.x * s + u.x * c;
  out.uy = r.y * s + u.y * c;
  out.uz = r.z * s + u.z * c;
  out.fx = f.x;
  out.fy = f.y;
  out.fz = f.z;
  return out;
}
