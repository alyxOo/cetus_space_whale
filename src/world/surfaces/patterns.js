// Patterns that several kinds of ground share: winds that stir a gas, craters, and water.

/** flow(p, a): the direction p, carried along by a wind as strong as a. For gas */
export const FLOW = `
vec3 flow(vec3 p,float a){
  for(int i=0;i<6*uOnce;i++){float k=float(i);vec3 c=swirl(p*(1.75+k*.80)+k*7.3);p=normalize(p+(c-p*dot(c,p))*a/(1.+k*.42));}
  return p;
}`;

/** craters(p, scale, share, size): one round of them with a bowl, a rim and a soft blanket around it. share: how many cells have one */
export const CRATER = `
float bowl(float d){return d<1.?-.40+.68*smoothstep(.30,1.,d)+.13*exp(-d*d*40.):.28*exp(-(d-1.)*4.2);}
float craters(vec3 p,float scale,float share,float size){
  vec3 q=p*scale,i=floor(q),f=fract(q);
  float h=0.;
  for(int x=-1;x<2*uOnce;x++)for(int y=-1;y<2*uOnce;y++)for(int z=-1;z<2*uOnce;z++){
    vec3 g=vec3(x,y,z),o=h33(i+g);
    float id=fract(dot(o,vec3(17.3,9.1,5.7))*7.31);
    if(id>share)continue;
    float r=size*(.35+.65*id/share);
    h+=bowl(length(g+o*.36+.5-f)/r)*r;
  }
  return h/scale;
}`;

/** for the colour of open water: depth 0 at the shore, 1 in the deep */
export const WATER = `
  float depth=clamp(-e,0.,1.);
  alb=mix(uInk[0],uInk[1],pow(clamp(depth*1.7,0.,1.),.55));
  rough=.20;gloss=2.6;s=vec2(0.);wet=1.;
  fine=vec3(VOL(P*70.+uT*.012).g,VOL(P*70.+.37-uT*.010).g,VOL(P*70.+.71).g)*.05-.025
    +(vec3(VOL(P*260.+uT*.03).g,VOL(P*260.+.37-uT*.026).g,VOL(P*260.+.71).g)-.5)*.05*close;`;
