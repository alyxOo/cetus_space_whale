// What a star left behind when it blew up: shells of torn gas shaped like the petals of a flower, with a hot little star in the middle.
import * as THREE from 'three';
import { max, min, v3 } from '../../core/math.js';
import { GLOW, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { repeat } from '../repeat.js';
import { createBeam } from './parts/beam.js';
import { createGlow } from './parts/glow.js';
import { createGrains } from './parts/grains.js';
import { addPart, createGroup, disposeGroup, keepOut } from './parts/space.js';

const SIZE = 1750;
const COARSE_FROM = SIZE * 9; // units from the middle. Farther away the shells need fewer corners
const STAR = 26; // radius of the star that was left

/** torn shells of gas, one inside the other. Returns the part, and its shape for near and far */
function addShells(petals, parent) {
  const layers = byTier(3, 4, 5);
  // size, turn, number in the row
  const looks = Array.from({ length: layers }, (_, i) => [1 - (i / layers) * 0.62, i * 0.45, i / max(layers - 1, 1)]).flat();
  const shapeOf = (around, up) => {
    const shape = repeat(new THREE.SphereGeometry(1, around, up), layers);
    shape.setAttribute('aLayer', instanced(looks, 3));
    return shape;
  };
  const near = shapeOf(byTier(84, 140, 200), byTier(56, 92, 130));
  const far = shapeOf(64, 42);
  const blossom = addPart(
    near,
    {
      ...GLOW,
      side: THREE.DoubleSide,
      vs: `
        attribute vec3 aLayer;
        varying vec3 vP,vN,vE;varying float vL;
        vec3 petals(vec3 d){
          float a=atan(d.z,d.x)+aLayer.y,s=length(d.xz),
            k=mix(1.,.52+.62*pow(.5+.5*cos(a*${petals}.),.75),smoothstep(.15,.9,s)*(1.-.35*aLayer.z));
          vec3 p=d*vec3(1.,.62,1.)*k*(.68+.64*VOL(d*.30+aLayer.z*.7+.2).r)*aLayer.x*${SIZE.toFixed(1)};
          p.y+=s*s*p.y*.2;
          return p;
        }
        void main(){
          vec3 d=position,p=petals(d),u=normalize(cross(d,vec3(.31,.22,.93))),v=cross(d,u);
          vP=d;vL=aLayer.z;vE=p-uEye;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          vN=cross(petals(normalize(d+u*.03))-p,petals(normalize(d+v*.03))-p);
        }`,
      fs: `
        varying vec3 vP,vN,vE;varying float vL;
        void main(){
          vec3 d=normalize(vP);
          float inside=1.-smoothstep(${(SIZE * 0.45).toFixed(1)},${(SIZE * 1.5).toFixed(1)},length(uEye)),
            l=length(vE),near=1.-smoothstep(150.,900.,l),o=vL*.83;
          vec2 A=VOL(d*.9+o).rg,B=VOL(d*.9+o+.3).rg,E=VOL(d*1.25+o+.2).rg;
          vec3 w=d+.16*(vec3(A.r,B.r,E.r)-.5);
          // filaments: thin lines where two kinds of noise cross their middle
          float a=1.-abs(VOL(w*1.15+o).r-.5)*mix(8.,5.,inside),b=1.-abs(VOL(w*3.1+o*2.).g-.5)*6.,c=VOL(w*9.+o).g,
            f=pow(clamp(a,0.,1.),5.)*(.5+c)+pow(clamp(b,0.,1.),6.)*.55*(1.-.75*inside)*smoothstep(.40,.62,B.r);
          // finer ones where you are close
          if(near>0.&&c>.38)
            f+=near
              *(pow(clamp(1.-abs(VOL(w*7.3+o).g-.5)*7.,0.,1.),5.)*.5
                +pow(clamp(1.-abs(VOL(w*19.+o).g-.5)*7.,0.,1.),5.)*.35)*smoothstep(.38,.66,c);
          float veil=smoothstep(.38,.75,E.r*.7+c*.3),rim=pow(1.-abs(dot(d,vE/l)),1.4);
          vec3 outer=mix(vec3(1.,.05,.28),vec3(1.,.36,.08),smoothstep(.3,.7,c)),
            inner=mix(vec3(.03,.75,.85),vec3(.30,.35,1.),smoothstep(.3,.7,c)),
            k=mix(outer,inner,smoothstep(.15,.85,vL+.35*(A.r-.5)));
          // where a sheet is seen from its edge it melts away, or every fold would end in a hard line
          gl_FragColor=vec4(
            k*${min(1, 4 / layers).toFixed(2)}*(f*(.55+1.1*rim)*(1.-.35*inside)+veil*(.10+.14*inside)*(.4+rim)),
            smoothstep(15.,220.,l)*mix(.95,.55,inside)*smoothstep(.0,.3,abs(dot(normalize(vN),vE/l))));
        }`,
    },
    5,
    parent,
  );
  return { blossom, near, far };
}

/** the star that was left: small, hot, with two thin jets */
function addStar(parent) {
  addPart(
    new THREE.SphereGeometry(STAR, 48, 32),
    {
      vs: `
        varying vec3 vN,vW;
        void main(){
          vN=normal;vW=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fs: 'varying vec3 vN,vW;void main(){vec3 n=normalize(vN);SOLID(mix(vec3(.5,.8,1.),vec3(1.),VOL(n*1.3+uT*.05).g)*4.5);}',
    },
    0,
    parent,
  );
  createGlow({
    radius: 900,
    parent,
    fall: 'vec3(.40,.72,1.)*(exp(-r*16.)*1.6+exp(-r*4.5)*.20*(.6+.8*VOL(vec3(q*.7,uT*.03)).g))',
  });
  for (const way of [1, -1])
    createBeam({
      axis: v3(0, way, 0),
      length: 900,
      wide: [6, 60],
      parent,
      shade: `
          vec4 shade(float x,float t){
            float n=VOL(vec3(x*.4,t*2.-uT*.2,.1)).g;
            return vec4(vec3(.5,.8,1.)*exp(-x*x*5.)*(.4+n),.6*pow(max(1.-t,1e-4),1.6));
          }`,
    });
}

export function supernova({ position, scale }, { random }) {
  const group = createGroup(position, scale);
  // the axis of the flower is the y axis of the group
  const facing = v3(-0.55, 0.25, 0.35).add(random.ball(v3()).multiplyScalar(0.4)).normalize();
  group.quaternion.setFromUnitVectors(v3(0, 1, 0), facing);
  const { blossom, near, far } = addShells(random.pick([5, 6, 7]), group);
  createGrains(byTier(240, 480, 800), random, {
    parent: group,
    box: 640,
    size: 1,
    inside: `float inside(vec3 p){float r=length(p)/${SIZE.toFixed(1)};return (1.-smoothstep(.55,1.05,r))*smoothstep(.30,.62,VOL(p*.0016).r);}`,
    colour: 'vec3 grain(float h){return h<.45?vec3(1.,.12,.32):h<.7?vec3(1.,.5,.15):vec3(.1,.7,1.);}',
  });
  addStar(group);
  return {
    group,
    update(dt, eye) {
      blossom.geometry = eye.length() > COARSE_FROM ? far : near;
    },
    current: (p, out) => keepOut(p, { radius: 90, speed: 60, solid: STAR }, out),
    room: (p) => 540 + max(0, p.length() - SIZE),
    dispose() {
      near.dispose();
      far.dispose();
      disposeGroup(group);
    },
  };
}
