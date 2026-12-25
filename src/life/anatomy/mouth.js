// The inside of a mouth: a vault above and a floor below that meet in the throat, and what grows there, baleen or teeth.
import { abs, bump, clamp, cos, curve, lerp, max, min, PI, pow, sign, sin, smoothstep as step, TAU, v3 } from '../../core/math.js';
import { OFF_CHART, PART } from './parts.js';

/** @typedef {import('./mesh.js').Builder} Builder */
/** @typedef {import('./drawing.js').Mouth} Mouth */
/** @typedef {(s: number, t: number) => number[]} Wall  a place in the mouth. t: from the right (-1) to the left lip (1) */

/** beyond this share of its width the floor of a mouth is lip, when the lower jaw is the broader one */
export const RIM = 0.86;
const LIP_COLUMNS = 0.72; // the columns beyond this share go to that lip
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
  const place = (i) => lerp(mouth.from, back, pow(i / rows, 1.2));
  const depth = (s) => (s - mouth.from) / (back - mouth.from);
  const rimmed = (t) =>
    sign(t) * (abs(t) < LIP_COLUMNS ? (abs(t) / LIP_COLUMNS) * RIM : lerp(RIM, 1, (abs(t) - LIP_COLUMNS) / (1 - LIP_COLUMNS)));

  build.patch(rows, across, (i, j) => {
    const s = place(i);
    const t = (j / across) * 2 - 1;
    build.vertex(vault(s, t), [PART.palate, t, depth(s), s]);
  });
  const addFloor = (i, j) => {
    const s = place(i);
    const even = (j / across) * 2 - 1;
    const t = mouth.upper ? rimmed(even) : even;
    build.vertex(floor(s, t), [PART.floor, t, depth(s), s], OFF_CHART, { jaw: jaws.follow(s) });
  };
  build.patch(rows, across, addFloor, true);
  if (mouth.baleen) addBaleen(build, mouth, vault, fine.baleen);
  if (mouth.teeth) addTeeth(build, mouth, vault, floor, fine.teeth);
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
      const tongue = mouth.tongue === false ? 0 : 0.42 * bump(t, 0, 0.42) * step(mouth.from + 0.02, mouth.corner * 0.6, s);
      const wide = edge[0] * narrow(s);
      const bowl = (k) => edge[1] - deep * pinch(s) * (1 - pow(abs(k), 2.4)) * (1 - tongue);
      if (!mouth.upper) return [wide * t, bowl(t), edge[2]];
      // the lower jaw is broader than the upper one: a thick lip closes the gap between them
      const upper = skin(s, jaws.lip(s));
      const over = clamp((abs(t) - RIM) / (1 - RIM));
      if (over === 0) return [(upper[0] * 0.985 * t) / RIM, bowl(t / RIM), edge[2]];
      return [sign(t) * lerp(upper[0] * 0.985, wide, over), lerp(upper[1] + 0.012 * form.length * sin(PI * over), edge[1], over), edge[2]];
    },
  };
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
 * @param {Builder} build
 * @param {Mouth} mouth
 * @param {Wall} vault
 * @param {Wall} floor
 */
function addTeeth(build, { from, corner, rod, teeth }, vault, floor, cut) {
  const { height, width } = teeth;
  for (const { count, wall, way, at, first, jaw } of [
    { count: teeth.upper, wall: vault, way: -1, at: 0.9, first: 0.85, jaw: 0 },
    { count: teeth.lower, wall: floor, way: 1, at: rod ? 0.62 : 0.9, first: 0.35, jaw: 1 },
  ])
    for (const side of [1, -1])
      for (let i = 0; i < count; i += cut.every) {
        const along = (i + first) / count;
        const s = from + (corner - from) * (0.05 + 0.8 * along);
        const root = wall(s, at * side);
        const hidden = [root[0] / 2, wall(s, 1)[1]]; // farther in, between the lips
        const size = 0.62 + 0.38 * sin(PI * min(1, 0.25 + along * 0.85));
        const tip = [root[0] * 1.04, root[1] + way * height * size, root[2]];
        root[1] -= way * height * 0.25;
        addTooth(build, { root, tip, hidden, width: width * size, side, jaw }, cut);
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
