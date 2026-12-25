// The figure in the sky: a star at each corner, lines of light between them, and at the end the whale of the old star maps around it all.
import * as THREE from 'three';
import { clamp, lerp, max, min } from '../core/math.js';
import { LINKS, STARS } from '../data/constellation.js';
import { add, attribute, createMaterial, GLOW, instanced, quad } from '../render/material.js';
import { drawWhale, WHALE_PARTS } from './constellation/whale.js';
import { measure, pixels, SPRITE } from './phenomena/parts/sprites.js';

const IDS = Object.keys(STARS);
const FIGURE = LINKS.length; // lines have the number of their link. The numbers above belong to the parts of the drawn whale
const NUMBERS = FIGURE + WHALE_PARTS;
const GROWS = 3; // seconds that a line takes from one star to the next
const WHALE = { from: 6, takes: 4 }; // seconds of the finale in which the whale appears

const LINES = {
  vs: `
    attribute vec3 aTo;attribute vec4 aKind;
    uniform float uLit[${NUMBERS}];
    varying vec4 vK;varying float vLong,vLit,vFar;
    void main(){
      vec3 p=mix(position,aTo,aKind.x);
      vLong=distance(position,aTo);
      float d=distance(p,cameraPosition),art=step(${FIGURE - 0.5},aKind.z);
          float w=max(7.,d*mix(.0017,.0021,art));
          vec3 s=normalize(cross(aTo-position,p-cameraPosition));
          vK=vec4(aKind.x,aKind.y,aKind.w,art);vLit=uLit[int(aKind.z+.5)];vFar=d;
          gl_Position=projectionMatrix*viewMatrix*vec4(p+s*aKind.y*w,1.);
        }`,
  fs: `
    varying vec4 vK;varying float vLong,vLit,vFar;
    void main(){
      if(vLit<.001)discard;
      float x=abs(vK.y),art=vK.w,head=step(vK.z,vLit);
      float f=pow(fract(vK.x*vLong/8400.-uT*.35),5.)*(1.-art);
          vec3 c=mix(mix(vec3(.05,.62,1.),vec3(1.,.72,.42),f*.8),vec3(1.,.06,.34),art);
          float tip=exp(-pow(abs((vK.z-vLit)*30.),2.))*(1.-step(.999,vLit));
          gl_FragColor=vec4(c*(exp(-x*x*7.)*(.40+f*1.6+art*.5)+tip*2.),head*(1.-x)*smoothstep(150.,1500.,vFar));
        }`,
};
/** lit: how far each number has grown, 0..1 */
function createLines(lit) {
  const from = [];
  const to = [];
  const kind = [];
  const index = [];
  /** start and end: which piece of the whole line this is */
  const line = (a, b, number, start = 0, end = 1) => {
    const o = kind.length / 4;
    for (const t of [0, 1])
      for (const side of [-1, 1]) {
        from.push(a.x, a.y, a.z);
        to.push(b.x, b.y, b.z);
        kind.push(t, side, number, lerp(start, end, t));
      }
    index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  };
  LINKS.forEach(([a, b], number) => line(STARS[a].at, STARS[b].at, number));
  for (const { part, points } of drawWhale()) {
    const pieces = points.length - 1;
    for (let i = 0; i < pieces; i++) line(points[i], points[i + 1], FIGURE + part, i / pieces, (i + 1) / pieces);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(from, 3));
  geometry.setAttribute('aTo', attribute(to, 3));
  geometry.setAttribute('aKind', attribute(kind, 4));
  geometry.setIndex(index);
  return new THREE.Mesh(geometry, createMaterial({ ...GLOW, side: THREE.DoubleSide, uniforms: { uLit: { value: lit } }, ...LINES }));
}

const CORNERS = {
  vs: `
    attribute vec4 aSpot;attribute float aGlow;
    uniform float uTop;
    varying vec2 vQ;varying vec4 vC;
    ${SPRITE}
    void main(){
      vec3 e=cameraPosition-aSpot.xyz;
      float d=length(e);
      vQ=position.xy;
            // stand in front of the world, not in its middle
            vec3 p=aSpot.xyz+e/d*min(aSpot.w*1.3,d*.9);float k=sprite(p,distance(p,cameraPosition)*mix(.012,mix(.022,.040,uTop),aGlow),vQ);
            vC=vec4(mix(vec3(.40,.30,1.),vec3(1.,.62,.24),aGlow),k*mix(.35,1.,aGlow)*smoothstep(aSpot.w*22.,aSpot.w*48.+500.,d));}`,
  fs: `
    varying vec2 vQ;varying vec4 vC;
    void main(){
      float r=dot(vQ,vQ),
        f=exp(-r*34.)*3.+exp(-r*6.)*.18
          +(exp(-abs(vQ.y)*46.)*pow(max(1.-abs(vQ.x),1e-4),4.)+exp(-abs(vQ.x)*46.)*pow(max(1.-abs(vQ.y),1e-4),4.))*.9;
      gl_FragColor=vec4(vC.rgb*f*(1.-smoothstep(.8,1.,r)),vC.a);
    }`,
};
/** The stars at the corners. Close by the world itself is there, so the star only shows from afar. glowing: 1 for each that is awake. top: 0..1, how far the finale is */
function createCorners(bodies, glowing, top) {
  const spots = IDS.flatMap((id) => {
    const { at } = STARS[id];
    const body = bodies.find((b) => b.position.distanceTo(at) < 800);
    return [at.x, at.y, at.z, body?.radius ?? 0];
  });
  const geometry = quad();
  geometry.setAttribute('aSpot', instanced(spots, 4));
  geometry.setAttribute('aGlow', glowing);
  geometry.instanceCount = IDS.length;
  const mesh = new THREE.Mesh(geometry, createMaterial({ ...GLOW, uniforms: { ...pixels, uTop: top }, ...CORNERS }));
  mesh.onBeforeRender = measure;
  return mesh;
}

/** Only for the voyage through Cetus. world: to know how large the bodies at the corners are */
export function createConstellation(world) {
  const lit = new Float32Array(NUMBERS);
  const glowing = instanced(new Float32Array(IDS.length), 1).setUsage(THREE.DynamicDrawUsage);
  const top = { value: 0 };
  const meshes = [add(createLines(lit), 6), add(createCorners(world.bodies, glowing, top), 8)];
  const awake = new Set();
  // Delta Ceti only stands on the way between two stars of the story, so it shines with them
  const shines = (id) => awake.has(id) || (id === 'deltaCeti' && awake.has('mira') && awake.has('kaffaljidhma'));
  let drawn = 0; // 0..1, how much of the whale is there
  function drawTo(share) {
    drawn = share;
    for (let i = 0; i < WHALE_PARTS; i++) lit[FIGURE + i] = clamp(share * WHALE_PARTS - i);
    top.value = min(1, share * 2);
  }
  return {
    /** the star at a corner wakes up. Lines of light grow between two that shine. atOnce: without the show */
    wake(id, atOnce) {
      const i = IDS.indexOf(id);
      if (i < 0) return;
      awake.add(id);
      glowing.setX(i, 1);
      glowing.needsUpdate = true;
      if (atOnce) LINKS.forEach((link, number) => link.every(shines) && (lit[number] = 1));
    },
    /** the lines that are missing, one after the other, then the whale. seconds: since the finale began */
    finale(seconds) {
      LINKS.forEach((_, number) => (lit[number] = max(lit[number], clamp((seconds - 3 - number * 0.2) / 1.2))));
      drawTo(clamp((seconds - WHALE.from) / WHALE.takes));
    },
    update(dt) {
      LINKS.forEach((link, number) => lit[number] < 1 && link.every(shines) && (lit[number] = min(1, lit[number] + dt / GROWS)));
      // you may swim on before the finale is over, and then the whale is finished behind you
      if (drawn > 0 && drawn < 1) drawTo(min(1, drawn + dt / WHALE.takes));
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
