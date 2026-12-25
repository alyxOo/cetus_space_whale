// Everything that makes materials and puts things into the scene.
import * as THREE from 'three';
import { COMMON, PAINT } from './glsl.js';
import { scene, shared } from './stage.js';
import { SEA } from './water.js';

const SOLID = '#define SOLID(c) gl_FragColor=whole(vec4(sunk(c,vW),length(vW-cameraPosition)*.001))\n';

/** A shader material with the shared uniforms and shader code. paint: also include the slow noise for painting textures */
export const createMaterial = ({ vs = '', fs = '', uniforms = {}, paint = false, ...options }) =>
  new THREE.ShaderMaterial({
    ...options,
    uniforms: { ...shared, ...SEA, ...uniforms },
    vertexShader: COMMON + vs,
    fragmentShader: SOLID + COMMON + (paint ? PAINT : '') + fs,
  });

// The alpha channel stores distance, so see-through things must leave it alone. What nobody can see through has to write it, or gas behind it is drawn before it.
const KEEP_DISTANCE = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
  transparent: true,
  depthWrite: false,
};
/** light that is added to what is behind it */
export const GLOW = { ...KEEP_DISTANCE, blendDst: THREE.OneFactor };
/** something half transparent that covers what is behind it */
export const VEIL = { ...KEEP_DISTANCE, blendDst: THREE.OneMinusSrcAlphaFactor };

/**
 * Adds an object. Nothing is culled by three.js, because most shapes move in their shaders. Draw order: sky -100, sun -80, solid 0, veils 4, glow 5 to 8
 * @param {THREE.Object3D} [parent]
 */
export const add = (object, order = 0, parent = scene) => {
  object.frustumCulled = false;
  object.renderOrder = order;
  parent.add(object);
  return object;
};

/** numbers as they are, or room for that many */
const floats = (data) => (data instanceof Float32Array ? data : new Float32Array(data));
export const attribute = (data, size) => new THREE.BufferAttribute(floats(data), size);
export const instanced = (data, size) => new THREE.InstancedBufferAttribute(floats(data), size);

/** a square from -1 to 1 for cards and sparks, ready for instancing */
export const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', attribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
