// Rocks and ice: one lumpy stone with craters, and the shader that gives it a rough skin.
import * as THREE from 'three';
import { acos, clamp, exp, hypot } from '../../core/math.js';
import { attribute } from '../../render/material.js';
import { noiseAt } from '../../render/noise.js';

/** detail: how often the faces of the icosahedron are divided. seed: another number, another stone */
export function createStone(detail, seed) {
  const source = new THREE.IcosahedronGeometry(1, detail).attributes.position;
  const corners = [];
  const index = [];
  const known = new Map();
  const centres = Array.from({ length: 5 }, (_, c) => {
    const at = [
      noiseAt(c * 0.21 + seed, 0.1, 0.3) - 0.5,
      noiseAt(c * 0.33 + seed, 0.5, 0.2) - 0.5,
      noiseAt(0.6, c * 0.27 + seed, 0.4) - 0.5,
    ];
    const l = hypot(...at) || 1;
    return { at: at.map((v) => v / l), size: 0.24 + ((c * 0.13 + seed * 0.07) % 0.3) };
  });
  for (let i = 0; i < source.count; i++) {
    const [x, y, z] = [source.getX(i), source.getY(i), source.getZ(i)];
    const key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    if (!known.has(key)) {
      known.set(key, corners.length / 3);
      const n = (f, channel) => noiseAt(x * f + seed * 0.31, y * f + seed * 0.17, z * f, channel) - 0.5;
      let r = 1 + n(0.16, 0) * 1.5 + n(0.42, 0) * 0.75 + n(0.7, 1) * 0.3;
      for (const { at, size } of centres) {
        const d = acos(clamp(x * at[0] + y * at[1] + z * at[2], -1, 1)) / size;
        r += d < 1 ? -0.13 * (1 - d * d) : 0.045 * exp(-(d - 1) * 6);
      }
      corners.push(x * r, y * r * 0.82, z * r * 1.12);
    }
    index.push(known.get(key));
  }
  const stone = new THREE.BufferGeometry();
  stone.setAttribute('position', attribute(corners, 3));
  stone.setIndex(index);
  stone.computeVertexNormals();
  return stone;
}

/** turn(axis, angle): a rotation, for stones that tumble in their vertex shader */
export const TURN =
  'mat3 turn(vec3 k,float a){float c=cos(a),s=sin(a),o=1.-c;return mat3(c+k.x*k.x*o,k.y*k.x*o+k.z*s,k.z*k.x*o-k.y*s,k.x*k.y*o-k.z*s,c+k.y*k.y*o,k.z*k.y*o+k.x*s,k.x*k.z*o+k.y*s,k.y*k.z*o-k.x*s,c+k.z*k.z*o);}\n';

/** Fragment shader. Needs varyings vP (place on the stone), vN, vW (world), vC (three random numbers) and vR (its rotation). ICE: 0 rock, 1 ice */
export const STONE = `centroid varying vec3 vP,vN,vW;varying vec3 vC;varying mat3 vR;
vec3 slope(vec3 q){float a=VOL(q).g;return vec3(VOL(q+vec3(.014,0.,0.)).g,VOL(q+vec3(0.,.014,0.)).g,VOL(q+vec3(0.,0.,.014)).g)-a;}
void main(){vec3 P=vP,G=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uSunP-vW);vec3 k=slope(P*.31+vC.x)*2.6+slope(P*1.13+vC.y)*1.5;vec3 N=normalize(G-vR*(k-normalize(P)*dot(k,normalize(P))));
  float a=VOL(P*.22+vC.x).r,b=VOL(P*1.4+vC.y).g;vec3 c=ICE>0?mix(vec3(.34,.40,.56),vec3(.80,.82,.92),b)*mix(.45,1.,a):mix(vec3(.060,.048,.070),vec3(.24,.165,.170),a*.6+b*.5);
  float nl=clamp(dot(N,L),0.,1.)*smoothstep(-.10,.12,dot(G,L)),ao=.45+.75*b;vec3 o=c*(SUNLIGHT*nl+ambient(N,L)*1.5*ao)+SUNLIGHT*shine(N,V,L,ICE>0?.30:.62)*(ICE>0?1.1:.5);
  if(ICE>0)o+=vec3(.9,.35,.40)*pow(clamp(dot(-V,L),0.,1.),5.)*.35*c;SOLID(deep(o,vW));}`;
