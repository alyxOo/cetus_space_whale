// Earendel, one star at the edge of everything, and the red bow of the galaxy that it lives in.
import * as THREE from 'three';
import { max, v3 } from '../../core/math.js';
import { byTier } from '../../render/stage.js';
import { createGlow } from './parts/glow.js';
import { createGrains } from './parts/grains.js';
import { addPart, createGroup, disposeGroup, keepOut } from './parts/space.js';

const STAR = 64; // its radius

export function earendel({ position, scale }, { random }) {
  const group = createGroup(position, scale);
  addPart(
    new THREE.SphereGeometry(STAR, 64, 40),
    {
      vs: `
        varying vec3 vN,vE,vW;
        void main(){
          vN=normal;vE=position-uEye;
          vW=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fs: `
        varying vec3 vN,vE,vW;
        void main(){
          // large grains with smaller ones on them, and darker toward the edge
          vec3 n=normalize(vN);
          float large=VOL(n*.9+vec3(0.,uT*.005,0.)).r,
            grains=large*.5+VOL(n*3.1-uT*.008).g*.32+VOL(n*9.7+large*.3+uT*.012).g*.18,
            nv=clamp(-dot(n,normalize(vE)),0.,1.);
          SOLID(mix(vec3(.90,.17,.03),vec3(1.,.66,.30),smoothstep(.30,.70,grains))*(.30+.70*sqrt(nv))*1.8);
        }`,
    },
    0,
    group,
  );
  // spikes like the ones a space telescope draws around a star
  createGlow({
    radius: 1500,
    order: 7,
    parent: group,
    fall: `
      (.12+.88*smoothstep(150.,1100.,far))
        *(vec3(1.,.66,.36)*(exp(-r*34.)*2.4+exp(-r*8.)*.20)
          +vec3(1.,.50,.26)*pow(max(1.-r,1e-4),3.)
            *(exp(-abs(q.x)*90.)+exp(-abs(q.y)*90.)+.5*exp(-abs(q.x*.5+q.y*.866)*90.)
              +.5*exp(-abs(q.x*.5-q.y*.866)*90.))*.9)`,
  });
  // the Sunrise Arc: the galaxy it lives in, stretched into a thin red bow by a cluster in front of it
  createGlow({
    radius: 5200,
    order: 5,
    parent: group,
    fall: `
      exp(-pow(abs((length(q-vec2(.62,-.50))-.80)/.012),2.))*smoothstep(.55,.0,abs(atan(q.y+.5,q.x-.62)-2.47))
        *vec3(1.,.13,.10)
        *(.10+.5*pow(VOL(vec3(q*4.,.2)).g,2.)+.8*exp(-pow(abs((atan(q.y+.5,q.x-.62)-2.30)/.012),2.))
          +.8*exp(-pow(abs((atan(q.y+.5,q.x-.62)-2.64)/.012),2.)))*smoothstep(900.,5000.,far)`,
  });
  // dust that glows in its light and is blown outward, slowly
  const drift = v3();
  createGrains(byTier(160, 300, 460), random, {
    parent: group,
    box: 640,
    size: 0.8,
    drift,
    inside: 'float inside(vec3 p){float r=length(p);return smoothstep(66.,110.,r)*(1.-smoothstep(200.,900.,r));}',
    colour: 'vec3 grain(float h){return h<.6?vec3(1.,.62,.30):h<.85?vec3(1.,.82,.58):vec3(1.,.30,.22);}',
  });
  return {
    group,
    update(dt, eye) {
      drift.copy(eye).normalize().multiplyScalar(5);
    },
    current: (p, out) => keepOut(p, { radius: 150, speed: 190, solid: STAR }, out),
    room: (p) => 450 + max(0, p.length() - 500),
    dispose: () => disposeGroup(group),
  };
}
