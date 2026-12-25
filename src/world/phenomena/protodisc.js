// A disc of dust around a newborn star. Young planets have swept dark gaps into it. Swim along a gap and you pass the planets at work.
import * as THREE from 'three';
import { abs, cos, hypot, max, PI, sin, smoothstep, TAU, v3 } from '../../core/math.js';
import { GLOW, instanced, VEIL } from '../../render/material.js';
import { byTier, shared } from '../../render/stage.js';
import { repeat } from '../repeat.js';
import { createStone, TURN } from '../stone.js';
import { createBeam } from './parts/beam.js';
import { createGlow } from './parts/glow.js';
import { createGrains } from './parts/grains.js';
import { addPart, createGroup, disposeGroup, keepOut } from './parts/space.js';
import { STONE } from './parts/stones.js';

const OUTER = 2500;
const INNER = 210;
const STAR = 95; // radius of the star
/** How far everything at distance r goes round in a second, in radians. After Kepler: the farther out, the slower */
const turning = (r) => 3 * INNER * r ** -1.5;
const LASTS = 60; // seconds until a pattern in the dust is wound up so far that a fresh one has taken its place
/** GLSL: the colour of the dust at distance r from the star */
const WARM = 'mix(mix(vec3(1.,.70,.38),vec3(1.,.26,.10),smoothstep(200.,900.,r)),vec3(.62,.05,.34),smoothstep(800.,2300.,r))';

/** GLSL: dense(p), how much dust there is at p in the plane of the disc. gaps: { r, wide } of each, dark in the middle with a bright rim outside */
function dustWith(gaps) {
  const swept = gaps
    .map(
      ({ r, wide }) =>
        `
          k*=1.-.94*exp(-pow(abs((r-${r.toFixed(1)})/${wide.toFixed(1)}),2.));
          k+=.35*exp(-pow(abs((r-${(r + wide * 2).toFixed(1)})/${(wide * 0.5).toFixed(1)}),2.));`,
    )
    .join('');
  // the inner dust goes round faster than the outer one, so every pattern winds up. Two of them take turns, and none is seen when it is wound up too far
  return `
    float dense(vec2 p){
      float r=length(p),a=atan(p.y,p.x),n=0.,both=0.,
        k=smoothstep(${INNER.toFixed(1)},${(INNER * 1.7).toFixed(1)},r)
          *(1.-smoothstep(${(OUTER * 0.72).toFixed(1)},${OUTER.toFixed(1)},r));
      ${swept}
      for(int i=0;i<2;i++){
        float t=fract(uT/${LASTS.toFixed(1)}+float(i)*.5)-.5,
          b=a+t*${(LASTS * 3 * INNER).toFixed(1)}*pow(max(r,${INNER.toFixed(1)}),-1.5),m=1.-abs(t)*2.;
        n+=m*(VOL(vec3(cos(b),sin(b),0.)*(.5+r*.0007)+vec3(0.,0.,r*.0022+float(i)*.4)).r-.5);
        both+=m*m;
      }
      return clamp(k,0.,1.4)*(1.+1.1*n/sqrt(both));
    }`;
}

/** the disc: a few thin layers on top of each other. They dim what is behind them, and they glow */
function addDust(dust, parent) {
  const layers = byTier(3, 5, 6);
  const heights = Array.from({ length: layers }, (_, i) => (i - (layers - 1) / 2) / layers);
  const ring = repeat(new THREE.RingGeometry(INNER, OUTER, 128, 5).rotateX(-PI / 2), layers);
  ring.setAttribute('aLayer', instanced(heights, 1));
  const veil = (look, order) =>
    addPart(
      ring,
      {
        ...look,
        side: THREE.DoubleSide,
        defines: { DARK: look === VEIL ? 1 : 0 },
        vs: `
          attribute float aLayer;
          varying vec3 vP,vE;varying float vL;
          void main(){
            vP=position+vec3(0.,aLayer*(20.+length(position.xz)*.085),0.);vL=aLayer;
            vE=vP-uEye;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);
          }`,
        fs: `
          varying vec3 vP,vE;varying float vL;
          ${dust}
          void main(){
            float r=length(vP.xz),k=dense(vP.xz)*(1.-abs(vL)*1.1),l=length(vE),
              f=smoothstep(.015,.22,abs(vE.y)/l)*smoothstep(12.,170.,l);
            // close by you see the lumps of dust
            float near=1.-smoothstep(300.,1800.,l);
            if(near>0.)k*=1.+near*(1.5*VOL(vec3(vP.xz*.0075,vL*3.)).g+1.3*VOL(vec3(vP.xz*.024,vL*3.+.4)).g-1.4);
            if(DARK>0)gl_FragColor=vec4(vec3(.05,.012,.03),clamp(k*.34,0.,.5)*f);
            else
              gl_FragColor=vec4(
                ${WARM}*max(k,0.)*(.10+240./(r+160.))*(1.+1.2*pow(max(dot(vE/l,normalize(-uEye)),0.),12.)),
                f*${(1.15 / layers).toFixed(3)});
          }`,
      },
      order,
      parent,
    );
  veil(VEIL, 4);
  veil(GLOW, 5);
}

/** the star, with two short jets as young stars have them */
function addStar(parent) {
  addPart(
    new THREE.SphereGeometry(STAR, 64, 40),
    {
      vs: `
        varying vec3 vN,vE,vW;
        void main(){
          vN=normal;vE=position-uEye;vW=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fs: `
        varying vec3 vN,vE,vW;
        void main(){
          vec3 n=normalize(vN);
          float g=VOL(n*1.1+vec3(0.,uT*.006,0.)).r*.6+VOL(n*3.7-uT*.01).g*.4,v=clamp(-dot(n,normalize(vE)),0.,1.);
          SOLID(mix(vec3(1.,.36,.08),vec3(1.,.80,.46),smoothstep(.34,.66,g))*(.5+.5*sqrt(v))*2.7);
        }`,
    },
    0,
    parent,
  );
  createGlow({
    radius: 1500,
    parent,
    fall: 'vec3(1.,.58,.26)*(exp(-r*18.)*1.4+exp(-r*5.)*.22)*(.2+.8*smoothstep(150.,1200.,far))',
  });
  for (const way of [1, -1])
    createBeam({
      axis: v3(0, way, 0),
      length: 2600,
      wide: [22, 150],
      parent,
      shade: `
          vec4 shade(float x,float t){
            float n=VOL(vec3(x*.5,t*3.-uT*.12,.3)).g;
            return vec4(mix(vec3(.45,.75,1.),vec3(.95,.20,.60),t)*exp(-x*x*4.)*(.25+1.3*smoothstep(.36,.66,n)),
              .7*smoothstep(.03,.08,t)*pow(max(1.-t,1e-4),1.6));
          }`,
    });
}

/** a planet, still glowing from the falling dust. The light on it comes from the star of the disc */
function addPlanet({ size }, seed, parent) {
  const mesh = addPart(
    createStone(byTier(12, 18, 26), seed, true),
    {
      defines: { ICE: 0 },
      uniforms: { uSunP: { value: parent.position }, uSunlight: shared.uSunlight },
      vs: `
        ${TURN}
        centroid varying vec3 vP,vN,vW;
        varying vec3 vC;varying mat3 vR;
        void main(){
          mat3 T=turn(vec3(.1,.99,.05),uT*.08);
          vec3 q=mix(position,normalize(position),.86);
          vec4 p=vec4(T*q,1.);
          vR=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz))*T;
          vP=q*2.6;vN=vR*mix(normal,normalize(position),.7);vC=vec3(.2,.5,.8);
          vW=(modelMatrix*p).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*p;
        }`,
      fs: STONE,
    },
    0,
    parent,
  );
  mesh.scale.setScalar(size);
  createGlow({
    at: mesh.position,
    radius: size * 5,
    parent,
    fall: 'vec3(1.,.34,.12)*(exp(-max(r*5.-1.,0.)*2.6)*.8+exp(-r*4.)*.2)*smoothstep(.19,.21,r)',
  });
  return mesh;
}

export function protodisc({ position, scale }, { random }) {
  const group = createGroup(position, scale);
  // the disc lies in the plane y = 0 of the group
  group.rotation.set(random.span(0.25, 0.5), random() * TAU, random.span(-0.3, 0.3));
  // each gap belongs to a planet: distance from the star, width, size of the planet
  const planets = [0.3, 0.52, 0.76].map((r, i) => ({
    r: (r + random.span(-0.03, 0.03)) * OUTER,
    wide: 70 + i * 26,
    size: 26 + i * 16,
    start: random() * TAU,
  }));
  const dust = dustWith(planets);
  addDust(dust, group);
  createGrains(byTier(260, 520, 860), random, {
    parent: group,
    box: 560,
    size: 0.9,
    inside: `${dust}float inside(vec3 p){float r=length(p.xz);return min(1.,dense(p.xz)*1.3)*(1.-smoothstep(.3,1.,abs(p.y)/(24.+r*.06)));}`,
    colour: 'vec3 grain(float h){return h<.6?vec3(1.,.42,.16):h<.85?vec3(1.,.75,.45):vec3(1.,.14,.40);}',
  });

  addStar(group);
  const worlds = planets.map((planet, i) => ({ ...planet, mesh: addPlanet(planet, 7 + i * 3, group) }));
  const from = v3();
  return {
    group,
    update() {
      for (const { mesh, r, start } of worlds) {
        const a = start - shared.uT.value * turning(r);
        mesh.position.set(cos(a) * r, 0, sin(a) * r);
      }
    },
    /** the dust turns around the star and takes you along a little. The star itself and the planets keep you away */
    current(p, out) {
      const d = p.length();
      if (d > OUTER * 1.1) return out;
      const r = max(1, hypot(p.x, p.z));
      out.set(p.z / r, 0, -p.x / r).multiplyScalar(26 * (1 - smoothstep(60, 60 + d * 0.12, abs(p.y))));
      for (const { mesh, size } of worlds) keepOut(from.subVectors(p, mesh.position), { radius: size * 2, speed: 90, solid: size }, out);
      return keepOut(p, { radius: 260, speed: 190, solid: STAR }, out);
    },
    room: (p) => 500 + max(0, p.length() - OUTER),
    dispose: () => disposeGroup(group),
  };
}
