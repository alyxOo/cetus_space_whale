// Small things that always face you: squares for sparks and lights that never get smaller than a pixel.
import * as THREE from 'three';
import { attribute } from '../../../render/material.js';

/** half the height of the picture in pixels, for SPRITE. measure() keeps it right */
export const pixels = { uPixels: { value: 540 } };
/** for `onBeforeRender` of everything that uses SPRITE, because the picture may go to a target of another size every time */
export function measure(renderer) {
  const target = renderer.getRenderTarget();
  pixels.uPixels.value = (target ? target.height : renderer.domElement.height) / 2;
}

/**
 * card(m, r, q): puts corner q of a square of radius r at m, a place as the camera sees it, and returns its brightness.
 * Tiny ones stay a pixel wide and get darker instead. sprite(p, r, q): the same with a place and a radius in the space of the landmark.
 * streak(m, g, r, q): the same as card, but drawn out by g to both sides
 */
export const SPRITE = `
  uniform float uPixels;
  float card(vec3 m,float r,vec2 q){
    float d=max(.1,-m.z),k=max(r,1.3*d/(projectionMatrix[1][1]*uPixels));
    m.xy+=q*k;
    gl_Position=projectionMatrix*vec4(m,1.);
    return min(1.,r*r/(k*k))*step(.5,-m.z);
  }
  float sprite(vec3 p,float r,vec2 q){
    return card((modelViewMatrix*vec4(p,1.)).xyz,r*length(modelViewMatrix[0].xyz),q);
  }
  float streak(vec3 m,vec3 g,float r,vec2 q){
    float k=max(r,1.3*max(.1,-m.z)/(projectionMatrix[1][1]*uPixels));
    m+=normalize(cross(m,g)+1e-5)*q.x*k+g*q.y;
    gl_Position=projectionMatrix*vec4(m,1.);
    return min(1.,r/k)*step(.5,-m.z);
  }`;
/** the light of a round soft spark, q from -1 to 1 */
export const SPARK = 'float spark(vec2 q){float r=dot(q,q);return (exp(-r*4.5)+1.4*exp(-r*34.))*(1.-smoothstep(.7,1.,r));}\n';

/** a square from -1 to 1 for one single thing. For many of them there is quad() in render/material.js */
export function createCard() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}
