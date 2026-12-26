// The surface of a sea, seen from below: a bright round window through which the whole sky comes in, a mirror all around it, and waves that let both of them
// shiver. Whoever is above never sees it, there the ground shows the water. In a hole in the ice it is the same, see ice/ceiling.js.
import * as THREE from 'three';
import { AIR } from '../../render/glsl.js';
import { add, createMaterial } from '../../render/material.js';
import { DOME } from './dome.js';
import { SWELL } from './swell.js';

// vE: from the eye to this corner. The eye may be a hand's breadth below the surface, so it is worked out without large numbers
const vertex = `${DOME}varying vec3 vE;
void main(){
  float gap;
  vec3 P=dome(gap);
  vec4 q=vec4(P*uR,1.),e=modelViewMatrix*q;
  vP=P;vW=(modelMatrix*q).xyz;vE=e.xyz*mat3(viewMatrix);
  gl_Position=projectionMatrix*e;
}`;

/**
 * Shader code for the fragments of a surface that is seen from below. defines: those of the world
 *   fromBelow(P, G, d, far)  what is seen there. P: its direction in the space of the world, G: the same in space, d: the way of the eye, far: units to it
 */
export const FROM_BELOW = `
uniform mat4 modelMatrix;uniform samplerCube uSky;uniform float uR,uAirH;uniform vec3 uCtr,uAirK,uSunInk[3];uniform vec2 uSunSize;
${SWELL}
#ifdef AIR
${AIR}
#endif
// the sun. y: how high in its picture, -1 to 1. Its slices would only be thin lines in all these waves
vec3 sunny(float y){return mix(mix(uSunInk[0],uSunInk[1],smoothstep(-.72,.16,y)),uSunInk[2],smoothstep(.02,.92,y))*3.;}
// what one would see up there
vec3 above(vec3 r,vec3 G,vec3 L){
  vec3 e=textureLod(uSky,r,1.).rgb,c=e*e*.9+glow(r,L);
  float disc=smoothstep(uSunSize.x,uSunSize.y,dot(r,L));
  if(disc>0.)c=mix(c,sunny((r.y-L.y)/sqrt(1.-uSunSize.x*uSunSize.x)),disc);
#ifdef AIR
  vec3 through,haze=airLight(uCtr+G*uR*1.0001,r,1e9,uCtr,uR,uAirH,uAirK,L,through);c=c*through+haze;
#endif
  return c;
}
vec3 fromBelow(vec3 P,vec3 G,vec3 d,float far){
  vec3 L=normalize(uSunP-uCtr-G*uR),s=swell(P*uR,far),N=-normalize(mat3(modelMatrix)*(P-s+P*dot(s,P)));
  float away=dot(d,N);
  if(away>-.02)N=normalize(N-d*(away+.02)); // the far side of a wave that nobody can see
  vec3 r=refract(d,N,1.33),m=reflect(d,N);
  // the mirror shows the sea below it
  vec3 o=seaLight(normalize(m-uSea.xyz*max(dot(m,uSea.xyz)+.04,0.)),900.,0.);
  if(dot(r,r)>.5)o=mix(above(r,G,L)*1.5,o,.02+.98*pow(1.-max(-dot(r,N),0.),5.));
  return o;
}`;
const fragment = `varying vec3 vP,vW,vE;
${FROM_BELOW}
void main(){vec3 P=normalize(vP);float far=length(vE);SOLID(fromBelow(P,normalize(mat3(modelMatrix)*P),vE/far,far));}`;

/** uniforms and defines: all those of the world, geometry: what the ground is drawn with at the moment, trim: see dome.js */
export function createUnderside({ uniforms, defines, geometry, trim, parent }) {
  const material = createMaterial({ uniforms, defines, side: THREE.BackSide, vs: vertex, fs: fragment });
  const mesh = add(new THREE.Mesh(geometry, material), 0, parent);
  mesh.onBeforeRender = trim;
  mesh.visible = false;
  return {
    show: (isIn) => (mesh.visible = isIn),
    /** @param {THREE.BufferGeometry} shape what the ground is drawn with right now */
    update: (shape) => (mesh.geometry = shape),
    dispose: () => material.dispose(),
  };
}
