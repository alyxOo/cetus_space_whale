// One animal: its mesh, its skin, its light, and the handful of values that others set to move it. See ARCHITECTURE.md for the contract.
import * as THREE from 'three';
import { clamp, damp, linear, PI, sin, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { SPECIES } from '../data/species.js';
import { add, createMaterial } from '../render/material.js';
import { scene } from '../render/stage.js';
import { buildAnimal, RIM } from './anatomy.js';
import { BEND, bendPoint, createEyes, createMotion, createPose } from './motion.js';
import { LARGEST, paintSkin, reliefOf, skinSizes } from './skins.js';

/* what the skin picture does not know: eyes, mouth, horn and teeth. Colours are linear light */
const FLESH = {
  // iris outside and inside, gum, throat, horn (baleen), how flat the pupil is (0 round .. 1 a slit), how rough the skin feels
  humpback: { iris: ['#2b1c14', '#15202e'], gum: '#8f6266', throat: '#2a0d14', horn: '#2c2a24', lips: '#232a48', grain: 0.3, slit: 0.9 },
  bluewhale: { iris: ['#2a2422', '#17222c'], gum: '#8c6469', throat: '#2a1016', horn: '#0f0f12', lips: '#46596b', grain: 0.2, slit: 0.9 },
  spermwhale: { iris: ['#2a1c16', '#1a1418'], gum: '#d9cfc8', throat: '#5a3034', horn: '#000000', grain: 0.5, slit: 0.8 },
  orca: { iris: ['#2c1d16', '#18222e'], gum: '#c08a86', throat: '#46181c', horn: '#000000', grain: 0.1, slit: 0.85 },
  dolphin: { iris: ['#33241a', '#1b2733'], gum: '#b8807c', throat: '#421a1e', horn: '#000000', grain: 0.1, slit: 0.9 },
  narwhal: { iris: ['#2b2018', '#161c24'], gum: '#b57f7c', throat: '#3a181c', horn: '#000000', grain: 0.22, slit: 0.8 },
  whaleshark: { iris: ['#3a3630', '#4a4a46'], gum: '#b9aeb0', throat: '#141013', horn: '#1b1416', grain: 0.55, slit: 0 },
  hammerhead: { iris: ['#7d6c48', '#4d4530'], gum: '#c49a96', throat: '#3a181c', horn: '#000000', grain: 0.5, slit: -0.7 },
  manta: { iris: ['#4a3a26', '#2c2620'], gum: '#25222a', throat: '#08070a', horn: '#3a3438', grain: 0.6, slit: 0.95 },
};

// vE: from the eye to the skin. Worked out without large numbers, because light on a small animal that is close by shows the slightest tremble
const VERTEX = `varying vec3 vN,vT,vW,vL,vE;varying vec4 vI;varying vec2 vU;varying float vH;
void main(){vec3 p=position,n=normal,t=aT.xyz;vL=p;vI=aI;vU=uv;vH=aT.w;swim(p,n,t);vec4 e=modelViewMatrix*vec4(p,1.);vE=e.xyz*mat3(viewMatrix);vW=cameraPosition+vE;mat3 m=mat3(modelMatrix);vN=m*n;vT=m*t;gl_Position=projectionMatrix*e;}`;

const FRAGMENT = `uniform vec3 uIrisA,uIrisB,uGum,uThroat,uHorn,uLips,uLight,uHole;uniform vec4 uJaw,uGaze,uForm;uniform vec3 uPouch;uniform vec2 uHoleSize;uniform float uSlit,uGrain,uRod,uRim,uGlow,uSing,uPulse,uBlow,uHoles,uKind,uInverse;uniform sampler2D uSlopes,uPaint;uniform samplerCube uSky;
varying vec3 vN,vT,vW,vL,vE;varying vec4 vI;varying vec2 vU;varying float vH;
vec3 sky(vec3 r,float rough){vec3 e=textureLod(uSky,r,rough*6.5).rgb;return e*e*1.3;}
void main(){vec3 G=normalize(vN),V=normalize(-vE),L=normalize(uSunP-vW);if(dot(G,V)<-.12)G=-G;float part=vI.x,s=(uForm.x-vL.z)/uForm.y;vec3 cy=vec3(.05,.80,1.),pk=vec3(1.,.05,.30);
  /* the eyeball: the iris stands where the animal looks */
  if(part>4.5&&part<5.5){float b=vI.z*3.14159,a=vI.w;vec3 d=vec3(cos(b),sin(b)*sin(a),sin(b)*cos(a));vec2 g=vI.y>0.?uGaze.xy:uGaze.zw;vec3 q=normalize(vec3(cos(g.x)*cos(g.y),sin(g.y),sin(g.x)*cos(g.y)));
    float off=acos(clamp(dot(d,q),-1.,1.)),iris=1.-smoothstep(.60,.64,off);vec2 k=vec2(d.z-q.z,d.y-q.y);
    float pupil=uSlit<0.?1.-smoothstep(.0,.05,abs(k.x)-.05-.10*(1.-k.y*k.y*9.)):1.-smoothstep(.0,.05,length(vec2(k.x*mix(1.,.62,uSlit),k.y*mix(1.,2.4,uSlit)+uSlit*k.x*k.x*1.6))-.20);
    float ray=.75+.5*VOL(vec3(atan(k.y,k.x)*1.3,off*.6,.3)).g;vec3 white=mix(vec3(.050,.036,.034),vec3(.150,.125,.118),smoothstep(.65,1.15,off));
    vec3 c=mix(white,mix(uIrisB,uIrisA,smoothstep(.18,.6,off))*ray,iris)*(1.-.96*pupil*iris)*mix(1.,.55,smoothstep(.54,.62,off)*iris);
    c=c*(ambient(G,L)*2.1+SUNLIGHT*(clamp(dot(G,L),0.,1.)*.6+.05));vec3 R=reflect(-V,G);
    c+=(sky(R,.05)+glow(R,L)*1.5)*.10+SUNLIGHT*shine(G,V,L,.10)*.9+vec3(.85,.95,1.)*pow(clamp(dot(R,normalize(vec3(-.2,.85,.3)+V*.5)),0.,1.),220.)*1.8;SOLID(deep(c,vW));return;}
  float open=clamp(uJaw.x*2.2,0.,1.);vec3 N=G,c;float ro,ao=1.,soft=0.;
  vec3 T=normalize(vT-G*dot(vT,G)+1e-6),B=cross(G,T)*vH;vec2 sl=vec2(0.);
  if(part<4.5||part>10.5){ /* skin */
    vec4 q=texture2D(uSlopes,vU),al=texture2D(uPaint,vU);sl=(q.xy-.5)/.42;float pouch=part<.5&&uPouch.x>.01&&vL.y<uJaw.y?uPouch.x*smoothstep(.02,.16,s)*(1.-smoothstep(.40,.62,s)):0.;
    sl*=1.-.55*pouch;c=al.rgb*al.rgb;float groove=1.-q.a;c=mix(c,uGum*.9,clamp(pouch*(.30+groove*1.2),0.,.75)*step(uKind,.5)); // a full pouch pulls the grooves apart, and the pink between them shows
    // fine grain that only shows up close
    vec3 g=vL*uInverse*2.6;float near=1.-smoothstep(uForm.y*.5,uForm.y*2.2,length(vE));if(near>0.){float o=VOL(g).g;sl+=vec2(VOL(g+vec3(0.,0.,.016)).g-o,VOL(g+vec3(.011,.011,0.)).g-o)*1.5*near*uGrain;}
    N=normalize(G+T*sl.x+B*sl.y);ro=al.a;ao=mix(1.,q.a,.85);
    if(uHoles>.5&&part<.5&&vI.w<.32){vec2 h=vec2((uHoles>1.5?abs(vL.x)+.35*(vL.z-uHole.z):vL.x)-uHole.x,vL.z-uHole.z)/uHoleSize;float r=length(h),mouthing=mix(.30,1.,uBlow);float dark=1.-smoothstep(mouthing*.75,mouthing,r);c=mix(c,vec3(.012,.005,.008),dark*smoothstep(.0,.25,uBlow+.12));N=normalize(N+(T*h.x+B*h.y)*.4*uBlow*exp(-pow((r-mouthing)*3.,2.)));}
    // the fold where a fin leaves the body. Behind, the two halves of the tail run into each other without one
    if(part>.5&&part<3.5&&uKind<1.5)ao*=1.-.30*exp(-pow((vI.z-.07)/.05,2.))*smoothstep(0.,.05,vI.z)*(part>1.5&&part<2.5?1.-smoothstep(.25,.6,vI.w):1.);}
  else if(part<7.5){ /* inside of the mouth */
    float t=vI.y,k=vI.z;float ridge=.5+.5*sin(vI.w*uForm.y*uInverse*(uKind>.5?20.:62.)+t*t*7.);c=mix(uGum,uThroat,smoothstep(.42,.98,k));c*=.80+.4*VOL(vL*uInverse*.8).g;if(part<6.5){c*=.86+.18*ridge;}float skinny=uRod*step(part,6.5)*smoothstep(.13,.24,abs(t));c=mix(c,vec3(.27,.245,.235)*(.7+.6*VOL(vL*uInverse*.6).r),skinny);
    float lip=step(6.5,part)*smoothstep(uRim-.02,uRim+.01,abs(t));c=mix(c,uLips*(.75+.5*VOL(vL*uInverse*.7).r),lip);skinny=max(skinny,lip);
    if(uKind>.5&&uKind<1.5&&uHorn.x>.001){vec2 g=abs(fract(vec2(t*13.,k*17.))-.5);c=mix(c,uHorn*(.6+1.6*smoothstep(.30,.48,max(g.x,g.y))),smoothstep(.22,.34,k)*(1.-smoothstep(.9,1.,k)));} // the sieve of a whale shark
    if(uKind>1.5)c=mix(c,vec3(.36,.34,.35),(.35+.65*smoothstep(.2,.4,abs(fract(t*30.)-.5)))*(1.-smoothstep(.20,.30,abs(fract(k*7.)-.5)))*smoothstep(.25,.45,k)*(1.-smoothstep(.75,.9,k))*smoothstep(.98,.7,abs(t))*.30); // gill rakers of a manta
    ro=.30;ao=mix(mix(1.,.10,smoothstep(.10,.95,k))*mix(.35,1.,open)*(.65+.35*abs(t)),.85,skinny);}
  else if(part<8.5){float v=vI.w,fine=.5+.5*sin(vL.z*uInverse*230.),frayed=smoothstep(.35,1.,v);c=mix(uHorn*.75,uHorn*1.9+vec3(.035,.030,.022),fine*(.35+.65*frayed));c=mix(c,vec3(.24,.20,.14),frayed*(1.-abs(vI.y))*1.1);ro=.45;ao=mix(.35,1.,open)*(.55+.45*v);N=normalize(G+vec3(0.,0.,1.)*(fine-.5)*.7);}
  else if(part<9.5){c=mix(vec3(.46,.30,.24),vec3(.74,.69,.56),smoothstep(.08,.34,vI.z));ro=.22;ao=mix(.4,1.,open);}
  else{float turnIn=vI.w;c=mix(vec3(.085,.070,.045),vec3(.55,.48,.35),smoothstep(.12,.62,turnIn));c=mix(c,vec3(.80,.76,.66),smoothstep(.88,.97,vI.z));c*=.85+.3*VOL(vL*uInverse*1.7).g;ro=.38;}
  /* light: a warm key, soft light from the sky, ripples as under water, a rim */
  c/=1.+1.1*dot(c,vec3(.3,.5,.2)); // pale skin would burn out in this sun
  float nv=clamp(dot(N,V),0.,1.),nl=dot(N,L),wrapd=clamp((nl+.28)/1.28,0.,1.);vec3 key=SUNLIGHT*(mix(vec3(1.),vec3(1.25,.72,.70),smoothstep(.5,.0,nl))*wrapd*wrapd),am=ambient(N,L)*ao;
  if(part>5.5&&part<9.5)key*=ao;
  float ca=abs(VOL(vec3(vW.xz*.045+uT*.014,uT*.030+vW.y*.02)).r-.5)+abs(VOL(vec3(vW.zx*.052-uT*.011,uT*.026)).g-.5);ca=pow(clamp(1.-ca*2.3,0.,1.),5.);
  vec3 o=c*(key*vec3(.82,.95,1.12)+am*vec3(1.7,2.3,2.7)+vec3(.30,.62,.85)*ca*(.25+.75*max(G.y,0.))*.85*ao);
  bool fin=part>.5&&part<3.5||part>10.5||uKind>1.5&&part<.5;
  if(fin){float thin=uKind>1.5?smoothstep(.35,.95,vI.z)*.7:(smoothstep(.25,.95,vI.z)*.55+.30*smoothstep(.6,1.,vI.w))*smoothstep(.04,.25,vI.z);o+=SUNLIGHT*vec3(.95,.20,.16)*pow(clamp(dot(-N,L)*.5+.5,0.,1.),2.)*thin*.16*(.3+c);} // light shines through thin fins
  vec3 R=reflect(-V,N);float F=.030+.60*pow(1.-nv,5.);
  o+=(sky(R,ro)+glow(R,L)*.8+ambient(R,L)*.30)*F*ao+SUNLIGHT*(shine(N,V,L,ro)*.55+shine(normalize(G+T*sl.x*.4+B*sl.y*.4),V,L,.26)*.14)*ao;
  float rim=pow(1.-clamp(dot(G,V),0.,1.),4.);o+=(vec3(.06,.42,.62)*smoothstep(.25,-.65,dot(G,L))+vec3(1.,.16,.30)*smoothstep(-.2,.7,dot(G,L))*.38)*rim*ao*(part>5.5&&part<9.5?.12:.85);
  /* light of its own: specks that wake up with the song, and a pulse that runs from nose to tail */
  if(uGlow>.001&&(part<3.5||part>10.5)){vec3 p=vL*uInverse,z=cells(p*2.55+3.);float r=.026+.045*fract(z.z*7.),on=step(.62,z.z),d=z.x/2.55;
    float up=part<.5&&uKind<1.5?1.-smoothstep(.36,.58,vI.w):.5;vec3 g=mix(cy,vec3(1.,.55,.75),fract(z.z*13.))*on*up*(exp(-d*d/(r*r*.07))*1.1+exp(-d*d/(r*r*1.2))*.05)*smoothstep(.16,.30,part<.5?s:1.)*(.25+.35*(.5+.5*sin(uT*1.4+z.z*60.)))*(.5+1.5*uSing);
    float along=part<.5?s:part<1.5?.34+vI.z*.30:.95+vI.z*.12;g+=mix(cy,pk,clamp(s,0.,1.))*exp(-pow((along-uPulse)*11.,2.))*.30*(.25+pow(1.-nv,2.));o+=g*uLight*uGlow;}
  SOLID(deep(o,vW));}`;

const shapes = new Map();
/** geometry is shared by all animals of a kind */
function shapeOf(species, detail, variant) {
  const key = [species, detail, variant.bull, variant.young].join();
  if (!shapes.has(key)) shapes.set(key, buildAnimal(species, SPECIES[species].length, detail, variant));
  return shapes.get(key);
}
/** bulls and cows differ only in some species. The seed decides */
const sexOf = (species, seed) => {
  if (species === 'orca') return createRandom(seed * 31 + 5)() < 0.45;
  if (species === 'narwhal') return createRandom(seed * 31 + 5)() < 0.62;
  return false;
};

const Z = v3(0, 0, 1);
const spin = new THREE.Quaternion();
const inverse = new THREE.Quaternion();
const local = v3();
const corner = v3();

/** options: seed, detail 'high' or 'low', age 'adult' or 'calf', scale, parent, skin: width of the skin picture (true for the largest) */
export function createAnimal(species, { seed = 1, detail = 'high', age = 'adult', scale = 1, parent = scene, skin } = {}) {
  const spec = SPECIES[species];
  const young = age === 'calf';
  const size = scale * (young ? (spec.young ?? 0.4) : 1);
  const variant = { bull: !young && sexOf(species, seed), young }; // the tall fin and the tusk come later in life
  const made = shapeOf(species, detail, variant);
  const sizes = skin ? { relief: skin === true ? LARGEST : skin, colour: skin === true ? LARGEST : skin } : skinSizes[detail];
  const share = young ? 0.5 : 1; // small animals need fewer pixels
  const paint = paintSkin(species, made, seed, young, sizes.colour * share);
  const flesh = FLESH[species];
  const pose = createPose(made, species);
  const hole = made.holes[0];
  const unit = made.scale;
  const holeSize = { humpback: [0.05, 0.17], bluewhale: [0.035, 0.12], spermwhale: [0.055, 0.17] }[species] ?? [0.11, 0.055];
  const uniforms = {
    ...pose,
    uSlopes: { value: reliefOf(species, made, young, sizes.relief * share) },
    uPaint: { value: paint.texture },
    uIrisA: { value: linear(flesh.iris[0]) },
    uIrisB: { value: linear(flesh.iris[1]) },
    uGum: { value: linear(flesh.gum) },
    uThroat: { value: linear(flesh.throat) },
    uHorn: { value: linear(flesh.horn) },
    uLips: { value: linear(flesh.lips ?? '#000000') },
    uRim: { value: made.form.mouth.upper ? RIM : 2 },
    uSlit: { value: flesh.slit },
    uGrain: { value: flesh.grain },
    uRod: { value: made.form.mouth.rod ? 1 : 0 },
    uGaze: { value: [0.1, 0, 0.1, 0] },
    uHole: { value: hole ? v3(Math.abs(hole.x), hole.y, hole.z) : v3() },
    uHoleSize: { value: new THREE.Vector2(holeSize[0] * unit, holeSize[1] * unit) },
    uHoles: { value: spec.blowholes },
    uBlow: { value: 0 },
    uInverse: { value: 1 / unit },
    uGlow: { value: 0 }, // light of its own, only the player has it
    uLight: { value: v3(1, 1, 1) },
    uSing: { value: 0 },
    uPulse: { value: 9 },
    uSeed: { value: v3() },
  };
  const material = createMaterial({ paint: true, side: THREE.DoubleSide, uniforms, vs: BEND + VERTEX, fs: FRAGMENT });
  const mesh = add(new THREE.Mesh(made.geometry, material), 0, parent);
  mesh.scale.setScalar(size);
  mesh.matrixAutoUpdate = false;
  const random = createRandom(seed * 101 + 3);
  const move = createMotion(pose, species, size / scale, seed);
  const watch = createEyes(random);
  let breathing = random() * 9;

  const animal = {
    species,
    spec,
    seed,
    age,
    bull: variant.bull,
    length: spec.length * size,
    girth: made.girth * size,
    depth: made.depth * size,
    mesh,
    uniforms,
    /* set by whoever moves it */
    position: v3(),
    heading: new THREE.Quaternion(),
    speed: 0,
    lean: 0,
    turned: 0,
    turnedGoal: 0,
    turnedSpeed: 0,
    gape: 0,
    pouch: 0,
    voice: 0,
    blow: 0,
    look: null,
    /* results */
    forward: v3(0, 0, 1),
    up: v3(0, 1, 0),
    right: v3(-1, 0, 0),
    mouth: v3(),
    blowholes: made.holes.map(() => v3()),
    tips: [v3(), v3(), v3(), v3()],
    gaze: { yaw: 0, pitch: 0 }, // where the head would like to turn
    axes() {
      animal.forward.set(0, 0, 1).applyQuaternion(animal.heading);
      animal.up.set(0, 1, 0).applyQuaternion(animal.heading);
      animal.right.set(-1, 0, 0).applyQuaternion(animal.heading);
      return animal;
    },
    /** moves the body for dt seconds. yaw: nose to the left, lift: nose up (rad/s), fast 0..1, effort -1 braking .. 1 pushing off */
    swim(dt, { yaw = 0, lift = 0, fast = 0, effort = 0 } = {}) {
      let target = null;
      if (animal.look) {
        inverse.copy(mesh.quaternion).invert();
        target = local.copy(animal.look).sub(animal.position).applyQuaternion(inverse);
      }
      pose.uBlink.value = watch(dt, target, uniforms.uGaze.value, animal.gaze);
      move(animal, dt, { yaw, lift, fast, effort });
      // the mouth opens quickly and closes with some weight
      const jaw = pose.uJaw.value;
      jaw[0] = damp(jaw[0], clamp(animal.gape) * made.jawOpen, animal.gape * made.jawOpen > jaw[0] ? 7 : 4.5, dt);
      pose.uCurl.value = damp(pose.uCurl.value, animal.gape > 0.12 ? 1 : 0, 2.4, dt);
      breathing += dt;
      pose.uPouch.value[0] = damp(pose.uPouch.value[0], animal.pouch + 0.012 * sin(breathing * 0.9), 5, dt);
      pose.uVoice.value = damp(pose.uVoice.value, animal.voice, 9, dt);
      uniforms.uSing.value = damp(uniforms.uSing.value, animal.voice, 6, dt);
      uniforms.uPulse.value += dt * 1.5;
      uniforms.uBlow.value = damp(uniforms.uBlow.value, animal.blow, 12, dt);
      return animal;
    },
    /** a roll about its own axis, half a turn at a time. way: 1 to the right, -1 to the left */
    turnOver(halves = 1, way = 1) {
      animal.turnedGoal += PI * way * halves;
      return animal;
    },
    get onBack() {
      return Math.round(animal.turnedGoal / PI) % 2 !== 0;
    },
    /** writes everything to the mesh and finds the points that others need */
    place() {
      mesh.position.copy(animal.position);
      mesh.quaternion.copy(animal.heading).multiply(spin.setFromAxisAngle(Z, animal.lean + animal.turned));
      mesh.updateMatrix();
      mesh.updateMatrixWorld(true);
      mesh.localToWorld(bendPoint(pose, made.mouth, 'body', 0, 0, animal.mouth));
      made.holes.forEach((h, i) => mesh.localToWorld(bendPoint(pose, h, 'body', 0, 0, animal.blowholes[i])));
      if (made.fins) {
        for (const i of [0, 1]) {
          const side = i ? -1 : 1;
          mesh.localToWorld(bendPoint(pose, made.fins[i], 'fin', side, 0.985, animal.tips[i]));
          mesh.localToWorld(bendPoint(pose, made.tail[i], 'tail', side, 0.985, animal.tips[2 + i]));
        }
      } else {
        for (const i of [0, 1]) {
          const side = i ? -1 : 1;
          mesh.localToWorld(bendPoint(pose, corner.set(side * made.girth * 0.985, 0, -1.3 * unit), 'body', side, 1, animal.tips[i]));
          mesh.localToWorld(bendPoint(pose, corner.set(side * made.girth * 0.5, 0, -0.98 * unit), 'body', side, 1, animal.tips[2 + i]));
        }
      }
      return animal;
    },
    /** where an eye is, in the world. index 0 left, 1 right */
    eyePosition: (index, out = v3()) => mesh.localToWorld(bendPoint(pose, made.eyes[index].at, 'body', 0, 0, out)),
    /** triangles, for the curious */
    triangles: made.geometry.index.count / 3,
    dispose() {
      parent.remove(mesh);
      material.dispose();
      paint.dispose();
    },
  };
  return animal;
}
