// Grows fins out of a body. At the root the skin of the body is drawn along and flows up into the fin, so no seam shows.
import { abs, cos, lerp, min, PI, pow, sin, smoothstep as step } from '../../core/math.js';
import { CHART, onChart, PART } from './parts.js';
import { toLeft } from './surface.js';

/** @typedef {import('./mesh.js').Builder} Builder */
/** @typedef {import('./surface.js').Hull} Hull */
/** @typedef {import('./fins.js').Fin} Fin */
/** @typedef {ReturnType<typeof trackOf>} Track */
/**
 * A point of a fin. u: from the root (0) to the tip (1), x: the same in its part of the picture, before or behind the foot. wears: see mesh.js.
 * lean: how much it takes the light like the skin of the body, normal: the way that skin faces
 * @typedef {{ place: number[], u: number, x: number, wears: { s: number, f: number, blend: number }, lean?: number, normal?: number[] }} FinVertex
 */

const SUNK = 0.0006; // how deep the rim of a fin lies below the skin, as a share of the length
const THICKEST = 1.27; // the column where a fin is thickest, a third of the way from its front to its rear edge. See trackOf() for the angle

/**
 * All fins that a drawing has, one after the other. Returns the joint of the left side fin
 * @param {Builder} build
 * @param {import('./drawing.js').TubeDrawing} form
 * @param {Hull} hull
 * @param {import('./detail.js').Detail} fine
 */
export function* growFins(build, form, hull, fine) {
  const { fin: cut, smallFin } = fine;
  const withRows = (share) => ({ ...cut, rows: (cut.rows * share) | 0 });
  yield* growPair(build, hull, form.sideFin, withRows(form.knobbly ?? 1), {
    part: PART.sideFin,
    over: lengthwise(CHART.finOver),
    under: lengthwise(CHART.finUnder),
  });
  const halves = { over: lengthwise(CHART.tailOver), under: lengthwise(CHART.tailUnder) };
  if (form.tail) yield* growPair(build, hull, form.tail, cut, { part: PART.tail, ...halves });
  if (form.tailUp) growUpright(build, hull, form.tailUp, cut, { part: PART.tail, half: 1, chart: halves.over });
  if (form.tailDown) growUpright(build, hull, form.tailDown, cut, { part: PART.tail, half: -1, chart: halves.under });
  yield;
  if (form.backFin) growUpright(build, hull, form.backFin, withRows(0.8), { part: PART.backFin, half: 1, chart: crosswise(CHART.backFin) });
  yield;
  form.small?.forEach((fin, i) =>
    growUpright(build, hull, fin, smallFin, { part: PART.smallFin, half: i ? -1 : 1, chart: crosswise(CHART.smallFins[i]) }),
  );
  const belly = crosswise(CHART.smallFins[2]);
  if (form.pelvic) yield* growPair(build, hull, form.pelvic, smallFin, { part: PART.smallFin, over: belly, under: belly });
  return jointOf(hull, form.sideFin);
}

/** how a fin lies in its part of the picture. x: from the root to the tip, y: from the front to the rear edge. The broad ones on the back lie across */
const lengthwise = (chart) => (x, y) => onChart(chart, x, y);
const crosswise = (chart) => (x, y) => onChart(chart, y, x);

/** a pair that stands out to the sides */
function* growPair(build, hull, fin, cut, { part, over, under }) {
  const tracks = tracksOf(hull, fin, cut);
  for (const side of [1, -1]) {
    yield;
    addBlade(build, hull, fin, tracks, { cut, mark: [part, side], mirror: side, charts: { over, under }, flip: side > 0 });
  }
}

/** one that stands upright. half: 1, or -1 for a second one of the same part */
function growUpright(build, hull, fin, cut, { part, half, chart }) {
  addBlade(build, hull, fin, tracksOf(hull, fin, cut), {
    cut,
    mark: [part, half],
    mirror: 1,
    charts: { over: chart, under: chart },
    flip: half < 0,
  });
}

/** the middle of its root on the skin */
function jointOf(hull, fin) {
  const [over, under] = [1, -1].map((face) => trackOf(hull, fin, face, THICKEST).start);
  return over.map((x, i) => (x + under[i]) / 2);
}

/** the columns of both sides of a fin, over (1) and under (-1) */
const tracksOf = (hull, fin, { chord }) => {
  const [over, under] = [1, -1].map((face) => Array.from({ length: chord + 1 }, (_, j) => trackOf(hull, fin, face, (PI * j) / chord)));
  return { over, under };
};

/**
 * The way of one column: where it leaves the body, and where it stands free
 * @param {Hull} hull
 * @param {Fin} fin
 * @param {number} face  1 for the upper side of the fin, -1 for the lower one
 * @param {number} angle  from the front (0) round to the rear (PI)
 */
function trackOf(hull, fin, face, angle) {
  const { way, flow } = fin;
  const [before, beside, behind, high] = flow;
  const v = (1 - cos(angle)) / 2; // so the columns lie close together at both edges
  const from = hiddenPart(hull, fin, v, face);
  const base = fin(from, v, face);
  const root = hull.find(base);
  // f runs on past the middle of the back and of the belly, so that the skin can be followed from one side to the other
  if (root.side < 0) root.f = way === 'down' ? 2 - root.f : -root.f;
  // where the body is thinner than the fin there is no skin to draw along
  const pull = from > 0 ? step(0, 0.15, 1 - hull.find(fin(0, v, face)).out) : 0;
  const long = cos(angle) * (cos(angle) > 0 ? before : behind) * pull;
  const wide = pow(abs(sin(angle)), 0.75) * beside * pull;
  const toward = way === 'up' ? face : -face;
  return {
    face,
    v,
    from,
    free: from + min(0.45, high / fin.long(v)) * (1 - from),
    pull,
    root,
    base,
    start: from > 0 ? hull.at(root.s, root.f) : base,
    long: long / hull.tube,
    wide: toward * min(0.36, wide / hull.round(root.s, root.f)),
  };
}

/** how much of a column still lies inside of the body, as a share of the way to the tip */
function hiddenPart(hull, fin, v, face) {
  const inside = (q) => hull.find(fin(q, v, face)).out < 1;
  if (!inside(0)) return 0;
  let from = 0;
  let far = 0.8;
  for (let i = 0; i < 40; i++) {
    const middle = (from + far) / 2;
    if (inside(middle)) from = middle;
    else far = middle;
  }
  return from;
}

/**
 * Both sides of one fin. They meet without a crease in front, and behind as well where the skin flows.
 * mark: its part and its side or half, see PART. mirror: -1 for the right one of a pair. charts: where its two sides lie in the picture. flip: see mesh.js
 * @param {Builder} build
 * @param {Hull} hull
 * @param {Fin} fin
 * @param {{ over: Track[], under: Track[] }} tracks
 */
function addBlade(build, hull, fin, tracks, { cut, mark, mirror, charts, flip }) {
  const { rows, foot, chord } = cut;
  const [before, , , high] = fin.flow;
  const reach = before * 0.6 + high;
  const share = reach / (reach + fin.long(0.5)); // of the skin picture for the place where it flows
  const [over, under] = ['over', 'under'].map((side) => {
    const point = (i, j) => {
      const track = tracks[side][j];
      const { v, from, root, start } = track;
      const { place, u, x, wears, lean, normal } =
        i < foot ? flowing(hull, fin, track, i / foot) : standing(fin, track, (i - foot) / (rows - foot));
      place[0] *= mirror;
      const picture = charts[side](i < foot ? share * x : lerp(share, 1, x), 0.8 * v + (0.2 * j) / chord);
      // a throat that fills with water takes the root of the fin along
      const pouch = from > 0 ? hull.swell(root.s, abs(root.f)) * min(1, abs(start[0] / (place[0] || 1))) : 0;
      const number = build.vertex(place, [...mark, u, v], picture, { pouch, wears });
      if (lean > 0) build.lean(number, [normal[0] * mirror, normal[1], normal[2]], lean);
      if (i === 0 && from === 0) build.middle(number, fin.way === 'side' ? 0 : 1);
    };
    return build.patch(rows, chord, point, side === 'over' ? flip : !flip);
  });
  for (let i = 0; i <= rows; i++) {
    const row = i * (chord + 1);
    build.seam(over + row, under + row);
    if (i < foot) build.seam(over + row + chord, under + row + chord, 1 - step(0.4, 1, i / foot));
  }
}

/**
 * A point where the skin of the body flows into the fin: first along the skin toward the fin, then more and more up the fin. t: from 0 to 1
 * @returns {FinVertex}
 */
function flowing(hull, fin, { face, v, from, free, pull, root, base, start, long, wide }, t) {
  const k = (1 - t) ** 2;
  const up = t ** 2.4;
  const s = min(0.98, root.s - long * k);
  const f = root.f + wide * k;
  const skin = from > 0 ? hull.at(s, f) : start;
  const q = lerp(from, free, up);
  const place = fin(q, v, face).map((x, c) => skin[c] + x - base[c] + (base[c] - start[c]) * up);
  const point = { place, u: (q - from) / (1 - from), x: t };
  if (from === 0) return { ...point, wears: { s: root.s, f: toLeft(root.f), blend: 0 } };
  const normal = hull.normal(s, f);
  const sunk = SUNK * hull.length * (1 - t) ** 3;
  for (const c of [0, 1, 2]) place[c] -= normal[c] * sunk;
  return { ...point, wears: { s, f: toLeft(f), blend: pull * (1 - step(0.3, 1, t)) }, normal, lean: pull * (1 - step(0, 0.8, t)) };
}

/**
 * A point where the fin stands free. t: from there (0) to the tip (1)
 * @returns {FinVertex}
 */
function standing(fin, { face, v, from, free, root }, t) {
  const q = min(0.9995, lerp(free, 1, 1 - pow(1 - t, 1.5))); // closer together at the round tip
  return {
    place: fin(q, v, face),
    u: (q - from) / (1 - from),
    x: (q - free) / (1 - free),
    wears: { s: root.s, f: toLeft(root.f), blend: 0 },
  };
}
