// Real stars that you can swim to: a churning ground of light, a corona around it, and stars that breathe or flare.
import * as THREE from 'three';
import { damp, exp, linear, max, PI, sin, UP, v3 } from '../core/math.js';
import { add, createMaterial, GLOW } from '../render/material.js';
import { shared } from '../render/stage.js';
import { createRecord } from './bodies/record.js';
import { standOf, turningOf } from './bodies/spin.js';
import { createWaking } from './bodies/waking.js';

const TURNING = 2.2; // units a second at the equator, for all stars but our own, for which it is known how long it takes
const STAND = { tilt: 7, lean: 0 }; // degrees, for all stars but our own, whose axis is known
const BREATH = 0.012; // how much a pulsing star swells
const SWELLS = 0.7; // how quickly its flares rise in calm motion, as a rate per second. Otherwise they are there at once

const GROUND = {
  vs: 'varying vec3 vP,vW;void main(){vP=position;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fs: `
uniform mat4 modelMatrix;uniform float uWake,uHum,uR,uFlare,uGrain,uCalm;uniform vec3 uDir,uAir,uInk[4],uSeed;varying vec3 vP,vW;
// slow convection: big cells made of small ones. x: how hot, y: how much of a spot
vec2 boil(vec3 P,float close,float nearer){
  vec3 q=P*uGrain+uSeed*.137;
  // the coarse layers bend each other, so that the block of noise never shows its repetition
  float z=VOL(P*.37+uSeed*.2).r,a=VOL(q*.71+z*.6+vec3(0.,uT*.0030,0.)).r,b=VOL(q*2.7+a*.5+vec3(uT*.0045,0.,0.)).g,
    c=VOL(q*8.1+b*.4-vec3(0.,uT*.007,0.)).g,d=VOL(q*27.+c*.5+vec3(uT*.011,0.,0.)).g,
    e=VOL(q*83.+d*.4-vec3(0.,0.,uT*.017)).g;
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
  float n=VOL(P*.9+.2).r*.65+VOL(P*3.1).g*.35,d=acos(clamp(dot(P,uDir),-1.,1.))/3.14159+(n-.5)*.34,
    front=uWake*1.36-.18,on=1.-smoothstep(front-.030,front+.004,d);
  c=mix(z,c,on)+exp(-pow(abs((d-front)/.026),2.))*step(.002,uWake)*(1.-step(.999,uWake))*(uAir*1.8+vec3(.5,.25,.5));
  SOLID(deep(c,vW));
}`,
};
// What stands around the star. Seen along a ray only its closest point to the star matters: how high it is and above which place
const CORONA = {
  vs: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fs: `
uniform float uWake,uHum,uFlare,uR,uCalm;uniform vec3 uAir,uInk[4],uCtr,uSeed;varying vec3 vW;
void main(){
  vec3 d=normalize(vW-cameraPosition),eye=(cameraPosition-uCtr)/uR,p=eye+d*max(0.,-dot(eye,d));
  float r=length(p),o=max(r-1.,0.);vec3 e=p/max(r,1e-3);
  float n=VOL(e*.55+vec3(0.,uT*.0025,0.)+uSeed*.21).r,rays=VOL(e*1.7+vec3(uT*.0012)+uSeed*.1).g,fine=VOL(e*4.3+o*.35-uT*.004).g;
  // tongues of fire: where the ground is stirred they rise, soft at the tip
  float stirred=smoothstep(.50,.72,VOL(e*1.1+uSeed*.3+uT*.0009).r),tall=.012+(.05+.11*stirred)*smoothstep(.35,.75,fine);
  float fire=smoothstep(tall,tall*.25,o)*(.35+.9*smoothstep(.40,.65,VOL(e*9.+vec3(0.,0.,o*3.-uT*.02)).g))*(.25+stirred);
  vec3 c=(uInk[1]*exp(-o*11.)*(.35+1.1*smoothstep(.35,.7,n))+uInk[0]*2.2*exp(-o*3.2)*.30*(.35+1.1*rays)
    +mix(uInk[1],uInk[2],.35)*fire*1.9*mix(1.,.6,uCalm)+uInk[3]*exp(-o*30.)*.6)
    *(1.+uFlare*2.)*uWake*uWake;
  c+=uAir*exp(-o*10.)*(.018+.16*uHum)*(1.-uWake);
  gl_FragColor=vec4(c*(1.-smoothstep(.9,1.35,o)),1.);
}`,
};

/** how bright a flare star is right now: quiet for a while, then up at once and slowly down again. every: seconds between two flares */
function flareAt(time, every) {
  const since = time % every;
  const small = (time * 1.7 + 3) % (every * 0.6);
  return max(since < 0.35 ? since / 0.35 : exp(-(since - 0.35) * 0.55), 0.3 * exp(-small * 1.4));
}

/**
 * spec: its description in data/voyages.js with { ink: [dark, middle, bright, white hot], grain: size of the cells, calm: 0 churning giant, 1 like our Sun,
 * pulse: seconds of one breath, flares: seconds between two flares }. parent: the group it is added to. awake: nobody has to wake it any more
 */
export function createStar(spec, { parent, awake }) {
  const { ink, seed = 1, grain = 0.82, calm = 0, glow = ink[1], pulse, flares } = spec;
  const record = createRecord(spec, { air: linear(glow), awake });
  const { position, radius } = record;
  const waking = createWaking(record);
  const flare = { value: 0 };
  const uniforms = {
    ...waking.uniforms,
    uInk: { value: ink.map(linear) },
    uR: { value: radius },
    uGrain: { value: grain },
    uCalm: { value: calm },
    uSeed: { value: v3((seed * 17) % 13, (seed * 7) % 11, 0) },
    uCtr: { value: position },
    uFlare: flare,
    uAir: { value: record.air },
  };
  const holder = new THREE.Group();
  holder.position.copy(position);
  parent.add(holder);
  const ball = add(new THREE.Mesh(new THREE.SphereGeometry(radius, 160, 112), createMaterial({ uniforms, ...GROUND })), 0, holder);
  const corona = add(
    new THREE.Mesh(new THREE.SphereGeometry(radius * 2.4, 48, 32), createMaterial({ ...GLOW, uniforms, side: THREE.BackSide, ...CORONA })),
    5,
    parent,
  );
  corona.position.copy(position);
  const stand = standOf({ ...STAND, ...spec });
  const speed = spec.turnsIn ? turningOf(spec) : TURNING / radius;
  const turned = new THREE.Quaternion();
  let angle = 0;
  return Object.assign(record, {
    kind: 'star',
    ground: () => 0,
    exactGround: () => 0,
    floor: () => 0,
    exactFloor: () => 0,
    async paint() {},
    stream() {},
    async finish() {},
    update(dt, eye, time) {
      angle += speed * dt;
      holder.quaternion.copy(stand).multiply(turned.setFromAxisAngle(UP, angle));
      holder.updateMatrixWorld();
      waking.update(holder.quaternion);
      if (pulse) holder.scale.setScalar(1 + BREATH * sin((time * 2 * PI) / pulse));
      if (flares) flare.value = shared.uStill.value ? damp(flare.value, flareAt(time, flares), SWELLS, dt) : flareAt(time, flares);
    },
    dispose() {
      for (const mesh of [ball, corona]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      parent.remove(holder, corona);
    },
  });
}
