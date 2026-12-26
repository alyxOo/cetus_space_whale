// How an animal looks in the light. One shader draws its painted skin, and all that the picture of the skin does not know: eyes, the inside of the mouth, horn
// and teeth. Colours are linear light.
import * as THREE from 'three';
import { linear, v3 } from '../../core/math.js';
import { createMaterial } from '../../render/material.js';
import { SHINE, STARLIGHT } from '../../world/star/shine.js';
import { RIM } from '../anatomy/mouth.js';
import { BEND } from '../motion/bend.js';

/**
 * What the painted skin of a species does not know
 * @typedef {object} Flesh
 * @property {[string, string]} iris  its colour outside and inside
 * @property {string} gum  the mouth near the lips
 * @property {string} throat  and at its end
 * @property {string} horn  baleen, and the sieve of a whale shark
 * @property {string} [lips]  the thick lower lip of a baleen whale
 * @property {number} slit  how flat the pupil is, 0 round to 1 a slit. Below 0 the slit stands upright
 * @property {number} grain  how rough the skin feels up close
 */

// vE: from the eye to the skin. Worked out without large numbers, because light on a small animal that is close by shows the slightest tremble
const VERTEX = `
  varying vec3 vN,vT,vW,vL,vE;
  varying vec4 vI;
  varying vec2 vU;
  varying float vH;
  void main(){
    vec3 p=position,n=normal,t=aT.xyz;
    vL=p;
    vI=aI;
    vU=uv;
    vH=aT.w;
    swim(p,n,t);
    vec4 e=modelViewMatrix*vec4(p,1.);
    vE=e.xyz*mat3(viewMatrix);
    vW=cameraPosition+vE;
    mat3 m=mat3(modelMatrix);
    vN=m*n;
    vT=m*t;
    gl_Position=projectionMatrix*e;
  }`;

/*
 * The fragment shader consists of the pieces below, which share the variables of main():
 *   part, vI   see PART in anatomy/parts.js            s    from nose to tail
 *   G          the normal of the shape                 N    the same with the relief of the skin. T and B lie in the skin
 *   V, L       directions to the eye and to the sun    nv   how much the place faces the eye
 *   c, ro      its colour, and how rough it is         ao   how open it is to the light
 *   cy, pk     the two colours of light of its own     o    the light that reaches the eye
 */
const WORDS = `${SHINE}
  uniform vec3 uIrisA,uIrisB,uGum,uThroat,uHorn,uLips,uLight,uHole;
  uniform vec4 uJaw,uGaze,uForm;
  uniform vec3 uPouch;
  uniform vec2 uHoleSize;
  uniform float uSlit,uGrain,uRod,uRim,uGlow,uSing,uPulse,uBlow,uHoles,uKind,uInverse;
  uniform sampler2D uSlopes,uPaint;
  uniform samplerCube uSky;
  varying vec3 vN,vT,vW,vL,vE;
  varying vec4 vI;
  varying vec2 vU;
  varying float vH;
  vec3 sky(vec3 r,float rough){
    vec3 e=textureLod(uSky,r,rough*6.5).rgb;
    return e*e*1.3;
  }`;

/** the iris stands where the animal looks */
const EYEBALL = `
  float b=vI.z*3.14159,a=vI.w;
  vec3 d=vec3(cos(b),sin(b)*sin(a),sin(b)*cos(a));
  vec2 g=vI.y>0.?uGaze.xy:uGaze.zw;
  vec3 q=normalize(vec3(cos(g.x)*cos(g.y),sin(g.y),sin(g.x)*cos(g.y)));
  float off=acos(clamp(dot(d,q),-1.,1.)),iris=1.-smoothstep(.60,.64,off);
  vec2 k=vec2(d.z-q.z,d.y-q.y);
  float pupil=uSlit<0.?1.-smoothstep(.0,.05,abs(k.x)-.05-.10*(1.-k.y*k.y*9.))
    :1.-smoothstep(.0,.05,length(vec2(k.x*mix(1.,.62,uSlit),k.y*mix(1.,2.4,uSlit)+uSlit*k.x*k.x*1.6))-.20);
  float ray=.75+.5*VOL(vec3(atan(k.y,k.x)*1.3,off*.6,.3)).g;
  vec3 white=mix(vec3(.050,.036,.034),vec3(.150,.125,.118),smoothstep(.65,1.15,off));
  vec3 c=mix(white,mix(uIrisB,uIrisA,smoothstep(.18,.6,off))*ray,iris)*(1.-.96*pupil*iris)*mix(1.,.55,smoothstep(.54,.62,off)*iris);
  c=c*(ambient(G,L)*2.1+SUNLIGHT*(clamp(dot(G,L),0.,1.)*.6+.05));
  vec3 R=reflect(-V,G);
  c+=(sky(R,.05)+glow(R,L)*1.5)*.10+SUNLIGHT*shine(G,V,L,.10)*.9
    +vec3(.85,.95,1.)*pow(clamp(dot(R,normalize(vec3(-.2,.85,.3)+V*.5)),0.,1.),220.)*1.8;
  SOLID(deep(c,vW));
  return;`;

/** the painted skin, with a full throat, with open blowholes and with a fold where a fin leaves the body */
const SKIN = `
  vec4 q=texture2D(uSlopes,vU),al=texture2D(uPaint,vU);
  sl=(q.xy-.5)/.42;
  float pouch=part<.5&&uPouch.x>.01&&vL.y<uJaw.y?uPouch.x*smoothstep(.02,.16,s)*(1.-smoothstep(.40,.62,s)):0.;
  sl*=1.-.55*pouch;
  c=al.rgb*al.rgb;
  float groove=1.-q.a;
  c=mix(c,uGum*.9,clamp(pouch*(.30+groove*1.2),0.,.75)*step(uKind,.5)); // a full pouch pulls the grooves apart, and the pink between them shows
  // fine grain that only shows up close
  vec3 g=vL*uInverse*2.6;
  float near=1.-smoothstep(uForm.y*.5,uForm.y*2.2,length(vE));
  if(near>0.){float o=VOL(g).g;sl+=vec2(VOL(g+vec3(0.,0.,.016)).g-o,VOL(g+vec3(.011,.011,0.)).g-o)*1.5*near*uGrain;}
  N=normalize(G+T*sl.x+B*sl.y);
  ro=al.a;
  ao=mix(1.,q.a,.85);
  if(uHoles>.5&&part<.5&&vI.w<.32){
    vec2 h=vec2((uHoles>1.5?abs(vL.x)+.35*(vL.z-uHole.z):vL.x)-uHole.x,vL.z-uHole.z)/uHoleSize;
    float r=length(h),mouthing=mix(.30,1.,uBlow);
    float dark=1.-smoothstep(mouthing*.75,mouthing,r);
    c=mix(c,vec3(.012,.005,.008),dark*smoothstep(.0,.25,uBlow+.12));
    N=normalize(N+(T*h.x+B*h.y)*.4*uBlow*exp(-pow(abs((r-mouthing)*3.),2.)));
  }
  // the fold where a fin leaves the body. Behind, the two halves of the tail run into each other without one
  if(part>.5&&part<3.5&&uKind<1.5)ao*=1.-.30*exp(-pow(abs((vI.z-.07)/.05),2.))*smoothstep(0.,.05,vI.z)
    *(part>1.5&&part<2.5?1.-smoothstep(.25,.6,vI.w):1.);`;

const MOUTH = `
  float t=vI.y,k=vI.z;
  float ridge=.5+.5*sin(vI.w*uForm.y*uInverse*(uKind>.5?20.:62.)+t*t*7.);
  c=mix(uGum,uThroat,smoothstep(.42,.98,k));
  c*=.80+.4*VOL(vL*uInverse*.8).g;
  if(part<6.5){c*=.86+.18*ridge;}
  float skinny=uRod*step(part,6.5)*smoothstep(.13,.24,abs(t));
  c=mix(c,vec3(.27,.245,.235)*(.7+.6*VOL(vL*uInverse*.6).r),skinny);
  float lip=step(6.5,part)*smoothstep(uRim-.02,uRim+.01,abs(t));
  c=mix(c,uLips*(.75+.5*VOL(vL*uInverse*.7).r),lip);
  skinny=max(skinny,lip);
  if(uKind>.5&&uKind<1.5&&uHorn.x>.001){
    vec2 g=abs(fract(vec2(t*13.,k*17.))-.5);
    c=mix(c,uHorn*(.6+1.6*smoothstep(.30,.48,max(g.x,g.y))),smoothstep(.22,.34,k)*(1.-smoothstep(.9,1.,k)));
  } // the sieve of a whale shark
  if(uKind>1.5)c=mix(c,vec3(.36,.34,.35),(.35+.65*smoothstep(.2,.4,abs(fract(t*30.)-.5)))*(1.-smoothstep(.20,.30,abs(fract(k*7.)-.5)))
    *smoothstep(.25,.45,k)*(1.-smoothstep(.75,.9,k))*smoothstep(.98,.7,abs(t))*.30); // gill rakers of a manta
  ro=.30;
  ao=mix(mix(1.,.10,smoothstep(.10,.95,k))*mix(.35,1.,open)*(.65+.35*abs(t)),.85,skinny);`;

const BALEEN = `
  float v=vI.w,fine=.5+.5*sin(vL.z*uInverse*230.),frayed=smoothstep(.35,1.,v);
  c=mix(uHorn*.75,uHorn*1.9+vec3(.035,.030,.022),fine*(.35+.65*frayed));
  c=mix(c,vec3(.24,.20,.14),frayed*(1.-abs(vI.y))*1.1);
  ro=.45;
  ao=mix(.35,1.,open)*(.55+.45*v);
  N=normalize(G+vec3(0.,0.,1.)*(fine-.5)*.7);`;
const TOOTH = `
  c=mix(vec3(.46,.30,.24),vec3(.74,.69,.56),smoothstep(.08,.34,vI.z));
  ro=.22;
  ao=mix(.4,1.,open);`;
const TUSK = `
  float turnIn=vI.w;
  c=mix(vec3(.085,.070,.045),vec3(.55,.48,.35),smoothstep(.12,.62,turnIn));
  c=mix(c,vec3(.80,.76,.66),smoothstep(.88,.97,vI.z));
  c*=.85+.3*VOL(vL*uInverse*1.7).g;
  ro=.38;`;

const LIGHT = `
  /* light: a warm key, soft light from the sky, ripples as under water, a rim */
  c/=1.+1.1*dot(c,vec3(.3,.5,.2)); // pale skin would burn out in this sun
  float nv=clamp(dot(N,V),0.,1.),nl=dot(N,L),wrapd=clamp((nl+.28)/1.28,0.,1.);
  vec3 key=SUNLIGHT*(mix(vec3(1.),vec3(1.25,.72,.70),smoothstep(.5,.0,nl))*wrapd*wrapd),am=ambient(N,L)*ao;
  if(part>5.5&&part<9.5)key*=ao;
  float ca=abs(VOL(vec3(vW.xz*.045+uT*.014,uT*.030+vW.y*.02)).r-.5)+abs(VOL(vec3(vW.zx*.052-uT*.011,uT*.026)).g-.5);
  ca=pow(clamp(1.-ca*2.3,0.,1.),5.);
  vec3 o=c*(key*vec3(.82,.95,1.12)+am*vec3(1.7,2.3,2.7)+vec3(.30,.62,.85)*ca*(.25+.75*max(G.y,0.))*.85*ao);
  bool fin=part>.5&&part<3.5||part>10.5||uKind>1.5&&part<.5;
  if(fin){
    float thin=uKind>1.5?smoothstep(.35,.95,vI.z)*.7:(smoothstep(.25,.95,vI.z)*.55+.30*smoothstep(.6,1.,vI.w))*smoothstep(.04,.25,vI.z);
    o+=SUNLIGHT*vec3(.95,.20,.16)*pow(clamp(dot(-N,L)*.5+.5,0.,1.),2.)*thin*.16*(.3+c);
  } // light shines through thin fins
  vec3 R=reflect(-V,N);
  float F=.030+.60*pow(1.-nv,5.);
  o+=(sky(R,ro)+glow(R,L)*.8+ambient(R,L)*.30)*F*ao+SUNLIGHT*(shine(N,V,L,ro)*.55+shine(normalize(G+T*sl.x*.4+B*sl.y*.4),V,L,.26)*.14)*ao;
  if(uStarlight.r>.002)o+=(c*starlight(vW,N)*1.7+starlight(vW,R)*(F*.9+.012))*(.3+.7*ao); // a star fills the sky below it, and wet skin mirrors it
  float rim=pow(1.-clamp(dot(G,V),0.,1.),4.);
  o+=(vec3(.06,.42,.62)*smoothstep(.25,-.65,dot(G,L))+vec3(1.,.16,.30)*smoothstep(-.2,.7,dot(G,L))*.38)*rim*ao*(part>5.5&&part<9.5?.12:.85);`;

/** only the one that you are has light of its own */
const GLOW = `
  /* light of its own: specks that wake up with the song, and a pulse that runs from nose to tail */
  if(uGlow>.001&&(part<3.5||part>10.5)){
    vec3 p=vL*uInverse,z=cells(p*2.55+3.);
    float r=.026+.045*fract(z.z*7.),on=step(.62,z.z),d=z.x/2.55;
    float up=part<.5&&uKind<1.5?1.-smoothstep(.36,.58,vI.w):.5;
    vec3 g=mix(cy,vec3(1.,.55,.75),fract(z.z*13.))*on*up*(exp(-d*d/(r*r*.07))*1.1+exp(-d*d/(r*r*1.2))*.05)*smoothstep(.16,.30,part<.5?s:1.)
      *(.25+.35*(.5+.5*sin(uT*1.4+z.z*60.)))*(.5+1.5*uSing);
    float along=part>.5&&part<1.5?.34+vI.z*.30:part>1.5&&part<2.5?.95+vI.z*.12:s; // out into the side fins and the tail. All others are lit as it passes
    g+=mix(cy,pk,clamp(s,0.,1.))*exp(-pow(abs((along-uPulse)*11.),2.))*.30*(.25+pow(1.-nv,2.));
    o+=g*uLight*uGlow;
  }`;

const FRAGMENT = `${WORDS}
  void main(){
    vec3 G=normalize(vN),V=normalize(-vE),L=normalize(uSunP-vW);
    if(dot(G,V)<-.12)G=-G;
    float part=vI.x,s=(uForm.x-vL.z)/uForm.y;
    vec3 cy=vec3(.05,.80,1.),pk=vec3(1.,.05,.30);
    /* the eyeball: the iris stands where the animal looks */
    if(part>4.5&&part<5.5){${EYEBALL}
    }
    float open=clamp(uJaw.x*2.2,0.,1.);
    vec3 N=G,c;
    float ro,ao=1.,soft=0.;
    vec3 T=normalize(vT-G*dot(vT,G)+1e-6),B=cross(G,T)*vH;
    vec2 sl=vec2(0.);
    if(part<4.5||part>10.5){ /* skin */${SKIN}
    }else if(part<7.5){ /* inside of the mouth */${MOUTH}
    }else if(part<8.5){${BALEEN}
    }else if(part<9.5){${TOOTH}
    }else{${TUSK}
    }
    ${LIGHT}
    ${GLOW}
    SOLID(deep(o,vW));
  }`;

/**
 * The material of one animal, and the uniforms that change while it swims
 * @param {import('../anatomy.js').Shape} shape
 * @param {import('../motion/bend.js').Pose} pose
 * @param {Flesh} flesh
 * @param {{ slopes: THREE.Texture, paint: THREE.Texture }} pictures  see skins.js
 */
export function createLook(shape, pose, flesh, { slopes, paint }) {
  const { form, scale, holes } = shape;
  const { mouth } = form;
  const [across, along] = ('holes' in form && form.holes?.size) || [0.11, 0.055]; // a half moon, if the drawing says nothing else
  const uniforms = {
    ...pose,
    ...STARLIGHT,
    uSlopes: { value: slopes },
    uPaint: { value: paint },
    uIrisA: { value: linear(flesh.iris[0]) },
    uIrisB: { value: linear(flesh.iris[1]) },
    uGum: { value: linear(flesh.gum) },
    uThroat: { value: linear(flesh.throat) },
    uHorn: { value: linear(flesh.horn) },
    uLips: { value: linear(flesh.lips ?? '#000000') },
    uRim: { value: 'upper' in mouth ? RIM : 2 },
    uRod: { value: 'rod' in mouth ? 1 : 0 },
    uSlit: { value: flesh.slit },
    uGrain: { value: flesh.grain },
    uGaze: { value: [0.1, 0, 0.1, 0] }, // left ahead, left up, right ahead, right up
    uHole: { value: holes.length ? v3(Math.abs(holes[0].x), holes[0].y, holes[0].z) : v3() },
    uHoleSize: { value: new THREE.Vector2(across * scale, along * scale) },
    uHoles: { value: holes.length },
    uBlow: { value: 0 }, // how far the blowholes are open
    uInverse: { value: 1 / scale },
    uGlow: { value: 0 }, // light of its own, only the player has it
    uLight: { value: v3(1, 1, 1) },
    uSing: { value: 0 },
    uPulse: { value: 9 }, // where the pulse of light is on its way from nose to tail
    uSeed: { value: v3() },
  };
  const material = createMaterial({ paint: true, side: THREE.DoubleSide, uniforms, vs: BEND + VERTEX, fs: FRAGMENT });
  return { material, uniforms };
}
