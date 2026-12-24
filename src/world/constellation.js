// The figure in the sky: a star at each corner, lines of light between them, and at the end the whale of the old star maps around it all.
import * as THREE from 'three';
import { clamp, cos, curve, hypot, lerp, max, min, pow, sin, TAU, v3 } from '../core/math.js';
import { LINKS, place, STARS } from '../data/constellation.js';
import { add, attribute, createMaterial, GLOW, instanced, quad } from '../render/material.js';
import { measured, pixels, SPRITE } from './phenomena/kit.js';

const IDS = Object.keys(STARS);
const FIGURE = LINKS.length; // numbers above the links belong to the drawn whale: outline, fin, and mouth with eye

/** the outline of a whale as star atlases draw it, laid around the figure. Calls line(a, b, number, from, to) for every piece */
function drawWhale(line) {
  const nose = place(49.4, 8.3);
  const tail = place(2, -14.5);
  const axis = tail.clone().sub(nose);
  const size = axis.length();
  const back = v3(axis.z, 0, -axis.x).divideScalar(size);
  if (back.z > 0) back.negate();
  // the middle of the body and half its thickness, both along the way from nose to tail
  const middle = curve([0, 0.1, 0.2, 0.35, 0.5, 0.62, 0.75, 0.88, 1], [-0.004, 0.022, 0.02, -0.04, -0.11, -0.146, -0.132, -0.07, 0.03]);
  const half = curve(
    [0, 0.012, 0.04, 0.1, 0.2, 0.35, 0.5, 0.62, 0.75, 0.88, 0.96, 1],
    [0, 0.04, 0.072, 0.108, 0.13, 0.142, 0.13, 0.108, 0.082, 0.056, 0.026, 0.02],
  );
  const at = (s, h) =>
    nose
      .clone()
      .addScaledVector(axis, s)
      .addScaledVector(back, h * size);
  const rim = (s, k) => {
    const slope = (middle(min(1, s + 0.01)) - middle(max(0, s - 0.01))) / (min(1, s + 0.01) - max(0, s - 0.01));
    const l = hypot(1, slope);
    const t = half(s) * k;
    return at(s - (t * slope) / l, middle(s) + t / l);
  };
  const slope = (middle(1) - middle(0.98)) / 0.02;
  const l = hypot(1, slope);
  const fluke = (f, n) => at(1 + (f - n * slope) / l, middle(1) + (f * slope + n) / l);
  const trace = (points, number, pieces) => {
    const smooth = new THREE.CatmullRomCurve3(points, false, 'centripetal').getPoints(pieces);
    for (let i = 0; i < pieces; i++) line(smooth[i], smooth[i + 1], number, i / pieces, (i + 1) / pieces);
  };
  const flukes = [
    [0.03, 0.055],
    [0.075, 0.122],
    [0.098, 0.14],
    [0.092, 0.085],
    [0.066, 0.012],
  ];
  const outline = [];
  for (let i = 0; i <= 26; i++) outline.push(rim(pow(i / 26, 1.3), 1));
  outline.push(...flukes.map(([f, n]) => fluke(f, n)), ...flukes.toReversed().map(([f, n]) => fluke(f, -n)));
  for (let i = 26; i >= 0; i--) outline.push(rim(pow(i / 26, 1.3), -1));
  trace(outline, FIGURE, 220);
  trace(
    [rim(0.3, -0.72), rim(0.36, -1.35), rim(0.45, -2.05), rim(0.5, -2.38), rim(0.505, -2.05), rim(0.455, -1.35), rim(0.425, -0.8)],
    FIGURE + 1,
    40,
  );
  trace([at(0.004, -0.012), at(0.07, -0.03), at(0.13, -0.034), at(0.175, -0.052)], FIGURE + 2, 20);
  trace(
    Array.from({ length: 13 }, (_, i) => at(0.185 + 0.011 * cos((i / 12) * TAU), 0.004 + 0.011 * sin((i / 12) * TAU))),
    FIGURE + 2,
    16,
  );
}

/** Only for the voyage through Cetus. world: to know how large the bodies at the corners are */
export function createConstellation(world) {
  // lines
  const from = [];
  const to = [];
  const kind = [];
  const index = [];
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
  LINKS.forEach(([a, b], i) => line(STARS[a].at, STARS[b].at, i));
  drawWhale(line);
  const numbers = FIGURE + 3;
  const lit = new Float32Array(numbers);
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', attribute(from, 3));
  lines.setAttribute('aTo', attribute(to, 3));
  lines.setAttribute('aKind', attribute(kind, 4));
  lines.setIndex(index);
  const lineMesh = add(
    new THREE.Mesh(
      lines,
      createMaterial({
        ...GLOW,
        side: THREE.DoubleSide,
        uniforms: { uLit: { value: lit } },
        vs: `attribute vec3 aTo;attribute vec4 aKind;uniform float uLit[${numbers}];varying vec4 vK;varying float vLong,vLit,vFar;void main(){vec3 p=mix(position,aTo,aKind.x);vLong=distance(position,aTo);float d=distance(p,cameraPosition),art=step(${FIGURE - 0.5},aKind.z);
          float w=max(7.,d*mix(.0017,.0021,art));vec3 s=normalize(cross(aTo-position,p-cameraPosition));vK=vec4(aKind.x,aKind.y,aKind.w,art);vLit=uLit[int(aKind.z+.5)];vFar=d;gl_Position=projectionMatrix*viewMatrix*vec4(p+s*aKind.y*w,1.);}`,
        fs: `varying vec4 vK;varying float vLong,vLit,vFar;void main(){if(vLit<.001)discard;float x=abs(vK.y),art=vK.w,head=step(vK.z,vLit);float f=pow(fract(vK.x*vLong/8400.-uT*.35),5.)*(1.-art);
          vec3 c=mix(mix(vec3(.05,.62,1.),vec3(1.,.72,.42),f*.8),vec3(1.,.06,.34),art);float tip=exp(-pow((vK.z-vLit)*30.,2.))*(1.-step(.999,vLit));gl_FragColor=vec4(c*(exp(-x*x*7.)*(.40+f*1.6+art*.5)+tip*2.),head*(1.-x)*smoothstep(150.,1500.,vFar));}`,
      }),
    ),
    6,
  );

  // the stars at the corners. Close by the world itself is there, so the star only shows from afar
  const glowing = instanced(new Float32Array(IDS.length), 1).setUsage(THREE.DynamicDrawUsage);
  const top = { value: 0 };
  const corners = quad();
  const spots = IDS.flatMap((id) => {
    const { at } = STARS[id];
    const body = world?.bodies.find((b) => b.position.distanceTo(at) < 800);
    return [at.x, at.y, at.z, body?.radius ?? 0];
  });
  corners.setAttribute('aSpot', instanced(spots, 4));
  corners.setAttribute('aGlow', glowing);
  corners.instanceCount = IDS.length;
  const starMesh = add(
    measured(
      new THREE.Mesh(
        corners,
        createMaterial({
          ...GLOW,
          uniforms: { ...pixels, uTop: top },
          vs: `attribute vec4 aSpot;attribute float aGlow;uniform float uTop;varying vec2 vQ;varying vec4 vC;${SPRITE}void main(){vec3 e=cameraPosition-aSpot.xyz;float d=length(e);vQ=position.xy;
            // stand in front of the world, not in its middle
            vec3 p=aSpot.xyz+e/d*min(aSpot.w*1.3,d*.9);float k=sprite(p,distance(p,cameraPosition)*mix(.012,mix(.022,.040,uTop),aGlow),vQ);
            vC=vec4(mix(vec3(.40,.30,1.),vec3(1.,.62,.24),aGlow),k*mix(.35,1.,aGlow)*smoothstep(aSpot.w*22.,aSpot.w*48.+500.,d));}`,
          fs: `varying vec2 vQ;varying vec4 vC;void main(){float r=dot(vQ,vQ),f=exp(-r*34.)*3.+exp(-r*6.)*.18+(exp(-abs(vQ.y)*46.)*pow(max(1.-abs(vQ.x),1e-4),4.)+exp(-abs(vQ.x)*46.)*pow(max(1.-abs(vQ.y),1e-4),4.))*.9;gl_FragColor=vec4(vC.rgb*f*(1.-smoothstep(.8,1.,r)),vC.a);}`,
        }),
      ),
    ),
    8,
  );
  const awake = new Set();
  // Delta Ceti only stands on the way between two stars of the story, so it shines with them
  const shines = (id) => awake.has(id) || (id === 'deltaCeti' && awake.has('mira') && awake.has('kaffaljidhma'));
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
    /** the lines that are missing, one after the other, then the whale: outline, fin, mouth and eye. seconds: since the finale began */
    finale(seconds) {
      LINKS.forEach((_, number) => (lit[number] = max(lit[number], clamp((seconds - 3 - number * 0.2) / 1.2))));
      const share = clamp((seconds - 6) / 4);
      for (let i = 0; i < 3; i++) lit[FIGURE + i] = clamp(share * 3 - i);
      top.value = min(1, share * 2);
    },
    update(dt) {
      LINKS.forEach((link, number) => lit[number] < 1 && link.every(shines) && (lit[number] = min(1, lit[number] + dt / 3)));
    },
    dispose() {
      for (const mesh of [lineMesh, starMesh]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
