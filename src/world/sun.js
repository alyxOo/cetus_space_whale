// Everything that shines by itself: the sliced outrun sun far behind the sky, and real stars you can swim to.
import * as THREE from 'three';
import { exp, linear, max, PI, sin, v3 } from '../core/math.js';
import { add, createMaterial, GLOW, VEIL } from '../render/material.js';
import { shared } from '../render/stage.js';

/** A real sphere cut into slices. Through the gaps you look at the glowing inside of its far wall */
export function createSlicedSun({ position, radius, ink }, parent) {
  const tones = { uTones: { value: (ink ?? ['#ff2c7e', '#ff7240', '#ffba52']).map(linear) }, uRadius: { value: radius } };
  const g = new THREE.SphereGeometry(radius, 144, 120);
  const vs =
    'varying vec3 vP,vW;void main(){vP=normalize(position);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  const body = (front) => `varying vec3 vP,vW;uniform vec3 uTones[3];void main(){
  vec3 P=normalize(vP),V=normalize(cameraPosition-vW);float y=P.y,nv=abs(dot(P,V));
  float t=clamp((.40-y)/1.35,0.,1.),n=(.40-y)*6.3+uT*.035,k=fract(n),gap=mix(.05,.57,t)*smoothstep(0.,.07,t),e=fwidth(n)*.75,bar=y>.40?1.:smoothstep(gap-e,gap+e,k)*(1.-smoothstep(1.-e*2.,1.,k));
  vec3 q=P*1.6;float a=VOL(q+vec3(0.,uT*.0016,uT*.001)).r,b=VOL(q*3.1+a*.35-vec3(uT*.0022,0.,0.)).g,c=VOL(q*9.7+b*.2).g,cell=a*.45+b*.35+c*.20;
  vec3 col=mix(uTones[0],uTones[1],smoothstep(-.72,.16,y));col=mix(col,uTones[2],smoothstep(.02,.92,y));
  col*=mix(.62,1.55,smoothstep(.30,.72,cell));col+=uTones[2]*1.1*pow(smoothstep(.55,.82,b),2.)*.55;
  ${
    front
      ? 'float lip=exp(-min(k-gap,1.-k)*26.)*step(y,.40);col=col*2.35*(.42+.58*pow(nv,.45))*(1.+.10*uBeat)+mix(uTones[1],uTones[2],.5)*lip*.9;'
      : 'col=col*vec3(.62,.20,.42)*.55;'
  }
  gl_FragColor=vec4(col,bar);}`;
  const parts = [false, true].map((front) => {
    const mesh = add(
      new THREE.Mesh(g, createMaterial({ ...VEIL, uniforms: tones, side: front ? THREE.FrontSide : THREE.BackSide, vs, fs: body(front) })),
      front ? -79 : -80,
      parent,
    );
    mesh.position.copy(position);
    return mesh;
  });
  parts.push(
    add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        createMaterial({
          ...GLOW,
          uniforms: tones,
          vs: 'uniform float uRadius;varying vec2 vQ;void main(){vQ=position.xy*3.4;vec4 p=viewMatrix*vec4(uSunP,1.);p.xy+=vQ*uRadius;gl_Position=projectionMatrix*p;}',
          fs: `varying vec2 vQ;uniform vec3 uTones[3];void main(){
  float r=length(vQ),a=atan(vQ.y,vQ.x),o=max(r-1.,0.),ray=VOL(vec3(cos(a)*.6,sin(a)*.6,uT*.004)).g,c=exp(-o*7.)*(.55+.8*smoothstep(.35,.75,ray))+exp(-o*1.9)*.24;
  gl_FragColor=vec4(mix(mix(uTones[1],uTones[2],.35),uTones[0],smoothstep(0.,.8,o))*c*smoothstep(.93,1.,r)*(1.-smoothstep(2.6,3.4,r)),.95);}`,
        }),
      ),
      -79.5,
      parent,
    ),
  );
  return {
    update() {},
    dispose() {
      for (const mesh of parts) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        parent.remove(mesh);
      }
    },
  };
}

const SURFACE = `
uniform mat4 modelMatrix;uniform float uWake,uHum,uR,uFlare,uGrain;uniform vec3 uDir,uAir,uInk[4],uSeed;varying vec3 vP,vW;
// slow convection: big cells made of small ones. x: how hot, y: how much of a spot
vec2 boil(vec3 P,float close,float nearer){
  vec3 q=P*uGrain+uSeed*.137;
  float a=VOL(q+vec3(0.,uT*.0030,0.)).r,b=VOL(q*2.7+a*.5+vec3(uT*.0045,0.,0.)).g,c=VOL(q*8.1+b*.4-vec3(0.,uT*.007,0.)).g,d=VOL(q*27.+c*.5+vec3(uT*.011,0.,0.)).g,e=VOL(q*83.+d*.4-vec3(0.,0.,uT*.017)).g;
  float h=a*.50+b*.30+c*.16+(d-.5)*.13*nearer+(e-.5)*.10*close+.02;
  float s=VOL(P*1.15+uSeed*.31+vec3(uT*.0006,0.,0.)).r+.22*(VOL(P*4.3+uSeed*.2).g-.5),spot=smoothstep(.70,.80,s)*(1.-smoothstep(.45,.75,abs(P.y)));
  return vec2(h,spot);
}
void main(){
  vec3 P=normalize(vP),G=normalize(mat3(modelMatrix)*P),E=cameraPosition-vW;float far=length(E);vec3 V=E/far;
  float ndv=clamp(dot(G,V),0.,1.),nearer=1.-smoothstep(uR*.2,uR*1.6,far),close=1.-smoothstep(uR*.03,uR*.35,far);
  vec2 k=boil(P,close,nearer);float h=k.x;
  vec3 c=mix(mix(uInk[0],uInk[1],smoothstep(.34,.52,h)),uInk[2],smoothstep(.52,.70,h))*mix(.8,3.6,smoothstep(.36,.68,h));
  c*=mix(vec3(1.),vec3(.16,.09,.08),k.y);c+=uInk[2]*smoothstep(.02,.4,k.y)*(1.-k.y)*1.4; // spots with a bright edge
  c*=mix(vec3(.30,.16,.10),vec3(1.),pow(ndv,.55)); // darker and redder toward the limb
  c+=uInk[3]*pow(smoothstep(.56,.80,VOL(P*uGrain*2.7+.3).g),3.)*1.6;
  c*=1.+uFlare*2.2*smoothstep(.35,.0,acos(clamp(dot(P,normalize(vec3(.3,.25,.9))),-1.,1.)))+uFlare*.5;
  // asleep: embers under ash
  vec3 z=mix(vec3(.010,.008,.018),vec3(.085,.022,.040),smoothstep(.42,.72,h))+ambient(G,normalize(uSunP-vW))*.05+uAir*(.05+.20*uHum)*pow(1.-ndv,3.4);
  float n=VOL(P*.9+.2).r*.65+VOL(P*3.1).g*.35,d=acos(clamp(dot(P,uDir),-1.,1.))/3.14159+(n-.5)*.34,front=uWake*1.36-.18,on=1.-smoothstep(front-.030,front+.004,d);
  c=mix(z,c,on)+exp(-pow((d-front)/.026,2.))*step(.002,uWake)*(1.-step(.999,uWake))*(uAir*1.8+vec3(.5,.25,.5));
  SOLID(deep(c,vW));
}`;
// what stands around the limb: glow, streamers and loops of fire
const CORONA = `
uniform float uWake,uHum,uFlare;uniform vec3 uAir,uInk[4],uCtr,uSeed;varying vec2 vQ;varying float vA;
void main(){
  float r=length(vQ),o=max(r-1.,0.),a=atan(vQ.y,vQ.x);vec2 e=vQ/max(r,1e-3);
  float n=VOL(vec3(e*.7,r*.5-uT*.010)+uSeed*.21).g,rays=VOL(vec3(e*1.9,uT*.0035)+uSeed*.1).g;
  // loops: thin arcs that rise from the edge and fall back
  float fire=0.;
  for(int i=0;i<3;i++){float k=float(i);vec2 w=e*(2.1+k*1.3);float where=VOL(vec3(w*.6,k*.37+uT*.0016)+uSeed*.3).r,tall=smoothstep(.56,.74,where)*(.10+.05*k);fire+=exp(-pow((o-tall*(.55+.45*VOL(vec3(w*3.1,uT*.006+k)).g))/(.006+.02*tall),2.))*smoothstep(.02,.07,tall)+smoothstep(tall,0.,o)*smoothstep(.02,.09,tall)*.30*VOL(vec3(e*9.,o*7.-uT*.03)).g;}
  vec3 c=(uInk[1]*exp(-o*9.)*(.5+1.6*smoothstep(.40,.75,n))+uInk[0]*2.*exp(-o*2.6)*.30*(.5+rays)+uInk[2]*fire*2.2+uInk[3]*exp(-o*22.)*.8)*(1.+uFlare*2.)*uWake*uWake;
  c+=uAir*exp(-o*10.)*(.018+.16*uHum)*(1.-uWake);
  gl_FragColor=vec4(c*smoothstep(.985,1.004,r)*(1.-smoothstep(1.9,2.4,r)),vA);
}`;

/** A star you can visit. spec: { radius, at, ink: [dark, middle, bright, white hot], pulse: seconds of one breath, flares } */
export function createStar(spec, { parent, awake }) {
  const R = spec.radius;
  const position = v3().copy(spec.at);
  const uniforms = {
    uInk: { value: spec.ink.map(linear) },
    uR: { value: R },
    uGrain: { value: spec.grain ?? 0.82 },
    uSeed: { value: v3(((spec.seed ?? 1) * 17) % 13, ((spec.seed ?? 1) * 7) % 11, 0) },
    uCtr: { value: position },
    uWake: { value: 0 },
    uHum: { value: 0 },
    uFlare: { value: 0 },
    uDir: { value: v3(0, 1, 0) },
    uAir: { value: linear(spec.glow ?? spec.ink[1]) },
  };
  const holder = new THREE.Group();
  holder.position.copy(position);
  parent.add(holder);
  const ball = add(
    new THREE.Mesh(
      new THREE.SphereGeometry(R, 160, 112),
      createMaterial({
        uniforms,
        vs: 'varying vec3 vP,vW;void main(){vP=position;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fs: SURFACE,
      }),
    ),
    0,
    holder,
  );
  const corona = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      createMaterial({
        ...GLOW,
        uniforms,
        vs: `uniform float uR;uniform vec3 uCtr;varying vec2 vQ;varying float vA;void main(){
  vec3 o=uCtr-cameraPosition;float d=length(o),r=uR/sqrt(max(.02,1.-uR*uR/(d*d)));vQ=position.xy*2.4;vec4 p=viewMatrix*vec4(uCtr,1.);p.xy+=vQ*r;vA=smoothstep(1.01,1.25,d/uR);gl_Position=projectionMatrix*p;}`,
        fs: CORONA,
      }),
    ),
    5,
    parent,
  );
  const inverse = new THREE.Quaternion();
  let asleep = !awake;
  let angle = 0;
  const body = {
    id: spec.id,
    name: spec.name,
    index: 0,
    position,
    radius: R,
    kind: 'star',
    air: uniforms.uAir.value,
    gloss: spec.line ?? '',
    facts: spec.facts ?? [],
    main: !!spec.main,
    sleeps: spec.sleeps !== false,
    wake: awake ? 1 : 0,
    awake,
    hum: 0,
    wakeFrom: v3(0, 1, 0),
    highest: 0,
    ring: null,
    spec,
    ground: () => 0,
    stream() {},
    async finish() {},
    update(dt, eye, time) {
      angle += (2.2 / R) * dt;
      holder.rotation.set((spec.tilt ?? 7) * (PI / 180), angle, 0);
      holder.updateMatrixWorld();
      if (body.wake <= 0) asleep = true;
      else if (asleep) {
        uniforms.uDir.value.copy(body.wakeFrom).applyQuaternion(inverse.copy(holder.quaternion).invert()).normalize();
        asleep = false;
      }
      uniforms.uWake.value = body.sleeps ? body.wake : 1;
      uniforms.uHum.value = body.hum;
      if (spec.pulse) holder.scale.setScalar(1 + 0.012 * sin((time * 2 * PI) / spec.pulse));
      // a flare star: quiet for a while, then up at once and slowly down again
      if (spec.flares) {
        const since = time % spec.flares;
        const small = (time * 1.7 + 3) % (spec.flares * 0.6);
        uniforms.uFlare.value = max(since < 0.35 ? since / 0.35 : exp(-(since - 0.35) * 0.55), 0.3 * exp(-small * 1.4));
      }
    },
    dispose() {
      for (const mesh of [ball, corona]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      parent.remove(holder, corona);
    },
  };
  return body;
}

/** light and sky colours of a voyage, for all shaders */
export function setLight({ position, light, tint, haze }) {
  shared.uSunP.value.copy(position);
  shared.uSunlight.value.copy(light);
  shared.uTint.value.copy(tint);
  shared.uHaze.value = haze;
}
