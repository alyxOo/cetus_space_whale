// Bent neon rings that give speed. A few stand on every way out of a world, wider and farther apart the faster you get.
import * as THREE from 'three';
import { GATES } from '../config.js';
import { now } from '../core/clock.js';
import { abs, cos, floor, hypot, lerp, PI, sin, TAU, UP, v3 } from '../core/math.js';
import { add, createMaterial, instanced } from '../render/material.js';

const DRAWN = 40; // only the closest are drawn

/** a triangle with round corners, radius 1 */
class Outline extends THREE.Curve {
  getPoint(u, out = v3()) {
    const r = 0.254;
    const corner = (j) => {
      const a = PI / 2 + (j * TAU) / 3;
      return [cos(a) * (1 - 2 * r), sin(a) * (1 - 2 * r)];
    };
    const k = u * 3;
    const i = floor(k) % 3;
    const f = k - floor(k);
    const A = corner(i);
    const B = corner((i + 1) % 3);
    const side = PI / 2 + (i * TAU) / 3 + PI / 3;
    const straight = hypot(A[0] - B[0], A[1] - B[1]);
    const arc = (r * TAU) / 3;
    const s = f * (straight + arc);
    if (s < straight) {
      const g = s / straight;
      return out.set(lerp(A[0], B[0], g) + cos(side) * r, lerp(A[1], B[1], g) + sin(side) * r, 0);
    }
    const g = side + (s - straight) / r;
    return out.set(B[0] + cos(g) * r, B[1] + sin(g) * r, 0);
  }
}

/** pairs of places worth a road: the story in order, every other world to its closest neighbour, every moon to its planet */
function roads(world) {
  const { bodies } = world;
  const pairs = new Map();
  const join = (a, b) => {
    if (a && b && a !== b) pairs.set([a.id, b.id].sort().join(), [a, b]);
  };
  const story = world.voyage.main.map((id) => bodies.find((b) => b.id === id));
  story.forEach((body, i) => join(body, story[i + 1]));
  const closest = (body, among) =>
    among
      .filter((o) => o !== body)
      .sort((p, q) => p.position.distanceTo(body.position) - p.radius - q.position.distanceTo(body.position) + q.radius)[0];
  const large = bodies.filter((b) => b.kind !== 'moon');
  for (const body of bodies) join(body, closest(body, large));
  return [...pairs.values()];
}

export function createGates(world, parent) {
  const list = [];
  const way = v3();
  for (const [a, b] of roads(world))
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      way.subVectors(to.position, from.position);
      const free = way.length() - from.radius - to.radius;
      way.normalize();
      let distance = from.radius * 1.12 + (from.ring ? from.ring.outer * 0.35 : 0);
      let step = GATES.first;
      let radius = GATES.radius;
      for (let i = 0; i < GATES.count && distance - from.radius < free * 0.42; i++) {
        distance += step;
        const position = from.position.clone().addScaledVector(way, distance);
        if (world.bodies.every((o) => o.position.distanceTo(position) > o.radius * 1.08))
          list.push({ position, direction: way.clone(), radius, hit: -99, from, to, step: i });
        step *= GATES.growth;
        radius *= GATES.radiusGrowth;
      }
    }

  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.TubeGeometry(new Outline(), 132, 0.0205, 9, true));
  const matrices = instanced(DRAWN * 16, 16);
  const hits = instanced(DRAWN, 1);
  matrices.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aM', matrices);
  geometry.setAttribute('aHit', hits);
  geometry.instanceCount = 0;
  const mesh = add(
    new THREE.Mesh(
      geometry,
      createMaterial({
        vs: `attribute mat4 aM;attribute float aHit;varying float vK,vH;varying vec3 vW,vN;void main(){vK=uv.x;vH=exp(-(uT-aHit)*1.5);
          vec4 w=aM*vec4(position*(1.+.30*vH*sin(min((uT-aHit)*7.,3.1416))),1.);vW=w.xyz;vN=mat3(aM)*normal;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vW-cameraPosition),1.);}`,
        fs: `varying float vK,vH;varying vec3 vW,vN;void main(){float nv=clamp(dot(normalize(vN),normalize(cameraPosition-vW)),0.,1.);
          vec3 c=mix(vec3(1.,.035,.30),vec3(.03,.62,1.),.5+.5*cos(vK*6.2832));c=mix(c,vec3(1.,.42,.05),pow(fract(vK*3.-uT*.45),6.));
          c=c*2.7+mix(c,vec3(1.),.55)*pow(nv,3.)*1.5;SOLID(deep(c*(1.+.25*uBeat+vH*2.2),vW));}`,
      }),
    ),
    0,
    parent,
  );

  const x = v3();
  const y = v3();
  const m = new THREE.Matrix4();
  const through = v3();
  let wait = 0;
  let shown = [];
  function arrange(eye) {
    shown = list
      .map((gate) => ({ gate, far: gate.position.distanceToSquared(eye) }))
      .sort((a, b) => a.far - b.far)
      .slice(0, DRAWN)
      .map(({ gate }) => gate);
    shown.forEach((gate, i) => {
      x.crossVectors(abs(gate.direction.y) > 0.95 ? x.set(1, 0, 0) : UP, gate.direction).normalize();
      y.crossVectors(gate.direction, x);
      m.makeBasis(x, y, gate.direction).scale(through.setScalar(gate.radius)).setPosition(gate.position);
      m.toArray(matrices.array, i * 16);
      hits.setX(i, gate.hit);
    });
    geometry.instanceCount = shown.length;
    matrices.needsUpdate = hits.needsUpdate = true;
  }

  return {
    list,
    /** the gates that lead from one world to another, in order */
    road: (from, to) => list.filter((g) => g.from === from && g.to === to),
    update(dt, eye) {
      if ((wait -= dt) > 0) return;
      wait = 0.4;
      arrange(eye);
    },
    /** the gate that was crossed on the way from a to b, or null */
    cross(a, b) {
      for (const gate of shown) {
        const before = through.subVectors(a, gate.position).dot(gate.direction);
        const after = through.subVectors(b, gate.position).dot(gate.direction);
        if (before * after > 0 || before === after || now() - gate.hit < 1.5) continue;
        through.lerpVectors(a, b, before / (before - after)).sub(gate.position);
        if (through.length() > gate.radius * 0.82) continue;
        gate.hit = now();
        wait = 0;
        return gate;
      }
      return null;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      mesh.material.dispose();
    },
  };
}
