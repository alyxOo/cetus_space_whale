// What a geyser or a volcano throws up in single pieces: water, lava, sparks and grains of dust. The graphics card works out where each of them is from the
// moment at which it flew off, so nothing has to be counted here. Steam and ash are clouds, see render/plumes.js.
// Only the closest vents are drawn, each of them on a stage of its own.
import { Mesh, Vector3 } from 'three';
import { clamp, damp, sin, smoothstep, UP } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { add, createMaterial, instanced, quad, VEIL } from '../../render/material.js';
import { byTier } from '../../render/stage.js';

const SWELLS = 0.7; // seconds until it blows with all its power, and
const FADES = 2.5; // in which it dies down
const KINDS = ['geyser', 'volcano', 'sparks', 'whirl']; // as the shader counts them
const CHANGES = 3; // how quickly a stage empties before somebody else gets it, as a rate per second
const LOYAL = 0.75; // it stays with whom it has until another one is so much closer

/** how strongly it blows at time t, 0..1. idle: what is left while it rests. The same stands in the shader */
export function powerAt({ began, lasts, idle }, t) {
  const since = t - began;
  if (since < 0 || since > lasts) return idle;
  const dying = lasts === Infinity ? 0 : smoothstep(lasts - FADES, lasts, since);
  return Math.max(idle, smoothstep(0, SWELLS, since) * (1 - dying) * (0.8 + 0.2 * sin(t * 5.3) * sin(t * 2.1 + 1)));
}

const vertex = `
attribute vec4 aDice;
uniform float uBegan,uLasts,uHigh,uWide,uKind,uIdle,uAiry,uShow;uniform vec3 uMatter,uGlow;
varying vec2 vQ;varying vec4 vC;varying vec3 vShade;varying float vDay;
float power(float born){
  float since=born-uBegan;
  if(since<0.||since>uLasts)return uIdle;
  return max(uIdle,
    smoothstep(0.,${SWELLS.toFixed(1)},since)*(uLasts>1e6?1.:1.-smoothstep(uLasts-${FADES.toFixed(1)},uLasts,since))
      *(.8+.2*sin(born*5.3)*sin(born*2.1+1.)));
}
void main(){
  bool isFire=uKind>.5&&uKind<1.5,isSpark=uKind>1.5&&uKind<2.5;
  // it flies like a stone: up in \`up\` seconds, and down again
  float up=1.1+uHigh*.0065,g=2.*uHigh/(up*up),lives=up*2.15,u=uT/lives+aDice.x*7.,age=fract(u)*lives,own=aDice.z,p=power(uT-age),size,a=1.,old=age/lives;
  vec4 d=fract(aDice+floor(u)*vec4(.61803,.41421,.73205,.23607));
  vec3 at,fast;
  if(uKind>2.5){ // grains that run round in a whirl
    float h=fract(aDice.y+uT*(.05+.09*own)),y=h*uHigh,r=uWide*.45+uHigh*(.020+.17*pow(h,1.7))*(.55+.7*own),
      spin=aDice.x*6.28319+uT*(3.4/(.55+r/(uWide+uHigh*.1)));
    vec2 lean=vec2(sin(uT*.50+h*3.1),cos(uT*.43+h*2.7))*y*.13;
    at=vec3(cos(spin)*r+lean.x,y,sin(spin)*r+lean.y);fast=vec3(-sin(spin),.2,cos(spin))*36.;
    p=power(uT);size=uHigh*(.0016+.0022*own);a=.8*smoothstep(0.,.05,h)*(1.-smoothstep(.62,1.,h))*smoothstep(0.,.3,p);
  }else{
    float turn=d.x*6.28319,
      lean=isFire?(uAiry>.5?.06+.36*d.z:.10+.55*d.z):isSpark?.05+.26*d.z:uAiry>.5?.02+.15*d.z*d.z:.04+.20*d.z,
      v=2.*uHigh/up*sqrt(p)*(.34+.66*sqrt(d.y));
    vec3 way=normalize(vec3(cos(turn)*lean,1.,sin(turn)*lean));
    at=vec3(cos(turn),0.,sin(turn))*uWide*.45*d.z+way*v*age-vec3(0.,.5*g*age*age,0.);fast=way*v-vec3(0.,g*age,0.);
    size=uHigh*(isFire?.0082:isSpark?.0056:.0027)*(.45+own);
    a=step(-uWide*.4,at.y)*smoothstep(0.,.02,p)*(1.-smoothstep(.86,1.,old));
  }
  vec4 m=modelViewMatrix*vec4(at,1.);
  // what is finer than a pixel gets fainter instead of sparkling
  float least=-m.z*(isFire||isSpark?.0016:.0010);a*=clamp(size/least,0.,1.);size=max(size,least);
  vec2 seen=(modelViewMatrix*vec4(fast,0.)).xy;float blur=length(seen)+.001;seen/=blur;
  vQ=position.xy;m.xy+=(seen*vQ.y*(1.+blur*(isFire?.020:.045))+vec2(seen.y,-seen.x)*vQ.x)*size*step(.002,a);
  gl_Position=projectionMatrix*m;
  vec3 L=normalize(uSunP-modelMatrix[3].xyz),V=normalize((modelMatrix*vec4(at,1.)).xyz-cameraPosition);
  vDay=smoothstep(-.12,.22,dot(normalize(modelMatrix[1].xyz),L))*(.8+2.6*pow(max(dot(V,L),0.),6.));
  // water glimmers in the light of what comes from below, and lava cools from white to a dark red
  vec3 c=uGlow*exp(-max(at.y,0.)/(uHigh*.14))*.9;vShade=uMatter;
  if(isFire){
    float t=old*(1.05+.5*own);
    c=mix(mix(vec3(13.,7.,2.4),uGlow*7.,smoothstep(0.,.30,t)),uGlow*uGlow*vec3(1.1,.5,.4),smoothstep(.30,1.,t));
    vShade=vec3(.02);
  }
  if(isSpark){c=mix(uGlow,vec3(1.),.16*own)*(2.6+6.*pow(.5+.5*sin(uT*9.+own*60.),6.))*(1.-old*.8);vShade=vec3(0.);}
  vC=vec4(c,a*uShow*smoothstep(uSize,6.*uSize,-m.z));
}`;

const fragment = `
varying vec2 vQ;varying vec4 vC;varying vec3 vShade;varying float vDay;
void main(){
  float r=dot(vQ,vQ);if(r>1.)discard;
  gl_FragColor=vec4(vShade*(uSunlight*vDay+vec3(.13,.15,.24))+vC.rgb,vC.a*(1.-smoothstep(.10,1.,r)));
}`;

function createStage(geometry, parent) {
  const uniforms = {
    uBegan: { value: 0 },
    uLasts: { value: 0 },
    uHigh: { value: 1 },
    uWide: { value: 1 },
    uKind: { value: 0 },
    uIdle: { value: 0 },
    uAiry: { value: 1 },
    uShow: { value: 0 },
    uMatter: { value: new Vector3() },
    uGlow: { value: new Vector3() },
  };
  const material = createMaterial({ ...VEIL, uniforms, vs: vertex, fs: fragment });
  const mesh = add(new Mesh(geometry, material), 4, parent);
  mesh.visible = false;
  let vent = null;
  return {
    get vent() {
      return vent;
    },
    /** wanted: whose stage it is to be, or null */
    update(dt, wanted) {
      const show = uniforms.uShow;
      show.value = vent === wanted ? damp(show.value, wanted ? 1 : 0, CHANGES, dt) : show.value - dt * CHANGES;
      if (vent !== wanted && show.value <= 0) {
        vent = wanted;
        show.value = 0;
      }
      mesh.visible = !!vent && show.value > 0.001;
      if (!vent) return;
      mesh.position.copy(vent.place);
      mesh.quaternion.setFromUnitVectors(UP, vent.up);
      uniforms.uBegan.value = clamp(vent.began, -1e4, 1e9);
      uniforms.uLasts.value = clamp(vent.lasts, 0, 1e9);
      uniforms.uHigh.value = vent.high;
      uniforms.uWide.value = vent.wide;
      uniforms.uKind.value = KINDS.indexOf(vent.kind);
      uniforms.uIdle.value = vent.idle;
      uniforms.uAiry.value = vent.isAiry ? 1 : 0;
      uniforms.uMatter.value.copy(vent.matter);
      uniforms.uGlow.value.copy(vent.glow);
    },
    dispose() {
      mesh.removeFromParent();
      material.dispose();
    },
  };
}

/** parent: the group of the voyage */
export function createPlumes(parent) {
  const pieces = byTier(220, 420, 700);
  const random = createRandom(31);
  const geometry = quad();
  geometry.setAttribute('aDice', instanced(Float32Array.from({ length: pieces * 4 }, random), 4));
  geometry.instanceCount = pieces;
  const stages = Array.from({ length: byTier(2, 3, 4) }, () => createStage(geometry, parent));

  return {
    /** list: the vents around, see ../vents.js. The closest ones get a stage, those that blow before those that rest */
    update(dt, list, eye) {
      const far = (vent) => {
        const isKept = stages.some((stage) => stage.vent === vent);
        return vent.place.distanceTo(eye) * (vent.power > vent.idle * 1.5 ? 0.4 : 1) * (isKept ? LOYAL : 1);
      };
      const wanted = list
        .map((vent) => ({ vent, distance: far(vent) }))
        .sort((x, y) => x.distance - y.distance)
        .slice(0, stages.length)
        .map(({ vent }) => vent);
      const missing = wanted.filter((vent) => stages.every((stage) => stage.vent !== vent));
      for (const stage of stages) stage.update(dt, wanted.includes(stage.vent) ? stage.vent : (missing.shift() ?? null));
    },
    dispose() {
      for (const stage of stages) stage.dispose();
      geometry.dispose();
    },
  };
}
