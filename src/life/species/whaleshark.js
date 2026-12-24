// The whale shark: a broad flat head with the mouth right in front, and a back full of stars.
import { bump, curve, hypot, smoothstep as step } from '../../core/math.js';
import { createFin } from '../anatomy/fins.js';

/** @type {import('./index.js').Body} */
export const whaleshark = {
  gait: { beat: [1.0, 3.8], sweep: 0.105, hold: 4.4, neck: 0.1, bend: 0.85, row: 0.2, glide: 0.12, head: 0.04 },
  flesh: { iris: ['#3a3630', '#4a4a46'], gum: '#b9aeb0', throat: '#141013', horn: '#1b1416', grain: 0.55, slit: 0 },

  draw: () => ({
    length: 10,
    nose: 4.3,
    tube: 8.3,
    fish: true,
    spacing: 1.75,
    top: curve(
      [0, 0.004, 0.012, 0.03, 0.08, 0.15, 0.22, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
      [0.02, 0.1, 0.15, 0.21, 0.31, 0.43, 0.55, 0.68, 0.78, 0.81, 0.75, 0.61, 0.43, 0.28, 0.17],
    ),
    low: curve(
      [0, 0.004, 0.012, 0.03, 0.08, 0.15, 0.22, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
      [-0.03, -0.13, -0.19, -0.26, -0.37, -0.49, -0.59, -0.67, -0.73, -0.71, -0.61, -0.47, -0.33, -0.21, -0.13],
    ),
    wide: curve(
      [0, 0.0015, 0.004, 0.012, 0.03, 0.08, 0.15, 0.22, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.94, 0.975, 1],
      [0, 0.42, 0.6, 0.77, 0.88, 0.98, 1.0, 0.97, 0.93, 0.87, 0.78, 0.65, 0.5, 0.35, 0.25, 0.155, 0.075, 0.004],
    ),
    middle: curve([0, 0.05, 0.15, 0.3, 0.5, 0.8, 1], [0, -0.02, -0.06, -0.08, -0.04, 0.02, 0.02]),
    square: [curve([0, 0.05, 0.2, 0.4, 1], [2.2, 2.6, 2.4, 2, 1.9]), curve([0, 0.05, 0.2, 0.4, 1], [2.2, 2.6, 2.4, 2.1, 1.9])],
    mouth: {
      from: 0,
      corner: 0.045,
      lip: curve([0, 0.004, 0.012, 0.028, 0.045, 0.07, 0.12, 1], [0.76, 0.74, 0.7, 0.61, 0.545, 0.52, 0.5, 0.5]),
      hinge: { y: -0.06, s: 0.075 },
      open: 0.56,
      vault: 0.62,
      bowl: 0.62,
      depth: 0.16, // the mouth is a cave that reaches far behind its corners
      lift: 0.34, // the snout rises a little as well
      tongue: false, // it has filter pads instead
    },
    shape(p, s, f) {
      // long ridges along the back and the sides, the lowest runs into the keel of the tail
      const along = step(0.17, 0.26, s) * (1 - 0.5 * step(0.9, 1, s));
      const ridge = bump(f, 0.0, 0.012) + bump(f, 0.15, 0.012) + bump(f, 0.255, 0.012) + bump(f, 0.36, 0.013);
      const keel = 2.4 * bump(f, 0.47, 0.03) * step(0.74, 0.9, s);
      const out = 0.036 * along * ridge + 0.05 * keel;
      const reach = hypot(p[0], p[1]) || 1;
      p[0] += (p[0] / reach) * out;
      p[1] += (p[1] / reach) * out;
    },
    eye: { s: 0.052, f: 0.475, size: 0.056, sink: 0.5 },
    gills: { from: 0.185, to: 0.285, count: 5 },
    sideFin: createFin({
      at: [0.62, -0.25, 1.95],
      front: '0,0.5 0.26,0.42 0.52,0.29 0.84,0.08 1.15,-0.18 1.43,-0.47 1.65,-0.73',
      tip: [1.785, -0.94],
      rear: '0,-0.48 0.26,-0.48 0.46,-0.5 0.72,-0.57 1.01,-0.68 1.31,-0.8 1.56,-0.89 1.71,-0.94',
      fat: [0.2, 0.18, 0.13, 0.08, 0.04],
      hang: [-0.32, -0.12],
      flow: [0.3, 0.13, 0.18, 0.22],
    }),
    // the tail stands upright, its upper half is much longer
    tailUp: createFin({
      way: 'up',
      at: [0, 0, -4],
      front: '0,0.8 0.22,0.44 0.45,0.16 0.75,-0.2 1.1,-0.65 1.45,-1.14 1.75,-1.6 1.92,-1.9',
      tip: [2, -2.12],
      rear: '0,-0.52 0.25,-0.57 0.5,-0.69 0.8,-0.92 1.12,-1.24 1.42,-1.59 1.68,-1.89 1.88,-2.08',
      fat: [0.24, 0.2, 0.14, 0.09, 0.045],
      flow: [0.36, 0.14, 0, 0.24],
    }),
    tailDown: createFin({
      way: 'down',
      at: [0, 0, -4],
      front: '0,0.8 0.18,0.47 0.36,0.23 0.58,-0.06 0.8,-0.38 0.99,-0.68 1.11,-0.91',
      tip: [1.175, -1.09],
      rear: '0,-0.52 0.2,-0.53 0.42,-0.58 0.65,-0.7 0.87,-0.86 1.03,-0.99 1.12,-1.07',
      fat: [0.24, 0.2, 0.14, 0.09, 0.045],
      flow: [0.36, 0.14, 0, 0.24],
    }),
    backFin: createFin({
      way: 'up',
      at: [0, 0.42, 0],
      front: '0,0.3 0.38,-0.14 0.58,-0.33 0.8,-0.54 1.02,-0.76 1.19,-0.97',
      tip: [1.29, -1.16],
      rear: '0,-1.54 0.24,-1.32 0.4,-1.22 0.58,-1.13 0.8,-1.07 1.01,-1.07 1.18,-1.12',
      fat: [0.24, 0.2, 0.13, 0.08, 0.04],
      flow: [0.36, 0.16, 0.24, 0.24],
    }),
    small: [
      createFin({
        way: 'up',
        at: [0, 0.16, 0],
        front: '0,-2.2 0.22,-2.42 0.36,-2.54 0.5,-2.68 0.6,-2.81',
        tip: [0.66, -2.92],
        rear: '0,-3.06 0.16,-2.95 0.3,-2.87 0.46,-2.85 0.59,-2.88',
        fat: [0.13, 0.1, 0.07, 0.03],
        flow: [0.2, 0.09, 0.13, 0.12],
      }),
      createFin({
        way: 'down',
        at: [0, -0.12, 0],
        front: '0,-2.4 0.18,-2.57 0.31,-2.69 0.43,-2.82 0.52,-2.93',
        tip: [0.57, -3.03],
        rear: '0,-3.14 0.14,-3.05 0.26,-2.98 0.4,-2.96 0.5,-2.99',
        fat: [0.13, 0.1, 0.07, 0.03],
        flow: [0.2, 0.09, 0.13, 0.12],
      }),
    ],
    pelvic: createFin({
      at: [0.2, -0.28, -1.05],
      front: '0,0.25 0.22,0.2 0.4,0.1 0.56,-0.05 0.67,-0.2',
      tip: [0.72, -0.33],
      rear: '0,-0.32 0.22,-0.31 0.37,-0.31 0.54,-0.34 0.66,-0.36',
      fat: [0.13, 0.11, 0.08, 0.035],
      hang: [-0.6, -0.1],
      flow: [0.18, 0.08, 0.1, 0.12],
    }),
  }),

  skin: {
    wash: [0.2, 0.22, 0.25],
    belly: [0.77, 0.77, 0.76],
    relief: `
      h+=grain(p)*.5+.0009*gn(p*vec3(90.,90.,60.));
      if(part<.5){
        h-=.075*slits(s,f,.17,.56);
        h+=.028*slits(s+.006,f,.17,.56);
        h+=lids(p);
        float r=length(vec2(p.z-uEyeAt.z+.34,(p.y-uEyeAt.y-.04)*1.2));
        h-=.05*exp(-r*r/.0016);
      }`,
    // uVar moves the rows, uSeed scatters the spots: divers tell the animals apart by them, with software made for star maps
    colour: `
      vec3 back=mix(vec3(.026,.045,.066),vec3(.050,.074,.096),smoothstep(-.4,.4,n1+.3*n2)),
        pale=mix(vec3(.46,.50,.47),vec3(.62,.63,.56),smoothstep(-.3,.3,n2)),belly=vec3(.60,.61,.59);
      float w=0.;
      float x=p.z,y;
      if(part<.5){
        float girth=sin(3.1416*clamp(s*.9+.08,0.,1.));
        y=f*(1.4+1.5*girth);
        float head=1.-smoothstep(.13,.20,s+.02*n1);
        // behind the head: pale upright lines, and between them rows of spots
        float col=(x+uVar.x*.5+.035*gn(vec3(y*2.,x*.4,3.)))/.40,i=floor(col),k=col-i;
        float bar=(1.-smoothstep(.030,.075,abs(k-.5)))*smoothstep(-.35,.0,gn(vec3(i*7.3,y*2.6,5.)));
        float row=k<.5?i:i+1.,gridY=(y+.11*h11(row*3.7+uVar.y*9.))/.215,j=floor(gridY);
        vec2 o=vec2(h21(vec2(row,j)+uVar.xy*31.),h21(vec2(j,row)+uVar.zw*17.))-.5;
        vec2 d=vec2((k<.5?k:k-1.)+o.x*.16,(gridY-j-.5+o.y*.30)*.215/.40);
        float r=.105+.055*h21(vec2(j,row*3.)+uVar.yz*7.);
        float dots=1.-smoothstep(r*.72,r,length(d));
        w=max(bar*.85,dots)*(1.-head);
        // the head is strewn with small spots
        vec3 z=cells(p*vec3(6.2,6.2,6.2));
        w=max(w,(1.-smoothstep(.17,.25,z.x))*step(.12,z.z)*head);
        float low=smoothstep(.60,.70,f+.05*n1+.03*n2-.11*(1.-smoothstep(.02,.09,s)));
        w*=1.-low;
        c=mix(back,pale,w);
        c=mix(c,belly,low);
      }else{
        vec3 z=cells(p*vec3(4.2,4.2,4.2));
        w=(1.-smoothstep(.16,.24,z.x))*step(.2,z.z);
        c=mix(back,pale,w*.9);
        if(part>.5&&part<1.5)c=mix(c,belly*mix(1.,.75,smoothstep(.7,1.,v)),under);
        if(part>3.5)c=back*.8;
      }
      if(part<.5)c*=1.-.82*slits(s,f,.17,.56);
      c*=.93+.13*gn(p*vec3(26.,26.,26.));
      rough=.50+.05*n2;`,
  },
};
