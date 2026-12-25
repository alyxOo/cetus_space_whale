// What the plants are built from: tubes, sheets, threads and stones, with everything that the shader wants to know about each corner. A plant is 1 high, stands
// at the origin and grows along y.
import { cos, max, min, sin, sqrt, TAU } from '../../core/math.js';
import { attribute, instanced } from '../../render/material.js';
import { InstancedBufferGeometry } from 'three';

/** @typedef {[number, number, number]} Point */
/** @typedef {ReturnType<typeof createShape>} Shape */

/** What a corner belongs to. The shader paints each of them in its own way, see skins.js */
export const PART = {
  bark: 0,
  leaf: 1, // round, with veins from its middle to its rim
  frond: 2, // long, with one vein along its middle
  thread: 3, // a line that is always turned to the eye. Its normal is the way it runs, and v is on which side of it a corner lies, -1 or 1
  lamp: 4, // it shines by itself
  spark: 5, // a lamp from farther away: a ball that is always turned to the eye. u and v run from -1 to 1 over it
  petal: 6, // thin and full of light, from its root, u is 0, to its rim
  foliage: 7, // many small leaves
  glass: 8,
  ember: 9, // cooled lava with fire on its inner side
  flesh: 10, // soft and moist, light shines through it
  cap: 11, // of a mushroom
  gills: 12,
  coral: 13,
  brain: 14, // a coral with furrows
  crystal: 15, // flat sides, u from the foot to the point, v from edge to edge
  ice: 16, // the same
  frost: 17,
  salt: 18,
  paper: 19, // of a lantern, with the light behind it
  spray: 20, // a twig with leaves on both sides. u and v run from -1 to 1 over it, and v along it
  tuft: 21, // a cloud of leaves from farther away, a ball as a spark is one
  feather: 22, // long, with leaflets on both sides of its middle
};

/** the corners of a square */
const SQUARE = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

/** how finely it is drawn. Closest is for the few that you nearly touch */
export const FINE = { far: 0, middle: 1, near: 2, closest: 3 };

/** @returns {Point} */
export const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** @returns {Point} */
export function unit3(a) {
  const l = max(1e-9, sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]));
  return [a[0] / l, a[1] / l, a[2] / l];
}
/** a smooth way through points. t: 0 at the first, 1 at the last @returns {(t: number) => Point} */
export function wayThrough(points) {
  const last = points.length - 1;
  return (t) => {
    const x = max(0, min(1, t)) * last;
    const i = min(last - 1, x | 0);
    const k = x - i;
    const [a, b, c, d] = [points[max(0, i - 1)], points[i], points[i + 1], points[min(last, i + 2)]];
    const at = (n) => b[n] + 0.5 * k * (c[n] - a[n] + k * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + k * (3 * (b[n] - c[n]) + d[n] - a[n])));
    return [at(0), at(1), at(2)];
  };
}
/** the way at t of something that runs along a line, and two directions across it */
function frameAt(way, t) {
  const along = unit3(add3(way(min(1, t + 0.01)), way(max(0, t - 0.01)), -1));
  const side = unit3(cross3(along, Math.abs(along[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]));
  return { along, side, over: cross3(side, along) };
}

/**
 * How a corner looks and moves. A function of u, v and its place gets each of them, whatever is left out is what stands here
 * @typedef {object} Look
 * @property {number} part  one of PART
 * @property {number} [flex]  how far it goes along when the plant bends: 0 at the root, 1 at the top. If nothing is said it follows from its height
 * @property {number} [shade]  how much of the sky it sees, 0 to 1
 * @property {number} [lamp]  how strongly it shines, 0 to 1
 * @property {number} [phase]  0 to 1. What moves and shines together has the same number
 */

/** fine: one of FINE */
export function createShape(fine) {
  const places = [];
  const normals = [];
  const marks = [];
  const lights = [];
  const index = [];
  /** the usual bend of a stem: hardly anything near the root */
  const flexOf = (y) => max(0, y) ** 1.7;

  const shape = {
    fine,
    /** one of four things, by how finely it is drawn */
    pick: (closest, near, middle, far) => [far, middle, near, closest][fine],
    /** @param {Point} place @param {Point} normal @param {number} u @param {number} v @param {Look} look */
    corner(place, normal, u, v, { part, flex = flexOf(place[1]), shade = 1, lamp = 0, phase = 0 }) {
      places.push(...place);
      normals.push(...normal);
      marks.push(part, u, v, flex);
      lights.push(shade, lamp, phase);
      return places.length / 3 - 1;
    },
    /** how many corners there are so far */
    count: () => places.length / 3,
    /** three corners each */
    triangles: (...corners) => index.push(...corners),
    /**
     * A surface. at(u, v) gives its points, u and v run from 0 to 1. long, round: into how many pieces it is cut each way. The normal points to the side from
     * which u, v and it turn like x, y and z, or to the other one if it is flipped
     * @param {(u: number, v: number) => Point} at
     * @param {[number, number]} pieces
     * @param {Look | ((u: number, v: number, place: Point) => Look)} look
     */
    sheet(at, [long, round], look, isFlipped = false) {
      const first = places.length / 3;
      const step = 0.004;
      for (let i = 0; i <= long; i++)
        for (let j = 0; j <= round; j++) {
          const [u, v] = [i / long, j / round];
          const place = at(u, v);
          const near = max(u, 0.03); // in the middle of a disc all ways round are the same
          const alongU = add3(at(min(1, near + step), v), at(near - step, v), -1);
          const alongV = add3(at(near, v + step), at(near, v - step), -1);
          const normal = unit3(isFlipped ? cross3(alongV, alongU) : cross3(alongU, alongV));
          shape.corner(place, normal, u, v, typeof look === 'function' ? look(u, v, place) : look);
          if (i === long || j === round) continue;
          const k = first + i * (round + 1) + j;
          if (isFlipped) index.push(k, k + 1, k + round + 1, k + 1, k + round + 2, k + round + 1);
          else index.push(k, k + round + 1, k + 1, k + 1, k + round + 1, k + round + 2);
        }
    },
    /** the same surface from far away, if it is a disc: its middle and so many corners on its rim */
    fan(at, sides, look, isFlipped = false) {
      const middle = add3(add3(at(0.02, 0), at(0.02, 0.5), 1), [0, 0, 0]);
      const rim = Array.from({ length: sides }, (_, j) => at(1, j / sides));
      const up = unit3(cross3(add3(rim[Math.floor(sides / 3)], rim[0], -1), add3(rim[Math.floor((2 * sides) / 3)], rim[0], -1)));
      const normal = isFlipped ? unit3(add3([0, 0, 0], up, -1)) : up;
      const k = shape.corner([middle[0] / 2, middle[1] / 2, middle[2] / 2], normal, 0, 0, look(0, 0));
      rim.forEach((place, j) => {
        shape.corner(
          place,
          unit3(add3(normal, unit3(add3(place, [middle[0] / 2, middle[1] / 2, middle[2] / 2], -1)), 0.8)),
          1,
          j / sides,
          look(1, j / sides),
        );
        index.push(k, k + 1 + j, k + 1 + ((j + 1) % sides));
      });
    },
    /** A stem along a way, see wayThrough(). thick(u, v): its radius. pieces: along it and around it */
    tube(way, thick, pieces, look) {
      const rings = new Map(); // a whole ring asks for the same place on the way again and again
      const ringAt = (u) => {
        if (!rings.has(u)) rings.set(u, { middle: way(u), ...frameAt(way, u) });
        return rings.get(u);
      };
      const at = (u, v) => {
        const { middle, side, over } = ringAt(u);
        const r = thick(u, v);
        return add3(add3(middle, side, cos(v * TAU) * r), over, sin(v * TAU) * r);
      };
      shape.sheet(at, pieces, look, true);
    },
    /** a line that the shader turns to the eye. wide(u): half of its width */
    thread(way, wide, steps, look) {
      const first = places.length / 3;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const place = way(u);
        const { along } = frameAt(way, u);
        const own = typeof look === 'function' ? look(u, 0, place) : look;
        // nobody sees whether a thread lies in the shade, so this number says how wide it is
        for (const side of [-1, 1]) shape.corner(place, along, u, side, { ...own, part: PART.thread, shade: wide(u) });
        if (i === steps) continue;
        const k = first + i * 2;
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    },
    /** a small light, or another ball that the shader turns to the eye. r: its radius @param {Point} place @param {number} r @param {Partial<Look>} look */
    ball(place, r, look) {
      const k = places.length / 3;
      // the shader finds out by itself how much sky it sees, so this number says how large it is
      for (const [u, v] of SQUARE) shape.corner(place, [0, 1, 0], u, v, { part: PART.spark, ...look, shade: r });
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    },
    /**
     * A flat square, for something that the shader cuts out of it. side, over: from its middle to its edges
     * @param {Point} place @param {Point} side @param {Point} over @param {Point} normal @param {Look} look
     */
    square(place, side, over, normal, look) {
      const k = places.length / 3;
      for (const [u, v] of SQUARE) shape.corner(add3(add3(place, side, u), over, v), normal, u, v, look);
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    },
    /** ready to be drawn many times. most: how many at once */
    finish(most) {
      const geometry = new InstancedBufferGeometry();
      geometry.setAttribute('position', attribute(places, 3));
      geometry.setAttribute('normal', attribute(normals, 3));
      geometry.setAttribute('aK', attribute(marks, 4));
      geometry.setAttribute('aL', attribute(lights, 3));
      geometry.setAttribute('aId', instanced(most, 1)); // which plant it is, see roots.js
      geometry.setIndex(index);
      geometry.instanceCount = 0;
      return geometry;
    },
  };
  return shape;
}
