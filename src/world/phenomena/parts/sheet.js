// A sheet of little squares, for whatever gets its shape in the vertex shader: curtains of light, the tube around a stream.
import * as THREE from 'three';
import { attribute } from '../../../render/material.js';

/** x runs from 0 to 1 along its length, y from 0 to `high` across. count: how many of them are drawn */
export function createSheet(along, across, { high = 1, count = 1 } = {}) {
  const corners = [];
  const index = [];
  for (let i = 0; i <= along; i++)
    for (let j = 0; j <= across; j++) {
      corners.push(i / along, (j / across) * high, 0);
      if (i === along || j === across) continue;
      const o = i * (across + 1) + j;
      index.push(o, o + 1, o + across + 1, o + 1, o + across + 2, o + across + 1);
    }
  const sheet = new THREE.InstancedBufferGeometry();
  sheet.setAttribute('position', attribute(corners, 3));
  sheet.setIndex(index);
  sheet.instanceCount = count;
  return sheet;
}
