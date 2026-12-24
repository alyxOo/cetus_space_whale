// The shapes of the animals: outlines from the side and from above, fins, mouth, eyes.
// Every form has its own drawing scale. `work` drawing units are as long as SPECIES.length, the builder scales them to game units.
//
// Body: a tube from the nose (s = 0) to the root of the tail (s = 1). f runs over its skin from the back (0) to the belly (1).
//   top, low     outline of back and belly from the side     wide    half the width from above
//   middle       height of the widest line                   square  how boxy the upper and the lower half are, 2 is an ellipse
//   s = 1 is the end of its length, between the flukes or in the fork of the tail.
// Fins: outlines from the root to the tip, see createFin() in fins.js. Sharks are longer than their body, by the upper half of the tail.
import * as THREE from 'three';
import {
  abs,
  acos,
  atan2,
  bump,
  clamp,
  cos,
  curve,
  hypot,
  lerp,
  max,
  min,
  PI,
  pow,
  sin,
  sqrt,
  smoothstep as step,
  sign,
  TAU,
  v3,
} from '../core/math.js';
import { attribute } from '../render/material.js';
import { createFin, growFin, wing } from './fins.js';

/** the parts of an animal, as the shaders number them */
export const PART = {
  body: 0,
  sideFin: 1,
  tail: 2,
  backFin: 3,
  lid: 4,
  eye: 5,
  palate: 6,
  floor: 7,
  baleen: 8,
  tooth: 9,
  tusk: 10,
  smallFin: 11,
  lobe: 12,
};

const even = (value) => () => value;

/* ---------------------------------------------------------------- humpback */
// where the knobs on the front edge of a side fin sit. Each one stands for a joint of the finger below it
const KNOBS = [0.12, 0.205, 0.29, 0.375, 0.455, 0.53, 0.6, 0.665, 0.725, 0.785, 0.84, 0.89];

const rorqualLip = (s, k = 1) =>
  curve([0, 0.05, 0.12, 0.17, 0.21, 0.235, 0.3, 0.42, 1], [0.5, 0.49, 0.485, 0.5, 0.54, 0.61, 0.56, 0.5, 0.5])(s * k);

/** the edges of the wings of a ray meet in a round tip */
function rounded(front, rear) {
  const edge = (side) => (u) => {
    const past = max(0, u - 0.88) / 0.12;
    const half = ((front(u) - rear(u)) / 2) * sqrt(max(0, 1 - past ** 2.2));
    return (front(u) + rear(u)) / 2 + side * half;
  };
  return { lead: edge(1), trail: edge(-1) };
}

const FORMS = {
  humpback: () => ({
    work: 12.6,
    nose: 5.4,
    tube: 12.6,
    top: curve(
      [0, 0.006, 0.02, 0.05, 0.1, 0.15, 0.185, 0.21, 0.25, 0.3, 0.36, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.89, 0.93, 0.965, 0.988, 1],
      [-0.16, -0.07, 0, 0.07, 0.16, 0.27, 0.4, 0.43, 0.53, 0.7, 0.88, 0.99, 1.05, 1.01, 0.89, 0.67, 0.46, 0.33, 0.27, 0.15, 0.06, 0.032],
    ),
    low: curve(
      [0, 0.006, 0.02, 0.05, 0.1, 0.15, 0.2, 0.26, 0.32, 0.38, 0.45, 0.52, 0.6, 0.68, 0.76, 0.84, 0.9, 0.935, 0.965, 0.988, 1],
      [
        -0.16, -0.29, -0.44, -0.67, -0.97, -1.21, -1.4, -1.56, -1.64, -1.63, -1.52, -1.33, -1.06, -0.79, -0.56, -0.38, -0.29, -0.23, -0.1,
        0, 0.028,
      ],
    ),
    wide: curve(
      [0, 0.006, 0.02, 0.05, 0.1, 0.15, 0.2, 0.26, 0.32, 0.4, 0.48, 0.56, 0.64, 0.72, 0.8, 0.87, 0.92, 0.96, 0.985, 1],
      [0, 0.16, 0.33, 0.57, 0.83, 1.02, 1.16, 1.29, 1.39, 1.45, 1.38, 1.18, 0.9, 0.63, 0.4, 0.245, 0.17, 0.11, 0.05, 0.004],
    ),
    middle: curve(
      [0, 0.05, 0.1, 0.15, 0.2, 0.26, 0.34, 0.45, 0.6, 0.8, 1],
      [-0.16, -0.19, -0.22, -0.26, -0.31, -0.37, -0.36, -0.28, -0.16, -0.02, 0.03],
    ),
    square: [
      curve([0, 0.05, 0.15, 0.25, 0.4, 1], [2, 2.7, 2.5, 2.2, 2.05, 2]),
      curve([0, 0.1, 0.3, 0.5, 0.7, 1], [2.1, 2.3, 2.25, 2.1, 2, 1.9]),
    ],
    mouth: {
      from: 0,
      corner: 0.232,
      lip: rorqualLip,
      upper: curve([0, 0.03, 0.08, 0.14, 0.19, 0.235, 0.27, 1], [0.96, 0.85, 0.78, 0.8, 0.88, 1, 1, 1]),
      hinge: [-0.5, 0.236],
      open: 1.12,
      pouch: [-0.02, 0.62, 1.25],
      vault: 0.5,
      bowl: 0.66,
      baleen: { count: 118, length: 0.62, inward: 0.26 },
    },
    shape(p, s, f) {
      p[1] += 0.035 * bump(p[0], 0, 0.09) * step(0.02, 0.05, s) * (1 - step(0.14, 0.17, s)) * (f < 0.4 ? 1 : 0); // ridge on the snout
      p[1] += 0.085 * bump(s, 0.182, 0.017) * bump(p[0], 0, 0.3) * (f < 0.4 ? 1 : 0); // splash guard before the blowholes
      const knuckles = bump(s, 0.735, 0.012) + bump(s, 0.772, 0.012) + bump(s, 0.808, 0.012) + bump(s, 0.842, 0.012);
      p[1] += (0.15 * bump(s, 0.668, 0.034) + 0.028 * knuckles) * bump(p[0], 0, 0.26) * (f < 0.4 ? 1 : 0); // the hump that gave it its name
      p[0] *= 1 + 0.062 * bump(s, 0.224, 0.022) * bump(f, 0.475, 0.058) + 0.045 * bump(s, 0.352, 0.04) * bump(f, 0.6, 0.085);
    },
    eye: { s: 0.224, f: 0.47, size: 0.128, sink: 0.56 },
    holes: { s: 0.189, x: 0.085, count: 2 },
    knobbly: 1.6, // the knobs on the side fins need more rows
    sideFin: createFin({
      at: [0.95, -0.66, 1.62],
      front: '0,0.14 0.33,0.06 0.9,0 1.6,-0.12 2.3,-0.36 2.95,-0.74 3.45,-1.16 3.78,-1.54',
      tip: [3.95, -1.86],
      rear: '0,-0.86 0.33,-0.86 0.8,-0.96 1.4,-1.07 2,-1.19 2.6,-1.36 3.15,-1.57 3.6,-1.77',
      fat: [0.34, 0.27, 0.21, 0.15, 0.09],
      hang: [-0.42, -0.07],
      flow: [0.5, 0.26, 0.3, 0.42],
      knobs: (q) => KNOBS.reduce((sum, at, i) => sum + bump(q, at, 0.02) * (0.088 - 0.0045 * i), 0),
    }),
    tail: createFin({
      at: [0, 0.03, -7.2],
      front: '0,1.72 0.2,1.46 0.5,1.17 0.9,0.83 1.3,0.44 1.65,0.06 1.9,-0.26 2.04,-0.48',
      tip: [2.12, -0.68],
      rear: '0,0 0.05,-0.12 0.16,-0.24 0.38,-0.3 0.75,-0.3 1.15,-0.3 1.5,-0.36 1.8,-0.48 2,-0.61',
      fat: [0.34, 0.26, 0.18, 0.11, 0.06],
      hang: [0, 0.04],
      flow: [0.62, 0.2, 0, 0.34],
      fringe: (q) => (0.014 * sin(q * 71) + 0.011 * sin(q * 113 + 1)) * step(0.08, 0.2, q) * (1 - step(0.7, 1, q)), // ragged, as on every humpback
    }),
    backFin: createFin({
      way: 'up',
      at: [0, 0.62, 0],
      front: '0,-2.3 0.22,-2.62 0.36,-2.95 0.5,-3.28 0.62,-3.56',
      tip: [0.69, -3.79],
      rear: '0,-4 0.16,-3.88 0.32,-3.76 0.47,-3.69 0.6,-3.71',
      fat: [0.26, 0.2, 0.12, 0.07],
      flow: [0.5, 0.24, 0.3, 0.2],
    }),
  }),

  /* ---------------------------------------------------------------- blue whale: long, slender, a flat U-shaped head */
  bluewhale: () => ({
    work: 10,
    nose: 4.3,
    tube: 10,
    top: curve(
      [0, 0.012, 0.05, 0.1, 0.15, 0.185, 0.215, 0.25, 0.33, 0.42, 0.52, 0.62, 0.7, 0.76, 0.84, 0.92, 0.97, 1],
      [-0.06, -0.005, 0.03, 0.075, 0.125, 0.19, 0.235, 0.305, 0.415, 0.48, 0.49, 0.445, 0.37, 0.305, 0.215, 0.145, 0.06, 0.012],
    ),
    low: curve(
      [0, 0.012, 0.05, 0.1, 0.16, 0.22, 0.3, 0.38, 0.46, 0.55, 0.64, 0.72, 0.8, 0.88, 0.93, 0.97, 1],
      [-0.12, -0.2, -0.32, -0.45, -0.59, -0.71, -0.83, -0.87, -0.83, -0.72, -0.57, -0.42, -0.285, -0.18, -0.13, -0.045, 0.008],
    ),
    wide: curve(
      [0, 0.004, 0.012, 0.03, 0.06, 0.1, 0.15, 0.2, 0.28, 0.36, 0.45, 0.54, 0.63, 0.72, 0.8, 0.88, 0.94, 0.975, 1],
      [0, 0.15, 0.265, 0.395, 0.49, 0.55, 0.595, 0.63, 0.695, 0.73, 0.71, 0.625, 0.49, 0.35, 0.235, 0.145, 0.085, 0.04, 0.003],
    ),
    middle: curve([0, 0.05, 0.12, 0.2, 0.3, 0.4, 0.55, 0.75, 1], [-0.09, -0.1, -0.115, -0.15, -0.19, -0.17, -0.1, -0.02, 0.01]),
    square: [
      curve([0, 0.06, 0.15, 0.25, 0.4, 1], [2, 2.6, 2.5, 2.2, 2.05, 2]),
      curve([0, 0.1, 0.3, 0.5, 0.7, 1], [2.1, 2.3, 2.2, 2.1, 2, 1.9]),
    ],
    mouth: {
      from: 0,
      corner: 0.226,
      lip: (s) => rorqualLip(s, 1.03),
      upper: curve([0, 0.03, 0.08, 0.14, 0.19, 0.235, 0.27, 1], [0.97, 0.93, 0.9, 0.9, 0.94, 1, 1, 1]),
      hinge: [-0.24, 0.23],
      open: 1.02,
      pouch: [-0.02, 0.64, 0.74],
      vault: 0.45,
      bowl: 0.66,
      baleen: { count: 130, length: 0.3, inward: 0.14 },
    },
    shape(p, s, f) {
      const top = f < 0.4 ? 1 : 0;
      p[1] += 0.03 * bump(p[0], 0, 0.03) * step(0.015, 0.04, s) * (1 - step(0.165, 0.18, s)) * top; // one long ridge on the head
      p[1] += 0.075 * bump(s, 0.183, 0.012) * bump(p[0], 0, 0.13) * top; // a large splash guard
      p[1] += 0.02 * bump(p[0], 0, 0.05) * step(0.79, 0.84, s) * (1 - step(0.95, 0.99, s)) * top; // keel of the tail stock
      p[0] *= 1 + 0.05 * bump(s, 0.222, 0.016) * bump(f, 0.485, 0.05);
    },
    eye: { s: 0.219, f: 0.492, size: 0.058, sink: 0.5 },
    holes: { s: 0.196, x: 0.045, count: 2 },
    sideFin: createFin({
      at: [0.42, -0.31, 1.44],
      front: '0,0.21 0.25,0.16 0.46,0.1 0.7,-0.03 0.91,-0.22 1.08,-0.42 1.2,-0.59',
      tip: [1.27, -0.72],
      rear: '0,-0.17 0.25,-0.17 0.45,-0.21 0.68,-0.31 0.88,-0.43 1.06,-0.56 1.19,-0.67',
      fat: [0.14, 0.12, 0.085, 0.055, 0.03],
      hang: [-0.4, -0.1],
      flow: [0.24, 0.1, 0.12, 0.18],
    }),
    tail: createFin({
      at: [0, 0.01, -5.7],
      front: '0,0.9 0.09,0.77 0.24,0.6 0.44,0.4 0.64,0.18 0.82,-0.03 0.96,-0.21 1.06,-0.35',
      tip: [1.125, -0.47],
      rear: '0,0 0.025,-0.05 0.08,-0.1 0.2,-0.13 0.4,-0.13 0.6,-0.145 0.78,-0.195 0.94,-0.285 1.06,-0.39',
      fat: [0.17, 0.13, 0.09, 0.055, 0.03],
      flow: [0.34, 0.1, 0, 0.18],
    }),
    backFin: createFin({
      way: 'up',
      at: [0, 0.08, 0],
      front: '0,-2.76 0.18,-2.96 0.28,-3.14 0.36,-3.31',
      tip: [0.4, -3.46],
      rear: '0,-3.56 0.15,-3.49 0.26,-3.42 0.35,-3.42',
      fat: [0.11, 0.085, 0.05, 0.03],
      flow: [0.28, 0.1, 0.16, 0.1],
    }),
  }),

  /* ---------------------------------------------------------------- sperm whale: a third of it is head */
  spermwhale: () => ({
    work: 10,
    nose: 4.35,
    tube: 10,
    rings: 1.9, // more rings at the blunt front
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
      hinge: [-0.62, 0.278],
      open: 1.02,
      vault: 0.2,
      bowl: 0.3,
      // a long narrow rod instead of a broad lower jaw: half its width and its depth from tip to hinge
      rod: {
        wide: curve([0, 0.12, 0.5, 0.8, 1], [0.05, 0.085, 0.095, 0.17, 0.34]),
        deep: curve([0, 0.12, 0.5, 0.8, 1], [0.05, 0.1, 0.13, 0.2, 0.3]),
      },
      teeth: { lower: 21, upper: 0, height: 0.085, width: 0.026 },
    },
    shape(p, s, f) {
      const top = f < 0.4 ? 1 : 0;
      p[1] +=
        (0.17 * bump(s, 0.652, 0.03) +
          0.045 *
            (bump(s, 0.718, 0.012) + bump(s, 0.756, 0.012) + bump(s, 0.792, 0.012) + bump(s, 0.826, 0.011) + 0.7 * bump(s, 0.858, 0.01))) *
        bump(p[0], 0, 0.12) *
        top;
      p[1] -= 0.035 * bump(s, 0.308, 0.03) * bump(p[0], 0, 0.5) * top; // a dip where the skull ends
    },
    eye: { s: 0.291, f: 0.59, size: 0.055, sink: 0.62 },
    holes: { s: 0.03, x: 0.2, count: 1, lift: 0.02 },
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

  /* ---------------------------------------------------------------- orca: bulls carry a tall straight fin, cows a curved one */
  orca: ({ bull }) => ({
    work: 10,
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
      hinge: [-0.36, 0.122],
      open: 0.62,
      vault: 0.35,
      bowl: 0.42,
      teeth: { lower: 12, upper: 12, height: 0.11, width: 0.036 },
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

  /* ---------------------------------------------------------------- bottlenose dolphin */
  dolphin: ({ young }) => ({
    work: 10,
    nose: young ? 4.15 : 4.3,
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
      hinge: [-0.36, 0.12],
      open: 0.6,
      vault: 0.3,
      bowl: 0.36,
      teeth: { lower: 21, upper: 21, height: 0.05, width: 0.016 },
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

  /* ---------------------------------------------------------------- narwhal: no back fin, and the tusk is a tooth */
  narwhal: ({ bull, young }) => ({
    work: 10,
    nose: 4.2,
    tube: 10,
    rings: 1.55,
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
      hinge: [-0.4, 0.058],
      open: 0.42,
      vault: 0.25,
      bowl: 0.3,
    },
    shape(p, s, f) {
      p[1] += 0.055 * step(0.5, 0.54, s) * (1 - step(0.64, 0.7, s)) * bump(p[0], 0, 0.08) * (f < 0.4 ? 1 : 0); // a low ridge where others have a fin
    },
    eye: { s: 0.068, f: 0.535, size: 0.06, sink: 0.6 },
    holes: { s: 0.088, x: 0, count: 1 },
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

  /* ---------------------------------------------------------------- whale shark: a broad flat head with the mouth right in front */
  whaleshark: () => ({
    work: 10,
    nose: 4.3,
    tube: 8.3,
    fish: true,
    rings: 1.75,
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
      hinge: [-0.06, 0.075],
      open: 0.56,
      vault: 0.62,
      bowl: 0.62,
      depth: 0.16, // the mouth is a cave that reaches far behind its corners
      lift: 0.34, // the snout rises a little as well
      pads: true,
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

  /* ---------------------------------------------------------------- scalloped hammerhead */
  hammerhead: () => ({
    work: 10,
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
    square: [even(2), even(2.1)],
    mouth: {
      from: 0.062,
      corner: 0.128,
      lip: curve([0, 0.055, 0.064, 0.08, 0.105, 0.128, 0.15, 0.2, 0.3, 1], [1, 1, 0.97, 0.87, 0.8, 0.755, 0.7, 0.6, 0.5, 0.5]),
      hinge: [-0.16, 0.136],
      open: 0.72,
      vault: 0.42,
      bowl: 0.4,
      teeth: { lower: 9, upper: 11, height: 0.035, width: 0.02 },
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

  /* ---------------------------------------------------------------- giant manta: ten drawing units from wing tip to wing tip */
  manta: () => ({
    work: 5.6,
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
    mouth: { reach: 0.165, depth: 1.05, hinge: [-0.05, 0.62], open: 0.27, from: 0, corner: 0.3 },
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
};

/** A calf is no small adult: the head takes more of the length, eyes and fins are larger, the snout is shorter */
function asCalf(form) {
  if (form.disc) return form;
  const { top, low, wide, middle } = form;
  const back = (s) => s - 0.022 * (s / 0.24) * Math.exp(1 - s / 0.24); // stretches the head by a tenth
  const plump = (s) => 1 + 0.09 * bump(s, 0.12, 0.13) - 0.06 * bump(s, 0.62, 0.2);
  return {
    ...form,
    top: (s) => top(back(s)) * plump(s),
    low: (s) => low(back(s)) * plump(s),
    wide: (s) => wide(back(s)) * plump(s),
    middle: (s) => middle(back(s)),
    eye: { ...form.eye, size: form.eye.size * 1.5 },
  };
}

const END = 0.985; // here the skin of the body closes, a little inside the flukes or the fork of the tail
function closed(form) {
  if (form.disc) return form;
  const { top, low, wide, middle } = form;
  const open = (s) => 1 - step(0.96, END, s);
  return {
    ...form,
    top: (s) => middle(s) + (top(s) - middle(s)) * open(s),
    low: (s) => middle(s) + (low(s) - middle(s)) * open(s),
    wide: (s) => wide(s) * open(s),
  };
}

/* ================================================================ building the mesh */
// where each part lies on the painted skin: x from, x to, y from, y to
const CHART = {
  body: [0, 1, 0.002, 0.733],
  finOver: [0.004, 0.336, 0.748, 0.866],
  finUnder: [0.004, 0.336, 0.876, 0.994],
  tailOver: [0.346, 0.66, 0.748, 0.866],
  tailUnder: [0.346, 0.66, 0.876, 0.994],
  back: [0.67, 0.89, 0.748, 0.866],
  small: [
    [0.67, 0.739, 0.876, 0.994],
    [0.745, 0.814, 0.876, 0.994],
    [0.82, 0.889, 0.876, 0.994],
  ],
  lid: [0.9, 0.99, 0.8, 0.94],
};
/** above this height of the skin picture lie the undersides of fins and tail */
export const UNDERSIDES = 0.871;
/** the heights where the skin of the lower jaw ends and that of the head begins, for both sides */
export const LIPS = [0.27, 0.73].map((y) => lerp(CHART.body[2], CHART.body[3], y));
const OFF_CHART = [-9, -9, -9, -9];
/** beyond this share of its width the floor of the mouth is lip */
export const RIM = 0.86;

function createBuilder() {
  const positions = [];
  const marks = [];
  const uvs = [];
  const moves = [];
  const skins = [];
  const index = [];
  const builder = {
    seams: [], // [a, b, share]: two points in the same place that must meet without a crease
    middles: [], // [point, axis]: on the plane between two halves, so its normal has nothing along that axis
    leans: [], // [point, normal, share]: where a fin flows out of the skin it takes the light like the skin
    count: () => positions.length / 3,
    /** mark: part, side, u, v. move: how much it follows the lower jaw, and how much the pouch. from: the place on the body whose skin it wears */
    vertex(p, mark, u, v, move = [0, 0], from = null) {
      positions.push(p[0], p[1], p[2]);
      marks.push(...mark);
      uvs.push(u, v);
      moves.push(...move);
      skins.push(from?.s ?? 0, from?.f ?? 0, from?.blend ?? 0);
      return positions.length / 3 - 1;
    },
    triangle: (a, b, c) => index.push(a, b, c),
    /** a grid of rows times columns, each point made by point(i, j). hole(i, j) leaves a square out */
    patch(rows, columns, point, flip, hole) {
      const first = builder.count();
      for (let i = 0; i <= rows; i++)
        for (let j = 0; j <= columns; j++) {
          point(i, j);
          if (i === rows || j === columns || hole?.(i, j)) continue;
          const a = first + i * (columns + 1) + j;
          const b = a + columns + 1;
          if (flip) index.push(a, b, a + 1, b, b + 1, a + 1);
          else index.push(a, a + 1, b, b, a + 1, b + 1);
        }
      return first;
    },
    finish(scale) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', attribute(positions, 3));
      g.setAttribute('aI', attribute(marks, 4));
      g.setAttribute('aJ', attribute(moves, 2));
      g.setAttribute('aB', attribute(skins, 3));
      g.setAttribute('uv', attribute(uvs, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      const normal = g.attributes.normal;
      const lean = (i, to, share) => normal.setXYZ(i, ...n.fromBufferAttribute(normal, i).lerp(to, share).normalize());
      const n = v3();
      const both = v3();
      for (const [a, b, share = 1] of builder.seams) {
        both.fromBufferAttribute(normal, a).add(n.fromBufferAttribute(normal, b)).normalize();
        lean(a, both, share);
        lean(b, both, share);
      }
      for (const [i, to, share] of builder.leans) lean(i, both.set(...to), share);
      for (const [i, axis] of builder.middles) {
        n.fromBufferAttribute(normal, i).setComponent(axis, 0).normalize();
        normal.setXYZ(i, n.x, n.y, n.z);
      }
      g.setAttribute('aT', attribute(tangents(positions, uvs, index, normal), 4));
      g.scale(scale, scale, scale);
      return g;
    },
  };
  return builder;
}

/** which way the skin picture runs over the surface, needed for the relief */
function tangents(P, Q, X, normal) {
  const count = P.length / 3;
  const along = new Float32Array(count * 3);
  const across = new Float32Array(count * 3);
  for (let i = 0; i < X.length; i += 3) {
    const [a, b, c] = [X[i], X[i + 1], X[i + 2]];
    const s1 = Q[b * 2] - Q[a * 2];
    const t1 = Q[b * 2 + 1] - Q[a * 2 + 1];
    const s2 = Q[c * 2] - Q[a * 2];
    const t2 = Q[c * 2 + 1] - Q[a * 2 + 1];
    const area = s1 * t2 - s2 * t1;
    if (abs(area) < 1e-12) continue;
    const way = sign(area);
    for (let k = 0; k < 3; k++) {
      const e1 = P[b * 3 + k] - P[a * 3 + k];
      const e2 = P[c * 3 + k] - P[a * 3 + k];
      for (const corner of [a, b, c]) {
        along[corner * 3 + k] += (t2 * e1 - t1 * e2) * way;
        across[corner * 3 + k] += (s1 * e2 - s2 * e1) * way;
      }
    }
  }
  const out = new Float32Array(count * 4);
  const n = v3();
  const t = v3();
  const b = v3();
  const cross = v3();
  for (let i = 0; i < count; i++) {
    n.fromBufferAttribute(normal, i);
    t.fromArray(along, i * 3).addScaledVector(n, -t.dot(n));
    if (t.lengthSq() < 1e-14) t.set(0, 0, -1);
    t.normalize();
    b.fromArray(across, i * 3);
    out.set([t.x, t.y, t.z, cross.crossVectors(n, t).dot(b) < 0 ? -1 : 1], i * 4);
  }
  return out;
}

// fins: rows from the root to the tip, how many of them lie where the skin flows up, columns from the front to the rear edge
const DETAIL = {
  high: { rings: 190, lower: 25, upper: 28, fin: [60, 13, 16], small: [22, 6, 10], eye: 20, mouth: [30, 22], share: 1 },
  low: { rings: 56, lower: 6, upper: 8, fin: [13, 3, 5], small: [6, 2, 4], eye: 8, mouth: [9, 8], share: 0.3 },
};
const finely = ([rows, foot, chord], more = 1) => ({ rows: (rows * more) | 0, foot, chord });
/** lets a test ask for another fineness */
export const fineness = (detail) => DETAIL[detail];

/** the skin as a function: s nose to tail, f back to belly, lower: belongs to the lower jaw */
function createSkin(form) {
  const { mouth } = form;
  return (s, f, lower) => {
    const width = form.wide(s);
    const mid = form.middle(s);
    const boxy = (f <= 0.5 ? form.square[0] : form.square[1])(s);
    const angle = abs(0.5 - f) * PI;
    const out = pow(max(0, cos(angle)), 2 / boxy);
    const away = pow(sin(angle), 2 / boxy);
    const p = [width * out, f <= 0.5 ? mid + (form.top(s) - mid) * away : mid - (mid - form.low(s)) * away, form.nose - form.tube * s];
    if (!lower && mouth?.upper) p[0] *= mouth.upper(s);
    if (lower && mouth?.upper) {
      // the lower lip rises a little over the upper one
      const lip = Math.exp(-max(0, f - mouth.lip(s)) / 0.03) * step(0, 0.02, s) * (1 - step(mouth.corner * 0.8, mouth.corner, s));
      p[0] *= 1 + 0.025 * lip;
      p[1] += 0.006 * form.work * lip;
    }
    form.shape?.(p, s, f, lower);
    return p;
  };
}

/**
 * The body as a ground for fins to grow on. s: nose to tail. f: from the back (0) round the left side to the belly (1), and on along the right side:
 * -0.2 is the place across from 0.2, 1.2 the one across from 0.8
 */
function hullOf(form, skin, swell) {
  const at = (s, f) => {
    const p = skin(s, f < 0 ? -f : f > 1 ? 2 - f : f, 0);
    if (f < 0 || f > 1) p[0] = -p[0];
    return p;
  };
  const minus = (a, b) => v3(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return {
    size: form.work,
    tube: form.tube,
    at,
    swell,
    normal(s, f) {
      const around = minus(at(s, f + 0.004), at(s, f - 0.004));
      return around
        .cross(minus(at(min(1, s + 0.002), f), at(s - 0.002, f)))
        .normalize()
        .toArray();
    },
    /** how far it is round the body, for one unit of f */
    round: (s, f) => minus(at(s, f + 0.01), at(s, f - 0.01)).length() / 0.02,
    /** the place on the skin next to a point. out: below 1 the point lies inside the body */
    find([x, y, z]) {
      const s = (form.nose - z) / form.tube;
      if (s <= 0 || s >= END) return { s: clamp(s, 0, END), f: 0.5, side: 1, out: 9 };
      const middle = form.middle(s);
      const boxy = form.square[y > middle ? 0 : 1](s);
      const high = y > middle ? form.top(s) - middle : middle - form.low(s);
      const across = pow(abs(x) / max(1e-3, form.wide(s)), boxy / 2);
      const up = pow(abs(y - middle) / max(1e-3, high), boxy / 2);
      const angle = atan2(up, across) / PI;
      return { s, f: y > middle ? 0.5 - angle : 0.5 + angle, side: x < 0 ? -1 : 1, out: pow(across * across + up * up, 1 / boxy) };
    },
  };
}

/** Builds one animal. variant: { bull, young }. Returns the geometry and everything the mover has to know, in game units */
export function buildAnimal(species, length, detail, variant) {
  let form = FORMS[species](variant);
  if (variant.young) form = asCalf(form);
  form = closed(form);
  const fine = DETAIL[detail];
  const build = createBuilder();
  const scale = length / form.work;
  const made = form.disc ? buildManta(form, fine, build) : buildBody(form, fine, build);
  const geometry = build.finish(scale);
  const grow = (p) => v3(p[0] * scale, p[1] * scale, p[2] * scale);
  const tipOf = (fn, side) => {
    const p = fn(0.985, 0.5, 0);
    return grow([p[0] * side, p[1], p[2]]);
  };
  const tail = form.tail ?? form.tailUp;
  const { mouth } = form;
  return {
    geometry,
    form,
    scale,
    /** half the width and half the height of the body */
    girth: made.girth * scale,
    depth: made.depth * scale,
    nose: form.nose * scale,
    tube: form.tube * scale,
    /** the joint of the left side fin */
    hub: grow(made.hub),
    hinge: { y: mouth.hinge[0] * scale, z: (form.disc ? mouth.hinge[1] : form.nose - form.tube * mouth.hinge[1]) * scale },
    jawOpen: mouth.open,
    snoutLift: mouth.lift ?? 0,
    pouch: (mouth.pouch?.[2] ?? 0.12) * scale,
    eyes: made.eyes.map((e) => ({ at: grow(e.at), size: e.size * scale })),
    holes: made.holes.map(grow),
    melon: made.melon ? { at: grow(made.melon), size: 0.55 * scale } : null,
    mouth: grow(made.mouth),
    fins: form.disc ? null : [tipOf(form.sideFin, 1), tipOf(form.sideFin, -1)],
    tail: form.disc
      ? null
      : form.tail
        ? [tipOf(tail, 1), tipOf(tail, -1)]
        : [grow(form.tailUp(0.985, 0.5, 0)), grow(form.tailDown(0.985, 0.5, 0))],
  };
}

const onChart = (chart, x, y) => [lerp(chart[0], chart[1], x), lerp(chart[2], chart[3], y)];

function buildBody(form, fine, build) {
  const { mouth } = form;
  const { seams } = build;
  const skin = createSkin(form);
  const lip = (s) => (s < mouth.from ? 1 : mouth.lip(s));
  // how much a point of the lower side follows the jaw
  const follow = (s) => (s < mouth.from ? 0 : 1 - step(mouth.corner * 0.86, mouth.corner * 1.22, s));
  const pouch = mouth.pouch;
  const swell = (s, f) =>
    pouch
      ? step(pouch[0], 0.2, s) *
        (1 - step(0.27, pouch[1], s)) *
        (1 + 0.22 * bump(s, mouth.corner, 0.06)) *
        pow(sin(PI * clamp(f - 0.5, 0, 0.5)), 1.5)
      : 0;
  const { rod } = mouth;
  const rodAt = (s, k) => {
    // sperm whales: the lower jaw as a rod under the head
    const t = clamp((s - mouth.from) / (mouth.corner - mouth.from));
    const under = skin(s, lip(s), 0);
    const angle = (1 - k) * PI * 0.5;
    return [rod.wide(t) * sin(angle), under[1] - 0.02 - rod.deep(t) * pow(cos(angle), 0.8) - 0.05 * bump(t, 0.25, 0.3), under[2]];
  };
  const lowerSkin = (s, k) => {
    const from = lip(s);
    const p = skin(s, from + (1 - from) * k, 1);
    if (!rod) return p;
    const blend = s < mouth.from ? 0 : 1 - step(mouth.corner - 0.02, mouth.corner + 0.035, s);
    if (blend === 0) return p;
    const r = rodAt(clamp(s, mouth.from, mouth.corner), k);
    return [lerp(p[0], r[0], blend), lerp(p[1], r[1], blend), p[2]];
  };

  /* the skin: rings from the nose to the tail, each ring runs from the belly up over the back and down again, with a seam at both lips */
  const ring = [];
  for (let j = 0; j <= fine.lower; j++) ring.push([-1, 1 - j / fine.lower, 1]);
  for (let j = 0; j <= fine.upper; j++) ring.push([-1, 1 - j / fine.upper, 0]);
  for (let j = 1; j <= fine.upper; j++) ring.push([1, j / fine.upper, 0]);
  for (let j = 0; j <= fine.lower; j++) ring.push([1, j / fine.lower, 1]);
  const columns = ring.length - 1;
  const spacing = form.rings ?? 1.32;
  const stations = Array.from({ length: fine.rings + 1 }, (_, i) => END * pow(i / fine.rings, spacing));
  const chin = mouth.from > 0 ? stations.findIndex((s) => s > mouth.from) : -1;
  if (chin > 0) stations[chin] = mouth.from + 1e-4;
  build.patch(
    fine.rings,
    columns,
    (i, j) => {
      const s = stations[i];
      const [side, k, lower] = ring[j];
      const from = lip(s);
      const f = lower ? from + (1 - from) * k : from * k;
      const p = lower ? lowerSkin(s, k) : skin(s, f, 0);
      p[0] *= side;
      const height = lower ? 0.268 * (1 - k) : 0.272 + 0.228 * (1 - k);
      const [x, y] = onChart(CHART.body, s, side < 0 ? height : 1 - height);
      build.vertex(p, [PART.body, side, s, f], x, y, [lower ? follow(s) : 0, lower ? swell(s, f) : 0]);
    },
    false,
    // between the lips there is no skin, or the mouth could not open, and none hangs from the head to the tip of the jaw
    (i, j) => {
      const [here, next] = [ring[j][2], ring[j + 1][2]];
      const s = (stations[i] + stations[i + 1]) / 2;
      if (i === chin - 1 && (here || next)) return true;
      return here !== next && s > mouth.from && s < mouth.corner;
    },
  );
  for (let i = 0; i <= fine.rings; i++) {
    const first = i * (columns + 1);
    seams.push([first, first + columns]);
    if (stations[i] > mouth.corner)
      for (let j = 0; j < columns; j++) if (ring[j][2] !== ring[j + 1][2]) seams.push([first + j, first + j + 1]);
  }

  /* inside of the mouth: a vault above and a floor below, which meet in the throat */
  const [rows, across] = fine.mouth;
  const back = mouth.corner + (mouth.depth ?? 0.03);
  const inside = (i) => lerp(mouth.from, back, pow(i / rows, 1.2));
  const pinch = (s) => 1 - step(mouth.corner * 0.7, back, s);
  const vaultAt = (s, t) => {
    const edge = skin(s, lip(s), 0);
    const room = (skin(s, 0, 0)[1] - edge[1]) * mouth.vault * pinch(s) * step(0, 0.02, s - mouth.from + 0.004);
    return [edge[0] * t * (s > mouth.corner ? 0.9 : 1), edge[1] + room * (1 - pow(abs(t), 2.4)), edge[2]];
  };
  const floorAt = (s, t) => {
    const edge = lowerSkin(s, 0);
    const deep = rod ? rod.deep(clamp((s - mouth.from) / (mouth.corner - mouth.from))) * 0.6 : (edge[1] - lowerSkin(s, 1)[1]) * mouth.bowl;
    const tongue = mouth.pads ? 0 : 0.42 * bump(t, 0, 0.42) * step(mouth.from + 0.02, mouth.corner * 0.6, s);
    const wide = edge[0] * (s > mouth.corner ? 0.9 : 1);
    const bowl = (k) => edge[1] - deep * pinch(s) * (1 - pow(abs(k), 2.4)) * (1 - tongue);
    if (!mouth.upper) return [wide * t, bowl(t), edge[2]];
    // the lower jaw is broader than the upper one: a thick lip closes the gap between them
    const upper = skin(s, lip(s), 0);
    const over = clamp((abs(t) - RIM) / (1 - RIM));
    if (over > 0)
      return [sign(t) * lerp(upper[0] * 0.985, wide, over), lerp(upper[1] + 0.012 * form.work * sin(PI * over), edge[1], over), edge[2]];
    return [(upper[0] * 0.985 * t) / RIM, bowl(t / RIM), edge[2]];
  };
  // some of the columns go to the lip
  const rimmed = (t) => sign(t) * (abs(t) < 0.72 ? (abs(t) / 0.72) * RIM : lerp(RIM, 1, (abs(t) - 0.72) / 0.28));
  const depthAt = (s) => (s - mouth.from) / (back - mouth.from);
  build.patch(rows, across, (i, j) => {
    const s = inside(i);
    const t = (j / across) * 2 - 1;
    build.vertex(vaultAt(s, t), [PART.palate, t, depthAt(s), s], ...OFF_CHART.slice(2));
  });
  build.patch(
    rows,
    across,
    (i, j) => {
      const s = inside(i);
      const t = mouth.upper ? rimmed((j / across) * 2 - 1) : (j / across) * 2 - 1;
      build.vertex(floorAt(s, t), [PART.floor, t, depthAt(s), s], ...OFF_CHART.slice(2), [follow(s), 0]);
    },
    true,
  );
  if (mouth.baleen) addBaleen(build, mouth, vaultAt, fine);
  if (mouth.teeth) addTeeth(build, mouth, vaultAt, floorAt, fine);

  /* fins */
  const hull = hullOf(form, skin, swell);
  const over = (chart) => (x, y) => onChart(chart, x, y);
  const along = (chart) => (x, y) => onChart(chart, y, x); // the broad ones on the back lie across their part of the picture
  /** a pair that stands out to the sides */
  const pair = (fin, part, top, bottom, how) => {
    const sheets = [];
    for (const side of [1, -1])
      for (const face of [1, -1])
        sheets.push({ face, mirror: side, mark: [part, side], chart: face > 0 ? top : bottom, flip: side * face > 0 });
    return growFin(build, hull, fin, sheets, how);
  };
  /** one that stands upright. mark: 1, or -1 for a second one of the same part */
  const blade = (fin, part, chart, mark, how) =>
    growFin(
      build,
      hull,
      fin,
      [1, -1].map((face) => ({ face, mirror: 1, mark: [part, mark], chart, flip: face * mark < 0 })),
      how,
    );
  const hub = pair(form.sideFin, PART.sideFin, over(CHART.finOver), over(CHART.finUnder), finely(fine.fin, form.knobbly));
  if (form.tail) pair(form.tail, PART.tail, over(CHART.tailOver), over(CHART.tailUnder), finely(fine.fin));
  if (form.tailUp) {
    blade(form.tailUp, PART.tail, over(CHART.tailOver), 1, finely(fine.fin));
    blade(form.tailDown, PART.tail, over(CHART.tailUnder), -1, finely(fine.fin));
  }
  if (form.backFin) blade(form.backFin, PART.backFin, along(CHART.back), 1, finely(fine.fin, 0.8));
  form.small?.forEach((fin, i) => blade(fin, PART.smallFin, along(CHART.small[i]), i ? -1 : 1, finely(fine.small)));
  if (form.pelvic) pair(form.pelvic, PART.smallFin, along(CHART.small[2]), along(CHART.small[2]), finely(fine.small));
  if (form.tusk) addTusk(build, form.tusk, fine);
  if (form.hammer) addHammer(build, form.hammer, fine);

  /* eyes */
  const eyes = [];
  const spot = form.eye.at ?? skin(form.eye.s, form.eye.f, 0);
  for (const side of [1, -1]) eyes.push(addEye(build, form.eye, spot, side, fine));

  let girth = 0;
  let depth = 0;
  for (let s = 0; s < 1; s += 0.01) {
    girth = max(girth, form.wide(s));
    depth = max(depth, (form.top(s) - form.low(s)) / 2);
  }
  const holes = [];
  if (form.holes) {
    const { s, x, count, lift = 0 } = form.holes;
    const y = skin(s, 0, 0)[1] + lift;
    for (const side of count === 2 ? [1, -1] : [1]) holes.push([x * side, y, form.nose - form.tube * s]);
  }
  const front = mouth.from + (mouth.corner - mouth.from) * 0.3;
  const jawTop = skin(front, lip(front), 0);
  return {
    hub,
    eyes,
    holes,
    girth,
    depth,
    mouth: [0, jawTop[1], form.nose - form.tube * mouth.from + 0.05],
    melon:
      mouth.teeth && !form.fish
        ? [0, form.top(0.1) * 0.6, form.nose - form.tube * 0.08]
        : form.tusk !== undefined
          ? [0, 0.35, form.nose - 0.3]
          : null,
  };
}

/** baleen: hundreds of horn plates hang from the upper jaw, frayed on the inside. Water leaves between them, krill does not */
function addBaleen(build, mouth, vaultAt, fine) {
  const count = max(14, (mouth.baleen.count * fine.share) | 0);
  const rows = fine.share < 1 ? 1 : 3;
  const long = curve([0, 0.15, 0.4, 0.7, 0.9, 1], [0.22, 0.55, 0.85, 1, 0.8, 0.35]);
  for (const side of [1, -1])
    for (let i = 0; i < count; i++) {
      const along = (i + 0.5) / count;
      const s = lerp(mouth.from + 0.008, mouth.corner * 0.93, along);
      const rim = vaultAt(s, 0.94);
      const gum = vaultAt(s, 0.94 - mouth.baleen.inward / max(0.2, rim[0]));
      const length = mouth.baleen.length * long(along);
      const first = build.count();
      for (let k = 0; k <= rows; k++) {
        const v = k / rows;
        const width = 1 - v * 0.9;
        const outer = [rim[0] + 0.05 * length * v, rim[1] - length * v, rim[2] - 0.1 * length * v * v];
        const inner = [
          lerp(outer[0], gum[0], width),
          lerp(rim[1], gum[1], 1 - v) - length * v * 0.96,
          outer[2] - 0.12 * mouth.baleen.inward * width,
        ];
        build.vertex([outer[0] * side, outer[1], outer[2]], [PART.baleen, side, along, v], ...OFF_CHART.slice(2));
        build.vertex([inner[0] * side, inner[1], inner[2]], [PART.baleen, side * 0.5, along, v], ...OFF_CHART.slice(2));
        if (k) {
          const o = first + (k - 1) * 2;
          build.triangle(o, o + 1, o + 2);
          build.triangle(o + 1, o + 3, o + 2);
        }
      }
    }
}

function addCone(build, base, tip, width, mark, move, sides) {
  const axis = v3(tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]);
  const a = v3(0, 0, 1).cross(axis).normalize();
  if (a.lengthSq() < 0.5) a.set(1, 0, 0);
  const b = v3().crossVectors(axis, a).normalize();
  const rows = sides > 5 ? 3 : 1;
  build.patch(rows, sides, (i, j) => {
    const v = i / rows;
    const angle = (j / sides) * TAU;
    const r = width * pow(1 - v, 0.62);
    const bend = 0.18 * v * v; // teeth lean back
    const p = [0, 1, 2].map(
      (k) => base[k] + axis.getComponent(k) * v + (a.getComponent(k) * cos(angle) + b.getComponent(k) * sin(angle)) * r,
    );
    p[2] -= bend * axis.length();
    build.vertex(p, [PART.tooth, mark, v, angle], -9 + axis.y * v, -9, move); // its height goes along, so that it can sink into the gum
  });
}
function addTeeth(build, mouth, vaultAt, floorAt, fine) {
  const { lower, upper, height, width } = mouth.teeth;
  const sides = fine.share < 1 ? 3 : 7;
  const span = mouth.corner - mouth.from;
  for (const [count, isLower] of [
    [upper, false],
    [lower, true],
  ])
    for (const side of [1, -1])
      for (let i = 0; i < count; i++) {
        if (fine.share < 1 && i % 2) continue;
        const along = (i + (isLower ? 0.35 : 0.85)) / count;
        const s = mouth.from + span * (0.05 + 0.8 * along);
        const base = (isLower ? floorAt : vaultAt)(s, (isLower && mouth.rod ? 0.62 : 0.9) * side);
        const size = 0.62 + 0.38 * sin(PI * min(1, 0.25 + along * 0.85));
        const tip = [base[0] * 1.04, base[1] + (isLower ? 1 : -1) * height * size, base[2]];
        base[1] -= (isLower ? 1 : -1) * height * 0.25;
        addCone(build, base, tip, width * size, side, [isLower ? 1 : 0, 0], sides);
      }
}

/** the tusk: a left tooth that grew through the lip, wound to the left */
function addTusk(build, tusk, fine) {
  const rows = fine.share < 1 ? 24 : 220;
  const sides = fine.share < 1 ? 5 : 14;
  build.patch(rows, sides, (i, j) => {
    const v = i / rows;
    const angle = (j / sides) * TAU;
    const groove = 0.5 + 0.5 * cos(angle * 2 + v * tusk.turns * TAU);
    const r = tusk.wide * (1 - 0.74 * v) * (1 - pow(v, 26)) * (0.84 + 0.2 * pow(groove, 0.7) * (1 - step(0.9, 1, v)));
    build.vertex(
      [tusk.at[0] + cos(angle) * r - 0.02 * v, tusk.at[1] + sin(angle) * r - 0.1 * v * v, tusk.at[2] + tusk.length * v],
      [PART.tusk, 1, v, groove],
      ...OFF_CHART.slice(2),
    );
  });
}

/** the hammer of a hammerhead is one flat wing across the head */
function addHammer(build, hammer, fine) {
  const rows = fine.share < 1 ? 8 : 38;
  const chord = fine.share < 1 ? 4 : 16;
  for (const side of [1, -1])
    for (const face of [1, -1])
      build.patch(
        rows,
        chord,
        (i, j) => {
          const u = i / rows;
          const v = j / chord;
          const profile = pow(max(0, sin(PI * pow(v, 0.72))), 0.62);
          const round = sqrt(max(0, 1 - pow(u, 14)));
          const p = [
            side * hammer.reach * u,
            0.01 + face * hammer.thick(u) * 0.5 * profile * round,
            lerp(hammer.lead(u), hammer.trail(u), v),
          ];
          // painted like the head beside it: s follows the length, f says over or under
          const [x, y] = onChart(CHART.body, 0.012 + 0.085 * v, 0.5 + side * (face > 0 ? 0.02 + 0.1 * u : 0.47 - 0.1 * u));
          const point = build.vertex(p, [PART.body, side, 0.03 + 0.09 * v, face > 0 ? 0.12 : 0.88], x, y);
          if (i === 0) build.middles.push([point, 0]);
        },
        side * face > 0,
      );
}

/** an eyeball under two lids. Its mark holds the angle from the outward axis and the way around it */
function addEye(build, eye, spot, side, fine) {
  const { size, sink } = eye;
  const at = [side * (spot[0] - size * sink), spot[1], spot[2]];
  const round = fine.eye;
  build.patch(
    round,
    max(4, (round * 0.6) | 0),
    (i, j) => {
      const a = (i / round) * TAU;
      const b = (j / max(4, (round * 0.6) | 0)) * PI * 0.62;
      build.vertex(
        [at[0] + side * cos(b) * size, at[1] + sin(b) * sin(a) * size, at[2] + sin(b) * cos(a) * size],
        [PART.eye, side, b / PI, a],
        ...OFF_CHART.slice(2),
      );
    },
    side > 0,
  );
  const lidRows = max(3, (round * 0.35) | 0);
  const meet = 0.88 * sin(acos(min(0.95, sink * 0.9))); // the lids meet where the ball sinks into the skin
  for (const up of [1, -1])
    build.patch(
      round,
      lidRows,
      (i, j) => {
        const a = (i / round - 0.5) * PI * 1.24;
        const t = j / lidRows;
        const corner = pow(min(1, sin(min(PI / 2, abs(a))) / meet), 2.6);
        const open = lerp(up > 0 ? 0.5 : -0.56, -0.05, corner);
        const l = lerp(up * 1.66, open, t);
        const r = size * (1.117 + 0.156 * sin(pow(t, 1.4) * PI));
        build.vertex(
          [at[0] + side * cos(a) * cos(l) * r, at[1] + sin(l) * r, at[2] + sin(a) * cos(l) * r * 1.12],
          [PART.lid, side, t, up],
          ...onChart(CHART.lid, 0.1 + (0.8 * i) / round, 0.1 + 0.8 * t),
        );
      },
      side * up > 0,
    );
  return { at, size };
}

/* ================================================================ the manta is all wing */
function buildManta(form, fine, build) {
  const { disc, mouth, lobe } = form;
  const spans = fine.share < 1 ? 28 : 180;
  const chords = fine.share < 1 ? 7 : 44;
  const mouthReach = mouth.reach;
  // the mouth is a wide slot between the lobes: there the front edge is open
  const slot = (u) => 1 - step(mouthReach * 0.88, mouthReach * 1.06, u);
  const surface = (t, v, face) => {
    const u = min(0.9999, abs(t));
    const front = disc.lead(u);
    const rear = disc.trail(u);
    const thick = face > 0 ? disc.over(u) : disc.under(u);
    const nose = slot(u);
    // blunt in front where the mouth is, sharp along the wings, and the back is highest behind the head
    const thin = pow(max(0, wing(pow(v, 0.9)) * 2), 0.9) * min(1, (front - rear) * 3);
    const head = pow(sin(PI * min(1, 0.045 + 0.955 * pow(v, 0.72))), 0.75);
    const profile = lerp(thin, head, 1 - step(0.12, 0.3, u));
    const lip = nose * (1 - step(0, 0.1, v)) * 0.045 * face;
    return [disc.reach * t, face * thick * profile + lip, lerp(front, rear, v)];
  };
  // finer near the head and at the tips
  const across = (i) => {
    const k = (i / spans) * 2 - 1;
    return sign(k) * lerp(pow(abs(k), 1.22), 1 - pow(1 - abs(k), 1.9), abs(k) ** 3);
  };
  const [above, below] = [1, -1].map((face) =>
    build.patch(
      spans,
      chords,
      (i, j) => {
        const t = across(i);
        const v = pow(j / chords, 1.35);
        const p = surface(t, v, face);
        const lower = face < 0 ? slot(abs(t) * 0.94) * (1 - step(0, 0.42, v)) : 0;
        const x = (p[0] / disc.reach) * 0.5 + 0.5;
        const y = clamp((p[2] + 2.3) / 4.6);
        build.vertex(p, [PART.body, face, abs(t), v], ...onChart(CHART.body, x, face > 0 ? 0.502 + 0.496 * y : 0.498 * y), [lower, 0]);
      },
      face > 0,
    ),
  );
  // no crease along the front edge of the wings
  for (let i = 0; i <= spans; i++) build.seams.push([above + i * (chords + 1), below + i * (chords + 1), 1 - slot(abs(across(i)))]);
  /* inside of the mouth */
  const [rows, wide] = fine.mouth;
  for (const face of [1, -1])
    build.patch(
      rows,
      wide,
      (i, j) => {
        const k = i / rows;
        const t = (j / wide) * 2 - 1;
        const edge = surface(t * mouthReach, 0, face);
        const room = face * (face > 0 ? 0.1 : 0.2) * sin(PI * min(1, k * 1.25)) * (1 - pow(abs(t), 3)) * (1 - step(0.8, 1, k));
        build.vertex(
          [edge[0] * (1 - 0.25 * k), edge[1] * (1 - k) + room, edge[2] - mouth.depth * k],
          [face > 0 ? PART.palate : PART.floor, t, k, k],
          ...OFF_CHART.slice(2),
          [face < 0 ? 1 - step(0.1, 0.9, k) : 0, 0],
        );
      },
      face < 0,
    );
  /* the lobes beside the mouth: rolled into horns while it travels, unrolled into scoops while it feeds */
  const lobeRows = fine.share < 1 ? 7 : 26;
  const lobeAcross = fine.share < 1 ? 3 : 10;
  for (const side of [1, -1])
    for (const face of [1, -1])
      build.patch(
        lobeRows,
        lobeAcross,
        (i, j) => {
          const u = i / lobeRows;
          const v = (j / lobeAcross) * 2 - 1;
          const wide = lobe.wide * (0.62 + 0.38 * sin(PI * min(1, 0.2 + u * 0.75))) * sqrt(max(0, 1 - pow(u, 6)));
          const thick = 0.075 * (1 - 0.5 * u) * sqrt(max(0, 1 - v * v));
          build.vertex(
            [side * (lobe.at[0] + face * thick), lobe.at[1] + v * wide * 0.5, lobe.at[2] - 0.35 + (lobe.length + 0.35) * u],
            [PART.lobe, side, u, v],
            ...onChart(face > 0 ? CHART.tailOver : CHART.tailUnder, u, 0.5 + 0.5 * v),
          );
        },
        side * face < 0,
      );
  /* the thin tail */
  const tailRows = fine.share < 1 ? 12 : 60;
  build.patch(tailRows, 7, (i, j) => {
    const u = i / tailRows;
    const a = (j / 7) * TAU;
    const r = 0.075 * pow(1 - u, 0.7) + 0.008 + 0.05 * (1 - step(0, 0.12, u));
    build.vertex([cos(a) * r, 0.05 + sin(a) * r, -1.85 - form.tailLength * u], [PART.tail, 1, u, 0.5], ...onChart(CHART.finOver, u, j / 7));
  });
  const [rowsUp, , chord] = fine.small;
  for (const face of [1, -1])
    build.patch(
      rowsUp,
      chord,
      (i, j) => {
        const u = (i / rowsUp) * 0.9995;
        const v = (1 - cos((PI * j) / chord)) / 2;
        const p = form.backFin(u, v, face);
        p[0] += face * 0.05 * (1 - step(0, 0.4, u)) * sin(PI * v); // broad where it leaves the back
        build.vertex(p, [PART.backFin, 1, u, v], ...onChart(CHART.back, v, u));
      },
      face < 0,
    );
  const eyes = [1, -1].map((side) => addEye(build, form.eye, form.eye.at, side, fine));
  return { hub: [1, 0, 0], eyes, holes: [], girth: disc.reach, depth: 0.48, mouth: [0, 0, 2.15], melon: null };
}

/** the outline of the ventral pouch etc. for the painter: constants of the form that the skin shaders need */
export const paintFacts = (form) => ({
  eye: form.eye.at ?? createSkin(form)(form.eye.s, form.eye.f, 0),
  eyeSize: form.eye.size,
  holes: form.holes ? [form.holes.x, form.nose - form.tube * form.holes.s, form.holes.count] : [0, 99, 0],
  gills: form.gills ?? null,
});
