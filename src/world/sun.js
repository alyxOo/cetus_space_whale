// The sun of a voyage: the light that it throws on everything, and the sliced outrun sun far behind the sky. Stars that you can swim to stand in star.js.
import * as THREE from 'three';
import { linear } from '../core/math.js';
import { add, createMaterial, GLOW, VEIL } from '../render/material.js';
import { shared } from '../render/stage.js';

/** light and sky colours of a voyage, for all shaders */
export function setLight({ position, light, tint, haze }) {
  shared.uSunP.value.copy(position);
  shared.uSunlight.value.copy(light);
  shared.uTint.value.copy(tint);
  shared.uHaze.value = haze;
}

const discVertex = `
    varying vec3 vP,vW;
    void main(){
      vP=normalize(position);
      vec4 w=modelMatrix*vec4(position,1.);
      vW=w.xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
/** front: the side that you see, or the glowing inside of the far wall */
const discFragment = (front) => `
  varying vec3 vP,vW;
  uniform vec3 uTones[3];
  void main(){
    vec3 P=normalize(vP),V=normalize(cameraPosition-vW);
    float y=P.y,nv=abs(dot(P,V));
    float t=clamp((.40-y)/1.35,0.,1.),n=(.40-y)*6.3+uT*.035,k=fract(n),gap=mix(.05,.57,t)*smoothstep(0.,.07,t),
      e=fwidth(n)*.75,bar=y>.40?1.:smoothstep(gap-e,gap+e,k)*(1.-smoothstep(1.-e*2.,1.,k));
    vec3 q=P*1.6;
    float a=VOL(q+vec3(0.,uT*.0016,uT*.001)).r,b=VOL(q*3.1+a*.35-vec3(uT*.0022,0.,0.)).g,c=VOL(q*9.7+b*.2).g,
      cell=a*.45+b*.35+c*.20;
    vec3 col=mix(uTones[0],uTones[1],smoothstep(-.72,.16,y));
    col=mix(col,uTones[2],smoothstep(.02,.92,y));
    col*=mix(.62,1.55,smoothstep(.30,.72,cell));
    col+=uTones[2]*1.1*pow(smoothstep(.55,.82,b),2.)*.55;
    ${
      front
        ? 'float lip=exp(-min(k-gap,1.-k)*26.)*step(y,.40);col=col*2.35*(.42+.58*pow(nv,.45))*(1.+.10*uBeat)+mix(uTones[1],uTones[2],.5)*lip*.9;'
        : 'col=col*vec3(.62,.20,.42)*.55;'
    }
    gl_FragColor=vec4(col,bar);
  }`;
const RAYS = {
  vs: 'uniform float uRadius;varying vec2 vQ;void main(){vQ=position.xy*3.4;vec4 p=viewMatrix*vec4(uSunP,1.);p.xy+=vQ*uRadius;gl_Position=projectionMatrix*p;}',
  fs: `
    varying vec2 vQ;
    uniform vec3 uTones[3];
    void main(){
      float r=length(vQ),a=atan(vQ.y,vQ.x),o=max(r-1.,0.),ray=VOL(vec3(cos(a)*.6,sin(a)*.6,uT*.004)).g,
        c=exp(-o*7.)*(.55+.8*smoothstep(.35,.75,ray))+exp(-o*1.9)*.24;
      gl_FragColor=vec4(mix(mix(uTones[1],uTones[2],.35),uTones[0],
          smoothstep(0.,.8,o))*c*smoothstep(.93,1.,r)*(1.-smoothstep(2.6,3.4,r)),.95);
    }`,
};

/** A real sphere cut into slices. Through the gaps you look at the glowing inside of its far wall */
export function createSlicedSun({ position, radius, ink = ['#ff2c7e', '#ff7240', '#ffba52'] }, parent) {
  const uniforms = { uTones: { value: ink.map(linear) }, uRadius: { value: radius } };
  const ball = new THREE.SphereGeometry(radius, 144, 120);
  const half = (front) =>
    new THREE.Mesh(
      ball,
      createMaterial({ ...VEIL, uniforms, side: front ? THREE.FrontSide : THREE.BackSide, vs: discVertex, fs: discFragment(front) }),
    );
  const far = add(half(false), -80, parent);
  const near = add(half(true), -79, parent);
  for (const wall of [far, near]) wall.position.copy(position);
  const rays = add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), createMaterial({ ...GLOW, uniforms, ...RAYS })), -79.5, parent);
  return {
    dispose() {
      for (const mesh of [far, near, rays]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        parent.remove(mesh);
      }
    },
  };
}
