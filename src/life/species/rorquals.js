// What humpback and blue whale have in common as rorquals: the line between their lips, which sweeps down before the eye.
import { curve } from '../../core/math.js';

const LIPS = curve([0, 0.05, 0.12, 0.17, 0.21, 0.235, 0.3, 0.42, 1], [0.5, 0.49, 0.485, 0.5, 0.54, 0.61, 0.56, 0.5, 0.5]);
/** ahead: more than 1 pulls the line closer to the nose */
export const lipOfRorquals = (ahead) => (s) => LIPS(s * ahead);
