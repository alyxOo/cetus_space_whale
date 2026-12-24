// Rings: a disc of dust from afar, thousands of tumbling boulders when you swim into it, and the shadows between planet and ring.
import * as THREE from 'three';
import { clamp, curve, lerp, linear, PI, pow, sin, TAU, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { add, createMaterial, instanced, VEIL } from '../render/material.js';
import { noiseAt } from '../render/noise.js';
import { byTier, device } from '../render/stage.js';
import { createStone, STONE, TURN } from './stone.js';

/* how dense a ring is from its inner to its outer edge */
const PROFILES = {
  // C ring, B ring, Cassini division, A ring with the Encke gap
  saturn: [
    [0, 0.02, 0.1, 0.262, 0.27, 0.36, 0.5, 0.685, 0.695, 0.7, 0.755, 0.765, 0.85, 0.905, 0.912, 0.92, 0.985, 1],
    [0, 0.1, 0.18, 0.24, 0.7, 0.93, 0.97, 0.95, 0.25, 0.06, 0.12, 0.66, 0.72, 0.6, 0.03, 0.58, 0.5, 0],
  ],
  // eleven thin threads, the outermost is the brightest
  uranus: [
    [0, 0.1, 0.105, 0.11, 0.2, 0.205, 0.21, 0.36, 0.365, 0.37, 0.5, 0.505, 0.51, 0.66, 0.665, 0.67, 0.965, 0.98, 0.995, 1],
    [0, 0.03, 0.4, 0.03, 0.03, 0.4, 0.03, 0.04, 0.5, 0.04, 0.04, 0.45, 0.04, 0.05, 0.5, 0.05, 0.05, 0.95, 0.1, 0],
  ],
};
const invented = (random) => {
  const xs = [0];
  const ys = [0];
  let at = 0;
  while (at < 0.9) {
    const width = random.span(0.06, 0.24);
    const density = random.span(0.35, 0.95);
    xs.push(at + 0.02, at + width - 0.012, at + width);
    ys.push(density, density * random.span(0.6, 1.1), random() < 0.45 ? 0.03 : density * 0.4);
    at += width + 0.004;
  }
  xs.push(at + 0.02, at + 0.04);
  ys.push(0.4, 0);
  const end = xs.at(-1);
  return [xs.map((x) => x / end), ys];
};

function createProfile(spec) {
  const random = createRandom(spec.seed ?? 5);
  const [xs, ys] = PROFILES[spec.profile] ?? invented(random);
  const density = curve(xs, ys);
  const width = byTier(1024, 2048, 2048);
  const data = new Uint8Array(width * 4);
  const shift = random() * 9;
  for (let i = 0; i < width; i++) {
    const k = i / (width - 1);
    let grain = 0;
    for (let octave = 0, a = 1, f = 9; octave < 6; octave++, a *= 0.72, f *= 2.3)
      grain += a * (noiseAt((k * f) / 8 + shift, 0.13 + octave * 0.17, 0.5, 1) - 0.5);
    const v = clamp(density(k) * (1 + grain * (spec.profile === 'uranus' ? 0.3 : 1.35)));
    data.set([v * 255, clamp(0.55 + grain * 0.55 + 0.2 * sin(k * 17 + shift)) * 255, 0, 255], i * 4);
  }
  const texture = new THREE.DataTexture(data, width, 1, THREE.RGBAFormat);
  Object.assign(texture, {
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    anisotropy: device.anisotropy,
    needsUpdate: true,
  });
  return { texture, density };
}

const plane = (spec, tilt) => {
  const own =
    spec.tilt === undefined
      ? tilt
      : new THREE.Quaternion().setFromEuler(new THREE.Euler((spec.tilt * PI) / 180, 0, ((spec.lean ?? 0) * PI) / 180));
  return own;
};

/** what the planet needs to know about its ring to draw the shadow */
export function ringUniforms(spec, radius, position, tilt) {
  const { texture, density } = createProfile(spec);
  spec.density = density;
  return {
    uRing: { value: texture },
    uRingSize: { value: new THREE.Vector2(spec.inner, spec.outer) },
    uRingAxis: { value: v3(0, 1, 0).applyQuaternion(plane(spec, tilt)) },
  };
}
export const RING_SHADOW = `
uniform sampler2D uRing;uniform vec2 uRingSize;uniform vec3 uRingAxis;
float ringShade(vec3 w,vec3 L){
  float t=dot(uCtr-w,uRingAxis)/dot(L,uRingAxis),r=(length(w+L*t-uCtr)/uR-uRingSize.x)/(uRingSize.y-uRingSize.x);
  return t>0.&&r>0.&&r<1.?1.-.80*texture2D(uRing,vec2(r,.5)).r:1.;
}`;

export function createRings(spec, { radius, position, tilt, uniforms, parent }) {
  const { inner, outer } = spec;
  const turn = plane(spec, tilt);
  const tones = (spec.ink ?? ['#cf7c93', '#ffd9b4', '#bbaae6']).map(linear);
  const own = { ...uniforms, uTones: { value: tones } };
  const flat = new THREE.RingGeometry(inner, outer, 320, 1);
  flat.rotateX(-PI / 2);
  const disc = add(
    new THREE.Mesh(
      flat,
      createMaterial({
        ...VEIL,
        uniforms: own,
        side: THREE.DoubleSide,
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
      }),
    ),
    4,
    parent,
  );
  disc.position.copy(position);
  disc.scale.setScalar(radius);
  disc.quaternion.copy(turn);

  // boulders on their own orbits. Only those near you are drawn, so one belt of them wanders with you around the ring
  let boulders = null;
  if (spec.ice !== false) {
    const count = byTier(1400, 3200, 5200);
    const random = createRandom((spec.seed ?? 5) + 40);
    const stone = createStone(2, 7);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(stone.index);
    g.setAttribute('position', stone.attributes.position);
    g.setAttribute('normal', stone.attributes.normal);
    const orbits = new Float32Array(count * 4);
    const looks = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      orbits.set([random(), random(), (random() + random() - 1) * 9, 0.5 + pow(random(), 6) * 11], i * 4);
      looks.set([random.span(-1, 1), random.span(-1, 1), random.span(-1, 1), random.span(0.05, 0.4)], i * 4);
    }
    g.setAttribute('aA', instanced(orbits, 4));
    g.setAttribute('aS', instanced(looks, 4));
    g.instanceCount = count;
    const patch = { uPatch: { value: new THREE.Vector4() }, uTone: { value: tones[1].clone().lerp(tones[0], 0.35) } };
    boulders = add(
      new THREE.Mesh(
        g,
        createMaterial({
          uniforms: { ...own, ...patch },
          defines: { ICE: 1 },
          vs: `${TURN}uniform vec4 uPatch;uniform float uR;uniform vec2 uRingSize;uniform sampler2D uRing;
attribute vec4 aA,aS;centroid varying vec3 vP,vN,vW;varying vec3 vC;varying mat3 vR;
void main(){
  // uPatch: radius and angle of the camera in the ring, width of the belt in units, angle of the belt
  float wide=uPatch.z,r=uPatch.x+(mod(aA.x-uPatch.x/(2.*wide),1.)-.5)*2.*wide,a=uPatch.y+(mod(aA.y+uT*1.6/uPatch.x/uPatch.w-uPatch.y/uPatch.w,1.)-.5)*uPatch.w;
  float k=(r/uR-uRingSize.x)/(uRingSize.y-uRingSize.x),there=k>0.&&k<1.?step(.12+.75*fract(aS.x*7.31),textureLod(uRing,vec2(k,.5),0.).r*1.15):0.;
  vec3 at=(modelMatrix*vec4(cos(a)*r,aA.z,sin(a)*r,1.)).xyz;
  float show=there*(1.-smoothstep(wide*.72,wide*.98,distance(at,cameraPosition)));
  vR=turn(normalize(aS.xyz+.01),uT*aS.w+aS.x*9.);vP=position*2.2;vN=vR*normal;vC=aS.xyz;vec3 p=vR*position*aA.w*show;
  vW=p+at;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vW-cameraPosition),1.);
}`,
          fs: STONE,
        }),
      ),
      0,
      parent,
    );
    boulders.position.copy(position);
    boulders.quaternion.copy(turn);
    boulders.visible = false;
    boulders.patch = patch.uPatch.value;
  }

  const back = turn.clone().invert();
  const at = v3();
  const wide = byTier(420, 560, 700);
  // the belt covers a whole fraction of the circle, so its pattern closes where the angle jumps from pi to minus pi
  const share = TAU / Math.round((TAU * radius * (inner + outer)) / 4 / wide);
  return {
    inner: inner * radius,
    outer: outer * radius,
    axis: v3(0, 1, 0).applyQuaternion(turn),
    disc,
    update(dt, eye) {
      if (!boulders) return;
      at.copy(eye).sub(position).applyQuaternion(back);
      const r = Math.hypot(at.x, at.z);
      boulders.visible = Math.abs(at.y) < wide && r > inner * radius - wide && r < outer * radius + wide;
      boulders.patch.set(r, Math.atan2(at.z, at.x), wide, share);
    },
    dispose() {
      flat.dispose();
      disc.material.dispose();
      uniforms.uRing.value.dispose();
      parent.remove(disc);
      if (!boulders) return;
      boulders.geometry.dispose();
      boulders.material.dispose();
      parent.remove(boulders);
    },
  };
}
export const ringPoint = (body, angle, k, out = v3()) => {
  const r = lerp(body.ring.inner, body.ring.outer, k);
  const a = v3(1, 0, 0);
  if (Math.abs(body.ring.axis.x) > 0.9) a.set(0, 0, 1);
  a.addScaledVector(body.ring.axis, -a.dot(body.ring.axis)).normalize();
  const b = v3().crossVectors(body.ring.axis, a);
  return out
    .copy(body.position)
    .addScaledVector(a, Math.cos(angle * TAU) * r)
    .addScaledVector(b, Math.sin(angle * TAU) * r);
};
