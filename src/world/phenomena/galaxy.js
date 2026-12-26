// A spiral galaxy with a black hole in its heart.
import * as THREE from 'three';
import { abs, cos, exp, log, max, PI, pow, sin, TAU, v3 } from '../../core/math.js';
import { GLOW, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { repeat } from '../repeat.js';
import { ARMS, OUTER, WINDING } from './galaxy/arms.js';
import { createBlackHole, FADE, HORIZON, INNER } from './galaxy/black-hole.js';
import { createBeam } from './parts/beam.js';
import { createGlow } from './parts/glow.js';
import { createGrains } from './parts/grains.js';
import { createGroup, addPart, disposeGroup } from './parts/space.js';
import { createStars, pickColour } from './parts/stars.js';

const YELLOW = [1, 0.7, 0.4];
/** colours of the stars in the arms, as pickColour() in parts/stars.js wants them. The pink ones are young clouds */
const IN_ARMS = [
  [0.62, [0.5, 0.7, 1]],
  [0.8, [1, 0.9, 0.8]],
  [0.93, [1, 0.16, 0.42]],
  [1, [1, 0.55, 0.25]],
];

/** stars: two arms and a yellow bulge */
function scatterStars(random, parent) {
  const count = byTier(9000, 20000, 34000);
  const places = new Float32Array(count * 3);
  const looks = new Float32Array(count * 4);
  const bell = () => (random() + random() + random() - 1.5) / 1.5;
  for (let i = 0; i < count; i++) {
    const bulge = i % 6 === 0;
    let r, a, y;
    do r = bulge ? INNER * (0.9 + 0.8 * -log(1 - random() * 0.95)) : OUTER * pow(random.span(0.05, 1), 0.72);
    while (r < INNER * 1.02 || r > OUTER * 1.02);
    if (bulge) {
      a = random() * TAU;
      y = bell() * 420 * exp(-(r - INNER) / 1200);
    } else {
      a = WINDING * log(r / OUTER) + (random() < 0.5 ? 0 : TAU / 2) + bell() * (random() < 0.3 ? 1.5 : 0.42);
      y = bell() * 95;
    }
    places.set([cos(a) * r, y, sin(a) * r], i * 3);
    const hue = random();
    const colour = bulge ? YELLOW : pickColour(IN_ARMS, hue);
    const light = 0.35 + pow(random(), 6) * 2.2;
    looks.set([...colour.map((c) => c * light), 5 + pow(random(), 7) * 20], i * 4);
  }
  createStars(places, looks, { parent, near: 90, seen: `${FADE}float seen(vec3 p){return left(p);}` });
}

/** gas: a few thin layers on top of each other */
function addGas(parent) {
  const layers = byTier(2, 4, 5);
  const numbers = Array.from({ length: layers }, (_, i) => i - (layers - 1) / 2);
  const ring = repeat(new THREE.RingGeometry(INNER * 0.78, OUTER, 160, 6).rotateX(-PI / 2), layers);
  ring.setAttribute('aLayer', instanced(numbers, 1));
  addPart(
    ring,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      vs: `
        attribute float aLayer;
        varying vec3 vP,vE;varying float vL;
        void main(){
          vP=position+vec3(0.,aLayer*62.,0.);vL=aLayer;vE=vP-uEye;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);
        }`,
      // close by a finer grain takes over where the coarse one gets blurry
      fs: `
        varying vec3 vP,vE;varying float vL;
        ${ARMS}${FADE}
        void main(){
          float l=length(vE),near=1.-smoothstep(250.,1400.,l);
          vec3 c=arms(vP.xz/${OUTER.toFixed(1)},vL);
          if(near>0.)c*=1.+near*(3.2*VOL(vec3(vP.xz*.0085,vL*.3+.1)).g+2.2*VOL(vec3(vP.xz*.027,vL*.3+.6)).g-2.7);
          float k=length(vP.xz)*${(1 / INNER).toFixed(6)};
          gl_FragColor=vec4(max(c,0.)*smoothstep(.80,.93,k)*smoothstep(.60,.90,k),
            smoothstep(.02,.25,abs(vE.y)/l)*smoothstep(20.,260.,l)*left(vP)*${(1.7 / layers).toFixed(3)});
        }`,
    },
    5,
    parent,
  );
}

export function galaxy({ position, scale, turn: [x, y, z] = [0.36, 0.2, 0.3] }, { random }) {
  const group = createGroup(position, scale);
  const flat = new THREE.Group();
  flat.rotation.set(x, y, z);
  group.add(flat);
  scatterStars(random, flat);
  addGas(flat);
  const { axis, intoFlat, current } = createBlackHole(flat, group);

  // small stars close by: along the arms, and round the hole, where they stream with the current
  const drift = v3();
  createGrains(byTier(240, 480, 800), random, {
    parent: group,
    uniforms: { uFlat: { value: intoFlat }, uAxis: { value: axis } },
    box: 640,
    size: 1.1,
    drift,
    inside: `
      uniform mat3 uFlat;uniform vec3 uAxis;
      ${ARMS}
      float inside(vec3 p){
        vec3 y=uFlat*p,c=arms(y.xz/${OUTER.toFixed(1)},0.);
        float r=length(p),h=dot(p,uAxis),core=smoothstep(${(INNER * 0.7).toFixed(1)},${INNER.toFixed(1)},r);
        return max(core*min(1.,1.6*max(c.r,c.b))*exp(-y.y*y.y/16000.),
          (1.-core)*smoothstep(${(HORIZON * 1.6).toFixed(1)},${(HORIZON * 3).toFixed(1)},r)*exp(-h*h/9000.));
      }`,
    colour: 'vec3 grain(float h){return h<.5?vec3(.55,.75,1.):h<.8?vec3(1.,.72,.42):vec3(1.,.20,.45);}',
  });

  // two jets. One of them comes toward you, the other one begins behind the hole
  const jet = (way) =>
    createBeam({
      axis: axis.clone().multiplyScalar(way),
      length: 6200,
      wide: [30, 420],
      parent: group,
      shade: `
        uniform vec3 uAxis;uniform float uLong;
        ${FADE}
        vec4 shade(float x,float t){
          float n=VOL(vec3(x*.35,t*2.4-uT*.05,.3)).r*.6+VOL(vec3(x*1.1,t*9.-uT*.16,.7)).g*.4,w=exp(-x*x*5.);
          vec3 c=mix(vec3(.55,.80,1.),vec3(.85,.10,.75),smoothstep(0.,.7,t));
          return vec4(c*(w*smoothstep(.36,.70,n)*1.1+exp(-x*x*90.)*.7*(1.-t)),
            smoothstep(.045,.14,t)*pow(max(1.-t,1e-4),1.7)*.8*left(uAxis*uLong*t));
        }`,
    });
  jet(1);
  jet(-1);
  // the light of the whole core, for far away. It keeps in front of the hole and leaves its shadow dark
  const core = v3();
  createGlow({
    at: core,
    radius: 5200,
    order: 5,
    parent: group,
    fall: '(vec3(1.,.55,.28)*exp(-r*9.)*.55+vec3(.75,.16,.45)*exp(-r*4.)*.16)*smoothstep(.035,.075,r)*smoothstep(3000.,16000.,far)',
  });

  return {
    group,
    update(dt, eye) {
      core.copy(eye).setLength(INNER * 1.05);
      current(eye, drift.set(0, 0, 0)).multiplyScalar(0.6);
    },
    current,
    hides: INNER,
    room: (p) => max(560, abs(p.length() - INNER * 0.6)),
    dispose: () => disposeGroup(group),
  };
}
