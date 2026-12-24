// The company that sharks and rays really keep instead of young: remoras that hold on with the disc on their head, pilot fish before
// the snout, young golden trevallies at the mouth, cobias below the belly. They belong to a host and move with it.
import * as THREE from 'three';
import { clamp, cos, damp, max, min, PI, sin, sqrt, TAU, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { add, createMaterial, instanced } from '../render/material.js';
import { fishGeometry, SCALES, spindle } from './shoals.js';
import { SOCIAL } from './social.js';
import { NOSE, taper } from './steering.js';

const KINDS = {
  remora: {
    size: 0.82,
    most: 24,
    beat: 0.9,
    geometry: {
      high: spindle(0.052, 0.3, 0.3, 0.8),
      wide: spindle(0.062, 0.26, 0.22, 0.6),
      tail: 0.075,
      fork: 0.15,
      flatHead: 0.55,
      fins: [
        [0.58, 0.055, 0.26, 0.05, 1],
        [0.58, 0.055, 0.26, 0.05, -1],
        [0.27, 0.12, 0.05, 0.07, 0],
      ],
      eye: 0.014,
      eyeAt: 0.12,
    },
    // two pale lines along a dark flank, and the ribbed disc on top of the head
    colour:
      'c=mix(vec3(.16,.17,.19),vec3(.045,.05,.06),smoothstep(-.5,.3,h));c=mix(c,vec3(.55,.58,.60),smoothstep(.10,.03,abs(abs(h)-.34))*step(.08,u)*step(u,.9));float disc=step(.02,u)*step(u,.24)*step(.55,h);c=mix(c,mix(vec3(.22,.20,.20),vec3(.42,.40,.39),step(.5,fract(u*90.))),disc);m=.22;',
  },
  pilot: {
    size: 0.62,
    most: 16,
    beat: 2.4,
    geometry: {
      high: spindle(0.12, 0.4, 0.16),
      wide: spindle(0.062, 0.36, 0.14),
      tail: 0.15,
      fork: 0.5,
      fins: [
        [0.5, 0.07, 0.2, 0.05, 1],
        [0.6, 0.06, 0.16, 0.05, -1],
        [0.3, 0.08, 0.06, 0.07, 0],
      ],
    },
    // five to seven dark bars on silver blue
    colour:
      'c=mix(vec3(.62,.70,.76),vec3(.20,.34,.48),smoothstep(-.3,.7,h));c=mix(c,vec3(.02,.04,.10),smoothstep(.12,.3,sin(u*42.-.6)));m=.45;',
  },
  trevally: {
    size: 0.5,
    most: 24,
    beat: 2.8,
    geometry: {
      high: spindle(0.2, 0.38, 0.12, 0.7),
      wide: spindle(0.07, 0.34, 0.12),
      tail: 0.17,
      fork: 0.4,
      fins: [
        [0.48, 0.08, 0.26, 0.06, 1],
        [0.52, 0.08, 0.24, 0.06, -1],
        [0.3, 0.13, 0.05, 0.12, 0],
      ],
    },
    // bright gold with narrow black bars
    colour:
      'c=mix(vec3(1.,.72,.08),vec3(.95,.52,.03),smoothstep(-.2,.8,h));c=mix(c,vec3(.03,.025,.02),smoothstep(.72,.88,sin(u*46.+1.2))*step(u,.86));m=.30;g=vec3(1.,.55,.05)*.05;',
  },
  cobia: {
    size: 1.7,
    most: 8,
    beat: 1.1,
    geometry: {
      high: spindle(0.075, 0.35, 0.2),
      wide: spindle(0.062, 0.3, 0.16),
      tail: 0.13,
      fork: 0.35,
      flatHead: 0.35,
      fins: [
        [0.45, 0.07, 0.28, 0.07, 1],
        [0.55, 0.06, 0.22, 0.05, -1],
        [0.25, 0.13, 0.07, 0.11, 0],
      ],
      eye: 0.014,
      eyeAt: 0.11,
    },
    colour:
      'c=mix(vec3(.66,.64,.60),vec3(.09,.065,.05),smoothstep(-.35,.1,h));c=mix(c,vec3(.5,.46,.40),smoothstep(.12,.05,abs(h-.22))*step(.1,u));m=.25;',
  },
};

const VERTEX = `attribute vec2 aE;attribute vec4 aP,aQ;attribute vec2 aS;varying vec3 vW,vN,vE;varying float vK;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 o=position;float b=aS.x-aE.x*4.4;o.x+=sin(b)*.085*aE.x*aE.x*aS.y;vW=aP.xyz+rot(aQ,o*aP.w);vN=rot(aQ,normal);vE=vec3(aE.x,position.y,aE.y);vK=fract(aS.x*.013);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;

const goal = v3();
const nose = v3();
const up = v3();
const side = v3();
const out = v3();
const m = new THREE.Matrix4();
const turned = new THREE.Quaternion();
const rolled = new THREE.Quaternion();
const Z = v3(0, 0, 1);

/** Returns { attach(host), release(host), update(dt), hosts, dispose() } */
export function createEscorts(parent) {
  const group = new THREE.Group();
  parent.add(group);
  const random = createRandom(815);
  const kinds = {};
  for (const [name, kind] of Object.entries(KINDS)) {
    const g = fishGeometry({ rings: 12, sides: 10, ...kind.geometry });
    const aP = instanced(kind.most * 4, 4);
    const aQ = instanced(kind.most * 4, 4);
    const aS = instanced(kind.most * 2, 2);
    for (const a of [aP, aQ, aS]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aP', aP);
    g.setAttribute('aQ', aQ);
    g.setAttribute('aS', aS);
    g.instanceCount = 0;
    const mesh = add(
      new THREE.Mesh(
        g,
        createMaterial({
          side: THREE.DoubleSide,
          vs: VERTEX,
          fs: `${SCALES}varying vec3 vW,vN,vE;varying float vK;void main(){vec3 n=normalize(vN),c,g=vec3(0.);float u=vE.x,h=clamp(vE.y/${kind.geometry.high(0.4).toFixed(3)},-1.,1.),k=vK,m=.4;
            if(vE.z>1.5){SOLID(deep(vec3(.01)+uSunlight*shine(n,normalize(cameraPosition-vW),normalize(uSunP-vW),.2)*.6,vW));return;}
            ${kind.colour}
            if(vE.z>.5){m*=.3;c*=.75;}SOLID(deep(scales(c,n,vW,m,.36)+g,vW));}`,
        }),
      ),
      0,
      group,
    );
    kinds[name] = { ...kind, name, mesh, g, aP, aQ, aS };
  }

  const hosts = new Map();
  /** where a companion belongs, in the space of its host: x to the left, y up, z ahead */
  function placeOf(kind, where, host, i) {
    const L = host.length;
    const r = random;
    if (where === 'mouth') {
      const a = (i * 2.4 + r() * 0.5) % TAU;
      return { free: true, ahead: (NOSE + r.span(-0.015, 0.045)) * L, angle: a, off: r.span(0.05, 0.3) * host.girth + 0.3, sway: 0.25 };
    }
    if (where === 'head')
      return { free: true, ahead: (NOSE + r.span(0.05, 0.13)) * L, angle: r() * TAU, off: r.span(0.1, 0.8) * host.girth, sway: 0.45 };
    // cobias swim below, remoras hold on
    const free = kind.name === 'cobia';
    const angle =
      { belly: -PI / 2 + r.span(-0.7, 0.7), back: PI / 2 + r.span(-0.5, 0.5), flank: (r() < 0.5 ? 0 : PI) + r.span(-0.3, 0.3) }[where] ??
      -PI / 2;
    return {
      free,
      ahead: (free ? r.span(-0.3, 0.05) : r.span(-0.1, 0.24)) * L,
      angle,
      off: free ? r.span(0.12, 0.35) * host.depth + 0.5 : 0,
      sway: free ? 0.5 : 0.05,
    };
  }

  return {
    hosts,
    /** count: 0..1 of the usual number */
    attach(host, share = 1) {
      if (hosts.has(host) || !SOCIAL[host.species].escorts.length) return;
      const list = [];
      for (const { kind, where, count } of SOCIAL[host.species].escorts) {
        const n = Math.round(random.span(...count) * share);
        for (let i = 0; i < n; i++)
          list.push({
            kind: kinds[kind],
            ...placeOf(kinds[kind], where, host, i),
            // small hosts have small companions
            size: kinds[kind].size * random.span(0.8, 1.2) * clamp(host.length / 9, 0.45, 1),
            phase: random() * 90,
            seed: random() * 20,
            rel: null,
            slide: 0,
          });
      }
      hosts.set(host, { list, last: v3().copy(host.position), frame: host.heading.clone() });
    },
    release(host) {
      hosts.delete(host);
    },
    update(dt, time, eye) {
      for (const kind of Object.values(kinds)) kind.used = 0;
      for (const [host, { list, frame }] of hosts) {
        if (host.position.distanceTo(eye) > 420) continue;
        frame.slerp(host.heading, 1 - Math.exp(-dt * 6));
        rolled.setFromAxisAngle(Z, host.lean + host.turned);
        turned.copy(host.heading).multiply(rolled);
        for (const fish of list) {
          const { kind } = fish;
          if (kind.used >= kind.most) continue;
          const t = time + fish.seed;
          // remoras creep to another place now and then
          fish.slide = damp(fish.slide, sin(t * 0.07) > 0.6 ? 0.05 : 0, 0.5, dt);
          const z = fish.ahead + (fish.slide + fish.sway * 0.06 * sin(t * 0.7)) * host.length * 0.3;
          const angle = fish.angle + fish.sway * 0.5 * sin(t * 0.43);
          const q = fish.free ? frame : turned;
          // where the skin is at this angle. Rays are wide and flat, so a point on their back is no farther out than on a whale
          const thin = z < NOSE * host.length ? taper(z / host.length) : 0;
          const wide = cos(angle) * min(host.girth, host.depth * 1.5) * thin;
          const high = sin(angle) * host.depth * thin * sqrt(max(0, 1 - (wide / host.girth) ** 2));
          side.set(wide / host.girth ** 2, high / host.depth ** 2, 0);
          if (thin === 0) side.set(cos(angle), sin(angle), 0);
          side.normalize().applyQuaternion(q);
          const away = fish.off + (fish.free ? 0.18 * sin(t * 0.9) : kind.geometry.high(0.2) * fish.size * 0.7);
          goal.set(wide, high, z).applyQuaternion(q).addScaledVector(side, away);
          if (!fish.rel) fish.rel = goal.clone();
          else fish.rel.lerp(goal, 1 - Math.exp(-dt * (fish.free ? 5 : 14)));
          out.copy(fish.rel).add(host.position);
          // a remora turns the disc on its head to the skin, the others swim upright
          if (fish.free) up.set(0, 1, 0).applyQuaternion(frame);
          else up.copy(side).negate();
          nose
            .set(0.12 * fish.sway * sin(t * 0.8), 0.1 * fish.sway * cos(t * 0.6), 1)
            .applyQuaternion(q)
            .normalize();
          side.crossVectors(up, nose).normalize();
          up.crossVectors(nose, side);
          rolled.setFromRotationMatrix(m.makeBasis(side, up, nose));
          const n = kind.used++;
          kind.aP.setXYZW(n, out.x, out.y, out.z, fish.size);
          kind.aQ.setXYZW(n, rolled.x, rolled.y, rolled.z, rolled.w);
          fish.phase += dt * TAU * kind.beat * (fish.free ? 0.7 + max(0, host.speed) * 0.006 : 0.25);
          kind.aS.setXY(n, fish.phase, fish.free ? 1 : 0.35);
        }
      }
      for (const { g, used, aP, aQ, aS, mesh } of Object.values(kinds)) {
        g.instanceCount = used;
        mesh.visible = used > 0;
        if (used) aP.needsUpdate = aQ.needsUpdate = aS.needsUpdate = true;
      }
    },
    dispose() {
      parent.remove(group);
      for (const { mesh } of Object.values(kinds)) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      hosts.clear();
    },
  };
}
