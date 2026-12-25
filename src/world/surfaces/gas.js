// Worlds without a ground: storms, bands, embers and dark glass that is all cloud.
import { FLOW } from './patterns.js';

/** @type {Record<string, import('../surfaces.js').Recipe>} */
export const GAS = {
  // a small giant of storms within storms
  storms: {
    stuff: 'gas',
    deep: 0.05,
    gas: true,
    mix: [0.078, 9.5, 0.5, 0.75], // turbulence, bands, share of the red spots, lightning
    paint: `${FLOW}
vec2 look(vec3 p,float h){
  vec3 q=flow(p,uMix.x);
  float n=fb(q*vec3(2.1,5.2,2.1)+9.,6);
  return vec2(clamp(.5+.27*sin(q.y*uMix.y+1.7*fb(q*1.7,4))+.52*n,0.,1.),smoothstep(.02,.52,fb(q*vec3(3.6,10.,3.6)+31.,8)+.12*sin(q.y*21.)));
}`,
    colour: `
  float v=m.r;
  alb=mix(uInk[0],uInk[1],smoothstep(.18,.50,v));alb=mix(alb,uInk[2],smoothstep(.46,.72,v));alb=mix(alb,uInk[3],smoothstep(.70,.95,v));
  alb=mix(alb,uInk[4],smoothstep(.58,.68,v)*(1.-smoothstep(.68,.80,v))*smoothstep(.45,.70,VOL(P*.9).r)*uMix.z*1.5);
  alb=mix(alb,uInk[5],m.a*.62);rough=.7;gloss=.2;
  float where=VOL(vec3(floor(uT*1.6)*.37,P.x*.4,P.z*.4)).r;
  glow+=vec3(.55,.75,1.)*smoothstep(.60,.74,VOL(P*2.2+floor(uT*3.)*.31).r)*step(.62,where)*(1.-m.a)*night*fract(-uT*3.)*(1.-uStill)*2.4*uMix.w;`,
  },

  // bands, jets and one storm that never ends
  bands: {
    stuff: 'gas',
    deep: 0.05,
    gas: true,
    mix: [0.014, 1, 0.135, 1], // turbulence, number of bands, size of the great storm, contrast
    paint: `${FLOW}
vec2 look(vec3 p,float h){
  vec3 a=h33(vec3(3.,5.,7.)),O=normalize(vec3(a.x,-.36-.12*a.y,a.z)+1e-3),e=normalize(cross(vec3(0.,1.,0.),O)),n=cross(O,e);
  vec2 s=vec2(dot(p,e)*.62,dot(p,n));
  float r=length(s)/uMix.z*step(0.,dot(p,O))+step(dot(p,O),0.)*9.,g=3.4*exp(-r*r);
  vec3 q=p*cos(g)+cross(O,p)*sin(g)+O*dot(O,p)*(1.-cos(g));
  q=flow(q,uMix.x);q=normalize(q+swirl(q*vec3(7.,11.,7.))*uMix.x*.30+swirl(q*vec3(17.,27.,17.))*uMix.x*.12);
  float y=(q.y+.006*fb(q*3.,4))*uMix.y,
    t=.5
      +uMix.w
        *(.20*sin(y*25.+.6)+.15*sin(y*43.+2.)+.13*sin(y*11.+1.2)+.36*fb(q*vec3(2.8,26.,2.8)+3.,8)
          +.10*fb(q*vec3(9.,40.,9.),5));
  return vec2(clamp(t,0.,1.),max(1.-smoothstep(.75,1.05,r),smoothstep(.36,.55,fb(q*vec3(6.,15.,6.)+77.,6))*.35));
}`,
    colour: `
  float v=m.r;
  alb=mix(uInk[0],uInk[1],smoothstep(.10,.38,v));alb=mix(alb,uInk[2],smoothstep(.36,.60,v));alb=mix(alb,uInk[3],smoothstep(.58,.84,v));
  alb=mix(alb,mix(uInk[4],uInk[5],smoothstep(.35,.75,v)),m.a*.85);
  alb*=.86+.28*VOL(P*vec3(5.,38.,5.)).g;rough=.75;gloss=.15;`,
  },

  // so close to its star that it glows in the dark
  ember: {
    stuff: 'gas',
    deep: 0.05,
    gas: true,
    mix: [0.075, 1, 0, 1], // turbulence, number of bands, unused, glow
    paint: `${FLOW}
vec2 look(vec3 p,float h){
  vec3 q=flow(p,uMix.x);
  float y=q.y*uMix.y,t=.5+.24*sin(y*13.+1.3*fb(q*2.,4))+.12*sin(y*29.)+.55*fb(q*vec3(3.,14.,3.)+3.,8);
  return vec2(clamp(t,0.,1.),smoothstep(.05,.6,fb(q*vec3(5.,16.,5.)+50.,7)+.18));
}`,
    colour: `
  float v=m.r,hole=smoothstep(.62,.18,v)*(1.-m.a*.8);
  alb=mix(uInk[0],uInk[1],smoothstep(.15,.55,v));alb=mix(alb,uInk[2],smoothstep(.55,.9,v));alb=mix(alb,uInk[3],m.a*.5);rough=.8;gloss=.1;
  float stir=.7+.6*VOL(P*vec3(4.,13.,4.)+vec3(uT*.004,0.,0.)).g;
  glow+=mix(uInk[4],uInk[5],pow(hole,2.))*hole*stir*(.25+1.6*night)*uMix.w;`,
  },

  // dark glass with colours like a soap bubble
  opal: {
    stuff: 'gas',
    deep: 0.05,
    gas: true,
    mix: [0.088, 1, 1, 0], // turbulence, size, shine
    paint: `${FLOW}
vec2 look(vec3 p,float h){
  vec3 q=flow(p*uMix.y,uMix.x);
  float a=fb(q*1.7+4.,6),b=fb(q*vec3(3.1,6.,3.1)+a*1.6+11.,6);
  return vec2(clamp(.5+.75*a+.25*b,0.,1.),smoothstep(.35,.95,pow(max(0.,1.-abs(b*2.1)),5.)));
}`,
    colour: `
  float v=m.r,film=v*2.6+(1.-ndv)*1.5+VOL(P*.7).r*.8;
  vec3 shine3=.5+.5*cos(6.2832*(film+vec3(0.,.33,.62)));
  alb=mix(uInk[0],uInk[1],smoothstep(.3,.8,v));alb=mix(alb,uInk[2],m.a*.6);
  vec3 tones=mix(uInk[3],uInk[4],shine3.x)+uInk[5]*shine3.z;
  alb+=tones*shine3.y*.30;rough=.16;gloss=3.*uMix.z;
  glow+=tones*(pow(m.a,2.)*.55+.12*pow(1.-ndv,2.))*(.35+.65*night)*uMix.z;`,
  },
};
