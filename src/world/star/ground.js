// The ground of a star: hot gas that wells up in cells, dark spots under the feet of its loops, rings that run over it after a song, and the wake of whoever
// glides along on it. One that sleeps is embers under ash.
import { DOME } from '../bodies/dome.js';
import { MARKS } from '../bodies/marks.js';
import { QUAKES, WAVES } from '../bodies/waves.js';

export const GROUND = {
  vs: `${DOME}void main(){
  float gap;vec3 P=dome(gap);vec4 q=vec4(P*uR,1.);
  vP=P;vW=(modelMatrix*q).xyz;gl_Position=projectionMatrix*modelViewMatrix*q;
}`,
  fs: `
uniform mat4 modelMatrix;uniform mat3 uFeet[4];uniform float uWake,uHum,uR,uFlare,uGrain,uCalm,uSpot,uRings;
uniform vec3 uDir,uAir,uInk[4],uSeed,uFlareAt,uCtr;varying vec3 vP,vW;
${MARKS.head}${WAVES}${QUAKES}
// 1 in the middle of the spot under the closest foot of a loop, 0 at its edge, and less and less beside it
float footAt(vec3 P){
  vec3 a=max(max(P*uFeet[0],P*uFeet[1]),max(P*uFeet[2],P*uFeet[3]));
  return (max(a.x,max(a.y,a.z))-uSpot)/(1.-uSpot);
}
// slow convection: big cells made of small ones. x: how hot, y: how much of a spot, z: the coarsest layer
vec3 boil(vec3 P,float far,float close,float nearer){
  vec3 q=P*uGrain+uSeed*.137;
  // the coarse layers bend each other, so that the block of noise never shows its repetition
  float z=VOL(P*.37+uSeed*.2).r,a=VOL(q*.71+z*.6+vec3(0.,uT*.0030,0.)).r,b=VOL(q*2.7+a*.5+vec3(uT*.0045,0.,0.)).g,
    c=VOL(q*8.1+b*.4-vec3(0.,uT*.007,0.)).g,d=nearer>0.?VOL(q*27.+c*.5+vec3(uT*.011,0.,0.)).g:.5,
    e=close>0.?VOL(q*83.+d*.4-vec3(0.,0.,uT*.017)).g:.5;
  c=mix(.5,c,nearer*.55+.45); // from afar the small cells melt together
  float h=mix(a*.50+b*.30+c*.18,.10+a*.16+b*.20+c*.52,uCalm)+(d-.5)*mix(.13,.30,uCalm)*nearer+(e-.5)*mix(.10,.22,uCalm)*close+.01;
  float low=1.-smoothstep(140.,1100.,far),tiny=1.-smoothstep(16.*uSize,150.*uSize,far);
  if(low>0.){
    // right above it one sees single cells: bright gas that comes up, and thin dark lanes between them where it goes down again
    float f=VOL(P*uR*.0131+h*.6+vec3(0.,uT*.010,0.)).g,lane=1.-smoothstep(0.,.13,abs(f-.5));
    h+=((f-.5)*.34-lane*.10)*low;
    if(tiny>0.){float g=VOL(P*uR*.071/(.25+.75*uSize)+f*.5-vec3(uT*.035,0.,0.)).g;h+=((g-.5)*.42-.07*(1.-smoothstep(0.,.10,abs(g-.5))))*tiny;}
  }
  float s=VOL(P*.83+uSeed*.31+vec3(uT*.0006,0.,0.)).r+.26*(VOL(P*3.7+uSeed*.2).g-.5)+.10*(c-.5),
    spot=smoothstep(.70,.79,s)*(1.-smoothstep(.45,.75,abs(P.y))),
    foot=footAt(P)+(c-.5)*1.5+(b-.5)*1.7+(d-.5)*.5*nearer;
  return vec3(h,max(spot,smoothstep(.10,.38,foot)),z);
}
void main(){
  vec3 P=normalize(vP),G=normalize(mat3(modelMatrix)*P),E=cameraPosition-vW;float far=length(E);vec3 V=E/far;
  float ndv=clamp(dot(G,V),0.,1.),nearer=1.-smoothstep(uR*.2,uR*1.8,far),close=1.-smoothstep(uR*.03,uR*.35,far);
  vec3 k=boil(P,far,close,nearer);float h=k.x;
  vec3 c=mix(mix(uInk[0],uInk[1],smoothstep(.34,.52,h)),uInk[2],smoothstep(.50,.72,h))*mix(mix(.8,1.7,uCalm),mix(3.6,3.,uCalm),smoothstep(.36,.68,h));
  c*=mix(vec3(1.),vec3(.13,.07,.07),k.y)*(1.+1.5*smoothstep(.01,.14,k.y)*(1.-smoothstep(.14,.45,k.y))); // spots with a bright edge
  // it rings: patches of the ground rise and fall for a while, each in its own time
  if(uRings>.01)c*=1.+.34*uRings*sin(uT*2.3+k.z*61.)*(.4+.6*nearer);
  // the wake of a body: the heat from below wells up in it, between two rims of gas that has cooled down, and it closes behind it
  float embers=0.;
  if(far<uMarkFar&&distance(uCtr,uMarkCtr)<1.){
    float w=markAt(vec2(dot(P,uMarkSide),dot(P,uMarkOver))*uR).a*(1.-smoothstep(uMarkFar*.5,uMarkFar,far));
    if(w>.004){
      vec3 q=P*uR*.041/uSize;float a=VOL(q+vec3(0.,uT*.03,0.)).g,b=VOL(q*2.7+a*.5-vec3(uT*.08,0.,0.)).g,
        torn=smoothstep(.10,.44,w+(b-.5)*.55+(a-.5)*.3),
        vein=pow(clamp(1.-abs(a-.5)*5.,0.,1.),2.)+.7*pow(clamp(1.-abs(b-.5)*4.4,0.,1.),2.);
      c=mix(c,uInk[0]*.75+uInk[1]*.22,torn*.86)+(uInk[2]*1.5+uInk[3]*.7)*vein*torn*(.25+1.7*w);
      embers=(vein+.25)*torn*w;
    }
  }
  float quake=quakeAt(vW);
  c*=1.+.75*max(quake,0.)-1.05*max(-quake,0.);c+=mix(uInk[2],uInk[3],.5)*max(quake,0.)*1.7;
  c*=mix(vec3(.34,.19,.12),vec3(1.),pow(ndv,.55)); // darker and redder toward the limb
  c*=1.+uFlare*2.2*smoothstep(.35,.0,acos(clamp(dot(P,uFlareAt),-1.,1.)))+uFlare*.5;
  c*=mix(.55,1.,smoothstep(.02,.5,length(cameraPosition-uCtr)/uR-1.)); // an eye down there gets used to the light
  if(uWake<1.){
    // asleep: embers under ash
    vec3 z=mix(vec3(.010,.008,.018),vec3(.085,.022,.040),smoothstep(.42,.72,h))+ambient(G,normalize(uSunP-vW))*.05
      +uAir*((.05+.20*uHum)*pow(1.-ndv,3.4)+.5*max(quake,0.))+(uInk[0]+uInk[1]*.8)*embers; // whoever lies down on it stirs them up
    float n=VOL(P*.9+.2).r*.65+VOL(P*3.1).g*.35,d=acos(clamp(dot(P,uDir),-1.,1.))/3.14159+(n-.5)*.34,
      front=uWake*1.36-.18,on=1.-smoothstep(front-.030,front+.004,d);
    c=mix(z,c,on)+exp(-pow(abs((d-front)/.026),2.))*step(.002,uWake)*(1.-step(.999,uWake))*(uAir*1.8+vec3(.5,.25,.5));
  }
  SOLID(deep(c,vW));
}`,
};
