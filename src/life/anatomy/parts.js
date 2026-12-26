// The parts of an animal: the number by which the shaders know each of them, and where it lies on the painted skin.
import { lerp } from '../../core/math.js';

/**
 * Every point of a body carries a mark of four numbers, aI in the shaders: its part, and three that say where on this part it lies.
 * side is 1 on the left and -1 on the right, shares run from 0 to 1.
 */
export const PART = {
  body: 0, // side, s from nose to tail, f from back to belly. A manta: 1 on its back or -1 on its belly, from the middle to a wing tip, from front to rear
  sideFin: 1, // side, u from root to tip, v from the front to the rear edge
  tail: 2, // the same, but 1 for the upper and -1 for the lower half when it stands upright
  backFin: 3, // 1, u, v
  lid: 4, // side, from the socket to its edge, 1 for the upper and -1 for the lower one
  eye: 5, // side, the angle from the middle of its iris as a share of PI, the way round it
  palate: 6, // from the right (-1) to the left lip (1), from the lips to the throat, s
  floor: 7, // the same
  baleen: 8, // side, which plate, from the gum to its end
  tooth: 9, // side, from root to tip, the way round it
  tusk: 10, // 1, from root to tip, how far out of its groove
  smallFin: 11, // side or half, u, v
  lobe: 12, // side, from root to tip, from its lower (-1) to its upper edge (1)
  tongue: 13, // from its right (-1) to its left edge (1), from tip to root, s
};

/** where each part lies on the painted skin: x from, x to, y from, y to */
export const CHART = {
  body: [0, 1, 0.002, 0.733],
  finOver: [0.004, 0.336, 0.748, 0.866],
  finUnder: [0.004, 0.336, 0.876, 0.994],
  tailOver: [0.346, 0.66, 0.748, 0.866],
  tailUnder: [0.346, 0.66, 0.876, 0.994],
  backFin: [0.67, 0.89, 0.748, 0.866],
  smallFins: [
    [0.67, 0.739, 0.876, 0.994],
    [0.745, 0.814, 0.876, 0.994],
    [0.82, 0.889, 0.876, 0.994],
  ],
  lid: [0.9, 0.99, 0.8, 0.94],
};
/** above this height of the skin picture lie the undersides of fins and tail */
export const UNDERSIDES = 0.871;
/** for what has no place in the picture: mouth, eyes, horn and teeth */
export const OFF_CHART = [-9, -9];

/** a place on a chart, x and y from 0 to 1 */
export const onChart = (chart, x, y) => [lerp(chart[0], chart[1], x), lerp(chart[2], chart[3], y)];

/** the heights where the skin of the lower jaw ends and that of the head begins, for both sides */
export const LIPS = [0.27, 0.73].map((y) => lerp(CHART.body[2], CHART.body[3], y));
/** How high on the chart of the body a place lies, a little away from the lips. k: from the lip to the belly below them, from the back to the lip above */
export function heightOnBody(side, k, below) {
  const height = below ? 0.268 * (1 - k) : 0.272 + 0.228 * (1 - k);
  return side < 0 ? height : 1 - height;
}
