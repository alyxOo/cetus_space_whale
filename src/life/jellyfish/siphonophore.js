// The siphonophore: hundreds of small bodies on one stem, longer than ten whales. The stem winds in the vertex shader, and all bodies hang on it.
import * as THREE from 'three';
import { abs, cos, max, min, PI, sin, v3 } from '../../core/math.js';
import { add, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { createBody, PART } from './body.js';
import { finely } from './kinds.js';
import { createLight } from './light.js';
import { SIGHT } from './places.js';

const SEEN = SIGHT * 1.8; // units, up to here it is drawn
const LONG = [170, 250]; // units
const SPEED = 1.4; // units a second

// aI: where on the stem a body sits, and a number of its own. uChain: the middle of the stem and its phase, uAlong: which way it swims
const VERTEX = `
  attribute vec4 aK;
  attribute vec2 aI;
  uniform vec4 uChain;
  uniform vec3 uAlong;
  uniform float uLong,uWake;
  varying vec4 vK;
  varying vec3 vW,vN;
  varying vec2 vH;
  varying float vFar;
  // the stem: a long lazy line that never stops winding
  vec3 stem(float s){
    vec3 F=uAlong,S=normalize(cross(vec3(0.,1.,0.),F)+1e-4),U=cross(F,S);
    float x=(s-.5)*uLong,k=uChain.w;
    return uChain.xyz+F*x*(.80+.1*sin(k))+S*(sin(s*6.2+uT*.10+k)*uLong*.105+sin(s*15.-uT*.17)*uLong*.013)
      +U*(cos(s*4.9-uT*.08+k*2.)*uLong*.085+cos(s*17.+uT*.21)*uLong*.010);
  }
  void main(){
    float s=aI.x,front=step(s,.10),part=aK.x,u=aK.y;
    vec3 o=stem(s),d=normalize(stem(s+.004)-o),X=normalize(cross(d,vec3(.3,1.,.2))),Y=cross(d,X);
    float a=aI.y*6.2832*(front>.5?2.:1.),far=distance(o,cameraPosition);
    vec3 R=X*cos(a)+Y*sin(a);
    float size=front>.5?1.9:.85+.5*fract(aI.y*7.);
    vec3 w;
    if(part>1.5&&part<2.5){
      float len=position.z*(front>.5?.0:1.)*(4.5+5.*fract(aI.y*13.))*(1.+.15*sin(uT*.3+s*30.));
      vec3 p[2];
      for(int i=0;i<2;i++){
        float k=u+float(i)*.04;
        p[i]=o+R*.4+vec3(sin(uT*.5+s*40.-k*3.),-1.6,cos(uT*.43+s*33.-k*2.6))*k*len*.55+R*k*len*.25;
      }
      vec3 e=normalize(cross(normalize(p[1]-p[0]+1e-5),p[0]-cameraPosition));
      w=p[0]+e*aK.w*max(.045,far*.0005);
      vN=e;
    }else if(part>4.5){
      vec3 e=normalize(cross(d,o-cameraPosition));
      w=mix(o,stem(s+1./220.),u)+e*aK.w*max(.10,far*.0006);
      vN=e;
    }else{
      float q=front>.5?pow(.5+.5*sin(uT*3.2+aI.y*9.),2.):0.;
      vec3 p=position;
      p.xz*=1.-.25*q*u;
      mat3 B=mat3(normalize(cross(R,d)),R,d);
      if(front>.5)B=mat3(normalize(cross(R,d)),d,R);
      w=o+R*(front>.5?1.3:.45)+B*p*size;
      vN=B*normal;
    }
    vW=w;
    vK=vec4(part,u,aK.z,aK.w);
    float run=exp(-pow(fract(s-uT*.16)*9.,2.));
    vH=vec2(s,clamp(uWake*(.4+run*2.)+answer(o)+run*.12,0.,1.));
    vFar=exp(-far*.0011)*smoothstep(1.5,10.,distance(w,cameraPosition));
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);
  }`;
const LIGHT = `
  bool front=hue<.10;
  if(part<.5){c=front?vec3(.55,.80,1.):vec3(.80,.62,1.);a=(front?.05:.06)+.42*rim;}
  else if(part<2.5){c=mix(vec3(1.,.55,.75),vec3(.45,.75,1.),u);a=.30*(1.-u)*(.55+.45*sin(u*70.));}
  else if(part<3.5){c=vec3(1.,.42,.14);a=front?0.:.75;}
  else{c=vec3(1.,.72,.85);a=.55;}`;

/** one of the small bodies: a bell with a stomach, a thread, and a piece of the stem */
function createShape() {
  const b = createBody();
  b.bell((u) => [sin(u * PI * 0.55) * 0.55, 0.6 * cos(u * PI * 0.55)], 6, 10);
  b.bell((u) => [0.16 * sin(u * PI), 0.25 - u * 0.4], 5, 8, PART.organ);
  b.thread(0, { root: 0, height: 0, long: 1, steps: finely(10) });
  b.thread(0, { root: 0, height: 0, long: 0, steps: 1, part: PART.stem });
  return b.finish();
}

function createChain(shape, spots, random, call, parent) {
  const geometry = new THREE.InstancedBufferGeometry().copy(shape);
  geometry.setAttribute('aI', instanced(spots, 2));
  geometry.instanceCount = spots.length / 2;
  const uniforms = {
    ...call,
    uChain: { value: new THREE.Vector4(0, -1e7, 0, random() * 9) },
    uAlong: { value: v3(1, 0.1, 0.2).normalize() },
    uLong: { value: random.span(LONG[0], LONG[1]) },
    uWake: { value: 0 },
  };
  const mesh = add(new THREE.Mesh(geometry, createLight({ vs: VERTEX, glow: LIGHT, uniforms })), 6, parent);
  mesh.visible = false;
  random(); // nobody needs this number any more, but without it all drifters would live elsewhere
  return { mesh, uniforms, position: v3(0, -1e7, 0), home: null, wake: 0, along: uniforms.uAlong.value };
}

const p = v3();
/** true if a body swims close along the stem */
function isNear(chain, body) {
  const long = chain.uniforms.uLong.value;
  p.copy(body.position).sub(chain.position);
  const along = p.dot(chain.along);
  return abs(along) < long * 0.55 && p.addScaledVector(chain.along, -along).length() < long * 0.14;
}

/** call: see createCall() in light.js. Returns { chains, update(dt, eye, bodies), dispose() } */
export function createSiphonophores(random, call, parent) {
  const shape = createShape();
  const count = byTier(140, 240, 340);
  const spots = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) spots.set([i / count, random()], i * 2);
  const chains = Array.from({ length: byTier(1, 2, 2) }, () => createChain(shape, spots, random, call, parent));
  shape.dispose();
  return {
    chains,
    update(dt, eye, bodies) {
      for (const chain of chains) {
        const { mesh, uniforms, position } = chain;
        mesh.visible = !!chain.home && position.distanceTo(eye) < SEEN;
        if (!mesh.visible) continue;
        position.addScaledVector(chain.along, SPEED * dt);
        chain.wake = max(0, chain.wake - dt * 0.25);
        for (const body of bodies) if (isNear(chain, body)) chain.wake = min(1, chain.wake + dt * 1.5);
        const { value: middle } = uniforms.uChain;
        middle.x = position.x;
        middle.y = position.y;
        middle.z = position.z;
        uniforms.uWake.value = chain.wake;
      }
    },
    dispose() {
      for (const { mesh } of chains) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
