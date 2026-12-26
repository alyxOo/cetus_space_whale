// The drawing of a fin. Its outline is one line without corners, from the front root round the tip to the rear root. Between the two edges lies the profile
// of a wing: round in front, thickest at a third, thin behind. grow-fins.js puts it on a body.
import { abs, clamp, cos, curve, hypot, lerp, min, pow, sin, sqrt } from '../../core/math.js';

/**
 * @typedef {object} FinDrawing
 * @property {string} front  its front edge from the root to the tip, written like the points of a polygon in SVG: 'out,along out,along'.
 *   out: how far from the root, along: how far along the body, + toward the nose
 * @property {number[]} tip  [out, along]
 * @property {string} rear  its rear edge, from the root to the tip as well
 * @property {number[]} fat  how thick it is at its thickest place, evenly spread from the root to the tip
 * @property {number[]} at  where 0,0 of the outline lies on the body
 * @property {'side' | 'up' | 'down'} [way]  where it points
 * @property {[number, number]} [hang]  for side fins: the angle at the root, + is up, and how much farther it bends with every unit
 * @property {[number, number, number, number]} [flow]  how far the skin of the body is drawn along before, beside and behind the root, and from what height
 *   on the fin stands free
 * @property {[size: number, out: number, along: number]} [grown]  the outline is that much larger, seen from this point
 * @property {(q: number) => number} [knobs]  how far the front edge stands out at q, from the root (0) to the tip (1)
 * @property {(q: number) => number} [fringe]  the same for the rear edge
 */
/**
 * A point on the fin. q: from the root (0) to the tip (1), v: from the front (0) to the rear edge (1), face: 1 and -1 for its two sides, 0 between
 * @typedef {(q: number, v: number, face: number) => number[]} FinPoint
 */
/**
 * long: how far it is from the root to the tip, at the front edge (0) or the rear one (1)
 * @typedef {FinPoint & { way: string, flow: number[], long: (v: number) => number }} Fin
 */

/** half the thickness of a wing that is one unit thick, from its front edge (0) to its rear edge (1) */
export const wing = (v) => 5 * (0.2969 * sqrt(v) - 0.126 * v - 0.3516 * v * v + 0.2843 * v ** 3 - 0.1036 * v ** 4);

/**
 * @param {FinDrawing} drawing
 * @returns {Fin}
 */
export function createFin({
  front,
  tip,
  rear,
  fat,
  at,
  way = 'side',
  hang = [0, 0],
  flow = [0.3, 0.12, 0.15, 0.25],
  grown = [1, 0, 0],
  knobs,
  fringe,
}) {
  const { lead, trail } = edgesOf(front, tip, rear, grown);
  const thickness = curve(
    fat.map((_, i) => i / (fat.length - 1)),
    fat,
  );
  // Between the flukes of a whale the rear edge is cut in. The flukes are as thick there as if it was not, only their rim is round
  let lobe = 0;
  while (lobe < 0.4 && trail(lobe + 0.01)[1] < trail(lobe)[1]) lobe += 0.01;
  const notch = (q) => (at[0] === 0 && way === 'side' && q < lobe ? trail(q)[1] - trail(lobe)[1] : 0);
  const [tilt, curl] = hang;

  /** @type {FinPoint} */
  const fin = (q, v, face) => {
    const a = lead(q);
    const b = trail(q);
    let across = a[0] - b[0];
    let down = a[1] - b[1];
    const chord = hypot(across, down) || 1e-6;
    across /= chord;
    down /= chord;
    let push = 0;
    if (knobs) push += knobs(q) * pow(1 - v, 5);
    if (fringe) push -= fringe(q) * pow(v, 5);
    const out = lerp(a[0], b[0], v) + across * push;
    const along = at[2] + lerp(a[1], b[1], v) + down * push;
    // even in the middle, where the two flukes meet. Near the tip there is no room for a thick profile
    const thick = thickness((q * q) / (q + 0.08));
    const cut = notch(q);
    const profile = wing((v * chord) / (chord + cut)) * lerp(1, sqrt(1 - pow(min(v, 1), 14)), min(1, cut / 0.04));
    const half = face * profile * pow(pow(thick, -4) + pow(0.32 * chord, -4), -0.25);
    if (way !== 'side') return [half, at[1] + (way === 'up' ? out : -out), along];
    const angle = tilt + curl * out;
    const straight = abs(curl) < 1e-4;
    const x = straight ? out * cos(tilt) : (sin(angle) - sin(tilt)) / curl;
    const y = straight ? out * sin(tilt) : (cos(tilt) - cos(angle)) / curl;
    return [at[0] + x - half * sin(angle), at[1] + y + half * cos(angle), along];
  };
  return Object.assign(fin, { way, flow, long: (v) => lerp(lead.long, trail.long, v) });
}

/** both edges as ways that can be walked at an even pace from the root (0) to the tip (1) */
function edgesOf(front, tip, rear, [size, ...middle]) {
  const [ahead, behind] = [front, rear].map((edge) => edge.split(' ').map((point) => point.split(',').map(Number)));
  const outline = [...ahead, tip, ...behind.reverse()].map((point) => point.map((x, k) => middle[k] + (x - middle[k]) * size));
  const line = smoothLine(outline);
  const peak = line.at[ahead.length];
  return { lead: evenly(line, 0, peak), trail: evenly(line, line.at[line.at.length - 1], peak) };
}

/** A line through points that has no corners, not even in the way it bends: natural cubic splines. Returns line(t) with the t of every point in line.at */
function smoothLine(points) {
  const last = points.length - 1;
  const at = [0];
  for (let i = 1; i <= last; i++) at.push(at[i - 1] + sqrt(hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])));
  const bends = [0, 1].map((k) => {
    const c = [0];
    const d = [0];
    for (let i = 1; i < last; i++) {
      const before = at[i] - at[i - 1];
      const after = at[i + 1] - at[i];
      const turn = 6 * ((points[i + 1][k] - points[i][k]) / after - (points[i][k] - points[i - 1][k]) / before);
      const pivot = 2 * (before + after) - before * c[i - 1];
      c.push(after / pivot);
      d.push((turn - before * d[i - 1]) / pivot);
    }
    const bend = new Array(last + 1).fill(0);
    for (let i = last - 1; i > 0; i--) bend[i] = d[i] - c[i] * bend[i + 1];
    return bend;
  });
  const line = (t) => {
    let i = 0;
    while (i < last - 1 && t > at[i + 1]) i++;
    const h = at[i + 1] - at[i];
    const b = (t - at[i]) / h;
    const a = 1 - b;
    return [0, 1].map(
      (k) => a * points[i][k] + b * points[i + 1][k] + (((a ** 3 - a) * bends[k][i] + (b ** 3 - b) * bends[k][i + 1]) * h * h) / 6,
    );
  };
  return Object.assign(line, { at });
}

/** walks along a part of a line at an even pace: 0 is where it begins, 1 where it ends. long: how far that is */
function evenly(line, from, to, steps = 300) {
  const spots = [line(from)];
  const way = [0];
  for (let i = 1; i <= steps; i++) {
    const p = line(lerp(from, to, i / steps));
    way.push(way[i - 1] + hypot(p[0] - spots[i - 1][0], p[1] - spots[i - 1][1]));
    spots.push(p);
  }
  const walk = (q) => {
    const goal = clamp(q) * way[steps];
    let low = 0;
    let high = steps;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (way[middle] < goal) low = middle;
      else high = middle;
    }
    const k = (goal - way[low]) / (way[high] - way[low] || 1);
    return [lerp(spots[low][0], spots[high][0], k), lerp(spots[low][1], spots[high][1], k)];
  };
  return Object.assign(walk, { long: way[steps] });
}
