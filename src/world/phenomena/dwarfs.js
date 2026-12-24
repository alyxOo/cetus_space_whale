// Two quiet places: a small galaxy without arms, and Earendel, one star at the edge of everything.
import * as THREE from 'three';
import { max, pow, v3 } from '../../core/math.js';
import { GLOW, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { addPart, createGlow, createGrains, createGroup, createStars, disposeGroup } from './kit.js';

export function irregular({ position, scale }, { random }) {
  const group = createGroup(position, scale);
  const count = byTier(5000, 11000, 18000);
  const places = new Float32Array(count * 3);
  const looks = new Float32Array(count * 4);
  // a loose old cloud, and knots where stars are being born
  const knots = Array.from({ length: 9 }, () => ({
    at: random.ball(v3()).multiply(v3(1500, 620, 1250)),
    wide: random.span(110, 330),
    hue: random(),
  }));
  const bell = () => (random() + random() + random() + random() - 2) / 1.4;
  for (let i = 0; i < count; i++) {
    const knot = i % 5 < 2 ? knots[i % knots.length] : null;
    const p = knot
      ? v3(bell(), bell(), bell()).multiplyScalar(knot.wide).add(knot.at)
      : v3(bell() * 1050 + 150, bell() * 420, bell() * 900);
    places.set([p.x, p.y, p.z], i * 3);
    const hue = random();
    const colour = knot
      ? hue < 0.75
        ? [0.42, 0.66, 1]
        : [1, 0.2, 0.5]
      : hue < 0.55
        ? [1, 0.74, 0.5]
        : hue < 0.85
          ? [1, 0.5, 0.4]
          : [0.7, 0.82, 1];
    const light = 0.4 + pow(random(), 7) * 2.6;
    looks.set([...colour.map((c) => c * light), 3 + pow(random(), 9) * 10], i * 4);
  }
  createStars(places, looks, { parent: group, near: 90 });
  // and those that you pass one by one
  createGrains(byTier(240, 480, 800), random, {
    parent: group,
    box: 640,
    size: 1.1,
    inside: 'float inside(vec3 p){vec3 q=(p-vec3(150.,0.,0.))/vec3(1500.,640.,1300.);return 1.-smoothstep(.2,1.1,dot(q,q));}',
    colour: 'vec3 grain(float h){return h<.45?vec3(1.,.74,.5):h<.7?vec3(1.,.5,.4):h<.93?vec3(.5,.72,1.):vec3(1.,.2,.5);}',
  });
  // bubbles that the winds of young stars have blown into the gas
  const balls = Array.from({ length: byTier(5, 8, 11) }, (_, i) => [
    ...knots[i % knots.length].at.clone().add(random.ball(v3()).multiplyScalar(160)).toArray(),
    random.span(110, 330),
  ]);
  const createBubbles = (around, up) => {
    const shells = new THREE.InstancedBufferGeometry().copy(new THREE.SphereGeometry(1, around, up));
    shells.setAttribute('aBall', instanced(balls.flat(), 4));
    shells.instanceCount = balls.length;
    return shells;
  };
  const fine = createBubbles(byTier(48, 72, 96), byTier(32, 48, 64));
  const coarse = createBubbles(28, 18);
  const bubbles = addPart(
    fine,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      vs: `attribute vec4 aBall;varying vec3 vP,vE;varying float vS,vR;void main(){float n=VOL(position*.6+aBall.w*.01).r;vP=position;vS=fract(aBall.w*.137);vR=aBall.w;vec3 p=position*aBall.w*(.95+.10*n)+aBall.xyz;vE=p-uEye;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fs: `varying vec3 vP,vE;varying float vS,vR;void main(){float l=length(vE),g=1.-abs(dot(normalize(vP),vE/l)),near=1.-smoothstep(.2,1.6,l/vR),n=VOL(vP*.8+vS).r*.6+VOL(vP*2.7+vS).g*.4,f=pow(clamp(1.-abs(n-.5)*7.,0.,1.),2.)*(1.-.7*near);if(near>0.)f+=near*1.3*pow(VOL(vP*vec3(5.,9.,5.)+vS+n*.4).g,2.);
        gl_FragColor=vec4(mix(vec3(1.,.08,.36),vec3(.10,.60,1.),smoothstep(.35,.7,vS+.4*(n-.5)))*(pow(g,3.)*.55+f*.16+.03)*(.5+n),smoothstep(10.,160.,l)*.8);}`,
    },
    5,
    group,
  );
  createGlow({
    radius: 2600,
    order: 5,
    parent: group,
    fall: '(vec3(.55,.42,.9)*exp(-r*3.4)*.16+vec3(1.,.5,.4)*exp(-r*7.)*.10)*(.5+VOL(vec3(q*.8,.3)).r)',
  });
  return {
    group,
    update(dt, eye) {
      bubbles.geometry = eye.length() > 9000 ? coarse : fine;
    },
    room: (p) => 560 + max(0, p.length() - 1500),
    dispose() {
      fine.dispose();
      coarse.dispose();
      disposeGroup(group);
    },
  };
}

export function earendel({ position, scale }, { random }) {
  const group = createGroup(position, scale);
  addPart(
    new THREE.SphereGeometry(64, 64, 40),
    {
      vs: 'varying vec3 vN,vE,vW;void main(){vN=normal;vE=position-uEye;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fs: 'varying vec3 vN,vE,vW;void main(){vec3 n=normalize(vN);float w=VOL(n*.9+vec3(0.,uT*.005,0.)).r,g=w*.5+VOL(n*3.1-uT*.008).g*.32+VOL(n*9.7+w*.3+uT*.012).g*.18,v=clamp(-dot(n,normalize(vE)),0.,1.);SOLID(mix(vec3(.90,.17,.03),vec3(1.,.66,.30),smoothstep(.30,.70,g))*(.30+.70*sqrt(v))*1.8);}',
    },
    0,
    group,
  );
  // spikes like the ones a space telescope draws around a star
  createGlow({
    radius: 1500,
    order: 7,
    parent: group,
    fall: '(.12+.88*smoothstep(150.,1100.,far))*(vec3(1.,.66,.36)*(exp(-r*34.)*2.4+exp(-r*8.)*.20)+vec3(1.,.50,.26)*pow(max(1.-r,1e-4),3.)*(exp(-abs(q.x)*90.)+exp(-abs(q.y)*90.)+.5*exp(-abs(q.x*.5+q.y*.866)*90.)+.5*exp(-abs(q.x*.5-q.y*.866)*90.))*.9)',
  });
  // the Sunrise Arc: the galaxy it lives in, stretched into a thin red bow by a cluster in front of it
  createGlow({
    radius: 5200,
    order: 5,
    parent: group,
    fall: `exp(-pow((length(q-vec2(.62,-.50))-.80)/.012,2.))*smoothstep(.55,.0,abs(atan(q.y+.5,q.x-.62)-2.47))*vec3(1.,.13,.10)*(.10+.5*pow(VOL(vec3(q*4.,.2)).g,2.)+.8*exp(-pow((atan(q.y+.5,q.x-.62)-2.30)/.012,2.))+.8*exp(-pow((atan(q.y+.5,q.x-.62)-2.64)/.012,2.)))*smoothstep(900.,5000.,far)`,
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
    current(p, out) {
      const d = p.length();
      return d < 150 ? out.addScaledVector(p, (190 * (1 - d / 150)) / max(d, 1)) : out;
    },
    room: (p) => 450 + max(0, p.length() - 500),
    dispose: () => disposeGroup(group),
  };
}
