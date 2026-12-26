// What flies up from a ground or a sea and falls back: sand, snow, ash, leaves, splinters of ice, drops of water, and clouds of dust and spray.
// The sun shines on it, so it is dark at night. Only sparks glow by themselves, and what glows and does not fall is in sparks.js.
import { v3 } from '../../core/math.js';
import { VEIL } from '../../render/material.js';
import { byTier, shared } from '../../render/stage.js';
import { createPool } from './pool.js';

/**
 * Kinds of them, and how the air holds each one back, as a rate per second: the higher, the sooner its push is spent, and the slower it falls
 *   grain   a speck that leaves a streak while it is fast
 *   cloud   dust or spray that billows, swells and drifts
 *   drop    of water, with a light in it
 *   flake   of snow or ash, it sways and glitters
 *   chip    a splinter of ice, crystal or salt that turns and flashes
 *   leaf    it whirls and sails
 *   spark   it glows, cools down, and bounces where it falls
 *   sheet   hundreds of grains at once, thrown up like a curtain
 *   plume   dust where there is no air: it flies in an arc and does not billow
 *   flame   glowing gas, thrown up like a curtain, that thins out into tongues
 */
const KINDS = { grain: 0.9, cloud: 2.4, drop: 0.22, flake: 3, chip: 0.5, leaf: 2.2, spark: 0.7, sheet: 1.3, plume: 0.16, flame: 1.1 };
/** @typedef {keyof typeof KINDS} Grain */
const NAMES = Object.keys(KINDS);
const numberOf = (/** @type {Grain} */ name) => NAMES.indexOf(name);
/** shader code: is it one of these kinds? */
const is = (/** @type {Grain[]} */ ...names) => `(${names.map((name) => `abs(kind-${numberOf(name)}.)<.5`).join('||')})`;

const drags = NAMES.map((name, i) => `kind<${i}.5?${KINDS[name].toFixed(2)}:`).join('') + '1.';

const vertex = `
  uniform vec3 uGlide;
  attribute vec4 aPlace,aSpeed,aColour,aFall;
  varying vec2 vQ;varying vec4 vC;varying vec4 vK;varying float vHigh;varying vec3 vN,vL,vAir;
  // turns v round an axis of length 1
  vec3 spun(vec3 v,vec3 a,float w){return v*cos(w)+cross(a,v)*sin(w)+a*dot(a,v)*(1.-cos(w));}
  void main(){
    float t=uT-aPlace.w,k=clamp(t/max(aSpeed.w,.01),0.,1.),on=step(0.,t)*step(k,.999),kind=floor(aFall.w),
      own=fract(aFall.w),drag=${drags},spent=(1.-exp(-t*drag))/drag;
    vec3 way=aSpeed.xyz*spent+aFall.xyz*(t-spent)/drag,rush=aSpeed.xyz*exp(-t*drag)+aFall.xyz*spent,
      up=dot(aFall.xyz,aFall.xyz)>0.?-normalize(aFall.xyz):vec3(0.);
    float size=aColour.w*on,high=dot(way,up);vec2 q=position.xy;vQ=q;vN=vec3(0.,0.,1.);
    bool soft=${is('cloud', 'plume')},fast=${is('grain', 'drop', 'spark', 'sheet', 'flame')},flat3=${is('chip', 'leaf')};
    if(${is('spark')}&&high<0.)way+=up*(-high+min(-high*.35,abs(aSpeed.w)*.4)*abs(sin(t*11.+own*9.)));
    if(${is('leaf', 'flake')}){
      float s=t*(2.2+own*2.5)+own*40.;
      way+=normalize(cross(up,vec3(.31,.83,.47))+1e-4)*sin(s)*size*2.2
        +normalize(cross(up,vec3(.83,.21,.51))+1e-4)*cos(s*.8)*size*2.2;
    }
    if(soft){
      size*=${is('plume')}?.6+1.5*k:.32+1.68*(1.-exp(-t*1.5));
      vec3 u=(aPlace.xyz+way)*.021/uSize+own*3.;
      way+=(vec3(VOL(u).r,VOL(u+.37).r,VOL(u+.71).r)-.5)*k*size*1.7;
    }
    vec4 m=modelViewMatrix*vec4(aPlace.xyz+way,1.);
    float seen=smoothstep(uSize*(soft?3.:1.),uSize*(soft?13.:5.),-m.z);size*=step(.004,seen);
    vec3 place=(modelMatrix*vec4(aPlace.xyz,1.)).xyz,L=normalize(uSunP-place);
    if(flat3){
      // a small thing that really turns in space
      vec3 axis=normalize(vec3(sin(own*91.),cos(own*57.),sin(own*33.+1.))),
        p=spun(vec3(q*vec2(.55+.45*fract(own*7.),1.),0.),axis,t*(3.+9.*fract(own*13.))*(${is('leaf')}?.45:1.)+own*40.)
          *size;
      vN=mat3(viewMatrix)*spun(vec3(0.,0.,1.),axis,t*(3.+9.*fract(own*13.))*(${is('leaf')}?.45:1.)+own*40.);m.xyz+=mat3(viewMatrix)*p;
    }else if(fast){
      // drops fly along with whoever leaps out of the water, and so does the eye. What stands still for the eye leaves no streak
      vec2 dash=(modelViewMatrix*vec4(${is('drop')}?rush-uGlide:rush,0.)).xy;float l=length(dash);dash=l>1e-3?dash/l:vec2(0.,1.);
      bool wide=${is('sheet', 'flame')};
      float longer=1.+min(l*(wide?.05:${is('drop')}?.012:.022)/max(size,.01),wide?1.6:${is('drop')}?1.3:9.);
      if(${is('drop')})vN=vec3(dash,longer);
      if(wide){size*=.55+1.5*sqrt(k);vN.z=clamp(size/uSize*17./(-m.z/uSize),.8,4.);} // the closer it is, the finer its grains are drawn
      m.xy+=(dash*q.y*longer+vec2(dash.y,-dash.x)*q.x)*size;
    }else{float turn=own*40.+t*(own-.5)*1.1,c=cos(turn),s=sin(turn);vQ=q;m.xy+=mat2(c,s,-s,c)*q*size;}
    gl_Position=projectionMatrix*m;
    // how high this corner is above the ground that it comes from. A cloud melts into it over the last bit, so vHigh is 1 where that ends
    vec3 corner=(m.xyz-(modelViewMatrix*vec4(aPlace.xyz,1.)).xyz);
    vHigh=dot(up,up)>0.?dot(corner,(viewMatrix*vec4(up,0.)).xyz)/max(min(size*.5,1.7*uSize),.001):9.;
    vK=vec4(kind,own,dot(up,up)>0.?smoothstep(-.12,.22,dot(up,L)):1.,k);vL=(viewMatrix*vec4(L,0.)).xyz;
    // the light of the sky, just as the ground gets it, see bodies/ground.js
    vAir=ambient(dot(up,up)>0.?up:L,L)*mix(vec3(1.1),vec3(1.55,.92,1.10),clamp(uTint.r,0.,1.))*(1.75-.6*(1.-vK.z))+vec3(.006,.007,.012);
    vC=vec4(aColour.rgb,(1.-smoothstep(${is('spark')}?.8:.5,1.,k))*smoothstep(0.,soft?.16:.03,t)*seen);
  }`;

const fragment = `uniform samplerCube uSky;varying vec2 vQ;varying vec4 vC;varying vec4 vK;varying float vHigh;varying vec3 vN,vL,vAir;
  void main(){
    float r=dot(vQ,vQ),kind=vK.x,own=vK.y,lit=vK.z,k=vK.w,a=1.;vec2 q=vQ;
    if(vC.a<.004||r>1.&&!${is('chip', 'leaf')})discard;
    // the same light as on the ground of a world, less red than in open space
    vec3 L=normalize(vL),sun=mix(uSunlight,vec3(2.35,2.,1.85),.62*clamp(uTint.r,0.,1.))*.78*lit,air=vAir,c;
    if(${is('cloud', 'plume')}){
      // a ball of dust: noise eats into its edge, more and more, and the side that looks at the sun throws a shadow through it
      float z=sqrt(1.-r);vec3 p=vec3(q,z*.8)*.19+vec3(own*7.,own*13.,uT*.012+own);
      vec2 n=VOL(p).rg,f=VOL(p*3.3+n.r*.45).rg;
      // without air nothing billows, and the dust is thinner
      float thick=${is('plume')}?.6:1.,body=n.r*.52+n.g*.27+f.r*.30+f.g*.20-.145,eaten=.28-.12*thick+.34*k,d=smoothstep(eaten,eaten+.40,body*(1.30-r*1.05));
      float shade=clamp(.5+(body+.145-dot(VOL(p+L*.085).rg,vec2(.95,.34)))*2.6+dot(vec3(q,z),L)*.46,0.,1.);
      float ahead=pow(max(-L.z,0.),5.),thin=1.-d;
      c=vC.rgb*(sun*(pow(shade,1.5)*(.66+.2*thin)+ahead*(.3+1.6*thin*thin))+air*(.85+.5*shade));
      a=d*(1.-r)*(1.+r*.8)*mix(.60,.40,k)*thick*smoothstep(.03,1.,vHigh);
    }else if(${is('sheet')}){
      // grains without number, in streaks, thinning out toward the tip
      // cut askew through the block of noise, or one would see that it comes again and again
      vec2 g=vec2(q.x*2.3,q.y*.55)*vN.z;
      float slant=g.x*.382+g.y*.271,n=VOL(vec3(g,slant+own*9.)).g*.6+VOL(vec3(g*2.3,slant*1.7+own*5.+k*.15)).g*.55,
        left=.52+.20*k+.16*r;
      a=smoothstep(left,left+.10,n)*(1.-smoothstep(.35,1.,r))*.85*smoothstep(-.1,.7,vHigh);
      float ahead=pow(max(-L.z,0.),6.);c=vC.rgb*(sun*(.42+.55*n+ahead*.9)+air);
    }else if(${is('flame')}){
      // tongues that tear apart from their edge inward, white hot where they are thick
      vec2 g=vec2(q.x*.42,q.y*.15+k*.12);float n=VOL(vec3(g,own*9.+k*.16)).g*.72+VOL(vec3(g*2.9,own*5.+k*.3)).g*.36,left=.40+.30*k+.22*r,body=smoothstep(left,left+.20,n);
      c=vC.rgb*(.9+2.4*body*(1.-k)*(1.-k))+vec3(1.,.55,.18)*body*body*(1.-k)*1.1;
      a=body*(1.-smoothstep(.25,1.,r))*mix(.85,.5,k)*smoothstep(-.1,.6,vHigh);
    }else if(${is('chip')}){
      // a shard with five corners, none like the other. Its edges are cut, and each of its faces is a mirror
      float edge=-1.;vec2 to=vec2(0.);
      for(int i=0;i<5;i++){
        float j=float(i),w=(j+.7*fract(own*(13.7+j*7.3)))*1.2566,e;vec2 d=vec2(cos(w),sin(w));
        e=dot(q,d)/(.44+.50*fract(own*(5.1+j*11.9)));if(e>edge){edge=e;to=d;}
      }
      a=1.-smoothstep(.90,1.,edge);if(a<.01)discard;
      vec3 n=normalize(vN);n=n.z<0.?-n:n;vec3 m=normalize(n+vec3(to,0.)*.85*smoothstep(.36,.42,edge));
      float flash=pow(max(dot(m,normalize(L+vec3(0.,0.,1.))),0.),36.),through=pow(max(-L.z,0.),3.);
      c=vC.rgb*(sun*(.10+.75*max(dot(m,L),0.)+.45*through)+air*(.8+.7*m.y))+sun*flash*3.;a*=.78+.22*flash;
    }else if(${is('leaf')}){
      float wide=.62*(1.-q.y*q.y)*(1.+.25*q.y);a=1.-smoothstep(wide-.06,wide+.02,abs(q.x));if(a<.01||abs(q.y)>1.)discard;
      vec3 n=normalize(vN);float face=dot(n,L)*(n.z<0.?-1.:1.),vein=1.-.35*exp(-abs(q.x)*22.);
      c=vC.rgb*vein*(sun*(max(face,0.)*.85+max(-face,0.)*.55+.12)+air*1.2);
    }else if(${is('spark')}){
      float hot=1.-k;hot*=hot;a=exp(-q.x*q.x*7.)*(1.-smoothstep(.2,1.,abs(q.y)));
      c=mix(vC.rgb*vec3(1.,.28,.10),mix(vC.rgb,vec3(1.,.93,.8),.55),hot)*(1.2+9.*hot);a*=smoothstep(0.,.12,hot);
    }else if(${is('drop')}){
      // a ball of water, thinner behind while it is fast. The sky stands upside down in it, its rim mirrors, and the sun burns in one point on this side and in
      // a softer one on the other
      q.x/=1.-.4*clamp(vN.z-1.,0.,1.)*(.5-.5*q.y);r=dot(q,q);if(r>1.)discard;
      vec3 n=vec3(vN.xy*q.y+vec2(vN.y,-vN.x)*q.x,sqrt(1.-r)),h=normalize(L+vec3(0.,0.,1.));float rim=pow(1.-n.z,2.5);
      vec3 through=textureLod(uSky,vec3(-n.xy*.9,-1.)*mat3(viewMatrix),2.).rgb,off=textureLod(uSky,reflect(vec3(0.,0.,-1.),n)*mat3(viewMatrix),2.).rgb;
      float spot=pow(max(dot(n,h),0.),110.),far=pow(max(dot(normalize(vec3(-n.xy,.55)),L),0.),9.);
      c=vC.rgb*mix(through*through+air*1.5+sun*.12,off*off*1.3+air*1.9+sun*.55,rim)+sun*(spot*3.+vC.rgb*far*.7);
      a=clamp(mix(.13,.92,rim)+spot+far*.3,0.,1.)*(1.-smoothstep(1.-min(fwidth(r)*1.5,.5),1.,r));
    }else{
      vec3 n=vec3(q,sqrt(1.-r));float nl=max(dot(n,L),0.);
      c=vC.rgb*(sun*(.34+.66*nl)+air);a=1.-smoothstep(.35,1.,r);
      if(${is('flake')}){float glint=pow(max(0.,sin(uT*(5.+own*7.)+own*80.)),30.);c+=sun*glint*1.7;a*=.9;}
    }
    gl_FragColor=vec4(c,vC.a*a);
  }`;

export function createGrains() {
  const glide = v3();
  const pool = createPool(byTier(420, 800, 1300), ['aPlace', 'aSpeed', 'aColour', 'aFall'], {
    order: 4,
    light: VEIL,
    uniforms: { uGlide: { value: glide } },
    vs: vertex,
    fs: fragment,
  });
  const { aSpeed, aColour, aFall } = pool.slots;
  return {
    mesh: pool.mesh,
    /** how fast the eye flies along, in units a second */
    glide,
    /**
     * kind: one of the KINDS. fall: the way down, times how fast things fall there in units a second squared
     * @param {number} count
     * @param {{ kind: Grain, fall: import('three').Vector3 }} look
     * @param {(i: number) => [import('three').Vector3, import('three').Vector3, number, import('three').Vector3, number]} make place, velocity, seconds, colour, size
     */
    burst(count, { kind, fall }, make) {
      const number = numberOf(kind);
      for (let n = 0; n < count; n++) {
        const [p, v, seconds, c, size] = make(n);
        const i = pool.next();
        pool.place(i, p, shared.uT.value);
        aSpeed.setXYZW(i, v.x, v.y, v.z, seconds);
        aColour.setXYZW(i, c.x, c.y, c.z, size);
        aFall.setXYZW(i, fall.x, fall.y, fall.z, number + 0.001 + 0.998 * ((i * 0.618034) % 1)); // the part behind the point makes each of them different
      }
      if (count) pool.changed();
    },
  };
}
