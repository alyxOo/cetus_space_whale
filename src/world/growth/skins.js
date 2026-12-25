// How each part of a plant is painted. The parts have numbers, see PART in shape.js.
import { PART } from './shape.js';

/**
 * Shader code by part. At hand: u and v, where on the part it is, phase, 0 to 1, its own number, own, that of the plant, lamp, how strongly it may shine, N, how it
 * faces, V, to the eye, outside, 1 where you see its outer side, and the colours stem, leaf and light of this plant.
 * It sets alb, the colour, rough, gloss, soft, how much light falls through it, mirror, how much of the sky it shows, tone, the colour of its own light, and
 * that light in two shares: lit, by night and a little by day, and song, when one passes. 1 is bright, and more than that blooms
 * @type {Record<keyof typeof PART, string>}
 */
const SKINS = {
  bark: `
    float ring=VOL(vec3(v*1.,u*3.1+phase*3.,own*7.)).g,groove=VOL(vec3(v*3.,u*.7,own*5.)).r;
    alb=stem*(.30+.80*ring)*(.45+1.1*groove);rough=.8;gloss=.16;
    float vein=pow(clamp(1.-abs(groove-.5)*9.,0.,1.),2.);song=.05+vein*.9;lit=vein*.05*lamp;`,
  // one large leaf: veins run from its middle to its rim and fork twice
  leaf: `
    u=clamp(u,0.,1.);float a=v*10.,side=.5-abs(fract(a)-.5),round=u*.628,fork=.25*smoothstep(.36,1.,u),twig=.125*smoothstep(.62,1.,u);
    float first=line(side*round,.016*(1.-.55*u)),second=line((side-fork)*round,.0085)*smoothstep(.36,.44,u);
    float third=max(line((side-twig)*round,.005),line((side-fork-twig)*round,.005))*smoothstep(.62,.7,u);
    float veins=max(first,max(second,third*.7)),grain=VOL(vec3(cos(v*6.2832)*u,sin(v*6.2832)*u,phase)*1.7).g,rim=smoothstep(.93,.99,u);
    alb=mix(leaf*(.62+.7*grain),leaf*1.5+.04,veins*.55);alb*=.8+.35*u;rough=.42;gloss=.5;soft=.85*(1.-.55*veins);
    // by night only the rim shines, in beads where the veins end, and the veins as faintly as embers
    float beads=pow(.5+.5*cos(v*62.832),6.);
    lit=veins*(.03+.13*u*u)+rim*(.10+.75*beads)*(.75+.25*sin(uT*.8+phase*20.+v*12.));song=.09+veins*1.25+rim*1.4;`,
  frond: `
    u=clamp(u,0.,1.);float mid=line(v,.09),rib=.5+.5*cos(u*75.-abs(v)*9.),tip=smoothstep(.80,1.,u+.10*abs(v));
    alb=mix(leaf*(.42+.85*u)*(.72+.5*rib),leaf*1.5+.02,mid*.5);rough=.5;gloss=.35;soft=.85;lit=tip*tip*.55+mid*.05;song=.10+mid*.9+tip*1.7+rib*.16;`,
  thread: `alb=leaf*.45+stem*.2;rough=.8;gloss=0.;lit=lamp*(.18+.52*pow(.5+.5*sin(u*17.+phase*40.-uT*1.1),6.));song=.3+lamp;`,
  lamp: `alb=light*.35;rough=.25;gloss=.8;float core=pow(max(dot(N,V),0.),1.6);lit=(.25+1.5*core)*(.7+.3*sin(uT*1.1+phase*37.))*lamp;song=2.6;`,
  spark: `float r=u*u+v*v;if(r>1.)discard;alb=light*.35;rough=.25;gloss=0.;lit=(1.9*exp(-r*2.2)+.15)*(.7+.3*sin(uT*1.1+phase*37.))*lamp;song=2.6;`,
  petal: `
    u=clamp(u,0.,1.);float vein=.5+.5*cos(v*75.4),rim=smoothstep(.86,1.,u);
    alb=mix(leaf,light*.5+leaf*.5,u)*(.6+.5*vein);rough=.45;gloss=.4;soft=.9;lit=.10+.75*u*u+rim*.8+vein*.12;song=.9+rim*1.6+vein*.3;`,
  foliage: `
    float leaves=VOL(vec3(u*3.3+phase,v*2.7,own*3.+phase*5.)).g,fine=VOL(vec3(u*11.,v*9.+phase,own)).g;
    alb=leaf*(.30+.75*leaves+.55*fine);rough=.65;gloss=.22;soft=.7;
    float bud=smoothstep(.69,.78,VOL(vec3(u*5.+own*3.,v*7.,phase*9.)).g);lit=bud*.55;song=.10+bud*1.9+.30*fine;`,
  // hollow and clear: dark in the middle, bright where you look along the wall
  glass: `
    float ndv=max(dot(N,V),0.),wall=pow(1.-min(ndv,1.),1.7);alb=leaf*.10;rough=.10;gloss=2.6;mirror=.55;soft=.25;
    float core=pow(ndv,5.);tone=mix(leaf,light,clamp(lamp,0.,1.));lit=wall*(.10+.35*lamp)+core*lamp*1.4;song=wall*1.1+core*(.35+1.4*lamp);`,
  // black outside, and fire on the inner side
  ember: `
    u=clamp(u,0.,1.);float edge=max(smoothstep(.72,1.,abs(v*2.-1.)),smoothstep(.86,1.,u)),ash=VOL(vec3(u*2.3,v*1.7,phase*8.)).g,crack=pow(clamp(1.-abs(ash-.5)*13.,0.,1.),2.);
    float heat=(1.25-u)*(.65+.7*ash)*(.82+.18*sin(uT*1.7+phase*30.));alb=stem*(.35+.5*ash);rough=.45;gloss=.5;
    lit=outside>.5?edge*.55*lamp+crack*.16:heat*1.5*lamp+edge*.4;tone=mix(leaf*1.6,light,clamp(outside>.5?.35:heat*.9,0.,1.));song=outside>.5?edge*1.5+crack*1.3+.1:1.6;`,
  flesh: `
    float skin=VOL(vec3(u*2.1,v*2.,phase*7.)).g;alb=mix(stem,leaf,clamp(u*1.2,0.,1.))*(.6+.7*skin);rough=.32;gloss=.8;soft=.9;lit=lamp*(.18+.25*skin);song=.25+lamp*1.1;`,
  cap: `
    u=clamp(u,0.,1.);vec2 at=vec2(cos(v*6.2832),sin(v*6.2832))*u;float skin=VOL(vec3(at.x,phase*5.,at.y)*1.1).g,spot=smoothstep(.60,.68,VOL(vec3(at.x*1.9,phase*9.+u*.4,at.y*1.9)).g),rim=smoothstep(.90,1.,u);
    alb=mix(stem*(.4+.7*skin),leaf,.35*u);rough=.34;gloss=.9;soft=.35;lit=spot*.55*(1.-u*.4)+rim*.8;song=.08+spot*1.8+rim*1.7;`,
  gills: `
    float gill=.5+.5*cos(v*238.76);alb=leaf*(.35+.5*gill);rough=.7;gloss=.15;soft=.6;lit=(.22+.7*gill)*(.35+.65*clamp(u,0.,1.))*(.8+.2*sin(uT*.9+phase*25.));song=.5+1.3*gill;`,
  coral: `
    float polyp=VOL(vec3(v*2.,u*2.7+phase*4.,own*6.+phase)).g,dots=smoothstep(.56,.70,polyp);
    alb=mix(leaf*(.55+.6*polyp),leaf*.5+light*.55,lamp*lamp*.8);rough=.6;gloss=.35;soft=.3;lit=lamp*lamp*.5+dots*.06;song=.10+dots*.8+lamp*lamp*1.7;`,
  // furrows that never cross
  brain: `
    vec2 at=vec2(cos(v*6.2832),sin(v*6.2832))*u;float maze=VOL(vec3(at.x,phase*3.+own,at.y)*.95).r*15.+VOL(vec3(at.x,phase,at.y)*2.3).g*1.7,wide=max(fwidth(maze)*1.2,.16);
    float ridge=abs(fract(maze)-.5)*2.,top=smoothstep(.34-wide,.34+wide,ridge)*(1.-smoothstep(.5,1.4,wide))+.6*smoothstep(.5,1.4,wide);
    alb=mix(leaf*.42,mix(leaf,stem,.3)*1.05,top)*(.8+.4*VOL(vec3(at.x*3.,phase,at.y*3.)).g);rough=.62;gloss=.3;soft=.2;lit=(1.-top)*.16;song=(1.-top)*1.5+.08;`,
  // you see the sky in its sides, and light that is caught inside
  crystal: `
    u=clamp(u,0.,1.);float edge=max(line(v,.035),line(1.-v,.035)),veil=VOL(vec3(phase*5.+v*.22,u*.75+dot(V,N)*.25,own*4.)).r,ndv=max(dot(N,V),0.);
    alb=mix(stem,leaf,u)*.22;rough=.07;gloss=2.4;mirror=1.;tone=mix(light,leaf*1.5,.35*u);
    // as in a geode: brightest at its foot, and planes inside that catch some of it
    float plane=smoothstep(.40,.72,veil);lit=(.07+.55*(1.-u)*(1.-u)+.22*plane*(1.-.6*u))*(.45+.55*ndv)*lamp+edge*.20;song=(.45+.9*plane)*(.4+.6*ndv)*lamp+edge*1.6;`,
  ice: `
    u=clamp(u,0.,1.);float edge=max(line(v,.05),line(1.-v,.05)),veil=VOL(vec3(u*2.6+phase*5.,v*.4,own*4.)).g;
    alb=mix(leaf,vec3(.72,.84,.95),.35)*(.55+.5*veil);rough=.12;gloss=1.8;mirror=.5;soft=.8;lit=.05+.16*u*u+edge*.10;song=.35+.5*veil+edge*1.1;`,
  frost: `
    u=clamp(u,0.,1.);float rib=.5+.5*cos(u*60.-abs(v)*14.),glint=pow(VOL(vec3(u*9.+phase*3.,v*3.,own*7.)).g*1.45,12.);
    alb=mix(leaf,vec3(.86,.93,1.),.45)*(.6+.45*rib);rough=.3;gloss=.9;soft=.95;lit=.04+.10*u+glint*.5;song=.35+.6*rib*u+glint*2.;`,
  salt: `
    vec2 round=vec2(cos(v*6.2832),sin(v*6.2832));float band=VOL(vec3(phase,u*1.3+.02*round.x,own*2.)).r+.35*(VOL(vec3(round.x*.4,u*5.,round.y*.4)).g-.5);
    float grain=VOL(vec3(v*9.,u*23.,own*3.)).g,glint=pow(VOL(vec3(v*21.,u*57.,own*5.)).g*1.42,14.),notch=1.-smoothstep(.0,.16,abs(fract(u*7.)-.02));
    alb=mix(stem,leaf,.30+.70*smoothstep(.36,.62,band))*(.72+.42*grain);rough=.8;gloss=.25+glint*3.;soft=.25;lit=notch*.32+glint*.10;song=.16+notch*1.7+glint*1.2;`,
  paper: `
    u=clamp(u,0.,1.);float rib=line(abs(fract(v*9.)-.5)-.5,.035),hoop=line(abs(fract(u*7.)-.5)-.5,.05),glow=exp(-pow(abs(u-.56)*2.3,2.));
    alb=leaf*.55*(1.-.6*rib);rough=.75;gloss=.15;soft=.9;tone=mix(leaf,light,.55*glow);lit=(.55+1.25*glow)*(1.-.55*max(rib,hoop*.6))*(.93+.07*sin(uT*2.3+phase*40.));song=1.5*(1.-.4*rib);`,
};

const byNumber = Object.keys(PART).sort((a, b) => PART[a] - PART[b]);
export const PAINT_PARTS = `
/** a soft line where x is 0. wide: half of its width. Finer than a pixel it fades instead of sparkling */
float line(float x,float wide){float w=max(wide,fwidth(x)*1.1);return (1.-smoothstep(w*.35,w,abs(x)))*wide/w;}
void paintPart(float part,float u,float v,float phase,float own,float lamp,vec3 N,vec3 V,float outside,vec3 stem,vec3 leaf,vec3 light,
  out vec3 alb,out float rough,out float gloss,out float soft,out float mirror,out vec3 tone,out float lit,out float song){
  alb=leaf;rough=.7;gloss=.2;soft=mirror=lit=song=0.;tone=light;
  ${byNumber.map((name) => `if(part<${PART[name]}.5){${SKINS[name]}}`).join('else ')}
}`;
