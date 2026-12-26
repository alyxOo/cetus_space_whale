// The nebulae. The pass in post.js marches along each ray through what stands in GAS, and gasAt() answers the same question for one place on the
// processor side. One formula makes all of them, and what each kind looks like are the numbers in data/nebulae.js. Here x is a place inside a
// nebula, seen from its heart and counted in its radius, r is how far it is from its middle, and n are the four noises there.
import { DataTexture, FloatType, NearestFilter, RGBAFormat, Vector4 } from 'three';
import { abs, clamp, hypot, linear, max, min, smoothstep, sqrt, v3 } from '../core/math.js';
import { BEFORE_DARK } from './material.js';
import { noiseAt } from './noise.js';

/** @typedef {import('../data/nebulae.js').Nebula} Nebula */

const MOST = 8; // in one sky
const ENDS = [0.72, 0.99]; // radii: from here to there everything fades away, whatever kind it is
const RAYS = 0.25; // radii from the heart. Closer to it the columns do not get any thinner
const DENTS = 0.6; // how much the middling noise dents the outline of the dust
const STEEP = [2.2, 5.4].map((x) => x.toFixed(1)); // so much the coarse and the fine noise change on their way through one tile
const FULLEST = 1.5; // so much gas a lump has at most
/**
 * Two hollows, counted in how wide they are. beside: so far from the heart are their middles. size: squared, right there. opens: so much more of that with every
 * step toward the back, so that one still sees through who does not stand right before them. less: so much gas is missing in there, and that is more than there
 * is. The noises tear at their edges
 */
const HOLLOW = { beside: 1.6, size: 1.8, opens: 0.3, less: 1.1 };
const NO_DUST = { from: -9, grows: 0, lumps: [0, 0, 0, 0], reach: 1, sharp: 1, opaque: 0, skin: 0, rim: '#000000', burns: 0 };

/* ================= the numbers of each nebula ================= */
/**
 * What takes a place to where the hollows lie: x and z to how far it is beside the heart, y and how far it is toward the front to how high it is there
 * @param {import('../data/nebulae.js').Hollows} hollows
 */
function readHollows({ toward: [x, y, z], wide, high }) {
  const flat = hypot(x, z);
  const far = hypot(flat, y);
  return [z / flat / wide, -x / flat / wide, flat / far / high, ((-y / far) * wide) / high];
}
/**
 * a row of the table for each nebula, with four numbers in each of these columns. The shader reads them by the same names @type {Record<string,
 * (look: any) => number[]>}
 */
const COLUMNS = {
  gAxis: ({ axis, comb = 0 }) => [...axis, comb],
  gSeed: ({ seed, rays = 0 }) => [...seed, rays],
  gGrain: ({ grain, wobble = 0 }) => [...grain, wobble],
  gForm: ({ waist, thin }) => [...(waist ? [1, ...waist] : [0, 1, 0]), thin ? 1 : 0],
  gShells: ({ shells: [a, b] }) => [a[0], 1 / a[1], b[0], 1 / b[1]],
  gBright: ({ shells: [a, b], weave, dust }) => [a[2], b[2], weave.opaque, dust.opaque],
  gLumps: ({ weave }) => weave.lumps,
  gThreads: ({ weave }) => weave.threads ?? [0, 0, 0, 0],
  gWeave: ({ weave, dust }) => [weave.full, weave.plain ?? 1, dust.skin, dust.isBehind ? 1 : 0],
  gDust: ({ dust }) => [dust.from, dust.grows, dust.sharp, dust.reach],
  gDustLumps: ({ dust }) => dust.lumps,
  gHollow: ({ hollow }) => hollow,
  gHue: ({ hue }) => hue,
  gInk0: ({ ink, light }) => [...ink[0], light[0]],
  gInk1: ({ ink, light }) => [...ink[1], light[1]],
  gInk2: ({ ink, light }) => [...ink[2], light[2]],
  gRim: ({ dust }) => [...dust.rim, dust.burns],
  // the most dust there can be at the heart
  gHeart: ({ heart, dust }) => [...heart, dust.from + 0.33 * dust.lumps.reduce((sum, lump) => sum + abs(lump), 0)],
};
const NAMES = Object.keys(COLUMNS);
const WIDE = NAMES.length;
/** what only some of them have is only read for those. The others get zeros */
const SELDOM = { 'gWeave.y<1.': ['gThreads'], 'gBright.w>0.': ['gDust', 'gDustLumps', 'gRim'] };

const known = new WeakMap(); // what has been worked out for a nebula
/** its look with colours in linear light and an axis of length 1, and its row of the table @param {Nebula} nebula */
function read(nebula) {
  if (known.has(nebula)) return known.get(nebula);
  const { look } = nebula;
  const dust = { ...NO_DUST, ...look.dust };
  const full = {
    ...look,
    axis: v3(...(look.axis ?? [0, 1, 0])).normalize(),
    heart: v3(...(look.heart ?? [0, 0, 0])),
    ink: look.ink.map(linear),
    dust: { ...dust, rim: linear(dust.rim) },
    hollow: look.hollows ? readHollows(look.hollows) : [0, 0, 0, 0], // there is nothing at 0
  };
  const row = Object.values(COLUMNS).flatMap((column) => column(full));
  known.set(nebula, { look: full, row });
  return known.get(nebula);
}

/* ================= the shader ================= */
const table = new DataTexture(new Float32Array(WIDE * MOST * 4), WIDE, MOST, RGBAFormat, FloatType);
table.minFilter = table.magFilter = NearestFilter;
const from = v3();
const list = () => ({ value: Array.from({ length: MOST }, () => new Vector4()) });
export const gasUniforms = {
  uGasCount: { value: 0 },
  uGasAt: list(), // from the eye to its middle, and its radius
  uGasLong: list(), // how long it is along x, y and z, and its row in the table
  uGasLook: { value: table },
};

/**
 * Dust hides whatever lies behind it, and so it would also swallow every light before it, because light leaves no distance in the picture. So the
 * shaders of small lights ask whether a dark nebula lies behind them, see LAMP in material.js. It is the closest one that is meant. Call this
 * before the world is drawn
 * Returns how deep the eye is in such a nebula, 0..1. No light of the sun gets in there
 * @param {Nebula[]} clouds @param {import('three').PerspectiveCamera} camera @param {{ width: number, height: number }} picture
 */
export function lightBefore(clouds, camera, { width, height }) {
  let least = Infinity;
  let shade = 0;
  BEFORE_DARK.uDark.value.set(0, 0, 0, 2); // nothing lies in a direction whose cosine is 2
  for (const cloud of clouds) {
    const { look, position, radius } = cloud;
    const far = position.distanceTo(camera.position);
    if (!look.dust?.isBehind || far > least) continue;
    least = far;
    shade = far < radius * 2 ? gasAt([cloud], camera.position) : 0;
    from.copy(position).applyMatrix4(camera.matrixWorldInverse).normalize();
    BEFORE_DARK.uDark.value.set(from.x, from.y, from.z, far > radius ? sqrt(1 - (radius / far) ** 2) : -1);
  }
  const { elements: e } = camera.projectionMatrix;
  BEFORE_DARK.uLens.value.set(2 / (e[0] * width), 2 / (e[5] * height), (1 - e[8]) / e[0], (1 - e[9]) / e[5]);
  return shade;
}

let shown = null;
/** @param {Nebula[]} clouds @param {import('three').Vector3} eye */
export function showClouds(clouds, eye) {
  if (clouds.length && clouds !== shown) {
    clouds.forEach((cloud, row) => table.image.data.set(read(cloud).row, row * WIDE * 4));
    table.needsUpdate = true;
    shown = clouds;
  }
  // the closest one first
  const near = clouds
    .map((cloud, row) => ({ cloud, row, far: cloud.position.distanceTo(eye) - cloud.radius }))
    .sort((a, b) => a.far - b.far)
    .slice(0, MOST);
  gasUniforms.uGasCount.value = near.length;
  near.forEach(({ cloud: { position, radius, stretch }, row }, i) => {
    from.subVectors(position, eye);
    gasUniforms.uGasAt.value[i].set(from.x, from.y, from.z, radius);
    gasUniforms.uGasLong.value[i].set(stretch[0], stretch[1], stretch[2], row);
  });
}

const isSeldom = (name) => Object.values(SELDOM).flat().includes(name);
const fetching = (name) => `${name}=texelFetch(uGasLook,ivec2(${NAMES.indexOf(name)},row),0);`;
/**
 * GLSL. takeGas(row) reads the numbers of a nebula, and gasAt(q) is the function below: how thick it is at q, seen from its middle and counted in
 * its radius. The others are the parts of that formula
 */
export const GAS_AT = `
  uniform sampler2D uGasLook;
  vec4 ${NAMES.join()};
  void takeGas(int row){
    ${NAMES.map((name) => (isSeldom(name) ? `${name}=vec4(0.);` : fetching(name))).join('\n  ')}
    ${Object.entries(SELDOM)
      .map(([when, names]) => `if(${when}){${names.map(fetching).join('')}}`)
      .join('\n  ')}
  }
  // how far it is from the heart. In an hourglass its wall is at 1
  float gasFar(vec3 x){
    float h=dot(x,gAxis.xyz);
    h*=h;
    return sqrt(max(dot(x,x)-gForm.x*h,0.)/(gForm.y+gForm.z*h));
  }
  vec4 gasNoise(vec3 x){
    vec3 p=x-gAxis.xyz*(dot(x,gAxis.xyz)*gAxis.w),v=p/max(length(x),${RAYS}),w=mix(p,v,max(gSeed.w-1.,0.));
    vec2 a=VOL(mix(p,v,min(gSeed.w,1.))*gGrain.x+gSeed.xyz).rg,b=VOL(w*gGrain.y+a.r*.21+gSeed.yzx).rg;
    return vec4(a.r,b.g,VOL(w*gGrain.z+b.g*.3+gSeed.zxy).g,b.r)-.5;
  }
  // blur: how much the coarse and the fine noise change on the way that is looked at. No thread is drawn finer than that, but fainter
  float gasWeave(vec3 x,vec4 n,vec2 blur){
    vec2 soft=1./(1.+gThreads.xz*blur),line=max(1.-abs(n.xy)*gThreads.xz*soft,0.);
    // beside the heart and toward the front, and from there to the middle of the closer hollow
    vec2 at=vec2(dot(x.xz,gHollow.xy),dot(x.xz,vec2(-gHollow.y,gHollow.x))),
      off=vec2(abs(at.x)-${HOLLOW.beside},x.y*gHollow.z+at.y*gHollow.w)+n.wy;
    float less=max(${HOLLOW.size}-at.y*${HOLLOW.opens}-dot(off,off),0.)*${HOLLOW.less};
    return clamp(gWeave.x+dot(n,gLumps)-less,0.,${FULLEST})*(gWeave.y+dot(line*line,gThreads.yw*soft));
  }
  // above 0 there is dust, from 1 on nothing else
  float gasDust(vec4 n,float s,float r){
    return min(gDust.x+gDust.y*s+dot(n,gDustLumps),gDust.w-r+n.w*${DENTS})*gDust.z;
  }
  // a bell curve, and the sum of it from its middle to here
  vec2 gasBell(vec2 x){
    vec2 m=inversesqrt(1.+x*x);
    return m*m*m;
  }
  vec2 gasSum(vec2 x){return x*inversesqrt(1.+x*x);}
  // how much there is of both shells on a way from s0 to s1
  vec2 gasShells(float s0,float s1){
    vec2 a=(vec2(s0)-gShells.xz)*gShells.yw,b=(vec2(s1)-gShells.xz)*gShells.yw,d=b-a,level=vec2(lessThan(abs(d),vec2(.02)));
    return mix((gasSum(b)-gasSum(a))/(d+level),gasBell((a+b)*.5),level);
  }
  float gasEnd(float r){
    return 1.-smoothstep(${ENDS[0].toFixed(3)},${ENDS[1].toFixed(3)},r);
  }
  float gasAt(vec3 q){
    float r=length(q);
    if(r>=${ENDS[1].toFixed(3)})return 0.;
    vec3 x=q-gHeart.xyz;
    vec4 n=gasNoise(x);
    float s=gasFar(x)+gGrain.w*n.x,g=gasWeave(x,n,vec2(0.))*dot(gasShells(s,s),gBright.xy);
    return clamp(max(g,clamp(gasDust(n,s,r),0.,1.))*gasEnd(r),0.,1.);
  }`;

/**
 * GLSL: clouds(rd, far, j, hole, left, C, T) goes along a ray from the eye until `far` units away. j: 0 to 1, where the first step ends. Farther
 * away than `hole` only the share `left` of it is seen. It adds the light to C and takes from T what does not come through.
 * There are only a few steps, longer than a thread or an edge is wide. So each step asks for what lies on the whole way from its beginning to its
 * end, as if everything changed evenly in between, and not only for one place
 */
export const GAS = `
  uniform int uGasCount;
  uniform vec4 uGasAt[${MOST}],uGasLong[${MOST}];
  ${GAS_AT}
  // how much dust there is on a way on which gasDust() goes from u0 to u1, and how much light of its edge, which is brightest where the ray runs
  // along it
  vec2 gasEdge(float u0,float u1,float span){
    vec2 u=vec2(u0,u1),c=clamp(u,0.,1.),up=c*c*.5+max(u-1.,0.),x=(u+.1)/.8,glow=gasSum(x)*.8;
    float d=u1-u0,level=step(abs(d),.02),steep=d*.05/span;
    return mix(vec2(up.y-up.x,glow.y-glow.x)/(d+level),vec2(c.y,gasBell(x).y),level)*vec2(1.,1./(1.+steep*steep));
  }
  void clouds(vec3 rd,float far,float j,float hole,float left,inout vec3 C,inout float T){
    for(int i=0;i<uGasCount;i++){
      if(T<.03)return;
      // where the ray comes into the ball and where it leaves it
      float R=uGasAt[i].w;
      vec3 k=1./(uGasLong[i].xyz*R),o=-uGasAt[i].xyz*k,d=rd*k;
      float A=dot(d,d),B=dot(o,d),D=B*B-A*(dot(o,o)-1.);
      if(D<=0.)continue;
      D=sqrt(D);
      float t0=max((-B-D)/A,0.),t1=min((-B+D)/A,far);
      if(t1<=t0)continue;
      takeGas(int(uGasLong[i].w));
      vec3 y=o-gHeart.xyz;
      float dt=(t1-t0)/(uSteps-1.),before=1./(R*.16-12.),e0=t0,s0=gasFar(y+d*t0),u0=0.,aura=0.;
      float ahead=pow(max(dot(rd,normalize(uSunP-uCam-uGasAt[i].xyz)),0.),6.);
      bool fresh=true;
      for(float m=0.;m<uSteps;m++){
        float e1=min(t0+dt*(m+j),t1),span=(e1-e0)/R;
        if(span<1e-5)continue;
        float s1=gasFar(y+d*e1),low=min(s0,s1),high=max(s0,s1);
        // nobody has to ask the noise where there can be nothing
        vec2 off=(max(low-gShells.xz,gShells.xz-high)-gGrain.w*.33)*gShells.yw;
        if(min(off.x,off.y)>4.&&gHeart.w+max(gDust.y*low,gDust.y*high)<-.1){
          e0=e1;
          s0=s1;
          fresh=true;
          continue;
        }
        // it looks in the middle of the step, or where that crosses the first shell
        float ds=s1-s0,f=mix(.5,clamp((gShells.x-s0)/(abs(ds)<1e-4?1e-4:ds),0.,1.),gForm.w),t=mix(e0,e1,f),seen=t>hole?left:1.;
        if(seen<.004)break;
        vec3 x=y+d*t;
        vec4 n=gasNoise(x);
        float r=length(o+d*t),dent=gGrain.w*n.x,s=mix(s0,s1,f)+dent,close=clamp((t-12.)*before,0.,1.),edge=gasEnd(r)*close*close*(3.-2.*close);
        // right where it crosses the shell the place is exact. Beside that, and where the ray runs along the shell, it may lie anywhere
        // within the step
        float along=sqrt(max(span*span-ds*ds,0.))/max(length(x),${RAYS}),graze=1./(1.+abs(ds)*gShells.y);
        vec2 blur=along*(f>0.&&f<1.?graze*graze:1.)*vec2(${STEEP.join()})*gGrain.xy;
        float g=gasWeave(x,n,blur)*dot(gasShells(s0+dent,s1+dent),gBright.xy)*edge,du=0.;
        vec2 dust=vec2(0.);
        if(gBright.w>0.){
          float u1=gasDust(n,s,r);
          if(!fresh)du=u1-u0;
          dust=gasEdge(u1-du,u1,span)*edge;
          u0=u1;
        }
        e0=e1;
        s0=s1;
        fresh=false;
        if(g+dust.x+dust.y<.002)continue;
        // what lies before the dust in this step is seen in full, what lies behind it is not
        float thick=(g*gBright.z+dust.x*gBright.w)*span,pass=exp(-thick),mixed=thick>.001?(1.-pass)/thick:1.;
        float open=mix(pass,1.,clamp(.5+.5*du,0.,1.)),light=gInk0.w+gInk1.w/(1.+gInk2.w*dot(x,x));
        float h=2.*clamp(gHue.x+gHue.y*s+gHue.z*n.x+gHue.w*n.w,0.,1.);
        vec3 e=mix(mix(gInk0.rgb,gInk1.rgb,min(h,1.)),gInk2.rgb,max(h-1.,0.))*g*light*mix(open,mixed,dust.x);
        e+=gRim.rgb*dust.y*gRim.w*(1.-gWeave.w)*light*open+gInk2.rgb*dust.x*gWeave.z*max(.5+2.*n.w+n.y,0.)*mixed;
        C+=T*seen*span*e;
        T*=1.-seen*(1.-pass);
        aura+=dust.y*span*seen;
        if(T<.02)break;
      }
      // an edge that is lit from behind shines wherever anything comes through
      C+=T*gRim.rgb*aura*gRim.w*gWeave.w*(.35+3.*ahead);
    }
  }`;

/**
 * A black hole stands in a picture of its own, which hides all that lies behind it, gas as well, and melts away toward its rim. See
 * world/phenomena/galaxy/black-hole.js. GLSL: hidden(miss, ahead, far), 0..1, how much of that picture a ray meets. It passes the middle at
 * `miss`, `ahead` units away from the eye, which is `far` from the middle. All of them count in radii of the picture. Below 0 the middle lies
 * behind you, and nothing of it is in the way
 */
export const HIDDEN =
  'float hidden(float miss,float ahead,float far){return (1.-smoothstep(.42,.97,miss))*(far<1.?smoothstep(-.042,.293,ahead):step(0.,ahead));}';

/* ================= the same on the processor side, for one place ================= */
const x = v3();
const p = v3();
const ray = v3();
const at = v3();
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const bell = (far, [middle, wide]) => (1 + ((far - middle) / wide) ** 2) ** -1.5;

function farFromHeart({ axis, waist }) {
  const h = x.dot(axis) ** 2;
  return waist ? sqrt(max(0, x.lengthSq() - h) / (waist[0] + waist[1] * h)) : x.length();
}
function noisesOf({ axis, comb = 0, rays = 0, grain, seed: [a, b, c] }) {
  p.copy(x).addScaledVector(axis, -x.dot(axis) * comb);
  ray.copy(p).divideScalar(max(x.length(), RAYS));
  at.lerpVectors(p, ray, min(rays, 1)).multiplyScalar(grain[0]);
  const coarse = noiseAt(at.x + a, at.y + b, at.z + c);
  p.lerp(ray, max(rays - 1, 0));
  at.copy(p)
    .multiplyScalar(grain[1])
    .addScalar(coarse * 0.21);
  const [fine, middling] = [1, 0].map((channel) => noiseAt(at.x + b, at.y + c, at.z + a, channel));
  at.copy(p)
    .multiplyScalar(grain[2])
    .addScalar(fine * 0.3);
  return [coarse, fine, noiseAt(at.x + c, at.y + a, at.z + b, 1), middling].map((noise) => noise - 0.5);
}
function missingAt([right, back, up, leans], n) {
  const front = x.z * right - x.x * back;
  const aside = abs(x.x * right + x.z * back) - HOLLOW.beside + n[3];
  const above = x.y * up + front * leans + n[1];
  return max(0, HOLLOW.size - front * HOLLOW.opens - aside ** 2 - above ** 2) * HOLLOW.less;
}
function weaveOf({ weave: { full, lumps, plain = 1, threads: [a, strong, b, stronger] = [0, 0, 0, 0] }, hollow }, n) {
  const line = (noise, fine) => max(0, 1 - abs(noise) * fine) ** 2;
  return clamp(full + dot4(lumps, n) - missingAt(hollow, n), 0, FULLEST) * (plain + line(n[0], a) * strong + line(n[1], b) * stronger);
}
const dustOf = ({ from: first, grows, lumps, reach, sharp }, n, s, r) =>
  clamp(min(first + grows * s + dot4(lumps, n), reach - r + n[3] * DENTS) * sharp);

/** how thick it is at p, 0..1: the gas as bright as it is, or the dust @param {Nebula[]} clouds */
export function gasAt(clouds, place) {
  let thickest = 0;
  for (const cloud of clouds) {
    const { position, radius, stretch } = cloud;
    x.subVectors(place, position).divideScalar(radius);
    x.set(x.x / stretch[0], x.y / stretch[1], x.z / stretch[2]);
    const r = x.length();
    if (r >= ENDS[1]) continue;
    const { look } = read(cloud);
    x.sub(look.heart);
    const n = noisesOf(look);
    const s = farFromHeart(look) + (look.wobble ?? 0) * n[0];
    const gas = weaveOf(look, n) * look.shells.reduce((sum, shell) => sum + shell[2] * bell(s, shell), 0);
    thickest = max(thickest, clamp(max(gas, dustOf(look.dust, n, s, r)) * (1 - smoothstep(...ENDS, r))));
  }
  return thickest;
}
