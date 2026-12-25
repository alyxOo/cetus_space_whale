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
    u=clamp(u,0.,1.);float ribs=u*130.-abs(v)*15.,rib=.5+.5*cos(ribs)*(1.-smoothstep(.9,2.6,fwidth(ribs))),mid=line(v,.09),tip=smoothstep(.80,1.,u+.10*abs(v));
    alb=mix(leaf*(.42+.85*u)*(.76+.18*rib+.44*VOL(vec3(u*.9,v*.11,phase*5.)).g),leaf*1.5+.02,mid*.5);
    rough=.5;
    gloss=.35;
    soft=.85;
    lit=tip*tip*.55+mid*.05;
    song=.10+mid*.9+tip*1.7+.16*VOL(vec3(u*.9,v*.11,phase*5.)).g;`,
  feather: `
    u=clamp(u,0.,1.);float own1=0.,gap=leaflet(u,v,lamp,own1),mid=line(v,.045),tip=smoothstep(.72,1.,u+.12*abs(v));
    alb=mix(leaf*(.40+.72*u)*(.62+.50*own1)*(.80+.40*gap),leaf*1.5+.02,mid*.6);
    rough=.45;
    gloss=.4;
    soft=.9;
    lit=tip*tip*.55*(.4+.6*own1)+mid*.05;
    song=.10+mid*1.2+tip*1.3+.25*own1;`,
  thread: `alb=leaf*.45+stem*.2;rough=.8;gloss=0.;lit=lamp*(.18+.52*pow(.5+.5*sin(u*17.+phase*40.-uT*1.1),6.));song=.3+lamp;`,
  lamp: `alb=light*.35;rough=.25;gloss=.8;float core=pow(max(dot(N,V),0.),1.6);lit=(.25+1.5*core)*(.7+.3*sin(uT*1.1+phase*37.))*lamp;song=2.6;`,
  spark: `float r=u*u+v*v;if(r>1.)discard;alb=light*.35;rough=.25;gloss=0.;lit=(1.9*exp(-r*2.2)+.15)*(.7+.3*sin(uT*1.1+phase*37.))*lamp;song=2.6;`,
  petal: `
    u=clamp(u,0.,1.);float vein=.5+.5*cos(v*75.4),rim=smoothstep(.86,1.,u);
    alb=mix(leaf,light*.5+leaf*.5,u)*(.6+.5*vein);rough=.45;gloss=.4;soft=.9;lit=.10+.75*u*u+rim*.8+vein*.12;song=.9+rim*1.6+vein*.3;`,
  spray: `
    // u says how far a place is from the stem of the twig. h: where on that stem the leaf begins which grows there, k: its number, t: how far along it,
    // y: beside its middle
    float side=abs(u),h=(v+1.-side*.84)/.36+step(0.,u)*.5,k=floor(h),y=abs(h-k-.5)*.276,t=side*1.305,
      own1=fract(k*.37+phase*5.),reach=(.98-.11*abs(k-1.6))*(.82+.34*own1);
    float cut=.135*pow(max(sin(3.1416*pow(min(t/reach,1.),.75)),0.),.9)-y,end=.13*pow(max(sin(3.1416*pow(clamp((v-.40)/.6,0.,1.),.75)),0.),.9)-side;
    if(end>cut){y=side;t=v-.3;reach=.7;}
    // finer than a pixel it gets wider instead of sparkling
    float thin=min(fwidth(side)*.8,.10);if(max(cut,end)+thin<0.&&(side>.014+thin||v>.5))discard;
    float mid=line(y,.014),tip=smoothstep(.45,1.,t/reach);alb=leaf*(.34+.55*phase+.35*own1+.30*tip)*(.88+.45*mid);rough=.5;gloss=.3;soft=.9;
    lit=tip*tip*.40*step(.74,phase)*step(.4,own1);song=.05+mid*.9+tip*tip*.8;`,
  tuft: `
    float r=length(vec2(u,v)),lump=VOL(N*.42+phase*7.+own*3.).r,leaves=VOL(N*.66+phase*5.+own*7.).g;if(r>.62+.80*(lump-.30)+.55*(leaves-.5))discard;
    alb=leaf*(.30+.90*smoothstep(.30,.68,leaves)*(.50+.85*lump)+.32*phase);rough=.6;gloss=.12;soft=.8;
    float bud=smoothstep(.66,.74,leaves);lit=bud*.30*step(.5,phase);song=.07+bud*1.0+.35*smoothstep(.45,.62,leaves);`,
  foliage: `
    float leaves=VOL(vec3(u*3.3+phase,v*2.7,own*3.+phase*5.)).g,fine=VOL(vec3(u*11.,v*9.+phase,own)).g;
    alb=leaf*(.30+.75*leaves+.55*fine);rough=.65;gloss=.22;soft=.7;
    float bud=smoothstep(.69,.78,VOL(vec3(u*5.+own*3.,v*7.,phase*9.)).g);lit=bud*.55*lamp;song=.10+bud*1.9*lamp+.30*fine;`,
  // hollow and clear: bright where you look along the wall
  glass: `
    float ndv=clamp(dot(N,V),0.,1.),wall=pow(1.-ndv,1.5),core=smoothstep(.80,.99,ndv),run=pow(.5+.5*sin(u*8.-uT*1.2+phase*30.),5.);
    alb=leaf*.05;rough=.08;gloss=2.8;mirror=.75;soft=.2;tone=mix(leaf*1.3,light,clamp(.15+u*.8+lamp,0.,1.));
    // a thread of light in its middle, on which brighter ones run up
    lit=wall*(.10+.30*u)+core*(.30+.75*u)*(.5+1.4*run)+lamp*1.3;song=wall*1.2+core*2.2+1.5*lamp;`,
  // black outside, and fire on the inner side
  ember: `
    u=clamp(u,0.,1.);
    float edge=max(smoothstep(.72,1.,abs(v*2.-1.)),smoothstep(.86,1.,u)),ash=VOL(vec3(u*2.3,v*1.7,phase*8.)).g,
      crack=pow(clamp(1.-abs(ash-.5)*13.,0.,1.),2.);
    float heat=(1.25-u)*(.65+.7*ash)*(.82+.18*sin(uT*1.7+phase*30.));alb=stem*(.35+.5*ash);rough=.45;gloss=.5;
    lit=outside>.5?edge*.55*lamp+crack*.16:heat*1.5*lamp+edge*.4;
    tone=mix(leaf*1.6,light,clamp(outside>.5?.35:heat*.9,0.,1.));
    song=outside>.5?edge*1.5+crack*1.3+.1:1.6;`,
  flesh: `
    float skin=VOL(vec3(u*2.1,v*2.,phase*7.)).g;
    alb=mix(stem,leaf,clamp(u*1.2,0.,1.))*(.6+.7*skin);
    rough=.32;
    gloss=.8;
    soft=.9;
    lit=lamp*(.18+.25*skin);
    song=.07+.16*skin+lamp*1.2;`,
  cap: `
    u=clamp(u,0.,1.);
    vec2 at=vec2(cos(v*6.2832),sin(v*6.2832))*u;
    float skin=VOL(vec3(at.x,phase*5.,at.y)*1.1).g,
      spot=smoothstep(.57,.63,VOL(vec3(at.x*.62,phase*9.+u*.2,at.y*.62)).g),rim=smoothstep(.90,1.,u);
    alb=mix(stem*(.4+.7*skin),leaf,.35*u);rough=.34;gloss=.9;soft=.35;lit=spot*.55*(1.-u*.4)+rim*.8;song=.08+spot*1.8+rim*1.7;`,
  gills: `
    float gill=.5+.5*cos(v*238.76);
    alb=leaf*(.35+.5*gill);
    rough=.7;
    gloss=.15;
    soft=.6;
    lit=(.22+.7*gill)*(.35+.65*clamp(u,0.,1.))*(.8+.2*sin(uT*.9+phase*25.));
    song=.5+1.3*gill;`,
  coral: `
    float polyp=VOL(vec3(v*2.,u*2.7+phase*4.,own*6.+phase)).g,dots=smoothstep(.56,.70,polyp);
    alb=mix(leaf*(.55+.6*polyp),leaf*.5+light*.55,lamp*lamp*.8);rough=.6;gloss=.35;soft=.3;lit=lamp*lamp*.5+dots*.06;song=.10+dots*.8+lamp*lamp*1.7;`,
  // furrows that wind over it and never cross
  brain: `
    vec2 q=vec2(cos(v*6.2832),sin(v*6.2832))*u*11.+vec2(phase*13.,own*9.);q+=1.15*sin(q.yx*.83+vec2(1.7,.4));q+=.62*sin(q.yx*1.9+vec2(.6,2.3));
    float maze=sin(q.x*3.6+1.5*sin(q.y*1.7)),wide=fwidth(maze),
      top=mix(smoothstep(-.42-wide,.12+wide,maze),.6,smoothstep(.7,1.8,wide)),
      crest=smoothstep(.93,1.,maze)*(1.-smoothstep(.2,.7,wide));
    alb=mix(leaf*.34,mix(leaf,stem,.3)*1.1,top)*(1.-.35*crest)*(.82+.36*VOL(vec3(q*.21,phase)).g);
    rough=.6;
    gloss=.35;
    soft=.25;
    lit=(1.-top)*.22;
    song=(1.-top)*1.7+.08;`,
  // you see the sky in its sides, and light that is caught inside
  crystal: `
    u=clamp(u,0.,1.);float edge=max(line(v,.035),line(1.-v,.035)),veil=VOL(vec3(phase*5.+v*.22,u*.75+dot(V,N)*.25,own*4.)).r,ndv=max(dot(N,V),0.);
    alb=mix(stem,leaf,u)*.22;rough=.07;gloss=2.4;mirror=1.;tone=mix(light,leaf*1.5,.35*u);
    // as in a geode: brightest at its foot, and planes inside that catch some of it
    float plane=smoothstep(.40,.72,veil);
    lit=(.07+.55*(1.-u)*(1.-u)+.22*plane*(1.-.6*u))*(.45+.55*ndv)*lamp+edge*.20;
    song=(.45+.9*plane)*(.4+.6*ndv)*lamp+edge*1.6;`,
  ice: `
    u=clamp(u,0.,1.);
    float edge=max(line(v,.06),line(1.-v,.06)),veil=VOL(vec3(u*1.7+phase*5.,v*.3,own*4.)).g,
      crack=pow(clamp(1.-abs(VOL(vec3(u*.55,v*.10+phase*3.,own*6.)).g-.5)*9.,0.,1.),3.);
    alb=mix(leaf,vec3(.78,.88,.98),.4)*(.08+.34*veil);rough=.07;gloss=2.6;mirror=.95;soft=.9;tone=mix(light,leaf*1.4,.5-.5*u);
    lit=.02+.40*u*u*u+edge*.16+crack*.22*(1.-u);song=.3+.5*veil+edge*1.1+crack*.9+.6*u*u;`,
  frost: `
    u=clamp(u,0.,1.);
    float own1=0.,gap=leaflet(u,v,lamp,own1),glint=pow(VOL(vec3(u*6.+phase*3.,v*2.,own*7.)).g*1.4,14.),
      rim=smoothstep(.62,1.,abs(v)),mid=line(v,.06);
    alb=mix(leaf,vec3(.86,.93,1.),.45)*(.62+.25*own1+.25*gap);
    rough=.28;
    gloss=.8+glint*4.;
    soft=.95;
    lit=.02+.12*u*u+rim*.30+mid*.10;
    song=.2+.3*u+rim*1.2+mid*1.2;`,
  // layers of many years, and light in the folds that run down its sides
  salt: `
    float band=VOL(vec3(phase*.2,u*.62+.015*cos(v*6.2832),own*2.)).r+.22*(VOL(vec3(v*.7,u*3.,own)).g-.5),
      grain=VOL(vec3(v*2.3,u*5.,own*3.+phase)).g,seam=lamp*lamp*lamp;
    alb=mix(stem,leaf,smoothstep(.36,.60,band))*(.62+.6*grain);rough=.55;gloss=.5;soft=.5;
    lit=.025+seam*(.50+.30*sin(u*11.-uT*.8+phase*20.));song=.12+seam*2.4+.4*smoothstep(.5,.3,band);`,
  paper: `
    u=clamp(u,0.,1.);float rib=line(abs(fract(v*9.)-.5)-.5,.035),hoop=line(abs(fract(u*7.)-.5)-.5,.05),glow=exp(-pow(abs(u-.56)*2.3,2.));
    alb=leaf*.55*(1.-.6*rib);
    rough=.75;
    gloss=.15;
    soft=.9;
    tone=mix(leaf,light,.55*glow);
    lit=(.55+1.25*glow)*(1.-.55*max(rib,hoop*.6))*(.93+.07*sin(uT*2.3+phase*40.));
    song=1.5*(1.-.4*rib);`,
};

const byNumber = Object.keys(PART).sort((a, b) => PART[a] - PART[b]);
export const PAINT_PARTS = `
/** a soft line where x is 0. wide: half of its width. Finer than a pixel it fades instead of sparkling */
float line(float x,float wide){float w=max(wide,fwidth(x)*1.1);return (1.-smoothstep(w*.35,w,abs(x)))*wide/w;}
/**
 * Cuts the leaflets out of a feather. u runs along its middle, v across it. lamp: how many pairs there are, and behind the point how far they are swept to its tip.
 * Says how far a place is from the edge of its leaflet, 0 to 1. own: the number of that leaflet, 0 to 1
 */
float leaflet(float u,float v,float lamp,out float own){
  own=.5;if(lamp<1.)return 1.;
  float pairs=floor(lamp+.001),side=abs(v),s=u*pairs-side*(lamp-pairs)*pairs,k=floor(s),y=abs(s-k-.5);
  // finer than a pixel they grow together instead of sparkling
  float wide=.45*sqrt(max(1.-side*side*.97,0.))*(1.-.45*side)+min(fwidth(s)*.7,.5);
  if(y>wide&&side>.05)discard;
  own=fract(k*.381+step(0.,v)*.5);return 1.-min(y/wide,1.);
}
void paintPart(float part,float u,float v,float phase,float own,float lamp,vec3 N,vec3 V,float outside,vec3 stem,vec3 leaf,vec3 light,
  out vec3 alb,out float rough,out float gloss,out float soft,out float mirror,out vec3 tone,out float lit,out float song){
  alb=leaf;rough=.7;gloss=.2;soft=mirror=lit=song=0.;tone=light;
  ${byNumber.map((name) => `if(part<${PART[name]}.5){${SKINS[name]}}`).join('else ')}
}`;
