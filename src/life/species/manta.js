// The manta: all wing. Ten drawing units from wing tip to wing tip.
import { curve, max, sqrt } from '../../core/math.js';
import { createFin } from '../anatomy/fins.js';

/** the edges of the wings of a ray meet in a round tip */
function rounded(front, rear) {
  const edge = (side) => (u) => {
    const past = max(0, u - 0.88) / 0.12;
    const half = ((front(u) - rear(u)) / 2) * sqrt(max(0, 1 - past ** 2.2));
    return (front(u) + rear(u)) / 2 + side * half;
  };
  return { lead: edge(1), trail: edge(-1) };
}

/** @type {import('./index.js').Body} */
export const manta = {
  gait: { beat: [1.5, 5.0], sweep: 0.3, hold: 1.5, neck: 0.04, bend: 0.5, row: 0, glide: 0.45, head: 0.05 },
  flesh: { iris: ['#4a3a26', '#2c2620'], gum: '#a39d9b', throat: '#08070a', horn: '#3a3438', grain: 0.6, slit: 0.95 },

  draw: () => ({
    length: 5.6,
    nose: 2.05,
    tube: 4.3,
    disc: {
      reach: 5,
      ...rounded(
        curve(
          [0, 0.1, 0.17, 0.21, 0.26, 0.34, 0.45, 0.6, 0.75, 0.88, 0.96, 1],
          [2.02, 2.04, 2.0, 1.86, 1.62, 1.34, 1.08, 0.66, 0.12, -0.52, -0.99, -1.25],
        ),
        curve(
          [0, 0.04, 0.09, 0.14, 0.22, 0.35, 0.5, 0.65, 0.8, 0.92, 1],
          [-2.1, -2.06, -1.9, -1.72, -1.54, -1.24, -0.98, -0.86, -0.93, -1.2, -1.55],
        ),
      ),
      over: curve([0, 0.08, 0.16, 0.25, 0.4, 0.6, 0.8, 1], [0.52, 0.48, 0.38, 0.27, 0.17, 0.095, 0.045, 0.008]),
      under: curve([0, 0.08, 0.16, 0.25, 0.4, 0.6, 0.8, 1], [0.42, 0.4, 0.32, 0.21, 0.12, 0.06, 0.03, 0.006]),
    },
    mouth: { reach: 0.165, depth: 1.05, hinge: { y: -0.05, z: 0.62 }, open: 0.27 },
    lobe: { at: [0.9, -0.04, 1.86], length: 1.2, wide: 0.5 },
    eye: { at: [1.15, 0.0, 1.8], size: 0.1, sink: 0.35 },
    tailLength: 4.2,
    backFin: createFin({
      way: 'up',
      at: [0, 0.06, 0],
      front: '0,-1.62 0.12,-1.78 0.22,-1.93 0.3,-2.07',
      tip: [0.35, -2.22],
      rear: '0,-2.2 0.1,-2.18 0.2,-2.18 0.3,-2.2',
      fat: [0.1, 0.08, 0.05, 0.02],
    }),
  }),

  skin: {
    wash: [0.16, 0.16, 0.18],
    belly: [0.8, 0.8, 0.79],
    over: [0.11, 0.11, 0.13], // its back and its belly are two pictures
    share: `
      float slot(vec3 p){
        float m=0.;
        for(int i=0;i<5;i++){
          float k=float(i);
          vec2 a=vec2(.80-.055*k,.98-.27*k),b=vec2(.36-.02*k,.80-.27*k),q=vec2(abs(p.x),p.z),d=b-a;
          float t=clamp(dot(q-a,d)/dot(d,d),0.,1.);
          q-=a+d*t+vec2(0.,.05*sin(t*3.14));
          m=max(m,exp(-dot(q,q)/.0014)*(.35+.65*sin(t*3.14)));
        }
        return m;
      }`,
    relief: `
      h+=grain(p)*.8+.0016*gn(p*vec3(46.));
      if(part<.5&&side<0.){h-=.055*slot(p);}
      if(part<.5)h+=.012*sin(abs(p.x)*9.+p.z*2.)*smoothstep(.5,1.6,abs(p.x))*(1.-smoothstep(2.4,4.,abs(p.x)))*(.5+.5*n1);`,
    // side: 1 the back, -1 the belly. uVar: size of the shoulder patches, how many spots on the belly, dark morph, tint
    colour: `
      vec3 ink=mix(vec3(.0095,.0105,.0150),vec3(.020,.021,.028),smoothstep(-.3,.4,n1+.3*n2)),
        pure=mix(vec3(.60,.60,.59),vec3(.72,.71,.69),smoothstep(-.3,.3,n2));
      float x=abs(p.x),z=p.z,w=0.,dark=step(.86,uVar.z);
      if(part<.5&&side>0.){
        // Two mirrored patches begin behind the eyes, run inward and fade out toward the wings. The black between them is a Y. That of a giant manta is a T
        // with sharp edges
        float k=mix(.66,1.26,uVar.x),wob=.16*gn(p*1.7)+.08*gn(p*4.)+.04*gn(p*9.);
        float front=1.-smoothstep(-.10,.16,z-min(1.7*x-.58,2.25-.87*x)+.24*(uVar.w-.5)+wob*.6),inner=smoothstep(.34,.56,x+.10*(z-.5)+wob),
          hyp=1.-smoothstep(-.30,.42,(x-.55)*.46/k+(.80-z)*.80/k-.92+wob*1.6);
        w=front*inner*hyp;
        w*=mix(.55,1.,uVar.z)*(.55+.45*smoothstep(-.2+uVar.w*.5,.8,z));
        w=max(w,.55*smoothstep(4.4,5.,x+.2*n1)*smoothstep(-.9,-.6,z));
        w*=1.-dark*.9;
        c=mix(ink,pure*.80,w);
      }else if(part<.5){
        // white up to the mouth. A giant manta is black there, has a dark hind edge, large dark flares beside its last gills and spots only behind them
        float rim=smoothstep(-.02,.16,vI.w-.93+.10*n1);
        w=1.-rim*.55;
        w*=1.-.80*smoothstep(3.9,4.8,x+.3*n1)*(.5+.5*uVar.w);
        vec3 q=cells(vec3(p.xz*3.1,4.));
        float behind=(1.-smoothstep(.55,1.35,x))*smoothstep(-1.75,-1.35,z)*(1.-smoothstep(-.35,.15,z)),
          between=(1.-smoothstep(.20,.32,x))*smoothstep(-.5,-.2,z)*(1.-smoothstep(.75,1.05,z)),
          along=smoothstep(.70,.80,vI.w)*(1.-smoothstep(.93,.98,vI.w))*(1.-smoothstep(2.6,3.4,x)),
          spot=(1.-smoothstep(.20,.33,q.x+.05*gn(p*9.)))*step(1.-(.30+.65*uVar.y),q.z);
        w*=1.-spot*max(behind,max(between,along))*.95;
        w*=1.-.70*exp(-dot(vec2(x-.72,z+.12),vec2(x-.72,z+.12))/.012); // a small dark mark beside the last gills
        w*=1.-dark*.88;
        c=mix(ink*1.8,pure,w);
        c=mix(c,vec3(.020,.017,.020),slot(p)*.85);
      }else c=part>11.5?mix(ink,pure*.5,smoothstep(.1,.5,n2)*.25):ink;
      c*=.94+.12*gn(p*vec3(20.));
      rough=.38+.05*n2;
      if(part>3.5&&part<4.5)c=ink;`,
  },
};
