// Rings: a disc of dust from afar, thousands of tumbling boulders when you swim into it, and the shadow that it throws on its planet.
import * as THREE from 'three';
import { abs, atan2, clamp, cos, curve, hypot, lerp, linear, PI, pow, round, sin, TAU, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { add, createMaterial, instanced, VEIL } from '../render/material.js';
import { noiseAt } from '../render/noise.js';
import { byTier, device } from '../render/stage.js';
import { createStones, STONE, TURN } from './stone.js';

/**
 * @typedef {object} Ring a ring in data/voyages.js. It lies above the equator, so it stands like its planet
 * @property {string} [profile] one of PROFILES. All others are invented, by their seed
 * @property {number} [seed]
 * @property {number} inner its edges, in radii of the planet
 * @property {number} outer
 * @property {string[]} [ink] three colours
 */

/* ---------- how dense it is ---------- */

/** thin threads in faint dust. Each stands at a share of the way from the inner to the outer edge, so dense and so wide to both sides */
const threads = (list, dust) => ({
  at: [0, ...list.flatMap(([k, , wide]) => [k - wide, k, k + wide]), 1],
  density: [0, ...list.flatMap(([, dense]) => [dust, dense, dust]), 0],
});
/** at: places from the inner to the outer edge, density: how much dust there is. grain: how much finer ringlets disturb that */
const PROFILES = {
  // C ring, B ring, Cassini division, A ring with the Encke gap, where they really are: https://pds-rings.seti.org/saturn/saturn_rings_table.html
  saturn: {
    at: [0, 0.02, 0.1, 0.272, 0.28, 0.36, 0.5, 0.685, 0.695, 0.7, 0.755, 0.765, 0.85, 0.94, 0.948, 0.956, 0.985, 1],
    density: [0, 0.1, 0.18, 0.24, 0.7, 0.93, 0.97, 0.95, 0.25, 0.06, 0.12, 0.66, 0.72, 0.6, 0.03, 0.58, 0.5, 0],
    grain: 1.35,
  },
  // the ten narrow ones: 6, 5 and 4, alpha, beta, eta, gamma, delta, lambda, and epsilon as the brightest, from
  // https://pds-rings.seti.org/uranus/uranus_rings_table.html
  uranus: {
    ...threads(
      [
        ...[[0.088, 0.35, 0.005], [0.125, 0.45, 0.005], [0.156, 0.35, 0.005], [0.356, 0.45, 0.005], [0.444, 0.4, 0.005]], // prettier-ignore
        ...[[0.585, 0.4, 0.005], [0.627, 0.4, 0.005], [0.69, 0.5, 0.005], [0.85, 0.15, 0.005], [0.955, 0.95, 0.015]], // prettier-ignore
      ],
      0.008,
    ),
    grain: 0.3,
  },
};
/** straight from one place to the next. A smooth curve swings far beyond its points at a sharp edge, and that wiped out most of the C ring */
const straight = (at, density) => (k) => {
  let i = 0;
  while (i < at.length - 2 && k > at[i + 1]) i++;
  return lerp(density[i], density[i + 1], clamp((k - at[i]) / (at[i + 1] - at[i])));
};
/** a few broad bands with gaps between some of them */
function inventProfile(random) {
  const at = [0];
  const density = [0];
  let edge = 0;
  while (edge < 0.9) {
    const width = random.span(0.06, 0.24);
    const dust = random.span(0.35, 0.95);
    at.push(edge + 0.02, edge + width - 0.012, edge + width);
    density.push(dust, dust * random.span(0.6, 1.1), random() < 0.45 ? 0.03 : dust * 0.4);
    edge += width + 0.004;
  }
  at.push(edge + 0.02, edge + 0.04);
  density.push(0.4, 0);
  return { at: at.map((x) => x / (edge + 0.04)), density, grain: 1.35 };
}

/**
 * a strip of pixels from the inner to the outer edge. Red: how dense the ring is, green: which of its tones it has
 * @param {Ring} ring
 */
function paintProfile({ profile, seed = 5 }) {
  const random = createRandom(seed);
  const real = PROFILES[profile];
  const { at, density, grain } = real ?? inventProfile(random);
  const dust = real ? straight(at, density) : curve(at, density);
  const width = byTier(1024, 2048, 2048);
  const pixels = new Uint8Array(width * 4);
  const shift = random() * 9;
  for (let i = 0; i < width; i++) {
    const k = i / (width - 1);
    let ringlets = 0;
    for (let octave = 0, a = 1, f = 9; octave < 6; octave++, a *= 0.72, f *= 2.3)
      ringlets += a * (noiseAt((k * f) / 8 + shift, 0.13 + octave * 0.17, 0.5, 1) - 0.5);
    const red = clamp(dust(k) * (1 + ringlets * grain));
    pixels.set([red * 255, clamp(0.55 + ringlets * 0.55 + 0.2 * sin(k * 17 + shift)) * 255, 0, 255], i * 4);
  }
  const texture = new THREE.DataTexture(pixels, width, 1, THREE.RGBAFormat);
  return Object.assign(texture, {
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    anisotropy: device.anisotropy,
    needsUpdate: true,
  });
}

/** what the shaders of a planet and of its ring have to know about it. axis: toward the north pole */
export const ringUniforms = (ring, axis) => ({
  uRing: { value: paintProfile(ring) },
  uRingSize: { value: new THREE.Vector2(ring.inner, ring.outer) },
  uRingAxis: { value: axis },
});

/** Shader code: ringShade(w, L), how much light comes through the ring to the place w */
export const RING_SHADOW = `
uniform sampler2D uRing;uniform vec2 uRingSize;uniform vec3 uRingAxis;
float ringShade(vec3 w,vec3 L){
  float t=dot(uCtr-w,uRingAxis)/dot(L,uRingAxis),r=(length(w+L*t-uCtr)/uR-uRingSize.x)/(uRingSize.y-uRingSize.x);
  return t>0.&&r>0.&&r<1.?1.-.80*texture2D(uRing,vec2(r,.5)).r:1.;
}`;

/* ---------- the ring itself ---------- */

const DUST = {
  vs: 'varying vec3 vW,vL;void main(){vL=position;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fs: `uniform float uWake,uR,uHum;uniform vec3 uCtr,uTones[3];uniform sampler2D uRing;uniform vec2 uRingSize;varying vec3 vW,vL;
void main(){
  float r=length(vL.xz),k=(r-uRingSize.x)/(uRingSize.y-uRingSize.x);vec4 t=texture2D(uRing,vec2(k,.5));
  vec3 L=normalize(uSunP-uCtr),V=normalize(vW-cameraPosition);
  float far=length(vW-cameraPosition),near=1.-smoothstep(120.,900.,far),a=atan(vL.z,vL.x);
  // close by the disc breaks up into grains and streaks
  float grain=mix(1.,.30+1.4*VOL(vec3(k*uR*.03,a*uR*.012,.3)).g,near*.9)*mix(1.,.55+.9*VOL(vec3(k*uR*.006,a*3.,.7)).r,.35);
  vec3 c=mix(uTones[0],uTones[1],t.g);c=mix(c,uTones[2],smoothstep(.62,.95,k)*.6);
  vec3 o=vW-uCtr;float s=dot(o,L),b=length(o-L*s)/uR,dark=step(s,0.)*(1.-smoothstep(.985,1.03,b));
  float phase=.34+1.5*pow(clamp(dot(V,L),0.,1.),6.);
  vec3 lit=c*SUNLIGHT*phase*(1.-.985*dark)+c*vec3(.03,.05,.09),z=vec3(.13,.16,.26)*(.4+t.g)*(1.-.8*dark);
  float on=smoothstep(k*.5+.40,k*.5+.50,uWake);
  gl_FragColor=vec4(deep(mix(z,lit,on),vW),clamp(t.r*grain,0.,.97)*mix(.55,1.,on)*(1.-near*.45)*smoothstep(3.,40.,far));
}`,
};
/** uniforms: those of the planet and uTones, the three colours */
function createDisc({ inner, outer }, uniforms) {
  const flat = new THREE.RingGeometry(inner, outer, 320, 1).rotateX(-PI / 2);
  return new THREE.Mesh(flat, createMaterial({ ...VEIL, uniforms, side: THREE.DoubleSide, ...DUST }));
}

const ORBIT = 1.6; // units a second, how fast the boulders circle
const BOULDERS = `${TURN}uniform vec4 uPatch;uniform float uR,uOrbit;uniform vec2 uRingSize;uniform sampler2D uRing;
attribute vec4 aA,aS;centroid varying vec3 vP,vN,vW;varying vec3 vC;varying mat3 vR;
void main(){
  // uPatch: radius and angle of the camera in the ring, width of the belt in units, angle of the belt
  float wide=uPatch.z,r=uPatch.x+(mod(aA.x-uPatch.x/(2.*wide),1.)-.5)*2.*wide;
  // how far each has come follows from its own radius, not from that of the camera, or all of them would slide aside when you swim outward
  float a=uPatch.y+(mod(aA.y+uT*uOrbit/r/uPatch.w-uPatch.y/uPatch.w,1.)-.5)*uPatch.w;
  float k=(r/uR-uRingSize.x)/(uRingSize.y-uRingSize.x),there=k>0.&&k<1.?step(.12+.75*fract(aS.x*7.31),textureLod(uRing,vec2(k,.5),0.).r*1.15):0.;
  vec4 at=vec4(cos(a)*r,aA.z,sin(a)*r,1.),seen=modelViewMatrix*at;
  float show=there*(1.-smoothstep(wide*.72,wide*.98,length(seen.xyz)));
  vR=turn(normalize(aS.xyz+.01),uT*aS.w+aS.x*9.);vP=position*2.2;vN=vR*normal;vC=aS.xyz;vec3 p=vR*position*aA.w*show;
  vW=p+(modelMatrix*at).xyz;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p+seen.xyz,1.);
}`;
/** Boulders on their own orbits. Only those near you are drawn, so one belt of them wanders with you around the ring. patch: which part of it, see the shader */
function createBoulders(seed, uniforms, patch) {
  const count = byTier(1400, 3200, 5200);
  const random = createRandom(seed + 40);
  const orbits = new Float32Array(count * 4);
  const looks = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    orbits.set([random(), random(), (random() + random() - 1) * 9, 0.5 + pow(random(), 6) * 11], i * 4);
    looks.set([random.span(-1, 1), random.span(-1, 1), random.span(-1, 1), random.span(0.05, 0.4)], i * 4);
  }
  const stones = createStones(count, 2, 7);
  stones.setAttribute('aA', instanced(orbits, 4));
  stones.setAttribute('aS', instanced(looks, 4));
  const [dark, bright] = uniforms.uTones.value;
  const tone = bright.clone().lerp(dark, 0.35);
  const material = createMaterial({
    uniforms: { ...uniforms, uPatch: { value: patch }, uTone: { value: tone } },
    defines: { ICE: 1 },
    vs: BOULDERS,
    fs: STONE,
  });
  return new THREE.Mesh(stones, material);
}

/**
 * radius, position, stand, sense: those of the planet, see bodies/spin.js. A ring circles the way its planet turns. uniforms: all those of the planet, with
 * ringUniforms() among them
 * @param {Ring} ring
 */
export function createRings(ring, { radius, position, stand, sense, uniforms, parent }) {
  const inner = ring.inner * radius;
  const outer = ring.outer * radius;
  const own = {
    ...uniforms,
    uTones: { value: (ring.ink ?? ['#cf7c93', '#ffd9b4', '#bbaae6']).map(linear) },
    uOrbit: { value: -ORBIT * sense }, // from x to z is the way of those that turn backwards
  };
  const patch = new THREE.Vector4();
  const disc = add(createDisc(ring, own), 4, parent);
  disc.scale.setScalar(radius);
  const boulders = add(createBoulders(ring.seed ?? 5, own, patch), 0, parent);
  boulders.visible = false;
  for (const part of [disc, boulders]) {
    part.position.copy(position);
    part.quaternion.copy(stand);
  }

  const wide = byTier(420, 560, 700); // how far around you boulders are drawn
  // the belt covers a whole fraction of the circle, so its pattern closes where the angle jumps from pi to minus pi
  const share = TAU / round((TAU * (inner + outer)) / 4 / wide);
  const back = stand.clone().invert();
  const at = v3();
  return {
    inner,
    outer,
    update(eye) {
      at.copy(eye).sub(position).applyQuaternion(back);
      const r = hypot(at.x, at.z);
      boulders.visible = abs(at.y) < wide && r > inner - wide && r < outer + wide;
      patch.set(r, atan2(at.z, at.x), wide, share);
    },
    dispose() {
      uniforms.uRing.value.dispose();
      for (const part of [disc, boulders]) {
        part.geometry.dispose();
        part.material.dispose();
        parent.remove(part);
      }
    },
  };
}

/** a place in the ring of a world. angle: 0..1 once around, k: 0 at the inner edge, 1 at the outer one */
export function ringPoint({ position, ring }, angle, k, out = v3()) {
  const r = lerp(ring.inner, ring.outer, k);
  const a = v3(1, 0, 0);
  if (abs(ring.axis.x) > 0.9) a.set(0, 0, 1);
  a.addScaledVector(ring.axis, -a.dot(ring.axis)).normalize();
  const b = v3().crossVectors(ring.axis, a);
  return out
    .copy(position)
    .addScaledVector(a, cos(angle * TAU) * r)
    .addScaledVector(b, sin(angle * TAU) * r);
}
