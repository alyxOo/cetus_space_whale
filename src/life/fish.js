// The body of a small fish: its shape and the light on its scales. For the schools in shoals.js and for the company of sharks in escorts.js.
import * as THREE from 'three';
import { cos, lerp, PI, pow, sin, smoothstep, TAU } from '../core/math.js';
import { attribute } from '../render/material.js';

const BODY = 0.86; // this share of its length is body, the rest is tail fin
/** parts, as the shaders know them */
const SKIN = 0;
const FIN = 1;
const EYE = 2;

/** half height or width of a spindle: thickest at `at`, `thin` before the tail */
export const spindle =
  (size, at, thin, blunt = 0.6) =>
  (u) =>
    u < at ? size * pow(sin((u / at) * (PI / 2)), blunt) : size * lerp(thin, 1, pow(cos(((u - at) / (1 - at)) * (PI / 2)), 1.25));

/**
 * A slim fish of length 1 that looks along +z. The attribute aE says how far from nose (0) to tail (1) a corner lies, and to which part it belongs
 * @param {object} form
 * @param {(u: number) => number} form.high half its height from nose (0) to tail (1), see spindle()
 * @param {(u: number) => number} form.wide half its width
 * @param {number} [form.rings] how fine the body is, along
 * @param {number} [form.sides] and around
 * @param {number} [form.tail] how high the tail fin reaches
 * @param {number} [form.fork] how deeply it is forked
 * @param {number[][]} [form.fins] each [where on the body, how far out, how long, how far swept back, 1 above, -1 below or 0 for a pair at the sides]
 * @param {number} [form.eye] how large it is, 0 for none
 * @param {number} [form.eyeAt] where it sits
 * @param {number} [form.flatHead] how flat the top of the head is
 */
export function fishGeometry({
  high,
  wide,
  rings = 9,
  sides = 8,
  tail = 0.16,
  fork = 0.55,
  fins = [],
  eye = 0.022,
  eyeAt = 0.1,
  flatHead = 0,
}) {
  const shape = createBuilder();
  const top = (u) => 1 - flatHead * (1 - smoothstep(0.05, 0.3, u));
  addBody(shape, { high, wide, top }, rings, sides);
  addTail(shape, high(1) * 0.8, tail, fork);
  for (const fin of fins) addFin(shape, high, wide, fin);
  if (eye) addEyes(shape, { x: wide(eyeAt), y: high(eyeAt) * 0.25, u: eyeAt }, eye);
  return shape.finish();
}

/** collects corners and triangles */
function createBuilder() {
  const positions = [];
  const parts = [];
  const index = [];
  /** returns the number of the new corner */
  const corner = (x, y, z, u, part) => {
    positions.push(x, y, z);
    parts.push(u, part);
    return parts.length / 2 - 1;
  };
  return {
    index,
    corner,
    /** a flat piece of fin with four corners */
    sheet(...corners) {
      const k = corners.map(([x, y, z]) => corner(x, y, z, 0.5 - z, FIN));
      index.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    },
    finish() {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', attribute(positions, 3));
      g.setAttribute('aE', attribute(parts, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    },
  };
}
/** top: how much of its height is left above the middle */
function addBody({ corner, index }, { high, wide, top }, rings, sides) {
  for (let i = 0; i <= rings; i++) {
    const u = pow(i / rings, 1.15);
    const h = high(u);
    const w = wide(u);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU;
      const y = sin(a) * h;
      corner(cos(a) * w, y > 0 ? y * top(u) : y, 0.5 - u * BODY, u * BODY, SKIN);
      if (i < rings && j < sides) {
        const k = i * (sides + 1) + j;
        index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1);
      }
    }
  }
}
/** two lobes of a forked tail. stem: half the height of the body where they grow */
function addTail({ sheet }, stem, tail, fork) {
  const root = 0.5 - BODY + 0.02;
  for (const s of [1, -1]) sheet([0, 0, root], [0, s * stem, root], [0, s * tail, -0.5], [0, s * tail * 0.12, -0.5 + (0.5 + root) * fork]);
}
/** @param {number[]} fin see fishGeometry() */
function addFin(shape, high, wide, fin) {
  const { sheet } = shape;
  const [at, out, long, sweep, side] = fin;
  const z = 0.5 - at * BODY;
  if (side) {
    const y = side * high(at) * 0.9;
    sheet(
      [0, y, z],
      [0, y + side * out, z - sweep],
      [0, y + side * out * 0.35, z - long - sweep * 0.7],
      [0, side * high(at + long) * 0.9, z - long],
    );
    return;
  }
  for (const s of [1, -1]) {
    const x = s * wide(at) * 0.85;
    const y = -high(at) * 0.3;
    sheet(
      [x, y, z],
      [x + s * out, y - out * 0.35, z - sweep],
      [x + s * out * 0.6, y - out * 0.4, z - long - sweep * 0.6],
      [x, y - 0.01, z - long],
    );
  }
}
/** two small caps. x, y: the skin beside them, u: how far from the nose */
function addEyes({ corner, index }, { x, y, u }, size) {
  const z = 0.5 - u * BODY;
  for (const s of [1, -1]) {
    const middle = corner(s * (x * 0.9 + size * 0.7), y, z, u, EYE);
    for (let j = 0; j <= 6; j++) {
      const a = (j / 6) * TAU;
      const k = corner(s * x * 0.86, y + sin(a) * size, z + cos(a) * size, u, EYE);
      if (j < 6) index.push(middle, k, k + 1);
    }
  }
}

/** light on scales: a dark back, a mirror on the flank */
const SCALES = `
vec3 scales(vec3 c,vec3 n,vec3 w,float mirror,float rough){vec3 V=normalize(cameraPosition-w),L=normalize(uSunP-w);if(dot(n,V)<0.)n=-n;vec3 R=reflect(-V,n);
  float nl=max(dot(n,L),0.),nv=clamp(dot(n,V),0.,1.);vec3 sky=glow(R,L)*3.+ambient(R,L)*1.1;
  return c*(uSunlight*(nl*.8+.08)+ambient(n,L)*2.2)
    +mirror*(sky*(.35+.65*c)+uSunlight*pow(max(dot(R,L),0.),14.)*.55*(.4+c))+uSunlight*shine(n,V,L,rough)*.5
    +vec3(.08,.35,.50)*pow(1.-nv,3.)*.35;
}
`;
/**
 * The fragment shader of a fish. Its vertex shader hands over vW (place), vN (normal), vE (aE.x, height, aE.y) and vK.
 * colour: code that knows u (0 nose .. 1 tail), h (-1 belly .. 1 back) and k (its seed), and sets c (colour), m (how much of a mirror it is) and g
 * (light of its own). mirror: what m is without that. light: code that makes a picture of all this. varyings: more that the light needs
 */
export const fishPaint = ({ high, colour, mirror, light, varyings = '' }) =>
  `
    ${SCALES}
    varying vec3 vW,vN,vE;varying float vK${varyings};
    void main(){
      vec3 n=normalize(vN),c,g=vec3(0.);
      float u=vE.x,h=clamp(vE.y/${high(0.4).toFixed(3)},-1.,1.),k=vK,m=${mirror};
    if(vE.z>1.5){SOLID(deep(vec3(.01)+uSunlight*shine(n,normalize(cameraPosition-vW),normalize(uSunP-vW),.2)*.6,vW));return;}
    ${colour}
    ${light}}`;
