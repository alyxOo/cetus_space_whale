// The sun of a voyage: the light that it throws on everything, and the sliced outrun sun far behind it all. What happens to those who swim there stands in
// phenomena/great-sun.js, all other stars that one can swim to in star.js.
import * as THREE from 'three';
import { clamp, cos, damp, floor, lerp, linear, max, PI, pow, sin, smoothstep, sqrt, TAU, UP, v3 } from '../core/math.js';
import { add, attribute, createMaterial, GLOW, VEIL } from '../render/material.js';
import { shared } from '../render/stage.js';

/** light and sky colours of a voyage, for all shaders */
export function setLight({ position, light, tint, haze }) {
  shared.uSunP.value.copy(position);
  shared.uSunlight.value.copy(light);
  shared.uTint.value.copy(tint);
  shared.uHaze.value = haze;
}

/** the slices: they begin so high above the middle, and there are so many of them in one radius. The gaps grow from `least` to `most` of a slice toward the foot */
const SLICES = { from: 0.4, each: 6.3, down: 1.35, least: 0.05, most: 0.57 };
const num = (n) => n.toFixed(4);
/** how high above the foot of its slice a place is, 0..1, and how much of that slice is gap */
const SLICE = `
  uniform float uRoll,uVoice;
  float gapAt(float y,out float k){
    float t=clamp((${num(SLICES.from)}-y)/${num(SLICES.down)},0.,1.),n=(${num(SLICES.from)}-y)*${num(SLICES.each)}+uRoll;
    k=fract(n);
    // when somebody sings to it the slices dance, each to a beat of its own
    float dance=uVoice*(1.-.7*uStill)*(.5+.5*sin(uT*(5.+mod(floor(n)*2.7,4.))+floor(n)*2.4));
    return mix(${num(SLICES.least)},${num(SLICES.most)},t)*smoothstep(0.,.07,t)*(1.-.62*dance);
  }`;
/** the same for the processor: which slice is there, and whether it is light or a gap. y: the height above the middle in radii */
export function sliceAt(y, roll) {
  const t = clamp((SLICES.from - y) / SLICES.down);
  const n = (SLICES.from - y) * SLICES.each + roll;
  const gap = lerp(SLICES.least, SLICES.most, t) * smoothstep(0, 0.07, t);
  return { number: y > SLICES.from ? 0 : max(0, floor(n - roll) + 1), isGap: y < SLICES.from && n - floor(n) < gap };
}

const discVertex = `
    varying vec3 vP,vW;
    void main(){
      vP=mat3(modelMatrix)*normalize(position);
      vec4 w=modelMatrix*vec4(position,1.);
      vW=w.xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
/** front: the side that you see from outside, or the glowing inside of the walls */
const discFragment = (front) => `
  varying vec3 vP,vW;
  uniform vec3 uTones[3];
  uniform vec4 uRing;
  uniform float uInside;
  ${SLICE}
  void main(){
    vec3 P=normalize(vP),E=cameraPosition-vW;float far=length(E);vec3 V=E/far;
    float y=P.y,nv=abs(dot(P,V)),k,gap=gapAt(y,k),e=min(.2,fwidth(y)*${num(SLICES.each)}*.75),
      bar=y>${num(SLICES.from)}?1.:smoothstep(gap-e,gap+e,k)*(1.-smoothstep(1.-e*2.,1.,k));
    vec3 q=P*1.6;
    float a=VOL(q+vec3(0.,uT*.0016,uT*.001)).r,b=VOL(q*3.1+a*.35-vec3(uT*.0022,0.,0.)).g,c=VOL(q*9.7+b*.2).g,
      cell=a*.45+b*.35+c*.20;
    // close by it is made of smaller and smaller cells
    float near=1.-smoothstep(9000.,60000.,far),here=1.-smoothstep(700.,6000.,far);
    if(near>.001)cell+=(VOL(q*71.+b*.4+vec3(0.,uT*.012,0.)).g-.5)*.42*near;
    if(here>.001)cell+=(VOL(q*610.+c*.3-vec3(uT*.05,0.,0.)).g-.5)*.40*here;
    vec3 col=mix(uTones[0],uTones[1],smoothstep(-.72,.16,y));
    col=mix(col,uTones[2],smoothstep(.02,.92,y));
    col*=mix(.62,1.55,smoothstep(.30,.72,cell));
    col+=uTones[2]*1.1*pow(smoothstep(.55,.82,b),2.)*.55;
    // a ring of light runs over it from where somebody has come through
    float ring=uRing.w>0.?exp(-pow((acos(clamp(dot(P,uRing.xyz),-1.,1.))-uRing.w*.5)*(26.-15.*uRing.w),2.))*(1.-uRing.w):0.;
    ${
      front
        ? `float lip=exp(-min(k-gap,1.-k)*26.)*step(y,${num(SLICES.from)});
    col=col*2.35*(.42+.58*pow(nv,.45))*(1.+.10*uBeat+.35*uVoice)+mix(uTones[1],uTones[2],.5)*lip*.9;`
        : `col=mix(col*vec3(.62,.20,.42)*.55,col*vec3(1.05,.62,.80)*(.75+.35*uBeat+.6*uVoice),uInside);`
    }
    col+=uTones[2]*ring*2.2;
    gl_FragColor=vec4(col,bar);
  }`;
/** The slices once more, for whatever is drawn after them: how far away they are, so that nothing behind a slice shines through it. See SOLID() in material.js */
const SHUTS = {
  vs: discVertex,
  fs: `
    varying vec3 vP,vW;
    ${SLICE}
    void main(){
      float y=normalize(vP).y,k,gap=gapAt(y,k);
      if(y<${num(SLICES.from)}&&k<gap)discard;
      gl_FragColor=vec4(0.,0.,0.,min(length(vW-cameraPosition)*.001,488.));
    }`,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.ZeroFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.ZeroFactor,
  transparent: true,
};
/** the glow around it, on a plane through its middle that faces the eye. There its outline is a circle, and uOutline says how large that is, in radii */
const RAYS = {
  vs: `
    uniform float uRadius,uOutline;
    varying vec2 vQ;
    void main(){
      vQ=position.xz*3.4;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position*3.4*uRadius*uOutline,1.);
    }`,
  fs: `
    varying vec2 vQ;
    uniform vec3 uTones[3];
    uniform float uInside,uVoice;
    void main(){
      float r=length(vQ),a=atan(vQ.y,vQ.x),o=max(r-1.,0.),ray=VOL(vec3(cos(a)*.6,sin(a)*.6,uT*.004)).g,
        c=exp(-o*7.)*(.55+.8*smoothstep(.35,.75,ray))*(1.+.8*uVoice)+exp(-o*1.9)*.24;
      gl_FragColor=vec4(mix(mix(uTones[1],uTones[2],.35),uTones[0],
          smoothstep(0.,.8,o))*c*smoothstep(.93,1.,r)*(1.-smoothstep(2.6,3.4,r)),.95*(1.-uInside));
    }`,
};
const NEARBY = 1.7; // radii: only from so close can anything lie behind it
const BASKS = 0.45; // of its light that falls on everything in there

/**
 * A ball whose points lie closer and closer together toward its north pole. That side is turned to whoever looks, so that right before the eye it is as round as a
 * ball should be, however large it is
 */
function poleBall(radius) {
  const [rings, around, first] = [150, 144, 1e-5];
  const position = [0, radius, 0];
  const index = [];
  for (let i = 1; i <= rings; i++) {
    const lean = PI * pow(first, 1 - i / rings);
    for (let j = 0; j < around; j++) {
      const turn = (j / around) * TAU;
      position.push(radius * sin(lean) * cos(turn), radius * cos(lean), radius * sin(lean) * sin(turn));
      const [o, next] = [1 + (i - 1) * around + j, 1 + (i - 1) * around + ((j + 1) % around)];
      if (i === 1) index.push(0, next, o);
      else index.push(o - around, next - around, o, next - around, next, o);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

/** A real ball cut into slices, and it is hollow. Through the gaps you look at the glowing inside of its far wall */
export function createSlicedSun({ position, radius, ink = ['#ff2c7e', '#ff7240', '#ffba52'] }, parent) {
  const uniforms = {
    uTones: { value: ink.map(linear) },
    uRadius: { value: radius },
    uRoll: { value: 0 }, // how far the slices have sunk, one of them is 1
    uVoice: { value: 0 }, // 0..1, somebody sings to it
    uInside: { value: 0 }, // 0..1, the eye is in there
    uRing: { value: new THREE.Vector4(0, 1, 0, 0) }, // where somebody has come through, and how long ago, 0..1
    uOutline: { value: 1 }, // from close by it looks larger than its middle is far away
  };
  const ball = poleBall(radius);
  const wall = (isNear, order, material) => {
    const side = isNear ? THREE.FrontSide : THREE.BackSide;
    return add(new THREE.Mesh(ball, createMaterial({ uniforms, side, ...material })), order, parent);
  };
  const plane = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
  const shuts = [wall(false, -79.9, SHUTS), wall(true, -78.9, SHUTS)];
  const parts = [
    wall(false, -80, { ...VEIL, vs: discVertex, fs: discFragment(false) }),
    add(new THREE.Mesh(plane, createMaterial({ ...GLOW, uniforms, ...RAYS })), -79.5, parent),
    wall(true, -79, { ...VEIL, vs: discVertex, fs: discFragment(true) }),
    ...shuts,
  ];
  for (const part of parts) part.position.copy(position);
  const turn = new THREE.Quaternion();
  const way = v3();
  const light = uniforms.uTones.value.reduce((sum, tone) => sum.addScaledVector(tone, BASKS / uniforms.uTones.value.length), v3());
  let lit = 0;
  return {
    uniforms,
    /** Turns its finest side to the eye, and shines on whatever is there. toEye: from its middle */
    face(toEye, dt) {
      const far = toEye.length() / radius;
      uniforms.uInside.value = far < 1 ? 1 : 0;
      lit = damp(lit, far < 1 ? 1 : (1 - sqrt(1 - 1 / (far * far))) / 2, 3, dt); // the share of everything around that is sun
      shared.uBask.value.copy(light).multiplyScalar(lit);
      turn.setFromUnitVectors(UP, way.copy(toEye).normalize());
      for (const part of parts) part.quaternion.copy(turn);
      for (const part of shuts) part.visible = far < NEARBY;
      uniforms.uOutline.value = 1 / sqrt(max(0.01, 1 - 1 / (far * far)));
    },
    dispose() {
      shared.uBask.value.set(0, 0, 0);
      for (const part of parts) {
        part.geometry.dispose();
        part.material.dispose();
        parent.remove(part);
      }
    },
  };
}
