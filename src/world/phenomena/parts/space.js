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

/** nobody swims through something solid in the middle: the deeper p is inside the radius, the harder it pushes outward. speed: units a second */
export function keepOut(p, radius, speed, out) {
  const d = p.length();
  return d < radius ? out.addScaledVector(p, (speed * (1 - d / radius)) / max(d, 1)) : out;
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
