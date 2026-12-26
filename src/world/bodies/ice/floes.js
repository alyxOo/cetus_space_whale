// The pieces that the ice breaks into: thick slabs that fit together at first, tilt, dive and come up again, drift about in their hole, make way for whoever
// swims through, and freeze in at the end.
import * as THREE from 'three';
import { cos, exp, hypot, max, min, sin, TAU, v3 } from '../../../core/math.js';
import { createRandom } from '../../../core/random.js';
import { add, attribute, createMaterial, instanced } from '../../../render/material.js';
import { CORNERS, HOLES, insideOf, OUTLINE, REACH } from './outline.js';

const PIECES = 9; // of one hole
const THICK = 0.13; // of its radius
const FLOATS = 0.3; // the share of a slab that looks out of the water
const FALLS = 22; // units a second squared, for a humpback
/** how the water carries a slab: how quickly it comes up and lies flat again, and how soon it comes to rest. Rates per second */
const WATER = { lifts: 9, rights: 3.2, holds: 1.9, calms: 0.9, slows: 0.45 };
const MAKES_WAY = { fast: 14, soon: 21, tilts: 7 }; // units a second for a hole of the usual size, and how quickly a slab does it and tilts, as rates per second
const CRUMBLES = { to: [0.52, 0.86], within: 2.6 }; // so much is left of each slab, or nobody would get through between them
const FREEZES = 78; // seconds after which they stop, and
const SINKS = [122, 150]; // seconds between which they are lost in the ice

/* ---------- their shapes ---------- */

/** x and y in radii of the hole @typedef {[number, number]} Place */
const dice = createRandom(41);
/** @type {(angle: number, far: number) => Place} */
const placeAt = (angle, far) => [far * cos(angle), far * sin(angle)];
const outline = REACH.map((far, i) => placeAt((i / CORNERS) * TAU, far));
/** one slab in the middle and the others around it */
const middles = Array.from({ length: PIECES }, (_, i) => {
  const angle = ((i + dice.span(-0.28, 0.28)) / (PIECES - 1)) * TAU;
  return placeAt(angle, i === PIECES - 1 ? 0.05 : dice.span(0.52, 0.7));
});
/**
 * the part of a polygon that is closer to a than to b
 * @param {Place} a @param {Place} b @param {Place[]} polygon @returns {Place[]}
 */
function closerTo([ax, ay], [bx, by], polygon) {
  /** @param {Place} place */
  const beyond = ([x, y]) => (x - (ax + bx) / 2) * (bx - ax) + (y - (ay + by) / 2) * (by - ay);
  const rest = [];
  polygon.forEach((p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const [here, there] = [beyond(p), beyond(q)];
    if (here < 0) rest.push(p);
    const t = here / (here - there);
    if (here < 0 !== there < 0) rest.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
  });
  return rest;
}
/** each slab: its middle, and its corners seen from there, in radii of the hole */
const slabs = middles.map((own) => {
  const polygon = middles.reduce((rest, other) => (other === own ? rest : closerTo(own, other, rest)), outline);
  const mean = (k) => polygon.reduce((sum, p) => sum + p[k], 0) / polygon.length;
  const [x, y] = [mean(0), mean(1)];
  const corners = polygon.map((p) => /** @type {Place} */ ([p[0] - x, p[1] - y]));
  return { x, y, corners, wide: corners.reduce((sum, [a, b]) => sum + hypot(a, b), 0) / corners.length };
});
/** from the top to the bottom: how wide a slab is there, and how far down, in thicknesses */
const PROFILE = [
  { wide: 0.93, down: 0 },
  { wide: 1, down: 0.14 },
  { wide: 0.97, down: 0.62 },
  { wide: 0.8, down: 1 },
];

function createShape() {
  const points = [];
  const normals = [];
  const pieces = [];
  const a = v3();
  const b = v3();
  const side = v3();
  const face = (piece, ...corners) => {
    side.crossVectors(a.subVectors(corners[1], corners[0]), b.subVectors(corners[2], corners[0])).normalize();
    for (const { x, y, z } of corners) {
      points.push(x, y, z);
      normals.push(side.x, side.y, side.z);
      pieces.push(piece);
    }
  };
  slabs.forEach(({ corners }, piece) => {
    const rough = corners.map(() => dice.span(-0.09, 0.09)); // no slab is as thick everywhere
    const at = ([x, y], { wide, down }, k) => v3(x * wide, y * wide, (-down + rough[k] * (1 - down)) * THICK);
    corners.forEach((corner, i) => {
      const k = (i + 1) % corners.length;
      face(piece, v3(), at(corner, PROFILE[0], i), at(corners[k], PROFILE[0], k));
      for (let j = 0; j + 1 < PROFILE.length; j++) {
        const [upper, upperNext] = [at(corner, PROFILE[j], i), at(corners[k], PROFILE[j], k)];
        const [lower, lowerNext] = [at(corner, PROFILE[j + 1], i), at(corners[k], PROFILE[j + 1], k)];
        face(piece, upper, lower, lowerNext);
        face(piece, upper, lowerNext, upperNext);
      }
      face(piece, v3(0, 0, -THICK), at(corners[k], PROFILE.at(-1), k), at(corner, PROFILE.at(-1), i));
    });
  });
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', attribute(points, 3));
  geometry.setAttribute('normal', attribute(normals, 3));
  geometry.setAttribute('aPiece', attribute(pieces, 1));
  geometry.setAttribute(
    'aHole',
    instanced(
      Array.from({ length: HOLES }, (_, i) => i),
      1,
    ),
  );
  geometry.instanceCount = HOLES;
  return geometry;
}

const vertex = `attribute float aPiece,aHole;uniform float uR;
${OUTLINE}
uniform vec4 uFloeAt[${HOLES * PIECES}],uFloeTurn[${HOLES * PIECES}];
varying vec3 vP,vW,vN,vO;varying vec2 vAt;
void main(){
  int i=int(aHole+.5),k=i*${PIECES}+int(aPiece+.5);vec3 up=uHoleAt[i].xyz,side=holeSide(up),over=cross(up,side);
  vec4 at=uFloeAt[k],turn=uFloeTurn[k];
  vec3 p=position*uHoleOf[i].x*at.w,n=normal;
  // round itself, and then it tilts about a line that lies in the water
  mat2 spin=mat2(cos(turn.z),sin(turn.z),-sin(turn.z),cos(turn.z));p.xy=spin*p.xy;n.xy=spin*n.xy;
  float tilt=length(turn.xy);vec3 line=tilt>1e-4?vec3(turn.xy/tilt,0.):vec3(1.,0.,0.);
  p=p*cos(tilt)+cross(line,p)*sin(tilt)+line*dot(line,p)*(1.-cos(tilt));n=n*cos(tilt)+cross(line,n)*sin(tilt)+line*dot(line,n)*(1.-cos(tilt));
  vec3 P=normalize(up*uR+side*at.x+over*at.y);vec4 q=vec4(P*(uR+uHoleOf[i].w+at.z)+side*p.x+over*p.y+P*p.z,1.);
  vO=position/${THICK.toFixed(3)};vP=q.xyz;vW=(modelMatrix*q).xyz;vN=side*n.x+over*n.y+P*n.z;vAt=vec2((at.z+p.z)/uSize,aPiece+aHole*17.);
  gl_Position=at.w>0.?projectionMatrix*modelViewMatrix*q:vec4(9.,9.,9.,1.);
}`;

const fragment = `uniform mat4 modelMatrix;uniform vec3 uIceTone[4];uniform float uR;varying vec3 vP,vW,vN,vO;varying vec2 vAt;
float crag(vec3 q){float n=VOL(q).g;return n*.45+.55-1.1*abs(n-.5);}
vec3 slope(vec3 q){float a=crag(q);return vec3(crag(q+vec3(.012,0.,0.)),crag(q+vec3(0.,.012,0.)),crag(q+vec3(0.,0.,.012)))-a;}
void main(){
  // its own space moves along with it, so the pattern does not swim
  vec3 o=vO*.9+vAt.y*7.3,L=normalize(uSunP-vW),G=normalize(mat3(modelMatrix)*normalize(vP)),V=normalize(cameraPosition-vW);
  float down=clamp(-vO.z,0.,1.),top=1.-smoothstep(.05,.22,down+(VOL(o*.11).g-.5)*.2);
  vec3 N=normalize(mat3(modelMatrix)*normalize(vN)-slope(o*.040)*1.6-slope(o*.13)*.6);
  float day=smoothstep(-.10,.25,dot(G,L)),sunny=clamp(dot(N,L),0.,1.)*smoothstep(-.05,.10,dot(G,L)),
    layer=VOL(vec3(down*.35+vAt.y*.31,o.xy*.02)).g,inside=exp(-down*1.3);
  vec3 blue=mix(uIceTone[2]*.35+vec3(.01,.05,.08),mix(vec3(.14,.50,.70),uIceTone[1],.4),inside);
  vec3 alb=mix(mix(blue,vec3(.70,.82,.90),smoothstep(.50,.66,layer)*.55),mix(uIceTone[0],vec3(.86,.91,.96),.5)*(.72+.5*VOL(o*.09).g),top);
  vec3 c=alb*(SUNLIGHT*sunny+ambient(N,L)*1.5)+blue*(1.-top)*SUNLIGHT*day*(.10+.12*inside)+SUNLIGHT*shine(N,V,L,.25)*.7*sunny*(1.-.6*top);
  // below the water line it is wet and dark
  float under=1.-smoothstep(-.10,.35,vAt.x+(VOL(vP*.21/uSize).g-.5)*.5);
  c=mix(c,c*vec3(.22,.42,.50),under*step(uUnder,.5))+uIceTone[3]*(1.-day)*under*.12;
  SOLID(deep(c,vW));
}`;

/* ---------- how they move ---------- */

/** One of them. x, y: units from the middle of its hole, z: how high its top is above the water. ax, ay: how it tilts, spin: how it is turned, in radians */
const createSlab = () => ({
  ...{ x: 0, y: 0, z: 0, ax: 0, ay: 0, spin: 0 },
  ...{ vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, turns: 0 }, // and how fast all of that changes
  ...{ share: 0, left: 1, sways: 0 }, // how large it is still, how large it will be, and where in its swaying it is
});

/** look: see look() in ../ice.js, holes: see there */
export function createFloes({ uniforms, defines, parent, tones }, holes) {
  const at = Array.from({ length: HOLES * PIECES }, () => new THREE.Vector4());
  const turn = Array.from({ length: HOLES * PIECES }, () => new THREE.Vector4());
  const own = {
    ...uniforms,
    uIceTone: { value: [tones.crust, tones.clear, tones.dark, tones.lamp] },
    uFloeAt: { value: at },
    uFloeTurn: { value: turn },
  };
  const material = createMaterial({ uniforms: own, defines, vs: vertex, fs: fragment });
  const mesh = add(new THREE.Mesh(createShape(), material), 0, parent);
  mesh.visible = false;
  const sets = holes.map(() => slabs.map(createSlab));

  /** gravity in the air, and in the water it comes up and lies flat again */
  function float(one, thick, size, dt) {
    const rest = FLOATS * thick + 0.05 * size * sin(one.sways);
    one.sways += dt * 1.1;
    if (one.z > thick * 1.1) one.vz -= FALLS * size ** 0.5 * dt;
    else {
      one.vz = (one.vz + (rest - one.z) * WATER.lifts * dt) * exp(-WATER.holds * dt);
      one.wx = (one.wx - (one.ax - 0.05 * sin(one.sways * 0.7)) * WATER.rights * dt) * exp(-WATER.calms * dt);
      one.wy = (one.wy - (one.ay - 0.05 * cos(one.sways * 0.9)) * WATER.rights * dt) * exp(-WATER.calms * dt);
      one.turns *= exp(-WATER.slows * dt);
    }
    const slow = exp(-WATER.slows * dt);
    one.vx *= slow;
    one.vy *= slow;
    one.x += one.vx * dt;
    one.y += one.vy * dt;
    one.z += one.vz * dt;
    one.ax += one.wx * dt;
    one.ay += one.wy * dt;
    one.spin += one.turns * dt;
  }
  /** nobody gets into the walls, and no slab into another one */
  function part(set, { wide, turn: lies, full }, dt) {
    set.forEach((one, i) => {
      const reach = slabs[i].wide * one.share * full * 0.85;
      const inWall = reach - insideOf(one.x, one.y, wide, lies);
      if (inWall > 0) {
        const far = max(hypot(one.x, one.y), 1e-3);
        const back = min(inWall * min(1, dt * 7), far);
        one.x -= (one.x / far) * back;
        one.y -= (one.y / far) * back;
      }
      for (let j = 0; j < i; j++) {
        const { [j]: other } = set;
        const [x, y] = [one.x - other.x, one.y - other.y];
        const far = max(hypot(x, y), 1e-3);
        const close = (reach + slabs[j].wide * other.share * full * 0.85 - far) * 0.5 * min(1, dt * 5);
        if (close <= 0) continue;
        one.x += (x / far) * close;
        one.y += (y / far) * close;
        other.x -= (x / far) * close;
        other.y -= (y / far) * close;
      }
    });
  }

  return {
    /** the ice of a hole breaks. lift: how fast it is thrown up, in units a second. Below 0 it is pushed down, and its inner edges go first */
    scatter(i, lift) {
      const { full, turn: lies, rim, level } = holes[i];
      const size = full / 18;
      const [c, s] = [cos(lies * TAU), sin(lies * TAU)];
      sets[i].forEach((one, k) => {
        const { x, y } = slabs[k];
        const [outX, outY] = [(x * c + y * s) / max(hypot(x, y), 0.1), (y * c - x * s) / max(hypot(x, y), 0.1)];
        const pace = size ** 0.5 * dice.span(0.6, 1.4);
        const tilts = dice.span(0.7, 2.1) * (lift < 0 ? 1 : -1.2);
        Object.assign(one, {
          ...{ x: (x * c + y * s) * full, y: (y * c - x * s) * full, z: rim - level, ax: 0, ay: 0, spin: -lies * TAU },
          ...{ vx: outX * 3.5 * pace, vy: outY * 3.5 * pace, vz: lift * dice.span(0.25, 0.7) * (1.3 - hypot(x, y)) },
          ...{ wx: outY * tilts, wy: -outX * tilts, turns: dice.span(-0.7, 0.7) },
          ...{ share: 1, left: dice.span(...CRUMBLES.to), sways: dice.span(0, TAU) },
        });
      });
    },
    /** somebody swims there for dt seconds. x, y, z: beside the middle of hole i and above its water, wide: half its length, in units */
    push(i, { x, y, z, wide }, dt) {
      const { full } = holes[i];
      const share = 1 - exp(-MAKES_WAY.soon * dt);
      sets[i].forEach((one, k) => {
        const reach = slabs[k].wide * one.share * full;
        const [dx, dy] = [one.x - x, one.y - y];
        const far = max(hypot(dx, dy), 1e-3);
        const close = 1 - far / (reach + wide * 0.8);
        if (close <= 0 || z > wide || z < -wide * 1.5) return;
        const pace = MAKES_WAY.fast * (full / 18) ** 0.5 * close;
        one.vx += ((dx / far) * pace - one.vx) * share;
        one.vy += ((dy / far) * pace - one.vy) * share;
        one.wx += (dy / far) * close * MAKES_WAY.tilts * dt;
        one.wy -= (dx / far) * close * MAKES_WAY.tilts * dt;
      });
    },
    /** @param {number} dt @param {import('../ice.js').Hole[]} all */
    update(dt, all) {
      const step = min(dt, 0.05);
      mesh.visible = all.some(({ age }) => age < SINKS[1]);
      all.forEach((hole, i) => {
        const { full, age } = hole;
        const isThere = age < SINKS[1];
        const thick = THICK * full;
        if (isThere && age < FREEZES) {
          for (const one of sets[i]) {
            float(one, thick, full / 18, step);
            one.share += (one.left - one.share) * (1 - exp(-CRUMBLES.within * step));
          }
          part(sets[i], hole, step);
        }
        const lost = thick * 1.2 * max(0, (age - SINKS[0]) / (SINKS[1] - SINKS[0]));
        sets[i].forEach((one, k) => {
          at[i * PIECES + k].set(one.x, one.y, one.z - lost, isThere ? one.share : 0);
          turn[i * PIECES + k].set(one.ax, one.ay, one.spin, 0);
        });
      });
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
