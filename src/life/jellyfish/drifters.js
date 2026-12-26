// The drifters with a bell, all eight kinds: they pump, trail their threads, swim along an axis that wanders, and make way for whoever swims past.
import * as THREE from 'three';
import { ceil, clamp, cos, exp, floor, max, min, sin, UP, v3 } from '../../core/math.js';
import { add, instanced } from '../../render/material.js';
import { byTier } from '../../render/stage.js';
import { createBody } from './body.js';
import { KINDS } from './kinds.js';
import { createLight } from './light.js';
import { SIGHT, upAt } from './places.js';

/** @typedef {ReturnType<typeof createDrifter>} Drifter */

const SEEN = SIGHT * 1.6; // units, up to here they are drawn
const SWARM = 10; // so many keep together, of the kinds that come in swarms

// aA: place and size, aB: phase, hue, nothing, how excited it is, aD: its axis
const VERTEX = `
  attribute vec4 aK,aA,aB,aD;
  uniform float uBeat2,uPump,uSway,uThin;
  varying vec4 vK;
  varying vec3 vW,vN;
  varying vec2 vH;
  varying float vFar;
  float pulse(float t){
    float k=fract(t);
    return k<.35?sin(k/.35*1.5708):.5+.5*cos((k-.35)/.65*3.14159);
  }
  void main(){
    float R=aA.w,t=uT*uBeat2*(1.15-.3*aB.y)+aB.x,q=pulse(t),late=pulse(t-.12),far=distance(aA.xyz,uEye),part=aK.x,u=aK.y;
    vec3 A=normalize(aD.xyz),X=normalize(cross(A,vec3(.31,.2,.93))),Z=cross(X,A);
    mat3 B=mat3(X,A,Z);
    vec3 C=aA.xyz+A*R*.14*q;
    if(R*1200./far<.6){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 p=position,n=normal,w;
    if(part>.5&&part<2.5&&abs(aK.w)<1.5){
      // threads: a line that trails, always turned to the eye
      float v=aK.z,root=position.x*(1.-uPump*.9*late),len=position.z;
      vec3 at[2];
      for(int i=0;i<2;i++){
        float k=u+float(i)*.03,s=k*len;
        float g=uSway*(.25+s*.22);
        at[i]=vec3(cos(v)*root,position.y+.10*q,sin(v)*root)*(1.-.12*k)+vec3(0.,-s*(1.+.06*late),0.)
          +vec3(sin(uT*.9-k*4.6+v*2.+aB.x*3.),0.,cos(uT*.8-k*4.1+v*3.+aB.x*5.))*g*k+vec3(cos(v),0.,sin(v))*.35*late*k*(1.-k);
      }
      vec3 a=C+B*(at[0]*R),b=C+B*(at[1]*R),d=normalize(b-a),e=normalize(cross(d,a-uEye)+1e-5);
      float wide=part<1.5?.085+.035*sin(u*13.+v*9.+uT*.7)-.05*u:uThin*(1.-.5*u);
      w=a+e*aK.w*max(wide*R,far*.00045);
      vN=e;
    }else{
      float e=pow(clamp(u,0.,1.),2.);
      if(part<.5||part>2.5){p.xz*=1.-uPump*q*(part<.5?e:.35);p.y+=uPump*(.62*q*(1.-u)-.42*q*e)*(part<.5?1.:.6);}
      else{
        float f=sin(uT*uBeat2*6.2832+aB.x*6.)*(.25+.75*u);
        float x=p.x;
        p.x=x*cos(f*.9*u);
        p.z=abs(x)*sin(f*.9);
        n=normalize(vec3(-sign(x)*sin(f*.9),0.,cos(f*.9)));
      } // wings
      w=C+B*(p*R);
      vN=B*n;
    }
    vW=(modelMatrix*vec4(w,1.)).xyz;
    vK=vec4(part,u,aK.z,aK.w);
    vH=vec2(aB.y,clamp(aB.w+answer((modelMatrix*vec4(aA.xyz,1.)).xyz),0.,1.));
    vFar=exp(-far*.0011)*smoothstep(1.5,10.,distance(w,uEye));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);
  }`;

const p = v3();
const q = v3();
const turn = new THREE.Quaternion();

function createDrifter(name, kind, i, random) {
  return {
    name,
    kind,
    swarm: kind.swarm ? floor(i / SWARM) : -1,
    position: v3(0, -1e7, 0),
    axis: v3(random.span(-1, 1) * kind.lean, 1, random.span(-1, 1) * kind.lean).normalize(),
    drift: v3(), // pushed aside, units a second
    radius: random.span(...kind.radius),
    phase: random() * 9,
    hue: random(),
    wake: 0, // 0..1, how excited it is
    home: null, // the cloud or world where it lives
    clock: random() * 60,
  };
}

/** all of one kind, drawn with one mesh */
function createShoal(name, kind, random, call, parent) {
  const count = ceil(kind.many * byTier(0.6, 1, 1.4));
  const body = createBody();
  kind.build(body);
  const geometry = body.finish();
  const [places, lives, axes] = ['aA', 'aB', 'aD'].map((label) => {
    const data = instanced(count * 4, 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(label, data);
    return data;
  });
  geometry.instanceCount = 0;
  const uniforms = {
    ...call,
    uBeat2: { value: kind.beat },
    uPump: { value: kind.pump },
    uSway: { value: kind.sway },
    uThin: { value: kind.thin },
  };
  const mesh = add(createLight(geometry, { vs: VERTEX, glow: kind.glow, uniforms }), 6, parent);
  mesh.visible = false;
  const list = Array.from({ length: count }, (_, i) => createDrifter(name, kind, i, random));
  return { list, mesh, geometry, places, lives, axes };
}

/** its axis wanders about the way up, and it swims along it. Below a world that way is not +y, or it would swim into the ground */
function swim(jelly, dt) {
  const { kind } = jelly;
  jelly.clock += dt;
  const t = jelly.clock * 0.13 + jelly.phase;
  q.set(sin(t) * kind.lean, 1, cos(t * 0.83) * kind.lean).normalize();
  q.applyQuaternion(turn.setFromUnitVectors(UP, upAt(jelly.position, jelly.home, p)));
  jelly.axis.lerp(q, 1 - exp(-dt * 0.25)).normalize();
  jelly.drift.multiplyScalar(exp(-dt * 0.8));
  jelly.position
    .addScaledVector(jelly.axis, kind.speed * dt * (0.4 + 0.6 * sin(jelly.clock * 0.05 + jelly.phase)))
    .addScaledVector(jelly.drift, dt);
  jelly.wake = max(0, jelly.wake - dt * 0.35);
}

/** whoever swims past pushes it aside and wakes its light */
function makeWay(jelly, body, dt) {
  const room = max(body.girth, body.depth) * 1.7 + jelly.radius;
  p.copy(jelly.position).sub(body.position);
  const along = clamp(p.dot(body.forward), -0.5 * body.length, 0.45 * body.length);
  p.addScaledVector(body.forward, -along);
  const gap = p.length();
  if (gap > room * 1.8 || gap < 1e-3) return;
  jelly.wake = min(1, jelly.wake + dt * 4);
  if (gap < room) jelly.drift.addScaledVector(p, ((room - gap) * 5 * dt) / gap);
}

/**
 * call: see createCall() in light.js. Returns { list, leaderOf(jelly), update(dt, eye, bodies), dispose() }
 */
export function createDrifters(random, call, parent) {
  const shoals = Object.entries(KINDS).map(([name, kind]) => createShoal(name, kind, random, call, parent));
  const list = shoals.flatMap((shoal) => shoal.list);
  const leaders = new Map(
    shoals.flatMap((shoal) => shoal.list.map((jelly) => [jelly, jelly.swarm < 0 ? jelly : shoal.list[jelly.swarm * SWARM]])),
  );
  return {
    list,
    /** the first of a swarm finds the place, the others gather round it. Whoever swims alone is its own leader */
    leaderOf: (jelly) => leaders.get(jelly),
    /** bodies: the large animals close to you */
    update(dt, eye, bodies) {
      for (const shoal of shoals) {
        const { mesh, geometry, places, lives, axes } = shoal;
        mesh.position.copy(eye);
        let n = 0;
        for (const jelly of shoal.list) {
          jelly.home?.body?.own?.carry(jelly.position, dt); // its world turns, and it drifts along
          if (!jelly.home || jelly.position.distanceTo(eye) > SEEN) continue;
          swim(jelly, dt);
          for (const body of bodies) makeWay(jelly, body, dt);
          const { position, axis } = jelly;
          places.setXYZW(n, position.x - eye.x, position.y - eye.y, position.z - eye.z, jelly.radius);
          lives.setXYZW(n, jelly.phase, jelly.hue, 0, jelly.wake);
          axes.setXYZW(n, axis.x, axis.y, axis.z, 0);
          n++;
        }
        geometry.instanceCount = n;
        mesh.visible = n > 0;
        if (n) places.needsUpdate = lives.needsUpdate = axes.needsUpdate = true;
      }
    },
    dispose() {
      for (const { mesh } of shoals) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
