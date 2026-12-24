// Nine kinds of drifters after real ones, from the moon jelly to a siphonophore longer than ten whales. Bells pump in the vertex shader,
// tentacles trail behind them, and they light up when a song reaches them or somebody brushes past.
import * as THREE from 'three';
import { FLIGHT } from '../config.js';
import { ceil, clamp, cos, exp, floor, max, min, PI, pow, sin, smoothstep, TAU, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { add, attribute, createMaterial, GLOW, instanced } from '../render/material.js';
import { byTier } from '../render/stage.js';
import { gatheringPlace } from './shoals.js';

// parts of a body, as the shaders know them
const BELL = 0;
const ARM = 1; // ruffled mouth arms
const THREAD = 2; // tentacles
const ORGAN = 3; // stomach, gonads
const EYE = 4;

function builder() {
  const positions = [];
  const kinds = [];
  const index = [];
  const vertex = (x, y, z, part, u, v, s) => {
    positions.push(x, y, z);
    kinds.push(part, u, v, s);
    return positions.length / 3 - 1;
  };
  return {
    vertex,
    index,
    /** a bell of revolution: at(u, v) -> [radius, height], u from the top to the rim */
    bell(at, rings, sides, part = BELL, middle = [0, 0]) {
      const first = positions.length / 3;
      for (let i = 0; i <= rings; i++)
        for (let j = 0; j <= sides; j++) {
          const v = (j / sides) * TAU;
          const [r, y] = at(i / rings, v);
          vertex(middle[0] + cos(v) * r, y, middle[1] + sin(v) * r, part, i / rings, v, 0);
          if (i < rings && j < sides) {
            const k = first + i * (sides + 1) + j;
            index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1);
          }
        }
    },
    /** A thread that the shader turns to the eye. root: distance from the axis, height. The rest: how long it is */
    thread(v, root, height, long, steps, part = THREAD) {
      const first = positions.length / 3;
      for (let i = 0; i <= steps; i++)
        for (const s of [-1, 1]) {
          vertex(root, height, long, part, i / steps, v, s);
          if (i < steps && s < 0) {
            const k = first + i * 2;
            index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
          }
        }
    },
    finish() {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', attribute(positions, 3));
      g.setAttribute('aK', attribute(kinds, 4));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    },
  };
}
const fine = byTier(0.6, 0.85, 1);
const steps = (n) => max(3, ceil(n * fine));
const each = (n, action) => {
  for (let i = 0; i < n; i++) action((i / n) * TAU, i);
};
const dome =
  (high, far = 0.56) =>
  (u) => [sin(u * PI * far), high * cos(u * PI * far)];

/**
 * radius: smallest and largest bell in units. beat: pulses a second. pump: how far the bell closes. speed: units a second.
 * lean: how far the axis may tip over. many: share of all drifters. sway: how far the threads swing
 * glow: code for the colour c and the light a of each part. It knows part, u, v, s, rim (0 facing .. 1 edge), hue (0..1), wake (0..1 excited)
 */
const KINDS = {
  moon: {
    name: 'Moon jelly',
    radius: [2.2, 4.4],
    beat: 0.42,
    pump: 0.26,
    speed: 0.5,
    lean: 0.6,
    many: 10,
    sway: 0.16,
    thin: 0.012,
    build(b) {
      b.bell(
        (u, v) => {
          const [r, y] = dome(0.42)(u);
          return [r * (1 - 0.05 * pow(u, 8) * (0.5 + 0.5 * cos(v * 8))), y];
        },
        steps(16),
        steps(48),
      );
      // four horseshoes, the gonads
      each(4, (a) => {
        const mx = cos(a) * 0.36;
        const mz = sin(a) * 0.36;
        for (let i = 0; i < 18; i++) {
          const w = [i, i + 1].map((k) => a + PI + (k / 18 - 0.5) * TAU * 0.8);
          const k = w.map((g) => [0.13, 0.2].map((r) => b.vertex(mx + cos(g) * r, 0.24, mz + sin(g) * r, ORGAN, r, g, 0)));
          b.index.push(k[0][0], k[0][1], k[1][0], k[0][1], k[1][1], k[1][0]);
        }
      });
      each(4, (v) => b.thread(v + 0.4, 0.16, 0.1, 1.15, steps(22), ARM));
      each(floor(56 * fine), (v) => b.thread(v, 0.97, -0.06, 0.42, 5));
    },
    glow: `if(part<.5){c=mix(vec3(.38,.62,1.),vec3(.72,.55,1.),hue);a=.035+.50*rim+.10*pow(abs(cos(v*8.)),18.)*smoothstep(.25,.7,u)+.45*smoothstep(.955,.995,u);}
      else if(part>2.5){c=mix(vec3(1.,.22,.55),vec3(.62,.30,1.),hue);a=.55+.4*wake;}else if(part<1.5){c=vec3(.75,.70,1.);a=.16*(1.-u)*(.6+.4*sin(u*60.));}else{c=vec3(.6,.75,1.);a=.30*(1.-u);}`,
  },
  lion: {
    name: "Lion's mane jelly",
    radius: [5, 9.5],
    beat: 0.2,
    pump: 0.3,
    speed: 0.7,
    lean: 0.45,
    many: 4,
    sway: 0.42,
    thin: 0.011,
    build(b) {
      b.bell(
        (u, v) => {
          const [r, y] = dome(0.4)(u);
          return [
            r * (1 - 0.13 * pow(u, 5) * (0.5 + 0.5 * cos(v * 8)) - 0.05 * pow(u, 9) * (0.5 + 0.5 * cos(v * 32))),
            y - 0.05 * pow(u, 6) * cos(v * 16),
          ];
        },
        steps(20),
        steps(96),
      );
      each(14, (v, i) => b.thread(v, 0.12 + 0.16 * ((i * 5) % 3), 0.05, 2 + (i % 4) * 0.55, steps(22), ARM));
      // eight bundles of long threads
      each(8, (v) => {
        const n = floor(9 * fine) + 1;
        for (let i = 0; i < n; i++)
          b.thread(v + (i / (n - 1) - 0.5) * 0.5, 0.62 + 0.09 * (i % 3), -0.02, 6.5 + ((i * 7) % 5) * 1.3, steps(20));
      });
    },
    glow: `vec3 deepRed=mix(vec3(.85,.05,.07),vec3(.95,.12,.02),hue),gold=vec3(1.,.44,.12);if(part<.5){c=mix(deepRed,gold,smoothstep(.25,1.,u));a=.07+.42*rim+.30*pow(abs(cos(v*16.)),9.)*smoothstep(.25,.75,u)+.22*exp(-sq((u-.28)/.10));}
      else if(part<1.5){c=mix(deepRed*1.1,gold,u);a=.20*pow(1.-u,.7)*(.55+.45*sin(u*90.+v*7.));}else{c=mix(gold,vec3(1.,.75,.45),u);a=.26*pow(1.-u,1.1);}`,
  },
  box: {
    name: 'Box jelly',
    radius: [1.1, 1.9],
    beat: 1.5,
    pump: 0.2,
    speed: 5.5,
    lean: 1.5,
    many: 8,
    sway: 0.1,
    thin: 0.02,
    build(b) {
      const square = (v, n) => pow(pow(Math.abs(cos(v)), n) + pow(Math.abs(sin(v)), n), -1 / n);
      b.bell(
        (u, v) =>
          u < 0.32
            ? [0.74 * sin((u / 0.32) * PI * 0.5) * square(v, 2 + u * 9), 1.18 - 0.2 * pow(u / 0.32, 2.4)]
            : [square(v, 5) * (0.74 + 0.14 * smoothstep(0.32, 0.8, u) - 0.1 * smoothstep(0.92, 1, u)), 0.98 - ((u - 0.32) / 0.68) * 1.35],
        steps(16),
        steps(48),
      );
      each(4, (v) => {
        const a = v + PI / 4;
        for (let i = 0; i < 5; i++) b.thread(a + (i - 2) * 0.07, 1.16, -0.42, 3.4 + (i % 3) * 0.8, steps(16));
        // the foot from which the threads hang
        const x = cos(a);
        const z = sin(a);
        const k = [
          [0.92, -0.3, 0.05],
          [1.16, -0.44, 0.07],
          [0.9, -0.42, 0.05],
        ].flatMap(([r, y, w]) => [-1, 1].map((s) => b.vertex(x * r - z * s * w, y, z * r + x * s * w, ORGAN, 0.4, a, 0)));
        b.index.push(k[0], k[1], k[2], k[1], k[3], k[2], k[2], k[3], k[4], k[3], k[5], k[4]);
        // real eyes with lenses, one cluster on each side
        const ex = cos(v) * 0.9;
        const ez = sin(v) * 0.9;
        const m = b.vertex(ex * 1.05, -0.02, ez * 1.05, EYE, 0, v, 0);
        const ring = Array.from({ length: 7 }, (_, i) =>
          b.vertex(
            ex - (ez / 0.9) * cos((i / 6) * TAU) * 0.07,
            -0.02 + sin((i / 6) * TAU) * 0.07,
            ez + (ex / 0.9) * cos((i / 6) * TAU) * 0.07,
            EYE,
            1,
            v,
            0,
          ),
        );
        for (let i = 0; i < 6; i++) b.index.push(m, ring[i], ring[i + 1]);
      });
    },
    glow: `if(part<.5){float e=pow(abs(sin(v*2.)),14.);c=mix(vec3(.30,.72,1.),vec3(.55,.60,1.),hue);a=.03+.55*rim+.16*e*smoothstep(.1,.4,u)+.35*smoothstep(.97,1.,u);}
      else if(part>3.5){c=vec3(1.,.72,.35);a=1.5*(1.-u)*(1.-u)+.25;}else if(part>2.5){c=vec3(.5,.7,1.);a=.30;}else{c=mix(vec3(.45,.70,1.),vec3(.85,.55,1.),u);a=.42*pow(1.-u,.8)*(.65+.35*sin(u*110.));}`,
  },
  crystal: {
    name: 'Crystal jelly',
    radius: [2, 3.6],
    beat: 0.6,
    pump: 0.2,
    speed: 0.9,
    lean: 0.7,
    many: 8,
    sway: 0.24,
    thin: 0.007,
    build(b) {
      b.bell(dome(0.6, 0.53), steps(16), steps(64));
      b.bell((u) => [0.16 * (1 - u * 0.4) + 0.05 * sin(u * 9), 0.42 - u * 0.36], 6, 10, ORGAN);
      each(floor(44 * fine), (v, i) => b.thread(v, 0.985, 0, 1.9 + (i % 5) * 0.35, steps(12)));
    },
    glow: `vec3 green=vec3(.10,1.,.42);if(part<.5){c=mix(vec3(.45,.86,1.),vec3(.62,.76,1.),hue);float ribs=pow(abs(cos(v*36.)),34.)*smoothstep(.10,.22,u)*step(u,.97),edge=smoothstep(.93,.985,u);a=.022+.38*rim+.30*ribs;float beads=pow(.5+.5*cos(v*72.),2.);c=mix(c,green,edge);a+=edge*(.25+.75*beads)*(.55+2.2*wake+.25*sin(uT*1.3+v*3.));}
      else if(part>2.5){c=vec3(.7,.9,1.);a=.16;}else{c=mix(vec3(.55,.9,1.),green,.3);a=.22*(1.-u);}`,
  },
  crown: {
    name: 'Crown jelly',
    radius: [1.7, 3.2],
    beat: 0.5,
    pump: 0.24,
    speed: 0.8,
    lean: 0.8,
    many: 7,
    sway: 0.2,
    thin: 0.024,
    build(b) {
      b.bell(
        (u, v) => {
          const [r, y] = dome(0.66, 0.6)(u);
          return [
            r *
              (1 - 0.12 * exp(-(((u - 0.56) / 0.045) ** 2)) - 0.2 * smoothstep(0.86, 1, u) * (0.5 + 0.5 * cos(v * 20))) *
              (1 + 0.1 * smoothstep(0.6, 0.9, u)),
            y,
          ];
        },
        steps(24),
        steps(80),
      );
      b.bell((u) => [0.34 * sin(PI * (0.15 + 0.8 * u)), 0.2 - u * 0.62], 8, 14, ORGAN);
      each(20, (v) => b.thread(v, 0.98, -0.12, 1.5, steps(10)));
      b.thread(0.3, 0.98, -0.12, 6.5, steps(22)); // one of them is several times as long
    },
    // a ring of blue flashes runs round when it is touched: it calls larger hunters to help
    glow: `float ring=wake*pow(.5+.5*cos(v-uT*7.),6.)+.10*pow(.5+.5*cos(v+uT*.8+hue*6.),12.);if(part<.5){c=mix(vec3(.62,.012,.035),vec3(.52,.010,.12),hue);a=.13+.46*rim+.16*pow(abs(cos(v*10.)),6.)*smoothstep(.6,.75,u);a*=1.-.75*exp(-sq((u-.56)/.035));c=mix(c,vec3(.06,.42,1.),clamp(ring*smoothstep(.55,.8,u),0.,1.));a+=ring*1.9*smoothstep(.55,.8,u);}
      else if(part>2.5){c=vec3(.75,.02,.05);a=.34;}else{c=mix(vec3(.80,.05,.08),vec3(.25,.45,1.),clamp(ring*2.,0.,1.));a=.40*(1.-u*.8)+ring;}`,
  },
  comb: {
    name: 'Comb jelly',
    radius: [1.1, 2.3],
    beat: 0.05,
    pump: 0.02,
    speed: 1.6,
    lean: 1.2,
    many: 9,
    sway: 0.3,
    thin: 0.02,
    build(b) {
      b.bell((u, v) => [sin(u * PI) * (0.66 + 0.05 * cos(v * 8)), 1.05 * cos(u * PI)], steps(24), steps(48));
      b.bell((u) => [0.12 * sin(u * PI), 0.6 - u * 1.2], 8, 10, ORGAN);
      for (const v of [0, PI]) b.thread(v, 0.45, 0.1, 5.2, steps(24));
    },
    // rows of beating plates split the light into all colours. It is no light of their own
    glow: `if(part<.5){float row=abs(fract(v*8./6.28318+.5)-.5)*2.,on=smoothstep(.24,.07,row)*smoothstep(.10,.18,u)*smoothstep(.94,.84,u),wave=u*9.-uT*1.6+hue*5.+floor(v*8./6.28318+.5)*.13;vec3 rain=.5+.5*cos(6.28318*(wave*.42+vec3(0.,.33,.67)));
      c=mix(vec3(.55,.75,1.),rain,on);a=.022+.34*rim+on*(.30+.70*pow(.5+.5*sin(wave*30.),2.))*(1.+1.4*wake);}
      else if(part>2.5){c=vec3(.6,.75,1.);a=.12;}else{c=vec3(.95,.75,1.);a=.42*(1.-u)*(.35+.65*pow(.5+.5*sin(u*130.),3.));}`,
  },
  immortal: {
    name: 'Immortal jellyfish',
    radius: [0.34, 0.56],
    beat: 1.9,
    pump: 0.3,
    speed: 0.9,
    lean: 1,
    many: 30,
    swarm: true, // they come in swarms
    sway: 0.18,
    thin: 0.02,
    build(b) {
      b.bell((u) => [sin(u * PI * 0.52) * (1 - 0.1 * u), 1.05 * cos(u * PI * 0.5)], 9, 20);
      b.bell((u, v) => [(0.34 + 0.09 * cos(v * 4)) * sin(PI * (0.12 + 0.82 * u)), 0.66 - u * 0.6], 7, 16, ORGAN);
      each(18, (v, i) => b.thread(v, 0.9, 0, 1 + (i % 3) * 0.25, 5));
    },
    glow: `if(part<.5){c=vec3(.75,.88,1.);a=.03+.45*rim;}else if(part>2.5){c=mix(vec3(1.,.10,.05),vec3(1.,.30,.08),hue);a=.95+.8*wake;}else{c=vec3(1.,.85,.8);a=.45*(1.-u);}`,
  },
  angel: {
    name: 'Sea angel',
    radius: [0.5, 0.95],
    beat: 1.1,
    pump: 0,
    speed: 1.4,
    lean: 0.5,
    many: 10,
    swarm: true,
    sway: 0,
    thin: 0.02,
    build(b) {
      // a snail without a shell. Its foot has become a pair of wings
      b.bell(
        (u) => [0.36 * pow(sin(PI * (0.06 + 0.94 * u)), 0.8) * (1 - 0.35 * u) + 0.12 * exp(-(((u - 0.12) / 0.09) ** 2)), 1.05 - u * 2.1],
        16,
        14,
      );
      b.bell((u) => [0.17 * sin(PI * u), 0.35 - u * 0.75], 8, 10, ORGAN);
      for (const s of [-1, 1])
        for (let i = 0; i < 7; i++)
          for (let j = 0; j < 4; j++) {
            const at = (a, c) =>
              b.vertex(
                s * (0.16 + (a / 7) * 0.85),
                0.52 + (c / 4 - 0.5) * 0.5 * (1 - 0.65 * pow(a / 7, 1.6)) - 0.12 * (a / 7),
                0,
                ARM,
                a / 7,
                c / 4,
                s * 3,
              );
            const k = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
            b.index.push(k[0], k[1], k[2], k[0], k[2], k[3]);
          }
    },
    glow: `if(part<.5){c=mix(vec3(.55,.80,1.),vec3(.80,.72,1.),hue);a=.06+.55*rim;}else if(part>2.5){c=vec3(1.,.36,.10);a=.95+.8*wake;}else{c=vec3(.65,.88,1.);a=.16+.30*rim+.22*smoothstep(.75,1.,u);}`,
  },
};
export const JELLY_KINDS = [...Object.keys(KINDS), 'siphonophore'];
export const jellyName = (kind) => (kind === 'siphonophore' ? 'Siphonophore' : KINDS[kind].name);

const CALL = `uniform vec4 uCall;uniform float uCalled;
// light that answers a sound: it starts when the wave arrives and fades within seconds
float answer(vec3 p){float t=uT-uCall.w-distance(p,uCall.xyz)/${FLIGHT.soundSpeed.toFixed(1)};return uCalled*step(0.,t)*exp(-t*.75);}
`;
const VERTEX = `attribute vec4 aK,aA,aB,aD;uniform float uBeat2,uPump,uSway,uThin;varying vec4 vK;varying vec3 vW,vN;varying vec2 vH;varying float vFar;
float pulse(float t){float k=fract(t);return k<.35?sin(k/.35*1.5708):.5+.5*cos((k-.35)/.65*3.14159);}
void main(){float R=aA.w,t=uT*uBeat2*(1.15-.3*aB.y)+aB.x,q=pulse(t),late=pulse(t-.12),far=distance(aA.xyz,cameraPosition),part=aK.x,u=aK.y;
  vec3 A=normalize(aD.xyz),X=normalize(cross(A,vec3(.31,.2,.93))),Z=cross(X,A);mat3 B=mat3(X,A,Z);vec3 C=aA.xyz+A*R*.14*q;
  if(R*1200./far<.6){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=position,n=normal,w;
  if(part>.5&&part<2.5&&abs(aK.w)<1.5){ // threads: a line that trails, always turned to the eye
    float v=aK.z,root=position.x*(1.-uPump*.9*late),len=position.z;vec3 at[2];
    for(int i=0;i<2;i++){float k=u+float(i)*.03,s=k*len;float g=uSway*(.25+s*.22);
      at[i]=vec3(cos(v)*root,position.y+.10*q,sin(v)*root)*(1.-.12*k)+vec3(0.,-s*(1.+.06*late),0.)+vec3(sin(uT*.9-k*4.6+v*2.+aB.x*3.),0.,cos(uT*.8-k*4.1+v*3.+aB.x*5.))*g*k+vec3(cos(v),0.,sin(v))*.35*late*k*(1.-k);}
    vec3 a=C+B*(at[0]*R),b=C+B*(at[1]*R),d=normalize(b-a),e=normalize(cross(d,a-cameraPosition)+1e-5);float wide=part<1.5?.085+.035*sin(u*13.+v*9.+uT*.7)-.05*u:uThin*(1.-.5*u);
    w=a+e*aK.w*max(wide*R,far*.00045);vN=e;
  }else{float e=pow(clamp(u,0.,1.),2.);
    if(part<.5||part>2.5){p.xz*=1.-uPump*q*(part<.5?e:.35);p.y+=uPump*(.62*q*(1.-u)-.42*q*e)*(part<.5?1.:.6);}
    else{float f=sin(uT*uBeat2*6.2832+aB.x*6.)*(.25+.75*u);float x=p.x;p.x=x*cos(f*.9*u);p.z=abs(x)*sin(f*.9);n=normalize(vec3(-sign(x)*sin(f*.9),0.,cos(f*.9)));} // wings
    w=C+B*(p*R);vN=B*n;}
  vW=w;vK=vec4(part,u,aK.z,aK.w);vH=vec2(aB.y,clamp(aB.w+answer(aA.xyz),0.,1.));vFar=exp(-far*.0011)*smoothstep(1.5,10.,distance(w,cameraPosition));
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);}`;

const SIPHON_VERTEX = `attribute vec4 aK;attribute vec2 aI;uniform vec4 uChain;uniform vec3 uAlong;uniform float uLong,uWake;varying vec4 vK;varying vec3 vW,vN;varying vec2 vH;varying float vFar;
// the stem: a long lazy line that never stops winding
vec3 stem(float s){vec3 F=uAlong,S=normalize(cross(vec3(0.,1.,0.),F)+1e-4),U=cross(F,S);float x=(s-.5)*uLong,k=uChain.w;return uChain.xyz+F*x*(.80+.1*sin(k))+S*(sin(s*6.2+uT*.10+k)*uLong*.105+sin(s*15.-uT*.17)*uLong*.013)+U*(cos(s*4.9-uT*.08+k*2.)*uLong*.085+cos(s*17.+uT*.21)*uLong*.010);}
void main(){float s=aI.x,front=step(s,.10),part=aK.x,u=aK.y;vec3 o=stem(s),d=normalize(stem(s+.004)-o),X=normalize(cross(d,vec3(.3,1.,.2))),Y=cross(d,X);float a=aI.y*6.2832*(front>.5?2.:1.),far=distance(o,cameraPosition);vec3 R=X*cos(a)+Y*sin(a);
  float size=front>.5?1.9:.85+.5*fract(aI.y*7.);vec3 w;
  if(part>1.5&&part<2.5){float len=position.z*(front>.5?.0:1.)*(4.5+5.*fract(aI.y*13.))*(1.+.15*sin(uT*.3+s*30.));vec3 p[2];for(int i=0;i<2;i++){float k=u+float(i)*.04;p[i]=o+R*.4+vec3(sin(uT*.5+s*40.-k*3.),-1.6,cos(uT*.43+s*33.-k*2.6))*k*len*.55+R*k*len*.25;}
    vec3 e=normalize(cross(normalize(p[1]-p[0]+1e-5),p[0]-cameraPosition));w=p[0]+e*aK.w*max(.045,far*.0005);vN=e;}
  else if(part>4.5){vec3 e=normalize(cross(d,o-cameraPosition));w=mix(o,stem(s+1./220.),u)+e*aK.w*max(.10,far*.0006);vN=e;}
  else{float q=front>.5?pow(.5+.5*sin(uT*3.2+aI.y*9.),2.):0.;vec3 p=position;p.xz*=1.-.25*q*u;mat3 B=mat3(normalize(cross(R,d)),R,d);if(front>.5)B=mat3(normalize(cross(R,d)),d,R);w=o+R*(front>.5?1.3:.45)+B*p*size;vN=B*normal;}
  vW=w;vK=vec4(part,u,aK.z,aK.w);float run=exp(-pow(fract(s-uT*.16)*9.,2.));vH=vec2(s,clamp(uWake*(.4+run*2.)+answer(o)+run*.12,0.,1.));vFar=exp(-far*.0011)*smoothstep(1.5,10.,distance(w,cameraPosition));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);}`;

const GLOW_HEAD = 'varying vec4 vK;varying vec3 vW,vN;varying vec2 vH;varying float vFar;float sq(float x){return x*x;}\n';
const fragment = (glow) =>
  GLOW_HEAD +
  `// u is clamped: interpolation can push it a hair beyond 1, and pow() of a negative number is not a number
void main(){float part=vK.x,u=clamp(vK.y,0.,1.),v=vK.z,s=vK.w,hue=vH.x,wake=vH.y,a=0.;vec3 c=vec3(1.),V=normalize(cameraPosition-vW),L=normalize(uSunP-vW),n=normalize(vN);float rim=pow(1.-min(1.,abs(dot(n,V))),2.4);
  ${glow}
  if(part>.5&&part<2.5)a*=1.-.75*abs(s)*step(abs(s),1.5);
  float through=.75+.6*pow(max(dot(-V,L),0.),3.);gl_FragColor=vec4(clamp(c*a*through*(1.+1.1*wake),0.,20.),vFar);}`;

export function createJellyfish(world, parent, { places = [] } = {}) {
  const random = createRandom(20011);
  const group = new THREE.Group();
  parent.add(group);
  const uCall = { value: new THREE.Vector4(0, 0, 0, -999) };
  const uCalled = { value: 0 };
  const share = byTier(0.6, 1, 1.4);
  const kinds = [];
  const all = [];
  for (const [name, kind] of Object.entries(KINDS)) {
    const count = ceil(kind.many * share);
    const b = builder();
    kind.build(b);
    const g = b.finish();
    const aA = instanced(count * 4, 4);
    const aB = instanced(count * 4, 4);
    const aD = instanced(count * 4, 4);
    for (const a of [aA, aB, aD]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aA', aA);
    g.setAttribute('aB', aB);
    g.setAttribute('aD', aD);
    g.instanceCount = 0;
    const mesh = add(
      new THREE.Mesh(
        g,
        createMaterial({
          ...GLOW,
          side: THREE.DoubleSide,
          uniforms: {
            uCall,
            uCalled,
            uBeat2: { value: kind.beat },
            uPump: { value: kind.pump },
            uSway: { value: kind.sway },
            uThin: { value: kind.thin },
          },
          vs: CALL + VERTEX,
          fs: fragment(kind.glow),
        }),
      ),
      6,
      group,
    );
    mesh.visible = false;
    const list = Array.from({ length: count }, (_, i) => ({
      name,
      kind,
      swarm: kind.swarm ? floor(i / 10) : -1,
      position: v3(0, -1e7, 0),
      axis: v3(random.span(-1, 1) * kind.lean, 1, random.span(-1, 1) * kind.lean).normalize(),
      drift: v3(),
      radius: random.span(...kind.radius),
      phase: random() * 9,
      hue: random(),
      wake: 0,
      home: null,
      clock: random() * 60,
    }));
    all.push(...list);
    kinds.push({ name, kind, list, mesh, g, aA, aB, aD });
  }

  // the siphonophore: hundreds of small bodies on one stem
  const chains = [];
  {
    const b = builder();
    b.bell((u) => [sin(u * PI * 0.55) * 0.55, 0.6 * cos(u * PI * 0.55)], 6, 10);
    b.bell((u) => [0.16 * sin(u * PI), 0.25 - u * 0.4], 5, 8, ORGAN);
    b.thread(0, 0, 0, 1, steps(10));
    b.thread(0, 0, 0, 0, 1, 5); // a piece of the stem
    const template = b.finish();
    const n = byTier(140, 240, 340);
    const spots = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) spots.set([i / n, random()], i * 2);
    for (let k = 0; k < byTier(1, 2, 2); k++) {
      const g = new THREE.InstancedBufferGeometry().copy(template);
      g.setAttribute('aI', instanced(spots, 2));
      g.instanceCount = n;
      const uniforms = {
        uCall,
        uCalled,
        uChain: { value: new THREE.Vector4(0, -1e7, 0, random() * 9) },
        uAlong: { value: v3(1, 0.1, 0.2).normalize() },
        uLong: { value: random.span(170, 250) },
        uWake: { value: 0 },
      };
      const mesh = add(
        new THREE.Mesh(
          g,
          createMaterial({
            ...GLOW,
            side: THREE.DoubleSide,
            uniforms,
            vs: CALL + SIPHON_VERTEX,
            fs: fragment(
              `bool front=hue<.10;if(part<.5){c=front?vec3(.55,.80,1.):vec3(.80,.62,1.);a=(front?.05:.06)+.42*rim;}else if(part<2.5){c=mix(vec3(1.,.55,.75),vec3(.45,.75,1.),u);a=.30*(1.-u)*(.55+.45*sin(u*70.));}else if(part<3.5){c=vec3(1.,.42,.14);a=front?0.:.75;}else{c=vec3(1.,.72,.85);a=.55;}`,
            ),
          }),
        ),
        6,
        group,
      );
      mesh.visible = false;
      chains.push({ mesh, uniforms, position: v3(0, -1e7, 0), home: null, wake: 0, along: uniforms.uAlong.value, clock: random() * 50 });
    }
    template.dispose();
  }

  const p = v3();
  const q = v3();
  const SIGHT = 1300;
  /** drifters that are out of sight turn up again near the next cloud or world */
  function settleAt(position, eye, deep) {
    const place = gatheringPlace(world, places, eye, 2600);
    if (!place) return null;
    for (let i = 0; i < 10; i++) {
      if (place.body) {
        p.copy(eye).sub(place.position).normalize().add(random.ball(q).multiplyScalar(1.5)).normalize();
        p.multiplyScalar(place.radius + random.span(...deep)).add(place.position);
      } else random.ball(p).multiplyScalar(place.radius).add(place.position);
      const d = p.distanceTo(eye);
      if (d < SIGHT || d > 2500) continue;
      position.copy(p);
      return place;
    }
    return null;
  }

  let turn = 0;
  const shown = v3();
  return {
    list: all,
    chains,
    /** a sound left `from`: they light up one after the other as it reaches them */
    hear(from, time, strength = 1) {
      uCall.value.set(from.x, from.y, from.z, time);
      uCalled.value = clamp(strength);
    },
    /** a jellyfish that belongs to a swarm or not, for lab scenes and for calves that like to play */
    nearest(position, range) {
      let best = null;
      for (const jelly of all) {
        const d = jelly.position.distanceTo(position);
        if (d < range) [best, range] = [jelly, d];
      }
      return best;
    },
    update(dt, eye, bodies = []) {
      // a few of them look around in every frame
      for (let k = 0; k < 3; k++) {
        const jelly = all[turn++ % all.length];
        if (jelly.position.distanceTo(eye) < 2600) continue;
        if (jelly.swarm >= 0) {
          // the first of a swarm finds the place, the others gather round it
          const first = kinds.find((o) => o.name === jelly.name).list[jelly.swarm * 10];
          if (jelly !== first) {
            if (first.home && first.position.distanceTo(eye) > SIGHT * 0.8 && first.position.distanceTo(jelly.position) > 60) {
              jelly.position.copy(first.position).add(random.ball(q).multiplyScalar(16));
              jelly.home = first.home;
            }
            continue;
          }
        }
        jelly.home = settleAt(jelly.position, eye, [24, 210]);
      }
      const chain = chains[turn % chains.length];
      if (chain.position.distanceTo(eye) > 3000) {
        chain.home = settleAt(chain.position, eye, [70, 260]);
        random
          .ball(chain.along)
          .setY(chain.along.y * 0.35)
          .normalize();
      }

      for (const { kind, list, mesh, g, aA, aB, aD } of kinds) {
        let n = 0;
        for (const jelly of list) {
          if (!jelly.home) continue;
          const d = jelly.position.distanceTo(eye);
          if (d > SIGHT * 1.6) continue;
          jelly.clock += dt;
          // its axis wanders, and it swims along it
          const t = jelly.clock * 0.13 + jelly.phase;
          q.set(sin(t) * kind.lean, 1, cos(t * 0.83) * kind.lean).normalize();
          jelly.axis.lerp(q, 1 - exp(-dt * 0.25)).normalize();
          jelly.drift.multiplyScalar(exp(-dt * 0.8));
          jelly.position
            .addScaledVector(jelly.axis, kind.speed * dt * (0.4 + 0.6 * sin(jelly.clock * 0.05 + jelly.phase)))
            .addScaledVector(jelly.drift, dt);
          jelly.wake = max(0, jelly.wake - dt * 0.35);
          for (const body of bodies) {
            // whoever swims past pushes it aside and wakes its light
            const room = max(body.girth, body.depth) * 1.7 + jelly.radius;
            p.copy(jelly.position).sub(body.position);
            const along = clamp(p.dot(body.forward), -0.5 * body.length, 0.45 * body.length);
            p.addScaledVector(body.forward, -along);
            const gap = p.length();
            if (gap > room * 1.8 || gap < 1e-3) continue;
            jelly.wake = min(1, jelly.wake + dt * 4);
            if (gap < room) jelly.drift.addScaledVector(p, ((room - gap) * 5 * dt) / gap);
          }
          aA.setXYZW(n, jelly.position.x, jelly.position.y, jelly.position.z, jelly.radius);
          aB.setXYZW(n, jelly.phase, jelly.hue, 0, jelly.wake);
          aD.setXYZW(n, jelly.axis.x, jelly.axis.y, jelly.axis.z, 0);
          n++;
        }
        g.instanceCount = n;
        mesh.visible = n > 0;
        if (n) aA.needsUpdate = aB.needsUpdate = aD.needsUpdate = true;
      }
      for (const c of chains) {
        c.clock += dt;
        c.mesh.visible = !!c.home && c.position.distanceTo(eye) < SIGHT * 1.8;
        if (!c.mesh.visible) continue;
        c.position.addScaledVector(c.along, 1.4 * dt);
        c.wake = max(0, c.wake - dt * 0.25);
        const long = c.uniforms.uLong.value;
        for (const body of bodies) {
          shown.copy(body.position).sub(c.position);
          const along = shown.dot(c.along);
          if (Math.abs(along) < long * 0.55 && shown.addScaledVector(c.along, -along).length() < long * 0.14)
            c.wake = min(1, c.wake + dt * 1.5);
        }
        const chainAt = c.uniforms.uChain.value;
        chainAt.x = c.position.x;
        chainAt.y = c.position.y;
        chainAt.z = c.position.z;
        c.uniforms.uWake.value = c.wake;
      }
    },
    dispose() {
      parent.remove(group);
      for (const { mesh } of [...kinds, ...chains]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
