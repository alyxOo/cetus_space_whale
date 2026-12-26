// The bottlenose dolphin: a beak with the famous smile, and a dark cape over grey flanks.
import { curve } from '../../core/math.js';
import { createFin } from '../anatomy/fins.js';

/** @type {import('./index.js').Body} */
export const dolphin = {
  gait: { beat: [3.4, 13], sweep: 0.098, hold: 3.1, neck: 0.065, bend: 1.3, row: 0.55, glide: 0.35, head: 0.16 },
  flesh: { iris: ['#33241a', '#1b2733'], gum: '#b8807c', tongue: '#d08a8a', throat: '#421a1e', horn: '#000000', grain: 0.1, slit: 0.9 },

  draw: ({ young }) => ({
    length: 10,
    nose: 4.3 - 0.15 * young,
    tube: 10,
    top: curve(
      [
        0, 0.004, 0.012, 0.03, 0.05, 0.059, 0.069, 0.085, 0.11, 0.15, 0.2, 0.28, 0.37, 0.46, 0.55, 0.64, 0.74, 0.83, 0.89, 0.935, 0.97,
        0.99, 1,
      ],
      [
        -0.29, -0.18, -0.13, -0.1, -0.06, 0.04, 0.21, 0.39, 0.54, 0.67, 0.76, 0.87, 0.94, 0.93, 0.82, 0.65, 0.46, 0.32, 0.25, 0.185, 0.09,
        0.036, 0.022,
      ],
    ),
    low: curve(
      [0, 0.004, 0.012, 0.035, 0.06, 0.085, 0.12, 0.17, 0.24, 0.34, 0.44, 0.54, 0.64, 0.74, 0.84, 0.9, 0.94, 0.972, 0.99, 1],
      [
        -0.34, -0.44, -0.49, -0.54, -0.59, -0.65, -0.74, -0.84, -0.94, -1.01, -0.98, -0.85, -0.65, -0.44, -0.28, -0.2, -0.14, -0.045, 0.002,
        0.018,
      ],
    ),
    wide: curve(
      [0, 0.004, 0.012, 0.03, 0.05, 0.062, 0.075, 0.1, 0.14, 0.2, 0.29, 0.39, 0.49, 0.59, 0.69, 0.79, 0.87, 0.93, 0.97, 1],
      [0, 0.12, 0.17, 0.205, 0.245, 0.3, 0.385, 0.5, 0.625, 0.74, 0.845, 0.87, 0.81, 0.665, 0.465, 0.285, 0.18, 0.115, 0.06, 0.003],
    ),
    middle: curve([0, 0.045, 0.08, 0.15, 0.3, 0.5, 0.8, 1], [-0.31, -0.32, -0.27, -0.2, -0.1, -0.04, 0.02, 0.02]),
    square: [curve([0, 0.1, 0.3, 1], [2, 2.1, 2.05, 1.95]), curve([0, 0.1, 0.3, 1], [2.1, 2.2, 2.1, 1.95])],
    mouth: {
      from: 0,
      corner: 0.114,
      lip: curve([0, 0.03, 0.06, 0.085, 0.108, 0.12, 0.18, 0.3, 1], [0.5, 0.505, 0.54, 0.56, 0.53, 0.5, 0.5, 0.5, 0.5]), // the famous smile
      hinge: { y: -0.36, s: 0.12 },
      open: 0.6,
      vault: 0.3,
      bowl: 0.36,
      teeth: { lower: 21, upper: 21, height: 0.062, width: 0.02 },
      tongue: { from: 0.3, to: 1.16, wide: 0.66, high: 1.1, furrow: 0.12, lifts: 0.07 },
    },
    eye: { s: 0.13, f: 0.47, size: 0.066, sink: 0.6 },
    holes: { s: 0.142, x: 0, count: 1 },
    // the shapes follow measured animals: side fins 15 percent of the length, back fin 10, flukes 25 from tip to tip
    sideFin: createFin({
      at: [0.5, -0.42, 2.2],
      front: '0,0.1 0.25,0.03 0.48,-0.04 0.71,-0.16 0.92,-0.35 1.09,-0.59 1.22,-0.83',
      tip: [1.32, -1.06],
      rear: '0,-0.55 0.25,-0.52 0.42,-0.55 0.6,-0.63 0.79,-0.75 0.97,-0.87 1.12,-0.97 1.23,-1.03',
      fat: [0.18, 0.16, 0.125, 0.085, 0.045],
      hang: [-0.45, -0.12],
      flow: [0.22, 0.2, 0.15, 0.26],
    }),
    tail: createFin({
      at: [0, 0.02, -5.7],
      front: '0,1.1 0.12,0.94 0.3,0.76 0.52,0.54 0.74,0.3 0.94,0.05 1.1,-0.16 1.205,-0.32',
      tip: [1.27, -0.49],
      rear: '0,0 0.018,-0.055 0.055,-0.115 0.13,-0.165 0.27,-0.188 0.46,-0.187 0.67,-0.19 0.88,-0.228 1.06,-0.31 1.195,-0.42',
      fat: [0.24, 0.19, 0.13, 0.085, 0.045],
      hang: [0, -0.05],
      flow: [0.36, 0.13, 0, 0.22],
    }),
    backFin: createFin({
      way: 'up',
      at: [0, 0.58, 0],
      front: '0,0.34 0.38,-0.08 0.6,-0.3 0.81,-0.55 1.01,-0.83 1.18,-1.13 1.29,-1.4',
      tip: [1.35, -1.64],
      rear: '0,-1.72 0.2,-1.52 0.36,-1.38 0.55,-1.29 0.75,-1.27 0.95,-1.32 1.13,-1.44 1.26,-1.57',
      fat: [0.22, 0.19, 0.125, 0.075, 0.04],
      flow: [0.46, 0.17, 0.28, 0.28],
    }),
  }),

  skin: {
    wash: [0.3, 0.3, 0.32],
    belly: [0.75, 0.7, 0.69],
    relief: `
      h+=grain(p)*.22-creases(p)*.2;
      if(part<.5){
        float r=length(vec2(p.x*.62,p.z-uHole.y-.55*p.x*p.x*4.));
        h-=.026*exp(-r*r/.0007)*step(f,.3);
        h+=.009*exp(-r*r/.010)*step(f,.3);
        h-=.020*exp(-pow(abs((s-.0565-.010*(1.-f*2.))/.0030),2.))*(1.-smoothstep(.36,.46,f));
        h+=lids(p)*.8;
        h-=.0022*rake(p,1.4,.11,.45);
        if(young>.5)for(int i=0;i<5;i++)h-=.010*exp(-pow(abs((s-.30-.075*float(i)-.02*sin(f*4.))/.004),2.))*(1.-smoothstep(.6,.8,f));
      }`,
    // uVar: how dark, how strong the cape, tooth marks, how pink the belly
    colour: `
      vec3 cape=mix(vec3(.022,.027,.037),vec3(.044,.051,.064),uVar.x),flank=mix(vec3(.078,.092,.112),vec3(.120,.135,.158),uVar.x),
        pale=mix(vec3(.52,.50,.51),vec3(.62,.48,.46),uVar.w*.8);
      cape*=.72;
      cape=mix(cape,vec3(.030,.034,.044),young);
      flank=mix(flank,vec3(.062,.069,.083),young);
      float t=.35;
      if(part<.5){
        float edge=.17+.115*exp(-pow(abs((s-.47)/.16),2.))+.05*exp(-pow(abs((s-.10)/.07),2.));
        float back=1.-smoothstep(edge-.05,edge+.07,f+.05*n1+.02*n2),
          low=smoothstep(.62,.80,f+.05*n1+.12*smoothstep(.6,.85,s)*-1.+.06*exp(-pow(abs((s-.25)/.08),2.)));
        c=mix(flank,cape,back*mix(.55,1.,uVar.y));
        c=mix(c,pale,low*.92);
        c=mix(c,mix(cape*1.2,pale*.86,smoothstep(.50,.60,f)),1.-smoothstep(.056,.070,s)); // the upper beak is dark, the lower one pale
        // a stripe from the beak to the eye, a paler blaze above it
        vec2 q=vec2(s,f);
        vec2 A=vec2(.062,.42),B=vec2(.126,.485),d=B-A;
        float k=clamp(dot(q-A,d)/dot(d,d),0.,1.);
        c=mix(c,cape*.8,(1.-smoothstep(.006,.022,length((q-A-d*k)*vec2(1.,.45))))*.55);
        c=mix(c,flank*1.35,exp(-pow(abs((f-.30-s*.6)/.05),2.))*smoothstep(.10,.16,s)*(1.-smoothstep(.22,.30,s))*.5);
        if(young>.5)for(int i=0;i<5;i++)c=mix(c,vec3(.17,.18,.20),
          exp(-pow(abs((s-.30-.075*float(i)-.02*sin(f*4.))/.0065),2.))*(1.-smoothstep(.6,.8,f))*.85);} // folds from lying curled up before birth
      else c=mix(cape,flank,under*.7);
      float sc=rake(p,1.4,.11,.45*uVar.z+.08)+.5*rake(p+13.,2.2,.12,.35*uVar.z);
      c=mix(c,vec3(.22,.235,.26),clamp(sc,0.,1.)*(part<.5?.6:.25)*(1.-young));
      c*=.95+.10*gn(p*vec3(22.,22.,8.));
      rough=.30+.04*n2;
      if(part>3.5)c=cape*.8;`,
  },
};
