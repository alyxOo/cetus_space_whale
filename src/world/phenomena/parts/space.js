// The space of a landmark. Everything in it counts from its middle, along its own axes and in units of the map, and so do its shaders.
// The group turns it, puts it into its place and makes it as large as it should be.
import * as THREE from 'three';
import { floor, max, v3 } from '../../../core/math.js';
import { add, createMaterial } from '../../../render/material.js';
import { measure, pixels } from './sprites.js';

/** position: where it stands in the world. scale: how many units of the world one of its own is */
export function createGroup(position = v3(), scale = 1) {
  const group = new THREE.Group();
  group.position.copy(position);
  group.scale.setScalar(scale);
  return add(group);
}
export function disposeGroup(group) {
  group.traverse((object) => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  group.removeFromParent();
}

/** moves a place by whole boxes until it lies in the first one, for things that fill the same box again and again */
export function wrapInto(box, v) {
  v.x -= floor(v.x / box) * box;
  v.y -= floor(v.y / box) * box;
  v.z -= floor(v.z / box) * box;
}

// Before something solid begins a wall, so many units or half its radius away from it. For every unit that you are deeper in there it pushes you back by so
// many units a second. With more than that you would tremble at 20 pictures a second
const WALL = { thick: 34, push: 20 };
/**
 * Nobody swims through something solid in the middle: the deeper p is inside the radius, the harder it pushes outward, with up to `speed` units a second.
 * solid: the radius of the thing itself. Before that stands a wall for those who come faster
 */
export function keepOut(p, { radius, speed, solid }, out) {
  const d = p.length();
  const push = speed * max(0, 1 - d / radius) + WALL.push * max(0, solid + max(solid / 2, WALL.thick) - d);
  return out.addScaledVector(p, push / max(d, 1));
}

const inverse = new THREE.Matrix4();
/**
 * Adds a part of a landmark. Its shaders know uEye, where the eye is in the space of the part, and the vertex shader knows UNIT, how large one unit of it is.
 * The processor works out uEye right before the part is drawn, because it counts with 64 bits. The graphics card does not: far from the middle of the sky
 * its steps are so coarse that everything close to you would tremble. So shaders never touch places in the world, except for the light on solid things.
 *
 * look: vs, fs and uniforms for the material and whatever else it takes. before(eye) is called right before it is drawn too, for whoever has more to work out
 * @param {new (geometry: THREE.BufferGeometry, material: THREE.Material) => THREE.Object3D} [Shape] THREE.Mesh or THREE.Points
 */
export function addPart(geometry, { vs, fs, uniforms = {}, before = null, ...look }, order, parent, Shape = THREE.Mesh) {
  const eye = v3();
  const material = createMaterial({
    ...look,
    uniforms: { ...pixels, ...uniforms, uEye: { value: eye } },
    vs: `#define UNIT length(modelViewMatrix[0].xyz)\nuniform vec3 uEye;${vs}`,
    fs: `uniform vec3 uEye;${fs}`,
  });
  const part = new Shape(geometry, material);
  part.onBeforeRender = (renderer, scene, camera) => {
    measure(renderer);
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(part.matrixWorld).invert());
    before?.(eye);
  };
  return add(part, order, parent);
}
