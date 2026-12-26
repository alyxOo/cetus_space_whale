// The colours of plants: most of them take those of their world.
import { linear } from '../../core/math.js';

const own = new Map(); // colours that are written down
/** tone: the number of one of the six colours of a world, or a colour of its own such as '#4d6b28'. ink: those six @param {number | string} tone */
export function colourOf(tone, ink) {
  if (typeof tone === 'number') return ink[tone];
  if (!own.has(tone)) own.set(tone, linear(tone));
  return own.get(tone);
}
