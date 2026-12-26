// The shape of an animal: builds a mesh out of the drawing of its species, with everything that the mover has to know.
// The drawings stand in life/species/, what they consist of in anatomy/drawing.js. Every part of a body has a file of its own in anatomy/.
import { max, v3 } from '../core/math.js';
import { DETAIL } from './anatomy/detail.js';
import { finishDrawing } from './anatomy/drawing.js';
import { buildEyes } from './anatomy/eyes.js';
import { growFins } from './anatomy/grow-fins.js';
import { buildHammer } from './anatomy/hammer.js';
import { createBuilder } from './anatomy/mesh.js';
import { buildMouth } from './anatomy/mouth.js';
import { buildRay } from './anatomy/ray.js';
import { createHull, createJaws, createSkin } from './anatomy/surface.js';
import { buildTube } from './anatomy/tube.js';
import { buildTusk } from './anatomy/tusk.js';
import { BODIES } from './species/index.js';

/** @typedef {import('./anatomy/drawing.js').TubeDrawing} TubeDrawing */
/** @typedef {ReturnType<typeof growAnimal> extends Generator<any, infer Made> ? Made : never} Shape */

/**
 * Builds one animal in slices, one part of the body after the other. All places are in its own space and all lengths in units of the game
 * @param {string} species
 * @param {number} length  how long it is
 * @param {keyof typeof DETAIL} detail
 * @param {import('./anatomy/drawing.js').Variant} variant
 */
export function* growAnimal(species, length, detail, variant) {
  const form = finishDrawing(BODIES[species].draw(variant), variant.young);
  const fine = DETAIL[detail];
  const build = createBuilder();
  yield;
  const made = yield* 'disc' in form ? buildRay(build, form, fine) : buildBody(build, form, fine);
  yield;
  const { mouth } = form;
  const scale = length / form.length;
  const grow = (p) => v3(p[0] * scale, p[1] * scale, p[2] * scale);
  return {
    geometry: yield* build.finish(scale),
    /** the drawing it was built from, and the length of one of its units */
    form,
    scale,
    /** half the width and half the height of the body */
    girth: made.girth * scale,
    depth: made.depth * scale,
    /** where it begins on the z axis, and how long it is from there to the root of its tail */
    nose: form.nose * scale,
    tube: form.tube * scale,
    /** the joint of the left side fin */
    hub: grow(made.hub),
    /** how far the back fin stands out, 0 without one */
    backFin: made.backFin * scale,
    /** the joint of the lower jaw, how far it opens in radians, and the share by which the snout rises with it */
    hinge: grow(made.hinge),
    jawOpen: mouth.open,
    snoutLift: 'lift' in mouth ? mouth.lift : 0,
    /** how far a full throat hangs down */
    pouch: ('pouch' in mouth ? mouth.pouch.deep : 0.12) * scale,
    eyes: made.eyes.map((eye) => ({ at: grow(eye.at), size: eye.size * scale })),
    holes: made.holes.map(grow),
    /** the organ in the forehead of a toothed whale. It trembles while it sounds */
    melon: made.melon ? { at: grow(made.melon), size: 0.55 * scale } : null,
    mouth: grow(made.mouth),
    /** left and right side fin, left and right half of the tail: points at their tips, and how they move */
    tips: made.tips.map((tip) => ({ ...tip, at: grow(tip.at) })),
  };
}

/**
 * A body with a spine: the tube of its skin, the mouth, and all that grows on it. Returns what the mover has to know, in units of the drawing
 * @param {import('./anatomy/mesh.js').Builder} build
 * @param {TubeDrawing} form
 * @param {import('./anatomy/detail.js').Detail} fine
 */
function* buildBody(build, form, fine) {
  const { mouth, eye, nose, tube } = form;
  const skin = createSkin(form);
  const jaws = createJaws(form, skin);
  yield* buildTube(build, form, skin, jaws, fine.tube);
  yield;
  buildMouth(build, form, skin, jaws, fine);
  yield;
  const hull = createHull(form, skin, jaws.swell);
  const hub = yield* growFins(build, form, hull, fine);
  if (form.tusk) buildTusk(build, form.tusk, fine.tusk);
  if (form.hammer) buildHammer(build, form.hammer, hull, fine.hammer);
  const eyes = buildEyes(build, eye, eye.at ?? skin(eye.s, eye.f), fine.eye);
  return {
    hub,
    hinge: [0, mouth.hinge.y, nose - tube * mouth.hinge.s],
    eyes,
    holes: holesOf(form, skin),
    ...girthOf(form),
    backFin: heightOfBackFin(form),
    mouth: mouthOf(form, skin, jaws),
    melon: melonOf(form),
    tips: tipsOf(form),
  };
}

/**
 * Just before the lips, as high as they are a little farther back
 * @param {TubeDrawing} form
 */
function mouthOf({ mouth, nose, tube }, skin, jaws) {
  const s = mouth.from + (mouth.corner - mouth.from) * 0.3;
  return [0, skin(s, jaws.lip(s))[1], nose - tube * mouth.from + 0.05];
}

/** @param {TubeDrawing} form */
function holesOf({ holes, nose, tube }, skin) {
  if (!holes) return [];
  const { s, x, count, lift = 0 } = holes;
  const y = skin(s, 0)[1] + lift;
  return (count === 2 ? [1, -1] : [1]).map((side) => [x * side, y, nose - tube * s]);
}

/**
 * Half the width and half the height where they are largest
 * @param {TubeDrawing} form
 */
function girthOf(form) {
  let girth = 0;
  let depth = 0;
  for (let s = 0; s < 1; s += 0.01) {
    girth = max(girth, form.wide(s));
    depth = max(depth, (form.top(s) - form.low(s)) / 2);
  }
  return { girth, depth };
}

/** @param {TubeDrawing} form */
function heightOfBackFin({ backFin, nose, tube, top }) {
  if (!backFin) return 0;
  const [, y, z] = backFin(1, 0.5, 0);
  return y - top((nose - z) / tube);
}

/** @param {TubeDrawing} form */
function melonOf(form) {
  if (form.fish || form.mouth.baleen) return null;
  const { y, back } = form.melon ?? { y: form.top(0.1) * 0.6, back: form.tube * 0.08 };
  return [0, y, form.nose - back];
}

/** @param {TubeDrawing} form */
function tipsOf({ sideFin, tail, tailUp, tailDown }) {
  const u = 0.985;
  const tipOf = (fin, side = 1) => {
    const [x, y, z] = fin(u, 0.5, 0);
    return [x * side, y, z];
  };
  const halves = tail ? [tipOf(tail), tipOf(tail, -1)] : [tipOf(tailUp), tipOf(tailDown)];
  return [
    { at: tipOf(sideFin), part: 'fin', u },
    { at: tipOf(sideFin, -1), part: 'fin', u },
    { at: halves[0], part: 'tail', u },
    { at: halves[1], part: 'tail', u },
  ];
}
