// What stays behind for a while on the ground or on the water around the eye, where somebody has touched it: furrows, cracks, foam and embers. And the shadow of
// the animal that you are, for only that shows how close to the ground it is.
//
// All marks are drawn into one map that lies around the eye and moves along with it. It shows every place, however far away, but the closer to the eye the finer.
// The marks themselves are kept as directions in the space of their world, so they turn with it.
import * as THREE from 'three';
import { abs, max, min, smoothstep, v3 } from '../../core/math.js';
import { compile } from '../../render/bake.js';
import { createMaterial, instanced, quad } from '../../render/material.js';
import { byTier, renderer, shared } from '../../render/stage.js';

/** furrow: a dent with a rim. crack: in ice, crystal and salt. foam: on water. ember: it glows and cools down. scratch: white lines, on what nobody gets into.
 * wake: on the ground of a star, where the heat wells up behind a body. It grows wider while it closes, see star/ground.js
 * @typedef {'furrow' | 'crack' | 'foam' | 'ember' | 'scratch' | 'wake'} Mark */
const KINDS = /** @type {Mark[]} */ (['furrow', 'crack', 'foam', 'ember', 'scratch', 'wake']);
const LASTS = { furrow: 75, crack: 90, foam: 9, ember: 7, scratch: 60, wake: 8 }; // seconds until nothing is left of it
const FINE = 46; // units for a humpback. So far from the eye the map is half as fine as right below it
const DEEP = 0.95; // units for a humpback, the deepest dent that the map can hold
const SEEN = 1500; // units for a humpback, as far as marks are drawn
const MOVED = 3; // units for a humpback. When the eye is so much farther on, the map is drawn anew
const AGED = 0.15; // seconds, and it is drawn anew as well, for marks fade
const LIMBS = 5; // ellipsoids that throw the shadow of an animal: its trunk, the root of its tail, both side fins and the tail
const THROWN = 90; // units for a humpback, as high as an animal may be so that its shadow is still seen

/** how each ground takes a furrow: how dark its floor is, how bright its rim, how smooth it gets, and how much light it throws back */
const LOOKS = {
  sand: [0.68, 1.16, 0.9, 0],
  snow: [0.8, 1.08, 0.85, 0.3],
  gas: [0.8, 1.08, 0.85, 0.3], // the frozen clouds of a giant that sleeps
  dust: [0.56, 1.12, 0.85, 0],
  ash: [0.42, 0.9, 0.7, 0],
  salt: [1.25, 1.35, 0.2, 0],
  earth: [0.5, 0.75, 0.4, 0],
  leaves: [0.42, 0.8, 0.5, 0],
  metal: [1, 1, 0.5, 0.9],
  ice: [1, 1.1, 0.5, 0.3],
  crystal: [1, 1.1, 0.5, 0.3],
};

/* ---------- how the ground shows them ---------- */

const head = `
uniform sampler2D uMarks;uniform vec4 uMarkMid,uMarkLook;uniform vec3 uMarkSide,uMarkOver,uMarkCtr;uniform float uMarkFar,uMarkDeep;
uniform vec4 uLimb[${LIMBS}],uLimbAxis[${LIMBS}];uniform float uShade;
vec4 markAt(vec2 q){return textureLod(uMarks,q/(length(q)+uMarkMid.w)*.5+.5,0.);}
// how high the ground stands there because of the marks, in units
float heaped(vec4 k){return (k.g*.62*(1.-k.r)-k.r-k.b*.16)*uMarkDeep;}
// x: how much light of the sun gets past the animal to w, y: how open the sky is above it. L: toward the sun. Every limb is an ellipsoid. The farther away it is, the
// softer its edge
vec2 pastLimbs(vec3 w,vec3 L){
  vec2 light=vec2(1.);
  for(int i=0;i<${LIMBS};i++){
    // shorter along its axis, until it is a ball
    vec3 o=w-uLimb[i].xyz,a=uLimbAxis[i].xyz;float r=uLimb[i].w,k=1.-r/uLimbAxis[i].w;
    vec3 p=(o-a*dot(o,a)*k)/r,d=(L-a*dot(L,a)*k)/r;
    float t=max(-dot(p,d)/dot(d,d),0.),miss=length(p+d*t),soft=.12+.03*t/r;
    light.x*=1.-smoothstep(1.+soft,max(1.-soft*1.6,0.),miss)*(1.-smoothstep(.5,1.,t/(uShade*.5)));
    light.y*=mix(.42,1.,smoothstep(.9,2.4,length(p)));
  }
  return light;
}`;

const code = `
  if(far<max(uMarkFar,uShade)&&distance(uCtr,uMarkCtr)<1.){
    // where this is in units beside the eye, and which way the sun stands
    vec2 q=vec2(dot(P,uMarkSide),dot(P,uMarkOver))*uR,sun=vec2(dot(Lo,uMarkSide),dot(Lo,uMarkOver));
    if(far<uShade){
      vec2 light=pastLimbs(vec3(q,(dot(P,uMarkMid.xyz)-1.+(uUnder>.5?solid(m.r):lifted(m.r)))*uR),vec3(sun,dot(Lo,uMarkMid.xyz)));
      shade*=light.x;alb*=light.y;
    }
    vec4 k=far<uMarkFar?markAt(q):vec4(0.);
#if defined(SEA)||defined(SHELL)
    // foam lies on the water, a furrow in the floor below it, and neither is seen from the other side
    if(uUnder>.5)k*=vec4(1.,1.,0.,0.);else if(wet>0.&&uWake>.5)k*=vec4(0.,0.,0.,1.);
#endif
    if(k.r+k.g+k.b+k.a>.006){
      vec3 Vl=transpose(mat3(modelMatrix))*V;vec2 eye=vec2(dot(Vl,uMarkSide),dot(Vl,uMarkOver))/max(dot(Vl,P),.22);
      float dim=1.-smoothstep(uMarkFar*.6,uMarkFar,far);
#if MARK_STEPS>0
      // the sight goes on into the furrow until it meets its wall
      if(far<uMarkFar*.12){
        float level=uMarkDeep*.5,step=uMarkDeep*1.5/float(MARK_STEPS),last=0.;vec2 at=q+eye*level;
        for(int i=0;i<MARK_STEPS;i++){
          float over=level-heaped(markAt(at));
          if(over<0.){float back=over/min(over-last,-1e-4);at+=eye*step*back;break;}
          last=over;level-=step;at-=eye*step;
        }
        q=at;k=markAt(q);
      }
#endif
      float e=max(uSize*.09,length(q)*.012),h=heaped(k);
      vec2 rise=vec2(heaped(markAt(q+vec2(e,0.)))-heaped(markAt(q-vec2(e,0.))),heaped(markAt(q+vec2(0.,e)))-heaped(markAt(q-vec2(0.,e))))/(2.*e);
      float floor=smoothstep(.10,.75,k.r)*dim,rim=k.g*(1.-k.r)*dim,lumps=VOL(P*uR*.21/uSize).g+VOL(P*uR*.57/uSize).g-1.;
      fine*=1.-floor*uMarkLook.z;
      alb*=mix(1.,uMarkLook.x,floor)*mix(1.,uMarkLook.y,smoothstep(.1,.7,rim))*(1.+lumps*(floor*.35+rim*.9));
      rough=mix(rough,.35,floor*uMarkLook.w);gloss=mix(gloss,1.6,floor*uMarkLook.w);
      fine+=(uMarkSide*(rise.x+lumps*rim*.5)+uMarkOver*(rise.y-lumps*rim*.5))*dim;
#if SHADOW_STEPS>0
      // its own walls throw shadows into it when the sun stands low
      float up=max(dot(Lo,P),.03),dark=0.;
      for(int i=1;i<=3;i++){float s=uMarkDeep*(.35+float(i*i)*.33);dark=max(dark,(heaped(markAt(q+sun*s))-h-up*s)/(uMarkDeep*.16+s*.05));}
      shade*=1.-clamp(dark,0.,.92)*dim;
#endif
      if(k.b>.02){
        // where skin has gone over it the ice is polished, and the rest of it is white
        float line=k.b+(VOL(P*uR*.9/uSize).g-.5)*.22,core=smoothstep(.62,.80,line)*dim,
          frost=smoothstep(.26,.55,line)*dim,polished=smoothstep(.06,.18,k.b)*(1.-smoothstep(.55,.65,k.b))*dim;
        alb*=mix(vec3(1.),vec3(.58,.76,.92),polished*.8);gloss=mix(gloss,1.4,polished);fine*=1.-.7*polished;
        alb=mix(alb,mix(vec3(.80,.86,.95),alb,.25),frost*.75);alb*=1.-core*.85;fine*=1.-core;
        rough=mix(rough,.25,frost);
        glow+=mix(uInk[4],uInk[3],.3)*(core*.9+frost*frost*.10)*(.12+.88*night)*uMarkLook.w*2.;
      }
      if(k.a>.01){
#if defined(SEA)||defined(SHELL)
        // bubbles that push each other leave a net of thin walls. Where there are many it closes, and below it the water is full of air
        vec3 at=P*uR/uSize;float a=VOL(at*.030+uT*.002).g,b=VOL(at*.071-uT*.003).g,c=VOL(at*.19+uT*.004).g,tiny=VOL(at*.83).g;
        float net=max(1.-abs(a*2.-1.)*4.2,.95-abs(b*2.-1.)*3.2),some=smoothstep(.02,.5,k.a);
        float lace=max(some*smoothstep(1.-k.a*.9,1.3-k.a*.6,net+(c-.5)*.8+k.a*.2),some*smoothstep(.74,1.10,k.a*1.12+(b-.5)*1.7+(c-.5)*1.1))*dim;
        alb=mix(alb,alb*1.6+vec3(.03,.10,.11),some*.7*dim);
        alb=mix(alb,vec3(.60,.66,.71)*(.42+.62*tiny+.55*c),lace*.88);rough=mix(rough,.7,lace);gloss*=1.-.9*lace;
#else
        float bits=VOL(P*uR*.23/uSize+vec3(uT*.012)).g*.6+VOL(P*uR*.71/uSize).g*.4;
        // a skin of dark crust closes over the heat
        float heat=k.a*dim,open=smoothstep(.95-heat*.75,1.05-heat*.35,bits+.35*heat);
        glow+=mix(vec3(1.,.10,.015),vec3(1.,.52,.12),smoothstep(.35,.95,heat*open))*(open*heat*heat*5.+heat*heat*heat*.25);
        alb*=1.-.6*smoothstep(.02,.3,heat);
#endif
      }
    }
  }`;

/** Shader code for bodies/ground.js. head: uniforms and functions. code: runs after the recipe and may change alb, rough, gloss, glow, shade and fine (slopes) */
export const MARKS = { head, code };

/* ---------- how they are drawn into the map ---------- */

const STAMP = {
  vs: `attribute vec4 aFrom,aTo,aLook;uniform vec4 uMid;uniform vec3 uSide,uOver;uniform float uR,uBody;
    varying vec2 vAt;varying vec4 vEnds;varying vec4 vWhat;
    void main(){
      // both ends in units beside the eye
      vec2 a=vec2(dot(aFrom.xyz,uSide),dot(aFrom.xyz,uOver))*uR,b=vec2(dot(aTo.xyz,uSide),dot(aTo.xyz,uOver))*uR;
      float age=uT-aFrom.w,kind=floor(aLook.x+.5),
        lasts=kind<.5?${LASTS.furrow}.:kind<1.5?${LASTS.crack}.:kind<2.5?${LASTS.foam}.:kind<3.5?${LASTS.ember}.
          :kind<4.5?${LASTS.scratch}.:${LASTS.wake}.;
      float left=kind<1.5||abs(kind-4.)<.5?1.-smoothstep(.5,1.,age/lasts):kind<2.5
        ?exp(-age*.32)*(1.-smoothstep(.7,1.,age/lasts)):exp(-age*(kind<4.5?.62:.4))*(1.-smoothstep(.7,1.,age/lasts));
      float wide=aTo.w*(kind<4.5?1.:1.+.42*age),far=kind<.5?2.7:1.,
        on=step(0.,age)*step(age,lasts)*step(abs(aLook.z-uBody),.5)*step(0.,dot(aTo.xyz,uMid.xyz))*step(.01,aLook.y);
      // where the map is coarse a mark is drawn a little wider and weaker, or it would flicker
      vec2 mid=(a+b)*.5;float r=length(mid),pixel=(r+uMid.w)*(r+uMid.w)/uMid.w*uTexel,least=max(wide,pixel*.8);
      vec2 way=b-a,way1=length(way)>1e-3?normalize(way):vec2(1.,0.),q=mid+way1*position.x*(length(way)*.5+least*far)+vec2(-way1.y,way1.x)*position.y*least*far;
      vec2 p=q/(length(q)+uMid.w);p+=normalize(position.xy)*uTexel*3.;
      vAt=p;vEnds=vec4(a,b);vWhat=vec4(kind,least,left*aLook.y*(wide/least),aLook.w);
      gl_Position=vec4(mix(vec2(9.),p,on),0.,1.);
    }`,
  fs: `uniform vec4 uMid;uniform float uDeep,uTexel;varying vec2 vAt;varying vec4 vEnds;varying vec4 vWhat;
    void main(){
      float r=length(vAt);if(r>=.999)discard;
      vec2 q=vAt*uMid.w/(1.-r),a=vEnds.xy,way=vEnds.zw-a,o=q-a;
      float l=length(way),t=clamp(dot(o,way)/max(l*l,1e-6),0.,1.),x=length(o-way*t)/vWhat.y,on=vWhat.z;
      if(vWhat.x<.5||abs(vWhat.x-4.)<.5){
        // the skin that is drawn over the ground leaves lines along the way, as far as the map is fine enough for them
        float aside=(way.x*o.y-way.y*o.x)/max(l*vWhat.y,1e-4),fine=smoothstep(.10,.035,(uMid.w/(1.-r))/(1.-r)*uTexel/vWhat.y);
        float wave=cos(aside*17.+sin(aside*5.)*2.),lines=l>1e-3?(.5+.5*wave)*(1.-smoothstep(.55,.95,x))*fine:0.;
        if(vWhat.x>.5){
          // on hard ground that is all, and some of them are deeper than others. So weak a crack is only white
          float cut=smoothstep(.30,.80,.5+.25*wave+.25*cos(aside*41.+cos(aside*9.)*3.));
          gl_FragColor=vec4(0.,0.,(1.-smoothstep(.5,1.,x))*mix(.22,.12+.46*cut,fine)*on,0.);return;
        }
        float deep=min(vWhat.w*on/uDeep,1.),dent=(1.-smoothstep(.30,1.08,x))*(1.-.22*lines),rim=exp(-(x-1.34)*(x-1.34)*7.)+.16*smoothstep(2.6,1.2,x);
        gl_FragColor=vec4(dent*deep,rim*deep,0.,0.);
      }else if(vWhat.x<1.5)gl_FragColor=vec4(0.,0.,max(1.-x,0.)*on,0.);
      else gl_FragColor=vec4(0.,0.,0.,(1.-smoothstep(.25,1.,x))*on);
    }`,
};

/** the map, size: pixels, and what draws the marks into it. geometry: the marks */
function createMap(size, geometry, uniforms) {
  const target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: false });
  const material = createMaterial({
    uniforms,
    ...{ vs: 'uniform float uTexel;' + STAMP.vs, fs: STAMP.fs },
    ...{ depthTest: false, depthWrite: false, transparent: true },
    ...{ blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.add(mesh);
  const lens = new THREE.Camera();

  function draw() {
    const before = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(stage, lens);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(before);
  }
  return {
    texture: target.texture,
    draw,
    /** builds its shader and draws with it once, or the picture would stop at the first touch */
    async prepare() {
      await compile(stage, lens);
      if (geometry.instanceCount) return; // somebody was faster
      geometry.instanceCount = 1;
      draw();
      geometry.instanceCount = 0;
    },
    dispose() {
      target.dispose();
      material.dispose();
    },
  };
}

/** one set for all worlds of a voyage, around the eye */
export function createMarks() {
  const most = byTier(420, 900, 1500);
  const size = byTier(512, 1024, 1024);
  const geometry = quad();
  const slots = ['aFrom', 'aTo', 'aLook'].map((name) => {
    const slot = instanced(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, slot);
    return slot;
  });
  geometry.instanceCount = 0;
  const [aFrom, aTo, aLook] = slots;
  const middle = { value: new THREE.Vector4(0, 1, 0, FINE) };
  const sideways = { value: v3(1, 0, 0) };
  const over = { value: v3(0, 0, 1) };
  const own = {
    ...{ uMid: middle, uSide: sideways, uOver: over, uDeep: { value: DEEP }, uTexel: { value: 2 / size } },
    ...{ uR: { value: 1 }, uBody: { value: -1 } },
  };
  const map = createMap(size, geometry, own);
  const uniforms = {
    uMarks: { value: map.texture },
    uMarkMid: middle,
    uMarkSide: sideways,
    uMarkOver: over,
    uMarkCtr: { value: v3() }, // the world that wears them
    uMarkFar: { value: 0 }, // units from the eye as far as they are drawn. 0: there are none
    uMarkDeep: own.uDeep,
    uMarkLook: { value: new THREE.Vector4() },
    uLimb: { value: Array.from({ length: LIMBS }, () => new THREE.Vector4()) }, // seen from the middle of the map: where it is, and half as wide as it is
    uLimbAxis: { value: Array.from({ length: LIMBS }, () => new THREE.Vector4(0, 0, 1, 1)) }, // where it points, and half its length
    uShade: { value: 0 }, // units from the eye as far as the shadow is drawn
  };
  let next = 0;
  let isNew = false;
  let worn = null; // the world that wears the marks around the eye
  let until = 0; // game time at which the last one is gone
  let since = 0; // seconds since the map was drawn
  const shadow = { animal: null, strength: 0 };
  const a = v3();
  const b = v3();
  const toEye = v3();

  /** the middle of the map lies below the eye from now on. toward: the direction of the eye in the space of the world */
  function aim(toward) {
    middle.value.set(toward.x, toward.y, toward.z, FINE * shared.uSize.value);
    sideways.value.crossVectors(a.set(0, abs(toward.y) > 0.9 ? 0 : 1, abs(toward.y) > 0.9 ? 1 : 0), toward).normalize();
    over.value.crossVectors(toward, sideways.value);
  }
  function drawMap() {
    own.uR.value = worn.radius;
    own.uBody.value = worn.index;
    own.uDeep.value = DEEP * shared.uSize.value;
    map.draw();
    isNew = false;
    since = 0;
  }
  /** one limb of the shadow, seen from the middle of the map. from, to: its ends in space, wide: half as wide as it is */
  function putLimb(i, from, to, wide) {
    const { [i]: limb } = uniforms.uLimb.value;
    const { [i]: axis } = uniforms.uLimbAxis.value;
    const half = max(wide * 1.01, from.distanceTo(to) / 2);
    const { x, y, z } = middle.value;
    worn.own.inward(b.subVectors(to, from)).normalize();
    axis.set(b.dot(sideways.value), b.dot(over.value), b.x * x + b.y * y + b.z * z, half);
    worn.own.inward(b.addVectors(from, to).multiplyScalar(0.5).sub(worn.position));
    limb.set(b.dot(sideways.value), b.dot(over.value), b.x * x + b.y * y + b.z * z - worn.radius, wide);
  }
  const from = v3();
  const to = v3();
  function putShadow({ position, forward, right, up, length, girth, depth, tips }) {
    const thick = (girth + depth) / 2;
    const at = (out, k) => out.copy(position).addScaledVector(forward, k * length);
    putLimb(0, at(from, 0.42), at(to, -0.22), thick);
    putLimb(1, at(from, 0.02), at(to, -0.54), thick * 0.52);
    // side fins from the shoulder to the tip, and the tail from tip to tip
    for (const i of [0, 1]) {
      at(from, 0.13)
        .addScaledVector(right, (i ? 1 : -1) * girth * 0.7)
        .addScaledVector(up, -depth * 0.4);
      putLimb(2 + i, from, tips[i], from.distanceTo(tips[i]) * 0.13);
    }
    putLimb(4, tips[2], tips[3], tips[2].distanceTo(tips[3]) * 0.13);
  }

  const marks = {
    /** the shaders of all worlds take these */
    uniforms,
    prepare: map.prepare,
    /**
     * leaves something behind on the ground or the water of a world. p: a place close to it. wide: units from its middle to its edge, strength: 0 to 1,
     * along: the way from where it begins to p, if it is longer than wide. Marks that begin where the last one ended look like one
     * @param {import('./record.js').Body} body
     * @param {import('three').Vector3} p
     * @param {{ kind: Mark, wide: number, strength?: number, along?: import('three').Vector3 }} look
     */
    add(body, p, { kind, wide, strength = 1, along }) {
      if (!body.own || strength <= 0) return;
      const now = shared.uT.value;
      body.own.inward(b.subVectors(p, body.position)).normalize();
      if (along) body.own.inward(a.subVectors(p, body.position).sub(along)).normalize();
      else a.copy(b);
      aFrom.setXYZW(next, a.x, a.y, a.z, now);
      aTo.setXYZW(next, b.x, b.y, b.z, wide);
      aLook.setXYZW(next, KINDS.indexOf(kind), strength, body.index, wide * 0.42);
      next = (next + 1) % most;
      geometry.instanceCount = min(most, max(geometry.instanceCount, next || most));
      for (const slot of slots) slot.needsUpdate = true;
      worn = body;
      until = max(until, now + LASTS[kind]);
      isNew = true;
    },
    /**
     * The shadow of an animal on the ground of a world. height: units above it, for the shadow fades as the animal rises. Call it in every frame
     * @param {any} animal @param {import('./record.js').Body} body @param {number} height
     */
    shade(animal, body, height) {
      const { value: view } = shared.uSize;
      shadow.animal = animal;
      const isLit = body.own && body.stuff !== 'fire'; // a star shines from below, and nobody throws a shadow on it
      shadow.strength = isLit ? 1 - smoothstep(THROWN * 0.5 * view, THROWN * view, height) : 0;
      if (shadow.strength <= 0 || worn === body) return;
      worn = body; // it has come from another world. The marks there are kept, in case it goes back
      isNew = true;
    },
    /** @param {number} dt @param {import('three').Vector3} eye */
    update(dt, eye) {
      const { value: view } = shared.uSize;
      const hasMarks = !!worn && shared.uT.value <= until;
      uniforms.uMarkFar.value = hasMarks ? SEEN * view : 0;
      uniforms.uShade.value = shadow.strength > 0 ? 3 * THROWN * view * shadow.strength : 0;
      if (!hasMarks && shadow.strength <= 0) return;
      since += dt;
      worn.own.inward(toEye.subVectors(eye, worn.position)).normalize();
      const moved = toEye.distanceTo(b.set(middle.value.x, middle.value.y, middle.value.z)) * worn.radius;
      uniforms.uMarkCtr.value.copy(worn.position);
      const stuff = shared.uUnder.value > 0.5 ? 'sand' : worn.stuff; // the floor of every sea is made of that
      uniforms.uMarkLook.value.fromArray(LOOKS[stuff] ?? LOOKS.dust);
      if (isNew || since > AGED || moved > MOVED * view) {
        aim(toEye);
        if (hasMarks) drawMap();
      }
      if (shadow.strength > 0) putShadow(shadow.animal);
    },
    dispose() {
      map.dispose();
      geometry.dispose();
    },
  };
  return marks;
}
