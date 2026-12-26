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
 * @property {string} [tongue]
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
  uniform vec3 uIrisA,uIrisB,uGum,uThroat,uHorn,uLips,uTongue,uLight,uHole;
  uniform vec4 uJaw,uGaze,uForm,uSockets;
  uniform vec3 uPouch;
  uniform vec2 uHoleSize;
  uniform float uSlit,uGrain,uRod,uRim,uLies,uGlow,uSing,uPulse,uBlow,uHoles,uKind,uInverse;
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
  float pouch=part<.5&&uPouch.x>.01?uPouch.x*smoothstep(.55,.72,vI.w)*smoothstep(.02,.16,s)*(1.-smoothstep(.40,.62,s)):0.;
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
  float t=vI.y,k=vI.z,w=abs(t),cloudy=VOL(vL*uInverse*.8).g,dim=.10;
  float ridge=.5+.5*sin(vI.w*uForm.y*uInverse*(uKind>.5?20.:62.)+t*t*7.);
  c=mix(uGum,uThroat,smoothstep(.42,.98,k));
  c*=.80+.4*cloudy;
  if(part<6.5){c*=.86+.18*ridge;}
  if(uRim<1.5&&part>6.5)c*=.80+.26*smoothstep(-.4,.6,sin(t*46.+cloudy*2.)); // the folds of a floor that can stretch
  float skinny=uRod*step(part,6.5)*smoothstep(.13,.24,w);
  c=mix(c,vec3(.27,.245,.235)*(.7+.6*VOL(vL*uInverse*.6).r),skinny);
  float lip=step(6.5,part)*smoothstep(uRim-.02,uRim+.01,w);
  c=mix(c,uLips*(.75+.5*VOL(vL*uInverse*.7).r),lip);
  skinny=max(skinny,lip);
  if(uSockets.z>0.&&part<6.5){
    /* the sockets in the upper jaw of a sperm whale, one for each tooth of the lower one */
    float i=((s-uSockets.x)/(uSockets.y-uSockets.x)-.05)/.8*uSockets.z-.35;
    vec2 off=vec2(abs(vL.x)*uInverse-uSockets.w,(i-floor(i+.5))*(uSockets.y-uSockets.x)*.8/uSockets.z*uForm.y*uInverse);
    float pit=(1.-smoothstep(.6,1.,length(off)/.042))*step(-.5,i)*step(i,uSockets.z-.5);
    c*=1.-.88*pit;
  }
  if(uKind>.5&&uKind<1.5&&uHorn.x>.001){
    /* the sieve of a whale shark: 20 black pads, five on each side above and below, each of them a fine mesh, and a band of tiny teeth behind the lips */
    float a=(k-.13)/.165,row=fract(a);
    float pad=smoothstep(.05,.14,row)*(1.-smoothstep(.86,.95,row))*smoothstep(.05,.11,w)*(1.-smoothstep(.92,.98,w))*step(0.,a)*step(a,5.);
    vec2 g=abs(fract(vec2(t*42.,k*95.))-.5);
    c=mix(c*1.15,uHorn+vec3(.13,.125,.14)*smoothstep(.30,.46,max(g.x,g.y)),pad);
    vec2 d=fract(vec2(t*120.,k*230.))-.5;
    c=mix(c,vec3(.16,.13,.13)+vec3(.55,.52,.46)*(1.-smoothstep(.10,.34,length(d))),smoothstep(.010,.014,k)*(1.-smoothstep(.040,.046,k)));
    dim=.42;
  }
  if(uKind>1.5){
    /* the gill arches of a manta, five on each side, with their plates, and the band of tiny teeth on its lower jaw */
    float a=(k-.24)/.13,row=fract(a),bow=a-.5*w,arch=fract(bow);
    float comb=smoothstep(.22,.30,w)*(1.-smoothstep(.93,.99,w))*step(0.,bow)*step(bow,5.);
    float slit=1.-smoothstep(.10,.20,abs(arch-.12));
    c=mix(c,mix(vec3(.42,.39,.40)*(.55+.45*smoothstep(.15,.40,abs(fract(t*58.)-.5))),vec3(.010,.008,.012),slit),comb);
    vec2 d=fract(vec2(t*90.,k*190.))-.5;
    float band=step(6.5,part)*(1.-smoothstep(.62,.66,w))*smoothstep(.012,.018,k)*(1.-smoothstep(.050,.058,k));
    c=mix(c,vec3(.17,.14,.14)+vec3(.50,.47,.42)*(1.-smoothstep(.10,.34,length(d))),band);
    dim=.45;
  }
  ro=.30;
  ao=mix(1.,dim,smoothstep(.10,.95,k))*mix(.55,1.,open)*(.65+.35*w);
  if(part>6.5&&uLies>0.)ao*=1.-.55*(1.-smoothstep(uLies-.04,uLies+.16,w))*smoothstep(.06,.20,k); // around the tongue the floor lies in its shadow
  ao=mix(ao,.85,skinny);`;

/** wet flesh with fine bumps and a furrow in the middle */
const TONGUE = `
  float t=vI.y,u=vI.z;
  vec3 g=vL*uInverse;
  float bumps=VOL(g*4.7).g,large=VOL(g*.9).r;
  c=uTongue*(.72+.42*large)*(.92+.16*bumps);
  c*=1.-.32*exp(-pow(abs(t*8.),2.))*smoothstep(.08,.35,u)*(1.-smoothstep(.75,1.,u));
  c=mix(c,uThroat,smoothstep(.55,1.05,u)*.85);
  N=normalize(G+vec3(VOL(g*4.7+vec3(.03,0.,0.)).g-bumps,0.,VOL(g*4.7+vec3(0.,0.,.03)).g-bumps)*.6);
  ro=.20;
  ao=mix(.55,1.,open)*(1.-.60*pow(abs(t),6.))*mix(1.,.28,smoothstep(.45,1.,u));`;

const BALEEN = `
  float v=vI.w,fine=.5+.5*sin(vL.z*uInverse*230.),frayed=smoothstep(.35,1.,v),plate=.5+.5*sin(vI.z*1310.);
  c=mix(uHorn,uHorn*2.4+vec3(.045,.038,.028),fine*(.35+.65*frayed))*(.62+.76*plate); // no two plates next to each other are equally dark
  c=mix(c,uHorn*4.+vec3(.14,.115,.08),frayed*(1.-.45*abs(vI.y))); // the bristles at their ends are pale
  ro=.45;
  ao=mix(.55,1.,open)*(.60+.40*v);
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
  if(inside)key*=ao;
  float ca=abs(VOL(vec3(vW.xz*.045+uT*.014,uT*.030+vW.y*.02)).r-.5)+abs(VOL(vec3(vW.zx*.052-uT*.011,uT*.026)).g-.5);
  ca=pow(clamp(1.-ca*2.3,0.,1.),5.);
  vec3 o=c*(key*vec3(.82,.95,1.12)+am*vec3(1.7,2.3,2.7)+vec3(.30,.62,.85)*ca*(.25+.75*max(G.y,0.))*.85*ao);
  if(inside)o+=c*(SUNLIGHT*.12+vec3(.19,.17,.18))*ao; // wet flesh throws the light about, so a mouth is never a black hole
  bool fin=part>.5&&part<3.5||part>10.5&&!inside||uKind>1.5&&part<.5;
  if(fin){
    float thin=uKind>1.5?smoothstep(.35,.95,vI.z)*.7:(smoothstep(.25,.95,vI.z)*.55+.30*smoothstep(.6,1.,vI.w))*smoothstep(.04,.25,vI.z);
    o+=SUNLIGHT*vec3(.95,.20,.16)*pow(clamp(dot(-N,L)*.5+.5,0.,1.),2.)*thin*.16*(.3+c);
  } // light shines through thin fins
  vec3 R=reflect(-V,N);
  float F=.030+.60*pow(1.-nv,5.);
  o+=(sky(R,ro)+glow(R,L)*.8+ambient(R,L)*.30)*F*ao+SUNLIGHT*(shine(N,V,L,ro)*.55+shine(normalize(G+T*sl.x*.4+B*sl.y*.4),V,L,.26)*.14)*ao;
  if(uStarlight.r>.002)o+=(c*starlight(vW,N)*1.7+starlight(vW,R)*(F*.9+.012))*(.3+.7*ao); // a star fills the sky below it, and wet skin mirrors it
  float rim=pow(1.-clamp(dot(G,V),0.,1.),4.);
  o+=(vec3(.06,.42,.62)*smoothstep(.25,-.65,dot(G,L))+vec3(1.,.16,.30)*smoothstep(-.2,.7,dot(G,L))*.38)*rim*ao*(inside?.25:.85);`;

/** only the one that you are has light of its own */
const GLOW = `
  /* light of its own: specks that wake up with the song, and a pulse that runs from nose to tail */
  if(uGlow>.001&&(part<3.5||part>10.5&&!inside)){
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
    float part=vI.x,s=(uForm.x-vL.z)/uForm.y;
    float facing=dot(G,V);
    if(part<.5&&gl_FrontFacing)G=normalize(G-V*min(facing,0.)); // where the skin is bent, its normal may lean away from you a little, but it does not turn round
    else if(facing<-.12&&(part<5.5||part>7.5&&part<12.5))G=-G; // thin things have two sides. Nobody sees a tongue or the walls of a mouth from behind
    bool inside=part>5.5&&part<9.5||part>12.5; // of the mouth
    vec3 cy=vec3(.05,.80,1.),pk=vec3(1.,.05,.30);
    /* the eyeball: the iris stands where the animal looks */
    if(part>4.5&&part<5.5){${EYEBALL}
    }
    float open=smoothstep(0.,.35,uJaw.x);
    vec3 N=G,c;
    float ro,ao=1.,soft=0.;
    vec3 T=normalize(vT-G*dot(vT,G)+1e-6),B=cross(G,T)*vH;
    vec2 sl=vec2(0.);
    if(part<4.5||part>10.5&&!inside){ /* skin */${SKIN}
    }else if(part<7.5){${MOUTH}
    }else if(part>12.5){${TONGUE}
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
  const tongue = 'tongue' in mouth ? mouth.tongue : null;
  const hasSockets = 'rod' in mouth && !!mouth.rod;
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
    uTongue: { value: linear(flesh.tongue ?? flesh.gum) },
    uLies: { value: tongue ? tongue.wide : 0 }, // how much of the floor the tongue covers
    uSockets: { value: hasSockets ? [mouth.from, mouth.corner, mouth.teeth.lower, 0.075] : [0, 1, 0, 0] }, // from where to where, how many, how far from the middle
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
