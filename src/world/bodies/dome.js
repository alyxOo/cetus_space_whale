// The mesh that all worlds share: rings of corners around a pole that always faces the camera, crowded where you look at the horizon.
import * as THREE from 'three';
import { abs, acos, clamp, log, max, min, PI, sqrt, TAU, v3 } from '../../core/math.js';
import { attribute } from '../../render/material.js';
import { byTier } from '../../render/stage.js';

const NEAR = 7; // radii from the middle. Closer than that a world gets the fine mesh

/** Vertex shader: dome() gives the direction of this corner in the space of the world. gap: how far apart the corners are here, in radians */
export const DOME = `
uniform mat3 uPole;uniform float uPow,uGap,uR;
varying vec3 vP,vW;
// direction of this corner in the space of the planet. gap: how far apart the corners are here, in radians
vec3 dome(out float gap){
  float t=position.x,a=position.y,th=3.14159265*pow(t,uPow);
  gap=max(3.14159265*uPow*pow(max(t,.002),uPow-1.)*uGap,1e-5);
  return uPole*vec3(sin(th)*cos(a),sin(th)*sin(a),cos(th));
}`;

/** x: how far from the pole, 0 to 1, y: the angle around it */
function createMesh(rings, sectors) {
  const points = [];
  const index = [];
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j <= sectors; j++) {
      points.push(i / rings, (j / sectors) * TAU, 0);
      if (i === rings || j === sectors) continue;
      const k = i * (sectors + 1) + j;
      index.push(k, k + sectors + 1, k + sectors + 2, k, k + sectors + 2, k + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(points, 3));
  geometry.setIndex(index);
  return { geometry, rings, sectors };
}
const kept = new Map();
/** the same mesh for everybody who wants this many rings and sectors */
function getMesh(rings, sectors) {
  const key = `${rings} ${sectors}`;
  if (!kept.has(key)) kept.set(key, createMesh(rings, sectors));
  return kept.get(key);
}

const side = v3();
const over = v3();
const UP = v3(0, 1, 0);
const RIGHT = v3(1, 0, 0);

/** lift: how high the peaks are, as a share of the radius */
export function createDome(radius, lift) {
  const [rings, sectors] = byTier([120, 220], [190, 360], [240, 448]);
  const near = getMesh(rings, sectors);
  const far = getMesh(40, 84);
  const uniforms = {
    uPole: { value: new THREE.Matrix3() },
    uPow: { value: 1.6 }, // how strongly the rings crowd around the pole
    uGap: { value: 1 / far.rings },
    uSectors: { value: far.sectors },
  };
  return {
    uniforms,
    geometry: far.geometry,
    /** turns the pole to the camera and lets the rings end just behind the horizon. toEye: direction in the space of the world. Returns the mesh to draw */
    aim(toEye, distance) {
      const mesh = distance < radius * NEAR ? near : far;
      uniforms.uGap.value = 1 / mesh.rings;
      uniforms.uSectors.value = mesh.sectors;
      side.crossVectors(abs(toEye.y) > 0.98 ? RIGHT : UP, toEye).normalize();
      over.crossVectors(toEye, side);
      uniforms.uPole.value.set(side.x, over.x, toEye.x, side.y, over.y, toEye.y, side.z, over.z, toEye.z);
      const horizon = acos(clamp(radius / max(distance, radius * 1.0005), 0, 1));
      const reach = min(horizon + sqrt(max(lift, 0.004) * 2) + 0.03, 1.95); // peaks stick out from behind the horizon
      uniforms.uPow.value = clamp(log(reach / PI) / log(0.74), 1, 9);
      return mesh.geometry;
    },
  };
}
