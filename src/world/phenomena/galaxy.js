// A spiral galaxy with a black hole in its heart. The light around the hole is really traced along bent paths (Schwarzschild),
// so the far side of the glowing disc shows above and below the shadow. Near the hole a current takes you round and flings you out.
import * as THREE from 'three';
import { abs, cos, exp, log, max, min, pow, sin, smoothstep, TAU, v3 } from '../../core/math.js';
import { add, attribute, createMaterial, GLOW, instanced, VEIL } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { createBeam, createGlow, createGroup, createStars, disposeGroup } from './kit.js';

const OUTER = 4300; // where the arms end
const INNER = 1100; // where the traced sphere begins
const HORIZON = 92; // radius of the black hole. All lengths in the tracing shader count in this unit
const SPHERE = INNER / HORIZON;
const WINDING = 3.1;

// brightness of the arms at p in the plane of the galaxy, p counted in units of OUTER
const ARMS = `vec3 arms(vec2 p,float layer){float r=length(p),a=atan(p.y,p.x);vec2 w=p+.06*(vec2(VOL(vec3(p*1.3,layer*.13)).r,VOL(vec3(p*1.3+.5,layer*.13)).r)-.5);
  float n=VOL(vec3(w*1.9,layer*.21)).r,f=VOL(vec3(w*7.5,layer*.37+.2)).g,arm=.5+.5*cos(2.*(a-${WINDING}*log(max(r,.02)))+(n-.5)*3.4),k=pow(max(arm,1e-4),2.2),dust=smoothstep(.45,.75,n*.6+f*.5+.12*sin(2.*(a-${WINDING}*log(max(r,.02)))+1.2));
  float body=smoothstep(1.,.45,r),core=exp(-r*r*16.);vec3 c=mix(vec3(.05,.16,.62),vec3(.62,.07,.40),smoothstep(.45,.7,f))*k*(.5+2.6*n)+vec3(1.,.42,.14)*core*.8+vec3(.16,.08,.20)*.55*smoothstep(1.,.2,r);
  c+=vec3(1.,.10,.32)*smoothstep(.66,.80,f)*k*1.9;return c*body*(1.-.78*dust*(1.-core*.6));}`;

const HOLE = {
  vs: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fs: `uniform mat4 projectionMatrix;uniform vec3 uCentre,uPlane;uniform mat3 uFrame,uFlat;uniform samplerCube uSky;varying vec3 vW;${ARMS}
  // the sky behind the hole, with a few stars of its own, because bending turns them into arcs
  vec3 night(vec3 d){vec3 t=textureCube(uSky,d).rgb,c=glow(d,normalize(uSunP-cameraPosition))+t*t*.8,g=d*70.,i=floor(g),f=g-i-.5;float h=h21(i.xy+i.z*17.31);return c+step(.985,h)*exp(-dot(f,f)*70.)*mix(vec3(.7,.85,1.),vec3(1.,.8,.6),fract(h*913.))*2.2;}
  // the glowing disc, turning. Two shifted phases of the same noise hide that it winds up
  vec4 disc(vec3 q,vec3 v,float r){float a=atan(q.z,q.x),w=2.6*pow(r,-1.5),s=0.;for(int i=0;i<2;i++){float k=fract(uT*.028+float(i)*.5),b=a+w*k*36.;s+=abs(1.-abs(k*2.-1.))*(VOL(vec3(vec2(cos(b),sin(b))*(.35+r*.05),r*.17+float(i)*.4)).r*.66+VOL(vec3(vec2(cos(b),sin(b))*(.8+r*.12),r*.42)).g*.34);}
    float edge=smoothstep(2.55,3.3,r)*(1.-smoothstep(7.,11.5,r)),den=edge*(.10+1.05*smoothstep(.36,.62,s)),beta=.50*sqrt(2.9/r);vec3 u=normalize(vec3(-q.z,0.,q.x));float D=sqrt(1.-beta*beta)/(1.-beta*dot(u,-v));
    vec3 c=mix(vec3(1.,.74,.50),vec3(1.,.30,.07),smoothstep(2.6,4.4,r));c=mix(c,vec3(.95,.035,.24),smoothstep(4.,8.5,r));c=mix(c,vec3(.50,.78,1.),clamp((D-1.12)*1.1,0.,.5));
    return vec4(c*pow(3./r,1.55)*(.55+1.6*smoothstep(.40,.70,s))*2.3*D*D*D,clamp(den,0.,.97));}
  // the plane of the galaxy where a ray goes through it at x, in the space of the hot disc
  // near the rim of the traced sphere the ordinary layers of gas take over, but only on the near side: the hole hides those behind it
  vec3 plane(vec3 x,vec3 v,float front){vec3 y=uFlat*(transpose(uFrame)*x)*${(HORIZON / OUTER).toFixed(6)};float l=length(y.xz),k=l*${(OUTER / INNER).toFixed(4)};if(l>1.)return vec3(0.);return arms(y.xz,0.)*1.7*smoothstep(.60,.90,k)*(1.-front*smoothstep(.86,1.,k))*smoothstep(.02,.25,abs(dot(v,uPlane)));}
  void main(){vec3 rd=normalize(vW-cameraPosition),o=uFrame*(cameraPosition-uCentre)/${HORIZON.toFixed(1)},d=uFrame*rd;const float B=${SPHERE.toFixed(3)};float b=dot(o,d),k=b*b-dot(o,o)+B*B;if(k<=0.||-b+sqrt(k)<=0.)discard;
    float miss=sqrt(max(0.,dot(o,o)-b*b)),show=(1.-smoothstep(.42*B,.97*B,miss))*(length(o)<B?smoothstep(-.5,3.5,-b):1.);if(show<.05)discard;
    float t=max(0.,-b-sqrt(k));vec3 p=o+d*t,v=d,c=vec3(0.),h=cross(p,v);float h2=dot(h,h),T=1.,r=length(p),full=1./show;bool gone=false;
    for(int i=0;i<80;i++){float dt=clamp(.115*r,.05,1.3);vec3 q;v-=1.5*h2*p/(r*r*r*r*r)*dt*(1.-smoothstep(.55*B,.98*B,r));q=p+v*dt;
      if(p.y*q.y<0.){vec3 x=mix(p,q,p.y/(p.y-q.y));float l=length(x.xz);if(l>2.5&&l<11.6){vec4 e=disc(x,normalize(v),l);c+=T*e.a*e.rgb;T*=1.-e.a;}}
      if(dot(p,uPlane)*dot(q,uPlane)<0.){float e=dot(p,uPlane)/(dot(p,uPlane)-dot(q,uPlane));c+=T*full*plane(mix(p,q,e),normalize(v),step(dot(p,v),0.));}
      p=q;r=length(p);if(r<1.02){gone=true;break;}if(r>B&&dot(p,v)>0.)break;if(T<.02)break;}
    if(!gone&&T>.02){vec3 u=normalize(v);float z=-dot(p,uPlane)/dot(u,uPlane);c+=T*night(transpose(uFrame)*u);if(z>0.&&z<1e3)c+=T*full*plane(p+u*z,u,0.);}
    // depth of the point where the ray comes closest, so that a whale in front of the hole stays in front
    vec4 clip=projectionMatrix*viewMatrix*vec4(cameraPosition+rd*max(-b,.02)*${HORIZON.toFixed(1)},1.);gl_FragDepth=show>.05?clamp(.5*clip.z/clip.w+.5,0.,1.):1.;gl_FragColor=whole(vec4(c,show));}`,
};

export function galaxy({ position, turn = [0.36, 0.2, 0.3] }, { random }) {
  const group = createGroup(position);
  const flat = new THREE.Group();
  flat.rotation.set(...turn);
  group.add(flat);
  flat.updateMatrixWorld();

  // stars: two arms, a yellow bulge, young pink clouds along the arms
  const count = byTier(9000, 20000, 34000);
  const places = new Float32Array(count * 3);
  const looks = new Float32Array(count * 4);
  const bell = () => (random() + random() + random() - 1.5) / 1.5;
  for (let i = 0; i < count; i++) {
    const bulge = i % 6 === 0;
    let r, a, y;
    do r = bulge ? INNER * (0.9 + 0.8 * -log(1 - random() * 0.95)) : OUTER * pow(random.span(0.05, 1), 0.72);
    while (r < INNER * 1.02 || r > OUTER * 1.02);
    if (bulge) {
      a = random() * TAU;
      y = bell() * 420 * exp(-(r - INNER) / 1200);
    } else {
      a = WINDING * log(r / OUTER) + (random() < 0.5 ? 0 : TAU / 2) + bell() * (random() < 0.3 ? 1.5 : 0.42);
      y = bell() * 95;
    }
    places.set([cos(a) * r, y, sin(a) * r], i * 3);
    const hue = random();
    const colour = bulge
      ? [1, 0.7, 0.4]
      : hue < 0.62
        ? [0.5, 0.7, 1]
        : hue < 0.8
          ? [1, 0.9, 0.8]
          : hue < 0.93
            ? [1, 0.16, 0.42]
            : [1, 0.55, 0.25];
    const light = 0.35 + pow(random(), 6) * 2.2;
    looks.set([...colour.map((c) => c * light), 5 + pow(random(), 7) * 20], i * 4);
  }
  createStars(places, looks, { parent: flat, near: 220 });

  // gas: a few thin layers on top of each other
  const layers = byTier(2, 4, 5);
  const ring = new THREE.InstancedBufferGeometry().copy(new THREE.RingGeometry(INNER * 0.86, OUTER, 128, 6).rotateX(-Math.PI / 2));
  ring.setAttribute(
    'aLayer',
    instanced(
      Array.from({ length: layers }, (_, i) => i - (layers - 1) / 2),
      1,
    ),
  );
  ring.instanceCount = layers;
  add(
    new THREE.Mesh(
      ring,
      createMaterial({
        ...GLOW,
        side: THREE.DoubleSide,
        uniforms: { uPlaneW: { value: v3(0, 1, 0).applyQuaternion(flat.getWorldQuaternion(new THREE.Quaternion())) } },
        vs: `attribute float aLayer;varying vec3 vP,vW;varying float vL;void main(){vP=position+vec3(0.,aLayer*62.,0.);vL=aLayer;vec4 w=modelMatrix*vec4(vP,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fs: `uniform vec3 uPlaneW;varying vec3 vP,vW;varying float vL;${ARMS}void main(){vec3 e=vW-cameraPosition;float l=length(e),k=abs(dot(e/l,uPlaneW));
          gl_FragColor=vec4(arms(vP.xz/${OUTER.toFixed(1)},vL)*smoothstep(${(INNER * 0.86).toFixed(1)},${INNER.toFixed(1)},length(vP.xz)),smoothstep(.02,.25,k)*smoothstep(40.,420.,l)*${(1.7 / layers).toFixed(3)});}`,
      }),
    ),
    5,
    flat,
  );

  // the black hole
  const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.32, 0.5, -0.44));
  const frame = new THREE.Matrix3().setFromMatrix4(tilt).transpose(); // from the world into the space of the hot disc
  const axis = v3(0, 1, 0).applyMatrix4(tilt);
  const flatAxis = v3(0, 1, 0).applyQuaternion(flat.quaternion);
  add(
    new THREE.Mesh(
      new THREE.SphereGeometry(INNER * 1.01, 64, 40),
      createMaterial({
        ...VEIL,
        depthWrite: true,
        side: THREE.BackSide,
        uniforms: {
          uCentre: { value: position },
          uFrame: { value: frame },
          uPlane: { value: flatAxis.clone().applyMatrix3(frame) },
          uFlat: { value: new THREE.Matrix3().setFromMatrix4(flat.matrixWorld).transpose() },
        },
        ...HOLE,
      }),
    ),
    4,
    group,
  );

  // two jets, and the light of the whole core for far away
  const jet = (way) =>
    createBeam({
      from: position,
      axis: axis.clone().multiplyScalar(way),
      length: 6200,
      wide: [30, 420],
      parent: group,
      shade: `vec4 shade(float x,float t){float n=VOL(vec3(x*.35,t*2.4-uT*.05,.3)).r*.6+VOL(vec3(x*1.1,t*9.-uT*.16,.7)).g*.4,w=exp(-x*x*5.);
        vec3 c=mix(vec3(.55,.80,1.),vec3(.85,.10,.75),smoothstep(0.,.7,t));return vec4(c*(w*smoothstep(.36,.70,n)*1.1+exp(-x*x*90.)*.7*(1.-t)),smoothstep(.018,.07,t)*pow(max(1.-t,1e-4),1.7)*.8);}`,
    });
  jet(1);
  jet(-1);
  createGlow({
    at: position,
    radius: 5200,
    order: 5,
    parent: group,
    fall: '(vec3(1.,.55,.28)*exp(-r*9.)*.55+vec3(.75,.16,.45)*exp(-r*4.)*.16)*smoothstep(3000.,16000.,distance(cameraPosition,uAt))',
  });

  const q = v3();
  const around = v3();
  return {
    group,
    sight: 90000,
    update() {}, // the arms stand still, only the hot disc turns, and that happens in its shader
    /** in: gently. Round and round: faster and faster. Too near: out again with all that speed */
    current(p, out) {
      q.subVectors(p, position);
      const d = q.length();
      if (d > INNER * 2 || d < 1) return out;
      q.divideScalar(d);
      around.crossVectors(axis, q);
      const flatness = around.length();
      if (flatness > 1e-3) around.divideScalar(flatness);
      const near = 1 - smoothstep(HORIZON * 3, INNER * 2, d);
      const spin = 330 * pow(near, 2.2) * min(1, flatness * 1.4);
      const pull =
        d > HORIZON * 5
          ? -70 * near
          : 420 * (1 - smoothstep(HORIZON * 2.2, HORIZON * 5, d)) - 70 * smoothstep(HORIZON * 3.6, HORIZON * 5, d);
      return out.addScaledVector(around, spin).addScaledVector(q, pull);
    },
    room: (p) => max(260, abs(p.distanceTo(position) - INNER * 0.6)),
    dispose: () => disposeGroup(group),
  };
}
