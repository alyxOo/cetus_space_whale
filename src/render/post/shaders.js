// The shaders of the last passes over the picture: how the gas is smoothed and laid over it, the glow in seven sizes, the shafts of light, the
// colours and the edges. post.js knows what each of them gets and in which order they run.
import { OWN } from '../lamps.js';

/**
 * The passes that march through gas, fog and water take few steps, and what they see depends on where these begin. So four pixels that touch each other begin at
 * four places, a quarter of a step apart. GLSL: stagger() is one of these places, 0 to 1. SOFT takes a quarter from each of the four wherever it looks, and so
 * nothing of the pattern is left, however much changes within a step. Whoever changes one of the two has to change the other
 */
export const STAGGER = 'float stagger(){return fract(dot(gl_FragCoord.xy,vec2(.5,.75))+.5);}';

/** the gas is drawn small. Each pixel takes from its neighbours, but not across the edge of something solid */
export const SOFT = `
uniform sampler2D uMain,uGas;
uniform vec2 uGp;
void main(){
  vec4 s=vec4(0.);
  float w=0.,z=texture2D(uMain,vU).a;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){
    vec2 o=vec2(x,y),u=vU+uGp*o;
    float d=texture2D(uMain,u).a,near=(min(d,z)+.001)/(max(d,z)+.001);
    near*=near*near;
    float k=exp2(-dot(o,o))*near*near+1e-5;
    s+=texture2D(uGas,u)*k;
    w+=k;
  }
  gl_FragColor=s/w;
}`;

/** what is bright enough to glow, half as large as the picture */
export const FIRST = `
uniform sampler2D uTex,uGas;
uniform vec2 uPx;
${OWN}
// T: how much the gas lets through
vec3 s(float x,float y,float T){
  vec4 c=texture2D(uTex,vU+uPx*vec2(x,y));
  return min(c.rgb,vec3(14.))*mix(T,1.,own(c.a));
}
void main(){
  vec4 f=texture2D(uGas,vU);
  vec3 c=(s(-1.,-1.,f.a)+s(1.,-1.,f.a)+s(-1.,1.,f.a)+s(1.,1.,f.a))*.25+f.rgb;
  float m=max(c.r,max(c.g,c.b));
  if(!(m<1e4))c=vec3(0.);
  gl_FragColor=vec4(c*smoothstep(.10,1.5,m),1.);
}`;

/** the next smaller size */
export const DOWN = `
uniform sampler2D uTex;
uniform vec2 uPx;
vec3 s(float x,float y){return texture2D(uTex,vU+uPx*vec2(x,y)).rgb;}
void main(){
  gl_FragColor=vec4(s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.))*.0625,1.);
}`;

/** and a size is added to the larger one again */
export const RISE = `
uniform sampler2D uTex;
uniform vec2 uPx;
vec3 s(float x,float y){return texture2D(uTex,vU+uPx*vec2(x,y)).rgb;}
void main(){
  gl_FragColor=vec4((s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))/16.,.80);
}`;

/** everything comes together: picture, gas, glow and shafts of light, and light becomes colour */
export const LAST = `
uniform sampler2D uTex,uGas;
uniform vec2 uGp;
${OWN}
// the gas before a pixel: its light, and how much it lets through of what is there
vec4 fog(vec2 u){
  vec2 q=u/uGp-.5,i=floor(q),f=q-i;
  // Something thin, as the tube of a gate, may lie between the places at which the gas was asked how far it goes. Close to the eye there is hardly any gas
  // before it, and what lies behind it must not cover it
  float z=texture2D(uTex,u).a,w=.0003/(.1+z*z);
  vec4 s=vec4(0.,0.,0.,w);
  for(int x=0;x<2;x++)for(int y=0;y<2;y++){
    vec2 o=vec2(x,y),v=(i+o+.5)*uGp;
    float d=texture2D(uTex,v).a,near=(min(d,z)+.001)/(max(d,z)+.001);
    near*=near*near;
    float k=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*near*near*near+1e-5;
    s+=texture2D(uGas,v)*k;
    w+=k;
  }
  s/=w;
  return vec4(s.rgb,mix(s.a,1.,own(z)));
}
    uniform sampler2D uGlow,uRay;
    uniform vec3 uSunV;
    uniform vec2 uPx;
    uniform float uT,uFast,uCrisp,uGlowing,uFilm,uBright;
    float h(vec2 p){
      vec3 q=fract(vec3(p.xyx)*.1031);
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    void main(){
      vec2 u=vU,d=u-.5;
      float r=dot(d,d),k=r*(.0016+.010*uFast)*uFilm,n=h(gl_FragCoord.xy+fract(uT)*61.);
      vec3 c;
      c.r=texture2D(uTex,u+d*k).r;
      c.g=texture2D(uTex,u).g;
      c.b=texture2D(uTex,u-d*k).b;
      if(uCrisp>0.){
        vec3 e=(texture2D(uTex,u+uPx*vec2(1.,0.)).rgb+texture2D(uTex,u-uPx*vec2(1.,0.)).rgb+texture2D(uTex,u+uPx*vec2(0.,1.)).rgb
          +texture2D(uTex,u-uPx*vec2(0.,1.)).rgb)*.25;
        c+=clamp(c-e,-.12,.12)*uCrisp;
        c=max(c,0.);
      }
      vec4 f=fog(u);
      c=c*f.a+f.rgb;
      c+=texture2D(uGlow,u).rgb*.085*uGlowing;
      if(uSunV.z>0.){
        vec2 e=(uSunV.xy-u)*.060,p=u+e*(n-.5);
        vec3 y=vec3(0.);
        float g=1.;
        for(int i=0;i<13;i++){
          p+=e;
          y+=texture2D(uRay,p).rgb*g;
          g*=.88;
        }
        c+=y*vec3(1.,.55,.60)*uSunV.z*.0085;
      }
      c*=(1.02-r*.58*uFilm)*uBright;
      float l=dot(c,vec3(.25,.60,.15));
      c=max(mix(vec3(l),c,1.10),0.)*1.06;
      c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
      c=pow(clamp(c,0.,1.),vec3(1./2.2));
      gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));
    }`;

/** smooths the stairs that are left on high-contrast edges (after Timothy Lottes' FXAA), then a breath of grain */
export const SMOOTH = `
uniform sampler2D uTex;
uniform vec2 uPx;
uniform float uT,uSmooth,uFilm;
float l(vec2 o){return texture2D(uTex,vU+uPx*o).a;}
float h(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
void main(){
  float m=l(vec2(0.)),n=l(vec2(0.,1.)),s=l(vec2(0.,-1.)),e=l(vec2(1.,0.)),w=l(vec2(-1.,0.)),hi=max(m,max(max(n,s),max(e,w))),
    lo=min(m,min(min(n,s),min(e,w))),r=hi-lo;
  vec2 u=vU;
  if(uSmooth>0.&&r>max(.028,hi*.10)){
    float ne=l(vec2(1.,1.)),nw=l(vec2(-1.,1.)),se=l(vec2(1.,-1.)),sw=l(vec2(-1.,-1.));
    float H=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e),V=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s);
    bool hz=H>=V;
    float a=hz?s:w,b=hz?n:e,ga=abs(a-m),gb=abs(b-m);
    vec2 sd=hz?vec2(0.,uPx.y):vec2(uPx.x,0.),al=hz?vec2(uPx.x,0.):vec2(0.,uPx.y);
    float av=.5*(b+m),g=max(ga,gb)*.25;
    if(ga>=gb){
      sd=-sd;
      av=.5*(a+m);
    }
    vec2 p=vU+sd*.5,p1=p-al,p2=p+al;
    float e1=texture2D(uTex,p1).a-av,e2=texture2D(uTex,p2).a-av;
    bool d1=abs(e1)>=g,d2=abs(e2)>=g;
    for(int i=0;i<9;i++){
      float k=i<3?1.:i<6?1.6:3.2;
      if(!d1){
        p1-=al*k;
        e1=texture2D(uTex,p1).a-av;
        d1=abs(e1)>=g;
      }
      if(!d2){
        p2+=al*k;
        e2=texture2D(uTex,p2).a-av;
        d2=abs(e2)>=g;
      }
      if(d1&&d2)break;
    }
    float q1=hz?vU.x-p1.x:vU.y-p1.y,q2=hz?p2.x-vU.x:p2.y-vU.y;
    bool c1=q1<q2;
    float o=.5-min(q1,q2)/(q1+q2);
    if(((c1?e1:e2)<0.)==(m-av<0.))o=0.;
    float f=clamp(abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/r,0.,1.);
    f=f*f*(3.-2.*f);
    u+=sd*max(o,f*f*.55);
  }
  gl_FragColor=vec4(texture2D(uTex,u).rgb+(h(gl_FragCoord.xy+fract(uT)*61.)-.5)*.011*uFilm,1.);
}`;
