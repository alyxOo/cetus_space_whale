// The black hole in the heart of the galaxy. The light around it is really traced along bent paths (Schwarzschild), so the far side of
// the glowing disc shows above and below the shadow. A current takes you round and flings you out.
import * as THREE from 'three';
import { min, pow, smoothstep, v3 } from '../../../core/math.js';
import { HIDDEN } from '../../../render/gas.js';
import { VEIL } from '../../../render/material.js';
import { addPart } from '../parts/space.js';
import { ARMS, OUTER } from './arms.js';

export const INNER = 1100; // where the traced sphere begins
export const HORIZON = 92; // radius of the black hole. All lengths in the tracing shader count in this unit
const SPHERE = INNER / HORIZON;

/**
 * The light around the hole is traced on its own, in a sphere that hides what is behind it. Toward the rim of the sphere the two pictures fade into each other.
 * GLSL: traced(miss, ahead) how much of the traced one there is, for a ray that passes the middle at `miss`, `ahead` units away from the eye. The gas of the clouds
 * fades by the same rule, see HIDDEN.
 * left(p) what is left of the ordinary one at p
 */
export const FADE = `
  ${HIDDEN}
  float traced(float miss,float ahead){
    const float R=${INNER.toFixed(1)};
    return hidden(miss/R,ahead/R,length(uEye)/R);
  }
  float left(vec3 p){
    vec3 e=p-uEye;
    float l=length(e),ahead=-dot(uEye,e)/l;
    return 1.-smoothstep(-100.,100.,l-ahead)*traced(sqrt(max(0.,dot(uEye,uEye)-ahead*ahead)),ahead);
  }`;

const HOLE = {
  vs: 'varying vec3 vE;void main(){vE=position-uEye;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fs: `
    uniform mat4 projectionMatrix,modelViewMatrix;uniform vec3 uPlane;uniform mat3 uFrame,uFlat;
    uniform samplerCube uSky;
    varying vec3 vE;
    ${ARMS}${FADE}
    // the sky behind the hole, with a few stars of its own, because bending turns them into arcs
    vec3 night(vec3 d){
      vec3 t=textureCube(uSky,d).rgb,c=glow(d,normalize(uSunP-cameraPosition))+t*t*.8,g=d*70.,i=floor(g),f=g-i-.5;
      float h=h21(i.xy+i.z*17.31);
      return c+step(.985,h)*exp(-dot(f,f)*70.)*mix(vec3(.7,.85,1.),vec3(1.,.8,.6),fract(h*913.))*2.2;
    }
    // the glowing disc, turning. Two shifted phases of the same noise hide that it winds up. u: the way the gas goes, D: how much brighter it is where it
    // comes toward you
    vec4 disc(vec3 q,vec3 v,float r){
      float a=atan(q.z,q.x),w=2.6*pow(r,-1.5),s=0.;
      for(int i=0;i<2;i++){
        float k=fract(uT*.028+float(i)*.5),b=a+w*k*36.;
        s+=abs(1.-abs(k*2.-1.))
          *(VOL(vec3(vec2(cos(b),sin(b))*(.35+r*.05),r*.17+float(i)*.4)).r*.66
            +VOL(vec3(vec2(cos(b),sin(b))*(.8+r*.12),r*.42)).g*.34);
      }
      float edge=smoothstep(2.55,3.3,r)*(1.-smoothstep(7.,11.5,r)),den=edge*(.10+1.05*smoothstep(.36,.62,s)),
        beta=.50*sqrt(2.9/r);
      vec3 u=normalize(vec3(q.z,0.,-q.x));
      float D=sqrt(1.-beta*beta)/(1.-beta*dot(u,-v));
      vec3 c=mix(vec3(1.,.74,.50),vec3(1.,.30,.07),smoothstep(2.6,4.4,r));
      c=mix(c,vec3(.95,.035,.24),smoothstep(4.,8.5,r));
      c=mix(c,vec3(.50,.78,1.),clamp((D-1.12)*1.1,0.,.5));
      return vec4(c*pow(3./r,1.55)*(.55+1.6*smoothstep(.40,.70,s))*2.3*D*D*D,clamp(den,0.,.97));
    }
    // the plane of the galaxy where a ray goes through it at x, in the space of the hot disc
    // near the rim of the traced sphere the ordinary layers of gas take over: on the near side at once, behind the hole as the traced picture fades. full: makes
    // up for that where there are none
    vec3 plane(vec3 x,vec3 v,float front,float full){
      vec3 y=uFlat*(transpose(uFrame)*x)*${(HORIZON / OUTER).toFixed(6)};
      float l=length(y.xz),k=l*${(OUTER / INNER).toFixed(4)};
      if(l>1.)return vec3(0.);
      float over=smoothstep(.80,.93,k);
      return arms(y.xz,0.)*1.7*smoothstep(.60,.90,k)*mix(full*(1.-front*over),1.,(1.-front)*over)
        *smoothstep(.02,.25,abs(dot(v,uPlane)));
    }
    void main(){
      vec3 rd=normalize(vE),o=uFrame*uEye/${HORIZON.toFixed(1)},d=uFrame*rd;
      const float B=${SPHERE.toFixed(3)};
      float b=dot(o,d),k=b*b-dot(o,o)+B*B;
      if(k<=0.||-b+sqrt(k)<=0.)discard;
      float show=traced(sqrt(max(0.,dot(o,o)-b*b))*${HORIZON.toFixed(1)},-b*${HORIZON.toFixed(1)});
      if(show<.04)discard;
      float t=max(0.,-b-sqrt(k));
      vec3 p=o+d*t,v=d,c=vec3(0.),h=cross(p,v);
      float h2=dot(h,h),T=1.,r=length(p),full=1./show;
      bool gone=false;
      for(int i=0;i<80;i++){
        float dt=clamp(.115*r,.05,1.3);
        vec3 q;
        v-=1.5*h2*p/(r*r*r*r*r)*dt*(1.-smoothstep(.55*B,.98*B,r));
        q=p+v*dt;
        if(p.y*q.y<0.){
          vec3 x=mix(p,q,p.y/(p.y-q.y));
          float l=length(x.xz);
          if(l>2.5&&l<11.6){
            vec4 e=disc(x,normalize(v),l);
            c+=T*e.a*e.rgb;
            T*=1.-e.a;
          }
        }
        if(dot(p,uPlane)*dot(q,uPlane)<0.){
          float e=dot(p,uPlane)/(dot(p,uPlane)-dot(q,uPlane));
          c+=T*plane(mix(p,q,e),normalize(v),step(dot(p,v),0.),full);
        }
        p=q;
        r=length(p);
        if(r<1.02){gone=true;break;}
        if(r>B&&dot(p,v)>0.)break;
        if(T<.02)break;
      }
      if(!gone&&T>.02){
        vec3 u=normalize(v);
        float z=-dot(p,uPlane)/dot(u,uPlane);
        c+=T*night(transpose(uFrame)*u);
        if(z>0.&&z<1e3)c+=T*plane(p+u*z,u,0.,full);
      }
      // depth of the point where the ray comes closest, so that a whale in front of the hole stays in front. Where the picture fades, everything in the galaxy shows
      vec4 clip=projectionMatrix
        *vec4(mat3(modelViewMatrix)*rd*(max(-b,.02)*${HORIZON.toFixed(1)}+(show>.99?0.:${(OUTER * 1.1).toFixed(1)})),
          1.);
      gl_FragDepth=clamp(.5*clip.z/clip.w+.5,0.,1.);
      gl_FragColor=whole(vec4(c,show));
    }`,
};

/**
 * flat: the group in whose plane the galaxy lies. Returns { axis, intoFlat, current }: the axis of the hot disc, the matrix that turns a direction in the space of the
 * landmark into that of the galaxy, and how a swimmer is carried
 */
export function createBlackHole(flat, parent) {
  const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.32, 0.5, -0.44));
  const frame = new THREE.Matrix3().setFromMatrix4(tilt).transpose(); // from the landmark into the space of the hot disc
  const axis = v3(0, 1, 0).applyMatrix4(tilt);
  const flatAxis = v3(0, 1, 0).applyQuaternion(flat.quaternion);
  const intoFlat = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(flat.quaternion)).transpose();
  addPart(
    new THREE.SphereGeometry(INNER * 1.01, 64, 40),
    {
      ...VEIL,
      depthWrite: true,
      side: THREE.BackSide,
      uniforms: { uFrame: { value: frame }, uPlane: { value: flatAxis.clone().applyMatrix3(frame) }, uFlat: { value: intoFlat } },
      ...HOLE,
    },
    4,
    parent,
  );

  const q = v3();
  const around = v3();
  /** in: gently. Round and round: faster and faster. Too near: out again with all that speed */
  function current(p, out) {
    const d = p.length();
    if (d > INNER * 2 || d < 1) return out;
    q.copy(p).divideScalar(d);
    around.crossVectors(axis, q);
    const flatness = around.length();
    if (flatness > 1e-3) around.divideScalar(flatness);
    const near = 1 - smoothstep(HORIZON * 3, INNER * 2, d);
    const spin = 330 * pow(near, 2.2) * min(1, flatness * 1.4);
    const pull =
      d > HORIZON * 5 ? -70 * near : 420 * (1 - smoothstep(HORIZON * 2.2, HORIZON * 5, d)) - 70 * smoothstep(HORIZON * 3.6, HORIZON * 5, d);
    return out.addScaledVector(around, spin).addScaledVector(q, pull);
  }
  return { axis, intoFlat, current };
}
