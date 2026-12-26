// Sea sparkle: tiny specks that hang in the water and light up where a body moves through them, as the real ones do.
// They fill a box that travels with the eye, so they cost the same wherever you are. Near worlds and clouds there are many, far out few.
import * as THREE from 'three';
import { damp, max, smoothstep } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { withinBox } from '../render/box.js';
import { add, createMaterial, LAMP, instanced, quad } from '../render/material.js';
import { byTier } from '../render/stage.js';

const BODIES = 6;
const BOX = 150;

export function createPlankton(parent) {
  const random = createRandom(505);
  const count = byTier(500, 1300, 2600);
  const spots = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) spots.set([random() * BOX, random() * BOX, random() * BOX, random()], i * 4);
  const g = quad();
  g.setAttribute('aP', instanced(spots, 4));
  g.instanceCount = count;
  const uniforms = {
    uEye: { value: new THREE.Vector3() }, // where the eye is within the box
    uBody: { value: Array.from({ length: BODIES }, () => new THREE.Vector4()) }, // middle seen from the eye, and reach of the wake
    uAxis: { value: Array.from({ length: BODIES }, () => new THREE.Vector4(0, 0, 1, 1)) }, // heading and half length
    uStir: { value: new Array(BODIES).fill(0) }, // how strongly it stirs the water
    uMuch: { value: 0 },
  };
  const mesh = add(
    new THREE.Mesh(
      g,
      createMaterial({
        ...LAMP,
        uniforms,
        vs: `
          attribute vec4 aP;
          uniform vec4 uBody[${BODIES}],uAxis[${BODIES}];uniform float uStir[${BODIES}],uMuch;
          uniform vec3 uEye;
          varying vec2 vQ;varying vec3 vC;
        void main(){vec3 p=mod(aP.xyz-uEye+${BOX / 2}.,${BOX}.)-${BOX / 2}.+vec3(sin(uT*.5+aP.w*40.),sin(uT*.4+aP.w*70.),cos(uT*.45+aP.w*90.))*.5;
          float light=0.;for(int i=0;i<${BODIES};i++){if(uStir[i]<=0.)continue;vec3 o=p-uBody[i].xyz;
            // the wake is widest behind the tail
            float s=dot(o,uAxis[i].xyz),t=clamp(s,-uAxis[i].w*3.2,uAxis[i].w),
              wide=uBody[i].w*(1.+.8*smoothstep(uAxis[i].w,-uAxis[i].w*3.,s)),d=length(o-uAxis[i].xyz*t);
            light=max(light,uStir[i]*exp(-d*d/(wide*wide))*(1.-smoothstep(uAxis[i].w*1.5,uAxis[i].w*3.4,-s)));}
          float blink=pow(.5+.5*sin(uT*(5.+aP.w*7.)+aP.w*120.),3.);light*=.35+.65*blink;float d=length(p);
          vec4 m=vec4(mat3(viewMatrix)*p,1.);
          vQ=position.xy;
          m.xy+=vQ*(.05+.13*aP.w)*step(.02,light)*(1.+light);
          gl_Position=light<.02?vec4(2.,2.,2.,1.):projectionMatrix*m;
          vC=mix(vec3(.05,.62,1.),vec3(.35,1.,.75),fract(aP.w*7.))*light*uMuch*smoothstep(2.,9.,d)*(1.-smoothstep(${BOX * 0.36}.,${BOX * 0.5}.,d));}`,
        fs: 'varying vec2 vQ;varying vec3 vC;void main(){float r=dot(vQ,vQ);gl_FragColor=vec4(vC*(exp(-r*4.)+1.5*exp(-r*30.))*(1.-smoothstep(.7,1.,r)),1.);}',
      }),
    ),
    6,
    parent,
  );
  const places = Array.from({ length: BODIES }, () => new THREE.Vector3()); // of the bodies, in the world
  mesh.onBeforeRender = (renderer, scene, camera) => {
    withinBox(uniforms.uEye.value, camera, BOX);
    const [x, y, z] = camera.matrixWorld.elements.slice(12);
    places.forEach((place, i) => {
      const { w } = uniforms.uBody.value[i];
      uniforms.uBody.value[i].set(place.x - x, place.y - y, place.z - z, w);
    });
  };
  return {
    /** bodies: the animals closest to you. rich: 0..1, how much lives here */
    update(dt, bodies, rich) {
      uniforms.uMuch.value = damp(uniforms.uMuch.value, 0.25 + 0.75 * rich, 0.5, dt);
      for (let i = 0; i < BODIES; i++) {
        const a = bodies[i];
        if (!a) {
          uniforms.uStir.value[i] = 0;
          continue;
        }
        places[i].copy(a.position);
        uniforms.uBody.value[i].w = max(a.girth, a.depth) * 1.5 + 0.8;
        uniforms.uAxis.value[i].set(a.forward.x, a.forward.y, a.forward.z, a.length * 0.5);
        uniforms.uStir.value[i] = smoothstep(2, 40, a.speed) * 1.3;
      }
    },
    dispose() {
      parent.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
