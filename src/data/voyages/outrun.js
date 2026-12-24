// The look that Cetus and all invented skies share: violet gas, and low above the horizon a great sun cut into slices.
import { cos, sin, v3 } from '../../core/math.js';
import { SPREAD } from '../scale.js';

/** the gas: two cool colours, two warm ones */
export const COOL = ['#2a1f62', '#1c6581'];
export const WARM = ['#ac2d7a', '#e77249'];
/** how fast far things sink into the sky */
export const HAZE = 0.0000105 / SPREAD;

/** the sun from its foot to its top */
export const SUNSET = ['#ff2c7e', '#ff7240', '#ffba52'];
const SUN_FAR = 130000 * SPREAD;
const SUN_HIGH = 0.31; // radians above the horizon
/** where the sun stands. toward: a direction along the horizon, of length 1 */
export const sunAt = (toward) => v3(toward.x * cos(SUN_HIGH), sin(SUN_HIGH), toward.z * cos(SUN_HIGH)).multiplyScalar(SUN_FAR);
