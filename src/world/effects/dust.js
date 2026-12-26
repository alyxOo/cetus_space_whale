// Specks that stream past and show how fast you are. Three boxes of them around the eye, the larger ones take over when you race through open space.
import * as THREE from 'three';
import { v3 } from '../../core/math.js';
import { random } from '../../core/random.js';
import { withinBox } from '../../render/box.js';
import { add, attribute, createMaterial, GLOW } from '../../render/material.js';
import { byTier } from '../../render/stage.js';

const BOXES = [200, 1100, 5200]; // how wide they are. The shader knows them too, and at which speeds each one is seen

export function createDust() {
  const uniforms = {
    uVelocity: { value: v3() },
    uEyes: { value: BOXES.map(() => v3()) }, // where the eye is within the box of each size
  };
  const each = byTier(260, 420, 560);
  const place = [];
  const kind = []; // 0 or 1: the front or the back end of its line. Its hue. Its box
  BOXES.forEach((wide, box) => {
    for (let i = 0; i < each; i++) {
      const p = [random() * wide, random() * wide, random() * wide];
      const hue = random();
      place.push(...p, ...p);
      kind.push(0, hue, box, 1, hue, box);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(place, 3));
  geometry.setAttribute('aKind', attribute(kind, 3));
  const mesh = add(
    new THREE.LineSegments(
      geometry,
      createMaterial({
        ...GLOW,
        uniforms,
        vs: `attribute vec3 aKind;uniform vec3 uVelocity,uEyes[3];varying vec4 vC;
          void main(){float b=aKind.z,S=b<.5?200.:b<1.5?1100.:5200.,v=length(uVelocity),k=S/200.;
          float on=b<.5?(1.-smoothstep(260.,700.,v)):b<1.5?smoothstep(150.,420.,v)*(1.-smoothstep(1300.,2400.,v)):smoothstep(700.,1500.,v);
          vec3 p=mod(position-uEyes[int(b+.5)]+S*.5,S)-S*.5;vec3 q=p-uVelocity*aKind.x*(b<.5?.006+.00015*min(v,400.):.034);float d=length(p);
          vC=vec4(aKind.y<.5?vec3(.35,.70,1.):aKind.y<.8?vec3(1.,.40,.60):vec3(1.,.75,.45),
            on*(1.-smoothstep(.27*S,.49*S,d))*smoothstep(4.*k,16.*k,d)*(.16+.42*smoothstep(50.,160.,v))*(1.-aKind.x*.8));
          vec3 o=aKind.x>.5?q:p+normalize(uVelocity+1e-4)*.25*k;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*o,1.);}`,
        fs: 'varying vec4 vC;void main(){gl_FragColor=vC;}',
      }),
    ),
    6,
  );
  mesh.onBeforeRender = (renderer, scene, camera) => BOXES.forEach((wide, i) => withinBox(uniforms.uEyes.value[i], camera, wide));
  return {
    mesh,
    /** how fast the eye moves, in units a second */
    velocity: uniforms.uVelocity.value,
  };
}
