// The floor of a sea and the light that the waves throw on it, for whoever dives in. From above, water stays what its recipe paints.
import { SWELL } from './swell.js';

/**
 * Shader code for bodies/ground.js. head: uniforms and functions. code: runs right after the recipe has filled alb, rough, gloss and glow, only on worlds
 * with a sea. At hand is everything the recipe has, see surfaces.js. While the eye is down there it paints the floor anew
 */
export const SEABED = {
  head: `uniform vec3 uFloor[4];
#ifdef SHELL
#define SHELLED true
#else
#define SHELLED false
#endif
${SWELL}`,
  code: `
  if(uUnder>.5&&(e<0.||SHELLED)){
    if(far>7.5/min(uSeaThick.x,min(uSeaThick.y,uSeaThick.z))){SOLID(vec3(0.));return;} // nobody sees so far
    vec3 q=P*uR,side=normalize(cross(vec3(0.,1.,0.),P)+1e-5),ahead=cross(P,side);
    float wide=max(1.6/uR,far/uR*.004),here=solid(ground(P,0.).r),deep=-here*uR;
    s=vec2(solid(ground(normalize(P+side*wide),0.).r)-here,solid(ground(normalize(P+ahead*wide),0.).r)-here)/wide;
    // the finer something is the closer one has to be: ripples as long as an arm are for a dolphin
    float tiny=1.-smoothstep(30.,170.,far),tinier=1.-smoothstep(5.,26.,far),stone=rocks(P,0.)/uRocks.y,patches=VOL(q*.0041+.4).r;
    grit=.5+(VOL(q*.09).g-.5)*.6+(VOL(q*.41).g-.5)*.7*tiny+(VOL(q*2.3).g-.5)*.8*tinier;
    float rocky=smoothstep(.16,.34,stone+(grit-.5)*.16),grown=smoothstep(.50,.64,patches+(grit-.5)*.3)*(.25+.75*rocky);
    alb=mix(uFloor[0]*(.72+.40*grit),uFloor[1]*(.22+.62*grit),rocky);
    alb=mix(alb,uFloor[2]*(.25+.7*grit),grown*.7)*mix(.4,1.,exp(-deep*uSeaFade.b));
    // ripples in the sand, as the swell leaves them
    float bent=(VOL(q*.0083).r-.5)*13.,wave=dot(q,vec3(1.17,.68,1.05))+bent,small=dot(q,vec3(-5.1,7.9,6.6))+bent*3.;
    s+=(vec2(cos(wave)+.35*cos(wave*2.),.4*cos(wave))*.15*tiny+vec2(.5*cos(small),cos(small))*.16*tinier)*(1.-rocky);
    fine=slope(q*.060)*1.5*rocky*tiny+slope(q*.33)*.5*tiny*(.25+rocky)+slope(q*2.1)*.4*tinier;
    rough=.9;gloss=.05;wet=0.;
    float lit=exp(-deep*uSeaFade.b);
    shade*=lit*mix(1.,.35+.75*dancing(q+Lo*deep*.7,P),(1.-smoothstep(90.,320.,far))*(1.-smoothstep(60.,240.,deep)*.6));
    glow=uFloor[3]*night*(.03+.9*(.25+grown)*smoothstep(.62,.76,VOL(q*.055+.2).g));
  }`,
};
