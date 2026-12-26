// A pool of small squares, enough of them from the start, so that nothing is created while you play. The oldest one makes room for the next.
import * as THREE from 'three';
import { add, createMaterial, LAMP, instanced, quad } from '../../render/material.js';

const LONG_AGO = -99; // seconds. Whatever began then is over
const REACH = 3000; // units from the point that all places are counted from. It moves on when something begins farther away

/**
 * @param {number} size  how many squares there are
 * @param {string[]} names  what the shader knows about each of them, as attributes with four numbers. The first one is its place, and when it began or
 *   how large it is. Below zero there is nothing to see yet. Places are counted from the middle of the mesh, so the shader has to use modelViewMatrix
 * @param {{ vs: string, fs: string, uniforms?: object, order?: number, side?: THREE.Side, light?: object }} look  light: LAMP adds it to what is behind, VEIL
 *   covers that
 */
export function createPool(size, names, { vs, fs, uniforms = {}, order = 7, side = THREE.FrontSide, light = LAMP }) {
  const geometry = quad();
  const slots = Object.fromEntries(
    names.map((name) => [name, instanced(new Float32Array(size * 4).fill(name === names[0] ? LONG_AGO : 0), 4)]),
  );
  for (const [name, slot] of Object.entries(slots)) {
    slot.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, slot);
  }
  geometry.instanceCount = size;
  const mesh = add(new THREE.Mesh(geometry, createMaterial({ ...light, side, uniforms, vs, fs })), order);
  const places = slots[names[0]];
  const base = mesh.position; // far out in space the numbers of a graphics card are too rough to count from the origin
  function moveBase({ x, y, z }) {
    for (let i = 0; i < size; i++) places.setXYZ(i, places.getX(i) + base.x - x, places.getY(i) + base.y - y, places.getZ(i) + base.z - z);
    base.set(x, y, z);
  }
  let last = 0;
  return {
    mesh,
    slots,
    /** writes down where slot i is, and its fourth number */
    place(i, p, w) {
      if (base.distanceToSquared(p) > REACH ** 2) moveBase(p);
      places.setXYZW(i, p.x - base.x, p.y - base.y, p.z - base.z, w);
    },
    /** the number of the next slot to fill */
    next: () => (last = (last + 1) % size),
    /** everything that was filled goes to the graphics card */
    changed: () => names.forEach((name) => (slots[name].needsUpdate = true)),
  };
}
