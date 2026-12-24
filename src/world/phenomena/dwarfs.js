// Two quiet places: a small galaxy without arms, and Earendel, one star at the edge of everything.
import * as THREE from 'three';
import { max, pow, v3 } from '../../core/math.js';
import { add, createMaterial, GLOW, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { createGlow, createGroup, createStars, disposeGroup } from './kit.js';

export function irregular({ position }, { random }) {
  const group = createGroup(position);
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
  createStars(places, looks, { parent: group, near: 330 });
  // bubbles that the winds of young stars have blown into the gas
  const bubbles = byTier(5, 8, 11);
  const shell = new THREE.InstancedBufferGeometry().copy(new THREE.SphereGeometry(1, 48, 32));
  shell.setAttribute(
    'aBall',
    instanced(
      Array.from({ length: bubbles }, (_, i) => [
        ...knots[i % knots.length].at.clone().add(random.ball(v3()).multiplyScalar(160)).toArray(),
        random.span(110, 330),
      ]).flat(),
      4,
    ),
  );
  shell.instanceCount = bubbles;
  add(
    new THREE.Mesh(
      shell,
      createMaterial({
        ...GLOW,
        side: THREE.DoubleSide,
        vs: `attribute vec4 aBall;varying vec3 vP,vN,vW;varying float vS;void main(){float n=VOL(position*.6+aBall.w*.01).r;vP=position;vS=fract(aBall.w*.137);vec4 w=modelMatrix*vec4(position*aBall.w*(.95+.10*n)+aBall.xyz,1.);vW=w.xyz;vN=mat3(modelMatrix)*position;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fs: `varying vec3 vP,vN,vW;varying float vS;void main(){vec3 e=vW-cameraPosition;float l=length(e),g=1.-abs(dot(normalize(vN),e/l)),n=VOL(vP*.8+vS).r*.6+VOL(vP*2.7+vS).g*.4,f=pow(clamp(1.-abs(n-.5)*7.,0.,1.),2.);
          gl_FragColor=vec4(mix(vec3(1.,.08,.36),vec3(.10,.60,1.),smoothstep(.35,.7,vS+.4*(n-.5)))*(pow(g,3.)*.55+f*.16+.03)*(.5+n),smoothstep(10.,160.,l)*.8);}`,
      }),
    ),
    5,
    group,
  );
  createGlow({
    at: position,
    radius: 2600,
    order: 5,
    parent: group,
    fall: '(vec3(.55,.42,.9)*exp(-r*3.4)*.16+vec3(1.,.5,.4)*exp(-r*7.)*.10)*(.5+VOL(vec3(q*.8,.3)).r)',
  });
  return {
    group,
    sight: 60000,
    update() {},
    room: (p) => 380 + max(0, p.distanceTo(position) - 1500),
    dispose: () => disposeGroup(group),
  };
}

export function earendel({ position }) {
  const group = createGroup(position);
  add(
    new THREE.Mesh(
      new THREE.SphereGeometry(64, 48, 32),
      createMaterial({
        vs: 'varying vec3 vN,vW;void main(){vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fs: 'varying vec3 vN,vW;void main(){vec3 n=normalize(vN);float g=VOL(n*.9+vec3(0.,uT*.005,0.)).r*.55+VOL(n*3.1-uT*.008).g*.45,v=clamp(dot(n,normalize(cameraPosition-vW)),0.,1.);SOLID(mix(vec3(1.,.42,.14),vec3(1.,.86,.62),smoothstep(.32,.68,g))*(.45+.55*sqrt(v))*2.5);}',
      }),
    ),
    0,
    group,
  );
  // spikes like the ones a space telescope draws around a star
  createGlow({
    at: position,
    radius: 1500,
    order: 7,
    parent: group,
    fall: '(.12+.88*smoothstep(150.,1100.,distance(cameraPosition,uAt)))*(vec3(1.,.66,.36)*(exp(-r*34.)*2.4+exp(-r*8.)*.20)+vec3(1.,.50,.26)*pow(max(1.-r,1e-4),3.)*(exp(-abs(q.x)*90.)+exp(-abs(q.y)*90.)+.5*exp(-abs(q.x*.5+q.y*.866)*90.)+.5*exp(-abs(q.x*.5-q.y*.866)*90.))*.9)',
  });
  // the Sunrise Arc: the galaxy it lives in, stretched into a thin red bow by a cluster in front of it
  createGlow({
    at: position,
    radius: 5200,
    order: 5,
    parent: group,
    fall: `exp(-pow((length(q-vec2(.62,-.50))-.80)/.012,2.))*smoothstep(.55,.0,abs(atan(q.y+.5,q.x-.62)-2.47))*vec3(1.,.13,.10)*(.10+.5*pow(VOL(vec3(q*4.,.2)).g,2.)+.8*exp(-pow((atan(q.y+.5,q.x-.62)-2.30)/.012,2.))+.8*exp(-pow((atan(q.y+.5,q.x-.62)-2.64)/.012,2.)))*smoothstep(900.,5000.,distance(cameraPosition,uAt))`,
  });
  const q = v3();
  return {
    group,
    sight: 60000,
    update() {},
    current(p, out) {
      const d = q.subVectors(p, position).length();
      return d < 150 ? out.addScaledVector(q, (190 * (1 - d / 150)) / max(d, 1)) : out;
    },
    room: (p) => 300 + max(0, p.distanceTo(position) - 500),
    dispose: () => disposeGroup(group),
  };
}
