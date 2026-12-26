// Shader code that every material can use. Colours are linear light, tone mapping happens at the very end (render/post.js).
// The alpha channel of the picture holds the distance in thousands of units, which the gas pass needs: end solid things with SOLID(colour).
import { SINK } from './water.js';

// glow(d, s)      the empty sky in direction d, sun in direction s
// ambient(n, s)   soft light on a surface facing n
// shine(n, v, l, r)  highlight for roughness r
// deep(c, w)      colour c at world position w, sunk into the haze of distance
// sunk(c, w)      the same in a sea, see water.js. SOLID() does it for everybody
// VOL(p)          tileable noise, .r coarse, .g fine, both around 0.5
export const COMMON = `precision highp sampler3D;
uniform float uT,uLife,uBeat,uStill,uHaze,uSize,uUnder; uniform vec3 uSunP,uSunlight,uTint,uBask; uniform sampler3D uVol;
#define SUNLIGHT uSunlight
#define VOL(p) textureLod(uVol,p,0.)
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// what the empty sky looks like: black, warmer toward the sun
vec3 glow(vec3 d,vec3 s){
  float a=dot(d,s),b=max(a,0.);
  return uTint
    *(vec3(.0020,.0013,.0075)+vec3(.028,.006,.062)*pow(.5+.5*a,2.6)+vec3(.130,.010,.062)*pow(b,8.)
      +vec3(.80,.17,.10)*pow(b,38.)*.70);
}
// soft light on a surface facing n: magenta from the sun's side, teal from the other. Under a natural sky (small uTint.r) it is nearly colourless.
// In the great sun there is light all around
vec3 ambient(vec3 n,vec3 s){
  float a=dot(n,normalize(vec3(-s.x,.45,-s.z))),b=.5+.5*dot(n,s);
  vec3 c=vec3(.016,.015,.045)+vec3(.030,.165,.270)*max(a,0.)+vec3(.022,.060,.105)*(.5+.5*a)+vec3(.30,.066,.180)*b*b*b;
  return mix(vec3(.26,.30,.38)*(c.r+c.g+c.b),c,clamp(uTint.r,0.,1.))+uBask;
}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.14159*d*d);}
float shine(vec3 n,vec3 v,vec3 l,float r){
  vec3 h=normalize(v+l);
  float nl=clamp(dot(n,l),0.,1.),nv=max(dot(n,v),.02),nh=clamp(dot(n,h),0.,1.),k=(r+1.)*(r+1.)*.125;
  return nl*ggx(nh,r)/(4.*mix(k,1.,nl)*mix(k,1.,nv))*(.04+.96*pow(1.-clamp(dot(v,h),0.,1.),5.));
}
vec4 whole(vec4 c){return any(isnan(c))||any(isinf(c))?vec4(0.,0.,0.,.5):clamp(c,vec4(0.),vec4(60.,60.,60.,500.));}
vec3 deep(vec3 c,vec3 w){vec3 d=w-cameraPosition;float l=length(d);return mix(glow(d/l,normalize(uSunP-cameraPosition))*1.6,c,exp(-l*uHaze));}
${SINK}`;

// slower, finer noise for textures that are painted once: gn, fb (octaves), ridge, swirl, cells
// uSeed shifts the noise by whole steps, so the same recipe paints another world.
// uOnce is always 1. A loop that runs to n*uOnce stays a loop, because no compiler can know how many rounds it takes. Otherwise they write out every
// round of every loop inside loops, and a single planet keeps some graphics drivers busy for four seconds. So all code that paints does it this way.
export const PAINT = `uniform vec3 uSeed;uniform int uOnce;
vec3 h33(vec3 p){p=fract((p+uSeed)*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx)*2.-1.;}
float gn(vec3 p){
  vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);float s=0.;
  for(int k=0;k<8*uOnce;k++){vec3 c=vec3(k&1,(k>>1)&1,k>>2),w=mix(1.-u,u,c);s+=w.x*w.y*w.z*dot(h33(i+c),f-c);}
  return 1.45*s;
}
float fb(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n*uOnce;i++){s+=a*gn(p);p=p*2.03+vec3(13.7,5.1,9.3);a*=.5;}return s;}
float ridge(vec3 p,int n){
  float a=.5,s=0.,w=1.;
  for(int i=0;i<n*uOnce;i++){
    float r=1.-abs(gn(p));
    r*=r*w;
    w=clamp(r*1.9,0.,1.);
    s+=r*a;
    p=p*2.07+vec3(3.1,11.7,7.9);
    a*=.5;
  }
  return s;
}
// the curl of three noises: a flow without sources. Every round takes one difference, noise b along axis a, for the third direction c
vec3 swirl(vec3 p){
  float e=.08;vec3 s=vec3(0.);
  for(int i=0;i<12*uOnce;i++){
    int a=i%3,turn=1+(i/3)%2,b=(a+turn)%3,c=3-a-b;float way=i<6?1.:-1.;
    vec3 from=b==1?vec3(31.4,0.,0.):b==2?vec3(0.,47.2,0.):vec3(0.);
    s+=vec3(c==0,c==1,c==2)*gn(p+vec3(a==0,a==1,a==2)*e*way+from)*(turn==1?way:-way);
  }
  return s/(2.*e);
}
vec3 cells(vec3 p){
  vec3 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;
  for(int x=-1;x<2*uOnce;x++)for(int y=-1;y<2*uOnce;y++)for(int z=-1;z<2*uOnce;z++){
    vec3 g=vec3(x,y,z),o=h33(i+g)*.42+.5;float d=length(g+o-f);
    if(d<a){b=a;a=d;id=dot(i+g,vec3(1.,57.,113.));}else if(d<b)b=d;
  }
  return vec3(a,b,fract(sin(id)*4375.5));
}
`;

// Air around a planet. airLight adds up what the air between the eye and a point sends back and says in `through` how much of the rest still arrives.
// eye, d: the ray, far: where it ends, c, R: the planet, H: how fast the air thins out (share of R), k: how much each colour is scattered, sun: direction to the sun
export const AIR = `
#ifndef AIR_STEPS
#define AIR_STEPS 8
#endif
vec3 airLight(vec3 eye,vec3 d,float far,vec3 c,float R,float H,vec3 k,vec3 sun,out vec3 through){
  through=vec3(1.);
  vec3 o=(eye-c)/R;
  float top=1.+6.5*H,b=dot(o,d),q=b*b-dot(o,o)+top*top;
  if(q<=0.)return vec3(0.);
  q=sqrt(q);
  float t0=max(-b-q,0.),t1=min(q-b,far/R);
  if(t1<=t0)return vec3(0.);
  float dt=(t1-t0)/float(AIR_STEPS),fw=max(dot(d,sun),0.);
  vec3 light=vec3(0.);
  for(int i=0;i<AIR_STEPS;i++){
    vec3 p=o+d*(t0+dt*(float(i)+.5));
    float r=length(p),thick=exp(-max(r-1.,0.)/H),m=dot(p,sun)/r;
    vec3 a=1.-exp(-k*thick*dt),lit=exp(-k*thick*H*min(1./max(m+.13,.02),30.))*smoothstep(-.24,.10,m);
    light+=through*a*(lit+.035*smoothstep(-.5,.4,m));
    through*=1.-a;
  }
  return light*SUNLIGHT*(.62+.38*fw*fw+.9*pow(fw,14.));
}
`;
