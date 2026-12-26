// The three colours of the food, once for the shaders and once for the sparks that fly when something is eaten. They have to be the same.
import { v3 } from '../../core/math.js';

/** shader code: the colour that belongs to a number from 0 to 1, which every portion and every animal has for itself */
export const TINT = 'vec3 tint(float h){return h<.40?vec3(.06,.70,1.):h<.74?vec3(1.,.09,.32):vec3(1.,.46,.09);}';

const CYAN = v3(0.06, 0.7, 1);
const PINK = v3(1, 0.09, 0.32);
const GOLD = v3(1, 0.46, 0.09);
export const colourOf = (hue) => (hue < 0.4 ? CYAN : hue < 0.74 ? PINK : GOLD);
