// The whale as star atlases draw it, laid around the figure of the constellation.
import { CatmullRomCurve3, ShapeUtils, Vector2 } from 'three';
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

const NOSE = place(49.4, 8.3);
const ALONG = place(2, -14.5).sub(NOSE);
/** where she lies: her nose, the whole way from there to her tail, and the direction of her back */
export const AXIS = { nose: NOSE, along: ALONG, back: v3(ALONG.z, 0, -ALONG.x).normalize() };

const SIZE = ALONG.length();
/** s: along the way from nose to tail, h: toward its back, both as shares of its length */
const at = (s, h) =>
  NOSE.clone()
    .addScaledVector(ALONG, s)
    .addScaledVector(AXIS.back, h * SIZE);
/** how the body is bent there: units toward the back for each unit along it, and how long such a step is */
function bendAt(s) {
  const [from, to] = [max(0, s - 0.01), min(1, s + 0.01)];
  const slope = (MIDDLE(to) - MIDDLE(from)) / (to - from);
  return { slope, long: hypot(1, slope) };
}
/** a place that follows the bend of the body. k: 1 on its back, -1 on its belly */
function rim(s, k) {
  const { slope, long } = bendAt(s);
  const t = HALF(s) * k;
  return at(s - (t * slope) / long, MIDDLE(s) + t / long);
}
/** a place on the tail, see FLUKE */
function fluke(f, n) {
  const { slope, long } = bendAt(1);
  return at(1 + (f - n * slope) / long, MIDDLE(1) + (f * slope + n) / long);
}
const smooth = (points, pieces) => new CatmullRomCurve3(points, false, 'centripetal').getPoints(pieces);
const tail = () => [...FLUKE.map(([f, n]) => fluke(f, n)), ...FLUKE.toReversed().map(([f, n]) => fluke(f, -n))];
const fin = () =>
  smooth(
    FIN.map(([s, k]) => rim(s, k)),
    40,
  );

/** the strokes of the drawing, smooth lines through points in space: [{ part, points }] */
export function drawWhale() {
  const steps = Array.from({ length: 27 }, (_, i) => pow(i / 26, 1.3)); // closer together at the nose
  const outline = [...steps.map((s) => rim(s, 1)), ...tail(), ...steps.toReversed().map((s) => rim(s, -1))];
  const across = ([s, h]) => at(s, h);
  return [
    { part: 0, points: smooth(outline, 220) },
    { part: 1, points: fin() },
    { part: 2, points: smooth(MOUTH.map(across), 20) },
    { part: 2, points: smooth(EYE.map(across), 16) },
  ];
}

const RIBS = 90; // slices of the body from nose to tail
const ACROSS = 8; // pieces of each, from the belly to the back
/** what lies between the strokes. places: x, y, z, parts: along the body and across it, as in rim(), and 2 across for fins and tail. index: triangles */
export function fillWhale() {
  const [places, parts, index] = [[], [], []];
  const put = ({ x, y, z }, s, k) => {
    places.push(x, y, z);
    parts.push(s, k);
    return parts.length / 2 - 1;
  };
  for (let i = 0; i <= RIBS; i++) {
    const s = pow(i / RIBS, 1.2);
    for (let j = 0; j <= ACROSS; j++) {
      const k = (j / ACROSS) * 2 - 1;
      const o = put(rim(s, k), s, k);
      if (i && j) index.push(o, o - 1, o - ACROSS - 1, o - 1, o - ACROSS - 2, o - ACROSS - 1);
    }
  }
  const flat = (p) => new Vector2(p.x, p.z);
  for (const [points, s] of /** @type {[import('three').Vector3[], number][]} */ ([
    [smooth([rim(0.99, 1), ...tail(), rim(0.99, -1)], 60), 1],
    [fin(), 0.4],
  ])) {
    const first = points.map((p) => put(p, s, 2))[0];
    for (const face of ShapeUtils.triangulateShape(points.map(flat), [])) index.push(...face.map((n) => n + first));
  }
  return { places, parts, index };
}
