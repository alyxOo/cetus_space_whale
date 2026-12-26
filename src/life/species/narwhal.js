// The narwhal: no back fin, and the tusk of the males is a tooth.
import { bump, curve, smoothstep as step } from '../../core/math.js';
import { createFin } from '../anatomy/fins.js';

/** @type {import('./index.js').Body} */
export const narwhal = {
  gait: { beat: [2.4, 8.6], sweep: 0.088, hold: 3.0, neck: 0.055, bend: 1.2, row: 0.6, glide: 0.4, head: 0.2 },
  flesh: { iris: ['#2b2018', '#161c24'], gum: '#b57f7c', tongue: '#c08c90', throat: '#3a181c', horn: '#000000', grain: 0.22, slit: 0.8 },

  draw: ({ bull, young }) => ({
    length: 10,
    nose: 4.2,
    tube: 10,
    spacing: 1.55,
    top: curve(
      [0, 0.004, 0.012, 0.026, 0.045, 0.07, 0.1, 0.14, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.94, 0.975, 0.99, 1],
      [-0.14, 0.05, 0.19, 0.33, 0.45, 0.54, 0.59, 0.62, 0.7, 0.85, 0.92, 0.89, 0.75, 0.57, 0.39, 0.27, 0.185, 0.08, 0.036, 0.022],
    ),
    low: curve(
      [0, 0.004, 0.012, 0.026, 0.045, 0.07, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.94, 0.975, 0.99, 1],
      [
        -0.2, -0.32, -0.41, -0.49, -0.57, -0.65, -0.76, -0.88, -0.98, -1.0, -0.93, -0.77, -0.57, -0.375, -0.245, -0.145, -0.04, 0.002,
        0.018,
      ],
    ),
    wide: curve(
      [0, 0.004, 0.012, 0.026, 0.045, 0.07, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.94, 0.975, 1],
      [0, 0.18, 0.3, 0.41, 0.5, 0.58, 0.66, 0.76, 0.86, 0.88, 0.81, 0.65, 0.46, 0.285, 0.175, 0.1, 0.05, 0.003],
    ),
    middle: curve([0, 0.04, 0.1, 0.25, 0.4, 0.6, 0.8, 1], [-0.17, -0.12, -0.1, -0.08, -0.05, -0.02, 0.02, 0.02]),
    square: [curve([0, 0.1, 0.3, 1], [2, 2.05, 2.05, 1.95]), curve([0, 0.1, 0.3, 1], [2.1, 2.15, 2.1, 1.95])],
    mouth: {
      from: 0,
      corner: 0.05,
      lip: curve([0, 0.01, 0.03, 0.05, 0.06, 0.1, 0.2, 1], [0.66, 0.665, 0.655, 0.62, 0.59, 0.53, 0.5, 0.5]),
      hinge: { y: -0.4, s: 0.058 },
      open: 0.42,
      vault: 0.25,
      bowl: 0.3,
      tongue: { from: 0.22, to: 1.35, wide: 0.64, high: 1.15, furrow: 0.05, pulls: 0.14 }, // and no teeth but the tusk
    },
    shape(p, s, f) {
      p[1] += 0.055 * step(0.5, 0.54, s) * (1 - step(0.64, 0.7, s)) * bump(p[0], 0, 0.08) * (f < 0.4 ? 1 : 0); // a low ridge where others have a fin
    },
    eye: { s: 0.068, f: 0.535, size: 0.06, sink: 0.6 },
    holes: { s: 0.088, x: 0, count: 1 },
    melon: { y: 0.35, back: 0.3 },
    sideFin: createFin({
      at: [0.5, -0.3, 2.26],
      front: '0,0.09 0.24,0.06 0.42,0.03 0.61,-0.06 0.78,-0.21 0.89,-0.39',
      tip: [0.93, -0.57],
      rear: '0,-0.42 0.24,-0.43 0.4,-0.48 0.56,-0.57 0.72,-0.65 0.86,-0.67',
      fat: [0.18, 0.165, 0.125, 0.085, 0.05],
      hang: [-0.75, 1.05], // the tips curl up
      flow: [0.28, 0.13, 0.15, 0.2],
    }),
    // rounded like a leaf of the ginkgo tree
    tail: createFin({
      at: [0, 0.02, -5.8],
      front: '0,0.92 0.12,0.7 0.28,0.51 0.5,0.35 0.72,0.23 0.92,0.13 1.06,0.02',
      tip: [1.14, -0.14],
      rear: '0,0 0.03,-0.13 0.1,-0.3 0.26,-0.47 0.5,-0.57 0.76,-0.53 0.98,-0.4 1.1,-0.27',
      fat: [0.22, 0.17, 0.12, 0.08, 0.045],
      flow: [0.3, 0.13, 0, 0.2],
    }),
    tusk: bull && !young ? { at: [0.13, -0.13, 4.02], length: 5.1, wide: 0.088, turns: 15 } : null,
  }),

  skin: {
    wash: [0.5, 0.5, 0.5],
    belly: [0.8, 0.8, 0.78],
    relief: `
      h+=grain(p)*.45-creases(p)*.5;
      if(part<.5){
        float r=length(vec2(p.x*.62,p.z-uHole.y-.55*p.x*p.x*4.));
        h-=.030*exp(-r*r/.0008)*step(f,.3);
        h+=.010*exp(-r*r/.011)*step(f,.3);
        h+=lids(p)*.8;
        h-=.012*exp(-pow(abs((s-.145-.015*sin(f*5.))/.004),2.))*(1.-smoothstep(.55,.75,f));
      }`,
    // uVar.x is its age: born grey, dark and spotted when grown, almost white when old
    colour: `
      float age=uVar.x;
      vec3 ivory=mix(vec3(.56,.56,.54),vec3(.70,.69,.65),smoothstep(-.3,.3,n1)),
        ink=mix(vec3(.030,.031,.040),vec3(.070,.070,.080),smoothstep(-.3,.4,n2));
      float dens=part<.5?mix(1.0,-.30,smoothstep(.05,.88,f+.05*n1)):part<1.5?mix(.35,-.05,under):part<2.5?mix(.45,.05,under):.8;
      dens+=part<.5?.45*(1.-smoothstep(.10,.20,s))*(1.-smoothstep(.2,.5,f)):0.;
      dens-=.75*(age-.35);
      // leopard spots: large blotches that break up into flecks toward the belly
      vec3 q=p+.10*vec3(gn(p*3.),gn(p*3.+7.),gn(p*3.+15.));
      float a=gn(q*4.2)+.55*gn(q*8.7+3.),b=gn(q*11.+21.)+.45*gn(q*21.);
      float spots=max(smoothstep(-.03,.05,a*.80+dens-.50),smoothstep(-.03,.06,b*.70+dens*.80-.42));
      c=mix(ivory,ink,clamp(spots,0.,1.));
      if(part>1.5&&part<2.5)c=mix(c,ink,smoothstep(.80,.93,max(v,u))*.8);
      c=mix(c,vec3(.145,.158,.175)*(1.+.25*n1),young);
      float sc=scratch(p,1.7,.014,.3);
      c=mix(c,vec3(.42),sc*.35*(1.-young));
      rough=.36+.05*n2;
      if(part>3.5&&part<4.5)c=mix(mix(ivory,ink,.45),vec3(.09,.10,.11),young);`,
  },
};
