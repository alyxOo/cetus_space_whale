// Steam, ash and dust above geysers, volcanoes and whirls. They are real clouds: the pass of the gas marches through them too, see post.js.
// What flies apart in single pieces, water, lava and sparks, is drawn as such in world/vents/plume.js.
import { Vector3, Vector4 } from 'three';

const MOST = 4; // at once
/** at so many heights it is known how much has come up there, from the ground to a little above the usual height */
export const LEVELS = 12;
const REACH = 1.35; // the last of these levels, as a share of the height
const KINDS = ['steam', 'ash', 'dust', 'fan', 'jets'];
/**
 * steam: white, in air. ash: dark, lit from below. dust: a whirl. Without air: fan is an umbrella that falls back all around, as over the
 * volcanoes of Io, and jets are thin rays that get lost in space, as over Enceladus
 * @typedef {'steam' | 'ash' | 'dust' | 'fan' | 'jets'} PlumeKind
 */

/**
 * What the pass needs to know about each of them.
 * @typedef {object} Plume
 * @property {PlumeKind} cloud
 * @property {Vector3} place its foot, in space
 * @property {Vector3} up
 * @property {number} high in units
 * @property {number} wide radius at its foot, in units
 * @property {Vector3} matter its colour in the light
 * @property {Vector3} glow the light that comes from below
 * @property {ArrayLike<number>} column how much has come up to each of the LEVELS, 0..1
 * @property {number} own a number of its own, so that no two look the same
 */

const list = (make) => ({ value: Array.from({ length: MOST }, make) });
export const plumeUniforms = {
  uPlumes: { value: 0 },
  uPlumeAt: list(() => new Vector4()), // from the eye to its foot, and its height
  uPlumeUp: list(() => new Vector4()), // and its kind
  uPlumeInk: list(() => new Vector4()), // its colour, and how wide its foot is, as a share of the height
  uPlumeGlow: list(() => new Vector4()), // and a number of its own
  uPlumeOf: { value: new Float32Array(MOST * LEVELS) },
};

const from = new Vector3();
/** plumes: those around, the closest ones first. eye: the camera */
export function showPlumes(plumes, eye) {
  const count = Math.min(MOST, plumes.length);
  plumeUniforms.uPlumes.value = count;
  for (let i = 0; i < count; i++) {
    const { cloud, place, up, high, wide, matter, glow, column, own } = plumes[i];
    from.subVectors(place, eye);
    plumeUniforms.uPlumeAt.value[i].set(from.x, from.y, from.z, high);
    plumeUniforms.uPlumeUp.value[i].set(up.x, up.y, up.z, KINDS.indexOf(cloud));
    plumeUniforms.uPlumeInk.value[i].set(matter.x, matter.y, matter.z, wide / high);
    plumeUniforms.uPlumeGlow.value[i].set(glow.x, glow.y, glow.z, own);
    for (let k = 0; k < LEVELS; k++) plumeUniforms.uPlumeOf.value[i * LEVELS + k] = column[k];
  }
}

/**
 * GLSL: plumes(rd, far, j, C, T) goes along a ray from the eye until `far` units away. j: 0 to 1, where the first step begins. It adds the light
 * to C and takes from T what does not come through. Everything counts in heights of the plume
 */
export const PLUMES = `
  #define LEVELS ${LEVELS}
  uniform int uPlumes;
  uniform vec4 uPlumeAt[${MOST}],uPlumeUp[${MOST}],uPlumeInk[${MOST}],uPlumeGlow[${MOST}];
  uniform float uPlumeOf[${MOST * LEVELS}],uPlumeSteps;
  float risen(int i,float h){
    float x=clamp(h/${REACH},0.,.999)*float(LEVELS-1);
    int k=int(x);
    return mix(uPlumeOf[i*LEVELS+k],uPlumeOf[i*LEVELS+k+1],x-float(k));
  }
  // how thick it is at the place q above its foot. fine: 0 for the rough shape only, to see how much light gets there
  float plumeAt(int i,vec3 q,float kind,float wide,float own,float fine){
    float h=q.y,s=risen(i,h);
    if(s<.004||h<-.02)return 0.;
    if(kind<.5){ // steam
      vec2 w=q.xz-vec2(.16,.07)*h*h;
      float r=length(w)/(wide*.75+.045+.20*pow(max(h,0.),.85)*(.45+.55*s));
      vec3 n=vec3(w.x,h*.62-uT*.115,w.y)*1.55+own;
      float a=VOL(n).r,b=fine>.5?VOL(n*3.3+a*.35).g:.5,c=fine>.5?VOL(n*9.1+b*.3).g:.5;
      float top=.22+1.02*sqrt(s);
      return clamp((1.10-r*r*1.05+(a-.5)*2.5+(b-.5)*1.05+(c-.5)*.42)*1.5,0.,1.)*smoothstep(.0,.16,s)*(1.-smoothstep(top*.72,top,h+(a-.5)*.35))
        *mix(1.,.42,smoothstep(.25,1.2,h));
    }
    if(kind<1.5){ // ash
      vec2 w=q.xz-vec2(.24,.10)*h*h;
      float r=length(w)/(wide*.85+.05+.30*pow(max(h,0.),.8)*(.4+.6*s));
      vec3 n=vec3(w.x,h*.8-uT*.060,w.y)*1.35+own;
      float a=VOL(n).r,b=fine>.5?VOL(n*3.1+a*.45).g:.5,c=fine>.5?VOL(n*8.3+b*.4).g:.5;
      float top=.25+1.1*sqrt(s);
      return clamp((1.05-r*r+(a-.5)*2.7+(b-.5)*1.3+(c-.5)*.5)*2.2,0.,1.)*smoothstep(0.,.12,s)*(1.-smoothstep(top*.78,top,h+(a-.5)*.3))
        *mix(1.,.16+.84*smoothstep(.05,.42,h),smoothstep(.10,.45,s)); // lava flies through its foot, and you should see it
    }
    if(kind<2.5){ // dust that turns
      vec2 w=q.xz-vec2(sin(uT*.50+h*4.1+own),cos(uT*.43+h*3.3+own))*h*.13;
      float r0=(wide*.45+.020+.15*pow(max(h,0.),1.5))*(1.+.22*sin(h*9.-uT*1.1+own)),r=length(w)/r0,turn=uT*2.6/(.55+r)+h*7.,c=cos(turn),
        d=sin(turn);
      vec3 n=vec3(c*w.x-d*w.y,h*.42-uT*.035,d*w.x+c*w.y)*vec3(3.4,1.9,3.4)+own;
      float a=VOL(n).r,b=fine>.5?VOL(n*vec3(3.1,2.1,3.1)+a*.4).g:.5,skirt=exp(-h*13.)*(1.-smoothstep(1.,4.2,r));
      return clamp(exp(-pow((r-.74)/.50,2.))*1.05+skirt*1.1+(a-.5)*3.4+(b-.5)*1.9-.42,0.,1.)*(1.-smoothstep(1.05,1.9+skirt*3.2,r))*s
        *(1.-smoothstep(.55,1.05,h+(a-.5)*.4));
    }
    if(kind<3.5){ // sulphur that rises, turns round and falls again: brightest where it turns, and in threads
      float r=length(q.xz),bend=1.-pow(r/.80,2.),jet=exp(-pow(r/(wide+.03+h*.17),2.));
      vec2 round=normalize(q.xz+1e-4);
      float a=VOL(vec3(round*.8,r*.5-uT*.022)+own).r,b=VOL(vec3(round*2.3,r*.8-uT*.050)+own).g,n=smoothstep(.34,.66,a*.55+b*.45);
      float edge=exp(-pow((h-bend+.05)/.13,2.))*smoothstep(-.12,.10,bend),inside=smoothstep(-.02,.45,bend-h)*.035;
      return(jet*(1.-smoothstep(.45,1.02,h))*.60+(edge*.42+inside)*smoothstep(.03,.34,r))*(.12+1.35*n)*s;
    }
    float far=length(q)+1e-4,lean;
    vec3 w=q/far;
    vec2 side=w.xz/max(w.y,.16);
    lean=dot(side,side);
    float ray=smoothstep(.47,.64,VOL(vec3(side*1.25,own)).g*.62+VOL(vec3(side*3.4,own*2.)).g*.38),puff=.65+.7*VOL(vec3(side*.8,far*1.1-uT*.20)).g;
    return(exp(-lean*30.)*.8+ray*exp(-lean*4.2)*1.1+exp(-lean*5.)*.07)*pow(max(0.,1.-far/1.32),1.3)/(.35+far*3.2)*puff*step(0.,q.y)*s;
  }
  void plumes(vec3 rd,float far,float j,inout vec3 C,inout float T){
    for(int i=0;i<uPlumes;i++){
      if(T<.03)return;
      float H=uPlumeAt[i].w,kind=uPlumeUp[i].w,wide=uPlumeInk[i].w,own=uPlumeGlow[i].w*7.;
      vec3 up=uPlumeUp[i].xyz,o=-uPlumeAt[i].xyz/H;
      float W=kind<.5?.62:kind<1.5?.95:kind<2.5?.55:.95,oy=dot(o,up),dy=dot(rd,up);
      vec3 op=o-up*oy,dp=rd-up*dy;
      float a=max(dot(dp,dp),1e-6),b=dot(op,dp),q=b*b-a*(dot(op,op)-W*W);
      if(q<=0.)continue;
      q=sqrt(q);
      float ya=(-.02-oy)/dy,yb=(${REACH}-oy)/dy,t0=max(max((-b-q)/a,min(ya,yb)),0.),t1=min(min((-b+q)/a,max(ya,yb)),far/H);
      if(t1<=t0)continue;
      vec3 ex=normalize(cross(up,vec3(.31,.17,.94))),ez=cross(ex,up),L=normalize(uSunP-uCam-uPlumeAt[i].xyz),
        l=vec3(dot(L,ex),dot(L,up),dot(L,ez)),ink=uPlumeInk[i].rgb,glowing=uPlumeGlow[i].rgb;
      float dt=(t1-t0)/uPlumeSteps,t=t0+dt*j,day=smoothstep(-.12,.22,l.y),ahead=max(dot(rd,L),0.),fw=.55+.9*pow(ahead,3.)+1.5*pow(ahead,14.),
        thick=kind<.5?21.:kind<1.5?30.:kind<2.5?17.:kind<3.5?4.6:3.4;
      for(float k=0.;k<uPlumeSteps;k++){
        vec3 p=o+rd*t,s=vec3(dot(p,ex),dot(p,up),dot(p,ez));
        float d=plumeAt(i,s,kind,wide,own,1.)*smoothstep(0.,.05,t);
        if(d>.004){
          float al=1.-exp(-d*dt*thick),sh=kind>2.5?1.:exp(-plumeAt(i,s+l*.055,kind,wide,own,0.)*1.5-plumeAt(i,s+l*.15,kind,wide,own,0.)*1.1),
            up1=exp(-max(s.y,0.)*(kind>3.5?2.2:kind>.5&&kind<1.5?4.2:7.5))*risen(i,s.y*.5);
          vec3 e=ink*(SUNLIGHT*day*sh*fw*.62+vec3(.13,.15,.24)*(.28+.72*day)*(.65+.35*s.y))+glowing*up1
            *(kind>3.5?5.5:kind>.5&&kind<1.5?2.4*(1.3-d):mix(1.9,.8,day)*(1.35-d));
          C+=T*al*e;
          T*=1.-al;
          if(T<.03)break;
        }
        t+=dt;
      }
    }
  }`;
