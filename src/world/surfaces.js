// What the ground of a world is made of. Every recipe paints a cube map once and then colours it anew in every frame.
//
// paint   rise(p): height at direction p as a share of the radius. look(p, h): red and alpha of the cube map.
//         Red is the height, packed with HIGH() so that coasts stay sharp: 0.5 is the sea or the plain. Green and blue are the slopes, alpha is a mask
//         with a meaning of its own.
//         Gas has no ground: there red is only a tone. uMix are four knobs of the recipe, uSeed (render/glsl.js) picks another world.
// colour  fills alb, rough, gloss and glow (own light) from m (the painted point), e (its height, -1 to 1), P (its direction) and uInk[6]. Also at hand: grit (fine noise around 0.5),
//         night (1 on the dark side), ndv (1 where you look straight down), close (1 right in front of you), s and fine (slopes)
// lift    how high the highest peaks stand, as a share of the radius. sea: everything below 0.5 is flat water
// clouds  'mask' uses the alpha channel, 'noise' makes them up while drawing, false has none

// slopes from three heights
const EARTHY = `
vec4 paint(vec3 d){
  vec3 t=normalize(cross(vec3(0.,1.,0.),d)+1e-5),b=cross(d,t);
  float e=uStep,h=rise(d);
  vec2 s=vec2(rise(normalize(d+t*e))-h,rise(normalize(d+b*e))-h)/e,l=look(d,h);
  return vec4(l.x,.5+.5*clamp(s,-1.,1.),l.y);
}`;
// gas: slopes from the tone, so that the bands look a little raised
const GASSY = `
vec4 paint(vec3 d){
  vec3 t=normalize(cross(vec3(0.,1.,0.),d)+1e-5),b=cross(d,t);
  float e=uStep*1.5;vec2 l=look(d,0.);
  return vec4(l.x,.5+.5*clamp((vec2(look(normalize(d+t*e),0.).x,look(normalize(d+b*e),0.).x)-l.x)/e*.05,-1.,1.),l.y);
}
float rise(vec3 p){return 0.;}`;
const HEAD =
  'uniform float uStep;uniform vec4 uMix;uniform vec3 uEye;\nfloat HIGH(float x){x=clamp(x,-1.,1.);return .5+.5*sign(x)*sqrt(abs(x));}\n';
const FLOW = `
vec3 flow(vec3 p,float a){
  for(int i=0;i<6;i++){float k=float(i);vec3 c=swirl(p*(1.75+k*.80)+k*7.3);p=normalize(p+(c-p*dot(c,p))*a/(1.+k*.42));}
  return p;
}`;
// one round of craters: bowl, rim, a soft blanket around it. share: how many cells have one
const CRATER = `
float bowl(float d){return d<1.?-.40+.68*smoothstep(.30,1.,d)+.13*exp(-d*d*40.):.28*exp(-(d-1.)*4.2);}
float craters(vec3 p,float scale,float share,float size){
  vec3 q=p*scale,i=floor(q),f=fract(q);
  float h=0.;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){
    vec3 g=vec3(x,y,z),o=h33(i+g);
    float id=fract(dot(o,vec3(17.3,9.1,5.7))*7.31);
    if(id>share)continue;
    float r=size*(.35+.65*id/share);
    h+=bowl(length(g+o*.36+.5-f)/r)*r;
  }
  return h/scale;
}`;
const CLOUDS = `
float weather(vec3 p,float much){
  vec3 q=p;
  for(int i=0;i<4;i++){float k=float(i);q=normalize(q+swirl(q*(1.6+k*1.1)+k*5.)*.055/(1.+k*.5));}
  return smoothstep(.02,.62,fb(q*2.1+40.,8)+.30*fb(p*1.1+61.,3)+much)*(.55+.45*smoothstep(-.2,.3,fb(q*9.,4)));
}`;

// water that everybody can use: depth 0 at the shore, 1 in the deep
const WATER = `
  float depth=clamp(-e,0.,1.);
  alb=mix(uInk[0],uInk[1],pow(clamp(depth*1.7,0.,1.),.55));
  rough=.20;gloss=2.6;s=vec2(0.);wet=1.;
  fine=vec3(VOL(P*70.+uT*.012).g,VOL(P*70.+.37-uT*.010).g,VOL(P*70.+.71).g)*.05-.025+(vec3(VOL(P*260.+uT*.03).g,VOL(P*260.+.37-uT*.026).g,VOL(P*260.+.71).g)-.5)*.05*close;`;

export const SURFACES = {
  // seas, forests and snowy ranges
  ocean: {
    lift: 0.03,
    sea: true,
    clouds: 'mask',
    mix: [0.035, 1, 0.06, 0.8], // sea level, size of the land, clouds, where the ice begins
    paint: `
float land(vec3 p){vec3 q=p*1.12*uMix.y,w=q+.42*vec3(fb(q*1.34+3.,4),fb(q*1.34+13.,4),fb(q*1.34+23.,4));return fb(w+5.4,8)*1.15-uMix.x;}
float rise(vec3 p){float c=land(p);return c<0.?c*.012:c*.05+ridge(p*2.9+.35*fb(p*3.,3),9)*smoothstep(.0,.26,c)*.105+fb(p*21.,4)*.004;}
${CLOUDS}
vec2 look(vec3 p,float h){float c=land(p);return vec2(HIGH(c<0.?c*2.:h*8.6),weather(p,uMix.z));}
${EARTHY}`,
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

  // one city from pole to pole
  city: {
    lift: 0.012,
    clouds: 'noise',
    cover: 0.3,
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
  return vec2(HIGH(max(h*56.,0.)),clamp(v*(.16+.84*d)*.62,0.,1.));
}
${EARTHY}`,
    colour: `
  float v=m.a,hue=VOL(P*3.1+.4).r*.6+VOL(P*9.7).g*.4;
  alb=mix(uInk[0],uInk[1],grit);rough=.42;gloss=.8;
  vec3 lamp=hue<.50?uInk[2]:hue<.56?uInk[3]:hue<.62?uInk[4]:uInk[5];
  glow+=lamp*v*v*(4.4+1.6*night)+vec3(1.,.80,.55)*pow(v,5.)*5.;
  glow+=lamp*smoothstep(.62,.80,VOL(P*24.+vec3(uT*.02,0.,uT*.014)).g)*v*2.2;
  glow+=mix(lamp,vec3(1.,.8,.6),.5)*smoothstep(.68,.80,VOL(P*171.).g)*close*(.25+v)*1.4;`,
  },

  // a small giant of storms within storms
  storms: {
    gas: true,
    mix: [0.105, 9.5, 0.5, 0.75], // turbulence, bands, share of the red spots, lightning
    paint: `${FLOW}
vec2 look(vec3 p,float h){
  vec3 q=flow(p,uMix.x);
  float n=fb(q*vec3(2.1,5.2,2.1)+9.,8);
  return vec2(clamp(.5+.27*sin(q.y*uMix.y+1.7*fb(q*1.7,4))+.52*n,0.,1.),smoothstep(.02,.52,fb(q*vec3(3.6,10.,3.6)+31.,8)+.12*sin(q.y*21.)));
}
${GASSY}`,
    colour: `
  float v=m.r;
  alb=mix(uInk[0],uInk[1],smoothstep(.18,.50,v));alb=mix(alb,uInk[2],smoothstep(.46,.72,v));alb=mix(alb,uInk[3],smoothstep(.70,.95,v));
  alb=mix(alb,uInk[4],smoothstep(.58,.68,v)*(1.-smoothstep(.68,.80,v))*smoothstep(.45,.70,VOL(P*.9).r)*uMix.z*1.5);
  alb=mix(alb,uInk[5],m.a*.62);rough=.7;gloss=.2;
  float where=VOL(vec3(floor(uT*1.6)*.37,P.x*.4,P.z*.4)).r;
  glow+=vec3(.55,.75,1.)*smoothstep(.60,.74,VOL(P*2.2+floor(uT*3.)*.31).r)*step(.62,where)*(1.-m.a)*night*fract(-uT*3.)*2.4*uMix.w;`,
  },

  // bands, jets and one storm that never ends
  bands: {
    gas: true,
    mix: [0.014, 1, 0.135, 1], // turbulence, number of bands, size of the great storm, contrast
    paint: `${FLOW}
vec2 look(vec3 p,float h){
  vec3 a=h33(vec3(3.,5.,7.)),O=normalize(vec3(a.x,-.36-.12*a.y,a.z)+1e-3),e=normalize(cross(vec3(0.,1.,0.),O)),n=cross(O,e);
  vec2 s=vec2(dot(p,e)*.62,dot(p,n));
  float r=length(s)/uMix.z*step(0.,dot(p,O))+step(dot(p,O),0.)*9.,g=3.4*exp(-r*r);
  vec3 q=p*cos(g)+cross(O,p)*sin(g)+O*dot(O,p)*(1.-cos(g));
  q=flow(q,uMix.x);q=normalize(q+swirl(q*vec3(7.,11.,7.))*uMix.x*.30+swirl(q*vec3(17.,27.,17.))*uMix.x*.12);
  float y=(q.y+.006*fb(q*3.,4))*uMix.y,t=.5+uMix.w*(.20*sin(y*25.+.6)+.15*sin(y*43.+2.)+.13*sin(y*11.+1.2))+.36*fb(q*vec3(2.8,26.,2.8)+3.,9)+.10*fb(q*vec3(9.,40.,9.),6);
  return vec2(clamp(t,0.,1.),max(1.-smoothstep(.75,1.05,r),smoothstep(.36,.55,fb(q*vec3(6.,15.,6.)+77.,6))*.35));
}
${GASSY}`,
    colour: `
  float v=m.r;
  alb=mix(uInk[0],uInk[1],smoothstep(.10,.38,v));alb=mix(alb,uInk[2],smoothstep(.36,.60,v));alb=mix(alb,uInk[3],smoothstep(.58,.84,v));
  alb=mix(alb,mix(uInk[4],uInk[5],smoothstep(.35,.75,v)),m.a*.85);
  alb*=.86+.28*VOL(P*vec3(5.,38.,5.)).g;rough=.75;gloss=.15;`,
  },

  // so close to its star that it glows in the dark
  ember: {
    gas: true,
    mix: [0.075, 1, 0, 1], // turbulence, number of bands, unused, glow
    paint: `${FLOW}
vec2 look(vec3 p,float h){
  vec3 q=flow(p,uMix.x);
  float y=q.y*uMix.y,t=.5+.24*sin(y*13.+1.3*fb(q*2.,4))+.12*sin(y*29.)+.55*fb(q*vec3(3.,14.,3.)+3.,8);
  return vec2(clamp(t,0.,1.),smoothstep(.05,.6,fb(q*vec3(5.,16.,5.)+50.,7)+.18));
}
${GASSY}`,
    colour: `
  float v=m.r,hole=smoothstep(.62,.18,v)*(1.-m.a*.8);
  alb=mix(uInk[0],uInk[1],smoothstep(.15,.55,v));alb=mix(alb,uInk[2],smoothstep(.55,.9,v));alb=mix(alb,uInk[3],m.a*.5);rough=.8;gloss=.1;
  float stir=.7+.6*VOL(P*vec3(4.,13.,4.)+vec3(uT*.004,0.,0.)).g;
  glow+=mix(uInk[4],uInk[5],pow(hole,2.))*hole*stir*(.25+1.6*night)*uMix.w;`,
  },

  // a frozen shell, cracked by tides, light from the sea below
  ice: {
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
  return fb(p*3.1,8)*.022-smoothstep(.3,1.,c)*.020+side*.006+craters(p,4.3,uMix.y,.34)*.20+craters(p,13.,uMix.y,.30)*.30+ridge(p*7.+3.,6)*.010+fb(p*27.,4)*.0024;
}
vec2 look(vec3 p,float h){return vec2(HIGH(h*18.),clamp(crack(p),0.,1.));}
${EARTHY}`,
    colour: `
  float v=VOL(P*1.7+.2).r*.55+(.5+.5*e)*.45,k=m.a;
  alb=mix(uInk[0],uInk[1],smoothstep(.30,.62,v));alb=mix(alb,uInk[2],smoothstep(.15,.8,k)*.80);alb*=.82+.36*grit;
  rough=.30+.25*v;gloss=.75;
  glow+=mix(uInk[3],uInk[4],smoothstep(.40,.60,VOL(P*.8).r))*pow(k,1.6)*(1.1+.5*sin(uT*.9+v*20.))*(.35+.65*night)*1.5*uMix.z;
  glow+=uInk[5]*pow(1.-ndv,2.)*.25;`,
  },

  // black basalt, volcanoes, rivers and lakes of fire
  lava: {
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
  return uMix.x*max(max(exp(-pow((a.y-a.x)/.045,2.)),exp(-pow((b.y-b.x)/.060,2.))*.72*smoothstep(-.25,.2,gn(q*2.3))),exp(-pow((c.y-c.x)/.085,2.))*.42*smoothstep(-.1,.3,gn(q*3.7+4.)));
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
}
${EARTHY}`,
    colour: `
  float k=m.a,a=VOL(P*5.3+vec3(uT*.0035,uT*.002,0.)).r,b=VOL(P*17.+a*.5-vec3(0.,uT*.006,uT*.004)).g,c=VOL(P*47.+b*.3).g;
  // a skin of dark plates drifts on the melt, the light comes through between them
  float seam=exp(-abs(b-.5)*34.)+.55*exp(-abs(c-.5)*24.)*nearer,skin=smoothstep(.42,.60,a),hot=smoothstep(.25,1.,k)*mix(.30+.55*seam,1.,skin*(1.-smoothstep(.55,.95,k)*.72));
  alb=mix(uInk[0],uInk[1],smoothstep(.35,.7,VOL(P*2.1).r*.6+grit*.5));alb=mix(alb,uInk[2],smoothstep(.24,.8,e)*.7);rough=.62;gloss=.5;
  glow+=(mix(uInk[3]*.55,uInk[4],smoothstep(.30,.80,hot))*hot*hot*2.2+uInk[5]*pow(hot,5.)*1.6)*uMix.z;
  glow+=uInk[3]*.10*smoothstep(.0,.5,k)*(1.-hot);`,
  },

  // an old, airless face
  craters: {
    lift: 0.02,
    clouds: false,
    mix: [0.55, 1, 0.5, 0], // share of cells with a crater, size, bright rays, dark seas (lower is more)
    paint: `${CRATER}
float mare(vec3 p){return smoothstep(-.10+uMix.w,.12+uMix.w,fb(p*1.25+7.,5));}
float rise(vec3 p){
  vec3 q=p*uMix.y;float dry=mare(p);
  return fb(p*2.3,7)*.016*(.25+.75*dry)+dry*.006+craters(q,1.9,uMix.x*.6,.42)*.16+craters(q,4.7,uMix.x,.38)*(.4+.6*dry)*.34+craters(q,11.,uMix.x,.36)*(.25+.75*dry)*.46+craters(q,27.,uMix.x,.34)*.50+craters(q,63.,uMix.x,.34)*.50+fb(p*33.,4)*.0016;
}
float rays(vec3 p){
  vec3 q=p*uMix.y*1.9,i=floor(q),f=fract(q);float s=0.;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){
    vec3 g=vec3(x,y,z),o=h33(i+g);float id=fract(dot(o,vec3(17.3,9.1,5.7))*7.31);
    if(id>uMix.z*.35)continue;
    vec3 v=g+o*.36+.5-f;float d=length(v)/.42;vec3 n=v/max(length(v),1e-3);
    s+=exp(-d*.95)*smoothstep(.05,.55,gn(n*7.+o*9.)+.35*gn(n*19.+o*5.))*1.5+exp(-d*d*1.2)*.55;
  }
  return s;
}
vec2 look(vec3 p,float h){return vec2(HIGH(h*16.),clamp(.5*mare(p)+.5*clamp(rays(p),0.,1.),0.,1.));}
${EARTHY}`,
    colour: `
  float old=smoothstep(.0,.5,m.a),ray=smoothstep(.5,1.,m.a),v=VOL(P*2.3).r*.6+VOL(P*7.).g*.4;
  alb=mix(uInk[0],mix(uInk[1],uInk[2],smoothstep(.35,.65,v)),old);alb=mix(alb,uInk[3],smoothstep(.2,.7,e+.24*(grit-.5))*.5);alb=mix(alb,uInk[4],ray*.85);
  alb*=.80+.40*grit;rough=.92;gloss=.06;
  glow+=uInk[5]*ray*night*.25;`,
  },

  // sand seas between terraced canyons
  dunes: {
    lift: 0.024,
    clouds: 'noise',
    cover: 0.18,
    mix: [0, 1, 1, 1], // share of rock, size, length of the dunes, terraces
    paint: `
float rock(vec3 p){vec3 q=p*uMix.y;return fb(q*1.5+4.+.5*vec3(fb(q*2.1,4),fb(q*2.1+9.,4),fb(q*2.1+17.,4)),7)+uMix.x;}
float steps(float x){float n=x*9.,k=floor(n),f=n-k;return (k+smoothstep(.55,.95,f)+f*.18)/9.;}
float wind(vec3 p){vec3 q=p+.05*vec3(gn(p*3.),gn(p*3.+5.),gn(p*3.+9.));float a=sin(dot(q,normalize(vec3(1.,.25,.4)))*150.*uMix.z+4.*gn(q*7.)+1.5*gn(q*23.));return pow(.5+.5*a,2.2)*(.25+.75*smoothstep(-.2,.35,gn(p*4.+30.)));}
float rise(vec3 p){
  float r=rock(p),k=smoothstep(.02,.07,r),gorge=pow(max(0.,1.-abs(gn(p*2.6*uMix.y+.3*vec3(gn(p*6.),gn(p*6.+4.),gn(p*6.+8.))))),16.);
  float h=mix(.004+wind(p)*.0062,mix(r,steps(r),uMix.w)*.13+.006,k);
  return max(h*(1.-.86*gorge*k),0.)+ridge(p*19.,5)*.0035*k+fb(p*5.,4)*.002;
}
vec2 look(vec3 p,float h){return vec2(HIGH(max(h*15.,0.)),smoothstep(.02,.07,rock(p)));}
${EARTHY}`,
    colour: `
  float layer=e*23.+2.2*VOL(P*3.).r+.8*grit,stripe=.5+.5*sin(layer*1.9);
  vec3 sand=mix(uInk[0],uInk[1],smoothstep(.35,.65,VOL(P*1.9).r*.7+grit*.3)),stone=mix(uInk[2],uInk[3],smoothstep(.25,.75,stripe));
  stone=mix(stone,uInk[4],smoothstep(.55,.85,e));
  alb=mix(sand,stone,m.a);alb*=.84+.32*grit;rough=.88;gloss=.10+.25*(1.-m.a);
  float ripple=VOL(P*vec3(210.,90.,150.)).g-.5;fine+=(vec3(1.,.2,.4)*ripple*.5)*(1.-m.a)*close;
  glow+=uInk[5]*smoothstep(.62,.74,VOL(P*29.).g)*night*m.a*.5;`,
  },

  // a world that grew like a geode
  crystal: {
    lift: 0.026,
    clouds: false,
    mix: [1, 1, 1, 0], // size, height, glow
    paint: `
vec4 facet(vec3 p,out float edge){
  vec3 i=floor(p),f=fract(p),best=vec3(0.);float a=9.,b=9.,id=0.;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),o=h33(i+g)*.42+.5,v=g+o-f;float d=length(v);if(d<a){b=a;a=d;best=v;id=fract(sin(dot(i+g+uSeed,vec3(1.,57.,113.)))*4375.5);}else if(d<b)b=d;}
  edge=b-a;return vec4(best,id);
}
float gem(vec3 p,float scale,float tilt){
  float e;vec4 c=facet(p*scale,e);vec3 n=normalize(vec3(fract(c.w*7.1),fract(c.w*13.7),fract(c.w*29.3))-.5);
  return max(0.,(c.w*.75+dot(c.xyz,n)*tilt)*smoothstep(.0,.07,e))/scale;
}
float field(vec3 p){return smoothstep(-.12,.22,fb(p*1.4+5.,5));}
float rise(vec3 p){vec3 q=p*uMix.x;float f=field(p);return (gem(q,3.1,.95)*.24*f*f+gem(q,8.7,.9)*.34*f+gem(q,23.,.8)*.26)*uMix.y+.002;}
vec2 look(vec3 p,float h){
  float e,k,j;vec3 q=p*uMix.x;vec4 a=facet(q*3.1,e),b=facet(q*8.7,k),c=facet(q*23.,j);
  return vec2(HIGH(max(h*12.8,0.)),clamp(max(exp(-e*30.)*field(p),max(exp(-k*22.)*.72,exp(-j*17.)*.30)),0.,1.));
}
${EARTHY}`,
    colour: `
  float v=VOL(P*1.9).r*.6+(.5+.5*e)*.4,k=m.a,film=fract(s.x*1.7+s.y*2.3+v*1.4);
  alb=mix(uInk[0],uInk[1],smoothstep(.35,.62,v));alb=mix(alb,uInk[2],smoothstep(.55,.95,film)*.55);rough=.14+.2*grit;gloss=2.4;
  vec3 inner=mix(uInk[3],uInk[4],smoothstep(.3,.7,film));
  glow+=inner*(pow(k,2.2)*1.3+.16*pow(1.-ndv,1.5)+.10*smoothstep(.6,1.,film))*(.45+.75*night)*uMix.z;
  alb=mix(alb,uInk[5],smoothstep(.6,.92,e));`,
  },

  // one side always faces the star: an open sea like an eye, ice all around it
  eyeball: {
    lift: 0.014,
    sea: true,
    clouds: 'mask',
    mix: [0.66, 1, 0, 0], // how wide the eye is open, cracks
    paint: `
float open(vec3 p){return acos(clamp(dot(p,uEye),-1.,1.))+.13*fb(p*2.6+3.,5)+.05*fb(p*9.,4)-uMix.x;}
float crack(vec3 p){vec3 w=p+.14*vec3(gn(p*2.),gn(p*2.+7.),gn(p*2.+15.));return pow(max(0.,1.-abs(gn(w*2.3+3.))),60.)+.7*pow(max(0.,1.-abs(gn(w*5.6+11.))),40.);}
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
  float arm=.5+.5*sin(atan(dot(q,n),dot(q,e))*3.+r*9.),cl=smoothstep(.0,.55,fb(q*2.4+40.,8)+.32*arm*exp(-r*r*2.6)+.14*exp(-r*3.)-.05)*(1.-.75*exp(-r*r*900.))*smoothstep(2.4,1.2,r);
  return vec2(HIGH(mix(-.25-.6*smoothstep(.1,-.5,open(p)),.004+h*22.,smoothstep(.45,.55,k))),cl);
}
${EARTHY}`,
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
    lift: 0.026,
    sea: true,
    clouds: 'noise',
    cover: 0.42,
    mix: [0.16, 1, 1, 0], // how much stands above the lakes, size, night glow
    paint: `
float hills(vec3 p){vec3 q=p*uMix.y;return fb(q*1.35+1.4+.35*vec3(fb(q*2.,4),fb(q*2.+9.,4),fb(q*2.+17.,4)),7)+uMix.x;}
float river(vec3 p){
  vec3 q=p*uMix.y,w=q+.11*vec3(gn(q*3.1),gn(q*3.1+7.),gn(q*3.1+13.))+.03*vec3(gn(q*11.),gn(q*11.+7.),gn(q*11.+13.));
  return max(pow(max(0.,1.-abs(gn(w*1.9+2.))),46.),pow(max(0.,1.-abs(gn(w*4.4+9.))),34.)*.9);
}
float rise(vec3 p){
  float a=hills(p),h=a<0.?a*.02:a*.045+ridge(p*3.4+2.,8)*smoothstep(.12,.55,a)*.085,w=smoothstep(.25,.75,river(p))*(1.-smoothstep(.30,.55,a));
  vec3 c=cells(p*74.);
  return mix(h+.004,-.002,w)+(1.-w)*step(0.,a)*max(0.,.5-c.x)*.0062*(1.-smoothstep(.45,.62,a));
}
vec2 look(vec3 p,float h){return vec2(HIGH(h<0.?h*30.:h*9.6),smoothstep(-.1,.45,fb(p*2.6+20.,6)+.2*gn(p*23.)));}
${EARTHY}`,
    colour: `
  if(e<0.){${WATER}
    glow+=uInk[5]*.22*night*uMix.z*smoothstep(.55,.75,VOL(P*31.+uT*.01).g);
  }else{
    float crown=VOL(P*63.).g*.5+VOL(P*150.).g*.5;
    alb=mix(uInk[2],uInk[3],smoothstep(.25,.75,m.a+.4*(grit-.5)));alb*=.55+.9*crown;
    alb=mix(alb,uInk[4],smoothstep(.42,.62,e+.14*(grit-.5)));rough=.85;gloss=.10;
    float spots=smoothstep(.60,.78,VOL(P*52.).g)*smoothstep(.35,.7,VOL(P*4.3).r),veins=smoothstep(.60,.66,VOL(P*5.+.2*VOL(P*13.).r).g);
    glow+=mix(uInk[5],uInk[3]*2.,VOL(P*2.7).r)*(spots*1.4+veins*.5)*(1.-smoothstep(.35,.5,e))*(night*.95+.05)*uMix.z*(.75+.25*sin(uT*.7+m.a*30.));
  }`,
  },

  // orange fog over lakes of oil
  haze: {
    lift: 0.012,
    sea: true,
    clouds: 'noise',
    cover: 0.6,
    mix: [0.1, 1, 0, 0], // how much stands above the lakes, size
    paint: `
float hills(vec3 p){vec3 q=p*uMix.y;return fb(q*1.6+8.+.3*vec3(fb(q*2.4,4),fb(q*2.4+9.,4),fb(q*2.4+17.,4)),7)+uMix.x-.10*smoothstep(.5,.95,abs(p.y));}
float rise(vec3 p){
  float a=hills(p),bay=pow(max(0.,1.-abs(gn(p*6.+.2*vec3(gn(p*13.),gn(p*13.+4.),gn(p*13.+8.))))),22.)*smoothstep(.22,.0,a),h=a-bay*.12;
  float dune=pow(.5+.5*sin(p.y*150.+5.*gn(p*5.)),2.)*smoothstep(.45,.15,abs(p.y))*smoothstep(.05,.2,h);
  return h<0.?h*.02:h*.05+ridge(p*5.,6)*smoothstep(.1,.5,h)*.030+dune*.0030;
}
vec2 look(vec3 p,float h){return vec2(HIGH(h<0.?h*60.:h*20.),smoothstep(-.3,.5,fb(p*3.1+30.,6)));}
${EARTHY}`,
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
  return max(rim,inside)-.52-.5*smoothstep(r+.05,r+.34,c.x);
}
float shape(vec3 p){vec3 q=p*uMix.y;return max(max(atolls(q,3.1,uMix.x),atolls(q+3.,7.3,uMix.x)),atolls(q+7.,17.,uMix.x*.8))+.12*fb(p*11.,5)+.05*fb(p*1.5,3);}
float rise(vec3 p){float h=shape(p);return h<0.?h*.010:h*.050+fb(p*41.,4)*.002;}
vec2 look(vec3 p,float h){float a=shape(p);return vec2(HIGH(a<0.?a*1.25:a*3.2),smoothstep(-.25,.4,fb(p*37.,5)+.4*gn(p*9.)));}
${EARTHY}`,
    colour: `
  if(e<0.){${WATER}
    float shoal=exp(-depth*7.);alb=mix(alb,uInk[2],shoal*.85);alb=mix(alb,mix(uInk[4],uInk[5],VOL(P*9.).r),shoal*smoothstep(.52,.72,m.a+.3*(VOL(P*61.).g-.5))*.62);
    glow+=mix(uInk[0],uInk[5],m.a)*shoal*night*.75*uMix.z*(.6+.6*VOL(P*47.+uT*.012).g);glow+=uInk[2]*shoal*.05;
  }else{
    alb=mix(vec3(.78,.70,.58),uInk[3],smoothstep(.06,.20,e+.14*(grit-.5)));alb*=.75+.5*grit;rough=.85;gloss=.12;
  }`,
  },

  // dark glass with colours like a soap bubble
  opal: {
    gas: true,
    mix: [0.13, 1, 1, 0], // turbulence, size, shine
    paint: `${FLOW}
vec2 look(vec3 p,float h){
  vec3 q=flow(p*uMix.y,uMix.x);
  float a=fb(q*1.7+4.,8),b=fb(q*vec3(3.1,6.,3.1)+a*1.6+11.,8);
  return vec2(clamp(.5+.75*a+.25*b,0.,1.),smoothstep(.35,.95,pow(max(0.,1.-abs(b*2.1)),5.)));
}
${GASSY}`,
    colour: `
  float v=m.r,film=v*2.6+(1.-ndv)*1.5+VOL(P*.7).r*.8;
  vec3 shine3=.5+.5*cos(6.2832*(film+vec3(0.,.33,.62)));
  alb=mix(uInk[0],uInk[1],smoothstep(.3,.8,v));alb=mix(alb,uInk[2],m.a*.6);
  vec3 tones=mix(uInk[3],uInk[4],shine3.x)+uInk[5]*shine3.z;
  alb+=tones*shine3.y*.30;rough=.16;gloss=3.*uMix.z;
  glow+=tones*(pow(m.a,2.)*.55+.12*pow(1.-ndv,2.))*(.35+.65*night)*uMix.z;`,
  },

  // pools of brine in every pastel, white crusts between them
  salt: {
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
vec2 look(vec3 p,float h){vec4 a=pools(p);return vec2(HIGH(max(h*18.,0.)),clamp(a.y,.02,.98));}
${EARTHY}`,
    colour: `
  float t=m.a*4.,dry=smoothstep(.012,.07,e),ripple=VOL(P*5.).r;
  vec3 brine=t<1.?mix(uInk[0],uInk[1],t):t<2.?mix(uInk[1],uInk[2],t-1.):t<3.?mix(uInk[2],uInk[3],t-2.):mix(uInk[3],uInk[0],t-3.);
  brine*=.45+.60*ripple;
  alb=mix(brine,mix(vec3(.60,.56,.55),uInk[4],.5)*(.55+.9*grit),dry);alb=mix(alb,uInk[5],smoothstep(.22,.45,e+.1*(grit-.5)));
  rough=mix(.12,.75,dry);gloss=mix(2.2,.25,dry);if(dry<.5)fine*=.12;
  glow+=brine*(1.-dry)*(.05+.35*night)*uMix.z;`,
  },
};

/* The real planets wear photographs. The cube map under them only holds height, slopes and a mask. */
export const CHART = `
vec2 onMap(vec3 d){return vec2(atan(d.z,-d.x)*.15915494,.5-asin(clamp(d.y,-1.,1.))*.31830989);}
// no seam where the map ends: the step in the derivative is taken out
vec4 chart(sampler2D t,vec3 d){vec2 u=onMap(d),x=dFdx(u),y=dFdy(u);x.x-=floor(x.x+.5);y.x-=floor(y.x+.5);return textureGrad(t,u,x,y);}`;
const MAPPED = `uniform sampler2D uMap,uExtra;uniform vec4 uPeak[16];uniform float uRise[16];uniform vec3 uBlank;
${CHART}
// mountains and basins that everybody knows: direction and width in uPeak, height in uRise
float known(vec3 p){float h=0.;for(int i=0;i<16;i++){if(uPeak[i].w<=0.)break;float d=acos(clamp(dot(p,uPeak[i].xyz),-1.,1.))/uPeak[i].w;h+=uRise[i]*exp(-d*d*1.4);}return h;}`;

Object.assign(SURFACES, {
  // moons and planets of rock and ice. uMix: how much brightness lifts the ground, craters, ridges, how rough the photograph is made close by
  mapRock: {
    lift: 0.026,
    clouds: 'noise',
    map: true,
    mix: [1, 0.5, 0.3, 1],
    paint: `${CRATER}${MAPPED}
float bright(vec3 p){return dot(sqrt(textureLod(uMap,onMap(p),0.).rgb),vec3(.35,.45,.20));}
float rise(vec3 p){
  return .010+known(p)+(bright(p)-.55)*.020*uMix.x+ridge(p*4.1+3.,8)*.022*uMix.z+craters(p,9.,uMix.y,.36)*.22+craters(p,25.,uMix.y,.36)*.34+craters(p,61.,uMix.y,.36)*.40+fb(p*31.,5)*.0024;
}
vec2 look(vec3 p,float h){vec3 c=textureLod(uMap,onMap(p),0.).rgb;return vec2(HIGH(h*18.),1.-smoothstep(.010,.045,distance(sqrt(c),uBlank)));}
${EARTHY}`,
    colour: `
  vec3 c=chart(uMap,P).rgb;
  float v=VOL(P*2.3).r*.5+VOL(P*7.1).g*.3+(.5+.5*e)*.5,seen=1.-m.a;
  c*=mix(.72+.42*v,1.,seen);
  c*=1.+(grit-.5)*.9*uMix.w;c*=.86+.28*smoothstep(-.3,.5,e);
  alb=c*uInk[0];rough=.88;gloss=.10*uInk[1].x;
  glow+=uInk[2]*night*smoothstep(.66,.78,VOL(P*5.3).g)*smoothstep(.55,.35,dot(c,vec3(.33)));`,
  },

  // home
  mapEarth: {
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
vec2 look(vec3 p,float h){float a=land(p);return vec2(HIGH(a<.5?(a-.5)*1.4:h*16.),a);}
${EARTHY}`,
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
    gas: true,
    map: true,
    mix: [1, 1, 1, 1], // unused, contrast, lightning
    paint: `${FLOW}${MAPPED}
vec2 look(vec3 p,float h){
  vec3 q=flow(p,.010);float t=dot(sqrt(textureLod(uMap,onMap(q),0.).rgb),vec3(.35,.45,.20));
  return vec2(clamp(.5+(t-.75)*1.2+.16*fb(q*vec3(9.,44.,9.),6)+.10*fb(q*vec3(3.,60.,3.)+4.,6),0.,1.),fb(q*vec3(14.,40.,14.)+9.,6)+.5);
}
${GASSY}`,
    colour: `
  vec3 c=chart(uMap,P).rgb;
  float v=(m.r-.5)*.8+(m.a-.5)*.5+(VOL(P*vec3(5.,38.,5.)).g-.5)*.35;
  alb=c*(1.+v*.55*uMix.y)*uInk[0];alb=mix(vec3(dot(alb,vec3(.3,.5,.2))),alb,1.25);rough=.75;gloss=.12;`,
  },
});

/** everything a recipe needs to be painted by startCube */
export const paintCode = (id) => HEAD + SURFACES[id].paint;
/** the recipes that need no photograph */
export const SURFACE_IDS = Object.keys(SURFACES).filter((id) => !SURFACES[id].map);
