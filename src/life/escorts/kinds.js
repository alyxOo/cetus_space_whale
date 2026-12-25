// The four kinds of small fish that keep sharks and rays company: how large they are, how they move and what they look like.
// Who has which of them, where and how many stands in life/social.js.
import { spindle } from '../fish.js';

/**
 * size      length in units. In the sea a remora measures 0.5, a pilot fish 0.3, a young golden trevally 0.2 and a cobia 1.1. The two small ones are
 *           drawn a little larger, or nobody would ever see them
 * holds     it sits on the skin of its host. The others swim for themselves
 * pace      how fast it moves about beside its host, in lengths of its own a second
 * patience  how long it stays at one place, compared with the others
 * most      so many can be drawn at the same time
 * beat      tail beats a second
 * geometry, colour   see fishGeometry and fishPaint in life/fish.js
 */
export const KINDS = {
  remora: {
    size: 0.52,
    holds: true,
    pace: 1.5,
    most: 24,
    beat: 0.9,
    geometry: {
      high: spindle(0.052, 0.3, 0.3, 0.8),
      wide: spindle(0.062, 0.26, 0.22, 0.6),
      tail: 0.075,
      fork: 0.15,
      flatHead: 0.55,
      fins: [
        [0.58, 0.055, 0.26, 0.05, 1],
        [0.58, 0.055, 0.26, 0.05, -1],
        [0.27, 0.12, 0.05, 0.07, 0],
      ],
      eye: 0.014,
      eyeAt: 0.12,
    },
    // two pale lines along a dark flank, and the ribbed disc on top of the head
    colour: `
        c=mix(vec3(.16,.17,.19),vec3(.045,.05,.06),smoothstep(-.5,.3,h));
        c=mix(c,vec3(.55,.58,.60),smoothstep(.10,.03,abs(abs(h)-.34))*step(.08,u)*step(u,.9));
        float disc=step(.02,u)*step(u,.24)*step(.55,h);
        c=mix(c,mix(vec3(.22,.20,.20),vec3(.42,.40,.39),step(.5,fract(u*90.))),disc);
        m=.22;`,
  },
  pilot: {
    size: 0.42,
    pace: 2.2,
    most: 16,
    beat: 2.4,
    geometry: {
      high: spindle(0.12, 0.4, 0.16),
      wide: spindle(0.062, 0.36, 0.14),
      tail: 0.15,
      fork: 0.5,
      fins: [
        [0.5, 0.07, 0.2, 0.05, 1],
        [0.6, 0.06, 0.16, 0.05, -1],
        [0.3, 0.08, 0.06, 0.07, 0],
      ],
    },
    // five to seven dark bars on silver blue
    colour:
      'c=mix(vec3(.62,.70,.76),vec3(.20,.34,.48),smoothstep(-.3,.7,h));c=mix(c,vec3(.02,.04,.10),smoothstep(.12,.3,sin(u*42.-.6)));m=.45;',
  },
  trevally: {
    size: 0.29,
    pace: 3,
    most: 24,
    beat: 2.8,
    geometry: {
      high: spindle(0.2, 0.38, 0.12, 0.7),
      wide: spindle(0.07, 0.34, 0.12),
      tail: 0.17,
      fork: 0.4,
      fins: [
        [0.48, 0.08, 0.26, 0.06, 1],
        [0.52, 0.08, 0.24, 0.06, -1],
        [0.3, 0.13, 0.05, 0.12, 0],
      ],
    },
    // bright gold with narrow black bars
    colour: `
        c=mix(vec3(1.,.72,.08),vec3(.95,.52,.03),smoothstep(-.2,.8,h));
        c=mix(c,vec3(.03,.025,.02),smoothstep(.72,.88,sin(u*46.+1.2))*step(u,.86));
        m=.30;
        g=vec3(1.,.55,.05)*.05;`,
  },
  cobia: {
    size: 1.15,
    pace: 0.7,
    patience: 2.2,
    most: 8,
    beat: 1.1,
    geometry: {
      high: spindle(0.075, 0.35, 0.2),
      wide: spindle(0.062, 0.3, 0.16),
      tail: 0.13,
      fork: 0.35,
      flatHead: 0.35,
      fins: [
        [0.45, 0.07, 0.28, 0.07, 1],
        [0.55, 0.06, 0.22, 0.05, -1],
        [0.25, 0.13, 0.07, 0.11, 0],
      ],
      eye: 0.014,
      eyeAt: 0.11,
    },
    colour:
      'c=mix(vec3(.66,.64,.60),vec3(.09,.065,.05),smoothstep(-.35,.1,h));c=mix(c,vec3(.5,.46,.40),smoothstep(.12,.05,abs(h-.22))*step(.1,u));m=.25;',
  },
};
