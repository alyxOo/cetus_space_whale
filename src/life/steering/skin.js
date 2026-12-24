// How thick a body is, and how much free water lies between the skins of two of them, without their fins.
import { clamp, hypot, max, min, pow, sqrt } from '../../core/math.js';
import { axesOf, createAxes } from './axes.js';
import { createEllipsoid, wayOut } from './ellipsoid.js';

/** @import { Axes } from './axes.js' */
/** @import { Body } from './ghost.js' */

// where a body begins and ends, as a share of its length ahead of the origin
export const NOSE = 0.43;
export const TAIL = -0.57;
const WIDEST = 0.03;
/** the places along the shorter body from where closeness() looks over to the longer one */
const STATIONS = [-0.42, -0.31, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.38];

/** how thick a body is at z (share of its length ahead of the origin), compared with its widest place */
export function taper(z) {
  const d = z - WIDEST;
  return d > 0 ? sqrt(max(0.04, 1 - (d / 0.42) ** 2)) : max(0.12, 1 - 2.1 * pow(-d, 1.25));
}

/**
 * how far a body that lies along these axes reaches in direction (x, y, z), at its widest place
 * @param {Body} body
 * @param {Axes} axes
 */
const thickness = ({ girth: w, depth: d }, { rx, ry, rz, ux, uy, uz, fx, fy, fz }, x, y, z) =>
  hypot(w * (x * rx + y * ry + z * rz), d * (x * ux + y * uy + z * uz), min(w, d) * (x * fx + y * fy + z * fz));

const seen = createAxes();
/** how far the skin of a body reaches from its axis in direction (x, y, z), at the widest place */
export const reach = (body, x, y, z) => thickness(body, axesOf(body, seen), x, y, z);

const longAxes = createAxes();
const shortAxes = createAxes();
const both = createEllipsoid();
const between = { gap: 0, x: 0, y: 0, z: 0 };
/**
 * The free space between the skins of two bodies without their fins, negative when they overlap, with the direction from a to b.
 * It walks along the shorter body and looks for the closest place on the longer one, so it changes smoothly while they move.
 * The result is reused: read it before the next call.
 * @param {Body} a
 * @param {Body} b
 */
export function closeness(a, b) {
  const swap = b.length > a.length;
  const long = swap ? b : a;
  const short = swap ? a : b;
  const l = axesOf(long, longAxes);
  const s = axesOf(short, shortAxes);
  // the thick round of the short body, seen along the axes of the long one
  const wide = thickness(short, s, l.rx, l.ry, l.rz);
  const high = thickness(short, s, l.ux, l.uy, l.uz);
  const deep = thickness(short, s, l.fx, l.fy, l.fz);
  const x = short.position.x - long.position.x;
  const y = short.position.y - long.position.y;
  const z = short.position.z - long.position.z;
  between.gap = Infinity;
  for (const k of STATIONS) {
    const at = k * short.length;
    const px = x + s.fx * at;
    const py = y + s.fy * at;
    const pz = z + s.fz * at;
    const along = px * l.fx + py * l.fy + pz * l.fz;
    const closest = clamp(along, (TAIL + 0.03) * long.length, (NOSE - 0.02) * long.length);
    const hers = taper(closest / long.length);
    const its = taper(k);
    both.x = px * l.rx + py * l.ry + pz * l.rz;
    both.y = px * l.ux + py * l.uy + pz * l.uz;
    both.z = along - closest;
    both.w = long.girth * hers + wide * its;
    both.h = long.depth * hers + high * its;
    both.l = min(long.girth, long.depth) * hers + deep * its;
    const way = wayOut(both);
    if (way.gap >= between.gap) continue;
    between.gap = way.gap;
    between.x = l.rx * way.x + l.ux * way.y + l.fx * way.z;
    between.y = l.ry * way.x + l.uy * way.y + l.fy * way.z;
    between.z = l.rz * way.x + l.uz * way.y + l.fz * way.z;
  }
  if (swap) {
    between.x = -between.x;
    between.y = -between.y;
    between.z = -between.z;
  }
  return between;
}
