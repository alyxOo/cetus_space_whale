// The scalloped hammerhead: its head is a wing with an eye at each end.
import { curve } from '../../core/math.js';
import { createFin } from '../anatomy/fins.js';
import { LIPS, UNDERSIDES } from '../anatomy/parts.js';

/** @type {import('./index.js').Body} */
export const hammerhead = {
  gait: { beat: [2.6, 9.0], sweep: 0.11, hold: 5.0, neck: 0.12, bend: 1.7, row: 0.22, glide: 0.08, head: 0.05 },
  // its pupils are nearly round, only a little wider than high
  flesh: { iris: ['#7d6c48', '#4d4530'], gum: '#c49a96', throat: '#3a181c', horn: '#000000', grain: 0.5, slit: 0.12 },

  draw: () => ({
    length: 10,
    nose: 4.1,
    tube: 7.7,
    fish: true,
    top: curve(
      [0, 0.01, 0.03, 0.06, 0.1, 0.16, 0.24, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.92, 1],
      [0.02, 0.09, 0.13, 0.17, 0.24, 0.37, 0.52, 0.6, 0.61, 0.54, 0.44, 0.33, 0.23, 0.155, 0.1],
    ),
    low: curve(
      [0, 0.01, 0.03, 0.06, 0.1, 0.16, 0.24, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.92, 1],
      [-0.03, -0.1, -0.14, -0.19, -0.26, -0.35, -0.45, -0.51, -0.51, -0.45, -0.35, -0.25, -0.17, -0.12, -0.08],
    ),
    wide: curve(
      [0, 0.01, 0.03, 0.06, 0.1, 0.14, 0.2, 0.27, 0.35, 0.44, 0.54, 0.64, 0.74, 0.84, 0.91, 0.96, 0.985, 1],
      [0, 0.3, 0.46, 0.5, 0.44, 0.4, 0.42, 0.47, 0.49, 0.46, 0.39, 0.3, 0.22, 0.15, 0.105, 0.06, 0.025, 0.003],
    ),
    middle: curve([0, 0.1, 0.2, 0.4, 1], [0, -0.02, -0.03, -0.02, 0.01]),
    square: [() => 2, () => 2.1],
    mouth: {
      from: 0.062,
      corner: 0.128,
      lip: curve([0, 0.055, 0.064, 0.08, 0.105, 0.128, 0.15, 0.2, 0.3, 1], [1, 1, 0.97, 0.87, 0.8, 0.755, 0.7, 0.6, 0.5, 0.5]),
      hinge: { y: -0.16, s: 0.136 },
      open: 0.72,
      vault: 0.42,
      bowl: 0.4,
      teeth: { lower: 14, upper: 15, height: 0.055, width: 0.022, behind: 1 },
    },
    // the hammer: half its width, its edges, and how thick it is
    hammer: {
      reach: 1.42,
      lead: curve([0, 0.1, 0.22, 0.34, 0.46, 0.58, 0.72, 0.86, 1], [4.06, 4.16, 4.24, 4.17, 4.2, 4.18, 4.08, 3.97, 3.78]),
      trail: curve([0, 0.2, 0.35, 0.5, 0.7, 0.9, 1], [3.1, 3.14, 3.36, 3.48, 3.48, 3.42, 3.36]),
      thick: curve([0, 0.3, 0.7, 0.9, 1], [0.34, 0.25, 0.19, 0.21, 0.2]),
    },
    eye: { at: [1.415, 0.005, 3.62], size: 0.078, sink: 0.5 },
    gills: { from: 0.2, to: 0.29, count: 5 },
    sideFin: createFin({
      at: [0.24, -0.16, 1.78],
      front: '0,0.36 0.2,0.3 0.4,0.21 0.64,0.06 0.87,-0.14 1.06,-0.36 1.2,-0.55',
      tip: [1.285, -0.71],
      rear: '0,-0.3 0.2,-0.31 0.36,-0.34 0.55,-0.41 0.77,-0.51 0.98,-0.61 1.14,-0.68 1.23,-0.71',
      fat: [0.14, 0.12, 0.085, 0.055, 0.03],
      hang: [-0.4, -0.1],
      flow: [0.22, 0.09, 0.12, 0.15],
    }),
    tailUp: createFin({
      way: 'up',
      at: [0, 0, -3.6],
      front: '0,0.66 0.14,0.35 0.3,0.08 0.55,-0.33 0.85,-0.83 1.15,-1.36 1.42,-1.86 1.6,-2.25',
      tip: [1.7, -2.52],
      rear: '0,-0.36 0.2,-0.49 0.42,-0.73 0.72,-1.11 1.02,-1.55 1.27,-1.95 1.44,-2.25 1.59,-2.47',
      fat: [0.16, 0.13, 0.09, 0.055, 0.03],
      flow: [0.26, 0.08, 0, 0.15],
    }),
    tailDown: createFin({
      way: 'down',
      at: [0, 0, -3.6],
      front: '0,0.66 0.12,0.39 0.26,0.17 0.44,-0.11 0.62,-0.39 0.77,-0.63 0.86,-0.79',
      tip: [0.91, -0.91],
      rear: '0,-0.36 0.16,-0.36 0.34,-0.41 0.53,-0.52 0.7,-0.67 0.82,-0.8 0.88,-0.87',
      fat: [0.16, 0.13, 0.09, 0.055, 0.03],
      flow: [0.26, 0.08, 0, 0.15],
    }),
    backFin: createFin({
      way: 'up',
      at: [0, 0.28, 0],
      front: '0,2.36 0.34,2 0.58,1.81 0.88,1.55 1.18,1.24 1.44,0.94 1.61,0.7',
      tip: [1.7, 0.49],
      rear: '0,0.76 0.26,0.9 0.5,0.93 0.78,0.88 1.08,0.77 1.36,0.63 1.56,0.51',
      fat: [0.17, 0.14, 0.095, 0.06, 0.03],
      flow: [0.32, 0.11, 0.2, 0.18],
    }),
    small: [
      createFin({
        way: 'up',
        at: [0, 0.08, 0],
        front: '0,-1.86 0.14,-2.05 0.24,-2.2 0.33,-2.4 0.39,-2.6',
        tip: [0.43, -2.84],
        rear: '0,-2.58 0.12,-2.48 0.22,-2.48 0.31,-2.6 0.385,-2.76',
        fat: [0.08, 0.065, 0.045, 0.02],
        flow: [0.14, 0.055, 0.09, 0.08],
      }),
      createFin({
        way: 'down',
        at: [0, -0.04, 0],
        front: '0,-1.74 0.15,-1.95 0.28,-2.12 0.4,-2.32 0.48,-2.5',
        tip: [0.52, -2.71],
        rear: '0,-2.56 0.13,-2.46 0.26,-2.42 0.38,-2.5 0.475,-2.63',
        fat: [0.08, 0.065, 0.045, 0.02],
        flow: [0.14, 0.055, 0.09, 0.08],
      }),
    ],
    pelvic: createFin({
      at: [0.1, -0.18, -0.5],
      front: '0,0.25 0.2,0.19 0.36,0.07 0.5,-0.09',
      tip: [0.58, -0.25],
      rear: '0,-0.27 0.2,-0.27 0.35,-0.28 0.5,-0.29',
      fat: [0.09, 0.075, 0.05, 0.02],
      hang: [-0.65, -0.1],
      flow: [0.14, 0.055, 0.08, 0.09],
    }),
  }),

  skin: {
    wash: [0.32, 0.29, 0.25],
    belly: [0.8, 0.78, 0.75],
    // the closed mouth: an arch below the head. Both lips lie in one row of the picture, on the right side and on the left
    share: `
      float lips(float s){
        float y=gl_FragCoord.y/uBelow*${UNDERSIDES},off=min(abs(y-${LIPS[0].toFixed(4)}),abs(y-${LIPS[1].toFixed(4)}));
        return (1.-smoothstep(.002,.008,off))*smoothstep(.060,.066,s)*(1.-smoothstep(.120,.134,s));
      }`,
    relief: `
      h+=grain(p)*.45+.0008*gn(p*vec3(95.,95.,60.));
      if(part<.5){
        h-=.010*lips(s);
        h-=.040*slits(s,f,.30,.60);
        h+=.012*slits(s+.005,f,.30,.60);
        h-=.0035*exp(-pow(abs((f-.36)/.006),2.))*smoothstep(.26,.32,s);
      }`,
    colour: `
      vec3 bronze=mix(vec3(.105,.088,.062),vec3(.165,.142,.105),smoothstep(-.4,.4,n1+.25*n2)),grey=vec3(.105,.108,.108),
        belly=vec3(.64,.61,.56);
      bronze=mix(bronze,grey,uVar.x*.75);
      float low=0.;
      if(part<.5)low=smoothstep(.47,.66,f+.05*n1+.02*n2);
      else if(part<1.5){low=under;}
      else if(part<2.5)low=0.;
      c=mix(bronze,belly,low);
      if(part<.5)c*=1.-.8*lips(s);
      if(part<1.5&&part>.5)c=mix(c,vec3(.035,.032,.030),under*smoothstep(.80,.93,u)*.85);
      if(part>10.5)c=mix(bronze,vec3(.05,.045,.04),smoothstep(.75,.95,u)*.5);
      if(part>1.5&&part<2.5&&gl_FragCoord.y>uBelow)c=mix(c,vec3(.05,.045,.04),smoothstep(.7,.95,u)*.6);
      float sc=scratch(p,2.0,.014,.35);
      c=mix(c,vec3(.27,.25,.22),sc*.5*uVar.z*(1.-low));
      c*=.94+.12*gn(p*vec3(24.,24.,24.));
      rough=.40+.05*n2;
      if(part>3.5&&part<4.5)c=bronze*.7;`,
  },
};
