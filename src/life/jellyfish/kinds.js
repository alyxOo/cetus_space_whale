// The drifters, after real ones: how large each kind is, how it beats and swims, what its body looks like, and the light in it.
import { abs, ceil, cos, exp, floor, max, PI, pow, sin, smoothstep, TAU } from '../../core/math.js';
import { byTier } from '../../render/stage.js';
import { PART } from './body.js';

/**
 * @typedef {object} Kind
 * @property {[number, number]} radius  smallest and largest bell in units
 * @property {number} beat  pulses a second
 * @property {number} pump  how far the bell closes
 * @property {number} speed  units a second
 * @property {number} lean  how far its axis may tip over
 * @property {number} many  how many there are, more or less on a strong or a weak machine
 * @property {boolean} [swarm]  they come in swarms
 * @property {number} sway  how far the threads swing
 * @property {number} thin  how wide a thread is, as a share of the bell
 * @property {(b: import('./body.js').Body) => void} build  its body. The rim of the bell has the radius 1, up is where it swims
 * @property {string} glow  GLSL that sets the colour c and the light a of a place. It knows part, u, v and s (see PART in body.js),
 *   rim (0 facing the eye .. 1 at the edge), hue (0..1, differs from one to the next) and wake (0..1 how excited it is)
 */

const fineness = () => byTier(0.6, 0.85, 1);
/** so many pieces, fewer on a weak machine */
export const finely = (n) => max(3, ceil(n * fineness()));
/** does something n times round the axis */
const each = (n, action) => {
  for (let i = 0; i < n; i++) action((i / n) * TAU, i);
};
const dome =
  (high, far = 0.56) =>
  (u) => [sin(u * PI * far), high * cos(u * PI * far)];

/** @type {Record<string, Kind>} */
export const KINDS = {
  /** Moon jelly */
  moon: {
    radius: [2.2, 4.4],
    beat: 0.42,
    pump: 0.26,
    speed: 0.5,
    lean: 0.6,
    many: 10,
    sway: 0.16,
    thin: 0.012,
    build(b) {
      b.bell(
        (u, v) => {
          const [r, y] = dome(0.42)(u);
          return [r * (1 - 0.05 * pow(u, 8) * (0.5 + 0.5 * cos(v * 8))), y];
        },
        finely(16),
        finely(48),
      );
      // four horseshoes, the gonads
      each(4, (a) => {
        const mx = cos(a) * 0.36;
        const mz = sin(a) * 0.36;
        for (let i = 0; i < 18; i++) {
          const w = [i, i + 1].map((k) => a + PI + (k / 18 - 0.5) * TAU * 0.8);
          const k = w.map((g) => [0.13, 0.2].map((r) => b.vertex([mx + cos(g) * r, 0.24, mz + sin(g) * r], [PART.organ, r, g, 0])));
          b.triangles(k[0][0], k[0][1], k[1][0], k[0][1], k[1][1], k[1][0]);
        }
      });
      each(4, (v) => b.thread(v + 0.4, { root: 0.16, height: 0.1, long: 1.15, steps: finely(22), part: PART.arm }));
      each(floor(56 * fineness()), (v) => b.thread(v, { root: 0.97, height: -0.06, long: 0.42, steps: 5 }));
    },
    glow: `
      if(part<.5){
        c=mix(vec3(.38,.62,1.),vec3(.72,.55,1.),hue);
        a=.035+.50*rim+.10*pow(abs(cos(v*8.)),18.)*smoothstep(.25,.7,u)+.45*smoothstep(.955,.995,u);
      }else if(part>2.5){c=mix(vec3(1.,.22,.55),vec3(.62,.30,1.),hue);a=.55+.4*wake;}
      else if(part<1.5){c=vec3(.75,.70,1.);a=.16*(1.-u)*(.6+.4*sin(u*60.));}
      else{c=vec3(.6,.75,1.);a=.30*(1.-u);}`,
  },
  /** Lion's mane jelly */
  lion: {
    radius: [5, 9.5],
    beat: 0.2,
    pump: 0.3,
    speed: 0.7,
    lean: 0.45,
    many: 4,
    sway: 0.42,
    thin: 0.011,
    build(b) {
      b.bell(
        (u, v) => {
          const [r, y] = dome(0.4)(u);
          return [
            r * (1 - 0.13 * pow(u, 5) * (0.5 + 0.5 * cos(v * 8)) - 0.05 * pow(u, 9) * (0.5 + 0.5 * cos(v * 32))),
            y - 0.05 * pow(u, 6) * cos(v * 16),
          ];
        },
        finely(20),
        finely(96),
      );
      each(14, (v, i) =>
        b.thread(v, { root: 0.12 + 0.16 * ((i * 5) % 3), height: 0.05, long: 2 + (i % 4) * 0.55, steps: finely(22), part: PART.arm }),
      );
      // eight bundles of long threads
      each(8, (v) => {
        const n = floor(9 * fineness()) + 1;
        for (let i = 0; i < n; i++)
          b.thread(v + (i / (n - 1) - 0.5) * 0.5, {
            root: 0.62 + 0.09 * (i % 3),
            height: -0.02,
            long: 6.5 + ((i * 7) % 5) * 1.3,
            steps: finely(20),
          });
      });
    },
    glow: `
      vec3 deepRed=mix(vec3(.85,.05,.07),vec3(.95,.12,.02),hue),gold=vec3(1.,.44,.12);
      if(part<.5){
        c=mix(deepRed,gold,smoothstep(.25,1.,u));
        a=.07+.42*rim+.30*pow(abs(cos(v*16.)),9.)*smoothstep(.25,.75,u)+.22*exp(-sq((u-.28)/.10));
      }else if(part<1.5){c=mix(deepRed*1.1,gold,u);a=.20*pow(1.-u,.7)*(.55+.45*sin(u*90.+v*7.));}
      else{c=mix(gold,vec3(1.,.75,.45),u);a=.26*pow(1.-u,1.1);}`,
  },
  /** Box jelly */
  box: {
    radius: [1.1, 1.9],
    beat: 1.5,
    pump: 0.2,
    speed: 5.5,
    lean: 1.5,
    many: 8,
    sway: 0.1,
    thin: 0.02,
    build(b) {
      const square = (v, n) => pow(pow(abs(cos(v)), n) + pow(abs(sin(v)), n), -1 / n);
      b.bell(
        (u, v) =>
          u < 0.32
            ? [0.74 * sin((u / 0.32) * PI * 0.5) * square(v, 2 + u * 9), 1.18 - 0.2 * pow(u / 0.32, 2.4)]
            : [square(v, 5) * (0.74 + 0.14 * smoothstep(0.32, 0.8, u) - 0.1 * smoothstep(0.92, 1, u)), 0.98 - ((u - 0.32) / 0.68) * 1.35],
        finely(16),
        finely(48),
      );
      each(4, (v) => {
        const a = v + PI / 4;
        for (let i = 0; i < 5; i++)
          b.thread(a + (i - 2) * 0.07, { root: 1.16, height: -0.42, long: 3.4 + (i % 3) * 0.8, steps: finely(16) });
        // the foot from which the threads hang
        const x = cos(a);
        const z = sin(a);
        const k = [
          [0.92, -0.3, 0.05],
          [1.16, -0.44, 0.07],
          [0.9, -0.42, 0.05],
        ].flatMap(([r, y, w]) => [-1, 1].map((s) => b.vertex([x * r - z * s * w, y, z * r + x * s * w], [PART.organ, 0.4, a, 0])));
        b.triangles(k[0], k[1], k[2], k[1], k[3], k[2], k[2], k[3], k[4], k[3], k[5], k[4]);
        // real eyes with lenses, one cluster on each side
        const ex = cos(v) * 0.9;
        const ez = sin(v) * 0.9;
        const m = b.vertex([ex * 1.05, -0.02, ez * 1.05], [PART.eye, 0, v, 0]);
        const ring = Array.from({ length: 7 }, (_, i) =>
          b.vertex(
            [ex - (ez / 0.9) * cos((i / 6) * TAU) * 0.07, -0.02 + sin((i / 6) * TAU) * 0.07, ez + (ex / 0.9) * cos((i / 6) * TAU) * 0.07],
            [PART.eye, 1, v, 0],
          ),
        );
        for (let i = 0; i < 6; i++) b.triangles(m, ring[i], ring[i + 1]);
      });
    },
    glow: `
      if(part<.5){
        float e=pow(abs(sin(v*2.)),14.);
        c=mix(vec3(.30,.72,1.),vec3(.55,.60,1.),hue);
        a=.03+.55*rim+.16*e*smoothstep(.1,.4,u)+.35*smoothstep(.97,1.,u);
      }else if(part>3.5){c=vec3(1.,.72,.35);a=1.5*(1.-u)*(1.-u)+.25;}
      else if(part>2.5){c=vec3(.5,.7,1.);a=.30;}
      else{c=mix(vec3(.45,.70,1.),vec3(.85,.55,1.),u);a=.42*pow(1.-u,.8)*(.65+.35*sin(u*110.));}`,
  },
  /** Crystal jelly */
  crystal: {
    radius: [2, 3.6],
    beat: 0.6,
    pump: 0.2,
    speed: 0.9,
    lean: 0.7,
    many: 8,
    sway: 0.24,
    thin: 0.007,
    build(b) {
      b.bell(dome(0.6, 0.53), finely(16), finely(64));
      b.bell((u) => [0.16 * (1 - u * 0.4) + 0.05 * sin(u * 9), 0.42 - u * 0.36], 6, 10, PART.organ);
      each(floor(44 * fineness()), (v, i) => b.thread(v, { root: 0.985, height: 0, long: 1.9 + (i % 5) * 0.35, steps: finely(12) }));
    },
    glow: `
      vec3 green=vec3(.10,1.,.42);
      if(part<.5){
        c=mix(vec3(.45,.86,1.),vec3(.62,.76,1.),hue);
        float ribs=pow(abs(cos(v*36.)),34.)*smoothstep(.10,.22,u)*step(u,.97),edge=smoothstep(.93,.985,u);
        a=.022+.38*rim+.30*ribs;
        float beads=pow(.5+.5*cos(v*72.),2.);
        c=mix(c,green,edge);
        a+=edge*(.25+.75*beads)*(.55+2.2*wake+.25*sin(uT*1.3+v*3.));
      }else if(part>2.5){c=vec3(.7,.9,1.);a=.16;}
      else{c=mix(vec3(.55,.9,1.),green,.3);a=.22*(1.-u);}`,
  },
  /** Crown jelly */
  crown: {
    radius: [1.7, 3.2],
    beat: 0.5,
    pump: 0.24,
    speed: 0.8,
    lean: 0.8,
    many: 7,
    sway: 0.2,
    thin: 0.024,
    build(b) {
      b.bell(
        (u, v) => {
          const [r, y] = dome(0.66, 0.6)(u);
          return [
            r *
              (1 - 0.12 * exp(-(((u - 0.56) / 0.045) ** 2)) - 0.2 * smoothstep(0.86, 1, u) * (0.5 + 0.5 * cos(v * 20))) *
              (1 + 0.1 * smoothstep(0.6, 0.9, u)),
            y,
          ];
        },
        finely(24),
        finely(80),
      );
      b.bell((u) => [0.34 * sin(PI * (0.15 + 0.8 * u)), 0.2 - u * 0.62], 8, 14, PART.organ);
      each(20, (v) => b.thread(v, { root: 0.98, height: -0.12, long: 1.5, steps: finely(10) }));
      b.thread(0.3, { root: 0.98, height: -0.12, long: 6.5, steps: finely(22) }); // one of them is several times as long
    },
    // a ring of blue flashes runs round when it is touched: it calls larger hunters to help
    glow: `
      float ring=wake*pow(.5+.5*cos(v-uT*7.),6.)+.10*pow(.5+.5*cos(v+uT*.8+hue*6.),12.);
      if(part<.5){
        c=mix(vec3(.62,.012,.035),vec3(.52,.010,.12),hue);
        a=.13+.46*rim+.16*pow(abs(cos(v*10.)),6.)*smoothstep(.6,.75,u);
        a*=1.-.75*exp(-sq((u-.56)/.035));
        c=mix(c,vec3(.06,.42,1.),clamp(ring*smoothstep(.55,.8,u),0.,1.));
        a+=ring*1.9*smoothstep(.55,.8,u);
      }else if(part>2.5){c=vec3(.75,.02,.05);a=.34;}
      else{c=mix(vec3(.80,.05,.08),vec3(.25,.45,1.),clamp(ring*2.,0.,1.));a=.40*(1.-u*.8)+ring;}`,
  },
  /** Comb jelly */
  comb: {
    radius: [1.1, 2.3],
    beat: 0.05,
    pump: 0.02,
    speed: 1.6,
    lean: 1.2,
    many: 9,
    sway: 0.3,
    thin: 0.02,
    build(b) {
      b.bell((u, v) => [sin(u * PI) * (0.66 + 0.05 * cos(v * 8)), 1.05 * cos(u * PI)], finely(24), finely(48));
      b.bell((u) => [0.12 * sin(u * PI), 0.6 - u * 1.2], 8, 10, PART.organ);
      for (const v of [0, PI]) b.thread(v, { root: 0.45, height: 0.1, long: 5.2, steps: finely(24) });
    },
    // rows of beating plates split the light into all colours. It is no light of their own
    glow: `
      if(part<.5){
        float row=abs(fract(v*8./6.28318+.5)-.5)*2.,on=smoothstep(.24,.07,row)*smoothstep(.10,.18,u)*smoothstep(.94,.84,u),
          wave=u*9.-uT*1.6+hue*5.+floor(v*8./6.28318+.5)*.13;
        vec3 rain=.5+.5*cos(6.28318*(wave*.42+vec3(0.,.33,.67)));
        c=mix(vec3(.55,.75,1.),rain,on);
        a=.022+.34*rim+on*(.30+.70*pow(.5+.5*sin(wave*30.),2.))*(1.+1.4*wake);
      }else if(part>2.5){c=vec3(.6,.75,1.);a=.12;}
      else{c=vec3(.95,.75,1.);a=.42*(1.-u)*(.35+.65*pow(.5+.5*sin(u*130.),3.));}`,
  },
  /** Immortal jellyfish */
  immortal: {
    radius: [0.34, 0.56],
    beat: 1.9,
    pump: 0.3,
    speed: 0.9,
    lean: 1,
    many: 30,
    swarm: true, // they come in swarms
    sway: 0.18,
    thin: 0.02,
    build(b) {
      b.bell((u) => [sin(u * PI * 0.52) * (1 - 0.1 * u), 1.05 * cos(u * PI * 0.5)], 9, 20);
      b.bell((u, v) => [(0.34 + 0.09 * cos(v * 4)) * sin(PI * (0.12 + 0.82 * u)), 0.66 - u * 0.6], 7, 16, PART.organ);
      each(18, (v, i) => b.thread(v, { root: 0.9, height: 0, long: 1 + (i % 3) * 0.25, steps: 5 }));
    },
    glow: `
      if(part<.5){c=vec3(.75,.88,1.);a=.03+.45*rim;}
      else if(part>2.5){c=mix(vec3(1.,.10,.05),vec3(1.,.30,.08),hue);a=.95+.8*wake;}
      else{c=vec3(1.,.85,.8);a=.45*(1.-u);}`,
  },
  /** Sea angel */
  angel: {
    radius: [0.5, 0.95],
    beat: 1.1,
    pump: 0,
    speed: 1.4,
    lean: 0.5,
    many: 10,
    swarm: true,
    sway: 0,
    thin: 0.02,
    build(b) {
      // a snail without a shell. Its foot has become a pair of wings
      b.bell(
        (u) => [0.36 * pow(sin(PI * (0.06 + 0.94 * u)), 0.8) * (1 - 0.35 * u) + 0.12 * exp(-(((u - 0.12) / 0.09) ** 2)), 1.05 - u * 2.1],
        16,
        14,
      );
      b.bell((u) => [0.17 * sin(PI * u), 0.35 - u * 0.75], 8, 10, PART.organ);
      for (const s of [-1, 1])
        for (let i = 0; i < 7; i++)
          for (let j = 0; j < 4; j++) {
            const at = (a, c) =>
              b.vertex(
                [s * (0.16 + (a / 7) * 0.85), 0.52 + (c / 4 - 0.5) * 0.5 * (1 - 0.65 * pow(a / 7, 1.6)) - 0.12 * (a / 7), 0],
                [PART.arm, a / 7, c / 4, s * 3],
              );
            const k = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
            b.triangles(k[0], k[1], k[2], k[0], k[2], k[3]);
          }
    },
    glow: `
      if(part<.5){c=mix(vec3(.55,.80,1.),vec3(.80,.72,1.),hue);a=.06+.55*rim;}
      else if(part>2.5){c=vec3(1.,.36,.10);a=.95+.8*wake;}
      else{c=vec3(.65,.88,1.);a=.16+.30*rim+.22*smoothstep(.75,1.,u);}`,
  },
};
