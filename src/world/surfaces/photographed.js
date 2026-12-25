// The real planets and moons. They wear photographs, and the cube map under them only holds height, slopes and a mask.
import { CRATER, FLOW, WATER } from './patterns.js';

/* The real planets wear photographs. The cube map under them only holds height, slopes and a mask. */
export const CHART = `uniform vec2 uPhoto;
vec2 onMap(vec3 d){return vec2(atan(d.z,-d.x)*.15915494,.5-asin(clamp(d.y,-1.,1.))*.31830989);}
// no seam where the map ends: the step in the derivative is taken out
vec4 chart(sampler2D t,vec3 d){vec2 u=onMap(d),x=dFdx(u),y=dFdy(u);x.x-=floor(x.x+.5);y.x-=floor(y.x+.5);return textureGrad(t,u,x,y);}
// photographs of planets are brightened a lot. uPhoto turns that back: contrast, strength of the colours
vec3 developed(vec3 c){c=pow(c,vec3(uPhoto.x));return max(mix(vec3(dot(c,vec3(.3,.5,.2))),c,uPhoto.y),0.);}`;
const MAPPED = `uniform sampler2D uMap,uExtra;uniform vec4 uPeak[16];uniform float uRise[16];uniform vec3 uBlank;
${CHART}
// mountains and basins that everybody knows: direction and width in uPeak, height in uRise
float known(vec3 p){
  float h=0.;
  for(int i=0;i<16*uOnce;i++){
    if(uPeak[i].w<=0.)break;
    float d=acos(clamp(dot(p,uPeak[i].xyz),-1.,1.))/uPeak[i].w;
    h+=uRise[i]*exp(-d*d*1.4);
  }
  return h;
}`;

/** @type {Record<string, import('../surfaces.js').Recipe>} */
export const PHOTOGRAPHED = {
  // moons and planets of rock and ice. uMix: how much brightness lifts the ground, craters, ridges, how rough the photograph is made close by
  mapRock: {
    stuff: 'dust',
    lift: 0.026,
    clouds: 'noise',
    map: true,
    mix: [1, 0.5, 0.3, 1],
    paint: `${CRATER}${MAPPED}
float bright(vec3 p){return dot(sqrt(textureLod(uMap,onMap(p),0.).rgb),vec3(.35,.45,.20));}
float rise(vec3 p){
  return .010+known(p)+(bright(p)-.55)*.020*uMix.x+ridge(p*4.1+3.,8)*.022*uMix.z+craters(p,9.,uMix.y,.36)*.22
    +craters(p,25.,uMix.y,.36)*.34+craters(p,61.,uMix.y,.36)*.40+fb(p*31.,5)*.0024;
}
vec2 look(vec3 p,float h){vec3 c=textureLod(uMap,onMap(p),0.).rgb;return vec2(HIGH(h*18.),1.-smoothstep(.010,.045,distance(sqrt(c),uBlank)));}`,
    colour: `
  vec3 c=developed(chart(uMap,P).rgb);
  float v=VOL(P*2.3).r*.5+VOL(P*7.1).g*.3+(.5+.5*e)*.5,seen=1.-m.a;
  c*=mix(.72+.42*v,1.,seen);
  if(uInk[3].r>0.){ // long cracks, as on Europa
    float bend=(VOL(P*1.3).g-.5)*.07+(VOL(P*6.).g-.5)*.007,l=0.;
    for(int i=0;i<18;i++){
      float k=float(i);vec3 n=normalize(vec3(h11(k*3.1),h11(k*5.7+1.),h11(k*9.3+2.))-.5);
      float d=abs(dot(P,n)-(h11(k*2.3+.7)-.5)*1.1+bend),thin=.0028+.0060*h11(k*1.7+.3);
      l=max(l,(exp(-d*d/(thin*thin))-.45*exp(-d*d/(thin*thin*.06)))*smoothstep(-.25,.35,dot(P,n.zxy)+h11(k*7.)-.5));
    }
    c=mix(c,uInk[3],l*.62);
  }
  c*=1.+(grit-.5)*.9*uMix.w;c*=.86+.28*smoothstep(-.3,.5,e);
  alb=c*uInk[0];rough=.88;gloss=.08;
  glow+=uInk[2]*night*smoothstep(.66,.78,VOL(P*5.3).g)*smoothstep(.55,.35,dot(c,vec3(.33)));`,
  },

  // home
  mapEarth: {
    stuff: 'earth',
    deep: 0.05,
    lift: 0.02,
    sea: true,
    clouds: 'map',
    map: true,
    mix: [1, 0, 0, 1],
    paint: `${MAPPED}
float land(vec3 p){return smoothstep(.25,.6,textureLod(uExtra,onMap(p),0.).g);}
float rise(vec3 p){
  vec4 x=textureLod(uExtra,onMap(p),0.);float k=smoothstep(.25,.6,x.g),h=pow(x.r,1.25);
  return k*(.0022+h*.052+ridge(p*23.,6)*h*.030+ridge(p*61.+4.,5)*h*.012+fb(p*47.,4)*.0012);
}
// The photograph does not show how deep the oceans are. Round every coast lies a shelf where light reaches the floor, about 150 kilometres wide, which climbs to a
// beach, and beyond it plains with hills. near, beach: how much land there is around, from smaller pictures, the first with pixels as wide as the shelf
float drowned(vec3 p){
  vec2 u=onMap(p);float wide=log2(float(textureSize(uExtra,0).x)/256.);
  float near=smoothstep(.02,.35,textureLod(uExtra,u,wide).g),beach=smoothstep(.03,.45,textureLod(uExtra,u,max(wide-2.,0.)).g);
  return mix(mix(.70+.30*fb(p*11.,5),.28+.22*fb(p*37.,5),near),.05,beach);
}
vec2 look(vec3 p,float h){float a=land(p);return vec2(HIGH(a<.5?(a-.5)*2.*clamp(drowned(p),.05,.95):h*16.),a);}`,
    colour: `
  vec3 c=chart(uMap,P).rgb;
  if(e<0.){${WATER}
    alb=mix(uInk[1],mix(uInk[1],uInk[0],.5),VOL(P*3.).r);alb=mix(alb,c,.35);alb=mix(alb,uInk[0],smoothstep(.0,.5,m.a)*.6);
  }else{alb=c*(1.+(grit-.5)*.9);alb*=.72+.5*smoothstep(.0,.5,e);rough=.85;gloss=.12;}
  vec3 lamps=chart(uNight,P).rgb;lamps=max(lamps-vec3(.012,.010,.020),0.);
  glow+=lamps*vec3(1.35,1.,.62)*night*(3.+9.*smoothstep(.45,.75,VOL(P*140.).g)*close)*2.2;`,
  },

  // giants, from their portraits
  mapGas: {
    stuff: 'gas',
    deep: 0.05,
    gas: true,
    map: true,
    mix: [1, 1, 1, 1], // unused, contrast, the others do nothing either
    paint: `#undef RAISED
#define RAISED .009
${FLOW}${MAPPED}
vec2 look(vec3 p,float h){
  vec3 q=flow(p,.008);float t=dot(sqrt(textureLod(uMap,onMap(q),0.).rgb),vec3(.35,.45,.20));
  return vec2(clamp(.5+(t-.75)*1.2+.13*fb(q*vec3(9.,44.,9.),6)+.08*fb(q*vec3(3.,60.,3.)+4.,6),0.,1.),fb(q*vec3(14.,40.,14.)+9.,6)+.5);
}`,
    colour: `
  vec3 c=developed(chart(uMap,P).rgb);
  float v=(m.r-.5)*.8+(m.a-.5)*.5+(VOL(P*vec3(5.,38.,5.)).g-.5)*.35;
  alb=c*(1.+v*.55*uMix.y)*uInk[0];rough=.75;gloss=.12;`,
  },
};
