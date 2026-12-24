// The company that sharks and rays really keep instead of young: remoras that hold on with the disc on their head, pilot fish before
// the snout, young golden trevallies at the mouth, cobias below the belly. A remora sits on a point of the skin and goes along with every move of it.
// The others swim for themselves beside their host: each has its own way, keeps off its neighbours, off the host and off everybody who comes by.
import * as THREE from 'three';
import { clamp, cos, exp, max, min, sin, smoothstep, sqrt, TAU, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { add, createMaterial, instanced } from '../render/material.js';
import { bendPoint } from './motion.js';
import { fishGeometry, SCALES, spindle } from './shoals.js';
import { SOCIAL } from './social.js';
import { createOutline, NOSE, roomAt, trace } from './steering.js';

/* size: length in units. In the sea a remora measures 0.5, a pilot fish 0.3, a young golden trevally 0.2 and a cobia 1.1. The two small ones are drawn
   a little larger, or nobody would ever see them. pace: how fast it moves about beside its host, in lengths of its own a second */
const KINDS = {
  remora: {
    size: 0.52,
    pace: 1.5,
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
    size: 0.42,
    pace: 2.2,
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
    size: 0.29,
    pace: 3,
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
    size: 1.15,
    pace: 0.7,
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

// places are counted from a point near the camera, or far out in space the numbers would be too rough for so small a body
const VERTEX = `attribute vec2 aE;attribute vec4 aP,aQ;attribute vec2 aS;uniform vec3 uFrom;varying vec3 vW,vN,vE;varying float vK;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 o=position;float b=aS.x-aE.x*4.4;o.x+=sin(b)*.085*aE.x*aE.x*aS.y;vec3 r=uFrom+aP.xyz+rot(aQ,o*aP.w);vW=cameraPosition+r;vN=rot(aQ,normal);
  vE=vec3(aE.x,position.y,aE.y);vK=fract(aS.x*.013);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*r,1.);}`;

// half the width, height and length of a small fish with its fins, as shares of its length
const ROOM = [0.15, 0.2, 0.5];

const skin = v3();
const out = v3();
const nose = v3();
const up = v3();
const side = v3();
const want = v3();
const world = v3();
const m = new THREE.Matrix4();
const rolled = new THREE.Quaternion();
const undo = new THREE.Quaternion();

/** Returns { attach(host), release(host), update(dt, time, eye, bodies), hosts, dispose() } */
export function createEscorts(parent) {
  const group = new THREE.Group();
  parent.add(group);
  const random = createRandom(815);
  const kinds = {};
  const base = v3(); // the point that all places are counted from
  const from = v3();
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
    const uFrom = { value: v3() };
    const mesh = add(
      new THREE.Mesh(
        g,
        createMaterial({
          side: THREE.DoubleSide,
          uniforms: { uFrom },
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
    mesh.onBeforeRender = (renderer, scene, camera) => uFrom.value.copy(base).sub(from.setFromMatrixPosition(camera.matrixWorld));
    kinds[name] = { ...kind, name, mesh, g, aP, aQ, aS, used: 0 };
  }

  /* ---------- those that hold on ---------- */
  /** a point of the skin where a remora likes to sit, or null. where: 'back', 'belly' or 'flank' */
  function findSkin(host, where, near = null) {
    const { position, normal, aI } = host.mesh.geometry.attributes;
    const L = host.spec.length;
    let best = null;
    for (let i = 0; i < 240; i++) {
      const k = (random() * position.count) | 0;
      if (aI.getX(k) !== 0) continue; // only the body itself
      const z = position.getZ(k) / L;
      if (z < -0.14 || z > 0.24 || Math.abs(position.getX(k)) > 0.14 * L) continue;
      const n = where === 'back' ? normal.getY(k) : where === 'belly' ? -normal.getY(k) : Math.abs(normal.getX(k));
      if (n < 0.72) continue;
      const spot = { at: v3().fromBufferAttribute(position, k), n: v3().fromBufferAttribute(normal, k) };
      if (!near) return spot;
      // not far from where it is, and not where somebody else sits
      const far = spot.at.distanceTo(near) / L;
      if (far < 0.05 || far > 0.3) continue;
      best = spot;
      break;
    }
    return best;
  }
  const isTaken = (list, spot, fish) =>
    list.some((o) => o !== fish && o.spot && (o.next ?? o.spot).at.distanceTo(spot.at) * o.scale < 1.1 * (o.size + fish.size) * 0.5);
  /** a remora: sits, and now and then lets go and swims along the skin to another place */
  function hold(fish, list, host, dt) {
    if (!fish.next && (fish.until -= dt) < 0) {
      fish.until = random.span(12, 45);
      const spot = findSkin(host, fish.where, fish.spot.at);
      if (spot && !isTaken(list, spot, fish)) {
        fish.next = spot;
        fish.way = 0;
      }
    }
    let lift = 0;
    skin.copy(fish.spot.at);
    up.copy(fish.spot.n);
    if (fish.next) {
      fish.way += (dt * KINDS.remora.pace * fish.size) / max(0.3, fish.next.at.distanceTo(fish.spot.at) * fish.scale);
      const e = smoothstep(0, 1, fish.way);
      skin.lerp(fish.next.at, e);
      up.lerp(fish.next.n, e).normalize();
      lift = sin(e * Math.PI) * (0.15 * fish.size + 0.03 * host.length);
      if (fish.way >= 1) {
        fish.spot = fish.next;
        fish.next = null;
      }
    }
    // the skin bends with every stroke, and the disc stays on it
    host.mesh.localToWorld(bendPoint(host.uniforms, skin, 'body', skin.x < 0 ? -1 : 1, 1, out));
    up.applyQuaternion(host.mesh.quaternion);
    out.addScaledVector(up, 0.045 * fish.size + lift);
    // along the skin, head to the front, the disc on top of its head toward the host
    nose.set(0.12 * sin(fish.phase * 0.05), 0, 1).applyQuaternion(host.mesh.quaternion);
    nose.addScaledVector(up, -nose.dot(up)).normalize();
    up.negate();
    fish.moves = fish.next ? 1 : 0.35;
  }

  /* ---------- those that swim along ---------- */
  /** a place in the zone of a fish, seen from the host: to the side, up, ahead, in units */
  function somewhere(fish, host, o) {
    const { girth: w, depth: d, length: L } = host;
    const wide = min(w, 2.2 * d);
    if (fish.where === 'mouth')
      return o.set(random.span(-1.3, 1.3) * wide, random.span(-1.2, 0.9) * d - 0.1, (NOSE + random.span(-0.02, 0.14)) * L + fish.size);
    if (fish.where === 'head')
      return o.set(random.span(-0.9, 0.9) * wide, random.span(-0.7, 0.9) * d, (NOSE + random.span(0.06, 0.2)) * L + fish.size);
    return o.set(random.span(-1.2, 1.2) * wide, -d - random.span(0.35, 1.3) * d - 0.4 * fish.size, random.span(-0.32, 0.14) * L);
  }
  /** picks the next place: the one of a few that is farthest from all others */
  function choose(fish, list, host) {
    let most = -1;
    for (let i = 0; i < 5; i++) {
      somewhere(fish, host, want);
      let least = Infinity;
      for (const o of list) if (o !== fish && o.free) least = min(least, want.distanceTo(o.goal), want.distanceTo(o.at));
      if (least > most) {
        most = least;
        fish.goal.copy(want);
      }
    }
    fish.until = random.span(1.2, 4.5) * (fish.kind.name === 'cobia' ? 2.2 : 1);
  }
  /** keeps a fish out of an outline. Its speed gives way early, its place only when it is nearly too late. need: the free water it wants */
  function keepOff(fish, outline, need, dt) {
    const r = roomAt(outline, world.x, world.y, world.z, need);
    if (r.gap >= need) return;
    want.set(r.x, r.y, r.z).applyQuaternion(undo);
    const inward = min(0, fish.v.dot(want));
    fish.v.addScaledVector(want, -inward + (need - r.gap) * 24 * dt);
    const late = 0.25 * fish.size - r.gap;
    if (late > 0) fish.at.addScaledVector(want, late * (1 - exp(-dt * 12)));
  }
  function swim(fish, list, host, frame, near, dt) {
    if ((fish.until -= dt) < 0) choose(fish, list, host);
    const { kind, size, at, v, goal } = fish;
    const quick = kind.pace * size * fish.tempo;
    // small fish dart and pause, a cobia glides
    want.copy(goal).sub(at);
    const far = want.length();
    want.multiplyScalar(min(quick * 1.6, far * 1.8) / max(far, 1e-3));
    v.lerp(want, 1 - exp(-dt * 3.2));
    // neighbours
    for (const o of list) {
      if (o === fish || !o.free) continue;
      const both = 1.15 * (size + o.size);
      const x = (at.x - o.at.x) / (ROOM[0] * both);
      const y = (at.y - o.at.y) / (ROOM[1] * both);
      const z = (at.z - o.at.z) / (ROOM[2] * both);
      const k = sqrt(x * x + y * y + z * z);
      if (k > 1.6) continue;
      // aside or up and down, that is the shorter way
      want.set(x / ROOM[0], y / ROOM[1] || 0.1, z / ROOM[2]).normalize();
      v.addScaledVector(want, (1.6 - k) * size * 9 * dt);
      if (k < 1) at.addScaledVector(want, (1 - k) * ROOM[0] * both * 0.5 * (1 - exp(-dt * 9)));
    }
    world.copy(at).applyQuaternion(frame).add(host.position);
    // strangers come fast, so everybody gets out of their way early
    for (const outline of near) keepOff(fish, outline, outline.body === host ? 0.5 * size : 2 * size + 0.05 * outline.L, dt);
    v.clampLength(0, 7 * quick);
    at.addScaledVector(v, dt);
    out.copy(at).applyQuaternion(frame).add(host.position);
    // the nose follows its own way through the water
    const flow = clamp(host.speed * 0.12, 4 * size, 12 * size);
    nose
      .copy(v)
      .addScaledVector(want.set(0.18 * sin(fish.phase * 0.09 + fish.seed), 0.1 * cos(fish.phase * 0.07), 1), flow)
      .applyQuaternion(frame)
      .normalize();
    up.set(0, 1, 0).applyQuaternion(frame);
    fish.moves = 0.7 + 0.6 * min(1.5, v.length() / quick);
  }

  const hosts = new Map();
  const outlines = new WeakMap();
  const outlineOf = (body) => {
    let o = outlines.get(body);
    if (!o) outlines.set(body, (o = createOutline(body, true)));
    return o;
  };
  const close = []; // the outlines around one host

  return {
    hosts,
    /** count: 0..1 of the usual number */
    attach(host, share = 1) {
      if (hosts.has(host) || !SOCIAL[host.species].escorts.length) return;
      const list = [];
      const scale = host.mesh.scale.x;
      for (const { kind: name, where, count } of SOCIAL[host.species].escorts) {
        const kind = kinds[name];
        for (let i = Math.round(random.span(...count) * share); i--;) {
          const fish = {
            kind,
            where,
            scale,
            free: name !== 'remora',
            size: kind.size * random.span(0.85, 1.15),
            tempo: random.span(0.75, 1.3),
            seed: random() * 20,
            phase: random() * 90,
            moves: 1,
            until: random.span(2, 20),
            // for those that hold on
            spot: null,
            next: null,
            way: 0,
            // for the others, seen from the host
            at: v3(),
            v: v3(),
            goal: v3(),
          };
          if (!fish.free) {
            for (let k = 0; k < 12 && !fish.spot; k++) {
              const spot = findSkin(host, where);
              if (spot && !isTaken(list, spot, fish)) fish.spot = spot;
            }
            if (!fish.spot) continue;
          } else {
            choose(fish, list, host);
            fish.at.copy(fish.goal);
          }
          list.push(fish);
        }
      }
      hosts.set(host, { list, frame: host.heading.clone() });
    },
    release(host) {
      hosts.delete(host);
    },
    /** bodies: the large animals close to you, everybody makes room for them */
    update(dt, time, eye, bodies = []) {
      base.copy(eye);
      for (const kind of Object.values(kinds)) kind.used = 0;
      for (const [host, { list, frame }] of hosts) {
        if (host.position.distanceTo(eye) > 420) continue;
        frame.slerp(host.heading, 1 - exp(-dt * 6));
        undo.copy(frame).invert();
        close.length = 0;
        close.push(trace(outlineOf(host)));
        for (const body of bodies)
          if (body !== host && body.position.distanceTo(host.position) < 0.8 * (host.length + body.length) + 3)
            close.push(trace(outlineOf(body)));
        for (const fish of list) {
          const { kind } = fish;
          if (kind.used >= kind.most) continue;
          if (fish.free) swim(fish, list, host, frame, close, dt);
          else hold(fish, list, host, dt);
          side.crossVectors(up, nose).normalize();
          up.crossVectors(nose, side);
          rolled.setFromRotationMatrix(m.makeBasis(side, up, nose));
          out.sub(base);
          const n = kind.used++;
          kind.aP.setXYZW(n, out.x, out.y, out.z, fish.size);
          kind.aQ.setXYZW(n, rolled.x, rolled.y, rolled.z, rolled.w);
          fish.phase += dt * TAU * kind.beat * fish.moves * fish.tempo;
          kind.aS.setXY(n, fish.phase, min(1.2, fish.moves));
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
