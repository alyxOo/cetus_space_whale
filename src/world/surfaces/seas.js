// Worlds with open water: seas and forests, an ocean like an eye, rivers, lakes of oil, islands.
import { WATER } from './patterns.js';

// clouds that are painted together with the ground
const CLOUDS = `
float weather(vec3 p,float much){
  vec3 q=p;
  for(int i=0;i<4*uOnce;i++){float k=float(i);q=normalize(q+swirl(q*(1.6+k*1.1)+k*5.)*.055/(1.+k*.5));}
  return smoothstep(.02,.62,fb(q*2.1+40.,8)+.30*fb(p*1.1+61.,3)+much)*(.55+.45*smoothstep(-.2,.3,fb(q*9.,4)));
}`;

/** @type {Record<string, import('../surfaces.js').Recipe>} */
export const SEAS = {
  // seas, forests and snowy ranges
  ocean: {
    stuff: 'earth',
    deep: 0.055,
    lift: 0.03,
    sea: true,
    clouds: 'mask',
    mix: [0.035, 1, 0.06, 0.8], // sea level, size of the land, clouds, where the ice begins
    paint: `
float land(vec3 p){vec3 q=p*1.12*uMix.y,w=q+.42*vec3(fb(q*1.34+3.,4),fb(q*1.34+13.,4),fb(q*1.34+23.,4));return fb(w+5.4,8)*1.15-uMix.x;}
float rise(vec3 p){float c=land(p);return c<0.?c*.012:c*.05+ridge(p*2.9+.35*fb(p*3.,3),9)*smoothstep(.0,.26,c)*.105+fb(p*21.,4)*.004;}
${CLOUDS}
vec2 look(vec3 p,float h){float c=land(p);return vec2(HIGH(c<0.?c*2.:h*8.6),weather(p,uMix.z));}`,
    colour: `
  float veg=VOL(P*1.35+.3).r,ice=smoothstep(uMix.w,uMix.w+.10,abs(P.y)+(veg-.5)*.35);
  if(e<0.){${WATER}
    alb=mix(alb,vec3(.55,.62,.72),ice);rough+=.4*ice;gloss*=1.-ice*.8;
    glow+=uInk[0]*exp(-depth*26.)*.6*night;
  }else{
    vec3 low=mix(uInk[2],uInk[3],smoothstep(.42,.66,veg+.25*(grit-.5)));
    alb=mix(vec3(.34,.24,.20),low,smoothstep(.0,.035,e));
    alb=mix(alb,uInk[4],smoothstep(.20,.42,e+.12*(grit-.5)));
    alb=mix(alb,uInk[5],max(ice,smoothstep(.50,.62,e+.10*(grit-.5))));
    rough=.8;gloss=.12;
    float lamps=smoothstep(.45,.62,veg)*(1.-smoothstep(.1,.3,e));
    glow+=vec3(1.,.62,.26)*lamps*night*(smoothstep(.70,.86,VOL(P*37.).g)*1.3+smoothstep(.66,.9,VOL(P*121.).g)*1.6);
  }`,
  },

  // one side always faces the star: an open sea like an eye, ice all around it
  eyeball: {
    stuff: 'ice',
    deep: 0.05,
    lift: 0.014,
    sea: true,
    still: true,
    clouds: 'mask',
    mix: [0.66, 1, 0, 0], // how wide the eye is open, the others do nothing
    paint: `
float open(vec3 p){return acos(clamp(dot(p,uEye),-1.,1.))+.13*fb(p*2.6+3.,5)+.05*fb(p*9.,4)-uMix.x;}
float crack(vec3 p){
  vec3 w=p+.14*vec3(gn(p*2.),gn(p*2.+7.),gn(p*2.+15.));
  return pow(max(0.,1.-abs(gn(w*2.3+3.))),60.)+.7*pow(max(0.,1.-abs(gn(w*5.6+11.))),40.);
}
float floe(vec3 p,float a){
  vec3 q=p+.012*vec3(gn(p*19.),gn(p*19.+3.),gn(p*19.+8.)),c=cells(q*17.),d=cells(q*43.);
  return max(step(c.z,a*1.5-.2)*smoothstep(.03,.07,c.y-c.x-.13*(1.-a)),step(d.z,a*1.2-.1)*smoothstep(.04,.08,d.y-d.x-.12*(1.-a)));
}
float ground(vec3 p,out float solid){
  float a=open(p),near=clamp(a/.30+.5,0.,1.);
  solid=max(smoothstep(.13,.19,a),a>-.16?floe(p,near)*step(.02,near):0.);
  return solid*(.0035+(ridge(p*5.+2.,7)*.030+fb(p*3.,5)*.012)*smoothstep(.15,.7,a)-.010*crack(p)*smoothstep(.2,.3,a));
}
float rise(vec3 p){float k;return max(ground(p,k),0.);}
vec2 look(vec3 p,float h){
  float k;ground(p,k);
  vec3 e=normalize(cross(uEye,vec3(.3,1.,.2))),n=cross(uEye,e);
  float r=acos(clamp(dot(p,uEye),-1.,1.)),g=2.9*exp(-r*2.6);
  vec3 q=p*cos(g)+cross(uEye,p)*sin(g)+uEye*dot(uEye,p)*(1.-cos(g));
  float arm=.5+.5*sin(atan(dot(q,n),dot(q,e))*3.+r*9.),
    cl=smoothstep(.0,.55,fb(q*2.4+40.,8)+.32*arm*exp(-r*r*2.6)+.14*exp(-r*3.)-.05)*(1.-.75*exp(-r*r*900.))
      *smoothstep(2.4,1.2,r);
  return vec2(HIGH(mix(-.25-.6*smoothstep(.1,-.5,open(p)),.004+h*22.,smoothstep(.45,.55,k))),cl);
}`,
    colour: `
  if(e<0.){${WATER}
    glow+=uInk[0]*.05;
  }else{
    float v=VOL(P*2.2).r*.6+grit*.4;
    alb=mix(uInk[2],uInk[3],smoothstep(.3,.7,v));alb=mix(alb,uInk[4],smoothstep(.02,.0,e)*.7);rough=.45;gloss=.6;
    float vein=smoothstep(.63,.70,VOL(P*3.7+VOL(P*9.).g*.12).r);glow+=uInk[5]*vein*night*.5;
  }`,
  },

  // rivers through woods that glow at night
  forest: {
    stuff: 'leaves',
    deep: 0.03,
    lift: 0.026,
    sea: true,
    clouds: 'noise',
    cover: 0.24,
    mix: [0.16, 1, 1, 0], // how much stands above the lakes, size, night glow
    paint: `
float hills(vec3 p){vec3 q=p*uMix.y;return fb(q*1.35+1.4+.35*vec3(fb(q*2.,4),fb(q*2.+9.,4),fb(q*2.+17.,4)),7)+uMix.x;}
float river(vec3 p){
  vec3 q=p*uMix.y,w=q+.11*vec3(gn(q*3.1),gn(q*3.1+7.),gn(q*3.1+13.))+.03*vec3(gn(q*11.),gn(q*11.+7.),gn(q*11.+13.));
  return max(pow(max(0.,1.-abs(gn(w*1.9+2.))),46.),pow(max(0.,1.-abs(gn(w*4.4+9.))),34.)*.9);
}
float rise(vec3 p){
  float a=hills(p),h=a<0.?a*.02:a*.045+ridge(p*3.4+2.,8)*smoothstep(.05,.48,a)*.092,
    w=smoothstep(.30,.75,river(p)*(.80+.75*gn(p*4.7+3.)))*(1.-smoothstep(.30,.55,a));
  vec3 c=cells(p*74.);
  return mix(h+.004,-.010,w)+(1.-w)*step(0.,a)*max(0.,.5-c.x)*.0062*(1.-smoothstep(.45,.62,a));
}
vec2 look(vec3 p,float h){return vec2(HIGH(h<0.?h*30.:h*9.6),smoothstep(-.1,.45,fb(p*2.6+20.,6)+.2*gn(p*23.)));}`,
    colour: `
  if(e<0.){${WATER}
    glow+=uInk[5]*.22*night*uMix.z*smoothstep(.55,.75,VOL(P*31.+uT*.01).g);
  }else{
    float crown=VOL(P*63.).g*.5+VOL(P*150.).g*.5;
    alb=mix(uInk[2],uInk[3],smoothstep(.25,.75,m.a+.4*(grit-.5)));alb*=.55+.9*crown;
    alb=mix(alb,uInk[4],smoothstep(.42,.62,e+.14*(grit-.5)));rough=.85;gloss=.10;
    float spots=smoothstep(.60,.78,VOL(P*52.).g)*smoothstep(.35,.7,VOL(P*4.3).r),veins=smoothstep(.60,.66,VOL(P*5.+.2*VOL(P*13.).r).g);
    // close by it is the trees that shine, and between them only moss, see world/growth/
    float among=1.-smoothstep(160.,520.,far);spots=mix(spots,.3*smoothstep(.66,.80,VOL(D*57.).g),among);veins*=1.-among;
    glow+=mix(uInk[5],uInk[3]*2.,VOL(P*2.7).r)*(spots*1.4+veins*.5)*(1.-smoothstep(.35,.5,e))*(night*.95+.05)*uMix.z*(.75+.25*sin(uT*.7+m.a*30.));
  }`,
  },

  // orange fog over lakes of oil
  haze: {
    stuff: 'sand',
    deep: 0.03,
    lift: 0.012,
    sea: true,
    clouds: 'noise',
    cover: 0.36,
    mix: [0.1, 1, 0, 0], // how much stands above the lakes, size
    paint: `
float hills(vec3 p){vec3 q=p*uMix.y;return fb(q*1.6+8.+.3*vec3(fb(q*2.4,4),fb(q*2.4+9.,4),fb(q*2.4+17.,4)),7)+uMix.x-.10*smoothstep(.5,.95,abs(p.y));}
float rise(vec3 p){
  float a=hills(p),bay=pow(max(0.,1.-abs(gn(p*6.+.2*vec3(gn(p*13.),gn(p*13.+4.),gn(p*13.+8.))))),22.)*smoothstep(.22,.0,a),h=a-bay*.12;
  float dune=pow(.5+.5*sin(p.y*150.+5.*gn(p*5.)),2.)*smoothstep(.45,.15,abs(p.y))*smoothstep(.05,.2,h);
  return h<0.?h*.02:h*.05+ridge(p*5.,6)*smoothstep(.1,.5,h)*.030+dune*.0030;
}
vec2 look(vec3 p,float h){return vec2(HIGH(h<0.?h*60.:h*20.),smoothstep(-.3,.5,fb(p*3.1+30.,6)));}`,
    colour: `
  if(e<0.){${WATER}
    rough=.10;gloss=3.4;fine*=.25;
  }else{
    alb=mix(uInk[2],uInk[3],smoothstep(.2,.8,m.a+.5*(grit-.5)));alb=mix(alb,uInk[4],smoothstep(.35,.7,e));alb*=.8+.4*grit;rough=.85;gloss=.12;
    glow+=uInk[5]*night*.12*smoothstep(.62,.72,VOL(P*17.).g);
  }`,
  },

  // rings of islands around lagoons
  reef: {
    stuff: 'sand',
    deep: 0.035,
    lift: 0.012,
    sea: true,
    clouds: 'noise',
    cover: 0.3,
    mix: [0.6, 1, 1, 0], // how many atolls, size, glow at night
    paint: `
float atolls(vec3 p,float scale,float share){
  vec3 q=p*scale+.35*vec3(gn(p*scale*1.3),gn(p*scale*1.3+4.),gn(p*scale*1.3+9.)),c=cells(q);
  if(c.z>share)return -1.;
  float r=.20+.20*fract(c.z*37.),d=(c.x-r)/.085,rim=exp(-d*d)*(.72+.75*gn(q*3.7)),inside=smoothstep(.10,-.06,c.x-r)*.44;
  float h=max(rim,inside)-.52-.5*smoothstep(r+.05,r+.34,c.x);
  return mix(-1.,h,smoothstep(0.,.2,c.y-c.x)); // it ends before the next cell begins, or a wall would stand there
}
float shape(vec3 p){vec3 q=p*uMix.y;return max(max(atolls(q,3.1,uMix.x),atolls(q+3.,7.3,uMix.x)),atolls(q+7.,17.,uMix.x*.8))+.12*fb(p*11.,5)+.05*fb(p*1.5,3);}
float rise(vec3 p){float h=shape(p);return h<0.?h*.010:h*.050+fb(p*41.,4)*.002;}
vec2 look(vec3 p,float h){float a=shape(p);return vec2(HIGH(a<0.?a*1.25:a*3.2),smoothstep(-.25,.4,fb(p*37.,5)+.4*gn(p*9.)));}`,
    colour: `
  if(e<0.){${WATER}
    float shoal=exp(-depth*7.);
    alb=mix(alb,uInk[2],shoal*.85);
    alb=mix(alb,mix(uInk[4],uInk[5],VOL(P*9.).r),shoal*smoothstep(.52,.72,m.a+.3*(VOL(P*61.).g-.5))*.62);
    glow+=mix(uInk[0],uInk[5],m.a)*shoal*night*.75*uMix.z*(.6+.6*VOL(P*47.+uT*.012).g);glow+=uInk[2]*shoal*.05;
  }else{
    alb=mix(vec3(.78,.70,.58),uInk[3],smoothstep(.06,.20,e+.14*(grit-.5)));alb*=.75+.5*grit;rough=.85;gloss=.12;
  }`,
  },
};
