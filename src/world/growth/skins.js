// How each part of a plant is painted. The parts have numbers, see PART in shape.js.

/**
 * Shader code by part. At hand: u and v, where on the part it is, phase, 0 to 1, its own number, own, that of the plant, near, 1 right in front of you, lamp, how
 * strongly it may shine, shade, far, N, V, L, and the colours stem, leaf and light of this plant.
 * It sets alb, the colour, rough, gloss, soft, how much light falls through it, and own light in two shares: lit, 0 to 1, by night and a little by day, and
 * song, 0 to 1, when a song passes. Loud things may go beyond 1
 */
const SKINS = {
  bark: `
    float ring=VOL(vec3(v*1.3,u*2.1+phase*3.,own*7.)).g,groove=VOL(vec3(v*4.,u*.9,own*5.)).r;
    alb=stem*(.35+.75*ring)*(.7+.6*groove);rough=.85;gloss=.12;
    song=pow(clamp(groove*1.9-.62,0.,1.),2.)*.8+.05;lit=0.;`,
  // one large leaf: veins run from its middle to its rim and fork twice
  leaf: `
    float a=v*10.,side=.5-abs(fract(a)-.5),round=u*.628,fork=.25*smoothstep(.36,1.,u),twig=.125*smoothstep(.62,1.,u);
    float first=line(side*round,.016*(1.-.55*u)),second=line((side-fork)*round,.0085)*smoothstep(.36,.44,u);
    float third=max(line((side-twig)*round,.005),line((side-fork-twig)*round,.005))*smoothstep(.62,.7,u);
    float veins=max(first,max(second,third*.7)),grain=VOL(vec3(cos(v*6.2832)*u,sin(v*6.2832)*u,phase)*1.7).g,rim=smoothstep(.93,.99,u);
    alb=mix(leaf*(.62+.7*grain),leaf*1.5+.04,veins*.55);alb*=.8+.35*u;rough=.42;gloss=.55;soft=.85*(1.-.55*veins);
    lit=veins*(.22+.5*u)+rim*.9;song=.16+veins*1.1+rim*1.2;`,
  frond: `
    float mid=line(abs(v),.10);alb=mix(leaf*(.7+.5*u),leaf*1.4,mid*.5);rough=.5;gloss=.35;soft=.8;lit=smoothstep(.62,1.,u)*.9;song=.25+lit;`,
  thread: `alb=leaf*.6;rough=.8;gloss=0.;lit=.35+.65*pow(.5+.5*sin(u*21.+phase*40.-uT*1.3),4.);song=1.;`,
  lamp: `alb=light*.4;rough=.3;gloss=.6;float core=pow(max(dot(N,V),0.),1.5);lit=2.2*(.35+core)*(.75+.25*sin(uT*1.1+phase*37.));song=3.;`,
};

export const PAINT_PARTS = `
/** a soft line where x is 0. wide: half of its width. Finer than a pixel it fades instead of sparkling */
float line(float x,float wide){float w=max(wide,fwidth(x)*1.1);return (1.-smoothstep(w*.35,w,abs(x)))*wide/w;}
void paintPart(float part,float u,float v,float phase,float own,float near,vec3 N,vec3 V,vec3 stem,vec3 leaf,vec3 light,
  out vec3 alb,out float rough,out float gloss,out float soft,out float lit,out float song){
  alb=leaf;rough=.7;gloss=.2;soft=0.;lit=0.;song=0.;
  ${Object.values(SKINS)
    .map((code, i) => `if(part<${i}.5){${code}}`)
    .join('else ')}
}`;
