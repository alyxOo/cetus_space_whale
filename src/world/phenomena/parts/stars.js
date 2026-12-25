// Many stars at once, as points of light.
import * as THREE from 'three';
import { attribute, GLOW } from '../../../render/material.js';
import { addPart } from './space.js';
import { SPARK } from './sprites.js';

/** table: rows of [up to, colour], rising to 1. The numbers say how many stars have a colour: up to 0.3 the first one, up to 0.8 the second one. hue: 0..1 */
export const pickColour = (table, hue) => table.find(([upTo]) => hue < upTo)[1];

/**
 * places: x y z of each star, looks: r g b and radius. near: they fade when you come closer than this.
 * largest: a star is a point of light, so however close it is, it never looks wider than this share of half the picture.
 * seen: GLSL `float seen(vec3 p)`, 0..1, how much of the star at p there is to see
 */
export function createStars(places, looks, { parent, order = 5, near = 60, largest = 0.07, seen = 'float seen(vec3 p){return 1.;}' }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(places, 3));
  geometry.setAttribute('aLook', attribute(looks, 4));
  return addPart(
    geometry,
    {
      ...GLOW,
      uniforms: { uNear: { value: near } },
      vs: `
        attribute vec4 aLook;
        uniform float uPixels,uNear;
        varying vec3 vC;
        ${seen}
        void main(){
          vec4 m=modelViewMatrix*vec4(position,1.);
          float d=max(.1,-m.z),s=aLook.w*UNIT*projectionMatrix[1][1]*uPixels/d;
          gl_Position=projectionMatrix*m;
          gl_PointSize=clamp(s*2.,2.,${largest.toFixed(3)}*uPixels)*step(.5,-m.z);
          vC=aLook.rgb*min(1.,s*s)*smoothstep(uNear*.15,uNear,d/UNIT)*seen(position);
        }`,
      fs: `varying vec3 vC;${SPARK}void main(){gl_FragColor=vec4(vC*spark(gl_PointCoord*2.-1.),1.);}`,
    },
    order,
    parent,
    THREE.Points,
  );
}
