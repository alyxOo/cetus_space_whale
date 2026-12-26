// The figure in the sky: a star at each corner, lines of light between them, and at the end the whale of the old star maps around it all.
// The same whale tells the story before the voyage: how she sang, how she turned to stone, and how her stars went out.
import * as THREE from 'three';
import { clamp, lerp, max, min } from '../core/math.js';
import { LINKS, STARS } from '../data/constellation.js';
import { add, attribute, createMaterial, GLOW, instanced, quad } from '../render/material.js';
import { createWhaleBody, SWIM } from './constellation/body.js';
import { drawWhale, WHALE_PARTS } from './constellation/whale.js';
import { measure, pixels, SPRITE } from './phenomena/parts/sprites.js';

const IDS = Object.keys(STARS);
const FIGURE = LINKS.length; // lines have the number of their link. The numbers above belong to the parts of the drawn whale
const NUMBERS = FIGURE + WHALE_PARTS;
const GROWS = 3; // seconds that a line takes from one star to the next
const WHALE = { from: 6, takes: 4 }; // seconds of the finale in which the whale appears
/**
 * What the sky shows while the story is told. drawn: how much of the whale is there, stone: how far she has turned to it, stars: how many of them shine,
 * swims: how strongly she moves. All of them run from 0 to 1
 */
const SCENES = {
  none: { drawn: 0, stone: 1, stars: 0, swims: 0 },
  alive: { drawn: 1, stone: 0, stars: 1, swims: 1 },
  stone: { drawn: 1, stone: 1, stars: 1, swims: 0 },
  dark: { drawn: 1, stone: 1, stars: 0, swims: 0 },
};
const PACE = { drawn: 0.5, stone: 0.45, stars: 0.22, swims: 0.6 }; // so much of it changes in a second
const FILLS = 0.35; // and so much of her body
const RISES = 1; // seconds until the camera has left her when the story begins. From inside of her the body would lie across the sky like a sheet

const LINES = {
  vs: `
    attribute vec3 aTo;attribute vec4 aKind;
    uniform float uLit[${NUMBERS}];
    uniform vec3 uTold;
    varying vec4 vK;varying float vLong,vLit,vFar;
    ${SWIM}
    void main(){
      float art=step(${FIGURE - 0.5},aKind.z);
      vec3 from=swum(position,art*uTold.y),to=swum(aTo,art*uTold.y),p=mix(from,to,aKind.x);
      vLong=distance(from,to);
      float d=distance(p,cameraPosition);
          float w=max(7.,d*mix(.0017,.0029,art));
          vec3 s=normalize(cross(to-from,p-cameraPosition));
          vK=vec4(aKind.x,aKind.y,aKind.w,art);vLit=uLit[int(aKind.z+.5)];vFar=d;
          gl_Position=projectionMatrix*viewMatrix*vec4(p+s*aKind.y*w,1.);
        }`,
  fs: `
    uniform vec3 uTold;
    varying vec4 vK;varying float vLong,vLit,vFar;
    void main(){
      if(vLit<.001)discard;
      float x=abs(vK.y),art=vK.w,head=step(vK.z,vLit);
      float f=pow(fract(vK.x*vLong/8400.-uT*.35),5.)*(1.-art);
          vec3 c=mix(mix(vec3(.05,.62,1.),vec3(1.,.72,.42),f*.8),vec3(1.,.06,.34),art);
          // stone is grey, has cracks, and gets dark with the stars around it
          float crack=smoothstep(.0,.16,abs(fract(vK.z*23.+.4*sin(vK.z*61.))-.5));
          c=mix(c,vec3(.36,.33,.5)*crack*mix(.3,1.,uTold.z),uTold.x*art);
          float tip=exp(-pow(abs((vK.z-vLit)*30.),2.))*(1.-step(.999,vLit));
          gl_FragColor=vec4(c*(exp(-x*x*7.)*(.40+f*1.6+art*.5)+tip*2.),head*(1.-x)*smoothstep(150.,1500.,vFar));
        }`,
};
/** lit: how far each number has grown, 0..1. told: see createConstellation */
function createLines(lit, told) {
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
  return new THREE.Mesh(
    geometry,
    createMaterial({ ...GLOW, side: THREE.DoubleSide, uniforms: { uLit: { value: lit }, uTold: told }, ...LINES }),
  );
}

const CORNERS = {
  vs: `
    attribute vec4 aSpot;attribute float aGlow;
    uniform float uTop;uniform vec3 uTold;
    varying vec2 vQ;varying vec4 vC;
    ${SPRITE}
    void main(){
      vec3 e=cameraPosition-aSpot.xyz;
      // in the story they go out one after the other
      float d=length(e),glow=max(aGlow,smoothstep(0.,.18,uTold.z*1.18-fract(aSpot.x*.00137)));
      vQ=position.xy;
            // stand in front of the world, not in its middle
            vec3 p=aSpot.xyz+e/d*min(aSpot.w*1.3,d*.9);float k=sprite(p,distance(p,cameraPosition)*mix(.012,mix(.022,.040,uTop),glow),vQ);
            vC=vec4(mix(vec3(.40,.30,1.),vec3(1.,.62,.24),glow),k*mix(.35,1.,glow)*smoothstep(aSpot.w*22.,aSpot.w*48.+500.,d));}`,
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
function createCorners(bodies, glowing, top, told) {
  const spots = IDS.flatMap((id) => {
    const { at } = STARS[id];
    const body = bodies.find((b) => b.position.distanceTo(at) < 800);
    return [at.x, at.y, at.z, body?.radius ?? 0];
  });
  const geometry = quad();
  geometry.setAttribute('aSpot', instanced(spots, 4));
  geometry.setAttribute('aGlow', glowing);
  geometry.instanceCount = IDS.length;
  const mesh = new THREE.Mesh(geometry, createMaterial({ ...GLOW, uniforms: { ...pixels, uTop: top, uTold: told }, ...CORNERS }));
  mesh.onBeforeRender = measure;
  return mesh;
}

/** Only for the voyage through Cetus. world: to know how large the bodies at the corners are */
export function createConstellation(world) {
  const grown = new Float32Array(NUMBERS); // what your voyage has brought back so far
  const lit = new Float32Array(NUMBERS); // the same, and what the story shows of it
  const glowing = instanced(new Float32Array(IDS.length), 1).setUsage(THREE.DynamicDrawUsage);
  const top = { value: 0 };
  const told = { value: new THREE.Vector3(1, 0, 0) }; // stone, swims and stars of the scene
  const flesh = { value: 0 };
  const body = add(createWhaleBody(told, flesh), 4);
  const meshes = [body, add(createLines(lit, told), 6), add(createCorners(world.bodies, glowing, top, told), 8)];
  const awake = new Set();
  // Delta Ceti only stands on the way between two stars of the story, so it shines with them
  const shines = (id) => awake.has(id) || (id === 'deltaCeti' && awake.has('mira') && awake.has('kaffaljidhma'));
  const now = { ...SCENES.none };
  let scene = SCENES.none;
  let drawn = 0; // 0..1, how much of the whale your voyage has brought back
  let isFarewell = false; // the finale has just called, and the camera is far above her. Only then her body may be seen
  let bodyIn = 0; // seconds until it may be seen in the story
  function drawTo(share) {
    drawn = share;
    for (let i = 0; i < WHALE_PARTS; i++) grown[FIGURE + i] = clamp(share * WHALE_PARTS - i);
    if (drawn > 0) scene = { drawn: 0, stone: 0, stars: 0, swims: drawn < 1 ? 0 : 1 }; // no story any more. She swims as soon as all of her is there
  }
  function show() {
    told.value.set(now.stone, now.swims, now.stars);
    top.value = max(min(1, drawn * 2), now.stars, now.drawn);
    for (let i = 0; i < NUMBERS; i++) lit[i] = max(grown[i], i < FIGURE ? now.stars : clamp(now.drawn * WHALE_PARTS - i + FIGURE));
    body.visible = flesh.value > 0;
  }
  show();
  return {
    /** the story begins with them, so they get ready before everything else that nobody needs on the title */
    meshes,
    /** what the story shows of her right now */
    uniforms: { uTold: told, uFlesh: flesh },
    /** the star at a corner wakes up. Lines of light grow between two that shine. atOnce: without the show */
    wake(id, atOnce) {
      const i = IDS.indexOf(id);
      if (i < 0) return;
      awake.add(id);
      glowing.setX(i, 1);
      glowing.needsUpdate = true;
      if (atOnce) LINKS.forEach((link, number) => link.every(shines) && (grown[number] = 1));
    },
    /** the lines that are missing, one after the other, then the whale. seconds: since the finale began */
    finale(seconds) {
      LINKS.forEach((_, number) => (grown[number] = max(grown[number], clamp((seconds - 3 - number * 0.2) / 1.2))));
      drawTo(clamp((seconds - WHALE.from) / WHALE.takes));
      if (drawn > 0) now.stone = 0;
      isFarewell = drawn === 1;
    },
    /** The story before the voyage. name: one of SCENES, atOnce: it begins, and her stars are there from the first moment. Whatever you have woken yourself stays as
     * it is */
    tell(name, atOnce = false) {
      scene = SCENES[name];
      if (!atOnce) return;
      Object.assign(now, scene);
      flesh.value = 0;
      bodyIn = RISES;
    },
    update(dt) {
      LINKS.forEach((link, number) => grown[number] < 1 && link.every(shines) && (grown[number] = min(1, grown[number] + dt / GROWS)));
      // you may swim on before the finale is over, and then the whale is finished behind you
      if (drawn > 0 && drawn < 1) drawTo(min(1, drawn + dt / WHALE.takes));
      for (const key of Object.keys(now)) now[key] += clamp(scene[key] - now[key], -dt * PACE[key], dt * PACE[key]);
      bodyIn = max(0, bodyIn - dt);
      flesh.value += clamp(max(bodyIn ? 0 : scene.drawn, Number(isFarewell)) - flesh.value, -dt, dt * FILLS);
      isFarewell = false;
      show();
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
