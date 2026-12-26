// How the ground of a world is drawn: its own colours, long shadows of mountains, clouds and rings, the frozen look of its sleep, and the wave that wakes it.
import { AIR } from '../../render/glsl.js';
import { createMaterial } from '../../render/material.js';
import { RING_SHADOW } from '../rings.js';
import { CHART } from '../surfaces/photographed.js';
import { COVER } from './clouds.js';
import { DOME } from './dome.js';
import { ICE } from './ice.js';
import { MARKS } from './marks.js';
import { RELIEF } from './relief.js';
import { SEABED } from './seabed.js';
import { cast, SHADE } from './shade.js';
import { WAVES } from './waves.js';

/** vRise: how far the ground stands out there, in shares of the radius. All fine noise counts it, or it would run down steep walls in long streaks */
const vertex = `${DOME}${RELIEF}varying float vRise;
void main(){
  float gap;vec3 P=dome(gap);
  vRise=uUnder>.5&&uDeep>0.?solid(ground(P,gap).r):uLift>0.?lifted(ground(P,gap).r):0.;
  vec4 q=vec4(P*uR*(1.+vRise),1.);
  vP=P;vW=(modelMatrix*q).xyz;gl_Position=projectionMatrix*modelViewMatrix*q;
}`;

/**
 * What touches a ground shows on it. The clouds of a giant only get hard while it sleeps, and then they take a furrow as snow does. As soon as it wakes they are clouds
 * again, and nobody finds a trace in them
 */
const touched = ({ SOLID_GROUND, SHELL }) =>
  SOLID_GROUND ? `${SHELL ? ICE.look : ''}${MARKS.code}${SHADE.code}` : `if(uWake<1.){${MARKS.code}\n}`;

const fragment = ({ colour, map }, { SOLID_GROUND, CLOUDS, AIR: hasAir, RINGS, SEA, SHELL }) => `
uniform mat4 modelMatrix;
uniform float uWake,uHum,uR,uFine,uCloud,uAirH;uniform vec3 uDir,uAir,uAirK,uCtr,uInk[6],uEye;uniform vec4 uMix;
varying vec3 vP,vW;varying float vRise;
${RELIEF}${map ? 'uniform sampler2D uMap,uExtra,uNight;' + CHART : ''}${hasAir ? AIR : ''}${CLOUDS ? COVER : ''}${RINGS ? RING_SHADOW : ''}
${SEA || SHELL ? SEABED.head : ''}${SHELL ? ICE.head : ''}${MARKS.head}${SHADE.head}${WAVES}
// craggy noise and its slope
float crag(vec3 q){float n=VOL(q).g;return n*.45+.55-1.1*abs(n-.5);}
vec3 slope(vec3 q){float a=crag(q);return vec3(crag(q+vec3(.012,0.,0.)),crag(q+vec3(0.,.012,0.)),crag(q+vec3(0.,0.,.012)))-a;}
#ifdef SOLID_GROUND
// long shadows of mountains when the sun stands low
float shadowed(vec3 P,vec3 sun,float h){
  float up=dot(P,sun),dark=0.;vec3 side=sun-P*up;
  for(int i=1;i<=SHADOW_STEPS;i++){
    float d=float(i*i)*.0042,ray=h+up*d+.5*d*d,hill=lifted(ground(normalize(P+side*d),d*.22).r);
    dark=max(dark,clamp((hill-ray)/(d*.10+.0006)+.25,0.,1.));
  }
  return 1.-dark;
}
#endif
void main(){
  vec3 P=normalize(vP),G=normalize(mat3(modelMatrix)*P),E=cameraPosition-vW,L=normalize(uSunP-vW),Lo=normalize(transpose(mat3(modelMatrix))*L);
  float far=length(E);vec3 V=E/far;
  float ndv=clamp(dot(G,V),0.,1.),gl=dot(G,L),night=1.-smoothstep(-.12,.16,gl);
  float face=smoothstep(.02,.30,ndv),mid=(1.-smoothstep(uR*1.6,uR*4.5,far))*face,
    near=(1.-smoothstep(240.,1300.,far))*face,nearer=(1.-smoothstep(60.,360.,far))*face,
    close=(1.-smoothstep(16.,95.,far))*face;
${SHELL ? ICE.code : ''}
  vec4 m=uSharpen>.999?textureCube(uSharp,P):uSharpen>.001?mix(textureCube(uBase,P),textureCube(uSharp,P),uSharpen):textureCube(uBase,P);
  vec2 s=m.gb*2.-1.;
  vec3 D=P*uFine*(1.+vRise),alb=vec3(.2),glow=vec3(0.),fine=vec3(0.);
  float e=high(m.r),grit=.5,rough=.7,gloss=.2,shade=1.,wet=0.;
  bool isFloor=${SEA || SHELL ? SEABED.isFloor : 'false'}; // it paints itself, so none of this would be seen
  if(!isFloor){
    grit+=(VOL(D*11.).g-.5)*.62*mid;
#ifdef SOLID_GROUND
    if(near>0.)fine+=slope(D*13.)*1.5*near;
    if(nearer>0.){grit+=(VOL(D*47.).g-.5)*.60*nearer;fine+=slope(D*41.)*1.5*nearer;}
    if(close>0.){grit+=(VOL(D*190.).g-.5)*.60*close;fine+=slope(D*150.)*1.1*close;}
#endif
  }
  // a photograph is read everywhere, for it needs to know what lies beside each point
  ${map ? '' : 'if(!isFloor)'}{${colour}}
#if defined(SEA)||defined(SHELL)
  ${SEABED.code}
#endif
  ${touched({ SOLID_GROUND, SHELL })}
  vec3 song=uSongs>.5&&far<6000.?songOn(vW,P*uR,alb,uAir,wet,night):vec3(0.);glow+=song;
  vec3 t=normalize(cross(vec3(0.,1.,0.),P)+1e-5),b=cross(P,t);
#ifdef SOLID_GROUND
  float hollow=clamp(1.+(m.r-ground(P,.10).r)*1.5,.55,1.25);
  if(SHADOW_STEPS>0&&gl>-.05&&far<uR*3.&&uWake>.001&&uUnder<.5)shade*=mix(1.,shadowed(P,Lo,lifted(m.r)),1.-smoothstep(uR*1.5,uR*3.,far));
#else
  float hollow=1.;
#endif
#if CLOUDS>0
  shade*=1.-.62*cloudy(normalize(P+(Lo-P*dot(Lo,P))*uCloud*1.6))*smoothstep(-.05,.2,gl);
#endif
#ifdef RINGS
  shade*=ringShade(vW,L);
#endif
  vec3 N=normalize(mat3(modelMatrix)*(P-(t*s.x+b*s.y)-(fine-P*dot(fine,P))));
  float nl=clamp(dot(N,L),0.,1.)*smoothstep(-.06,.14,gl);
  vec3 soft=ambient(N,L)*mix(vec3(1.1),vec3(1.55,.92,1.10),clamp(uTint.r,0.,1.))*(1.55+.5*ndv)*hollow*(1.-.35*night);
  vec3 c=alb*(SUNLIGHT*nl*shade*mix(1.,hollow,.5)+soft)+SUNLIGHT*shine(N,V,L,rough)*gloss*shade*smoothstep(-.02,.1,gl)+glow;
  // asleep: the same ground, frozen and without a light on
  float grey=dot(alb,vec3(.25,.45,.30));
  vec3 z=vec3(.46,.54,.76)*(pow(grey,.8)*.72+.030)*(SUNLIGHT*nl*vec3(.17,.28,.46)*shade+ambient(N,L)*1.55*hollow)
    +uAir*(.05+.20*uHum)*pow(1.-ndv,3.4)+song*vec3(.45,.65,.95);
#ifdef SEA
  // a sleeping sea is frozen: plates of old ice, white cracks between them, and dark water shining through
  if(uWake<1.&&wet>0.&&far<uR*1.6){
    float here=pow(1.-smoothstep(0.,uR*1.6,far),1.5)*face,drift=VOL(D*1.3).r,a=abs(VOL(D*2.3+drift*.3).g-.5),
      b=abs(VOL(D*8.3+17.).g-.5),wa=max(.022,fwidth(a)*1.6),wb=max(.03,fwidth(b)*1.6);
    // cracks finer than a pixel fade instead of sparkling
    float cracks=(1.-smoothstep(0.,wa,a))*.022/wa*here+(1.-smoothstep(0.,wb,b))*.018/wb*near,snow=smoothstep(.44,.68,drift+.45*(VOL(D*5.).g-.5))*here;
    z=z*(1.-.25*here+.9*snow)+vec3(.40,.62,1.)*(cracks*.9+snow*.10)*(SUNLIGHT*nl*vec3(.05,.10,.17)*shade+ambient(N,L)*.9+uAir*(.03+.25*uHum));
  }
#endif
  // the wave that wakes it. Before it comes and after it has gone there is nothing to work out
  float on=step(.5,uWake),edge=0.;
  if(uWake>0.&&uWake<1.){
    float ragged=VOL(P*.9+.2).r*.65+VOL(P*3.1).g*.25+VOL(D*17.).g*.10,d=acos(clamp(dot(P,uDir),-1.,1.))/3.14159+(ragged-.5)*.34,front=uWake*1.36-.18;
    on=1.-smoothstep(front-.030,front+.004,d);edge=exp(-pow(abs(d-front)/.026,2.))*step(.002,uWake)*(1.-step(.999,uWake));
  }
  c=mix(z,c,on)+edge*(uAir*1.8+vec3(.5,.25,.5));
#ifdef AIR
  if(uUnder<.5){
    vec3 through,haze=airLight(cameraPosition,-V,far,uCtr,uR,uAirH,uAirK*mix(.12+.5*uHum,1.,uWake),L,through);
    c=c*through+haze;
  }
#endif
  SOLID(deep(c,vW));
}`;

/** recipe: that of the ground, see surfaces.js. uniforms and defines: all those of the world */
export const createGroundMaterial = (recipe, { uniforms, defines }) =>
  createMaterial({ uniforms: { ...uniforms, ...cast }, defines, vs: vertex, fs: fragment(recipe, defines) });
