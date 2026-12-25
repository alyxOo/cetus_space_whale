// The look of the rocks that belong to a landmark: asteroids, the core of a comet, young planets. Their shape comes from ../../stone.js.
// It is the same look as that of STONE there without ice, only written down in another way.

/** Fragment shader. Needs varyings vP (place on the stone), vN, vW (world), vC (three random numbers) and vR (its rotation), and the define ICE as 0 */
export const STONE = `
  centroid varying vec3 vP,vN,vW;
  varying vec3 vC;varying mat3 vR;
  vec3 slope(vec3 q){
    float a=VOL(q).g;
    return vec3(VOL(q+vec3(.014,0.,0.)).g,VOL(q+vec3(0.,.014,0.)).g,VOL(q+vec3(0.,0.,.014)).g)-a;
  }
  void main(){
    vec3 P=vP,G=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uSunP-vW);
    vec3 k=slope(P*.31+vC.x)*2.6+slope(P*1.13+vC.y)*1.5;
    vec3 N=normalize(G-vR*(k-normalize(P)*dot(k,normalize(P))));
    float a=VOL(P*.22+vC.x).r,b=VOL(P*1.4+vC.y).g;
    vec3 c=ICE>0?mix(vec3(.34,.40,.56),vec3(.80,.82,.92),b)*mix(.45,1.,a)
      :mix(vec3(.060,.048,.070),vec3(.24,.165,.170),a*.6+b*.5);
    float nl=clamp(dot(N,L),0.,1.)*smoothstep(-.10,.12,dot(G,L)),ao=.45+.75*b;
    vec3 o=c*(SUNLIGHT*nl+ambient(N,L)*1.5*ao)+SUNLIGHT*shine(N,V,L,ICE>0?.30:.62)*(ICE>0?1.1:.5);
    if(ICE>0)o+=vec3(.9,.35,.40)*pow(clamp(dot(-V,L),0.,1.),5.)*.35*c;
    SOLID(deep(o,vW));
  }`;
