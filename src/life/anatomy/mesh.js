// Collects the points and triangles of a body and makes one shape of them, without a crease where two sheets of skin meet.
import * as THREE from 'three';
import { abs, sign, v3 } from '../../core/math.js';
import { finish } from '../../core/slices.js';
import { attribute } from '../../render/material.js';
import { OFF_CHART } from './parts.js';

/** @typedef {ReturnType<typeof createBuilder>} Builder */

const ROWS = 24; // of a large sheet, in one slice

export function createBuilder() {
  const positions = [];
  const marks = [];
  const pictures = [];
  const moves = [];
  const skins = [];
  const index = [];
  const joints = { seams: [], leans: [], middles: [] };
  const count = () => positions.length / 3;
  /**
   * A sheet of rows times columns, in slices. point(i, j) adds each of its points, hole(i, j) leaves a square out, flip turns the outside of the sheet inward.
   * Returns the number of its first point
   * @param {number} rows @param {number} columns @param {(i: number, j: number) => void} point
   * @param {boolean} [flip] @param {((i: number, j: number) => boolean) | null} [hole]
   */
  function* spread(rows, columns, point, flip = false, hole = null) {
    const first = count();
    for (let i = 0; i <= rows; i++) {
      if (i && i % ROWS === 0) yield;
      for (let j = 0; j <= columns; j++) {
        point(i, j);
        if (i === rows || j === columns || hole?.(i, j)) continue;
        const a = first + i * (columns + 1) + j;
        const b = a + columns + 1;
        if (flip) index.push(a, b, a + 1, b, b + 1, a + 1);
        else index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    return first;
  }

  return {
    count,
    spread,
    /** the same at once, for a small one @param {Parameters<typeof spread>} sheet */
    patch: (...sheet) => finish(spread(...sheet)),
    /**
     * Adds a point and returns its number.
     * @param {number[]} place
     * @param {number[]} mark  its part and where on it the point lies, see PART
     * @param {number[]} picture  where it lies on the painted skin
     * @param {{ jaw?: number, pouch?: number, grows?: number[], wears?: { s: number, f: number, blend: number } }} [more]
     *   jaw, pouch: how much it follows the lower jaw and a swelling throat. grows: how much more it would be of both one unit farther back.
     *   wears: the place on the body whose skin it wears as well, and how much of it
     */
    vertex(place, mark, picture = OFF_CHART, { jaw = 0, pouch = 0, grows = [0, 0], wears = null } = {}) {
      positions.push(place[0], place[1], place[2]);
      marks.push(mark[0], mark[1], mark[2], mark[3]);
      pictures.push(picture[0], picture[1]);
      moves.push(jaw, pouch, grows[0], grows[1]);
      if (wears) skins.push(wears.s, wears.f, wears.blend);
      else skins.push(0, 0, 0);
      return count() - 1;
    },
    triangle: (a, b, c) => index.push(a, b, c),
    /** two points in the same place that must meet without a crease */
    seam: (a, b, share = 1) => joints.seams.push([a, b, share]),
    /** where a fin flows out of the skin it takes the light like the skin */
    lean: (point, toward, share) => joints.leans.push([point, toward, share]),
    /** a point on the plane between two halves, so its normal has nothing along that axis */
    middle: (point, axis) => joints.middles.push([point, axis]),
    /** makes one shape of all of it, in slices */
    *finish(scale) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', attribute(positions, 3));
      g.setAttribute('aI', attribute(marks, 4));
      g.setAttribute('aJ', attribute(moves, 4));
      g.setAttribute('aB', attribute(skins, 3));
      g.setAttribute('uv', attribute(pictures, 2));
      g.setIndex(index);
      yield;
      g.computeVertexNormals();
      yield;
      smoothNormals(g.attributes.normal, joints);
      yield;
      g.setAttribute('aT', attribute(tangents(positions, pictures, index, g.attributes.normal), 4));
      g.scale(scale, scale, scale);
      return g;
    },
  };
}

function smoothNormals(normal, { seams, leans, middles }) {
  const n = v3();
  const both = v3();
  const lean = (i, to, share) => {
    n.fromBufferAttribute(normal, i).lerp(to, share).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  };
  for (const [a, b, share] of seams) {
    both.fromBufferAttribute(normal, a).add(n.fromBufferAttribute(normal, b)).normalize();
    lean(a, both, share);
    lean(b, both, share);
  }
  for (const [i, toward, share] of leans) lean(i, both.fromArray(toward), share);
  for (const [i, axis] of middles) {
    n.fromBufferAttribute(normal, i).setComponent(axis, 0).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}

/** which way the skin picture runs over the surface, needed for the relief. The fourth number says whether it lies there mirrored */
function tangents(positions, pictures, index, normal) {
  const count = positions.length / 3;
  const along = new Float32Array(count * 3);
  const across = new Float32Array(count * 3);
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]];
    const [a, b, c] = corners;
    const s1 = pictures[b * 2] - pictures[a * 2];
    const t1 = pictures[b * 2 + 1] - pictures[a * 2 + 1];
    const s2 = pictures[c * 2] - pictures[a * 2];
    const t2 = pictures[c * 2 + 1] - pictures[a * 2 + 1];
    const area = s1 * t2 - s2 * t1;
    if (abs(area) < 1e-12) continue;
    const way = sign(area);
    for (let k = 0; k < 3; k++) {
      const e1 = positions[b * 3 + k] - positions[a * 3 + k];
      const e2 = positions[c * 3 + k] - positions[a * 3 + k];
      for (const corner of corners) {
        along[corner * 3 + k] += (t2 * e1 - t1 * e2) * way;
        across[corner * 3 + k] += (s1 * e2 - s2 * e1) * way;
      }
    }
  }
  const out = new Float32Array(count * 4);
  const n = v3();
  const t = v3();
  const b = v3();
  const cross = v3();
  for (let i = 0; i < count; i++) {
    n.fromBufferAttribute(normal, i);
    t.fromArray(along, i * 3).addScaledVector(n, -t.dot(n));
    if (t.lengthSq() < 1e-14) t.set(0, 0, -1);
    t.normalize();
    b.fromArray(across, i * 3);
    out.set([t.x, t.y, t.z, cross.crossVectors(n, t).dot(b) < 0 ? -1 : 1], i * 4);
  }
  return out;
}
