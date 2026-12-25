// A beam of light, always seen from its broad side: jets, and the lighthouse of a pulsar.
import * as THREE from 'three';
import { attribute, GLOW } from '../../../render/material.js';
import { addPart } from './space.js';

/**
 * It begins in the middle of the landmark. axis: direction, may change at any time. wide: [at its start, at its end].
 * shade: GLSL `vec4 shade(float x, float t)`, colour and strength, x from -1 to 1 across, t along
 */
export function createBeam({ axis, length, wide, shade, uniforms = {}, order = 6, parent }) {
  const steps = 40;
  const corners = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    corners.push(-1, i / steps, 0, 1, i / steps, 0);
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(corners, 3));
  geometry.setIndex(index);
  return addPart(
    geometry,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      uniforms: { ...uniforms, uAxis: { value: axis }, uLong: { value: length }, uWide: { value: new THREE.Vector2(...wide) } },
      vs: `
        uniform vec3 uAxis;uniform float uLong;uniform vec2 uWide;
        varying vec3 vK;
        void main(){
          float t=position.y*position.y;
          vec3 p=uAxis*uLong*t,e=p-uEye,s=cross(uAxis,e);
          float l=length(s);
          vK=vec3(position.x,t,l/max(length(e),1.));
          p+=s/max(l,1e-3)*position.x*mix(uWide.x,uWide.y,t);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      // seen along its axis a flat beam would show its edge, so it fades there and the maker adds a flash instead
      fs: `varying vec3 vK;${shade}void main(){vec4 c=shade(vK.x,vK.y);c.a*=smoothstep(.02,.22,vK.z);gl_FragColor=c;}`,
    },
    order,
    parent,
  );
}
