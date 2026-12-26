// The orca: bulls carry a tall straight fin, cows a curved one.
import { curve } from '../../core/math.js';
import { createFin } from '../anatomy/fins.js';

/** @type {import('./index.js').Body} */
export const orca = {
  gait: { beat: [2.3, 8.4], sweep: 0.088, hold: 3.0, neck: 0.05, bend: 1.05, row: 0.6, glide: 0.45, head: 0.1 },
  flesh: { iris: ['#2c1d16', '#18222e'], gum: '#c08a86', tongue: '#c07c80', throat: '#46181c', horn: '#000000', grain: 0.1, slit: 0.85 },

  draw: ({ bull }) => ({
    length: 10,
    nose: 4.3,
    tube: 10,
    top: curve(
      [0, 0.006, 0.02, 0.045, 0.075, 0.11, 0.17, 0.25, 0.33, 0.42, 0.5, 0.6, 0.7, 0.8, 0.88, 0.935, 0.97, 0.99, 1],
      [-0.16, -0.02, 0.1, 0.24, 0.42, 0.6, 0.8, 0.95, 1.03, 1.06, 1.02, 0.86, 0.64, 0.42, 0.29, 0.21, 0.1, 0.038, 0.022],
    ),
    low: curve(
      [0, 0.006, 0.02, 0.05, 0.08, 0.12, 0.18, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.91, 0.945, 0.975, 0.99, 1],
      [-0.22, -0.34, -0.43, -0.55, -0.67, -0.8, -0.95, -1.06, -1.13, -1.1, -0.96, -0.75, -0.52, -0.32, -0.225, -0.155, -0.05, 0, 0.018],
    ),
    wide: curve(
      [0, 0.006, 0.02, 0.05, 0.08, 0.12, 0.18, 0.25, 0.34, 0.44, 0.54, 0.64, 0.74, 0.83, 0.9, 0.95, 0.98, 1],
      [0, 0.15, 0.27, 0.43, 0.56, 0.69, 0.84, 0.95, 1.03, 1.02, 0.89, 0.68, 0.45, 0.265, 0.16, 0.1, 0.05, 0.003],
    ),
    middle: curve([0, 0.05, 0.12, 0.25, 0.4, 0.6, 0.8, 1], [-0.19, -0.2, -0.18, -0.12, -0.06, -0.02, 0.02, 0.02]),
    square: [curve([0, 0.1, 0.3, 1], [2, 2.1, 2.1, 1.95]), curve([0, 0.1, 0.3, 1], [2.1, 2.2, 2.15, 1.95])],
    mouth: {
      from: 0,
      corner: 0.112,
      lip: curve([0, 0.03, 0.07, 0.1, 0.12, 0.16, 0.25, 1], [0.53, 0.53, 0.535, 0.525, 0.515, 0.5, 0.5, 0.5]),
      hinge: { y: -0.36, s: 0.122 },
      open: 0.62,
      vault: 0.35,
      bowl: 0.42,
      teeth: { lower: 12, upper: 12, height: 0.11, width: 0.036 },
      tongue: { from: 0.26, to: 1.18, wide: 0.66, high: 1.12, furrow: 0.12, lifts: 0.1 },
    },
    eye: { s: 0.137, f: 0.466, size: 0.06, sink: 0.6 },
    holes: { s: 0.152, x: 0, count: 1 },
    // the side fins of an orca are paddles, and those of a bull grow on and on
    sideFin: createFin({
      at: [0.66, -0.45, 1.78],
      front: '0,0.17 0.22,0.14 0.44,0.1 0.72,-0.02 0.98,-0.23 1.17,-0.5 1.27,-0.8',
      tip: [1.24, -1.04],
      rear: '0,-0.5 0.22,-0.51 0.38,-0.58 0.56,-0.72 0.74,-0.89 0.92,-1.04 1.1,-1.12',
      grown: [bull ? 1.32 : 1, 0.22, -0.18],
      fat: bull ? [0.26, 0.25, 0.2, 0.14, 0.08] : [0.21, 0.2, 0.155, 0.11, 0.065],
      hang: [-0.45, -0.12],
      flow: [0.36, 0.16, 0.2, 0.27],
    }),
    tail: createFin({
      at: [0, 0.02, -5.7],
      front: '0,1.07 0.13,0.9 0.32,0.74 0.56,0.54 0.8,0.31 1,0.07 1.16,-0.14 1.25,-0.28',
      tip: [1.31, -0.4],
      rear: '0,0 0.03,-0.07 0.09,-0.14 0.22,-0.185 0.45,-0.19 0.7,-0.195 0.93,-0.23 1.12,-0.305 1.24,-0.37',
      grown: [bull ? 1.18 : 1, 0, 0],
      fat: [0.27, 0.21, 0.14, 0.09, 0.05],
      hang: [0, bull ? -0.3 : -0.04], // the tips of old bulls curl down
      flow: [0.4, 0.15, 0, 0.24],
    }),
    backFin: createFin(
      bull
        ? {
            way: 'up',
            at: [0, 0.66, 0],
            front: '0,0.8 0.36,0.34 0.8,0.05 1.3,-0.24 1.8,-0.49 2.25,-0.7 2.55,-0.85',
            tip: [2.71, -0.98],
            rear: '0,-1.66 0.22,-1.43 0.44,-1.31 0.86,-1.21 1.36,-1.13 1.86,-1.08 2.3,-1.05 2.57,-1.04',
            fat: [0.3, 0.27, 0.2, 0.13, 0.06],
            flow: [0.55, 0.2, 0.38, 0.36],
          }
        : {
            way: 'up',
            at: [0, 0.66, 0],
            front: '0,0.62 0.36,0.2 0.62,-0.06 0.88,-0.34 1.12,-0.65 1.31,-0.97 1.43,-1.24',
            tip: [1.49, -1.47],
            rear: '0,-1.62 0.22,-1.38 0.42,-1.21 0.64,-1.09 0.88,-1.06 1.11,-1.13 1.31,-1.28 1.43,-1.42',
            fat: [0.26, 0.23, 0.15, 0.09, 0.045],
            flow: [0.5, 0.19, 0.32, 0.32],
          },
    ),
  }),

  skin: {
    wash: [0.05, 0.05, 0.06],
    belly: [0.88, 0.87, 0.86],
    share: `
      float white(float s,float f,vec3 p,float side){
        float a=uVar.x-.5,b=uVar.y-.5;
        // eye patch: a tilted drop just above and behind the eye
        vec2 e=vec2((s-.182-.006*b)/(.050+.012*a),(f-.372+(s-.18)*(.55+.5*b))/(.056+.014*b));
        float patchy=1.-smoothstep(.95,1.03,length(e*vec2(1.,1.+.55*max(e.x,0.)))+.02*gn(p*5.));
        // chin and throat, narrow between the side fins, then a trident on the belly
        float line=.575+.145*smoothstep(.10,.21,s)+.125*smoothstep(.21,.32,s)-.105*smoothstep(.40,.56,s)+.45*smoothstep(.765,.835,s);
        float belly=smoothstep(-.006,.006,f-line+.012*gn(p*2.3));
        // the lobes that sweep up the flanks
        vec2 q=vec2(s*10.,f*2.5),A=vec2(5.95,2.02),B=vec2(7.35+.5*b,1.30-.16*a),d=B-A;
        float t=clamp(dot(q-A,d)/dot(d,d),0.,1.),r=mix(.34,.075,t)*(1.+.3*a)+.10*sin(t*3.14);
        float lobe=1.-smoothstep(-.012,.012,length(q-A-d*t)-r);
        return max(patchy,max(belly,lobe));
      }
      float saddle(float s,float f,vec3 p,float side){
        float a=uVar.z-.5,b=uVar.w-.5;
        vec2 q=vec2((s-.590-.01*a)*10.,(f-.105)*2.6);
        q.y+=q.x*.20;
        float d=length(q*vec2(.86-.25*a,1.9-.6*b))-.60+.05*gn(p*4.);
        // some carry a black hook in the grey
        vec2 k=q-vec2(-.28+.2*b,.02);
        float hook=(1.-smoothstep(.05,.11,abs(length(k)-.20)))*step(k.y*side*0.+k.x,.12)*step(.05,b);
        return (1.-smoothstep(-.14,.12,d+.05*gn(p*vec3(9.,9.,3.))))*(1.-.85*hook);
      }`,
    relief: `
      h+=grain(p)*.30-creases(p)*.25;
      if(part<.5){
        float r=length(vec2(p.x*.62,p.z-uHole.y-.55*p.x*p.x*4.));
        h-=.030*exp(-r*r/.0009)*step(f,.3);
        h+=.010*exp(-r*r/.012)*step(f,.3);
        h+=lids(p)*.8;
        h-=.0016*rake(p,1.3,.10,.4);
      }`,
    colour: `
      vec3 black=vec3(.0065,.0070,.0100)*(1.+.5*n1),pure=mix(vec3(.70,.69,.68),vec3(.80,.79,.78),smoothstep(-.3,.3,n2));
      pure=mix(pure,vec3(.78,.42,.20),young*.85);
      black=mix(black,vec3(.020,.019,.024),young); // calves are tinged with orange
      float w=0.,g=0.;
      if(part<.5){w=white(s,f,p,side);g=saddle(s,f,p,side)*(1.-.75*young);}
      else if(part>1.5&&part<2.5&&under>0.){
        float rim=min(min(v,1.-v)*3.2,min((1.-u)*4.,1.));
        w=smoothstep(.16,.22,rim+.05*n2);
      }
      c=mix(black,vec3(.052,.056,.064)*(1.+.5*n2+.3*gn(p*9.)),g);
      c=mix(c,pure,w);
      float sc=rake(p,1.3,.10,.42)+.6*scratch(p,2.1,.014,.25);
      c=mix(c,mix(vec3(.085,.088,.098),vec3(.40,.38,.37),w),clamp(sc,0.,1.)*.55*(1.-young));
      rough=mix(.27,.36,w)+.03*n2;
      if(part>3.5)c=black;`,
  },
};
