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
uniform mat4 modelMatrix;uniform float uWake,uHum,uR,uFlare,uGrain,uCalm;uniform vec3 uDir,uAir,uInk[4],uSeed;varying vec3 vP,vW;
// slow convection: big cells made of small ones. x: how hot, y: how much of a spot
vec2 boil(vec3 P,float close,float nearer){
  vec3 q=P*uGrain+uSeed*.137;
  // the coarse layers bend each other, so that the block of noise never shows its repetition
  float z=VOL(P*.37+uSeed*.2).r,a=VOL(q*.71+z*.6+vec3(0.,uT*.0030,0.)).r,b=VOL(q*2.7+a*.5+vec3(uT*.0045,0.,0.)).g,c=VOL(q*8.1+b*.4-vec3(0.,uT*.007,0.)).g,d=VOL(q*27.+c*.5+vec3(uT*.011,0.,0.)).g,e=VOL(q*83.+d*.4-vec3(0.,0.,uT*.017)).g;
  c=mix(.5,c,nearer*.55+.45); // from afar the small cells melt together
  float h=mix(a*.50+b*.30+c*.18,.10+a*.16+b*.20+c*.52,uCalm)+(d-.5)*mix(.13,.30,uCalm)*nearer+(e-.5)*mix(.10,.22,uCalm)*close+.01;
  float s=VOL(P*.83+uSeed*.31+vec3(uT*.0006,0.,0.)).r+.26*(VOL(P*3.7+uSeed*.2).g-.5)+.10*(c-.5),spot=smoothstep(.70,.79,s)*(1.-smoothstep(.45,.75,abs(P.y)));
  return vec2(h,spot);
}
void main(){
  vec3 P=normalize(vP),G=normalize(mat3(modelMatrix)*P),E=cameraPosition-vW;float far=length(E);vec3 V=E/far;
  float ndv=clamp(dot(G,V),0.,1.),nearer=1.-smoothstep(uR*.2,uR*1.8,far),close=1.-smoothstep(uR*.03,uR*.35,far);
  vec2 k=boil(P,close,nearer);float h=k.x;
  vec3 c=mix(mix(uInk[0],uInk[1],smoothstep(.34,.52,h)),uInk[2],smoothstep(.50,.72,h))*mix(mix(.8,1.7,uCalm),mix(3.6,3.,uCalm),smoothstep(.36,.68,h));
  c*=mix(vec3(1.),vec3(.16,.09,.08),k.y);c+=uInk[2]*smoothstep(.02,.4,k.y)*(1.-k.y)*1.4; // spots with a bright edge
  c*=mix(vec3(.34,.19,.12),vec3(1.),pow(ndv,.55)); // darker and redder toward the limb
  c*=1.+uFlare*2.2*smoothstep(.35,.0,acos(clamp(dot(P,normalize(vec3(.3,.25,.9))),-1.,1.)))+uFlare*.5;
  // asleep: embers under ash
  vec3 z=mix(vec3(.010,.008,.018),vec3(.085,.022,.040),smoothstep(.42,.72,h))+ambient(G,normalize(uSunP-vW))*.05+uAir*(.05+.20*uHum)*pow(1.-ndv,3.4);
  float n=VOL(P*.9+.2).r*.65+VOL(P*3.1).g*.35,d=acos(clamp(dot(P,uDir),-1.,1.))/3.14159+(n-.5)*.34,front=uWake*1.36-.18,on=1.-smoothstep(front-.030,front+.004,d);
  c=mix(z,c,on)+exp(-pow((d-front)/.026,2.))*step(.002,uWake)*(1.-step(.999,uWake))*(uAir*1.8+vec3(.5,.25,.5));
  SOLID(deep(c,vW));
}`;
// What stands around the star. Seen along a ray only its closest point to the star matters: how high it is and above which place
const CORONA = `
uniform float uWake,uHum,uFlare,uR,uCalm;uniform vec3 uAir,uInk[4],uCtr,uSeed;varying vec3 vW;
void main(){
  vec3 d=normalize(vW-cameraPosition),eye=(cameraPosition-uCtr)/uR,p=eye+d*max(0.,-dot(eye,d));
  float r=length(p),o=max(r-1.,0.);vec3 e=p/max(r,1e-3);
  float n=VOL(e*.55+vec3(0.,uT*.0025,0.)+uSeed*.21).r,rays=VOL(e*1.7+vec3(uT*.0012)+uSeed*.1).g,fine=VOL(e*4.3+o*.35-uT*.004).g;
  // tongues of fire: where the ground is stirred they rise, soft at the tip
  float stirred=smoothstep(.50,.72,VOL(e*1.1+uSeed*.3+uT*.0009).r),tall=.012+(.05+.11*stirred)*smoothstep(.35,.75,fine);
  float fire=smoothstep(tall,tall*.25,o)*(.35+.9*smoothstep(.40,.65,VOL(e*9.+vec3(0.,0.,o*3.-uT*.02)).g))*(.25+stirred);
  vec3 c=(uInk[1]*exp(-o*11.)*(.35+1.1*smoothstep(.35,.7,n))+uInk[0]*2.2*exp(-o*3.2)*.30*(.35+1.1*rays)+mix(uInk[1],uInk[2],.35)*fire*1.9*mix(1.,.6,uCalm)+uInk[3]*exp(-o*30.)*.6)*(1.+uFlare*2.)*uWake*uWake;
  c+=uAir*exp(-o*10.)*(.018+.16*uHum)*(1.-uWake);
  gl_FragColor=vec4(c*(1.-smoothstep(.9,1.35,o)),1.);
}`;

/** A star you can visit. spec: { radius, at, ink: [dark, middle, bright, white hot], grain: size of the cells, calm: 0 churning giant, 1 like our Sun,
 * pulse: seconds of one breath, flares: seconds between two flares } */
export function createStar(spec, { parent, awake }) {
  const R = spec.radius;
  const position = v3().copy(spec.at);
  const uniforms = {
    uInk: { value: spec.ink.map(linear) },
    uR: { value: R },
    uGrain: { value: spec.grain ?? 0.82 },
    uCalm: { value: spec.calm ?? 0 },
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
      new THREE.SphereGeometry(R * 2.4, 48, 32),
      createMaterial({
        ...GLOW,
        uniforms,
        side: THREE.BackSide,
        vs: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fs: CORONA,
      }),
    ),
    5,
    parent,
  );
  corona.position.copy(position);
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
