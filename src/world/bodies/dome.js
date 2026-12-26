// The mesh that all worlds share: rings of corners around a pole that always faces the camera, crowded where you look at the horizon.
import * as THREE from 'three';
import { abs, acos, atan2, ceil, clamp, floor, log, max, min, PI, round, sqrt, TAU, v3 } from '../../core/math.js';
import { attribute } from '../../render/material.js';
import { byTier } from '../../render/stage.js';

const NEAR = 7; // radii from the middle. Closer than that a world gets the fine mesh
const TINY = 30; // and from there on it is so small in the picture that a rough one does
const SLICE = 8; // sectors. The triangles stand slice by slice in the mesh, so that a part of them can be drawn, and that a card uses most corners again at once
const MOST = 0.55; // of all slices. When more of them are in the picture the whole mesh is drawn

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

/** x: how far from the pole, 0 to 1, y: the angle around it. The first slices stand there a second time, after the last ones, so that any part of the round is one run */
function createMesh(rings, sectors) {
  const points = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= sectors; j++) points.push(i / rings, (j / sectors) * TAU, 0);
  const slices = sectors / SLICE;
  const index = [];
  for (let slice = 0; slice < slices + ceil(slices * MOST); slice++)
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < SLICE; j++) {
        const k = i * (sectors + 1) + (slice % slices) * SLICE + j;
        index.push(k, k + sectors + 1, k + sectors + 2, k, k + sectors + 2, k + 1);
      }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(points, 3));
  geometry.setIndex(index);
  const mesh = { geometry, rings, sectors, slices, each: rings * SLICE * 6 };
  geometry.setDrawRange(0, slices * mesh.each);
  return mesh;
}
const kept = new Map();
/** the same mesh for everybody who wants this many rings and sectors */
function getMesh(rings, sectors) {
  const key = `${rings} ${sectors}`;
  if (!kept.has(key)) kept.set(key, createMesh(rings, sectors));
  return kept.get(key);
}

const UP = v3(0, 1, 0);
const RIGHT = v3(1, 0, 0);

const axes = [v3(), v3(), v3()]; // of a camera: to the right, up, and back
const way = v3();
/**
 * Which slices a camera sees that stands on the pole: { first, count }, or null for all of them, because it sees the pole. pole, side, over: as in aim().
 * inward(v): turns a direction into the space of the world
 */
function slicesIn({ matrixWorld, projectionMatrix }, slices, { pole, side, over, inward }) {
  matrixWorld.extractBasis(...axes);
  const [right, up, back] = axes.map(inward);
  // where the edges of the picture lie, for each unit ahead. A menu may have moved it aside
  const { elements: p } = projectionMatrix;
  const across = [-1, 1].map((edge) => (p[8] + edge) / p[0]);
  const upward = [-1, 1].map((edge) => (p[9] + edge) / p[5]);
  // the line from the eye to the middle of the world, for both of its ends
  const ahead = -pole.dot(back);
  const isBetween = (x, edges) => abs(x - (edges[0] + edges[1]) / 2) < (edges[1] - edges[0]) * 0.55;
  if (isBetween(pole.dot(right) / ahead, across) && isBetween(pole.dot(up) / ahead, upward)) return null;
  const middle = atan2(-back.dot(over), -back.dot(side));
  let from = 0;
  let to = 0;
  for (const x of across)
    for (const y of upward) {
      way.copy(right).multiplyScalar(x).addScaledVector(up, y).sub(back);
      const turn = atan2(way.dot(over), way.dot(side)) - middle;
      from = min(from, turn - TAU * round(turn / TAU));
      to = max(to, turn - TAU * round(turn / TAU));
    }
  const first = floor(((middle + from) / TAU) * slices - 0.1);
  const count = ceil(((middle + to) / TAU) * slices + 0.1) - first;
  return count > slices * MOST ? null : { first: ((first % slices) + slices) % slices, count };
}

/**
 * lift: how high the peaks are, as a share of the radius. inward(v): turns a direction in space into the space of the world, see spin.js. isSmooth: it has no
 * hills, so that half as many corners will do
 */
export function createDome(radius, lift, inward, isSmooth = false) {
  const [rings, sectors] = isSmooth ? byTier([64, 112], [96, 184], [120, 224]) : byTier([120, 224], [190, 360], [240, 448]);
  const near = getMesh(rings, sectors);
  const far = getMesh(40, 80);
  const tiny = getMesh(18, 40);
  const [pole, side, over] = [v3(), v3(), v3()]; // toward the camera, and across, in the space of the world
  const eye = v3(1e9); // where that camera was
  const uniforms = {
    uPole: { value: new THREE.Matrix3() },
    uPow: { value: 1.6 }, // how strongly the rings crowd around the pole
    uGap: { value: 1 / far.rings },
    uSectors: { value: far.sectors },
  };
  return {
    uniforms,
    geometry: far.geometry,
    /**
     * Of a world close by only that part is drawn that lies before the camera. This is the onBeforeRender of everything that is drawn with its mesh. Another
     * camera than the one it was aimed at gets all of it
     */
    trim(renderer, stage, camera, geometry) {
      if (geometry !== near.geometry) return;
      const isThere = way.setFromMatrixPosition(camera.matrixWorld).distanceToSquared(eye) < 1e-6;
      const seen = isThere ? slicesIn(camera, near.slices, { pole, side, over, inward }) : null;
      const { first, count } = seen ?? { first: 0, count: near.slices };
      geometry.setDrawRange(first * near.each, count * near.each);
    },
    /**
     * Turns the pole to the camera and lets the rings end just behind the horizon. toEye: direction in the space of the world, at: where the camera is.
     * Returns the mesh to draw
     */
    aim(toEye, distance, at) {
      const mesh = distance < radius * NEAR ? near : distance < radius * TINY ? far : tiny;
      pole.copy(toEye);
      eye.copy(at);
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
