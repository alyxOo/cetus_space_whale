// The shape and the look of a boulder, for the rings, for rocks that drift between the worlds, and for the landmarks.
import * as THREE from 'three';
import { acos, clamp, exp, hypot } from '../core/math.js';
import { attribute } from '../render/material.js';
import { noiseAt } from '../render/noise.js';

/** GLSL: rotation by an angle around a unit axis */
export const TURN = `
    mat3 turn(vec3 k,float a){
      float c=cos(a),s=sin(a),o=1.-c;
      return mat3(c+k.x*k.x*o,k.y*k.x*o+k.z*s,k.z*k.x*o-k.y*s,k.x*k.y*o-k.z*s,c+k.y*k.y*o,k.z*k.y*o+k.x*s,
        k.x*k.z*o+k.y*s,k.y*k.z*o-k.x*s,c+k.z*k.z*o);
    }`;

/** Fragment shader for boulders. Needs the varyings vP (on the stone), vN, vW, vC (three random numbers), vR (its rotation) and the define ICE, 0 or 1 */
export const STONE = `uniform mat4 modelMatrix;centroid varying vec3 vP,vN,vW;varying vec3 vC;varying mat3 vR;
#if ICE==1
uniform vec3 uTone;
#endif
vec3 slope(vec3 q){float a=VOL(q).g;return vec3(VOL(q+vec3(.014,0.,0.)).g,VOL(q+vec3(0.,.014,0.)).g,VOL(q+vec3(0.,0.,.014)).g)-a;}
void main(){
  vec3 P=vP,G=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uSunP-vW),O=normalize(P);
  vec3 k=slope(P*.31+vC.x)*2.6+slope(P*1.13+vC.y)*1.5,N=normalize(G-vR*(k-O*dot(k,O)));
  float a=VOL(P*.22+vC.x).r,b=VOL(P*1.4+vC.y).g;
#if ICE==1
  vec3 c=mix(uTone*.45,mix(uTone,vec3(.82,.84,.92),.6),b)*mix(.45,1.,a);
#else
  vec3 c=mix(vec3(.060,.048,.070),vec3(.24,.165,.170),a*.6+b*.5);
#endif
  float nl=clamp(dot(N,L),0.,1.)*smoothstep(-.10,.12,dot(G,L)),ao=.45+.75*b;
  vec3 o=c*(SUNLIGHT*nl+ambient(N,L)*1.5*ao)+SUNLIGHT*shine(N,V,L,ICE==1?.30:.62)*(ICE==1?1.1:.5);
#if ICE==1
  o+=vec3(.9,.35,.40)*pow(clamp(dot(-V,L),0.,1.),5.)*.35*c;
#endif
  SOLID(deep(o,vW));
}`;

/** direction and width in radians of every crater. pitted: one more of them, and each stone has other ones */
const placeCraters = (seed, pitted) =>
  Array.from({ length: pitted ? 5 : 4 }, (_, c) => {
    const x = noiseAt(c * 0.21 + seed, 0.1, 0.3) - 0.5;
    const y = noiseAt(c * 0.33 + seed, 0.5, 0.2) - 0.5;
    const z = noiseAt(0.6, c * 0.27 + seed, 0.4) - 0.5;
    const far = hypot(x, y, z) || 1;
    return { x: x / far, y: y / far, z: z / far, wide: pitted ? 0.24 + ((c * 0.13 + seed * 0.07) % 0.3) : 0.3 + ((c * 0.12) % 0.3) };
  });

/** a lumpy ball with a few craters. detail: how finely it is cut, seed: which lump */
export function createStone(detail, seed, pitted = false) {
  const ball = new THREE.IcosahedronGeometry(1, detail).attributes.position;
  const craters = placeCraters(seed, pitted);
  /** how far the surface is from the middle in direction x y z */
  const reach = (x, y, z) => {
    const lumps = (size, channel) => noiseAt(x * size + seed * 0.31, y * size + seed * 0.17, z * size, channel) - 0.5;
    let r = 1 + lumps(0.16, 0) * 1.5 + lumps(0.42, 0) * 0.75 + lumps(0.7, 1) * 0.3;
    for (const crater of craters) {
      const d = acos(clamp(x * crater.x + y * crater.y + z * crater.z, -1, 1)) / crater.wide;
      r += d < 1 ? -0.13 * (1 - d * d) : 0.045 * exp(-(d - 1) * 6);
    }
    return r;
  };
  // the ball comes as single triangles. Their common corners become one, or every face would have an edge
  const points = [];
  const index = [];
  const known = new Map();
  for (let i = 0; i < ball.count; i++) {
    const [x, y, z] = [ball.getX(i), ball.getY(i), ball.getZ(i)];
    const key = [x, y, z].map((c) => c.toFixed(4)).join();
    if (!known.has(key)) {
      known.set(key, points.length / 3);
      const r = reach(x, y, z);
      points.push(x * r, y * r * 0.82, z * r * 1.12);
    }
    index.push(known.get(key));
  }
  const stone = new THREE.BufferGeometry();
  stone.setAttribute('position', attribute(points, 3));
  stone.setIndex(index);
  stone.computeVertexNormals();
  return stone;
}

/** the same stone many times in one mesh. Whoever uses it adds what is different about each of them */
export function createStones(count, ...shape) {
  const stone = createStone(...shape);
  const stones = new THREE.InstancedBufferGeometry();
  stones.setIndex(stone.index);
  stones.setAttribute('position', stone.attributes.position);
  stones.setAttribute('normal', stone.attributes.normal);
  stones.instanceCount = count;
  return stones;
}
