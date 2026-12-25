// The light of drifters. It is added to what is behind it, it answers a sound, and it goes out in the distance.
import * as THREE from 'three';
import { FLIGHT } from '../../config.js';
import { createMaterial, LAMP } from '../../render/material.js';

const SOUNDS = 4; // so many may be on their way at the same time. A long song is one after the other, and those far away still wait for the first
/** the last sounds that they heard: where each of them left and when, and how strong it was. All drifters share these uniforms */
export const createCall = () => ({
  uCall: { value: Array.from({ length: SOUNDS }, () => new THREE.Vector4(0, 0, 0, -999)) },
  uCalled: { value: new Array(SOUNDS).fill(0) },
});

const ANSWER = `
  uniform vec4 uCall[${SOUNDS}];
  uniform float uCalled[${SOUNDS}];
  // light that answers a sound: it starts when the wave arrives and fades within seconds
  float answer(vec3 p){
    float light=0.;
    for(int i=0;i<${SOUNDS};i++){
      float t=uT-uCall[i].w-distance(p,uCall[i].xyz)/${FLIGHT.soundSpeed.toFixed(1)};
      light=max(light,uCalled[i]*step(0.,t)*exp(-max(t,0.)*.75));
    }
    return light;
  }
`;
const fragment = (glow) => `
  varying vec4 vK;
  varying vec3 vW,vN;
  varying vec2 vH;
  varying float vFar;
  float sq(float x){return x*x;}
  // u is clamped: interpolation can push it a hair beyond 1, and pow() of a negative number is not a number
  void main(){
    float part=vK.x,u=clamp(vK.y,0.,1.),v=vK.z,s=vK.w,hue=vH.x,wake=vH.y,a=0.;
    vec3 c=vec3(1.),V=normalize(cameraPosition-vW),L=normalize(uSunP-vW),n=normalize(vN);
    float rim=pow(1.-min(1.,abs(dot(n,V))),2.4);
    ${glow}
    if(part>.5&&part<2.5)a*=1.-.75*abs(s)*step(abs(s),1.5);
    float through=.75+.6*pow(max(dot(-V,L),0.),3.);
    gl_FragColor=vec4(clamp(c*a*through*(1.+1.1*wake),0.,20.),vFar);
  }`;

/**
 * The material of something that glows. Its places are counted from the middle of its mesh, because far out in space the numbers of a graphics card are
 * too rough to count from the origin.
 * vs: a vertex shader that can call answer(place) and knows uEye, the eye seen from the middle. It has to set vK, the mark of the point, vW and vN, its place and
 * normal in the world,
 * vH, its hue and how excited it is, and vFar, how much of its light still arrives. glow: see Kind in kinds.js
 */
export function createLight(geometry, { vs, glow, uniforms }) {
  const uEye = { value: new THREE.Vector3() };
  const material = createMaterial({
    ...LAMP,
    side: THREE.DoubleSide,
    uniforms: { ...uniforms, uEye },
    vs: `uniform vec3 uEye;${ANSWER}${vs}`,
    fs: fragment(glow),
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.onBeforeRender = (renderer, scene, camera) => uEye.value.setFromMatrixPosition(camera.matrixWorld).sub(mesh.position);
  return mesh;
}
