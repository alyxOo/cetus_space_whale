// What the small fish of the schools look like: a form (see fishGeometry in life/fish.js) and the code that paints it (see fishPaint there).
// Sizes and habits stand in life/school/habits.js, under the same names.
import { spindle } from '../fish.js';

export const LOOKS = {
  sardine: {
    geometry: {
      high: spindle(0.095, 0.36, 0.2),
      wide: spindle(0.05, 0.34, 0.16),
      tail: 0.13,
      fins: [
        [0.42, 0.06, 0.13, 0.05, 1],
        [0.7, 0.03, 0.12, 0.02, -1],
        [0.24, 0.07, 0.05, 0.07, 0],
      ],
    },
    colour: `
        c=mix(vec3(.55,.62,.68),vec3(.015,.07,.16),smoothstep(.05,.55,h));
        float d=length(vec2((fract(u*9.)-.5)/9.,h*.07-.012));
        c*=1.-.8*smoothstep(.018,.010,d)*step(.22,u)*step(u,.72);
        m=1.-smoothstep(.2,.7,h)*.75;
        g=vec3(.10,.55,1.)*.05;`,
  },
  lantern: {
    geometry: {
      high: spindle(0.1, 0.24, 0.18, 0.5),
      wide: spindle(0.055, 0.22, 0.14, 0.5),
      tail: 0.12,
      eye: 0.042,
      eyeAt: 0.09,
      fins: [
        [0.4, 0.07, 0.14, 0.05, 1],
        [0.6, 0.05, 0.14, 0.04, -1],
        [0.26, 0.09, 0.05, 0.08, 0],
      ],
    },
    colour: `
        c=mix(vec3(.10,.09,.12),vec3(.03,.03,.05),smoothstep(-.2,.6,h));
        m=.35;
        float q=u*15.,e=length(vec2(fract(q)-.5,(h+.62+.10*sin(u*20.))*2.6)),
          e2=length(vec2(fract(q*.6+.3)-.5,(h+.12)*3.2));
        g=vec3(.10,1.,.72)*(exp(-e*e*26.)*step(.12,u)*step(u,.92)+.5*exp(-e2*e2*30.)*step(.3,u)*step(u,.8))
          *(1.1+.9*sin(uT*1.7+k*40.+u*3.));`,
  },
  anthias: {
    geometry: {
      high: spindle(0.15, 0.32, 0.2),
      wide: spindle(0.055, 0.3, 0.14),
      tail: 0.2,
      fork: 0.35,
      fins: [
        [0.28, 0.09, 0.4, 0.09, 1],
        [0.62, 0.08, 0.16, 0.06, -1],
        [0.3, 0.1, 0.06, 0.09, 0],
      ],
    },
    colour: `
        c=mix(vec3(1.,.20,.07),vec3(1.,.04,.32),smoothstep(-.3,.7,h+.6*(k-.5)));
        c=mix(c,vec3(.42,.06,.85),smoothstep(.55,.95,u));
        c=mix(c,vec3(1.,.55,.12),smoothstep(.06,.0,abs(h-.1-.5*(u-.1)))*step(u,.3));
        m=.16;
        g=c*.10;`,
  },
  barracuda: {
    geometry: {
      high: spindle(0.062, 0.45, 0.32, 0.8),
      wide: spindle(0.045, 0.42, 0.28, 0.8),
      tail: 0.1,
      fins: [
        [0.45, 0.05, 0.07, 0.03, 1],
        [0.76, 0.055, 0.08, 0.04, 1],
        [0.76, 0.05, 0.08, 0.04, -1],
        [0.3, 0.05, 0.05, 0.05, 0],
      ],
      eye: 0.014,
      eyeAt: 0.17,
    },
    colour: `
        c=mix(vec3(.52,.56,.60),vec3(.05,.08,.11),smoothstep(.0,.6,h));
        c*=1.-.55*smoothstep(.62,.9,sin(u*62.+h*1.6))*smoothstep(-.25,.3,h)*step(.2,u);
        m=.95-.6*smoothstep(.2,.7,h);
        g=vec3(0.);`,
  },
  shrimpfish: {
    geometry: {
      high: spindle(0.07, 0.42, 0.3, 1.3),
      wide: spindle(0.022, 0.4, 0.3),
      tail: 0.02,
      fork: 0.9,
      fins: [[0.8, 0.05, 0.08, 0.05, -1]],
      eye: 0.018,
      eyeAt: 0.26,
    },
    colour: `
        c=mix(vec3(.78,.66,.36),vec3(.55,.46,.24),smoothstep(-.2,.7,h));
        c=mix(c,vec3(.09,.05,.03),smoothstep(.20,.10,abs(h+.02))*step(.08,u));
        m=.45;
        g=vec3(1.,.45,.12)*.05;`,
  },
  // firefly squid. It swims backward, so its arms are where a fish has its tail
  squid: {
    geometry: {
      high: spindle(0.085, 0.5, 0.42, 0.9),
      wide: spindle(0.085, 0.5, 0.42, 0.9),
      tail: 0.045,
      fork: 0.1,
      fins: [[0.1, 0.17, 0.2, 0.05, 0]],
      eye: 0.045,
      eyeAt: 0.66,
    },
    colour: `
        c=mix(vec3(.55,.10,.13),vec3(.80,.30,.24),smoothstep(-.4,.6,h)*(.6+.4*k));
        c=mix(c,vec3(.6,.2,.2),step(.7,u));
        m=.18;
        float q=length(fract(vec2(u*17.,h*3.+floor(u*17.)*.5))-.5);
        g=vec3(.05,.42,1.)*(exp(-q*q*40.)*smoothstep(.5,-.4,h)*1.2+2.6*smoothstep(.86,.99,u))
          *(.55+.45*sin(uT*2.3+k*30.));`,
  },
};
