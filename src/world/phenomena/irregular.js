// A small galaxy without arms: a loose old cloud of stars, knots where new ones are born, and the bubbles that these have blown into the gas.
import * as THREE from 'three';
import { max, pow, v3 } from '../../core/math.js';
import { GLOW, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { repeat } from '../repeat.js';
import { createGlow } from './parts/glow.js';
import { createGrains } from './parts/grains.js';
import { addPart, createGroup, disposeGroup } from './parts/space.js';
import { createStars, pickColour } from './parts/stars.js';

const COARSE_FROM = 9000; // units from the middle. Farther away the bubbles need fewer corners

// colours of the stars, as pickColour() in parts/stars.js wants them
const OLD = [
  [0.55, [1, 0.74, 0.5]],
  [0.85, [1, 0.5, 0.4]],
  [1, [0.7, 0.82, 1]],
];
const YOUNG = [
  [0.75, [0.42, 0.66, 1]],
  [1, [1, 0.2, 0.5]],
];

function scatterStars(knots, random, parent) {
  const count = byTier(5000, 11000, 18000);
  const places = new Float32Array(count * 3);
  const looks = new Float32Array(count * 4);
  const bell = () => (random() + random() + random() + random() - 2) / 1.4;
  for (let i = 0; i < count; i++) {
    const knot = i % 5 < 2 ? knots[i % knots.length] : null;
    const p = knot
      ? v3(bell(), bell(), bell()).multiplyScalar(knot.wide).add(knot.at)
      : v3(bell() * 1050 + 150, bell() * 420, bell() * 900);
    places.set([p.x, p.y, p.z], i * 3);
    const colour = pickColour(knot ? YOUNG : OLD, random());
    const light = 0.4 + pow(random(), 7) * 2.6;
    looks.set([...colour.map((c) => c * light), 3 + pow(random(), 9) * 10], i * 4);
  }
  createStars(places, looks, { parent, near: 90 });
}

const BUBBLE = {
  vs: `
    attribute vec4 aBall;
    varying vec3 vP,vE;varying float vS,vR;
    void main(){
      float n=VOL(position*.6+aBall.w*.01).r;
      vP=position;vS=fract(aBall.w*.137);vR=aBall.w;
      vec3 p=position*aBall.w*(.95+.10*n)+aBall.xyz;
      vE=p-uEye;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
  fs: `
    varying vec3 vP,vE;varying float vS,vR;
    void main(){
      float l=length(vE),g=1.-abs(dot(normalize(vP),vE/l)),near=1.-smoothstep(.2,1.6,l/vR),
        n=VOL(vP*.8+vS).r*.6+VOL(vP*2.7+vS).g*.4,f=pow(clamp(1.-abs(n-.5)*7.,0.,1.),2.)*(1.-.7*near);
      if(near>0.)f+=near*1.3*pow(VOL(vP*vec3(5.,9.,5.)+vS+n*.4).g,2.);
      gl_FragColor=vec4(
        mix(vec3(1.,.08,.36),vec3(.10,.60,1.),smoothstep(.35,.7,vS+.4*(n-.5)))*(pow(g,3.)*.55+f*.16+.03)*(.5+n),
        smoothstep(10.,160.,l)*.8);
    }`,
};
/** bubbles that the winds of young stars have blown into the gas. Returns the part, and its shape for near and far */
function blowBubbles(knots, random, parent) {
  const balls = Array.from({ length: byTier(5, 8, 11) }, (_, i) => [
    ...knots[i % knots.length].at.clone().add(random.ball(v3()).multiplyScalar(160)).toArray(),
    random.span(110, 330),
  ]);
  const shapeOf = (around, up) => {
    const shape = repeat(new THREE.SphereGeometry(1, around, up), balls.length);
    shape.setAttribute('aBall', instanced(balls.flat(), 4));
    return shape;
  };
  const near = shapeOf(byTier(48, 72, 96), byTier(32, 48, 64));
  const far = shapeOf(28, 18);
  return { bubbles: addPart(near, { ...GLOW, side: THREE.DoubleSide, ...BUBBLE }, 5, parent), near, far };
}

export function irregular({ position, scale }, { random }) {
  const group = createGroup(position, scale);
  const knots = Array.from({ length: 9 }, () => {
    const knot = { at: random.ball(v3()).multiply(v3(1500, 620, 1250)), wide: random.span(110, 330) };
    random(); // nobody needs this number, but without it every star would stand somewhere else
    return knot;
  });
  scatterStars(knots, random, group);
  // and those that you pass one by one
  createGrains(byTier(240, 480, 800), random, {
    parent: group,
    box: 640,
    size: 1.1,
    inside: 'float inside(vec3 p){vec3 q=(p-vec3(150.,0.,0.))/vec3(1500.,640.,1300.);return 1.-smoothstep(.2,1.1,dot(q,q));}',
    colour: 'vec3 grain(float h){return h<.45?vec3(1.,.74,.5):h<.7?vec3(1.,.5,.4):h<.93?vec3(.5,.72,1.):vec3(1.,.2,.5);}',
  });
  const { bubbles, near, far } = blowBubbles(knots, random, group);
  createGlow({
    radius: 2600,
    order: 5,
    parent: group,
    fall: '(vec3(.55,.42,.9)*exp(-r*3.4)*.16+vec3(1.,.5,.4)*exp(-r*7.)*.10)*(.5+VOL(vec3(q*.8,.3)).r)',
  });
  return {
    group,
    update(dt, eye) {
      bubbles.geometry = eye.length() > COARSE_FROM ? far : near;
    },
    room: (p) => 560 + max(0, p.length() - 1500),
    dispose() {
      near.dispose();
      far.dispose();
      disposeGroup(group);
    },
  };
}
