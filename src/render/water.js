// What it is like in a sea: everything solid sinks into the water that lies before it, and the water sends light of its own to the eye, bright and in the
// colours of that world below the surface, dark in the deep. One set of numbers for all shaders, set anew before every picture.
import { Vector2, Vector4 } from 'three';
import { asin, clamp, cos, exp, floor, hypot, max, smoothstep, sqrt, v3 } from '../core/math.js';

const BENDS = 1.33; // how much slower light is in water than in air
const DUSK = [-0.12, 0.4]; // the sine of how high the sun stands: below the first it is night in there, from the second on full day
const NIGHT = 0.6; // so much of the colour of the deep is there by night as well
const LEFT = 0.16; // in the deep so much of its light is left for whoever swims there
const WHITE = [v3(1, 0.93, 0.84), v3(1, 0.96, 0.9), v3(1, 1, 1)]; // a sun without colours of its own, from its foot to its top
const RIM = 0.006; // radians. So soft is the edge of the sun
export const SHAFTS = 5; // so many holes in the ice let light in at once
/** Under a shell of ice: so much of the day is there far away from every hole, units from a hole after which it fades, with its radius, and how much stronger one
 * shaft of light looks than all of those in an open sea */
const SHUT = { least: 0.03, fades: 16, wide: 1.2, beams: 11 };

/**
 * What fills a sea, see world/bodies/medium.js. Colours are linear light
 * @typedef {object} Medium
 * @property {import('three').Vector3} top the light of the water just below the surface, by day
 * @property {import('three').Vector3} dark in the deep
 * @property {import('three').Vector3} glow the light that it has by itself, at night as well
 * @property {import('three').Vector3} thick how much of each colour gets lost in a unit
 * @property {import('three').Vector3} fade how much of each colour is lost with every unit down
 *
 * What the eye swims in. deep: units below the surface, up: away from the middle of that world. ink: three colours of the sun, from its foot to its top
 * middle: that of the world. holes: null in an open sea. Under a shell of ice where its holes are, seen from the eye, and their radius, 0 if they are closed
 * @typedef {{ medium: Medium, deep: number, up: import('three').Vector3, middle: import('three').Vector3, holes: Vector4[] | null,
 *   sun: { position: import('three').Vector3, radius: number, ink?: any[] } }} Water
 */

/** x, y, z of uSea: which way is up, w: how deep the eye is. The same of uSeaSun: toward the sun as it is seen from down here, w: how strongly it shines */
export const SEA = {
  uSea: { value: new Vector4(0, 1, 0, 0) },
  uSeaSun: { value: new Vector4(0, 1, 0, 0) },
  uSeaTop: { value: v3() },
  uSeaDark: { value: v3() },
  uSeaThick: { value: v3(0.01, 0.01, 0.01) },
  uSeaFade: { value: v3(0.01, 0.01, 0.01) },
  // the sun as it stands in the sky. uSunSize: the cosine of its outer and of its inner edge
  uSunInk: { value: WHITE },
  uSunSize: { value: new Vector2(0.99, 0.991) },
  uShut: { value: 0 }, // 1 under a shell of ice
  uShaft: { value: Array.from({ length: SHAFTS }, () => new Vector4()) }, // its holes, see Water
};

/**
 * Shader code for everybody, part of COMMON in glsl.js.
 *   seaLight(d, l, deep)  the light that l units of water send along d to an eye that is so deep
 *   sunk(c, w)            the colour c of something at the place w, behind the water that lies before it. In the open it stays as it is
 *   shaftAt(x)            0 to 1, how much of the sun gets to the place x, seen from the eye, through the holes in the ice. In an open sea all of it
 */
export const SINK = `uniform vec4 uSea,uSeaSun;uniform vec3 uSeaTop,uSeaDark,uSeaThick,uSeaFade;
vec3 seaLight(vec3 d,float l,float deep){
  float up=dot(d,uSea.xyz);
  // the light gets weaker on its way to the eye, and on a way up it was stronger where it came from
  vec3 rate=uSeaThick-up*uSeaFade;rate=mix(rate,vec3(1e-4),step(abs(rate),vec3(1e-4)));
  vec3 lit=uSeaThick*(1.-exp(min(-rate*l,vec3(9.))))/rate*exp(-deep*uSeaFade);
  float toSun=max(dot(d,uSeaSun.xyz),0.);
  return uSeaDark*(1.-exp(-uSeaThick*l))+(uSeaTop-uSeaDark)*lit*(1.+uSeaSun.w*(.55*toSun*toSun+1.6*pow(toSun,12.)));
}
vec3 sunk(vec3 c,vec3 w){
  if(uUnder<.5)return c;
  vec3 d=w-cameraPosition;float l=length(d);
  return c*exp(-uSeaThick*l)+seaLight(d/l,l,uSea.w);
}
uniform float uShut;uniform vec4 uShaft[${SHAFTS}];
float shaftAt(vec3 x){
  if(uShut<.5)return 1.;
  float light=0.;vec3 slant=(uSeaSun.xyz/max(dot(uSeaSun.xyz,uSea.xyz),.3)-uSea.xyz)*.5+uSea.xyz;
  for(int i=0;i<${SHAFTS};i++){
    float wide=uShaft[i].w;
    if(wide<=0.)continue;
    // the farther down, the softer its edge
    vec3 o=uShaft[i].xyz-x;float h=dot(o,uSea.xyz),soft=.16+.10*clamp(h/wide,0.,4.);
    light=max(light,(1.-smoothstep(1.05-soft,1.05+soft,length(o-slant*h)/wide))*smoothstep(-2.,2.,h));
  }
  return light;
}
`;

const TILE = 170; // units after which the pattern of the shafts comes again
/**
 * Shafts of light that come down through the waves, for a pass over the whole picture. They are added to it.
 * uEyeIn: where the eye is within a tile of their pattern, uMain: the picture with the distances
 */
export const BEAMS = `uniform sampler2D uMain;uniform vec3 uCam,uRt,uUp,uFw,uEyeIn,uBeam;uniform vec2 uTan;uniform float uSteps;
void main(){
  vec3 rd=normalize(uFw+uRt*(vU.x*2.-1.)*uTan.x+uUp*(vU.y*2.-1.)*uTan.y),slant=uSeaSun.xyz/max(dot(uSeaSun.xyz,uSea.xyz),.3);
  float up=dot(rd,uSea.xyz),far=min(texture2D(uMain,vU).a*1000.,190.),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(up>0.)far=min(far,uSea.w/up);
  float n=floor(uSteps*.5+1.),dt=far/n,t=dt*j,clear=min(uSeaThick.x,min(uSeaThick.y,uSeaThick.z)),light=0.;
  for(float i=0.;i<n;i++){
    // every place in a shaft has the same place on the surface above it
    float deep=uSea.w-up*t;vec3 q=(uEyeIn+rd*t+slant*deep)/${TILE.toFixed(1)};
    float a=VOL(q+vec3(0.,uT*.0021,0.)).r*.55+VOL(q*3.-vec3(uT*.0043,0.,uT*.003)).g*.45;
    light+=mix(smoothstep(.47,.70,a),.35+a,uShut*.6)*shaftAt(rd*t)*exp(-deep*uSeaFade.b-clear*t)*smoothstep(2.,14.,t)*dt;
    t+=dt;
  }
  float toSun=max(dot(rd,uSeaSun.xyz),0.);
  gl_FragColor=vec4(uBeam*light*clear*uSeaSun.w*(.45+1.5*toSun*toSun*toSun),1.);
}`;
/** uniforms of that pass that nobody else needs. uBeam: the light of the shafts */
export const BEAMS_FROM = { uEyeIn: { value: v3() }, uBeam: { value: v3() } };
const left = (fade, deep) => LEFT + (1 - LEFT) * exp(-deep * fade);
const within = (x) => x - floor(x / TILE) * TILE;

/** how much of the day gets to the eye through the holes in the ice, 0 to 1. Right below one of them it is nearly all of it */
function nearHoles(holes) {
  let most = 0;
  for (const { x, y, z, w: wide } of holes)
    if (wide > 0) most = max(most, exp(-max(0, hypot(x, y, z) - wide) / (SHUT.wide * wide + SHUT.fades)));
  return SHUT.least + (1 - SHUT.least) * most;
}

const toSun = v3();
/** the direction from which the light of the sun comes under water, from the one above it. Steep light goes straight on, flat light is bent down */
function bend(out, up) {
  const high = out.dot(up);
  out.addScaledVector(up, -high).divideScalar(BENDS);
  return out.addScaledVector(up, sqrt(max(0.02, 1 - out.lengthSq()))).normalize();
}

/**
 * Sets the numbers for an eye that is in there, and makes the light of the sun as weak as it is at that depth
 * @param {Water} water
 * @param {import('three').Vector3} eye
 * @param {import('three').Vector3} light the light of the sun, which is changed
 */
export function dive({ medium, deep, up, middle, sun, holes }, eye, light) {
  const { top, dark, glow, thick, fade } = medium;
  const far = toSun.subVectors(sun.position, eye).length();
  toSun.divideScalar(far);
  const day = smoothstep(...DUSK, toSun.dot(up));
  const lit = holes ? day * nearHoles(holes) : day; // how much of it is there where the eye is
  const wide = asin(clamp(sun.radius / far, 0, 0.9));
  SEA.uSunSize.value.set(cos(wide + RIM), cos(wide));
  SEA.uSunInk.value = sun.ink ?? WHITE;
  bend(toSun, up);
  SEA.uSea.value.set(up.x, up.y, up.z, deep);
  BEAMS_FROM.uEyeIn.value.set(within(eye.x - middle.x), within(eye.y - middle.y), within(eye.z - middle.z));
  BEAMS_FROM.uBeam.value
    .copy(glow)
    .addScaledVector(top, day)
    .multiplyScalar(1.5)
    .addScaledVector(light, 0.012)
    .multiplyScalar(holes ? SHUT.beams : 1);
  SEA.uShut.value = holes ? 1 : 0;
  if (holes) SEA.uShaft.value = holes;
  SEA.uSeaSun.value.set(toSun.x, toSun.y, toSun.z, day);
  SEA.uSeaTop.value.copy(glow).addScaledVector(top, lit);
  SEA.uSeaDark.value
    .copy(glow)
    .multiplyScalar(0.3)
    .addScaledVector(dark, NIGHT + (1 - NIGHT) * lit);
  SEA.uSeaThick.value.copy(thick);
  SEA.uSeaFade.value.copy(fade);
  const { x: red, y: green, z: blue } = fade;
  light.multiplyScalar(clamp(lit + 0.1)).multiply(toSun.set(left(red, deep), left(green, deep), left(blue, deep)));
}
