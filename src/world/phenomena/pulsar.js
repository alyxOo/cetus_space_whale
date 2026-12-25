// A pulsar: a tiny star that spins fast and sweeps two beams through space, like a lighthouse. Every sweep gives you a push outward.
import * as THREE from 'three';
import { abs, acos, clamp, cos, exp, max, PI, sin, smoothstep, TAU, v3 } from '../../core/math.js';
import { attribute, GLOW } from '../../render/material.js';
import { byTier, shared } from '../../render/stage.js';
import { createBeam } from './parts/beam.js';
import { createGlow } from './parts/glow.js';
import { createGrains } from './parts/grains.js';
import { addPart, createGroup, disposeGroup, keepOut } from './parts/space.js';

const RADIUS = 52;
const TURNS = 0.31; // turns a second, slow enough to look at
const TILT = 0.62; // angle between the axis it spins about and its beams
const REACH = 15000;
const WIND_REACH = 5200; // how far out it still pushes a swimmer
const NORTH = v3(0, 1, 0);

/** beam: the direction of one of its beams, where the ground glows */
function addStar(beam, parent) {
  addPart(
    new THREE.SphereGeometry(RADIUS, 64, 40),
    {
      uniforms: { uBeamAxis: { value: beam } },
      vs: `
        varying vec3 vN,vE,vW;
        void main(){
          vN=normal;vE=position-uEye;vW=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fs: `
        uniform vec3 uBeamAxis;
        varying vec3 vN,vE,vW;
        void main(){
          vec3 n=normalize(vN);
          float k=abs(dot(n,uBeamAxis)),g=VOL(n*1.6+uT*.03).g;
          vec3 c=mix(vec3(.16,.42,1.),vec3(.75,.92,1.),g)*(1.1+.9*pow(clamp(-dot(n,normalize(vE)),0.,1.),.6))
            +vec3(1.,.85,1.)*exp(-pow(max(acos(min(k,1.)),0.)/.22,2.))*7.;
          SOLID(c*1.6);
        }`,
    },
    0,
    parent,
  );
}

const addBeam = (axis, parent) =>
  createBeam({
    axis,
    length: REACH,
    wide: [10, 900],
    parent,
    shade: `
      vec4 shade(float x,float t){
        float n=VOL(vec3(x*.4,t*5.-uT*.5,.2)).g;
        vec3 c=mix(vec3(.60,.85,1.),vec3(.80,.10,.95),smoothstep(0.,.55,t));
        return vec4(c*(exp(-x*x*4.)*(.35+.9*n)+exp(-x*x*70.)*1.6),pow(max(1.-t,1e-4),2.4)*.85);
      }`,
  });

/** Ribbons along the lines of the magnetic field, for `steps` pieces each. aAlong: which way the line runs there, aEdge: side, place along it, number of the line */
function createFieldLines(lines, steps) {
  const places = [];
  const along = [];
  const edges = [];
  const index = [];
  for (let line = 0; line < lines; line++) {
    const turn = (line / lines) * TAU;
    const size = 230 + 330 * ((line * 0.618) % 1);
    /** a loop from pole to pole, t is the angle from the pole */
    const loop = (t) => {
      const r = size * sin(t) ** 2;
      return v3(r * sin(t) * cos(turn), r * cos(t), r * sin(t) * sin(turn));
    };
    for (let i = 0; i <= steps; i++) {
      const t = 0.36 + (PI - 0.72) * (i / steps);
      const p = loop(t);
      const way = loop(t + 0.02)
        .sub(p)
        .normalize();
      const o = places.length / 3;
      for (const side of [-1, 1]) {
        places.push(p.x, p.y, p.z);
        along.push(way.x, way.y, way.z);
        edges.push(side, i / steps, line);
      }
      if (i < steps) index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(places, 3));
  geometry.setAttribute('aAlong', attribute(along, 3));
  geometry.setAttribute('aEdge', attribute(edges, 3));
  geometry.setIndex(index);
  return geometry;
}
const addField = (parent) =>
  addPart(
    createFieldLines(byTier(10, 16, 22), 64),
    {
      ...GLOW,
      side: THREE.DoubleSide,
      vs: `attribute vec3 aAlong,aEdge;varying vec3 vK;varying float vD;void main(){vec3 e=position-uEye;vD=length(e);vK=aEdge;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normalize(cross(aAlong,e)+1e-4)*aEdge.x*(1.2+vD*.0022),1.);}`,
      fs: `
        varying vec3 vK;varying float vD;
        void main(){
          float x=vK.x,s=pow(.5+.5*cos((vK.y*3.-uT*1.4+vK.z*.37)*6.2832),8.);
          gl_FragColor=vec4(mix(vec3(.05,.55,1.),vec3(1.,.10,.55),fract(vK.z*.37))*(exp(-x*x*5.)*(.28+1.5*s)),
            (1.-smoothstep(5000.,9000.,vD)));
        }`,
    },
    6,
    parent,
  );

/** the wind it blows into its equator, in rings that run outward, as in the Crab */
const addWind = (parent) =>
  addPart(
    new THREE.RingGeometry(90, 1500, 96, 4).rotateX(-PI / 2),
    {
      ...GLOW,
      side: THREE.DoubleSide,
      vs: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fs: `
        varying vec3 vP;
        void main(){
          float r=length(vP.xz),a=atan(vP.z,vP.x),near=1.-smoothstep(150.,900.,distance(vP,uEye)),
            n=VOL(vec3(cos(a)*1.3,sin(a)*1.3,r*.0016-uT*.03)).g,k=pow(.5+.5*cos(r*.030-uT*5.+n*3.),9.);
          k*=1.+near*2.4*(VOL(vec3(vP.xz*.007-normalize(vP.xz)*uT*.05,.4)).g-.5);
          gl_FragColor=vec4(
            mix(vec3(.10,.60,1.),vec3(.75,.08,.85),smoothstep(200.,1300.,r))*(k*.55+.05)*smoothstep(.25,.65,n),
            (1.-smoothstep(500.,1500.,r))*smoothstep(90.,200.,r));
        }`,
    },
    5,
    parent,
  );

export function pulsar({ position, scale }, { random }) {
  const group = createGroup(position, scale);
  const spin = random.ball(v3()).normalize();
  spin.y = abs(spin.y) + 0.7;
  spin.normalize();
  const a = v3()
    .crossVectors(spin, v3(1, 0, 0))
    .normalize();
  const b = v3().crossVectors(spin, a);
  const beam = v3();
  const other = v3();
  const flash = { value: 0 };

  addStar(beam, group);
  for (const axis of [beam, other]) addBeam(axis, group);
  const field = addField(group);
  addWind(group).quaternion.setFromUnitVectors(NORTH, spin);
  // sparks that the wind and the beams carry away
  const drift = v3();
  createGrains(byTier(160, 320, 520), random, {
    parent: group,
    uniforms: { uSpin: { value: spin } },
    box: 640,
    size: 0.9,
    drift,
    inside: `
      uniform vec3 uSpin;
      float inside(vec3 p){
        float r=length(p),h=dot(p,uSpin)/max(r,1.);
        return smoothstep(60.,120.,r)*(1.-smoothstep(500.,2100.,r))*(.35+.65*exp(-h*h*14.));
      }`,
    colour: 'vec3 grain(float h){return h<.55?vec3(.35,.70,1.):h<.85?vec3(.70,.85,1.):vec3(.85,.25,1.);}',
  });
  createGlow({
    radius: 2600,
    parent: group,
    uniforms: { uFlash: flash },
    fall: `
      vec3(.35,.62,1.)*exp(-r*26.)*1.5+vec3(.45,.25,1.)*exp(-r*7.)*.12
        +vec3(.8,.9,1.)*uFlash
          *(exp(-r*9.)*2.+exp(-abs(q.x)*70.)*exp(-abs(q.y)*4.)*1.4+exp(-abs(q.y)*70.)*exp(-abs(q.x)*4.)*1.4)`,
    order: 7,
  });

  const q = v3();
  let turn = 0;
  let lit = false;
  /** how far p is from the star and from the axis of the beams. q becomes the direction to p */
  const angleTo = (p) => {
    const d = p.length();
    q.copy(p).divideScalar(max(d, 1));
    return { d, angle: acos(clamp(abs(q.dot(beam)), 0, 1)) };
  };
  return {
    group,
    /** events: 'sweep' each time a beam passes over you, with its strength */
    update(dt, eye, player, tell) {
      turn += dt * TURNS * TAU;
      beam
        .copy(spin)
        .multiplyScalar(cos(TILT))
        .addScaledVector(a, sin(TILT) * cos(turn))
        .addScaledVector(b, sin(TILT) * sin(turn));
      other.copy(beam).negate();
      field.quaternion.setFromUnitVectors(NORTH, beam);
      const { d, angle } = angleTo(eye);
      drift.copy(q).multiplyScalar(60);
      flash.value = shared.uStill.value ? 0 : exp(-((angle / 0.11) ** 2));
      const over = angle < 0.16 && d < REACH;
      if (over && !lit) tell?.('sweep', { strength: 1 - smoothstep(600, REACH, d) });
      lit = over;
    },
    current(p, out) {
      const { d, angle } = angleTo(p);
      if (d > WIND_REACH) return out;
      const near = 1 - smoothstep(900, WIND_REACH, d);
      const push = 520 * exp(-((angle / 0.2) ** 2)) + 26;
      return keepOut(p, { radius: 260, speed: 260, solid: RADIUS }, out.addScaledVector(q, push * near));
    },
    room: (p) => max(540, p.length() - 700),
    dispose: () => disposeGroup(group),
  };
}
