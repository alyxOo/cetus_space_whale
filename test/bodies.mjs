// The real animals of the game without a graphics card: shape, fins and movement as in life/animal.js, only the skin is missing.
// Here to find out how close two of them really are, fins, flukes and wings included.
import { registerHooks } from 'node:module';
import { Vector3 } from 'three';
import { smoothstep } from '../src/core/math.js';
import { SPECIES } from '../src/data/species.js';

// two modules need a picture. These take their place, everything else is the code of the game
const STANDINS = {
  '/src/render/stage.js': `import { PerspectiveCamera, Scene, Vector3 } from 'three';
    import { time } from '../core/clock.js';
    export const scene = new Scene(), camera = new PerspectiveCamera(60, 16 / 9, 1, 5000000), canvas = {};
    export const renderer = { getRenderTarget: () => null, setRenderTarget() {}, clear() {}, render() {} }; // a wormhole takes pictures of its other side
    export const device = { phone: false, chip: '', tier: 'mid', anisotropy: 1 };
    export const byTier = (low, mid, high) => ({ low, mid, high })[device.tier];
    export const shared = Object.fromEntries(['uLife', 'uBeat', 'uStill', 'uHaze', 'uUnder', 'uVol', 'uSky'].map((name) => [name, { value: 0 }]));
    for (const name of ['uSunP', 'uSunlight', 'uTint', 'uBask']) shared[name] = { value: new Vector3(1, 1, 1) };
    Object.assign(shared, { uT: time, uOnce: { value: 1 }, uSize: { value: 1 } });`,
  '/src/life/skins.js': `export const skinWidths = () => ({ relief: 1, colour: 1 });
    export const paintSkin = () => ({ texture: null, dispose() {} }), reliefOf = () => null;
    export async function prepareSkins() {}`,
};
registerHooks({
  load(url, context, next) {
    const end = Object.keys(STANDINS).find((k) => url.endsWith(k));
    return end ? { format: 'module', source: STANDINS[end], shortCircuit: true } : next(url, context);
  },
});
const { finish } = await import('../src/core/slices.js');
const { growAnimal } = await import('../src/life/anatomy.js');
const { bendPoint } = await import('../src/life/motion.js');
const { OFF_CHART, PART } = await import('../src/life/anatomy/parts.js');
export const { createAnimal } = await import('../src/life/animal.js');
export const { advanceClock } = await import('../src/core/clock.js');

/* ---------------------------------------------------------------- its mouth */
/**
 * Where the points of its mesh are while the jaws, the throat and the tongue are as they are now and the rest of the body is still. The first half of swim()
 * in BEND, life/motion/bend.js, once more without a graphics card. Returns a function from the number of a point to its place
 */
export function pointsOf({ mesh, uniforms }) {
  const { position, aI, aJ, uv } = mesh.geometry.attributes;
  const [open, jointY, jointZ, lift] = uniforms.uJaw.value;
  const [full, hangs] = uniforms.uPouch.value;
  const [pulls, sinks, lifts] = uniforms.uTongueWay.value;
  const [nose] = uniforms.uForm.value;
  return (i) => {
    const [part, u, jaw, throat] = [aI.getX(i), aI.getZ(i), aJ.getX(i), aJ.getY(i)];
    let [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const turn = (angle) => {
      const [dy, dz] = [y - jointY, z - jointZ];
      y = jointY + Math.cos(angle) * dy - Math.sin(angle) * dz;
      z = jointZ + Math.sin(angle) * dy + Math.cos(angle) * dz;
    };
    if (part === PART.baleen || part === PART.tooth) {
      const hidden = uniforms.uUnit.value * (1 - smoothstep(0.01, part === PART.baleen ? 0.22 : 0.1, open));
      x -= (uv.getX(i) - OFF_CHART[0]) * hidden;
      y -= (uv.getY(i) - OFF_CHART[1]) * hidden;
    }
    if (part === PART.tongue) {
      const shown = smoothstep(0.04, 0.4, open);
      z -= (pulls * shown + sinks * full) * (1 - u);
      y += lifts * shown * (1 - u) ** 2 - sinks * full * (0.42 + 0.6 * (1 - u));
    }
    if (jaw > 0) turn(open * jaw);
    if (throat > 0) {
      const k = (full + open * (0.3 + 0.48 * jaw * (1 - jaw))) * throat;
      y -= k * hangs;
      x *= 1 + 0.75 * k;
    }
    if (lift > 0 && jaw <= 0 && (part === PART.body || part >= PART.palate)) turn(-lift * open * smoothstep(jointZ, nose, z));
    return [x, y, z];
  };
}

/* ---------------------------------------------------------------- the outline: every part of a body as a few convex pieces */
const outlines = new Map();
/** pieces of an animal in its own space: { part, core, points: [x, y, z, u, side], ... }. core: belongs to the body, not to a fin */
function outlineOf(animal) {
  const young = animal.youth;
  const key = [animal.species, animal.bull, young].join();
  if (outlines.has(key)) return outlines.get(key);
  const { form, scale } = finish(growAnimal(animal.species, SPECIES[animal.species].length, 'low', { bull: animal.bull, young }));
  const pieces = [];
  const piece = (part, core, points) =>
    pieces.push({ part, core, points: points.map(([x, y, z, u = 0, side = 1]) => [x * scale, y * scale, z * scale, u, side]) });
  /** a fin as a row of flat pieces from the root to the tip */
  const sheet = (part, fn, side = 1, steps = [0, 0.2, 0.4, 0.6, 0.8, 1]) => {
    const edge = steps.map((u) =>
      [0, 1].map((v) => {
        const p = fn(u, v, 0);
        return [p[0] * side, p[1], p[2], u, side];
      }),
    );
    for (let i = 1; i < edge.length; i++) piece(part, false, [...edge[i - 1], ...edge[i]]);
  };
  if (form.disc) {
    const { disc } = form;
    const at = (t, v, face) => {
      const u = Math.abs(t);
      const lead = disc.lead(u);
      const trail = disc.trail(u);
      return [
        disc.reach * t,
        face * (face > 0 ? disc.over(u) : disc.under(u)) * (v === 0.35 ? 1 : 0.1),
        lead + (trail - lead) * v,
        0,
        Math.sign(t) || 1,
      ];
    };
    const spans = [0, 0.17, 0.4, 0.62, 0.82, 1];
    for (const side of [1, -1])
      for (let i = 1; i < spans.length; i++)
        piece(
          'body',
          i < 3,
          [spans[i - 1], spans[i]].flatMap((u) => [at(u * side, 0, 1), at(u * side, 0.35, 1), at(u * side, 0.35, -1), at(u * side, 1, 1)]),
        );
    for (const [a, b] of [
      [0, 0.5],
      [0.5, 1],
    ])
      piece(
        'tail',
        false,
        [a, b].map((u) => [0, 0.05, -1.85 - form.tailLength * u, u]),
      );
  } else {
    const rings = [0.005, 0.06, 0.16, 0.3, 0.44, 0.58, 0.72, 0.86, 1].map((s) => {
      const [w, m, t, l] = [form.wide(s), form.middle(s), form.top(s), form.low(s)];
      const z = form.nose - form.tube * s;
      return [
        [w, m],
        [w * 0.72, m + (t - m) * 0.72],
        [0, t],
        [-w * 0.72, m + (t - m) * 0.72],
        [-w, m],
        [-w * 0.72, m + (l - m) * 0.72],
        [0, l],
        [w * 0.72, m + (l - m) * 0.72],
      ].map(([x, y]) => [x, y, z]);
    });
    for (let i = 1; i < rings.length; i++) piece('body', true, [...rings[i - 1], ...rings[i]]);
    for (const side of [1, -1]) {
      sheet('fin', form.sideFin, side);
      if (form.tail) sheet('tail', form.tail, side, [0, 0.33, 0.66, 1]);
      if (form.hammer)
        piece(
          'body',
          true,
          [0, 1].flatMap((u) => [
            [side * form.hammer.reach * u, 0, form.hammer.lead(u)],
            [side * form.hammer.reach * u, 0, form.hammer.trail(u)],
          ]),
        );
    }
    if (form.tailUp) for (const fn of [form.tailUp, form.tailDown]) sheet('tail', fn, 1, [0, 0.33, 0.66, 1]);
    if (form.backFin) sheet('back', form.backFin, 1, [0, 0.33, 0.66, 1]);
    if (form.tusk) piece('body', false, [[...form.tusk.at], [form.tusk.at[0], form.tusk.at[1], form.tusk.at[2] + form.tusk.length]]);
  }
  outlines.set(key, pieces);
  return pieces;
}

const bent = new Vector3();
const shapes = new WeakMap();
/** the pieces of an animal where they are now, as it was placed last, with a ball around each and one around all */
export function shapeOf(animal, stamp) {
  let shape = shapes.get(animal);
  if (shape?.stamp === stamp) return shape;
  if (!shape) {
    const pieces = outlineOf(animal).map(({ part, core, points }) => ({
      part,
      core,
      points,
      at: new Float64Array(points.length * 3),
      x: 0,
      y: 0,
      z: 0,
      r: 0,
    }));
    shape = { pieces, stamp: null, r: 0 };
    shapes.set(animal, shape);
  }
  shape.stamp = stamp;
  const e = animal.mesh.matrixWorld.elements;
  shape.r = 0;
  for (const piece of shape.pieces) {
    const { points, at, part } = piece;
    let [cx, cy, cz] = [0, 0, 0];
    for (let i = 0; i < points.length; i++) {
      const [x, y, z, u] = points[i];
      bent.set(x, y, z);
      bendPoint(animal.uniforms, bent, bent, part === 'back' ? 'body' : part, u);
      const wx = e[0] * bent.x + e[4] * bent.y + e[8] * bent.z + e[12];
      const wy = e[1] * bent.x + e[5] * bent.y + e[9] * bent.z + e[13];
      const wz = e[2] * bent.x + e[6] * bent.y + e[10] * bent.z + e[14];
      at[i * 3] = wx;
      at[i * 3 + 1] = wy;
      at[i * 3 + 2] = wz;
      cx += wx / points.length;
      cy += wy / points.length;
      cz += wz / points.length;
    }
    let r = 0;
    for (let i = 0; i < at.length; i += 3) r = Math.max(r, Math.hypot(at[i] - cx, at[i + 1] - cy, at[i + 2] - cz));
    Object.assign(piece, { x: cx, y: cy, z: cz, r });
    const p = animal.position;
    shape.r = Math.max(shape.r, Math.hypot(cx - p.x, cy - p.y, cz - p.z) + r);
  }
  return shape;
}

/* ---------------------------------------------------------------- free space between two convex pieces */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** the point of P - Q that lies farthest against v */
function support(P, Q, v) {
  let low = Infinity;
  let high = -Infinity;
  let a = 0;
  let b = 0;
  for (let i = 0; i < P.length; i += 3) {
    const d = P[i] * v[0] + P[i + 1] * v[1] + P[i + 2] * v[2];
    if (d < low) [low, a] = [d, i];
  }
  for (let i = 0; i < Q.length; i += 3) {
    const d = Q[i] * v[0] + Q[i + 1] * v[1] + Q[i + 2] * v[2];
    if (d > high) [high, b] = [d, i];
  }
  return [P[a] - Q[b], P[a + 1] - Q[b + 1], P[a + 2] - Q[b + 2]];
}
const mix = (points, shares) => [0, 1, 2].map((k) => points.reduce((sum, p, i) => sum + p[k] * shares[i], 0));
/** the closest place to the origin on a segment or triangle, with the corners it rests on */
function onSegment(a, b) {
  const ab = minus(b, a);
  const t = -dot(a, ab) / (dot(ab, ab) || 1e-30);
  if (t <= 0) return { v: a, on: [a] };
  if (t >= 1) return { v: b, on: [b] };
  return { v: mix([a, b], [1 - t, t]), on: [a, b] };
}
function onTriangle(a, b, c) {
  const ab = minus(b, a);
  const ac = minus(c, a);
  const d1 = -dot(ab, a);
  const d2 = -dot(ac, a);
  const d3 = -dot(ab, b);
  const d4 = -dot(ac, b);
  const d5 = -dot(ab, c);
  const d6 = -dot(ac, c);
  const va = d3 * d6 - d5 * d4;
  const vb = d5 * d2 - d1 * d6;
  const vc = d1 * d4 - d3 * d2;
  const sum = va + vb + vc;
  if (va > 0 && vb > 0 && vc > 0 && sum > 1e-24) return { v: mix([a, b, c], [va / sum, vb / sum, vc / sum]), on: [a, b, c] };
  return [onSegment(a, b), onSegment(a, c), onSegment(b, c)].reduce((m, s) => (dot(s.v, s.v) < dot(m.v, m.v) ? s : m));
}
function onTetrahedron(a, b, c, d) {
  let best = null;
  let inside = true;
  for (const [p, q, r, s] of [
    [a, b, c, d],
    [a, b, d, c],
    [a, c, d, b],
    [b, c, d, a],
  ]) {
    const u = minus(q, p);
    const w = minus(r, p);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const other = dot(n, minus(s, p));
    const origin = -dot(n, p);
    if (Math.abs(other) > 1e-18 && other * origin > 0) continue;
    inside = false;
    const t = onTriangle(p, q, r);
    if (!best || dot(t.v, t.v) < dot(best.v, best.v)) best = t;
  }
  return inside ? null : best;
}
// directions all around, to find the shortest way out when two pieces overlap
const AROUND = Array.from({ length: 120 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 120;
  const a = i * 2.39996;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});
/** how far P has to move along n to leave Q */
function depthAlong(P, Q, n) {
  let high = -Infinity;
  let low = Infinity;
  for (let i = 0; i < P.length; i += 3) low = Math.min(low, P[i] * n[0] + P[i + 1] * n[1] + P[i + 2] * n[2]);
  for (let i = 0; i < Q.length; i += 3) high = Math.max(high, Q[i] * n[0] + Q[i + 1] * n[1] + Q[i + 2] * n[2]);
  return high - low;
}
/** free space between two convex sets of points, below zero: how deep they overlap */
export function spaceBetween(P, Q) {
  let v = [P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]];
  let on = [v];
  for (let i = 0; i < 30; i++) {
    const square = dot(v, v);
    if (square < 1e-14) break;
    const w = support(P, Q, v);
    if (square - dot(v, w) <= 1e-7 * square) return Math.sqrt(square);
    on.push(w);
    const next = on.length === 2 ? onSegment(...on) : on.length === 3 ? onTriangle(...on) : onTetrahedron(...on);
    if (!next) {
      v = [0, 0, 0];
      break;
    }
    if (dot(next.v, next.v) >= square * (1 - 1e-9)) return Math.sqrt(dot(next.v, next.v));
    ({ v, on } = next);
  }
  if (dot(v, v) > 1e-12) return Math.sqrt(dot(v, v));
  let n = AROUND[0];
  let least = Infinity;
  for (const a of AROUND) {
    const d = depthAlong(P, Q, a);
    if (d < least) [least, n] = [d, a];
  }
  for (let step = 0.16; step > 0.004; step *= 0.5)
    for (let k = 0; k < 6; k++) {
      const m = [...n];
      m[k >> 1] += k % 2 ? step : -step;
      const l = Math.hypot(...m);
      for (let j = 0; j < 3; j++) m[j] /= l;
      const d = depthAlong(P, Q, m);
      if (d < least) [least, n] = [d, m];
    }
  return -Math.max(0, least);
}

/**
 * How close two placed animals are. Returns { skin, all, where }: free space between the two bodies alone, and with fins, tails, tusks and
 * wings, both below zero where they overlap. Nothing beyond `limit` is looked at. ignore(partA, partB) leaves pairs of parts out
 */
export function between(a, b, stamp, limit = Infinity) {
  const out = { skin: limit, all: limit, where: '' };
  const A = shapeOf(a, stamp);
  const B = shapeOf(b, stamp);
  if (a.position.distanceTo(b.position) > A.r + B.r + limit) return out;
  for (const p of A.pieces)
    for (const q of B.pieces) {
      const core = p.core && q.core;
      const far = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) - p.r - q.r;
      if (far >= (core ? out.skin : out.all)) continue;
      const d = spaceBetween(p.at, q.at);
      if (d < out.all) {
        out.all = d;
        out.where = p.part + ' ' + q.part;
      }
      if (core && d < out.skin) out.skin = d;
    }
  return out;
}
