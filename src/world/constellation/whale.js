// The whale as star atlases draw it, laid around the figure of the constellation.
import { CatmullRomCurve3 } from 'three';
import { cos, curve, hypot, max, min, pow, sin, TAU, v3 } from '../../core/math.js';
import { place } from '../../data/constellation.js';

/** the middle of the body and half its thickness, both along the way from nose to tail and as shares of its length */
const MIDDLE = curve([0, 0.1, 0.2, 0.35, 0.5, 0.62, 0.75, 0.88, 1], [-0.004, 0.022, 0.02, -0.04, -0.11, -0.146, -0.132, -0.07, 0.03]);
const HALF = curve(
  [0, 0.012, 0.04, 0.1, 0.2, 0.35, 0.5, 0.62, 0.75, 0.88, 0.96, 1],
  [0, 0.04, 0.072, 0.108, 0.13, 0.142, 0.13, 0.108, 0.082, 0.056, 0.026, 0.02],
);
/** one half of the tail: how far behind the end of the body, and how far to its side */
const FLUKE = [
  [0.03, 0.055],
  [0.075, 0.122],
  [0.098, 0.14],
  [0.092, 0.085],
  [0.066, 0.012],
];
/** the fin on its side: how far along the body, and how many half thicknesses from its middle */
const FIN = [
  [0.3, -0.72],
  [0.36, -1.35],
  [0.45, -2.05],
  [0.5, -2.38],
  [0.505, -2.05],
  [0.455, -1.35],
  [0.425, -0.8],
];
/** along the body and across it */
const MOUTH = [
  [0.004, -0.012],
  [0.07, -0.03],
  [0.13, -0.034],
  [0.175, -0.052],
];
const EYE = Array.from({ length: 13 }, (_, i) => [0.185 + 0.011 * cos((i / 12) * TAU), 0.004 + 0.011 * sin((i / 12) * TAU)]);

/** in the order in which they appear: the outline, the fin, mouth and eye */
export const WHALE_PARTS = 3;

/** the strokes of the drawing, smooth lines through points in space: [{ part, points }] */
export function drawWhale() {
  const nose = place(49.4, 8.3);
  const tail = place(2, -14.5);
  const axis = tail.clone().sub(nose);
  const size = axis.length();
  const back = v3(axis.z, 0, -axis.x).divideScalar(size);
  if (back.z > 0) back.negate();
  /** s: along the way from nose to tail, h: toward its back, both as shares of its length */
  const at = (s, h) =>
    nose
      .clone()
      .addScaledVector(axis, s)
      .addScaledVector(back, h * size);
  /** a place that follows the bend of the body. k: 1 on its back, -1 on its belly */
  const rim = (s, k) => {
    const slope = (MIDDLE(min(1, s + 0.01)) - MIDDLE(max(0, s - 0.01))) / (min(1, s + 0.01) - max(0, s - 0.01));
    const l = hypot(1, slope);
    const t = HALF(s) * k;
    return at(s - (t * slope) / l, MIDDLE(s) + t / l);
  };
  const slope = (MIDDLE(1) - MIDDLE(0.98)) / 0.02;
  const l = hypot(1, slope);
  const fluke = (f, n) => at(1 + (f - n * slope) / l, MIDDLE(1) + (f * slope + n) / l);

  const steps = Array.from({ length: 27 }, (_, i) => pow(i / 26, 1.3)); // closer together at the nose
  const outline = [
    ...steps.map((s) => rim(s, 1)),
    ...FLUKE.map(([f, n]) => fluke(f, n)),
    ...FLUKE.toReversed().map(([f, n]) => fluke(f, -n)),
    ...steps.toReversed().map((s) => rim(s, -1)),
  ];
  const stroke = (part, points, pieces) => ({ part, points: new CatmullRomCurve3(points, false, 'centripetal').getPoints(pieces) });
  return [
    stroke(0, outline, 220),
    stroke(
      1,
      FIN.map(([s, k]) => rim(s, k)),
      40,
    ),
    stroke(
      2,
      MOUTH.map(([s, h]) => at(s, h)),
      20,
    ),
    stroke(
      2,
      EYE.map(([s, h]) => at(s, h)),
      16,
    ),
  ];
}
