// Dry ground: a city, lava, craters, dunes, crystals and salt.
import { CRATER } from './patterns.js';

/** @type {Record<string, import('../surfaces.js').Recipe>} */
export const LAND = {
  // one city from pole to pole
  city: {
    stuff: 'metal',
    lift: 0.012,
    clouds: 'noise',
    cover: 0.14,
    mix: [0, 1, 0, 0], // how much open country, size of the quarters
    paint: `
float dense(vec3 p){return smoothstep(-.22+uMix.x,.34+uMix.x,fb(p*1.7+2.,6));}
float rise(vec3 p){
  float d=dense(p);vec3 c=cells(p*23.*uMix.y),e=cells(p*61.*uMix.y);
  return d*(c.z*smoothstep(.0,.10,c.y-c.x)*.0075+step(.86,e.z)*e.z*smoothstep(.0,.16,e.y-e.x)*.0062+e.z*.0018)+fb(p*3.,5)*.004+.002;
}
vec2 look(vec3 p,float h){
  float d=dense(p),v=0.;
  vec3 q=p*uMix.y,w=q+.030*vec3(gn(q*7.),gn(q*7.+9.),gn(q*7.+19.)),a=cells(w*4.6),b=cells(w*12.5),c=cells(q*34.),g=cells(q*88.),o=cells(q*1.75+3.);
  v+=exp(-pow((a.y-a.x)/.026,2.))*.85+exp(-pow((b.y-b.x)/.045,2.))*.55*d+exp(-pow((c.y-c.x)/.070,2.))*.36*d*d;
  v+=step(.35,o.z)*(1.-smoothstep(.10,.34,o.x))*(pow(.5+.5*cos(o.x*150.),10.)*.75+exp(-o.x*o.x*420.)*1.4);
  v+=step(.30,g.z)*exp(-g.x*g.x*20.)*(.10+1.15*d)*.95;
  return vec2(HIGH(max(h*56.,0.)),clamp(v*(.20+.80*d)*.80,0.,1.));
}`,
    colour: `
  float v=m.a,hue=VOL(P*1.7+.4).r*.8+VOL(P*4.3).r*.2;
  alb=mix(uInk[0],uInk[1],grit);rough=.42;gloss=.8;
  vec3 lamp=hue<.50?uInk[2]:hue<.56?uInk[3]:hue<.62?uInk[4]:uInk[5];
  glow+=lamp*v*v*(4.4+1.6*night)+vec3(1.,.80,.55)*pow(v,5.)*5.;
  glow+=lamp*smoothstep(.62,.80,VOL(P*24.+vec3(uT*.02,0.,uT*.014)).g)*v*2.2;
  glow+=mix(lamp,vec3(1.,.8,.6),.5)*smoothstep(.68,.80,VOL(P*171.).g)*close*(.25+v)*1.4;`,
  },

  // black basalt, volcanoes, rivers and lakes of fire
  lava: {
    stuff: 'ash',
    lift: 0.03,
    clouds: false,
    mix: [1, 0.55, 1, 1], // cracks, volcanoes, brightness, size
    paint: `
float cone(vec3 p,float scale,float share){
  vec3 c=cells(p*scale);
  if(c.z>share)return 0.;
  float d=c.x/.42;
  return max(0.,pow(max(0.,1.-d),1.7)-max(0.,1.-d/.16)*.42)/scale;
}
float crack(vec3 p){
  vec3 q=p*uMix.w,w=q+.10*vec3(gn(q*3.),gn(q*3.+7.),gn(q*3.+15.));vec3 a=cells(w*3.1),b=cells(w*8.3),c=cells(w*21.);
  return uMix.x
    *max(max(exp(-pow((a.y-a.x)/.045,2.)),exp(-pow((b.y-b.x)/.060,2.))*.72*smoothstep(-.25,.2,gn(q*2.3))),
      exp(-pow((c.y-c.x)/.085,2.))*.42*smoothstep(-.1,.3,gn(q*3.7+4.)));
}
float plain(vec3 p){return fb(p*1.6+2.,6)+.16;}
float rise(vec3 p){
  float a=plain(p),h=a<0.?0.:a*.05+ridge(p*2.4+3.,8)*smoothstep(.02,.4,a)*.07;
  return h+cone(p,2.3,uMix.y)*.22+cone(p,5.7,uMix.y)*.20+(fb(p*17.,5)*.004-crack(p)*.0045)*smoothstep(-.02,.05,a);
}
vec2 look(vec3 p,float h){
  float a=plain(p),lake=1.-smoothstep(-.03,.0,a);
  vec3 c=cells(p*2.3),e=cells(p*5.7);
  float mouth=max(step(c.z,uMix.y)*(1.-smoothstep(.030,.066,c.x)),step(e.z,uMix.y)*(1.-smoothstep(.030,.066,e.x)));
  return vec2(HIGH(max(h*12.,0.)),clamp(max(max(lake,mouth),crack(p)*(1.-smoothstep(.02,.10,h))),0.,1.));
}`,
    colour: `
  float k=m.a,a=VOL(P*5.3+vec3(uT*.0035,uT*.002,0.)).r,b=VOL(P*17.+a*.5-vec3(0.,uT*.006,uT*.004)).g,c=VOL(P*47.+b*.3).g;
  // a skin of dark plates drifts on the melt, the light comes through between them
  float seam=exp(-abs(b-.5)*34.)+.55*exp(-abs(c-.5)*24.)*nearer,skin=smoothstep(.42,.60,a),
    hot=smoothstep(.25,1.,k)*mix(.30+.55*seam,1.,skin*(1.-smoothstep(.55,.95,k)*.72));
  alb=mix(uInk[0],uInk[1],smoothstep(.35,.7,VOL(P*2.1).r*.6+grit*.5));alb=mix(alb,uInk[2],smoothstep(.24,.8,e)*.7);rough=.62;gloss=.5;
  glow+=(mix(uInk[3]*.55,uInk[4],smoothstep(.30,.80,hot))*hot*hot*2.2+uInk[5]*pow(hot,5.)*1.6)*uMix.z;
  glow+=uInk[3]*.10*smoothstep(.0,.5,k)*(1.-hot);`,
  },

  // an old, airless face
  craters: {
    stuff: 'dust',
    lift: 0.02,
    clouds: false,
    mix: [0.55, 1, 0.5, 0], // share of cells with a crater, size, bright rays, dark seas (higher is more, below -0.4 there are none)
    paint: `${CRATER}
float mare(vec3 p){return smoothstep(-.10+uMix.w,.12+uMix.w,fb(p*1.25+7.,5));}
float rise(vec3 p){
  vec3 q=p*uMix.y;float dry=mare(p);
  return fb(p*2.3,7)*.016*(.25+.75*dry)+dry*.006+craters(q,1.9,uMix.x*.6,.42)*.16
    +craters(q,4.7,uMix.x,.38)*(.4+.6*dry)*.34+craters(q,11.,uMix.x,.36)*(.25+.75*dry)*.46
    +craters(q,27.,uMix.x,.34)*.50+craters(q,63.,uMix.x,.34)*.50+fb(p*33.,4)*.0016;
}
float rays(vec3 p){
  vec3 q=p*uMix.y*1.9,i=floor(q),f=fract(q);float s=0.;
  for(int x=-1;x<2*uOnce;x++)for(int y=-1;y<2*uOnce;y++)for(int z=-1;z<2*uOnce;z++){
    vec3 g=vec3(x,y,z),o=h33(i+g);float id=fract(dot(o,vec3(17.3,9.1,5.7))*7.31);
    if(id>uMix.z*.35)continue;
    vec3 v=g+o*.36+.5-f;float d=length(v)/.42;vec3 n=v/max(length(v),1e-3);
    s+=exp(-d*.95)*smoothstep(.05,.55,gn(n*7.+o*9.)+.35*gn(n*19.+o*5.))*1.5+exp(-d*d*1.2)*.55;
  }
  return s;
}
vec2 look(vec3 p,float h){return vec2(HIGH(h*16.),clamp(.5*mare(p)+.5*clamp(rays(p),0.,1.),0.,1.));}`,
    colour: `
  float old=smoothstep(.0,.5,m.a),ray=smoothstep(.5,1.,m.a),v=VOL(P*2.3).r*.6+VOL(P*7.).g*.4;
  alb=mix(uInk[0],mix(uInk[1],uInk[2],smoothstep(.35,.65,v)),old);alb=mix(alb,uInk[3],smoothstep(.2,.7,e+.24*(grit-.5))*.5);alb=mix(alb,uInk[4],ray*.85);
  alb*=.80+.40*grit;rough=.92;gloss=.06;
  glow+=uInk[5]*ray*night*.25;`,
  },

  // sand seas between terraced canyons
  dunes: {
    stuff: 'sand',
    lift: 0.024,
    clouds: 'noise',
    cover: 0.18,
    mix: [0, 1, 1, 1], // share of rock, size, length of the dunes, terraces
    paint: `
float rock(vec3 p){vec3 q=p*uMix.y;return fb(q*1.5+4.+.5*vec3(fb(q*2.1,4),fb(q*2.1+9.,4),fb(q*2.1+17.,4)),7)+uMix.x;}
float steps(float x){float n=x*9.,k=floor(n),f=n-k;return (k+smoothstep(.55,.95,f)+f*.18)/9.;}
float wind(vec3 p){
  vec3 q=p+.05*vec3(gn(p*3.),gn(p*3.+5.),gn(p*3.+9.));
  float a=sin(dot(q,normalize(vec3(1.,.25,.4)))*150.*uMix.z+4.*gn(q*7.)+1.5*gn(q*23.));
  return pow(.5+.5*a,2.2)*(.25+.75*smoothstep(-.2,.35,gn(p*4.+30.)));
}
float rise(vec3 p){
  float r=rock(p),k=smoothstep(.02,.07,r),gorge=pow(max(0.,1.-abs(gn(p*2.6*uMix.y+.3*vec3(gn(p*6.),gn(p*6.+4.),gn(p*6.+8.))))),16.);
  float h=mix(.004+wind(p)*.0062,mix(r,steps(r),uMix.w)*.13+.006,k);
  return max(h*(1.-.86*gorge*k),0.)+ridge(p*19.,5)*.0035*k+fb(p*5.,4)*.002;
}
vec2 look(vec3 p,float h){return vec2(HIGH(max(h*15.,0.)),smoothstep(.02,.07,rock(p)));}`,
    colour: `
  float layer=e*23.+2.2*VOL(P*3.).r+.8*grit,stripe=.5+.5*sin(layer*1.9);
  vec3 sand=mix(uInk[0],uInk[1],smoothstep(.35,.65,VOL(P*1.9).r*.7+grit*.3)),stone=mix(uInk[2],uInk[3],smoothstep(.25,.75,stripe));
  stone=mix(stone,uInk[4],smoothstep(.55,.85,e));
  alb=mix(sand,stone,m.a);alb*=.84+.32*grit;rough=.88;gloss=.10+.25*(1.-m.a);
  float ripple=VOL(P*vec3(210.,90.,150.)).g-.5;fine+=(vec3(1.,.2,.4)*ripple*.5)*(1.-m.a)*close;
  glow+=uInk[5]*smoothstep(.62,.74,VOL(P*29.).g)*night*m.a*.5;`,
  },

  // a world that grew like a geode: six sided points of every size, light in the gaps between them
  crystal: {
    stuff: 'crystal',
    lift: 0.028,
    clouds: false,
    mix: [1, 1, 1, 0], // size, how many large ones, glow
    paint: `
// x: height of the highest point here, y: how far the next one is below it
vec2 druse(vec3 p,float scale,float share){
  vec3 q=p*scale,i=floor(q),f=fract(q),t=normalize(cross(vec3(.31,.89,.33),p)),b=cross(p,t);
  float first=0.,second=0.;
  for(int x=-1;x<2*uOnce;x++)for(int y=-1;y<2*uOnce;y++)for(int z=-1;z<2*uOnce;z++){
    vec3 g=vec3(x,y,z),o=h33(i+g);
    float id=fract(dot(o,vec3(17.3,9.1,5.7))*7.31);
    if(id>share)continue;
    vec3 v=f-g-o*.42-.5;float w=o.x*3.14159,c=cos(w),s=sin(w);
    vec2 e=mat2(c,s,-s,c)*vec2(dot(v,t),dot(v,b));
    e+=.10*o.yz; // leaning
    float hexagon=max(abs(e.x),max(abs(e.x*.5+e.y*.866),abs(e.x*.5-e.y*.866))),h=.34+.42*id/share-hexagon*(.62+.40*fract(id*31.))-3.*max(0.,abs(dot(v,p))-.5);
    if(h>first){second=first;first=h;}else second=max(second,h);
  }
  return vec2(first,first-second)/scale;
}
float field(vec3 p){return smoothstep(-.18,.25,fb(p*1.4+5.,5));}
float rise(vec3 p){vec3 q=p*uMix.x;return max(druse(q,3.7,.42*uMix.y).x*field(p),max(druse(q,9.1,.75).x*(.55+.45*field(p)),druse(q,25.,1.).x));}
vec2 look(vec3 p,float h){
  vec3 q=p*uMix.x;vec2 a=druse(q,3.7,.42*uMix.y),b=druse(q,9.1,.75),c=druse(q,25.,1.);
  float gap=max(exp(-abs(a.x*field(p)-h)*400.)*exp(-a.y*150.),
    max(exp(-abs(b.x*(.55+.45*field(p))-h)*500.)*exp(-b.y*260.),exp(-abs(c.x-h)*900.)*exp(-c.y*520.)*.6));
  return vec2(HIGH(max(h*7.5-.12,0.)),clamp(gap,0.,1.));
}`,
    colour: `
  float v=VOL(P*1.9).r*.6+(.5+.5*e)*.4,k=m.a,film=fract(s.x*1.3+s.y*1.9+v*1.1);
  alb=mix(uInk[0],uInk[1],smoothstep(.30,.60,v));alb=mix(alb,uInk[2],smoothstep(.62,.95,film)*.6);rough=.16+.2*grit;gloss=2.6;fine*=.35;
  vec3 inner=mix(uInk[3],uInk[4],smoothstep(.3,.7,VOL(P*3.3+.2).r));
  glow+=inner*(pow(k,2.)*1.5+.14*pow(1.-ndv,1.5)+.08*smoothstep(.5,1.,film))*(.40+.80*night)*uMix.z;
  alb=mix(alb,uInk[5],smoothstep(.55,.95,e)*.7);`,
  },

  // pools of brine in every pastel, white crusts between them
  salt: {
    stuff: 'salt',
    lift: 0.012,
    clouds: 'noise',
    cover: 0.2,
    mix: [1, 0, 1, 0], // size of the pools, dry land, glow
    paint: `
vec4 pools(vec3 p){
  vec3 q=p*uMix.x,w=q+.045*vec3(gn(q*6.),gn(q*6.+7.),gn(q*6.+15.)),a=cells(w*6.2),b=cells(w*17.),c=cells(w*44.);
  float pick=step(.55,a.z),deep=pick>.5?a.y-a.x:b.y-b.x,tone=pick>.5?fract(a.z*13.7):fract(b.z*9.3+a.z*2.);
  float fringe=smoothstep(.16,.02,deep);
  return vec4(deep,tone,c.y-c.x,fringe);
}
float hills(vec3 p){return smoothstep(.16,.50,fb(p*1.7+6.,6)+uMix.y);}
float rise(vec3 p){
  vec4 a=pools(p);float crust=smoothstep(.13,.035,a.x),h=hills(p);
  return crust*(.0045+.0025*smoothstep(.10,.0,a.z))+h*(.010+ridge(p*4.6,8)*.046)+a.w*smoothstep(.09,.0,a.z)*.0016;
}
vec2 look(vec3 p,float h){vec4 a=pools(p);return vec2(HIGH(max(h*18.,0.)),clamp(a.y,.02,.98));}`,
    colour: `
  float t=m.a*4.,dry=smoothstep(.012,.07,e),ripple=VOL(P*5.).r;
  vec3 brine=t<1.?mix(uInk[0],uInk[1],t):t<2.?mix(uInk[1],uInk[2],t-1.):t<3.?mix(uInk[2],uInk[3],t-2.):mix(uInk[3],uInk[0],t-3.);
  brine*=.45+.60*ripple;
  alb=mix(brine,mix(vec3(.60,.56,.55),uInk[4],.5)*(.55+.9*grit),dry);alb=mix(alb,uInk[5],smoothstep(.22,.45,e+.1*(grit-.5)));
  rough=mix(.12,.75,dry);gloss=mix(2.2,.25,dry);if(dry<.5)fine*=.12;
  glow+=brine*(1.-dry)*(.05+.35*night)*uMix.z;`,
  },
};
