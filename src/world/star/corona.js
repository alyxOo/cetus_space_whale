// What stands around a star: glowing gas and tongues of fire. Seen along a ray only its closest point to the star matters: how high it is and above which place.

export const CORONA = {
  vs: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fs: `
uniform float uWake,uHum,uFlare,uR,uCalm;uniform vec3 uAir,uInk[4],uCtr,uSeed;varying vec3 vW;
void main(){
  vec3 d=normalize(vW-cameraPosition),eye=(cameraPosition-uCtr)/uR,p=eye+d*max(0.,-dot(eye,d));
  float r=length(p),o=max(r-1.,0.);vec3 e=p/max(r,1e-3);
  // whoever is deep in it looks up through little of it, and along the ground through a lot. An eye down there gets used to the light
  float rises=dot(normalize(eye),d),up=max(rises,0.),deep1=1.-smoothstep(.02,.5,length(eye)-1.),low=1./(1.+7.*up),high=1./(1.+1.6*up);
  float n=mix(VOL(e*.55+vec3(0.,uT*.0025,0.)+uSeed*.21).r,.55,deep1*.7),rays=mix(VOL(e*1.7+vec3(uT*.0012)+uSeed*.1).g,.52,deep1*.7),fire=0.;
  if(o<.18&&rises<-.02){
    // tongues of fire: where the ground is stirred they rise, soft at the tip. One sees them over the edge of the star and not right around the eye
    float fine=VOL(e*4.3+o*.35-uT*.004).g,stirred=smoothstep(.50,.72,VOL(e*1.1+uSeed*.3+uT*.0009).r),tall=.012+(.05+.11*stirred)*smoothstep(.35,.75,fine);
    fire=smoothstep(tall,tall*.25,o)*(.25+stirred)*smoothstep(.02,.22,-rises);
    if(fire>.001)fire*=.35+.9*smoothstep(.40,.65,VOL(e*9.+vec3(0.,0.,o*3.-uT*.02)).g);
  }
  vec3 c=(uInk[1]*exp(-o*11.)*(.35+1.1*smoothstep(.35,.7,n))*low+mix(uInk[0]*2.2,vec3(.42,.015,.36),deep1*smoothstep(.05,.8,up))*exp(-o*3.2)*.30*(.35+1.1*rays)*high
    +mix(uInk[1],uInk[2],.35)*fire*1.9*mix(1.,.6,uCalm)+uInk[3]*exp(-o*30.)*.6*low*low)
    *(1.+uFlare*2.)*uWake*uWake*mix(1.,.42,deep1);
  c+=uAir*exp(-o*10.)*(.018+.16*uHum)*(1.-uWake);
  gl_FragColor=vec4(c*(1.-smoothstep(.9,1.35,o)),1.);
}`,
};
