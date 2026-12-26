// What the loops of fire on a star look like: each of them is a bundle of threads of glowing gas, with light that runs along them. All loops of a star are one mesh.
import * as THREE from 'three';
import { cos, linear, sin, sqrt, TAU, v3 } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { add, attribute, createMaterial, GLOW, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { measure, pixels } from '../phenomena/parts/sprites.js';
import { MOST, OPENS, SPOT } from './loops.js';

/**
 * What a loop is made of. count: for each level of detail, wide: half as wide as one of them is, in radii of the star, light: how bright. soft: 0 a thread with a hot
 * core, about a half: a broad band of fibres, 1: only a haze. tall: how high it stands compared with the loop, fan: how far it leans to the side, in radians,
 * around: how far from the middle of the spot it stands, as a share of the spot
 */
const THREADS = [
  { count: [9, 14, 20], wide: [0.0014, 0.0032], light: [0.45, 1], soft: 0, tall: [0.78, 1.08], fan: 0.33, around: 0.6 },
  { count: [6, 8, 11], wide: [0.011, 0.024], light: [0.42, 0.75], soft: 0.5, tall: [0.76, 1.05], fan: 0.27, around: 0.42 },
  { count: [1, 1, 2], wide: [0.05, 0.065], light: [0.13, 0.18], soft: 1, tall: [0.92, 0.98], fan: 0.06, around: 0 },
];

/** where a thread runs, in radii from the middle of the star: the same as pointOn() in loops.js. u: from foot to foot. runAt() is which way it runs there */
export const THREAD = `vec3 onThread(float u,vec3 a,vec3 b,vec3 tall){
  float c=-cos(3.14159265*u),s=sin(3.14159265*u);
  return (a+b)*.5+(b-a)*.5*c*(1.+${OPENS.toFixed(2)}*s*s)+tall*s;
}
vec3 runAt(float u,vec3 a,vec3 b,vec3 tall){
  float c=-cos(3.14159265*u),s=sin(3.14159265*u);
  return (b-a)*.5*(s*(1.+${OPENS.toFixed(2)}*s*s)-c*c*s*${(2 * OPENS).toFixed(2)})-tall*c;
}`;
const vertex = `
attribute vec4 aFrom,aTo,aTall,aLook;uniform vec4 uLoops[${MOST}];uniform vec3 uFire[3];uniform float uR,uPixels;
varying vec4 vQ,vK;varying vec3 vTone;varying float vOver;
${THREAD}
void main(){
  vec4 k=uLoops[int(aFrom.w+.5)];vec3 a=aFrom.xyz,b=aTo.xyz,tall=aTall.xyz*k.x;
  float u=position.x,own=aTall.w,s=sin(3.14159265*u),light=aLook.z*(.8+.95*k.y+.2*uBeat),ends=1.,since=max(k.z,0.);
  vec3 aside=normalize(cross(b-a,tall)+1e-6);
  // the gas sways, each thread in its own time
  tall+=aside*length(tall)*(.07*sin(uT*(.10+.07*own)+own*40.)+.03*sin(uT*(.31+.2*own)+own*9.));
  tall*=1.+.03*sin(uT*(.17+.1*own)+own*23.);
  if(k.z>=0.){
    // torn: most of it flies off into space around whoever has torn it, slowly at first and then faster and faster, see flight/thrown.js. The rest falls back
    if(fract(own*7.31)>.18){
      float up=1.+since*(.55+.5*own)+since*since*(.20+.20*own),apart=1.+since*(.35+.25*own);vec3 mid=(a+b)*.5;
      tall=tall*up+aside*k.w*length(tall)*since*(.55+.75*fract(own*3.7));a=mid+(a-mid)*apart;b=mid+(b-mid)*apart;
      ends=smoothstep(0.,.05+.5*min(since*.7,1.),s);light*=1.+min(since,1.)*.8;
    }else tall*=exp(-since*2.4);
    light*=(1.+3.2*exp(-since*5.)*(1.-uStill))*exp(-since*.38)*(1.-smoothstep(3.4,5.,since));
  }
  vec3 m=(modelViewMatrix*vec4(onThread(u,a,b,tall)*uR,1.)).xyz,g=mat3(modelViewMatrix)*runAt(u,a,b,tall);
  // from afar it stays as wide as a pixel, and gets darker instead
  float wide=aLook.w*uR*(.5+.65*s),deep=max(.1,-m.z),least=1.2*deep/(projectionMatrix[1][1]*uPixels),r=max(wide,least);
  m+=normalize(cross(g,m)+1e-6)*position.y*r;
  gl_Position=projectionMatrix*vec4(m,1.);
  // is the ground of the star behind it, or the sky? The same gas is dark before the one and bright before the other
  vec3 o=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz,d=normalize(m);float ahead=dot(o,d);
  vOver=step(0.,ahead)*(1.-smoothstep(.975,1.005,length(o-d*ahead)/uR));
  vQ=vec4(position.y,u,own,aLook.x);
  // right before the eye it would be nothing but a wall of light
  vK=vec4(light*(wide/r)*ends*smoothstep(.35,2.4,deep/r)*exp(-deep*uHaze)*step(.02,k.x),s,length(b-a)+2.*length(tall),k.y);
  vTone=mix(mix(uFire[0],uFire[1],smoothstep(.0,.34,s)),uFire[2],smoothstep(.36,.95,s+.3*(own-.5)));
}`;
const fragment = `
varying vec4 vQ,vK;varying vec3 vTone;varying float vOver;
void main(){
  float x=vQ.x*vQ.x,own=vQ.z,soft=vQ.w,far=vQ.y*vK.z,way=own>.5?1.:-1.,isBand=1.-abs(soft*2.-1.);
  // light runs along it, in clumps and now and then as one bright drop. A broad band is full of fine fibres
  float run=uT*(.030+.03*own)*(1.+vK.w)*way,clumps=VOL(vec3(far*.8-run,own*7.1+vQ.x*.10*isBand,own*3.7+uT*.004)).g,
    fibre=VOL(vec3(far*.55-run*1.6,own*5.3+vQ.x*mix(.05,.62,isBand),own*11.+far*.06)).g,
    drop1=exp(-pow((fract(vQ.y-uT*(.05+.05*own)*way+own*13.)-.5)*(17.-7.*vK.w),2.));
  float core=mix(exp(-x*6.)*.8+exp(-x*46.)*.8,exp(-x*2.6),min(1.,soft*2.))*(1.-smoothstep(.62,1.,x));
  float thread=smoothstep(.30,.72,clumps)*1.45+.09,band=(.25+1.15*smoothstep(.30,.70,clumps))*(.16+1.7*pow(smoothstep(.34,.74,fibre),1.6));
  float light=vK.x*core*(mix(mix(thread,band,isBand),.5+clumps,step(.9,soft))+drop1*(1.-min(1.,soft*2.))*(1.2+1.6*vK.w));
  // before the sky it glows, and its heart is nearly white. Before the ground it is a ribbon of its own colour that covers what lies behind it
  vec3 sky=vTone*light*1.5+vec3(1.,.80,.62)*light*light*mix(.34,.03,min(1.,soft*2.)),ground=vTone*light*1.25;
  float covers=mix(light*.55,light*mix(1.7,.9,step(.9,soft)),vOver);
  gl_FragColor=vec4(mix(sky,ground,vOver),min(.9,covers));
}`;

/** a ribbon from 0 to 1 along x and from -1 to 1 across, as often as there are threads */
function createRibbon(steps) {
  const points = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    points.push(i / steps, -1, 0, i / steps, 1, 0);
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', attribute(points, 3));
  geometry.setIndex(index);
  return geometry;
}

/** where every thread of a loop stands: writes to the four lists, see the vertex shader */
function spin({ index, feet, rise, aside, high }, random, { from, to, tall, look }) {
  const level = byTier(0, 1, 2);
  for (const { count, wide, light, soft, tall: heights, fan, around } of THREADS)
    for (let i = 0; i < count[level]; i++) {
      const angle = random() * TAU;
      const off = SPOT * around * sqrt(random());
      const lean = random.span(-fan, fan);
      const across = v3().crossVectors(feet[1], feet[0]).normalize();
      // it stands on the other side of the spot at its second foot, so that the bundle crosses itself as a rope does
      const footAt = (foot, side) =>
        v3()
          .copy(foot)
          .addScaledVector(across, cos(angle) * off * side)
          .addScaledVector(v3().crossVectors(foot, across), sin(angle) * off)
          .normalize();
      from.push(...footAt(feet[0], 1).toArray(), index);
      to.push(...footAt(feet[1], -0.5).toArray(), 0);
      const up = v3().copy(rise).multiplyScalar(cos(lean)).addScaledVector(aside, sin(lean));
      tall.push(...up.multiplyScalar(high * random.span(...heights)).toArray(), random());
      look.push(soft, 0, random.span(...light), random.span(...wide));
    }
}

/**
 * Draws the loops of a star. ink: the colour of the gas at the foot, on its way up and at the top. parent: the group that turns with the star
 * @param {ReturnType<typeof import('./loops.js').createLoops>} loops
 */
export function drawLoops(loops, { ink, radius, seed, parent }) {
  const random = createRandom(seed * 71 + 5);
  const lists = { from: [], to: [], tall: [], look: [] };
  for (const loop of loops.list) spin(loop, random, lists);
  const geometry = createRibbon(byTier(22, 34, 46));
  for (const [name, list] of Object.entries({ aFrom: lists.from, aTo: lists.to, aTall: lists.tall, aLook: lists.look }))
    geometry.setAttribute(name, instanced(list, 4));
  geometry.instanceCount = lists.from.length / 4;
  const material = createMaterial({
    ...GLOW,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    side: THREE.DoubleSide,
    uniforms: { ...loops.uniforms, ...pixels, uFire: { value: ink.map(linear) }, uR: { value: radius } },
    vs: vertex,
    fs: fragment,
  });
  const mesh = add(new THREE.Mesh(geometry, material), 6, parent);
  mesh.onBeforeRender = measure;
  return {
    mesh,
    dispose() {
      geometry.dispose();
      material.dispose();
      parent.remove(mesh);
    },
  };
}
