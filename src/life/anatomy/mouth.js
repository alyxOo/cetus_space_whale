// The inside of a mouth: a vault above and a floor below that meet in the throat, and what is in there: a tongue, baleen or teeth.
import {
  abs,
  clamp,
  cos,
  curve,
  exp,
  lerp,
  max,
  min,
  PI,
  pow,
  round,
  sign,
  sin,
  smoothstep as step,
  sqrt,
  TAU,
  v3,
} from '../../core/math.js';
import { OFF_CHART, PART } from './parts.js';

/** @typedef {import('./mesh.js').Builder} Builder */
/** @typedef {import('./drawing.js').Mouth} Mouth */
/** @typedef {(s: number, t: number) => number[]} Wall  a place in the mouth. t: from the right (-1) to the left lip (1) */

/** beyond this share of its width the floor of a mouth is lip, when the lower jaw is the broader one */
export const RIM = 0.86;
const LIP_COLUMNS = 0.72; // the columns beyond this share go to that lip
const FLAT = 0.93; // between its points the skin is flatter than it is drawn, so there is a little less room under it
/**
 * There is no room for baleen and teeth in a closed mouth. In place of the picture their points say how far they are from the place where they wait until
 * it opens, across and up. The vertex shader takes them there
 */
const awayFrom = ([x, y], p) => [OFF_CHART[0] + p[0] - x, OFF_CHART[1] + p[1] - y];

/**
 * @param {Builder} build
 * @param {import('./drawing.js').TubeDrawing} form
 * @param {import('./surface.js').Skin} skin
 * @param {import('./surface.js').Jaws} jaws
 * @param {import('./detail.js').Detail} fine
 */
export function buildMouth(build, form, skin, jaws, fine) {
  const { mouth } = form;
  const { rows, across } = fine.mouth;
  const back = mouth.corner + (mouth.depth ?? 0.03);
  const { vault, floor } = createWalls(form, skin, jaws, back);
  // closer together in front, and one row at the corner of the mouth, or a gap would remain there between its walls and the skin
  const inFront = clamp(round(rows * pow((mouth.corner - mouth.from) / (back - mouth.from), 1 / 1.2)), 1, rows - 1);
  const place = (i) =>
    i <= inFront ? lerp(mouth.from, mouth.corner, pow(i / inFront, 1.2)) : lerp(mouth.corner, back, (i - inFront) / (rows - inFront));
  const depth = (s) => (s - mouth.from) / (back - mouth.from);
  const rimmed = (t) =>
    sign(t) * (abs(t) < LIP_COLUMNS ? (abs(t) / LIP_COLUMNS) * RIM : lerp(RIM, 1, (abs(t) - LIP_COLUMNS) / (1 - LIP_COLUMNS)));

  // the outside of all these sheets is the side that one sees in the open mouth
  const addVault = (i, j) => {
    const s = place(i);
    const t = (j / across) * 2 - 1;
    build.vertex(vault(s, t), [PART.palate, t, depth(s), s]);
  };
  build.patch(rows, across, addVault, true);
  // the floor goes along with the jaw, and when the throat fills it sinks with the skin outside of it, but not at its end, where it meets the vault
  const sinks = (s) => 1 - step(mouth.corner * 0.6, mouth.corner, s);
  const along = (s, t) => {
    const aside = min(1, abs(t));
    return { jaw: jaws.carry(s, 1 - aside), pouch: sinks(s) * jaws.swell(s, lerp(1, jaws.lip(s), aside)) };
  };
  const addFloor = (i, j) => {
    const s = place(i);
    const even = (j / across) * 2 - 1;
    const t = mouth.upper ? rimmed(even) : even;
    // behind the corner of the mouth its edges are those of the vault
    const cheek = step(0.75, 1, abs(t)) * step(mouth.corner, mouth.corner * 1.06, s);
    const [low, high] = [floor(s, t), vault(s, sign(t))];
    build.vertex(
      low.map((v, k) => lerp(v, high[k], cheek)),
      [PART.floor, t, depth(s), s],
      OFF_CHART,
      along(s, t),
    );
  };
  build.patch(rows, across, addFloor);
  if (mouth.tongue) addTongue(build, mouth, floor, along, fine.tongue);
  if (mouth.baleen) addBaleen(build, mouth, vault, fine.baleen);
  if (mouth.teeth) {
    // the skin of each jaw, from the lip (0) to the middle of the back or of the belly (1)
    const above = (s, k) => skin(s, jaws.lip(s) * (1 - k));
    const jawsWithTeeth = [
      { count: mouth.teeth.upper, wall: vault, hull: above, way: -1, at: 0.9, first: 0.85, jaw: 0 },
      { count: mouth.teeth.lower, wall: floor, hull: jaws.below, way: 1, at: mouth.rod ? 0.62 : 0.9, first: 0.35, jaw: 1 },
    ];
    for (const row of jawsWithTeeth)
      for (let i = 0; i <= (mouth.teeth.behind ?? 0); i++) {
        // those behind are younger, and each stands between two others
        const younger = { ...row, at: row.at * (1 - 0.2 * i), first: row.first + 0.5 * (i % 2), share: 1 - 0.25 * i };
        addTeeth(build, form, younger, fine.teeth);
      }
  }
}

/**
 * The vault and the floor as functions. back: the s where they meet
 * @param {import('./drawing.js').TubeDrawing} form
 * @param {import('./surface.js').Skin} skin
 * @param {import('./surface.js').Jaws} jaws
 * @param {number} back
 * @returns {{ vault: Wall, floor: Wall }}
 */
function createWalls(form, skin, jaws, back) {
  const { mouth } = form;
  const pinch = (s) => 1 - step(mouth.corner * 0.7, back, s);
  const narrow = (s) => (s > mouth.corner ? 0.9 : 1);
  return {
    vault(s, t) {
      const edge = skin(s, jaws.lip(s));
      const room = (skin(s, 0)[1] - edge[1]) * mouth.vault * pinch(s) * step(0, 0.02, s - mouth.from + 0.004);
      return [edge[0] * t * narrow(s), edge[1] + room * (1 - pow(abs(t), 2.4)), edge[2]];
    },
    floor(s, t) {
      const edge = jaws.below(s, 0);
      const deep = mouth.rod ? mouth.rod.deep(jaws.share(s)) * 0.6 : (edge[1] - jaws.below(s, 1)[1]) * mouth.bowl;
      const wide = edge[0] * narrow(s);
      const bowl = (k) => edge[1] - deep * pinch(s) * (1 - pow(abs(k), 2.4));
      if (!mouth.upper) return [wide * t, bowl(t), edge[2]];
      // the lower jaw is broader than the upper one: a thick lip closes the gap between them
      const upper = skin(s, jaws.lip(s));
      const over = clamp((abs(t) - RIM) / (1 - RIM));
      if (over === 0) return [(upper[0] * 0.985 * t) / RIM, bowl(t / RIM), edge[2]];
      return [sign(t) * lerp(upper[0] * 0.985, wide, over), lerp(upper[1] + 0.012 * form.length * sin(PI * over), edge[1], over), edge[2]];
    },
  };
}

const ROUND = 0.3; // the share of a tongue that is its round tip
/**
 * The tongue: a flat cushion on the floor of the mouth with a round tip, whose edges sink into the floor. How it moves stands in BEND, see motion/bend.js
 * @param {Builder} build
 * @param {Mouth} mouth
 * @param {Wall} floor
 * @param {(s: number, t: number) => { jaw: number, pouch: number }} along  how a place on the floor moves with the jaw
 */
function addTongue(build, { from, corner, tongue }, floor, along, cut) {
  const [tip, root] = [tongue.from, tongue.to].map((share) => lerp(from, corner, share));
  const point = (i, j) => {
    const u = pow(i / cut.rows, 1.3); // finer at the tip
    const across = (j / cut.across) * 2 - 1;
    const s = lerp(tip, root, u);
    const t = tongue.wide * across * sqrt(1 - pow(1 - min(1, u / ROUND), 2));
    const [x, ground, z] = floor(s, t);
    const [, deepest] = floor(s, 0);
    const room = floor(s, 1)[1] - deepest;
    const furrow = (tongue.furrow ?? 0) * exp(-pow(across / 0.16, 2)) * sin(PI * u);
    const top = deepest + room * (tongue.high * min(1, 0.45 + u / ROUND) - furrow);
    const y = ground - 0.05 * room + max(0, top - ground + 0.05 * room) * pow(1 - pow(abs(across), 3), 0.55);
    build.vertex([x, y, z], [PART.tongue, across, u, s], OFF_CHART, along(s, t));
  };
  build.patch(cut.rows, cut.across, point);
}

const PLATES = curve([0, 0.15, 0.4, 0.7, 0.9, 1], [0.22, 0.55, 0.85, 1, 0.8, 0.35]); // how long they are from the front to the corner of the mouth
/**
 * Baleen: hundreds of horn plates hang from the upper jaw, frayed on the inside. Water leaves between them, krill does not
 * @param {Builder} build
 * @param {Mouth} mouth
 * @param {Wall} vault
 */
function addBaleen(build, { from, corner, baleen }, vault, cut) {
  const count = max(14, (baleen.count * cut.share) | 0);
  for (const side of [1, -1])
    for (let i = 0; i < count; i++) {
      const along = (i + 0.5) / count;
      const s = lerp(from + 0.008, corner * 0.93, along);
      const rim = vault(s, 0.94);
      const gum = vault(s, 0.94 - baleen.inward / max(0.2, rim[0]));
      const length = baleen.length * PLATES(along);
      const first = build.count();
      for (let k = 0; k <= cut.rows; k++) {
        const v = k / cut.rows;
        const width = 1 - v * 0.9;
        const outer = [rim[0] + 0.05 * length * v, rim[1] - length * v, rim[2] - 0.1 * length * v * v];
        const inner = [
          lerp(outer[0], gum[0], width),
          lerp(rim[1], gum[1], 1 - v) - length * v * 0.96,
          outer[2] - 0.12 * baleen.inward * width,
        ];
        build.vertex([outer[0] * side, outer[1], outer[2]], [PART.baleen, side, along, v], awayFrom([outer[0], rim[1]], outer));
        build.vertex([inner[0] * side, inner[1], inner[2]], [PART.baleen, side * 0.5, along, v], awayFrom([inner[0], gum[1]], inner));
        if (k) {
          const o = first + (k - 1) * 2;
          build.triangle(o, o + 1, o + 2);
          build.triangle(o + 1, o + 3, o + 2);
        }
      }
    }
}

/**
 * How far to the side a jaw reaches at the height y, beside the open mouth as far as its lips
 * @param {{ hull: (s: number, k: number) => number[], way: number }} row
 */
function widthAt({ hull, way }, s, y) {
  let [near, far] = [0, 1];
  for (let i = 0; i < 12; i++) {
    const k = (near + far) / 2;
    if ((hull(s, k)[1] - y) * way > 0) near = k;
    else far = k;
  }
  return min(hull(s, 0)[0], hull(s, near)[0]);
}

/**
 * The teeth of one jaw
 * @param {Builder} build
 * @param {import('./drawing.js').TubeDrawing} form
 * @param {object} row
 * @param {number} row.count  on each side
 * @param {Wall} row.wall  the gum they stand on
 * @param {(s: number, k: number) => number[]} row.hull  the skin outside of it
 * @param {number} row.way  1 up, -1 down
 * @param {number} row.at  how far from the middle to the lip they stand, if there is room for them
 * @param {number} row.first  where the first one stands, so that upper and lower ones fit between each other
 * @param {number} row.jaw  1 if they move with the lower jaw
 * @param {number} row.share  how large they are, as a share of the drawn ones
 */
function addTeeth(build, { mouth: { from, corner, teeth }, tube }, row, cut) {
  const { count, wall, hull, way, at, first, jaw, share } = row;
  const { height } = teeth;
  for (let i = 0; i < count; i++) {
    const along = (i + first) / count;
    const s = from + (corner - from) * (0.05 + 0.8 * along);
    const size = share * (0.62 + 0.38 * sin(PI * min(1, 0.25 + along * 0.85)));
    let width = teeth.width * size;
    const lip = hull(s, 0);
    const sunk = way * min(height * 0.25, abs(lip[1] - hull(s, 1)[1]) * 0.2);
    const end = wall(s, at)[1] + way * height * size;
    // toward the tip the jaw gets so narrow that a root would come out through the lip. There the teeth stand farther in, in an arch
    let x = at * lip[0];
    for (let k = 0; k < 5; k++) x = min(x, widthAt(row, max(from, s - width / tube), wall(s, x / lip[0])[1] - sunk) * FLAT - width);
    // and those of both sides do not touch in the middle
    const outside = x + width;
    width = min(width, outside * 0.42);
    x = outside - width;
    const [, gum, z] = wall(s, x / lip[0]);
    for (const side of [1, -1]) {
      const root = [x * side, gum - sunk, z];
      const tip = [root[0] * 1.04, end, z];
      const hidden = [root[0] / 2, lip[1]]; // farther in, between the lips
      addTooth(build, { root, tip, hidden, width, side, jaw }, cut);
    }
  }
}

function addTooth(build, { root, tip, hidden, width, side, jaw }, { rows, sides }) {
  const axis = v3(tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]);
  const a = v3(0, 0, 1).cross(axis).normalize();
  if (a.lengthSq() < 0.5) a.set(1, 0, 0);
  const b = v3().crossVectors(axis, a).normalize();
  build.patch(rows, sides, (i, j) => {
    const v = i / rows;
    const angle = (j / sides) * TAU;
    const r = width * pow(1 - v, 0.62);
    const bend = 0.18 * v * v; // teeth lean back
    const p = [0, 1, 2].map(
      (k) => root[k] + axis.getComponent(k) * v + (a.getComponent(k) * cos(angle) + b.getComponent(k) * sin(angle)) * r,
    );
    p[2] -= bend * axis.length();
    build.vertex(p, [PART.tooth, side, v, angle], awayFrom(hidden, p), { jaw });
  });
}
