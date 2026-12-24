// The skins. Each animal gets a picture of its own, painted once on the graphics card: `relief` is the height of the skin and the same for a whole species,
// `colour` differs from animal to animal and depends only on its seed. The markings follow photographs of the real animals.
import * as THREE from 'three';
import { v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { compilePasses, drawPass, FLAT } from '../render/bake.js';
import { attribute, createMaterial } from '../render/material.js';
import { byTier, device, renderer } from '../render/stage.js';
import { LIPS, paintFacts, UNDERSIDES } from './anatomy.js';

/* What the snippets can use:
   p      place on the skin in drawing units (x is positive on fins)      part   see anatomy.js
   s, f   nose to tail, back to belly (0..1)                             u, v   root to tip, front to rear edge of a fin
   side   1 left, -1 right        under  1 on the underside of fins,      uVar   four random numbers of this animal
                                         fading out toward the front edge
   young  1 for a calf            n1, n2 slow and fast noise             eye    distance from the eye in drawing units
   Where a fin flows out of the body its skin is painted twice, once as fin and once as the body beside it, and one fades into the other */
const KIT = `varying vec3 vL,vB;varying vec4 vI;uniform vec4 uBody,uVar,uGills;uniform vec3 uEyeAt,uHole;uniform float uEyeSize,uUnder;
float knobs(float s,float f,float row,float a,float b,float n,float r){float k=(s-a)/(b-a)*n,c=clamp(floor(k)+.5,.5,n-.5),i=h11(c*7.3+row*91.);vec2 d=vec2((k-c+(i-.5)*.35)*(b-a)/n*12.6,(f-row-(h11(i*37.)-.5)*.035)*(1.+14.*s));float q=clamp(1.-length(d)/(r*(.62+.5*i)),0.,1.);return q*q*(3.-2.*q)*(.55+.55*i);}
float scratch(vec3 p,float k,float w,float share){vec3 q=p*k,i=floor(q),f=fract(q)-.5,d=normalize(h33(i)+.01),o=h33(i+7.)*.22;f-=o;f-=d*clamp(dot(f,d),-.42,.42);return (1.-smoothstep(w*.3,w,length(f)))*step(h33(i+3.).x*.5+.5,share);}
// tooth marks of others of its kind: a few parallel lines
float rake(vec3 p,float k,float w,float share){vec3 q=p*k,i=floor(q),f=fract(q)-.5,d=normalize(h33(i)+.01),o=h33(i+7.)*.18,e=normalize(cross(d,h33(i+5.)+.01));f-=o;float a=dot(f,d),b=dot(f,e),c=dot(f,cross(d,e)),lines=abs(fract(b*k*3.4/(k*.34))-.5);
  return (1.-smoothstep(w*.4,w,lines))*(1.-smoothstep(.26,.38,abs(a)))*(1.-smoothstep(.10,.16,abs(b)))*(1.-smoothstep(.25,.42,abs(c)))*step(h33(i+3.).x*.5+.5,share);}
float folds(float f0,float count,float f,vec3 p,float sway){return (f-f0)/(1.-f0)*count+sway*gn(p*vec3(1.1,1.1,.45)*12.6/uBody.z);}
float rings(vec3 p,float k,float share,float r0){vec3 q=p*k,c=cells(q);float r=r0*(.55+.9*fract(c.z*17.)),d=abs(c.x-r);return (1.-smoothstep(.014,.045,d))*step(c.z,share)*(.65+.35*sin(c.x*160.));}
float grain(vec3 p){float k=12.6/uBody.z;p*=k;return (.0050*gn(p*vec3(4.5,4.5,1.6))+.0024*gn(p*vec3(13.,13.,5.))+.0011*gn(p*31.)+.00055*gn(p*74.))/k;}
float creases(vec3 p){float k=12.6/uBody.z;p*=k;return (.0011*pow(max(0.,1.-abs(gn(p*vec3(3.2,3.2,15.)+.6*gn(p*2.)))),9.)+.0007*pow(max(0.,1.-abs(gn(p*vec3(24.,24.,7.)))),7.))/k;}
// folds around the eye
float lids(vec3 p){float r=length((p.zy-uEyeAt.zy)*vec2(1.,1.35))/uEyeSize;r+=.14*gn(p*3.)+.05*gn(p*9.);return (-.078*exp(-pow((r-1.42)/.13,2.))+.032*exp(-pow((r-1.85)/.13,2.))*smoothstep(-.1,.4,gn(p*2.2+5.))-.03*exp(-pow((r-2.35)/.14,2.)))*uEyeSize*step(uEyeAt.x*.3,abs(p.x));}
// gill slits: x is where along the body, y how far they reach over the skin
float slits(float s,float f,float top,float low){float k=(s-uGills.x)/(uGills.y-uGills.x)*uGills.z-.35*sin((f-top)/(low-top)*3.14),i=clamp(floor(k),0.,uGills.z-1.),d=(k-i-.5);float len=1.-.12*abs(i-2.);float y=(f-mix(top,low,.5))/(low-top)*2./len;return step(abs(y),1.)*exp(-d*d*90.)*sqrt(max(0.,1.-y*y));}
`;

const SKINS = {
  /* ------------------------------------------------------------ */
  humpback: {
    wash: [0.12, 0.13, 0.19],
    belly: [0.4, 0.38, 0.42],
    share: `
float throat(float s,float f,vec3 p){return smoothstep(.590,.622,f+.012*gn(p*2.))*smoothstep(.010,.040,s)*(1.-smoothstep(.50,.60,s+.03*gn(p*1.7)));}
float crust(float part,float u,float v,float s,float f,vec3 p){float n=.5+.7*fb(p*1.6,3),a=0.;
  if(part<.5)a=max((1.-smoothstep(.02,.075,s))*smoothstep(.56,.72,f)*.95,smoothstep(.55,.62,f)*(1.-smoothstep(.10,.20,s))*.36);
  else if(part<1.5)a=(1.-smoothstep(.0,.13,v))*(.35+.6*u)*.95;else if(part<2.5)a=smoothstep(.72,1.,u)*.62*(1.-smoothstep(.1,.5,v));return smoothstep(.62,.80,a+n*.34);}`,
    relief: `h+=grain(p)-creases(p);
  if(part<.5){float t=throat(s,f,p),g=folds(.585,12.5,f,p,.34),d=abs(fract(g)-.5),run=smoothstep(-.42,-.12,gn(vec3(floor(g)*3.7,s*6.,2.)));h-=t*run*(.060*exp(-d*d/.0075)+.016*exp(-d*d/.05));
    // tubercles: every knob holds a hair
    float k=knobs(s,f,.0,.030,.158,6.,.085);k=max(k,knobs(s,f,.165,.034,.160,7.,.080));k=max(k,knobs(s,f,.360,.030,.185,9.,.080));k=max(k,knobs(s,f,.585,.018,.170,9.,.085));k=max(k,knobs(s,f,.70,.012,.060,3.,.075));h+=.050*k;
    float hole=length(vec2((abs(p.x)-.085+.35*(p.z-3.02))*1.6,max(abs(p.z-3.02)-.13,0.)));h-=.05*exp(-hole*hole/.0011)*step(f,.3);h+=.018*exp(-hole*hole/.014)*step(f,.3);h+=lids(p);}
  else if(part<1.5)h+=.010*gn(p*vec3(3.,3.,6.))*(1.-v);
  h-=.0032*scratch(p,1.1,.020,.55)+.0024*scratch(p+9.,2.3,.024,.4);
  float cr=crust(part,u,v,s,f,p);if(cr>.01){vec3 c=cells(p*15.);h+=cr*(.030*(1.-smoothstep(.12,.50,c.x))-.026*(1.-smoothstep(.0,.20,c.x)));}`,
    // uVar: how much white the side fins show above, how far the white reaches up from the belly, scars, white under the flukes
    colour: `vec3 dark=mix(vec3(.0045,.0100,.0300),vec3(.0195,.0400,.1080),smoothstep(-.35,.50,n1+.35*n2)),white=mix(vec3(.50,.47,.53),vec3(.80,.76,.78),smoothstep(-.4,.4,n2));
  dark=mix(dark,mix(vec3(.040,.058,.105),vec3(.075,.105,.165),smoothstep(-.3,.4,n1)),young*.85);float w=0.;
  if(part<.5){float e=s<.30?.665:s<.52?mix(.665,.77,(s-.30)/.22):mix(.77,1.10,clamp((s-.52)/.14,0.,1.));e+=.10*(.5-uVar.y);w=smoothstep(-.055,.055,f-e+.105*n1+.075*n2);w*=1.-.85*smoothstep(.16,.34,fb(p*3.1+31.,4));}
  else if(part<1.5)w=mix(smoothstep(.15,.40,n1*1.2+.5*n2+.30*(1.-v)+.18*u-.55+.85*uVar.x),smoothstep(-.35,.05,n1+.5*n2+.35-1.0*smoothstep(.75,1.,v)),under);
  else if(part<2.5)w=under*smoothstep(-.10,.16,n1+.45*n2+.75*(uVar.w-.25)-1.4*pow(abs(v-.45),1.5)-.5*smoothstep(.8,1.,u));
  c=mix(dark,white,w);
  if(part<.5){float t=throat(s,f,p),d=abs(fract(folds(.585,12.5,f,p,.34))-.5);c=mix(c,c*vec3(.30,.17,.22),t*exp(-d*d/.010)*.92);}
  float sc=(scratch(p,1.1,.016,.55)*.75+scratch(p+9.,2.3,.020,.4)*.6+scratch(p*vec3(1.,1.,.7)+21.,4.1,.03,.25)*.4)*(.35+1.1*uVar.z)*(1.-.8*young);c=mix(c,vec3(.34,.35,.42),clamp(sc,0.,1.)*(1.-w)*.75);c=mix(c,vec3(.16,.14,.19),clamp(sc,0.,1.)*w*.6);rough+=sc*.12;
  vec3 b=cells(p*1.15+40.);float bite=(1.-smoothstep(.040,.062,b.x+.02*n2))*step(.80-.3*uVar.z,b.z);c=mix(c,vec3(.20,.22,.30),bite*(1.-w)*.55); // round scars left by barnacles
  c*=.90+.22*gn(p*vec3(26.,26.,9.))*(1.-w);
  float cr=crust(part,u,v,s,f,p)*(1.-young);if(cr>.01){vec3 q=cells(p*15.);c=mix(c,mix(vec3(.55,.49,.42),vec3(.16,.13,.13),1.-smoothstep(.02,.17,q.x)),cr*(1.-smoothstep(.36,.52,q.x)));rough=mix(rough,.85,cr);}
  if(part>3.5){c=dark*.9;rough=.42;}rough+=.10*w+.05*n2;`,
  },

  /* ------------------------------------------------------------ */
  bluewhale: {
    wash: [0.27, 0.33, 0.38],
    belly: [0.3, 0.35, 0.38],
    share: `float throat(float s,float f,vec3 p){return smoothstep(.545,.575,f+.008*gn(p*2.))*smoothstep(.006,.025,s)*(1.-smoothstep(.56,.62,s+.02*gn(p*1.7)));}`,
    relief: `h+=grain(p)*.55-creases(p)*.7;
  if(part<.5){float t=throat(s,f,p),g=folds(.545,31.,f,p,.30),d=abs(fract(g)-.5),run=smoothstep(-.55,-.2,gn(vec3(floor(g)*3.7,s*6.,2.)));h-=t*run*.017*exp(-d*d/.035); // up to 90 grooves
    vec2 q=vec2((abs(p.x)-uHole.x+.35*(p.z-uHole.y))*1.6,max(abs(p.z-uHole.y)-.085,0.));float hole=length(q);h-=.030*exp(-hole*hole/.0004)*step(f,.3);h+=.014*exp(-hole*hole/.005)*step(f,.3);h+=lids(p);}
  h-=.0012*scratch(p,1.6,.018,.35);`,
    // uVar: size of the mottles, how pale they are, scars, tint
    colour: `vec3 base=mix(vec3(.040,.074,.118),vec3(.058,.104,.150),smoothstep(-.4,.4,n1+.2*n2)),pale=mix(vec3(.105,.160,.205),vec3(.170,.225,.260),uVar.y);
  // no two blue whales share these mottles
  vec3 q=p*mix(2.6,3.8,uVar.x)+.55*vec3(gn(p*1.7),gn(p*1.7+7.),gn(p*1.7+15.));float m=fb(q*vec3(1.,1.,.75),5),spots=smoothstep(-.02,.30,m+.24*gn(p*9.)+.12*gn(p*21.))*(1.-.6*smoothstep(.30,.60,m))+.5*smoothstep(.12,.34,gn(p*7.6+31.)+.35*gn(p*17.));
  float body=part<.5?smoothstep(.10,.30,s)*(1.-.35*smoothstep(.78,.95,s)):.5;c=mix(base,pale,clamp(spots,0.,1.)*body*.62);
  if(part<.5){float t=throat(s,f,p);c=mix(c,c*1.22+vec3(.014,.016,.012),smoothstep(.55,.85,f));float d=abs(fract(folds(.545,31.,f,p,.30))-.5);c=mix(c,c*vec3(.42,.42,.46),t*exp(-d*d/.035)*.75);c=mix(c,vec3(.17,.15,.085),smoothstep(.1,.5,fb(p*1.1+51.,3))*smoothstep(.62,.95,f)*.22);} // a film of algae on the belly
  else if(part<2.5)c=mix(c,vec3(.24,.28,.30),under*(part<1.5?.75:.35));
  float sc=scratch(p,1.6,.014,.35)*uVar.z;c=mix(c,vec3(.24,.29,.33),sc*.5);c=mix(c,vec3(.115,.150,.178),young*.45);c*=.93+.16*gn(p*vec3(30.,30.,11.));
  if(part>3.5)c=base*.8;rough=.40+.06*n2;`,
  },

  /* ------------------------------------------------------------ */
  spermwhale: {
    wash: [0.2, 0.19, 0.2],
    belly: [0.26, 0.24, 0.25],
    share: '',
    relief: `h+=grain(p)*.8;float old=1.-.75*young;
  if(part<.5){float body=smoothstep(.27,.36,s)*(1.-smoothstep(.84,.96,s));
    // wrinkled like a prune from the eyes to the tail
    vec3 q=p*vec3(3.4,3.4,.62)+.38*vec3(gn(p*1.6),gn(p*1.6+9.),0.);float w=max(0.,1.-abs(gn(q))),x=max(0.,1.-abs(gn(q*vec3(2.1,2.1,1.9)+5.)));h+=old*body*(.034*pow(w,2.2)+.015*pow(x,2.4)-.02);
    h+=old*(1.-body)*.005*pow(max(0.,1.-abs(gn(p*vec3(5.,5.,1.4)))),3.);
    for(int i=0;i<4;i++){float k=float(i)-1.5;h-=.020*exp(-pow((abs(p.x)-(.09+.10*abs(k))-.02*gn(p*3.))/.012,2.))*step(.8,f)*smoothstep(.285,.31,s)*(1.-smoothstep(.36,.42,s+.02*k));} // short throat furrows
    // one blowhole, in front and on the left: a long S
    vec2 b=vec2(p.x-uHole.x-.045*sin((p.z-uHole.y)*11.),max(abs(p.z-uHole.y)-.13,0.));float r=length(b);h-=.055*exp(-r*r/.0008)*step(f,.4);h+=.020*exp(-r*r/.008)*step(f,.4);h+=lids(p);}
  else h+=.006*pow(max(0.,1.-abs(gn(p*vec3(6.,6.,2.)))),3.);
  h-=.0030*scratch(p,1.3,.020,.4);`,
    // uVar: how pale the forehead is, white on the belly, scars, tint
    colour: `vec3 base=mix(vec3(.030,.027,.031),vec3(.062,.054,.056),smoothstep(-.35,.45,n1+.3*n2));base=mix(base,vec3(.090,.092,.098),young*.8);c=base;float old=1.-.85*young;
  if(part<.5){float head=1.-smoothstep(.20,.32,s);
    // circles left by the suckers of large squid, most of them around the mouth
    float ring=rings(p,2.6,.34*uVar.z+.06,.17)+rings(p+17.,4.4,.30*uVar.z+.05,.15);c=mix(c,vec3(.30,.27,.265),clamp(ring,0.,1.)*old*(head*.75+.12));
    float line=scratch(p,1.5,.014,.55)+rake(p,1.1,.10,.35);c=mix(c,vec3(.30,.27,.26),clamp(line,0.,1.)*old*(.20+.45*head)*(.3+uVar.z));
    // a pale swirl grows on the forehead of old animals
    float swirlMark=(1.-smoothstep(.02,.10,s+.03*n1))*smoothstep(-.1,.45,fb(p*2.2+61.,4)+uVar.x*.5-.2);c=mix(c,vec3(.27,.245,.24),swirlMark*old*.75);
    // white lips and a white jaw
    float lips=smoothstep(.055,.085,s)*(1.-smoothstep(.27,.32,s))*smoothstep(.79,.87,f+.03*n2);c=mix(c,vec3(.52,.48,.45),lips*(.55+.45*smoothstep(-.3,.2,n2))*(.55+.45*old));
    float belly=smoothstep(.80,.92,f)*smoothstep(.10,.32,fb(p*1.4+21.,4)+.35*uVar.y-.12)*smoothstep(.42,.5,s)*(1.-smoothstep(.72,.80,s));c=mix(c,vec3(.36,.33,.32),belly*.8);c=mix(c,vec3(.17,.17,.175),young*smoothstep(.72,.9,f)*.6);}
  float peel=smoothstep(.22,.40,fb(p*2.6+71.,4))*.30*uVar.w*old;c=mix(c,vec3(.125,.115,.118),peel); // it sheds skin all the time
  c*=.90+.22*gn(p*vec3(24.,24.,7.));if(part>3.5)c=base*.8;rough=.46+.07*n2;`,
  },

  /* ------------------------------------------------------------ */
  orca: {
    wash: [0.05, 0.05, 0.06],
    belly: [0.88, 0.87, 0.86],
    share: `float white(float s,float f,vec3 p,float side){float a=uVar.x-.5,b=uVar.y-.5;
  // eye patch: a tilted drop just above and behind the eye
  vec2 e=vec2((s-.182-.006*b)/(.050+.012*a),(f-.372+(s-.18)*(.55+.5*b))/(.056+.014*b));float patchy=1.-smoothstep(.95,1.03,length(e*vec2(1.,1.+.55*max(e.x,0.)))+.02*gn(p*5.));
  // chin and throat, narrow between the side fins, then a trident on the belly
  float line=.575+.145*smoothstep(.10,.21,s)+.125*smoothstep(.21,.32,s)-.105*smoothstep(.40,.56,s)+.45*smoothstep(.765,.835,s);float belly=smoothstep(-.006,.006,f-line+.012*gn(p*2.3));
  // the lobes that sweep up the flanks
  vec2 q=vec2(s*10.,f*2.5),A=vec2(5.95,2.02),B=vec2(7.35+.5*b,1.30-.16*a),d=B-A;float t=clamp(dot(q-A,d)/dot(d,d),0.,1.),r=mix(.34,.075,t)*(1.+.3*a)+.10*sin(t*3.14);float lobe=1.-smoothstep(-.012,.012,length(q-A-d*t)-r);return max(patchy,max(belly,lobe));}
float saddle(float s,float f,vec3 p,float side){float a=uVar.z-.5,b=uVar.w-.5;vec2 q=vec2((s-.590-.01*a)*10.,(f-.105)*2.6);q.y+=q.x*.20;float d=length(q*vec2(.86-.25*a,1.9-.6*b))-.60+.05*gn(p*4.);
  // some carry a black hook in the grey
  vec2 k=q-vec2(-.28+.2*b,.02);float hook=(1.-smoothstep(.05,.11,abs(length(k)-.20)))*step(k.y*side*0.+k.x,.12)*step(.05,b);return (1.-smoothstep(-.14,.12,d+.05*gn(p*vec3(9.,9.,3.))))*(1.-.85*hook);}`,
    relief: `h+=grain(p)*.30-creases(p)*.25;
  if(part<.5){float r=length(vec2(p.x*.62,p.z-uHole.y-.55*p.x*p.x*4.));h-=.030*exp(-r*r/.0009)*step(f,.3);h+=.010*exp(-r*r/.012)*step(f,.3);h+=lids(p)*.8;h-=.0016*rake(p,1.3,.10,.4);}`,
    colour: `vec3 black=vec3(.0065,.0070,.0100)*(1.+.5*n1),pure=mix(vec3(.70,.69,.68),vec3(.80,.79,.78),smoothstep(-.3,.3,n2));pure=mix(pure,vec3(.78,.42,.20),young*.85);black=mix(black,vec3(.020,.019,.024),young); // calves are tinged with orange
  float w=0.,g=0.;if(part<.5){w=white(s,f,p,side);g=saddle(s,f,p,side)*(1.-.75*young);}
  else if(part>1.5&&part<2.5&&under>0.){float rim=min(min(v,1.-v)*3.2,min((1.-u)*4.,1.));w=smoothstep(.16,.22,rim+.05*n2);}
  c=mix(black,vec3(.052,.056,.064)*(1.+.5*n2+.3*gn(p*9.)),g);c=mix(c,pure,w);
  float sc=rake(p,1.3,.10,.42)+.6*scratch(p,2.1,.014,.25);c=mix(c,mix(vec3(.085,.088,.098),vec3(.40,.38,.37),w),clamp(sc,0.,1.)*.55*(1.-young));rough=mix(.27,.36,w)+.03*n2;if(part>3.5)c=black;`,
  },

  /* ------------------------------------------------------------ */
  dolphin: {
    wash: [0.3, 0.3, 0.32],
    belly: [0.75, 0.7, 0.69],
    share: '',
    relief: `h+=grain(p)*.22-creases(p)*.2;
  if(part<.5){float r=length(vec2(p.x*.62,p.z-uHole.y-.55*p.x*p.x*4.));h-=.026*exp(-r*r/.0007)*step(f,.3);h+=.009*exp(-r*r/.010)*step(f,.3);h-=.020*exp(-pow((s-.0565-.010*(1.-f*2.))/.0030,2.))*(1.-smoothstep(.36,.46,f));h+=lids(p)*.8;h-=.0022*rake(p,1.4,.11,.45);
    if(young>.5)for(int i=0;i<5;i++)h-=.010*exp(-pow((s-.30-.075*float(i)-.02*sin(f*4.))/.004,2.))*(1.-smoothstep(.6,.8,f));}`,
    // uVar: how dark, how strong the cape, tooth marks, how pink the belly
    colour: `vec3 cape=mix(vec3(.022,.027,.037),vec3(.044,.051,.064),uVar.x),flank=mix(vec3(.078,.092,.112),vec3(.120,.135,.158),uVar.x),pale=mix(vec3(.52,.50,.51),vec3(.62,.48,.46),uVar.w*.8);
  cape*=.72;cape=mix(cape,vec3(.030,.034,.044),young);flank=mix(flank,vec3(.062,.069,.083),young);float t=.35;
  if(part<.5){float edge=.17+.115*exp(-pow((s-.47)/.16,2.))+.05*exp(-pow((s-.10)/.07,2.));float back=1.-smoothstep(edge-.05,edge+.07,f+.05*n1+.02*n2),low=smoothstep(.62,.80,f+.05*n1+.12*smoothstep(.6,.85,s)*-1.+.06*exp(-pow((s-.25)/.08,2.)));
    c=mix(flank,cape,back*mix(.55,1.,uVar.y));c=mix(c,pale,low*.92);
    c=mix(c,mix(cape*1.2,pale*.86,smoothstep(.50,.60,f)),1.-smoothstep(.056,.070,s)); // the upper beak is dark, the lower one pale
    // a stripe from the beak to the eye, a paler blaze above it
    vec2 q=vec2(s,f);vec2 A=vec2(.062,.42),B=vec2(.126,.485),d=B-A;float k=clamp(dot(q-A,d)/dot(d,d),0.,1.);c=mix(c,cape*.8,(1.-smoothstep(.006,.022,length((q-A-d*k)*vec2(1.,.45))))*.55);c=mix(c,flank*1.35,exp(-pow((f-.30-s*.6)/.05,2.))*smoothstep(.10,.16,s)*(1.-smoothstep(.22,.30,s))*.5);
    if(young>.5)for(int i=0;i<5;i++)c=mix(c,vec3(.17,.18,.20),exp(-pow((s-.30-.075*float(i)-.02*sin(f*4.))/.0065,2.))*(1.-smoothstep(.6,.8,f))*.85);} // folds from lying curled up before birth
  else c=mix(cape,flank,under*.7);
  float sc=rake(p,1.4,.11,.45*uVar.z+.08)+.5*rake(p+13.,2.2,.12,.35*uVar.z);c=mix(c,vec3(.22,.235,.26),clamp(sc,0.,1.)*(part<.5?.6:.25)*(1.-young));c*=.95+.10*gn(p*vec3(22.,22.,8.));rough=.30+.04*n2;if(part>3.5)c=cape*.8;`,
  },

  /* ------------------------------------------------------------ */
  narwhal: {
    wash: [0.5, 0.5, 0.5],
    belly: [0.8, 0.8, 0.78],
    share: '',
    relief: `h+=grain(p)*.45-creases(p)*.5;
  if(part<.5){float r=length(vec2(p.x*.62,p.z-uHole.y-.55*p.x*p.x*4.));h-=.030*exp(-r*r/.0008)*step(f,.3);h+=.010*exp(-r*r/.011)*step(f,.3);h+=lids(p)*.8;h-=.012*exp(-pow((s-.145-.015*sin(f*5.))/.004,2.))*(1.-smoothstep(.55,.75,f));}`,
    // uVar.x is its age: born grey, dark and spotted when grown, almost white when old
    colour: `float age=uVar.x;vec3 ivory=mix(vec3(.56,.56,.54),vec3(.70,.69,.65),smoothstep(-.3,.3,n1)),ink=mix(vec3(.030,.031,.040),vec3(.070,.070,.080),smoothstep(-.3,.4,n2));
  float dens=part<.5?mix(1.0,-.30,smoothstep(.05,.88,f+.05*n1)):part<1.5?mix(.35,-.05,under):part<2.5?mix(.45,.05,under):.8;dens+=part<.5?.45*(1.-smoothstep(.10,.20,s))*(1.-smoothstep(.2,.5,f)):0.;dens-=.75*(age-.35);
  // leopard spots: large blotches that break up into flecks toward the belly
  vec3 q=p+.10*vec3(gn(p*3.),gn(p*3.+7.),gn(p*3.+15.));float a=gn(q*4.2)+.55*gn(q*8.7+3.),b=gn(q*11.+21.)+.45*gn(q*21.);float spots=max(smoothstep(-.03,.05,a*.80+dens-.50),smoothstep(-.03,.06,b*.70+dens*.80-.42));
  c=mix(ivory,ink,clamp(spots,0.,1.));if(part>1.5&&part<2.5)c=mix(c,ink,smoothstep(.80,.93,max(v,u))*.8);
  c=mix(c,vec3(.145,.158,.175)*(1.+.25*n1),young);float sc=scratch(p,1.7,.014,.3);c=mix(c,vec3(.42),sc*.35*(1.-young));rough=.36+.05*n2;if(part>3.5&&part<4.5)c=mix(mix(ivory,ink,.45),vec3(.09,.10,.11),young);`,
  },

  /* ------------------------------------------------------------ */
  whaleshark: {
    wash: [0.2, 0.22, 0.25],
    belly: [0.77, 0.77, 0.76],
    share: '',
    relief: `h+=grain(p)*.5+.0009*gn(p*vec3(90.,90.,60.));if(part<.5){h-=.075*slits(s,f,.17,.56);h+=.028*slits(s+.006,f,.17,.56);h+=lids(p);float r=length(vec2(p.z-uEyeAt.z+.34,(p.y-uEyeAt.y-.04)*1.2));h-=.05*exp(-r*r/.0016);}`,
    // uVar moves the rows, uSeed scatters the spots: divers tell the animals apart by them, with software made for star maps
    colour: `vec3 back=mix(vec3(.026,.045,.066),vec3(.050,.074,.096),smoothstep(-.4,.4,n1+.3*n2)),pale=mix(vec3(.46,.50,.47),vec3(.62,.63,.56),smoothstep(-.3,.3,n2)),belly=vec3(.60,.61,.59);float w=0.;
  float x=p.z,y;
  if(part<.5){float girth=sin(3.1416*clamp(s*.9+.08,0.,1.));y=f*(1.4+1.5*girth);float head=1.-smoothstep(.13,.20,s+.02*n1);
    // behind the head: pale upright lines, and between them rows of spots
    float col=(x+uVar.x*.5+.035*gn(vec3(y*2.,x*.4,3.)))/.40,i=floor(col),k=col-i;float bar=(1.-smoothstep(.030,.075,abs(k-.5)))*smoothstep(-.35,.0,gn(vec3(i*7.3,y*2.6,5.)));
    float row=k<.5?i:i+1.,gridY=(y+.11*h11(row*3.7+uVar.y*9.))/.215,j=floor(gridY);vec2 o=vec2(h21(vec2(row,j)+uVar.xy*31.),h21(vec2(j,row)+uVar.zw*17.))-.5;vec2 d=vec2((k<.5?k:k-1.)+o.x*.16,(gridY-j-.5+o.y*.30)*.215/.40);float r=.105+.055*h21(vec2(j,row*3.)+uVar.yz*7.);float dots=1.-smoothstep(r*.72,r,length(d));
    w=max(bar*.85,dots)*(1.-head);
    // the head is strewn with small spots
    vec3 z=cells(p*vec3(6.2,6.2,6.2));w=max(w,(1.-smoothstep(.17,.25,z.x))*step(.12,z.z)*head);
    float low=smoothstep(.60,.70,f+.05*n1+.03*n2-.11*(1.-smoothstep(.02,.09,s)));w*=1.-low;c=mix(back,pale,w);c=mix(c,belly,low);}
  else{vec3 z=cells(p*vec3(4.2,4.2,4.2));w=(1.-smoothstep(.16,.24,z.x))*step(.2,z.z);c=mix(back,pale,w*.9);if(part>.5&&part<1.5)c=mix(c,belly*mix(1.,.75,smoothstep(.7,1.,v)),under);if(part>3.5)c=back*.8;}
  if(part<.5)c*=1.-.82*slits(s,f,.17,.56);c*=.93+.13*gn(p*vec3(26.,26.,26.));rough=.50+.05*n2;`,
  },

  /* ------------------------------------------------------------ */
  hammerhead: {
    wash: [0.32, 0.29, 0.25],
    belly: [0.8, 0.78, 0.75],
    share: '',
    relief: `h+=grain(p)*.45+.0008*gn(p*vec3(95.,95.,60.));if(part<.5){h-=.040*slits(s,f,.30,.60);h+=.012*slits(s+.005,f,.30,.60);h-=.0035*exp(-pow((f-.36)/.006,2.))*smoothstep(.26,.32,s);}`,
    colour: `vec3 bronze=mix(vec3(.105,.088,.062),vec3(.165,.142,.105),smoothstep(-.4,.4,n1+.25*n2)),grey=vec3(.105,.108,.108),belly=vec3(.64,.61,.56);bronze=mix(bronze,grey,uVar.x*.75);float low=0.;
  if(part<.5)low=smoothstep(.47,.66,f+.05*n1+.02*n2);else if(part<1.5){low=under;}else if(part<2.5)low=0.;
  c=mix(bronze,belly,low);if(part<1.5&&part>.5)c=mix(c,vec3(.035,.032,.030),under*smoothstep(.80,.93,u)*.85);if(part>10.5)c=mix(bronze,vec3(.05,.045,.04),smoothstep(.75,.95,u)*.5);if(part>1.5&&part<2.5&&gl_FragCoord.y>uUnder)c=mix(c,vec3(.05,.045,.04),smoothstep(.7,.95,u)*.6);
  float sc=scratch(p,2.0,.014,.35);c=mix(c,vec3(.27,.25,.22),sc*.5*uVar.z*(1.-low));c*=.94+.12*gn(p*vec3(24.,24.,24.));rough=.40+.05*n2;if(part>3.5&&part<4.5)c=bronze*.7;`,
  },

  /* ------------------------------------------------------------ */
  manta: {
    wash: [0.16, 0.16, 0.18],
    belly: [0.8, 0.8, 0.79],
    over: [0.11, 0.11, 0.13], // its back and its belly are two pictures
    share: `float slot(vec3 p){float m=0.;for(int i=0;i<5;i++){float k=float(i);vec2 a=vec2(.80-.055*k,.98-.27*k),b=vec2(.36-.02*k,.80-.27*k),q=vec2(abs(p.x),p.z),d=b-a;float t=clamp(dot(q-a,d)/dot(d,d),0.,1.);q-=a+d*t+vec2(0.,.05*sin(t*3.14));m=max(m,exp(-dot(q,q)/.0014)*(.35+.65*sin(t*3.14)));}return m;}`,
    relief: `h+=grain(p)*.8+.0016*gn(p*vec3(46.));if(part<.5&&side<0.){h-=.055*slot(p);}if(part<.5)h+=.012*sin(abs(p.x)*9.+p.z*2.)*smoothstep(.5,1.6,abs(p.x))*(1.-smoothstep(2.4,4.,abs(p.x)))*(.5+.5*n1);`,
    // side: 1 the back, -1 the belly. uVar: size of the shoulder patches, how many spots on the belly, dark morph, tint
    colour: `vec3 ink=mix(vec3(.0095,.0105,.0150),vec3(.020,.021,.028),smoothstep(-.3,.4,n1+.3*n2)),pure=mix(vec3(.60,.60,.59),vec3(.72,.71,.69),smoothstep(-.3,.3,n2));float x=abs(p.x),z=p.z,w=0.,dark=step(.86,uVar.z);
  if(part<.5&&side>0.){ // two mirrored patches leave a black T between them
    float k=mix(.66,1.26,uVar.x),wob=.16*gn(p*1.7)+.08*gn(p*4.)+.04*gn(p*9.);float front=1.-smoothstep(.80,.88,z+.24*(uVar.w-.5)+mix(.02,.22,uVar.y)*x+wob*.6),inner=smoothstep(.50,.62,x+.10*(z-.5)+wob),hyp=1.-smoothstep(-.10,.42,(x-.55)*.46/k+(.80-z)*.80/k-.92+wob*1.6);w=front*inner*hyp;w*=mix(.55,1.,uVar.z)*(.55+.45*smoothstep(-.2+uVar.w*.5,.8,z));
    w=max(w,.55*smoothstep(4.4,5.,x+.2*n1)*smoothstep(-.9,-.6,z));w*=1.-dark*.9;c=mix(ink,pure*.80,w);}
  else if(part<.5){float rim=smoothstep(-.02,.22,vI.w-.80+.10*n1+.05*smoothstep(1.,3.,x));w=1.-rim*.88;w*=1.-.80*smoothstep(3.9,4.8,x+.3*n1)*(.5+.5*uVar.w);
    w*=1.-.85*smoothstep(1.55,1.85,z+.08*n1); // the mouth is black
    vec3 q=cells(vec3(p.xz*3.1,4.));float where=(1.-smoothstep(.55,1.35,x))*smoothstep(-1.75,-1.35,z)*(1.-smoothstep(-.35,.15,z)),spot=(1.-smoothstep(.20,.33,q.x+.05*gn(p*9.)))*step(1.-(.30+.65*uVar.y),q.z);w*=1.-spot*where*.95;
    w*=1.-.85*exp(-dot(vec2(x-.72,z+.12),vec2(x-.72,z+.12))/.05); // dark flares beside the last gills
    w*=1.-dark*.88;c=mix(ink*1.8,pure,w);c=mix(c,vec3(.020,.017,.020),slot(p)*.85);}
  else c=part>11.5?mix(ink,pure*.5,smoothstep(.1,.5,n2)*.25):ink;
  c*=.94+.12*gn(p*vec3(20.));rough=.38+.05*n2;if(part>3.5&&part<4.5)c=ink;`,
  },
};

// `twice` is painted as what the place is, and then, as far as vB.z says, as the body next to it: vB holds its place there and the share
const twice = (start, code, blend) => `vec3 p=vL;float young=uBody.w,side=vI.y;${start}
  for(int coat=0;coat<2*uOnce;coat++){if(coat==1&&vB.z<.004)break;bool own=coat==0;
    float part=own?vI.x:0.,u=own?vI.z:vB.x,v=own?vI.w:vB.y,s=part<.5?u:(uBody.x-p.z)/uBody.y,f=v,under=own?step(uUnder,gl_FragCoord.y)*smoothstep(0.,.18,v):0.;${code}
    ${blend}}`;
const VERTEX = `attribute vec4 aI;attribute vec3 aB;uniform float uInverse;uniform vec2 uRim,uLips;varying vec3 vL,vB;varying vec4 vI;void main(){vec3 p=position*uInverse;vL=vec3(aI.x>.5&&aI.x<2.5?abs(p.x):p.x,p.yz);vI=aI;vB=aB;
  // every part is painted a little beyond its edges, or the colour between the parts would shine through there
  vec2 q=uv;if(aI.x<.5&&uLips.x<0.)q.y+=(step(aI.w,.001)-step(.999,aI.w))*uRim.y;else if(aI.x<.5){float lip=uv.y<.4?uLips.x:uLips.y;if(abs(uv.y-lip)<.002)q.y=lip;}float past=step(.999,aI.w)-step(aI.w,.001);if(aI.x>.5&&aI.x<2.5)q.y+=past*uRim.y;else if(aI.x>2.5&&aI.x<3.5||aI.x>10.5&&aI.x<11.5)q.x+=past*uRim.x;gl_Position=vec4(q*2.-1.,0.,1.);}`;

const picture = (width, options) =>
  new THREE.WebGLRenderTarget(width, width / 2, {
    format: THREE.RGBAFormat,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    anisotropy: device.anisotropy,
    depthBuffer: false,
    ...options,
  });

const table = new THREE.Scene();
const eye = new THREE.Camera();
const sheet = new THREE.Mesh(new THREE.BufferGeometry());
sheet.frustumCulled = false;
sheet.geometry.setAttribute('position', attribute([0, 0, 0], 3));
table.add(sheet);
/** draws a mesh flat onto its own skin picture */
function unroll(geometry, material, target, wash, belly = wash, over = null) {
  sheet.geometry = geometry;
  sheet.material = material;
  // what lies between the charts shines through at their edges from afar, so it gets the colour of its neighbours
  const { width, height } = target;
  target.scissorTest = true;
  for (const [y, h, [r, g, b, a]] of [
    [0, height * 0.7405, belly],
    [height * 0.7405, height * 0.2595, wash],
    ...(over ? [[height * 0.3675, height * 0.373, over]] : []),
  ]) {
    target.scissor.set(0, y, width, h);
    renderer.setRenderTarget(target);
    renderer.setClearColor(new THREE.Color(r, g, b).multiplyScalar(1 / (a || 1)), a); // three.js multiplies by alpha
    renderer.clear();
  }
  target.scissorTest = false;
  renderer.setRenderTarget(target);
  renderer.render(table, eye);
  renderer.setClearColor(0x000000, 1);
}

// What each brush paints. Building one takes a good moment, so every species keeps its two for the whole game
const STROKES = {
  relief: (skin) =>
    `void main(){${twice('float height=0.,n1=fb(vL*1.25+4.,5);', `float h=0.;${skin.relief}`, 'height=own?h:mix(height,h,vB.z);')}gl_FragColor=vec4(height*16.,length(dFdx(vL))*256.,length(dFdy(vL))*256.,1.);}`,
  colour: (skin) =>
    `void main(){${twice(
      'vec4 paint=vec4(0.);float n1=fb(vL*1.25*12.6/uBody.z+4.,5),n2=fb(vL*4.3*12.6/uBody.z+11.,4);',
      `vec3 c=vec3(.2);float rough=.40;${skin.colour}`,
      'vec4 coloured=vec4(clamp(c,0.,1.),clamp(rough,.2,.95));paint=own?coloured:mix(paint,coloured,vB.z);',
    )}gl_FragColor=vec4(sqrt(paint.rgb),paint.a);}`,
};
const brushes = new Map();
function brushOf(species, stroke) {
  const key = species + stroke;
  if (!brushes.has(key))
    brushes.set(
      key,
      createMaterial({
        paint: true,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
        uniforms: {
          uSeed: { value: v3() },
          uVar: { value: new THREE.Vector4() },
          uBody: { value: new THREE.Vector4() },
          uGills: { value: new THREE.Vector4() },
          uEyeAt: { value: v3() },
          uEyeSize: { value: 1 },
          uHole: { value: v3() },
          uUnder: { value: 0 },
          uInverse: { value: 1 },
          uRim: { value: new THREE.Vector2() },
          uLips: { value: new THREE.Vector2() },
        },
        vs: VERTEX,
        fs: KIT + SKINS[species].share + STROKES[stroke](SKINS[species]),
      }),
    );
  return brushes.get(key);
}
/** builds the brushes of a species ahead of time. Resolves when it can be painted without a wait */
export const prepareSkins = (species) => compilePasses([brushOf(species, 'relief'), brushOf(species, 'colour'), slopes]);

/** a brush, dipped into the numbers of one animal */
function dip(species, stroke, { made, seed, young, height }) {
  const brush = brushOf(species, stroke);
  const { uniforms: u } = brush;
  const { form, scale } = made;
  const { gills, eye, eyeSize, holes } = paintFacts(form);
  const random = createRandom(seed * 7919 + 13);
  u.uSeed.value.set(seed % 251, (seed * 7) % 241, (seed * 13) % 239);
  u.uVar.value.set(random(), random(), random(), random());
  u.uBody.value.set(form.nose, form.tube, form.work, young ? 1 : 0);
  u.uGills.value.set(gills?.from ?? 9, gills?.to ?? 10, gills?.count ?? 1, 0);
  u.uEyeAt.value.set(...eye);
  u.uEyeSize.value = eyeSize;
  u.uHole.value.set(...holes);
  u.uUnder.value = height * UNDERSIDES;
  u.uInverse.value = 1 / scale;
  u.uRim.value.set(1 / height, 2 / height); // two pixels
  u.uLips.value.set(...(form.disc ? [-9, -9] : LIPS));
  return brush;
}

const slopes = new THREE.ShaderMaterial({
  uniforms: { uHeight: { value: null }, uPixel: { value: new THREE.Vector2() } },
  vertexShader: FLAT,
  fragmentShader: `varying vec2 vU;uniform sampler2D uHeight;uniform vec2 uPixel;vec4 c;float h(float x,float y){vec4 t=texture2D(uHeight,vU+uPixel*vec2(x,y));return mix(c.r,t.r/max(t.a,.01),step(.6,t.a));} // beyond the edge of a chart nothing is painted
  void main(){c=texture2D(uHeight,vU);vec2 d=step(.5,c.a)*vec2(h(1.,0.)-h(-1.,0.),h(0.,1.)-h(0.,-1.))/16.*.5/max(c.gb/256.,vec2(.0004));float a=0.;for(int i=0;i<8;i++){float t=float(i)*.785;a+=h(cos(t)*7.,sin(t)*7.)+h(cos(t)*15.,sin(t)*15.);}
  gl_FragColor=vec4(.5-clamp(d*.42,-.5,.5),0.,clamp(1.+(c.r-a/16.)*2.6,0.,1.));}`,
  depthTest: false,
  depthWrite: false,
  blending: THREE.NoBlending,
});

/** how wide the skin pictures are: relief is shared by a species, colour belongs to one animal */
export const skinSizes = {
  high: { relief: byTier(1024, 2048, 2048), colour: byTier(1024, 1024, 2048) },
  low: { relief: byTier(512, 512, 1024), colour: byTier(256, 512, 512) },
};
/** for the animal in the middle of the screen */
export const LARGEST = byTier(2048, 4096, 4096);

const reliefs = new Map();
/** the relief of a species: xy slope, a how open the place is to the light */
export function reliefOf(species, made, young, width) {
  const key = [species, young, width].join();
  const known = reliefs.get(key);
  if (known) return known;
  const raw = picture(width, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, anisotropy: 1 });
  unroll(made.geometry, dip(species, 'relief', { made, seed: 1, young, height: width / 2 }), raw, [0, 1, 1, 0]);
  const target = picture(width);
  slopes.uniforms.uHeight.value = raw.texture;
  slopes.uniforms.uPixel.value.set(1 / width, 2 / width);
  drawPass(slopes, target);
  renderer.setRenderTarget(null);
  raw.dispose();
  reliefs.set(key, target.texture);
  return target.texture;
}

/** the colours of one animal: rgb the square root of the colour, a how rough it is */
export function paintSkin(species, made, seed, young, width) {
  const { wash, belly, over } = SKINS[species];
  const target = picture(width);
  const brush = dip(species, 'colour', { made, seed, young, height: width / 2 });
  unroll(made.geometry, brush, target, [...wash, 0.45], [...belly, 0.45], over && [...over, 0.45]);
  renderer.setRenderTarget(null);
  return target;
}
