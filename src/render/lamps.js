// Small lights before the gas of a nebula: sparks, jellyfish, ribbons, food from afar. Light that is added to the picture leaves no distance there. So the
// gas, which is laid over the picture at the end, would hide it as if it stood behind the whole nebula, and a jellyfish right before your eyes would vanish
// before its dust. That is why every small light writes down how much of a pixel is its own, and the gas leaves that share alone. What really lies before a
// light is worked out at each of its corners, from how the dust lies around the eye.
import { Vector3, Vector4 } from 'three';
import { smoothstep, v3 } from '../core/math.js';
import { dustAt, gasAt } from './gas.js';

/** @typedef {import('../data/nebulae.js').Nebula} Nebula */

const PROBE = 500; // units from the eye, along x, y and z. There it is asked how much more dust there is
const AXES = [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)];
const THINNER = 0.16; // radii. Closer to the eye than that there is less dust, see clouds() in gas.js
const MATTERS = [4, 6]; // radii from the middle of a nebula with dust: up to the first in full, and beyond the second it is too small in the sky

/** what all small lights know about the closest nebula with dust */
export const LAMPS = {
  uDust: { value: new Vector4() }, // how much more dust there is with every unit from the eye along x, y and z, and how much where it is, see dustAt()
  uHides: { value: new Vector3() }, // the share of a light that a unit of it takes, closer than how many units it gets thinner, and if it matters, 0 to 1
};

/**
 * The share stands in the channel of the distances, right before the open sky, which has 500 there. Whatever is solid is closer, and it stays what it is.
 * GLSL: own(z) is how much of a pixel with that distance belongs to small lights, 0 to 1
 */
export const OWN = 'float own(float z){return clamp((499.-z)*.1,0.,1.)*step(488.5,z);}';

const CORNER = `
  uniform vec4 uDust;uniform vec3 uHides;varying float vClear;
  // How much of a light arrives that lies so far from the eye. Three places on the way are enough, for dust lies in large clouds. Of what is far away
  // nobody knows any more whether there is dust before it, and it is left to the gas
  float clearTo(vec3 way){
    float far=length(way);
    vec3 t=vec3(1.,3.,5.)/6.,dust=clamp(dot(uDust.xyz,way)*t+uDust.w,0.,1.),near=clamp((far*t-12.)/(uHides.y-12.),0.,1.);
    return exp(-dot(dust,near*near*(3.-2.*near))*far/3.*uHides.x)*(1.-smoothstep(900.,1800.,far))*uHides.z;
  }
  void main(){
    corner();
    vClear=0.;
    if(uHides.z<=0.)return;
    float w=gl_Position.w;
    vec2 aside=(gl_Position.xy+projectionMatrix[2].xy*w)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec3 way=vec3(aside,-w)*mat3(viewMatrix);
    // before the sun a light would tear a hole into the dust, for the sun behind it would shine through there as well
    if(dot(way,normalize(uSunP-cameraPosition))<length(way)*.93)vClear=clearTo(way);
  }`;
// A faint light gets a smaller share, or one would see the empty sky through it
const SPOT = `
  varying float vClear;
  void main(){
    shine();
    gl_FragColor.rgb*=gl_FragColor.a;
    float bright=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));
    gl_FragColor.a=499.-10.*vClear*bright/(bright+.04);
  }`;
/** the two shaders of a small light. It only has to know where it is and what colour it has */
export const lampVertex = (vs) => vs.replace('void main()', 'void corner()') + CORNER;
export const lampFragment = (fs) => fs.replace('void main()', 'void shine()') + SPOT;

const at = v3();
/**
 * Call this before the world is drawn. Returns how deep the eye is in a dark nebula, 0..1. No light of the sun gets in there.
 * hasPlumes: steam or ash stands around. Nobody knows here what lies behind it, so then all small lights are left to the gas
 * @param {Nebula[]} clouds @param {Vector3} eye @param {boolean} [hasPlumes]
 */
export function lightBefore(clouds, eye, hasPlumes = false) {
  let closest = null;
  let least = MATTERS[1];
  let shade = 0;
  for (const cloud of clouds) {
    const { dust } = cloud.look;
    if (!dust) continue;
    const far = cloud.position.distanceTo(eye) / cloud.radius;
    if (dust.isBehind && far < 2) shade = gasAt([cloud], eye);
    if (far < least) [closest, least] = [cloud, far];
  }
  LAMPS.uHides.value.set(0, 0, 0);
  if (!closest || hasPlumes) return shade;
  const { look, radius } = closest;
  const here = dustAt(closest, eye);
  const [x, y, z] = AXES.map((axis) => (dustAt(closest, at.copy(eye).addScaledVector(axis, PROBE)) - here) / PROBE);
  LAMPS.uDust.value.set(x, y, z, here);
  LAMPS.uHides.value.set(look.dust.opaque / radius, THINNER * radius, 1 - smoothstep(...MATTERS, least));
  return shade;
}
