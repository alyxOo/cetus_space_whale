// Frozen worlds: a cracked shell with light below, and Pluto with its heart.
import { CRATER } from './patterns.js';

/** @type {Record<string, import('../surfaces.js').Recipe>} */
export const ICE = {
  // a frozen shell, cracked by tides, light from the sea below
  ice: {
    stuff: 'ice',
    deep: 0.06,
    shell: true,
    lift: 0.011,
    clouds: false,
    mix: [1, 0.3, 0.9, 1], // cracks, craters, glow, size
    paint: `${CRATER}
float crack(vec3 p){
  vec3 q=p*uMix.w,w=q+.16*vec3(gn(q*2.),gn(q*2.+7.),gn(q*2.+15.))+.03*vec3(gn(q*9.),gn(q*9.+7.),gn(q*9.+15.));
  return uMix.x*(pow(max(0.,1.-abs(gn(w*1.7+3.))),84.)+.75*pow(max(0.,1.-abs(gn(w*3.6+11.))),56.)+.5*pow(max(0.,1.-abs(gn(w*8.3+23.))),30.));
}
float rise(vec3 p){
  float c=crack(p),side=smoothstep(.05,.35,c)*(1.-smoothstep(.35,.9,c));
  return fb(p*3.1,8)*.022-smoothstep(.3,1.,c)*.020+side*.006+craters(p,4.3,uMix.y,.34)*.20
    +craters(p,13.,uMix.y,.30)*.30+ridge(p*7.+3.,6)*.010+fb(p*27.,4)*.0024;
}
vec2 look(vec3 p,float h){return vec2(HIGH(h*18.),clamp(crack(p),0.,1.));}`,
    colour: `
  float v=VOL(P*1.7+.2).r*.55+(.5+.5*e)*.45,k=m.a;
  alb=mix(uInk[0],uInk[1],smoothstep(.30,.62,v));alb=mix(alb,uInk[2],smoothstep(.15,.8,k)*.80);alb*=.82+.36*grit;
  rough=.30+.25*v;gloss=.75;
  glow+=mix(uInk[3],uInk[4],smoothstep(.40,.60,VOL(P*.8).r))*pow(k,1.6)*(1.1+.5*sin(uT*.9+v*20.))*(.35+.65*night)*1.5*uMix.z;
  glow+=uInk[5]*pow(1.-ndv,2.)*.25;`,
  },

  // Pluto: a smooth, bright plain in the shape of a heart, and west of it the dark land that was first called the Whale
  heart: {
    stuff: 'snow',
    lift: 0.02,
    clouds: false,
    only: true,
    mix: [0.5, 1, 0, 0],
    paint: `${CRATER}
vec2 local(vec3 p){
  vec3 H=normalize(vec3(-.10,.36,1.)),e=normalize(cross(vec3(0.,1.,0.),H)),n=cross(H,e);
  return dot(p,H)<.1?vec2(9.):vec2(dot(p,e),dot(p,n))/.40;
}
float heart(vec3 p){
  vec2 q=local(p);
  q.y=q.y*1.02+.10;
  q+=.07*vec2(fb(p*6.,4),fb(p*6.+9.,4));
  float a=dot(q,q)-1.;
  return smoothstep(.10,-.10,a*a*a-q.x*q.x*q.y*q.y*q.y);
}
float whale(vec3 p){vec2 q=local(p)-vec2(-2.05,-1.05);q+=.30*vec2(fb(p*3.+4.,5),fb(p*3.+14.,5));return smoothstep(.95,.45,length(q*vec2(.72,1.75)));}
float rise(vec3 p){
  vec2 q=local(p);float k=heart(p),west=k*smoothstep(.12,-.10,q.x);
  vec3 c=cells(p*11.+.2*vec3(gn(p*7.),gn(p*7.+4.),gn(p*7.+8.)));
  float rough=fb(p*3.,7)*.020+craters(p,4.1,uMix.x,.38)*.26+craters(p,11.,uMix.x,.36)*.40+craters(p,29.,uMix.x,.34)*.45+ridge(p*6.,6)*.012;
  float shore=smoothstep(.0,.5,k)*smoothstep(1.,.5,k)*smoothstep(.2,-.3,q.x);
  return mix(rough+shore*(.012+.030*ridge(p*13.,4)),-.008-.0022*smoothstep(.07,.0,c.y-c.x),west)+k*(1.-west)*.004+.008;
}
vec2 look(vec3 p,float h){return vec2(HIGH(h*18.),clamp(.42+.30*fb(p*2.1+6.,6)+.62*heart(p)-.55*whale(p),0.,1.));}
`,
    colour: `
  float v=m.a+.10*(grit-.5);
  alb=mix(uInk[3],uInk[0],smoothstep(.0,.22,v));
  alb=mix(alb,uInk[1],smoothstep(.22,.55,v));
  alb=mix(alb,uInk[4],smoothstep(.50,.72,v));
  alb=mix(alb,uInk[2],smoothstep(.70,.92,v));
  alb*=.80+.40*grit;rough=.75-.25*smoothstep(.7,.95,v);gloss=.10+.35*smoothstep(.7,.95,v);`,
  },
};
