// The sperm whale: a third of it is head, and behind that it is wrinkled like a prune.
import { bump, curve } from '../../core/math.js';
import { createFin } from '../anatomy/fins.js';

/** @type {import('./index.js').Body} */
export const spermwhale = {
  gait: { beat: [1.3, 4.6], sweep: 0.078, hold: 2.7, neck: 0.03, bend: 0.72, row: 0.35, glide: 0.5, head: 0.04 },
  flesh: { iris: ['#2a1c16', '#1a1418'], gum: '#d9cfc8', tongue: '#cfa7a4', throat: '#5a3034', horn: '#000000', grain: 0.5, slit: 0.8 },

  draw: () => ({
    length: 10,
    nose: 4.35,
    tube: 10,
    spacing: 1.9, // more rings at the blunt front
    top: curve(
      [0, 0.003, 0.008, 0.018, 0.035, 0.08, 0.15, 0.22, 0.28, 0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.9, 0.96, 1],
      [0.2, 0.5, 0.7, 0.86, 0.96, 1.03, 1.06, 1.05, 1.01, 0.98, 0.99, 0.94, 0.82, 0.68, 0.52, 0.37, 0.25, 0.11, 0.022],
    ),
    low: curve(
      [0, 0.003, 0.008, 0.018, 0.035, 0.08, 0.15, 0.22, 0.28, 0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.9, 0.96, 1],
      [0.05, -0.17, -0.31, -0.41, -0.48, -0.55, -0.62, -0.73, -0.9, -1.03, -1.07, -0.98, -0.82, -0.63, -0.45, -0.3, -0.19, -0.075, 0.018],
    ),
    wide: curve(
      [0, 0.003, 0.008, 0.018, 0.035, 0.08, 0.15, 0.22, 0.28, 0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.9, 0.96, 1],
      [0, 0.24, 0.39, 0.51, 0.6, 0.69, 0.74, 0.78, 0.82, 0.87, 0.89, 0.81, 0.66, 0.49, 0.34, 0.225, 0.135, 0.07, 0.003],
    ),
    middle: curve([0, 0.03, 0.1, 0.2, 0.3, 0.4, 0.6, 1], [0.14, 0.3, 0.36, 0.28, 0.08, -0.04, -0.02, 0.02]),
    square: [
      curve([0, 0.05, 0.2, 0.32, 0.5, 1], [2.2, 3.1, 3.0, 2.3, 2.1, 2]),
      curve([0, 0.05, 0.2, 0.3, 0.42, 1], [2, 1.75, 1.55, 1.9, 2.1, 2]),
    ],
    mouth: {
      from: 0.075,
      corner: 0.272,
      lip: curve([0, 0.07, 0.078, 0.1, 0.16, 0.22, 0.262, 0.285, 0.33, 0.45, 1], [1, 1, 0.985, 0.9, 0.86, 0.82, 0.755, 0.7, 0.6, 0.5, 0.5]),
      hinge: { y: -0.62, s: 0.278 },
      open: 1.02,
      vault: 0.2,
      bowl: 0.3,
      // a long narrow rod instead of a broad lower jaw: half its width and its depth from tip to hinge
      rod: {
        wide: curve([0, 0.12, 0.5, 0.8, 1], [0.05, 0.085, 0.095, 0.17, 0.34]),
        deep: curve([0, 0.12, 0.5, 0.8, 1], [0.05, 0.1, 0.13, 0.2, 0.3]),
      },
      teeth: { lower: 21, upper: 0, height: 0.13, width: 0.036 },
      tongue: { from: 0.84, to: 1.1, wide: 0.8, high: 1.5, pulls: 0.2 }, // the smallest of all whales, behind the last teeth
    },
    shape(p, s, f) {
      const top = f < 0.4 ? 1 : 0;
      // a low hump, and knuckles behind it
      p[1] +=
        (0.17 * bump(s, 0.652, 0.03) +
          0.045 *
            (bump(s, 0.718, 0.012) + bump(s, 0.756, 0.012) + bump(s, 0.792, 0.012) + bump(s, 0.826, 0.011) + 0.7 * bump(s, 0.858, 0.01))) *
        bump(p[0], 0, 0.12) *
        top;
      p[1] -= 0.035 * bump(s, 0.308, 0.03) * bump(p[0], 0, 0.5) * top; // a dip where the skull ends
    },
    eye: { s: 0.291, f: 0.59, size: 0.055, sink: 0.62 },
    holes: { s: 0.03, x: 0.2, count: 1, lift: 0.02, size: [0.055, 0.17] },
    sideFin: createFin({
      at: [0.58, -0.42, 0.86],
      front: '0,0.1 0.22,0.08 0.4,0.04 0.59,-0.06 0.76,-0.22 0.88,-0.41',
      tip: [0.92, -0.6],
      rear: '0,-0.46 0.22,-0.46 0.38,-0.51 0.54,-0.6 0.7,-0.69 0.84,-0.7',
      fat: [0.2, 0.18, 0.14, 0.095, 0.06],
      hang: [-0.45, -0.1],
      flow: [0.3, 0.13, 0.15, 0.2],
    }),
    tail: createFin({
      at: [0, 0.02, -5.65],
      front: '0,1.34 0.13,1.17 0.32,0.97 0.58,0.69 0.84,0.38 1.07,0.08 1.25,-0.16 1.36,-0.31',
      tip: [1.42, -0.43],
      rear: '0,0 0.03,-0.1 0.09,-0.21 0.22,-0.3 0.45,-0.34 0.72,-0.36 0.98,-0.38 1.2,-0.42 1.35,-0.45',
      fat: [0.26, 0.21, 0.15, 0.095, 0.05],
      flow: [0.42, 0.15, 0, 0.25],
    }),
  }),

  skin: {
    wash: [0.2, 0.19, 0.2],
    belly: [0.26, 0.24, 0.25],
    relief: `
      h+=grain(p)*.8;
      float old=1.-.75*young;
      if(part<.5){
        float body=smoothstep(.27,.36,s)*(1.-smoothstep(.84,.96,s));
        // wrinkled like a prune from the eyes to the tail
        vec3 q=p*vec3(3.4,3.4,.62)+.38*vec3(gn(p*1.6),gn(p*1.6+9.),0.);
        float w=max(0.,1.-abs(gn(q))),x=max(0.,1.-abs(gn(q*vec3(2.1,2.1,1.9)+5.)));
        h+=old*body*(.034*pow(w,2.2)+.015*pow(x,2.4)-.02);
        h+=old*(1.-body)*.005*pow(max(0.,1.-abs(gn(p*vec3(5.,5.,1.4)))),3.);
        for(int i=0;i<4;i++){
          float k=float(i)-1.5;
          h-=.020*exp(-pow(abs((abs(p.x)-(.09+.10*abs(k))-.02*gn(p*3.))/.012),2.))*step(.8,f)*smoothstep(.285,.31,s)
            *(1.-smoothstep(.36,.42,s+.02*k));
        } // short throat furrows
        // one blowhole, in front and on the left: a long S
        vec2 b=vec2(p.x-uHole.x-.045*sin((p.z-uHole.y)*11.),max(abs(p.z-uHole.y)-.13,0.));
        float r=length(b);
        h-=.055*exp(-r*r/.0008)*step(f,.4);
        h+=.020*exp(-r*r/.008)*step(f,.4);
        h+=lids(p);
      }else h+=.006*pow(max(0.,1.-abs(gn(p*vec3(6.,6.,2.)))),3.);
      h-=.0030*scratch(p,1.3,.020,.4);`,
    // uVar: how pale the forehead is, white on the belly, scars, tint
    colour: `
      vec3 base=mix(vec3(.030,.027,.031),vec3(.062,.054,.056),smoothstep(-.35,.45,n1+.3*n2));
      base=mix(base,vec3(.090,.092,.098),young*.8);
      c=base;
      float old=1.-.85*young;
      if(part<.5){
        float head=1.-smoothstep(.20,.32,s);
        // circles left by the suckers of large squid, most of them around the mouth
        float ring=rings(p,2.6,.34*uVar.z+.06,.17)+rings(p+17.,4.4,.30*uVar.z+.05,.15);
        c=mix(c,vec3(.30,.27,.265),clamp(ring,0.,1.)*old*(head*.75+.12));
        float line=scratch(p,1.5,.014,.55)+rake(p,1.1,.10,.35);
        c=mix(c,vec3(.30,.27,.26),clamp(line,0.,1.)*old*(.20+.45*head)*(.3+uVar.z));
        // a pale swirl grows on the forehead of old animals
        float swirlMark=(1.-smoothstep(.02,.10,s+.03*n1))*smoothstep(-.1,.45,fb(p*2.2+61.,4)+uVar.x*.5-.2);
        c=mix(c,vec3(.27,.245,.24),swirlMark*old*.75);
        // white lips and a white jaw
        float lips=smoothstep(.055,.085,s)*(1.-smoothstep(.27,.32,s))*smoothstep(.79,.87,f+.03*n2);
        c=mix(c,vec3(.52,.48,.45),lips*(.55+.45*smoothstep(-.3,.2,n2))*(.55+.45*old));
        float belly=smoothstep(.80,.92,f)*smoothstep(.10,.32,fb(p*1.4+21.,4)+.35*uVar.y-.12)*smoothstep(.42,.5,s)
          *(1.-smoothstep(.72,.80,s));
        c=mix(c,vec3(.36,.33,.32),belly*.8);
        c=mix(c,vec3(.17,.17,.175),young*smoothstep(.72,.9,f)*.6);
      }
      float peel=smoothstep(.22,.40,fb(p*2.6+71.,4))*.30*uVar.w*old;
      c=mix(c,vec3(.125,.115,.118),peel); // it sheds skin all the time
      c*=.90+.22*gn(p*vec3(24.,24.,7.));
      if(part>3.5)c=base*.8;
      rough=.46+.07*n2;`,
  },
};
