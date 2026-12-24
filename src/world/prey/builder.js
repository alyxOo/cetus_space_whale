// Puts small bodies together out of tubes, blades and balls. Every corner also says which part of the body it belongs to, so that the shader can move and
// colour it.
import * as THREE from 'three';
import { cos, hypot, lerp, min, PI, sin, TAU } from '../../core/math.js';
import { attribute } from '../../render/material.js';

/** @typedef {[x: number, y: number, z: number]} Point */

export function createBuilder() {
  const positions = [];
  const parts = [];
  const index = [];
  const tubes = [];
  /** a new corner. Returns its number */
  const corner = (x, y, z, part) => {
    positions.push(x, y, z);
    parts.push(part);
    return parts.length - 1;
  };
  /** two triangles between corner k, its neighbour, and the two that lie across from them in the next row */
  const square = (k, row) => index.push(k, k + 1, k + row, k + 1, k + row + 1, k + row);

  /** the normals on both sides of a seam become one, or you would see where a tube meets itself */
  function closeSeam(normals, { first, rings, sides }) {
    for (let i = 0; i <= rings; i++) {
      const a = first + i * (sides + 1);
      const b = a + sides;
      const x = normals.getX(a) + normals.getX(b);
      const y = normals.getY(a) + normals.getY(b);
      const z = normals.getZ(a) + normals.getZ(b);
      const long = hypot(x, y, z) || 1;
      for (const k of [a, b]) normals.setXYZ(k, x / long, y / long, z / long);
    }
  }

  return {
    /** The body, a tube along a spine from the head to the tail. at(u) gives y and z of the spine, width(u) and height(u) the radii, u runs from 0 to 1 */
    tube(at, width, height, rings, sides) {
      const first = parts.length;
      for (let i = 0; i <= rings; i++) {
        const u = i / rings;
        const [y, z] = at(u);
        // which way the spine runs here
        const [nextY, nextZ] = at(min(1, u + 0.02));
        const [lastY, lastZ] = at(u - (u + 0.02 > 1 ? 0.02 : 0));
        const alongY = nextY - lastY;
        const alongZ = nextZ - lastZ;
        const long = hypot(alongY, alongZ) || 1;
        for (let j = 0; j <= sides; j++) {
          const angle = (j / sides) * TAU;
          const up = sin(angle) * height(u);
          const k = corner(cos(angle) * width(u), y - (alongZ / long) * up, z + (alongY / long) * up, u * 0.5);
          if (i < rings && j < sides) square(k, sides + 1);
        }
      }
      tubes.push({ first, rings, sides });
    },
    /**
     * a thin blade for a leg, a feeler or a fin. bend: how far its middle is lifted. across: which way it is wide, x if nothing else is said.
     * tip: how wide it still is at the end, as a share
     * @param {Point} from
     * @param {Point} to
     * @param {{ width: number, part: number, steps: number, bend?: number, across?: 'x' | 'z', tip?: number }} shape
     */
    blade(from, to, { width, part, steps, bend = 0, across = 'x', tip = 0.15 }) {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const w = width * (1 - u * (1 - tip));
        const [wideX, wideZ] = across === 'x' ? [w, 0] : [0, w];
        const x = lerp(from[0], to[0], u);
        const y = lerp(from[1], to[1], u) + bend * sin(u * PI);
        const z = lerp(from[2], to[2], u);
        const k = corner(x - wideX, y, z - wideZ, part + u * 0.09);
        corner(x + wideX, y, z + wideZ, part + u * 0.09);
        if (i < steps) square(k, 2);
      }
    },
    /**
     * @param {Point} middle
     * @param {{ radius: number, part: number, steps: number }} shape
     */
    ball([x, y, z], { radius, part, steps }) {
      for (let i = 0; i <= steps; i++)
        for (let j = 0; j <= steps; j++) {
          const down = (i / steps) * PI;
          const around = (j / steps) * TAU;
          const k = corner(x + sin(down) * cos(around) * radius, y + cos(down) * radius, z + sin(down) * sin(around) * radius, part);
          if (i < steps && j < steps) square(k, steps + 1);
        }
    },
    /** The finished body, moved to the middle and made one unit long. tail, head: where it ends, low, high: its lowest and highest point */
    finish({ tail, head, low, high }) {
      const scale = 1 / (head - tail);
      for (let i = 0; i < positions.length; i += 3) {
        positions[i] *= scale;
        positions[i + 1] = (positions[i + 1] - (low + high) / 2) * scale;
        positions[i + 2] = (positions[i + 2] - (tail + head) / 2) * scale;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', attribute(positions, 3));
      geometry.setAttribute('aE', attribute(parts, 1));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      for (const tube of tubes) closeSeam(geometry.attributes.normal, tube);
      return geometry;
    },
  };
}
