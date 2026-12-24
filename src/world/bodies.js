// Planets and moons: ground with real relief, air, clouds, rings, sleep and waking. Stars stand in sun.js, the recipes for the ground in surfaces.js.
import * as THREE from 'three';
import { abs, acos, clamp, lerp, log, max, min, PI, smoothstep, sqrt, sin, cos, TAU, v3, linear } from '../core/math.js';
import { paintCube, prepareCube, startCube } from '../render/bake.js';
import { GROWTH } from '../data/scale.js';
import { AIR } from '../render/glsl.js';
import { add, attribute, createMaterial, VEIL } from '../render/material.js';
import { byTier, device, renderer, shared } from '../render/stage.js';
import { createRings, ringUniforms, RING_SHADOW } from './rings.js';
import { CHART, paintCode, SURFACES } from './surfaces.js';

const BASE_SIZE = byTier(256, 256, 512);
const SHARP_SIZE = byTier(768, 1024, 2048);
const SHARP_TILES = byTier(6, 8, 8); // pieces along one edge of a face
const PIECES_PER_FRAME = byTier(1, 2, 3);
const SHARPEN_WITHIN = 7; // radii above the ground
const MAP_WIDTH = byTier(2048, 4096, 4096);

/* One mesh for all worlds: rings around a pole that always faces the camera, crowded where you look at the horizon */
const createDome = (rings, sectors) => {
  const points = [];
  const index = [];
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j <= sectors; j++) {
      points.push(i / rings, (j / sectors) * TAU, 0);
      if (i === rings || j === sectors) continue;
      const k = i * (sectors + 1) + j;
      index.push(k, k + sectors + 1, k + sectors + 2, k, k + sectors + 2, k + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(points, 3));
  geometry.setIndex(index);
  geometry.rings = rings;
  return geometry;
};
let domes = null;
const getDomes = () =>
  (domes ??= {
    near: createDome(...byTier([120, 220], [190, 360], [240, 448])),
    far: createDome(40, 84),
    shell: new THREE.SphereGeometry(1, 72, 48),
  });

const DOME = `
uniform mat3 uPole;uniform float uPow,uGap,uR;
varying vec3 vP,vW;
// direction of this corner in the space of the planet. gap: how far apart the corners are here, in radians
vec3 dome(out float gap){
  float t=position.x,a=position.y,th=3.14159265*pow(t,uPow);
  gap=max(3.14159265*uPow*pow(max(t,.002),uPow-1.)*uGap,1e-5);
  return uPole*vec3(sin(th)*cos(a),sin(th)*sin(a),cos(th));
}`;

const GROUND = `
uniform samplerCube uBase,uSharp;uniform float uSharpen,uLift;uniform vec2 uSizes;
vec4 ground(vec3 p,float gap){
  vec2 lod=max(vec2(0.),log2(gap*uSizes/1.5708));
  if(uSharpen>.999)return textureLod(uSharp,p,lod.y);
  vec4 a=textureLod(uBase,p,lod.x);
  return uSharpen>.001?mix(a,textureLod(uSharp,p,lod.y),uSharpen):a;
}
// unpacks the height, see HIGH() in surfaces.js
float high(float red){red=red*2.-1.;return red*abs(red);}
// how far the ground stands out. Low hills are lifted more than their share, so that you see them when you swim low
float lifted(float red){
  red=red*2.-1.;
#ifdef SEA
  red=max(red,0.);
#endif
  return sign(red)*pow(abs(red)+1e-6,1.25)*uLift;
}`;

// clouds from the shared weather map, from the painted mask, or from a photograph
const COVER = `
uniform float uCover;uniform vec4 uKind;uniform mat3 uDrift;uniform samplerCube uWeather;
float cloudy(vec3 p){
#if CLOUDS==1
  return smoothstep(.66-uCover*.6,1.02-uCover*.6,dot(textureCube(uWeather,uDrift*p),uKind));
#elif CLOUDS==2
  return ground(p,0.).a;
#elif CLOUDS==3
  return smoothstep(.06,.88,textureLod(uExtra,onMap(p),0.).b);
#else
  return 0.;
#endif
}`;
// four kinds of weather in one cube: swirling storms, streaks along the parallels, small fleecy cells, a few great cyclones
const WEATHER = `
vec3 twist(vec3 p,vec3 at,float size,float turns){float r=distance(p,at)/size,g=turns*exp(-r*r);return p*cos(g)+cross(at,p)*sin(g)+at*dot(at,p)*(1.-cos(g));}
vec4 paint(vec3 d){
  vec3 q=d,w=d;
  for(int i=0;i<4*uOnce;i++){float k=float(i);q=normalize(q+swirl(q*(1.6+k*1.1)+k*5.)*.055/(1.+k*.5));}
  for(int i=0;i<5*uOnce;i++){vec3 c=normalize(h33(vec3(float(i)*3.,7.,1.)));c.y*=.6;w=twist(w,normalize(c),.34,c.y>0.?3.2:-3.2);}
  float body=.5+.42*(fb(q*2.1+40.,8)+.30*fb(d*1.1+61.,3))+.10*gn(q*9.),streak=.5+.62*fb(q*vec3(2.4,8.5,2.4)+11.,8);
  vec3 c=cells(q*9.+.3*vec3(gn(q*6.),gn(q*6.+3.),gn(q*6.+8.)));
  float fleece=.42+.40*fb(q*1.7+21.,4)+.34*(.55-c.x)+.18*fb(d*31.,4),storm=.44+.62*fb(w*vec3(2.6)+31.,8);
  return clamp(vec4(body,streak,fleece,storm),0.,1.);
}`;
const weather = { value: null }; // a uniform that all worlds share
/** paints the weather once for the whole game */
export async function prepareWeather() {
  if (weather.value) return;
  await prepareCube(WEATHER);
  weather.value ??= paintCube(byTier(256, 512, 512), WEATHER, { uniforms: { uSeed: { value: v3(5, 3, 9) } } }).texture;
}

const groundVertex = `${DOME}${GROUND}
void main(){
  float gap;vec3 P=dome(gap);
  vec4 q=vec4(P*uR*(1.+(uLift>0.?lifted(ground(P,gap).r):0.)),1.);
  vP=P;vW=(modelMatrix*q).xyz;gl_Position=projectionMatrix*modelViewMatrix*q;
}`;

const groundFragment = (recipe, { map, rings, clouds, air }) => `
uniform mat4 modelMatrix;
uniform float uWake,uHum,uR,uFine,uCloud,uAirH;uniform vec3 uDir,uAir,uAirK,uCtr,uInk[6],uEye;uniform vec4 uMix;
varying vec3 vP,vW;
${GROUND}${map ? 'uniform sampler2D uMap,uExtra,uNight;' + CHART : ''}${air ? AIR : ''}${clouds ? COVER : ''}${rings ? RING_SHADOW : ''}
// craggy noise and its slope
float crag(vec3 q){float n=VOL(q).g;return n*.45+.55-1.1*abs(n-.5);}
vec3 slope(vec3 q){float a=crag(q);return vec3(crag(q+vec3(.012,0.,0.)),crag(q+vec3(0.,.012,0.)),crag(q+vec3(0.,0.,.012)))-a;}
#ifdef SOLID_GROUND
// long shadows of mountains when the sun stands low
float shadowed(vec3 P,vec3 sun,float h){
  float up=dot(P,sun),dark=0.;vec3 side=sun-P*up;
  for(int i=1;i<=SHADOW_STEPS;i++){
    float d=float(i*i)*.0042,ray=h+up*d+.5*d*d,hill=lifted(ground(normalize(P+side*d),d*.22).r);
    dark=max(dark,clamp((hill-ray)/(d*.10+.0006)+.25,0.,1.));
  }
  return 1.-dark;
}
#endif
void main(){
  vec3 P=normalize(vP),G=normalize(mat3(modelMatrix)*P),E=cameraPosition-vW,L=normalize(uSunP-vW),Lo=normalize(transpose(mat3(modelMatrix))*L);
  float far=length(E);vec3 V=E/far;
  float ndv=clamp(dot(G,V),0.,1.),gl=dot(G,L),night=1.-smoothstep(-.12,.16,gl);
  float face=smoothstep(.02,.30,ndv),mid=(1.-smoothstep(uR*1.6,uR*4.5,far))*face,near=(1.-smoothstep(240.,1300.,far))*face,nearer=(1.-smoothstep(60.,360.,far))*face,close=(1.-smoothstep(16.,95.,far))*face;
  vec4 m=uSharpen>.999?textureCube(uSharp,P):uSharpen>.001?mix(textureCube(uBase,P),textureCube(uSharp,P),uSharpen):textureCube(uBase,P);
  vec2 s=m.gb*2.-1.;
  vec3 D=P*uFine,alb=vec3(.2),glow=vec3(0.),fine=vec3(0.);
  float e=high(m.r),grit=.5+(VOL(D*11.).g-.5)*.62*mid,rough=.7,gloss=.2,shade=1.,wet=0.;
#ifdef SOLID_GROUND
  grit+=(VOL(D*47.).g-.5)*.60*nearer+(VOL(D*190.).g-.5)*.60*close;
  if(near>0.)fine+=slope(D*13.)*1.5*near;
  if(nearer>0.)fine+=slope(D*41.)*1.5*nearer;
  if(close>0.)fine+=slope(D*150.)*1.1*close;
#endif
  {${recipe.colour}}
  vec3 t=normalize(cross(vec3(0.,1.,0.),P)+1e-5),b=cross(P,t);
#ifdef SOLID_GROUND
  float hollow=clamp(1.+(m.r-ground(P,.10).r)*1.5,.55,1.25);
  if(SHADOW_STEPS>0&&gl>-.05&&far<uR*3.&&uWake>.001)shade*=mix(1.,shadowed(P,Lo,lifted(m.r)),1.-smoothstep(uR*1.5,uR*3.,far));
#else
  float hollow=1.;
#endif
#if CLOUDS>0
  shade*=1.-.62*cloudy(normalize(P+(Lo-P*dot(Lo,P))*uCloud*1.6))*smoothstep(-.05,.2,gl);
#endif
#ifdef RINGS
  shade*=ringShade(vW,L);
#endif
  vec3 N=normalize(mat3(modelMatrix)*(P-(t*s.x+b*s.y)-(fine-P*dot(fine,P))));
  float nl=clamp(dot(N,L),0.,1.)*smoothstep(-.06,.14,gl);
  vec3 soft=ambient(N,L)*mix(vec3(1.1),vec3(1.55,.92,1.10),clamp(uTint.r,0.,1.))*(1.55+.5*ndv)*hollow*(1.-.35*night);
  vec3 c=alb*(SUNLIGHT*nl*shade*mix(1.,hollow,.5)+soft)+SUNLIGHT*shine(N,V,L,rough)*gloss*shade*smoothstep(-.02,.1,gl)+glow;
  // asleep: the same ground, frozen and without a light on
  float grey=dot(alb,vec3(.25,.45,.30));
  vec3 z=vec3(.46,.54,.76)*(pow(grey,.8)*.72+.030)*(SUNLIGHT*nl*vec3(.17,.28,.46)*shade+ambient(N,L)*1.55*hollow)+uAir*(.05+.20*uHum)*pow(1.-ndv,3.4);
#ifdef SEA
  // a sleeping sea is frozen: plates of old ice, white cracks between them, and dark water shining through
  if(uWake<1.&&wet>0.&&far<uR*1.6){
    float here=pow(1.-smoothstep(0.,uR*1.6,far),1.5)*face,drift=VOL(D*1.3).r,a=abs(VOL(D*2.3+drift*.3).g-.5),b=abs(VOL(D*8.3+17.).g-.5),wa=max(.022,fwidth(a)*1.6),wb=max(.03,fwidth(b)*1.6);
    // cracks finer than a pixel fade instead of sparkling
    float cracks=(1.-smoothstep(0.,wa,a))*.022/wa*here+(1.-smoothstep(0.,wb,b))*.018/wb*near,snow=smoothstep(.44,.68,drift+.45*(VOL(D*5.).g-.5))*here;
    z=z*(1.-.25*here+.9*snow)+vec3(.40,.62,1.)*(cracks*.9+snow*.10)*(SUNLIGHT*nl*vec3(.05,.10,.17)*shade+ambient(N,L)*.9+uAir*(.03+.25*uHum));
  }
#endif
  float ragged=VOL(P*.9+.2).r*.65+VOL(P*3.1).g*.25+VOL(D*17.).g*.10,d=acos(clamp(dot(P,uDir),-1.,1.))/3.14159+(ragged-.5)*.34;
  float front=uWake*1.36-.18,on=1.-smoothstep(front-.030,front+.004,d),edge=exp(-pow((d-front)/.026,2.))*step(.002,uWake)*(1.-step(.999,uWake));
  c=mix(z,c,on)+edge*(uAir*1.8+vec3(.5,.25,.5));
#ifdef AIR
  vec3 through,haze=airLight(cameraPosition,-V,far,uCtr,uR,uAirH,uAirK*mix(.12+.5*uHum,1.,uWake),L,through);
  c=c*through+haze;
#endif
  SOLID(deep(c,vW));
}`;

const airVertex = `varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const airFragment = `
uniform float uWake,uHum,uR,uAirH;uniform vec3 uAirK,uCtr;varying vec3 vW;
${AIR}
void main(){
  vec3 through,d=normalize(vW-cameraPosition),light=airLight(cameraPosition,d,1e9,uCtr,uR,uAirH,uAirK*mix(.10+.8*uHum,1.,uWake*uWake),normalize(uSunP-uCtr),through);
  float a=clamp(1.-dot(through,vec3(.333)),0.,1.);
  gl_FragColor=vec4(light/max(a,.002),a);
}`;

const cloudVertex = `${DOME}uniform float uCloud;
void main(){float gap;vec3 P=dome(gap);vec4 q=vec4(P*uR*(1.+uCloud),1.);vP=P;vW=(modelMatrix*q).xyz;gl_Position=projectionMatrix*modelViewMatrix*q;}`;
const cloudFragment = ({ map }) => `
uniform mat4 modelMatrix;uniform float uWake,uR,uCloud,uAirH;uniform vec3 uDir,uAir,uAirK,uCtr,uCloudTone;
varying vec3 vP,vW;
${GROUND}${map ? 'uniform sampler2D uExtra;' + CHART : ''}${AIR}${COVER}
void main(){
  vec3 P=normalize(vP),G=normalize(mat3(modelMatrix)*P),E=cameraPosition-vW,L=normalize(uSunP-vW),Lo=normalize(transpose(mat3(modelMatrix))*L);
  float far=length(E),gl=dot(G,L);vec3 V=E/far;
  float much=cloudy(P),fine=1.-smoothstep(150.,1400.,far),fluff=(VOL(P*uR*.0061).g-.5)*.9+(VOL(P*uR*.027).g-.5)*.8;
  much=clamp(much+fluff*(.25+much)*smoothstep(.0,.25,much)*fine,0.,1.);
  if(much<.004)discard;
  float behind=cloudy(normalize(P+(Lo-P*dot(Lo,P))*.012));
  float lit=smoothstep(-.12,.25,gl)*exp(-max(behind*.9-.10,0.)*.9)*(1.-.25*much+.35*(much-behind));
  float glowing=pow(clamp(dot(-V,L),0.,1.),5.)*(1.-much);
  vec3 c=uCloudTone*(SUNLIGHT*lit*(.80+1.6*glowing)+ambient(G,L)*1.5);
#ifdef AIR
  vec3 through,haze=airLight(cameraPosition,-V,far,uCtr,uR,uAirH,uAirK*uWake,L,through);
  c=c*through+haze*.6;
#endif
  float d=acos(clamp(dot(P,uDir),-1.,1.))/3.14159,front=uWake*1.36-.18;
  gl_FragColor=vec4(deep(c,vW),much*(1.-smoothstep(front-.06,front,d))*smoothstep(8.,70.,far)*mix(.55,.97,smoothstep(.1,.7,much)));
}`;

/* ---------- photographs of the real planets ---------- */
const blobs = {};
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
blank.needsUpdate = true;
const fetchMap = (name) =>
  (blobs[name] ??= fetch(`maps/${name}.jpg`).then((r) => {
    if (!r.ok) throw new Error(`map ${name}: ${r.status}`);
    return r.blob();
  }));
async function loadMap(name, width, isColour) {
  const blob = await fetchMap(name);
  let picture;
  try {
    picture = await createImageBitmap(blob, { resizeWidth: width, resizeHeight: width / 2, resizeQuality: 'high' });
  } catch {
    picture = await createImageBitmap(blob);
  }
  const texture = new THREE.Texture(picture);
  Object.assign(texture, {
    flipY: false,
    colorSpace: isColour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    wrapS: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter,
    anisotropy: device.anisotropy,
    needsUpdate: true,
  });
  texture.onUpdate = () => {
    picture.close?.(); // the picture lives on the graphics card from here on
    texture.onUpdate = null;
  };
  return texture;
}
/** how large the photographs really are, so that nothing is blown up */
const MAP_WIDTHS = { mercury: 2048, venus: 2048, mars: 2048, neptune: 2048, moon: 1638, europa: 1440, enceladus: 1440 };

/** direction of a place given by latitude and longitude (east is positive) */
export const globe = (latitude, longitude) => {
  const a = (latitude * PI) / 180;
  const b = (longitude * PI) / 180;
  return v3(cos(a) * cos(b), sin(a), -cos(a) * sin(b));
};

const turned = new THREE.Matrix4();
const tumble = new THREE.Euler();
const inverse = new THREE.Quaternion();
const spinning = new THREE.Quaternion();
const Y = v3(0, 1, 0);
const local = v3();
const side = v3();
const over = v3();

/** Reads the painted heights back, so that nobody swims through a mountain */
async function readHeights(target, size) {
  const faces = await Promise.all(
    [0, 1, 2, 3, 4, 5].map(async (face) => {
      const pixels = new Uint8Array(size * size * 4);
      await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size, pixels, face);
      const red = new Uint8Array(size * size);
      for (let i = 0; i < red.length; i++) red[i] = pixels[i * 4];
      return red;
    }),
  );
  /** height at direction d, 0..1, with 0.5 as the sea */
  return (d) => {
    const x = abs(d.x);
    const y = abs(d.y);
    const z = abs(d.z);
    let face;
    let u;
    let v;
    let m;
    if (x >= y && x >= z) [face, u, v, m] = d.x > 0 ? [0, -d.z, -d.y, x] : [1, d.z, -d.y, x];
    else if (y >= z) [face, u, v, m] = d.y > 0 ? [2, d.x, d.z, y] : [3, d.x, -d.z, y];
    else [face, u, v, m] = d.z > 0 ? [4, d.x, -d.y, z] : [5, -d.x, -d.y, z];
    const fx = clamp((u / m / 2 + 0.5) * size - 0.5, 0, size - 1.001);
    const fy = clamp((v / m / 2 + 0.5) * size - 0.5, 0, size - 1.001);
    const i = fx | 0;
    const j = fy | 0;
    const a = fx - i;
    const b = fy - j;
    const red = faces[face];
    const k = j * size + i;
    return ((red[k] * (1 - a) + red[k + 1] * a) * (1 - b) + (red[k + size] * (1 - a) + red[k + size + 1] * a) * b) / 255;
  };
}

/** Fetches the photographs of a real planet, small ones first, the large ones follow when you come near. Without them it gets an invented surface */
export async function fetchLooks(spec) {
  if (!SURFACES[spec.surface]?.map) return { spec, maps: {} };
  try {
    const small = byTier(512, 1024, 1024);
    const [colour, extra, night] = await Promise.all([
      loadMap(spec.map, small, true),
      spec.extraMap ? loadMap(spec.extraMap, small, false) : blank,
      spec.nightMap ? loadMap(spec.nightMap, small, true) : blank,
    ]);
    return { spec, maps: { colour, extra, night } };
  } catch (problem) {
    console.warn('drawing', spec.name, 'without its photograph:', problem.message);
    return { spec: { ...spec, surface: 'craters', ...spec.fallback }, maps: {} };
  }
}

// a ground without hills, until the real one is painted
const smooth = new THREE.CubeTexture(new Array(6).fill(new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1, THREE.RGBAFormat)));
smooth.needsUpdate = true;

/**
 * Builds a world from its description in data/voyages.js and what fetchLooks() found. It is smooth until paint() is through.
 * sunAt: where the light comes from. parent: the group it is added to
 */
export function createBody({ spec, maps }, { sunAt, parent, awake }) {
  const recipeId = spec.surface;
  const recipe = SURFACES[recipeId];
  const isMap = !!recipe.map;
  const R = spec.radius;
  const position = v3().copy(spec.at);
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(((spec.tilt ?? 14) * PI) / 180, 0, ((spec.lean ?? 8) * PI) / 180));
  const turnsPerSecond = (spec.spin ?? 1) * min(0.0032, 2.6 / R);
  let angle = spec.turn ?? 0;
  if (spec.show) {
    // turn it so that a famous place lies in the sun
    const day = v3().copy(sunAt).sub(position).normalize();
    let best = -2;
    for (let i = 0; i < 180; i++) {
      const place = globe(...spec.show);
      const lit = place
        .applyAxisAngle(Y, (i / 180) * TAU)
        .applyQuaternion(tilt)
        .dot(day);
      if (lit > best) [best, angle] = [lit, (i / 180) * TAU];
    }
  }
  const holder = new THREE.Group();
  holder.position.copy(position);
  holder.quaternion.copy(tilt).multiply(spinning.setFromAxisAngle(Y, angle));
  parent.add(holder);

  const seedOf = (n) => v3((n * 17) % 89, (n * 31) % 97, (n * 47) % 101);
  const sunLocal = v3().copy(sunAt).sub(position).normalize().applyQuaternion(inverse.copy(holder.quaternion).invert());
  const mix = { value: new THREE.Vector4(...(spec.mix ?? recipe.mix)) };
  const eye = { value: sunLocal.clone() }; // the side that always faces the star
  const seed = { value: seedOf(spec.seed ?? 1) };
  const step = { value: 1 };
  const peaks = { value: Array.from({ length: 16 }, () => new THREE.Vector4()) };
  const rises = { value: new Array(16).fill(0) };
  (spec.known ?? []).forEach(([latitude, longitude, width, height], i) => {
    const d = globe(latitude, longitude);
    peaks.value[i].set(d.x, d.y, d.z, (width * PI) / 180);
    rises.value[i] = height;
  });
  const mapUniforms = isMap
    ? {
        uMap: { value: maps.colour },
        uExtra: { value: maps.extra },
        uNight: { value: maps.night },
        uBlank: { value: v3(...(spec.blank ?? [9, 9, 9])) },
        uPhoto: { value: new THREE.Vector2(...(spec.photo ?? [1.5, 1.1])) },
        uPeak: peaks,
        uRise: rises,
      }
    : {};
  const paintUniforms = { uSeed: seed, uStep: step, uMix: mix, uEye: eye, ...mapUniforms };
  const slopeStep = (size) => max(0.0011, (1.5708 / size) * 1.15);

  const lift = recipe.gas ? 0 : (spec.lift ?? recipe.lift);
  let base = null;
  let redAt = null;
  let gone = false;
  /** the ground as it looks from afar. Resolves when it is there and nobody can swim through its mountains any more */
  async function paint() {
    await prepareCube(paintCode(recipeId));
    if (gone) return;
    step.value = slopeStep(BASE_SIZE);
    base = paintCube(BASE_SIZE, paintCode(recipeId), { uniforms: paintUniforms });
    uniforms.uBase.value = uniforms.uSharp.value = base.texture;
    if (lift > 0) redAt = await readHeights(base.target, BASE_SIZE);
  }

  const air = spec.air === null ? null : { height: 0.016, thick: 1, ...(spec.air ?? {}) };
  const airColour = linear(air?.colour ?? spec.glow ?? '#8899cc');
  const cloudKind = spec.clouds === null || !recipe.clouds ? 0 : { noise: 1, mask: 2, map: 3 }[recipe.clouds];
  const uniforms = {
    ...paintUniforms,
    uBase: { value: smooth },
    uSharp: { value: smooth },
    uSharpen: { value: 0 },
    uSizes: { value: new THREE.Vector2(BASE_SIZE, SHARP_SIZE) },
    uLift: { value: lift },
    uInk: { value: spec.ink.map(linear) },
    uR: { value: R },
    uFine: { value: R / 1200 },
    uCtr: { value: position },
    uWake: { value: 0 },
    uHum: { value: 0 },
    uDir: { value: v3(0, 1, 0) },
    uAir: { value: airColour },
    uAirH: { value: air?.height ?? 0.01 },
    // how strongly the air scatters each colour: 1 is a sky you can still see the stars through
    uAirK: { value: airColour.clone().multiplyScalar((0.13 * (air?.thick ?? 0)) / (air?.height ?? 1)) },
    uPole: { value: new THREE.Matrix3() },
    uPow: { value: 1.6 },
    uGap: { value: 1 / 40 },
    uCloud: { value: (spec.clouds?.height ?? 0.009) + max(lift, 0) * 0.8 },
    uCover: { value: spec.clouds?.cover ?? recipe.cover ?? 0.4 },
    uCloudTone: { value: linear(spec.clouds?.colour ?? '#f2ecf4') },
    uKind: { value: new THREE.Vector4(...[0, 1, 2, 3].map((k) => (k === (spec.clouds?.kind ?? (spec.seed ?? 1) % 4) ? 1 : 0))) },
    uWeather: weather,
    uDrift: { value: new THREE.Matrix3() },
    // on the ground the light of the sun is less red than in space, otherwise every world would be pink
    uSunlight: {
      value: spec.light
        ? v3(...spec.light)
        : shared.uSunlight.value
            .clone()
            .lerp(v3(2.35, 2.0, 1.85), 0.62)
            .multiplyScalar(0.74),
    },
    ...(spec.ring ? ringUniforms(spec.ring, R, position, tilt) : {}),
  };
  const defines = { CLOUDS: cloudKind, AIR_STEPS: byTier(5, 7, 8), SHADOW_STEPS: byTier(0, 5, 6) };
  if (!recipe.gas) defines.SOLID_GROUND = 1;
  if (recipe.sea) defines.SEA = 1;
  if (air) defines.AIR = 1;
  if (spec.ring) defines.RINGS = 1;

  const { near, far, shell } = getDomes();
  const ground = add(
    new THREE.Mesh(
      far,
      createMaterial({
        uniforms,
        defines,
        vs: groundVertex,
        fs: groundFragment(recipe, { map: isMap, rings: !!spec.ring, clouds: cloudKind > 0, air: !!air }),
      }),
    ),
    0,
    holder,
  );
  let clouds = null;
  if (cloudKind)
    clouds = add(
      new THREE.Mesh(
        far,
        createMaterial({
          ...VEIL,
          uniforms,
          defines,
          side: THREE.DoubleSide,
          // from far away the clouds and the ground below have the same depth, as far as the graphics card can tell. Clouds win
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -24,
          vs: cloudVertex,
          fs: cloudFragment({ map: isMap }),
        }),
      ),
      3,
      holder,
    );
  let sky = null;
  if (air) {
    sky = add(
      new THREE.Mesh(
        shell,
        createMaterial({
          ...VEIL,
          uniforms,
          defines: { AIR_STEPS: byTier(5, 7, 8) },
          side: THREE.BackSide,
          vs: airVertex,
          fs: airFragment,
        }),
      ),
      2,
      holder,
    );
    sky.scale.setScalar(R * (1 + 6.5 * air.height) * 1.004);
  }
  const rings = spec.ring ? createRings(spec.ring, { radius: R, position, tilt, uniforms, parent }) : null;

  const body = {
    id: spec.id,
    name: spec.name,
    index: 0,
    position,
    radius: R,
    axis: v3(0, 1, 0).applyQuaternion(tilt), // toward its north pole
    kind: spec.kind ?? (recipe.gas && R > 1800 * GROWTH ? 'giant' : 'planet'),
    air: airColour,
    gloss: spec.line ?? '',
    facts: spec.facts ?? [],
    main: !!spec.main,
    sleeps: spec.sleeps !== false,
    wake: awake ? 1 : 0,
    awake,
    hum: 0,
    wakeFrom: v3(0, 1, 0),
    highest: max(0, lift * R),
    ring: rings && { inner: rings.inner, outer: rings.outer, axis: rings.axis },
    spec,
    uniforms,
    ground(p) {
      if (!redAt) return 0;
      const red = redAt(local.copy(p).sub(position).applyQuaternion(inverse.copy(holder.quaternion).invert()));
      const y = red * 2 - 1;
      const h = Math.sign(y) * abs(y) ** 1.25 * lift * R; // the same as lifted() above
      return recipe.sea ? max(0, h) : h;
    },
    paint,
    update,
    stream,
    finish,
    dispose,
  };

  /* ---------- a sharper surface for the world you approach ---------- */
  let sharp = null;
  let bigMaps = null;
  let wanted = false;
  /** how strongly this world needs a sharp surface: distance to the ground in radii */
  function stream(altitude, allowed) {
    wanted = allowed && !!base && altitude < SHARPEN_WITHIN;
    if (wanted && !sharp) {
      if (isMap && !bigMaps) return loadBigMaps();
      if (isMap && !bigMaps.ready) return;
      sharp = startCube(SHARP_SIZE, paintCode(recipeId), { uniforms: paintUniforms, tiles: SHARP_TILES });
    }
    if (!wanted && sharp && altitude > SHARPEN_WITHIN * 1.35) dropSharp();
  }
  function paintSome(pieces) {
    if (!sharp || sharp.done) return;
    step.value = slopeStep(SHARP_SIZE);
    if (sharp.step(pieces)) uniforms.uSharp.value = sharp.texture;
  }
  function dropSharp() {
    uniforms.uSharpen.value = 0;
    uniforms.uSharp.value = base.texture;
    sharp?.dispose();
    sharp = null;
    if (!bigMaps) return;
    bigMaps.dropped = true;
    uniforms.uMap.value = maps.colour;
    uniforms.uExtra.value = maps.extra;
    uniforms.uNight.value = maps.night;
    bigMaps.list.forEach((t) => t.dispose());
    bigMaps = null;
  }
  async function loadBigMaps() {
    const job = (bigMaps = { ready: false, dropped: false, list: [] });
    const width = min(MAP_WIDTH, MAP_WIDTHS[spec.map] ?? 4096);
    const load = async (name, isColour, slot) => {
      if (!name) return;
      const texture = await loadMap(name, width, isColour);
      if (job.dropped) return texture.dispose();
      job.list.push(texture);
      renderer.initTexture(texture);
      uniforms[slot].value = texture;
    };
    try {
      await load(spec.map, true, 'uMap');
      await load(spec.extraMap, false, 'uExtra');
      await load(spec.nightMap, true, 'uNight');
    } catch {
      /* the small ones stay */
    }
    job.ready = true;
  }
  /** paints everything at once, for tests and pictures. faces: only some sides of the cube */
  async function finish(faces) {
    if (!base) await paint();
    if (isMap && !bigMaps) await loadBigMaps();
    sharp ??= startCube(SHARP_SIZE, paintCode(recipeId), { uniforms: paintUniforms, tiles: SHARP_TILES, faces });
    paintSome(Infinity);
    uniforms.uSharpen.value = 1;
  }

  let asleep = !awake;
  function update(dt, eyeAt, time) {
    angle += turnsPerSecond * dt * (recipeId === 'eyeball' ? 0 : 1);
    holder.quaternion.copy(tilt).multiply(spinning.setFromAxisAngle(Y, angle));
    holder.updateMatrixWorld();
    local.copy(eyeAt).sub(position);
    const distance = local.length();
    local.applyQuaternion(inverse.copy(holder.quaternion).invert());
    // the wave of colour starts where the song hit the ground, and that place turns with the planet
    if (body.wake <= 0) asleep = true;
    else if (asleep) {
      uniforms.uDir.value.copy(body.wakeFrom).applyQuaternion(inverse).normalize();
      asleep = false;
    }
    uniforms.uWake.value = body.sleeps ? body.wake : 1;
    uniforms.uHum.value = body.hum;
    uniforms.uDrift.value.setFromMatrix4(
      turned.makeRotationFromEuler(tumble.set((spec.seed ?? 1) * 1.3, (spec.seed ?? 1) * 2.1 + time * 0.0011, 0)),
    );

    const isNear = distance < R * 7;
    const mesh = isNear ? near : far;
    ground.geometry = mesh;
    if (clouds) {
      clouds.geometry = mesh;
      clouds.visible = uniforms.uWake.value > 0;
      // the lower side is seen first when you are below, so it has to be drawn on the right side of the air
      clouds.renderOrder = distance < R * (1 + uniforms.uCloud.value) ? 1 : 3;
    }
    uniforms.uGap.value = 1 / mesh.rings;
    // from afar the mountains are drawn lower, so that a planet looks large and round and not like a potato
    uniforms.uLift.value = lift * lerp(1, 0.4, smoothstep(0.5, 2.6, distance / R - 1));
    // turn the pole to the camera and crowd the rings up to the horizon
    local.normalize();
    side.crossVectors(abs(local.y) > 0.98 ? over.set(1, 0, 0) : Y, local).normalize();
    over.crossVectors(local, side);
    uniforms.uPole.value.set(side.x, over.x, local.x, side.y, over.y, local.y, side.z, over.z, local.z);
    const horizon = acos(clamp(R / max(distance, R * 1.0005), 0, 1));
    const reach = min(horizon + sqrt(max(lift, 0.004) * 2) + 0.03, 1.95);
    uniforms.uPow.value = clamp(log(reach / PI) / log(0.74), 1, 9);

    if (sharp && !sharp.done) paintSome(PIECES_PER_FRAME);
    if (sharp?.done && uniforms.uSharpen.value < 1) uniforms.uSharpen.value = min(1, uniforms.uSharpen.value + dt * 0.8);
    rings?.update(dt, eyeAt, distance);
  }

  function dispose() {
    gone = true;
    if (base) dropSharp();
    base?.dispose();
    [maps.colour, maps.extra, maps.night].forEach((t) => t && t !== blank && t.dispose());
    for (const mesh of [ground, clouds, sky]) mesh?.material.dispose();
    rings?.dispose();
    parent.remove(holder);
  }
  return body;
}

/** how much air is around something at p: 0 in space, 1 at the ground */
export const airAt = (body, p) => {
  if (body.kind === 'star' || body.spec.air === null) return 0;
  const height = body.spec.air?.height ?? 0.016;
  return clamp(1 - (p.distanceTo(body.position) / body.radius - 1) / (height * 3));
};
