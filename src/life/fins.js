// Fins. The outline of a fin is one line without corners, from its front root round the tip to its rear root. Between the two edges lies the
// profile of a wing: round in front, thickest at a third, thin behind. At the root the skin of the body flows up into the fin, so no seam shows.
import { abs, clamp, cos, curve, hypot, lerp, min, PI, pow, sin, smoothstep as step, sqrt } from '../core/math.js';

/** half the thickness of a wing that is one unit thick, from its front edge (0) to its rear edge (1) */
export const wing = (v) => 5 * (0.2969 * sqrt(v) - 0.126 * v - 0.3516 * v * v + 0.2843 * v ** 3 - 0.1036 * v ** 4);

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
  line.at = at;
  return line;
}

/** walks along a part of a line at an even pace: 0 is where it begins, 1 where it ends */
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
  walk.long = way[steps];
  return walk;
}

/**
 * Draws a fin. Returns fin(q, v, face): a point on it. q: root (0) to tip (1), v: front edge (0) to rear edge (1), face: 1 and -1 for its two sides, 0 between
 *
 * front, rear   both edges from the root to the tip, written like the points of a polygon in SVG: 'out,along out,along'.
 *          out: how far from the root, along: how far along the body, + toward the nose
 * tip      [out, along]
 * grown    [size, out, along]: the outline is that much larger, seen from this point
 * fat      how thick it is at its thickest place, evenly spread from the root to the tip
 * at       where 0,0 of the outline lies on the body
 * way      'side', 'up' or 'down'
 * hang     for side fins: the angle at the root, + is up, and how much farther it bends with every unit
 * flow     how far the skin of the body is drawn along before, beside and behind the root, and from what height on the fin stands free
 * knobs    (q) => how far the front edge stands out there, fringe: the same for the rear edge
 */
export function createFin({
  front,
  tip,
  rear,
  grown: [size, ...middle] = [1, 0, 0],
  fat,
  at,
  way = 'side',
  hang = [0, 0],
  flow = [0.3, 0.12, 0.15, 0.25],
  knobs,
  fringe,
}) {
  const [ahead, behind] = [front, rear].map((edge) => edge.split(' ').map((point) => point.split(',').map(Number)));
  const outline = [...ahead, tip, ...behind.reverse()].map((point) => point.map((x, k) => middle[k] + (x - middle[k]) * size));
  const line = smoothLine(outline);
  const peak = line.at[ahead.length];
  const lead = evenly(line, 0, peak);
  const trail = evenly(line, line.at[line.at.length - 1], peak);
  const thickness = curve(
    fat.map((_, i) => i / (fat.length - 1)),
    fat,
  );
  // Between the flukes of a whale the rear edge is cut in. The flukes are as thick there as if it was not, only their rim is round
  let lobe = 0;
  while (lobe < 0.4 && trail(lobe + 0.01)[1] < trail(lobe)[1]) lobe += 0.01;
  const notch = (q) => (at[0] === 0 && way === 'side' && q < lobe ? trail(q)[1] - trail(lobe)[1] : 0);
  const [tilt, curl] = hang;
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
    // Even in the middle, where the two flukes meet. Near the tip there is no room for a thick profile
    const fat = thickness((q * q) / (q + 0.08));
    const cut = notch(q);
    const profile = wing((v * chord) / (chord + cut)) * lerp(1, sqrt(1 - pow(min(v, 1), 14)), min(1, cut / 0.04));
    const half = face * profile * pow(pow(fat, -4) + pow(0.32 * chord, -4), -0.25);
    if (way !== 'side') return [half, at[1] + (way === 'up' ? out : -out), along];
    const angle = tilt + curl * out;
    const straight = abs(curl) < 1e-4;
    const x = straight ? out * cos(tilt) : (sin(angle) - sin(tilt)) / curl;
    const y = straight ? out * sin(tilt) : (cos(tilt) - cos(angle)) / curl;
    return [at[0] + x - half * sin(angle), at[1] + y + half * cos(angle), along];
  };
  return Object.assign(fin, { way, flow, at, reach: outline[ahead.length][0], long: (v) => lerp(lead.long, trail.long, v) });
}

const SUNK = 0.0006; // how deep the rim of a fin lies below the skin, as a share of the length

/**
 * Builds a fin onto a body.
 * body: { size, at(s, f), normal(s, f), find(p), follows(s, f) }, see hullOf() in anatomy.js
 * sheets: the parts of its surface: { face, mirror (1, or -1 for the right side), mark: [part, side], chart(x, y), flip }
 * detail: { rows, foot, chord } rows from the root to the tip, how many of them lie where the skin flows up, columns from front to rear
 * Returns the middle of its root on the skin
 */
export function growFin(build, body, fin, sheets, { rows, foot, chord }) {
  const { way, flow } = fin;
  const [before, beside, behind, high] = flow;
  /** the way of one column: where it leaves the body, and where it stands free. angle: from the front (0) round to the rear (PI) */
  const track = (face, angle) => {
    const v = (1 - cos(angle)) / 2; // so the columns lie close together at both edges
    const inside = (q) => body.find(fin(q, v, face)).out < 1;
    let from = 0;
    if (inside(0)) {
      let far = 0.8;
      for (let i = 0; i < 40; i++) {
        const middle = (from + far) / 2;
        if (inside(middle)) from = middle;
        else far = middle;
      }
    }
    const root = body.find(fin(from, v, face));
    // f runs on past the middle of the back and of the belly, so that the skin can be followed from one side to the other
    if (root.side < 0) root.f = way === 'down' ? 2 - root.f : -root.f;
    // where the body is thinner than the fin there is no skin to draw along
    const pull = from > 0 ? step(0, 0.15, 1 - body.find(fin(0, v, face)).out) : 0;
    const long = cos(angle) * (cos(angle) > 0 ? before : behind) * pull;
    const wide = pow(abs(sin(angle)), 0.75) * beside * pull;
    const toward = way === 'up' ? face : -face;
    const free = from + min(0.45, high / fin.long(v)) * (1 - from);
    const base = fin(from, v, face);
    const start = from > 0 ? body.at(root.s, root.f) : base;
    return {
      v,
      from,
      free,
      pull,
      root,
      base,
      start,
      long: long / body.tube,
      wide: toward * min(0.36, wide / body.round(root.s, root.f)),
    };
  };
  const columns = [1, -1].map((face) => Array.from({ length: chord + 1 }, (_, j) => track(face, (PI * j) / chord)));
  const seen = [];
  const reach = before * 0.6 + high;
  const share = reach / (reach + fin.long(0.5)); // of the skin picture for the place where it flows
  for (const { face, mirror, mark, chart, flip } of sheets) {
    const first = build.patch(
      rows,
      chord,
      (i, j) => {
        const t = i / foot;
        const { v, from, free, pull, root, base, start, long, wide } = columns[face > 0 ? 0 : 1][j];
        const y = 0.8 * v + (0.2 * j) / chord;
        const mine = { from: { s: root.s, f: abs(root.f > 1 ? 2 - root.f : root.f), blend: 0 } };
        let p;
        let u;
        let x;
        if (t < 1) {
          // first along the skin toward the fin, then more and more up the fin
          const k = (1 - t) ** 2;
          const up = t ** 2.4;
          const s = min(0.98, root.s - long * k);
          const f = root.f + wide * k;
          const skin = from > 0 ? body.at(s, f) : start;
          const q = lerp(from, free, up);
          p = fin(q, v, face).map((x, c) => skin[c] + x - base[c] + (base[c] - start[c]) * up);
          u = (q - from) / (1 - from);
          x = share * t;
          if (from > 0) {
            const n = body.normal(s, f);
            const sunk = SUNK * body.size * (1 - t) ** 3;
            for (const c of [0, 1, 2]) p[c] -= n[c] * sunk;
            mine.from = { s, f: abs(f > 1 ? 2 - f : f), blend: pull * (1 - step(0.3, 1, t)) };
            mine.normal = [n[0] * mirror, n[1], n[2]];
            mine.lean = pull * (1 - step(0, 0.8, t));
          }
        } else {
          const r = (i - foot) / (rows - foot);
          const q = min(0.9995, lerp(free, 1, 1 - pow(1 - r, 1.5))); // closer together at the round tip
          p = fin(q, v, face);
          u = (q - from) / (1 - from);
          x = lerp(share, 1, (q - free) / (1 - free));
        }
        p[0] *= mirror;
        // a throat that fills with water takes the root of the fin along
        const swollen = from > 0 ? body.swell(root.s, abs(root.f)) * min(1, abs(start[0] / (p[0] || 1))) : 0;
        const at = build.vertex(p, [...mark, u, v], ...chart(x, y), [0, swollen], mine.from);
        if (mine.lean > 0) build.leans.push([at, mine.normal, mine.lean]);
        if (i === 0 && from === 0) build.middles.push([at, way === 'side' ? 0 : 1]);
      },
      flip,
    );
    seen.push({ first, mirror, mark });
  }
  // the two faces of one fin meet without a crease in front, and behind as well where the skin flows
  for (const a of seen)
    for (const b of seen) {
      if (a.first >= b.first || a.mirror * b.mirror < 0 || a.mark[1] !== b.mark[1]) continue;
      for (let i = 0; i <= rows; i++) {
        const row = i * (chord + 1);
        build.seams.push([a.first + row, b.first + row, 1]);
        if (i < foot) build.seams.push([a.first + row + chord, b.first + row + chord, 1 - step(0.4, 1, i / foot)]);
      }
    }
  const [over, under] = [1, -1].map((face) => track(face, 1.27).start);
  return over.map((x, i) => (x + under[i]) / 2);
}
