// The blue whale: long and slender, with a flat U-shaped head, up to 90 grooves in its throat, and mottles that no two of them share.
import { bump, curve, smoothstep as step } from '../../core/math.js';
import { createFin } from '../anatomy/fins.js';
import { lipOfRorquals } from './rorquals.js';

/** @type {import('./index.js').Body} */
export const bluewhale = {
  gait: { beat: [1.1, 4.0], sweep: 0.066, hold: 2.9, neck: 0.03, bend: 0.62, row: 0.45, glide: 0.65, head: 0.05 },
  flesh: {
    iris: ['#2a2422', '#17222c'],
    gum: '#8c6469',
    tongue: '#94808e',
    throat: '#2a1016',
    horn: '#0f0f12',
    lips: '#46596b',
    grain: 0.2,
    slit: 0.9,
  },

  draw: () => ({
    length: 10,
    nose: 4.3,
    tube: 10,
    top: curve(
      [0, 0.012, 0.05, 0.1, 0.15, 0.185, 0.215, 0.25, 0.33, 0.42, 0.52, 0.62, 0.7, 0.76, 0.84, 0.92, 0.97, 1],
      [-0.06, -0.005, 0.03, 0.075, 0.125, 0.19, 0.235, 0.305, 0.415, 0.48, 0.49, 0.445, 0.37, 0.305, 0.215, 0.145, 0.06, 0.012],
    ),
    low: curve(
      [0, 0.012, 0.05, 0.1, 0.16, 0.22, 0.3, 0.38, 0.46, 0.55, 0.64, 0.72, 0.8, 0.88, 0.93, 0.97, 1],
      [-0.12, -0.2, -0.32, -0.45, -0.59, -0.71, -0.83, -0.87, -0.83, -0.72, -0.57, -0.42, -0.285, -0.18, -0.13, -0.045, 0.008],
    ),
    wide: curve(
      [0, 0.004, 0.012, 0.03, 0.06, 0.1, 0.15, 0.2, 0.28, 0.36, 0.45, 0.54, 0.63, 0.72, 0.8, 0.88, 0.94, 0.975, 1],
      [0, 0.15, 0.265, 0.395, 0.49, 0.55, 0.595, 0.63, 0.695, 0.73, 0.71, 0.625, 0.49, 0.35, 0.235, 0.145, 0.085, 0.04, 0.003],
    ),
    middle: curve([0, 0.05, 0.12, 0.2, 0.3, 0.4, 0.55, 0.75, 1], [-0.09, -0.1, -0.115, -0.15, -0.19, -0.17, -0.1, -0.02, 0.01]),
    square: [
      curve([0, 0.06, 0.15, 0.25, 0.4, 1], [2, 2.6, 2.5, 2.2, 2.05, 2]),
      curve([0, 0.1, 0.3, 0.5, 0.7, 1], [2.1, 2.3, 2.2, 2.1, 2, 1.9]),
    ],
    mouth: {
      from: 0,
      corner: 0.226,
      lip: lipOfRorquals(1.03),
      upper: curve([0, 0.03, 0.08, 0.14, 0.19, 0.235, 0.27, 1], [0.97, 0.93, 0.9, 0.9, 0.94, 1, 1, 1]),
      hinge: { y: -0.24, s: 0.23 },
      open: 1.02,
      pouch: { from: -0.02, to: 0.64, deep: 0.74 },
      vault: 0.45,
      bowl: 0.66,
      tongue: { from: 0.28, to: 1.08, wide: 0.72, high: 0.74, furrow: 0.08, sinks: 0.7 },
      baleen: { count: 130, length: 0.3, inward: 0.14 },
    },
    shape(p, s, f) {
      const top = f < 0.4 ? 1 : 0;
      p[1] += 0.03 * bump(p[0], 0, 0.03) * step(0.015, 0.04, s) * (1 - step(0.165, 0.18, s)) * top; // one long ridge on the head
      p[1] += 0.075 * bump(s, 0.183, 0.012) * bump(p[0], 0, 0.13) * top; // a large splash guard
      p[1] += 0.02 * bump(p[0], 0, 0.05) * step(0.79, 0.84, s) * (1 - step(0.95, 0.99, s)) * top; // keel of the tail stock
      p[0] *= 1 + 0.05 * bump(s, 0.222, 0.016) * bump(f, 0.485, 0.05);
    },
    eye: { s: 0.219, f: 0.492, size: 0.058, sink: 0.5 },
    holes: { s: 0.196, x: 0.045, count: 2, size: [0.035, 0.12] },
    sideFin: createFin({
      at: [0.42, -0.31, 1.44],
      front: '0,0.21 0.25,0.16 0.46,0.1 0.7,-0.03 0.91,-0.22 1.08,-0.42 1.2,-0.59',
      tip: [1.27, -0.72],
      rear: '0,-0.17 0.25,-0.17 0.45,-0.21 0.68,-0.31 0.88,-0.43 1.06,-0.56 1.19,-0.67',
      fat: [0.14, 0.12, 0.085, 0.055, 0.03],
      hang: [-0.4, -0.1],
      flow: [0.24, 0.1, 0.12, 0.18],
    }),
    tail: createFin({
      at: [0, 0.01, -5.7],
      front: '0,0.9 0.09,0.77 0.24,0.6 0.44,0.4 0.64,0.18 0.82,-0.03 0.96,-0.21 1.06,-0.35',
      tip: [1.125, -0.47],
      rear: '0,0 0.025,-0.05 0.08,-0.1 0.2,-0.13 0.4,-0.13 0.6,-0.145 0.78,-0.195 0.94,-0.285 1.06,-0.39',
      fat: [0.17, 0.13, 0.09, 0.055, 0.03],
      flow: [0.34, 0.1, 0, 0.18],
    }),
    backFin: createFin({
      way: 'up',
      at: [0, 0.08, 0],
      front: '0,-2.76 0.18,-2.96 0.28,-3.14 0.36,-3.31',
      tip: [0.4, -3.46],
      rear: '0,-3.56 0.15,-3.49 0.26,-3.42 0.35,-3.42',
      fat: [0.11, 0.085, 0.05, 0.03],
      flow: [0.28, 0.1, 0.16, 0.1],
    }),
  }),

  skin: {
    wash: [0.27, 0.33, 0.38],
    belly: [0.3, 0.35, 0.38],
    share: `
      float throat(float s,float f,vec3 p){
        return smoothstep(.545,.575,f+.008*gn(p*2.))*smoothstep(.006,.025,s)*(1.-smoothstep(.56,.62,s+.02*gn(p*1.7)));
      }`,
    relief: `
      h+=grain(p)*.55-creases(p)*.7;
      if(part<.5){
        float t=throat(s,f,p),g=folds(.545,31.,f,p,.30),d=abs(fract(g)-.5),run=smoothstep(-.55,-.2,gn(vec3(floor(g)*3.7,s*6.,2.)));
        h-=t*run*.017*exp(-d*d/.035); // up to 90 grooves
        vec2 q=vec2((abs(p.x)-uHole.x+.35*(p.z-uHole.y))*1.6,max(abs(p.z-uHole.y)-.085,0.));
        float hole=length(q);
        h-=.030*exp(-hole*hole/.0004)*step(f,.3);
        h+=.014*exp(-hole*hole/.005)*step(f,.3);
        h+=lids(p);
      }
      h-=.0012*scratch(p,1.6,.018,.35);`,
    // uVar: size of the mottles, how pale they are, scars, tint
    colour: `
      vec3 base=mix(vec3(.040,.074,.118),vec3(.058,.104,.150),smoothstep(-.4,.4,n1+.2*n2)),
        pale=mix(vec3(.105,.160,.205),vec3(.170,.225,.260),uVar.y);
      // no two blue whales share these mottles
      vec3 q=p*mix(2.6,3.8,uVar.x)+.55*vec3(gn(p*1.7),gn(p*1.7+7.),gn(p*1.7+15.));
      float m=fb(q*vec3(1.,1.,.75),5),spots=smoothstep(-.02,.30,m+.24*gn(p*9.)+.12*gn(p*21.))*(1.-.6*smoothstep(.30,.60,m))
        +.5*smoothstep(.12,.34,gn(p*7.6+31.)+.35*gn(p*17.));
      float body=part<.5?smoothstep(.10,.30,s)*(1.-.35*smoothstep(.78,.95,s)):.5;
      c=mix(base,pale,clamp(spots,0.,1.)*body*.62);
      if(part<.5){
        float t=throat(s,f,p);
        c=mix(c,c*1.22+vec3(.014,.016,.012),smoothstep(.55,.85,f));
        float d=abs(fract(folds(.545,31.,f,p,.30))-.5);
        c=mix(c,c*vec3(.42,.42,.46),t*exp(-d*d/.035)*.75);
        c=mix(c,vec3(.17,.15,.085),smoothstep(.1,.5,fb(p*1.1+51.,3))*smoothstep(.62,.95,f)*.22);} // a film of algae on the belly
      else if(part<2.5)c=mix(c,vec3(.24,.28,.30),under*(part<1.5?.75:.35));
      float sc=scratch(p,1.6,.014,.35)*uVar.z;
      c=mix(c,vec3(.24,.29,.33),sc*.5);
      c=mix(c,vec3(.115,.150,.178),young*.45);
      c*=.93+.16*gn(p*vec3(30.,30.,11.));
      if(part>3.5)c=base*.8;
      rough=.40+.06*n2;`,
  },
};
