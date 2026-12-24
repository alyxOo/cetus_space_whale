// The body of a drifter: bells that the shader pumps, and threads that it turns to the eye.
import * as THREE from 'three';
import { cos, sin, TAU } from '../../core/math.js';
import { attribute } from '../../render/material.js';

/** @typedef {ReturnType<typeof createBody>} Body */
/**
 * The parts of a body, as the shaders know them. Every point carries a mark of four numbers, aK in the shaders: its part, u from the top to the rim of a bell or
 * from the root to the end of a thread, v the way round the axis, and s, the side of a thread, -1 or 1
 */
export const PART = {
  bell: 0,
  arm: 1, // ruffled mouth arms. With -3 or 3 for s the wings of a sea angel
  thread: 2, // tentacles
  organ: 3, // stomach, gonads
  eye: 4,
  stem: 5, // of a siphonophore
};

export function createBody() {
  const positions = [];
  const marks = [];
  const index = [];
  const vertex = (place, mark) => {
    positions.push(place[0], place[1], place[2]);
    marks.push(mark[0], mark[1], mark[2], mark[3]);
    return positions.length / 3 - 1;
  };
  return {
    vertex,
    /** three corners each */
    triangles: (...corners) => index.push(...corners),
    /** a bell of revolution: at(u, v) -> [radius, height], u from the top to the rim */
    bell(at, rings, sides, part = PART.bell) {
      const first = positions.length / 3;
      for (let i = 0; i <= rings; i++)
        for (let j = 0; j <= sides; j++) {
          const v = (j / sides) * TAU;
          const [r, y] = at(i / rings, v);
          vertex([0 + cos(v) * r, y, 0 + sin(v) * r], [part, i / rings, v, 0]); // 0 + -0 is 0, where r is 0
          if (i < rings && j < sides) {
            const k = first + i * (sides + 1) + j;
            index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1);
          }
        }
    },
    /** A thread hangs at v round the axis. root: how far from it, height: how high it begins, long: how long it is. The shader makes a ribbon of it */
    thread(v, { root, height, long, steps, part = PART.thread }) {
      const first = positions.length / 3;
      for (let i = 0; i <= steps; i++) {
        for (const s of [-1, 1]) vertex([root, height, long], [part, i / steps, v, s]);
        if (i === steps) continue;
        const k = first + i * 2;
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    },
    finish() {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', attribute(positions, 3));
      g.setAttribute('aK', attribute(marks, 4));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    },
  };
}
