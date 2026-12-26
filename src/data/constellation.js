// The voyage through Cetus is a map of the real constellation: every place stands at its real right ascension and declination.
// Depth is invented, so that the way from star to star also leads up and down.
import { v3 } from '../core/math.js';
import { SPREAD } from './scale.js';

const PER_DEGREE = 1700;
/** right ascension and declination in degrees, y in units of the map */
export const place = (ra, dec, y = 0) => v3((26 - ra) * PER_DEGREE, y, -(dec + 5) * PER_DEGREE).multiplyScalar(SPREAD);

/**
 * The stars at the corners of the figure. main: the six that tell the story, in the order of the journey. Their worlds stand in voyages/cetus.js
 * @type {Record<string, { at: import('three').Vector3, main?: boolean }>}
 */
export const STARS = {
  diphda: { at: place(10.9, -17.99, 0), main: true },
  tauCeti: { at: place(26.02, -15.94, 3200), main: true },
  batenKaitos: { at: place(27.87, -10.34, -4600), main: true },
  mira: { at: place(34.84, -2.98, 2600), main: true },
  kaffaljidhma: { at: place(40.83, 3.24, -2600), main: true },
  menkar: { at: place(45.57, 4.09, 5200), main: true },
  etaCeti: { at: place(17.15, -10.18, -3600) },
  thetaCeti: { at: place(21.01, -8.18, 1900) },
  iotaCeti: { at: place(4.86, -8.82, 4200) },
  deltaCeti: { at: place(39.87, 0.33, 5200) },
  xiCeti: { at: place(37.04, 8.46, 900) },
  muCeti: { at: place(41.24, 10.11, -5000) },
  lambdaCeti: { at: place(44.93, 8.91, -1500) },
  nuCeti: { at: place(38.97, 5.59, -8200) },
};
/** the lines of the figure. The first six are drawn as you go from main star to main star */
export const LINKS = [
  ['diphda', 'tauCeti'],
  ['tauCeti', 'batenKaitos'],
  ['batenKaitos', 'mira'],
  ['mira', 'deltaCeti'],
  ['deltaCeti', 'kaffaljidhma'],
  ['kaffaljidhma', 'menkar'],
  ['diphda', 'iotaCeti'],
  ['iotaCeti', 'etaCeti'],
  ['etaCeti', 'diphda'],
  ['etaCeti', 'thetaCeti'],
  ['thetaCeti', 'batenKaitos'],
  ['menkar', 'lambdaCeti'],
  ['lambdaCeti', 'muCeti'],
  ['muCeti', 'xiCeti'],
  ['xiCeti', 'nuCeti'],
  ['nuCeti', 'kaffaljidhma'],
];
