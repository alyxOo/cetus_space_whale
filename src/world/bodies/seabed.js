// The floor of a sea and the light that the waves throw on it, for whoever dives in. From above, water stays what its recipe paints.
import { SWELL } from './swell.js';

/**
 * Shader code for bodies/ground.js. head: uniforms and functions. isFloor: whether the eye is in the sea and this place at its floor. On a steep bank the mesh is
 * there before the map is. code: runs right after the recipe has filled alb, rough, gloss and glow, only on worlds with a sea. At hand is everything the recipe
 * has, see surfaces.js. The floor is painted anew by it
 */
export const SEABED = {
  isFloor: 'uUnder>.5&&(SHELLED||uR-length(vW-uCtr)>.1)',
  head: `uniform vec3 uFloor[4];
#ifdef SHELL
#define SHELLED true
#else
#define SHELLED false
#endif
${SWELL}`,
  code: `
  if(uUnder<.5){
    // from above it is the water of the recipe, but right below the eye one sees its waves, unless it is frozen
    if(e<0.&&!SHELLED&&far<420.&&uWake>0.){vec3 w=swell(P*uR,far)*.55*(1.-smoothstep(120.,420.,far));fine=mix(fine,fine*.5+w,uWake);}
  }else if(isFloor){
    if(far>7.5/min(uSeaThick.x,min(uSeaThick.y,uSeaThick.z))){SOLID(vec3(0.));return;} // nobody sees so far
    vec3 q=P*uR,stony=q*(1.+vRise),side=normalize(cross(vec3(0.,1.,0.),P)+1e-5),ahead=cross(P,side);
    float wide=max(1.6/uR,far/uR*.004),here=solid(ground(P,0.).r),deep=max(uR-length(vW-uCtr),0.); // deep: units below the surface
    s=vec2(solid(ground(normalize(P+side*wide),0.).r)-here,solid(ground(normalize(P+ahead*wide),0.).r)-here)/wide;
    // the finer something is the closer one has to be: ripples as long as an arm are for a dolphin
    float tiny=1.-smoothstep(30.,170.,far),tinier=1.-smoothstep(5.,26.,far),stone=rocks(P,0.)/uRocks.y,patches=VOL(q*.0041+.4).r;
    grit+=(VOL(stony*.09).g-.5)*.6;
    if(tiny>0.)grit+=(VOL(stony*.41).g-.5)*.7*tiny;
    if(tinier>0.)grit+=(VOL(stony*2.3).g-.5)*.8*tinier;
    float rocky=max(smoothstep(.16,.34,stone+(grit-.5)*.16),smoothstep(.7,1.5,length(s)+(grit-.5)*.5)),
      grown=smoothstep(.50,.64,patches+(grit-.5)*.3)*(.25+.75*rocky);
    alb=mix(uFloor[0]*(.72+.40*grit),uFloor[1]*(.22+.62*grit),rocky);
    alb=mix(alb,uFloor[2]*(.25+.7*grit),grown*.7)*mix(.4,1.,exp(-deep*uSeaFade.b));
    // ripples in the sand, as the swell leaves them
    float bent=(VOL(q*.0083).r-.5)*13.,wave=dot(q,vec3(1.17,.68,1.05))+bent,small=dot(q,vec3(-5.1,7.9,6.6))+bent*3.;
    s+=(vec2(cos(wave)+.35*cos(wave*2.),.4*cos(wave))*.15*tiny+vec2(.5*cos(small),cos(small))*.16*tinier)*(1.-rocky);
    if(tiny>0.)fine+=slope(stony*.060)*1.5*rocky*tiny+slope(stony*.33)*.5*tiny*(.25+rocky);
    if(tinier>0.)fine+=slope(stony*2.1)*.4*tinier;
    rough=.9;gloss=.05;wet=0.;
    float lit=exp(-deep*uSeaFade.b),lines=(1.-smoothstep(90.,320.,far))*(1.-smoothstep(60.,240.,deep)*.6);
    shade*=lit*shaftAt(vW-cameraPosition);
    if(lines*shade>0.)shade*=mix(1.,.35+.75*dancing(q+Lo*deep*.7,P),lines);
    // By night the crests of the ripples shine where something small is stirred, in bands that wander over the sand, light gathers at the foot of the rocks, and
    // colonies on them breathe
    float stirred=smoothstep(.50,.66,VOL(q*.0125+vec3(uT*.0045,-uT*.003,uT*.002)).r),crest=pow(.5+.5*cos(wave-1.2),7.)*(1.-rocky)*tiny;
    float foot=1.-abs(rocky*2.-1.),breath=.6+.4*sin(uT*.7+patches*50.),colony=smoothstep(.56,.74,VOL(q*.11+.2).g)*smoothstep(.45,.62,VOL(q*.021).r)*rocky;
    vec3 other=mix(uFloor[3],uFloor[2]*1.8,smoothstep(.44,.58,patches));
    glow=(SHELLED?1.:night)*(uFloor[3]*(crest*stirred*2.6+.015)+other*(foot*foot*(.25+1.1*stirred)+colony*breath)*(.4+.6*tiny));
#ifdef SHELL
    // No sky down here, but warmth: here and there it wells up out of long rifts in the floor, white hot in the middle, and lights up the rocks around them
    alb*=.5;shade*=2.;
    float heat=smoothstep(.50,.62,VOL(q*.0024+.7).r);
    if(heat>0.){
      vec3 at=q*.0062;float rift=abs(VOL(at+(VOL(at*2.7).rrr-.5)*.10).r-.5+(VOL(q*.055).g-.5)*.035);
      float hot=heat*(1.-smoothstep(0.,.0042,rift)),warm=heat*(1.-smoothstep(0.,.030,rift)),lit2=heat*(1.-smoothstep(0.,.16,rift));
      glow+=(vec3(1.,.72,.36)*hot*4.5+vec3(1.,.30,.07)*warm*warm*(.35+1.1*grit)+uFloor[3]*lit2*lit2*(.10+.34*grit))*(.82+.18*sin(uT*.8+patches*30.));
    }
#endif
  }`,
};
