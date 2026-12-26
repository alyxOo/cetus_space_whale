// Builds a ray: all wing, with a wide mouth in front, a lobe on each side of it, a small back fin and a thin tail.
import { abs, clamp, cos, lerp, max, min, PI, pow, sign, sin, smoothstep as step, sqrt, TAU } from '../../core/math.js';
import { buildEyes } from './eyes.js';
import { wing } from './fins.js';
import { CHART, OFF_CHART, onChart, PART } from './parts.js';

/** @typedef {import('./mesh.js').Builder} Builder */
/** @typedef {import('./drawing.js').RayDrawing} RayDrawing */
/** @typedef {ReturnType<typeof createWings>} Wings */

/**
 * Returns what the mover has to know, in units of the drawing
 * @param {Builder} build
 * @param {RayDrawing} form
 * @param {import('./detail.js').Detail} fine
 */
export function* buildRay(build, form, fine) {
  const wings = createWings(form);
  yield* buildWings(build, form, wings, fine.wings);
  yield;
  buildMouth(build, form, wings, fine.mouth);
  buildLobes(build, form.lobe, fine.lobe);
  buildTail(build, form.tailLength, fine.thinTail);
  buildBackFin(build, form.backFin, fine.smallFin);
  const { reach } = form.disc;
  const { y, z } = form.mouth.hinge;
  return {
    hub: [1, 0, 0],
    hinge: [0, y, z],
    eyes: buildEyes(build, form.eye, form.eye.at, fine.eye),
    holes: [],
    girth: reach,
    depth: 0.48,
    backFin: 0, // it is small and stiff
    mouth: [0, 0, 2.15],
    melon: null,
    // the tips of its wings, and two points on their rear edges
    tips: [
      { at: [reach * 0.985, 0, -1.3], part: 'body', u: 0 },
      { at: [-reach * 0.985, 0, -1.3], part: 'body', u: 0 },
      { at: [reach * 0.5, 0, -0.98], part: 'body', u: 0 },
      { at: [-reach * 0.5, 0, -0.98], part: 'body', u: 0 },
    ],
  };
}

/**
 * The surface of both wings as a function
 * @param {RayDrawing} form
 */
function createWings({ disc, mouth }) {
  /** the mouth is a wide slot between the lobes: there the front edge is open. How much of the slot is left at u */
  const slot = (u) => 1 - step(mouth.reach * 0.88, mouth.reach * 1.06, u);
  /** t: from the right (-1) to the left tip (1), v: from the front (0) to the rear edge (1), face: 1 the back, -1 the belly */
  const at = (t, v, face) => {
    const u = min(0.9999, abs(t));
    const front = disc.lead(u);
    const rear = disc.trail(u);
    const thick = face > 0 ? disc.over(u) : disc.under(u);
    // blunt in front where the mouth is, sharp along the wings, and the back is highest behind the head
    const thin = pow(max(0, wing(pow(v, 0.9)) * 2), 0.9) * min(1, (front - rear) * 3);
    const head = pow(sin(PI * min(1, 0.045 + 0.955 * pow(v, 0.72))), 0.75);
    const profile = lerp(thin, head, 1 - step(0.12, 0.3, u));
    const lip = slot(u) * (1 - step(0, 0.1, v)) * 0.045 * face;
    return [disc.reach * t, face * thick * profile + lip, lerp(front, rear, v)];
  };
  return { slot, at };
}

/**
 * @param {Builder} build
 * @param {RayDrawing} form
 * @param {Wings} wings
 */
function* buildWings(build, { disc }, { slot, at }, { spans, chords }) {
  // finer near the head and at the tips
  const across = (i) => {
    const k = (i / spans) * 2 - 1;
    return sign(k) * lerp(pow(abs(k), 1.22), 1 - pow(1 - abs(k), 1.9), abs(k) ** 3);
  };
  const side = (face) => {
    const point = (i, j) => {
      const t = across(i);
      const v = pow(j / chords, 1.35);
      const p = at(t, v, face);
      const jaw = face < 0 ? slot(abs(t) * 0.94) * (1 - step(0, 0.42, v)) : 0;
      const x = (p[0] / disc.reach) * 0.5 + 0.5;
      const y = clamp((p[2] + 2.3) / 4.6);
      build.vertex(p, [PART.body, face, abs(t), v], onChart(CHART.body, x, face > 0 ? 0.502 + 0.496 * y : 0.498 * y), { jaw });
    };
    return build.spread(spans, chords, point, face > 0);
  };
  const [above, below] = [yield* side(1), yield* side(-1)];
  // no crease along the front edge of the wings
  for (let i = 0; i <= spans; i++) build.seam(above + i * (chords + 1), below + i * (chords + 1), 1 - slot(abs(across(i))));
}

/**
 * The inside of its mouth
 * @param {Builder} build
 * @param {RayDrawing} form
 * @param {Wings} wings
 */
function buildMouth(build, { mouth }, { slot, at }, { rows, across }) {
  const wall = (t, k, face) => {
    const edge = at(t * mouth.reach, 0, face);
    // the floor must not be deeper than this, or it sticks out through the belly where the ray is cut coarsely
    const room = face * (face > 0 ? 0.1 : 0.13) * sin(PI * min(1, k * 1.25)) * (1 - pow(abs(t), 3)) * (1 - step(0.8, 1, k));
    return [edge[0] * (1 - 0.25 * k), edge[1] * (1 - k) + room, edge[2] - mouth.depth * k];
  };
  const follow = (t, k) => slot(abs(t) * mouth.reach * 0.94) * (1 - step(0.1, 0.9, k)); // as the skin of the lower jaw, or its corners would stand out
  const addPalate = (i, j) => {
    const [t, k] = [(j / across) * 2 - 1, i / rows];
    build.vertex(wall(t, k, 1), [PART.palate, t, k, k]);
  };
  build.patch(rows, across, addPalate, true);
  // the first and the last column of the floor stay at the palate: they are the cheeks, which stretch while the mouth opens
  const addFloor = (i, j) => {
    const [t, k] = [clamp((j - 1) / across) * 2 - 1, i / rows];
    const isCheek = j === 0 || j === across + 2;
    build.vertex(wall(t, k, isCheek ? 1 : -1), [PART.floor, isCheek ? t * 1.3 : t, k, k], OFF_CHART, { jaw: isCheek ? 0 : follow(t, k) });
  };
  build.patch(rows, across + 2, addFloor);
}

/**
 * The lobes beside the mouth: rolled into horns while it travels, unrolled into scoops while it feeds
 * @param {Builder} build
 * @param {RayDrawing['lobe']} lobe
 */
function buildLobes(build, lobe, { rows, across }) {
  for (const side of [1, -1])
    for (const face of [1, -1]) {
      const chart = face > 0 ? CHART.tailOver : CHART.tailUnder;
      const point = (i, j) => {
        const u = i / rows;
        const v = (j / across) * 2 - 1;
        const wide = lobe.wide * (0.62 + 0.38 * sin(PI * min(1, 0.2 + u * 0.75))) * sqrt(max(0, 1 - pow(u, 6)));
        const thick = 0.075 * (1 - 0.5 * u) * sqrt(max(0, 1 - v * v));
        build.vertex(
          [side * (lobe.at[0] + face * thick), lobe.at[1] + v * wide * 0.5, lobe.at[2] - 0.35 + (lobe.length + 0.35) * u],
          [PART.lobe, side, u, v],
          onChart(chart, u, 0.5 + 0.5 * v),
        );
      };
      build.patch(rows, across, point, side * face < 0);
    }
}

/** @param {Builder} build */
function buildTail(build, length, { rows, sides }) {
  build.patch(rows, sides, (i, j) => {
    const u = i / rows;
    const a = (j / sides) * TAU;
    const r = 0.075 * pow(1 - u, 0.7) + 0.008 + 0.05 * (1 - step(0, 0.12, u));
    build.vertex([cos(a) * r, 0.05 + sin(a) * r, -1.85 - length * u], [PART.tail, 1, u, 0.5], onChart(CHART.finOver, u, j / sides));
  });
}

/**
 * @param {Builder} build
 * @param {import('./fins.js').Fin} fin
 */
function buildBackFin(build, fin, { rows, chord }) {
  for (const face of [1, -1]) {
    const point = (i, j) => {
      const u = (i / rows) * 0.9995;
      const v = (1 - cos((PI * j) / chord)) / 2;
      const p = fin(u, v, face);
      p[0] += face * 0.05 * (1 - step(0, 0.4, u)) * sin(PI * v); // broad where it leaves the back
      build.vertex(p, [PART.backFin, 1, u, v], onChart(CHART.backFin, v, u));
    };
    build.patch(rows, chord, point, face < 0);
  }
}
