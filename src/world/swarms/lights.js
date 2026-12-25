// The food from afar: every portion is a point of light. Close by only a soft shine in the water is left of it, because there the animals themselves can
// be seen.
import * as THREE from 'three';
import { clamp, exp, v3 } from '../../core/math.js';
import { add, createMaterial, LAMP, instanced, quad } from '../../render/material.js';
import { TINT } from './colours.js';
import { DRAWN, EATEN } from './portions.js';

const FLARE = 2.5; // how much brighter a portion gets when it is drawn in
const LAST = 2.5; // one part in so many is the end of its way, in which it goes out
const EASE = 6; // how fast a light changes, as a rate per second

const VERTEX = `${TINT}attribute vec4 aP;attribute vec2 aK;uniform float uPixel,uGrown;uniform vec3 uFrom;varying vec3 vQ;varying vec4 vC;
  void main(){vec4 m=vec4(mat3(viewMatrix)*(uFrom+aP.xyz),1.);
  float d=max(.1,-m.z),far=smoothstep(30.,190.,d/uGrown),r=max(mix(2.6,1.3,far)*uGrown,d*2.1/uPixel);
  vQ=vec3(position.xy,far);m.xy+=vQ.xy*r*step(.01,aP.w)*min(1.,aP.w);gl_Position=projectionMatrix*m;
  vC=vec4(tint(aK.x)*(.8+.3*sin(uT*3.+aK.y*5.)),
    mix(.018,1.05,far)*smoothstep(3.,14.,d/uGrown)*clamp(uPixel/(d*1.6),0.,1.)*exp(-d*.00075)*aP.w);}`;
const FRAGMENT = `varying vec3 vQ;varying vec4 vC;
  void main(){float r=dot(vQ.xy,vQ.xy);
  gl_FragColor=vec4(vC.rgb*(exp(-r*5.)+1.6*vQ.z*exp(-r*40.))*(1.-smoothstep(.75,1.,r)),vC.a);}`;

/** @param {import('./portions.js').Portions} portions */
export function createLights({ count, base, mood, at, age, span, hue, phase }, parent) {
  const places = instanced(count * 4, 4).setUsage(THREE.DynamicDrawUsage); // place and strength
  const traits = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) traits.set([hue[i], phase[i]], i * 2);
  const cards = quad();
  cards.setAttribute('aP', places);
  cards.setAttribute('aK', instanced(traits, 2));
  cards.instanceCount = count;
  const uniforms = {
    uPixel: { value: 900 }, // pixels per unit at distance 1
    uFrom: { value: v3() }, // the base seen from the camera
    uGrown: { value: 1 }, // how large a light is
  };
  const mesh = add(new THREE.Mesh(cards, createMaterial({ ...LAMP, uniforms, vs: VERTEX, fs: FRAGMENT })), 6, parent);
  const lens = v3();
  mesh.onBeforeRender = (renderer, scene, camera) => uniforms.uFrom.value.copy(base).sub(lens.setFromMatrixPosition(camera.matrixWorld));

  const data = places.array;
  return {
    uniforms,
    /** the light of one portion goes out at once */
    putOut(i) {
      data[i * 4 + 3] = 0;
    },
    /** the lights of a swarm, where its portions are now. Call send() when all swarms are through */
    shine({ first, end, grown }, dt) {
      const { x, y, z } = at;
      const share = 1 - exp(-EASE * dt);
      for (let i = first; i < end; i++) {
        if (mood[i] === EATEN) continue;
        const strong = mood[i] === DRAWN ? FLARE * clamp(LAST - (LAST * age[i]) / span[i]) : 1;
        const o = i * 4;
        data[o] = x[i];
        data[o + 1] = y[i];
        data[o + 2] = z[i];
        data[o + 3] += (strong * grown - data[o + 3]) * share;
      }
    },
    send() {
      places.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.material.dispose();
      cards.dispose();
    },
  };
}
