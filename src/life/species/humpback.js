// The humpback whale: side fins a third as long as its body, with knobs on the front edge, ragged flukes, and barnacles on its chin.
import { bump, curve, sin, smoothstep as step } from '../../core/math.js';
import { createFin } from '../anatomy/fins.js';
import { lipOfRorquals } from './rorquals.js';

// The knobs on the front edge of a side fin: where each one sits and how far it stands out. There are nine to eleven of them over the joints of the
// hand, the first and the fourth are the largest, and toward the tip they shrink (Fish et al. 2011, https://doi.org/10.1093/icb/icr016)
const KNOBS = [
  [0.12, 0.1],
  [0.225, 0.082],
  [0.325, 0.079],
  [0.42, 0.106],
  [0.51, 0.072],
  [0.595, 0.066],
  [0.675, 0.061],
  [0.75, 0.056],
  [0.825, 0.052],
  [0.89, 0.047],
];

/** @type {import('./index.js').Body} */
export const humpback = {
  gait: { beat: [1.7, 6.2], sweep: 0.078, hold: 3.3, neck: 0.045, bend: 1, row: 1, glide: 0.55, head: 0.1 },
  flesh: {
    iris: ['#2b1c14', '#15202e'],
    gum: '#8f6266',
    tongue: '#a77c86',
    throat: '#2a0d14',
    horn: '#2c2a24',
    lips: '#232a48',
    grain: 0.3,
    slit: 0.9,
  },

  draw: () => ({
    length: 12.6,
    nose: 5.4,
    tube: 12.6,
    top: curve(
      [0, 0.006, 0.02, 0.05, 0.1, 0.15, 0.185, 0.21, 0.25, 0.3, 0.36, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.89, 0.93, 0.965, 0.988, 1],
      [-0.16, -0.07, 0, 0.07, 0.16, 0.27, 0.4, 0.43, 0.53, 0.7, 0.88, 0.99, 1.05, 1.01, 0.89, 0.67, 0.46, 0.33, 0.27, 0.15, 0.06, 0.032],
    ),
    low: curve(
      [0, 0.006, 0.02, 0.05, 0.1, 0.15, 0.2, 0.26, 0.32, 0.38, 0.45, 0.52, 0.6, 0.68, 0.76, 0.84, 0.9, 0.935, 0.965, 0.988, 1],
      [
        -0.16, -0.29, -0.44, -0.67, -0.97, -1.21, -1.4, -1.56, -1.64, -1.63, -1.52, -1.33, -1.06, -0.79, -0.56, -0.38, -0.29, -0.23, -0.1,
        0, 0.028,
      ],
    ),
    wide: curve(
      [0, 0.006, 0.02, 0.05, 0.1, 0.15, 0.2, 0.26, 0.32, 0.4, 0.48, 0.56, 0.64, 0.72, 0.8, 0.87, 0.92, 0.96, 0.985, 1],
      [0, 0.16, 0.33, 0.57, 0.83, 1.02, 1.16, 1.29, 1.39, 1.45, 1.38, 1.18, 0.9, 0.63, 0.4, 0.245, 0.17, 0.11, 0.05, 0.004],
    ),
    middle: curve(
      [0, 0.05, 0.1, 0.15, 0.2, 0.26, 0.34, 0.45, 0.6, 0.8, 1],
      [-0.16, -0.19, -0.22, -0.26, -0.31, -0.37, -0.36, -0.28, -0.16, -0.02, 0.03],
    ),
    square: [
      curve([0, 0.05, 0.15, 0.25, 0.4, 1], [2, 2.7, 2.5, 2.2, 2.05, 2]),
      curve([0, 0.1, 0.3, 0.5, 0.7, 1], [2.1, 2.3, 2.25, 2.1, 2, 1.9]),
    ],
    mouth: {
      from: 0,
      corner: 0.232,
      lip: lipOfRorquals(1),
      upper: curve([0, 0.03, 0.08, 0.14, 0.19, 0.235, 0.27, 1], [0.96, 0.85, 0.78, 0.8, 0.88, 1, 1, 1]),
      hinge: { y: -0.5, s: 0.236 },
      open: 1.12,
      pouch: { from: -0.02, to: 0.62, deep: 1.25 },
      vault: 0.5,
      bowl: 0.66,
      tongue: { from: 0.28, to: 1.08, wide: 0.72, high: 0.74, furrow: 0.1, sinks: 1.1 },
      baleen: { count: 118, length: 0.62, inward: 0.26 },
    },
    shape(p, s, f) {
      p[1] += 0.035 * bump(p[0], 0, 0.09) * step(0.02, 0.05, s) * (1 - step(0.14, 0.17, s)) * (f < 0.4 ? 1 : 0); // ridge on the snout
      p[1] += 0.085 * bump(s, 0.182, 0.017) * bump(p[0], 0, 0.3) * (f < 0.4 ? 1 : 0); // splash guard before the blowholes
      const knuckles = bump(s, 0.735, 0.012) + bump(s, 0.772, 0.012) + bump(s, 0.808, 0.012) + bump(s, 0.842, 0.012);
      p[1] += (0.15 * bump(s, 0.668, 0.034) + 0.028 * knuckles) * bump(p[0], 0, 0.26) * (f < 0.4 ? 1 : 0); // the hump that gave it its name
      p[0] *= 1 + 0.062 * bump(s, 0.224, 0.022) * bump(f, 0.475, 0.058) + 0.045 * bump(s, 0.352, 0.04) * bump(f, 0.6, 0.085);
    },
    eye: { s: 0.224, f: 0.47, size: 0.128, sink: 0.56 },
    holes: { s: 0.189, x: 0.085, count: 2, size: [0.05, 0.17] },
    knobbly: 1.6, // the knobs on the side fins need more rows
    sideFin: createFin({
      at: [0.95, -0.66, 1.62],
      front: '0,0.14 0.33,0.06 0.9,0 1.6,-0.12 2.3,-0.36 2.95,-0.74 3.45,-1.16 3.78,-1.54',
      tip: [3.95, -1.86],
      rear: '0,-0.86 0.33,-0.86 0.8,-0.96 1.4,-1.07 2,-1.19 2.6,-1.36 3.15,-1.57 3.6,-1.77',
      fat: [0.34, 0.27, 0.21, 0.15, 0.09],
      hang: [-0.42, -0.07],
      flow: [0.5, 0.26, 0.3, 0.42],
      knobs: (q) => KNOBS.reduce((sum, [at, height]) => sum + bump(q, at, 0.02) * height, 0),
    }),
    tail: createFin({
      at: [0, 0.03, -7.2],
      front: '0,1.72 0.2,1.46 0.5,1.17 0.9,0.83 1.3,0.44 1.65,0.06 1.9,-0.26 2.04,-0.48',
      tip: [2.12, -0.68],
      rear: '0,0 0.05,-0.12 0.16,-0.24 0.38,-0.3 0.75,-0.3 1.15,-0.3 1.5,-0.36 1.8,-0.48 2,-0.61',
      fat: [0.34, 0.26, 0.18, 0.11, 0.06],
      hang: [0, 0.04],
      flow: [0.62, 0.2, 0, 0.34],
      fringe: (q) => (0.014 * sin(q * 71) + 0.011 * sin(q * 113 + 1)) * step(0.08, 0.2, q) * (1 - step(0.7, 1, q)), // ragged, as on every humpback
    }),
    backFin: createFin({
      way: 'up',
      at: [0, 0.62, 0],
      front: '0,-2.3 0.22,-2.62 0.36,-2.95 0.5,-3.28 0.62,-3.56',
      tip: [0.69, -3.79],
      rear: '0,-4 0.16,-3.88 0.32,-3.76 0.47,-3.69 0.6,-3.71',
      fat: [0.26, 0.2, 0.12, 0.07],
      flow: [0.5, 0.24, 0.3, 0.2],
    }),
  }),

  skin: {
    wash: [0.12, 0.13, 0.19],
    belly: [0.4, 0.38, 0.42],
    share: `
      float throat(float s,float f,vec3 p){
        return smoothstep(.590,.622,f+.012*gn(p*2.))*smoothstep(.010,.040,s)*(1.-smoothstep(.50,.60,s+.03*gn(p*1.7)));
      }
      float crust(float part,float u,float v,float s,float f,vec3 p){
        float n=.5+.7*fb(p*1.6,3),a=0.;
        if(part<.5)a=max((1.-smoothstep(.02,.075,s))*smoothstep(.56,.72,f)*.95,smoothstep(.55,.62,f)*(1.-smoothstep(.10,.20,s))*.36);
        else if(part<1.5)a=(1.-smoothstep(.0,.13,v))*(.35+.6*u)*.95;
        else if(part<2.5)a=smoothstep(.72,1.,u)*.62*(1.-smoothstep(.1,.5,v));
        return smoothstep(.62,.80,a+n*.34);
      }`,
    relief: `
      h+=grain(p)-creases(p);
      if(part<.5){
        float t=throat(s,f,p),g=folds(.585,12.5,f,p,.34),d=abs(fract(g)-.5),run=smoothstep(-.42,-.12,gn(vec3(floor(g)*3.7,s*6.,2.)));
        h-=t*run*(.060*exp(-d*d/.0075)+.016*exp(-d*d/.05));
        // tubercles: every knob holds a hair
        float k=knobs(s,f,.0,.030,.158,6.,.085);
        k=max(k,knobs(s,f,.165,.034,.160,7.,.080));
        k=max(k,knobs(s,f,.360,.030,.185,9.,.080));
        k=max(k,knobs(s,f,.585,.018,.170,9.,.085));
        k=max(k,knobs(s,f,.70,.012,.060,3.,.075));
        h+=.050*k;
        float hole=length(vec2((abs(p.x)-.085+.35*(p.z-3.02))*1.6,max(abs(p.z-3.02)-.13,0.)));
        h-=.05*exp(-hole*hole/.0011)*step(f,.3);
        h+=.018*exp(-hole*hole/.014)*step(f,.3);
        h+=lids(p);
      }else if(part<1.5)h+=.010*gn(p*vec3(3.,3.,6.))*(1.-v);
      h-=.0032*scratch(p,1.1,.020,.55)+.0024*scratch(p+9.,2.3,.024,.4);
      float cr=crust(part,u,v,s,f,p);
      if(cr>.01){vec3 c=cells(p*15.);h+=cr*(.030*(1.-smoothstep(.12,.50,c.x))-.026*(1.-smoothstep(.0,.20,c.x)));}`,
    // uVar: how much white the side fins show above, how far the white reaches up from the belly, scars, white under the flukes
    colour: `
      vec3 dark=mix(vec3(.0045,.0100,.0300),vec3(.0195,.0400,.1080),smoothstep(-.35,.50,n1+.35*n2)),
        white=mix(vec3(.50,.47,.53),vec3(.80,.76,.78),smoothstep(-.4,.4,n2));
      dark=mix(dark,mix(vec3(.040,.058,.105),vec3(.075,.105,.165),smoothstep(-.3,.4,n1)),young*.85);
      float w=0.;
      if(part<.5){
        float e=s<.30?.665:s<.52?mix(.665,.77,(s-.30)/.22):mix(.77,1.10,clamp((s-.52)/.14,0.,1.));
        e+=.10*(.5-uVar.y);
        w=smoothstep(-.055,.055,f-e+.105*n1+.075*n2);
        w*=1.-.85*smoothstep(.16,.34,fb(p*3.1+31.,4));
      }else if(part<1.5)w=mix(smoothstep(.15,.40,n1*1.2+.5*n2+.30*(1.-v)+.18*u-.55+.85*uVar.x),
        smoothstep(-.35,.05,n1+.5*n2+.35-1.0*smoothstep(.75,1.,v)),under);
      else if(part<2.5)w=under*smoothstep(-.10,.16,n1+.45*n2+.75*(uVar.w-.25)-1.4*pow(abs(v-.45),1.5)-.5*smoothstep(.8,1.,u));
      c=mix(dark,white,w);
      if(part<.5){
        float t=throat(s,f,p),d=abs(fract(folds(.585,12.5,f,p,.34))-.5);
        c=mix(c,c*vec3(.30,.17,.22),t*exp(-d*d/.010)*.92);
      }
      float sc=(scratch(p,1.1,.016,.55)*.75+scratch(p+9.,2.3,.020,.4)*.6+scratch(p*vec3(1.,1.,.7)+21.,4.1,.03,.25)*.4)*(.35+1.1*uVar.z)
        *(1.-.8*young);
      c=mix(c,vec3(.34,.35,.42),clamp(sc,0.,1.)*(1.-w)*.75);
      c=mix(c,vec3(.16,.14,.19),clamp(sc,0.,1.)*w*.6);
      rough+=sc*.12;
      vec3 b=cells(p*1.15+40.);
      float bite=(1.-smoothstep(.040,.062,b.x+.02*n2))*step(.80-.3*uVar.z,b.z);
      c=mix(c,vec3(.20,.22,.30),bite*(1.-w)*.55); // round scars left by barnacles
      c*=.90+.22*gn(p*vec3(26.,26.,9.))*(1.-w);
      float cr=crust(part,u,v,s,f,p)*(1.-young);
      if(cr>.01){
        vec3 q=cells(p*15.);
        c=mix(c,mix(vec3(.55,.49,.42),vec3(.16,.13,.13),1.-smoothstep(.02,.17,q.x)),cr*(1.-smoothstep(.36,.52,q.x)));
        rough=mix(rough,.85,cr);
      }
      if(part>3.5){c=dark*.9;rough=.42;}
      rough+=.10*w+.05*n2;`,
  },
};
