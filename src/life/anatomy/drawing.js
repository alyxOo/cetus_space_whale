// How an animal is drawn, and what happens to its drawing before it is built: a calf gets other proportions, and the skin closes at the tail.
import { bump, exp, smoothstep as step } from '../../core/math.js';

/**
 * bull: a grown male, for those that look different. young: 1 for a newborn, and less and less until it is 0 for everybody who is grown
 * @typedef {{ bull: boolean, young: number }} Variant
 */
/**
 * Every drawing has a scale of its own, `length` says how long the animal is in it. It looks forward along +z, up is +y, its left side is +x.
 * @typedef {TubeDrawing | RayDrawing} Drawing
 */
/**
 * Whales and sharks. The body is a tube from the nose (s = 0) to the root of the tail (s = 1), between the flukes or in the fork of the tail.
 * f runs over its skin from the back (0) to the belly (1). Outlines are functions of s, best written with curve(places, values) from core/math.js.
 * @typedef {object} TubeDrawing
 * @property {number} length  so many units of the drawing are as long as the animal (length in data/species.js). The builder scales it
 * @property {number} nose  where the nose is on the z axis. The origin is the place about which the animal turns
 * @property {number} tube  how long the body is, from s = 0 to s = 1. Sharks are longer than that, by the upper half of the tail
 * @property {(s: number) => number} top  the outline of the back from the side
 * @property {(s: number) => number} low  the outline of the belly from the side
 * @property {(s: number) => number} wide  half the width from above
 * @property {(s: number) => number} middle  how high the widest line lies
 * @property {((s: number) => number)[]} square  how boxy the upper and the lower half are, 2 is an ellipse
 * @property {(p: number[], s: number, f: number) => void} [shape]  ridges and humps: moves p, a point of the skin
 * @property {number} [spacing]  how much closer the rings of the skin lie toward the nose, 1 is even. A blunt front needs more than the usual 1.32
 * @property {boolean} [fish]  the tail stands upright and beats from side to side
 * @property {Mouth} mouth
 * @property {Eye} eye
 * @property {{ s: number, x: number, count: number, lift?: number, size?: [number, number] }} [holes]
 *   1 or 2 blowholes: where along the body, how far from the middle, how far above the skin, and half the width and length of one that is open
 * @property {{ from: number, to: number, count: number }} [gills]  the slits, from where to where along the body
 * @property {{ y: number, back: number }} [melon]  where the melon in the forehead of a toothed whale lies, if not in its usual place: how high, and how
 *   far behind the nose
 * @property {Fin} sideFin  the left one, made with createFin(), as all fins are
 * @property {number} [knobbly]  so many times more rows for side fins that have knobs
 * @property {Fin} [tail]  the left half of the flukes of a whale
 * @property {Fin} [tailUp]  the upper half of the tail of a fish
 * @property {Fin} [tailDown]  its lower half
 * @property {Fin} [backFin]
 * @property {Fin[]} [small]  the second back fin of a shark, and the one below it
 * @property {Fin} [pelvic]  the left one of the small pair below its belly
 * @property {{ at: number[], length: number, wide: number, turns: number } | null} [tusk]  its root, and how often it is wound
 * @property {Hammer} [hammer]
 */
/**
 * A ray is all wing. Its outlines are functions of the way from its middle (0) to the tip of a wing (1).
 * @typedef {object} RayDrawing
 * @property {number} length  as above, here from the tips of the lobes to the root of the tail
 * @property {number} nose  where its front lies on the z axis
 * @property {number} tube  the length over which it curls when it turns or climbs
 * @property {{ reach: number, lead: Outline, trail: Outline, over: Outline, under: Outline }} disc
 *   half its width, its front and its rear edge, and how thick it is above and below
 * @property {{ reach: number, depth: number, hinge: { y: number, z: number }, open: number }} mouth
 *   half its width as a share of the wings, how deep it is, the joint of the lower jaw, and how far it opens in radians
 * @property {{ at: number[], length: number, wide: number }} lobe  the left one of the two scoops beside the mouth
 * @property {Eye} eye
 * @property {number} tailLength
 * @property {Fin} backFin
 */
/**
 * @typedef {object} Mouth
 * @property {number} from  the s where the lips begin: 0 at the tip of the nose, more for a mouth below the head
 * @property {number} corner  the s of its corners
 * @property {(s: number) => number} lip  the f where the lips meet
 * @property {(s: number) => number} [upper]  for baleen whales, whose lower jaw is the broader one: how wide the upper jaw is, as a share of the outline
 * @property {{ y: number, s: number }} hinge  the joint of the lower jaw
 * @property {number} open  how far it opens, in radians
 * @property {number} [lift]  the snout rises by this share of it
 * @property {{ from: number, to: number, deep: number }} [pouch]  the throat that swells: from where to where along the body, and how far it drops
 * @property {number} vault  how high the palate is, as a share of the head above it
 * @property {number} bowl  how deep the floor is, as a share of the jaw below it
 * @property {number} [depth]  how far behind its corners it ends, in s
 * @property {Tongue} [tongue]  sharks have none that anybody would see
 * @property {{ count: number, length: number, inward: number }} [baleen]  the plates on each side
 * @property {{ lower: number, upper: number, height: number, width: number, behind?: number }} [teeth]
 *   how many on each side of each jaw. behind: so many rows more stand farther in, as in every shark
 * @property {{ wide: Outline, deep: Outline }} [rod]  a lower jaw that is a narrow rod: half its width and its depth, from the tip to the hinge
 */
/**
 * It lies in the lower jaw. from, to: where its tip and its root are, 0 at the lips and 1 at the corner of the mouth. wide: as a share of the floor, high: how
 * far it rises, 1 as high as the lips. furrow: how deep the one in its middle is, as a share of that. pulls: how far it draws back to suck, sinks: how far it
 * goes back into a full throat, where it vanishes, lifts: how far its tip rises in the open mouth, all three in units of the drawing
 * @typedef {{ from: number, to: number, wide: number, high: number, furrow?: number, pulls?: number, sinks?: number, lifts?: number }} Tongue
 */
/**
 * It sits on the skin at s and f, or at a place of its own. sink: how deep the ball lies in the skin, as a share of its size
 * @typedef {{ size: number, sink: number, s?: number, f?: number, at?: number[] }} Eye
 */
/**
 * A head like a wing: half its width, its front and its rear edge, and how thick it is, from the middle to its end
 * @typedef {{ reach: number, lead: Outline, trail: Outline, thick: Outline }} Hammer
 */
/** @typedef {(share: number) => number} Outline  from 0 to 1 */
/** @typedef {import('./fins.js').Fin} Fin */

/** here the skin of the body closes, a little inside the flukes or the fork of the tail */
export const END = 0.985;

/**
 * The drawing as it is built
 * @template {Drawing} T
 * @param {T} drawing
 * @param {number} young see Variant
 * @returns {T}
 */
export function finishDrawing(drawing, young) {
  if ('disc' in drawing) return drawing;
  return closed(young ? asCalf(drawing, young) : drawing);
}

/** A calf is no small adult: its head takes more of the length, the body is plump in front and slender behind, and the eyes are larger */
function asCalf(form, young) {
  const { top, low, wide, middle, eye } = form;
  const back = (s) => s - 0.022 * young * (s / 0.24) * exp(1 - s / 0.24); // stretches the head by a tenth
  const plump = (s) => 1 + young * (0.09 * bump(s, 0.12, 0.13) - 0.06 * bump(s, 0.62, 0.2));
  return {
    ...form,
    top: (s) => top(back(s)) * plump(s),
    low: (s) => low(back(s)) * plump(s),
    wide: (s) => wide(back(s)) * plump(s),
    middle: (s) => middle(back(s)),
    eye: { ...eye, size: eye.size * (1 + 0.5 * young) },
  };
}

function closed(form) {
  const { top, low, wide, middle } = form;
  const open = (s) => 1 - step(0.96, END, s);
  return {
    ...form,
    top: (s) => middle(s) + (top(s) - middle(s)) * open(s),
    low: (s) => middle(s) + (low(s) - middle(s)) * open(s),
    wide: (s) => wide(s) * open(s),
  };
}
