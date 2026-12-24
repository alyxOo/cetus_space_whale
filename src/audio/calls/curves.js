// Curves for the pitch and the loudness of a call. All of them run from 0, the start of the sound, to 1, its end.
import { curve, ease, exp, log } from '../../core/math.js';

/** @typedef {import('../synth.js').Curve} Curve */

/**
 * a pitch that glides through the given values, evenly for the ear
 * @returns {Curve}
 */
export const glide = (xs, ys) => {
  const smooth = curve(xs, ys.map(log));
  return (u) => exp(smooth(u));
};
/**
 * fades in over the first and out over the last part of the sound, both 0..1
 * @returns {Curve}
 */
export const swell = (rise, fall) => (u) => ease(u / rise) * ease((1 - u) / fall);
/** @returns {Curve} */
export const steady = (x) => () => x;
