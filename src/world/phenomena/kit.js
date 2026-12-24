// What the landmarks share: sparks that never get smaller than a pixel, clouds of stars, streams of sparks, beams, and grains near the eye.
import * as THREE from 'three';
import { TAU, v3 } from '../../core/math.js';
import { add, attribute, createMaterial, GLOW, instanced, quad } from '../../render/material.js';

/** half the height of the picture in pixels, measured right before a thing is drawn */
export const pixels = { uPixels: { value: 540 } };
const measure = (renderer) => {
  const target = renderer.getRenderTarget();
  pixels.uPixels.value = (target ? target.height : renderer.domElement.height) / 2;
};
export const measured = (object) => ((object.onBeforeRender = measure), object);

/** sprite(p, r, q): puts corner q of a square of radius r at world position p and returns its brightness. Tiny ones stay a pixel wide and get darker instead */
export const SPRITE = `uniform float uPixels;
float sprite(vec3 p,float r,vec2 q){vec4 m=viewMatrix*vec4(p,1.);float d=max(.1,-m.z),k=max(r,1.3*d/(projectionMatrix[1][1]*uPixels));m.xy+=q*k;gl_Position=projectionMatrix*m;return min(1.,r*r/(k*k))*step(.5,-m.z);}
`;
/** the light of a round soft spark, q from -1 to 1 */
export const SPARK = 'float spark(vec2 q){float r=dot(q,q);return (exp(-r*4.5)+1.4*exp(-r*34.))*(1.-smoothstep(.7,1.,r));}\n';

export const createGroup = (position = v3()) => {
  const group = new THREE.Group();
  group.position.copy(position);
  return add(group);
};
export function disposeGroup(group) {
  group.traverse((object) => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  group.removeFromParent();
}

/** A cloud of stars as points. places: x y z each, looks: r g b and radius in units each */
export function createStars(places, looks, { parent, order = 5, gain = { value: 1 }, near = 60 } = {}) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(places, 3));
  geometry.setAttribute('aLook', attribute(looks, 4));
  const material = createMaterial({
    ...GLOW,
    uniforms: { ...pixels, uGain: gain, uNear: { value: near } },
    vs: `attribute vec4 aLook;uniform float uPixels,uGain,uNear;varying vec3 vC;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float d=max(.1,-m.z),s=aLook.w*projectionMatrix[1][1]*uPixels/d;
      gl_Position=projectionMatrix*m;gl_PointSize=clamp(s*2.,2.,90.)*step(.5,-m.z);vC=aLook.rgb*uGain*min(1.,s*s)*smoothstep(uNear*.15,uNear,d);}`,
    fs: `varying vec3 vC;${SPARK}void main(){gl_FragColor=vec4(vC*spark(gl_PointCoord*2.-1.),1.);}`,
  });
  return add(measured(new THREE.Points(geometry, material)), order, parent);
}

/**
 * A stream of sparks and soft puffs along a path.
 * path: GLSL `vec3 path(float t, float angle, float share)`, a place in the world, share 0 in the middle, 1 at the rim.
 * colour: GLSL `vec4 tone(float t, float share)`, colour and strength. big: how large the puffs are, small: how large the sparks
 */
export function createStream(
  count,
  random,
  { path, colour, uniforms = {}, speed = 0.05, small = 3, big = 150, share = 0.12, order = 6, parent },
) {
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) seeds.set([random(), random() * TAU, Math.sqrt(random()), random()], i * 4);
  const geometry = quad();
  geometry.setAttribute('aSeed', instanced(seeds, 4));
  geometry.instanceCount = count;
  const material = createMaterial({
    ...GLOW,
    uniforms: { ...pixels, ...uniforms },
    vs: `attribute vec4 aSeed;varying vec2 vQ;varying vec4 vC;varying float vPuff;${SPRITE}${path}${colour}
      void main(){float t=fract(aSeed.x+uT*${speed.toFixed(5)}),puff=step(aSeed.w,${share.toFixed(3)});vec3 p=path(t,aSeed.y,aSeed.z);vQ=position.xy;vPuff=puff;
        float r=puff>.5?${big.toFixed(1)}*(.5+.9*fract(aSeed.w*97.))*(.35+.9*t):${small.toFixed(2)}*(.35+1.3*pow(fract(aSeed.w*61.),3.));vC=tone(t,aSeed.z);
        float d=distance(p,cameraPosition);vC.a*=sprite(p,r,vQ)*(puff>.5?.085*smoothstep(r*.3,r*1.6,d):smoothstep(3.,24.,d));}`,
    fs: `varying vec2 vQ;varying vec4 vC;varying float vPuff;${SPARK}void main(){float r=dot(vQ,vQ);if(r>1.)discard;gl_FragColor=vec4(vC.rgb*(vPuff>.5?exp(-r*3.)*(1.-r)*(.35+1.3*VOL(vec3(vQ*.2,vC.a*9.+uT*.01)).g):spark(vQ)),vC.a);}`,
  });
  return add(measured(new THREE.Mesh(geometry, material)), order, parent);
}

/**
 * Grains around the eye, for when you are inside something. They fill a box that moves with the eye, wrapped, so they stand still in space.
 * The group they belong to lists them in userData.onlyNear: nobody has to draw them from far away.
 * inside: GLSL `float inside(vec3 p)`, 0..1, how dense the thing is at p. drift: velocity of the grains in units a second
 */
export function createGrains(
  count,
  random,
  { box, inside, colour = 'vec3 grain(float h){return vec3(1.);}', uniforms = {}, size = 0.5, drift, order = 6, parent },
) {
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) seeds.set([random(), random(), random(), random()], i * 4);
  const geometry = quad();
  geometry.setAttribute('aSeed', instanced(seeds, 4));
  geometry.instanceCount = count;
  const material = createMaterial({
    ...GLOW,
    uniforms: { ...pixels, ...uniforms, uDrift: drift ?? { value: v3() }, uBox: { value: box } },
    vs: `attribute vec4 aSeed;uniform vec3 uDrift;uniform float uBox;varying vec2 vQ;varying vec4 vC;${SPRITE}${inside}${colour}
      void main(){vec3 p=mod(aSeed.xyz*uBox+mod(uDrift*uT,uBox)-cameraPosition+uBox*.5,uBox)-uBox*.5;float d=length(p);p+=cameraPosition;vQ=position.xy;float k=inside(p);
        vC=vec4(grain(fract(aSeed.w*57.)),k*(1.-smoothstep(.34*uBox,.5*uBox,d))*smoothstep(3.,20.,d));vC.a*=sprite(p,${size.toFixed(2)}*(.4+1.6*pow(aSeed.w,4.))*step(.003,k),vQ);}`,
    fs: `varying vec2 vQ;varying vec4 vC;${SPARK}void main(){gl_FragColor=vec4(vC.rgb*spark(vQ),vC.a);}`,
  });
  const grains = add(measured(new THREE.Mesh(geometry, material)), order, parent);
  if (parent) (parent.userData.onlyNear ??= []).push(grains);
  return grains;
}

/** A beam that starts at uFrom and points along uAxis, always seen from its broad side. shade: GLSL `vec4 shade(float x, float t)`, x from -1 to 1 across, t along */
export function createBeam({ from, axis, length, wide, shade, uniforms = {}, order = 6, parent }) {
  const steps = 40;
  const corners = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    corners.push(-1, i / steps, 0, 1, i / steps, 0);
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(corners, 3));
  geometry.setIndex(index);
  const material = createMaterial({
    ...GLOW,
    side: THREE.DoubleSide,
    uniforms: {
      ...uniforms,
      uFrom: { value: from },
      uAxis: { value: axis },
      uLong: { value: length },
      uWide: { value: new THREE.Vector2(...wide) },
    },
    vs: `uniform vec3 uFrom,uAxis;uniform float uLong;uniform vec2 uWide;varying vec3 vK;void main(){float t=position.y*position.y;vec3 p=uFrom+uAxis*uLong*t,e=p-cameraPosition,s=cross(uAxis,e);float l=length(s);
      vK=vec3(position.x,t,l/max(length(e),1.));p+=s/max(l,1e-3)*position.x*mix(uWide.x,uWide.y,t);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    // seen along its axis a flat beam would show its edge, so it fades there and the maker adds a flash instead
    fs: `varying vec3 vK;${shade}void main(){vec4 c=shade(vK.x,vK.y);c.a*=smoothstep(.02,.22,vK.z);gl_FragColor=c;}`,
  });
  return add(new THREE.Mesh(geometry, material), order, parent);
}

/** A soft light around a point. fall: GLSL expression for the colour, with r (0 in the middle, 1 at the rim), q (-1..1), a (angle) and uAt. uniforms: extra numbers for it */
export function createGlow({ at, radius, fall, uniforms = {}, order = 6, parent }) {
  const declared = Object.keys(uniforms)
    .map((name) => `uniform float ${name};`)
    .join('');
  const material = createMaterial({
    ...GLOW,
    uniforms: { ...pixels, ...uniforms, uAt: { value: at }, uRadius: { value: radius } },
    vs: `uniform vec3 uAt;uniform float uRadius;varying vec2 vQ;varying float vA;${SPRITE}void main(){vQ=position.xy;vA=sprite(uAt,uRadius,vQ);}`,
    fs: `${declared}uniform vec3 uAt;varying vec2 vQ;varying float vA;${SPARK}void main(){vec2 q=vQ;float r=length(q);if(r>1.)discard;float a=atan(q.y,q.x);vec3 c=${fall};gl_FragColor=vec4(c*(1.-smoothstep(.8,1.,r)),vA);}`,
  });
  return add(measured(new THREE.Mesh(quadGeometry(), material)), order, parent);
}
const quadGeometry = () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
};
export { quadGeometry };

/** a unit vector from two random numbers, the same direction for the same seed */
export const anyDirection = (random) => random.ball(v3()).normalize();
